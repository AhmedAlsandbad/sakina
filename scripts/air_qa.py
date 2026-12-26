"""«على الهواء» with the official schedules (row 9): the card for Cairo (programme now, then the station), Riyadh and
Abu Dhabi, at 320 and 390, Paper and Night; then the shelf shots (shelf_qa.py)."""
import json, sys, subprocess
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
res = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in (320, 390):
        for th in ("light", "dark"):
            ctx = br.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page()
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
            for st in ("cairo", "riyadh", "abudhabi"):
                try:
                    pg.evaluate("(st) => { const b = document.querySelector('#stations [data-st=\"' + st + '\"]'); const c = b && (b.closest('.station-fav') || b); if (c) c.scrollIntoView({ inline: 'center', block: 'center' }); document.getElementById('stations').dispatchEvent(new Event('scroll')); }", st)
                    pg.wait_for_timeout(1200)
                    pg.wait_for_function("(st) => (document.getElementById('onAir') || {}).dataset && document.getElementById('onAir').dataset.st === st", arg=st, timeout=9000)
                    a = pg.query_selector("#onAir")
                    a.scroll_into_view_if_needed(); pg.wait_for_timeout(500)
                    res[f"{w}-{th}-{st}"] = pg.evaluate("() => { const a = document.getElementById('onAir'); return { st: a.dataset.st, prog: a.classList.contains('has-prog'), title: a.querySelector('.oa-title').textContent, sub: a.querySelector('.oa-sub').textContent, state: a.querySelector('.oa-state').textContent, h: Math.round(a.getBoundingClientRect().height) }; }")
                    a.screenshot(path=f"{out}/air-{w}-{th}-{st}.png")
                except Exception as e: res[f"{w}-{th}-{st}"] = {"err": str(e)[:200]}
            ctx.close()
    br.close()
json.dump(res, open(f"{out}/air.json", "w"), indent=1, ensure_ascii=False)

