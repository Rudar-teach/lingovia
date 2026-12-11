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
        "name": "Rudar Salaria",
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
            self.assertEqual(user["name"], "Rudar Salaria")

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
                    {"username": None, "needs_consent": True, "display_name": "Rudar Salaria"},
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
                    {"username": "Rudar Salaria", "needs_consent": False},
                )
                dash = client.get("/api/dashboard").json()
                self.assertEqual(dash["username"], "Rudar Salaria")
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
                    {"username": "Rudar Salaria", "needs_consent": False},
                )

                # Account deletion erases the Google user's database.
                self.assertEqual(
                    client.post("/api/privacy/delete", headers=headers).status_code, 200
                )
                after_delete = client.post(
                    "/api/auth/google", json={"id_token": token}, headers=headers
                )
                self.assertTrue(after_delete.json()["needs_consent"])


if __name__ == "__main__":
    unittest.main()
