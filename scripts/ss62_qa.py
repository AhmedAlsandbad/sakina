"""Sleep screen (Dec 27, row 62, review findings 62 and 30, checklist item 215). At 390x669 at night: the night button at
home opens the sleep screen; it dims after a few seconds and a touch only wakes it; a timer chosen before play starts with
play; play with nothing loaded starts the bedtime wird; the sleep page's button opens the screen with its surahs cued and
its timer; the player's «شاشة النوم» opens it on what plays. Item 215: in the background the volume stays full and playback
stops at the real end time."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
B = open("scripts/b_qa.py").read()
SEED = B.split('SEED = """')[1].split('"""')[0]
CLOCK = B.split('CLOCK = """')[1].split('"""')[0]
res = {"_bad": []}
def bad(m): res["_bad"].append(m)
NISA = {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51}
S = r"""() => { const s = document.getElementById('sleepScreen'); if (!s || s.hidden) return null; const q = c => (s.querySelector(c) || {}).textContent || '';
  return { title: q('.ss-title'), sub: q('.ss-sub'), left: q('.ss-left'), note: q('.ss-note'), dim: s.classList.contains('ss-dim'), op: getComputedStyle(s.querySelector('.ss-ui')).opacity,
    times: [...s.querySelectorAll('[data-ss]')].filter(b => !b.hidden).map(b => [b.textContent, b.getAttribute('aria-pressed')]), play: s.querySelector('.ss-play').getAttribute('aria-label') } }"""
def ctx_for(b, t="22:30", th="dark"):
    ctx = b.new_context(viewport={"width": 390, "height": 669}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(CLOCK % json.dumps("2026-12-27T" + t + ":30+04:00")); ctx.add_init_script(SEED % th)
    return ctx
with sync_playwright() as p:
    b = p.chromium.launch()
    # 1: home at night, the night button (or the screen's own opener when tonight's button is the adhkar one)
    for th in ("dark", "light"):
        ctx = ctx_for(b, th=th); pg = ctx.new_page(); key = "home-" + th
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
            had = pg.evaluate("() => { const l = document.querySelector('#hubScene a[href=\"/quran-before-sleep/\"]'); if (l) { l.click(); return true; } window.sakinaSleepScreen({ wird: true }); return false; }")
            pg.wait_for_timeout(1200)
            r0 = pg.evaluate(S); res[key] = {"button": had, "open": r0}
            pg.screenshot(path=f"{out}/ss-{key}.png")
            if not r0: bad(key + " sleep screen not open"); raise Exception("closed")
            if r0["title"] != "ورد ما قبل النوم": bad(key + " title " + r0["title"])
            pg.wait_for_timeout(9500)
            r1 = pg.evaluate(S); res[key]["dim"] = r1
            pg.screenshot(path=f"{out}/ss-{key}-dim.png")
            if not r1 or not r1["dim"]: bad(key + " did not dim")
            pg.mouse.click(195, 400); pg.wait_for_timeout(1600)
            r2 = pg.evaluate(S); res[key]["wake"] = r2
            if not r2 or r2["dim"]: bad(key + " touch did not wake or it closed")
            pg.click('#sleepScreen [data-ss="15"]'); pg.wait_for_timeout(300)
            r3 = pg.evaluate(S); res[key]["pending"] = r3
            if r3["left"] != "١٥ دقيقة": bad(key + " pending timer " + r3["left"])
            pg.click("#sleepScreen .ss-play"); pg.wait_for_timeout(6000)
            r4 = pg.evaluate(S); res[key]["playing"] = r4
            res[key]["item"] = pg.evaluate("() => { const i = sakinaApp.info(); return [i.item && i.item.title, i.state, document.getElementById('sleepSel').value] }")
            pg.screenshot(path=f"{out}/ss-{key}-play.png")
            if not (res[key]["item"][0] or "").startswith("سورة الملك"): bad(key + " wird did not start " + str(res[key]["item"]))
            if res[key]["item"][2] != "15": bad(key + " timer not applied on play " + str(res[key]["item"]))
            pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            if pg.evaluate(S): bad(key + " Escape did not close")
        except Exception as e:
            if str(e) != "closed": res.setdefault(key, {})["error"] = str(e)[:300]; bad(key + " error")
        ctx.close()
    # 2: the sleep page's button
    ctx = ctx_for(b); pg = ctx.new_page()
    try:
        pg.goto(base + "/quran-before-sleep/", wait_until="load"); pg.wait_for_timeout(1500)
        res["page"] = pg.evaluate("() => ({ plays: [...document.querySelectorAll('a.sleep-play')].map(a => [a.textContent.trim(), a.getAttribute('href'), Math.round(a.getBoundingClientRect().height)]), big: (document.querySelector('.sleep-big') || {}).textContent, timers: [...document.querySelectorAll('.sleep-timers a')].map(a => a.textContent), oldLinks: document.body.innerHTML.includes('تشغيل السورتين معًا') })")
        pg.evaluate("() => document.querySelector('.sleep-cta').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{out}/ss-page.png")
        pg.evaluate("() => document.querySelector('a.sleep-play').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{out}/ss-page-pair.png")
        pr = res["page"]
        if len(pr["plays"]) != 3 or any(x[2] < 44 for x in pr["plays"]) or pr["oldLinks"] or len(pr["timers"]) != 4: bad("sleep page buttons " + str(pr))
        pg.goto(base + "/?reciter=123&moshaf=123&surahs=32,67&sleep=30#quran", wait_until="load"); pg.wait_for_timeout(8000)
        r = pg.evaluate(S); res["deeplink"] = r
        pg.screenshot(path=f"{out}/ss-deeplink.png")
        if not r or not r["title"].startswith("سورة السجدة") or r["left"] != "٣٠ دقيقة": bad("deep link " + str(r))
    except Exception as e: res["page-error"] = str(e)[:300]; bad("page error")
    ctx.close()
    # 3: from the player, and item 215 in the background
    ctx = ctx_for(b, "10:10", "light"); pg = ctx.new_page()
    try:
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.evaluate("it => sakinaApp.playItems([it], 0)", NISA); pg.wait_for_timeout(3000)
        pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(1000)
        pg.click("#sheet .sk-sleep"); pg.wait_for_timeout(400)
        pg.click('#sheet .sleep-quick [data-sleep="15"]'); pg.wait_for_timeout(600)
        pg.click("#sheet .sk-sleep"); pg.wait_for_timeout(300)
        pg.click("#sheet [data-sleep-screen]"); pg.wait_for_timeout(1200)
        r = pg.evaluate(S); res["fromPlayer"] = r
        pg.screenshot(path=f"{out}/ss-player.png")
        if not r or r["title"] != "سورة النساء" or not r["left"].startswith("١٤:"): bad("from player " + str(r))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.evaluate("() => { const s = document.getElementById('sleepSel'); s.value = '5'; s.dispatchEvent(new Event('change', { bubbles: true })); }"); pg.wait_for_timeout(500)
        pg.evaluate("() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); const f = Date.now; Date.now = () => f() + 290000; }"); pg.wait_for_timeout(2500)
        v = pg.evaluate("() => [document.querySelector('audio').volume, document.querySelector('audio').paused]")
        pg.evaluate("() => { const f = Date.now; Date.now = () => f() + 15000; }"); pg.wait_for_timeout(2500)
        v2 = pg.evaluate("() => [document.querySelector('audio').volume, document.querySelector('audio').paused, document.getElementById('sleepSel').value]")
        res["item215"] = {"inFade": v, "afterEnd": v2}
        if v[1] or v[0] < .85: bad("215 volume dropped or stopped early " + str(v))
        if not v2[1]: bad("215 did not stop at the end " + str(v2))
    except Exception as e: res["player-error"] = str(e)[:300]; bad("player error")
    ctx.close()
    b.close()
json.dump(res, open(f"{out}/ss62.json", "w"), indent=1, ensure_ascii=False)
print("ok", res["_bad"])
