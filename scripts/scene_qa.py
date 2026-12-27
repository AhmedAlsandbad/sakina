"""Home scene, rows 55 to 57 (Dec 27): renders the home sky at his iPhone size (393x693) and on desktop through the day
with a fixed clock, Paper and Night; reads the time-left line, the lit lanterns and the mosque glow."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
TIMES = ["05:50", "07:10", "10:10", "11:35", "12:10", "12:20", "12:23", "15:30", "17:30", "17:52", "18:40", "21:30"]
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h, th, ts in [(393, 693, "light", TIMES), (393, 693, "dark", ["10:10", "12:23", "21:30"]), (1280, 800, "light", ["10:10", "12:20", "21:30"]), (320, 568, "light", ["10:10"])]:
        for t in ts:
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{w}-{th}-{t.replace(':', '')}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4500)
                pg.screenshot(path=f"{out}/scene-{key}.png")
                res[key] = pg.evaluate("""() => { const sc = document.getElementById('hubScene'), l = document.getElementById('scNextTx');
                  return { line: l ? l.textContent.trim() : null, lamps: document.querySelectorAll('.sc-land .ln-lamp.on').length, adhan: sc && sc.classList.contains('adhan-now'),
                    lit: sc && sc.classList.contains('lit-win'), mosque: !!document.querySelector('.sc-land .ln-ms'), pool: !!document.querySelector('.sc-land .ln-pool'),
                    sw: document.documentElement.scrollWidth, vw: innerWidth } }""")
                if res[key]["sw"] > res[key]["vw"]: res["_bad"].append(key + " sideways scroll")
                if mobile and t == "10:10":
                    res[key]["corner"] = pg.evaluate("() => [[4,2],[10,4],[16,1],[6,8]].map(q => document.elementsFromPoint(q[0], q[1]).slice(0,4).map(e => (e.tagName + '.' + (e.getAttribute('class') || '')).slice(0, 60)))")
                    pg.screenshot(path=f"{out}/topleft-{key}.png", clip={"x": 0, "y": 0, "width": 200, "height": 160})
            except Exception as e: res[key] = {"error": str(e)[:300]}; res["_bad"].append(key + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/scene.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
