"""Owner-only, read-only course inspection and lightweight request throttling."""

import hashlib
import hmac
import logging
import os
import secrets
import sqlite3
import time
from collections import OrderedDict
from contextlib import closing
from getpass import getpass
from html import escape
from threading import Lock
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials

from .hosted_db import http, read_snapshot, write_snapshot
from .seed import populate, today

router = APIRouter()
basic = HTTPBasic(auto_error=False)
buckets = OrderedDict()
lock = Lock()


def _shared_limit(key, limit, seconds):
    endpoint = os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL")
    token = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
    if not (endpoint and token):
        return None
    window = int(time.time()) // seconds
    redis_key = f"lingovia:rl:{key}:{window}"
    headers = {"Authorization": "Bearer " + token}
    try:
        resp = http.post(endpoint, json=["INCR", redis_key], headers=headers, timeout=1.5)
        resp.raise_for_status()
        count = int(resp.json().get("result", 0))
        if count == 1:
            http.post(endpoint, json=["EXPIRE", redis_key, seconds + 5], headers=headers, timeout=1.5)
        return count <= limit
    except (httpx.HTTPError, ValueError):
        return None


def allow_request(key, limit, seconds=60):
    window = int(time.time()) // seconds
    with lock:
        old_window, count = buckets.pop(key, (window, 0))
        count = count + 1 if old_window == window else 1
        buckets[key] = (window, count)
        if len(buckets) > 4096:
            buckets.popitem(last=False)
        if count > limit:
            return False
    shared = _shared_limit(key, limit, seconds)
    return True if shared is None else shared


def password_digest(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)


def verify_owner(credentials: Annotated[HTTPBasicCredentials | None, Depends(basic)]):
    name = os.getenv("LINGOVIA_ADMIN_USERNAME")
    verifier = os.getenv("LINGOVIA_ADMIN_PASSWORD_HASH")
    if not name or not verifier:
        raise HTTPException(404)
    challenge = HTTPException(
        401,
        "Owner sign-in required.",
        headers={"WWW-Authenticate": 'Basic realm="Lingovia owner", charset="UTF-8"'},
    )
    if credentials is None:
        raise challenge
    if not allow_request("admin", 15):
        raise HTTPException(429, "Try again in a minute.")
    if os.getenv("VERCEL") == "1":
        # Cap credential checks across all function instances for this one owner account.
        path = f"security/owner-{int(time.time()) // 60}.txt"
        auth = {"Authorization": "Bearer " + os.environ["BLOB_READ_WRITE_TOKEN"]}
        value, etag = read_snapshot(path, auth)
        count = int(value or b"0")
        if count >= 15:
            raise HTTPException(429, "Try again in a minute.")
        write_snapshot(path, auth, str(count + 1).encode(), etag, ttl_days=1)
    try:
        salt, expected = (bytes.fromhex(value) for value in verifier.split(":", 1))
        if len(salt) != 16 or len(expected) != 32:
            raise ValueError
    except ValueError:
        raise HTTPException(503, "Owner access is unavailable.") from None
    digest = password_digest(credentials.password, salt)
    valid_password = hmac.compare_digest(digest, expected)
    if not (valid_password and hmac.compare_digest(credentials.username.encode(), name.encode())):
        logging.getLogger(__name__).warning("Owner sign-in rejected")
        raise challenge


@router.get("/admin", response_class=HTMLResponse, dependencies=[Depends(verify_owner)])
def admin(page: int = Query(1, ge=1, le=1000)):
    with closing(sqlite3.connect(":memory:")) as db:
        populate(db, today())
        rows = db.execute(
            """SELECT s.title, COUNT(e.id) FROM skills s JOIN lessons l
            ON l.skill_id=s.id JOIN exercises e ON e.lesson_id=l.id
            GROUP BY s.id ORDER BY s.id LIMIT 6 OFFSET ?""",
            ((page - 1) * 5,),
        ).fetchall()
    items = "".join(f"<li>{escape(title)} · {count} exercises</li>" for title, count in rows[:5])
    previous = f'<a href="?page={page - 1}">Previous</a>' if page > 1 else ""
    following = f'<a href="?page={page + 1}">Next</a>' if len(rows) > 5 else ""
    return HTMLResponse(
        f'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lingovia owner</title><main><h1>Course inventory</h1><p>Owner view · Italian</p><ol start="{1 + (page - 1) * 5}">{items}</ol><nav>{previous} {following}</nav><p><a href="/">Learning path</a></p></main></html>',
        headers={"Cache-Control": "private, no-store"},
    )


if __name__ == "__main__":
    password = getpass("New owner password (at least 15 characters): ")
    if not 15 <= len(password) <= 128 or not password.isascii():
        raise SystemExit("Use a 15-128 character ASCII passphrase for browser HTTP Basic sign-in.")
    salt = secrets.token_bytes(16)
    print("Set LINGOVIA_ADMIN_PASSWORD_HASH in Vercel to:")
    print(salt.hex() + ":" + password_digest(password, salt).hex())
