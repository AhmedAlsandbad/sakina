"""Spacing pass part three (Dec 26): the leftovers. Dumps every visible element (depth 6) under the parts being fixed,
with rects and font sizes, and takes shots, so each gap can be read off and checked."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FLAT = "*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important}"
DUMP = r"""(sel) => { const root = document.querySelector(sel); if (!root) return null;
  const walk = (el, depth) => { const out = []; [...el.children].forEach(c => { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') return; const r = c.getBoundingClientRect(); if (r.height < 2) return;
      const nm = c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
      out.push({ n: nm, t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), d: depth, fs: cs.fontSize, fw: cs.fontWeight, bd: cs.borderTopWidth, bg: cs.backgroundColor, txt: (c.childElementCount ? '' : (c.textContent || '').trim().slice(0, 20)) });
      if (depth < 6) out.push(...walk(c, depth + 1)); }); return out; };
  return walk(root, 0); }"""
plan = [("/#ruqyah", "#v-ruqyah", None), ("/#adhkar", "#v-adhkar", None), ("/#prayer", ".why-sakina", None), ("/#quran", "#v-quran", "listen"),
        ("/#quran", "#v-quran", "search"), ("/tasbih/", "main", None), ("/weekly-wird/", "main", None), ("/memorization-quiz/", "main", None)]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % th)
        for url, sel, mode in plan:
            pg = ctx.new_page(); nm = f"{th}-{(url.strip('/#').replace('/', '_') or 'home')}{'-' + mode if mode else ''}"
            try:
                pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(2500); pg.add_style_tag(content=FLAT)
                if mode == "listen": pg.click("#qListen"); pg.wait_for_timeout(800)
                if mode == "search":
                    pg.click("#qListen"); pg.wait_for_timeout(500); pg.fill("#ayahSearch input, #ayahSearch [type=search]", "الرحمن"); pg.wait_for_timeout(2500)
                res[nm] = pg.evaluate(DUMP, sel)
                pg.screenshot(path=f"{out}/s3-{nm}.png", full_page=True)
                if url == "/#ruqyah" and th == "light":
                    pg.click("#rPlay"); pg.wait_for_timeout(2500)
                    res[nm + "-playing"] = pg.evaluate(DUMP, sel)
                    pg.screenshot(path=f"{out}/s3-{nm}-playing.png", full_page=True)
            except Exception as e:
                res[nm] = {"error": str(e)[:300]}
            pg.close()
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp3.json", "w"), indent=1, ensure_ascii=False)
print("ok")
