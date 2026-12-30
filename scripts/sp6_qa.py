"""Row 111, home page: gaps measured from the visible edge of one block to the visible edge of the next ("ink":
text line boxes, images, svg, and boxes that paint a background, border or shadow), not from the element boxes,
so empty padding and margins do not hide a large gap. 390, 500 and 1440, Paper, by day."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FLAT = "*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important}"
INK = r"""(sels) => { const ink = el => { let t = 1e9, b = -1e9; const paints = cs => (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== 'none';
    const visit = n => { if (n.nodeType === 3) { if (!n.textContent.trim()) return; const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(q => { if (q.height > 0) { t = Math.min(t, q.top); b = Math.max(b, q.bottom); } }); return; }
      if (n.nodeType !== 1) return; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0 || cs.position === 'fixed') return; const r = n.getBoundingClientRect(); if (r.height < 1 || r.width < 1) return;
      if (/^(IMG|SVG|CANVAS|VIDEO|svg|INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || paints(cs)) { t = Math.min(t, r.top); b = Math.max(b, r.bottom); if (paints(cs) && cs.overflow !== 'visible') return; }
      if (n.tagName.toLowerCase() === 'svg') return; [...n.childNodes].forEach(visit); };
    visit(el); return b < 0 ? null : [Math.round(t + scrollY), Math.round(b + scrollY)]; };
  const rows = []; sels.forEach(s => document.querySelectorAll(s).forEach(el => { const cs = getComputedStyle(el); if (cs.display === 'none') return; const k = ink(el); if (k) rows.push({ s, n: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + (el.className && el.className.baseVal === undefined ? el.className.split(' ')[0] : ''), t: k[0], b: k[1], x: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20) }); }));
  rows.sort((a, b) => a.t - b.t); const dock = document.querySelector('.dock,.tabbar,#dock,nav.dock'); const dr = dock && dock.getBoundingClientRect();
  return { rows, H: document.documentElement.scrollHeight, dock: dr ? Math.round(dr.height) : 0, dockSel: dock ? dock.className : '' }; }"""
SELS = ["#hubScene", ".hub-find", "#hubYou", "#ramadanHome", "section.discover", "#stationsHeading", "#onAir", "#tuner", ".tuner-panel", "#stations",
        "#ayahDay", ".hub-note-wrap", "section.sadaqa", ".why-sakina", ".brand-intro", "#reportMistake",
        "footer", "footer .wrap > *", "footer .credit > *"]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((390, 844), (500, 900), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % "light")
        pg = ctx.new_page()
        pg.goto(base + (sys.argv[3] if len(sys.argv) > 3 else "/"), wait_until="load"); pg.wait_for_timeout(2500); pg.add_style_tag(content=FLAT); pg.wait_for_timeout(300)
        res[w] = pg.evaluate(INK, SELS)
        res[f"cs{w}"] = pg.evaluate("""() => ['#v-radio','#stationsHeading','#stationsHeading p','#stTotal','#onAir','#stations','#ayahDay','.hub-note-wrap','section.sadaqa','section.discover','.why-sakina','.brand-intro','footer','footer .wrap','footer .foot-sadaqa','footer .credit','footer .social','footer .wrap > *','body','main'].map(s => { const e = document.querySelector(s); if (!e) return [s, null]; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [s, e.tagName + '.' + (e.className && e.className.split ? e.className : ''), Math.round(r.top + scrollY), Math.round(r.bottom + scrollY), 'm', c.marginTop, c.marginBottom, 'p', c.paddingTop, c.paddingBottom, 'gap', c.rowGap, c.display, c.order, 'lh', c.lineHeight, c.fontSize]; })""")
        res[f"foot{w}"] = pg.evaluate("""() => [...document.querySelectorAll('footer *')].filter(e => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.height > 4 && c.display !== 'none' && c.visibility !== 'hidden' && e.children.length < 6; }).slice(0, 40).map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [e.tagName + '.' + (e.className && e.className.split ? e.className : '') , Math.round(r.top + scrollY), Math.round(r.bottom + scrollY), c.marginTop, c.marginBottom, c.paddingTop, c.paddingBottom]; })""")
        pg.screenshot(path=f"{out}/s6-home-{w}.png", full_page=True)
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp6.json", "w"), indent=0, ensure_ascii=False)
