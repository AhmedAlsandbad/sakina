"""Home rows 41-45 (Dec 26): strip heading, «أيامك مع القرآن» row, Ramadan card scene and digits, first-screen fit,
gap before the stations heading. Chromium and WebKit (his iPhone draws with WebKit)."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
M = r"""() => { const R = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const qd = document.querySelector('#qdaysCard .qd-txt span'); const nx = document.querySelector('#scNextTx');
  const tiles = document.querySelector('[aria-label="اختصارات"]'); const sh = document.querySelector('#stationsHeading') || [...document.querySelectorAll('#v-radio h2')].find(h => /إذاعات/.test(h.textContent));
  const dock = document.querySelector('.dock, #dock, nav.tabbar, .tabbar');
  return { strip: R('#hubPrayers'), next: R('#scNextTx'), nextHtml: nx && nx.innerHTML, dock: dock ? R('.dock, #dock, nav.tabbar, .tabbar') : null, vh: innerHeight,
    qdCut: qd ? qd.scrollWidth > qd.clientWidth + 1 : null, qd: R('#qdaysCard'), qdTxt: R('#qdaysCard .qd-txt'), qdWeek: R('#qdaysCard .qd-week'), rows: R('#resumeRead'),
    gapTiles: tiles && sh ? (() => { const h2 = sh.querySelector('h2') || sh; const cs = getComputedStyle(h2); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; const ink = h2.getBoundingClientRect().top + parseFloat(cs.paddingTop) + (lh - parseFloat(cs.fontSize)) / 2 + parseFloat(cs.fontSize) * .12; const tb = Math.max(...[...tiles.querySelectorAll('a')].map(a => a.getBoundingClientRect().bottom)); return Math.round(ink - tb); })() : null,
    rh: R('#ramadanHome'), rhN: (() => { const n = document.querySelector('.rh-n'); return n ? [n.textContent, getComputedStyle(n).fontFamily.slice(0, 30), Math.round(n.getBoundingClientRect().width)] : null; })(),
    kids: [...document.querySelectorAll('#hubScene *')].filter(e => /scene-(bism|pill|title|acts|next|inner|head|top|basmala)|bism|basmala/.test(e.className && e.className.baseVal === undefined ? e.className : '')).slice(0, 12).map(e => [e.className.slice(0, 40), ...(r => [Math.round(r.top), Math.round(r.bottom)])(e.getBoundingClientRect()), getComputedStyle(e).marginTop, getComputedStyle(e).marginBottom, getComputedStyle(e).paddingTop]),
    sc: R('#hubScene'), hdr: R('header'),
    anims: [...document.querySelectorAll('#ramadanHome *')].reduce((a, e) => a + e.getAnimations().length, 0) }; }"""
res = {}
with sync_playwright() as p:
    engines = [("chromium", p.chromium)]
    try:
        wk = p.webkit.launch(); wk.close(); engines.append(("webkit", p.webkit))
    except Exception as e:
        res["webkit-error"] = str(e)[:200]
    for en, bt in engines:
        b = bt.launch()
        for th in ("light", "dark"):
            for w, h in ((430, 680), (390, 664), (375, 640), (320, 600)):
                if en == "webkit" and w not in (430, 375): continue
                kw = dict(viewport={"width": w, "height": h}, device_scale_factor=3, locale="ar", timezone_id="Asia/Dubai")
                if en == "chromium": kw.update(is_mobile=True, has_touch=True)
                ctx = b.new_context(**kw)
                ctx.add_init_script(CLOCK % json.dumps("2026-12-26T17:10:00+04:00"))
                ctx.add_init_script(SEED % th)
                pg = ctx.new_page(); nm = f"{en}-{th}-{w}"
                try:
                    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
                    pg.screenshot(path=f"{out}/first-{nm}.png")
                    m = pg.evaluate(M); res[nm] = m
                    for sel, tag in (("#scNextTx", "next"), ("#hubYou", "you"), ("#ramadanHome", "rh")):
                        e = pg.query_selector(sel)
                        if e:
                            e.scroll_into_view_if_needed(); pg.wait_for_timeout(700)
                            bx = e.bounding_box(); pad = 10
                            pg.screenshot(path=f"{out}/{tag}-{nm}.png", clip={"x": max(0, bx["x"] - pad), "y": max(0, bx["y"] - pad), "width": min(w, bx["width"] + 2 * pad), "height": bx["height"] + 2 * pad})
                    t = pg.query_selector('[aria-label="اختصارات"]')
                    if t: pg.evaluate("() => document.querySelector('[aria-label=\"اختصارات\"]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(500); pg.screenshot(path=f"{out}/tiles-{nm}.png")
                except Exception as e:
                    res[nm + "-error"] = str(e)[:300]
                ctx.close()
        b.close()
bad = []
for k, v in res.items():
    if k.endswith("-error"): bad.append(k); continue
    if v.get("qdCut"): bad.append(k + ":qd-cut")
    if v.get("gapTiles") is not None and not 24 <= v["gapTiles"] <= 34: bad.append(k + ":gap%s" % v["gapTiles"])
res["_bad"] = bad
json.dump(res, open(f"{out}/h3.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
