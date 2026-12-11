"""Course-specific Passport manuscripts. Stable mission keys keep transcripts and stamps separate."""

import json
from functools import lru_cache
from pathlib import Path

from .catalog import COURSES

COLUMN = {1: 3, 2: 0, 3: 1, 4: 2, 5: 0, 6: 4, 7: 5}
TEXT = json.loads(
    Path(__file__).with_name("passport_text.json").read_text(encoding="utf8")
)
PLACES = {"Plaza": "Square", "Café": "Café", "Bakery": "Bakery", "Station": "Station"}
WORDS = ["Water", "Bread", "Milk", "Tea", "Salt", "Coffee", "Chair", "Book", "Lamp"]
ICONS = ["💧", "🥖", "🥛", "🍵", "🧂", "☕", "🪑", "📖", "💡"]


def labels(course):
    words = {key: values[COLUMN[course]] for key, values in TEXT.items()}
    if course == 5:
        words["To go, please."] = "To take away, please."
    if course == 2:
        words["One single ticket, please."] = "A one-way ticket, please."
    return words


def key_for(course, slug):
    return f"p{course}-{slug}"


def course_of(key):
    return (
        int(key[1])
        if len(key) > 3 and key[0] == "p" and key[1] in "1234567" and key[2] == "-"
        else None
    )


def build(course, originals):
    t = labels(course)
    locale = COURSES[course][2]
    result = []

    def q(prompt, answer, *others, kind="choice", speech="", branches=None):
        answers = answer if isinstance(answer, list) else [answer]
        opts = [*answers, *others] if kind == "choice" else []
        # Rotate the authored order deterministically so the first option isn't an answer key.
        import random

        random.Random(prompt).shuffle(opts)
        return {
            "prompt": t[prompt],
            "answers": [t[a] for a in answers],
            "options": [t[a] for a in opts],
            "kind": kind,
            "speech": speech,
            "branches": {t[k]: v for k, v in (branches or {}).items()},
            "reason": t["Suggested answer"] + " · " + t[answers[0]],
        }

    def add(slug, title, *steps):
        info = originals[slug]
        result.append(
            dict(
                key=key_for(course, slug),
                slug=slug,
                title=t[title],
                place=t[PLACES[info["place"]]],
                place_key=PLACES[info["place"]],
                icon=info["icon"],
                language=locale,
                steps=list(steps),
            )
        )

    cafe = [
        q(
            "Choose a drink to order.",
            ["A coffee, please.", "A tea, please."],
            "The bill, please.",
            branches={"A coffee, please.": 1, "A tea, please.": 2},
        ),
        q(
            "You want your coffee without milk.",
            "Black, please.",
            "With milk, please.",
            branches={"Black, please.": 3},
        ),
        q(
            "Would you like lemon in your tea? Say yes.",
            "Yes, with lemon.",
            "No lemon, thanks.",
        ),
        q("You have finished. Ask to pay.", "The bill, please.", "A tea, please."),
    ]
    add("cafe", "Order at the café", *cafe)
    add(
        "rail",
        "Catch the train",
        q(
            "Buy a ticket for the outward journey only.",
            "One single ticket, please.",
            "A return ticket, please.",
        ),
        q(
            "Departure board: city centre → 4. Which platform?",
            "Platform four",
            "Platform two",
        ),
    )
    add(
        "luggage",
        "Find your bag",
        q(
            "Your luggage is red and small. Describe it.",
            "A small red bag",
            "A large green bag",
        ),
    )
    add(
        "texts",
        "Reschedule dinner",
        q("Dinner moves from 7 to 8. Confirm the new time.", "At eight", "At seven"),
        q("Where shall we meet? Give a place.", "In the square", "At seven"),
    )
    add(
        "polite",
        "Make a polite request",
        q(
            "Ask a stranger politely for the bread.",
            "Could you pass the bread, please?",
            "Give me that.",
        ),
    )
    add(
        "rescue",
        "Ask for help",
        q(
            "You missed what the speaker said. Ask to hear it again.",
            "Could you repeat that?",
            "The bill, please.",
        ),
        q(
            "The directions are too fast. Ask the speaker to slow down.",
            "More slowly, please.",
            "Give me that.",
        ),
    )
    add(
        "takeaway",
        "Order a takeaway",
        q(
            "You will eat outside. Tell the cashier.",
            "To go, please.",
            "For here, please.",
        ),
    )
    add(
        "mystery",
        "Solve the suitcase mystery",
        q("A guitar is inside the case. Who owns it?", "The musician", "The cook"),
    )
    ending = q(
        "Someone thanks you. Write a friendly reply.", "You're welcome", kind="typed"
    )
    ending["answers"] += {
        1: ["Di niente"],
        2: ["You are welcome", "No problem"],
        3: ["No hay de qué"],
        4: ["Je vous en prie"],
        5: ["You are welcome", "No worries"],
        6: ["아니에요"],
        7: ["いえいえ"],
    }[course]
    add("ending", "Finish the conversation", ending)
    add(
        "bakery",
        "At the bakery",
        q("Serve the crescent-shaped pastry.", "Croissant", "Cake", "Bread"),
        q("Serve a slice of dessert.", "Cake", "Bread"),
    )
    add(
        "menu",
        "Choose from a menu",
        q("Choose a vegetarian lunch and a drink.", "Salad and water", "Ham and tea"),
    )
    add(
        "festival",
        "Visit a festival",
        q(
            "Ask where the celebration is taking place.",
            "Where is the festival?",
            "How much is the bread?",
        ),
    )
    add(
        "sound",
        "Listen and order",
        q(
            "Listen to the customer. Choose the drink.",
            "Coffee",
            "Milk",
            "Water",
            speech=t["A coffee, please."],
        ),
        q(
            "Listen to the customer. Choose the drink.",
            "Tea",
            "Milk",
            "Coffee",
            speech=t["A tea, please."],
        ),
    )
    add(
        "voices",
        "Who ordered what?",
        q(
            "Listen to both speakers. What did the second person order?",
            "Tea",
            "Coffee",
            "Milk",
            speech=t["A coffee, please."] + "|" + t["A tea, please."],
        ),
    )
    add(
        "similar",
        "Choose the right word",
        q("Choose what you drink, not what you read.", "Water", "Book"),
    )
    order = q("Put the parts of the order in order.", "A coffee, please.", kind="order")
    chunks = t["A coffee, please."].split()
    if course == 7:
        chunks = ["コーヒーを", "一杯", "ください。"]
    order["answers"] = [" ".join(chunks)]
    order["options"] = list(reversed(chunks))
    add("timeline", "Build a sentence", order)
    add(
        "coop",
        "Take turns at the bakery",
        q(
            "Customer: ask for something to drink.",
            "A tea, please.",
            "The bill, please.",
        ),
        q(
            "Pass the device. Cashier: the drink costs 2 coins.",
            "Two coins",
            "Ten coins",
        ),
    )
    add(
        "final",
        "A day in town",
        q("Greet someone at nine in the morning.", "Good morning", kind="typed"),
        cafe[-1],
        q(
            "Buy a ticket for the outward journey only.",
            "One single ticket, please.",
            "A return ticket, please.",
        ),
    )
    market = []
    for i, word in enumerate(WORDS[:5]):
        item = q("Name the item.", word, WORDS[(i + 1) % 5], WORDS[(i + 2) % 5])
        item["prompt"] += " " + ICONS[i]
        market.append(item)
    add("shelf", "Market vocabulary", *market)
    return result


@lru_cache(maxsize=7)
def catalog(course):
    from .fieldwork import SCENES
    import sqlite3
    from contextlib import closing

    # Keep this read-only course content out of individual learner snapshots.
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("CREATE TABLE missions(key TEXT PRIMARY KEY, content TEXT NOT NULL)")
        data = build(course, SCENES)
        unit_ids = [1, 2, 3] if course == 1 else [course * 100, course * 100 + 1, course * 100 + 2]
        for index, uid in enumerate(unit_ids, 1):
            steps = [
                data[(index - 1) % len(data)]["steps"][0],
                data[1]["steps"][0],
                data[0]["steps"][-1],
            ]
            steps = [{**s, "branches": {}} for s in steps]
            t = labels(course)
            data.append(
                dict(
                    key=key_for(course, f"unit-{uid}"),
                    slug=f"unit-{uid}",
                    title=f"{t['Unit']} {index} · {t['Final mission']}",
                    place=t["Final mission"],
                    place_key="final",
                    language=COURSES[course][2],
                    icon="🏁",
                    steps=steps,
                )
            )
        db.executemany(
            "INSERT INTO missions VALUES (?,?)",
            [(r["key"], json.dumps(r)) for r in data],
        )
        return {
            key: json.loads(content)
            for key, content in db.execute("SELECT key,content FROM missions")
        }
