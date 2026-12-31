"""Row 35 (issue type): the contact page opened from «أبلغ عن خطأ» shows the note types, picks one from the page, and the copied text follows the pick."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar")
    for q, want in (("/reciters/salah-al-budair/al-waqiah/", "تلاوة ناقصة أو لا تعمل"), ("/radio/cairo/", "بث إذاعة"), ("/about/", None)):
        pg = ctx.new_page(); pg.goto(base + "/contact/?page=" + q, wait_until="load"); pg.wait_for_timeout(800)
        n = pg.eval_on_selector_all(".report-types .chip", "e => e.length")
        on = pg.eval_on_selector_all('.report-types .chip[aria-pressed="true"]', "e => e.map(x => x.textContent)")
        txt = pg.inner_text(".report-box pre")
        r = {"chips": n, "on": on, "has_type": ("نوع الملاحظة" in txt)}
        if n != 6: res["_bad"].append(q + " chips")
        if want and (on != [want] or want not in txt): res["_bad"].append(q + " pick")
        if not want and r["has_type"]: res["_bad"].append(q + " type without pick")
        pg.click(".report-types .chip >> nth=5"); pg.wait_for_timeout(200)
        r["after"] = pg.inner_text(".report-box pre")
        if "اقتراح" not in r["after"]: res["_bad"].append(q + " click")
        if q == "/radio/cairo/": pg.screenshot(path=f"{out}/r35c.png")
        res[q] = r; pg.close()
    b.close()
json.dump(res, open(f"{out}/r35c.json", "w"), indent=1, ensure_ascii=False); print(res)
