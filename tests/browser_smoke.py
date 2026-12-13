"""Run the built UI in Edge or Chromium against a disposable SQLite database."""

import argparse
import hashlib
import os
import re
import secrets
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager, nullcontext
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def server(port, db_path):
    default = (
        ROOT / "backend" / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    )
    python = os.environ.get("BACKEND_PYTHON", str(default if default.exists() else sys.executable))
    process = subprocess.Popen(
        [
            python,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        cwd=ROOT,
        env={**os.environ, "DATABASE_PATH": str(db_path)},
    )
    try:
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError("Test server exited during startup")
            try:
                with urlopen(f"http://127.0.0.1:{port}/api/dashboard", timeout=1):
                    break
            except OSError:
                time.sleep(0.1)
        else:
            raise RuntimeError("Test server did not start")
        yield
    finally:
        process.terminate()
        process.wait(timeout=10)


def check_and_continue(page):
    page.get_by_role("button", name="Check answer").click()
    expect(page.get_by_text("Nicely done!")).to_be_visible()
    page.get_by_role("button", name="Continue", exact=True).click()


def run(hosted_url=None):
    if not hosted_url and not (ROOT / "frontend/out/index.html").exists():
        raise RuntimeError("Run npm run build in frontend/ first.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = hosted_url.rstrip("/") if hosted_url else f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as playwright:
        path = Path(folder) / "smoke.sqlite3"
        channel = os.environ.get("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium")
        browser = playwright.chromium.launch(channel=channel)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        action = {"X-Lingovia-Action": "1"}
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        expect.set_options(timeout=20000 if hosted_url else 5000)
        with nullcontext() if hosted_url else server(port, path):
            page.goto(url)
            page.get_by_role("button", name="Italian Italiano").click()
            page.get_by_role("button", name="Start learning").click()
            username = "smoke_" + secrets.token_hex(6)
            page.get_by_label("Username", exact=True).fill(username)
            page.get_by_label("Password", exact=True).fill(secrets.token_urlsafe(20))
            page.get_by_role("checkbox").check()
            page.get_by_role("button", name="Create account", exact=True).click()
            expect(page.get_by_role("heading", name="Learning path")).to_be_visible()
            try:
                before = page.request.get(url + "/api/dashboard").json()
                old_rank = next(i for i, row in enumerate(before["board"], 1) if row["me"])
                for stat in ("0 day streak", "250 gems", "5 hearts"):
                    page.get_by_role("button", name=stat, exact=True).click()
                    expect(page.get_by_role("dialog")).to_be_visible()
                    page.get_by_role("button", name="Close dialog").click()
                page.get_by_role("button", name="Introduce yourself, locked").press("Enter")
                expect(page.get_by_role("status")).to_contain_text("Complete the previous skill")
                page.get_by_role("button", name="Dismiss notification").click()
                assert page.request.post(url + "/api/lessons/2/start", headers=action).status == 403
                page.get_by_role("button", name="Course guide").click()
                page.get_by_role("button", name="UNIT 2 Around the piazza").click()
                expect(page.get_by_role("heading", name="Around the piazza")).to_be_visible()
                page.get_by_role("button", name="Previous unit").click()
                page.get_by_role("button", name="Start lesson").click()
                for remaining in range(4, -1, -1):
                    page.get_by_role("button", name="See you later").click()
                    page.get_by_role("button", name="Check answer").click()
                    expect(page.locator(".lesson-progress .heart")).to_have_text(str(remaining))
                    if remaining:
                        page.get_by_role("button", name="Try again").click()
                expect(page.get_by_role("dialog", name="Out of hearts")).to_be_visible()
                assert page.request.post(url + "/api/lessons/1/start", headers=action).status == 409
                assert (
                    page.request.post(url + "/api/hearts/refill", headers=action).json()["hearts"]
                    == 0
                )
                page.get_by_role("button", name="Return to path", exact=True).click()
                expect(page.get_by_role("button", name="0 hearts", exact=True)).to_be_visible()
                print(
                    "PASS locked lessons, five deductions, and zero hearts. Checking automatic recovery.",
                    flush=True,
                )
                if not hosted_url:
                    account_key = hashlib.sha256(username.lower().encode()).hexdigest()
                    account_db = path.parent / (path.stem + "-accounts") / (account_key + ".sqlite3")
                    with sqlite3.connect(account_db) as clock:
                        clock.execute("UPDATE heart_clock SET next_at=unixepoch()-1")
                    clock.close()
                    page.reload()
                expect(page.get_by_role("button", name="1 hearts", exact=True)).to_be_visible(
                    timeout=315000
                )
                print("PASS one regenerated heart", flush=True)
                page.get_by_role("button", name="Start lesson").click()
                page.get_by_role("button", name="Good morning").click()
                check_and_continue(page)
                page.get_by_role("button", name="Leave lesson").click()
                page.get_by_role("button", name="Keep learning").click()
                page.reload()
                expect(page.get_by_role("heading", name="Translate into English")).to_be_visible()
                page.get_by_role("button", name="green", exact=True).click()
                page.locator(".word-slot").get_by_role("button", name="green", exact=True).click()
                for word in ["See", "you", "tomorrow"]:
                    page.get_by_role("button", name=word, exact=True).click()
                check_and_continue(page)
                page.get_by_role("button", name="Ciao", exact=True).click()
                page.get_by_role("button", name="Hello", exact=True).click()
                page.get_by_role("button", name="Reset pairs").click()
                for a, b in [("Ciao", "Hello"), ("Grazie", "Thanks"), ("Arrivederci", "Goodbye")]:
                    page.get_by_role("button", name=a, exact=True).click()
                    page.get_by_role("button", name=b, exact=True).click()
                check_and_continue(page)
                page.get_by_role("button", name="sera").click()
                check_and_continue(page)
                page.get_by_role("textbox").fill("Ciao!")
                check_and_continue(page)
                expect(page.get_by_role("dialog", name="Lesson complete!")).to_be_visible()
                expect(page.get_by_text("+15 XP", exact=True)).to_be_visible()
                after = page.request.get(url + "/api/dashboard").json()
                new_rank = next(i for i, row in enumerate(after["board"], 1) if row["me"])
                assert after["learner"]["xp"] == before["learner"]["xp"] + 15
                assert new_rank < old_rank
                key = page.url.split("lesson/")[1]
                assert (
                    page.request.post(
                        url + "/api/sessions/" + key + "/complete", headers=action
                    ).json()["awarded"]
                    == 15
                )
                page.get_by_role("button", name="Back to learning path").click()
                expect(
                    page.get_by_role("button", name="Introduce yourself, available")
                ).to_be_visible()
                expect(page.get_by_role("progressbar", name="Daily XP goal")).to_have_attribute(
                    "aria-valuenow", "50"
                )
                page.get_by_role("button", name="Profile", exact=True).click()
                expect(page.get_by_text("15", exact=True).last).to_be_visible()
                expect(page.get_by_text("First words", exact=True)).to_be_visible()
                page.get_by_role("button", name="Settings", exact=True).first.click()
                expect(page.get_by_role("dialog", name="Settings")).to_be_visible()
                page.keyboard.press("Escape")
                page.get_by_role("button", name="Leaderboard", exact=True).click()
                expect(page.get_by_role("heading", name=re.compile(r"League$"))).to_be_visible()
                assert page.locator(".full-board .mine").inner_text().endswith("15 XP")
                print(
                    "PASS all exercise controls, resume after refresh, XP retries, unlock, goal, profile, leaderboard"
                )
            except Exception:
                page.request.post(url + "/api/privacy/delete", headers=action)
                raise
        with nullcontext() if hosted_url else server(port, path):
            page.goto(url + "/learn/")
            expect(
                page.get_by_role("button", name="Introduce yourself, available")
            ).to_be_visible()
            assert page.request.get(url + "/api/dashboard").json()["learner"]["xp"] == 15
            page.set_viewport_size({"width": 390, "height": 844})
            expect(page.get_by_role("button", name="Start lesson")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_role("button", name="Start lesson").click()
            expect(page.get_by_role("heading", name="Choose the correct meaning")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.request.post(url + "/api/privacy/delete", headers=action)
            print("PASS persisted SQLite state, mobile path and player")
            if not hosted_url:
                print("PASS backend restart")
        browser.close()
        assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--url", help="Test a deployed Lingovia instance using a fresh browser learner"
    )
    run(parser.parse_args().url)
