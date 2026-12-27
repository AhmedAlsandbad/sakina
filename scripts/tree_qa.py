"""«شجرتك» (Dec 27, row 58): flowers on the home tree, one per reading day kept in qdays. Renders 0, 1, 6, 20 and 120 days at
393x693 (Paper 10:10, Night 21:30) and desktop, checks the flower count, that places are the same on a second visit, and
that none sits on the owl."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
DAYS = """try{var d=[],t=new Date();for(var i=%d;i>=1;i--){var x=new Date(t.getTime()-i*864e5);d.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'))}
d.push(t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0'));localStorage.setItem('sakina:qdays',JSON.stringify(%s))}catch(e){}"""
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for n in (0, 1, 4, 6, 20, 120):
        for w, h, th, t in ((393, 693, "light", "10:10"), (393, 693, "dark", "21:30"), (1280, 800, "light", "10:10")):
            if n in (1, 4, 6) and w == 1280: continue
            places = []
            for visit in (0, 1):
                mobile = w < 1000
                ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
                ctx.add_init_script(DAYS % (max(0, n - 1), "d" if n else "[]"))
                pg = ctx.new_page(); key = f"{n}-{w}-{th}"
                try:
                    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
                    r = pg.evaluate("""() => { const f = [...document.querySelectorAll('.sc-land .ln-tflowers use')], o = document.querySelector('.sc-land .ln-owl');
                      const ob = o ? o.getBoundingClientRect() : null;
                      const cb = document.querySelector('.sc-land .ln-crown').getBBox();
                      const vw = innerWidth, off = f.filter(e => { const r = e.getBoundingClientRect(); return r.left < 2 || r.right > vw - 2 || r.top < 0; }).length;
                      return { n: f.length, off, xy: f.map(e => [((+e.getAttribute('x') - cb.x) / cb.width).toFixed(2), ((+e.getAttribute('y') - cb.y) / cb.height).toFixed(2)].join(',')), onOwl: ob ? f.filter(e => { const r = e.getBoundingClientRect(); return r.left < ob.right - 4 && r.right > ob.left + 4 && r.top < ob.bottom - 4 && r.bottom > ob.top + 4; }).length : 0,
                        line: (document.querySelector('.qdays-card .qd-tree') || {}).textContent || null } }""")
                    places.append(r["xy"])
                    if visit == 0:
                        res[key] = {k: v for k, v in r.items() if k != "xy"}
                        pg.screenshot(path=f"{out}/tree-{key}.png")
                        want = min(n, 42)
                        if r["n"] != want: res["_bad"].append(f"{key} flowers {r['n']} want {want}")
                        if r["onOwl"]: res["_bad"].append(f"{key} {r['onOwl']} flowers on the owl")
                        if r.get("off"): res["_bad"].append(f"{key} {r['off']} flowers past the screen's edge")
                except Exception as e: res[key] = {"error": str(e)[:200]}; res["_bad"].append(key + " error")
                ctx.close()
            if len(places) == 2 and len(places[0]) == len(places[1]):
                mv = max([max(abs(float(a.split(',')[0]) - float(c.split(',')[0])), abs(float(a.split(',')[1]) - float(c.split(',')[1]))) for a, c in zip(*places)] or [0])
                res.setdefault("moved", {})[f"{n}-{w}-{th}"] = round(mv, 3)
                if mv > .04: res["_bad"].append(f"{n}-{w}-{th} places moved between visits by {mv:.2f} of the crown")
    b.close()
json.dump(res, open(f"{out}/tree.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
