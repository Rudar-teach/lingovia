"""Learning rules. Route handlers supply one transaction per operation."""

import json
import re
import time
import unicodedata
from datetime import timedelta
from uuid import uuid4

from fastapi import HTTPException

LEARNER = 1


def heart_state(db, now=None):
    now = int(time.time()) if now is None else now
    count, deadline = db.execute(
        """SELECT hearts,next_at FROM learners LEFT JOIN heart_clock ON learner_id=id WHERE id=?""",
        (LEARNER,),
    ).fetchone()
    if deadline and now >= deadline:
        earned = (now - deadline) // 300 + 1
        count = min(5, count + earned)
        deadline += earned * 300
    return {"hearts": count, "next_heart_at": deadline if count < 5 else None}


def lose_heart(db, now=None):
    now = int(time.time()) if now is None else now
    current = heart_state(db, now)
    if not current["hearts"]:
        raise HTTPException(409, "Wait for your next heart.")
    remaining = current["hearts"] - 1
    db.execute("UPDATE learners SET hearts=? WHERE id=?", (remaining, LEARNER))
    db.execute(
        "INSERT OR REPLACE INTO heart_clock VALUES (?,?)",
        (LEARNER, current["next_heart_at"] or now + 300),
    )
    return remaining


def streak(days, day):
    dates = set(days)
    if day.isoformat() not in dates:
        day -= timedelta(days=1)
    count = 0
    while day.isoformat() in dates:
        count += 1
        day -= timedelta(days=1)
    return count


def dashboard(db, day, course_id=None):
    learner = dict(db.execute("SELECT * FROM learners WHERE id=?", (LEARNER,)).fetchone())
    learner.update(heart_state(db))
    activity = dict(db.execute("SELECT day,xp FROM activity WHERE learner_id=?", (LEARNER,)))
    learner.update(streak=streak(activity, day), daily_xp=activity.get(day.isoformat(), 0))
    done = {
        r[0] for r in db.execute("SELECT skill_id FROM completions WHERE learner_id=?", (LEARNER,))
    }
    course_id = (
        course_id
        or db.execute("SELECT course_id FROM enrollment WHERE learner_id=?", (LEARNER,)).fetchone()[
            0
        ]
    )
    course = dict(
        db.execute(
            "SELECT c.*,d.flag,d.locale FROM courses c JOIN course_details d ON d.course_id=c.id WHERE c.id=?",
            (course_id,),
        ).fetchone()
    )
    units = [
        {**u, "skills": []}
        for u in db.execute(
            "SELECT id,title,description FROM units WHERE course_id=? ORDER BY id", (course["id"],)
        )
    ]
    unit_by_id = {u["id"]: u for u in units}
    rows = db.execute(
        """SELECT s.id,s.unit_id,s.title,s.prerequisite,l.id AS lesson_id,l.xp
        FROM skills s JOIN lessons l ON l.skill_id=s.id JOIN units u ON u.id=s.unit_id
        WHERE u.course_id=? ORDER BY s.id""",
        (course["id"],),
    )
    for row in rows:
        unlocked = row["prerequisite"] is None or row["prerequisite"] in done
        status = "completed" if row["id"] in done else "available" if unlocked else "locked"
        unit_by_id[row["unit_id"]]["skills"].append({**row, "status": status})
    rivals = [dict(r, me=False) for r in db.execute("SELECT name,xp FROM rivals ORDER BY id")]
    rivals.append({"name": learner["name"], "xp": learner["xp"], "me": True})
    badges = [
        dict(r)
        for r in db.execute(
            """SELECT a.* FROM achievements a JOIN learner_achievements la
                                             ON a.id=la.achievement_id WHERE la.learner_id=?""",
            (LEARNER,),
        )
    ]
    phrases = db.execute(
        "SELECT italian,english FROM phrases WHERE course_id=? ORDER BY id", (course["id"],)
    ).fetchall()
    phrase = dict(phrases[day.toordinal() % len(phrases)])
    return {
        "learner": learner,
        "course": course,
        "units": units,
        "board": sorted(rivals, key=lambda p: -p["xp"]),
        "badges": badges,
        "phrase": phrase,
    }


def attempt(db, attempt_id):
    row = db.execute(
        "SELECT * FROM attempts WHERE id=? AND learner_id=?", (attempt_id, LEARNER)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Lesson session not found.")
    return row


def state(db, attempt_id):
    from .seed import today

    row = attempt(db, attempt_id)
    lesson = db.execute(
        """SELECT s.title,c.name language FROM skills s JOIN lessons l ON l.skill_id=s.id
        JOIN units u ON s.unit_id=u.id JOIN courses c ON c.id=u.course_id WHERE l.id=?""",
        (row["lesson_id"],),
    ).fetchone()
    total = db.execute(
        "SELECT COUNT(*) FROM exercises WHERE lesson_id=?", (row["lesson_id"],)
    ).fetchone()[0]
    current = None
    if row["status"] == "active" and row["position"] < total:
        item = db.execute(
            "SELECT id,kind,prompt,body FROM exercises WHERE lesson_id=? AND position=?",
            (row["lesson_id"], row["position"]),
        ).fetchone()
        current = {
            "id": item["id"],
            "kind": item["kind"],
            "prompt": item["prompt"],
            **json.loads(item["body"]),
        }
    return {
        **row,
        "title": lesson["title"],
        "language": lesson["language"],
        "streak": streak(
            [r[0] for r in db.execute("SELECT day FROM activity WHERE learner_id=?", (LEARNER,))],
            today(),
        ),
        "total": total,
        "exercise": current,
        **heart_state(db),
    }


def start(db, lesson_id):
    skill = db.execute(
        "SELECT s.prerequisite FROM skills s JOIN lessons l ON s.id=l.skill_id WHERE l.id=?",
        (lesson_id,),
    ).fetchone()
    if skill is None:
        raise HTTPException(404, "Lesson not found.")
    if (
        skill[0]
        and not db.execute(
            "SELECT 1 FROM completions WHERE learner_id=? AND skill_id=?", (LEARNER, skill[0])
        ).fetchone()
    ):
        raise HTTPException(403, "Complete the previous skill first.")
    if heart_state(db)["hearts"] == 0:
        raise HTTPException(409, "Refill your hearts to start a lesson.")
    active = db.execute(
        "SELECT * FROM attempts WHERE learner_id=? AND status='active'", (LEARNER,)
    ).fetchone()
    if active and active["lesson_id"] == lesson_id:
        return state(db, active["id"])
    if active:
        db.execute("UPDATE attempts SET status='closed' WHERE id=?", (active["id"],))
    key = str(uuid4())
    db.execute(
        "INSERT INTO attempts(id,learner_id,lesson_id) VALUES (?,?,?)", (key, LEARNER, lesson_id)
    )
    return state(db, key)


def normalize(value):
    text = unicodedata.normalize("NFC", value).casefold().replace("’", "'")
    return " ".join(re.sub(r"[.,!?]", "", text).split())


def submit(db, key, exercise_id, value, request_id, day):
    row = attempt(db, key)
    cached = db.execute(
        "SELECT response FROM submissions WHERE attempt_id=? AND request_id=?", (key, request_id)
    ).fetchone()
    if cached:
        return json.loads(cached[0])
    if not heart_state(db)["hearts"]:
        raise HTTPException(409, "Wait for your next heart.")
    item = db.execute(
        "SELECT * FROM exercises WHERE lesson_id=? AND position=?",
        (row["lesson_id"], row["position"]),
    ).fetchone()
    if row["status"] != "active" or item is None or item["id"] != exercise_id:
        raise HTTPException(409, "This lesson has changed. Reload to continue.")
    answers = json.loads(item["answers"])
    if item["kind"] == "match":
        correct = value == answers
        solution = " · ".join(f"{a} = {b}" for a, b in answers.items())
    else:
        correct = isinstance(value, str) and normalize(value) in {normalize(a) for a in answers}
        solution = answers[0]
    db.execute("INSERT OR IGNORE INTO activity VALUES (?,?,0)", (LEARNER, day.isoformat()))
    if correct:
        db.execute("UPDATE attempts SET position=position+1 WHERE id=?", (key,))
    else:
        if lose_heart(db) == 0:
            db.execute("UPDATE attempts SET status='empty' WHERE id=?", (key,))
    result = {"correct": correct, "solution": solution, "session": state(db, key)}
    db.execute("INSERT INTO submissions VALUES (?,?,?)", (key, request_id, json.dumps(result)))
    return result


def complete(db, key, day):
    session = state(db, key)
    if session["status"] == "completed":
        return session
    if session["status"] != "active" or session["position"] != session["total"]:
        raise HTTPException(409, "Finish each exercise before completing this lesson.")
    lesson = db.execute(
        "SELECT skill_id,xp FROM lessons WHERE id=?", (session["lesson_id"],)
    ).fetchone()
    first = db.execute(
        "INSERT OR IGNORE INTO completions VALUES (?,?,?)",
        (LEARNER, lesson["skill_id"], day.isoformat()),
    ).rowcount
    reward = lesson["xp"] if first else 0
    if first:
        db.execute("INSERT OR IGNORE INTO learner_achievements VALUES (?,1)", (LEARNER,))
    db.execute("UPDATE learners SET xp=xp+? WHERE id=?", (reward, LEARNER))
    db.execute(
        """INSERT INTO activity VALUES (?,?,?) ON CONFLICT(learner_id,day)
                  DO UPDATE SET xp=activity.xp+excluded.xp""",
        (LEARNER, day.isoformat(), reward),
    )
    db.execute("UPDATE attempts SET status='completed', awarded=? WHERE id=?", (reward, key))
    return state(db, key)
