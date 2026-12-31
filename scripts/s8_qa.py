"""S8: on a fresh page, the first tap on «مؤقت» under a station (home radio panel) opens the timer choices in the player,
and the panel says what it will stop. Also the player's own timer pill on a fresh page."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
ST = """() => { const sh = document.getElementById('sheet'); const f = sh && sh.querySelector('.sk-panel-for'); const q = sh && sh.querySelector('.sleep-quick'), b = sh && sh.querySelector('.sk-panel-h b'); const qr = q && q.getBoundingClientRect(), br = b && b.getBoundingClientRect();
  return { open: !!(sh && !sh.hidden && sh.classList.contains('sk-sleep-open')), for: f ? f.textContent : null, item: (window.sakinaApp.info().item || {}).title || null,
    titleInside: !!(qr && br && br.right <= qr.right - 12 && br.left >= qr.left), titleR: br ? Math.round(br.right) : null, panelR: qr ? Math.round(qr.right) : null }; }"""
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        for how in ("radio", "dock"):
            ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(INIT); pg = ctx.new_page(); k = f"{w}-{how}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
                if how == "radio":
                    t = pg.query_selector('[data-tp="timer"]')
                    if not t: res["_bad"].append(k + " no timer button"); res[k] = {}; ctx.close(); continue
                    pg.evaluate("() => document.querySelector('[data-tp=\"timer\"]').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(500)
                    if not pg.evaluate("() => window.sakinaApp.info().item"):
                        pg.evaluate("() => { const s = document.querySelector('#stations .st'); if (s) s.click(); }"); pg.wait_for_timeout(2500)
                    pg.evaluate("() => document.querySelector('[data-tp=\"timer\"]').click()")
                else:
                    pg.evaluate("() => window.sakinaApp.playSurah(1)"); pg.wait_for_timeout(2000)
                    pg.evaluate("() => document.getElementById('sleepBtn').click()")
                pg.wait_for_timeout(1400)
                r = pg.evaluate(ST); res[k] = r
                if not r["open"]: res["_bad"].append(k + " timer choices not open on the first tap")
                if r["open"] and r["item"] and not r["for"]: res["_bad"].append(k + " panel does not say what it stops")
                if r["open"] and not r.get("titleInside"): res["_bad"].append(k + f" title outside the panel {r.get('titleR')} vs {r.get('panelR')}")
                if w == 393: pg.screenshot(path=f"{out}/s8-{how}.png")
            except Exception as e: res[k] = {"error": str(e)[:300]}; res["_bad"].append(k + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/s8.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
