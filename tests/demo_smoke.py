"""Verify the signed-out reviewer demo flow, isolation, lesson completion, and refresh persistence."""

import argparse
import os
import secrets
import socket
import tempfile
from contextlib import nullcontext
from pathlib import Path

from browser_smoke import check_and_continue, server
from playwright.sync_api import expect, sync_playwright

ACTION = {"X-Lingovia-Action": "1"}


def run(hosted_url=None, correct_only=False):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = hosted_url.rstrip("/") if hosted_url else f"http://127.0.0.1:{port}"
    with (
        tempfile.TemporaryDirectory() as folder,
        nullcontext() if hosted_url else server(port, Path(folder) / "demo.db"),
        sync_playwright() as pw,
    ):
        channel = os.getenv("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium")
        browser = pw.chromium.launch(channel=channel)
        errors = []

        # Visitor 1: start fresh signed-out at /learn/#learn
        ctx1 = browser.new_context(viewport={"width": 1440, "height": 900})
        page1 = ctx1.new_page()
        page1.on("pageerror", lambda err: errors.append(str(err)))
        expect.set_options(timeout=20000 if hosted_url else 7000)

        page1.goto(url + "/learn/#learn", wait_until="networkidle")
        expect(page1.get_by_role("button", name="Log in", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="Sign up", exact=True)).to_be_visible()
        demo_btn = page1.get_by_role("button", name="Try demo")
        expect(demo_btn).to_be_visible()
        demo_btn.click()

        # Opens continuous 5-unit Duolingo-style learning path directly with seeded progress
        expect(page1.get_by_role("heading", name="Learning path")).to_be_visible()
        expect(page1.get_by_text("Italian course", exact=True)).to_be_visible()
        expect(page1.locator(".unit-block")).to_have_count(5)
        expect(page1.get_by_role("button", name="Continue learning")).to_be_visible()
        expect(page1.get_by_role("button", name="Say hello, completed")).to_be_visible()
        expect(page1.get_by_role("button", name="Introduce yourself, completed")).to_be_visible()
        expect(page1.get_by_role("button", name="At the café, available")).to_be_visible()
        expect(page1.get_by_role("button", name="Everyday essentials, locked")).to_be_visible()
        expect(page1.get_by_role("button", name="7 day streak", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="120 total XP", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="5 hearts", exact=True)).to_be_visible()
        # Normal login remains available while in demo, plus dark mode toggle
        expect(page1.get_by_role("link", name="Log in", exact=True)).to_be_visible()
        page1.get_by_role("button", name="Switch to dark mode").click()
        assert page1.evaluate("document.documentElement.dataset.theme") == "dark"
        page1.get_by_role("button", name="Switch to light mode").click()
        assert page1.evaluate("document.documentElement.dataset.theme") == ""

        # Verify account_id and demo flag in API payload
        demo_dash = ctx1.request.get(url + "/api/dashboard").json()
        assert demo_dash["demo"] is True
        assert isinstance(demo_dash.get("account_id"), str) and len(demo_dash["account_id"]) == 64

        # Start the available lesson directly via Continue learning (no signup or privacy gate)
        page1.get_by_role("button", name="Continue learning").click()
        expect(page1.get_by_role("heading", name="Choose the correct meaning")).to_be_visible()
        page1.get_by_role("button", name="Timed", exact=True).click()
        expect(page1.locator(".sprint-toggle.active")).to_be_visible()

        if not correct_only:
            # Verify keyboard shortcut 1 selects first choice, then trigger wrong answer & heart loss (5 -> 4)
            page1.keyboard.press("1")
            expect(page1.locator(".choices button.choice").first).to_have_attribute("aria-pressed", "true")
            page1.get_by_role("button", name="See you later").click()
            page1.get_by_role("button", name="Check answer").click()
            expect(page1.get_by_role("heading", name="Let’s try that again")).to_be_visible()
            expect(page1.get_by_text("Correct answer: A coffee")).to_be_visible()
            expect(page1.locator(".lesson-progress .heart")).to_have_text("4")
            page1.get_by_role("button", name="Try again").click()

        # Finish all 5 exercises of "At the café"
        page1.get_by_role("button", name="A coffee").click()
        check_and_continue(page1)

        for word in ["A", "tea", "please"]:
            page1.get_by_role("button", name=word, exact=True).click()
        check_and_continue(page1)

        for a, b in [("Latte", "Milk"), ("Acqua", "Water"), ("Zucchero", "Sugar")]:
            page1.get_by_role("button", name=a, exact=True).click()
            page1.get_by_role("button", name=b, exact=True).click()
        check_and_continue(page1)

        page1.get_by_role("button", name="favore").click()
        check_and_continue(page1)

        page1.get_by_role("textbox").fill("grazie")
        check_and_continue(page1)

        # Complete timed lesson, verify +15 lesson + 14 combo sprint = +29 XP, timed score, daily-goal progress, and unlocked skill summary
        complete_dialog = page1.get_by_role("dialog", name="Lesson complete!")
        expect(complete_dialog).to_be_visible()
        expect(complete_dialog.get_by_text("+29 XP", exact=True)).to_be_visible()
        expect(complete_dialog.get_by_text("149 total XP", exact=False)).to_be_visible()
        expect(complete_dialog.get_by_text("44 / 30 XP", exact=True)).to_be_visible()
        expect(complete_dialog.get_by_text("Sprint score:", exact=False)).to_be_visible()
        expect(complete_dialog.get_by_text("Unlocked next: Everyday essentials")).to_be_visible()
        expect(page1.get_by_text("Your progress is saved.", exact=True)).to_be_attached()
        expect(page1.get_by_role("button", name="Finish lesson", include_hidden=True)).to_have_count(0)
        key = page1.url.split("lesson/")[1]
        assert ctx1.request.post(url + "/api/sessions/" + key + "/complete", headers=ACTION).ok
        complete_dialog.get_by_role("button", name="Back to learning path").click()

        # Verify updated XP, heart count, completion, and next-skill unlock
        expect(page1.get_by_role("button", name="149 total XP", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="5 hearts" if correct_only else "4 hearts", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="7 day streak", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="At the café, completed")).to_be_visible()
        expect(page1.get_by_role("button", name="Everyday essentials, available")).to_be_visible()
        expect(page1.get_by_text("1 crown", exact=False)).to_have_count(0)

        # Verify Timed Sprint High Scores appear on Leaderboard
        page1.get_by_role("button", name="Leaderboard", exact=True).click()
        expect(page1.get_by_role("heading", name="Timed Sprint High Scores")).to_be_visible()
        page1.get_by_role("button", name="Learn", exact=True).click()

        # Refresh and confirm progress survives, plus refill hearts using 50 gems
        page1.reload(wait_until="networkidle")
        expect(page1.get_by_role("button", name="149 total XP", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="5 hearts" if correct_only else "4 hearts", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="7 day streak", exact=True)).to_be_visible()
        expect(page1.get_by_role("button", name="At the café, completed")).to_be_visible()
        expect(page1.get_by_role("button", name="Everyday essentials, available")).to_be_visible()
        if not correct_only:
            page1.get_by_role("button", name="4 hearts", exact=True).click()
            page1.get_by_role("button", name="Refill hearts (50 gems)").click()
            expect(page1.get_by_role("button", name="5 hearts", exact=True)).to_be_visible()
            expect(page1.get_by_role("button", name="200 gems", exact=True)).to_be_visible()

        # Verify Legendary Challenge mode (harder exercises, no hints, +40 XP)
        page1.get_by_role("button", name="Legendary challenge: Say hello").click()
        expect(page1.get_by_text("No hints in Legendary")).to_be_visible()
        page1.get_by_role("button", name="Good morning").click()
        check_and_continue(page1)
        page1.get_by_role("textbox").fill("See you tomorrow")
        check_and_continue(page1)
        for a, b in [("Ciao", "Hello"), ("Grazie", "Thanks"), ("Arrivederci", "Goodbye")]:
            page1.get_by_role("button", name=a, exact=True).click()
            page1.get_by_role("button", name=b, exact=True).click()
        check_and_continue(page1)
        page1.get_by_role("textbox").fill("sera")
        check_and_continue(page1)
        page1.get_by_role("textbox").fill("ciao")
        check_and_continue(page1)
        leg_dialog = page1.get_by_role("dialog", name="Legendary complete!")
        expect(leg_dialog).to_be_visible()
        expect(leg_dialog.get_by_text("+40 XP", exact=True)).to_be_visible()
        leg_dialog.get_by_role("button", name="Back to learning path").click()
        expect(page1.get_by_role("button", name="189 total XP", exact=True)).to_be_visible()
        print("PASS lesson completion retry, timed sprint XP, legendary mode, unlock, and refresh persistence", flush=True)

        # Visitor 2: fresh signed-out browser at homepage / -> Try demo (Spanish) is completely isolated
        ctx2 = browser.new_context(viewport={"width": 390, "height": 844})
        page2 = ctx2.new_page()
        page2.on("pageerror", lambda err: errors.append(str(err)))
        page2.goto(url + "/", wait_until="networkidle")
        assert page2.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page2.get_by_role("button", name="Switch to dark mode").click()
        assert page2.evaluate("document.documentElement.dataset.theme") == "dark"
        page2.locator(".language-card").filter(has_text="Español").click()
        page2.get_by_role("button", name="Try demo").click()
        expect(page2.get_by_role("heading", name="Learning path")).to_be_visible()
        assert page2.evaluate("document.documentElement.dataset.theme") == "dark"
        expect(page2.get_by_text("Spanish course", exact=True)).to_be_visible()
        expect(page2.get_by_role("button", name="120 total XP", exact=True)).to_be_visible()
        expect(page2.get_by_role("button", name="7 day streak", exact=True)).to_be_visible()
        expect(page2.get_by_role("button", name="5 hearts", exact=True)).to_be_visible()
        expect(page2.get_by_role("button", name="Greet someone, completed")).to_be_visible()
        expect(page2.get_by_role("button", name="Order in a café, completed")).to_be_visible()
        expect(page2.get_by_role("button", name="Find the station, available")).to_be_visible()
        expect(page2.get_by_role("button", name="Say thank you, locked")).to_be_visible()
        assert page2.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page2.get_by_role("button", name="Switch to light mode").click()

        # Real user isolation check
        real_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        username = "real_" + secrets.token_hex(6)
        password = secrets.token_urlsafe(22)
        try:
            res = real_ctx.request.post(
                url + "/api/auth/signup",
                headers=ACTION,
                data={
                    "username": username,
                    "password": password,
                    "course_id": 1,
                    "adult": True,
                    "accepted": True,
                },
            )
            assert res.status == 201, res.text()
            dash = real_ctx.request.get(url + "/api/dashboard").json()
            assert dash["username"] == username
            assert not dash.get("demo")
            assert dash["learner"]["xp"] == 0
            assert dash["learner"]["streak"] == 0
            assert dash["units"][0]["skills"][0]["status"] == "available"
            assert not errors, errors
            print("PASS homepage Try demo, visitor isolation, mobile layout, and real-account separation", flush=True)
        finally:
            real_ctx.request.post(url + "/api/privacy/delete", headers=ACTION)
            ctx1.request.post(url + "/api/privacy/delete", headers=ACTION)
            ctx2.request.post(url + "/api/privacy/delete", headers=ACTION)
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url")
    parser.add_argument("--correct-only", action="store_true")
    args = parser.parse_args()
    run(args.url, args.correct_only)
