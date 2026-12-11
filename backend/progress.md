# Authentication Progress (`backend/progress.md`)

**Last updated:** 2026-12-12  
**Goal:** Add **Firebase Authentication (Google Sign-In)** to **Lingovia** (`https://lingovia-ten.vercel.app`) alongside the existing username/password and guest SQLite/Vercel Blob accounts without disrupting the working website or other ongoing feature work.

---

## Architecture Overview

Lingovia keeps all learner state in per-account SQLite databases (locally in `backend/data/lingovia-accounts/*.sqlite3`, and on Vercel in Private Vercel Blob storage under `accounts/{key}.sqlite3` via `backend/hosted_db.py`).

- **Existing auth (`backend/accounts.py`):**
  - `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/privacy/delete`
  - Uses HttpOnly, `SameSite=Strict`, `Secure` (on Vercel) cookie `lingovia_account` with format `{key}.{token}` and expiring hashed tokens in `login_sessions`.
- **New Firebase Google Sign-In (`backend/firebase_auth.py` + `backend/accounts.py`):**
  - Frontend signs in via Firebase Web SDK (`signInWithPopup` with `GoogleAuthProvider`), obtains a Firebase ID token, and exchanges it at `POST /api/auth/google`.
  - Backend verifies the RS256 Firebase ID token against Google's public JWK set (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`) using `PyJWT` + `cryptography`, checking `iss`, `aud`, `exp`, `iat`, `sub`, `auth_time`, and `firebase.sign_in_provider == "google.com"`.
  - Account storage key is derived deterministically as `sha256("firebase:" + uid)` so it never collides with username/password keys (`sha256(username.lower())`) and reuses the exact same `account_db`, `lingovia_account` cookie, `/api/dashboard`, `/api/privacy/export`, and `/api/privacy/delete` flows.
  - Password login rejects Google-created accounts (`salt == b""`, `digest == b""`).
  - New Google users who have not yet confirmed 18+ eligibility and terms receive `{"username": null, "needs_consent": true, "display_name": "..."}` without creating a database until they accept the privacy policy & terms. Returning Google users sign in immediately.

---

## Completed

1. **Firebase Console Setup (`lingovia-7d2ca`):**
   - Created Firebase project `Lingovia` (ID: `lingovia-7d2ca`, Spark plan).
   - Enabled **Google** sign-in provider in Firebase Authentication.
   - Added Authorized Domains: `localhost`, `127.0.0.1`, `lingovia-ten.vercel.app`, `lingovia-7d2ca.firebaseapp.com`, `lingovia-7d2ca.web.app`.
   - Registered Web app `Lingovia Web`.

2. **Backend Implementation:**
   - Added [`backend/firebase_auth.py`](firebase_auth.py) for RS256 Firebase ID token verification and display name sanitization.
   - Updated [`backend/accounts.py`](accounts.py) with `POST /api/auth/google`, shared `_initialize_learner()` helper, and empty-salt guard in `login()`.
   - Pinned `PyJWT==2.15.1` and `cryptography==51.0.1` in `requirements.txt` and `backend/requirements.txt`.
   - Added [`backend/tests/test_firebase_auth.py`](tests/test_firebase_auth.py) covering valid/invalid/expired/wrong-aud/wrong-provider tokens and the full `/api/auth/google` signup -> consent -> dashboard -> logout -> relogin -> delete lifecycle.
   - Verified `backend/tests` (all 11 unit tests passing), `ruff check`, and `pip-audit -r requirements.txt` (0 known vulnerabilities).

3. **Frontend & Security Policy Implementation:**
   - Installed `firebase` (`13.5.0`) in `frontend/` (`0` prod audit vulnerabilities).
   - Added [`frontend/lib/firebase.ts`](../frontend/lib/firebase.ts) with lazy dynamic imports for `firebase/app` and `firebase/auth` (`signInWithGoogle`).
   - Added [`frontend/components/AccountForm.tsx`](../frontend/components/AccountForm.tsx) (shared sign-in/sign-up modal with **Continue with Google** + username/password + first-time 18+/terms confirmation) used across `/`, `/learn/`, and `/field/`.
   - Updated [`frontend/components/Welcome.tsx`](../frontend/components/Welcome.tsx), [`frontend/app/learn/page.tsx`](../frontend/app/learn/page.tsx), [`frontend/app/field/page.tsx`](../frontend/app/field/page.tsx), and [`backend/main.py`](main.py) so visitors first choose a language on `/` and **must sign in or sign up** before starting any lesson or Passport mission (guest lesson play removed; unauthenticated lesson/field API calls return `401`).
   - Updated the **Course guide** modal in [`frontend/app/learn/page.tsx`](../frontend/app/learn/page.tsx) and [`frontend/app/globals.css`](../frontend/app/globals.css) so unit cards (including `UNIT 1` when already selected) and individual skill buttons are clickable and launch lessons directly.
   - Updated [`frontend/app/policies/page.tsx`](../frontend/app/policies/page.tsx) and [`frontend/lib/help.ts`](../frontend/lib/help.ts) to document Google Sign-In.
   - Updated CSP in [`vercel.json`](../vercel.json) and [`frontend/scripts/secure-export.mjs`](../frontend/scripts/secure-export.mjs) to allow Google/Firebase Auth origins (`apis.google.com`, `www.gstatic.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, `www.googleapis.com`, `lingovia-7d2ca.firebaseapp.com`, `accounts.google.com`) while keeping `frame-ancestors 'none'`, `object-src 'none'`, and `base-uri 'none'`.
   - Created `frontend/.env.local` (gitignored) and [`.env.example`](../.env.example).
   - Verified `npm run typecheck --prefix frontend` and `npm run build --prefix frontend` pass.

---

## Remaining / Next Steps

1. **Completed — Local End-to-End Verification:**
   - `python -m unittest discover -s backend/tests -v` (11/11 tests passed).
   - `python tests/security_smoke.py` and `python tests/accounts_smoke.py` passed locally.
   - `npm run typecheck --prefix frontend`, `npm run build --prefix frontend`, `pip-audit -r requirements.txt`, `npm audit --prefix frontend --omit=dev`, and `ruff check` all passed.
2. **Completed — Vercel Environment Variables & Deployment:**
   - Configured `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_PROJECT_ID` across Production, Preview, and Development in Vercel.
   - Deployed to production (`https://lingovia-ten.vercel.app`).
3. **Live Hosted Verification (`https://lingovia-ten.vercel.app`):**
   - `python tests/accounts_smoke.py --url https://lingovia-ten.vercel.app` passed all end-to-end checks after the Firebase Auth deployment.
   - Verified live CSP headers, `POST /api/auth/google` token validation, and the **Continue with Google** popup opening `https://lingovia-7d2ca.firebaseapp.com/__/auth/handler` with zero page/CSP errors.
   - Note: Interactive Google OAuth login inside the Google popup requires a real human Google account sign-in in the browser. For any future chatbot continuing work: keep `POST /api/auth/google`, `backend/firebase_auth.py`, `frontend/lib/firebase.ts`, and the Firebase CSP entries in `vercel.json` / `frontend/scripts/secure-export.mjs` intact.

---

## Required Environment Variables

See [`.env.example`](../.env.example):
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `FIREBASE_PROJECT_ID`
