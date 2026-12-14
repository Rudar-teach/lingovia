"""Store each browser's small SQLite database as a private, versioned blob."""

import os
import sqlite3
from contextlib import closing, contextmanager
from uuid import UUID
from functools import lru_cache
from time import monotonic

import httpx
from fastapi import HTTPException

from .seed import populate, today

http = httpx.Client(
    timeout=httpx.Timeout(15, connect=4),
    limits=httpx.Limits(max_connections=32, max_keepalive_connections=12),
)


def account_storage_available():
    return _probe_account_storage(int(monotonic() // 60))


@lru_cache(maxsize=2)
def _probe_account_storage(minute):
    """Check private store access without reading any learner record."""
    store = os.environ.get("LINGOVIA_BLOB_STORE_ID")
    token = os.environ.get("BLOB_READ_WRITE_TOKEN")
    if not store or not token:
        return False
    try:
        response = http.get(
            f"https://{store}.private.blob.vercel-storage.com/.lingovia-health?cache=0",
            headers={"Authorization": f"Bearer {token}"}, timeout=3,
        )
        return response.status_code in (200, 404)
    except httpx.RequestError:
        return False


_UNAVAILABLE = "Saved accounts are temporarily unavailable. Try the browser demo."


def _blob_config():
    store = os.environ.get("LINGOVIA_BLOB_STORE_ID")
    token = os.environ.get("BLOB_READ_WRITE_TOKEN")
    if not store or not token:
        raise HTTPException(503, _UNAVAILABLE)
    return store, token


def read_snapshot(path, authorization):
    store, _ = _blob_config()
    # Private Blob's cache=0 mode reads the latest committed version.
    url = f"https://{store}.private.blob.vercel-storage.com/{path}?cache=0"
    # Conditions on PUT use the identity representation's strong ETag.
    try:
        response = http.get(url, headers={**authorization, "Accept-Encoding": "identity"})
    except httpx.RequestError:
        raise HTTPException(503, _UNAVAILABLE) from None
    if response.status_code == 404:
        return None, None
    if response.status_code in (402, 403, 500, 502, 503, 504):
        raise HTTPException(503, _UNAVAILABLE)
    response.raise_for_status()
    return response.content, response.headers["ETag"]


def write_snapshot(path, authorization, snapshot, etag, ttl_days=30):
    headers = {
        **authorization,
        "x-api-version": "13",
        "x-vercel-blob-access": "private",
        "x-content-type": "application/octet-stream",
        "x-add-random-suffix": "0",
        "x-ttl-days": str(ttl_days),
        "x-allow-overwrite": "1" if etag else "0",
    }
    if etag:
        headers["x-if-match"] = etag
    try:
        response = http.put(
            "https://vercel.com/api/blob", params={"pathname": path}, content=snapshot, headers=headers
        )
    except httpx.RequestError:
        raise HTTPException(503, _UNAVAILABLE) from None
    if response.status_code in (402, 403, 500, 502, 503, 504):
        raise HTTPException(503, _UNAVAILABLE)
    if response.status_code in (409, 412):
        raise HTTPException(409, "Progress changed in another tab. Refresh and retry.")
    response.raise_for_status()


@contextmanager
def hosted_database(visitor: UUID | str, write=False, create=False, namespace="learners"):
    _, token = _blob_config()
    path = f"{namespace}/{visitor}.sqlite3"
    authorization = {"Authorization": "Bearer " + token}
    snapshot, etag = read_snapshot(path, authorization)
    with closing(sqlite3.connect(":memory:", isolation_level=None)) as db:
        if snapshot is not None:
            db.deserialize(snapshot)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("BEGIN")
        if snapshot is None:
            if not create:
                raise HTTPException(401, "Your learning session expired. Refresh to begin again.")
            populate(db, today())
        elif db.execute("PRAGMA user_version").fetchone()[0] < 9:
            populate(db, today())
            write = True
        db.execute("PRAGMA user_version = 9")
        yield db
        db.commit()
        if snapshot is None or (write and db.total_changes):
            write_snapshot(path, authorization, db.serialize(), etag)


def delete_learner(visitor: UUID | str, namespace="learners"):
    store, token = _blob_config()
    url = f"https://{store}.private.blob.vercel-storage.com/{namespace}/{visitor}.sqlite3"
    try:
        response = http.post(
            "https://vercel.com/api/blob/delete",
            json={"urls": [url]},
            headers={
                "x-api-version": "13",
                "Authorization": "Bearer " + token,
            },
        )
    except httpx.RequestError:
        raise HTTPException(503, _UNAVAILABLE) from None
    if response.status_code in (402, 403, 500, 502, 503, 504):
        raise HTTPException(503, _UNAVAILABLE)
    response.raise_for_status()
