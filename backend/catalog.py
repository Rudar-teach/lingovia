"""Starter courses. Each lesson has a concrete task and five graded exercises."""

import json
import random

# Native label, locale, and flag use stable course IDs alongside the original Italian course.
COURSES = {
    1: ("Italian", "Italiano", "it", "it"),
    2: ("English", "American English", "en-US", "us"),
    3: ("Spanish", "Español", "es", "es"),
    4: ("French", "Français", "fr", "fr"),
    5: ("British English", "English · UK", "en-GB", "gb"),
    6: ("Korean", "한국어", "ko", "kr"),
    7: ("Japanese", "日本語", "ja", "jp"),
}

# Each row supplies a goal, a phrase and meaning, three pairs, a cloze and
# a short production prompt. English tracks practise expressions in context.
STARTERS = {
    2: [
        (
            "Introduce yourself",
            "Nice to meet you.",
            "A friendly first greeting",
            [("Hi", "Hello"), ("Pal", "Friend"), ("Name", "What someone is called")],
            "Nice to ___ you.",
            "meet",
            "Complete the greeting: “Hello, my ___ is Sam.”",
            ["name"],
        ),
        (
            "Order a drink",
            "Can I get a coffee?",
            "I would like a coffee",
            [("Cup", "Drinking container"), ("Iced", "Served cold"), ("Small", "Little in size")],
            "Can I ___ a coffee?",
            "get",
            "Write the opposite of “hot”.",
            ["cold"],
        ),
        (
            "Ask for directions",
            "Where is the subway?",
            "I am looking for the train",
            [
                ("Block", "Section of a street"),
                ("Left", "Opposite of right"),
                ("Subway", "Underground train"),
            ],
            "Turn ___ at the corner. (opposite of right)",
            "left",
            "Write the American word for an underground city train.",
            ["subway"],
        ),
    ],
    3: [
        (
            "Greet someone",
            "Buenos días",
            "Good morning",
            [("Hola", "Hello"), ("Gracias", "Thanks"), ("Adiós", "Goodbye")],
            "Buenos ___ (good morning).",
            "días",
            "Say “hello” in Spanish.",
            ["hola"],
        ),
        (
            "Order in a café",
            "Un café, por favor",
            "A coffee please",
            [("Agua", "Water"), ("Leche", "Milk"), ("Té", "Tea")],
            "Un café, por ___.",
            "favor",
            "Write “water” in Spanish.",
            ["agua"],
        ),
        (
            "Find the station",
            "¿Dónde está la estación?",
            "Where is the station",
            [("Calle", "Street"), ("Derecha", "Right"), ("Izquierda", "Left")],
            "¿Dónde está la ___? (station)",
            "estación",
            "Write “street” in Spanish.",
            ["calle"],
        ),
    ],
    4: [
        (
            "Meet a new friend",
            "Bonsoir",
            "Good evening",
            [("Bonjour", "Hello"), ("Merci", "Thanks"), ("Au revoir", "Goodbye")],
            "Bon___ ! (good evening)",
            "soir",
            "Say “thank you” in French.",
            ["merci"],
        ),
        (
            "Order at a bakery",
            "Une baguette, s’il vous plaît",
            "A baguette please",
            [("Pain", "Bread"), ("Lait", "Milk"), ("Beurre", "Butter")],
            "Une ___, s’il vous plaît. (baguette)",
            "baguette",
            "Write “bread” in French.",
            ["pain"],
        ),
        (
            "Buy a train ticket",
            "Un billet pour Paris",
            "A ticket to Paris",
            [("Gare", "Station"), ("Train", "Train"), ("Billet", "Ticket")],
            "Un ___ pour Paris. (ticket)",
            "billet",
            "Write the French word for a train station.",
            ["gare"],
        ),
    ],
    5: [
        (
            "Use everyday UK greetings",
            "Cheers!",
            "An informal way to say thanks",
            [("Mate", "Friend"), ("Brilliant", "Excellent"), ("Ta", "Thanks")],
            "Thanks, ___! (friend)",
            "mate",
            "Write the two-letter informal British word for thanks.",
            ["ta"],
        ),
        (
            "Order a takeaway",
            "A tea to take away, please.",
            "I want my tea to go",
            [
                ("Biscuit", "Cookie"),
                ("Chips", "Thick-cut fries"),
                ("Takeaway", "Food bought to eat elsewhere"),
            ],
            "A tea to take ___, please.",
            "away",
            "Write the usual British word for a cookie.",
            ["biscuit"],
        ),
        (
            "Travel on the Tube",
            "A return to Oxford, please.",
            "A ticket there and back",
            [
                ("Single", "One-way ticket"),
                ("Return", "Round-trip ticket"),
                ("Tube", "London Underground"),
            ],
            "Mind the ___ between the train and the platform.",
            "gap",
            "What is the common nickname for the London Underground?",
            ["tube", "the tube"],
        ),
    ],
    6: [
        (
            "Greet someone politely",
            "안녕하세요",
            "Hello there",
            [("네", "Yes"), ("아니요", "No"), ("감사합니다", "Thank you")],
            "안녕___ (polite hello).",
            "하세요",
            "Write the polite Korean word for “yes” (romanization accepted).",
            ["네", "ne"],
        ),
        (
            "Ask for water",
            "물 주세요",
            "Water please",
            [("물", "Water"), ("차", "Tea"), ("우유", "Milk")],
            "물 ___ (water, please).",
            "주세요",
            "Write “water” in Korean (romanization accepted).",
            ["물", "mul"],
        ),
        (
            "Find the station",
            "역이 어디예요?",
            "Where is the station",
            [("역", "Station"), ("버스", "Bus"), ("길", "Road")],
            "___이 어디예요? (Where is the station?)",
            "역",
            "Write “bus” in Korean (romanization accepted).",
            ["버스", "beoseu"],
        ),
    ],
    7: [
        (
            "Exchange greetings",
            "おはようございます",
            "Good morning",
            [("こんにちは", "Hello"), ("ありがとう", "Thanks"), ("はい", "Yes")],
            "おはよう___ (polite good morning).",
            "ございます",
            "Say “thank you” in Japanese (romaji accepted).",
            ["ありがとう", "arigatou", "arigato", "arigatō"],
        ),
        (
            "Order tea",
            "お茶をください",
            "Tea please",
            [("水", "Water"), ("お茶", "Tea"), ("牛乳", "Milk")],
            "お茶を___ (tea, please).",
            "ください",
            "Write “water” in Japanese (romaji accepted).",
            ["水", "みず", "mizu"],
        ),
        (
            "Ask for directions",
            "駅はどこですか",
            "Where is the station",
            [("駅", "Station"), ("右", "Right"), ("左", "Left")],
            "駅は___ですか (where is the station?).",
            "どこ",
            "Write “station” in Japanese (romaji accepted).",
            ["駅", "えき", "eki"],
        ),
    ],
}


def seed_catalog(db):
    for cid, (name, native, locale, flag) in COURSES.items():
        db.execute("INSERT OR IGNORE INTO courses VALUES (?,?, 'Beginner')", (cid, name))
        db.execute(
            "INSERT OR IGNORE INTO course_details VALUES (?,?,?,?)", (cid, native, locale, flag)
        )
        if cid == 1 or db.execute("SELECT 1 FROM units WHERE course_id=?", (cid,)).fetchone():
            continue
        unit = cid * 100
        db.execute(
            "INSERT INTO units VALUES (?,?,?,?)",
            (unit, cid, "Everyday " + name, "Practise three everyday conversations."),
        )
        for i, (goal, phrase, meaning, pairs, blank, word, prompt, answers) in enumerate(
            STARTERS[cid], 1
        ):
            skill = unit + i
            db.execute(
                "INSERT INTO skills VALUES (?,?,?,?)",
                (skill, unit, goal, skill - 1 if i > 1 else None),
            )
            db.execute("INSERT INTO lessons VALUES (?,?,15)", (skill, skill))
            rng = random.Random(skill)

            def mix(items, rng=rng):
                return rng.sample(items, k=len(items))

            choices = [lesson[2] for lesson in STARTERS[cid]]
            exercises = [
                (
                    "choice",
                    "Choose the correct meaning",
                    {"text": phrase, "options": mix(choices)},
                    [meaning],
                ),
                (
                    "bank",
                    "Build the English meaning",
                    {"text": phrase, "words": mix(meaning.split() + ["tomorrow", "garden"])},
                    [meaning],
                ),
                (
                    "match",
                    "Match the pairs",
                    {"left": mix([a for a, b in pairs]), "right": mix([b for a, b in pairs])},
                    dict(pairs),
                ),
                (
                    "blank",
                    "Fill in the blank",
                    {"text": blank, "options": mix([lesson[5] for lesson in STARTERS[cid]])},
                    [word],
                ),
                ("typed", "Write your answer", {"text": prompt}, answers),
            ]
            for pos, (kind, question, body, key) in enumerate(exercises):
                db.execute(
                    "INSERT INTO exercises(lesson_id,position,kind,prompt,body,answers) VALUES (?,?,?,?,?,?)",
                    (skill, pos, kind, question, json.dumps(body), json.dumps(key)),
                )
            db.execute("INSERT INTO phrases VALUES (?,?,?,?)", (skill, cid, phrase, meaning))
    db.execute("INSERT OR IGNORE INTO enrollment VALUES (1,1)")


def catalog(db):
    rows = db.execute("""SELECT c.id,c.name,d.native,d.locale,d.flag,
        COUNT(DISTINCT l.id) lessons,COUNT(e.id) exercises FROM courses c JOIN course_details d ON d.course_id=c.id
        JOIN units u ON u.course_id=c.id JOIN skills s ON s.unit_id=u.id JOIN lessons l ON l.skill_id=s.id
        JOIN exercises e ON e.lesson_id=l.id GROUP BY c.id ORDER BY c.id=1,c.id""")
    goals = {}
    for cid, title in db.execute(
        "SELECT u.course_id,s.title FROM units u JOIN skills s ON s.unit_id=u.id ORDER BY s.id"
    ):
        goals.setdefault(cid, []).append(title)
    return [{**r, "goals": goals[r["id"]][:3]} for r in rows]
