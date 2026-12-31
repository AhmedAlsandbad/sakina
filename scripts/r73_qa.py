"""Rows 73 and 83: with «المفضلة» or a filter chip on, a reciter search finds reciters outside the filter and says the
filter comes back; clearing the search brings the filter back; an empty filter shows «مسح التصفية», which clears it."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
LIST = "() => ({ n: document.querySelectorAll('#recList [data-rec]').length, note: !!document.querySelector('#recList .rec-filter-note'), clear: !!document.querySelector('#recList [data-rec-clear]'), names: [...document.querySelectorAll('#recList .item b')].slice(0,3).map(b => b.textContent) })"
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(INIT); pg = ctx.new_page(); k = str(w)
        try:
            pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3500)
            pg.evaluate("() => { const a = document.getElementById('allRecs'); if (a && !a.hidden) a.click(); }"); pg.wait_for_timeout(400)
            # favourites on, nothing saved: empty state with the clear button
            pg.evaluate("() => document.getElementById('recFavOnly').click()"); pg.wait_for_timeout(500)
            r1 = pg.evaluate(LIST)
            if not r1["clear"]: res["_bad"].append(k + " fav empty: no clear button")
            # search while favourites are on: finds the reciter, with the note
            pg.evaluate("() => { const s = document.getElementById('recSearch'); s.value = 'المنشاوي'; s.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(900)
            r2 = pg.evaluate(LIST)
            if r2["n"] < 1: res["_bad"].append(k + " search under fav found nothing")
            if not r2["note"]: res["_bad"].append(k + " no filter note")
            # clear the search: the filter is back (empty again)
            pg.evaluate("() => { const s = document.getElementById('recSearch'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(900)
            r3 = pg.evaluate(LIST)
            if not r3["clear"]: res["_bad"].append(k + " filter did not come back")
            pg.click("#recList [data-rec-clear]"); pg.wait_for_timeout(700)
            r4 = pg.evaluate(LIST); r4["fav"] = pg.evaluate("() => document.getElementById('recFavOnly').getAttribute('aria-pressed')")
            if r4["n"] < 1 or r4["fav"] != "false": res["_bad"].append(k + " clear did not reset")
            # «المصاحف الكاملة» + a search for a reciter with clips only still finds by name
            pg.evaluate("() => { const c = document.querySelector('#recFilters [data-rec-filter=full]'); if (c) c.click(); }"); pg.wait_for_timeout(500)
            pg.evaluate("() => { const s = document.getElementById('recSearch'); s.value = 'عبادة'; s.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(900)
            r5 = pg.evaluate(LIST)
            if w == 393: pg.screenshot(path=f"{out}/r73-search.png")
            res[k] = {"favEmpty": r1, "favSearch": r2, "back": r3, "cleared": r4, "fullSearch": r5}
        except Exception as e: res[k] = {"error": str(e)[:300]}; res["_bad"].append(k + " error")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/r73.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
