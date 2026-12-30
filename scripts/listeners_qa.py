"""Listener count after #263: (1) the live function's answer right now, (2) home with the real answer, (3) home with a
mocked answer of 4 listeners (3 on Cairo) to prove the count still paints and is visible with the scenery loaded."""
import json, sys, urllib.request
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FN = "https://jwkqgjhvblgocgqisdsi.supabase.co/functions/v1/listeners"
res = {}
try:
    rq = urllib.request.Request(FN, data=b'{"sid":"qacheckci0000000000"}', headers={"Content-Type": "application/json"}, method="POST")
    res["live"] = json.loads(urllib.request.urlopen(rq, timeout=20).read())
except Exception as e:
    res["live"] = {"error": str(e)[:200]}
STATE = """() => { const t = document.querySelector('#stTotal'), c = document.querySelector('#stations [data-st="cairo"] .st-count') || document.querySelector('#stations .st-count');
  const v = e => e ? { hidden: e.hidden, text: e.textContent, disp: getComputedStyle(e).display, vis: getComputedStyle(e).visibility, op: getComputedStyle(e).opacity, h: Math.round(e.getBoundingClientRect().height) } : null;
  return { total: v(t), card: v(c), scenery: document.documentElement.dataset.scenery || '' }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for mode in ("real", "mock"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % "light")
        if mode == "mock":
            ctx.route(FN, lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"counts": {"cairo": 3, "riyadh": 1}, "total": 4})))
        pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(7000)
        res[mode] = pg.evaluate(STATE)
        pg.evaluate("document.querySelector('#stationsHeading').scrollIntoView({block:'start'})"); pg.wait_for_timeout(800)
        pg.screenshot(path=f"{out}/lc-{mode}.png"); ctx.close()
    b.close()
json.dump(res, open(f"{out}/lc.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False))
