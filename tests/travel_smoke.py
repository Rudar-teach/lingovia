"""Verify the travel details, lesson handoff, and Passport journal in a browser."""

import argparse
from contextlib import nullcontext
from pathlib import Path
import socket
import tempfile
from os import getenv, name

from browser_smoke import check_and_continue, server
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
        from os import getenv, name

        browser = pw.chromium.launch(
            channel=getenv("BROWSER_CHANNEL", "msedge" if name == "nt" else "chromium")
        )
        for width, reduced in [(1440, "no-preference"), (390, "reduce")]:
            context = browser.new_context(
                viewport={"width": width, "height": 900}, reduced_motion=reduced
            )
            page = context.new_page()
            expect.set_options(timeout=20000 if host else 7000)

            def post(path, data=None):
                return context.request.post(
                    url + "/api" + path, data=data, headers={"X-Lingovia-Action": "1"}
                )

            page.goto(url + "/learn/#learn")
            page.get_by_role("button", name="Try demo").click()
            try:
                expect(
                    page.get_by_role("heading", name="Learning path")
                ).to_be_visible()
                if reduced == "reduce":
                    page.get_by_role("button", name="Switch to dark mode").click()
                page.get_by_role("button", name="7 day streak").click()
                week = page.get_by_role(
                    "list", name="Activity over the last seven days"
                )
                expect(week.locator("li.practiced")).to_have_count(7)
                expect(week.locator("[aria-current=date]")).to_contain_text("Today")
                page.keyboard.press("Escape")

                illustrations = page.locator(".unit-banner-art")
                expect(illustrations).to_have_count(3)
                assert (
                    len(set(illustrations.evaluate_all("arts => arts.map(a => a.src)")))
                    == 3
                )
                page.get_by_role("button", name="Say hello, completed").click()
                expect(page.locator(".unit-lesson-art")).to_be_visible()
                expect(page.locator(".unit-lesson-art")).to_have_attribute(
                    "src", "/art/unit-cafe.webp"
                )
                page.get_by_role("button", name="Leave lesson", exact=True).click()
                page.get_by_role("dialog").get_by_role(
                    "button", name="Leave lesson"
                ).click()

                page.get_by_role("button", name="Continue learning").click()
                page.get_by_role("button", name="A coffee").click()
                check_and_continue(page)
                slot = page.get_by_label("Your translation")
                expect(slot).to_be_visible()
                height = slot.evaluate("e => e.getBoundingClientRect().height")
                for word in ["A", "tea"]:
                    page.get_by_role("button", name=word, exact=True).click()
                expect(slot.locator(".word-arrived")).to_have_count(2)
                assert slot.evaluate("e => e.getBoundingClientRect().height") == height
                animation = slot.locator(".word-arrived").last.evaluate(
                    "e => getComputedStyle(e).animationName"
                )
                assert animation == ("none" if reduced == "reduce" else "tile-arrival")
                page.get_by_role("button", name="Check answer").click()
                expect(page.locator(".retry-clue")).to_contain_text(
                    "Per favore means please"
                )
                page.get_by_role("button", name="Try again").click()
                for word in ["A", "tea", "please"]:
                    page.get_by_role("button", name=word, exact=True).click()
                check_and_continue(page)
                for source, translation in [
                    ("Latte", "Milk"),
                    ("Acqua", "Water"),
                    ("Zucchero", "Sugar"),
                ]:
                    page.get_by_role("button", name=source, exact=True).click()
                    page.get_by_role("button", name=translation, exact=True).click()
                check_and_continue(page)
                page.get_by_role("button", name="favore", exact=False).click()
                check_and_continue(page)
                page.get_by_role("textbox").fill("grazie")
                check_and_continue(page)
                ticket = page.locator(".travel-ticket")
                expect(ticket).to_contain_text("+15 XP")
                expect(ticket).to_contain_text("30 / 30 XP")
                expect(ticket).to_contain_text("Everyday essentials")
                completion = page.url
                page.reload()
                expect(ticket.locator(".unit-ticket-art")).to_have_attribute(
                    "src", "/art/unit-cafe.webp"
                )
                expect(ticket).to_contain_text("135 total XP")
                page.get_by_role("button", name="Start next lesson").click()
                expect(page.locator(".eyebrow")).to_contain_text("Everyday essentials")
                assert page.url != completion

                page.goto(url + "/field/?mission=cafe")
                passport = context.request.get(url + "/api/passport").json()
                labels = passport["labels"]
                for option in [
                    "A tea, please.",
                    "Yes, with lemon.",
                    "The bill, please.",
                ]:
                    page.get_by_role("button", name=labels[option], exact=True).click()
                stamp = page.locator(".seal-fresh")
                expect(stamp).to_be_visible()
                date = stamp.locator("time").get_attribute("datetime")
                assert date and len(date) == 10
                animation = stamp.evaluate("e => getComputedStyle(e).animationName")
                assert animation == ("none" if reduced == "reduce" else "seal-press")
                page.get_by_role(
                    "button", name=labels["Travel journal"], exact=True
                ).click()
                expect(
                    page.locator(".passport-seals .seal-fresh time")
                ).to_have_attribute("datetime", date)
                page.reload()
                expect(page.locator(".passport-seals time")).to_have_attribute(
                    "datetime", date
                )
                print(
                    f"PASS {width}px streak, art, retry, tile motion, next lesson and journal stamp persistence",
                    flush=True,
                )
            finally:
                assert post("/privacy/delete").ok
                context.close()
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url")
    run(parser.parse_args().url)
