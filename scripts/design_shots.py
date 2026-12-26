"""Design round shots (Dec 26): the prayer tab top in every sky, Paper and Night, a long city name and the largest
text; the home ayah-of-the-day card in Arabic and English at several times of day. Screenshots plus measurements:
overlaps between the sun/moon and the card text, the city selector's text against its arrow, tile heights, the
ayah card's buttons."""
import json, sys
from playwright.sync_api import sync_playwright
def init_js(at=None, theme=None, returning=False, big=False):
    s = []
    if at:
        s.append("""(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();""" % json.dumps(at))
    s.append("try{localStorage.setItem('sakina:tipsSeen','true');")
    if theme:
        s.append("localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify(%s));" % json.dumps(theme))
    if returning:
        s.append("""var d=new Date(),k=function(n){var x=new Date(d);x.setDate(x.getDate()-n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
localStorage.setItem('sakina:lastRead',JSON.stringify({s:17,a:105,t:Date.now()}));localStorage.setItem('sakina:mushafPage','293');
localStorage.setItem('sakina:qdays',JSON.stringify([k(0),k(1),k(2)]));localStorage.setItem('sakina:lastStation','1');""")
    s.append("}catch(e){}")
    if big:
        s.append("document.addEventListener('DOMContentLoaded',function(){document.documentElement.style.fontSize='200%'});")
    return "".join(s)


base, out = sys.argv[1].rstrip("/"), sys.argv[2]
PM = r"""() => {
  const q = s => document.querySelector(s), R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return {t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right)}; };
  const ov = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const txt = e => { if (!e) return null; const g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()]; if (!rs.length) return null; return {t: Math.round(Math.min(...rs.map(r => r.top))), b: Math.round(Math.max(...rs.map(r => r.bottom))), l: Math.round(Math.min(...rs.map(r => r.left))), r: Math.round(Math.max(...rs.map(r => r.right)))}; };
  const orb = R(q('#pHero .p-orb')), sel = q('#pCity'), cs = sel && getComputedStyle(sel);
  const tiles = [...document.querySelectorAll('#pTimes .time')].map(e => Math.round(e.getBoundingClientRect().height));
  const out = { sky: q('#pHero') && q('#pHero').dataset.sky, date: q('#pDate') && q('#pDate').textContent, city: sel && sel.selectedOptions[0] && sel.selectedOptions[0].textContent,
    loc: R(q('.p-loc')), sel: R(sel), selScroll: sel && [sel.scrollWidth, sel.clientWidth], selPad: cs && [cs.paddingLeft, cs.paddingRight], chev: R(q('.p-loc-chev')), pin: R(q('.p-loc-pin')), geo: R(q('#pGeo')),
    h2: R(q('#v-prayer>.sh>h2')), hero: R(q('#pHero')), orb, pill: txt(q('#pDate')), pillBox: R(q('#pDate')), next: txt(q('#pNext')), left: txt(q('#pLeft')), count: txt(q('#pCount')), at: txt(q('#pAt')), tiles,
    chip: q('#prayerBar') && getComputedStyle(q('#prayerBar')).display, vw: innerWidth };
  out.orbHits = ['pill', 'next', 'left', 'count', 'at'].filter(k => ov(orb && {l: orb.l - 6, r: orb.r + 6, t: orb.t - 6, b: orb.b + 6}, out[k]));
  out.overflowX = document.documentElement.scrollWidth > innerWidth;
  return out; }"""
AM = r"""() => {
  const q = s => document.querySelector(s), R = e => { if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? {t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width)} : null; };
  const card = q('#ayahDay'), acts = [...document.querySelectorAll('#ayahDay .ayah-day-acts > *')].filter(e => !e.hidden).map(e => ({ id: e.id || e.className, txt: e.textContent.trim(), box: R(e), fits: e.scrollWidth <= e.clientWidth + 1, primary: e.classList.contains('primary') }));
  const cs = card && getComputedStyle(card);
  return { note: (q('.ayah-mode-note') && !q('.ayah-mode-note').hidden) ? q('.ayah-mode-note').textContent : null, card: R(card), head: R(q('#ayahDay .hub-head')), title: q('#ayahDayTitle') && q('#ayahDayTitle').textContent, ref: q('#ayahDayRef') && q('#ayahDayRef').textContent, text: R(q('#ayahDayText')), acts, bg: cs && cs.backgroundColor, border: cs && cs.borderTopColor, mode: card && card.dataset.mode, vw: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth }; }"""
TIMES = {"night": "2026-12-27T03:00:00+04:00", "fajr": "2026-12-27T05:35:00+04:00", "rise": "2026-12-27T07:20:00+04:00", "morn": "2026-12-27T09:30:00+04:00",
  "noon": "2026-12-27T13:00:00+04:00", "asr": "2026-12-27T16:00:00+04:00", "gold": "2026-12-27T17:25:00+04:00", "magh": "2026-12-27T17:50:00+04:00",
  "dusk": "2026-12-27T18:20:00+04:00", "late": "2026-12-27T22:30:00+04:00"}
res = {}
def extra(ls):
    return "try{" + "".join("localStorage.setItem('sakina:%s',JSON.stringify(%s));" % (k, json.dumps(v)) for k, v in ls.items()) + "}catch(e){}"
with sync_playwright() as p:
    b = p.chromium.launch()
    def shot(name, url, at, theme, w=390, h=844, ls=None, fn=PM, sel=None, locale="ar"):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=w < 700, has_touch=w < 700, locale=locale, timezone_id="Asia/Dubai")
        ctx.add_init_script(init_js(at, theme)); 
        if ls: ctx.add_init_script(extra(ls))
        pg = ctx.new_page()
        try:
            pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(4000)
            if sel:
                pg.evaluate("s => { const e = document.querySelector(s); if (e) { document.documentElement.style.scrollBehavior = 'auto'; e.scrollIntoView({block: 'center'}); } }", sel); pg.wait_for_timeout(1500)
            res[name] = pg.evaluate(fn)
            if sel and pg.locator(sel).count(): pg.locator(sel).first.screenshot(path=f"{out}/{name}.png")
            else: pg.screenshot(path=f"{out}/{name}.png")
        except Exception as e:
            res[name] = {"error": str(e)[:300]}
        ctx.close()
    for k, at in TIMES.items():
        shot(f"prayer-light-{k}", "/#prayer", at, "light")
    for k in ("night", "morn", "asr", "magh"):
        shot(f"prayer-dark-{k}", "/#prayer", TIMES[k], "dark")
    shot("prayer-light-madinah-xl", "/#prayer", TIMES["morn"], "light", ls={"city": "madinah", "textSize": "xl"})
    shot("prayer-dark-casablanca-lg", "/#prayer", TIMES["late"], "dark", ls={"city": "casablanca", "textSize": "lg"})
    shot("prayer-light-320", "/#prayer", TIMES["noon"], "light", w=320, h=700, ls={"city": "madinah"})
    shot("prayer-desktop-morn", "/#prayer", TIMES["morn"], "light", w=1440, h=900)
    shot("prayer-desktop-night", "/#prayer", TIMES["late"], "dark", w=1440, h=900)
    for k, at in (("morning", TIMES["morn"]), ("noon", TIMES["noon"]), ("evening", "2026-12-27T19:30:00+04:00"), ("sleep", "2026-12-27T23:30:00+04:00"), ("friday", "2026-12-25T10:00:00+04:00")):
        shot(f"ayah-light-{k}", "/", at, "light", fn=AM, sel="#ayahDay")
    shot("ayah-dark-morning", "/", TIMES["morn"], "dark", fn=AM, sel="#ayahDay")
    shot("ayah-dark-noon", "/", TIMES["noon"], "dark", fn=AM, sel="#ayahDay")
    shot("ayah-light-xl", "/", TIMES["morn"], "light", fn=AM, sel="#ayahDay", ls={"textSize": "xl"})
    shot("ayah-light-320", "/", TIMES["noon"], "light", w=320, h=700, fn=AM, sel="#ayahDay")
    shot("ayah-en-light", "/en/", TIMES["morn"], "light", fn=AM, sel="#ayahDay", locale="en")
    shot("ayah-en-dark", "/en/", TIMES["late"], "dark", fn=AM, sel="#ayahDay", locale="en")
    shot("ayah-desktop-light", "/", TIMES["morn"], "light", w=1440, h=900, fn=AM, sel="#ayahDay")
    # 218: the full player for a surah file: every control's size and order
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(init_js(TIMES["morn"], "light"))
    pg = ctx.new_page()
    try:
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.evaluate("() => { sakinaApp.playSurah && sakinaApp.playSurah(18); }"); pg.wait_for_timeout(2500)
        pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1500)
        res["player"] = pg.evaluate("""() => [...document.querySelectorAll('#sheet button, #sheet select, #sheet input')].filter(e => e.offsetParent && !e.hidden).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, label: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), l: Math.round(r.left) }; })""")
        pg.screenshot(path=f"{out}/player-file.png")
    except Exception as e:
        res["player"] = {"error": str(e)[:300]}
    ctx.close()
    # Audit T-01/T-02: English pages on phones: nothing wider than the screen, the prayer row clear of the bottom bar
    EM = r"""() => { const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return {t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right)}; };
      const hd = [...document.querySelectorAll('header.top .wrap > *, header.top .hd > *')].filter(e => e.offsetParent).map(e => ({ el: (e.id || e.className || e.tagName).toString().slice(0, 24), ...R(e) }));
      const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed'; }).slice(0, 6).map(e => (e.id || e.className || e.tagName).toString().slice(0, 30));
      const dock = document.querySelector('.dock, #dock, nav.tabs-bottom'), hp = document.querySelector('#hubPrayers');
      return { sw: document.documentElement.scrollWidth, vw: innerWidth, over: document.documentElement.scrollWidth > innerWidth, wide, hd, dock: R(dock), prayers: R(hp), gap: dock && hp ? Math.round(dock.getBoundingClientRect().top - hp.getBoundingClientRect().bottom) : null }; }"""
    for url in ("/en/", "/en/surahs/", "/en/reciters/", "/en/quran/", "/en/radio/", "/en/adhkar/morning/", "/en/prayer-times/dubai/", "/"):
        for w in (320, 360, 390, 414):
            shot("enm" + url.replace("/", "_") + str(w), url, TIMES["morn"], "light", w=w, h=844, fn=EM, locale="en" if url.startswith("/en") else "ar")
    shot("enm_en_390x667", "/en/", TIMES["morn"], "light", w=390, h=667, fn=EM, locale="en")
    shot("enm_ar_390x667", "/", TIMES["morn"], "light", w=390, h=667, fn=EM)
    # his note: ayah numbers centred in the star (1, 2 and 3 digits), Paper, Night, Tahajjud, sizes
    STOP = {"ayahMarks": [{"k": "stop", "stop": 1, "s": 18, "a": 10, "slug": "al-kahf", "name": "سورة الكهف", "t": 1}]}
    STOPB = {"ayahMarks": [{"k": "stop", "stop": 1, "s": 2, "a": 102, "slug": "al-baqarah", "name": "سورة البقرة", "t": 1}]}
    for nm, url, th, ls in (("stars-ar-light", "/surahs/al-baqarah/#ayah-99", "light", STOPB), ("stars-ar-dark", "/surahs/al-kahf/#ayah-9", "dark", STOP),
                            ("stars-ar-big", "/surahs/al-baqarah/#ayah-100", "light", dict(STOPB, surahScale=1.5)), ("stars-en", "/en/surahs/al-baqarah/#ayah-100", "light", STOPB),
                            ("stars-ar-tahajjud", "/surahs/al-kahf/#ayah-9", "dark", dict(STOP, tahajjud=True)), ("stars-ar-small", "/surahs/al-kahf/#ayah-9", "light", dict(STOP, surahScale=0.9)),
                            ("stars-320", "/surahs/al-kahf/#ayah-9", "dark", STOP)):
        ctx = b.new_context(viewport={"width": 320 if nm == "stars-320" else 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(init_js(TIMES["morn"], th))
        if ls: ctx.add_init_script(extra(ls))
        pg = ctx.new_page()
        try:
            pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(3500)
            pg.evaluate("() => { const b = document.querySelector('.sf-enter'); if (b) b.click(); }"); pg.wait_for_timeout(2200)
            pg.evaluate("() => { const e = document.querySelector('.ayah.is-stop') || document.querySelector('.ayah'); if (e) e.scrollIntoView({block: 'center'}); }"); pg.wait_for_timeout(1600)
            res[nm + "-rib"] = pg.evaluate("""() => { const r = document.querySelector('.sk-ribbon'), s = document.querySelector('.ayah.is-stop'), t = document.querySelector('.surah-text'); if (!r) return null; const a = r.getBoundingClientRect(), b = s && s.getClientRects()[0], c = t.getBoundingClientRect(); const ov = [...t.querySelectorAll('.ayah')].some(x => [...x.getClientRects()].some(q => q.left < a.right && q.right > a.left && q.top < a.bottom && q.bottom > a.top)); return { hidden: r.hidden, rib: [Math.round(a.left), Math.round(a.right), Math.round(a.top), Math.round(a.bottom)], text: [Math.round(c.left), Math.round(c.right)], ayahMid: b ? Math.round(b.top + b.height / 2) : null, overText: ov, bg: getComputedStyle(document.querySelector('.surah-page')).backgroundColor, ink: getComputedStyle(t).color }; }""")
            res[nm] = pg.evaluate("""() => [...document.querySelectorAll('.surah-page .ayah-num')].filter(e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }).slice(0, 8).map(e => { const r = e.getBoundingClientRect(), d = e.querySelector('.an-d'); const g = d && d.getBoundingClientRect(); return { n: d && d.textContent, box: [Math.round(r.width), Math.round(r.height)], dx: g ? Math.round((g.left + g.width / 2) - (r.left + r.width / 2)) : null, dy: g ? Math.round((g.top + g.height / 2) - (r.top + r.height / 2)) : null, fw: g ? Math.round(g.width) : null }; })""")
            el = pg.query_selector(".surah-text")
            pg.screenshot(path=f"{out}/{nm}.png")
        except Exception as e:
            res[nm] = {"error": str(e)[:200]}
        ctx.close()
    # ribbon flow: place from the Aa panel, frames of the drop, undo, offer when leaving reading mode
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(init_js(TIMES["morn"], "light"))
    pg = ctx.new_page(); rf = {}
    try:
        pg.goto(base + "/surahs/al-kahf/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.click(".sf-enter"); pg.wait_for_timeout(1500)
        pg.evaluate("() => document.getElementById('ayah-6').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(800)
        pg.click(".sf-aa"); pg.wait_for_timeout(400)
        rf["panel"] = pg.evaluate("() => { const s = document.querySelector('.sf-sheet'); const r = s.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), label: document.querySelector('.sf-pen b').textContent }; }")
        pg.screenshot(path=f"{out}/ribbon-panel.png")
        pg.click(".sf-pen"); pg.wait_for_timeout(300)
        rf["hint"] = pg.evaluate("() => document.querySelector('.sf-pen-hint').textContent")
        pg.evaluate("() => { const a = document.getElementById('ayah-7'); a.click(); }")
        for t in (60, 250, 500, 900, 1800):
            pg.wait_for_timeout(t - (rf.get('_t') or 0)); rf['_t'] = t
            rf[f"h{t}"] = pg.evaluate("() => { const r = document.querySelector('.sk-ribbon'); return r && !r.hidden ? Math.round(r.getBoundingClientRect().height) : 0; }")
            pg.screenshot(path=f"{out}/ribbon-{t}.png")
        rf["stored"] = pg.evaluate("() => JSON.parse(localStorage.getItem('sakina:ayahMarks') || '[]').filter(m => m.k === 'stop')")
        rf["sheetOpen"] = pg.evaluate("() => { const s = document.querySelector('.ayah-share-bar'); return !!s && !s.hidden; }")
        pg.evaluate("() => { const u = document.querySelector('[data-pen-undo]'); if (u) u.click(); }"); pg.wait_for_timeout(900)
        rf["afterUndo"] = pg.evaluate("() => JSON.parse(localStorage.getItem('sakina:ayahMarks') || '[]').filter(m => m.k === 'stop').length")
        pg.evaluate("() => document.getElementById('ayah-20').scrollIntoView({block: 'start'})"); pg.wait_for_timeout(600)
        pg.click(".sf-aa"); pg.wait_for_timeout(300); pg.click(".sf-exit"); pg.wait_for_timeout(1200)
        rf["offer"] = pg.evaluate("() => { const h = document.querySelector('.sf-pen-hint'); return h && !h.hidden ? h.textContent : null; }")
        pg.screenshot(path=f"{out}/ribbon-offer.png")
        pg.evaluate("() => { const b = document.querySelector('[data-pen-offer]'); if (b) b.click(); }"); pg.wait_for_timeout(1500)
        rf["afterOffer"] = pg.evaluate("() => JSON.parse(localStorage.getItem('sakina:ayahMarks') || '[]').filter(m => m.k === 'stop')")
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
        rf["home"] = pg.evaluate("() => { const e = document.getElementById('stopMark'); return e ? [e.textContent, e.getAttribute('href')] : null; }")
        rf.pop('_t', None)
    except Exception as e:
        rf["error"] = str(e)[:300]
    res["ribbon"] = rf; ctx.close()
    b.close()
json.dump(res, open(f"{out}/design.json", "w"), indent=1, ensure_ascii=False)
