"""Rows 122 and 123 (his iPhone, Dec 30): home search on its own card with the tab bar and mini player away while
typing (no result, a reciter-like name, a real result), Paper and Night, morning and evening; the adhkar progress row
and the duas grid at 393, normal and large text."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 393, "height": 695}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % th); pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
        pg.click(".hub-find button, .hub-find [role=button], #hubSearch"); pg.wait_for_timeout(900)
        for q in ("محمد عباد", "الكهف"):
            pg.fill("#hubQ", q); pg.wait_for_timeout(900)
            res[f"{th}-{q}"] = pg.evaluate("""() => { const pn = document.querySelector('.hs-panel'), cs = getComputedStyle(pn), d = document.querySelector('#dock, .dock');
              return { kb: document.documentElement.classList.contains('kb-open'), dock: d ? getComputedStyle(d).display : null, bg: cs.backgroundColor, none: (document.querySelector('.hs-none') || {}).textContent || '', rec: (document.querySelector('.hs-res a[href^="/reciters/?q="]') || {}).href || '', rows: document.querySelectorAll('.hs-res .hs-row').length, resMax: getComputedStyle(document.querySelector('.hs-res')).maxHeight }; }""")
            pg.screenshot(path=f"{out}/r123-{th}-{len(q)}.png")
        pg.evaluate("document.activeElement.blur()"); pg.wait_for_timeout(400)
        res[f"{th}-blur"] = pg.evaluate("() => ({ kb: document.documentElement.classList.contains('kb-open'), dock: getComputedStyle(document.querySelector('#dock, .dock')).display })")
        ctx.close()
    for big in (False, True):
        ctx = b.new_context(viewport={"width": 393, "height": 760}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % "light")
        if big: ctx.add_init_script("try{localStorage.setItem('sakina:fontScale','1.25');localStorage.setItem('sakina:textSize',JSON.stringify('xl'))}catch(e){}")
        pg = ctx.new_page(); pg.goto(base + "/#adhkar", wait_until="load"); pg.wait_for_timeout(2500)
        if big: pg.evaluate("document.documentElement.style.fontSize='125%'")
        pg.wait_for_timeout(400)
        res[f"adhkar-big{big}"] = pg.evaluate("""() => { const r = s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
          const ov = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
          const prog = r('#adhProg'), acts = r('#v-adhkar .pr-acts'), ist = r('#v-adhkar .adh-more-grid a[href*="istikhara"]'), grid = r('#v-adhkar .adh-more-grid');
          return { prog, acts, overlap: ov(prog, acts), progText: (document.querySelector('#adhProg') || {}).textContent, ist, gridW: grid && grid[2] - grid[0], sx: document.documentElement.scrollWidth - innerWidth }; }""")
        el = pg.query_selector("#v-adhkar .progress-row")
        if el: el.scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.screenshot(path=f"{out}/r122-big{big}.png")
        g = pg.query_selector("#v-adhkar .adh-more")
        if g: g.screenshot(path=f"{out}/r122-grid-big{big}.png")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/r123.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False))
