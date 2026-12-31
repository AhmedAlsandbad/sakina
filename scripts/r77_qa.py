"""Row 77: with the page left open across midnight, the home Hijri date and Ramadan countdown, and the adhkar tab's
season card (date, fasting line, countdown) move to the new day; an open «اقرأ المزيد» stays open. Fake clock."""
import json, sys, datetime
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
START = datetime.datetime(2027, 1, 20, 19, 58, 30, tzinfo=datetime.timezone.utc)  # 23:58:30 in Dubai
HOME = "() => ({ date: (document.getElementById('hubDate') || {}).textContent || '', title: (document.getElementById('ramadanHomeTitle') || {}).textContent || '' })"
ADH = "() => { const c = document.getElementById('seasonCard'); return c ? { date: (c.querySelector('.sc-date') || {}).textContent || '', cd: (c.querySelector('.cd-n') || {}).textContent || '', open: [...c.querySelectorAll('details')].map(d => d.open), text: c.textContent.slice(0, 300) } : null; }"
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        for where in ("home", "adhkar"):
            ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(INIT); pg = ctx.new_page(); k = f"{w}-{where}"
            try:
                pg.clock.install(time=START)
                pg.goto(base + ("/" if where == "home" else "/#adhkar"), wait_until="load"); pg.clock.run_for(4000); pg.wait_for_timeout(800)
                if where == "home":
                    a = pg.evaluate(HOME); pg.clock.run_for(150000); pg.wait_for_timeout(500); z = pg.evaluate(HOME)
                    if not a["title"] or a["title"] == z["title"]: res["_bad"].append(k + " countdown did not move")
                    if not a["date"] or a["date"] == z["date"]: res["_bad"].append(k + " date did not move")
                else:
                    pg.evaluate("() => { const d = document.querySelector('#seasonCard details'); if (d) d.open = true; }")
                    a = pg.evaluate(ADH); pg.clock.run_for(150000); pg.wait_for_timeout(500); z = pg.evaluate(ADH)
                    if not a or not z: res["_bad"].append(k + " no season card")
                    else:
                        if a["date"] == z["date"]: res["_bad"].append(k + " season date did not move")
                        if a["cd"] and a["cd"] == z["cd"]: res["_bad"].append(k + " season countdown did not move")
                        if a["open"][:1] == [True] and z["open"][:1] != [True]: res["_bad"].append(k + " «اقرأ المزيد» closed")
                res[k] = {"before": a, "after": z}
                if w == 393: pg.screenshot(path=f"{out}/r77-{where}.png")
            except Exception as e: res[k] = {"error": str(e)[:300]}; res["_bad"].append(k + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/r77.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
