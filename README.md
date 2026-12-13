# Lingovia

A Duolingo-style language-learning application built with **Next.js (TypeScript)**, **FastAPI (Python)**, and **SQLite**. The catalog ships **175 lessons and 875 exercises across seven courses** (`5 units, 25 skills` per course from Beginner A1 through Intermediate B1, `5` interactive exercise types per lesson).

![Lingovia’s language chooser, with Log in, Sign up, and a playable course preview](docs/course-chooser.png)

- **Live Vercel demo:** https://lingovia-ten.vercel.app (also jump straight to [/learn/#learn](https://lingovia-ten.vercel.app/learn/#learn) and click **Try demo**)
- **Public GitHub repository:** https://github.com/Rudar-teach/lingovia
- **Verification & security report:** [docs/verification.md](docs/verification.md)

## Follow one answer through the app

In **Try demo**, choose **Continue learning** and open the café lesson. For *Un tè per favore*, tap **A**, **tea**, **please**, then check the translation. Finish the lesson and refresh the path. The seeded learner moves from 120 to 135 XP and unlocks *Everyday essentials*.

1. [Player](frontend/components/Player.tsx) sends the exercise ID, the selected words and a request ID to FastAPI. Retrying a failed submission reuses its request ID.
2. [Lesson rules](backend/rules.py) check the current exercise in SQLite. A duplicate request returns the saved response. A correct answer advances the attempt by one exercise.
3. On completion, the backend inserts the learner and skill into [completions](backend/schema.sql). That unique pair determines whether XP is awarded. A repeated completion of the same attempt returns its saved result. After refresh, the dashboard reads the stored completion to unlock the next skill. [Rule tests](backend/tests/test_rules.py) · [Browser test](tests/demo_smoke.py)

## Review without an account

1. Open [Lingovia’s signed-out learning path](https://lingovia-ten.vercel.app/learn/#learn) and choose **Try demo**. During a cloud storage outage the action is **Try browser demo**.
2. Choose **Continue learning** in the Italian course. Finish **At the café** using multiple choice, the word bank, matching, fill in the blank, and a typed answer. A wrong answer costs one heart. You can retry the same exercise.
3. The seeded learner starts at **120 XP**, a **7-day streak**, **5 hearts**, and **250 gems**. A first successful normal completion adds **15 XP** and opens **Everyday essentials**. Refresh to verify **135 XP** and the unlock. A retry of the completion call adds no XP.
4. Open the homepage to change courses. In English, finishing **Ask for directions** opens **Ask the price**. Switching to Spanish and back keeps English skill completions. XP, daily activity, and hearts are shared across courses. **Exit demo** ends the active demo session.
5. With healthy storage, account signup and login use private persisted SQLite snapshots. The outage demo keeps encrypted progress in the current browser for up to 24 hours since the last saved change, with finite cookie capacity. It cannot restore permanent accounts or sync across devices.

The live link points to the submitted deployment. To review this copy, build the frontend and start FastAPI with a fresh database as described below. Then open [the local learning path](http://localhost:8000/learn/#learn). With the server running and Playwright installed, `python tests/local_reviewer_smoke.py` checks the English lesson, the XP award, and course switching. `python tests/local_ui_smoke.py` checks loading recovery and both themes at desktop and mobile widths.

Run the full verification suite locally from the repository root:

```sh
# 1. Frontend typecheck, contract & React component tests, and static production build
npm run typecheck --prefix frontend && npm test --prefix frontend && npm run build --prefix frontend

# 2. Backend unit tests (all 175 lessons / 875 exercises, timed combo sprint, legendary mode, quests, shop, practice hubs, streaks, locks)
backend/.venv/Scripts/python.exe -m unittest discover -s backend/tests -v

# 3. End-to-end Playwright browser tests (signed-out demo flow, heart loss, accounts, passport, security)
python tests/demo_smoke.py
python tests/browser_smoke.py
python tests/accounts_smoke.py
python tests/passport_smoke.py
python tests/security_smoke.py
```

## Try the learning loop

1. Click **Try demo** on `/` or `/learn/#learn` (or click **Start learning** / **Sign up** / **Log in** to create a personal account). Demo visitors start immediately on the continuous five-unit trail (`Beginner A1` → `Intermediate B1`) with completed (1–5 crown stars), active (`Start lesson`), and locked nodes, unit **Guidebook** drawers + printable PDF cheat sheets, **Jump here?** unit placement tests, **Continue learning** quick jump, and a light/dark theme toggle.
2. **Start lesson** launches a 5-exercise session (`choice`, `bank`, `match`, `blank`, `typed`) with spoken instructions (`0.7×`, `1×`, `1.5×`), word-by-word tap glosses, Japanese/Korean romanization toggles, bookmarkable phrasebook notes, typo & accent forgiveness feedback, an optional **Timed (2:00)** combo sprint countdown (`+2 XP` → `+3 XP` → `+4 XP` multiplier and persisted high scores), a **Legendary** challenge option (`+40 XP` on mastery, zero hints), optional voice pronunciation checks, Web Audio chimes & mobile haptics, keyboard shortcuts (`1–4`, `Enter`), hints, wrong-answer heart deductions (`5` down to `0`, recoverable over time, with `50` gems, or via free heart-practice drills), plus Pip's Gem Shop (Streak Freezes, 2× XP Boosters, Wagers, Pip outfits), Daily Quests, Kana & Hangul / Verb Conjugation / Story drills, 30-day activity heatmaps, Anki/CSV exports, friends & classrooms, and celebratory lesson completion cards with confetti burst.
3. Without signing in, learners can browse all seven courses, test graded sample questions, and open **Video & audio guides** (`/guides/`).

| Course | Examples of what you can practise |
| --- | --- |
| English (US) | Introduce yourself, order a drink, ask for subway directions |
| Spanish | Greet someone, order in a café, find the station |
| French | Meet someone, order at a bakery, buy a train ticket |
| British English | Use UK greetings, order a takeaway, understand Tube and rail vocabulary |
| Korean | Greet someone politely, ask for water, locate a station |
| Japanese | Exchange greetings, order tea, ask for directions |
| Italian | Greet people, order coffee, explore a piazza and plan a journey |

![Lingovia’s Italian learning path, with its hillside town, skill trail, fox guide, and daily goal](docs/learning-path.png)

## Ask Pip and visual guides

Saved learners share three hints across course lessons, online field missions and journal review. One hint returns every five minutes until the balance reaches three. SQLite stores a refill deadline and one receipt per revealed clue, so retries and refreshes preserve the balance. The Hint button shows the remaining count and next refill time. Using a hint does not spend hearts or change XP.

**Ask Pip** is available on the welcome screen, path, player, journal and guide. It matches questions to an app-specific help library and can read the current learner’s XP, rank, streak and hearts. Conversations stay in the tab. It uses no external model or API key. **Video & audio guides** (`/guides/`) hosts an original walkthrough, four AI-generated & narrated mini-lesson videos (Pillow + eSpeak NG), and seven credited YouTube beginner lessons. Course lessons also include spoken **Listen to instruction**, **Slow (0.7×)**, and **Hear answer** audio controls.

## Passport adventures

After signing in, open Passport from the home page or the learning path. Each course has 19 missions and a final for each unit. Completing a café mission unlocks its neighborhood café and adds a dated stamp to the journal. Saved online answers share the course heart meter. First-time unit finals award 15 additional XP after the unit’s skills are complete.

| Area | Implemented activities |
| --- | --- |
| Missions | Branching café orders, departure-board tickets, luggage descriptions, dinner texts, formal and familiar requests, conversation rescue, US and UK takeaway, suitcase clues, audio with adjustable background sound, and free-text endings. Also includes a menu budget, a festival visit, similar words, sentence ordering and a two-player bakery dialogue. |
| Neighborhood | Unlockable places, a bakery display, a daylight slider, homestay furniture, a directional scavenger hunt, a three-stop itinerary, and pinned phrases. |
| Language lab | Bundled course-language audio, slow playback, tappable captions, local voice postcards, animated vowel diagrams, character tracing, adjustable reading guides, and a photo-and-label activity. Camera labels use learner self-check. Audio tracks use offline-generated eSpeak NG voices. |
| Travel journal | Mistake and low-confidence review, contextual explanations, fading word hints, five-question shelf practice, goal-based mission suggestions, weekly recap, stamps, unit postcards and finals, first/latest comparisons, tomorrow’s mission, collectible creatures, cross-course skill groups, shareable challenges, sentence capsules and printable phrase cards. |
| Market pack | A scoped service worker caches five questions on explicit download. Signed-in learners can practise offline. A queue syncs finished attempts back to the downloading account and the server validates the answers. Remove pack clears the local copy. |

`backend/fieldwork.py` defines the scene manuscript, materializes it in SQLite and grades each dialogue transcript. `field_scenes` holds content, `field_runs` records validated completions under unique attempt IDs, and `field_notes` stores each learner’s preferences. The field endpoints in `backend/main.py` expose the catalog, play, finish, journal and note operations. `frontend/app/field/` hosts the guide. The four Field components render missions, the neighborhood, media and the journal. After signup or login the learner lands on Passport. The signed-in enrollment selects the language for the 19 missions, lab, neighborhood, journal and offline pack. Course-scoped keys keep progress separate. The translations live in `backend/passport_text.json` and scenario definitions in `backend/passport.py`. Run `python tests/passport_smoke.py --url <demo-url>` with Playwright installed to exercise the published flow using a disposable account. The standalone pack is in `frontend/public/pack/`.

The voice recorder needs microphone permission. Recordings and photos stay in the open tab. Completed online missions sync across devices. Only the market pack supports offline practice. Shared challenge links contain a random activity seed and open in the signed-in learner’s selected language.

## Run the production build locally

Use Python 3.12 and Node.js 20.16 or 22 with npm. Run the following commands from the repository root.

```sh
cd frontend
npm ci
npm run build
cd ..
python -m venv backend/.venv
```

Activate the virtual environment in PowerShell with `backend\.venv\Scripts\Activate.ps1`. On macOS or Linux use `source backend/.venv/bin/activate`. Then run:

```sh
python -m pip install -r backend/requirements.txt
python -m backend.seed
python -m uvicorn backend.main:app --port 8000
```

Open [the local demo](http://127.0.0.1:8000). FastAPI serves the exported Next.js frontend and the API from the same origin. Build the frontend before starting this server so it can mount the export.

For frontend development, keep FastAPI running on port 8000 and run `npm run dev` in `frontend/`. Open [the development frontend](http://localhost:3000). The development client calls port 8000. Set `NEXT_PUBLIC_API_ORIGIN` at build time if you need a different API origin and configure its allowed frontend origin in `backend/main.py`.

### Seed and storage

The default file is `backend/data/lingovia.sqlite3`. Startup also runs the seed. Repeating the seed preserves all learner progress. For a fresh demo, point `DATABASE_PATH` to a new file before starting the server. For example, set `$env:DATABASE_PATH = "backend/data/second-demo.sqlite3"` in PowerShell.

## How a lesson works (Code Walkthrough)

Tracing one answer from UI click to SQLite and idempotent completion:

1. **Path & Start (`frontend/app/learn/page.tsx` → `POST /api/lessons/{lesson_id}/start` → `rules.start()`):**
   The dashboard reads course units, skill states (`completed`, `available`, `locked`), learner totals, and leaderboard from `GET /api/dashboard`. When the learner clicks a skill, `rules.start()` verifies `skills.prerequisite` against `completions` (returning HTTP `403` if locked), confirms `hearts > 0` (HTTP `409` if `0`), and opens or resumes a UUID session in `attempts`. The session UUID appears in `#lesson/{id}` so page reloads restore the exact position.
2. **Submission & Heart Deduction (`frontend/components/Player.tsx` → `POST /api/sessions/{key}/answers` → `rules.submit()`):**
   - `Player.tsx` generates a client `request_id = crypto.randomUUID()` and sends `{ exercise_id, value, request_id }` to `backend/main.py` (`X-Lingovia-Action: 1` CSRF header checked by middleware).
   - Inside a SQLite `BEGIN IMMEDIATE` transaction ([`backend/db.py`](backend/db.py)), `rules.submit()` ([`backend/rules.py`](backend/rules.py)) first checks `submissions(attempt_id, request_id)` — if that UUID already ran, it returns the cached response so retries never double-deduct a heart.
   - Otherwise it grades against `exercises.answers` (`match` dict equality or Unicode-normalized string variants). On a correct answer, `attempts.position` increments. On a wrong answer, `rules.lose_heart()` decrements `learners.hearts` and writes a 5-minute refill timestamp into `heart_clock`; reaching `0` hearts transitions the attempt to `status='empty'` (`Out of hearts`).
   - Verified in [`test_mistakes_and_lock`](backend/tests/test_rules.py) (`test_rules.py`), [`tests/browser_smoke.py`](tests/browser_smoke.py), and [`tests/demo_smoke.py`](tests/demo_smoke.py).
3. **Completion Without Double XP (`POST /api/sessions/{key}/complete` → `rules.complete()`):**
   - When `position == total`, `Player.tsx` posts to `/api/sessions/{key}/complete`.
   - `rules.complete()` rejects early calls (`409`), marks `attempts.status = 'completed'`, and uses `INSERT OR IGNORE INTO completions(learner_id, skill_id, day)` — its primary key `(learner_id, skill_id)` guarantees only the first completion awards `15 XP`, sets `attempts.awarded`, updates `learners.xp` and daily `activity`, and returns `{ awarded, total_xp, daily_xp, goal, next_skill }`.
   - If `/complete` is called a second time for the same attempt (`session["status"] == "completed"`), `rules.complete()` returns the saved attempt immediately (`awarded: 15`) **without** touching `learners.xp` or `activity` again. Replaying an already-completed skill creates a new attempt with `awarded: 0` ("Practice complete").
   - Verified in `test_full_lesson` & `test_entire_seeded_course_and_replay` ([`backend/tests/test_rules.py`](backend/tests/test_rules.py)) and [`tests/accounts_smoke.py`](tests/accounts_smoke.py).
4. **Daily Streak & Heart Regeneration (`rules.streak()`, `rules.heart_state()`):**
   - `activity(learner_id, day, xp)` stores one row per IST calendar day; `rules.streak()` accepts `day` explicitly so midnight boundaries and missed days are unit-tested deterministically (`test_streak_dates`, `test_activity_across_midnight_and_gap`).
   - `rules.heart_state()` derives elapsed 5-minute intervals from `heart_clock.next_at` on read (`test_five_minute_recovery`), or learners can spend `50` gems via `POST /api/hearts/gems-refill`.

## Key files

| File | Responsibility |
| --- | --- |
| `backend/schema.sql` | Declares relational keys, prerequisites, uniqueness constraints, and the one-active-session index. |
| `backend/content.py` | Holds the original seed manuscript. Each entry supplies the vocabulary and answers for one lesson. |
| `backend/catalog.py` | Seeds the six starter tracks and language metadata. Builds the public course list and goals from SQLite. |
| `backend/accounts.py` | Registers learners, verifies passwords, issues and revokes sessions, and opens each account’s private database. |
| `backend/seed.py` | Builds the database, materializes exercises, and creates the learner’s starting history. Seeded shuffling gives reproducible choices. |
| `backend/db.py` | Opens SQLite connections, enables foreign keys, and commits or rolls back each operation. |
| `backend/rules.py` | Builds the path and implements starting, grading, retry handling, streaks, and completion. |
| `backend/main.py` | Validates HTTP inputs, supplies transactions and dates to the rules, and serves the production frontend. |
| `frontend/lib/api.ts` | Defines the response types and shared fetch/error handling. |
| `frontend/app/page.tsx`, `frontend/components/Welcome.tsx` | Show course choices, sample grading, guest entry, sign-up and login. |
| `frontend/app/learn/page.tsx` | Loads the selected learning path, restores lesson URLs, and coordinates navigation, profile, refill, and settings. |
| `frontend/components/Path.tsx` | Draws the unit banner, trail, and nodes using server-provided skill states. |
| `frontend/components/Player.tsx` | Submits answers and drives feedback, continuation, completion, and empty-heart dialogs. |
| `frontend/components/Exercises.tsx` | Collects choices, word-bank sequences, pairs, cloze selections, and typed responses. |
| `frontend/components/Chrome.tsx`, `Sidebar.tsx` | Render the navigation, accessible native dialogs, daily goal, rankings, and phrase card. |
| `artwork/draw.py` | Generates the checked-in landscape, terrain, landmarks, and mascot with Pillow and aggdraw. The app serves WebP assets. The first-unit banner is an AI-generated 3D diorama. |

## Database relationships

| Tables | Relationship and purpose |
| --- | --- |
| `courses → units → skills` | Ordered course hierarchy. A skill’s nullable `prerequisite` references another skill. |
| `skills → lessons → exercises` | Each skill has one lesson with ordered exercises. JSON columns hold type-specific prompt data and accepted answers. |
| `courses → phrases` | Bilingual notebook phrases rotate by date. |
| `course_details`, `enrollment` | Each course has a native label, locale and flag. Each learner has a current course. |
| `account`, `login_sessions`, `login_limit` | A private account database contains one learner, a salted password verifier, expiring hashed session tokens and a sign-in failure counter. |
| `learners → attempts → submissions` | Learners own their sessions. A session tracks exercise position, status, and XP awarded. Each answer request has a saved response. |
| `learners → completions ← skills` | One recorded completion per learner and skill. |
| `learners → legendary_completions ← skills` | One recorded Legendary mastery per learner and skill (`+40 XP` once). |
| `learners → timed_runs` | Timed sprint run scores, correct counts, and bonus XP per course. |
| `learners → activity` | One row per learning day supports daily XP and streak calculations. |
| `learners → learner_achievements ← achievements` | Seeded profile badge awards. |
| `rivals` | Seeded competitors. The leaderboard inserts the learner’s current XP into their ranking. |

## API

Interactive request and response schemas are available in the [local API explorer](http://127.0.0.1:8000/docs).

| Method and path | Result |
| --- | --- |
| `GET /api/courses`, `GET · POST /api/courses/{id}/sample` | List courses or try a server-graded sample without registration. |
| `POST /api/auth/demo`, `/signup`, `/login`, `/google`, `/logout` | Start an isolated seeded demo session (`demos` namespace), create an account, verify Firebase Google ID token, issue an `HttpOnly` session cookie, or revoke it. |
| `POST /api/courses/{id}/select` | Save a learner’s current course without clearing completed skills. |
| `GET /api/dashboard` | Course, ordered units and skills, learner totals, `demo` flag, daily goal, leaderboard, achievements, and today’s phrase. |
| `POST /api/lessons/{lesson_id}/start` | Create or resume an unlocked lesson (`mode`: `"normal"`, `"timed"`, or `"legendary"`). Locked lessons return 403 and empty hearts return 409. |
| `GET /api/sessions/{id}` | Return the current exercise, position, status, mode, and heart count. |
| `POST /api/sessions/{id}/answers` | Accept `exercise_id`, `request_id` (UUID), `value`, and optional `timed` / `seconds_left`. Return correctness, correction, `sprint_xp_awarded`, and updated session. |
| `POST /api/sessions/{id}/complete` | Finish a fully answered lesson and return `awarded`, `sprint_xp`, `timed_summary`, `total_xp`, `daily_xp`, `goal`, `rank`, and `next_skill`. Early completion returns 409. |
| `POST /api/sessions/{id}/timed-finish` | Finalize an active timed sprint when the 2:00 timer expires, recording the partial run score in `timed_runs`. |
| `POST /api/hearts/refill`, `POST /api/hearts/gems-refill` | Check 5-minute timed heart recovery, or spend `50` gems to refill hearts to `5/5`. |

### API request & response examples

```json
// POST /api/auth/demo (headers: X-Lingovia-Action: 1)
// Request
{ "course_id": 1 }
// Response (200 OK, sets HttpOnly lingovia_account cookie)
{ "username": "Demo visitor", "demo": true, "course_id": 1 }
```

```json
// POST /api/lessons/3/start (headers: X-Lingovia-Action: 1)
// Request (optional body for timed or legendary mode)
{ "mode": "timed" }
// Response (200 OK)
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "lesson_id": 3,
  "position": 0,
  "total": 5,
  "status": "active",
  "mode": "timed",
  "hearts": 5,
  "exercise": {
    "id": 11,
    "kind": "choice",
    "prompt": "Choose the correct meaning",
    "text": "Un caffè",
    "options": ["A coffee", "See you later", "My pleasure"]
  }
}
```

```json
// POST /api/sessions/{id}/answers (headers: X-Lingovia-Action: 1)
// Request
{
  "exercise_id": 11,
  "value": "A coffee",
  "request_id": "11111111-2222-4333-8444-555555555555",
  "timed": true,
  "seconds_left": 112
}
// Response (200 OK)
{
  "correct": true,
  "solution": "A coffee",
  "sprint_xp_awarded": 2,
  "session": { "position": 1, "hearts": 5, "sprint_xp": 2, "status": "active" }
}
```

```json
// POST /api/sessions/{id}/complete (headers: X-Lingovia-Action: 1)
// Request
{ "timed": true, "seconds_left": 85 }
// Response (200 OK)
{
  "awarded": 15,
  "sprint_xp": 10,
  "total_xp": 145,
  "daily_xp": 40,
  "goal": 30,
  "rank": 2,
  "next_skill": "Everyday essentials",
  "timed_summary": {
    "score": 680,
    "correct_count": 5,
    "bonus_xp": 10,
    "seconds_remaining": 85,
    "best_score": 680,
    "is_new_best": true
  }
}
```

## Verification

From the repository root with the backend environment active:

```sh
python -m unittest discover -s backend/tests -v
```

The rule tests ([`backend/tests/test_rules.py`](backend/tests/test_rules.py)) grade all **875** seeded exercises across all **175** lessons, plus replay XP (`0`), repeated completion idempotency, duplicate wrong-answer requests, prerequisite locks, seed idempotence, shop/quest/practice/bookmark endpoints, typo forgiveness, and streaks across consecutive and missed days.

For end-to-end browser verification, build `frontend/` first and run the Playwright suite:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/demo_smoke.py
python tests/browser_smoke.py
python tests/accounts_smoke.py
python tests/passport_smoke.py
python tests/security_smoke.py
```

The smoke test uses installed Microsoft Edge on Windows and Playwright Chromium elsewhere. To use the downloaded browser on Windows, set `$env:BROWSER_CHANNEL = "chromium"`. The test starts its own FastAPI process and temporary SQLite database and preserves the working demo. Set `BACKEND_PYTHON` if the backend interpreter lives outside `backend/.venv`.

**Verified locally** with a production Next.js export served by FastAPI and an actual Edge browser. The run checked locked lessons, five heart deductions, depletion and refill, the five exercise interactions, refresh during a lesson, completion retries, XP, unlocking, daily goal, profile, settings, leaderboard, and persistence after stopping and restarting the backend. The mobile checks used a 390 × 844 viewport. TypeScript checking and the production build also passed.

## Vercel deployment

Production uses a static Next.js export on Vercel’s CDN and a FastAPI function in iad1. The anonymous course preview sets no learner cookie. Signed-in learners (via Google Sign-In or username/password) get an isolated private SQLite database stored in private Vercel Blob storage. Each request opens a SQLite transaction against the current snapshot. Writes use the previous blob ETag as a condition, so a conflicting write cannot overwrite newer progress. SQLite remains the database engine. Vercel Blob provides durable file storage.

The project is deployed via the Vercel CLI. Set up a project at the repository root, create a **private** Blob store in iad1, and connect it to Production. Vercel supplies `BLOB_READ_WRITE_TOKEN`. Set `LINGOVIA_BLOB_STORE_ID` to the store ID without the `store_` prefix. Deploy with `vercel deploy --prod`. The root requirements file mirrors the backend pins for the Vercel Python builder.

| File | Hosted responsibility |
| --- | --- |
| `vercel.json`, `api/index.py` | Configure the static build, route requests, and load FastAPI. |
| `backend/hosted_db.py` | Read private uncached SQLite snapshots, commit conditionally, apply expiration, and delete a learner’s file. |
| `backend/security.py` | Authenticate the read-only owner inventory, verify password hashes, and throttle credential checks. |
| `backend/preview_cache.py` | Cache only the public seeded preview by date. A configured Upstash REST endpoint enables shared Redis caching. |
| `backend/telemetry.py` | Emit slow OpenTelemetry spans with normalized route names and duration. |
| `frontend/components/Privacy.tsx`, `frontend/app/policies/page.tsx` | Handle adult eligibility, recorded consent, optional timing, export, deletion, and published policies. |

### Configure the owner account

The owner requested personal control of these credentials. In the backend environment, run `python -m backend.security` and enter a new passphrase at the masked prompt. In Vercel Project Settings → Environment Variables, set **LINGOVIA_ADMIN_USERNAME** and **LINGOVIA_ADMIN_PASSWORD_HASH** for Production. Use a simple ASCII username and paste the generated salted hash into the second variable. Redeploy to activate the values. Open **/admin** over HTTPS and enter the username and original passphrase in the browser sign-in prompt.

The route returns 404 when configuration is absent. A configured route checks credentials on every request and shows a paginated course inventory. The browser manages HTTP Basic credentials. Use a private window and close it after administration. Password rotation uses a new verifier and redeployment.

### Privacy and API changes

POST requests require `X-Lingovia-Action: 1`. The public preview is read-only. `POST /api/privacy/accept` records adult eligibility affirmation by accepting only an affirmative request, the policy version, timestamp, and optional measurement choice. `GET /api/privacy/export` downloads the browser learner’s records. `POST /api/privacy/delete` deletes the hosted snapshot and expires its cookie. The local shared demo clears learner history and totals. The hosted retention period is 30 days after the most recent save. Accepted metrics add one navigation duration to a learner’s aggregate when starting a lesson.

### Container alternative


The Dockerfile builds the frontend with Node and copies its output into a Python runtime image. Run one app instance with a writable persistent disk mounted at `/data`. The container uses `DATABASE_PATH=/data/lingovia.sqlite3` and listens on `PORT`, defaulting to 8000.

```sh
docker build -t lingovia .
docker volume create lingovia-data
docker run --name lingovia-demo -p 8000:8000 -v lingovia-data:/data lingovia
```

The named volume retains the learner when replacing the container. A managed host must attach its own persistent disk at the same path across deployments and grant the app user write access. The Docker recipe is an alternative for volume-based hosting. The verified deployment uses Vercel.

## Scope and trade-offs

- Course previews are public. Clicking **Try demo** creates a per-visitor SQLite file (`demos` namespace) with seeded progress, while registered accounts get their own separate SQLite file (`accounts` namespace). A case-insensitive nickname or Firebase Google UID locates a registered account, and only a verified password/token or an active server-validated session grants access.
- Learner passwords use a random salt and PBKDF2-HMAC-SHA256 with 600,000 iterations. The server stores only the digest of each high-entropy session token. Sessions expire after 30 days. Hosted account files expire 30 days after their latest save. Guest demo progress can optionally migrate into a newly registered account via `migrate_demo`, and Firebase provides Google Sign-In plus optional password reset / magic email links.
- SQLite write transactions use `BEGIN IMMEDIATE` to serialize grading and rewards. This fits a single-instance demo with a durable local disk.
- One lesson per skill makes the prerequisite graph straightforward. Completed lessons support practice with zero additional XP (or up to 5 crown levels / Legendary mastery).
- Typed answers support listed variants, Unicode normalization, case and whitespace differences, common sentence punctuation, and 1-character typo/accent forgiveness notes.
- The server calculates regeneration from a persisted deadline, including time spent offline. The browser shows a countdown and syncs progress across open tabs via `BroadcastChannel`. Settings control appearance, Daily XP goals (`15/30/50/75`), Web Audio SFX, mobile haptics, and `.ics` daily practice reminders.
- The production frontend is an installable static Next.js PWA export (`manifest.json` + `sw.js`). FastAPI owns the changing state, which allows a single deployment and same-origin requests.

Nunito is self-hosted under the SIL Open Font License. Lucide icons include ISC and MIT notices. Country flags are WebP exports of flag-icons 7.5.0 under MIT. Notices ship in [frontend/public/licenses](frontend/public/licenses). The mascot, map, scenery, and wordmark are original.
