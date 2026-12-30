"""Row 130: in the app, every way to the mushaf opens the main reader (not the old Madani reader in a dialog), on the
page whose art holds the ayah, with the ayah lit. Home search by number (87:14, 2:255) and by surah name, «المصحف» on an
ayah, the khatma's page jump, and a plain /mushaf/ link. 393 and 1440 wide."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:mushafPage','5');}catch(e){}"
ST = """([s, a]) => { const ov = document.getElementById('mushafOverlay'); const lit = s ? !!document.querySelector('#readingVerses .ayahPolygon[surah="' + s + '"][ayah="' + a + '"].is-place') : null;
  return { overlay: !!(ov && !ov.hidden), hash: location.hash, page: +localStorage.getItem('sakina:mushafPage'), lit, reader: !document.getElementById('qReading').hidden }; }"""
CASES = [("search", "٨٧:١٤", 87, 14, 592), ("search", "2:255", 2, 255, 42), ("searchname", "الكهف", 0, 0, 293), ("action", None, 55, 17, 531), ("khatma", None, 0, 0, 100), ("link", None, 0, 0, 0)]
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        for kind, q, s, a, want in CASES:
            ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(INIT); pg = ctx.new_page(); k = f"{w}-{kind}-{q or s}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                if kind.startswith("search"):
                    pg.click("#hubSearch"); pg.wait_for_selector("#hubQ"); pg.fill("#hubQ", q); pg.wait_for_timeout(1800)
                    sel = ".hs-ref" if kind == "search" else '.hs-surah a[data-s="18"]'
                    pg.click(sel)
                elif kind == "action": pg.evaluate(f"() => window.sakinaTools.ayahAction('mushaf', {s}, {a})")
                elif kind == "khatma": pg.evaluate("() => window.sakinaTools.openMushaf('page=100')")
                else: pg.evaluate("() => { const x = document.createElement('a'); x.href = '/mushaf/'; x.textContent = 'm'; document.body.appendChild(x); x.click(); }")
                lit = False
                for _ in range(40):
                    r = pg.evaluate(ST, [s, a])
                    if (not s or r["lit"]) and r["reader"]: break
                    pg.wait_for_timeout(200)
                res[k] = r
                if r["overlay"]: res["_bad"].append(k + " old reader opened")
                if not r["reader"]: res["_bad"].append(k + " main reader not open")
                if want and r["page"] != want and not (w > 1000 and r["page"] == want - 1): res["_bad"].append(k + f" page {r['page']} != {want}")
                if s and not r["lit"]: res["_bad"].append(k + " not lit")
                if kind == "search" and q == "٨٧:١٤": pg.screenshot(path=f"{out}/r130-{w}.png")
            except Exception as e: res[k] = {"error": str(e)[:300]}; res["_bad"].append(k + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/r130.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
