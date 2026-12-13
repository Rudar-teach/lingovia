import json
import random
from datetime import date, datetime, timedelta, timezone

from .catalog import seed_catalog
from .content import LESSONS, UNITS
from .db import ROOT, database

IST = timezone(timedelta(hours=5, minutes=30))


def today() -> date:
    return datetime.now(IST).date()


def shuffled(rng, values):
    options = list(values)
    rng.shuffle(options)
    return options


def seed(day=None):
    day = day or today()
    with database(write=True) as db:
        populate(db, day)


def _seed_italian_lesson(db, i, row):
    (
        unit,
        title,
        phrase,
        meaning,
        sentence,
        translation,
        pairs,
        blank,
        missing,
        prompt,
        typed,
    ) = row
    rng = random.Random(i)

    db.execute("INSERT OR IGNORE INTO skills VALUES (?,?,?,?)", (i, unit, title, i - 1 or None))
    db.execute("INSERT OR IGNORE INTO lessons VALUES (?,?,15)", (i, i))
    exercises = [
        (
            "choice",
            "Choose the correct meaning",
            {
                "text": phrase,
                "options": shuffled(rng, [meaning, "See you later", "My pleasure"]),
            },
            [meaning],
        ),
        (
            "bank",
            "Translate into English",
            {
                "text": sentence,
                "words": shuffled(rng, translation.split() + ["island", "green"]),
            },
            [translation],
        ),
        (
            "match",
            "Match the pairs",
            {
                "left": shuffled(rng, [a for a, b in pairs]),
                "right": shuffled(rng, [b for a, b in pairs]),
            },
            dict(pairs),
        ),
        (
            "blank",
            "Fill in the blank",
            {"text": blank, "options": shuffled(rng, [missing, "notte", "tempo"])},
            [missing],
        ),
        ("typed", "Write it in Italian", {"text": prompt}, typed),
    ]
    for pos, (kind, question, body, answers) in enumerate(exercises):
        db.execute(
            "INSERT OR IGNORE INTO exercises(lesson_id,position,kind,prompt,body,answers) VALUES (?,?,?,?,?,?)",
            (i, pos, kind, question, json.dumps(body), json.dumps(answers)),
        )


def populate(db, day):
    from .fieldwork import seed_scenes

    for statement in (ROOT / "schema.sql").read_text().split(";"):
        if statement.strip():
            db.execute(statement)
    if db.execute("SELECT 1 FROM courses").fetchone():
        cols = {row[1] for row in db.execute("PRAGMA table_info(attempts)")}
        if "mode" not in cols:
            db.execute("ALTER TABLE attempts ADD COLUMN mode TEXT NOT NULL DEFAULT 'normal'")
        if "sprint_xp" not in cols:
            db.execute("ALTER TABLE attempts ADD COLUMN sprint_xp INTEGER NOT NULL DEFAULT 0")
        db.executemany(
            "INSERT OR IGNORE INTO units VALUES (?,1,?,?)",
            [(i, *u) for i, u in enumerate(UNITS, 1)],
        )
        db.execute("INSERT OR IGNORE INTO learner_inventory(learner_id) VALUES (1)")
        db.execute("INSERT OR IGNORE INTO heart_clock SELECT id,unixepoch()+300 FROM learners WHERE hearts<5")
        db.execute("UPDATE rivals SET xp=130 WHERE id=2 AND xp=150")
        db.execute("UPDATE rivals SET xp=10 WHERE id=4 AND xp=80")
        for i, row in enumerate(LESSONS, 1):
            if not db.execute("SELECT 1 FROM skills WHERE id=?", (i,)).fetchone():
                _seed_italian_lesson(db, i, row)
        # Update existing learner snapshots without replacing exercise or attempt IDs.
        db.execute("""UPDATE exercises SET prompt=CASE
            WHEN lesson_id BETWEEN 201 AND 212 OR lesson_id BETWEEN 501 AND 512
            THEN 'Describe the meaning in English' ELSE 'Translate into English' END
            WHERE kind='bank' AND prompt IN ('Translate this sentence','Build the English meaning')""")
        db.execute("UPDATE exercises SET body=json_set(body,'$.text',?) WHERE lesson_id=1 AND kind='blank' AND json_extract(body,'$.text')=?",
                   ("Buona ___! (good evening)", "Buona ___!"))
        db.execute("UPDATE exercises SET answers=? WHERE lesson_id=402 AND kind='typed' AND answers=?",
                   (json.dumps(["pain", "le pain", "du pain"]), json.dumps(["pain"])))
        seed_phrases(db)
        seed_catalog(db)
        seed_scenes(db)
        return
    db.execute("INSERT INTO courses VALUES (1, 'Italian', 'Beginner')")
    seed_phrases(db)
    db.executemany("INSERT INTO units VALUES (?,1,?,?)", [(i, *u) for i, u in enumerate(UNITS, 1)])
    for i, row in enumerate(LESSONS, 1):
        _seed_italian_lesson(db, i, row)
    db.execute("INSERT INTO learners VALUES (1,'Alex Morgan',120,5,250,30)")
    db.execute("INSERT OR IGNORE INTO learner_inventory(learner_id) VALUES (1)")
    for offset, points in enumerate([15, 15, 15, 15, 15, 15, 30]):
        db.execute(
            "INSERT INTO activity VALUES (1,?,?)",
            ((day - timedelta(days=offset)).isoformat(), points),
        )
    db.executemany(
        "INSERT INTO completions VALUES (1,?,?)",
        [(1, (day - timedelta(days=1)).isoformat()), (2, day.isoformat())],
    )
    db.executemany("INSERT OR IGNORE INTO skill_crowns VALUES (1,?,1)", [(1,), (2,)])
    db.executemany(
        "INSERT INTO rivals VALUES (?,?,?)",
        [(1, "Sofia R.", 185), (2, "Marco B.", 130), (3, "Nina K.", 95), (4, "Leo D.", 10)],
    )
    db.executemany(
        "INSERT INTO achievements VALUES (?,?,?)",
        [
            (1, "First words", "Complete your first lesson"),
            (2, "On fire", "Reach a seven-day streak"),
        ],
    )
    db.executemany("INSERT INTO learner_achievements VALUES (1,?)", [(1,), (2,)])
    seed_catalog(db)
    seed_scenes(db)


def seed_phrases(db):
    db.executemany(
        "INSERT OR IGNORE INTO phrases VALUES (?,1,?,?)",
        [
            (1, "Passo dopo passo.", "Step by step."),
            (2, "Che bello!", "How lovely!"),
            (3, "A presto!", "See you soon!"),
        ],
    )


if __name__ == "__main__":
    seed()
    print("Lingovia database ready.")
