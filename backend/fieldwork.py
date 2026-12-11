"""Authored travel missions. Each scene is a finite dialogue with a checked route."""

import json
import random
import re
import sqlite3
from contextlib import closing
from functools import lru_cache
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, Field

from .rules import normalize


def step(prompt, options, answer, reason, *, speech="", branches=None, kind="choice"):
    return {
        "prompt": prompt,
        "options": options,
        "answers": answer.split("|"),
        "reason": reason,
        "speech": speech,
        "branches": branches or {},
        "kind": kind,
    }


SCENES = {}


def scene(key, title, place, icon, steps, language="es-ES"):
    SCENES[key] = {
        "key": key,
        "title": title,
        "place": place,
        "icon": icon,
        "steps": steps,
        "language": language,
    }


scene(
    "cafe",
    "Order at the café",
    "Café",
    "☕",
    [
        step(
            "Barista: ¿Qué te pongo? Choose a drink.",
            ["Un café", "Un té", "La cuenta"],
            "Un café|Un té",
            "Café and té are drinks. La cuenta is the bill.",
            branches={"Un café": 1, "Un té": 2},
        ),
        step(
            "Barista: ¿Con leche? Ask for black coffee.",
            ["Solo, gracias", "Con hielo"],
            "Solo, gracias",
            "Un café solo has no milk.",
            branches={"Solo, gracias": 3},
        ),
        step(
            "Barista: ¿Con limón? Accept the lemon.",
            ["Sí, por favor", "Sin limón"],
            "Sí, por favor",
            "Sin means without.",
        ),
        step(
            "You’re ready to pay. Ask for the bill.",
            ["La cuenta, por favor", "Una mesa"],
            "La cuenta, por favor",
            "La cuenta means the bill.",
        ),
    ],
)
scene(
    "rail",
    "Catch the train",
    "Station",
    "🚉",
    [
        step(
            "Madrid · 10:20 · vía 4   /   Sevilla · 10:35 · vía 2. You need a one-way ticket to Madrid.",
            ["Un billete de ida a Madrid", "Ida y vuelta a Sevilla"],
            "Un billete de ida a Madrid",
            "De ida means one way.",
        ),
        step(
            "The clerk points at the board. Which platform?",
            ["Vía 2", "Vía 4"],
            "Vía 4",
            "Vía labels the platform. Madrid departs from 4.",
        ),
    ],
)
scene(
    "luggage",
    "Recover your suitcase",
    "Station",
    "🧳",
    [
        step(
            "Your bag is small and red. Describe it to the agent.",
            ["Es pequeña y roja", "Es grande y verde"],
            "Es pequeña y roja",
            "Pequeña means small. Roja means red.",
        ),
        step(
            "The clerk shows three bags. Identify yours.",
            ["🟥 Maleta pequeña", "🟩 Maleta pequeña", "🟥 Maleta grande"],
            "🟥 Maleta pequeña",
            "Both size and colour must match.",
        ),
    ],
)
scene(
    "texts",
    "Reschedule dinner",
    "Plaza",
    "💬",
    [
        step(
            "Lucía · 18:15  «No puedo a las siete. ¿A las ocho?» Accept her new time.",
            ["Sí, a las ocho", "A las siete entonces"],
            "Sí, a las ocho",
            "Ocho is eight. Siete is seven.",
        ),
        step(
            "Lucía · «¿Dónde quedamos?» Suggest a place.",
            ["En la plaza", "A las nueve"],
            "En la plaza",
            "Dónde asks where, so reply with a place.",
        ),
    ],
)
scene(
    "polite",
    "Change your register",
    "Plaza",
    "🤝",
    [
        step(
            "Ask a friend to pass the bread.",
            ["¿Me pasas el pan?", "¿Me pasa el pan, usted?"],
            "¿Me pasas el pan?",
            "Pasas uses familiar tú.",
        ),
        step(
            "Now ask an unfamiliar adult using usted.",
            ["¿Me pasa el pan, por favor?", "Pásame el pan, tío"],
            "¿Me pasa el pan, por favor?",
            "Pasa agrees with formal usted.",
        ),
    ],
)
scene(
    "rescue",
    "Rescue a conversation",
    "Plaza",
    "🛟",
    [
        step(
            "You missed the directions. Ask the speaker to repeat.",
            ["¿Puede repetir?", "Hasta mañana"],
            "¿Puede repetir?",
            "Repetir means to repeat.",
        ),
        step(
            "Ask them to speak more slowly.",
            ["Más despacio, por favor", "Más rápido"],
            "Más despacio, por favor",
            "Despacio means slowly.",
        ),
    ],
)
scene(
    "takeaway",
    "Takeaway across the Atlantic",
    "Café",
    "🥡",
    [
        step(
            "In New York, ask to carry your order away.",
            ["To go, please", "For here, please"],
            "To go, please",
            "To go is the usual American expression.",
        ),
        step(
            "In London, ask the same question using the local expression.",
            ["To take away, please", "Eat in, please"],
            "To take away, please",
            "Take away is common in British English.",
        ),
    ],
    "en-GB",
)
scene(
    "mystery",
    "Solve the suitcase mystery",
    "Station",
    "🔎",
    [
        step(
            "Three tags: Ana · música / Luis · cocina / Eva · fútbol. Inside: «Llevo una guitarra». Whose bag?",
            ["Ana", "Luis", "Eva"],
            "Ana",
            "A guitarra belongs with the musician.",
        ),
        step(
            "Another bag says «Tengo una pelota y botas». Choose its owner.",
            ["Ana", "Luis", "Eva"],
            "Eva",
            "Pelota and botas are clues for football.",
        ),
    ],
)
scene(
    "ending",
    "Write the last line",
    "Plaza",
    "✍️",
    [
        step(
            "Pip: «Muchas gracias por ayudarme.» Write a natural reply in Spanish.",
            [],
            "De nada|No hay de qué|Con gusto|Un placer",
            "De nada and no hay de qué are ways to say you’re welcome.",
            kind="typed",
        )
    ],
)
scene(
    "bakery",
    "Work the bakery window",
    "Bakery",
    "🥐",
    [
        step(
            "Explore the display, then serve «un cruasán».",
            ["🥖 Barra de pan", "🥐 Cruasán", "🍰 Tarta"],
            "🥐 Cruasán",
            "Cruasán means croissant.",
        ),
        step(
            "Now serve «una porción de tarta».",
            ["🥖 Barra de pan", "🥐 Cruasán", "🍰 Tarta"],
            "🍰 Tarta",
            "Tarta means cake.",
        ),
    ],
)
scene(
    "menu",
    "Lunch for six euros",
    "Café",
    "🥗",
    [
        step(
            "Carta · Ensalada €4 · Jamón €5 · Agua €1 · Té €3. Pick a vegetarian meal and drink within €6.",
            ["Ensalada y agua", "Ensalada y té", "Jamón y agua"],
            "Ensalada y agua",
            "Salad and water cost €5. Ham is meat.",
        )
    ],
)
scene(
    "festival",
    "Visit Las Fallas",
    "Plaza",
    "🎆",
    [
        step(
            "In Valencia, elaborate figures fill the streets during Las Fallas. A friend says «¡Mira la figura!» What do you do?",
            ["Look at the figure", "Buy a ticket"],
            "Look at the figure",
            "Mira means look.",
        ),
        step(
            "Ask where the celebration is taking place.",
            ["¿Dónde es la fiesta?", "¿Cuánto cuesta el pan?"],
            "¿Dónde es la fiesta?",
            "Dónde asks about location.",
        ),
    ],
)
scene(
    "sound",
    "Assemble the drink tray",
    "Café",
    "🎧",
    [
        step(
            "Listen to the customer and choose the tray.",
            ["☕ + 💧", "🍵 + 🥛", "☕ + 🥛"],
            "☕ + 💧",
            "Un café y un agua means a coffee and a water.",
            speech="Un café y un agua, por favor.",
        ),
        step(
            "A second customer orders. Which tray?",
            ["☕ + 💧", "🍵 + 🥛", "☕ + 🥛"],
            "🍵 + 🥛",
            "Té means tea. Leche means milk.",
            speech="Un té y una leche, gracias.",
        ),
    ],
)
scene(
    "voices",
    "Who ordered what?",
    "Café",
    "🎭",
    [
        step(
            "Listen to both customers. Who ordered milk?",
            ["Lola", "Pablo"],
            "Pablo",
            "Pablo orders leche. Lola orders tea.",
            speech="Un té para mí.|Yo quiero leche.",
        )
    ],
)
scene(
    "similar",
    "One letter apart",
    "Plaza",
    "🐕",
    [
        step(
            "«Mi ___ ladra mucho.» My dog barks a lot.",
            ["pero", "perro"],
            "perro",
            "Perro means dog. Pero means but.",
        ),
        step(
            "«Quiero ir, ___ no puedo.» I want to go, but I can’t.",
            ["pero", "perro"],
            "pero",
            "The conjunction pero has a single r.",
        ),
    ],
)
scene(
    "timeline",
    "Rebuild the sentence",
    "Station",
    "🔡",
    [
        step(
            "Arrange the question: Where is the station?",
            ["la", "estación", "está", "Dónde"],
            "Dónde está la estación",
            "Dónde comes first, followed by está and the subject.",
            kind="order",
        ),
        step(
            "Arrange the statement: The station is here.",
            ["aquí", "está", "La", "estación"],
            "La estación está aquí",
            "Start with the subject La estación.",
            kind="order",
        ),
    ],
)
scene(
    "coop",
    "Pass-and-play bakery",
    "Bakery",
    "👥",
    [
        step(
            "Customer’s turn · You want a loaf of bread. Choose your line, then pass the device.",
            ["Una barra de pan, por favor", "Una taza de té"],
            "Una barra de pan, por favor",
            "Barra de pan means a loaf.",
        ),
        step(
            "Shopkeeper’s turn · The bread costs €2. Reply to the customer.",
            ["Son dos euros", "Son doce euros"],
            "Son dos euros",
            "Dos is two. Doce is twelve.",
        ),
    ],
)
scene(
    "final",
    "A morning in Madrid",
    "Plaza",
    "🏁",
    [
        step(
            "Greet a stranger at 9 AM.",
            [],
            "Buenos días|Hola, buenos días",
            "Use a morning greeting.",
            kind="typed",
        ),
        step(
            "Ask for a coffee politely.",
            [],
            "Un café, por favor|Quiero un café, por favor",
            "Name the drink and add por favor.",
            kind="typed",
        ),
        step(
            "Ask where the station is.",
            [],
            "Dónde está la estación|¿Dónde está la estación?",
            "Start with dónde and use estación.",
            kind="typed",
        ),
    ],
)
scene(
    "shelf",
    "Market vocabulary",
    "Bakery",
    "📚",
    [
        step("Water", ["agua", "pan", "sal"], "agua", "Agua is water."),
        step("Bread", ["leche", "pan", "té"], "pan", "Pan is bread."),
        step("Milk", ["leche", "agua", "sal"], "leche", "Leche is milk."),
        step("Tea", ["té", "pan", "agua"], "té", "Té is tea."),
        step("Salt", ["pan", "sal", "té"], "sal", "Sal is salt."),
    ],
)


class Entry(BaseModel):
    value: str = Field(max_length=256)
    guessed: bool = False


class Run(BaseModel):
    key: str = Field(max_length=40)
    entries: list[Entry] = Field(max_length=80)
    id: UUID


def seed_scenes(db):
    for key, item in SCENES.items():
        db.execute(
            "INSERT OR REPLACE INTO field_scenes VALUES (?,?)", (key, json.dumps(item))
        )
    units = db.execute(
        "SELECT u.id,u.title,d.locale FROM units u JOIN course_details d ON d.course_id=u.course_id"
    )
    for uid, title, locale in units:
        rows = db.execute(
            """SELECT e.body,e.answers FROM exercises e JOIN lessons l ON l.id=e.lesson_id
            JOIN skills s ON s.id=l.skill_id WHERE s.unit_id=? AND e.kind='typed' ORDER BY s.id""",
            (uid,),
        )
        steps = []
        for body, answers in rows:
            values = json.loads(answers)
            steps.append(
                step(
                    json.loads(body)["text"],
                    [],
                    "|".join(values),
                    "One accepted reply is " + values[0] + ".",
                    kind="typed",
                )
            )
        key = f"unit-{uid}"
        data = {
            "key": key,
            "title": title + " · final mission",
            "place": "Unit final",
            "icon": "🏁",
            "language": locale,
            "steps": steps,
        }
        db.execute(
            "INSERT OR REPLACE INTO field_scenes VALUES (?,?)", (key, json.dumps(data))
        )


@lru_cache(maxsize=1)
def library():
    from .seed import populate, today

    with closing(sqlite3.connect(":memory:")) as db:
        populate(db, today())
        return {
            key: json.loads(data)
            for key, data in db.execute("SELECT key,data FROM field_scenes")
        }


def mission(key):
    from . import passport

    course = passport.course_of(key)
    if course:
        catalog = passport.catalog(course)
        slug = key[3:]
        if re.fullmatch(r"share-[0-9a-f]{24}", slug):
            base = catalog[passport.key_for(course, "shelf")]
            return {
                **base,
                "key": key,
                "steps": random.Random(key).sample(base["steps"], 5),
            }
        return catalog.get(key)
    if re.fullmatch(r"share-[0-9a-f]{24}", key):
        base = library()["shelf"]
        steps = random.Random(key).sample(base["steps"], 5)
        return {
            **base,
            "key": key,
            "title": "A friend’s market challenge",
            "steps": steps,
        }
    return library().get(key)


def evaluate(run):
    scene = mission(run.key)
    if not scene:
        raise HTTPException(404, "Unknown mission.")
    index = 0
    mistakes = []
    learned = []
    last = None
    for entry in run.entries:
        if index >= len(scene["steps"]):
            raise HTTPException(400, "Mission already finished.")
        item = scene["steps"][index]
        match = next(
            (a for a in item["answers"] if normalize(a) == normalize(entry.value)), None
        )
        last = {"correct": bool(match), "reason": item["reason"]}
        if not match or entry.guessed:
            mistakes.append(
                {
                    "term": item["answers"][0],
                    "clue": item["prompt"],
                    "reason": item["reason"],
                }
            )
        if match:
            learned.append(
                {"term": match, "clue": item["prompt"], "reason": item["reason"]}
            )
            index = item["branches"].get(match, index + 1)
    done = index == len(scene["steps"])
    question = (
        None
        if done
        else {
            k: v
            for k, v in scene["steps"][index].items()
            if k in ("prompt", "options", "kind", "speech")
        }
    )
    return (
        {"done": done, "question": question, "last": last, "position": index},
        mistakes,
        learned,
    )
