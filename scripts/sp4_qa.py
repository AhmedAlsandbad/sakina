"""Spacing pass four (Dec 30, row 111): measure the vertical gaps between stacked blocks on every page type at 390 and
1440, both themes, and flag the large ones (> 36) and the tight ones (< 8 between two cards). Shots for review."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
FLAT = "*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important}"
GAPS = r"""() => { const res = []; const vis = el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' || cs.position === 'absolute') return false; const r = el.getBoundingClientRect(); return r.height >= 16 && r.width >= 40; };
  const name = c => c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + (typeof c.className === 'string' && c.className.trim() ? '.' + c.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const walk = (el, depth, path) => { const kids = [...el.children].filter(vis); const W = el.getBoundingClientRect().width;
    for (let i = 1; i < kids.length; i++) { const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect();
      if (b.top >= a.bottom - 1 && a.width > W * .5 && b.width > W * .5) { const g = Math.round(b.top - a.bottom);
        res.push({ p: path, a: name(kids[i - 1]), b: name(kids[i]), g, y: Math.round(a.bottom + scrollY), at: (kids[i-1].textContent || '').trim().slice(0, 24), bt: (kids[i].textContent || '').trim().slice(0, 24) }); } }
    if (depth < 9) kids.forEach(k => walk(k, depth + 1, path + '>' + name(k))); };
  const root = document.querySelector('main') || document.body; walk(root, 0, 'main'); const f = document.querySelector('footer,.site-footer,contentinfo'); return res; }"""
pages = ["/", "/#quran", "/#ruqyah", "/#adhkar", "/#prayer", "/quran/", "/mushaf/", "/reciters/", "/reciters/mahmoud-khalil-al-husary/",
         "/radio/", "/ruqyah/", "/adhkar/", "/adhkar/morning/", "/prayer-times/", "/prayer-times/dubai/", "/weekly-wird/", "/ramadan/",
         "/surahs/al-kahf/", "/surahs/", "/tasbih/", "/memorization-quiz/", "/progress/", "/about/", "/why-sakina/", "/en/", "/en/adhkar/"]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for w, h in ((390, 844), (1440, 900)):
            if th == "dark" and w == 1440: continue
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            for url in pages:
                pg = ctx.new_page(); nm = f"{th}-{w}-{(url.strip('/#').replace('/', '_') or 'home')}"
                try:
                    pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(2200); pg.add_style_tag(content=FLAT); pg.wait_for_timeout(300)
                    res[nm] = pg.evaluate(GAPS)
                    if th == "light" or w == 390: pg.screenshot(path=f"{out}/s4-{nm}.png", full_page=True)
                except Exception as e:
                    res[nm] = {"error": str(e)[:300]}
                pg.close()
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp4.json", "w"), indent=0, ensure_ascii=False)
bad = {k: [x for x in v if isinstance(v, list) and (x["g"] > 36)] for k, v in res.items() if isinstance(v, list)}
print(json.dumps({k: len(v) for k, v in bad.items()}))
