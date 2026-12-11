"""Browser checks for field missions, the travel journal and offline sync."""

import argparse
import os
import secrets
import socket
import tempfile
from contextlib import nullcontext
from pathlib import Path

from browser_smoke import server
from playwright.sync_api import expect, sync_playwright


def run(target=None):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = target.rstrip("/") if target else f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel=os.getenv("BROWSER_CHANNEL", "msedge" if os.name == "nt" else "chromium"),
            args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
        )
        ctx = browser.new_context(
            viewport={"width": 390, "height": 844}, permissions=["microphone"]
        )
        p = ctx.new_page()
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        expect.set_options(timeout=20000)
        with nullcontext() if target else server(port, Path(folder) / "field.sqlite3"):
            username = "guide_" + secrets.token_hex(7)
            action = {"X-Lingovia-Action": "1"}
            req = ctx.request
            res = req.post(
                url + "/api/auth/signup",
                headers=action,
                data={
                    "username": username,
                    "password": secrets.token_urlsafe(24),
                    "adult": True,
                    "accepted": True,
                    "course_id": 3,
                },
            )
            assert res.status == 201, res.status
            try:
                p.goto(url)
                p.get_by_role("link", name="Explore Passport adventures").click()
                expect(p.get_by_role("heading", name="Passport adventures")).to_be_visible()
                p.get_by_role("button", name="Order at the café").click()
                p.get_by_role("button", name="La cuenta", exact=True).click()
                expect(p.get_by_role("status")).to_contain_text("Try again")
                p.get_by_role("button", name="Un té", exact=True).click()
                expect(p.get_by_text("Barista: ¿Con limón? Accept the lemon.")).to_be_visible()
                p.get_by_role("button", name="Sí, por favor").click()
                p.get_by_role("button", name="La cuenta, por favor").click()
                expect(p.get_by_role("heading", name="Passport stamped")).to_be_visible()
                p.get_by_role("button", name="Back to field guide").click()
                p.get_by_role("button", name="Neighborhood", exact=True).click()
                p.get_by_role("button", name="☕ Café", exact=True).click()
                p.get_by_role("button", name="☆ La cuenta · The bill").click()
                expect(p.get_by_role("button", name="★ La cuenta · The bill")).to_be_visible()
                for arrow in ["→", "↓", "↓", "→"]:
                    p.get_by_role("button", name="Move " + arrow).click()
                expect(p.get_by_text("Found all three!")).to_be_visible()
                p.get_by_role("button", name="Travel journal", exact=True).click()
                expect(p.get_by_role("heading", name="Skills passport")).to_be_visible()
                expect(
                    p.get_by_role("button", name="Replay mistakes and guesses (1)")
                ).to_be_enabled()
                p.get_by_role("button", name="Get challenge link").click()
                link = p.get_by_label("Private challenge link").input_value()
                assert username not in link
                p.goto(link)
                expect(
                    p.get_by_role("heading", name="A friend’s market challenge", exact=False)
                ).to_be_visible()
                p.get_by_role("button", name="All activities").click()
                p.get_by_role("button", name="Language lab", exact=True).click()
                p.get_by_role("button", name="Record my reading").click()
                expect(p.get_by_role("button", name="Stop recording")).to_be_visible()
                p.wait_for_timeout(500)
                p.get_by_role("button", name="Stop recording").click()
                expect(p.get_by_label("Your recording")).to_be_visible()
                p.get_by_role("button", name="Discard recording").click()
                p.get_by_role("button", name="Replay stroke order").click()
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                print(
                    "PASS café branch, correction, saved stamp, unlocked map, pinned phrase, spatial walk, private link, microphone and mobile layout",
                    flush=True,
                )
                p.goto(url + "/field/?mission=sound")
                p.get_by_role("button", name="Customer").click()
                p.get_by_role("button", name="Show transcript").click()
                expect(p.get_by_role("button", name="agua,", exact=True)).to_be_visible()
                p.goto(url + "/pack/index.html")
                p.get_by_role("button", name="Download pack").click()
                expect(p.get_by_role("status")).to_contain_text("Downloaded")
                ctx.set_offline(True)
                p.reload(wait_until="domcontentloaded")
                for word in ["agua", "pan", "leche", "té", "sal"]:
                    p.get_by_role("button", name=word, exact=True).click()
                expect(p.get_by_role("heading", name="Market trip complete")).to_be_visible()
                ctx.set_offline(False)
                expect(p.get_by_role("status")).to_contain_text("synced")
                journal = req.get(url + "/api/field/journal").json()
                assert [r["scene"] for r in journal["runs"]] == ["cafe", "shelf"]
                assert not errors, errors
                print(
                    "PASS recorded audio, transcript, offline reload, five offline answers and verified sync",
                    flush=True,
                )
            finally:
                ctx.set_offline(False)
                assert req.post(url + "/api/privacy/delete", headers=action).ok
                browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url")
    run(parser.parse_args().url)
