"""Gapless stream QA (Dec 27): a live stall must crossfade to the hot
standby instead of going silent, and the next surah must preload while
the current one plays. Measures the audible gap the switch reports."""
import io
import json
import math
import struct
import sys
import wave

from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")


def wav_bytes(seconds=30, rate=8000):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        frames = b"".join(
            struct.pack("<h", int(6000 * math.sin(2 * math.pi * 220 * i / rate)))
            for i in range(rate * seconds)
        )
        w.writeframes(frames)
    return buf.getvalue()


WAV = wav_bytes()
LIVE = {"kind": "live", "key": "st:qa", "title": "إذاعة اختبار", "sub": "بث مباشر",
        "eyebrow": "بث مباشر", "url": "https://gap.test/live.wav"}
Q1 = {"kind": "file", "key": "q:qa:1", "title": "سورة الفاتحة", "sub": "قارئ",
      "eyebrow": "حفص", "url": "https://gap.test/001.wav", "n": 1}
Q2 = {"kind": "file", "key": "q:qa:2", "title": "سورة البقرة", "sub": "قارئ",
      "eyebrow": "حفص", "url": "https://gap.test/002.wav", "n": 2}

res = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    hits = []
    pg.route("**gap.test/**", lambda r: (hits.append(r.request.url),
             r.fulfill(status=200, content_type="audio/wav", body=WAV)))
    pg.goto(base + "/", wait_until="load")
    pg.wait_for_timeout(2000)

    # Live: standby arms beside the playing station, then a stall covers.
    pg.evaluate("it => sakinaApp.playItems([it], 0)", LIVE)
    pg.wait_for_function("() => sakinaApp.info().gap.standby", timeout=20000)
    pg.wait_for_timeout(1500)  # standby reaches readyState>=3
    pg.evaluate("() => sakinaApp.audio.dispatchEvent(new Event('waiting'))")
    pg.wait_for_function("() => sakinaApp.info().gap.covered", timeout=5000)
    res["live-cover"] = pg.evaluate(
        "() => ({ gap: sakinaApp.info().gap, state: sakinaApp.info().state })")
    pg.evaluate("() => sakinaApp.toggle()")
    pg.wait_for_timeout(400)
    res["live-stop"] = pg.evaluate(
        "() => ({ playing: sakinaApp.info().playing, covered: sakinaApp.info().gap.covered })")

    # File queue: next surah preloads while the first plays.
    hits.clear()
    pg.evaluate("q => sakinaApp.playItems(q, 0)", [Q1, Q2])
    pg.wait_for_function(
        "() => sakinaApp.info().gap.nextPreloaded.includes('002.wav')", timeout=15000)
    pg.wait_for_timeout(1000)
    res["next-preload"] = {"preloaded": pg.evaluate("() => sakinaApp.info().gap.nextPreloaded"),
                           "requested": any("002.wav" in h for h in hits)}
    pg.evaluate("() => sakinaApp.toggle()")
    ctx.close()
    b.close()

bad = []
g = res.get("live-cover", {}).get("gap", {})
if not (g.get("covered") and g.get("switches", 0) >= 1
        and g.get("lastGapMs") is not None and g["lastGapMs"] < 1000
        and res["live-cover"]["state"] == "playing"):
    bad.append("live-cover")
if res.get("live-stop", {}).get("playing") is not False or res["live-stop"]["covered"]:
    bad.append("live-stop")
if not res.get("next-preload", {}).get("requested"):
    bad.append("next-preload")
res["_bad"] = bad
print(json.dumps(res, ensure_ascii=False, indent=1))
print("BAD", bad)
sys.exit(1 if bad else 0)
