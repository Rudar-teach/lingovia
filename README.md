# Lingovia

A language-learning demo built with Next.js, TypeScript, FastAPI, and SQLite. Choose a course on the home page, try a graded sample, and follow Pip through short lessons. The catalog contains 29 lessons and 145 exercises across seven tracks.

![Lingovia’s language chooser, with Log in, Sign up, and a playable course preview](docs/course-chooser.png)

[Open the live Vercel demo](https://lingovia-ten.vercel.app) · [Verification and security report](docs/verification.md)

## Try the learning loop

1. At **Choose a language**, pick a card to see a lesson count, three learning goals and a free sample. The new starter tracks have three five-exercise lessons each. Italian has eleven.
2. Select **Sign up** to create a learner with a username, a password and 0 XP. **Log in** restores your current course and progress on another device. **Languages** lets you switch courses at any time. Each course has its own prerequisite chain, while XP, hearts and daily activity belong to the learner.
3. For the seeded take-home demo, choose **Italian → Explore as a guest → Cookie choices**. Alex starts with two completed skills and 120 XP. Finish **At the café** to earn 15 XP, reach the daily goal and unlock **Everyday essentials**. Guest progress stays separate from a new account.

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

**Ask Pip** is available on the welcome screen, path, player, journal and guide. It matches questions to an app-specific help library and can read the current learner’s XP, rank, streak and hearts. Conversations stay in the tab. It uses no external model or API key. **Watch the tour** opens an original walkthrough, text transcript and two attributed links to Easy Spanish on YouTube.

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

## How a lesson works

1. The path reads the course and learner together from `GET /api/dashboard`. Each skill has a prerequisite. FastAPI checks it again when the learner starts a lesson.
2. Starting a skill creates a session or resumes its active session. Its ID appears in the URL fragment so reloads reopen the right exercise. Starting a different skill closes the previous active session.
3. The player sends the current exercise ID, the learner’s answer, and a request UUID. The server validates against its private answer key, advances on success, or deducts a heart on a mistake. It records the response so a network retry with the same UUID has the same effect as one submission.
4. After the final exercise, completion saves the skill, XP, and daily activity together. A unique learner–skill key makes the first completion the only one that earns XP. The saved attempt also remembers its original award for completion retries.
5. One activity row per learner and IST date records practice and daily XP. The streak counts uninterrupted dates through today, or through yesterday while today is still available. The rules receive the date as an argument so midnight and missed days can be tested directly.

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
| `learners → activity` | One row per learning day supports daily XP and streak calculations. |
| `learners → learner_achievements ← achievements` | Seeded profile badge awards. |
| `rivals` | Seeded competitors. The leaderboard inserts the learner’s current XP into their ranking. |

## API

Interactive request and response schemas are available in the [local API explorer](http://127.0.0.1:8000/docs).

| Method and path | Result |
| --- | --- |
| `GET /api/courses`, `GET · POST /api/courses/{id}/sample` | List courses or try a server-graded sample without registration. |
| `POST /api/auth/signup`, `/api/auth/login`, `/api/auth/logout` | Create an account, obtain an HttpOnly session cookie or revoke that session. |
| `POST /api/courses/{id}/select` | Save a learner’s current course without clearing completed skills. |
| `GET /api/dashboard` | Course, ordered units and skills, learner totals, daily goal, leaderboard, achievements, and today’s phrase. |
| `POST /api/lessons/{lesson_id}/start` | Create or resume an unlocked lesson. Locked lessons return 403 and empty hearts return 409. |
| `GET /api/sessions/{id}` | Return the current exercise, position, status, and heart count. |
| `POST /api/sessions/{id}/answers` | Accept `exercise_id`, `request_id` (UUID), and `value` (text or a mapping of pairs). Return correctness, correction, and updated session. |
| `POST /api/sessions/{id}/complete` | Finish a fully answered lesson and return the saved award. Early completion returns 409. |
| `POST /api/hearts/refill` | Return the current heart count and next recovery deadline. Recovery grants one heart every five minutes, up to five. |

## Verification

From the repository root with the backend environment active:

```sh
python -m unittest discover -s backend/tests -v
```

The rule tests grade all 145 seeded exercises across all 29 lessons. They also check replay XP, repeated completion, duplicate wrong-answer requests, locks, seed idempotence, and streaks across consecutive and missed days.

For the end-to-end checks, build the frontend first. Install Playwright in the Python environment used to run the browser test:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
python tests/accounts_smoke.py
```

The smoke test uses installed Microsoft Edge on Windows and Playwright Chromium elsewhere. To use the downloaded browser on Windows, set `$env:BROWSER_CHANNEL = "chromium"`. The test starts its own FastAPI process and temporary SQLite database and preserves the working demo. Set `BACKEND_PYTHON` if the backend interpreter lives outside `backend/.venv`.

**Verified locally** with a production Next.js export served by FastAPI and an actual Edge browser. The run checked locked lessons, five heart deductions, depletion and refill, the five exercise interactions, refresh during a lesson, completion retries, XP, unlocking, daily goal, profile, settings, leaderboard, and persistence after stopping and restarting the backend. The mobile checks used a 390 × 844 viewport. TypeScript checking and the production build also passed.

## Vercel deployment

Production uses a static Next.js export on Vercel’s CDN and a FastAPI function in iad1. The anonymous course preview sets no learner cookie. After an adult visitor accepts the terms, the API creates a private SQLite database for that browser. Each request opens a SQLite transaction against the current snapshot. Writes use the previous blob ETag as a condition, so a conflicting write cannot overwrite newer progress. SQLite remains the database engine. Vercel Blob provides durable file storage.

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

- Course previews are public. Learning and Passport require an account. Registered accounts get their own SQLite file in both environments. A case-insensitive nickname locates the account, and only a verified password or an active server-validated session grants access.
- Learner passwords use a random salt and PBKDF2-HMAC-SHA256 with 600,000 iterations. The server stores only the digest of each high-entropy session token. Sessions expire after 30 days. Hosted account files expire 30 days after their latest save. Email, recovery and guest-to-account data migration are outside the demo.
- SQLite write transactions use `BEGIN IMMEDIATE` to serialize grading and rewards. This fits a single-instance demo with a durable local disk.
- One lesson per skill makes the prerequisite graph straightforward. Completed lessons support practice with zero additional XP.
- Typed answers support listed variants, Unicode normalization, case and whitespace differences, and common sentence punctuation. Alternatives outside the seed answer list receive a correction.
- The server calculates regeneration from a persisted deadline, including time spent offline. The browser shows a countdown. Gems, competitors, and achievements are seeded. Settings are placeholders.
- The production frontend is a static Next.js export. FastAPI owns the changing state, which allows a single deployment and same-origin requests.

Nunito is self-hosted under the SIL Open Font License. Lucide icons include ISC and MIT notices. Country flags are WebP exports of flag-icons 7.5.0 under MIT. Notices ship in [frontend/public/licenses](frontend/public/licenses). The mascot, map, scenery, and wordmark are original.
