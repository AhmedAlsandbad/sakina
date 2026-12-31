"""Row 76: the bedtime wird. A paused wird resumes only in the reciter now chosen; another reciter starts it again in
that voice; resuming applies the timer now chosen; a timer chosen while it plays applies at once."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
INFO = "() => { const i = window.sakinaApp.info(); return { key: i.item && i.item.key, wr: i.item && i.item.wr, sub: i.item && i.item.sub, playing: i.playing, sleep: document.getElementById('sleepSel').value }; }"
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(INIT); pg = ctx.new_page(); k = str(w)
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
            ids = pg.evaluate("() => [...document.querySelectorAll('#sleepReader option')].map(o => o.value)")
            step = lambda js: (pg.evaluate(js), pg.wait_for_timeout(1500), pg.evaluate(INFO))[2]
            a = step(f"() => {{ const r = document.getElementById('sleepReader'); r.value = '{ids[0]}'; document.getElementById('sleepTimer').value = '0'; document.getElementById('sleepPlay').click(); }}")
            if a["wr"] != ids[0]: res["_bad"].append(k + f" first wird in {a['wr']}")
            pg.evaluate("() => window.sakinaApp.pause()"); pg.wait_for_timeout(500)
            c = step(f"() => {{ const r = document.getElementById('sleepReader'); r.value = '{ids[1]}'; document.getElementById('sleepPlay').click(); }}")
            if c["wr"] != ids[1]: res["_bad"].append(k + f" new reciter ignored: {c['wr']}")
            pg.evaluate("() => window.sakinaApp.pause()"); pg.wait_for_timeout(500)
            d = step("() => { document.getElementById('sleepTimer').value = '15'; document.getElementById('sleepPlay').click(); }")
            if d["sleep"] != "15": res["_bad"].append(k + f" timer on resume {d['sleep']}")
            if d["wr"] != ids[1]: res["_bad"].append(k + " resume changed the reciter")
            e = step("() => { const t = document.getElementById('sleepTimer'); t.value = '30'; t.dispatchEvent(new Event('change', { bubbles: true })); }")
            res[k] = {"ids": ids[:2], "first": a, "newReciter": c, "resume": d, "timerWhilePlaying": e}
            if e["sleep"] != "30" and e["playing"]: res["_bad"].append(k + f" timer while playing {e['sleep']}")
        except Exception as ex: res[k] = {"error": str(ex)[:300]}; res["_bad"].append(k + " error")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/r76.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
