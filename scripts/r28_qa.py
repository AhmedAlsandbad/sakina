"""Row 28: the opening-ayahs box on reciter x surah pages, phone light and dark, Arabic and English."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for scheme in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", color_scheme=scheme)
        for path in ("/reciters/salah-al-budair/al-waqiah/", "/en/reciters/salah-al-budair/al-waqiah/", "/reciters/mishary-rashid-alafasy/al-ikhlas/"):
            pg = ctx.new_page(); pg.goto(base + path, wait_until="load"); pg.wait_for_timeout(1200)
            if scheme == "dark": pg.evaluate("document.documentElement.dataset.theme='dark'"); pg.wait_for_timeout(300)
            el = pg.query_selector(".rs-open")
            if not el: res["_bad"].append(path + " no box"); continue
            r = el.bounding_box(); res[path + scheme] = {"w": r["width"], "h": r["height"], "font": pg.evaluate("getComputedStyle(document.querySelector('.rs-open .quran')).fontFamily"), "ow": pg.evaluate("document.documentElement.scrollWidth")}
            if res[path + scheme]["ow"] > 393: res["_bad"].append(path + " overflows")
            el.screenshot(path=f"{out}/r28-{scheme}-{path.strip('/').replace('/', '_')}.png")
            pg.close()
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/r28.json", "w"), indent=1, ensure_ascii=False); print(res)
