"""Reciter shelves with the new Commons photos (Dec 26): shots of «كبار القرّاء» and «قرّاء الرعيل الأول», Paper and
Night, and a list of which cards carry a photo and whether each image loaded."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % th)
        pg = ctx.new_page()
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
        try: pg.click("#qListen"); pg.wait_for_timeout(2500)
        except Exception: pass
        res[th] = pg.evaluate("""() => [...document.querySelectorAll('#pioneersShelf .rec-cell, #greatsShelf .rec-cell')].map(c => {
          const i = c.querySelector('img'); return { shelf: c.closest('section').id, name: (c.querySelector('b') || {}).textContent, img: i ? i.getAttribute('src') : null, ok: i ? (i.complete && i.naturalWidth > 0) : null, smallTop: Math.round(c.querySelector('small').getBoundingClientRect().top - c.querySelector('.rec-card').getBoundingClientRect().top), artBottom: Math.round(c.querySelector('.rec-art').getBoundingClientRect().bottom - c.querySelector('.rec-card').getBoundingClientRect().top) }; })""")
        for sid in ("pioneersShelf", "greatsShelf"):
            el = pg.query_selector("#" + sid)
            if el and el.is_visible():
                el.scroll_into_view_if_needed(); pg.wait_for_timeout(1200)
                pg.evaluate(f"document.querySelectorAll('#{sid} img').forEach(i => i.loading = 'eager')"); pg.wait_for_timeout(1500)
                el.screenshot(path=f"{out}/shelf-{th}-{sid}.png")
        for k, nm in enumerate(["محمد رفعت", "حجاج الهنداوي", "كامل يوسف البهتيمي", "راغب مصطفى غلوش", "أبو العينين شعيشع"]):
            h = pg.evaluate_handle("(nm) => [...document.querySelectorAll('#pioneersShelf .rec-cell')].find(c => (c.querySelector('b') || {}).textContent === nm)", nm)
            el = h.as_element()
            if el:
                el.evaluate("c => { c.scrollIntoView({ inline: 'center', block: 'center' }); const i = c.querySelector('img'); if (i) i.loading = 'eager'; }"); pg.wait_for_timeout(1500)
                el.screenshot(path=f"{out}/card-{th}-{k}.png")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/shelf.json", "w"), indent=1, ensure_ascii=False)
