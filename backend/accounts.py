"""Learner accounts have a separate storage namespace from anonymous demo cookies."""

import hashlib
import hmac
import os
import re
import secrets
import time
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, StrictBool

from . import guest_recovery
from .catalog import COURSES
from .db import ROOT, database
from .firebase_auth import verify_firebase_token
from .hosted_db import delete_learner, hosted_database
from .security import allow_request, password_digest
from .seed import populate, today

router = APIRouter(prefix="/api/auth")
COOKIE = "lingovia_account"
POLICY = "2026-12-12.2"
LIFETIME = 30 * 86400
HOSTED = os.environ.get("VERCEL") == "1"


def fingerprint(text):
    return hashlib.sha256(text.encode()).hexdigest()


def identity(request):
    if getattr(request.state, "practice", None):
        return request.state.practice[0], "", "practice"
    value = request.cookies.get(COOKIE, "")
    if re.fullmatch(r"demo\.[a-f0-9]{64}\.[a-f0-9]{64}", value):
        _, key, token = value.split(".")
        return key, token, "demos"
    if re.fullmatch(r"[a-f0-9]{64}\.[a-f0-9]{64}", value):
        key, token = value.split(".")
        return key, token, "accounts"
    return None


def is_demo(request):
    account = identity(request)
    return bool(account and (
        account[2] == "demos"
        or (account[2] == "practice" and request.state.practice[3])
    ))


def demo_lesson(db):
    return db.execute(
        """SELECT l.id, s.title FROM lessons l JOIN skills s ON l.skill_id=s.id
           JOIN units u ON u.id=s.unit_id
           WHERE u.course_id=(SELECT course_id FROM enrollment WHERE learner_id=1)
           ORDER BY s.id LIMIT 1 OFFSET 2"""
    ).fetchone()


def local_file(key, namespace="accounts"):
    path = Path(os.environ.get("DATABASE_PATH", ROOT / "data" / "lingovia.sqlite3"))
    return path.parent / f"{path.stem}-{namespace}" / f"{key}.sqlite3"


@contextmanager
def account_db(key, write=False, create=False, namespace="accounts"):
    if HOSTED:
        with hosted_database(key, write, create, namespace=namespace) as db:
            yield db
        return
    path = local_file(key, namespace)
    if not create and not path.exists():
        raise HTTPException(401, "Sign in again.")
    with database(write, path) as db:
        if (
            create
            or not db.execute("SELECT 1 FROM sqlite_master WHERE name='hint_wallet'").fetchone()
            or not db.execute("SELECT 1 FROM sqlite_master WHERE name='timed_runs'").fetchone()
            or not db.execute("SELECT 1 FROM sqlite_master WHERE name='learner_inventory'").fetchone()
            or not db.execute("SELECT 1 FROM sqlite_master WHERE name='gem_rewards'").fetchone()
            or not db.execute("SELECT 1 FROM skills WHERE id=747").fetchone()
            or db.execute(
                "SELECT 1 FROM exercises WHERE lesson_id=203 AND answers LIKE ?",
                ('%I am looking for the train%',),
            ).fetchone()
        ):
            populate(db, today())
        yield db


@contextmanager
def signed_in(request, write=False):
    account = identity(request)
    if not account:
        raise HTTPException(401, "Sign in again.")
    key, token, namespace = account
    if namespace == "practice":
        with guest_recovery.database(request, write) as db:
            yield db
        return
    with account_db(key, write, namespace=namespace) as db:
        row = db.execute(
            "SELECT 1 FROM login_sessions WHERE token_hash=? AND expires>?",
            (fingerprint(token), int(time.time())),
        ).fetchone()
        if not row:
            raise HTTPException(401, "Your sign-in expired.")
        yield db


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_]+$")
    password: str = Field(min_length=1, max_length=128)


class Registration(Credentials):
    password: str = Field(min_length=12, max_length=128)
    course_id: int
    adult: StrictBool
    accepted: StrictBool
    migrate_demo: StrictBool = False


class GoogleAuth(BaseModel):
    id_token: str = Field(min_length=10, max_length=4096)
    course_id: int | None = None
    adult: StrictBool = False
    accepted: StrictBool = False
    migrate_demo: StrictBool = False


class DemoStart(BaseModel):
    course_id: int = 1


def set_session(db, key, response, namespace="accounts"):
    if HOSTED:
        guest_recovery.clear(response)
    token = secrets.token_hex(32)
    now = int(time.time())
    db.execute("DELETE FROM login_sessions WHERE expires<=?", (now,))
    db.execute("INSERT INTO login_sessions VALUES (?,?)", (fingerprint(token), now + LIFETIME))
    prefix = "demo." if namespace == "demos" else ""
    response.set_cookie(
        COOKIE,
        f"{prefix}{key}.{token}",
        max_age=LIFETIME,
        httponly=True,
        samesite="strict",
        secure=HOSTED,
    )


def _copy_demo_rows(target_db, demo_db):
    demo_learner = demo_db.execute("SELECT xp, gems, goal FROM learners WHERE id=1").fetchone()
    if demo_learner:
        target_db.execute(
            "UPDATE learners SET xp=?, gems=?, goal=? WHERE id=1",
            (demo_learner["xp"], demo_learner["gems"], demo_learner["goal"]),
        )
    for row in demo_db.execute("SELECT skill_id, day FROM completions WHERE learner_id=1"):
        target_db.execute("INSERT OR IGNORE INTO completions VALUES (1,?,?)", (row["skill_id"], row["day"]))
    for row in demo_db.execute("SELECT skill_id, day FROM legendary_completions WHERE learner_id=1"):
        target_db.execute("INSERT OR IGNORE INTO legendary_completions VALUES (1,?,?)", (row["skill_id"], row["day"]))
    for row in demo_db.execute("SELECT skill_id, crowns FROM skill_crowns WHERE learner_id=1"):
        target_db.execute("INSERT OR REPLACE INTO skill_crowns VALUES (1,?,?)", (row["skill_id"], row["crowns"]))
    for row in demo_db.execute("SELECT day, xp FROM activity WHERE learner_id=1"):
        target_db.execute("INSERT OR REPLACE INTO activity VALUES (1,?,?)", (row["day"], row["xp"]))
    for row in demo_db.execute("SELECT * FROM timed_runs WHERE learner_id=1"):
        target_db.execute(
            "INSERT OR IGNORE INTO timed_runs VALUES (?,?,?,?,?,?,?,?,?,?)",
            tuple(row),
        )
    for row in demo_db.execute("SELECT course_id, phrase, translation, created_at FROM bookmarks WHERE learner_id=1"):
        target_db.execute(
            "INSERT OR IGNORE INTO bookmarks(learner_id,course_id,phrase,translation,created_at) VALUES (1,?,?,?,?)",
            (row["course_id"], row["phrase"], row["translation"], row["created_at"]),
        )


def _copy_demo_progress(request, target_db):
    acct = identity(request)
    if not acct:
        return
    key, token, namespace = acct
    if namespace == "practice":
        practice = getattr(request.state, "practice", None)
        if not practice or not practice[3]:
            return
        with guest_recovery.database(request, False) as demo_db:
            _copy_demo_rows(target_db, demo_db)
        return
    if namespace != "demos":
        return
    try:
        with account_db(key, False, namespace=namespace) as demo_db:
            valid = demo_db.execute(
                "SELECT 1 FROM login_sessions WHERE token_hash=? AND expires>?",
                (fingerprint(token), int(time.time())),
            ).fetchone()
            if not valid:
                return
            _copy_demo_rows(target_db, demo_db)
    except HTTPException:
        return


def _initialize_learner(db, display_name, salt, digest, course_id):
    db.execute("INSERT INTO account VALUES (1,?,?,?)", (display_name, salt, digest))
    # Sample history belongs only to the guest demo unless migrated explicitly.
    for table in ("completions", "activity", "learner_achievements", "skill_crowns"):
        db.execute(f"DELETE FROM {table}")
    db.execute("UPDATE learners SET name=?,xp=0 WHERE id=1", (display_name,))
    db.execute("UPDATE enrollment SET course_id=? WHERE learner_id=1", (course_id,))
    db.execute("INSERT INTO consent VALUES(1,?,?,0)", (POLICY, datetime.now(UTC).isoformat()))


def _initialize_demo(db, course_id):
    db.execute("INSERT INTO account VALUES (1,'Demo visitor',?,?)", (b"", b"demo"))
    db.execute("UPDATE learners SET name='Demo visitor' WHERE id=1")
    db.execute("INSERT INTO consent VALUES(1,?,?,0)", (POLICY, datetime.now(UTC).isoformat()))
    select_demo_course(db, course_id)


def select_demo_course(db, course_id):
    db.execute("UPDATE enrollment SET course_id=? WHERE learner_id=1", (course_id,))
    if course_id != 1:
        day = today()
        db.executemany(
            "INSERT OR IGNORE INTO completions VALUES (1,?,?)",
            [
                (course_id * 100 + 1, (day - timedelta(days=1)).isoformat()),
                (course_id * 100 + 2, day.isoformat()),
            ],
        )


@router.post("/demo")
def start_demo(response: Response, request: Request, body: DemoStart | None = None):
    course_id = body.course_id if body else 1
    if course_id not in COURSES:
        raise HTTPException(400, "Select a valid course.")
    if not allow_request("demo:" + request.state.client_key, 30, 300):
        raise HTTPException(429, "Too many demo requests. Try again later.")
    current = identity(request)
    if current and (
        current[2] == "demos"
        or (current[2] == "practice" and request.state.practice[3])
    ):
        try:
            with signed_in(request, True) as db:
                current_course = db.execute("SELECT course_id FROM enrollment WHERE learner_id=1").fetchone()[0]
                if course_id != current_course and db.execute(
                    "SELECT 1 FROM attempts WHERE learner_id=1 AND lesson_id=? AND mode='normal'",
                    (demo_lesson(db)["id"],),
                ).fetchone():
                    raise HTTPException(409, "Your demo lesson has started. Sign in to try another language.")
                select_demo_course(db, course_id)
            return {"username": "Demo visitor", "demo": True, "course_id": course_id}
        except HTTPException as error:
            if error.status_code not in (401, 503):
                raise
    key = fingerprint("demo:" + secrets.token_hex(32))
    try:
        with account_db(key, True, True, namespace="demos") as db:
            _initialize_demo(db, course_id)
            set_session(db, key, response, namespace="demos")
    except HTTPException as error:
        if error.status_code != 503 or not HOSTED:
            raise
        with guest_recovery.database(request, True, key) as db:
            _initialize_demo(db, course_id)
    return {"username": "Demo visitor", "demo": True, "course_id": course_id}


@router.post("/signup", status_code=201)
def signup(body: Registration, response: Response, request: Request):
    if not body.adult or not body.accepted or body.course_id not in COURSES:
        raise HTTPException(400, "Select a course and confirm eligibility and terms.")
    if not allow_request("signup:" + request.state.client_key, 10, 300):
        raise HTTPException(429, "Please try again later.")
    key = fingerprint(body.username.lower())
    try:
        with account_db(key, True, True) as db:
            if db.execute("SELECT 1 FROM account").fetchone():
                raise HTTPException(409, "Choose another username or log in.")
            salt = secrets.token_bytes(16)
            _initialize_learner(
                db, body.username, salt, password_digest(body.password, salt), body.course_id
            )
            if body.migrate_demo:
                _copy_demo_progress(request, db)
            set_session(db, key, response)
    except HTTPException as error:
        if error.status_code != 503 or not HOSTED:
            raise
        with guest_recovery.database(
            request, True, key, display_name=body.username, is_demo=False
        ) as db:
            _initialize_learner(db, body.username, b"", b"", body.course_id)
            if body.migrate_demo:
                _copy_demo_progress(request, db)
    return {"username": body.username}


@router.post("/google")
def google_auth(body: GoogleAuth, request: Request, response: Response):
    if not allow_request("google:" + request.state.client_key, 24, 300):
        raise HTTPException(429, "Too many sign-in attempts. Try again later.")
    user = verify_firebase_token(body.id_token)
    key = fingerprint("firebase:" + user["uid"])
    blob_unavailable = False
    try:
        with account_db(key, True) as db:
            row = db.execute("SELECT username FROM account WHERE id=1").fetchone()
            if row:
                set_session(db, key, response)
                return {"username": row["username"], "needs_consent": False}
    except HTTPException as exc:
        if exc.status_code == 503 and HOSTED:
            blob_unavailable = True
        elif exc.status_code != 401:
            raise
    if blob_unavailable:
        practice = getattr(request.state, "practice", None)
        if practice and practice[0] == key and not practice[3]:
            return {"username": practice[2], "needs_consent": False}
    if not body.adult or not body.accepted:
        return {"username": None, "needs_consent": True, "display_name": user["name"]}
    course_id = body.course_id or 2
    if course_id not in COURSES:
        raise HTTPException(400, "Select a valid course.")
    if not blob_unavailable:
        try:
            with account_db(key, True, True) as db:
                if not db.execute("SELECT 1 FROM account").fetchone():
                    _initialize_learner(db, user["name"], b"", b"", course_id)
                    if body.migrate_demo:
                        _copy_demo_progress(request, db)
                row = db.execute("SELECT username FROM account WHERE id=1").fetchone()
                set_session(db, key, response)
            return {"username": row["username"], "needs_consent": False}
        except HTTPException as exc:
            if exc.status_code != 503 or not HOSTED:
                raise
    with guest_recovery.database(
        request, True, key, display_name=user["name"], is_demo=False
    ) as db:
        _initialize_learner(db, user["name"], b"", b"", course_id)
        if body.migrate_demo:
            _copy_demo_progress(request, db)
    return {"username": user["name"], "needs_consent": False}


@router.post("/login")
def login(body: Credentials, request: Request, response: Response):
    if not allow_request("login:" + request.state.client_key, 24, 300):
        raise HTTPException(429, "Too many sign-in attempts. Try again later.")
    key = fingerprint(body.username.lower())
    invalid = HTTPException(401, "Incorrect username or password.")
    try:
        with account_db(key, True) as db:
            row = db.execute("SELECT username,salt,digest FROM account WHERE id=1").fetchone()
            if not row or not row["salt"] or not row["digest"]:
                raise invalid
            minute = int(time.time()) // 300
            limit = db.execute("SELECT bucket, failures FROM login_limit WHERE id=1").fetchone()
            failures = limit[1] if limit and limit[0] == minute else 0
            if failures >= 10:
                raise HTTPException(429, "Too many sign-in attempts. Try again in five minutes.")
            valid = hmac.compare_digest(password_digest(body.password, row["salt"]), row["digest"])
            db.execute(
                "INSERT OR REPLACE INTO login_limit VALUES (1,?,?)",
                (minute, 0 if valid else failures + 1),
            )
            if valid:
                set_session(db, key, response)
                return {"username": row["username"]}
    except HTTPException as exc:
        if exc.status_code == 503 and HOSTED:
            raise HTTPException(
                503,
                "Password login is temporarily unavailable while cloud storage is paused. Use Continue with Google or Create account.",
            )
        if exc.status_code != 401:
            raise
        password_digest(body.password, b"lingovia-no-user")
    raise invalid


@router.post("/logout")
def logout(request: Request, response: Response):
    if getattr(request.state, "practice", None):
        request.state.practice_update = ""
        return {"logged_out": True}
    account = identity(request)
    if account:
        key, token, namespace = account
        try:
            with account_db(key, True, namespace=namespace) as db:
                db.execute(
                    "DELETE FROM login_sessions WHERE token_hash=?", (fingerprint(token),)
                )
        except HTTPException as exc:
            if exc.status_code != 401:
                raise
    response.delete_cookie(COOKIE, httponly=True, secure=HOSTED, samesite="strict")
    return {"logged_out": True}


def erase_account(request, response):
    if getattr(request.state, "practice", None):
        request.state.practice_update = ""
        return
    key, _, namespace = identity(request)
    with signed_in(request, True) as db:
        # Revoke all sessions before releasing the write transaction.
        db.execute("DELETE FROM login_sessions")
    if HOSTED:
        delete_learner(key, namespace=namespace)
    else:
        local_file(key, namespace).unlink(missing_ok=True)
    response.delete_cookie(COOKIE, httponly=True, secure=HOSTED, samesite="strict")
