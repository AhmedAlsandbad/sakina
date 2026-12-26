"""Row 27 (Dec 26): save a surah from a reciter's list, then play it with the network off. Writes off.json and shots."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = open("scripts/b_qa.py").read().split('SEED = """')[1].split('"""')[0]
res = {"steps": []}
def note(k, v): res["steps"].append([k, v]); print(k, v)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    for th in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(SEED % th)
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and note("console", m.text[:200]))
        try:
            pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3000)
            note(th + " fonts", pg.evaluate("""(() => { const out = {}; for (const id of ['#v-ruqyah .sh>h2', '#whyTitle', '#v-prayer .sh>h2', '#v-quran .sh>h2', '#discoverTitle']) { const e = document.querySelector(id); if (e) out[id] = getComputedStyle(e).fontFamily.split(',')[0] + ' ' + getComputedStyle(e).fontWeight; }
              out.loaded = document.fonts.check('600 20px "El Messiri"', 'سكينة'); out.list = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight).join(', '); return out; })()"""))
            pg.click("#qListen"); pg.wait_for_timeout(1500)
            pg.locator("[data-rec]").first.click(); pg.wait_for_timeout(2500)
            note(th + " reciter", pg.evaluate("document.querySelector('#recName').textContent"))
            pg.wait_for_selector("#saveMode:not([hidden])", timeout=15000)
            pg.screenshot(path=f"{out}/off-{th}-1-list.png")
            pg.click("#saveMode"); pg.wait_for_timeout(4000)
            note(th + " mode", pg.evaluate("[document.querySelector('#qReciter').className, document.querySelector('#saveHint').textContent, document.querySelector('#saveMode').getAttribute('aria-pressed')]"))
            pg.screenshot(path=f"{out}/off-{th}-2-savemode.png")
            if th == "light":
                n = pg.evaluate("(() => { const l = [...document.querySelectorAll('#suraList .sura')].map(b => +b.dataset.sura); return l.includes(108) ? 108 : l[l.length - 1]; })()")
                row = f'#suraList .sura[data-sura="{n}"]'
                pg.locator(row).scroll_into_view_if_needed(); pg.click(row)
                for i in range(40):
                    pg.wait_for_timeout(1500)
                    st = pg.evaluate(f"(() => {{ const b = document.querySelector('{row}'); return [b.className, b.querySelector('.sv-ic').textContent]; }})()")
                    if i in (1, 3): pg.screenshot(path=f"{out}/off-{th}-3-saving.png")
                    if "saved" in st[0].split(): break
                note("saved row", st)
                note("index", pg.evaluate("localStorage.getItem('sakina:offlineSaved') || Object.keys(localStorage).filter(k => /offline/i.test(k)).map(k => k + '=' + localStorage.getItem(k).slice(0, 200)).join(' | ')"))
                pg.screenshot(path=f"{out}/off-{th}-4-saved.png")
                pg.click("#saveMode"); pg.wait_for_timeout(800)
                pg.screenshot(path=f"{out}/off-{th}-5-normal.png")
                ctx.set_offline(True); pg.wait_for_timeout(500)
                pg.click(row); pg.wait_for_timeout(6000)
                note("offline play", pg.evaluate("(() => { const a = document.getElementById('audio'); return { src: (a.currentSrc || a.src).slice(0, 30), t: a.currentTime, paused: a.paused, err: a.error && a.error.code, online: navigator.onLine }; })()"))
                pg.screenshot(path=f"{out}/off-{th}-6-offline-play.png")
                ctx.set_offline(False)
        except Exception as e:
            note(th + " error", str(e)[:300])
            try: pg.screenshot(path=f"{out}/off-{th}-err.png")
            except Exception: pass
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/off.json", "w"), indent=1, ensure_ascii=False)
