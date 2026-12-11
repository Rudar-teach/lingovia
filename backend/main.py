import os
import sqlite3
from contextlib import asynccontextmanager, closing, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StrictBool, field_validator

from . import rules
from .db import ROOT, database
from .hosted_db import delete_learner, hosted_database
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
app.add_middleware(
    CORSMiddleware,
    allow_origins=[] if on_vercel else ["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Lingovia-Action"],
)


@app.middleware("http")
async def identify_learner(request: Request, call_next):
    path = request.url.path
    if not (path.startswith("/api/") or path == "/admin"):
        return await call_next(request)
    if request.method == "POST":
        origin = request.headers.get("origin")
        local = not on_vercel and origin in ("http://localhost:3000", "http://127.0.0.1:3000")
        if request.headers.get("sec-fetch-site") == "cross-site" or (
            origin and urlsplit(origin).netloc != request.headers.get("host") and not local
        ):
            return JSONResponse({"detail": "Cross-origin action rejected."}, status_code=403)
        # A custom request header also rejects cross-site forms and simple browser requests.
        if request.headers.get("x-lingovia-action") != "1":
            return JSONResponse({"detail": "Action header required."}, status_code=403)
        length = request.headers.get("content-length", "0")
        if not length.isdigit() or int(length) > 8192:
            return JSONResponse({"detail": "Request too large."}, status_code=413)
    client = (request.headers.get("x-vercel-forwarded-for") if on_vercel else None) or (
        request.client.host if request.client else "local"
    )
    if not allow_request(client, 180):
        return JSONResponse(
            {"detail": "Too many requests. Please try again shortly."}, status_code=429
        )
    try:
        request.state.visitor = UUID(request.cookies.get("lingovia_learner", ""))
    except ValueError:
        request.state.visitor = None
    with tracer.start_as_current_span(request.method) as span:
        response = await call_next(request)
        route = request.scope.get("route")
        span.update_name(request.method + " " + getattr(route, "path", "unmatched"))
    response.headers["Cache-Control"] = "private, no-store"
    return response


@contextmanager
def learner_database(request, write=False):
    if on_vercel:
        if not request.state.visitor:
            raise HTTPException(403, "Accept the terms to save progress.")
        connection = hosted_database(request.state.visitor, write)
    else:
        connection = database(write)
    with connection as db:
        if write and not db.execute("SELECT 1 FROM consent WHERE version=?", (POLICY,)).fetchone():
            raise HTTPException(403, "Accept the current terms to save progress.")
        yield db


class Answer(BaseModel):
    exercise_id: int = Field(gt=0)
    value: str | dict[str, str]
    request_id: UUID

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


POLICY = "2026-12-12"


def preview(day):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        populate(db, day)
        return {**rules.dashboard(db, day), "consented": False, "metrics": False}


@app.get("/api/dashboard")
def dashboard(request: Request):
    if on_vercel and not request.state.visitor:
        return cached_preview(today(), preview)
    try:
        with learner_database(request) as db:
            accepted = db.execute(
                "SELECT speed_metrics FROM consent WHERE version=?", (POLICY,)
            ).fetchone()
            return {
                **rules.dashboard(db, today()),
                "consented": bool(accepted),
                "metrics": bool(accepted and accepted[0]),
            }
    except HTTPException as error:
        if error.status_code == 401:
            return cached_preview(today(), preview)
        raise


class Preferences(BaseModel):
    adult: StrictBool
    accepted: StrictBool
    metrics: StrictBool = False


@app.post("/api/privacy/accept")
def accept(body: Preferences, request: Request, response: Response):
    if not body.adult or not body.accepted:
        raise HTTPException(400, "Adult eligibility and acceptance are required.")
    visitor = request.state.visitor or uuid4()
    connection = hosted_database(visitor, write=True, create=True) if on_vercel else database(True)
    with connection as db:
        db.execute(
            "INSERT OR REPLACE INTO consent VALUES (1,?,?,?)",
            (POLICY, datetime.now(UTC).isoformat(), int(body.metrics)),
        )
    if on_vercel:
        response.set_cookie(
            "lingovia_learner",
            str(visitor),
            max_age=30 * 86400,
            httponly=True,
            secure=True,
            samesite="strict",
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
    )
    with learner_database(request) as db:
        return {
            table: [dict(row) for row in db.execute(f"SELECT * FROM {table}")] for table in tables
        }


@app.post("/api/privacy/delete")
def erase(request: Request, response: Response):
    if on_vercel and request.state.visitor:
        delete_learner(request.state.visitor)
    elif not on_vercel:
        with database(True) as db:
            for table in (
                "submissions",
                "attempts",
                "activity",
                "completions",
                "learner_achievements",
                "consent",
                "page_speed",
            ):
                db.execute(f"DELETE FROM {table}")
            db.execute("UPDATE learners SET xp=0,hearts=5 WHERE id=1")
    response.delete_cookie("lingovia_learner", secure=on_vercel, httponly=True, samesite="strict")
    return {"deleted": True}


class Timing(BaseModel):
    duration_ms: int = Field(ge=0, le=120000)


@app.post("/api/lessons/{lesson_id}/start")
def start(lesson_id: int, request: Request, timing: Timing | None = None):
    with learner_database(request, write=True) as db:
        result = rules.start(db, lesson_id)
        if timing and db.execute("SELECT 1 FROM consent WHERE speed_metrics=1").fetchone():
            db.execute(
                "INSERT INTO page_speed VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET samples=samples+1,total_ms=total_ms+excluded.total_ms",
                (timing.duration_ms,),
            )
        return result


@app.get("/api/sessions/{key}")
def session(key: UUID, request: Request):
    with learner_database(request) as db:
        return rules.state(db, str(key))


@app.post("/api/sessions/{key}/answers")
def answer(key: UUID, body: Answer, request: Request):
    with learner_database(request, write=True) as db:
        return rules.submit(
            db, str(key), body.exercise_id, body.value, str(body.request_id), today()
        )


@app.post("/api/sessions/{key}/complete")
def complete(key: UUID, request: Request):
    with learner_database(request, write=True) as db:
        return rules.complete(db, str(key), today())


@app.post("/api/hearts/refill")
def refill(request: Request):
    with learner_database(request, write=True) as db:
        db.execute("UPDATE learners SET hearts=5 WHERE id=?", (rules.LEARNER,))
        return {"hearts": 5}


site = Path(os.environ.get("FRONTEND_DIST", ROOT.parent / "frontend" / "out"))
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="site")
