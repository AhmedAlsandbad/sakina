"""Mushaf reading mode check (Dec 26): at phone widths and a short in-app-browser height, every A-/A+ step on pages
1, 2, 77 and 604 in full-screen reading mode and in the normal view. For each page: the drawn page must fit inside the
screen (no part left or right of it) and its viewBox must contain the page's whole drawn content (getBBox), so no line
can be cut. Screenshots of the focus page per width."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]
res = {}
M = r"""() => { const vw = innerWidth, out = [];
  document.querySelectorAll('#qReading .mushaf-art').forEach(svg => { const r = svg.getBoundingClientRect(), host = svg.parentElement.getBoundingClientRect();
    let bb = null, vb = (svg.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number), ok = null;
    try { const b = svg.getBBox(); bb = [b.x, b.y, b.width, b.height]; ok = vb.length === 4 && vb[0] <= b.x + .01 && vb[1] <= b.y + .01 && vb[0] + vb[2] >= b.x + b.width - .01 && vb[1] + vb[3] >= b.y + b.height - .01; } catch (e) {}
    out.push({ left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, w: Math.round(r.width), h: Math.round(r.height), hostL: Math.round(host.left), hostR: Math.round(host.right), inScreen: r.left >= -0.5 && r.right <= vw + 0.5, contentInBox: ok }); });
  const bar = document.getElementById('readBar'), br = bar && bar.getBoundingClientRect();
  return { vw, sw: document.documentElement.scrollWidth, pages: out, bar: br && [Math.round(br.left), Math.round(br.right), Math.round(br.height)], barFits: br ? (br.left >= 0 && br.right <= vw) : null,
    zoomIn: document.getElementById('readZoomIn') && document.getElementById('readZoomIn').disabled }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (375, 390, 393, 430):
        for pg_n in (1, 2, 77, 604):
            ctx = b.new_context(viewport={"width": w, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:mushafPage',%d);localStorage.setItem('sakina:readZoom','1')}catch(e){}" % pg_n)
            pg = ctx.new_page(); key = f"w{w}-p{pg_n}"
            try:
                pg.goto(base + "/?quran=read#quran", wait_until="load")
                pg.wait_for_selector("#qReading .mushaf-art", timeout=20000); pg.wait_for_timeout(800)
                res[key + "-normal"] = pg.evaluate(M)
                pg.evaluate("() => document.getElementById('readFocus').click()"); pg.wait_for_timeout(700)
                for z in range(4):
                    res[f"{key}-focus-z{z}"] = pg.evaluate(M)
                    if z == 0 and pg_n == 77: pg.screenshot(path=f"{out}/mushaf-focus-{w}-p77-z0.png")
                    if z == 3 and pg_n in (77, 1): pg.screenshot(path=f"{out}/mushaf-focus-{w}-p{pg_n}-z3.png")
                    if z < 3: pg.evaluate("() => document.getElementById('readZoomIn').click()"); pg.wait_for_timeout(300)
                # swipe right = next page
                box = pg.query_selector("#readingVerses").bounding_box()
                if pg_n == 77 and w == 390:
                    pg.evaluate("""() => { const h = document.getElementById('readingVerses'); const t = (type, x) => h.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 })], changedTouches: [new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 })] })); t('touchstart', 100); t('touchend', 260); }""")
                    pg.wait_for_timeout(1500)
                    res["swipe-next"] = pg.evaluate("() => document.getElementById('readBarPage').textContent")
                pg.evaluate("() => document.getElementById('readExit').click()"); pg.wait_for_timeout(500)
                res[key + "-after-exit"] = pg.evaluate(M)
            except Exception as e:
                res[key] = {"error": str(e)[:300]}
            ctx.close()
    b.close()
bad = [k for k, v in res.items() if isinstance(v, dict) and ("error" in v or any((not x.get("inScreen")) or x.get("contentInBox") is False for x in v.get("pages", [])) or v.get("barFits") is False)]
res["_bad"] = bad
json.dump(res, open(f"{out}/mushaf.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
