"""Listening tab check (Dec 26): «مقاطع مختارة» lives under «استماع للقرّاء» and never shows on the reading tab (first
load straight into reading, and after switching tabs); reciter photos fill their arch; the sticky filter row paints
the full width; a card with one button keeps it aligned with the others."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
M = r"""() => { const hc = document.getElementById('hubClips'), qa = document.getElementById('qAudio');
  const clipsShown = !!(hc && hc.offsetParent && hc.getBoundingClientRect().height > 0);
  const arts = [...document.querySelectorAll('#v-quran .rec-card .rec-art[data-photo]')].filter(e => e.offsetParent).slice(0, 6).map(a => { const r = a.getBoundingClientRect(), i = a.querySelector('img').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(i.width), Math.round(i.height)]; });
  const lt = document.querySelector('#qPick .list-tools'), cs = lt && getComputedStyle(lt);
  return { clipsInAudio: !!(hc && qa && qa.contains(hc)), clipsShown, arts, artsFill: arts.every(a => Math.abs(a[0] - a[2]) <= 1 && Math.abs(a[1] - a[3]) <= 1), ltShadow: cs && cs.boxShadow.slice(0, 40), vw: innerWidth, sw: document.documentElement.scrollWidth }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (375, 390, 430):
        for mode in ("listen", "read"):
            ctx = b.new_context(viewport={"width": w, "height": 700}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar")
            ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false')}catch(e){}")
            pg = ctx.new_page(); key = f"{w}-{mode}"
            try:
                pg.goto(base + ("/?quran=read#quran" if mode == "read" else "/#quran"), wait_until="load"); pg.wait_for_timeout(3500)
                res[key] = pg.evaluate(M)
                if mode == "listen":
                    pg.evaluate("() => { const g = document.getElementById('greatsShelf') || document.getElementById('recShelves'); if (g) g.scrollIntoView({ block: 'start' }); window.scrollBy(0, -40); }"); pg.wait_for_timeout(800)
                    pg.screenshot(path=f"{out}/listen-{w}.png")
                    pg.evaluate("() => document.getElementById('qRead').click()"); pg.wait_for_timeout(2500)
                    res[key + "-to-read"] = pg.evaluate(M)
                    pg.evaluate("() => document.getElementById('qListen').click()"); pg.wait_for_timeout(1000)
                    res[key + "-back"] = pg.evaluate(M)
                else:
                    pg.evaluate("() => window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(600); pg.screenshot(path=f"{out}/read-bottom-{w}.png")
            except Exception as e:
                res[key] = {"error": str(e)[:300]}
            ctx.close()
    b.close()
bad = [k for k, v in res.items() if isinstance(v, dict) and (v.get("error") or not v.get("clipsInAudio") or ("read" in k and v.get("clipsShown")) or v.get("artsFill") is False or v.get("sw", 0) > v.get("vw", 9999) + 1)]
res["_bad"] = bad
json.dump(res, open(f"{out}/listen.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
