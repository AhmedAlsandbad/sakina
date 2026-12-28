"""Rows 98 + 99 + 95 (Dec 28): tap an ayah and that ayah plays (reading pages and the mushaf, normal and full screen);
the ribbon shows on its page in the mushaf, falls into place when put down, and home's ribbon link lands on it.
Google Chrome (Playwright's own Chromium cannot decode MP3). Paper and Night, 393x852 and 1280x800.

    python scripts/mp_qa.py BASE_URL OUT_DIR"""
import json, sys, time
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
A = ["--autoplay-policy=no-user-gesture-required"]
SEED = """(function(t){try{localStorage.setItem('sakina:theme',JSON.stringify(t));localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));
localStorage.setItem('sakina:quranMode',JSON.stringify('read'));localStorage.setItem('sakina:onboarded',JSON.stringify(true));}catch(e){}})(%s);"""
RIB = """(function(){try{if(sessionStorage.getItem('ribseed'))return;sessionStorage.setItem('ribseed','1');
localStorage.setItem('sakina:ayahMarks',JSON.stringify([{k:'stop',stop:1,s:18,a:21,slug:'al-kahf',name:'الكهف',t:Date.now()}]));
localStorage.setItem('sakina:mushafPage',JSON.stringify(%d));}catch(e){}})();"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=A)
    for w, h, th in ((393, 852, "light"), (393, 852, "dark"), (1280, 800, "light")):
        mob = w < 1000; tag = f"{w}-{th}"
        def ctx_new(page_seed=None):
            c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob, locale="ar", timezone_id="Asia/Dubai")
            c.add_init_script(SEED % json.dumps(th))
            if page_seed is not None: c.add_init_script(RIB % page_seed)
            return c
        # 1. reading pages: tap -> that ayah plays (marked as it is recited); second tap stops
        if th == "light" or w < 1000:
            for slug, ayahs in (("al-fatiha", (1, 7)), ("al-kahf", (21,)), ("an-nas", (6,)), ("al-baqarah", (286,))):
                c = ctx_new(); pg = c.new_page()
                pg.goto(base + "/surahs/" + slug + "/#text", wait_until="load"); pg.wait_for_timeout(2500)
                for a in ayahs:
                    el = pg.locator("#ayah-%d" % a)
                    try: el.scroll_into_view_if_needed(timeout=5000); el.click(timeout=5000)
                    except Exception as e: bad(f"{tag} {slug}:{a} no ayah {e}"[:160]); continue
                    got = None
                    for _ in range(40):
                        pg.wait_for_timeout(500)
                        got = pg.evaluate("() => { const p = document.querySelector('.ayah.is-playing'); const b = document.querySelector('.ayah-share-bar [data-as=play] span');"
                                          " return [p ? p.id : '', b ? b.textContent : '', !!(window.sakinaSurahListen && sakinaSurahListen.playing()), document.querySelector('.ayah-share-bar') && !document.querySelector('.ayah-share-bar').hidden,"
                                          " (() => { const s = document.querySelector('.ayah-share-bar'), r = document.getElementById('ayah-%d').getBoundingClientRect(); if (!s || s.hidden) return 0; return Math.round(r.top) < Math.round(s.getBoundingClientRect().top) ? 1 : -1; })(),"
                                          " document.querySelector('.ayah-share-bar .as-tafsir') ? document.querySelector('.ayah-share-bar .as-tafsir').hidden : null ]; }" % a)
                        if got[0]: break
                    res[f"{tag} read {slug}:{a}"] = got; print(tag, slug, a, got)
                    if got[0] != "ayah-%d" % a: bad(f"{tag} {slug}:{a} heard {got[0]!r}")
                    if got[3] and got[4] == -1: bad(f"{tag} {slug}:{a} sheet covers the ayah")
                    if got[5] is False: bad(f"{tag} {slug}:{a} tafsir open without asking")
                    vis = pg.evaluate("() => { const d = document.getElementById('dock') || document.querySelector('.dock'); const top = d && getComputedStyle(d).display !== 'none' ? d.getBoundingClientRect().top : innerHeight;"
                                      " return [...document.querySelectorAll('.ayah-share-bar [data-as]')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.as, Math.round(r.bottom) <= Math.round(top) + 1]; }); }")
                    res[f"{tag} read {slug}:{a} buttons"] = vis
                    if not all(v for _, v in vis): bad(f"{tag} {slug}:{a} a sheet button sits under the bottom bar {vis}")
                    pg.screenshot(path=f"{out}/mp-read-{tag}-{slug}-{a}.png")
                    el.click(); pg.wait_for_timeout(600)
                    if pg.evaluate("() => !!(window.sakinaSurahListen && sakinaSurahListen.playing())"): bad(f"{tag} {slug}:{a} second tap did not stop")
                c.close()
        # 2. the mushaf: ribbon on its page, falls in when put down, tap plays the ayah
        c = ctx_new(296); pg = c.new_page()
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(5000)
        st = pg.evaluate("() => { const q = document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"21\"]'); return [!!q, q && q.classList.contains('is-stop'), !!(q && q.closest('.mushaf-sheet.has-ribbon'))]; }")
        res[f"{tag} mushaf ribbon"] = st; print(tag, "mushaf ribbon", st)
        if not (st[0] and st[1] and st[2]): bad(f"{tag} ribbon not on page 296 {st}")
        pg.screenshot(path=f"{out}/mp-mushaf-{tag}.png")
        fsb = pg.locator("#mxFs, button:has-text('ملء الشاشة')").first
        try: fsb.click(timeout=4000); pg.wait_for_timeout(1500)
        except Exception as e: bad(f"{tag} no full screen button")
        st2 = pg.evaluate("() => { const q = document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"21\"]'); const sh = q && q.closest('.mushaf-sheet'); return [!!q, q && q.classList.contains('is-stop'), document.documentElement.classList.contains('read-focus'), sh ? getComputedStyle(sh, '::after').display : '']; }")
        res[f"{tag} full ribbon"] = st2; print(tag, "full ribbon", st2)
        if not (st2[0] and st2[1] and st2[2] and st2[3] not in ("none", "")): bad(f"{tag} ribbon missing in full screen {st2}")
        pg.screenshot(path=f"{out}/mp-full-{tag}.png")
        # tap ayah 22: plays that ayah
        pg.locator('#qReading .ayahPolygon[surah="18"][ayah="22"]').first.click(force=True); pg.wait_for_timeout(500)
        info = None
        for _ in range(40):
            pg.wait_for_timeout(500)
            info = pg.evaluate("() => { const i = window.sakinaApp && sakinaApp.info(); const t = document.querySelector('.toast, #toast'); const l = document.querySelector('[data-ab=listen] span');"
                               " return [i && i.item ? (i.item.title || '') : '', i ? !!i.playing : null, t ? t.textContent : '', l ? l.textContent : '', document.querySelector('#ayahBar') && !document.querySelector('#ayahBar').hidden]; }")
            if info[1]: break
        res[f"{tag} mushaf tap"] = info; print(tag, "mushaf tap", info)
        if not info[1]: bad(f"{tag} mushaf tap did not play {info}")
        if info[3] != "إيقاف": bad(f"{tag} mushaf listen button not «إيقاف» {info[3]}")
        pg.screenshot(path=f"{out}/mp-full-tap-{tag}.png")
        pg.wait_for_timeout(600)
        lay = pg.evaluate("() => { const R = e => e && e.getClientRects().length ? e.getBoundingClientRect() : null; const b = R(document.getElementById('ayahBar')), t = R(document.getElementById('mxBot'));"
                          " const ic = document.querySelector('#ayahBar [data-ab=listen] svg'); return [b ? Math.round(b.bottom) : null, t ? Math.round(t.top) : null, ic ? ic.querySelectorAll('rect').length : -1]; }")
        res[f"{tag} bar layout"] = lay
        if lay[0] is not None and lay[1] is not None and lay[0] > lay[1] + 1: bad(f"{tag} ayah bar over the mushaf tools {lay}")
        if lay[2] < 2: bad(f"{tag} «إيقاف» without a pause icon {lay}")
        # put the ribbon on ayah 22: it moves there and falls in
        try:
            pg.locator('#ayahBar [data-ab="ribbon"]').click(timeout=4000); pg.wait_for_timeout(150)
            d = pg.evaluate("() => { const q = document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"22\"]'); const sh = q && q.closest('.mushaf-sheet');"
                            " return [q && q.classList.contains('is-stop'), sh && sh.classList.contains('rib-drop'), sh ? getComputedStyle(sh, '::after').animationName : '']; }")
            res[f"{tag} ribbon drop"] = d; print(tag, "ribbon drop", d)
            if not (d[0] and d[1] and d[2] == "ribDrop"): bad(f"{tag} ribbon did not fall in {d}")
            pg.wait_for_timeout(300); pg.screenshot(path=f"{out}/mp-drop-{tag}.png")
        except Exception as e: bad(f"{tag} ribbon button {e}"[:160])
        if th == "light" and w < 1000:
            for how in ("plain", "ribbon"):
                pg.evaluate("() => sakinaApp.pause()"); pg.wait_for_timeout(500)
                pg.locator('#qReading .ayahPolygon[surah="18"][ayah="25"]').first.click(force=True); pg.wait_for_timeout(1200)
                if how == "ribbon":
                    try: pg.locator('#ayahBar [data-ab="ribbon"]').click(timeout=4000)
                    except Exception: pass
                seen, end = [], None
                for _ in range(120):
                    pg.wait_for_timeout(500)
                    i = pg.evaluate("() => { const i = sakinaApp.info(); const r = document.querySelector('#qReading .ayahPolygon.is-recited'); return [!!i.playing, r ? +r.getAttribute('ayah') : 0, Math.round(sakinaApp.audio.currentTime)]; }")
                    if i[1]: seen.append(i[1])
                    if not i[0] and seen: end = i; break
                res[f"{tag} stop after 25 {how}"] = [sorted(set(seen)), end]; print(tag, "stop 25", how, sorted(set(seen)), end)
                if not end or any(a != 25 for a in seen): bad(f"{tag} ayah 25 ({how}) did not stop at its end: heard {sorted(set(seen))} end {end}")
        c.close()
        # 3. home: the ribbon line opens the mushaf on its page
        c = ctx_new(1); pg = c.new_page()
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
        hrefs = pg.evaluate("() => [ (document.getElementById('resumeRead') || {}).href || '', (document.getElementById('stopMark') || {}).href || '' ]")
        res[f"{tag} home links"] = hrefs; print(tag, "home", hrefs)
        if not any("ribbon=1" in x for x in hrefs): bad(f"{tag} home ribbon link {hrefs}")
        pg.goto(base + "/?ribbon=1#quran", wait_until="load"); pg.wait_for_timeout(6000)
        st3 = pg.evaluate("() => { const q = document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"21\"]'); return [!!q, q && q.classList.contains('is-stop'), location.search, JSON.parse(localStorage.getItem('sakina:mushafPage'))]; }")
        res[f"{tag} ribbon link lands"] = st3; print(tag, "lands", st3)
        if not (st3[0] and st3[1] and st3[3] == 296): bad(f"{tag} ribbon link did not land {st3}")
        pg.screenshot(path=f"{out}/mp-land-{tag}.png")
        # fresh page, first play: the bar moves above the mini player once it appears, and the ayah stays clear of the bar
        pg.locator('#qReading .ayahPolygon[surah="18"][ayah="25"]').first.click(force=True); pg.wait_for_timeout(7000)
        fr = pg.evaluate("() => { const R = e => e && e.getClientRects().length ? e.getBoundingClientRect() : null; const b = R(document.getElementById('ayahBar')), d = R(document.getElementById('dock')),"
                         " a = R(document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"25\"]')); return [b && Math.round(b.top), b && Math.round(b.bottom), d && Math.round(d.top), a && Math.round(a.bottom), a && Math.round(a.top)]; }")
        res[f"{tag} first play bar"] = fr; print(tag, "first play", fr)
        if fr[1] is not None and fr[2] is not None and fr[1] > fr[2] + 1: bad(f"{tag} first play: bar over the mini player {fr}")
        if fr[0] is not None and fr[3] is not None and fr[3] > fr[0] + 4 and fr[4] > 90: bad(f"{tag} first play: bar covers the tapped ayah {fr}")
        pg.screenshot(path=f"{out}/mp-first-{tag}.png")
        c.close()
    b.close()
json.dump(res, open(out + "/mp.json", "w"), ensure_ascii=False, indent=1)
print("BAD COUNT", len(res["_bad"]))
