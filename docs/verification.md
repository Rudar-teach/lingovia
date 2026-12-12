# Verification report

**Public demo:** [Lingovia on Vercel](https://lingovia-ten.vercel.app). **Review date:** December 12, 2026. The production frontend is a Next.js static export. FastAPI in Python grades the exercises. The learner’s relational SQLite database is stored in private Vercel Blob storage.

## Findings and fixes

| Finding | Change | Verification |
| --- | --- | --- |
| A local SQLite file would disappear when a function instance is replaced. | Vercel saves one private SQLite snapshot per browser learner. Uncached reads and conditional writes protect newer commits. | Saved an answer, deployed a new production build, then reopened the same session at exercise two with its original cookie. |
| An optimized HTTP client sometimes obtained a compressed representation’s version tag, causing normal saves to return 409. | Request identity encoding when reading a snapshot. | Production created, updated, reread, and deleted a test learner. The full browser lesson test passed, including repeat completion. |
| Shared demo progress could interfere with another reviewer. | Issue a random, HttpOnly, Secure, SameSite=Strict cookie only after explicit acceptance. Each browser gets its own private file. | Fresh browser tests start at 120 XP with two completed skills. Another browser’s lesson state is independent. |
| Owner access required a real server boundary. | FastAPI protects the entire read-only, paginated /admin page. HTTP Basic over HTTPS checks a salted PBKDF2-HMAC-SHA256 verifier with 600,000 iterations. Missing configuration disables the route. | The production route returned 404. A disposable local owner account received a sign-in challenge when logged out, 401 for incorrect credentials, and 200 with the inventory for correct credentials. |
| Cross-origin mutations, unconstrained input, and repeated credential checks needed protections. | Require an action header, check Origin and Fetch Metadata, limit body and answer sizes, restrict development CORS, throttle requests per instance, and use a shared minute counter for hosted owner credential checks. | Correctly formed local requests succeeded. Cross-origin and missing-header writes returned 403. The deployed API denied an action without the header. |
| Dependencies reported known advisories. | Updated FastAPI and Uvicorn and pinned a patched PostCSS 8 release through npm overrides. | npm audit --omit=dev and pip-audit -r requirements.txt reported zero known vulnerabilities at review time. |
| Inline hydration scripts and public assets needed explicit policies. | Build-time script hashes constrain inline JavaScript on exported pages. Set CSP, frame denial, nosniff, referrer and permissions policies. Keep credentials in server environment variables. | Verified HTTPS redirect, HSTS, security headers and script hashes on production. Requests for /.env, /.git/config, /backend/schema.sql, /docs and /openapi.json returned 404. |
| The original dashboard queried skills once per unit. | Fetch all relevant skills in one join, group by unit ID, add indexes, and fetch only the current exercise body. | The rule suite completed all 11 lessons. The number of course queries stays constant as units are added. |
| Some small labels missed the contrast target. | Darkened XP, gems, stamp lettering and supporting labels. | The final path returned zero axe-core WCAG 2 A/AA violations in the tested desktop and mobile states. Other screens have functional keyboard tests. |
| Early deployment checks produced four snapshots before retention was enabled. | Apply a 30-day storage TTL on saves and add expiration to earlier snapshots. | Checked the store’s metadata and verified expiry on the four earlier files. |

Gitleaks scanned Git history with redaction. No secrets were reported. Private keys and tokens were excluded from the commit. The owner’s plaintext password was never requested in chat. Security review covers the observed build and tested paths.

## Functional and performance checks

### Passport adventures, learner support and timed hearts

- The production field API graded the complete answer path in all 19 standalone missions and nine unit finals. Browser checks covered a branching café order, mistake feedback, a dated stamp, place unlocking, a pinned phrase, the directional walk, a shared challenge, and a microphone recording using a simulated device. Firefox and WebKit selected a real WebP file and completed the photo-label activity. The camera drill uses manual checks.
- On Vercel, Edge downloaded the five-question pack, reloaded it while offline, completed it, reconnected, and verified its saved trip in the same learner’s journal.
- The signed-in help test saw the learner’s actual four hearts after a wrong field answer. Retrying that submission left four hearts. Ask Pip opened the leaderboard and the visual guide. The original walkthrough played from the production origin, and YouTube’s metadata endpoint confirmed the authorship and titles of both external references.
- A newly registered learner moved from fifth place at 0 XP to fourth place at 15 XP after one Spanish lesson. Three lessons and the first unit final produced 60 XP. Retrying the final left the total at 60.
- A deterministic clock test covered five deductions, the 299-second boundary, the first and second heart grants, preservation of the next deadline after another mistake, and the five-heart maximum. The production browser then spent all five hearts, confirmed an immediate refill request returned zero, waited without refreshing until one heart appeared, completed the lesson, and verified XP, rank, locks and mobile persistence.

- The public home page lists American English, Spanish, French, British English, Korean, Japanese, and Italian. At that release, the rule suite graded 145 exercises in 29 lessons. The current catalog has 420 exercises in 84 lessons. The production browser check opened all seven previews, checked three goals per course, and verified both outcomes of a sample question before any learner cookie was created.
- Created a disposable Spanish learner on Vercel, confirmed a fresh start at 0 XP, and verified that a case-insensitive duplicate username and an incorrect password were rejected. Completing the five exercises unlocked the next Spanish skill and awarded 15 XP, including after a completion retry.
- Switched to Korean, opened a fresh mobile browser session and signed in with the same account. Verified the selected course and XP, switched back to Spanish, and found the completed skill and first-lesson achievement. Logged out of one browser, used the other to export learning data and delete the account, then verified that sign-in with its former credentials failed.
- Checked the chooser locally at widths from 320 to 1360 CSS pixels. Firefox and WebKit both completed the Japanese sample and opened the sign-up form at a mobile viewport width. The production account test and Italian lesson regression used Edge.

- Five backend tests covered the full seed, prerequisites, all exercise kinds, retries, replay XP, staleness checks for incomplete lessons, refill prerequisites, daily goals, streak gaps, and reseeding.
- Browser automation exercised the **public** path-to-completion flow, wrong answers, zero hearts, refill, progress after refresh, leaderboard, profile, settings, unit navigation, and mobile player. Additional checks covered the stat dialogs, locked-node toast, word removal, resetting pairs, and leaving the lesson dialog.
- Read the public path and used the searchable course guide in Edge/Chromium, Firefox, and WebKit on Windows. Checked 320, 390, 768, 1024, and 1440 CSS-pixel widths for horizontal overflow. These are engine and emulation checks, not physical iPhone or Android device tests.
- One cold mobile Chromium run showed the actionable path in about **2.5 seconds** with a 4× CPU slowdown, 150 ms emulated latency, and 1.6 Mbps download. This is one observation, not a service-level target.
- Confirmed Brotli delivery and immutable one-year caching for fingerprinted JavaScript. The app uses an HTML skeleton, separate lesson and privacy chunks, one self-hosted Latin variable font, WebP illustrations, reduced-motion handling, and a smaller mobile banner.
- The public preview uses a per-instance date cache. The optional Upstash Redis REST adapter stores only the public seed preview. The account owner must accept the marketplace terms before the external cache can be activated. Private progress always comes from SQLite.
- Independent reads on a restored lesson page run in parallel. Concurrent identical GETs share a promise. Starting a lesson reuses the server response. Selection and pending controls update immediately. The backend confirms grades, remaining hearts and XP.
- The API and Blob store use iad1. An HTTP connection pool reuses connections to storage. Each request uses its own SQLite connection to preserve learner isolation. OpenTelemetry emits slow request spans to host logs. Optional first-party timing shares the lesson-start transaction, avoiding an extra analytics round trip.

### Complexity and bounds

Path construction takes **O(U + S + A + R log R)** time for units, skills, activity dates, and leaderboard entries. Prerequisite lookups use a set of completed skills, adding **O(C)** to build it. Lesson state uses an indexed position lookup and counts the five lesson exercises. Match grading compares a bounded map of pairs. The hosted snapshot design transfers **O(B)** bytes per changed transaction, where B is the size of one learner database. This is practical for a small take-home. A high-volume product would use a database server with row-level operations.

The owner inventory paginates five skills at a time. Course guide search is debounced. The learner path renders one unit at a time, the leaderboard has five people, and the player renders one question. There is no long scrolling result collection requiring virtualization, AI response stream, cart, upload handler, payment processor, password-reset email, or background processing pipeline. Lesson commits must finish before reporting success. Vercel supplies request routing and function scaling. No load or saturation benchmark was run.

## Privacy, licensing, and owner responsibilities

Saved learning requires adult eligibility and acceptance of the published terms. The preview needs no learner cookie. Optional page-load measurement defaults off and is stored as an aggregate with the learner. Users can export their data, withdraw optional measurement consent and permanently delete progress. A live deletion check verified that the original cookie lost access to the deleted session. Storage TTL is separate from provider-managed operational logs.

The demo charges no fees and sends no marketing emails. There are no subscription renewals, marketing consent records or unsubscribe links to manage. The policy gives the maintainer’s public project contact, Vercel’s sub-processor list, the demo’s availability limits, and credits. The service limits saved learning to adults. It does not implement a parent-verification workflow for use by children.

Reviewed the provider’s [data processing addendum](https://vercel.com/legal/dpa) and the [US Copyright Office’s DMCA directory guidance](https://www.copyright.gov/dmca-directory/). The demo has no public user-upload or publishing feature. Applicability of a safe harbor depends on the operator and activity. No DMCA registration, legal certification, or separately signed DPA is claimed. The owner should confirm contractual coverage and the appropriate private business contact before using the demo commercially.

Frontend notices for the self-hosted Nunito font, Lucide icons, and bundled runtime packages are in frontend/public/licenses. System emoji are rendered by the visitor’s device. The site uses original branding and no customer logos. The project’s policy labels AI assistance.

### Original banner

The built-in image-generation tool produced the Tuscan diorama. Desktop and mobile WebP assets live in frontend/public/art/tuscan-diorama.webp and frontend/public/art/tuscan-mobile.webp. The other landscape, fox and landmark illustrations come from artwork/draw.py.

**Generation prompt**

> Create an original extra-wide cinematic panoramic landscape banner for an Italian language learning game. Sophisticated miniature 3D clay diorama of the Tuscan hills with a tiny Florence-inspired town on the RIGHT half: warm terracotta ribbed cathedral dome, creamy bell tower, little arched windows, tiled cottages, slender cypress trees, meandering honey colored road, sunlit fields. Soft shadows, tactile painted wood and ceramic, rounded toy-scale geometry, beautiful golden morning light with jade and sage hills, quiet blue-green sky. The LEFT half is open, softly shaded rich forest green hillside for overlaying white interface text. Keep architecture low and wide in the central horizontal band so it survives panoramic cropping. Landscape only, edge to edge. No text, logos, borders, icons, people, balloons, or UI. Wide 3:1 composition.

## Repeat the checks

Run the commands below from the repository root after building the frontend and installing the backend dependencies. The browser scripts also need Playwright and a browser as described in the README.

```sh
python -m unittest discover -s backend/tests -v
python tests/security_smoke.py
python tests/accounts_smoke.py
python tests/accounts_smoke.py --url https://lingovia-ten.vercel.app
python tests/browser_smoke.py
python tests/browser_smoke.py --url https://lingovia-ten.vercel.app
python tests/field_smoke.py --url https://lingovia-ten.vercel.app
python tests/help_smoke.py --url https://lingovia-ten.vercel.app
npm audit --prefix frontend --omit=dev
```
