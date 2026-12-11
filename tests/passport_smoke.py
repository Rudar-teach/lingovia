"""Exercise the post-authentication Passport in a real browser and delete the test account."""

import argparse
import os
from contextlib import nullcontext
from pathlib import Path
import secrets
import socket
import tempfile
from uuid import uuid4

from browser_smoke import server
from playwright.sync_api import expect, sync_playwright


def run(host=None):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = host.rstrip("/") if host else f"http://127.0.0.1:{port}"
    with (
        tempfile.TemporaryDirectory() as folder,
        nullcontext() if host else server(port, Path(folder) / "demo.db"),
        sync_playwright() as pw,
    ):
        browser = pw.chromium.launch(channel=os.getenv("BROWSER_CHANNEL", "msedge"))
        context = browser.new_context(viewport={"width": 390, "height": 844})
        page = context.new_page()
        expect.set_options(timeout=30000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        user = "trip_" + secrets.token_hex(6)
        password = secrets.token_urlsafe(24)

        def post(path, data=None):
            return context.request.post(
                url + "/api" + path, data=data, headers={"X-Lingovia-Action": "1"}
            )

        try:
            page.goto(url + "/?auth=login")
            expect(page.get_by_role("dialog")).to_be_visible()
            expect(page.locator(".field-invite")).to_have_count(0)
            assert context.request.get(url + "/api/passport").status == 401
            page.goto(url + "/field/?mission=cafe")
            expect(page.get_by_role("dialog")).to_be_visible()
            page.goto(url + "/?auth=signup&course=7")
            page.get_by_label("Username", exact=True).fill(user)
            page.locator('input[autocomplete="new-password"]').fill(password)
            page.get_by_role("checkbox").check()
            page.get_by_role("button", name="Create account", exact=True).click()
            expect(page.locator(".field")).to_have_attribute("lang", "ja")
            for cid, locale in [
                (7, "ja"),
                (2, "en-US"),
                (1, "it"),
                (3, "es"),
                (4, "fr"),
                (5, "en-GB"),
                (6, "ko"),
            ]:
                assert post(f"/courses/{cid}/select").ok
                page.goto(url + "/field/")
                expect(page.locator(".field")).to_have_attribute("lang", locale)
                data = context.request.get(url + "/api/passport").json()
                t = data["labels"]
                expect(page.get_by_role("heading", level=1)).to_have_text(
                    t["Passport adventures"]
                )
                expect(page.locator(".mission-grid button")).to_have_count(19)
                if cid not in (2, 7):
                    continue
                assert (
                    post(
                        "/field/turn",
                        {"id": str(uuid4()), "key": "p3-cafe", "entries": []},
                    ).status
                    == 409
                )
                for tab, heading in [
                    ("Neighborhood", "Scavenger walk"),
                    ("Language lab", "Voice postcard"),
                    ("Travel journal", "Skills passport"),
                ]:
                    page.get_by_role("button", name=t[tab], exact=True).click()
                    expect(
                        page.get_by_role("heading", name=t[heading], exact=True)
                    ).to_be_visible()
                assert context.request.get(
                    url + f"/audio/passport/{cid}/postcard.wav"
                ).ok
                page.goto(url + "/pack/index.html")
                expect(page.get_by_role("heading", level=1)).to_have_text(
                    t["Market pack"]
                )
                page.get_by_role("button", name=t["Water"], exact=True).click()
                expect(page.locator("#question")).to_contain_text("2 / 5")
                page.goto(url + "/field/?mission=cafe")
                expect(page.locator(".field-prompt")).to_have_text(
                    t["Choose a drink to order."]
                )
                page.get_by_role("button", name=t["Use a hint"], exact=True).click()
                expect(page.locator(".field-panel")).to_contain_text(t["Rule out"])
                for answer in (
                    "A tea, please.",
                    "Yes, with lemon.",
                    "The bill, please.",
                ):
                    page.get_by_role("button", name=t[answer], exact=True).click()
                expect(
                    page.get_by_role("heading", name=t["Passport stamped"])
                ).to_be_visible()
                page.reload()
                journal = context.request.get(
                    url + f"/api/field/journal?course={cid}"
                ).json()
                assert {r["scene"] for r in journal["runs"]} == {f"p{cid}-cafe"}
            assert post("/auth/logout").ok
            page.goto(url + "/?auth=login")
            page.get_by_label("Username", exact=True).fill(user)
            page.locator('input[autocomplete="current-password"]').fill(password)
            page.get_by_role("dialog").get_by_role(
                "button", name="Log in", exact=True
            ).click()
            expect(page.locator(".field")).to_have_attribute("lang", "ko")
            assert not errors, errors
            print(
                "PASS guest gate, signup/login redirect, seven course catalogs, Japanese and English mission completion, hints, stamps, journal isolation, lab, audio and market practice."
            )
        finally:
            if (
                context.request.get(url + "/api/dashboard").json().get("username")
                == user
            ):
                assert post("/privacy/delete").ok
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url")
    run(parser.parse_args().url)
