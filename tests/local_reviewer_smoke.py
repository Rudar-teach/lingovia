"""Exercise the reviewer flow on the running local frontend and FastAPI server."""
from playwright.sync_api import expect, sync_playwright
from browser_smoke import check_and_continue

WEB = "http://localhost:8000"
API = "http://localhost:8000/api"
ACTION = {"X-Lingovia-Action": "1"}


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        for width, theme in ((1440, "light"), (390, "dark")):
            ctx = browser.new_context(viewport={"width": width, "height": 860},
                                      reduced_motion="reduce", service_workers="block")
            page = ctx.new_page()
            page.add_init_script(f"localStorage.setItem('lingovia-theme', '{theme}')")
            page.goto(WEB + "/?course=2")
            demo = "Try demo" if width == 1440 else "Try demo in English"
            page.get_by_role("button", name=demo, exact=True).click()
            expect(page.get_by_role("heading", name="Learning path")).to_be_visible()
            compass = page.get_by_role("navigation", name="Pip’s Compass")
            if width == 1440:
                expect(compass).to_be_visible()
                marker = compass.get_by_role("button").nth(1)
                marker.focus()
                page.keyboard.press("Enter")
                expect(marker).to_have_attribute("aria-current", "location")
            else:
                expect(compass).to_be_hidden()
            page.get_by_role("button", name="Continue learning").click()
            expect(page.get_by_role("heading", name="Choose the correct meaning")).to_be_visible()
            expect(page.get_by_text("Where is the subway?", exact=True)).to_be_visible()
            expect(page.get_by_role("button", name="I am looking for the train", exact=True)).to_have_count(0)
            choice = "Asking where the underground train is"
            page.locator(".choices button.choice").filter(has_not_text=choice).first.click()
            page.get_by_role("button", name="Check answer").click()
            expect(page.locator(".lesson-progress .heart")).to_have_text("4")
            page.get_by_role("button", name="Try again", exact=True).click()
            page.locator(".choices button.choice").filter(has_text=choice).click()
            check_and_continue(page)
            page.reload()
            expect(page.get_by_role("heading", name="Build the meaning in English")).to_be_visible()
            for word in choice.split():
                page.get_by_role("button", name=word, exact=True).click()
            check_and_continue(page)
            for a, b in [("Block", "Section of a street"), ("Left", "Opposite of right"),
                         ("Subway", "Underground train")]:
                page.get_by_role("button", name=a, exact=True).click()
                page.get_by_role("button", name=b, exact=True).click()
            check_and_continue(page)
            page.locator(".choices button.choice").filter(has_text="left").click()
            check_and_continue(page)
            page.get_by_role("textbox").fill("subway")
            check_and_continue(page)
            done = page.get_by_role("dialog", name="Lesson complete!")
            expect(done.get_by_text("+15 XP", exact=True)).to_be_visible()
            key = page.url.split("lesson/")[1]
            assert ctx.request.post(API + f"/sessions/{key}/complete", headers=ACTION).ok
            done.get_by_role("button", name="Back to learning path").click()
            expect(page.get_by_role("button", name="135 total XP")).to_be_visible()
            expect(page.get_by_role("button", name="Ask the price, available")).to_be_visible()
            page.reload()
            expect(page.get_by_role("button", name="135 total XP")).to_be_visible()
            for course, label in ((3, "Spanish course"), (2, "English course")):
                page.goto(WEB + f"/?course={course}")
                page.get_by_role("button", name="Try demo", exact=True).click()
                expect(page.get_by_text(label, exact=True)).to_be_visible()
            expect(page.get_by_role("button", name="135 total XP")).to_be_visible()
            expect(page.get_by_role("button", name="Ask the price, available")).to_be_visible()
            assert page.evaluate("document.documentElement.dataset.theme || 'light'") == theme
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
            print(f"PASS {width}px {theme}: demo, lesson, XP, refresh, switch and unlock", flush=True)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    run()
