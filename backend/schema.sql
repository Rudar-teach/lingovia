CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, level TEXT NOT NULL);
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
    position INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', awarded INTEGER NOT NULL DEFAULT 0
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
CREATE INDEX IF NOT EXISTS units_by_course ON units(course_id, id);
CREATE TABLE IF NOT EXISTS consent (
    id INTEGER PRIMARY KEY CHECK(id=1), version TEXT NOT NULL, accepted_at TEXT NOT NULL,
    speed_metrics INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS page_speed (
    id INTEGER PRIMARY KEY CHECK(id=1), samples INTEGER NOT NULL, total_ms INTEGER NOT NULL
);
