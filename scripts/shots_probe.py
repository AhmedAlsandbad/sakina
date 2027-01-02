"""Probe: element shots at 390 in Paper and Night from a list in scripts/shots.json:
[{"url":"/","sel":"#stations","name":"st","hash":null,"js":null,"wait":1.5}]. Writes <name>-<theme>.png and shots.json metrics."""
import json, sys, pathlib, time
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], pathlib.Path(sys.argv[2]); res = {}
jobs = json.load(open("scripts/shots.json"))
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','1');localStorage.setItem('sakina:installClosed',String(Date.now()));localStorage.setItem('sakina:theme',JSON.stringify('%s'));localStorage.setItem('sakina:themeMode','\"manual\"')}catch(e){}" % theme)
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        for j in jobs:
            try:
                pg.set_viewport_size({"width": j.get("w", 390), "height": j.get("h", 844)})
                pg.goto(base + j["url"], wait_until="networkidle"); time.sleep(j.get("wait", 1.5))
                if j.get("js"): pg.evaluate(j["js"]); time.sleep(j.get("after", 1.0))
                loc = pg.locator(j["sel"]).first
                if j.get("full"): pg.screenshot(path=str(out / f"{j['name']}-{theme}.png"))
                else:
                    loc.scroll_into_view_if_needed(); time.sleep(0.6)
                    loc.screenshot(path=str(out / f"{j['name']}-{theme}.png"))
                if j.get("m"): res[f"{j['name']}-{theme}"] = pg.evaluate(j["m"])
            except Exception as e:
                res[f"{j['name']}-{theme}-err"] = str(e)[:300]
        res[f"errors-{theme}"] = errs
        ctx.close()
    b.close()
(out / "shots.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
