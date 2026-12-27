"""Small fixes (Dec 27, rows 63, 64, 69, 71): a reciter opened from search shows its surahs and back brings the search
back; one spelling of the surah names; the radio's antenna stays above its own card; stations without frequencies."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 693), (320, 568), (500, 800), (1280, 800)):
        for th in ("light", "dark"):
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{w}-{th}"; r = {}
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                pg.evaluate("() => { const h = document.getElementById('hero'); h.classList.add('playing'); const t = document.querySelector('#v-radio .quick-tiles, #v-radio [aria-label=\"اختصارات\"]'); (t || h).scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(800)
                r["radio"] = pg.evaluate("""() => { const h = document.getElementById('hero'), prev = h.previousElementSibling; let p = prev; while (p && (p.hidden || !p.getBoundingClientRect().height)) p = p.previousElementSibling;
                  return { gap: p ? Math.round(h.getBoundingClientRect().top - p.getBoundingClientRect().bottom) : null, prev: p ? (p.id || p.className).toString().slice(0, 40) : null, sw: document.documentElement.scrollWidth, vw: innerWidth } }""")
                if r["radio"]["gap"] is not None and r["radio"]["gap"] < 26: bad(f"{key} radio gap {r['radio']}")
                hr = pg.query_selector("#hero")
                if hr:
                    bb = hr.bounding_box(); pg.screenshot(path=f"{out}/radio-{key}.png", clip={"x": 0, "y": max(0, bb["y"] - 110), "width": w, "height": min(h, bb["height"] + 130)})
                r["names"] = pg.evaluate("() => window.SAKINA_MUSHAF ? [14, 34, 76, 78, 82, 84].map(n => SAKINA_MUSHAF.names[n - 1]) : null")
                if w == 393:
                    pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(2500)
                    try: pg.click("#qListen"); pg.wait_for_timeout(1200)
                    except Exception: pass
                    pg.fill("#ayahQ", "طاحون"); pg.wait_for_timeout(2500)
                    pg.screenshot(path=f"{out}/search-{key}.png")
                    opened = pg.evaluate("() => { const c = document.querySelector('#recList [data-rec], #recList .rec-row, #recList button, #recList a'); if (!c) return null; c.click(); return c.textContent.trim().slice(0, 40); }")
                    pg.wait_for_timeout(1800)
                    r["open"] = pg.evaluate("""() => ({ q: document.getElementById('ayahQ').value, searching: document.getElementById('v-quran').classList.contains('q-searching'), recVisible: !document.getElementById('qReciter').hidden && document.getElementById('qReciter').getBoundingClientRect().height > 0, suras: document.querySelectorAll('#suraList .sura').length, name: (document.getElementById('recName') || {}).textContent })""")
                    r["open"]["clicked"] = opened
                    pg.screenshot(path=f"{out}/opened-{key}.png")
                    if not r["open"]["recVisible"] or r["open"]["suras"] == 0 or r["open"]["searching"]: bad(f"{key} reciter from search {r['open']}")
                    pg.go_back(); pg.wait_for_timeout(1500)
                    r["back"] = pg.evaluate("() => ({ q: document.getElementById('ayahQ').value, searching: document.getElementById('v-quran').classList.contains('q-searching'), recHidden: document.getElementById('qReciter').hidden })")
                    if r["back"]["q"] != "طاحون" or not r["back"]["recHidden"]: bad(f"{key} back {r['back']}")
                    pg.screenshot(path=f"{out}/back-{key}.png")
                    pg.goto(base + "/#radio", wait_until="load"); pg.wait_for_timeout(2000)
                    r["notes"] = pg.evaluate("() => [...document.querySelectorAll('#stations .st, #stations [data-st]')].map(e => e.textContent.replace(/\\s+/g, ' ').trim().slice(0, 70)).filter(t => /أبوظبي|الشارقة/.test(t))")
                    if any(("FM" in t) or ("88" in t) for t in r["notes"]): bad(f"{key} frequency still on a card {r['notes']}")
            except Exception as e: r["error"] = str(e)[:300]; bad(key + " error " + str(e)[:100])
            res[key] = r; ctx.close()
    b.close()
json.dump(res, open(f"{out}/fix.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
