"""Player with the home scene (and the prayer card) (Dec 27, rows 60 and 61, review findings 56 to 61 and 63). At 390x669 (his iPhone in the
in-app browser), 393x852 and 1280x800, Paper and Night, at five hours: the scene's sky behind the photo, the photo, names,
progress, controls and the three main tools fit without scrolling, «المزيد» opens the rest, the timer chips read in whole
words with «من غير مؤقت», the heart sits in the top bar (outline when off), the radio's controls do not move while it
starts, a surah played on its own has next and previous, and the lock-screen picture is saved for a look."""
import json, sys, base64
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
NISA = {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51}
FATIHA = {"kind": "file", "key": "q:husary:1", "title": "سورة الفاتحة", "sub": "محمود خليل الحصري", "eyebrow": "حفص عن عاصم", "url": "https://server13.mp3quran.net/husr/001.mp3"}
M = r"""() => { const s = document.getElementById('sheet'), R = e => e && e.getBoundingClientRect();
  const vis = e => e && !e.hidden && getComputedStyle(e).display !== 'none' && R(e).width > 0;
  const bar = s.querySelector('.sk-actions'), tools = [...bar.children].filter(vis).map(e => ({ t: (e.querySelector('.sk-pill-t,span') || e).textContent.trim(), top: Math.round(R(e).top), r: Math.round(R(e).right), b: Math.round(R(e).bottom), w: Math.round(R(e).width), h: Math.round(R(e).height) }));
  const fav = document.getElementById('shFav'), fr = R(fav), sh = R(document.querySelector('#sheet .sk-share'));
  const path = fav && fav.querySelector('svg [opacity]');
  const sc = s.querySelector('.sk-scene'), art = R(s.querySelector('.sk-arch'));
  const title = document.getElementById('shTitle'), ey = document.getElementById('shEyebrow');
  return { vh: innerHeight, scroll: s.scrollTop, tools, lowest: Math.max(...tools.map(t => t.b)), play: Math.round(R(document.getElementById('shPlay')).bottom),
    scene: sc ? { n: sc.childElementCount, h: Math.round(R(sc).height), sky: (sc.querySelector('stop') || {}).getAttribute && sc.querySelector('stop').getAttribute('stop-color') } : null,
    art: [Math.round(art.left), Math.round(art.top), Math.round(art.width), Math.round(art.height)],
    fav: vis(fav) ? { top: Math.round(fr.top), sameRow: Math.abs(fr.top - sh.top) < 4, off: fav.getAttribute('aria-pressed'), fill: path ? getComputedStyle(path).opacity : null } : null,
    centred: title ? Math.round((R(title).left + R(title).right) / 2 - (R(s).left + R(s).right) / 2) : null, eyAlign: ey ? getComputedStyle(ey).textAlign : null,
    next: document.getElementById('shNext').disabled, prev: document.getElementById('shPrev').disabled } }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((390, 669), (393, 852), (1280, 800)):
        for th, t in (("light", "10:10"), ("dark", "21:30")):
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"{w}x{h}-{th}"
            try:
                pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
                pg.evaluate("it => sakinaApp.playItems([it], 0)", NISA); pg.wait_for_timeout(2500)
                pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1600)
                r = pg.evaluate(M); res[key] = r
                pg.screenshot(path=f"{out}/pl-{key}.png")
                if not r["scene"] or r["scene"]["n"] < 5: bad(key + " no scene")
                if r["lowest"] > r["vh"]: bad(f"{key} tools below the screen {r['lowest']} > {r['vh']}")
                if len({x["top"] for x in r["tools"]}) != 1: bad(key + " tools not on one row")
                labels = [x["t"] for x in sorted(r["tools"], key=lambda x: -x["r"])]
                if labels[:1] != ["المؤقت"] or "المزيد" not in labels: bad(key + " tool order " + str(labels))
                if r["centred"] is None or abs(r["centred"]) > 6: bad(key + " title not centred")
                if not r["fav"] or not r["fav"]["sameRow"] or r["fav"]["fill"] not in ("0",): bad(key + " heart " + str(r["fav"]))
                pg.click("#sheet .sk-more"); pg.wait_for_timeout(500)
                res[key + "-more"] = pg.evaluate(M)["tools"]
                pg.screenshot(path=f"{out}/pl-{key}-more.png")
                if len(res[key + "-more"]) < 6: bad(key + " more opens too little")
                pg.click("#sheet .sk-more"); pg.click("#sheet .sk-sleep"); pg.wait_for_timeout(500)
                res[key + "-timer"] = pg.evaluate("() => [...document.querySelectorAll('#sheet .sleep-quick button')].filter(e => !e.hidden).map(e => [e.textContent.trim(), e.getAttribute('aria-pressed'), Math.round(e.getBoundingClientRect().height)])")
                pg.evaluate("() => { const q = document.querySelector('#sheet .sleep-quick'); q && q.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(300)
                pg.screenshot(path=f"{out}/pl-{key}-timer.png")
                tl = [x[0] for x in res[key + "-timer"]]
                if "١٥ دقيقة" not in tl or "من غير مؤقت" not in tl or "شاشة النوم" not in tl: bad(key + " timer labels " + str(tl))
                if w == 390 and th == "light":
                    art = pg.evaluate("() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return m ? { t: m.title, a: m.artist, al: m.album, src: (m.artwork[0] || {}).src || '' } : null }")
                    if art and art["src"].startswith("data:image/png;base64,"):
                        open(f"{out}/lock-{th}.png", "wb").write(base64.b64decode(art["src"].split(",", 1)[1])); art["src"] = "data"
                    res["lock"] = art
            except Exception as e: res[key] = {"error": str(e)[:300]}; bad(key + " error")
            ctx.close()
    # the sky through the day, and the lock-screen picture at night (Paper, 390)
    for t in ("05:45", "12:30", "16:40", "17:55", "23:30"):
        ctx = b.new_context(viewport={"width": 390, "height": 669}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % "light")
        pg = ctx.new_page()
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
            pg.evaluate("it => sakinaApp.playItems([it], 0)", NISA); pg.wait_for_timeout(2500)
            pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1400)
            pg.screenshot(path=f"{out}/pl-sky-{t.replace(':', '')}.png", clip={"x": 0, "y": 0, "width": 390, "height": 420})
            res["sky-" + t] = pg.evaluate("() => (document.querySelector('#sheet .sk-scene stop') || {}).outerHTML || null")
            if t == "23:30":
                art = pg.evaluate("() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return m ? (m.artwork[0] || {}).src || '' : '' }")
                if art.startswith("data:image/png;base64,"): open(f"{out}/lock-night.png", "wb").write(base64.b64decode(art.split(",", 1)[1]))
        except Exception as e: res["sky-" + t] = {"error": str(e)[:200]}; bad("sky " + t + " error")
        ctx.close()
    # a surah on its own: next and previous; the radio: controls stay put while it starts
    ctx = b.new_context(viewport={"width": 390, "height": 669}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(CLOCK % json.dumps("2026-12-27T10:10:30+04:00")); ctx.add_init_script(SEED % "light")
    pg = ctx.new_page()
    try:
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.evaluate("it => sakinaApp.playItems([it], 0)", FATIHA); pg.wait_for_timeout(2000)
        pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1000)
        a = pg.evaluate("() => [document.getElementById('shPrev').disabled, document.getElementById('shNext').disabled]")
        pg.click("#shNext"); pg.wait_for_timeout(1500)
        n = pg.evaluate("() => { const i = sakinaApp.info().item; return [i.title, i.url, document.getElementById('shPrev').disabled, document.getElementById('shNext').disabled] }")
        res["chain"] = {"fatiha": a, "after": n}
        if a != [True, False] or n[0] != "سورة البقرة" or not n[1].endswith("/husr/002.mp3") or n[2]: bad("chain " + str(res["chain"]))
        pg.click("#sheetClose"); pg.wait_for_timeout(600)
        pg.evaluate("() => { const b = document.getElementById('heroBtn'); b && b.click(); }"); pg.wait_for_timeout(300)
        pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(900)
        y0 = pg.evaluate("() => Math.round(document.getElementById('shPlay').getBoundingClientRect().top)")
        pg.wait_for_timeout(6000)
        y1 = pg.evaluate("() => Math.round(document.getElementById('shPlay').getBoundingClientRect().top)")
        res["radio"] = {"y0": y0, "y1": y1, "wave": pg.evaluate("() => { const c = document.getElementById('shWave'); return c ? [c.hidden, getComputedStyle(c).display, getComputedStyle(c).visibility] : null }")}
        pg.screenshot(path=f"{out}/pl-radio.png")
        if abs(y1 - y0) > 2: bad(f"radio controls moved {y0} -> {y1}")
    except Exception as e: res["chain"] = {"error": str(e)[:300]}; bad("chain/radio error")
    ctx.close()
    # the prayer card with the home mosque, by day and at night
    for th, t in (("light", "10:10"), ("dark", "21:30")):
        for w, h in ((390, 669), (1280, 800)):
            mobile = w < 1000
            ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
            ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
            pg = ctx.new_page(); key = f"prayer-{w}-{th}"
            try:
                pg.goto(base + "/#prayer", wait_until="load"); pg.wait_for_timeout(3500)
                r = pg.evaluate("""() => { const h = document.getElementById('pHero'), m = h && h.querySelector('.p-ms'); if (!m) return null; const a = m.getBoundingClientRect(), c = h.getBoundingClientRect();
                  const txt = [...h.querySelectorAll('.now-title,.count-big,.dim,.p-left,.eyebrow')].filter(e => e.getBoundingClientRect().width).map(e => { const r = e.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(e); const t = range.getBoundingClientRect(); return [t.left, t.right, t.top, t.bottom]; });
                  return { inCard: a.left >= c.left && a.right <= c.right && a.bottom <= c.bottom, pos: getComputedStyle(m).position, hit: txt.filter(t => t[0] < a.right && t[1] > a.left && t[2] < a.bottom && t[3] > a.top).length, sky: h.dataset.sky } }""")
                res[key] = r
                hero = pg.query_selector("#pHero")
                if hero: hero.screenshot(path=f"{out}/{key}.png")
                if not r or not r["inCard"] or r["pos"] != "absolute" or r["hit"]: bad(key + " mosque " + str(r))
            except Exception as e: res[key] = {"error": str(e)[:200]}; bad(key + " error")
            ctx.close()
    b.close()
json.dump(res, open(f"{out}/pl60.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
