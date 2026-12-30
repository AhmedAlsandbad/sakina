"""Row 121: the mushaf's full screen at his phone's sizes (Chrome on iPhone with both bars 393x695, Safari 393x659,
installed app 393x852 with notch and home bar). With the tools shown and after they hide: where the page, its frame,
the top bar and the tools sit, and how much of the height and width the page uses. Also the listen tool's state while
a surah plays."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:mushafPage',405);localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('light'))}catch(e){}"
SAFE = "document.documentElement.style.setProperty('--qa-safe','1')"
M = """() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return 'hidden'; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  return { vw: innerWidth, vh: innerHeight, ui: document.documentElement.classList.contains('mx-ui'), focus: document.documentElement.classList.contains('read-focus'),
    art: r('#qReading .mushaf-art'), sheet: r('#qReading .mushaf-sheet'), page: r('#qReading .mushaf-page'), top: r('#mxTop'), bot: r('#mxBot'), pill: r('#mxBot .mx-pills, .mx-pp'), slider: r('#mxBot input[type=range]'),
    listen: (document.querySelector('#mxBot [data-mx="listen"]') || {}).textContent, listenCls: (document.querySelector('#mxBot [data-mx="listen"]') || {}).className, meta: (document.getElementById('mxMeta') || {}).textContent, lay: [ '#qReading', '#qReading>.reading-layout', '#qReading .mushaf-stage, #qReading .mushaf-view', '#qReading .mushaf-art-host' ].map(s => { const e = document.querySelector(s); if (!e) return [s, null]; const b = e.getBoundingClientRect(), c = getComputedStyle(e); return [s, Math.round(b.top), Math.round(b.bottom), c.display, c.flexDirection, c.justifyContent, c.alignItems, c.marginTop, c.marginBottom, c.paddingTop, c.paddingBottom, c.height, c.minHeight]; }) }; }"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, w, h in (("chrome-ios", 393, 695), ("safari", 393, 659), ("installed", 393, 852), ("small", 375, 600), ("c500", 500, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(INIT); pg = ctx.new_page()
        pg.goto(base + "/?quran=read#quran", wait_until="load"); pg.wait_for_selector("#qReading .mushaf-art", timeout=25000); pg.wait_for_timeout(1200)
        pg.evaluate("() => document.getElementById('readFocus').click()"); pg.wait_for_timeout(1200)
        res[name + "-ui"] = pg.evaluate(M); pg.screenshot(path=f"{out}/fs-{name}-ui.png")
        pg.wait_for_timeout(5500); res[name + "-quiet"] = pg.evaluate(M); pg.screenshot(path=f"{out}/fs-{name}-quiet.png")
        pg.evaluate("() => document.getElementById('qReading').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); pg.wait_for_timeout(700)
        res[name + "-tap"] = pg.evaluate(M); pg.screenshot(path=f"{out}/fs-{name}-tap.png")
        pg.evaluate("() => document.getElementById('qReading').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); pg.wait_for_timeout(700)
        res[name + "-tap2"] = pg.evaluate(M)
        if name == "chrome-ios":
            pg.evaluate("() => { const b = document.querySelector('#mxBot [data-mx=\"listen\"]'); if (b) b.click(); }"); pg.wait_for_timeout(3000)
            res[name + "-playing"] = pg.evaluate(M); pg.screenshot(path=f"{out}/fs-{name}-playing.png")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/fs.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
