import json
import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import firebase_auth
from backend.main import app


def _generate_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key()))
    jwk["kid"] = "test-kid-1"
    jwk["use"] = "sig"
    jwk["alg"] = "RS256"
    return private_key, {"keys": [jwk]}


def _sign_token(private_key, *, kid="test-kid-1", project="lingovia-7d2ca", provider="google.com", **extra):
    now = int(time.time())
    payload = {
        "iss": f"https://securetoken.google.com/{project}",
        "aud": project,
        "sub": "google-uid-123",
        "email": "learner@example.com",
        "name": "Alex Rivera",
        "auth_time": now - 10,
        "iat": now - 10,
        "exp": now + 3600,
        "firebase": {"sign_in_provider": provider},
        **extra,
    }
    return jwt.encode(payload, private_key, algorithm="RS256", headers={"kid": kid})


class FirebaseAuthTests(unittest.TestCase):
    def setUp(self):
        firebase_auth._keys = {}
        firebase_auth._expires_at = 0.0
        firebase_auth._last_fetch = 0.0
        self.private_key, self.jwks = _generate_keypair()

    def _mock_jwks(self):
        resp = MagicMock()
        resp.json.return_value = self.jwks
        resp.headers = {"cache-control": "public, max-age=300"}
        resp.raise_for_status.return_value = None
        return resp

    def test_verify_valid_and_invalid_tokens(self):
        with (
            patch.dict(os.environ, {"FIREBASE_PROJECT_ID": "lingovia-7d2ca"}),
            patch.object(firebase_auth.http, "get", return_value=self._mock_jwks()),
        ):
            token = _sign_token(self.private_key)
            user = firebase_auth.verify_firebase_token(token)
            self.assertEqual(user["uid"], "google-uid-123")
            self.assertEqual(user["name"], "Alex Rivera")

            expired = _sign_token(
                self.private_key,
                exp=int(time.time()) - 120,
                iat=int(time.time()) - 3720,
            )
            with self.assertRaises(HTTPException) as ctx:
                firebase_auth.verify_firebase_token(expired)
            self.assertEqual(ctx.exception.status_code, 401)

            wrong_aud = _sign_token(self.private_key, project="other-project")
            with self.assertRaises(HTTPException) as ctx:
                firebase_auth.verify_firebase_token(wrong_aud)
            self.assertEqual(ctx.exception.status_code, 401)

            wrong_provider = _sign_token(self.private_key, provider="password")
            with self.assertRaises(HTTPException) as ctx:
                firebase_auth.verify_firebase_token(wrong_provider)
            self.assertEqual(ctx.exception.status_code, 401)

            unknown_kid = _sign_token(self.private_key, kid="other-kid")
            with self.assertRaises(HTTPException) as ctx:
                firebase_auth.verify_firebase_token(unknown_kid)
            self.assertEqual(ctx.exception.status_code, 401)

    def test_google_auth_endpoints_lifecycle(self):
        with (
            tempfile.TemporaryDirectory() as folder,
            patch.dict(
                os.environ,
                {
                    "DATABASE_PATH": str(Path(folder) / "demo.sqlite3"),
                    "FIREBASE_PROJECT_ID": "lingovia-7d2ca",
                },
            ),
            patch.object(firebase_auth.http, "get", return_value=self._mock_jwks()),
        ):
            token = _sign_token(self.private_key)
            headers = {"X-Lingovia-Action": "1"}
            with TestClient(app) as client:
                # First-time user without consent does not create an account yet.
                first = client.post("/api/auth/google", json={"id_token": token}, headers=headers)
                self.assertEqual(first.status_code, 200)
                self.assertEqual(
                    first.json(),
                    {"username": None, "needs_consent": True, "display_name": "Alex Rivera"},
                )

                # Completing consent creates an isolated 0-XP account and sets session cookie.
                created = client.post(
                    "/api/auth/google",
                    json={"id_token": token, "course_id": 3, "adult": True, "accepted": True},
                    headers=headers,
                )
                self.assertEqual(created.status_code, 200)
                self.assertEqual(
                    created.json(),
                    {"username": "Alex Rivera", "needs_consent": False},
                )
                dash = client.get("/api/dashboard").json()
                self.assertEqual(dash["username"], "Alex Rivera")
                self.assertTrue(dash["consented"])
                self.assertEqual(dash["course"]["id"], 3)
                self.assertEqual(dash["learner"]["xp"], 0)

                # Logout revokes session; returning Google login succeeds without re-consent.
                self.assertEqual(
                    client.post("/api/auth/logout", headers=headers).status_code, 200
                )
                returning = client.post(
                    "/api/auth/google", json={"id_token": token}, headers=headers
                )
                self.assertEqual(returning.status_code, 200)
                self.assertEqual(
                    returning.json(),
                    {"username": "Alex Rivera", "needs_consent": False},
                )

                # Account deletion erases the Google user's database.
                self.assertEqual(
                    client.post("/api/privacy/delete", headers=headers).status_code, 200
                )
                after_delete = client.post(
                    "/api/auth/google", json={"id_token": token}, headers=headers
                )
                self.assertTrue(after_delete.json()["needs_consent"])

                # Unauthenticated delete and oversized payloads are rejected.
                self.assertEqual(
                    client.post("/api/privacy/delete", headers=headers).status_code, 401
                )
                self.assertEqual(
                    client.post(
                        "/api/auth/login",
                        content=b'{"username":"abc","password":"' + b"x" * 9000 + b'"}',
                        headers={**headers, "Content-Type": "application/json"},
                    ).status_code,
                    413,
                )

    def test_shared_upstash_rate_limiter(self):
        from backend import security

        security.buckets.clear()
        mock_resp = MagicMock()
        mock_resp.raise_for_status.return_value = None
        mock_resp.json.side_effect = [{"result": 1}, {"result": 1}, {"result": 2}]
        with (
            patch.dict(
                os.environ,
                {
                    "UPSTASH_REDIS_REST_URL": "https://redis.example",
                    "UPSTASH_REDIS_REST_TOKEN": "tok",
                },
            ),
            patch.object(security.http, "post", return_value=mock_resp),
        ):
            self.assertTrue(security.allow_request("rl-test", 1, 60))
            self.assertFalse(security.allow_request("rl-test", 1, 60))

    def test_blob_503_google_and_signup_fallback(self):
        from backend import accounts, main as app_main

        blob_503 = HTTPException(503, "Saved accounts are temporarily unavailable.")
        with (
            patch.dict(
                os.environ,
                {
                    "FIREBASE_PROJECT_ID": "lingovia-7d2ca",
                    "BLOB_READ_WRITE_TOKEN": "test-blob-token-for-hmac",
                },
            ),
            patch.object(firebase_auth.http, "get", return_value=self._mock_jwks()),
            patch.object(accounts, "HOSTED", True),
            patch.object(app_main, "on_vercel", True),
            patch.object(accounts, "hosted_database", side_effect=blob_503),
        ):
            token = _sign_token(self.private_key)
            headers = {"X-Lingovia-Action": "1"}
            with TestClient(app, base_url="https://testserver") as client:
                # 1. Start demo -> falls back to encrypted browser progress cookie
                demo = client.post("/api/auth/demo", json={"course_id": 1}, headers=headers)
                self.assertEqual(demo.status_code, 200)

                # 2. Continue with Google -> prompts 18+ consent, then creates Google session & migrates demo XP
                step1 = client.post("/api/auth/google", json={"id_token": token}, headers=headers)
                self.assertEqual(step1.status_code, 200)
                self.assertTrue(step1.json()["needs_consent"])

                step2 = client.post(
                    "/api/auth/google",
                    json={"id_token": token, "course_id": 1, "adult": True, "accepted": True, "migrate_demo": True},
                    headers=headers,
                )
                self.assertEqual(step2.status_code, 200)
                self.assertEqual(step2.json(), {"username": "Alex Rivera", "needs_consent": False})

                dash = client.get("/api/dashboard").json()
                self.assertEqual(dash["username"], "Alex Rivera")
                self.assertFalse(dash["demo"])
                self.assertTrue(dash["temporary"])
                self.assertTrue(dash["cloud_unavailable"])
                self.assertEqual(dash["learner"]["xp"], 0)

                # 3. Re-submitting Google auth keeps session without re-consent
                relogin = client.post("/api/auth/google", json={"id_token": token}, headers=headers)
                self.assertEqual(relogin.status_code, 200)
                self.assertEqual(relogin.json(), {"username": "Alex Rivera", "needs_consent": False})

                # 4. Standard username signup also succeeds cleanly while Blob is suspended,
                # including when Blob store configuration is absent (no 500 KeyError).
                client.post("/api/auth/logout", headers=headers)
                with patch.object(
                    accounts,
                    "hosted_database",
                    wraps=__import__("backend.hosted_db", fromlist=["hosted_database"]).hosted_database,
                ):
                    created = client.post(
                        "/api/auth/signup",
                        json={
                            "username": "firefox_user",
                            "password": "very-long-password-123",
                            "course_id": 3,
                            "adult": True,
                            "accepted": True,
                        },
                        headers=headers,
                    )
                self.assertEqual(created.status_code, 201)
                dash2 = client.get("/api/dashboard?course_id=3").json()
                self.assertEqual(dash2["username"], "firefox_user")
                self.assertFalse(dash2["demo"])
                self.assertEqual(dash2["learner"]["xp"], 0)
                client.cookies.set("lingovia_account", "stale.cookie")
                out = client.post("/api/auth/logout", headers=headers)
                self.assertEqual(out.status_code, 200)
                self.assertIn("lingovia_account=\"\";", out.headers.get("set-cookie", "") or "".join(out.headers.get_list("set-cookie")))


if __name__ == "__main__":
    unittest.main()
