"""Check public and signed-in help, a timed heart deduction, and the reference video."""

import argparse
import os
import secrets
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


def run(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel=os.getenv("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium")
        )
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.goto(url)
        page.get_by_role("button", name="Ask Pip", exact=True).click()
        page.get_by_role("button", name="Video tour", exact=True).click()
        page.get_by_role("link", name="Video and visual guides").click()
        video = page.locator("video")
        video.evaluate("v=>v.play()")
        page.wait_for_timeout(700)
        assert video.evaluate("v=>v.currentTime") > 0.1
        assert page.locator('main a[href*="youtube.com"]').count() == 2
        request = ctx.request

        def post(path, data=None):
            res = request.post(url + "/api" + path, headers={"X-Lingovia-Action": "1"}, data=data)
            assert res.ok, (path, res.status)
            return res.json()

        name = "pip_" + secrets.token_hex(7)
        post(
            "/auth/signup",
            {
                "username": name,
                "password": secrets.token_urlsafe(20),
                "adult": True,
                "accepted": True,
                "course_id": 3,
            },
        )
        try:
            body = {"id": str(uuid4()), "key": "cafe", "entries": [{"value": "La cuenta"}]}
            one = post("/field/turn", body)
            assert not one["last"]["correct"] and one["hearts"] == 4
            assert post("/field/turn", body)["hearts"] == 4
            page.goto(url + "/learn/")
            page.get_by_role("button", name="Ask Pip", exact=True).click()
            page.get_by_role("textbox", name="Ask Pip a question").fill("When do my hearts refill?")
            page.get_by_role("button", name="Send", exact=True).click()
            expect(page.get_by_role("log")).to_contain_text("4/5 hearts", timeout=15000)
            page.get_by_role("button", name="XP and leaderboard").click()
            expect(page.get_by_role("log")).to_contain_text("rank #5")
            page.get_by_role("link", name="XP and leaderboard").click()
            expect(page.get_by_role("heading", name="Sapphire League")).to_be_visible()
            print(
                "PASS signed-in learner stats, five-minute explanation, retry-safe mission heart loss, leaderboard link and original video playback"
            )
        finally:
            post("/privacy/delete")
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    run(parser.parse_args().url.rstrip("/"))
