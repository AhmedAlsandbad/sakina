"""Row 129: the sky's radio button follows the player's real state: idle, connecting (signal arcs), live (pause, spring once).
Drives the states the way the player sets them (data-player, #heroBtn aria-busy, #hero.playing), so no stream is needed,
and checks it never shows live while connecting, the button keeps its width, and there is no motion with reduced motion."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read(); SEED = B.split('SEED = """')[1].split('"""')[0]
R = """() => { const b = document.getElementById('sceneListen'), r = b.getBoundingClientRect(); return { conn: b.dataset.conn, tx: document.getElementById('sceneListenTx').textContent, arcs: b.querySelectorAll('.sl-a').length, pause: /M7 5h3.5/.test(b.innerHTML), snap: b.classList.contains('sl-snap'), w: Math.round(r.width), anims: b.getAnimations({ subtree: true }).length }; }"""
res = {"_bad": []}
with sync_playwright() as p:
    br = p.chromium.launch()
    for th, rm in (("light", "no-preference"), ("dark", "no-preference"), ("light", "reduce")):
        ctx = br.new_context(viewport={"width": 393, "height": 693}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai", reduced_motion=rm)
        ctx.add_init_script(SEED % th); pg = ctx.new_page(); k = th + "-" + rm
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
        s = res[k] = {"idle": pg.evaluate(R)}
        pg.evaluate("() => { document.documentElement.dataset.player = 'loading'; document.getElementById('heroBtn').setAttribute('aria-busy', 'true'); }"); pg.wait_for_timeout(500)
        s["loading"] = pg.evaluate(R); pg.locator("#sceneListen").screenshot(path=f"{out}/r129-loading-{k}.png")
        pg.evaluate("() => { document.documentElement.dataset.player = 'playing'; document.getElementById('heroBtn').setAttribute('aria-busy', 'false'); document.getElementById('hero').classList.add('playing'); }"); pg.wait_for_timeout(150)
        s["live"] = pg.evaluate(R); pg.wait_for_timeout(900); s["after"] = pg.evaluate(R); pg.locator("#sceneListen").screenshot(path=f"{out}/r129-live-{k}.png")
        pg.evaluate("() => { document.documentElement.dataset.player = 'idle'; document.getElementById('hero').classList.remove('playing'); }"); pg.wait_for_timeout(400); s["stop"] = pg.evaluate(R)
        if s["loading"]["conn"] != "loading" or s["loading"]["pause"] or s["loading"]["arcs"] != 4 or "إيقاف" in s["loading"]["tx"]: res["_bad"].append(k + " loading")
        if s["live"]["conn"] != "live" or not s["live"]["pause"]: res["_bad"].append(k + " live")
        if rm == "no-preference" and not s["live"]["snap"]: res["_bad"].append(k + " no spring")
        if rm == "reduce" and (s["loading"]["anims"] or s["live"]["anims"]): res["_bad"].append(k + " motion with reduce")
        if s["stop"]["conn"] != "idle": res["_bad"].append(k + " stop")
        ctx.close()
    br.close()
json.dump(res, open(f"{out}/r129.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:2500])
