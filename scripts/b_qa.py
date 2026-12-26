"""Small PR (Dec 26): the home «كمّل» rows, the ribbon taking over the reading row, reciter name cards, the prayer
location bar and the «على الهواء» states. Paper and Night, 375 and 430 (plus 390 for the name cards)."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
NOW = 1798000000000  # fixed "now" for the stored marks
SEED = """try{var S=function(k,v){localStorage.setItem('sakina:'+k,JSON.stringify(v))};S('tipsSeen',true);S('dhikrFloat',false);S('themeMode','manual');S('theme','%s');
S('lastItem',{kind:'file',url:'https://server7.mp3quran.net/basit/004.mp3',title:'سورة النساء',sub:'عبدالباسط عبدالصمد',key:'f:basit:4'});
S('pos:https://server7.mp3quran.net/basit/004.mp3',853);
S('lastRead',{s:4,a:6,t:Date.now()-3600e3});
S('qdays',[new Date(Date.now()-864e5).toISOString().slice(0,10),new Date().toISOString().slice(0,10)]);
S('ayahMarks',[{k:'stop',stop:1,s:18,a:10,slug:'al-kahf',name:'الكهف',t:Date.now()-600e3}]);}catch(e){}"""
HOME = r"""() => { const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const g = document.getElementById('hubYou'), l = document.getElementById('sakinaContinue'), r = document.getElementById('resumeRead');
  const row = e => e && !e.hidden ? { box: R(e), title: (e.querySelector('.sakina-continue-copy b,.rr-title') || {}).textContent, meta: (e.querySelector('.sakina-continue-copy span,.rr-meta') || {}).textContent,
    ic: R(e.querySelector('.kc-ic,.resume-read-icon')), go: R(e.querySelector('.kc-go,.rr-go')), goBg: e.querySelector('.kc-go,.rr-go') && getComputedStyle(e.querySelector('.kc-go,.rr-go')).backgroundColor,
    goFg: e.querySelector('.kc-go,.rr-go') && getComputedStyle(e.querySelector('.kc-go,.rr-go')).color, href: e.getAttribute('href') } : null;
  const sb = document.querySelector('#hubScene .scene-acts .pill-ghost');
  const air = document.getElementById('onAir');
  return { vw: innerWidth, sw: document.documentElement.scrollWidth, listen: row(l), read: row(r), stopMark: !!document.getElementById('stopMark'), sceneHref: sb && sb.getAttribute('href'), sceneTx: sb && sb.textContent.trim(),
    air: air && { state: air.dataset.state, kick: (air.querySelector('.oa-state') || {}).textContent, title: (air.querySelector('.oa-title') || {}).textContent, sub: (air.querySelector('.oa-sub') || {}).textContent, go: (air.querySelector('.oa-go') || {}).textContent, eq: air.querySelector('.oa-eq') && getComputedStyle(air.querySelector('.oa-eq')).display, box: R(air) } }; }"""
CARDS = r"""() => { const out = []; document.querySelectorAll('#v-quran .rec-cell>.rec-card').forEach(c => { const a = c.querySelector('.rec-art.typo'); if (!a || !a.offsetParent) return; const n = a.querySelector('.typo-mono'), bd = c.querySelector('.rec-play-badge');
  const ar = a.getBoundingClientRect(), nr = n.getBoundingClientRect(), br = bd && bd.getBoundingClientRect();
  out.push({ name: n.textContent, lines: Math.round(nr.height / parseFloat(getComputedStyle(n).lineHeight)), inside: nr.left >= ar.left - 1 && nr.right <= ar.right + 1 && nr.top >= ar.top - 1 && nr.bottom <= ar.bottom + 1,
    touch: !!(br && nr.bottom > br.top - 2 && nr.left < br.right && nr.right > br.left), font: getComputedStyle(n).fontFamily.slice(0, 40), size: getComputedStyle(n).fontSize }); }); return out.slice(0, 30); }"""
PRAY = r"""() => { const h = document.querySelector('#v-prayer>.sh>h2'), l = document.querySelector('#v-prayer .p-loc'), c = document.getElementById('pHero');
  const H = h.getBoundingClientRect(), L = l.getBoundingClientRect(), C = c.getBoundingClientRect(); const s = document.getElementById('pCity'), gb = document.getElementById('pGeo');
  return { locH: Math.round(L.height), above: Math.round(L.top - H.bottom), below: Math.round(C.top - L.bottom), selH: Math.round(s.getBoundingClientRect().height), geoH: Math.round(gb.getBoundingClientRect().height), vw: innerWidth, sw: document.documentElement.scrollWidth }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for w in (375, 390, 430):
            ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); nm = f"{th}-{w}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
                res["home-" + nm] = pg.evaluate(HOME)
                res["gaps-" + nm] = pg.evaluate("""() => { const q = s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.bottom + scrollY), Math.round(r.left), Math.round(r.right)]; };
                  const L = [['search', '#v-radio>.hub-find'], ['kc', '#hubYou'], ['ram', '#ramadanHome'], ['tiles', '#v-radio>.discover'], ['head', '#stationsHeading h2'], ['intro', '#stationsHeading p'], ['air', '#onAir']];
                  const o = {}; let prev = null; L.forEach(([k, s]) => { const b = q(s); o[k] = b; if (b && prev) o[k + '_gap'] = b[0] - prev[1]; if (b) prev = b; }); return o; }""")
                if w != 390:
                    hf = pg.query_selector("#v-radio>.hub-find")
                    if hf:
                        top = pg.evaluate("() => document.querySelector('#v-radio>.hub-find').getBoundingClientRect().top + scrollY - 8")
                        pg.evaluate(f"() => window.scrollTo(0, {int(top)})"); pg.wait_for_timeout(400); pg.screenshot(path=f"{out}/rhythm-{nm}.png")
                g = pg.query_selector("#hubYou")
                if g and g.is_visible() and w != 390: g.scroll_into_view_if_needed(); pg.wait_for_timeout(300); g.screenshot(path=f"{out}/kc-{nm}.png")
                t = pg.query_selector(".discover-tools")
                if t and t.is_visible() and w == 375: t.scroll_into_view_if_needed(); pg.wait_for_timeout(300); t.screenshot(path=f"{out}/tiles-{nm}.png")
                tu = pg.query_selector("#tuner")
                if tu and w != 390: tu.scroll_into_view_if_needed(); pg.wait_for_timeout(400); tu.screenshot(path=f"{out}/tuner-{nm}.png")
                st = pg.query_selector("#stations")
                if st and w == 375: st.scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=f"{out}/stations-{nm}.png")
                a = pg.query_selector("#onAir")
                if a and w != 390:
                    a.scroll_into_view_if_needed(); pg.wait_for_timeout(300); a.screenshot(path=f"{out}/air-idle-{nm}.png")
                    pg.evaluate("() => document.querySelector('#onAir .oa-go').click()"); pg.wait_for_timeout(400)
                    res["air-tap-" + nm] = pg.evaluate(HOME)["air"]; a.screenshot(path=f"{out}/air-tap-{nm}.png")
                    pg.wait_for_timeout(9000); res["air-later-" + nm] = pg.evaluate(HOME)["air"]; a.screenshot(path=f"{out}/air-later-{nm}.png")
                    pg.evaluate("() => { const s = window.sakinaApp && sakinaApp.info(); if (s && s.playing) document.querySelector('#onAir .oa-go').click(); }"); pg.wait_for_timeout(600)
                    res["air-stop-" + nm] = pg.evaluate(HOME)["air"]; a.screenshot(path=f"{out}/air-stop-{nm}.png")
                pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3500)
                pg.evaluate("() => { const q = document.getElementById('qListen'); if (q) q.click(); }"); pg.wait_for_timeout(1200)
                res["cards-" + nm] = pg.evaluate(CARDS)
                sh = pg.query_selector("#v-quran .rec-cell .rec-art.typo")
                if sh: sh.scroll_into_view_if_needed(); pg.wait_for_timeout(500); pg.screenshot(path=f"{out}/names-{nm}.png")
                pg.goto(base + "/#prayer", wait_until="load"); pg.wait_for_timeout(2500)
                res["pray-" + nm] = pg.evaluate(PRAY); pg.screenshot(path=f"{out}/pray-{nm}.png", clip={"x": 0, "y": 0, "width": w, "height": 420})
            except Exception as e:
                res[nm + "-error"] = str(e)[:300]
            ctx.close()
    # row 25: the bell after the reminders sheet; row 24: search inside an open reciter
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(SEED % "light"); pg = ctx.new_page()
    try:
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
        RB = "() => { const r = e => { const x = document.getElementById(e).getBoundingClientRect(); return [Math.round(x.left), Math.round(x.top), Math.round(x.width), Math.round(x.height)]; }; return { bell: r('remindersBtn'), aa: r('textSizeBtn'), pseudo: getComputedStyle(document.getElementById('remindersBtn'), '::before').content }; }"
        before = pg.evaluate(RB); pg.screenshot(path=f"{out}/bell-before.png", clip={"x": 0, "y": 0, "width": 390, "height": 120})
        pg.evaluate("() => document.getElementById('remindersBtn').click()"); pg.wait_for_timeout(1200); pg.screenshot(path=f"{out}/bell-sheet.png")
        pg.evaluate("() => { const c = document.querySelector('.sakina-reminder-close'); if (c) c.click(); }"); pg.wait_for_timeout(1200)
        after = pg.evaluate(RB); pg.screenshot(path=f"{out}/bell-after.png", clip={"x": 0, "y": 0, "width": 390, "height": 120})
        pg.evaluate("() => { location.hash = '#adhkar'; }"); pg.wait_for_timeout(1200); after2 = pg.evaluate(RB)
        res["bell"] = {"before": before, "after": after, "otherTab": after2}
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(3500)
        pg.evaluate("() => { const q = document.getElementById('qListen'); if (q) q.click(); }"); pg.wait_for_timeout(800)
        pg.evaluate("() => { const c = document.querySelector('#v-quran .rec-cell .rec-open'); if (c) c.click(); }"); pg.wait_for_timeout(1500)
        out24 = {}
        for q in ("عبدالعزيز سحيم", "الكهف الحصري", "الكهف"):
            pg.fill("#suraSearch", q); pg.wait_for_timeout(600)
            out24[q] = pg.evaluate("() => ({ suras: document.querySelectorAll('#suraList .sura').length, empty: (document.querySelector('#suraList .empty') || {}).textContent || '', all: !!document.getElementById('suraAll') })")
        pg.screenshot(path=f"{out}/search-in-reciter.png")
        pg.fill("#suraSearch", "الكهف الحصري"); pg.wait_for_timeout(500); pg.evaluate("() => document.getElementById('suraAll').click()"); pg.wait_for_timeout(1200)
        out24["after-all"] = pg.evaluate("() => ({ pick: !document.getElementById('qPick').hidden, q: document.getElementById('recSearch').value, rows: document.querySelectorAll('#recList button, #recList a').length })")
        pg.screenshot(path=f"{out}/search-all.png")
        res["search24"] = out24
        # the main search box while a reciter is open: results right under the box
        top = {}
        pg.evaluate("() => { const c = document.querySelector('#v-quran .rec-cell .rec-open'); if (c) c.click(); }"); pg.wait_for_timeout(1200)
        for q in ("عبدالعزيز سحيم", "الكهف الحصري", "الحصري", "زززز"):
            pg.fill("#ayahQ", q); pg.wait_for_timeout(1800)
            top[q] = pg.evaluate("""() => { const box = document.getElementById('ayahSearch').getBoundingClientRect().bottom + scrollY;
              const vis = e => e && e.offsetParent !== null && e.getBoundingClientRect().height > 0;
              const cand = [...document.querySelectorAll('#ayahSearch .qs-surahs .qs-surah, #ayahSearch .qs-page, #ayahHits .qs-item, #recList button, #recList a, #radList button:not(.link-btn), #ayahHits .qs-status')].filter(vis);
              const first = cand[0]; return { searching: document.getElementById('v-quran').classList.contains('q-searching'), n: cand.length,
                firstTxt: first ? first.textContent.trim().slice(0, 60) : '', gap: first ? Math.round(first.getBoundingClientRect().top + scrollY - box) : null,
                shelves: vis(document.getElementById('recShelves')), clips: vis(document.getElementById('hubClips')), openMushaf: vis(document.getElementById('qOpenMushaf')), reciterOpen: vis(document.getElementById('qReciter')) }; }""")
            pg.screenshot(path=f"{out}/top-search-{len(top)}.png")
        res["searchTop"] = top
    except Exception as e:
        res["bell-search-error"] = str(e)[:300]
    ctx.close()
    CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
    for when in ("2026-12-26T05:50", "2026-12-26T08:30", "2026-12-26T10:30", "2026-12-27T10:30", "2026-12-26T14:00", "2026-12-27T14:00", "2026-12-26T16:30", "2026-12-26T18:30", "2026-12-26T21:30", "2026-12-27T21:30", "2027-01-01T11:00", "2027-02-20T11:00"):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(CLOCK % json.dumps(when + ":00+04:00")); ctx.add_init_script(SEED % "light")
        pg = ctx.new_page()
        try:
            pg.goto(base + "/", wait_until="load")
            first = pg.evaluate("() => { const a = document.querySelector('#hubScene .scene-acts .pill-ghost'); const r = a.getBoundingClientRect(); return [a.textContent.trim(), a.getAttribute('href'), Math.round(r.width), Math.round(r.height)]; }")
            pg.wait_for_timeout(3000)
            later = pg.evaluate("() => { const a = document.querySelector('#hubScene .scene-acts .pill-ghost'), l = document.getElementById('sceneListenTx'); const r = a.getBoundingClientRect(); return [a.textContent.trim(), a.getAttribute('href'), Math.round(r.width), Math.round(r.height), l.textContent.trim(), document.getElementById('hubPrayers').dataset.now || ''] ; }")
            res["slot-" + when] = {"first": first, "later": later}
            acts = pg.query_selector("#hubScene .scene-acts")
            if acts: acts.screenshot(path=f"{out}/slot-{when.replace(':', '')}.png")
        except Exception as e:
            res["slot-" + when + "-error"] = str(e)[:300]
        ctx.close()
    b.close()
bad = []
for k, v in res.items():
    if k.endswith("-error"): bad.append(k); continue
    if k.startswith("home-"):
        if v["sw"] > v["vw"] + 1: bad.append(k + ":overflow")
        L, Rr = v["listen"], v["read"]
        if not L or not Rr: bad.append(k + ":row-missing"); continue
        if abs((L["box"][3] - L["box"][1]) - (Rr["box"][3] - Rr["box"][1])) > 14: bad.append(k + ":row-height")
        if L["goBg"] != Rr["goBg"] or L["goFg"] != Rr["goFg"]: bad.append(k + ":button-style")
        if abs(L["go"][2] - L["go"][0] - (Rr["go"][2] - Rr["go"][0])) > 2: bad.append(k + ":button-width")
        if "al-kahf" not in (Rr["href"] or ""): bad.append(k + ":ribbon-href")
        if v["stopMark"]: bad.append(k + ":stopmark-dup")
    if k.startswith("cards-"):
        if not v: bad.append(k + ":none")
        for c in v:
            if not c["inside"] or c["touch"] or c["lines"] > 2: bad.append(k + ":" + c["name"])
    if k == "bell" and (v["after"]["bell"] != v["before"]["bell"] or v["otherTab"]["bell"] != v["before"]["bell"]): bad.append("bell-moved")
    if k == "search24" and (not v["عبدالعزيز سحيم"]["all"] or not v["after-all"]["pick"] or v["after-all"]["rows"] == 0): bad.append("search24")
    if k == "searchTop":
        for q, r in v.items():
            if r["shelves"] or r["clips"] or r["openMushaf"] or r["reciterOpen"] or (r["gap"] is not None and r["gap"] > 260): bad.append("searchTop:" + q)
    if k.startswith("slot-"):
        if "كمّل" in v["later"][0] or "كمّل" in v["later"][4] or v["later"][3] != v["first"][3]: bad.append(k)
    if k.startswith("pray-"):
        if v["locH"] < 44 or v["locH"] > 46 or abs(v["above"] - v["below"]) > 4 or v["sw"] > v["vw"] + 1: bad.append(k)
res["_bad"] = bad
json.dump(res, open(f"{out}/b.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
