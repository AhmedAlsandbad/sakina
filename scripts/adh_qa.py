"""Rows 50 to 54 (Dec 27): Adhkar tab (compact season card, chosen set colours, progress row), the bottom bar's one
active mark on every tab, the prayer tab fitting all six times on his iPhone, and the Radio tab opening at the top
when tapped from each other tab after scrolling down there."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
SIZES = ((393, 693), (390, 844), (320, 568), (1280, 800))
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in SIZES:
        for th in ("light", "dark"):
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{w}x{h}-{th}"; r = {}
            try:
                pg.goto(base + "/#adhkar", wait_until="load"); pg.wait_for_timeout(3000)
                pg.screenshot(path=f"{out}/adh-{key}.png")
                r["adh"] = pg.evaluate("""() => { const s = document.getElementById('seasonCard'), l = document.querySelector('#adhList > *'), seg = document.querySelector('#v-adhkar .seg');
                  return { season: s ? Math.round(s.getBoundingClientRect().height) : null, segTop: seg ? Math.round(seg.getBoundingClientRect().top) : null, firstDhikrTop: l ? Math.round(l.getBoundingClientRect().top) : null, vh: innerHeight, sw: document.documentElement.scrollWidth, vw: innerWidth } }""")
                if r["adh"]["sw"] > r["adh"]["vw"]: bad(key + " adhkar sideways scroll")
                pg.evaluate("() => { const d = document.querySelector('#seasonCard .sc-more'); if (d) d.open = true; const f = document.querySelector('#seasonCard .sc-fast'); if (f) f.open = true; }"); pg.wait_for_timeout(600)
                s = pg.query_selector("#seasonCard")
                if s: s.screenshot(path=f"{out}/season-open-{key}.png")
                for i, per in enumerate(("m", "e", "sleep", "prayer")):
                    pg.evaluate("per => { const b = document.querySelector(`#v-adhkar .seg [data-period='${per}']`); if (b) b.click(); }", per); pg.wait_for_timeout(500)
                    if w in (393, 1280):
                        seg = pg.query_selector("#v-adhkar .seg")
                        if seg: seg.screenshot(path=f"{out}/seg-{per}-{key}.png")
                    cols = pg.evaluate("per => { const b = document.querySelector(`#v-adhkar .seg [data-period='${per}']`); if (!b) return null; const n = b.querySelector('.period-name'), ic = b.querySelector('.period-ic'); return { name: getComputedStyle(n).color, icon: getComputedStyle(ic).color, sel: b.getAttribute('aria-selected') } }", per)
                    r["seg-" + per] = cols
                    if cols and cols["sel"] == "true" and cols["name"] != cols["icon"]: bad(f"{key} seg {per} icon {cols['icon']} vs label {cols['name']}")
                pr = pg.query_selector("#adhContent > .progress-row")
                if pr:
                    pr.scroll_into_view_if_needed(); pg.wait_for_timeout(300); pr.screenshot(path=f"{out}/progress-{key}.png")
                # bottom bar on every tab
                if mobile:
                    for v in ("radio", "quran", "ruqyah", "adhkar", "prayer"):
                        pg.evaluate("v => { location.hash = '#' + v }", v); pg.wait_for_timeout(900)
                        tb = pg.query_selector(".tabs-bottom")
                        if tb and w == 393: tb.screenshot(path=f"{out}/tabbar-{v}-{key}.png")
                        marks = pg.evaluate("""() => { const a = document.querySelector('.tabs-bottom a[aria-current="page"]'); if (!a) return null; const cs = getComputedStyle(a), af = getComputedStyle(a, '::after'), ind = document.querySelector('.tabs-bottom .tab-ind');
                          return { bg: cs.backgroundColor, after: af.content, ind: ind ? getComputedStyle(ind).display : 'none' } }""")
                        r["tab-" + v] = marks
                        if marks and (marks["ind"] != "none" or marks["after"] not in ("none", "normal")): bad(f"{key} tab {v} extra mark {marks}")
                # prayer fit
                pg.evaluate("() => { location.hash = '#prayer' }"); pg.wait_for_timeout(1500); pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(400)
                pg.screenshot(path=f"{out}/prayer-{key}.png")
                r["prayer"] = pg.evaluate("""() => { const t = [...document.querySelectorAll('#pTimes .time')], tb = document.querySelector('.tabs-bottom'), lim = tb && getComputedStyle(tb).display !== 'none' && tb.getBoundingClientRect().top < innerHeight ? tb.getBoundingClientRect().top : innerHeight;
                  return { n: t.length, lastBottom: t.length ? Math.round(Math.max(...t.map(x => x.getBoundingClientRect().bottom))) : null, limit: Math.round(lim), loc: (() => { const l = document.querySelector('#v-prayer .p-loc'); if (!l) return null; const q = l.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)] })(), hero: Math.round((document.getElementById('pHero') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height) } }""")
                if w == 393 and r["prayer"]["lastBottom"] and r["prayer"]["lastBottom"] > r["prayer"]["limit"]: bad(f"{key} prayer times under the tab bar {r['prayer']}")
                # radio tab from each other tab after scrolling down
                if mobile:
                    for v in ("quran", "ruqyah", "adhkar", "prayer"):
                        pg.evaluate("v => { location.hash = '#' + v }", v); pg.wait_for_timeout(800)
                        pg.evaluate("() => scrollTo(0, 900)"); pg.wait_for_timeout(300)
                        pg.click('.tabs-bottom a[data-nav="radio"]'); pg.wait_for_timeout(2500)
                        y = pg.evaluate("() => scrollY"); r["radio-from-" + v] = y
                        if y > 2: bad(f"{key} radio tab from {v} landed at {y}")
                    pg.evaluate("() => scrollTo(0, 700)"); pg.wait_for_timeout(300)
                    pg.click('.tabs-bottom a[data-nav="radio"]'); pg.wait_for_timeout(1500)
                    r["radio-retap"] = pg.evaluate("() => scrollY")
                    if r["radio-retap"] > 2: bad(f"{key} radio retap landed at {r['radio-retap']}")
                    pg.screenshot(path=f"{out}/radio-top-{key}.png")
            except Exception as e: r["error"] = str(e)[:300]; bad(key + " error " + str(e)[:120])
            res[key] = r; ctx.close()
    b.close()
json.dump(res, open(f"{out}/adh.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
