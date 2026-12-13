from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="msedge")
 c=b.new_context(service_workers="block")
 p=c.new_page()
 p.goto("http://localhost:8000/?course=2")
 top=p.get_by_role("button",name="Try demo",exact=True)
 p.route("**/api/auth/demo",lambda r:r.abort())
 top.click()
 expect(top).to_be_enabled()
 expect(p.get_by_role("alert").filter(has_text="fetch")).to_be_visible()
 p.unroute("**/api/auth/demo")
 p.evaluate("""() => {
   const original = window.fetch;
   window.fetch = (url, options) => typeof url === 'string' && url.endsWith('/auth/demo')
     ? new Promise((resolve, reject) => { window.releaseDemo = () => original(url, options).then(resolve, reject) })
     : original(url, options);
 }""")
 top.click()
 expect(p.get_by_role("button",name="Opening demo…")).to_be_visible()
 p.get_by_role("button",name="Spanish",exact=False).first.click()
 expect(top).to_be_enabled()
 with p.expect_response(lambda r: r.url.endswith("/api/auth/demo")):
  p.evaluate("window.releaseDemo()")
 assert "/learn/" not in p.url
 p.reload()
 top.click()
 expect(p.get_by_role("heading",name="Learning path")).to_be_visible()
 p.go_back()
 expect(top).to_be_enabled()
 print("PASS opening failure, cancellation, stale response and Back")
 for width in (1440,390):
  for theme in ("light","dark"):
   cc=b.new_context(viewport=dict(width=width,height=850), reduced_motion="reduce")
   pp=cc.new_page()
   pp.add_init_script(f"localStorage.setItem('lingovia-theme','{theme}')")
   pp.goto("http://localhost:8000/learn/")
   pp.get_by_role("button",name="Try demo",exact=True).click()
   expect(pp.get_by_role("heading",name="Learning path")).to_be_visible()
   for path in ('/','/learn/','/guides/','/field/'):
    pp.goto("http://localhost:8000"+path)
    expect(pp.locator("html")).to_have_attribute("data-theme","dark") if theme=="dark" else None
    assert pp.locator(".ambient-background").count()==1
    assert pp.locator(".ambient-background").evaluate("e=>getComputedStyle(e,'::before').animationName")=="none"
   pp.goto("http://localhost:8000/learn/")
   expect(pp.get_by_role("heading",name="Learning path")).to_be_visible()
   assert pp.evaluate("document.documentElement.scrollWidth === innerWidth")
   assert pp.evaluate("""() => [...document.querySelectorAll('.station')].every(s => {
     const badge=s.querySelector('.crown-pill');
     if(!badge) return true;
     const b=badge.getBoundingClientRect();
     return [...s.querySelectorAll('.station-actions button')].every(el => {
       const a=el.getBoundingClientRect();
       return a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top;
     });
   })""")
   pp.get_by_role("button",name="Continue learning").click()
   expect(pp.locator(".lesson-meter")).to_be_visible()
   assert pp.evaluate("document.documentElement.scrollWidth === innerWidth")
   print(f"PASS {width} {theme} shared theme, layout, badge and lesson bar")
   cc.close()
 b.close()
