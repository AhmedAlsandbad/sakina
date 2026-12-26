"""Interaction checks (audit 221, 214, 209/210, 226): rapid taps, the phone keyboard during search, the city's
time against a device in another time zone, reminders turned off fully, the ayah card by time of day."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true')}catch(e){}"
CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    # 221: rapid taps on the station cards: the last one wins, no backdrop left open
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ar")
    ctx.add_init_script(INIT)
    pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
    cards = pg.query_selector_all("#stations [data-st], .station-fav [data-st]")[:5]
    keys = []
    for c in cards:
        try: c.evaluate("e => e.click()"); keys.append(c.get_attribute("data-key")); pg.wait_for_timeout(40)
        except Exception as e: keys.append("err " + str(e)[:40])
    pg.wait_for_timeout(2500)
    cur = pg.evaluate("(window.sakinaApp && sakinaApp.info().item || {}).key || ''")
    # open and close the player sheet quickly
    for i in range(6):
        pg.evaluate("() => { const c = document.querySelector('#capsule .info, #capBtn'); if (c) c.click(); }"); pg.wait_for_timeout(30)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(30)
    pg.wait_for_timeout(800)
    stuck = pg.evaluate("""() => [...document.querySelectorAll('.backdrop,.sheet-backdrop,.scrim,[class*="backdrop"]')].filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05 && e.getBoundingClientRect().height > 100; }).map(e => e.className)""")
    sheetOpen = pg.evaluate("(() => { const s = document.getElementById('sheet'); return !!s && (s.classList.contains('open') || s.getAttribute('aria-hidden') === 'false'); })()")
    res["221"] = {"clicked": keys, "playing": cur, "last_wins": bool(keys) and cur == keys[-1], "stuck_backdrops": stuck, "sheet_open_after_escapes": sheetOpen}
    ctx.close()
    # 214: search with the phone keyboard up (the visual viewport shrinks): box and first results stay on screen
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="ar")
    ctx.add_init_script(INIT)
    pg = ctx.new_page(); pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(2500)
    box = next((e for e in pg.query_selector_all("#recSearch, #quranSearch, input[type=search], .hub-search input") if e.is_visible()), None)
    r214 = {"input": bool(box)}
    if box:
      try:
        box.click(); box.type("الكهف", delay=30); pg.set_viewport_size({"width": 390, "height": 480}); pg.wait_for_timeout(1200)
        r214.update(pg.evaluate("""() => { const i = document.activeElement, r = i.getBoundingClientRect(), vv = window.visualViewport;
          const first = document.querySelector('#recList button, #recList a, .hits-box button, .hits-box a, [data-combo]');
          const fr = first && first.getBoundingClientRect();
          return { focused: i.tagName, inputTop: Math.round(r.top), inputBottom: Math.round(r.bottom), vvH: vv ? Math.round(vv.height) : innerHeight,
                   inputVisible: r.top >= 0 && r.bottom <= (vv ? vv.height : innerHeight), firstResultTop: fr ? Math.round(fr.top) : null }; }"""))
      except Exception as e: r214["error"] = str(e)[:160]
    res["214"] = r214
    ctx.close()
    # 209: device clock in Tokyo, city saved as Dubai: the home uses Dubai's time
    ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ar", timezone_id="Asia/Tokyo")
    ctx.add_init_script(INIT + ";try{localStorage.setItem('sakina:cityTz',JSON.stringify('Asia/Dubai'))}catch(e){}")
    pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
    res["209"] = pg.evaluate("""() => { const hp = document.getElementById('hubPrayers'), nm = hp ? parseFloat(hp.dataset.now) : NaN;
        const d = new Date(), dubai = +new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dubai', hour: '2-digit', hourCycle: 'h23' }).format(d) * 60 + d.getUTCMinutes();
        const tokyo = d.getHours() * 60 + d.getMinutes();
        return { homeMinutes: nm, dubaiMinutes: dubai, deviceMinutes: tokyo, usesCity: Math.abs((nm % 1440) - dubai) < 3 }; }""")
    ctx.close()
    # 210: turning reminders off stores off, the bell says off, nothing stays scheduled in the page
    ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ar")
    ctx.add_init_script(INIT + ";try{localStorage.setItem('sakina:reminders',JSON.stringify({enabled:true}))}catch(e){}")
    pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
    r210 = {}
    try:
        pg.evaluate("() => { const b = document.querySelector('[data-bell], .sakina-bell, #remBtn, button[aria-label*=\"التنبيهات\"]'); if (b) b.click(); }")
        pg.wait_for_timeout(800)
        d = pg.query_selector("[data-disable]")
        r210["disable_button"] = bool(d)
        if d: d.click(); pg.wait_for_timeout(1200)
        r210.update(pg.evaluate("""() => { let s = null; for (const k of Object.keys(localStorage)) if (/remind/i.test(k)) { try { const v = JSON.parse(localStorage.getItem(k)); if (v && typeof v === 'object' && 'enabled' in v) s = { key: k, enabled: v.enabled }; } catch (e) {} }
          const bell = document.querySelector('[data-bell]'); return { stored: s, bell: bell ? bell.dataset.bell : null }; }"""))
    except Exception as e:
        r210["error"] = str(e)[:120]
    res["210"] = r210
    ctx.close()
    # 226: the ayah card at four times of day (Dubai)
    r226 = {}
    for k, at in (("morning", "2026-12-27T07:30:00+04:00"), ("day", "2026-12-27T13:30:00+04:00"),
                  ("evening", "2026-12-27T18:00:00+04:00"), ("night", "2026-12-27T23:30:00+04:00"), ("friday", "2026-12-25T10:00:00+04:00")):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(CLOCK % json.dumps(at) + INIT)
        pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(4000)
        r226[k] = pg.evaluate("() => { const c = document.getElementById('ayahDay'), g = document.querySelector('.ayah-mode-go'); return { mode: c && c.dataset.mode, head: (document.getElementById('ayahDayTitle') || {}).textContent, go: g && !g.hidden ? g.textContent + ' → ' + g.getAttribute('href') : null, ayah: !!(document.getElementById('ayahDayText') || {}).textContent }; }")
        if k in ("morning", "friday"):
            el = pg.query_selector("#ayahDay")
            if el: el.screenshot(path=f"{out}/ayah-{k}.png")
        ctx.close()
    res["226"] = r226
    b.close()
json.dump(res, open(f"{out}/interaction.json", "w"), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False)[:3000])
