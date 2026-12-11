"""Learner accounts have a separate storage namespace from anonymous demo cookies."""

import hashlib
import hmac
import os
import re
import secrets
import time
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, StrictBool

from .catalog import COURSES
from .db import ROOT, database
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
    value = request.cookies.get(COOKIE, "")
    if re.fullmatch(r"[a-f0-9]{64}\.[a-f0-9]{64}", value):
        return value.split(".")
    return None


def local_file(key):
    path = Path(os.environ.get("DATABASE_PATH", ROOT / "data" / "lingovia.sqlite3"))
    return path.parent / (path.stem + "-accounts") / (key + ".sqlite3")


@contextmanager
def account_db(key, write=False, create=False):
    if HOSTED:
        with hosted_database(key, write, create, namespace="accounts") as db:
            yield db
        return
    path = local_file(key)
    if not create and not path.exists():
        raise HTTPException(401, "Sign in again.")
    with database(write, path) as db:
        if (
            create
            or not db.execute("SELECT 1 FROM sqlite_master WHERE name='heart_clock'").fetchone()
        ):
            populate(db, today())
        yield db


@contextmanager
def signed_in(request, write=False):
    account = identity(request)
    if not account:
        raise HTTPException(401, "Sign in again.")
    key, token = account
    with account_db(key, write) as db:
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


def set_session(db, key, response):
    token = secrets.token_hex(32)
    now = int(time.time())
    db.execute("DELETE FROM login_sessions WHERE expires<=?", (now,))
    db.execute("INSERT INTO login_sessions VALUES (?,?)", (fingerprint(token), now + LIFETIME))
    response.set_cookie(
        COOKIE, key + "." + token, max_age=LIFETIME, httponly=True, samesite="strict", secure=HOSTED
    )


@router.post("/signup", status_code=201)
def signup(body: Registration, response: Response, request: Request):
    if not body.adult or not body.accepted or body.course_id not in COURSES:
        raise HTTPException(400, "Select a course and confirm eligibility and terms.")
    if not allow_request("signup:" + request.state.client_key, 10, 300):
        raise HTTPException(429, "Please try again later.")
    key = fingerprint(body.username.lower())
    with account_db(key, True, True) as db:
        if db.execute("SELECT 1 FROM account").fetchone():
            raise HTTPException(409, "Choose another username or log in.")
        salt = secrets.token_bytes(16)
        db.execute(
            "INSERT INTO account VALUES (1,?,?,?)",
            (body.username, salt, password_digest(body.password, salt)),
        )
        # Sample history belongs only to the guest demo.
        for table in ("completions", "activity", "learner_achievements"):
            db.execute(f"DELETE FROM {table}")
        db.execute("UPDATE learners SET name=?,xp=0 WHERE id=1", (body.username,))
        db.execute("UPDATE enrollment SET course_id=? WHERE learner_id=1", (body.course_id,))
        db.execute("INSERT INTO consent VALUES(1,?,?,0)", (POLICY, datetime.now(UTC).isoformat()))
        set_session(db, key, response)
    return {"username": body.username}


@router.post("/login")
def login(body: Credentials, request: Request, response: Response):
    if not allow_request("login:" + request.state.client_key, 24, 300):
        raise HTTPException(429, "Too many sign-in attempts. Try again later.")
    key = fingerprint(body.username.lower())
    invalid = HTTPException(401, "Incorrect username or password.")
    try:
        with account_db(key, True) as db:
            row = db.execute("SELECT username,salt,digest FROM account WHERE id=1").fetchone()
            if not row:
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
        if exc.status_code != 401:
            raise
        password_digest(body.password, b"lingovia-no-user")
    raise invalid


@router.post("/logout")
def logout(request: Request, response: Response):
    account = identity(request)
    if account:
        try:
            with account_db(account[0], True) as db:
                db.execute(
                    "DELETE FROM login_sessions WHERE token_hash=?", (fingerprint(account[1]),)
                )
        except HTTPException as exc:
            if exc.status_code != 401:
                raise
    response.delete_cookie(COOKIE, httponly=True, secure=HOSTED, samesite="strict")
    return {"logged_out": True}


def erase_account(request, response):
    key, _ = identity(request)
    with signed_in(request, True) as db:
        # Revoke all sessions before releasing the write transaction.
        db.execute("DELETE FROM login_sessions")
    if HOSTED:
        delete_learner(key, namespace="accounts")
    else:
        local_file(key).unlink(missing_ok=True)
    response.delete_cookie(COOKIE, httponly=True, secure=HOSTED, samesite="strict")
