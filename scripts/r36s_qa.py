"""Row 36 (scroll memory): a section you already opened comes back where you left it; a new one starts at the top."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar")
    pg = ctx.new_page(); pg.goto(base + "/#adhkar", wait_until="load"); pg.wait_for_timeout(2000)
    pg.evaluate("scrollTo(0, 900)"); pg.wait_for_timeout(400); res["adhkar_before"] = pg.evaluate("scrollY")
    pg.evaluate("location.hash = '#quran'"); pg.wait_for_timeout(1500); res["quran_first"] = pg.evaluate("scrollY")
    pg.evaluate("location.hash = '#adhkar'"); pg.wait_for_timeout(1200); res["adhkar_back"] = pg.evaluate("scrollY")
    pg.evaluate("location.hash = '#prayer'"); pg.wait_for_timeout(1500); res["prayer_first"] = pg.evaluate("scrollY")
    if res["quran_first"] > 2 or res["prayer_first"] > 2: res["_bad"].append("new section not at top")
    if abs(res["adhkar_back"] - res["adhkar_before"]) > 4: res["_bad"].append("adhkar not restored")
    b.close()
json.dump(res, open(f"{out}/r36s.json", "w"), indent=1); print(res)
