"""Row 128: the home time-left line («العصر بعد ١٩ دقيقة») reads as one phrase. At his iPhone size, Paper and Night,
before each of the five prayers with short and long times left, reads each part's face, weight, size, colour and
baseline, and the gaps around the dot in the date pill. Saves a crop of the line and the pill."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
TIMES = ["03:20", "05:30", "09:40", "12:05", "14:50", "15:15", "17:20", "18:58", "20:00", "23:30"]
M = """() => { const l = document.getElementById('scNextTx'); const part = s => { const e = l && l.querySelector(s); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect();
    const g = document.createRange(); g.selectNodeContents(e); const q = g.getClientRects()[0] || r; return { t: e.textContent, f: c.fontFamily.split(',')[0], w: c.fontWeight, s: c.fontSize, c: c.color, o: c.opacity, bottom: Math.round(q.bottom * 10) / 10, x: [Math.round(r.left), Math.round(r.right)] }; };
  const d = document.getElementById('hubDate'), sp = d ? [...d.children].map(e => { const r = e.getBoundingClientRect(); return [e.className, e.textContent, Math.round(r.left), Math.round(r.right)]; }) : [];
  return { fit: l ? [l.scrollWidth, l.clientWidth, Math.round(l.getBoundingClientRect().right), innerWidth] : null, line: l && l.textContent.trim(), b: part('b'), in: part('.in'), left: part('.left'), date: sp, sw: document.documentElement.scrollWidth, vw: innerWidth }; }"""
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th, W in (("light", 393), ("dark", 393), ("light", 320), ("dark", 1280)):
        for t in TIMES:
            ctx = b.new_context(viewport={"width": W, "height": 693 if W < 1000 else 800}, device_scale_factor=2, is_mobile=W < 1000, has_touch=W < 1000, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-30T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{th}{W}-{t.replace(':', '')}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
                r = res[key] = pg.evaluate(M)
                if r["b"] and r["left"] and r["in"]:
                    if r["in"]["f"] != r["left"]["f"] or r["in"]["w"] != r["left"]["w"] or r["in"]["s"] != r["left"]["s"]: res["_bad"].append(key + " in differs from left")
                    if abs(r["in"]["bottom"] - r["left"]["bottom"]) > 1.5: res["_bad"].append(key + " baseline")
                if r["sw"] > r["vw"]: res["_bad"].append(key + " sideways")
                if r["fit"] and (r["fit"][0] > r["fit"][1] + 1 or r["fit"][2] > r["fit"][3]): res["_bad"].append(key + " line overflows")
                el = pg.query_selector("#scNextTx")
                if el and t in ("14:50", "09:40", "20:00", "18:58"): el.screenshot(path=f"{out}/r128-line-{key}.png")
                pd = pg.query_selector("#hubDate")
                if pd and t == "09:40": pd.screenshot(path=f"{out}/r128-date-{th}{W}.png")
            except Exception as e: res[key] = {"error": str(e)[:300]}; res["_bad"].append(key + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/r128.json", "w"), indent=1, ensure_ascii=False); print("ok", res["_bad"])
