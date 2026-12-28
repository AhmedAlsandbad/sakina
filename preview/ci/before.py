"""How the sections look today, at his iPhone size (Safari with bars, and installed) and on desktop."""
import json, sys
from playwright.sync_api import sync_playwright
from common import clock, T
base, out = sys.argv[1], sys.argv[2]
def init(at, theme, page=170):
    return clock(at) + "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:mushafPage',%d);localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % (page, theme)
FULL = "() => { const b = document.getElementById('readFocus'); b && b.click(); }"
M = """() => { const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }; const s = document.querySelector('#qReading .mushaf-art');
  return { vh: innerHeight, vw: innerWidth, page: R(s), vb: s && s.getAttribute('viewBox'), host: R(document.querySelector('#qReading .reading-layout')), top: R(document.getElementById('mxTop')), bot: R(document.getElementById('mxBot')) }; }"""
res = {}
with sync_playwright() as p:
    wk, cr = p.webkit.launch(), p.chromium.launch()
    def shot(name, url, at="morn", theme="light", w=440, h=763, br=wk, act=None, page=170, full=False, wait=4500, m=None):
        c = br.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 700 else 1, is_mobile=w < 700, has_touch=w < 700, locale="ar", timezone_id="Asia/Dubai")
        c.add_init_script(init(T[at], theme, page)); pg = c.new_page()
        try:
            pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(wait)
            if act: pg.evaluate(act); pg.wait_for_timeout(1500)
            pg.screenshot(path=f"{out}/before-{name}.jpg", type="jpeg", quality=82, full_page=full)
            if m: res[name] = pg.evaluate(m)
        except Exception as e: res[name] = str(e)[:300]
        c.close()
    for th, at in (("light", "morn"), ("dark", "night")):
        shot(f"listen-{th}", "/#quran", at, th); shot(f"listen-full-{th}", "/#quran", at, th, full=True)
        shot(f"read-{th}", "/?quran=read#quran", at, th)
        for pn in (1, 170, 604): shot(f"mushaf{pn}-{th}", "/?quran=read#quran", at, th, act=FULL, page=pn, m=M)
        shot(f"adhkar-{th}", "/#adhkar", at, th); shot(f"adhkar-full-{th}", "/#adhkar", at, th, full=True)
        shot(f"dhikr-{th}", "/adhkar/morning/" if th == "light" else "/adhkar/evening/", at, th); 
        shot(f"dua-{th}", "/adhkar/distress/", at, th); shot(f"dua-full-{th}", "/adhkar/distress/", at, th, full=True)
        shot(f"ruqyah-{th}", "/#ruqyah", at, th); shot(f"ruqyah-full-{th}", "/#ruqyah", at, th, full=True)
        shot(f"home-{th}", "/", at, th, br=cr)
        for n, u in (("listen", "/#quran"), ("adhkar", "/#adhkar"), ("ruqyah", "/#ruqyah"), ("dua", "/adhkar/distress/"), ("home", "/")): shot(f"desk-{n}-{th}", u, at, th, 1440, 900, cr)
    shot("mushaf170-pwa", "/?quran=read#quran", act=FULL, h=956, m=M)
    shot("mushaf170-land", "/?quran=read#quran", act=FULL, w=956, h=440, m=M)
    for at in ("fajr", "rise", "noon", "magh", "dusk"): shot(f"home-{at}", "/", at, "light" if at in ("rise", "noon") else "dark", br=cr)
json.dump(res, open(out + "/before.json", "w"), indent=1)
