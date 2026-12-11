import json
import random
from datetime import date, datetime, timedelta, timezone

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
        for statement in (ROOT / "schema.sql").read_text().split(";"):
            if statement.strip():
                db.execute(statement)
        if db.execute("SELECT 1 FROM courses").fetchone():
            seed_phrases(db)
            return
        db.execute("INSERT INTO courses VALUES (1, 'Italian', 'Beginner')")
        seed_phrases(db)
        db.executemany(
            "INSERT INTO units VALUES (?,1,?,?)", [(i, *u) for i, u in enumerate(UNITS, 1)]
        )
        for i, row in enumerate(LESSONS, 1):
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

            db.execute("INSERT INTO skills VALUES (?,?,?,?)", (i, unit, title, i - 1 or None))
            db.execute("INSERT INTO lessons VALUES (?,?,15)", (i, i))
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
                    "Translate this sentence",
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
                    "INSERT INTO exercises(lesson_id,position,kind,prompt,body,answers) VALUES (?,?,?,?,?,?)",
                    (i, pos, kind, question, json.dumps(body), json.dumps(answers)),
                )
        db.execute("INSERT INTO learners VALUES (1,'Alex Morgan',120,5,250,30)")
        for offset, points in enumerate([15, 15, 15, 15, 15, 15, 30]):
            db.execute(
                "INSERT INTO activity VALUES (1,?,?)",
                ((day - timedelta(days=offset)).isoformat(), points),
            )
        db.executemany(
            "INSERT INTO completions VALUES (1,?,?)",
            [(1, (day - timedelta(days=1)).isoformat()), (2, day.isoformat())],
        )
        db.executemany(
            "INSERT INTO rivals VALUES (?,?,?)",
            [(1, "Sofia R.", 185), (2, "Marco B.", 150), (3, "Nina K.", 95), (4, "Leo D.", 80)],
        )
        db.executemany(
            "INSERT INTO achievements VALUES (?,?,?)",
            [
                (1, "First words", "Complete your first lesson"),
                (2, "On fire", "Reach a seven-day streak"),
            ],
        )
        db.executemany("INSERT INTO learner_achievements VALUES (1,?)", [(1,), (2,)])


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
