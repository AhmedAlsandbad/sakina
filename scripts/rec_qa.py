"""Reciter pages (row 15, Dec 27): the in-app reciter page (opened from a shelf card's arrow) and the reciter's own web
page (/reciters/<slug>/), at 320, 390 and desktop, Paper and Night; plus the mini player with the moving bars and the
timer line in the full player (none without a timer, time left with one)."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
ITEM = {"kind": "file", "key": "q:qa:1", "title": "سورة الفاتحة", "sub": "محمود خليل الحصري", "eyebrow": "حفص عن عاصم", "url": "https://server13.mp3quran.net/husr/001.mp3"}
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((320, 640), (390, 844), (1280, 800)):
        for th in ("light", "dark"):
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{w}-{th}"
            try:
                pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
                try: pg.click("#qListen"); pg.wait_for_timeout(2000)
                except Exception: pass
                pg.evaluate("() => { const b = document.querySelector('#greatsShelf .rec-open, #v-quran .rec-open'); if (b) b.click(); }"); pg.wait_for_timeout(2500)
                pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(500)
                pg.screenshot(path=f"{out}/rec-app-{key}.png")
                pg.evaluate("() => { const l = document.getElementById('suraList'); if (l) l.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(500)
                pg.screenshot(path=f"{out}/rec-app-list-{key}.png")
                res[key + "-app"] = pg.evaluate("() => ({ name: (document.querySelector('#recName, .rec-head h3, #recTitle') || {}).textContent, rows: document.querySelectorAll('#suraList .sura').length, sw: document.documentElement.scrollWidth, vw: innerWidth })")
            except Exception as e: res[key + "-app"] = {"error": str(e)[:200]}
            try:
                pg.goto(base + "/reciters/mahmoud-khalil-al-husary/", wait_until="load"); pg.wait_for_timeout(2500)
                pg.screenshot(path=f"{out}/rec-web-{key}.png")
                res[key + "-web"] = pg.evaluate("() => ({ h1: (document.querySelector('h1') || {}).textContent, sw: document.documentElement.scrollWidth, vw: innerWidth })")
            except Exception as e: res[key + "-web"] = {"error": str(e)[:200]}
            if w == 390:
                try:
                    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                    pg.evaluate("it => window.sakinaApp && sakinaApp.playItems([it], 0)", ITEM); pg.wait_for_timeout(2500)
                    d = pg.query_selector("#dock")
                    if d: d.screenshot(path=f"{out}/mini-{key}.png")
                    pg.evaluate("() => window.sakinaApp && sakinaApp.openSheet && sakinaApp.openSheet()"); pg.wait_for_timeout(1500)
                    res[key + "-timer-off"] = pg.evaluate("() => (document.querySelector('#sheet .sleep-for') || {}).textContent")
                    pg.evaluate("() => { const s = document.getElementById('sleepSel'); if (s) { s.value = '15'; s.dispatchEvent(new Event('change', { bubbles: true })); } }"); pg.wait_for_timeout(1500)
                    res[key + "-timer-on"] = pg.evaluate("() => (document.querySelector('#sheet .sleep-for') || {}).textContent")
                except Exception as e: res[key + "-timer"] = {"error": str(e)[:200]}
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/rec.json", "w"), indent=1, ensure_ascii=False)
print("ok")
