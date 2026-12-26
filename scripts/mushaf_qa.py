"""Mushaf check (Dec 26). Full screen and normal view at phone widths with a short in-app-browser height, landscape and
desktop: the drawn page stays inside the screen and its viewBox holds the whole drawn page (so no line can be cut); the
controls show and hide; tapping an ayah opens the ayah bar with whole labels; the tafsir opens in its own sheet with its
heading in view; the ribbon goes on the page; the index sheet opens; swipe turns the page."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1], sys.argv[2]
res = {}
PAGE = r"""() => { const vw = innerWidth, vh = innerHeight, out = [];
  document.querySelectorAll('#qReading .mushaf-art').forEach(svg => { const r = svg.getBoundingClientRect();
    let ok = null, vb = (svg.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number);
    try { const b = svg.getBBox(); ok = vb.length === 4 && vb[0] <= b.x + .01 && vb[1] <= b.y + .01 && vb[0] + vb[2] >= b.x + b.width - .01 && vb[1] + vb[3] >= b.y + b.height - .01; } catch (e) {}
    out.push({ l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), inX: r.left >= -0.5 && r.right <= vw + 0.5, contentInBox: ok }); });
  const vis = id => { const e = document.getElementById(id); if (!e || e.hidden) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { op: +s.opacity, t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; };
  const cut = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.textContent.trim());
  return { vw, vh, sw: document.documentElement.scrollWidth, pages: out, top: vis('mxTop'), bot: vis('mxBot'), bar: vis('ayahBar'), sheet: vis('mxSheet'), ui: document.documentElement.classList.contains('mx-ui'),
    title: (document.getElementById('mxSurah') || {}).textContent, meta: (document.getElementById('mxMeta') || {}).textContent, barCut: cut('#ayahBar .ab-row button span'), toolCut: cut('#mxBot .mx-tools button span'),
    tafsir: (() => { const p = document.getElementById('tafsirPanel'); if (!p || !p.classList.contains('tafsir-open')) return null; const r = p.getBoundingClientRect(), h = p.querySelector('.tp-ref'), c = document.getElementById('tafsirClose');
      return { t: Math.round(r.top), b: Math.round(r.bottom), pos: getComputedStyle(p).position, ref: h && h.textContent, refTop: h && Math.round(h.getBoundingClientRect().top), closeVisible: c ? c.getBoundingClientRect().top >= r.top - 1 && c.getBoundingClientRect().bottom <= vh : null, mode: p.dataset.mode }; })() }; }"""
def ctx_for(b, w, h, theme="light", page=77, mobile=True):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
    c.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:mushafPage',%d);localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % (page, theme))
    return c
def open_reader(pg):
    pg.goto(base + "/?quran=read#quran", wait_until="load")
    pg.wait_for_selector("#qReading .mushaf-art", timeout=25000); pg.wait_for_timeout(900)
TAP = "() => { const p = document.querySelector('#qReading .ayahPolygon[ayah=\"3\"]') || document.querySelector('#qReading .ayahPolygon'); p.dispatchEvent(new MouseEvent('click', { bubbles: true })); }"
with sync_playwright() as p:
    b = p.chromium.launch()
    sizes = [(320, 568), (320, 640), (375, 640), (390, 664), (390, 844), (393, 640), (430, 740), (844, 390), (1280, 800)]
    for w, h in sizes:
        for pg_n in ((1, 2, 77, 78, 604) if w in (390, 844) else (1, 77, 604)):
            mobile = w < 1000
            ctx = ctx_for(b, w, h, page=pg_n, mobile=mobile); pg = ctx.new_page(); key = f"{w}x{h}-p{pg_n}"
            try:
                open_reader(pg)
                res[key + "-normal"] = pg.evaluate(PAGE)
                if pg_n == 77 and w in (320, 390, 1280): pg.screenshot(path=f"{out}/normal-{w}.png")
                pg.evaluate("() => document.getElementById('readFocus').click()"); pg.wait_for_timeout(900)
                res[key + "-full-ui"] = pg.evaluate(PAGE)
                if pg_n in (77, 78): pg.screenshot(path=f"{out}/full-ui-{w}x{h}-p{pg_n}.png")
                pg.wait_for_timeout(4600)
                res[key + "-full-quiet"] = pg.evaluate(PAGE)
                if pg_n == 77: pg.screenshot(path=f"{out}/full-quiet-{w}x{h}.png")
                if pg_n == 77:
                    pg.evaluate(TAP); pg.wait_for_timeout(500)
                    res[key + "-bar"] = pg.evaluate(PAGE); pg.screenshot(path=f"{out}/bar-{w}x{h}.png")
                    pg.evaluate("() => document.querySelector('#ayahBar [data-ab=\"tafsir\"]').click()"); pg.wait_for_timeout(2500)
                    res[key + "-tafsir"] = pg.evaluate(PAGE)
                    res[key + "-tafsir-text"] = pg.evaluate("() => ({ start: (document.getElementById('tafsirText') || {}).textContent.slice(0, 40), lit: [...document.querySelectorAll('#qReading .ayahPolygon')].filter(p => +p.getAttribute('fill-opacity') > 0).map(p => p.getAttribute('surah') + ':' + p.getAttribute('ayah')) })")
                    pg.screenshot(path=f"{out}/tafsir-{w}x{h}.png")
                    pg.evaluate("() => document.getElementById('tafsirClose').click()"); pg.wait_for_timeout(300)
                    pg.evaluate(TAP); pg.wait_for_timeout(400)
                    pg.evaluate("() => document.querySelector('#ayahBar [data-ab=\"ribbon\"]').click()"); pg.wait_for_timeout(400)
                    res[key + "-ribbon"] = pg.evaluate("() => ({ sheet: !!document.querySelector('#qReading .mushaf-sheet.has-ribbon'), stored: localStorage.getItem('sakina:ayahMarks') })")
                    pg.evaluate("() => document.getElementById('qReading').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); pg.wait_for_timeout(400)
                    res[key + "-tap-ui"] = pg.evaluate("() => document.documentElement.classList.contains('mx-ui')")
                    pg.evaluate("() => document.querySelector('#mxBot [data-mx=\"index\"]').click()"); pg.wait_for_timeout(900)
                    res[key + "-index"] = pg.evaluate(PAGE); pg.screenshot(path=f"{out}/index-{w}x{h}.png")
                    pg.evaluate("() => { const b = document.querySelector('#mxSheetBody [data-go=\"293\"]'); if (b) b.click(); }"); pg.wait_for_timeout(1800)
                    res[key + "-after-index"] = pg.evaluate("() => (document.getElementById('mxMeta') || {}).textContent")
                    if mobile:
                        pg.evaluate("""() => { const h = document.getElementById('readingVerses'); const t = (type, x) => h.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 })], changedTouches: [new Touch({ identifier: 1, target: h, clientX: x, clientY: 300 })] })); t('touchstart', 100); t('touchend', 280); }""")
                        pg.wait_for_timeout(1500)
                        res[key + "-swipe"] = pg.evaluate("() => (document.getElementById('mxMeta') || {}).textContent")
                pg.evaluate("() => document.getElementById('readExit').click()"); pg.wait_for_timeout(500)
                res[key + "-exit"] = pg.evaluate("() => ({ focus: document.documentElement.classList.contains('read-focus'), scrollW: document.documentElement.scrollWidth, vw: innerWidth })")
                if pg_n == 77 and w == 390:
                    pg.evaluate(TAP); pg.wait_for_timeout(500)
                    res[key + "-normal-bar"] = pg.evaluate(PAGE); pg.screenshot(path=f"{out}/normal-bar-390.png")
                    pg.evaluate("() => document.querySelector('#ayahBar [data-ab=\"words\"]').click()"); pg.wait_for_timeout(3000)
                    res[key + "-words"] = pg.evaluate(PAGE); pg.screenshot(path=f"{out}/words-390.png")
            except Exception as e:
                res[key] = {"error": str(e)[:300]}
            ctx.close()
    for th in ("dark", "tahajjud"):
        ctx = ctx_for(b, 390, 664, theme="dark", page=77)
        if th == "tahajjud": ctx.add_init_script("try{localStorage.setItem('sakina:tahajjud','true')}catch(e){}")
        pg = ctx.new_page()
        try:
            open_reader(pg); pg.evaluate("() => document.getElementById('readFocus').click()"); pg.wait_for_timeout(900)
            pg.screenshot(path=f"{out}/full-{th}.png"); res["theme-" + th] = pg.evaluate(PAGE)
            pg.evaluate("() => document.getElementById('readExit').click()"); pg.wait_for_timeout(700)
            pg.evaluate("() => document.querySelector('#qReading .mushaf-sheet').scrollIntoView({ block: 'start' })"); pg.wait_for_timeout(400)
            pg.screenshot(path=f"{out}/normal-{th}.png")
        except Exception as e:
            res["theme-" + th] = {"error": str(e)[:200]}
        ctx.close()
    # row 34: an item without a reciter id (as the adhkar by العفاسي) still shows the reciter's photo in the player
    ctx = ctx_for(b, 390, 844, page=77); pg = ctx.new_page()
    try:
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(5000)
        pg.evaluate("() => window.sakinaApp && sakinaApp.playItems([{ kind: 'file', key: 'qa:alafasy', title: 'أذكار الصباح', sub: 'مشاري العفاسي', eyebrow: 'أذكار مسموعة', url: '/offline.html' }], 0)"); pg.wait_for_timeout(1200)
        res["photo-no-rec"] = pg.evaluate("() => document.getElementById('sheet').dataset.photo || ''")
    except Exception as e: res["photo-no-rec"] = "error " + str(e)[:150]
    ctx.close()
    b.close()
bad = []
for k, v in res.items():
    if not isinstance(v, dict): continue
    if v.get("error"): bad.append(k); continue
    if any((not x.get("inX")) or x.get("contentInBox") is False for x in v.get("pages", [])): bad.append(k)
    if v.get("barCut") or v.get("toolCut"): bad.append(k + ":cut")
    if k.endswith("-full-ui") and v.get("top") and v.get("bot") and v.get("pages"):
        if any(x["t"] < v["top"]["b"] - 1 or x["b"] > v["bot"]["t"] + 1 for x in v["pages"]): bad.append(k + ":under-bars")
    if v.get("sw") and v.get("vw") and v["sw"] > v["vw"] + 1: bad.append(k + ":overflow")
res["_bad"] = bad
json.dump(res, open(f"{out}/mushaf.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
