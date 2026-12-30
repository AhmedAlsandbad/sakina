"""Spacing pass four, part two (row 111): the page's outline at 390 and 1440. For each page: top-level blocks
(header, breadcrumb, heading, each section of the article, related links, report link, footer and what is inside it,
tab bar) with their tops, bottoms and the gap to the one before, so the section gaps can be read straight off."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FLAT = "*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important}"
OUT = r"""() => { const vis = el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') return false; const r = el.getBoundingClientRect(); return r.height >= 8 && r.width >= 30; };
  const name = c => c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (typeof c.className === 'string' && c.className.trim() ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const rows = []; const add = (el, lvl) => { const r = el.getBoundingClientRect(); rows.push({ n: '  '.repeat(lvl) + name(el), t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), x: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22) }); };
  const expand = (el, lvl) => { [...el.children].filter(vis).forEach(c => { add(c, lvl); const big = c.getBoundingClientRect().height > 260 && c.children.length > 1 && lvl < 3 && !/\b(box|card|quran|tb-card|quiz-card)\b/.test(c.className || '') ; if (big || c.matches('main,article,.view:not([hidden]),.seo-content,footer,.hub,#v-home')) expand(c, lvl + 1); }); };
  expand(document.body, 0);
  const tab = document.querySelector('.tabbar,nav.tabs,.bottom-nav,#tabbar'); const tr = tab && tab.getBoundingClientRect();
  return { rows, H: document.documentElement.scrollHeight, tab: tr ? Math.round(tr.height) : 0 }; }"""
pages = ["/", "/quran/", "/mushaf/", "/reciters/", "/reciters/mahmoud-khalil-al-husary/", "/radio/", "/ruqyah/", "/adhkar/", "/adhkar/morning/",
         "/prayer-times/", "/prayer-times/dubai/", "/weekly-wird/", "/ramadan/", "/surahs/al-kahf/", "/surahs/", "/tasbih/", "/memorization-quiz/",
         "/progress/", "/about/", "/why-sakina/", "/en/"]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((390, 844), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % "light")
        for url in pages:
            pg = ctx.new_page(); nm = f"{w}-{(url.strip('/').replace('/', '_') or 'home')}"
            try:
                pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(2200); pg.add_style_tag(content=FLAT); pg.wait_for_timeout(300)
                res[nm] = pg.evaluate(OUT)
                pg.screenshot(path=f"{out}/s5-{nm}.png", full_page=True)
            except Exception as e:
                res[nm] = {"error": str(e)[:300]}
            pg.close()
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp5.json", "w"), indent=0, ensure_ascii=False)
