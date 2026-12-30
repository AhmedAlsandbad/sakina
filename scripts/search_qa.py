"""Row 115 (Dec 30): the home search opens in place and each result opens straight away; search by reference
(2:255, البقرة ٢٥٥, صفحة ٣٠٠, جزء ١٥) on home and in «اقرأ واستمع»; a found ayah shows after an empty search.
Google Chrome, 393x852, Paper and Night.

    python scripts/search_qa.py BASE_URL OUT_DIR"""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = """(function(t){try{localStorage.setItem('sakina:theme',JSON.stringify(t));localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));
localStorage.setItem('sakina:onboarded',JSON.stringify(true));}catch(e){}})(%s);"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
CASES = [("الكهف", "السور"), ("2:255", "انتقل إلى"), ("البقرة ٢٥٥", "انتقل إلى"), ("صفحة 300", "انتقل إلى"), ("جزء ١٥", "انتقل إلى"),
         ("الحصري", "القرّاء"), ("القاهرة", "الإذاعات"), ("أذكار الصباح", "في سكينة"), ("الرحمن علم القرآن", "الآيات")]
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for th in ("light", "dark"):
        c = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar")
        c.add_init_script(SEED % json.dumps(th))
        pg = c.new_page()
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
        pg.click("#hubSearch"); pg.wait_for_timeout(1500)
        st = pg.evaluate("() => ({ hash: location.hash, panel: !!document.querySelector('.hs-panel:not([hidden])'), focus: document.activeElement && document.activeElement.id })")
        res[f"open-{th}"] = st
        if not st["panel"] or st["hash"] not in ("", "#radio"): bad(f"{th}: home search did not open in place {st}")
        for i, (q, want) in enumerate(CASES):
            pg.fill("#hubQ", q); pg.wait_for_timeout(1800 if i == 0 else 900)
            groups = pg.evaluate("() => [...document.querySelectorAll('.hs-res .group-h')].map(e => e.textContent)")
            first = pg.evaluate("() => { const r = document.querySelector('.hs-res .hs-row'); return r ? r.textContent.trim().slice(0, 60) : ''; }")
            res[f"{th}-{q}"] = [groups, first]
            if want not in groups: bad(f"{th} «{q}»: no «{want}» group, got {groups}")
            if th == "light": pg.screenshot(path=f"{out}/search-home-{i}.png")
        # a reference opens the mushaf at once
        pg.fill("#hubQ", "2:255"); pg.wait_for_timeout(900)
        pg.click(".hs-res .hs-ref"); pg.wait_for_timeout(2500)
        op = pg.evaluate("() => { const o = document.getElementById('mushafOverlay'); const f = o && o.querySelector('iframe'); return { open: !!o && !o.hidden, src: f ? f.getAttribute('src') : '' }; }")
        res[f"ref-open-{th}"] = op
        if not op["open"] or "surah=2&ayah=255" not in op["src"]: bad(f"{th}: 2:255 did not open the mushaf there {op}")
        pg.screenshot(path=f"{out}/search-ref-open-{th}.png")
        c.close()
    # «اقرأ واستمع»: a found ayah shows after a search with nothing found; the reference row is there too
    c = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar"); c.add_init_script(SEED % json.dumps("light"))
    pg = c.new_page(); pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3500)
    pg.fill("#ayahQ", "ززززقق"); pg.wait_for_timeout(2500)
    pg.fill("#ayahQ", "الرحمن علم القرآن"); pg.wait_for_timeout(2500)
    v = pg.evaluate("() => { const h = document.getElementById('ayahHits'); return { hidden: h ? h.hidden : null, n: document.querySelectorAll('#ayahHits .qs-item').length }; }")
    res["quran-after-empty"] = v
    if v["hidden"] or not v["n"]: bad(f"«اقرأ واستمع»: found ayat hidden after an empty search {v}")
    pg.fill("#ayahQ", "البقرة 255"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => !!document.querySelector('#ayahSearch .qs-ref')")
    res["quran-ref"] = r
    if not r: bad("«اقرأ واستمع»: no reference row for «البقرة 255»")
    pg.screenshot(path=f"{out}/search-quran-ref.png")
    c.close()
    b.close()
json.dump(res, open(f"{out}/search.json", "w"), ensure_ascii=False, indent=1)
print("bad:", len(res["_bad"]))
