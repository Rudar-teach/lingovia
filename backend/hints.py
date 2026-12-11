"""One shared hint wallet. Each run/question receipt can be reopened for free."""

import json
import time

from fastapi import HTTPException

from . import fieldwork, rules

CAPACITY = 3
INTERVAL = 300


def balance(db, now):
    row = db.execute(
        "SELECT remaining,next_at FROM hint_wallet WHERE learner_id=1"
    ).fetchone()
    if not row:
        return CAPACITY, None
    count, deadline = row
    if deadline is not None and now >= deadline:
        gained = 1 + (now - deadline) // INTERVAL
        count = min(CAPACITY, count + gained)
        deadline += gained * INTERVAL
    return count, deadline if count < CAPACITY else None


def wallet(db, scope, clue=None, now=None):
    now = int(time.time()) if now is None else now
    count, deadline = balance(db, now)
    receipt = db.execute(
        "SELECT clue FROM hint_receipts WHERE learner_id=1 AND scope=?", (scope,)
    ).fetchone()
    if receipt:
        clue = receipt[0]
    elif clue is not None:
        if count == 0:
            raise HTTPException(409, "Your next hint is recharging.")
        count -= 1
        deadline = deadline or now + INTERVAL
        db.execute(
            "INSERT OR REPLACE INTO hint_wallet VALUES (1,?,?)", (count, deadline)
        )
        db.execute("INSERT INTO hint_receipts VALUES (1,?,?)", (scope, clue))
    return {"remaining": count, "next_at": deadline, "server_time": now, "clue": clue}


def clue_for(kind, answers, options):
    if kind == "match":
        left, right = next(iter(answers.items()))
        return f"Start with this pair: {left} → {right}."
    word = answers[0]
    if kind in ("bank", "order"):
        return (
            f"Build a {len(word.split())}-word answer. Start with “{word.split()[0]}”."
        )
    if kind == "choice":
        wrong = next((v for v in options if v not in answers), None)
        if wrong:
            return f"You can rule out “{wrong}”."
    return f"The answer starts with “{word[:1]}” and has {len(word.split())} word(s)."


def current_clue(db, activity, run, position, scene, term):
    if activity == "lesson":
        attempt = rules.attempt(db, run)
        item = db.execute(
            "SELECT id,kind,answers,body FROM exercises WHERE lesson_id=? AND position=?",
            (attempt["lesson_id"], attempt["position"]),
        ).fetchone()
        if attempt["status"] != "active" or not item or item["id"] != position:
            raise HTTPException(
                409, "This exercise has changed. Return to the current question."
            )
        return clue_for(
            item["kind"],
            json.loads(item["answers"]),
            json.loads(item["body"]).get("options", []),
        )
    if activity == "journal":
        from . import passport

        cid = passport.course_of(scene)
        if cid:
            return passport.labels(cid)["Starts with"] + " · " + term[:1]
        return clue_for("typed", [term], [])
    latest = db.execute(
        "SELECT scene,transcript FROM field_turns WHERE run_id=? ORDER BY turn DESC LIMIT 1",
        (run,),
    ).fetchone()
    if latest and latest["scene"] != scene:
        raise HTTPException(409, "This mission has changed.")
    data = fieldwork.Run(
        id=run, key=scene, entries=json.loads(latest["transcript"]) if latest else []
    )
    state = fieldwork.evaluate(data)[0]
    if state["done"] or state["position"] != position:
        raise HTTPException(409, "This mission has moved to another question.")
    item = fieldwork.mission(scene)["steps"][position]
    from . import passport

    cid = passport.course_of(scene)
    if cid:
        text = passport.labels(cid)
        wrong = next((v for v in item["options"] if v not in item["answers"]), None)
        if item["kind"] == "choice" and wrong:
            return text["Rule out"] + " · " + wrong
        return text["Starts with"] + " · " + item["answers"][0][:1]
    return clue_for(item["kind"], item["answers"], item["options"])
