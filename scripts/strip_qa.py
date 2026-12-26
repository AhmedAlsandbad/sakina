"""Prayer strip, «path of light» (Dec 26): Paper and Night, 320 to 430 and desktop, after Fajr, midway, just before
a prayer, at an adhan, after Isha and in the night. Times never touch, icons sit on the path, nothing overflows."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
M = r"""() => { const hp = document.getElementById('hubPrayers'); if (!hp) return null; const R = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const spans = [...hp.querySelectorAll('.hp')].map(h => ({ p: h.dataset.p, cls: h.className, b: R(h.querySelector('b')), t: R(h.querySelector(':scope>span:not(.lp-ic)')), ic: h.querySelector('.lp-ic') ? R(h.querySelector('.lp-ic')) : null }));
  let touch = false; for (let i = 1; i < spans.length; i++) { const a = spans[i - 1].t, b = spans[i].t; if (!(a[2] + 2 <= b[0] || b[2] + 2 <= a[0])) touch = true; }
  const dot = hp.querySelector('.lp-dot'); return { on: hp.classList.contains('lp-on'), night: hp.classList.contains('lp-night'), soon: hp.classList.contains('lp-soon'), p: hp.style.getPropertyValue('--lp-p'), x: hp.style.getPropertyValue('--lp-x'), box: R(hp), dot: dot ? R(dot) : null, spans, touch, vw: innerWidth, sw: document.documentElement.scrollWidth, next: (document.getElementById('scNextTx') || {}).textContent }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for when in ("05:50", "09:00", "12:15", "15:25", "17:33", "17:44", "20:30", "02:00"):
        for th in ("light", "dark"):
            for w in ((320, 375, 390, 430, 1280) if when in ("09:00", "17:33") else (390,)):
                ctx = b.new_context(viewport={"width": w, "height": 844 if w < 900 else 800}, device_scale_factor=2, is_mobile=w < 900, has_touch=w < 900, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + when + ":00+04:00"))
                ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
                pg = ctx.new_page(); nm = f"{when.replace(':', '')}-{th}-{w}"
                try:
                    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
                    res[nm] = pg.evaluate(M)
                    sc = pg.query_selector("#hubScene")
                    if sc: sc.screenshot(path=f"{out}/strip-{nm}.png")
                except Exception as e:
                    res[nm] = {"error": str(e)[:200]}
                ctx.close()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai", reduced_motion="reduce")
    ctx.add_init_script(CLOCK % json.dumps("2026-12-27T09:00:00+04:00")); pg = ctx.new_page()
    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000); res["reduced"] = pg.evaluate(M); pg.query_selector("#hubScene").screenshot(path=f"{out}/strip-reduced.png"); ctx.close()
    b.close()
bad = [k for k, v in res.items() if not v or v.get("error") or not v.get("on") or v.get("touch") or v.get("sw", 0) > v.get("vw", 9e9) + 1]
res["_bad"] = bad
json.dump(res, open(f"{out}/strip.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
