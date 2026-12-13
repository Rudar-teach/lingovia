CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, level TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS course_details (course_id INTEGER PRIMARY KEY REFERENCES courses, native TEXT NOT NULL, locale TEXT NOT NULL, flag TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS enrollment (learner_id INTEGER PRIMARY KEY REFERENCES learners, course_id INTEGER NOT NULL REFERENCES courses);
CREATE TABLE IF NOT EXISTS account (id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, salt BLOB NOT NULL, digest BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS login_sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_limit (id INTEGER PRIMARY KEY CHECK(id=1), bucket INTEGER NOT NULL, failures INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS phrases (
    id INTEGER PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES courses, italian TEXT NOT NULL, english TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS units (
    id INTEGER PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES courses, title TEXT NOT NULL, description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY, unit_id INTEGER NOT NULL REFERENCES units, title TEXT NOT NULL,
    prerequisite INTEGER REFERENCES skills
);
CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY, skill_id INTEGER NOT NULL UNIQUE REFERENCES skills, xp INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY, lesson_id INTEGER NOT NULL REFERENCES lessons, position INTEGER NOT NULL,
    kind TEXT NOT NULL, prompt TEXT NOT NULL, body TEXT NOT NULL, answers TEXT NOT NULL,
    UNIQUE(lesson_id, position)
);
CREATE TABLE IF NOT EXISTS learners (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, xp INTEGER NOT NULL, hearts INTEGER NOT NULL CHECK(hearts BETWEEN 0 AND 5),
    gems INTEGER NOT NULL, goal INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
    id TEXT PRIMARY KEY, learner_id INTEGER NOT NULL REFERENCES learners, lesson_id INTEGER NOT NULL REFERENCES lessons,
    position INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', awarded INTEGER NOT NULL DEFAULT 0,
    mode TEXT NOT NULL DEFAULT 'normal', sprint_xp INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active ON attempts(learner_id) WHERE status='active';
CREATE TABLE IF NOT EXISTS submissions (
    attempt_id TEXT NOT NULL REFERENCES attempts, request_id TEXT NOT NULL, response TEXT NOT NULL,
    PRIMARY KEY(attempt_id, request_id)
);
CREATE TABLE IF NOT EXISTS completions (
    learner_id INTEGER NOT NULL REFERENCES learners, skill_id INTEGER NOT NULL REFERENCES skills, day TEXT NOT NULL,
    PRIMARY KEY(learner_id, skill_id)
);
CREATE TABLE IF NOT EXISTS activity (
    learner_id INTEGER NOT NULL REFERENCES learners, day TEXT NOT NULL, xp INTEGER NOT NULL,
    PRIMARY KEY(learner_id, day)
);
CREATE TABLE IF NOT EXISTS rivals (id INTEGER PRIMARY KEY, name TEXT NOT NULL, xp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS achievements (id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS learner_achievements (
    learner_id INTEGER NOT NULL REFERENCES learners, achievement_id INTEGER NOT NULL REFERENCES achievements,
    PRIMARY KEY(learner_id, achievement_id)
);
CREATE INDEX IF NOT EXISTS skills_by_unit ON skills(unit_id, id);
CREATE TABLE IF NOT EXISTS heart_clock(learner_id INTEGER PRIMARY KEY REFERENCES learners,next_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS hint_wallet(learner_id INTEGER PRIMARY KEY REFERENCES learners,remaining INTEGER NOT NULL CHECK(remaining BETWEEN 0 AND 3),next_at INTEGER);
CREATE TABLE IF NOT EXISTS hint_receipts(learner_id INTEGER NOT NULL REFERENCES learners,scope TEXT NOT NULL,clue TEXT NOT NULL,PRIMARY KEY(learner_id,scope));
CREATE TABLE IF NOT EXISTS field_turns(run_id TEXT NOT NULL, turn INTEGER NOT NULL, scene TEXT NOT NULL, transcript TEXT NOT NULL, PRIMARY KEY(run_id,turn));
CREATE TABLE IF NOT EXISTS field_runs (
    id TEXT PRIMARY KEY, learner_id INTEGER NOT NULL REFERENCES learners, scene TEXT NOT NULL,
    day TEXT NOT NULL, entries TEXT NOT NULL, mistakes TEXT NOT NULL, learned TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS field_history ON field_runs(learner_id,day);
CREATE TABLE IF NOT EXISTS field_scenes(key TEXT PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS field_notes (
    learner_id INTEGER NOT NULL REFERENCES learners, name TEXT NOT NULL, value TEXT NOT NULL,
    PRIMARY KEY(learner_id,name)
);
CREATE INDEX IF NOT EXISTS units_by_course ON units(course_id, id);
CREATE TABLE IF NOT EXISTS consent (
    id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL, accepted_at TEXT NOT NULL,
    speed_metrics INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS page_speed (
    id INTEGER PRIMARY KEY CHECK(id=1), samples INTEGER NOT NULL, total_ms INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS timed_runs (
    id TEXT PRIMARY KEY,
    learner_id INTEGER NOT NULL REFERENCES learners,
    course_id INTEGER NOT NULL REFERENCES courses,
    skill_id INTEGER NOT NULL REFERENCES skills,
    correct_count INTEGER NOT NULL,
    bonus_xp INTEGER NOT NULL,
    seconds_remaining INTEGER NOT NULL,
    score INTEGER NOT NULL,
    day TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS legendary_completions (
    learner_id INTEGER NOT NULL REFERENCES learners,
    skill_id INTEGER NOT NULL REFERENCES skills,
    day TEXT NOT NULL,
    PRIMARY KEY(learner_id, skill_id)
);
CREATE TABLE IF NOT EXISTS learner_inventory (
    learner_id INTEGER PRIMARY KEY REFERENCES learners,
    streak_freezes INTEGER NOT NULL DEFAULT 0,
    xp_boost_until INTEGER NOT NULL DEFAULT 0,
    pip_outfit TEXT NOT NULL DEFAULT 'default',
    wager_start_day TEXT,
    wager_active INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS skill_crowns (
    learner_id INTEGER NOT NULL REFERENCES learners,
    skill_id INTEGER NOT NULL REFERENCES skills,
    crowns INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY(learner_id, skill_id)
);
CREATE TABLE IF NOT EXISTS quest_claims (
    learner_id INTEGER NOT NULL REFERENCES learners,
    day TEXT NOT NULL,
    quest_id TEXT NOT NULL,
    PRIMARY KEY(learner_id, day, quest_id)
);
CREATE TABLE IF NOT EXISTS bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER NOT NULL REFERENCES learners,
    course_id INTEGER NOT NULL REFERENCES courses,
    phrase TEXT NOT NULL,
    translation TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE(learner_id, course_id, phrase)
);
CREATE TABLE IF NOT EXISTS story_runs (
    learner_id INTEGER NOT NULL REFERENCES learners,
    story_key TEXT NOT NULL,
    day TEXT NOT NULL,
    PRIMARY KEY(learner_id, story_key)
);
CREATE TABLE IF NOT EXISTS friends (
    learner_id INTEGER NOT NULL REFERENCES learners,
    name TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    course TEXT NOT NULL DEFAULT 'Italian',
    PRIMARY KEY(learner_id, name)
);
CREATE TABLE IF NOT EXISTS classrooms (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classroom_members (
    code TEXT NOT NULL REFERENCES classrooms,
    name TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    me INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(code, name)
);
CREATE TABLE IF NOT EXISTS practice_sessions (
    id TEXT PRIMARY KEY,
    learner_id INTEGER NOT NULL REFERENCES learners,
    kind TEXT NOT NULL,
    target_id INTEGER NOT NULL DEFAULT 0,
    exercises TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gem_rewards (
    learner_id INTEGER PRIMARY KEY REFERENCES learners,
    streak_day INTEGER NOT NULL DEFAULT 0,
    last_claim_at INTEGER NOT NULL DEFAULT 0,
    next_claim_at INTEGER NOT NULL DEFAULT 0
);
