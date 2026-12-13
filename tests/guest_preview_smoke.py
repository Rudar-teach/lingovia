"""Check the single-level guest experience against local or staged Lingovia."""
import argparse
import re
import secrets
import subprocess

from playwright.sync_api import expect, sync_playwright

from browser_smoke import check_and_continue

ACTION = {"X-Lingovia-Action": "1"}


def run(site, api, protected):
    token = None
    if protected:
        result = subprocess.run(
            ["vercel.cmd", "curl", "/learn", "--deployment", site, "--",
             "-s", "-H", "x-vercel-set-bypass-cookie: true", "-c", "-", "-o", "NUL"],
            check=True, capture_output=True, text=True,
        )
        token = next(line.split("\t")[-1] for line in result.stdout.splitlines() if "_vercel_jwt" in line)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        for width, theme in ((1440, "light"), (390, "dark")):
            ctx = browser.new_context(
                viewport={"width": width, "height": 850}, service_workers="block",
                reduced_motion="reduce",
            )
            if token:
                ctx.add_cookies([{"name": "_vercel_jwt", "value": token, "url": site}])
            page = ctx.new_page()
            page.add_init_script(f"localStorage.setItem('lingovia-theme', '{theme}')")
            page.goto(site + "/")
            page.get_by_role("button", name=re.compile(r"^Try (browser )?demo$")).click()
            expect(page.get_by_role("heading", name="Choose your language")).to_be_visible()
            page.get_by_role("radio", name="Italian", exact=True).check()
            page.get_by_role("button", name="Continue", exact=True).click()
            expect(page.get_by_role("heading", name="At the café")).to_be_visible()
            expect(page.get_by_role("heading", name="Learning path")).to_have_count(0)
            assert page.locator("img[src$='guest-globe.webp']").evaluate("e => e.naturalWidth > 0")
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
            for path in ("passport", "field/journal"):
                assert ctx.request.get(api + "/" + path).status == 403
            for path, body in (("lessons/4/start", {}), ("lessons/3/start", {"mode": "timed"}),
                               ("auth/demo", {"course_id": 99})):
                assert ctx.request.post(api + "/" + path, data=body, headers=ACTION).status in (400, 403)
            page.goto(site + "/learn/#profile")
            expect(page.get_by_role("button", name="Start demo lesson")).to_be_visible()
            expect(page.get_by_role("heading", name="Learning path")).to_have_count(0)
            page.goto(site + "/guides/")
            expect(page.get_by_text("Log in or sign up to watch the Lingovia guides.")).to_be_visible()
            expect(page.locator("video")).to_have_count(0)
            page.goto(site + "/learn/#learn")
            page.get_by_role("button", name="Start demo lesson").click()
            expect(page.get_by_role("heading", name="Choose the correct meaning")).to_be_visible()
            assert ctx.request.post(api + "/auth/demo", data={"course_id": 2}, headers=ACTION).status == 409
            page.locator(".choices button.choice").filter(has_text="A coffee").click()
            check_and_continue(page)
            page.reload()
            for word in ("A", "tea", "please"):
                page.get_by_role("button", name=word, exact=True).click()
            check_and_continue(page)
            for word, translation in (("Latte", "Milk"), ("Acqua", "Water"), ("Zucchero", "Sugar")):
                page.get_by_role("button", name=word, exact=True).click()
                page.get_by_role("button", name=translation, exact=True).click()
            check_and_continue(page)
            page.locator(".choices button.choice").filter(has_text="favore").click()
            check_and_continue(page)
            page.get_by_role("textbox").fill("grazie")
            check_and_continue(page)
            page.get_by_role("button", name="Continue to sign up or log in").click()
            expect(page.get_by_role("heading", name="Demo complete!")).to_be_visible()
            assert ctx.request.post(api + "/lessons/3/start", headers=ACTION).status == 409
            page.get_by_role("button", name="Sign up", exact=True).click()
            expect(page.get_by_role("dialog", name="Create your account")).to_be_visible()

            if api.startswith("http://localhost"):
                signup = ctx.request.post(
                    api + "/auth/signup",
                    data={"username": "review_" + secrets.token_hex(4),
                          "password": secrets.token_urlsafe(24), "course_id": 1,
                          "adult": True, "accepted": True},
                    headers=ACTION,
                )
                assert signup.status == 201
                page.goto(site + "/learn/#learn")
                page.reload()
                expect(page.get_by_role("heading", name="Learning path")).to_be_visible()
                page.goto(site + "/guides/")
                expect(page.locator("video").first).to_be_visible()
            print(f"PASS {width}px {theme}, one lesson and direct-link restrictions", flush=True)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", default="http://localhost:3000")
    parser.add_argument("--api", default="http://localhost:8000/api")
    parser.add_argument("--protected", action="store_true")
    args = parser.parse_args()
    run(args.site, args.api, args.protected)
