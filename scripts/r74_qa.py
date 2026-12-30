"""Row 74: names for a group of surahs or ayat in both searches (home and «اقرأ واستمع»). Each shows a group row
first; «المعوذتين» lists الفلق والناس, «المعوذات» الإخلاص والفلق والناس, «آية الكرسي» and «آخر آيتين من البقرة» point to
2:255 and 2:285; the group's listen button starts the first item of the group."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
CASES = [("المعوذتين", [113, 114], "surah=113", 113), ("المعوذات", [112, 113, 114], "surah=112", 112),
         ("آية الكرسي", [], "surah=2&ayah=255", 2), ("آخر آيتين من البقرة", [], "surah=2&ayah=285", 2)]
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        for where in ("home", "quran"):
            for q, surahs, href, first in CASES:
                ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(INIT); pg = ctx.new_page(); k = f"{w}-{where}-{q}"
                try:
                    if where == "home":
                        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                        pg.click("#hubSearch"); pg.wait_for_selector("#hubQ"); pg.fill("#hubQ", q); pg.wait_for_timeout(1500)
                        r = pg.evaluate("""() => { const g = document.querySelector('.hs-group'); return { label: g ? g.querySelector('b').textContent : null,
                          href: g ? g.querySelector('a').getAttribute('href') : null, surahs: [...document.querySelectorAll('.hs-surah:not(.hs-group) a[data-s]')].map(a => +a.dataset.s) }; }""")
                        btn = ".hs-group [data-h=group]"
                    else:
                        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
                        pg.fill("#ayahQ", q); pg.wait_for_timeout(1500)
                        r = pg.evaluate("""() => { const g = document.querySelector('.qs-group'); return { label: g ? g.querySelector('b').textContent : null, href: null,
                          surahs: [...document.querySelectorAll('.qs-surahs .qs-surah:not(.qs-group) [data-sq=listen]')].map(b => +b.dataset.s) }; }""")
                        btn = ".qs-group [data-sq=group-listen]"
                    if not r["label"]: res["_bad"].append(k + " no group row")
                    if surahs and r["surahs"][:len(surahs)] != surahs: res["_bad"].append(k + f" surahs {r['surahs']}")
                    if r["href"] is not None and href not in r["href"]: res["_bad"].append(k + f" href {r['href']}")
                    if r["label"]:
                        pg.click(btn); n = None
                        for _ in range(40):
                            n = pg.evaluate("() => { const i = window.sakinaApp && window.sakinaApp.info(); return i && i.item ? i.n : null; }")
                            if n: break
                            pg.wait_for_timeout(250)
                        r["playing"] = n
                        if n != first: res["_bad"].append(k + f" played {n}, want {first}")
                    if w == 393 and q == "المعوذات": pg.screenshot(path=f"{out}/r74-{where}.png")
                    res[k] = r
                except Exception as e: res[k] = {"error": str(e)[:300]}; res["_bad"].append(k + " error")
                ctx.close()
    b.close()
json.dump(res, open(f"{out}/r74.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
