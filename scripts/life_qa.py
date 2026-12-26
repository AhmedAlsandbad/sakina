"""Home scene life (Dec 26): three birds and an owl on the tree, a flock by day, the return before Maghrib. Checks
that the flock never passes over the title, the date chip, the buttons or the prayer strip, and shows the owl up close."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
HIT = r"""() => { const R = e => e && e.getBoundingClientRect(); const sc = document.getElementById('hubScene');
  const no = ['.scene-title', '.scene-pill', '#hubPrayers', '#scNextTx'].map(s => R(sc.querySelector(s))).filter(Boolean).concat([...sc.querySelectorAll('.scene-acts .pill')].map(R));
  const birds = [...sc.querySelectorAll('.ln-flock .fl-b')].filter(b => +getComputedStyle(b).opacity > .05).map(R);
  let hit = []; birds.forEach(b => no.forEach((n, i) => { if (b.right > n.left + 1 && b.left < n.right - 1 && b.bottom > n.top + 1 && b.top < n.bottom - 1) hit.push(i); }));
  const cr = [...sc.querySelectorAll('.ln-can')].map(R); const cHit = []; const noC = ['.scene-title', '.scene-pill', '#hubPrayers', '#scNextTx'].map(s => R(sc.querySelector(s))).filter(Boolean).concat([...sc.querySelectorAll('.scene-acts .pill')].map(R)); cr.forEach(c => noC.forEach((n, i) => { if (c.right > n.left + 1 && c.left < n.right - 1 && c.bottom > n.top + 1 && c.top < n.bottom - 1) cHit.push(i); }));
  const sunE = sc.querySelector('.scene-art .sun-disc'), moonE = sc.querySelector('.scene-art .moon');
  [sunE, moonE].forEach((e, i) => { if (!e || +getComputedStyle(e).opacity < .1) return; const n = R(e); if (!n.width) return; cr.forEach(c => { if (c.right > n.left + 2 && c.left < n.right - 2 && c.bottom > n.top + 2 && c.top < n.bottom - 2) cHit.push(10 + i); }); });
  const owl = R(sc.querySelector('.ln-owl')); const cls = sc.className;
  return { flying: birds.length, hit, cHit, nx: (e => e && [e.textContent, e.scrollWidth > e.clientWidth + 1, Math.round(e.getBoundingClientRect().width)])(document.getElementById('scNextTx')), crown: (r => r && [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)])(R(sc.querySelector('.ln-crown'))), acts: (r => r && [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)])(R(sc.querySelector('.scene-acts'))), dbg: sc.dataset.crown, owl: owl && [Math.round(owl.left), Math.round(owl.top), Math.round(owl.width), Math.round(owl.height)], cls: cls.split(' ').filter(c => /^(tb-|ow-|fl-)/.test(c)) }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    plan = [("08:00", (390,), [3]), ("11:00", (375, 390, 430), [3, 6, 9, 12]), ("17:05", (390, 430), [2, 5, 8, 11, 14, 17]), ("18:20", (390,), [3]), ("18:40", (390,), [3]), ("21:00", (390,), [3]), ("03:00", (390,), [3]), ("05:45", (390, 1280), [3]), ("17:40", (320, 430), [3]), ("17:41", (390,), [3]), ("21:01", (320, 375), [3]), ("18:02", (430,), [3])]
    for when, widths, shots in plan:
        for th in ("light", "dark"):
            for w in widths:
                ctx = b.new_context(viewport={"width": w, "height": 844 if w < 900 else 800}, device_scale_factor=2, is_mobile=w < 900, has_touch=w < 900, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + when + ":00+04:00"))
                ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
                pg = ctx.new_page(); nm = f"{when.replace(':', '')}-{th}-{w}"
                try:
                    pg.goto(base + "/", wait_until="load"); t0 = 0; samples = []
                    for t in shots:
                        pg.wait_for_timeout((t - t0) * 1000); t0 = t
                        h = pg.evaluate(HIT); samples.append(h)
                        sc = pg.query_selector("#hubScene")
                        if sc and (w == 390 or t == shots[0]): sc.screenshot(path=f"{out}/life-{nm}-{t}s.png")
                    o = samples[-1]["owl"]
                    if o and w == 390: pg.screenshot(path=f"{out}/owl-{nm}.png", clip={"x": max(0, o[0] - 40), "y": max(0, o[1] - 30), "width": 170, "height": 90}, scale="device")
                    res[nm] = {"samples": samples, "hits": sum(len(s["hit"]) + len(s.get("cHit", [])) for s in samples), "maxFlying": max(s["flying"] for s in samples)}
                except Exception as e:
                    res[nm] = {"error": str(e)[:200]}
                ctx.close()
    b.close()
    try:
        wk = p.webkit.launch()
        for when in ("18:02", "03:00", "11:00"):
            ctx = wk.new_context(viewport={"width": 430, "height": 680}, device_scale_factor=3, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-26T" + when + ":00+04:00"))
            ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('dark'))}catch(e){}")
            pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
            pg.screenshot(path=f"{out}/wk-{when.replace(':', '')}.png")
            o = pg.evaluate("() => { const r = document.querySelector('.ln-owl').getBoundingClientRect(); return [r.left, r.top]; }")
            pg.screenshot(path=f"{out}/wk-owl-{when.replace(':', '')}.png", clip={"x": max(0, o[0] - 30), "y": max(0, o[1] - 20), "width": 190, "height": 80})
            res["wk-" + when] = pg.evaluate(HIT)
            ctx.close()
        wk.close()
    except Exception as e:
        res["wk-error"] = {"note": str(e)[:200]}
bad = [k for k, v in res.items() if v.get("error") or v.get("hits") or any(sm.get("nx") and sm["nx"][1] for sm in v.get("samples", [])) or (k.startswith(("1100", "1705")) and not v.get("maxFlying"))]
res["_bad"] = bad
json.dump(res, open(f"{out}/life.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
