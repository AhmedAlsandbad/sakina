"""Stream stability (Dec 27, his ask: playback must not cut and stay cut).

Simulates dead sources by aborting audio requests, then checks every player
keeps reconnecting with an honest status instead of giving up after a few
tries: the app player (live + file), the /radio/ station cards, and the
English home radio. Stopping must still stop the reconnect loop.
"""
import json
import sys

from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")
res = {}

LIVE = {"kind": "live", "key": "st:qa", "title": "إذاعة اختبار", "sub": "بث مباشر",
        "eyebrow": "بث مباشر", "url": "https://dead.invalid/live-stream"}
FILE = {"kind": "file", "key": "q:qa:1", "title": "سورة الفاتحة", "sub": "قارئ",
        "eyebrow": "حفص عن عاصم", "url": "https://dead.invalid/001.mp3", "n": 1}

with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])

    # App player, live: retries must pass the old cap of 3 and keep going.
    ctx = b.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.route("**dead.invalid/**", lambda r: r.abort())
    pg.goto(base + "/", wait_until="load")
    pg.wait_for_timeout(2000)
    pg.evaluate("it => sakinaApp.playItems([it], 0)", LIVE)
    pg.wait_for_function("() => sakinaApp.info().retries >= 4", timeout=30000)
    res["app-live"] = pg.evaluate(
        "() => ({ retries: sakinaApp.info().retries, state: sakinaApp.info().state,"
        " status: document.getElementById('heroStatus').textContent })")
    pg.evaluate("() => sakinaApp.toggle()")
    pg.wait_for_timeout(500)
    res["app-live-stop"] = pg.evaluate(
        "() => ({ playing: sakinaApp.info().playing, state: sakinaApp.info().state })")

    # App player, file: same, with resume position kept.
    pg.evaluate("it => sakinaApp.playItems([it], 0)", FILE)
    pg.wait_for_function("() => sakinaApp.info().retries >= 3", timeout=30000)
    res["app-file"] = pg.evaluate(
        "() => ({ retries: sakinaApp.info().retries, state: sakinaApp.info().state })")
    pg.evaluate("() => sakinaApp.toggle()")
    ctx.close()

    # /radio/ station cards: a dead stream shows reconnecting, not silent Play.
    ctx = b.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.route("**stream.radiojar.com/**", lambda r: r.abort())
    pg.goto(base + "/radio/", wait_until="load")
    pg.wait_for_timeout(1500)
    pg.click("[data-play-stream]")
    pg.wait_for_function(
        "() => { const n = document.querySelector('.station-note');"
        " return n && !n.hidden && n.textContent.includes('إعادة الاتصال'); }",
        timeout=30000)
    res["radio-card"] = pg.evaluate(
        "() => document.querySelector('.station-note').textContent")
    pg.click("[data-play-stream]")
    pg.wait_for_timeout(500)
    res["radio-card-stop"] = pg.evaluate(
        "() => { const n = document.querySelector('.station-note');"
        " return !n || n.hidden || !n.textContent; }")
    ctx.close()

    # English home radio.
    ctx = b.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.route("**radiojar.com/**", lambda r: r.abort())
    pg.route("**qurango.net/**", lambda r: r.abort())
    pg.goto(base + "/en/", wait_until="load")
    pg.wait_for_timeout(2000)
    pg.evaluate("() => document.getElementById('heroBtn').click()")
    pg.wait_for_function(
        "() => document.getElementById('heroStatus').textContent.includes('reconnecting')",
        timeout=30000)
    res["en-radio"] = pg.evaluate(
        "() => document.getElementById('heroStatus').textContent")
    ctx.close()
    b.close()

bad = []
if not (res.get("app-live", {}).get("retries", 0) >= 4
        and res["app-live"]["state"] == "loading"
        and "إعادة الاتصال" in res["app-live"]["status"]):
    bad.append("app-live")
if res.get("app-live-stop", {}).get("playing") is not False:
    bad.append("app-live-stop")
if not (res.get("app-file", {}).get("retries", 0) >= 3
        and res["app-file"]["state"] == "loading"):
    bad.append("app-file")
if "إعادة الاتصال" not in str(res.get("radio-card", "")):
    bad.append("radio-card")
if res.get("radio-card-stop") is not True:
    bad.append("radio-card-stop")
if "reconnecting" not in str(res.get("en-radio", "")):
    bad.append("en-radio")
res["_bad"] = bad
print(json.dumps(res, ensure_ascii=False, indent=1))
print("BAD", bad)
sys.exit(1 if bad else 0)
