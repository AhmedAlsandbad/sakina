"""Rows 81, 84, 60, 62, 16 (Dec 28): the full player on short and tall phones and desktop, Paper and Night; surah and
radio; the timer and «المزيد»; heart, share and close sizes; «مباشر» only once the stream plays; the sleep screen.

    python scripts/pl_qa.py BASE_URL OUT_DIR"""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
A = ["--autoplay-policy=no-user-gesture-required"]
FATIHA = {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51}
M = r"""() => { const R = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const q = s => document.querySelector(s), sh = q('#sheet');
  return { vh: innerHeight, scroll: sh ? Math.round(sh.scrollTop) : 0, sheetH: sh ? Math.round(sh.scrollHeight) : 0,
    art: R(q('#sheet .sheet-art')), title: R(q('#shTitle')), ctrl: R(q('#sheet .ctrl')), play: R(q('#shPlay')), acts: R(q('#sheet .sk-actions')),
    pills: [...document.querySelectorAll('#sheet .sk-actions .sk-pill')].filter(b => !b.hidden && b.getClientRects().length).map(b => [b.className.replace('sk-pill ', '').split(' ')[0], (b.querySelector('.sk-pill-t') || b).textContent.trim(), R(b)]),
    quick: R(q('#sheet .sleep-quick')), quickOn: sh && sh.classList.contains('sk-sleep-open'), moreOn: sh && sh.classList.contains('sk-more-open'),
    fav: R(q('#shFav')), share: R(q('#sheet .sk-share')), close: R(q('#sheetClose')), favSvg: R(q('#shFav svg')), shareSvg: R(q('#sheet .sk-share svg')), closeSvg: R(q('#sheetClose > svg')),
    live: q('#liveBadge') ? [q('#liveBadge').hidden, q('#liveBadge').textContent] : null, kind: sh && sh.dataset.kind,
    mosque: !!q('#sheet .sk-scene'), extras: [...document.querySelectorAll('#sheet #shTextBtn, #sheet .sh-memo, #sheet .sh-off, #sheet #shStageBtn')].filter(e => !e.hidden).map(e => [e.textContent.trim().slice(0, 20), R(e)]) } }"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=A)
    for w, h, th in ((390, 669, "light"), (390, 669, "dark"), (393, 852, "light"), (393, 852, "dark"), (1280, 800, "light")):
        mob = w < 1000; tag = f"{w}x{h}-{th}"
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(CLOCK % json.dumps("2026-12-27T21:30:30+04:00" if th == "dark" else "2026-12-27T10:10:30+04:00")); ctx.add_init_script(SEED % th)
        pg = ctx.new_page()
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
            pg.evaluate("it => sakinaApp.playItems([it], 0)", FATIHA); pg.wait_for_timeout(2500)
            pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1200)
            r = pg.evaluate(M); res[tag + " surah"] = r; pg.screenshot(path=f"{out}/pl-{tag}-surah.png")
            res[tag + " names"] = pg.evaluate("() => ({ sub: (document.getElementById('shSub') || {}).textContent, cap: (document.getElementById('capSub') || {}).textContent, pioneers: [...document.querySelectorAll('#pioneersRail .rec-card, #pioneersShelf [aria-label]')].map(x => x.getAttribute('aria-label')).slice(0, 30) })")
            if tag == "393x852-light":
                import os
                arch = pg.locator("#sheet .sk-arch")
                for f in sorted(os.listdir("reciters/photos")):
                    if not f.endswith(".webp"): continue
                    pg.evaluate("src => { const a = document.querySelector('#sheet .sk-arch'), i = a.querySelector('img.sk-photo'); i.hidden = false; i.src = src; a.classList.add('has-photo'); }", "/reciters/photos/" + f)
                    pg.wait_for_timeout(350); arch.screenshot(path=f"{out}/face-{f[:-5]}.png")
            for k in ("fav", "share", "close"):
                if not r[k]: bad(f"{tag} {k} missing")
            if r["fav"] and r["share"] and abs((r["fav"][2] - r["fav"][0]) - (r["share"][2] - r["share"][0])) > 2: bad(f"{tag} heart {r['fav']} vs share {r['share']}")
            if r["closeSvg"] and r["share"] and abs((r["closeSvg"][2] - r["closeSvg"][0]) - (r["share"][2] - r["share"][0])) > 2: bad(f"{tag} close {r['closeSvg']} vs share {r['share']}")
            if r["favSvg"] and r["shareSvg"] and abs((r["favSvg"][2] - r["favSvg"][0]) - (r["shareSvg"][2] - r["shareSvg"][0])) > 2: bad(f"{tag} heart icon {r['favSvg']} vs share icon {r['shareSvg']}")
            # timer
            t = pg.locator("#sheet .sk-sleep"); t.click(); pg.wait_for_timeout(700)
            r2 = pg.evaluate(M); res[tag + " timer"] = r2; pg.screenshot(path=f"{out}/pl-{tag}-timer.png")
            if r2["art"] and r["art"] and (r2["art"][1] != r["art"][1] or r2["scroll"] != r["scroll"]): bad(f"{tag} timer moves the photo {r['art']} -> {r2['art']} scroll {r2['scroll']}")
            if r2["play"] and r["play"] and r2["play"][1] != r["play"][1]: bad(f"{tag} timer moves the controls")
            if r2["quick"] and r2["quick"][3] > r2["vh"]: bad(f"{tag} timer choices below the screen {r2['quick']}")
            pg.locator("#sheet .sleep-quick .sk-panel-x").click(); pg.wait_for_timeout(400)
            if pg.evaluate("() => document.getElementById('sheet').classList.contains('sk-sleep-open')"): bad(f"{tag} timer sheet did not close")
            mo = pg.locator("#sheet .sk-more")
            if mo.count() and mo.is_visible():
                mo.click(); pg.wait_for_timeout(700)
                r3 = pg.evaluate(M); res[tag + " more"] = r3; pg.screenshot(path=f"{out}/pl-{tag}-more.png")
                if any(e[1] and e[1][3] > r3["vh"] for e in r3["extras"]): bad(f"{tag} «المزيد» items below the screen {r3['extras']}")
                if r3["play"] and r["play"] and r3["play"][1] != r["play"][1]: bad(f"{tag} «المزيد» moves the controls")
                pg.locator("#sheet .sk-more-panel .sk-panel-x").click(); pg.wait_for_timeout(300)
                r3b = pg.evaluate(M)
                if r3b["moreOn"] or any(e[1] for e in r3b["extras"]): bad(f"{tag} «المزيد» did not close cleanly {r3b['extras']}")
            else: res[tag + " more"] = "no more button"
            # radio: loading then playing
            pg.evaluate("() => { const s = document.getElementById('sheetClose'); s && s.click(); }"); pg.wait_for_timeout(600)
            pg.route("**/*", lambda route: route.abort() if route.request.resource_type == "media" and "hang" in route.request.url else route.continue_())
            pg.evaluate("() => { const b = document.querySelector('#stations .st[data-st]'); if (b) b.click(); else throw Error('no station'); }")
            pg.wait_for_timeout(300)
            pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(250)
            r4 = pg.evaluate(M); res[tag + " radio loading"] = r4; pg.screenshot(path=f"{out}/pl-{tag}-radio-loading.png")
            info = pg.evaluate("() => sakinaApp.info().state")
            if info == "loading" and r4["live"] and not r4["live"][0] and r4["live"][1] == "مباشر": bad(f"{tag} «مباشر» shown while loading")
            pg.wait_for_timeout(6000)
            r5 = pg.evaluate(M); r5["state"] = pg.evaluate("() => sakinaApp.info().state"); res[tag + " radio"] = r5; pg.screenshot(path=f"{out}/pl-{tag}-radio.png")
            if r5["state"] == "playing" and r5["live"] and r5["live"][1] != "مباشر": bad(f"{tag} playing but badge {r5['live']}")
            # sleep screen
            ss = pg.evaluate("() => { const b = document.querySelector('[data-sleep-screen]'); if (b) { b.click(); return true } return false }"); pg.wait_for_timeout(1500)
            if ss: pg.screenshot(path=f"{out}/pl-{tag}-sleep.png"); res[tag + " sleep"] = pg.evaluate("() => { const s = document.querySelector('.sleep-screen, #sleepScreen, .ss'); return s ? [s.className, !!s.querySelector('.owl, [class*=owl]'), s.querySelectorAll('[class*=bird]').length] : null }")
        except Exception as e: res[tag] = {"error": str(e)[:300]}; bad(f"{tag} error {str(e)[:200]}")
        ctx.close()
    b.close()
json.dump(res, open(out + "/pl.json", "w"), ensure_ascii=False, indent=1)
print("BAD COUNT", len(res["_bad"]))
