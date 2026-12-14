"""Learning rules. Route handlers supply one transaction per operation."""

import json
import random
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


def streak(days, day, freezes=0):
    dates = set(days)
    if day.isoformat() not in dates:
        yesterday = day - timedelta(days=1)
        if yesterday.isoformat() in dates:
            day = yesterday
        elif freezes > 0 and (day - timedelta(days=2)).isoformat() in dates:
            day = day - timedelta(days=2)
        else:
            day = yesterday
    count = 0
    while day.isoformat() in dates:
        count += 1
        day -= timedelta(days=1)
    return count


def _inventory(db, ensure=False):
    row = db.execute("SELECT * FROM learner_inventory WHERE learner_id=?", (LEARNER,)).fetchone()
    if row:
        return dict(row)
    if ensure:
        db.execute("INSERT OR IGNORE INTO learner_inventory(learner_id) VALUES (?)", (LEARNER,))
        return dict(db.execute("SELECT * FROM learner_inventory WHERE learner_id=?", (LEARNER,)).fetchone())
    return {
        "learner_id": LEARNER,
        "streak_freezes": 0,
        "xp_boost_until": 0,
        "pip_outfit": "classic",
        "wager_active": 0,
        "wager_start_day": None,
    }


def _xp_multiplier(db, now=None):
    now = int(time.time()) if now is None else now
    inv = _inventory(db)
    return 2 if inv["xp_boost_until"] > now else 1


def _league_tier(xp):
    tiers = [
        (0, "Bronze"),
        (50, "Silver"),
        (100, "Gold"),
        (120, "Sapphire"),
        (250, "Emerald"),
        (500, "Ruby"),
        (1000, "Diamond"),
    ]
    tier = "Bronze"
    for threshold, name in tiers:
        if xp >= threshold:
            tier = name
    return tier


def dashboard(db, day, course_id=None):
    learner = dict(db.execute("SELECT * FROM learners WHERE id=?", (LEARNER,)).fetchone())
    learner.update(heart_state(db))
    inv = _inventory(db)
    now = int(time.time())
    activity = dict(db.execute("SELECT day,xp FROM activity WHERE learner_id=?", (LEARNER,)))
    cur_streak = streak(activity, day, freezes=inv["streak_freezes"])
    learner.update(
        streak=cur_streak,
        daily_xp=activity.get(day.isoformat(), 0),
        streak_week=[
            {"day": date, "practiced": date in activity}
            for date in ((day - timedelta(days=offset)).isoformat() for offset in range(6, -1, -1))
        ],
    )
    done = {
        r[0] for r in db.execute("SELECT skill_id FROM completions WHERE learner_id=?", (LEARNER,))
    }
    legendary_done = {
        r[0]
        for r in db.execute(
            "SELECT skill_id FROM legendary_completions WHERE learner_id=?", (LEARNER,)
        )
    }
    crowns_map = dict(
        db.execute("SELECT skill_id, crowns FROM skill_crowns WHERE learner_id=?", (LEARNER,)).fetchall()
    )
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
        is_leg = row["id"] in legendary_done
        crowns = max(crowns_map.get(row["id"], 0), 1 if row["id"] in done else 0)
        crown_level = 2 if is_leg else (1 if row["id"] in done else 0)
        unit_by_id[row["unit_id"]]["skills"].append(
            {
                **row,
                "status": status,
                "legendary": is_leg,
                "crown_level": crown_level,
                "crowns": 5 if is_leg else min(5, crowns),
            }
        )
    rivals = [dict(r, me=False) for r in db.execute("SELECT name,xp FROM rivals ORDER BY id")]
    rivals.append({"name": learner["name"], "xp": learner["xp"], "me": True})
    best_row = db.execute(
        """SELECT COALESCE(MAX(score), 0) AS best_score,
        COALESCE(MAX(correct_count), 0) AS best_correct,
        COUNT(*) AS runs
        FROM timed_runs WHERE learner_id=? AND course_id=?""",
        (LEARNER, course["id"]),
    ).fetchone()
    timed_rivals = [
        {"name": "Sofia R.", "score": 680, "me": False},
        {"name": "Marco B.", "score": 590, "me": False},
        {"name": "Nina K.", "score": 440, "me": False},
        {"name": "Leo D.", "score": 310, "me": False},
        {"name": learner["name"], "score": best_row["best_score"], "me": True},
    ]
    timed_board = sorted(timed_rivals, key=lambda p: (-p["score"], not p["me"]))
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

    today_str = day.isoformat()
    today_xp = activity.get(today_str, 0)
    today_timed = db.execute(
        "SELECT COUNT(*) FROM timed_runs WHERE learner_id=? AND day=?", (LEARNER, today_str)
    ).fetchone()[0]
    today_lessons = db.execute(
        "SELECT COUNT(*) FROM completions WHERE learner_id=? AND day=?", (LEARNER, today_str)
    ).fetchone()[0] + db.execute(
        "SELECT COUNT(*) FROM field_runs WHERE learner_id=? AND day=?", (LEARNER, today_str)
    ).fetchone()[0]
    claimed_today = {
        r[0]
        for r in db.execute(
            "SELECT quest_id FROM quest_claims WHERE learner_id=? AND day=?", (LEARNER, today_str)
        )
    }
    quests = [
        {
            "id": "xp_goal",
            "title": f"Earn {learner['goal']} XP today",
            "progress": min(learner["goal"], today_xp),
            "target": learner["goal"],
            "reward_gems": 20,
            "claimed": "xp_goal" in claimed_today,
        },
        {
            "id": "sprint_run",
            "title": "Finish 1 Timed Sprint",
            "progress": min(1, today_timed),
            "target": 1,
            "reward_gems": 20,
            "claimed": "sprint_run" in claimed_today,
        },
        {
            "id": "lesson_or_mission",
            "title": "Complete 1 lesson or Passport mission",
            "progress": min(1, today_lessons),
            "target": 1,
            "reward_gems": 20,
            "claimed": "lesson_or_mission" in claimed_today,
        },
    ]

    activity_days = [
        {"day": d_str, "xp": activity.get(d_str, 0)}
        for d_str in ((day - timedelta(days=off)).isoformat() for off in range(29, -1, -1))
    ]
    month_prefix = today_str[:7]
    monthly_xp = sum(v for k, v in activity.items() if k.startswith(month_prefix))
    total_timed_runs = db.execute(
        "SELECT COUNT(*) FROM timed_runs WHERE learner_id=?", (LEARNER,)
    ).fetchone()[0]
    badge_progress = [
        {"id": "scholar", "title": "Scholar", "description": "Complete 10 course skills", "current": len(done), "target": 10},
        {"id": "sprinter", "title": "Sprint Champion", "description": "Finish 3 Timed Sprints", "current": total_timed_runs, "target": 3},
        {"id": "legend", "title": "Legendary Master", "description": "Master 3 Legendary crowns", "current": len(legendary_done), "target": 3},
        {"id": "wildfire", "title": "Wildfire Streak", "description": "Reach a 14-day streak", "current": cur_streak, "target": 14},
    ]
    course_progress = []
    for c_row in db.execute(
        "SELECT c.id, c.name, d.flag FROM courses c JOIN course_details d ON d.course_id=c.id ORDER BY c.id=1, c.id"
    ):
        total_skills = db.execute(
            "SELECT COUNT(*) FROM skills s JOIN units u ON s.unit_id=u.id WHERE u.course_id=?",
            (c_row["id"],),
        ).fetchone()[0]
        comp_skills = db.execute(
            """SELECT COUNT(*) FROM completions co JOIN skills s ON co.skill_id=s.id
            JOIN units u ON s.unit_id=u.id WHERE co.learner_id=? AND u.course_id=?""",
            (LEARNER, c_row["id"]),
        ).fetchone()[0]
        leg_skills = db.execute(
            """SELECT COUNT(*) FROM legendary_completions lc JOIN skills s ON lc.skill_id=s.id
            JOIN units u ON s.unit_id=u.id WHERE lc.learner_id=? AND u.course_id=?""",
            (LEARNER, c_row["id"]),
        ).fetchone()[0]
        course_progress.append(
            {
                "course_id": c_row["id"],
                "name": c_row["name"],
                "flag": c_row["flag"],
                "completed": comp_skills,
                "total": total_skills,
                "legendary": leg_skills,
            }
        )
    bookmarks = [
        dict(r)
        for r in db.execute(
            "SELECT id, phrase, translation, created_at FROM bookmarks WHERE learner_id=? AND course_id=? ORDER BY id DESC LIMIT 50",
            (LEARNER, course["id"]),
        )
    ]
    friends = [
        dict(r)
        for r in db.execute(
            "SELECT name, xp, streak, course FROM friends WHERE learner_id=? ORDER BY xp DESC",
            (LEARNER,),
        )
    ]
    classrooms = []
    for cl in db.execute("SELECT code, name, role FROM classrooms ORDER BY created_at DESC"):
        members = [
            dict(m)
            for m in db.execute(
                "SELECT name, xp, streak, me FROM classroom_members WHERE code=? ORDER BY xp DESC",
                (cl["code"],),
            )
        ]
        for m in members:
            if m["me"]:
                m["xp"] = learner["xp"]
                m["streak"] = cur_streak
                m["name"] = learner["name"]
        members.sort(key=lambda m: -m["xp"])
        classrooms.append({**dict(cl), "members": members})
    stories_done = [
        r[0]
        for r in db.execute("SELECT story_key FROM story_runs WHERE learner_id=?", (LEARNER,))
    ]
    weak_count = len(_extract_weak_words(db, course["id"]))
    wager_ready = bool(
        inv["wager_active"]
        and inv["wager_start_day"]
        and cur_streak >= 7
    )
    return {
        "learner": learner,
        "course": course,
        "units": units,
        "board": sorted(rivals, key=lambda p: -p["xp"]),
        "league_tier": _league_tier(learner["xp"]),
        "timed_board": timed_board,
        "timed_best": {
            "score": best_row["best_score"],
            "correct": best_row["best_correct"],
            "runs": best_row["runs"],
        },
        "inventory": {
            **inv,
            "xp_boost_active": inv["xp_boost_until"] > now,
            "xp_boost_seconds": max(0, inv["xp_boost_until"] - now),
            "wager_ready": wager_ready,
        },
        "quests": quests,
        "activity_days": activity_days,
        "monthly_badge": {
            "month": day.strftime("%B %Y"),
            "xp": monthly_xp,
            "target": 150,
            "earned": monthly_xp >= 150,
        },
        "badge_progress": badge_progress,
        "course_progress": course_progress,
        "bookmarks": bookmarks,
        "friends": friends,
        "classrooms": classrooms,
        "stories_done": stories_done,
        "weak_count": weak_count,
        "gem_rewards": gem_reward_state(db, now),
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


def _legendary_exercise(db, course_id, item):
    body = json.loads(item["body"])
    kind = item["kind"]
    prompt = item["prompt"]
    if kind == "blank":
        return {
            "id": item["id"],
            "kind": "typed",
            "prompt": "Legendary · Type the missing word",
            "text": body["text"],
        }
    if kind == "bank":
        return {
            "id": item["id"],
            "kind": "typed",
            "prompt": "Legendary · Translate without a word bank",
            "text": body["text"],
        }
    if kind == "choice":
        options = list(body.get("options", []))
        extras = [
            json.loads(r[0])[0]
            for r in db.execute(
                """SELECT e.answers FROM exercises e JOIN lessons l ON e.lesson_id=l.id
                JOIN skills s ON l.skill_id=s.id JOIN units u ON s.unit_id=u.id
                WHERE u.course_id=? AND e.kind='choice' AND e.id!=? ORDER BY e.id""",
                (course_id, item["id"]),
            ).fetchall()
        ]
        for cand in extras:
            if cand not in options and len(options) < 5:
                options.append(cand)
        rng = random.Random(item["id"] * 31)
        rng.shuffle(options)
        return {
            "id": item["id"],
            "kind": "choice",
            "prompt": "Legendary · " + prompt,
            "text": body.get("text"),
            "options": options,
        }
    return {
        "id": item["id"],
        "kind": kind,
        "prompt": "Legendary · " + prompt,
        **body,
    }


def _timed_summary_for(db, attempt_id, course_id):
    run = db.execute("SELECT * FROM timed_runs WHERE id=?", (attempt_id,)).fetchone()
    if not run:
        return None
    best = db.execute(
        "SELECT COALESCE(MAX(score), 0) FROM timed_runs WHERE learner_id=? AND course_id=?",
        (LEARNER, course_id),
    ).fetchone()[0]
    return {
        "score": run["score"],
        "correct_count": run["correct_count"],
        "bonus_xp": run["bonus_xp"],
        "seconds_remaining": run["seconds_remaining"],
        "best_score": best,
        "is_new_best": run["score"] >= best and run["score"] > 0,
    }


def state(db, attempt_id):
    from .seed import today

    row = attempt(db, attempt_id)
    lesson = db.execute(
        """SELECT s.title,c.id course_id,c.name language FROM skills s JOIN lessons l ON l.skill_id=s.id
        JOIN units u ON s.unit_id=u.id JOIN courses c ON c.id=u.course_id WHERE l.id=?""",
        (row["lesson_id"],),
    ).fetchone()
    total = db.execute(
        "SELECT COUNT(*) FROM exercises WHERE lesson_id=?", (row["lesson_id"],)
    ).fetchone()[0]
    mode = row["mode"] if "mode" in row.keys() else "normal"
    sprint_xp = row["sprint_xp"] if "sprint_xp" in row.keys() else 0
    current = None
    if row["status"] == "active" and row["position"] < total:
        item = db.execute(
            "SELECT id,kind,prompt,body FROM exercises WHERE lesson_id=? AND position=?",
            (row["lesson_id"], row["position"]),
        ).fetchone()
        if mode == "legendary":
            current = _legendary_exercise(db, lesson["course_id"], item)
        else:
            current = {
                "id": item["id"],
                "kind": item["kind"],
                "prompt": item["prompt"],
                **json.loads(item["body"]),
            }
    timed_summary = _timed_summary_for(db, attempt_id, lesson["course_id"])
    return {
        **row,
        "mode": mode,
        "sprint_xp": sprint_xp,
        "timed_summary": timed_summary,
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


def start(db, lesson_id, mode="normal"):
    if mode not in ("normal", "timed", "legendary"):
        raise HTTPException(400, "Invalid practice mode.")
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
    if active and active["lesson_id"] == lesson_id and active["mode"] == mode:
        return state(db, active["id"])
    if active:
        db.execute("UPDATE attempts SET status='closed' WHERE id=?", (active["id"],))
    key = str(uuid4())
    db.execute(
        "INSERT INTO attempts(id,learner_id,lesson_id,mode) VALUES (?,?,?,?)",
        (key, LEARNER, lesson_id, mode),
    )
    return state(db, key)


def normalize(value):
    text = unicodedata.normalize("NFC", value).casefold().replace("’", "'")
    return " ".join(re.sub(r"[.,!?]", "", text).split())


def _strip_accents(value):
    decomposed = unicodedata.normalize("NFD", value)
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def _levenshtein1(a, b):
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        diffs = [k for k, (x, y) in enumerate(zip(a, b)) if x != y]
        if len(diffs) == 1:
            return True
        return len(diffs) == 2 and diffs[1] == diffs[0] + 1 and a[diffs[0]] == b[diffs[1]] and a[diffs[1]] == b[diffs[0]]
    shorter, longer = (a, b) if len(a) < len(b) else (b, a)
    i = j = diffs = 0
    while i < len(shorter) and j < len(longer):
        if shorter[i] != longer[j]:
            diffs += 1
            if diffs > 1:
                return False
            j += 1
        else:
            i += 1
            j += 1
    return True


def _grade_text(value, answers):
    norm_val = normalize(value)
    norm_answers = [normalize(a) for a in answers]
    if norm_val in norm_answers:
        return True, None
    stripped_val = _strip_accents(norm_val)
    for ans in norm_answers:
        stripped_ans = _strip_accents(ans)
        if stripped_val == stripped_ans:
            return True, f"Pay attention to the accents: {answers[0]}"
        if len(stripped_ans) >= 4 and _levenshtein1(stripped_val, stripped_ans):
            return True, f"You had a small typo. Correct spelling: {answers[0]}"
    return False, None


def submit(db, key, exercise_id, value, request_id, day, timed=False, seconds_left=None, combo=0):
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
    typo_note = None
    if item["kind"] == "match":
        correct = value == answers
        solution = " · ".join(f"{a} = {b}" for a, b in answers.items())
    else:
        if not isinstance(value, str):
            correct = False
        elif item["kind"] == "typed":
            correct, typo_note = _grade_text(value, answers)
        else:
            correct = normalize(value) in {normalize(a) for a in answers}
        solution = answers[0]
    db.execute("INSERT OR IGNORE INTO activity VALUES (?,?,0)", (LEARNER, day.isoformat()))
    is_timed = timed or row["mode"] == "timed"
    sprint_xp_awarded = 0
    if correct:
        db.execute("UPDATE attempts SET position=position+1 WHERE id=?", (key,))
        if is_timed and (seconds_left is None or seconds_left > 0):
            base_sprint = 4 if combo >= 5 else (3 if combo >= 3 else 2)
            sprint_xp_awarded = base_sprint * _xp_multiplier(db)
            db.execute("UPDATE attempts SET sprint_xp=sprint_xp+? WHERE id=?", (sprint_xp_awarded, key))
            db.execute("UPDATE learners SET xp=xp+? WHERE id=?", (sprint_xp_awarded, LEARNER))
            db.execute(
                """INSERT INTO activity VALUES (?,?,?) ON CONFLICT(learner_id,day)
                DO UPDATE SET xp=activity.xp+excluded.xp""",
                (LEARNER, day.isoformat(), sprint_xp_awarded),
            )
    else:
        if lose_heart(db) == 0:
            db.execute("UPDATE attempts SET status='empty' WHERE id=?", (key,))
    result = {
        "correct": correct,
        "solution": solution,
        "typo_note": typo_note,
        "sprint_xp_awarded": sprint_xp_awarded,
        "session": state(db, key),
    }
    db.execute("INSERT INTO submissions VALUES (?,?,?)", (key, request_id, json.dumps(result)))
    return result


def _record_timed_run(db, session, day, seconds_left):
    lesson = db.execute(
        """SELECT s.id AS skill_id, u.course_id
        FROM lessons l JOIN skills s ON l.skill_id=s.id JOIN units u ON s.unit_id=u.id
        WHERE l.id=?""",
        (session["lesson_id"],),
    ).fetchone()
    sec = max(0, min(120, int(seconds_left or 0)))
    correct_count = session["position"]
    bonus_xp = session.get("sprint_xp", 0)
    score = correct_count * 100 + sec * 2 + bonus_xp
    db.execute(
        "INSERT OR IGNORE INTO timed_runs VALUES (?,?,?,?,?,?,?,?,?,?)",
        (
            session["id"],
            LEARNER,
            lesson["course_id"],
            lesson["skill_id"],
            correct_count,
            bonus_xp,
            sec,
            score,
            day.isoformat(),
            int(time.time()),
        ),
    )


def finish_timed(db, key, day, seconds_left=0):
    session = state(db, key)
    if session["status"] == "completed":
        return session
    if session["status"] != "active":
        raise HTTPException(409, "Timed run is no longer active.")
    _record_timed_run(db, session, day, seconds_left)
    db.execute("UPDATE attempts SET status='completed' WHERE id=?", (key,))
    return state(db, key)


def complete(db, key, day, timed=False, seconds_left=0):
    session = state(db, key)
    if session["status"] == "completed":
        return session
    if session["status"] != "active" or session["position"] != session["total"]:
        raise HTTPException(409, "Finish each exercise before completing this lesson.")
    lesson = db.execute(
        "SELECT skill_id,xp FROM lessons WHERE id=?", (session["lesson_id"],)
    ).fetchone()
    mode = session.get("mode", "normal")
    mult = _xp_multiplier(db)
    if mode == "legendary":
        db.execute(
            "INSERT OR IGNORE INTO completions VALUES (?,?,?)",
            (LEARNER, lesson["skill_id"], day.isoformat()),
        )
        first_leg = db.execute(
            "INSERT OR IGNORE INTO legendary_completions VALUES (?,?,?)",
            (LEARNER, lesson["skill_id"], day.isoformat()),
        ).rowcount
        db.execute(
            "INSERT INTO skill_crowns VALUES (1,?,5) ON CONFLICT(learner_id,skill_id) DO UPDATE SET crowns=5",
            (lesson["skill_id"],),
        )
        reward = 40 * mult if first_leg else 0
    else:
        first = db.execute(
            "INSERT OR IGNORE INTO completions VALUES (?,?,?)",
            (LEARNER, lesson["skill_id"], day.isoformat()),
        ).rowcount
        if first:
            db.execute(
                "INSERT OR IGNORE INTO skill_crowns VALUES (1,?,1)",
                (lesson["skill_id"],),
            )
        else:
            db.execute(
                "INSERT INTO skill_crowns VALUES (1,?,1) ON CONFLICT(learner_id,skill_id) DO UPDATE SET crowns=MIN(5, skill_crowns.crowns+1)",
                (lesson["skill_id"],),
            )
        reward = lesson["xp"] * mult if first else 0
    if reward > 0:
        db.execute("INSERT OR IGNORE INTO learner_achievements VALUES (?,1)", (LEARNER,))
        # Award +15 bonus gems when finishing all skills in a unit
        unit_row = db.execute("SELECT unit_id FROM skills WHERE id=?", (lesson["skill_id"],)).fetchone()
        if unit_row and not db.execute(
            "SELECT 1 FROM skills WHERE unit_id=? AND id NOT IN (SELECT skill_id FROM completions WHERE learner_id=?)",
            (unit_row["unit_id"], LEARNER),
        ).fetchone():
            db.execute("UPDATE learners SET gems=gems+15 WHERE id=?", (LEARNER,))
    db.execute("UPDATE learners SET xp=xp+? WHERE id=?", (reward, LEARNER))
    db.execute(
        """INSERT INTO activity VALUES (?,?,?) ON CONFLICT(learner_id,day)
                  DO UPDATE SET xp=activity.xp+excluded.xp""",
        (LEARNER, day.isoformat(), reward),
    )
    if timed or mode == "timed":
        _record_timed_run(db, session, day, seconds_left)
    db.execute("UPDATE attempts SET status='completed', awarded=? WHERE id=?", (reward, key))
    return state(db, key)


def _extract_weak_words(db, course_id):
    items = []
    seen = set()
    for row in db.execute(
        "SELECT response FROM submissions ORDER BY rowid DESC LIMIT 200"
    ):
        try:
            graded = json.loads(row[0])
        except ValueError:
            continue
        if not graded.get("correct"):
            ex = graded.get("session", {}).get("exercise")
            if ex and ex.get("kind") != "match":
                term = ex.get("text") or ex.get("prompt")
                if term and term not in seen:
                    seen.add(term)
                    items.append(
                        {
                            "id": ex["id"],
                            "kind": "choice",
                            "prompt": ex["prompt"],
                            "text": ex.get("text", ""),
                            "solution": graded["solution"],
                        }
                    )
    if not items:
        for row in db.execute(
            """SELECT e.id, e.prompt, e.body, e.answers FROM exercises e
            JOIN lessons l ON e.lesson_id=l.id JOIN skills s ON l.skill_id=s.id
            JOIN units u ON s.unit_id=u.id WHERE u.course_id=? AND e.kind='choice'
            ORDER BY e.id LIMIT 5""",
            (course_id,),
        ):
            body = json.loads(row["body"])
            items.append(
                {
                    "id": row["id"],
                    "kind": "choice",
                    "prompt": row["prompt"],
                    "text": body.get("text", ""),
                    "options": body.get("options", []),
                    "solution": json.loads(row["answers"])[0],
                }
            )
    return items[:8]


def buy_shop_item(db, item, day):
    prices = {
        "freeze": 200,
        "xp_boost": 100,
        "outfit_explorer": 150,
        "outfit_crown": 150,
        "amulet": 50,
    }
    if item not in prices:
        raise HTTPException(400, "Unknown shop item.")
    inv = _inventory(db, ensure=True)
    gems = db.execute("SELECT gems FROM learners WHERE id=?", (LEARNER,)).fetchone()[0]
    cost = prices[item]
    if gems < cost:
        raise HTTPException(409, f"You need {cost} gems for this item.")
    if item == "freeze":
        if inv["streak_freezes"] >= 2:
            raise HTTPException(409, "You already hold the maximum 2 streak freezes.")
        db.execute("UPDATE learner_inventory SET streak_freezes=streak_freezes+1 WHERE learner_id=?", (LEARNER,))
    elif item == "xp_boost":
        until = max(inv["xp_boost_until"], int(time.time())) + 900
        db.execute("UPDATE learner_inventory SET xp_boost_until=? WHERE learner_id=?", (until, LEARNER))
    elif item == "outfit_explorer":
        db.execute("UPDATE learner_inventory SET pip_outfit='explorer' WHERE learner_id=?", (LEARNER,))
    elif item == "outfit_crown":
        db.execute("UPDATE learner_inventory SET pip_outfit='crown' WHERE learner_id=?", (LEARNER,))
    elif item == "amulet":
        if inv["wager_active"]:
            raise HTTPException(409, "Streak wager already active.")
        db.execute(
            "UPDATE learner_inventory SET wager_active=1, wager_start_day=? WHERE learner_id=?",
            (day.isoformat(), LEARNER),
        )
    db.execute("UPDATE learners SET gems=gems-? WHERE id=?", (cost, LEARNER))
    return {"purchased": item, "gems": gems - cost, "inventory": _inventory(db)}


def claim_wager(db, day):
    inv = _inventory(db, ensure=True)
    if not inv["wager_active"]:
        raise HTTPException(409, "No active streak wager.")
    activity = dict(db.execute("SELECT day,xp FROM activity WHERE learner_id=?", (LEARNER,)))
    cur_streak = streak(activity, day, freezes=inv["streak_freezes"])
    if cur_streak < 7:
        raise HTTPException(409, "Reach a 7-day streak to claim your 100-gem wager.")
    db.execute("UPDATE learners SET gems=gems+100 WHERE id=?", (LEARNER,))
    db.execute("UPDATE learner_inventory SET wager_active=0, wager_start_day=NULL WHERE learner_id=?", (LEARNER,))
    gems = db.execute("SELECT gems FROM learners WHERE id=?", (LEARNER,)).fetchone()[0]
    return {"claimed": True, "gems": gems}


DAILY_GEM_SCHEDULE = [100, 200, 300, 400, 500, 600, 1000]


def gem_reward_state(db, now=None):
    now = int(time.time()) if now is None else now
    row = db.execute(
        "SELECT streak_day, last_claim_at, next_claim_at FROM gem_rewards WHERE learner_id=?",
        (LEARNER,),
    ).fetchone()
    streak_day = row["streak_day"] if row else 0
    next_claim_at = row["next_claim_at"] if row else 0
    can_claim = now >= next_claim_at
    if streak_day >= 7 and can_claim:
        claimed_days = 0
        next_reward_day = 1
    else:
        claimed_days = min(7, streak_day)
        next_reward_day = 1 if streak_day >= 7 else streak_day + 1
    next_reward_gems = DAILY_GEM_SCHEDULE[next_reward_day - 1]
    days = []
    for idx, amount in enumerate(DAILY_GEM_SCHEDULE, 1):
        if idx <= claimed_days:
            status = "claimed"
        elif idx == next_reward_day and can_claim:
            status = "ready"
        elif idx == next_reward_day and not can_claim:
            status = "waiting"
        else:
            status = "locked"
        days.append(
            {
                "day": idx,
                "gems": amount,
                "status": status,
                "grand": idx == 7,
            }
        )
    return {
        "claimed_days": claimed_days,
        "next_day": next_reward_day,
        "next_gems": next_reward_gems,
        "can_claim": can_claim,
        "next_claim_at": next_claim_at if not can_claim else None,
        "seconds_remaining": max(0, next_claim_at - now) if not can_claim else 0,
        "days": days,
    }


def claim_daily_gems(db, now=None):
    now = int(time.time()) if now is None else now
    state = gem_reward_state(db, now)
    if not state["can_claim"]:
        raise HTTPException(
            409,
            "Today's gem reward has already been claimed. Come back after 24 hours for the next reward.",
        )
    next_day = state["next_day"]
    reward = DAILY_GEM_SCHEDULE[next_day - 1]
    next_claim = now + 86400
    db.execute(
        "INSERT OR REPLACE INTO gem_rewards VALUES (?,?,?,?)",
        (LEARNER, next_day, now, next_claim),
    )
    db.execute("UPDATE learners SET gems=gems+? WHERE id=?", (reward, LEARNER))
    gems = db.execute("SELECT gems FROM learners WHERE id=?", (LEARNER,)).fetchone()[0]
    return {
        "claimed_day": next_day,
        "awarded_gems": reward,
        "gems": gems,
        "gem_rewards": gem_reward_state(db, now),
    }


def claim_quest(db, day, quest_id):
    dash = dashboard(db, day)
    quest = next((q for q in dash["quests"] if q["id"] == quest_id), None)
    if not quest:
        raise HTTPException(404, "Quest not found.")
    if quest["claimed"]:
        return {"claimed": True, "gems": dash["learner"]["gems"]}
    if quest["progress"] < quest["target"]:
        raise HTTPException(409, "Finish the quest goal first.")
    db.execute("INSERT INTO quest_claims VALUES (?,?,?)", (LEARNER, day.isoformat(), quest_id))
    db.execute("UPDATE learners SET gems=gems+? WHERE id=?", (quest["reward_gems"], LEARNER))
    gems = db.execute("SELECT gems FROM learners WHERE id=?", (LEARNER,)).fetchone()[0]
    return {"claimed": True, "gems": gems, "reward_gems": quest["reward_gems"]}


def set_daily_goal(db, goal):
    if goal not in (15, 30, 50, 75):
        raise HTTPException(400, "Choose 15, 30, 50, or 75 XP.")
    db.execute("UPDATE learners SET goal=? WHERE id=?", (goal, LEARNER))
    return {"goal": goal}


def start_practice_session(db, kind, course_id, target_id=0):
    if kind == "unit_test_out":
        rows = db.execute(
            """SELECT e.id, e.kind, e.prompt, e.body, e.answers FROM exercises e
            JOIN lessons l ON e.lesson_id=l.id JOIN skills s ON l.skill_id=s.id
            WHERE s.unit_id=? AND e.kind IN ('choice', 'blank') ORDER BY e.id LIMIT 10""",
            (target_id,),
        ).fetchall()
        if not rows:
            raise HTTPException(404, "Unit not found.")
    elif kind == "heart_practice":
        rows = db.execute(
            """SELECT e.id, e.kind, e.prompt, e.body, e.answers FROM exercises e
            JOIN lessons l ON e.lesson_id=l.id JOIN skills s ON l.skill_id=s.id
            JOIN units u ON s.unit_id=u.id
            WHERE u.course_id=? AND e.kind IN ('choice', 'blank') ORDER BY e.id LIMIT 3""",
            (course_id,),
        ).fetchall()
    elif kind == "listening":
        rows = db.execute(
            """SELECT e.id, e.kind, e.prompt, e.body, e.answers FROM exercises e
            JOIN lessons l ON e.lesson_id=l.id JOIN skills s ON l.skill_id=s.id
            JOIN units u ON s.unit_id=u.id
            WHERE u.course_id=? AND e.kind='choice' ORDER BY e.id LIMIT 5""",
            (course_id,),
        ).fetchall()
    elif kind == "weak_words":
        rows = db.execute(
            """SELECT e.id, e.kind, e.prompt, e.body, e.answers FROM exercises e
            JOIN lessons l ON e.lesson_id=l.id JOIN skills s ON l.skill_id=s.id
            JOIN units u ON s.unit_id=u.id
            WHERE u.course_id=? AND e.kind IN ('choice', 'blank') ORDER BY e.id LIMIT 5""",
            (course_id,),
        ).fetchall()
    else:
        raise HTTPException(400, "Unknown practice kind.")

    items = []
    for r in rows:
        body = json.loads(r["body"])
        items.append(
            {
                "id": r["id"],
                "kind": r["kind"],
                "prompt": r["prompt"],
                "text": body.get("text", ""),
                "options": body.get("options", []),
                "answer": json.loads(r["answers"])[0],
            }
        )
    pid = str(uuid4())
    db.execute(
        "INSERT INTO practice_sessions VALUES (?,?,?,?,?,'active',?)",
        (pid, LEARNER, kind, target_id, json.dumps(items), int(time.time())),
    )
    return {"id": pid, "kind": kind, "target_id": target_id, "exercises": items}


def finish_practice_session(db, practice_id, answers, day):
    row = db.execute(
        "SELECT * FROM practice_sessions WHERE id=? AND learner_id=?", (practice_id, LEARNER)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Practice session not found.")
    items = json.loads(row["exercises"])
    correct = sum(
        1
        for ex, ans in zip(items, answers)
        if isinstance(ans, str) and normalize(ans) == normalize(ex["answer"])
    )
    total = len(items)
    passed = correct >= max(1, (total * 7 + 9) // 10)
    xp_awarded = 0
    hearts_now = heart_state(db)["hearts"]
    mult = _xp_multiplier(db)
    if row["status"] == "active":
        db.execute("UPDATE practice_sessions SET status='completed' WHERE id=?", (practice_id,))
        if row["kind"] == "unit_test_out" and passed:
            for s_row in db.execute("SELECT id FROM skills WHERE unit_id=?", (row["target_id"],)):
                db.execute("INSERT OR IGNORE INTO completions VALUES (1,?,?)", (s_row["id"], day.isoformat()))
                db.execute("INSERT OR IGNORE INTO skill_crowns VALUES (1,?,1)", (s_row["id"],))
            xp_awarded = 30 * mult
        elif row["kind"] == "heart_practice" and correct >= 2:
            hearts_now = min(5, hearts_now + 1)
            db.execute("UPDATE learners SET hearts=? WHERE id=?", (hearts_now, LEARNER))
            if hearts_now >= 5:
                db.execute("DELETE FROM heart_clock WHERE learner_id=?", (LEARNER,))
            xp_awarded = 5 * mult
        elif row["kind"] in ("listening", "weak_words") and correct > 0:
            xp_awarded = 10 * mult
        if xp_awarded:
            db.execute("UPDATE learners SET xp=xp+? WHERE id=?", (xp_awarded, LEARNER))
            db.execute(
                "INSERT INTO activity VALUES (1,?,?) ON CONFLICT(learner_id,day) DO UPDATE SET xp=activity.xp+excluded.xp",
                (day.isoformat(), xp_awarded),
            )
    return {
        "correct": correct,
        "total": total,
        "passed": passed,
        "xp_awarded": xp_awarded,
        "hearts": hearts_now,
    }


def complete_story(db, story_key, day):
    first = db.execute(
        "INSERT OR IGNORE INTO story_runs VALUES (?,?,?)", (LEARNER, story_key, day.isoformat())
    ).rowcount
    xp_awarded = 15 * _xp_multiplier(db) if first else 0
    if xp_awarded:
        db.execute("UPDATE learners SET xp=xp+? WHERE id=?", (xp_awarded, LEARNER))
        db.execute(
            "INSERT INTO activity VALUES (1,?,?) ON CONFLICT(learner_id,day) DO UPDATE SET xp=activity.xp+excluded.xp",
            (day.isoformat(), xp_awarded),
        )
    return {"completed": True, "xp_awarded": xp_awarded}


def add_bookmark(db, course_id, phrase, translation):
    db.execute(
        "INSERT OR IGNORE INTO bookmarks(learner_id,course_id,phrase,translation,created_at) VALUES (?,?,?,?,?)",
        (LEARNER, course_id, phrase.strip(), translation.strip(), int(time.time())),
    )
    return [
        dict(r)
        for r in db.execute(
            "SELECT id, phrase, translation, created_at FROM bookmarks WHERE learner_id=? AND course_id=? ORDER BY id DESC LIMIT 50",
            (LEARNER, course_id),
        )
    ]


def remove_bookmark(db, bookmark_id, course_id):
    db.execute("DELETE FROM bookmarks WHERE id=? AND learner_id=?", (bookmark_id, LEARNER))
    return [
        dict(r)
        for r in db.execute(
            "SELECT id, phrase, translation, created_at FROM bookmarks WHERE learner_id=? AND course_id=? ORDER BY id DESC LIMIT 50",
            (LEARNER, course_id),
        )
    ]


def add_friend(db, name, xp, streak_days, course):
    clean = name.strip()[:32]
    if not clean:
        raise HTTPException(400, "Enter a friend nickname.")
    db.execute(
        "INSERT OR REPLACE INTO friends VALUES (?,?,?,?,?)",
        (LEARNER, clean, max(0, int(xp)), max(0, int(streak_days)), course[:32]),
    )
    return [
        dict(r)
        for r in db.execute("SELECT name, xp, streak, course FROM friends WHERE learner_id=? ORDER BY xp DESC", (LEARNER,))
    ]


def remove_friend(db, name):
    db.execute("DELETE FROM friends WHERE learner_id=? AND name=?", (LEARNER, name))
    return [
        dict(r)
        for r in db.execute("SELECT name, xp, streak, course FROM friends WHERE learner_id=? ORDER BY xp DESC", (LEARNER,))
    ]


def create_classroom(db, name):
    clean = name.strip()[:48]
    if not clean:
        raise HTTPException(400, "Enter a classroom name.")
    code = "LINGO-" + str(uuid4())[:6].upper()
    learner = db.execute("SELECT name, xp FROM learners WHERE id=?", (LEARNER,)).fetchone()
    db.execute("INSERT INTO classrooms VALUES (?,?, 'teacher', ?)", (code, clean, int(time.time())))
    db.execute("INSERT INTO classroom_members VALUES (?,?,?,1,1)", (code, learner["name"], learner["xp"]))
    db.execute("INSERT OR IGNORE INTO classroom_members VALUES (?,'Sofia R.',185,7,0)", (code,))
    db.execute("INSERT OR IGNORE INTO classroom_members VALUES (?,'Marco B.',130,5,0)", (code,))
    return {"code": code, "name": clean}


def join_classroom(db, code, name=None):
    clean_code = code.strip().upper()[:24]
    if not re.fullmatch(r"LINGO-[A-Z0-9]{4,12}", clean_code):
        raise HTTPException(400, "Use format LINGO-XXXXXX.")
    learner = db.execute("SELECT name, xp FROM learners WHERE id=?", (LEARNER,)).fetchone()
    db.execute(
        "INSERT OR IGNORE INTO classrooms VALUES (?,?, 'member', ?)",
        (clean_code, (name or f"Study Group {clean_code}").strip()[:48], int(time.time())),
    )
    db.execute("INSERT OR REPLACE INTO classroom_members VALUES (?,?,?,1,1)", (clean_code, learner["name"], learner["xp"]))
    db.execute("INSERT OR IGNORE INTO classroom_members VALUES (?,'Nina K.',95,4,0)", (clean_code,))
    return {"code": clean_code}
