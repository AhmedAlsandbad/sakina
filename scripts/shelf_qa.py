"""Reciter shelves (Dec 26): shots of every shelf in the Listen tab at 320 and 390, Paper and Night, with the long-name
cards up close, and for every card the top of the name, the count line and the buttons, and whether the name is cut."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
LONG = ["علي بن عبدالرحمن الحذيفي", "محمد عبد العزيز حصان", "محمود خليل الحصري", "مشاري العفاسي"]
MEASURE = """() => [...document.querySelectorAll('#v-quran .rec-cell')].filter(c => c.closest('section')).map(c => {
  const card = c.querySelector('.rec-card'), t = card.getBoundingClientRect().top, b = card.querySelector('b'), s = card.querySelector('small'), a = c.querySelector('.rec-acts');
  const i = c.querySelector('img');
  return { shelf: c.closest('section').id, name: b ? b.textContent : null, photo: !!i, nameTop: Math.round(b.getBoundingClientRect().top - t),
    nameShown: b.getBoundingClientRect().width > 4, cut: b.scrollHeight > b.clientHeight + 1, smallTop: Math.round(s.getBoundingClientRect().top - t),
    actsTop: a ? Math.round(a.getBoundingClientRect().top - t) : null, nameW: Math.round(b.getBoundingClientRect().width), cardW: Math.round(card.getBoundingClientRect().width), ws: getComputedStyle(b).whiteSpace, artBottom: Math.round(c.querySelector('.rec-art').getBoundingClientRect().bottom - t) }; })"""
res = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (320, 390):
        for th in ("light", "dark"):
            ctx = br.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page()
            pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
            try: pg.click("#qListen"); pg.wait_for_timeout(2500)
            except Exception: pass
            pg.evaluate("document.querySelectorAll('#v-quran img').forEach(i => i.loading = 'eager')"); pg.wait_for_timeout(2500)
            res[f"{w}-{th}"] = pg.evaluate(MEASURE)

            res[f"dbg-{w}-{th}"] = pg.evaluate("""() => { const c = document.querySelector('#pioneersShelf .rec-cell'); const b = c.querySelector('.rec-card>b'); const cs = getComputedStyle(b);
              const r = document.createRange(); r.selectNodeContents(b); const rr = [...r.getClientRects()].map(x => [Math.round(x.left), Math.round(x.width), Math.round(x.top)]);
              const anc = []; let n = b; while (n && n.tagName !== 'SECTION') { const s = getComputedStyle(n); anc.push([n.className || n.tagName, s.transform, s.width, s.display, s.zoom]); n = n.parentElement; }
              return { html: c.outerHTML.slice(0, 1500), rects: rr, b: [b.getBoundingClientRect().left, b.getBoundingClientRect().width], disp: cs.display, clamp: cs.webkitLineClamp, tw: cs.textWrap || cs.textWrapMode, wb: cs.wordBreak, ow: cs.overflowWrap, fs: cs.fontSize, ff: cs.fontFamily, anc: anc }; }""")
            for sid in ("pioneersShelf", "greatsShelf"):
                el = pg.query_selector("#" + sid)
                if el and el.is_visible():
                    el.scroll_into_view_if_needed(); pg.wait_for_timeout(1200)
                    el.screenshot(path=f"{out}/shelf-{w}-{th}-{sid}.png")
            for k, nm in enumerate(LONG):
                h = pg.evaluate_handle("(nm) => [...document.querySelectorAll('#v-quran section .rec-cell')].find(c => (c.querySelector('b') || {}).textContent === nm)", nm)
                el = h.as_element()
                if el:
                    sec = el.evaluate_handle("c => c.closest('section')").as_element()
                    el.evaluate("c => c.scrollIntoView({ inline: 'center', block: 'center' })"); pg.wait_for_timeout(1500)
                    sec.screenshot(path=f"{out}/long-{w}-{th}-{k}.png")
            ctx.close()
    br.close()
json.dump(res, open(f"{out}/shelf.json", "w"), indent=1, ensure_ascii=False)
