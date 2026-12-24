#!/usr/bin/env python3
"""State-sync regression QA (Part 3 bug-hunt).

Why this exists: the continue-listening card once resumed playback without
showing it was playing. Part 2 fixed the shelf card, but the same bug class
survived on sibling surfaces that prior QA never exercised *while audio was
actually playing*: the duplicate top-of-page continue card (tap was a no-op),
the shelf card showing the previous surah's title with the new track's
state, favourite-station rows with no highlight, ruqyah/sleep buttons that
restarted instead of pausing, stale ruqyah status, mushaf listen label/tap
mismatch after paging, and play rows whose accessible name still said
«تشغيل» while playing. Static/boot QA cannot see any of these; they need a
playing player.

This script serves the repo locally, mocks the mp3quran/aladhan APIs with
small synthetic payloads, and mocks audio with a generated WAV that honours
Range requests (without Range, Chromium cannot seek and deep-link ?t=
checks fail spuriously). It then drives the real flows at iPhone width
(393px) and asserts every surface mirrors the player.

Run:  python3 scripts/state_sync_qa.py     (needs: pip install playwright)
Exit code 0 = all checks pass.
"""
import asyncio
import functools
import http.server
import json
import math
import struct
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def wav(sec=180, rate=8000):
    n = sec * rate
    data = b"".join(struct.pack("<h", int(2000 * math.sin(2 * math.pi * 220 * i / rate)))
                    for i in range(n))
    return (b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVEfmt " +
            struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) +
            b"data" + struct.pack("<I", len(data)) + data)

WAV = wav()
RADIOS = json.dumps({"radios": [
    {"id": 1, "name": "مشاري العفاسي", "url": "https://backup.qurango.net/radio/afs"},
    {"id": 2, "name": "إبراهيم الأخضر", "url": "https://backup.qurango.net/radio/akhdar"},
]}).encode()
RECITERS = json.dumps({"reciters": [
    {"id": 54, "name": "عبدالرحمن السديس", "moshaf": [
        {"id": 541, "name": "حفص عن عاصم - مرتل", "rewaya_id": 1,
         "server": "https://cdn.mp3quran.net/audio/sudais/r1/",
         "surah_list": ",".join(str(i) for i in range(1, 115))}]},
]}).encode()
SUWAR = json.dumps({"suwar": [{"id": i, "name": n} for i, n in
    [(1, "الفاتحة"), (2, "البقرة"), (18, "الكهف"), (36, "يس"), (112, "الإخلاص")]] +
    [{"id": i, "name": f"سورة {i}"} for i in range(3, 115) if i not in (18, 36, 112)]}).encode()
PRAYER = json.dumps({"data": {
    "timings": {"Fajr": "05:30", "Sunrise": "06:50", "Dhuhr": "12:30",
                "Asr": "15:45", "Maghrib": "18:10", "Isha": "19:40"},
    "date": {"hijri": {"day": "24", "month": {"ar": "جمادى الآخرة"}, "year": "1448"},
             "readable": "13 Dec 2026"},
    "meta": {"timezone": "Asia/Dubai"}}}).encode()

CHECKS = []
def check(name, ok, detail=""):
    CHECKS.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))

async def main():
    from playwright.async_api import async_playwright
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}"

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        ctx = await browser.new_context(
            viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True,
            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
                       "AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
            timezone_id="Asia/Dubai", locale="ar-AE")
        errors = []
        page = await ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))

        async def route(r):
            u = r.request.url
            try:
                if "mp3quran.net/api/v3/radios" in u:
                    await r.fulfill(body=RADIOS, content_type="application/json"); return
                if "mp3quran.net/api/v3/reciters" in u:
                    await r.fulfill(body=RECITERS, content_type="application/json"); return
                if "mp3quran.net/api/v3/suwar" in u:
                    await r.fulfill(body=SUWAR, content_type="application/json"); return
                if "api.aladhan.com" in u:
                    await r.fulfill(body=PRAYER, content_type="application/json"); return
                if u.startswith(base):
                    await r.continue_(); return
                if any(x in u for x in (".mp3", "radiojar", "mixlr", "icecast",
                                        "quran-uni", "qurango", "archive.org", "islamhouse")):
                    rng = r.request.headers.get("range", "")
                    if rng.startswith("bytes="):
                        a, _, b = rng[6:].partition("-")
                        start, end = int(a or 0), int(b) if b else len(WAV) - 1
                        end = min(end, len(WAV) - 1)
                        await r.fulfill(status=206, body=WAV[start:end + 1],
                                        content_type="audio/wav",
                                        headers={"Content-Range": f"bytes {start}-{end}/{len(WAV)}",
                                                 "Accept-Ranges": "bytes"})
                    else:
                        await r.fulfill(body=WAV, content_type="audio/wav",
                                        headers={"Accept-Ranges": "bytes"})
                    return
                await r.fulfill(status=204, body=b"")
            except Exception:
                pass
        await ctx.route("**/*", route)

        item = {"kind": "file", "key": "q:999:36", "title": "سورة يس", "sub": "قارئ",
                "url": "https://cdn.mp3quran.net/audio/test/036.mp3",
                "rec": 54, "moshaf": 999, "n": 36}
        seed = {"lastItem": item,
                "pos:https://cdn.mp3quran.net/audio/test/036.mp3": 120,
                "dur:https://cdn.mp3quran.net/audio/test/036.mp3": 600,
                "favorites": {"station": ["cairo"], "radio": [], "reciter": []}}
        await page.add_init_script(
            f"try{{const s={json.dumps(seed)};"
            "for(const k in s)localStorage.setItem('sakina:'+k,JSON.stringify(s[k]));}catch(e){}")

        # 1. Top continue card: shows playing, tap pauses (was: dead «متابعة»)
        await page.goto(base + "/#radio"); await page.wait_for_timeout(2200)
        await page.evaluate("() => document.querySelector('#sakinaContinue button')?.click()")
        await page.wait_for_timeout(1800)
        s = await page.evaluate("""() => ({paused: document.querySelector('#audio').paused,
            ux: document.querySelector('#sakinaContinue')?.innerText || ''})""")
        check("top continue card shows يُشغَّل الآن while playing",
              not s["paused"] and "يُشغَّل الآن" in s["ux"] and "إيقاف" in s["ux"], str(s))
        await page.evaluate("() => document.querySelector('#sakinaContinue button')?.click()")
        await page.wait_for_timeout(800)
        check("top continue card tap pauses",
              await page.evaluate("() => document.querySelector('#audio').paused"))

        # 2. Shelf continue card must not claim the new track under the old title
        await page.goto(base + "/#quran"); await page.wait_for_timeout(2200)
        dup = await page.evaluate("""() => { const e = document.querySelector('#sakinaContinue');
            return e ? getComputedStyle(e).display : 'absent'; }""")
        check("no duplicate continue card in quran view", dup in ("none", "absent"), dup)
        await page.evaluate("() => document.querySelector('[data-rec]')?.click()")
        await page.wait_for_timeout(700)
        await page.evaluate("() => document.querySelector('[data-sura=\"2\"]')?.click()")
        await page.wait_for_timeout(1600)
        s = await page.evaluate("""() => ({cap: document.querySelector('#capTitle').textContent,
            shelf: document.querySelector('#continueCard')?.innerText || '',
            aria: document.querySelector('.continue-btn')?.getAttribute('aria-label') || '',
            rowPressed: document.querySelector('[data-sura=\"2\"]')?.getAttribute('aria-pressed')})""")
        check("shelf card never pairs old title with new track state",
              not ("يس" in s["shelf"] and ("يُشغَّل" in s["shelf"] or "جارٍ التحميل" in s["shelf"]))
              and "البقرة" not in s["aria"] or "البقرة" in s["shelf"], str(s))
        check("playing surah row aria-pressed=true", s["rowPressed"] == "true", str(s))

        # 3. Station tile + favourite-station row + radio row sync
        await page.goto(base + "/#radio"); await page.wait_for_timeout(1500)
        # #onAir/#tuner also carry data-st now; scope to the station tile row.
        await page.evaluate("() => document.querySelector('#stations [data-st=\"cairo\"]').click()")
        await page.wait_for_timeout(1300)
        # The per-list search fields are CSS-hidden; the unified #ayahQ search
        # (sakina-tools.js) feeds them. Drive that from the quran view.
        await page.goto(base + "/#quran"); await page.wait_for_timeout(1200)
        await page.fill("#ayahQ", "القاهرة"); await page.wait_for_timeout(900)
        s = await page.evaluate("""() => { const tile = document.querySelector('#stations [data-st="cairo"]');
            const row = document.querySelector('[data-fav-station]');
            return {tileOn: tile.classList.contains('on'),
                    tileSr: tile.querySelector('.sr-only')?.textContent,
                    rowOn: row?.classList.contains('on'),
                    rowAria: row?.getAttribute('aria-label'),
                    rowPressed: row?.getAttribute('aria-pressed')}; }""")
        check("station tile + favourite row both highlight, verb=إيقاف",
              s["tileOn"] and s["rowOn"] and s["tileSr"].startswith("إيقاف")
              and s["rowAria"].startswith("إيقاف") and s["rowPressed"] == "true", str(s))
        await page.fill("#ayahQ", ""); await page.wait_for_timeout(900)
        await page.evaluate("() => document.querySelector('[data-rad]')?.click()")
        await page.wait_for_timeout(1300)
        s = await page.evaluate("""() => { const e = document.querySelector('[data-rad].on');
            return {aria: e?.getAttribute('aria-label'), pressed: e?.getAttribute('aria-pressed')}; }""")
        check("playing radio row aria-label=إيقاف… pressed=true",
              bool(s["aria"]) and s["aria"].startswith("إيقاف") and s["pressed"] == "true", str(s))

        # 4. Ruqyah: label sync, second tap pauses (not restart), status clears on switch
        await page.goto(base + "/#ruqyah"); await page.wait_for_timeout(800)
        await page.evaluate("() => document.querySelector('#rPlay').click()")
        await page.wait_for_timeout(1400)
        s = await page.evaluate("""() => ({label: document.querySelector('#rPlay').textContent,
            pressed: document.querySelector('#rPlay').getAttribute('aria-pressed'),
            paused: document.querySelector('#audio').paused})""")
        check("ruqyah button shows إيقاف الرقية while playing",
              s["label"] == "إيقاف الرقية" and s["pressed"] == "true" and not s["paused"], str(s))
        await page.evaluate("() => document.querySelector('#rPlay').click()")
        await page.wait_for_timeout(700)
        check("ruqyah second tap pauses instead of restarting",
              await page.evaluate("() => document.querySelector('#audio').paused"))
        await page.evaluate("() => document.querySelector('#rPlay').click()")
        await page.wait_for_timeout(900)
        await page.goto(base + "/#radio"); await page.wait_for_timeout(600)
        await page.evaluate("() => document.querySelector('#stations [data-st=\"riyadh\"]').click()")
        await page.wait_for_timeout(1100)
        await page.goto(base + "/#ruqyah"); await page.wait_for_timeout(500)
        s = await page.evaluate("""() => ({status: document.querySelector('#rStatus').textContent,
            label: document.querySelector('#rPlay').textContent})""")
        check("ruqyah status/label clear after switching to radio",
              s["status"] == "" and s["label"] == "تشغيل الرقية", str(s))

        # 5. Adhkar audio + sleep surahs labels; sleep second tap pauses
        await page.goto(base + "/#adhkar"); await page.wait_for_timeout(900)
        await page.evaluate("() => { if (!document.querySelector('#adhAudio').hidden) "
                            "document.querySelector('#adhAudioPlay').click(); }")
        await page.wait_for_timeout(1300)
        s = await page.evaluate("""() => ({btn: document.querySelector('#adhAudioPlay').innerText,
            pressed: document.querySelector('#adhAudioPlay').getAttribute('aria-pressed')})""")
        check("adhkar audio button shows إيقاف while playing",
              "إيقاف" in s["btn"] and s["pressed"] == "true", str(s))
        await page.evaluate("() => document.querySelector('[data-period=\"sleep\"]').click()")
        await page.wait_for_timeout(500)
        await page.evaluate("() => document.querySelector('#sleepPlay').click()")
        await page.wait_for_timeout(1300)
        s = await page.evaluate("() => document.querySelector('#sleepPlay').textContent")
        check("sleep button shows إيقاف السور while playing", s == "إيقاف السور", s)
        await page.evaluate("() => document.querySelector('#sleepPlay').click()")
        await page.wait_for_timeout(700)
        check("sleep second tap pauses instead of restarting",
              await page.evaluate("() => document.querySelector('#audio').paused"))

        # 6. Mushaf listen: label/tap agree after paging while playing; resume keeps place
        await page.goto(base + "/mushaf/?surah=18"); await page.wait_for_timeout(1800)
        await page.evaluate("() => document.querySelector('#mrListen').click()")
        await page.wait_for_timeout(1500)
        await page.evaluate("""() => { const i = document.querySelector('#mrPageInput');
            i.value = '440'; document.querySelector('#mrPageGo').click(); }""")
        await page.wait_for_timeout(1000)
        label = await page.evaluate("() => document.querySelector('#mrListen').innerText")
        await page.evaluate("() => document.querySelector('#mrListen').click()")
        await page.wait_for_timeout(900)
        label2 = await page.evaluate("() => document.querySelector('#mrListen').innerText")
        check("mushaf tap after paging pauses the named surah",
              "إيقاف سورة الكهف" in label and label2.startswith("استمع"), f"{label} -> {label2}")

        # 7. SEO station card accessible name syncs
        await page.goto(base + "/radio/"); await page.wait_for_timeout(1500)
        await page.evaluate("() => document.querySelector('[data-play-stream]').click()")
        await page.wait_for_timeout(1300)
        s = await page.evaluate("""() => { const b = document.querySelector('[data-play-stream]');
            return {aria: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed')}; }""")
        check("SEO station button aria-label=إيقاف… while playing",
              bool(s["aria"]) and s["aria"].startswith("إيقاف") and s["pressed"] == "true", str(s))

        check("no page errors", not errors, "; ".join(errors[:3]))
        await browser.close()
    server.shutdown()
    failed = [c for c in CHECKS if not c[1]]
    print(f"\n{len(CHECKS) - len(failed)}/{len(CHECKS)} state-sync checks passed")
    return 1 if failed else 0

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
