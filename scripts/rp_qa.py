"""Ramadan page (rows 22, 23): full-page shots of /ramadan/ before and inside Ramadan, Paper and Night, phone and desktop,
with a dump of its sections (rects, fonts, backgrounds) and the bottom bar's backdrop."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
CLOCK = open("scripts/ram_qa.py").read().split('CLOCK = """')[1].split('"""')[0]
DUMP = r"""() => { const root = document.querySelector('main') || document.body;
  const walk = (el, depth) => { const out = []; [...el.children].forEach(c => { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') return; const r = c.getBoundingClientRect(); if (r.height < 2) return;
      const nm = c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
      out.push({ n: nm, t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), l: Math.round(r.left), r: Math.round(r.right), d: depth, ff: cs.fontFamily.split(',')[0], fs: cs.fontSize, bg: cs.backgroundColor + (cs.backgroundImage !== 'none' ? ' img' : ''), txt: (c.childElementCount ? '' : (c.textContent || '').trim().slice(0, 30)) });
      if (depth < 4) out.push(...walk(c, depth + 1)); }); return out; };
  const dock = document.querySelector('#dock, .tabs-bottom, nav.tabs'); const dcs = dock && getComputedStyle(dock);
  return { tree: walk(root, 0), dock: dock ? { n: dock.id || dock.className, bg: dcs.backgroundColor, bf: dcs.backdropFilter || dcs.webkitBackdropFilter } : null, sw: document.documentElement.scrollWidth, vw: innerWidth }; }"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for k, day in (("before", "2026-12-26"), ("during", "2027-02-20")):
        for th in ("light", "dark"):
            for w in (((320, 390, 430, 1440) if k == "before" else (390, 1440)) if th == "light" else (390,)):
                mob = w < 900
                ctx = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, device_scale_factor=1, is_mobile=mob, has_touch=mob, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(CLOCK % json.dumps(day + "T21:00:00+04:00"))
                ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
                pg = ctx.new_page(); nm = f"{k}-{th}-{w}"
                try:
                    pg.goto(base + "/ramadan/?today=" + day, wait_until="load"); pg.wait_for_timeout(2500)
                    pg.add_style_tag(content=".rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important}")
                    res[nm] = pg.evaluate(DUMP)
                    pg.screenshot(path=f"{out}/rp-{nm}.png", full_page=True)
                    if mob and th == "light":
                        pg.evaluate("window.scrollTo(0, 900)"); pg.wait_for_timeout(500)
                        pg.screenshot(path=f"{out}/rp-{nm}-dock.png")
                except Exception as e:
                    res[nm] = {"error": str(e)[:300]}
                ctx.close()
    b.close()
json.dump(res, open(f"{out}/rp.json", "w"), indent=1, ensure_ascii=False)
print("ok")
