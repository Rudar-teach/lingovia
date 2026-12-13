import json
import os
import re
import sqlite3
from contextlib import asynccontextmanager, closing, contextmanager
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StrictBool, field_validator

from . import guest_recovery, accounts, fieldwork, hints, rules, passport
from .accounts import POLICY
from .catalog import COURSES, catalog
from .db import ROOT
from .hosted_db import account_storage_available, delete_learner
from .preview_cache import cached_preview
from .security import allow_request, router
from .seed import populate, seed, today
from .telemetry import tracer


@asynccontextmanager
async def lifespan(app):
    if not on_vercel:
        seed()
    yield


on_vercel = os.environ.get("VERCEL") == "1"
app = FastAPI(
    title="Lingovia",
    lifespan=lifespan,
    docs_url=None if on_vercel else "/docs",
    redoc_url=None,
    openapi_url=None if on_vercel else "/openapi.json",
)
app.include_router(router)
app.include_router(accounts.router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[]
    if on_vercel
    else ["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Lingovia-Action"],
    allow_credentials=True,
)


@app.middleware("http")
async def identify_learner(request: Request, call_next):
    path = request.url.path
    if not (path.startswith("/api/") or path == "/admin"):
        return await call_next(request)
    if request.method == "POST":
        origin = request.headers.get("origin")
        local = not on_vercel and origin in (
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        )
        if request.headers.get("sec-fetch-site") == "cross-site" or (
            origin
            and urlsplit(origin).netloc != request.headers.get("host")
            and not local
        ):
            return JSONResponse(
                {"detail": "Cross-origin action rejected."}, status_code=403
            )
        # A custom request header also rejects cross-site forms and simple browser requests.
        if request.headers.get("x-lingovia-action") != "1":
            return JSONResponse({"detail": "Action header required."}, status_code=403)
        length = request.headers.get("content-length", "0")
        if not length.isdigit() or int(length) > 8192:
            return JSONResponse({"detail": "Request too large."}, status_code=413)
        if len(await request.body()) > 8192:
            return JSONResponse({"detail": "Request too large."}, status_code=413)
    client = (request.headers.get("x-vercel-forwarded-for") if on_vercel else None) or (
        request.client.host if request.client else "local"
    )
    request.state.client_key = client
    if not allow_request(client, 180):
        return JSONResponse(
            {"detail": "Too many requests. Please try again shortly."}, status_code=429
        )
    try:
        request.state.visitor = UUID(request.cookies.get("lingovia_learner", ""))
    except ValueError:
        request.state.visitor = None
    if on_vercel:
        guest_recovery.load(request)
    # Demo cookies grant access only to the preview and account entry points.
    if accounts.is_demo(request) and not (
        path in {"/api/dashboard", "/api/courses", "/api/privacy/delete", "/api/privacy/export"}
        or path.startswith("/api/auth/")
        or re.fullmatch(r"/api/lessons/\d+/start|/api/sessions/[0-9a-f-]+(?:/answers|/complete)?", path)
    ):
        return JSONResponse(
            {"detail": "Log in or sign up to use the full course."},
            status_code=403,
            headers={"Cache-Control": "private, no-store"},
        )
    with tracer.start_as_current_span(request.method) as span:
        response = await call_next(request)
        route = request.scope.get("route")
        span.update_name(request.method + " " + getattr(route, "path", "unmatched"))
    if response.status_code < 400:
        guest_recovery.save(request, response)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@contextmanager
def learner_database(request, write=False):
    if not accounts.identity(request):
        raise HTTPException(401, "Sign in first to start learning.")
    with accounts.signed_in(request, write) as db:
        if (
            write
            and not db.execute(
                "SELECT 1 FROM consent WHERE version=?", (POLICY,)
            ).fetchone()
        ):
            raise HTTPException(403, "Accept the current terms to save progress.")
        yield db


class Answer(BaseModel):
    exercise_id: int = Field(gt=0)
    value: str | dict[str, str]
    request_id: UUID
    timed: bool = False
    seconds_left: int | None = Field(default=None, ge=0, le=120)
    combo: int = Field(default=0, ge=0, le=50)

    @field_validator("value")
    @classmethod
    def bounded_answer(cls, value):
        if isinstance(value, str) and len(value) <= 512:
            return value
        if (
            isinstance(value, dict)
            and len(value) <= 8
            and all(len(k) <= 80 and len(v) <= 80 for k, v in value.items())
        ):
            return value
        raise ValueError("Answer too long.")


def preview(day, course_id=1):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        populate(db, day)
        return {
            **rules.dashboard(db, day, course_id),
            "consented": False,
            "metrics": False,
            "username": None,
            "demo": False,
        }


@app.get("/api/courses")
@lru_cache(maxsize=1)
def list_courses():
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        populate(db, today())
        return catalog(db)


@app.post("/api/courses/{course_id}/select")
def select_course(course_id: int, request: Request):
    if course_id not in COURSES:
        raise HTTPException(404, "Course not found.")
    with learner_database(request, write=True) as db:
        if db.execute("SELECT digest FROM account").fetchone()[0] == b"demo":
            accounts.select_demo_course(db, course_id)
        else:
            db.execute("UPDATE enrollment SET course_id=? WHERE learner_id=1", (course_id,))
    return {"course_id": course_id}


@lru_cache(maxsize=7)
def first_question(course_id):
    if course_id not in COURSES:
        raise HTTPException(404, "Course not found.")
    with closing(sqlite3.connect(":memory:")) as db:
        populate(db, today())
        row = db.execute(
            """SELECT e.prompt,e.body,e.answers FROM exercises e JOIN lessons l ON e.lesson_id=l.id
        JOIN skills s ON l.skill_id=s.id JOIN units u ON s.unit_id=u.id
        WHERE u.course_id=? AND e.kind='choice' ORDER BY e.id LIMIT 1""",
            (course_id,),
        ).fetchone()
        return {"prompt": row[0], **json.loads(row[1])}, json.loads(row[2])[0]


@app.get("/api/courses/{course_id}/sample")
def sample(course_id: int):
    return first_question(course_id)[0]


class SampleAnswer(BaseModel):
    value: str = Field(min_length=1, max_length=128)


@app.post("/api/courses/{course_id}/sample")
def check_sample(course_id: int, body: SampleAnswer):
    question, answer = first_question(course_id)
    if body.value not in question["options"]:
        raise HTTPException(400, "Choose one of the options.")
    return {"correct": body.value == answer, "answer": answer}


@app.get("/api/dashboard")
def dashboard(request: Request, response: Response, course_id: int = 1):
    if course_id not in COURSES:
        raise HTTPException(404, "Course not found.")
    if on_vercel and not request.state.visitor and not accounts.identity(request):
        return {
            **cached_preview(today(), preview, course_id),
            "cloud_unavailable": not account_storage_available(),
        }
    try:
        with learner_database(request) as db:
            accepted = db.execute(
                "SELECT speed_metrics FROM consent WHERE version=?", (POLICY,)
            ).fetchone()
            acct = db.execute("SELECT username, digest FROM account").fetchone()
            if acct["digest"] == b"demo":
                course = active_course(db)
                lesson = accounts.demo_lesson(db)
                return {
                    **cached_preview(today(), preview, course),
                    "username": acct["username"],
                    "demo": True,
                    "consented": bool(accepted),
                    "temporary": bool(getattr(request.state, "practice", None)),
                    "demo_lesson": {
                        "id": lesson["id"],
                        "title": lesson["title"],
                        "completed": bool(db.execute(
                            "SELECT 1 FROM attempts WHERE lesson_id=? AND mode='normal' AND status='completed'",
                            (lesson["id"],),
                        ).fetchone()),
                    },
                    "learner": rules.dashboard(db, today())["learner"],
                    "units": [],
                    "board": [],
                }
            return {
                **rules.dashboard(db, today(), None if accepted else course_id),
                "consented": bool(accepted),
                "metrics": bool(accepted and accepted[0]),
                "account_id": accounts.identity(request)[0],
                "username": acct["username"],
                "temporary": bool(getattr(request.state, "practice", None)),
                "demo": acct["digest"] == b"demo",
            }
    except HTTPException as error:
        if error.status_code == 503:
            return {**cached_preview(today(), preview, course_id), "cloud_unavailable": True}
        if error.status_code == 401:
            response.delete_cookie(
                accounts.COOKIE, httponly=True, secure=on_vercel, samesite="strict"
            )
            return cached_preview(today(), preview, course_id)
        raise


class Preferences(BaseModel):
    adult: StrictBool
    accepted: StrictBool
    metrics: StrictBool = False
    course_id: int | None = None


@app.post("/api/privacy/accept")
def accept(body: Preferences, request: Request, response: Response):
    if not body.adult or not body.accepted:
        raise HTTPException(400, "Adult eligibility and acceptance are required.")
    if not accounts.identity(request):
        raise HTTPException(401, "Sign in first to save preferences.")
    if body.course_id is not None and body.course_id not in COURSES:
        raise HTTPException(400, "Unknown course.")
    with accounts.signed_in(request, True) as db:
        if body.course_id:
            db.execute(
                "UPDATE enrollment SET course_id=? WHERE learner_id=1",
                (body.course_id,),
            )
        db.execute(
            "INSERT OR REPLACE INTO consent VALUES (1,?,?,?)",
            (POLICY, datetime.now(UTC).isoformat(), int(body.metrics)),
        )
    return {"accepted": True}


@app.get("/api/privacy/export")
def export_data(request: Request):
    tables = (
        "learners",
        "attempts",
        "submissions",
        "activity",
        "completions",
        "learner_achievements",
        "consent",
        "page_speed",
        "enrollment",
        "field_runs",
        "field_notes",
        "heart_clock",
        "hint_wallet",
        "hint_receipts",
        "field_turns",
        "timed_runs",
        "legendary_completions",
        "learner_inventory",
        "skill_crowns",
        "quest_claims",
        "bookmarks",
        "story_runs",
        "friends",
    )
    with learner_database(request) as db:
        return {
            table: [dict(row) for row in db.execute(f"SELECT * FROM {table}")]
            for table in tables
        }


@app.post("/api/privacy/delete")
def erase(request: Request, response: Response):
    if accounts.identity(request):
        accounts.erase_account(request, response)
        return {"deleted": True}
    if on_vercel and request.state.visitor:
        delete_learner(request.state.visitor)
        response.delete_cookie(
            "lingovia_learner", secure=on_vercel, httponly=True, samesite="strict"
        )
        return {"deleted": True}
    raise HTTPException(401, "Sign in first.")


class Timing(BaseModel):
    duration_ms: int = Field(default=0, ge=0, le=120000)
    mode: Literal["normal", "timed", "legendary"] = "normal"


class CompleteOptions(BaseModel):
    timed: bool = False
    seconds_left: int = Field(default=0, ge=0, le=120)


def _completion_payload(db, result, day):
    learner = db.execute("SELECT xp, goal FROM learners WHERE id=1").fetchone()
    xp = learner["xp"]
    rank = 1 + db.execute("SELECT COUNT(*) FROM rivals WHERE xp>=?", (xp,)).fetchone()[0]
    act = db.execute(
        "SELECT xp FROM activity WHERE learner_id=1 AND day=?",
        (day.isoformat(),),
    ).fetchone()
    unlocked = db.execute(
        """SELECT s.title, l.id AS lesson_id FROM skills s JOIN lessons l ON l.skill_id=s.id
        WHERE s.prerequisite=(SELECT skill_id FROM lessons WHERE id=?)
        AND s.prerequisite IN (SELECT skill_id FROM completions WHERE learner_id=1)
        AND s.id NOT IN (SELECT skill_id FROM completions WHERE learner_id=1)
        ORDER BY s.id LIMIT 1""",
        (result["lesson_id"],),
    ).fetchone()
    return {
        **result,
        "total_xp": xp,
        "rank": rank,
        "daily_xp": act["xp"] if act else 0,
        "goal": learner["goal"],
        "next_skill": unlocked["title"] if unlocked else None,
        "next_lesson_id": unlocked["lesson_id"] if unlocked else None,
    }


def require_demo_lesson(db, request, lesson_id, mode="normal"):
    if accounts.is_demo(request) and (
        lesson_id != accounts.demo_lesson(db)["id"] or mode != "normal"
    ):
        raise HTTPException(403, "The demo includes one standard lesson. Sign in for more.")


def require_demo_attempt(db, request, key, timed=False):
    if accounts.is_demo(request):
        attempt = rules.attempt(db, str(key))
        require_demo_lesson(db, request, attempt["lesson_id"], "timed" if timed else attempt["mode"])


@app.post("/api/lessons/{lesson_id}/start")
def start(lesson_id: int, request: Request, timing: Timing | None = None):
    with learner_database(request, write=True) as db:
        mode = timing.mode if timing else "normal"
        require_demo_lesson(db, request, lesson_id, mode)
        if accounts.is_demo(request):
            completed = db.execute(
                "SELECT 1 FROM attempts WHERE learner_id=1 AND lesson_id=? AND status='completed' AND mode='normal'",
                (lesson_id,),
            ).fetchone()
            if completed:
                raise HTTPException(409, "You've completed the demo. Sign in to keep learning.")
        result = rules.start(db, lesson_id, mode)
        if (
            timing
            and timing.duration_ms > 0
            and db.execute("SELECT 1 FROM consent WHERE speed_metrics=1").fetchone()
        ):
            db.execute(
                "INSERT INTO page_speed VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET samples=samples+1,total_ms=total_ms+excluded.total_ms",
                (timing.duration_ms,),
            )
        return result


@app.get("/api/sessions/{key}")
def session(key: UUID, request: Request):
    with learner_database(request) as db:
        require_demo_attempt(db, request, key)
        state = rules.state(db, str(key))
        if state["status"] == "completed" and not accounts.is_demo(request):
            return _completion_payload(db, state, today())
        return state


@app.post("/api/sessions/{key}/answers")
def answer(key: UUID, body: Answer, request: Request):
    with learner_database(request, write=True) as db:
        require_demo_attempt(db, request, key, body.timed)
        return rules.submit(
            db,
            str(key),
            body.exercise_id,
            body.value,
            str(body.request_id),
            today(),
            timed=body.timed,
            seconds_left=body.seconds_left,
            combo=body.combo,
        )


@app.post("/api/sessions/{key}/complete")
def complete(key: UUID, request: Request, body: CompleteOptions | None = None):
    with learner_database(request, write=True) as db:
        require_demo_attempt(db, request, key, bool(body and body.timed))
        day = today()
        result = rules.complete(
            db,
            str(key),
            day,
            timed=body.timed if body else False,
            seconds_left=body.seconds_left if body else 0,
        )
        return result if accounts.is_demo(request) else _completion_payload(db, result, day)


@app.post("/api/sessions/{key}/timed-finish")
def timed_finish(key: UUID, request: Request, body: CompleteOptions | None = None):
    with learner_database(request, write=True) as db:
        day = today()
        result = rules.finish_timed(
            db, str(key), day, seconds_left=body.seconds_left if body else 0
        )
        return _completion_payload(db, result, day)


@app.post("/api/hearts/refill")
def refill(request: Request):
    with learner_database(request, write=True) as db:
        return rules.heart_state(db)


@app.post("/api/hearts/gems-refill")
def refill_with_gems(request: Request):
    with learner_database(request, write=True) as db:
        hearts = rules.heart_state(db)["hearts"]
        gems = db.execute("SELECT gems FROM learners WHERE id=1").fetchone()[0]
        if hearts >= 5:
            return {**rules.heart_state(db), "gems": gems}
        if gems < 50:
            raise HTTPException(409, "You need 50 gems to refill hearts.")
        db.execute("UPDATE learners SET hearts=5, gems=gems-50 WHERE id=1")
        db.execute("DELETE FROM heart_clock WHERE learner_id=1")
        db.execute("UPDATE attempts SET status='closed' WHERE learner_id=1 AND status='empty'")
        return {**rules.heart_state(db), "gems": gems - 50}


def active_course(db):
    return db.execute("SELECT course_id FROM enrollment WHERE learner_id=1").fetchone()[
        0
    ]


def check_passport_course(db, key):
    course = passport.course_of(key)
    if course and course != active_course(db):
        raise HTTPException(409, "Course changed. Reopen Passport adventures.")


@app.get("/api/passport")
def current_passport(request: Request):
    with accounts.signed_in(request) as db:
        cid = active_course(db)
        name, native, locale, flag = COURSES[cid]
        return {
            "course": {"id": cid, "name": native, "locale": locale, "flag": flag},
            "username": db.execute("SELECT username FROM account").fetchone()[0],
            "labels": passport.labels(cid),
            "scenes": [
                {k: v for k, v in r.items() if k != "steps"}
                for r in passport.catalog(cid).values()
            ],
            "words": [
                {"key": k, "text": passport.labels(cid)[k], "icon": icon}
                for k, icon in zip(passport.WORDS, passport.ICONS)
            ],
        }


@app.get("/api/field/catalog")
def field_catalog(request: Request):
    return current_passport(request)["scenes"]


@app.post("/api/field/play")
def field_play(body: fieldwork.Run, request: Request):
    with accounts.signed_in(request) as db:
        check_passport_course(db, body.key)
        return fieldwork.evaluate(body)[0]


@app.post("/api/field/finish")
def field_finish(body: fieldwork.Run, request: Request):
    result, mistakes, learned = fieldwork.evaluate(body)
    if not result["done"]:
        raise HTTPException(409, "Finish the mission first.")
    with learner_database(request, True) as db:
        check_passport_course(db, body.key)
        unit_key = body.key[3:] if passport.course_of(body.key) else body.key
        first = not db.execute(
            "SELECT 1 FROM field_runs WHERE scene IN (?,?)", (body.key, unit_key)
        ).fetchone()
        if unit_key.startswith("unit-"):
            unit = int(unit_key[5:])
            if db.execute(
                "SELECT 1 FROM skills WHERE unit_id=? AND id NOT IN (SELECT skill_id FROM completions WHERE learner_id=1)",
                (unit,),
            ).fetchone():
                raise HTTPException(403, "Complete the unitâ€™s skills first.")
        inserted = db.execute(
            "INSERT OR IGNORE INTO field_runs VALUES (?,1,?,?,?,?,?)",
            (
                str(body.id),
                body.key,
                today().isoformat(),
                json.dumps([x.model_dump() for x in body.entries]),
                json.dumps(mistakes),
                json.dumps(learned),
            ),
        )
        award = (
            15 if inserted.rowcount and first and unit_key.startswith("unit-") else 0
        )
        if award:
            db.execute("UPDATE learners SET xp=xp+? WHERE id=1", (award,))
            db.execute(
                "INSERT INTO activity VALUES(1,?,?) ON CONFLICT(learner_id,day) DO UPDATE SET xp=activity.xp+excluded.xp",
                (today().isoformat(), award),
            )
        stamp_day = db.execute(
            "SELECT day FROM field_runs WHERE id=? AND scene=?", (str(body.id), body.key)
        ).fetchone()
        if stamp_day is None:
            raise HTTPException(409, "This stamp belongs to a different mission.")
    return {"saved": True, "awarded": award, "day": stamp_day["day"]}


@app.post("/api/field/turn")
def field_turn(body: fieldwork.Run, request: Request):
    result = fieldwork.evaluate(body)[0]
    with learner_database(request, True) as db:
        check_passport_course(db, body.key)
        turn = len(body.entries)
        if turn:
            payload = json.dumps([e.model_dump() for e in body.entries])
            rows = db.execute(
                "SELECT turn,scene,transcript FROM field_turns WHERE run_id=? ORDER BY turn DESC LIMIT 1",
                (str(body.id),),
            ).fetchone()
            previous = rows[0] if rows else 0
            if rows and (
                rows[1] != body.key
                or json.loads(rows[2]) != json.loads(payload)[:previous]
            ):
                raise HTTPException(409, "This attempt changed. Start a new mission.")
            if turn != previous:
                if turn != previous + 1 or not rules.heart_state(db)["hearts"]:
                    raise HTTPException(409, "Wait for a heart or restart the mission.")
                if not result["last"]["correct"]:
                    rules.lose_heart(db)
                db.execute(
                    "INSERT INTO field_turns VALUES(?,?,?,?)",
                    (str(body.id), turn, body.key, payload),
                )
                db.execute(
                    "INSERT OR IGNORE INTO activity VALUES(1,?,0)",
                    (today().isoformat(),),
                )
        return {
            **result,
            **rules.heart_state(db),
            "streak": rules.streak(
                [
                    r[0]
                    for r in db.execute("SELECT day FROM activity WHERE learner_id=1")
                ],
                today(),
            ),
        }


class FieldNote(BaseModel):
    name: str = Field(
        pattern=r"^(itinerary|tomorrow|shelf|capsule|room|pins|review|goal)$"
    )
    value: str = Field(max_length=5000)

    @field_validator("value")
    @classmethod
    def valid_note(cls, value, info):
        name = info.data.get("name")
        if name in {"itinerary", "shelf", "pins", "room", "review", "capsule"}:
            try:
                data = json.loads(value)
            except ValueError:
                raise ValueError("Invalid notebook entry.") from None
            if name == "capsule":
                if not (
                    isinstance(data, dict)
                    and isinstance(data.get("text"), str)
                    and 0 < len(data["text"]) <= 240
                    and type(data.get("count")) is int
                    and data["count"] >= 0
                ):
                    raise ValueError("Invalid capsule.")
            elif (
                not isinstance(data, list)
                or len(data) > 64
                or not all(isinstance(s, str) and len(s) <= 256 for s in data)
            ):
                raise ValueError("Invalid list.")
            elif name == "itinerary" and (
                len(data) != 3 or any(k not in fieldwork.SCENES for k in data)
            ):
                raise ValueError("Unknown itinerary.")
        if name == "tomorrow" and value not in fieldwork.SCENES:
            raise ValueError("Unknown mission.")
        return value


@app.post("/api/field/note")
def field_note(body: FieldNote, request: Request, course: int | None = None):
    with learner_database(request, True) as db:
        name = body.name
        if course is not None:
            if course != active_course(db):
                raise HTTPException(409, "Course changed.")
            name = f"p{course}/{name}"
        db.execute(
            "INSERT OR REPLACE INTO field_notes VALUES(1,?,?)", (name, body.value)
        )
    return {"saved": True}


@app.get("/api/field/journal")
def field_journal(request: Request, course: int | None = None):
    with accounts.signed_in(request) as db:
        runs = [
            dict(r)
            for r in db.execute(
                "SELECT id,scene,day,entries,mistakes,learned FROM field_runs WHERE learner_id=1 ORDER BY rowid"
            )
        ]
        for r in runs:
            for k in ("entries", "mistakes", "learned"):
                r[k] = json.loads(r[k])
        skills = [
            dict(r)
            for r in db.execute("""SELECT s.id,s.title,c.name course,u.title unit,u.id unit_id,
            (SELECT count(*) FROM skills WHERE unit_id=u.id) unit_size,co.day
            FROM completions co JOIN skills s ON co.skill_id=s.id JOIN units u ON s.unit_id=u.id JOIN courses c ON u.course_id=c.id WHERE co.learner_id=1""")
        ]
        notes = dict(
            db.execute("SELECT name,value FROM field_notes WHERE learner_id=1")
        )
        if course is not None:
            if course != active_course(db):
                raise HTTPException(409, "Course changed.")
            prefix = f"p{course}/"
            legacy_notes = {
                k: v for k, v in notes.items() if "/" not in k and course == 3
            }
            notes = {
                k[len(prefix) :]: v for k, v in notes.items() if k.startswith(prefix)
            }
            notes = {**legacy_notes, **notes}
            for r in runs:
                if course == 3 and r["scene"] in fieldwork.SCENES:
                    r["scene"] = passport.key_for(course, r["scene"])
            runs = [r for r in runs if passport.course_of(r["scene"]) == course]
            skills = [s for s in skills if s["course"] == COURSES[course][0]]
        lesson_review = []
        for row in db.execute(
            "SELECT response FROM submissions ORDER BY rowid DESC LIMIT 150"
        ):
            graded = json.loads(row[0])
            if not graded["correct"]:
                item = graded["session"].get("exercise")
                if item and item["kind"] != "match":
                    lesson_review.append(
                        {
                            "clue": item.get("text", item["prompt"]),
                            "term": graded["solution"],
                            "reason": item["prompt"],
                        }
                    )
        return {
            "runs": runs,
            "skills": skills,
            "lesson_review": lesson_review,
            "notes": notes,
            "week_start": (today() - timedelta(days=6)).isoformat(),
        }


class JournalHint(BaseModel):
    term: str = Field(min_length=1, max_length=256)


@app.api_route("/api/hints/{activity}/{run}/{position}", methods=["GET", "POST"])
def question_hint(
    activity: Literal["lesson", "field", "journal"],
    run: UUID,
    position: int,
    request: Request,
    scene: str = "",
    body: JournalHint | None = None,
):
    spend = request.method == "POST"
    if (
        position < 0
        or len(scene) > 64
        or (spend and activity == "journal" and not body)
    ):
        raise HTTPException(400, "Invalid hint request.")
    scope = f"{activity}/{run}/{scene}/{position}"
    with learner_database(request, write=spend) as db:
        if activity == "lesson":
            attempt_row = db.execute(
                "SELECT mode FROM attempts WHERE id=? AND learner_id=1", (str(run),)
            ).fetchone()
            if attempt_row and attempt_row["mode"] == "legendary":
                raise HTTPException(403, "Hints are disabled in Legendary mode.")
        clue = (
            hints.current_clue(
                db, activity, str(run), position, scene, body.term if body else ""
            )
            if spend
            else None
        )
        return hints.wallet(db, scope, clue)


class ShopOrder(BaseModel):
    item: Literal["freeze", "xp_boost", "outfit_explorer", "outfit_crown", "amulet"]


@app.post("/api/shop/buy")
def shop_buy(body: ShopOrder, request: Request):
    with learner_database(request, write=True) as db:
        return rules.buy_shop_item(db, body.item, today())


@app.post("/api/shop/claim-wager")
def shop_claim_wager(request: Request):
    with learner_database(request, write=True) as db:
        return rules.claim_wager(db, today())


@app.post("/api/gems/claim")
def gems_claim(request: Request):
    with learner_database(request, write=True) as db:
        return rules.claim_daily_gems(db)


@app.post("/api/quests/{quest_id}/claim")
def quest_claim(quest_id: str, request: Request):
    with learner_database(request, write=True) as db:
        return rules.claim_quest(db, today(), quest_id)


class GoalUpdate(BaseModel):
    goal: int


@app.post("/api/settings/goal")
def update_goal(body: GoalUpdate, request: Request):
    with learner_database(request, write=True) as db:
        return rules.set_daily_goal(db, body.goal)


class PracticeStart(BaseModel):
    kind: Literal["unit_test_out", "heart_practice", "listening", "weak_words"]
    course_id: int = 1
    target_id: int = 0


class PracticeFinish(BaseModel):
    answers: list[str] = Field(max_length=20)


@app.post("/api/practice/start")
def practice_start(body: PracticeStart, request: Request):
    with learner_database(request, write=True) as db:
        return rules.start_practice_session(db, body.kind, body.course_id, body.target_id)


@app.post("/api/practice/{practice_id}/finish")
def practice_finish(practice_id: UUID, body: PracticeFinish, request: Request):
    with learner_database(request, write=True) as db:
        return rules.finish_practice_session(db, str(practice_id), body.answers, today())


@app.post("/api/stories/{story_key}/complete")
def story_complete(story_key: str, request: Request):
    if len(story_key) > 64:
        raise HTTPException(400, "Invalid story key.")
    with learner_database(request, write=True) as db:
        return rules.complete_story(db, story_key, today())


class BookmarkCreate(BaseModel):
    course_id: int
    phrase: str = Field(min_length=1, max_length=240)
    translation: str = Field(min_length=1, max_length=240)


@app.post("/api/bookmarks")
def bookmark_add(body: BookmarkCreate, request: Request):
    with learner_database(request, write=True) as db:
        return rules.add_bookmark(db, body.course_id, body.phrase, body.translation)


@app.post("/api/bookmarks/{bookmark_id}/delete")
def bookmark_delete(bookmark_id: int, request: Request, course_id: int = 1):
    with learner_database(request, write=True) as db:
        return rules.remove_bookmark(db, bookmark_id, course_id)


class FriendAdd(BaseModel):
    name: str = Field(min_length=1, max_length=32)
    xp: int = Field(default=0, ge=0, le=1000000)
    streak: int = Field(default=0, ge=0, le=3650)
    course: str = Field(default="Italian", max_length=32)


@app.post("/api/friends/add")
def friend_add(body: FriendAdd, request: Request):
    with learner_database(request, write=True) as db:
        return rules.add_friend(db, body.name, body.xp, body.streak, body.course)


@app.post("/api/friends/remove")
def friend_remove(body: FriendAdd, request: Request):
    with learner_database(request, write=True) as db:
        return rules.remove_friend(db, body.name)


class ClassroomAction(BaseModel):
    name: str = Field(default="", max_length=48)
    code: str = Field(default="", max_length=24)


@app.post("/api/classroom/create")
def classroom_create(body: ClassroomAction, request: Request):
    with learner_database(request, write=True) as db:
        return rules.create_classroom(db, body.name)


@app.post("/api/classroom/join")
def classroom_join(body: ClassroomAction, request: Request):
    with learner_database(request, write=True) as db:
        return rules.join_classroom(db, body.code, body.name or None)


site = Path(os.environ.get("FRONTEND_DIST", ROOT.parent / "frontend" / "out"))
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="site")
