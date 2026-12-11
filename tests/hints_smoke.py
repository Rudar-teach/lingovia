"""Exercise the shared hint budget using a disposable signed-in browser learner."""

import argparse
import os
import secrets
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


def run(url, wait_for_refill):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel=os.getenv("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium")
        )
        ctx = browser.new_context()
        page = ctx.new_page()
        expect.set_options(timeout=20000)

        def post(path, data=None):
            return ctx.request.post(
                url + "/api" + path, data=data, headers={"X-Lingovia-Action": "1"}
            )

        name = "hint_" + secrets.token_hex(6)
        assert post(
            "/auth/signup",
            {
                "username": name,
                "password": secrets.token_urlsafe(20),
                "course_id": 3,
                "adult": True,
                "accepted": True,
            },
        ).ok
        try:
            session = post("/lessons/301/start").json()
            page.goto(url + "/learn/#lesson/" + session["id"])
            box = page.get_by_label("Question hint")
            expect(box).to_contain_text("3 / 3 hints")
            box.get_by_role("button", name="Use a hint").click()
            expect(box).to_contain_text("2 / 3 hints")
            expect(box).to_contain_text("rule out")
            page.reload()
            expect(box).to_contain_text("2 / 3 hints")
            expect(box.get_by_role("button", name="Hint revealed")).to_be_disabled()
            path = "/hints/lesson/" + session["id"] + "/" + str(session["exercise"]["id"])
            assert post(path).json()["remaining"] == 2
            page.goto(url + "/field/?mission=cafe")
            box.get_by_role("button", name="Use a hint").click()
            expect(box).to_contain_text("1 / 3 hints")
            page.get_by_role("button", name="Un café", exact=True).click()
            box.get_by_role("button", name="Use a hint").click()
            expect(box).to_contain_text("0 / 3 hints")
            page.get_by_role("button", name="Solo, gracias", exact=True).click()
            expect(box.get_by_role("button", name="Use a hint")).to_be_disabled()
            rejected = post("/hints/journal/" + str(uuid4()) + "/0", {"term": "agua"})
            assert rejected.status == 409
            stats = ctx.request.get(url + "/api/dashboard").json()["learner"]
            assert stats["hearts"] == 5 and stats["xp"] == 0
            print(
                "PASS shared budget, actionable clues, refresh, retry, blocked fourth hint, unchanged hearts and XP",
                flush=True,
            )
            if wait_for_refill:
                expect(box.get_by_role("button", name="Use a hint")).to_be_enabled(timeout=315000)
                box.get_by_role("button", name="Use a hint").click()
                expect(box.get_by_role("button", name="Hint revealed")).to_be_visible()
                expect(box).to_contain_text("0 / 3 hints")
                print("PASS real five-minute recharge and spending the recovered hint", flush=True)
        finally:
            assert post("/privacy/delete").ok
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--wait-for-refill", action="store_true")
    args = parser.parse_args()
    run(args.url.rstrip("/"), args.wait_for_refill)
