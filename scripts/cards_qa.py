"""Third audit report (Dec 29), P0 audio faults on the station cards of /radio/ (seo-core.js):
1. a reconnect while the stream is not paused used to press the card's button, which stopped the radio
2. on browsers that play HLS themselves (Safari, iPhone) Abu Dhabi and Oman never got their address
3. leaving /radio/ while a card plays lost the radio (the player is made with new Audio(), not in the page)
Google Chrome, 393x852.

    python scripts/cards_qa.py BASE_URL OUT_DIR"""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
NATIVE_HLS = """(() => { const o = HTMLMediaElement.prototype.canPlayType;
  HTMLMediaElement.prototype.canPlayType = function (t) { return /mpegurl/i.test(t) ? 'maybe' : o.call(this, t); }; })();"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"])
    def ctx(native=False):
        c = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar")
        if native: c.add_init_script(NATIVE_HLS)
        return c
    # 1. reconnect never stops the radio
    c = ctx(); pg = c.new_page()
    pg.goto(base + "/radio/", wait_until="load"); pg.wait_for_timeout(1500)
    btn = pg.locator('[data-play-stream*="qurango"], [data-play-stream]').first
    btn.click(); pg.wait_for_timeout(6000)
    st0 = pg.evaluate("() => { const a = (window.__skAudios || [])[0]; return a ? { paused: a.paused, t: a.currentTime, src: a.__skSrc || a.src } : null; }")
    res["before"] = st0
    if not st0 or st0["paused"]: bad(f"card did not start: {st0}")
    pg.evaluate("() => window.__skAudios[0].dispatchEvent(new Event('error'))")
    pg.wait_for_timeout(5000)
    st1 = pg.evaluate("() => { const a = window.__skAudios[0], card = document.querySelector('.station-card.playing'); return { paused: a.paused, playingCard: !!card, pressed: document.querySelector('[data-play-stream][aria-pressed=\"true\"]') ? true : false }; }")
    res["after_drop"] = st1
    if not st1["playingCard"] or not st1["pressed"]: bad(f"a dropped stream stopped the card instead of reconnecting: {st1}")
    pg.screenshot(path=f"{out}/cards-reconnect.png")
    # 3. leaving the page keeps the radio (hand-off bar on the next page)
    pg.goto(base + "/quran/", wait_until="load"); pg.wait_for_timeout(2500)
    ho = pg.evaluate("() => !!document.querySelector('.handoff')")
    res["handoff_bar"] = ho
    if not ho: bad("leaving /radio/ while a card played: no way to continue on the next page")
    pg.screenshot(path=f"{out}/cards-handoff.png")
    c.close()
    # 2. HLS played natively: Abu Dhabi and Oman get their own address
    for key in ("abu", "oman"):
        c = ctx(native=True); pg = c.new_page()
        pg.goto(base + "/radio/", wait_until="load"); pg.wait_for_timeout(1500)
        first = pg.locator('[data-play-stream]:not([data-play-stream*=".m3u8"])').first
        first.click(); pg.wait_for_timeout(2500)
        h = pg.locator('[data-play-stream*=".m3u8"]')
        n = h.count()
        if n == 0: bad("no HLS station card on /radio/"); c.close(); break
        target = h.nth(0 if key == "abu" else min(1, n - 1))
        want = target.get_attribute("data-play-stream")
        target.click(); pg.wait_for_timeout(2500)
        src = pg.evaluate("() => window.__skAudios[0].getAttribute('src') || ''")
        res[f"hls_{key}"] = [want, src]
        if src != want: bad(f"native HLS {key}: player address {src!r}, card {want!r}")
        c.close()
    # row 117: the home dial tunes for real while the radio plays, and starts nothing when it is off
    c = ctx(); pg = c.new_page()
    pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
    pg.evaluate("() => { const t = document.getElementById('tuner'); t.scrollIntoView({ block: 'center' }); t.focus(); }")
    pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(1500)
    k0 = pg.evaluate("() => { const i = window.sakinaApp.info(); return [i.item && i.item.key || '', i.playing]; }")
    res["dial_off"] = k0
    if k0[1]: bad(f"the dial started the radio while it was off: {k0}")
    pg.evaluate("() => document.querySelector('#stations .st[data-st=\"cairo\"]').click()"); pg.wait_for_timeout(3000)
    pg.evaluate("() => { const t = document.getElementById('tuner'); t.focus(); }")
    before = pg.evaluate("() => window.sakinaApp.info().item.key")
    pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(250); pg.screenshot(path=f"{out}/cards-dial-tuning.png")
    pg.wait_for_timeout(2500)
    after = pg.evaluate("() => { const i = window.sakinaApp.info(); return [i.item && i.item.key || '', i.playing, document.getElementById('tuner').dataset.st]; }")
    res["dial_on"] = [before, after]
    if after[0] == before or not after[1] or after[0] != "st:" + after[2]: bad(f"the dial did not switch the playing station: {before} -> {after}")
    pg.screenshot(path=f"{out}/cards-dial-after.png")
    c.close()
    b.close()
json.dump(res, open(f"{out}/cards.json", "w"), ensure_ascii=False, indent=1)
print("bad:", len(res["_bad"]))
