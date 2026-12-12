import json
import os
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from backend.db import database
from backend.rules import complete, dashboard, start, streak, submit
from backend.seed import seed

DAY = date(2026, 12, 12)


class LearningLoop(unittest.TestCase):
    def test_shared_hint_refill_and_receipts(self):
        from backend.hints import wallet

        with database(True) as db:
            self.assertEqual(wallet(db, "lesson/1", now=1000)["remaining"], 3)
            self.assertEqual(wallet(db, "lesson/1", "A clue", 1000)["remaining"], 2)
            self.assertEqual(wallet(db, "lesson/1", "Retry", 1001)["clue"], "A clue")
            self.assertEqual(wallet(db, "field/1", "Field clue", 1020)["remaining"], 1)
            self.assertEqual(wallet(db, "journal/1", "Review clue", 1040)["remaining"], 0)
            with self.assertRaises(HTTPException):
                wallet(db, "lesson/2", "Next clue", 1299)
        with database(True) as db:
            self.assertEqual(wallet(db, "new", now=1300)["remaining"], 1)
            self.assertEqual(wallet(db, "lesson/2", "Next clue", 1310)["next_at"], 1600)
            self.assertEqual(wallet(db, "new", now=1600)["remaining"], 1)
            self.assertEqual(wallet(db, "new", now=2500)["remaining"], 3)
            self.assertIsNone(wallet(db, "new", now=2500)["next_at"])
            self.assertEqual(
                db.execute("SELECT xp,hearts FROM learners WHERE id=1").fetchone()[:], (120, 5)
            )

    def test_five_minute_recovery(self):
        from backend.rules import heart_state, lose_heart

        with database(True) as db:
            for i in range(5):
                self.assertEqual(lose_heart(db, 1000 + i), 4 - i)
            self.assertEqual(heart_state(db, 1299)["hearts"], 0)
            self.assertEqual(heart_state(db, 1300), {"hearts": 1, "next_heart_at": 1600})
            self.assertEqual(lose_heart(db, 1310), 0)
            self.assertEqual(heart_state(db, 1600)["hearts"], 1)
            self.assertEqual(heart_state(db, 9999), {"hearts": 5, "next_heart_at": None})
            self.assertEqual(lose_heart(db, 10000), 4)
            self.assertEqual(heart_state(db, 10000)["next_heart_at"], 10300)

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, DATABASE_PATH=str(Path(folder.name) / "test.sqlite3"))
        env.start()
        self.addCleanup(env.stop)
        seed(DAY)

    def test_existing_lesson_content_upgrades(self):
        with database(True) as db:
            db.execute("UPDATE exercises SET prompt='Translate this sentence' WHERE kind='bank' AND lesson_id IN (3,201)")
            db.execute("UPDATE exercises SET answers=? WHERE kind='typed' AND lesson_id=402", (json.dumps(["pain"]),))
        seed(DAY)
        with database() as db:
            for lesson, prompt in [(3,"Translate into English"), (201,"Describe the meaning in English")]:
                row = db.execute("SELECT prompt FROM exercises WHERE lesson_id=? AND kind='bank'", (lesson,)).fetchone()
                self.assertEqual(row["prompt"], prompt)
            row = db.execute("SELECT answers FROM exercises WHERE lesson_id=402 AND kind='typed'").fetchone()
            self.assertIn("du pain", json.loads(row["answers"]))

    def test_full_lesson(self):
        with database(True) as db:
            key = start(db, 3)["id"]
            self.assertEqual(key, start(db, 3)["id"])
            with self.assertRaises(HTTPException):
                complete(db, key, DAY)
            values = [
                "A coffee",
                "A tea please",
                {"Latte": "Milk", "Acqua": "Water", "Zucchero": "Sugar"},
                "favore",
                "  GRAZIE! ",
            ]
            for index, value in enumerate(values):
                session = start(db, 3)
                result = submit(db, key, session["exercise"]["id"], value, str(index), DAY)
                self.assertTrue(result["correct"])
            self.assertEqual(complete(db, key, DAY)["awarded"], 15)
            complete(db, key, DAY)
        seed(DAY)
        with database() as db:
            data = dashboard(db, DAY)
            self.assertEqual(data["learner"]["xp"], 135)
            self.assertEqual(data["learner"]["daily_xp"], 30)
            self.assertEqual(data["learner"]["streak"], 7)
            self.assertEqual(data["units"][0]["skills"][3]["status"], "available")
            self.assertEqual(len(data["badges"]), 2)

    def test_mistakes_and_lock(self):
        with database(True) as db:
            with self.assertRaises(HTTPException):
                start(db, 4)
            session = start(db, 3)
            for i in range(5):
                args = (db, session["id"], session["exercise"]["id"], "incorrect", str(i), DAY)
                result = submit(*args)
                self.assertEqual(result, submit(*args))
                self.assertEqual(result["session"]["hearts"], 4 - i)
            self.assertEqual(result["session"]["status"], "empty")
            with self.assertRaises(HTTPException):
                start(db, 3)

    def test_streak_dates(self):
        days = [(DAY - timedelta(days=offset)).isoformat() for offset in (1, 2, 3, 3)]
        self.assertEqual(streak(days, DAY), 3)
        self.assertEqual(streak(days + [DAY.isoformat()], DAY), 4)
        self.assertEqual(streak(days, DAY + timedelta(days=1)), 0)
        self.assertEqual(streak([DAY.isoformat()], DAY), 1)

    def test_activity_across_midnight_and_gap(self):
        with database(True) as db:
            session = start(db, 3)
            args = (db, session["id"], session["exercise"]["id"], "incorrect")
            tomorrow = DAY + timedelta(days=1)
            submit(*args, "first", tomorrow)
            submit(*args, "second", tomorrow)
            self.assertEqual(dashboard(db, tomorrow)["learner"]["streak"], 8)
            self.assertEqual(dashboard(db, tomorrow)["learner"]["daily_xp"], 0)
            later = DAY + timedelta(days=4)
            submit(*args, "later", later)
            self.assertEqual(dashboard(db, later)["learner"]["streak"], 1)

    def test_entire_seeded_course_and_replay(self):
        with database(True) as db:
            lessons = [row[0] for row in db.execute("SELECT id FROM lessons ORDER BY id")]
            self.assertEqual(len(lessons), 84)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM exercises").fetchone()[0], 420)
            for lesson in lessons:
                key = start(db, lesson)["id"]
                for item in db.execute(
                    "SELECT * FROM exercises WHERE lesson_id=? ORDER BY position", (lesson,)
                ).fetchall():
                    answers = json.loads(item["answers"])
                    body = json.loads(item["body"])
                    value = answers if item["kind"] == "match" else answers[0]
                    if item["kind"] == "bank":
                        self.assertTrue(all(word in body["words"] for word in value.split()))
                    if "options" in body:
                        self.assertIn(value, body["options"])
                    self.assertTrue(
                        submit(db, key, item["id"], value, str(item["id"]), DAY)["correct"]
                    )
                self.assertEqual(complete(db, key, DAY)["awarded"], 0 if lesson <= 2 else 15)
            for course in range(1, 8):
                data = dashboard(db, DAY, course)
                self.assertTrue(
                    all(s["status"] == "completed" for u in data["units"] for s in u["skills"])
                )


if __name__ == "__main__":
    unittest.main()
