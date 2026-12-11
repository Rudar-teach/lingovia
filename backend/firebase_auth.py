"""Verify Firebase ID tokens against Google's public JWK set."""

import json
import os
import re
import time
from threading import Lock

import httpx
import jwt
from fastapi import HTTPException
from jwt.algorithms import RSAAlgorithm

from .hosted_db import http

JWKS_URL = (
    "https://www.googleapis.com/service_accounts/v1/jwk/"
    "securetoken@system.gserviceaccount.com"
)
DEFAULT_PROJECT_ID = "lingovia-7d2ca"

_cache_lock = Lock()
_keys: dict[str, object] = {}
_expires_at = 0.0
_last_fetch = 0.0


def project_id() -> str:
    """Return the configured Firebase project ID."""
    pid = os.environ.get("FIREBASE_PROJECT_ID", DEFAULT_PROJECT_ID).strip()
    if not pid:
        raise HTTPException(503, "Google sign-in is not configured.")
    return pid


def _parse_max_age(header: str) -> int:
    match = re.search(r"max-age=(\d+)", header or "", re.IGNORECASE)
    if not match:
        return 300
    return max(60, min(86400, int(match.group(1))))


def _fetch_keys() -> dict[str, object]:
    global _keys, _expires_at, _last_fetch
    try:
        response = http.get(JWKS_URL, timeout=5)
        response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Google sign-in is temporarily unavailable.") from None

    parsed: dict[str, object] = {}
    for entry in payload.get("keys", []):
        kid = entry.get("kid")
        if isinstance(kid, str) and kid:
            parsed[kid] = RSAAlgorithm.from_jwk(json.dumps(entry))
    if not parsed:
        raise HTTPException(503, "Google sign-in keys are unavailable.")

    ttl = _parse_max_age(response.headers.get("cache-control", ""))
    now = time.time()
    _keys = parsed
    _expires_at = now + ttl
    _last_fetch = now
    return _keys


def _public_key(kid: str) -> object | None:
    now = time.time()
    with _cache_lock:
        if now >= _expires_at or not _keys:
            _fetch_keys()
        key = _keys.get(kid)
        if key is None and now - _last_fetch >= 10:
            _fetch_keys()
            key = _keys.get(kid)
        return key


def _display_name(claims: dict) -> str:
    raw = claims.get("name") or ""
    if not isinstance(raw, str) or not raw.strip():
        email = claims.get("email") or ""
        raw = email.split("@", 1)[0] if isinstance(email, str) else ""
    cleaned = " ".join("".join(ch for ch in raw if ch.isprintable()).split())
    return cleaned[:32].strip() or "Google learner"


def verify_firebase_token(id_token: str) -> dict[str, str]:
    """Validate a Firebase ID token and return normalized Google user claims."""
    if not isinstance(id_token, str) or not 10 <= len(id_token) <= 4096:
        raise HTTPException(401, "Invalid Google sign-in token.")
    try:
        header = jwt.get_unverified_header(id_token)
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid Google sign-in token.") from None

    kid = header.get("kid")
    if header.get("alg") != "RS256" or not isinstance(kid, str) or not kid:
        raise HTTPException(401, "Invalid Google sign-in token.")

    key = _public_key(kid)
    if key is None:
        raise HTTPException(401, "Invalid Google sign-in token.")

    pid = project_id()
    try:
        claims = jwt.decode(
            id_token,
            key=key,
            algorithms=["RS256"],
            audience=pid,
            issuer=f"https://securetoken.google.com/{pid}",
            leeway=60,
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Your Google sign-in expired. Please try again.") from None
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid Google sign-in token.") from None

    sub = claims.get("sub")
    if not isinstance(sub, str) or not 1 <= len(sub) <= 128:
        raise HTTPException(401, "Invalid Google sign-in token.")
    auth_time = claims.get("auth_time")
    if auth_time is not None and (
        not isinstance(auth_time, (int, float)) or auth_time > time.time() + 60
    ):
        raise HTTPException(401, "Invalid Google sign-in token.")
    firebase_info = claims.get("firebase")
    if not isinstance(firebase_info, dict) or firebase_info.get("sign_in_provider") != "google.com":
        raise HTTPException(401, "Sign in with Google to continue.")

    return {
        "uid": sub,
        "email": claims.get("email") if isinstance(claims.get("email"), str) else "",
        "name": _display_name(claims),
    }
