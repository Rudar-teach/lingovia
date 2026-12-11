import os
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import UUID

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import rules
from .db import ROOT, database
from .seed import seed, today


@asynccontextmanager
async def lifespan(app):
    seed()
    yield


app = FastAPI(title="Lingovia", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class Answer(BaseModel):
    exercise_id: int
    value: str | dict[str, str]
    request_id: UUID


@app.get("/api/dashboard")
def dashboard():
    with database() as db:
        return rules.dashboard(db, today())


@app.post("/api/lessons/{lesson_id}/start")
def start(lesson_id: int):
    with database(write=True) as db:
        return rules.start(db, lesson_id)


@app.get("/api/sessions/{key}")
def session(key: UUID):
    with database() as db:
        return rules.state(db, str(key))


@app.post("/api/sessions/{key}/answers")
def answer(key: UUID, body: Answer):
    with database(write=True) as db:
        return rules.submit(
            db, str(key), body.exercise_id, body.value, str(body.request_id), today()
        )


@app.post("/api/sessions/{key}/complete")
def complete(key: UUID):
    with database(write=True) as db:
        return rules.complete(db, str(key), today())


@app.post("/api/hearts/refill")
def refill():
    with database(write=True) as db:
        db.execute("UPDATE learners SET hearts=5 WHERE id=?", (rules.LEARNER,))
        return {"hearts": 5}


site = Path(os.environ.get("FRONTEND_DIST", ROOT.parent / "frontend" / "out"))
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="site")
