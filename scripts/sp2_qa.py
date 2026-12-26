"""Spacing pass part two (Dec 26): the app tabs, English home and desktop. Dumps each view's blocks with the gaps
between them (visual order) and takes shots, so every audit row can be checked."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FLAT = "*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important}"
DUMP = r"""(sel) => { const root = document.querySelector(sel); if (!root) return null;
  const walk = (el, depth) => { const out = []; [...el.children].forEach(c => { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') return; const r = c.getBoundingClientRect(); if (r.height < 2) return;
      const nm = c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
      out.push({ n: nm, t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), d: depth, mt: cs.marginTop, mb: cs.marginBottom, txt: (c.textContent || '').trim().slice(0, 24) });
      if (depth < 2 && r.height > 120) out.push(...walk(c, depth + 1)); }); return out; };
  return walk(root, 0); }"""
plan = [("/#quran", "#v-quran", "listen"), ("/#quran", "#v-quran", "read"), ("/#adhkar", "#v-adhkar", None), ("/#prayer", "#v-prayer", None), ("/#ruqyah", "#v-ruqyah", None), ("/en/", "main", None), ("/tasbih/", "main", None), ("/prayer-times/dubai/", "main", None), ("/adhkar/evening/", "main", None), ("/radio/", "main", None), ("/en/radio/", "main", None)]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for w in ((390, 1440) if th == "light" else (390,)):
            mob = w < 900
            ctx = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, device_scale_factor=1, is_mobile=mob, has_touch=mob, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            for url, sel, mode in plan + ([("/", "#v-radio", None)] if not mob else []):
                pg = ctx.new_page(); nm = f"{th}-{w}-{(url.strip('/#').replace('/', '_') or 'home')}{'-' + mode if mode else ''}"
                try:
                    pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(2500); pg.add_style_tag(content=FLAT)
                    if mode == "read": pg.click("#qRead"); pg.wait_for_timeout(1500)
                    if mode == "listen": pg.click("#qListen"); pg.wait_for_timeout(800)
                    res[nm] = pg.evaluate(DUMP, sel)
                    pg.screenshot(path=f"{out}/s2-{nm}.png", full_page=True)
                except Exception as e:
                    res[nm] = {"error": str(e)[:200]}
                pg.close()
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp2.json", "w"), indent=1, ensure_ascii=False)
print("ok")
