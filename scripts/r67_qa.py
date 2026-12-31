"""Row 67: the seven new reciter pages open, list 114 surahs, and «شغّل من الفاتحة» starts that reciter's own file."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SLUGS = ["muhammad-patel", "sadaqat-ali", "ahmed-kasab", "abdulmunim-abdulmubdi", "hamad-sinan", "aziz-alili", "asim-abdulaleem"]
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar")
    for s in SLUGS:
        for pre in ("", "en/"):
            pg = ctx.new_page(); k = pre + s
            try:
                reqs = []
                r = pg.goto(f"{base}/{pre}reciters/{s}/", wait_until="load"); pg.wait_for_timeout(800)
                info = pg.evaluate("() => ({ h1: (document.querySelector('h1') || {}).textContent, n: document.querySelectorAll('.rec-surahs button:not([disabled])').length, server: (document.querySelector('.rec-all') || {dataset:{}}).dataset.server })")
                info["status"] = r.status if r else None
                if pre == "":
                    reqs = []; pg.on("request", lambda q: reqs.append(q.url) if ".mp3" in q.url else None)
                    pg.click('.rec-surahs [data-n="1"]'); pg.wait_for_timeout(1500)
                    info["src"] = reqs[0] if reqs else None; info["now"] = pg.evaluate("() => (document.querySelector('.rec-now') || {}).textContent")
                    if not info.get("src") or not info["src"].startswith(info["server"] or "x"): res["_bad"].append(k + f" play-all src {info.get('src')}")
                    if pre == "" and s == "sadaqat-ali": pg.screenshot(path=f"{out}/r67-{s}.png", full_page=False)
                if info["status"] != 200: res["_bad"].append(k + f" status {info['status']}")
                if pre == "" and info["n"] != 114: res["_bad"].append(k + f" {info['n']} surahs")
                res[k] = info
            except Exception as e: res[k] = {"error": str(e)[:200]}; res["_bad"].append(k + " error")
            pg.close()
    b.close()
json.dump(res, open(f"{out}/r67.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
