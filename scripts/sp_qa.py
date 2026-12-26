"""Spacing pass (Dec 26): measure the gaps the audit lists, and take page shots at 390 (Paper and Night)."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
HOME = r"""() => { const kids = [...document.querySelectorAll('#v-radio > *')].filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && e.getBoundingClientRect().height > 2; });
  const out = []; let prev = null;
  kids.forEach(e => { const r = e.getBoundingClientRect(); const nm = (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').slice(0, 2).join('.');
    out.push([nm, Math.round(r.top + scrollY), Math.round(r.height), prev ? Math.round(r.top - prev.bottom) : null]); prev = r; });
  return out; }"""
INNER = r"""() => { const R = e => e.getBoundingClientRect(); const res = {};
  const dl = document.querySelector('.daily-links'); if (dl && dl.previousElementSibling) res.daily = Math.round(R(dl).top - R(dl.previousElementSibling).bottom);
  const sh = [...document.querySelectorAll('.seo-share .seo-share-btn')]; if (sh.length) res.shareRows = new Set(sh.map(b => Math.round(R(b).top))).size, res.shareH = Math.round(R(sh[0]).height);
  const h3 = [...document.querySelectorAll('.seo-content h3')].slice(1, 3).map(h => { const p = h.previousElementSibling; return p ? Math.round(R(h).top - R(p).bottom) : null; }); res.h3 = h3;
  const lbl = [...document.querySelectorAll('.tb-label,.quiz-label')].slice(0, 2).map(l => { const p = l.previousElementSibling, n = l.nextElementSibling; return [p ? Math.round(R(l).top - R(p).bottom) : null, n ? Math.round(R(n).top - R(l).bottom) : null]; }); res.labels = lbl;
  const pl = [...document.querySelectorAll('.seo-content p')].filter(p => p.querySelectorAll('a').length >= 1 && p.textContent.length > 80).slice(0, 1).map(p => { const rs = [...p.getClientRects()]; const lines = []; const rg = document.createRange(); rg.selectNodeContents(p); const rr = [...rg.getClientRects()].map(x => Math.round(x.top)); return [...new Set(rr)].sort((a, b) => a - b); });
  res.paraLines = pl[0] ? pl[0].slice(1).map((t, i) => t - pl[0][i]).filter(d => d > 3) : null;
  const b0 = document.querySelector('.seo-share .seo-share-btn'); if (b0) { const cs = getComputedStyle(b0); res.btnCs = [cs.display, cs.flexGrow, cs.minHeight, cs.height, cs.paddingTop, cs.fontSize, getComputedStyle(b0.parentElement).flexWrap, [...document.styleSheets].map(x => (x.href || 'inline').slice(-40))]; }
  res.overflowX = document.documentElement.scrollWidth > innerWidth + 1;
  return res; }"""
pages = ["/", "/surahs/al-kahf/", "/reciters/abdulbasit-abdulsamad/", "/ruqyah/", "/tasbih/", "/memorization-quiz/", "/about/", "/why-sakina/", "/radio/", "/prayer-times/dubai/", "/adhkar/evening/"]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for w in (390, 360):
            if w == 360 and th == "dark": continue
            ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            for path in pages:
                if w == 360 and path == "/": pass
                pg = ctx.new_page(); nm = f"{th}-{w}-{path.strip('/').replace('/', '_') or 'home'}"
                try:
                    pg.goto(base + path, wait_until="load"); pg.wait_for_timeout(2200)
                    pg.add_style_tag(content="*{animation-timeline:auto!important} .rv,.mo-rise,[class*=reveal]{opacity:1!important;transform:none!important;filter:none!important} *{scroll-behavior:auto!important}")
                    pg.evaluate("async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }")
                    pg.wait_for_timeout(600)
                    res[nm] = pg.evaluate(HOME) if path == "/" else pg.evaluate(INNER)
                    if w == 390: pg.screenshot(path=f"{out}/sp-{nm}.png", full_page=True)
                except Exception as e:
                    res[nm] = {"error": str(e)[:200]}
                pg.close()
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/sp.json", "w"), indent=1, ensure_ascii=False)
print("ok")
