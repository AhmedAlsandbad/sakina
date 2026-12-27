"""Live-check follow-up (Dec 27, rows 63, 64): a reciter chosen from search in «قراءة وتفسير» opens in «استماع للقرّاء» on
his surahs and back returns to reading with the search; the reciter's surah list uses the site's own names. Plus the scene's
path, lanterns and pool by day."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for mode in ("read", "listen"):
        ctx = b.new_context(viewport={"width": 393, "height": 693}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % "dark"); pg = ctx.new_page(); key = "from-" + mode
        try:
            pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(2500)
            pg.click("#qRead" if mode == "read" else "#qListen"); pg.wait_for_timeout(1500)
            pg.fill("#ayahQ", "طاحون"); pg.wait_for_timeout(2500)
            pg.evaluate("() => { const c = document.querySelector('#recList [data-rec], #recList .rec-row, #recList button, #recList a'); if (c) c.click(); }"); pg.wait_for_timeout(2000)
            r = pg.evaluate("""() => { const names = [...document.querySelectorAll('#suraList .sura b')].map(b => b.textContent);
              return { audio: !document.getElementById('qAudio').hidden, reading: !document.getElementById('qReading').hidden, rec: !document.getElementById('qReciter').hidden, n: names.length,
                bad: names.filter(t => /الإنفطار|الإنشقاق|ّ/.test(t)), sample: [names[81], names[83], names[43]] } }""")
            pg.screenshot(path=f"{out}/{key}.png")
            if not r["audio"] or not r["rec"] or r["n"] < 100 or r["bad"]: bad(f"{key} {r}")
            pg.go_back(); pg.wait_for_timeout(1500)
            r["back"] = pg.evaluate("() => ({ q: document.getElementById('ayahQ').value, reading: !document.getElementById('qReading').hidden, audio: !document.getElementById('qAudio').hidden })")
            if r["back"]["q"] != "طاحون" or (mode == "read" and not r["back"]["reading"]) or (mode == "listen" and not r["back"]["audio"]): bad(f"{key} back {r['back']}")
            pg.screenshot(path=f"{out}/{key}-back.png")
            res[key] = r
        except Exception as e: res[key] = {"error": str(e)[:200]}; bad(key + " error")
        ctx.close()
    for t, th in (("10:10", "light"), ("11:50", "light"), ("12:23", "light"), ("21:30", "dark")):
        ctx = b.new_context(viewport={"width": 393, "height": 693}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th); pg = ctx.new_page()
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
            pg.screenshot(path=f"{out}/scene-{t.replace(':', '')}-{th}.png")
        except Exception as e: bad("scene " + t + " error")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/fix2.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
