"""Verify the public course chooser and cross-device login with a disposable account."""

import argparse
import os
import secrets
import socket
import tempfile
from contextlib import nullcontext
from pathlib import Path
from uuid import uuid4

from browser_smoke import server
from playwright.sync_api import expect, sync_playwright

ACTION = {"X-Lingovia-Action": "1"}


def run(hosted_url=None):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = hosted_url.rstrip("/") if hosted_url else f"http://127.0.0.1:{port}"
    username = "learner_" + secrets.token_hex(7)
    password = secrets.token_urlsafe(23)
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        channel = os.getenv("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium")
        browser = pw.chromium.launch(channel=channel)
        first = browser.new_context(viewport={"width": 1440, "height": 900})
        second = browser.new_context(viewport={"width": 390, "height": 844})
        page = first.new_page()
        phone = second.new_page()
        expect.set_options(timeout=20000 if hosted_url else 7000)
        errors = []
        for tab in (page, phone):
            tab.on("pageerror", lambda error: errors.append(str(error)))
        with nullcontext() if hosted_url else server(port, Path(folder) / "demo.sqlite3"):

            def post(context, path, data=None):
                return context.request.post(url + "/api" + path, headers=ACTION, data=data)

            def dashboard(context):
                return context.request.get(url + "/api/dashboard").json()

            page.goto(url)
            expect(
                page.get_by_role("heading", name="Which language would you like to learn?")
            ).to_be_visible()
            courses = first.request.get(url + "/api/courses").json()
            assert [c["name"] for c in courses] == [
                "English",
                "Spanish",
                "French",
                "British English",
                "Korean",
                "Japanese",
                "Italian",
            ]
            assert sum(c["lessons"] for c in courses) == 175
            for course in courses:
                page.locator(".language-card").filter(has_text=course["native"]).click()
                expect(page.locator(".ticket-cover h2")).to_have_text(course["name"])
                expect(page.locator(".ticket-body li")).to_have_count(3)
                assert len(set(course["goals"])) == 3
                page.get_by_role("button", name="Try a sample question").click()
                expect(page.locator(".sample-options button")).to_have_count(
                    3 if course["id"] == 1 else 4
                )
            page.locator(".language-card").filter(has_text="Español").click()
            page.get_by_role("button", name="Try a sample question").click()
            page.get_by_role("button", name="A coffee please").click()
            expect(page.get_by_role("status")).to_contain_text("Good morning")
            page.get_by_role("button", name="Try again").click()
            page.get_by_role("button", name="Good morning").click()
            expect(page.get_by_role("status")).to_contain_text("Correct!")
            assert not [c for c in first.cookies() if c["name"].startswith("lingovia_")]
            print(
                "PASS seven course previews, 21 goals, sample grading and cookieless browsing",
                flush=True,
            )
            try:
                page.get_by_role("button", name="Sign up", exact=True).click()
                page.get_by_label("Username", exact=True).fill(username)
                page.locator('input[autocomplete="new-password"]').fill(password)
                page.get_by_role("checkbox").check()
                page.get_by_role("button", name="Create account", exact=True).click()
                page.locator('a[href="/learn/"]').click()
                expect(page.get_by_text("Spanish course", exact=True)).to_be_visible()
                assert dashboard(first)["learner"]["xp"] == 0
                duplicate = {
                    "username": username.upper(),
                    "password": password,
                    "course_id": 3,
                    "adult": True,
                    "accepted": True,
                }
                assert post(second, "/auth/signup", duplicate).status == 409
                assert (
                    post(
                        second, "/auth/login", {"username": username, "password": "incorrect"}
                    ).status
                    == 401
                )
                assert post(first, "/lessons/302/start").status == 403
                session = post(first, "/lessons/301/start").json()
                for value in [
                    "Good morning",
                    "Good morning",
                    {"Hola": "Hello", "Gracias": "Thanks", "Adiós": "Goodbye"},
                    "días",
                    "hola",
                ]:
                    response = post(
                        first,
                        f"/sessions/{session['id']}/answers",
                        {
                            "value": value,
                            "request_id": str(uuid4()),
                            "exercise_id": session["exercise"]["id"],
                        },
                    ).json()
                    assert response["correct"]
                    session = response["session"]
                for _ in range(2):
                    assert (
                        post(first, f"/sessions/{session['id']}/complete").json()["awarded"] == 15
                    )
                assert dashboard(first)["learner"]["xp"] == 15
                assert dashboard(first)["units"][0]["skills"][1]["status"] == "available"
                assert post(first, "/courses/6/select").ok
                page.reload()
                expect(page.get_by_text("Korean course", exact=True)).to_be_visible()
                expect(
                    page.get_by_role("button", name="Greet someone politely, available")
                ).to_be_visible()
                print(
                    "PASS account creation, unique username, locked prerequisites, Spanish completion, XP and course switch",
                    flush=True,
                )
                phone.goto(url)
                expect(
                    phone.get_by_role("heading", name="Which language would you like to learn?")
                ).to_be_visible()
                assert phone.evaluate("document.documentElement.scrollWidth <= innerWidth")
                phone.get_by_role("button", name="Log in", exact=True).click()
                phone.get_by_label("Username", exact=True).fill(username.upper())
                phone.locator('input[autocomplete="current-password"]').fill(password)
                phone.get_by_role("dialog").get_by_role("button", name="Log in", exact=True).click()
                phone.locator('a[href="/learn/"]').click()
                expect(phone.get_by_text("Korean course", exact=True)).to_be_visible()
                assert dashboard(second)["learner"]["xp"] == 15
                assert phone.evaluate("document.documentElement.scrollWidth <= innerWidth")
                phone.get_by_role("link", name="Change language").click()
                phone.locator(".language-card").filter(has_text="Español").click()
                phone.get_by_role("button", name="Open course").click()
                expect(phone.get_by_role("button", name="Greet someone, completed")).to_be_visible()
                phone.get_by_role("button", name="Profile", exact=True).click()
                expect(phone.get_by_text("First words", exact=True)).to_be_visible()
                phone.get_by_role("button", name="Log out").click()
                expect(phone.get_by_role("button", name="Log in", exact=True)).to_be_visible()
                assert not dashboard(second)["username"]
                assert dashboard(first)["username"] == username
                records = first.request.get(url + "/api/privacy/export").json()
                assert records["learners"][0]["name"] == username
                assert not ({"account", "login_sessions", "login_limit"} & records.keys())
                page.get_by_role("button", name="Privacy settings").click()
                page.get_by_role("button", name="Delete my account and progress").click()
                page.get_by_role("button", name="Confirm permanent deletion").click()
                expect(page.get_by_role("button", name="Log in", exact=True)).to_be_visible()
                assert (
                    post(second, "/auth/login", {"username": username, "password": password}).status
                    == 401
                )
                assert not errors, errors
                print(
                    "PASS cross-browser login, mobile navigation, saved XP and skills, logout, private export and account deletion",
                    flush=True,
                )
            finally:
                if dashboard(first)["username"] == username:
                    assert post(first, "/privacy/delete").ok
                browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", help="Run against a deployed demo using a disposable new account")
    run(parser.parse_args().url)
