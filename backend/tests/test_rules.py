import json
import os
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from backend.db import database
from backend.rules import complete, dashboard, finish_timed, start, streak, submit
from backend.seed import seed, today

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

    def test_ist_date_changes_at_1830_utc(self):
        for minute, expected in [(29, DAY), (30, DAY + timedelta(days=1))]:
            instant = datetime(2026, 12, 12, 18, minute, tzinfo=timezone.utc)
            with patch("backend.seed.datetime") as clock:
                clock.now.side_effect = instant.astimezone
                self.assertEqual(today(), expected)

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
            self.assertEqual(len(lessons), 175)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM exercises").fetchone()[0], 875)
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

    def test_timed_sprint_and_legendary_modes(self):
        with database(True) as db:
            # Timed sprint awards +2 XP per correct answer, deducts hearts on wrong answer, and records high score
            session = start(db, 3, mode="timed")
            self.assertEqual(session["mode"], "timed")
            wrong = submit(db, session["id"], session["exercise"]["id"], "wrong", "w1", DAY, timed=True, seconds_left=110)
            self.assertFalse(wrong["correct"])
            self.assertEqual(wrong["sprint_xp_awarded"], 0)
            self.assertEqual(wrong["session"]["hearts"], 4)

            values = [
                "A coffee",
                "A tea please",
                {"Latte": "Milk", "Acqua": "Water", "Zucchero": "Sugar"},
                "favore",
                "grazie",
            ]
            for idx, val in enumerate(values):
                cur = start(db, 3, mode="timed")
                res = submit(db, session["id"], cur["exercise"]["id"], val, f"t{idx}", DAY, timed=True, seconds_left=90)
                self.assertTrue(res["correct"])
                self.assertEqual(res["sprint_xp_awarded"], 2)
                # Idempotent retry never double-awards sprint XP
                self.assertEqual(
                    submit(db, session["id"], cur["exercise"]["id"], val, f"t{idx}", DAY, timed=True, seconds_left=90),
                    res,
                )
            done = complete(db, session["id"], DAY, timed=True, seconds_left=90)
            self.assertEqual(done["awarded"], 15)
            self.assertEqual(done["sprint_xp"], 10)
            self.assertIsNotNone(done["timed_summary"])
            self.assertTrue(done["timed_summary"]["is_new_best"])

            dash = dashboard(db, DAY)
            self.assertEqual(dash["learner"]["xp"], 145)
            self.assertEqual(dash["timed_best"]["score"], done["timed_summary"]["score"])
            self.assertTrue(any(r["me"] and r["score"] == done["timed_summary"]["score"] for r in dash["timed_board"]))

            # Timed expiry mid-run via finish_timed keeps earned sprint XP and records partial run
            s2 = start(db, 1, mode="timed")
            r2 = submit(db, s2["id"], s2["exercise"]["id"], "Good morning", "exp1", DAY, timed=True, seconds_left=5)
            self.assertTrue(r2["correct"])
            expired = finish_timed(db, s2["id"], DAY, seconds_left=0)
            self.assertEqual(expired["status"], "completed")
            self.assertEqual(expired["awarded"], 0)
            self.assertEqual(expired["sprint_xp"], 2)

            # Legendary mode converts bank/blank to typed, expands choice to 5 options, and awards +40 XP once
            leg = start(db, 1, mode="legendary")
            self.assertEqual(leg["mode"], "legendary")
            self.assertEqual(leg["exercise"]["kind"], "choice")
            self.assertEqual(len(leg["exercise"]["options"]), 5)
            leg_values = [
                "Good morning",
                "See you tomorrow",
                {"Ciao": "Hello", "Grazie": "Thanks", "Arrivederci": "Goodbye"},
                "sera",
                "ciao",
            ]
            for idx, val in enumerate(leg_values):
                cur = start(db, 1, mode="legendary")
                if idx in (1, 3):
                    self.assertEqual(cur["exercise"]["kind"], "typed")
                res = submit(db, leg["id"], cur["exercise"]["id"], val, f"l{idx}", DAY)
                self.assertTrue(res["correct"])
            leg_done = complete(db, leg["id"], DAY)
            self.assertEqual(leg_done["awarded"], 40)

            # Replaying Legendary awards 0 XP
            leg2 = start(db, 1, mode="legendary")
            for idx, val in enumerate(leg_values):
                cur = start(db, 1, mode="legendary")
                submit(db, leg2["id"], cur["exercise"]["id"], val, f"l2-{idx}", DAY)
            self.assertEqual(complete(db, leg2["id"], DAY)["awarded"], 0)

            dash2 = dashboard(db, DAY)
            self.assertTrue(dash2["units"][0]["skills"][0]["legendary"])
            self.assertEqual(dash2["units"][0]["skills"][0]["crown_level"], 2)

    def test_shop_quests_practice_bookmarks_and_typo_forgiveness(self):
        from backend.rules import (
            add_bookmark,
            add_friend,
            buy_shop_item,
            claim_quest,
            claim_wager,
            complete_story,
            create_classroom,
            finish_practice_session,
            join_classroom,
            lose_heart,
            set_daily_goal,
            start_practice_session,
        )

        with database(True) as db:
            # Accent and typo forgiveness on typed exercise
            s = start(db, 3)
            for idx, val in enumerate([
                "A coffee",
                "A tea please",
                {"Latte": "Milk", "Acqua": "Water", "Zucchero": "Sugar"},
                "favore",
                "grazei",  # 1-char transposition typo on 'grazie'
            ]):
                cur = start(db, 3)
                res = submit(db, s["id"], cur["exercise"]["id"], val, f"tp{idx}", DAY)
                self.assertTrue(res["correct"])
                if idx == 4:
                    self.assertIsNotNone(res["typo_note"])
            complete(db, s["id"], DAY)

            # Shop purchases & streak wager
            buy_shop_item(db, "xp_boost", DAY)
            buy_shop_item(db, "amulet", DAY)
            self.assertEqual(claim_wager(db, DAY)["gems"], 200)
            # Claim xp_goal quest before raising daily goal to 50
            q = claim_quest(db, DAY, "xp_goal")
            self.assertTrue(q["claimed"])
            set_daily_goal(db, 50)

            # Heart-free practice restores 1 heart
            for _ in range(5):
                lose_heart(db)
            hp = start_practice_session(db, "heart_practice", 1)
            res_hp = finish_practice_session(db, hp["id"], [e["answer"] for e in hp["exercises"]], DAY)
            self.assertEqual(res_hp["hearts"], 1)

            # Unit test-out unlocks entire unit 2
            ut = start_practice_session(db, "unit_test_out", 1, target_id=2)
            res_ut = finish_practice_session(db, ut["id"], [e["answer"] for e in ut["exercises"]], DAY)
            self.assertTrue(res_ut["passed"])

            # Stories, bookmarks, friends, classroom
            self.assertGreater(complete_story(db, "cafe-story", DAY)["xp_awarded"], 0)
            bms = add_bookmark(db, 1, "Buongiorno", "Good morning")
            self.assertEqual(len(bms), 1)
            self.assertEqual(len(add_friend(db, "Elena", 220, 9, "Italian")), 1)
            c = create_classroom(db, "Italian 101")
            self.assertTrue(c["code"].startswith("LINGO-"))
            self.assertEqual(join_classroom(db, "LINGO-TEST01")["code"], "LINGO-TEST01")
            dash = dashboard(db, DAY)
            self.assertEqual(dash["learner"]["goal"], 50)
            self.assertEqual(len(dash["course_progress"]), 7)
            self.assertEqual(len(dash["activity_days"]), 30)

    def test_daily_gem_rewards_seven_day_cycle_and_24h_timer(self):
        from backend.rules import claim_daily_gems, gem_reward_state
        from backend.seed import populate

        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "gems.sqlite3"
            with database(True, path) as db:
                populate(db, DAY)
                t0 = 1_700_000_000
                st = gem_reward_state(db, t0)
                self.assertTrue(st["can_claim"])
                self.assertEqual([d["gems"] for d in st["days"]], [100, 200, 300, 400, 500, 600, 1000])

                # Day 1 -> +100 gems, starts 24h timer
                c1 = claim_daily_gems(db, t0)
                self.assertEqual(c1["claimed_day"], 1)
                self.assertEqual(c1["awarded_gems"], 100)
                self.assertEqual(c1["gems"], 350)
                self.assertFalse(c1["gem_rewards"]["can_claim"])
                self.assertEqual(c1["gem_rewards"]["seconds_remaining"], 86400)
                self.assertEqual(c1["gem_rewards"]["next_gems"], 200)

                # Early claim before 24h is rejected
                with self.assertRaises(HTTPException) as ctx:
                    claim_daily_gems(db, t0 + 3600)
                self.assertEqual(ctx.exception.status_code, 409)

                # Day 2 after 24h -> +200 gems; continue through Day 7 -> +1000 gems
                total = 350
                expected = [200, 300, 400, 500, 600, 1000]
                for idx, reward in enumerate(expected, 2):
                    res = claim_daily_gems(db, t0 + (idx - 1) * 86400)
                    total += reward
                    self.assertEqual(res["claimed_day"], idx)
                    self.assertEqual(res["awarded_gems"], reward)
                    self.assertEqual(res["gems"], total)

                # After 7 days + 24h cooldown, cycle restarts cleanly at Day 1 (+100 gems)
                st7 = gem_reward_state(db, t0 + 7 * 86400)
                self.assertTrue(st7["can_claim"])
                self.assertEqual(st7["next_day"], 1)
                self.assertEqual(st7["next_gems"], 100)


if __name__ == "__main__":
    unittest.main()
