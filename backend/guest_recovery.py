"""Short-lived, browser-only guest progress during a Blob outage."""
import base64
import hashlib
import hmac
import json
import os
import sqlite3
import zlib
from contextlib import closing, contextmanager

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

from .seed import populate, today

COOKIE = "__Host-lingovia-practice"
TTL = 86400
# Only demo data. Never encode login credentials, sessions or account rows.
TABLES = """learners enrollment consent completions activity learner_achievements
heart_clock hint_wallet hint_receipts attempts submissions field_runs field_turns
field_notes timed_runs legendary_completions learner_inventory skill_crowns
quest_claims bookmarks story_runs friends classrooms classroom_members practice_sessions
gem_rewards""".split()


def cipher():
    secret = os.environ.get("BLOB_READ_WRITE_TOKEN") or os.environ.get("LINGOVIA_SESSION_SECRET")
    if not secret:
        raise HTTPException(503, "Temporary browser sessions are unavailable right now.")
    key = hmac.digest(secret.encode(), b"lingovia/temporary-guest/v1", hashlib.sha256)
    return Fernet(base64.urlsafe_b64encode(key))


def load(request):
    token = request.cookies.get(COOKIE)
    if token:
        try:
            raw = cipher().decrypt(token.encode(), ttl=TTL)
            parsed = json.loads(zlib.decompress(raw))
            if isinstance(parsed, list) and len(parsed) == 2:
                request.state.practice = [parsed[0], parsed[1], "Demo visitor", True]
            elif isinstance(parsed, list) and len(parsed) == 4:
                request.state.practice = parsed
        except InvalidToken:
            pass


def clear(response):
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")


def save(request, response):
    if hasattr(request.state, "practice_update"):
        token = request.state.practice_update
        response.set_cookie(COOKIE, token, max_age=TTL if token else 0,
                            secure=True, httponly=True, samesite="strict")


@contextmanager
def database(request, write, new_key=None, display_name="Demo visitor", is_demo=True):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        populate(db, today())
        if new_key is None:
            key, rows, display_name, is_demo = request.state.practice
            # Rebuild from trusted course content plus authenticated browser rows.
            for table in TABLES:
                db.execute(f"DELETE FROM {table}")
                values = rows.get(table)
                if values:
                    slots = ",".join("?" for _ in values[0])
                    db.executemany(f"INSERT INTO {table} VALUES ({slots})", values)
            db.execute(
                "INSERT INTO account VALUES (1,?,?,?)",
                (display_name, b"", b"demo" if is_demo else b"google"),
            )
        else:
            key = new_key
        db.commit()
        db.execute("PRAGMA foreign_keys=ON")
        yield db
        if not write:
            return
        rows = {}
        for table in TABLES:
            query = f"SELECT * FROM {table}"
            if table == "submissions":
                query += " ORDER BY rowid DESC LIMIT 1"
            if table in ("attempts", "practice_sessions"):
                query += " ORDER BY rowid DESC LIMIT 4"
            values = [tuple(row) for row in db.execute(query)]
            if values:
                rows[table] = values
        raw = json.dumps([key, rows, display_name, bool(is_demo)], separators=(",", ":")).encode()
        token = cipher().encrypt(zlib.compress(raw)).decode()
        if len(token) > 3900:
            raise HTTPException(409, "Temporary session is full. Exit to start again.")
        request.state.practice_update = token
