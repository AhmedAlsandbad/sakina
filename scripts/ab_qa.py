"""Review group B (Dec 27, findings 2, 39, 55) and the #233 live-check items. Inner pages: title with one share icon,
the tool on the first screen at 390x844, full share row at the end. «ليه سكينة؟» only under the home tab. 200% text
(a 195px-wide page): tab labels do not run into each other and the on-air button does not cover the station. Live-check:
a nearly finished surah starts from 0, the heart is the same size as share, choosing from «الاستماع الأخير» scrolls the
player to the top, the home-style mosque in the player, prayer card, lock picture and sleep screen, sleeping owl and birds."""
import json, sys, base64
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
def mk(b, w, h, th="light", t="10:10"):
    mobile = w < 1000
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
    return ctx
FATIHA = {"kind": "file", "key": "q:husary:1", "title": "سورة الفاتحة", "sub": "محمود خليل الحصري", "eyebrow": "حفص عن عاصم", "url": "https://server13.mp3quran.net/husr/001.mp3"}
NISA = {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51}
with sync_playwright() as p:
    b = p.chromium.launch()
    # finding 2: inner pages
    for path, tool in (("/tasbih/", "#tasbihApp"), ("/memorization-quiz/", "#quizApp"), ("/weekly-wird/", "#wirdApp"), ("/adhkar/evening/", ".seo-content section.box"), ("/surahs/al-mulk/", "h2"), ("/contact/", "h2"), ("/en/tasbih/", "#tasbihApp")):
        for th in ("light", "dark"):
            ctx = mk(b, 390, 844, th); pg = ctx.new_page(); key = "page" + path.replace("/", "_") + th
            try:
                pg.goto(base + path, wait_until="load"); pg.wait_for_timeout(1500)
                r = pg.evaluate("""sel => { const R = e => e && e.getBoundingClientRect(); const h = document.querySelector('h1'), ic = document.querySelector('.seo-share-ic'), t = document.querySelector(sel);
                  const rows = document.querySelectorAll('.seo-share').length, last = document.querySelector('article > .seo-share:last-child');
                  return { icon: !!ic, sameRow: ic && h ? Math.abs(R(ic).top - R(h).top) < 24 : false, icW: ic ? Math.round(R(ic).width) : 0, toolTop: t ? Math.round(R(t).top + scrollY) : null, shareEnd: !!last, rows,
                    oldHead: !!document.querySelector('.seo-head .seo-share'), h1: h && h.textContent } }""", tool)
                res[key] = r
                if th == "light": pg.screenshot(path=f"{out}/ab{key}.png")
                if not r["icon"] or not r["sameRow"] or r["oldHead"] or r["icW"] < 44: bad(key + " head " + str(r))
                if path in ("/tasbih/", "/memorization-quiz/", "/weekly-wird/") and (r["toolTop"] is None or r["toolTop"] > 600): bad(key + " tool not on the first screen " + str(r["toolTop"]))
            except Exception as e: res[key] = {"error": str(e)[:200]}; bad(key + " error")
            ctx.close()
    # finding 39: «ليه سكينة؟» only on home
    ctx = mk(b, 390, 844); pg = ctx.new_page()
    try:
        out39 = {}
        for h in ("#radio", "#quran", "#ruqyah", "#adhkar", "#prayer", "#radio"):
            pg.goto(base + "/" + h, wait_until="load"); pg.wait_for_timeout(1800)
            out39[h] = pg.evaluate("() => { const w = document.querySelector('.why-sakina'); return [document.body.dataset.activeView, w ? getComputedStyle(w).display : null] }")
        res["why"] = out39
        if out39["#radio"][1] == "none" or any(v[1] != "none" for k, v in out39.items() if k != "#radio"): bad("why sakina " + str(out39))
    except Exception as e: res["why"] = str(e)[:200]; bad("why error")
    ctx.close()
    # finding 55: 200% text on a phone (about 195px wide), and 320
    for w, h in ((195, 422), (320, 568)):
        for th in ("light", "dark"):
            ctx = mk(b, w, h, th); pg = ctx.new_page(); key = f"text200-{w}-{th}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
                r = pg.evaluate("""() => { const R = e => e.getBoundingClientRect(); const tabs = [...document.querySelectorAll('.tabs-bottom a')];
                  const lab = tabs.map(a => { const rg = document.createRange(); rg.selectNodeContents(a); const t = [...rg.getClientRects()].filter(x => x.width > 0 && x.height > 0 && x.height < 40); return t.length ? [Math.min(...t.map(x => x.left)), Math.max(...t.map(x => x.right))] : null; });
                  let clash = 0; for (let i = 0; i < lab.length; i++) for (let j = i + 1; j < lab.length; j++) if (lab[i] && lab[j] && lab[i][0] < lab[j][1] - 1 && lab[j][0] < lab[i][1] - 1) clash++;
                  const go = document.querySelector('#onAir .oa-go'), tt = document.querySelector('#onAir .oa-title');
                  const cover = go && tt && R(go).width && R(tt).width ? (R(go).left < R(tt).right - 1 && R(tt).left < R(go).right - 1 && R(go).top < R(tt).bottom - 1 && R(tt).top < R(go).bottom - 1) : false;
                  return { clash, cover, names: tabs.map(a => a.textContent.trim() || a.getAttribute('aria-label')) } }""")
                res[key] = r
                pg.screenshot(path=f"{out}/ab-{key}.png")
                oa = pg.query_selector("#onAir")
                if oa: oa.scroll_into_view_if_needed(); pg.wait_for_timeout(300); oa.screenshot(path=f"{out}/ab-{key}-onair.png")
                if r["clash"] or r["cover"]: bad(key + " " + str(r))
            except Exception as e: res[key] = {"error": str(e)[:200]}; bad(key + " error")
            ctx.close()
    # live-check items
    ctx = mk(b, 390, 669); pg = ctx.new_page()
    try:
        pg.add_init_script("try{localStorage.setItem('sakina:pos:https://server13.mp3quran.net/husr/001.mp3','50');localStorage.setItem('sakina:dur:https://server13.mp3quran.net/husr/001.mp3','56')}catch(e){}")
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.evaluate("it => sakinaApp.playItems([it], 0)", FATIHA); pg.wait_for_timeout(3500)
        r1 = pg.evaluate("() => [sakinaApp.info().item.title, Math.round(document.querySelector('audio').currentTime)]")
        res["nearEnd"] = r1
        if r1[0] != "سورة الفاتحة" or r1[1] > 10: bad("nearly finished surah did not start from 0 " + str(r1))
        pg.evaluate("it => sakinaApp.playItems([it], 0)", NISA); pg.wait_for_timeout(2500)
        pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1200)
        sz = pg.evaluate("() => { const f = document.getElementById('shFav').getBoundingClientRect(), s = document.querySelector('#sheet .sk-share').getBoundingClientRect(), fi = document.querySelector('#shFav svg').getBoundingClientRect(), si = document.querySelector('#sheet .sk-share svg').getBoundingClientRect(); return [Math.round(f.width), Math.round(s.width), Math.round(fi.width), Math.round(si.width)] }")
        res["heart"] = sz
        if sz[0] != sz[1]: bad("heart size " + str(sz))
        pg.evaluate("() => { const s = document.getElementById('sheet'); s.scrollTop = s.scrollHeight; }"); pg.wait_for_timeout(400)
        hi = pg.query_selector("#sheet .sakina-history-item")
        if hi:
            pg.evaluate("() => { const d = document.querySelector('#sheet .sakina-history'); if (d) d.open = true; }"); pg.wait_for_timeout(300)
            hi = pg.query_selector("#sheet .sakina-history-item")
            hi.click(); pg.wait_for_timeout(1800)
            res["historyScroll"] = pg.evaluate("() => [document.getElementById('sheet').scrollTop, sakinaApp.info().item.title]")
            if res["historyScroll"][0] > 2: bad("player stayed scrolled after a pick " + str(res["historyScroll"]))
        else: res["historyScroll"] = "no history item"
        pg.screenshot(path=f"{out}/ab-player-day.png")
        art = pg.evaluate("() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return m ? (m.artwork[0] || {}).src || '' : '' }")
        if art.startswith("data:image/png;base64,"): open(f"{out}/ab-lock-day.png", "wb").write(base64.b64decode(art.split(",", 1)[1]))
    except Exception as e: res["live"] = str(e)[:300]; bad("live items error")
    ctx.close()
    for th, t in (("light", "10:10"), ("dark", "22:30")):
        ctx = mk(b, 390, 669, th, t); pg = ctx.new_page()
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
            pg.evaluate("it => sakinaApp.playItems([it], 0)", NISA); pg.wait_for_timeout(2500)
            pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1200)
            pg.screenshot(path=f"{out}/ab-player-{th}.png", clip={"x": 0, "y": 0, "width": 390, "height": 360})
            pg.click("#sheetClose"); pg.wait_for_timeout(500)
            pg.evaluate("() => window.sakinaSleepScreen({ wird: true })"); pg.wait_for_timeout(1200)
            pg.screenshot(path=f"{out}/ab-sleep-{th}.png")
            res["sleepers-" + th] = pg.evaluate("() => !!document.querySelector('#sleepScreen .ss-tree')")
            if not res["sleepers-" + th]: bad("no sleeping owl " + th)
            pg.keyboard.press("Escape")
            pg.goto(base + "/#prayer", wait_until="load"); pg.wait_for_timeout(3000)
            h = pg.query_selector("#pHero")
            if h: h.screenshot(path=f"{out}/ab-prayer-{th}.png")
        except Exception as e: res["look-" + th] = str(e)[:200]; bad("look error " + th)
        ctx.close()
    # group F: adhkar progress stuck, ruqyah switches, quiz first visit, season card at 320, weekly wird choices, dhikr text
    for w, h in ((390, 844), (320, 568)):
        ctx = mk(b, w, h); pg = ctx.new_page(); key = f"F-{w}"
        try:
            pg.goto(base + "/#adhkar", wait_until="load"); pg.wait_for_timeout(2500)
            pg.evaluate("() => { const b = document.querySelector('#v-adhkar [data-period=\"m\"]'); b && b.click(); }"); pg.wait_for_timeout(1200)
            pg.screenshot(path=f"{out}/abF-adhkar-{w}.png")
            pg.evaluate("() => scrollBy(0, 900)"); pg.wait_for_timeout(900)
            r = pg.evaluate("() => { const r = document.querySelector('#v-adhkar .progress-row'); const b = r.getBoundingClientRect(); return { stuck: r.classList.contains('is-stuck'), h: Math.round(b.height), nw: document.querySelectorAll('#adhList .nw').length, cards: [...document.querySelectorAll('#adhList .dhikr-cell')].slice(0, 2).map(c => { const x = c.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }), row: [Math.round(b.left), Math.round(b.right)] } }")
            res[key + "-adhkar"] = r
            pg.screenshot(path=f"{out}/abF-adhkar-{w}-stuck.png")
            if not r["stuck"] or r["h"] > 60: bad(key + " progress not thin when stuck " + str(r))
            if w == 390:
                pg.goto(base + "/#ruqyah", wait_until="load"); pg.wait_for_timeout(2500)
                pg.screenshot(path=f"{out}/abF-ruqyah.png")
                res["ruqyah"] = pg.evaluate("() => ({ who: (document.querySelector('#rTracks .r-who') || {}).textContent, rowNames: [...document.querySelectorAll('#rTracks .item small')].map(e => e.textContent) })")
                pg.goto(base + "/memorization-quiz/", wait_until="load"); pg.wait_for_timeout(2500)
                res["quiz"] = pg.evaluate("() => ({ welcome: !!document.querySelector('.quiz-welcome'), due: !!document.querySelector('.quiz-due'), start: Math.round(document.getElementById('quizStart').getBoundingClientRect().top + scrollY) })")
                pg.screenshot(path=f"{out}/abF-quiz.png")
                if res["quiz"]["welcome"] or res["quiz"]["due"]: bad("quiz greets a first visit " + str(res["quiz"]))
                pg.goto(base + "/weekly-wird/", wait_until="load"); pg.wait_for_timeout(2500)
                res["wird"] = pg.evaluate("() => [...new Set([...document.querySelectorAll('#wirdApp .quiz-chip')].map(e => Math.round(e.getBoundingClientRect().height)))]")
                pg.screenshot(path=f"{out}/abF-wird.png")
                if len(res["wird"]) > 1: bad("wird choices uneven " + str(res["wird"]))
                pg.goto(base + "/adhkar/evening/", wait_until="load"); pg.wait_for_timeout(2000)
                res["evening"] = pg.evaluate("() => ({ nw: document.querySelectorAll('.quran .nw').length, first: Math.round(document.querySelector('.seo-content section.box').getBoundingClientRect().top + scrollY), gap: (() => { const q = document.querySelector('.seo-content section.box .quran'), m = q && q.nextElementSibling; return m ? Math.round(m.getBoundingClientRect().top - q.getBoundingClientRect().bottom) : null })() })")
                pg.screenshot(path=f"{out}/abF-evening.png", full_page=False)
            else:
                pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(500)
                res["season320"] = pg.evaluate("() => [...document.querySelectorAll('#seasonCard .sc-acts > .sc-act')].map(e => Math.round(e.getBoundingClientRect().width))")
        except Exception as e: res[key] = {"error": str(e)[:200]}; bad(key + " error")
        ctx.close()
    # group G: compass letters, city page wording and order, Ramadan week view, one city, odd-night contrast
    ctx = mk(b, 390, 844); pg = ctx.new_page()
    try:
        pg.goto(base + "/prayer-times/dubai/", wait_until="load"); pg.wait_for_timeout(3000)
        res["city"] = pg.evaluate("() => { const s = document.getElementById('prayerSummary'), t = document.getElementById('times'); return { after: !!(s && t && (t.compareDocumentPosition(s) & 4)), left: (document.querySelector('.prayer-hero .ph-left') || {}).textContent } }")
        pg.screenshot(path=f"{out}/abG-city.png")
        if not res["city"]["after"] or "ساعة و" in (res["city"]["left"] or "") and "ساعتين" not in res["city"]["left"]: pass
        if not res["city"]["after"]: bad("city summary not under the tiles")
        pg.goto(base + "/#prayer", wait_until="load"); pg.wait_for_timeout(3000)
        q = pg.query_selector("#qiblaCard")
        if q: q.scroll_into_view_if_needed(); pg.wait_for_timeout(400); q.screenshot(path=f"{out}/abG-qibla.png")
        res["qibla"] = pg.evaluate("() => [...document.querySelectorAll('#qiblaCard .qb-acts .chip')].map(b => [Math.round(b.getBoundingClientRect().height), getComputedStyle(b).fontSize])")
        if len(set(tuple(x) for x in res["qibla"])) > 1: bad("qibla buttons differ " + str(res["qibla"]))
        for th in ("light", "dark"):
            c2 = mk(b, 390, 844, th); p2 = c2.new_page()
            p2.add_init_script(CLOCK % json.dumps("2027-03-01T10:10:30+04:00"))
            p2.goto(base + "/ramadan/", wait_until="load"); p2.wait_for_timeout(3000)
            r = p2.evaluate("() => { const box = document.getElementById('rmImsak'); const vis = [...box.querySelectorAll('.rm-imk:not([hidden]) tbody tr')].filter(r => getComputedStyle(r).display !== 'none').length; const w = box.querySelector('tr.witr .rm-dn'); return { week: box.classList.contains('rm-week'), vis, seg: getComputedStyle(box.querySelector('.rm-imk-seg')).display, all: !!box.querySelector('[data-imk-all]'), witr: w ? getComputedStyle(w).color : null, order: [...document.querySelectorAll('.seo-content > section > h2')].map(h => h.textContent).slice(0, 4) } }")
            res["ramadan-" + th] = r
            p2.screenshot(path=f"{out}/abG-ramadan-{th}.png", full_page=True)
            for sel, nm in (("#rmImsakBox", "imsak"), ("section.box:has(#rmJuz)", "khatma")):
                el = p2.query_selector(sel)
                if el: el.scroll_into_view_if_needed(); p2.wait_for_timeout(500); el.screenshot(path=f"{out}/abG-ramadan-{nm}-{th}.png")
            if th == "light" and (not r["week"] or r["vis"] != 7 or r["seg"] != "none"): bad("ramadan week view " + str(r))
            c2.close()
    except Exception as e: res["G"] = str(e)[:300]; bad("G error")
    ctx.close()
    # group D: listening
    try:
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3500)
        res["D-rest"] = pg.evaluate("""() => { const f = document.getElementById('recFilters'), a = document.getElementById('recsHead'), sh = document.querySelector('#recShelves .rec-shelf:not([hidden])');
          return { fadeStart: f && f.classList.contains('fx-s'), fadeEnd: f && f.classList.contains('fx-e'), allTop: a && Math.round(a.getBoundingClientRect().top), shelfTop: sh && Math.round(sh.getBoundingClientRect().top),
            open: (document.querySelector('.rec-open-tx') || {}).textContent, frame: getComputedStyle(document.querySelector('#radList .rows') || document.body).borderTopWidth }; }""")
        pg.screenshot(path=f"{out}/abD-listen.png")
        r = res["D-rest"]
        if r["fadeStart"]: bad("first filter chip faded at rest")
        if r["allTop"] is None or (r["shelfTop"] is not None and r["allTop"] > r["shelfTop"]): bad("all reciters not above the shelves " + str(r))
        if r["open"] and r["open"].strip() != "السور": bad("reciter card button " + str(r["open"]))
        if r["frame"] not in ("0px", None): bad("stations keep an outer frame " + str(r["frame"]))
        pg.evaluate("() => { const h = document.getElementById('radioListHeading'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 40); }"); pg.wait_for_timeout(900)
        res["D-ltgone"] = pg.evaluate("() => document.querySelector('#qPick .list-tools').classList.contains('lt-gone')")
        pg.screenshot(path=f"{out}/abD-stations.png")
        if not res["D-ltgone"]: bad("reciter filters still stuck over the stations")
        pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(400)
        ob = pg.query_selector(".rec-open")
        if ob:
            ob.click(); pg.wait_for_timeout(1500)
            res["D-chips"] = pg.evaluate("() => ({ meta: (document.getElementById('recMeta') || {}).textContent, chips: [...document.querySelectorAll('#moshafChips .chip')].map(c => c.textContent) })")
            pg.screenshot(path=f"{out}/abD-reciter.png")
            if any("حفص" in c for c in res["D-chips"]["chips"]): bad("recording chips repeat the riwayah " + str(res["D-chips"]))
        ctx.close()
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        pg.goto(base + "/reciters/abdulbasit-abdulsamad/", wait_until="load"); pg.wait_for_timeout(1500)
        res["D-recpage"] = pg.evaluate("() => { const h = document.querySelector('.rec-hero .seo-head'), ps = h ? [...h.querySelectorAll('p')] : [], a = document.querySelector('.rec-hero-art').getBoundingClientRect(); return { lastIsSrc: !!ps.length && ps[ps.length - 1].classList.contains('rec-bio-src'), w: Math.round(a.width), h: Math.round(a.height) }; }")
        pg.screenshot(path=f"{out}/abD-recpage.png")
        if not res["D-recpage"]["lastIsSrc"] or res["D-recpage"]["h"] <= res["D-recpage"]["w"]: bad("reciter page " + str(res["D-recpage"]))
        hist = [dict(FATIHA, rec=7, moshaf=7, n=1), dict(FATIHA, rec=7, moshaf=7, n=1, key="q:other:1"), dict(NISA, moshaf=51, n=4), {"kind": "live", "key": "st:cairo", "title": "إذاعة القرآن الكريم من القاهرة", "sub": "بث مباشر"},
                {"kind": "file", "key": "q:x:36", "title": "سورة يس", "sub": "مشاري العفاسي", "rec": 123, "moshaf": 9, "n": 36}, {"kind": "file", "key": "q:x:67", "title": "سورة الملك", "sub": "مشاري العفاسي", "rec": 123, "moshaf": 9, "n": 67}]
        pg.evaluate("h => localStorage.setItem('sakina:history', JSON.stringify(h))", hist)
        pg.goto(base + "/progress/", wait_until="load"); pg.wait_for_timeout(1500)
        res["D-progress"] = pg.evaluate("() => ({ shown: document.querySelectorAll('.prog-listen:not(details .prog-listen) li').length, links: [...document.querySelectorAll('.prog-listen a.prog-go')].map(a => a.getAttribute('href')), more: !!document.querySelector('details.prog-more'), titles: [...document.querySelectorAll('.prog-listen b')].map(b => b.textContent) })")
        pg.screenshot(path=f"{out}/abD-progress.png", full_page=True)
        r = res["D-progress"]
        if r["shown"] != 3 or not r["more"] or len(r["titles"]) != len(set(r["titles"])) or len(r["links"]) < 4: bad("progress listening " + str(r))
        ctx.close()
    except Exception as e: res["D"] = str(e)[:300]; bad("D error")
    # group E: reading and search
    try:
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(2500)
        pg.click("#qRead"); pg.wait_for_timeout(3500)
        res["E-read"] = pg.evaluate("""() => { const R = id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top)]; };
          const c = document.getElementById('recCount'); return { prev: R('readingPrev'), sel: R('readingSurah'), next: R('readingNext'), count: c ? getComputedStyle(c).display : null }; }""")
        pg.screenshot(path=f"{out}/abE-reading.png")
        pg.screenshot(path=f"{out}/abE-reading-full.png", full_page=True)
        r = res["E-read"]
        if r["count"] != "none": bad("reciter count shows on the reading tab")
        if r["prev"] and r["sel"] and r["next"] and not (abs(r["prev"][0] - r["sel"][1]) <= 2 and abs(r["next"][1] - r["sel"][0]) <= 2): bad("surah controls not joined " + str(r))
        ctx.close()
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        pg.goto(base + "/surahs/al-kahf/", wait_until="load"); pg.wait_for_timeout(1500)
        res["E-kahf"] = pg.evaluate("() => ({ chips: document.querySelectorAll('.rec-links > .rec-chips .chip').length, more: !!document.querySelector('.rec-links details'), sentence: [...document.querySelectorAll('#listen b')].some(b => /بصوت/.test(b.textContent)) })")
        el = pg.query_selector(".rec-links")
        if el: el.scroll_into_view_if_needed(); pg.wait_for_timeout(300); el.screenshot(path=f"{out}/abE-kahf-links.png")
        if res["E-kahf"]["chips"] != 6 or not res["E-kahf"]["more"] or res["E-kahf"]["sentence"]: bad("kahf reciter links " + str(res["E-kahf"]))
        pg.goto(base + "/radio/cairo/", wait_until="load"); pg.wait_for_timeout(2500)
        res["E-cairo"] = pg.evaluate("() => { const a = document.querySelector('[data-air]'); return { shown: !!a && !a.hidden, text: a && a.textContent, old: document.body.textContent.includes('وسيظهر الجدول هنا') }; }")
        el = pg.query_selector("[data-air]")
        if el and not el.is_hidden(): el.scroll_into_view_if_needed(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{out}/abE-cairo.png")
        if res["E-cairo"]["old"]: bad("cairo page still says no schedule")
        ctx.close()
    except Exception as e: res["E"] = str(e)[:300]; bad("E error")
    # group H: English home
    try:
        for w, h in ((500, 900), (390, 844)):
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="en", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-27T10:10:30+04:00")); pg = ctx.new_page()
            pg.goto(base + "/en/", wait_until="load"); pg.wait_for_timeout(3000)
            pg.screenshot(path=f"{out}/abH-en-{w}.png", full_page=True)
            res[f"H-{w}"] = pg.evaluate("() => ({ names: [...document.querySelectorAll('#tuner .tn')].map(e => e.textContent), heads: [...new Set([...document.querySelectorAll('h1,h2')].map(e => getComputedStyle(e).fontFamily.split(',')[0]))] })")
            if not (res[f"H-{w}"]["names"] and res[f"H-{w}"]["names"][1]): bad("english dial has no names")
            ctx.close()
    except Exception as e: res["H"] = str(e)[:300]; bad("H error")
    # group I: desktop widths
    try:
        ctx = mk(b, 1440, 900, "light"); pg = ctx.new_page()
        widths = {}
        for nm, url in (("home", "/"), ("prayer", "/#prayer"), ("adhkar", "/#adhkar"), ("contact", "/contact/"), ("tasbih", "/tasbih/")):
            pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(2500)
            widths[nm] = pg.evaluate("""() => { const R = s => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; };
              return { header: R('header .wrap') || R('header'), main: R('main .view:not([hidden])') || R('main article') || R('main'), sky: R('#v-prayer .p-sky') || R('#v-prayer .prayer-hero'), tiles: R('#times'), search: R('#hubSearch'), find: R('#v-radio>.hub-find'), you: R('#hubYou'), hero: R('#hubScene'), phero: R('#pHero') }; }""")
            pg.screenshot(path=f"{out}/abI-{nm}-1440.png")
        res["I-widths"] = widths
        hw = widths.get("home", {})
        if hw.get("search") and hw.get("hero") and (abs(hw["search"][0] - hw["hero"][0]) > 2 or abs(hw["search"][1] - hw["hero"][1]) > 2): bad("home search not as wide as the hero " + str(hw))
        pw = widths.get("prayer", {})
        if pw.get("phero") and pw.get("main") and pw["phero"][1] - pw["phero"][0] < pw["main"][1] - pw["main"][0] - 4: bad("prayer sky narrower than the tab " + str(pw))
        if pw.get("main") and hw.get("main") and pw["main"] != hw["main"]: bad("app tab widths differ " + str(pw["main"]) + str(hw["main"]))
        ctx.close()
    except Exception as e: res["I"] = str(e)[:300]; bad("I error")
    # group J: home cards
    try:
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
        el = pg.query_selector("#hubYou")
        if el: el.scroll_into_view_if_needed(); pg.wait_for_timeout(400); el.screenshot(path=f"{out}/abJ-hubyou.png")
        res["J-cont"] = pg.evaluate("""() => { const c = document.getElementById('sakinaContinue'); if (!c || !c.offsetParent) return null;
          return [...c.querySelectorAll('small,b,span')].filter(e => e.offsetParent && e.textContent.trim()).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, Math.round(r.right), e.textContent.trim().slice(0, 20)]; }); }""")
        el = pg.query_selector("#stations")
        if el: el.scroll_into_view_if_needed(); pg.wait_for_timeout(600); pg.screenshot(path=f"{out}/abJ-stations.png")
        ctx.close()
    except Exception as e: res["J"] = str(e)[:300]; bad("J error")
    # finding 38: layout shift while loading
    try:
        CLS = "window.__cls=0;window.__sh=[];new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput){window.__cls+=e.value;window.__sh.push([Math.round(e.value*1000)/1000,(e.sources||[]).map(s=>(s.node?(s.node.id||s.node.className||s.node.nodeName).toString().slice(0,30):'')+' '+Math.round(s.previousRect.y)+'>'+Math.round(s.currentRect.y)+' h'+Math.round(s.previousRect.height)+'>'+Math.round(s.currentRect.height)).slice(0,3)])}}}).observe({type:'layout-shift',buffered:true});"
        cls = {}
        for nm, url, w, h in (("ramadan-768", "/ramadan/", 768, 1024), ("wird-768", "/weekly-wird/", 768, 1024), ("home-1440", "/", 1440, 900), ("tasbih-1440", "/tasbih/", 1440, 900), ("home-390", "/", 390, 844), ("tasbih-390", "/tasbih/", 390, 844), ("quiz-390", "/memorization-quiz/", 390, 844), ("quiz-1440", "/memorization-quiz/", 1440, 900)):
            ctx = mk(b, w, h, "light"); ctx.add_init_script(CLS); pg = ctx.new_page()
            pg.goto(base + url, wait_until="load"); pg.wait_for_timeout(4000)
            cls[nm] = pg.evaluate("() => [Math.round(window.__cls*1000)/1000, window.__sh.slice(0,6), ['tasbihApp','wirdApp','quizApp'].map(id => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().height) : null; })]")
            if cls[nm][0] > 0.1: bad("layout shift " + nm + " " + str(cls[nm][0]))
            ctx.close()
        res["cls"] = cls
    except Exception as e: res["cls-err"] = str(e)[:300]; bad("cls error")
    # row 68: slow start messages; row 70: mini player steps aside under the on-air card
    try:
        ctx = mk(b, 390, 844, "light"); pg = ctx.new_page()
        held = []
        pg.route("**/*radiojar*/**", lambda route: held.append(route))
        pg.route("**/*.mp3", lambda route: held.append(route))
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
        pg.evaluate("() => { const b = document.querySelector('#stations .st[data-st=\"cairo\"]'); b && b.click(); }")
        pg.wait_for_timeout(9000)
        t9 = pg.evaluate("() => [document.documentElement.dataset.slow || '', (document.getElementById('capSub') || {}).textContent]")
        pg.wait_for_timeout(7000)
        t16 = pg.evaluate("() => [document.documentElement.dataset.slow || '', (document.getElementById('capSub') || {}).textContent]")
        res["slow"] = [t9, t16]
        if t9[0] != "2" or "بيتحمّل" not in (t9[1] or ""): bad("slow loading messages " + str(res["slow"]))
        pg.screenshot(path=f"{out}/abR-slow.png")
        ctx.close()
    except Exception as e: res["slow-err"] = str(e)[:300]; bad("slow error")
    b.close()
json.dump(res, open(f"{out}/ab.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
