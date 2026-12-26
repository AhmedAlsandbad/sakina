"""Update bar, digits and the English hero buttons (Dec 26)."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
INJ = """() => { const sc = document.getElementById('hubScene'); const t0 = sc ? sc.getBoundingClientRect().top : 0;
  const box = document.createElement('div'); box.id = 'sakinaUpdatePrompt'; box.className = 'sakina-ux-update'; box.setAttribute('role', 'region');
  box.innerHTML = '<b>نسخة جديدة جاهزة</b><div class="sakina-ux-update-actions"><button class="primary" type="button">حدِّث الآن</button><button class="secondary" type="button">لاحقًا</button></div>';
  document.querySelector('main').before(box);
  return new Promise(r => setTimeout(() => { const t1 = sc ? sc.getBoundingClientRect().top : 0; const ok = [...box.querySelectorAll('button')].map(b => { const q = b.getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!e && (e === b || b.contains(e)); });
    const r0 = box.getBoundingClientRect(); r({ pushed: Math.round(t1 - t0), pressable: ok, box: [Math.round(r0.left), Math.round(r0.top), Math.round(r0.right), Math.round(r0.bottom)], vw: innerWidth, vh: innerHeight, pos: getComputedStyle(box).position }); }, 400)); }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for w in (375, 430):
            ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
            pg = ctx.new_page(); nm = f"{th}-{w}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                chip = pg.query_selector(".scene-pill"); 
                if chip: chip.screenshot(path=f"{out}/chip-{nm}.png")
                res["upd-" + nm] = pg.evaluate(INJ); pg.screenshot(path=f"{out}/upd-{nm}.png")
                ad = pg.query_selector("#ayahDay")
                if ad: ad.scroll_into_view_if_needed(); pg.evaluate("() => scrollBy(0, -120)"); pg.wait_for_timeout(400); pg.screenshot(path=f"{out}/ayah-{nm}.png")
                pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
                rc = pg.query_selector("#recCount")
                if rc: pg.screenshot(path=f"{out}/count-{nm}.png", clip={"x": 0, "y": 60, "width": w, "height": 160})
            except Exception as e:
                res[nm + "-error"] = str(e)[:300]
            ctx.close()
    for w in (375, 390):
        ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="en", timezone_id="Asia/Dubai")
        ctx.add_init_script("""(function(){var T=Date.parse('2026-12-27T21:30:00+04:00'),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();""")
        pg = ctx.new_page()
        pg.goto(base + "/en/", wait_until="load"); pg.wait_for_timeout(3000)
        res[f"en-{w}"] = pg.evaluate("() => [...document.querySelectorAll('#hubScene .scene-acts .pill')].map(p => { const r = p.getBoundingClientRect(); return [p.textContent.trim(), Math.round(r.left), Math.round(r.right)]; })")
        pg.query_selector("#hubScene").screenshot(path=f"{out}/en-{w}.png"); ctx.close()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, locale="ar"); pg = ctx.new_page()
    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
    res["desk"] = pg.evaluate("() => { const d = document.querySelector('.dock-toggle'); return d ? getComputedStyle(d).display : 'none'; }"); ctx.close()
    b.close()
bad = []
for k, v in res.items():
    if k.endswith("-error"): bad.append(k)
    elif k.startswith("upd-") and (v["pushed"] != 0 or not all(v["pressable"]) or v["box"][0] < 15 or v["box"][2] > v["vw"] - 15): bad.append(k)
    elif k.startswith("en-") and any(x[1] < 15 or x[2] > int(k[3:]) - 15 for x in v): bad.append(k)
    elif k == "desk" and v != "none": bad.append(k)
res["_bad"] = bad
json.dump(res, open(f"{out}/upd.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
