"""Row 36: --dock-h (the space kept above the bottom bar) on the app and an article page, phone and desktop."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 800, has_touch=w < 800, locale="ar")
        for path in ("/", "/#quran", "/#adhkar", "/surahs/al-waqiah/"):
            pg = ctx.new_page(); pg.goto(base + path, wait_until="load"); pg.wait_for_timeout(2500)
            g = lambda: pg.evaluate("[getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim(), getComputedStyle(document.body).paddingBottom, (document.querySelector('#dock,.seo-dock')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height]")
            v = {"load": g()}
            pg.evaluate("scrollTo(0, 2000)"); pg.wait_for_timeout(800); v["scrolled"] = g()
            t = pg.query_selector("#dockToggle")
            if t and t.is_visible(): t.click(); pg.wait_for_timeout(800); v["toggled"] = g(); t.click(); pg.wait_for_timeout(800); v["back"] = g()
            res[f"{w} {path}"] = v; pg.close()
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/dock.json", "w"), indent=1); print(res)
