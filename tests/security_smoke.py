"""Exercise the owner boundary and privacy controls using disposable local data."""

import hashlib
import os
import secrets
import socket
import tempfile
from pathlib import Path
from unittest.mock import patch

import httpx
from browser_smoke import server


def run():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    password = secrets.token_urlsafe(28)
    salt = secrets.token_bytes(16)
    verifier = (
        salt.hex() + ":" + hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000).hex()
    )
    with (
        tempfile.TemporaryDirectory() as folder,
        patch.dict(
            os.environ,
            {
                "LINGOVIA_ADMIN_USERNAME": "test-owner",
                "LINGOVIA_ADMIN_PASSWORD_HASH": verifier,
            },
        ),
        server(port, Path(folder) / "security.sqlite3"),
        httpx.Client(base_url=f"http://127.0.0.1:{port}") as client,
    ):
        assert client.get("/admin").status_code == 401
        assert client.get("/admin", auth=("test-owner", "incorrect")).status_code == 401
        assert client.get("/admin", auth=("other", password)).status_code == 401
        assert (
            "Course inventory"
            in client.get("/admin", auth=("test-owner", password)).raise_for_status().text
        )
        assert (
            "Find your way"
            in client.get("/admin?page=2", auth=("test-owner", password)).raise_for_status().text
        )
        assert client.post("/api/hearts/refill").status_code == 403
        client.headers["X-Lingovia-Action"] = "1"
        assert (
            client.post("/api/hearts/refill", headers={"Origin": "https://example.org"}).status_code
            == 403
        )
        assert client.post("/api/lessons/3/start").status_code == 401
        assert (
            client.post("/api/privacy/accept", json={"adult": False, "accepted": True}).status_code
            == 400
        )
        assert (
            client.post("/api/privacy/accept", json={"adult": True, "accepted": True}).status_code
            == 401
        )
        assert (
            client.post(
                "/api/auth/signup",
                json={
                    "username": "sec_" + secrets.token_hex(6),
                    "password": secrets.token_urlsafe(24),
                    "course_id": 1,
                    "adult": True,
                    "accepted": True,
                },
            ).status_code
            == 201
        )
        assert client.post("/api/lessons/1/start", json={"duration_ms": 500}).status_code == 200
        assert client.get("/api/privacy/export").json()["page_speed"] == []
        assert (
            client.post(
                "/api/privacy/accept", json={"adult": True, "accepted": True, "metrics": True}
            ).status_code
            == 200
        )
        client.post("/api/lessons/1/start", json={"duration_ms": 500}).raise_for_status()
        assert client.get("/api/privacy/export").json()["page_speed"][0]["total_ms"] == 500
        assert client.post("/api/privacy/delete").status_code == 200
        assert not client.get("/api/dashboard").json()["consented"]
        print(
            "PASS owner sign-in, rejected credentials, pagination, CSRF, adult eligibility, opt-in metrics, export and deletion"
        )


if __name__ == "__main__":
    run()
