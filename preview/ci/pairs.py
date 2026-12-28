"""Before and after of the site's own pages, for the compare view."""
import sys; from playwright.sync_api import sync_playwright
B, O = sys.argv[1:3]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for th, t in [("light", 570), ("dark", 1230)]:
        for k in ("before", "after"):
            c = b.new_context(viewport={"width": 440, "height": 763}, device_scale_factor=2, has_touch=True, locale="ar", timezone_id="Asia/Dubai"); c.add_init_script("try{localStorage.setItem('sakina:tipsSeen','1')}catch(e){}"); p = c.new_page()
            if k == "before": p.route("**/world.*", lambda r: r.abort())
            for n, s in [("home", "#stationsHeading"), ("reciters", ""), ("khatma", ""), ("quiz", "")]:
                p.goto(f"{B}/preview/site/{n}.html?t={t}&theme={th}"); p.wait_for_timeout(2600)
                if s: p.evaluate("s=>scrollTo({top:document.querySelector(s).getBoundingClientRect().top+scrollY-24,behavior:'instant'})", s); p.add_style_tag(content="header.top{visibility:hidden!important}"); p.wait_for_timeout(1200)
                p.screenshot(path=f"{O}/{k}-{'radio' if n == 'home' else n}-{th}.jpg", type="jpeg", quality=80)
            c.close()
    b.close()
