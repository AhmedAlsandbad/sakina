#!/usr/bin/env python3
"""Headless QA: tools above SEO intros, 36-city + geolocation reminders,
and Umm al-Qura Hijri labels (ar+en).

Exercises real states in Chromium (Playwright) against a local static
server: DOM order on quiz/wird/ruqyah pages, the reminders modal listing
36 cities plus «موقعي الحالي / My current location», choosing geolocation
(mocked position + timezone) and saving through the push-sync layer
(stubbed at SakinaPWA.syncPushPreferences), buildEvents for geo and for
London (Hanafi school=1) with a mocked AlAdhan response, switching back
to a city dropping the stored coordinates, and the Hijri label on prayer
pages, both home hubs, Ramadan and the app prayer view.

This proves the client hands geo preferences to the sync layer and builds
the right events; it does NOT prove a real push arrives while Sakina is
closed (VAPID/cron delivery still needs a real-device test).

    python3 scripts/tools_cities_hijri_qa.py
"""
from __future__ import annotations

import functools
import http.server
import json
import os
import re
import signal
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

TIMINGS = {"Fajr": "05:00", "Sunrise": "06:30", "Dhuhr": "12:00",
           "Asr": "15:00", "Maghrib": "17:30", "Isha": "19:00", "Imsak": "04:50"}


def static_checks() -> None:
    # Tool-first in the generated HTML: short seo-head line, tool next,
    # the long intro text below the tool (kept, not deleted).
    cases = [
        ("memorization-quiz/index.html", 'id="quizApp"', "جدول مراجعة متباعدة"),
        ("weekly-wird/index.html", 'id="wirdApp"', "بطاقة ورد مصوّرة"),
        ("ruqyah/index.html", "ابدأ الرقية الشرعية الآن", "لتسهيل الاستخدام داخل صفحة واحدة"),
        ("en/memorization-quiz/index.html", 'id="quizApp"', "spaced-repetition schedule"),
        ("en/weekly-wird/index.html", 'id="wirdApp"', "shareable image card"),
        ("en/ruqyah/index.html", "Start the ruqyah in the Sakina player",
         "all on one page"),
    ]
    for page, tool, long_text in cases:
        html = (ROOT / page).read_text()
        head = re.search(r'<div class="seo-head">.*?<p>(.*?)</p></div>', html, re.S)
        assert head, page
        assert len(re.sub(r"<[^>]+>", "", head.group(1))) <= 140, (page, head.group(1))
        assert html.index(tool) > head.end(), page
        assert html.index(long_text) > html.index(tool), (page, long_text)
    print("static: tool first + short line + long intro below, ar+en OK")

    # All four city lists carry the same 36 ids; London/Istanbul school=1.
    def ids(text: str) -> list[str]:
        return re.findall(r'\{ id: "([\w-]+)",', text)
    lists = {name: ids((ROOT / name).read_text())
             for name in ("data.js", "reminders.js", "sw-core.js")}
    # data.js also lists stations/reciters (city block is the tail);
    # reminders/sw define the geo pseudo-city after their lists.
    lists["data.js"] = lists["data.js"][-36:]
    lists["reminders.js"] = lists["reminders.js"][:36]
    lists["sw-core.js"] = lists["sw-core.js"][:36]
    for name, got in lists.items():
        assert len(got) == 36 and len(set(got)) == 36, (name, got)
        for legacy in ("dubai", "abudhabi", "sharjah", "alain", "cairo",
                       "alex", "makkah", "madinah", "riyadh", "jeddah"):
            assert legacy in got, (name, legacy)
    assert lists["data.js"] == lists["reminders.js"] == lists["sw-core.js"]
    for name in lists:
        text = (ROOT / name).read_text()
        for slug in ("london", "istanbul"):
            line = next(l for l in text.splitlines() if f'id: "{slug}"' in l)
            assert "school: 1" in line, (name, line)
    dispatch = (ROOT / "supabase/functions/push-dispatch/index.ts").read_text()
    assert dispatch.count('tz: "') == 36, dispatch.count('tz: "')
    assert "timingsByCity/${" not in dispatch and "school=${city.school || 0}" in dispatch
    assert "lat >= -90" in dispatch and "lng <= 180" in dispatch
    assert '"your location"' in dispatch and "موقعك الحالي" in dispatch
    subscribe = (ROOT / "supabase/functions/push-subscribe/index.ts").read_text()
    assert "validGeo" in subscribe and 'x.city !== "geo"' in subscribe
    print("static: 36 cities in data/reminders/sw/push-dispatch, school=1, "
          "geo validated server-side OK")

    # Hijri label in prerendered prayer pages, ar+en.
    ar = (ROOT / "prayer-times/cairo/index.html").read_text()
    assert "(تقويم أم القرى)" in ar and "هجري (أم القرى)" in ar
    en = (ROOT / "en/prayer-times/cairo/index.html").read_text()
    assert "(Umm al-Qura calendar)" in en and "Hijri (Umm al-Qura)" in en
    print("static: Umm al-Qura label on prerendered prayer pages OK")


def main() -> None:
    def watchdog(signum, frame):
        print("FAIL: tools_cities_hijri_qa exceeded its 240s watchdog; "
              "see last printed step.", flush=True)
        os._exit(2)
    signal.signal(signal.SIGALRM, watchdog)
    signal.setitimer(signal.ITIMER_REAL, 240)
    static_checks()
    from playwright.sync_api import sync_playwright

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    errors: list[str] = []
    aladhan_urls: list[str] = []

    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(args=["--no-sandbox"])
        except Exception:
            cands = sorted(Path.home().glob(
                ".cache/ms-playwright/chromium-*/chrome-linux64/chrome"))
            if not cands:
                raise
            browser = pw.chromium.launch(
                executable_path=str(cands[-1]), args=["--no-sandbox"])

        def route_handler(route):
            url = route.request.url
            if "api.aladhan.com" in url:
                aladhan_urls.append(url)
                body = {"data": {"timings": TIMINGS,
                                 "date": {"hijri": {"day": "12",
                                                    "month": {"ar": "رجب", "en": "Rajab", "number": 7},
                                                    "year": "1448"},
                                          "gregorian": {"day": "22",
                                                        "month": {"number": 12},
                                                        "year": "2026"},
                                          "readable": "22 Dec 2026"},
                                 "meta": {"timezone": "Africa/Cairo"}}}
                route.fulfill(status=200, content_type="application/json",
                              body=json.dumps(body))
            elif url.startswith(base) or url.startswith(("data:", "blob:")):
                route.continue_()
            else:
                route.abort()

        # Cairo position + timezone, so geo method must be Egypt (5).
        ctx = browser.new_context(
            timezone_id="Africa/Cairo",
            geolocation={"latitude": 30.0444, "longitude": 31.2357})
        ctx.route("**/*", route_handler)
        ctx.grant_permissions(["notifications", "geolocation"], origin=base)
        page = ctx.new_page()
        page.set_default_timeout(10000)
        page.set_default_navigation_timeout(15000)
        page.on("pageerror", lambda e: errors.append(str(e)))

        # ---- Reminders modal: 36 cities + geo, choose geo, save.
        page.goto(base + "/weekly-wird/?reminders=1", wait_until="domcontentloaded")
        page.wait_for_selector("[data-city] option[value='geo']", state="attached")
        options = page.eval_on_selector_all(
            "[data-city] option", "els => els.map(e => [e.value, e.textContent])")
        assert len(options) == 37, options
        assert options[0] == ["geo", "موقعي الحالي"], options[0]
        values = [v for v, _ in options]
        for slug in ("london", "istanbul", "new-york", "kuala-lumpur", "tanta"):
            assert slug in values, slug
        page.evaluate("""() => {
          window.__synced = null;
          Object.defineProperty(Notification, "permission",
                                { get: () => "granted" });
          Notification.requestPermission = async () => "granted";
          const stub = () => {
            if (window.SakinaPWA && window.SakinaPWA.syncPushPreferences
                && !window.SakinaPWA.__stubbed) {
              window.SakinaPWA.__stubbed = true;
              window.SakinaPWA.syncPushPreferences =
                async p => { window.__synced = p; return true; };
            }
          };
          stub(); window.__stubTimer = setInterval(stub, 100);
        }""")
        page.select_option("[data-city]", "geo")
        page.wait_for_function(
            "document.querySelector('[data-status]').textContent.includes('تم تحديد موقعك')",
            timeout=10000)
        page.click("[data-save]")
        page.wait_for_function(
            "window.__synced && window.__synced.city === 'geo'", timeout=10000)
        synced = page.evaluate("window.__synced")
        assert synced["geo"]["lat"] == 30.0444 and synced["geo"]["lng"] == 31.2357, synced
        assert synced["geo"]["tz"] == "Africa/Cairo" and synced["geo"]["method"] == 5, synced
        stored = page.evaluate("""() => ({
          city: JSON.parse(localStorage.getItem("sakina:city")),
          geo: JSON.parse(localStorage.getItem("sakina:geo")),
          prefs: JSON.parse(localStorage.getItem("sakina:reminders"))})""")
        assert stored["city"] == "geo" and stored["geo"]["lat"] == 30.0444, stored
        assert stored["prefs"]["geo"]["method"] == 5, stored
        print("modal ar: 36+geo options, geo chosen (Cairo tz -> method 5), "
              "saved + handed to sync layer OK")

        # ---- buildEvents: geo ar/en and London school=1 (mocked AlAdhan).
        aladhan_urls.clear()
        events = page.evaluate("""async () => {
          const base = window.SakinaReminders.getPreferences();
          const ar = await window.SakinaReminders.buildEvents(base);
          const en = await window.SakinaReminders.buildEvents(
            { ...base, lang: "en" });
          const london = await window.SakinaReminders.buildEvents(
            { ...base, city: "london", geo: undefined });
          const pick = evs => evs.filter(e => e.id.startsWith("prayer:"))
                                 .map(e => e.body);
          return { ar: pick(ar), en: pick(en), london: pick(london) };
        }""")
        assert events["ar"] and all("موقعك الحالي" in b for b in events["ar"]), events
        assert events["en"] and all("your location" in b for b in events["en"]), events
        assert events["london"] and all("لندن" in b for b in events["london"]), events
        assert any("latitude=30.0444" in u and "method=5" in u and "school=0" in u
                   for u in aladhan_urls), aladhan_urls
        assert any("method=15" in u and "school=1" in u for u in aladhan_urls), aladhan_urls
        print("buildEvents: geo ar/en names, London school=1 URL OK")

        # ---- Switching back to a city drops stored coordinates.
        page.evaluate("window.__synced = null")
        page.select_option("[data-city]", "london")
        page.click("[data-save]")
        page.wait_for_function(
            "window.__synced && window.__synced.city === 'london'", timeout=10000)
        after = page.evaluate("""() => ({
          syncedGeo: window.__synced.geo || null,
          appGeo: localStorage.getItem("sakina:geo"),
          prefsGeo: (JSON.parse(localStorage.getItem("sakina:reminders")) || {}).geo || null})""")
        assert after == {"syncedGeo": None, "appGeo": None, "prefsGeo": None}, after
        print("privacy: choosing a city drops coordinates everywhere OK")

        # ---- English modal label.
        page.goto(base + "/en/weekly-wird/?reminders=1", wait_until="domcontentloaded")
        page.wait_for_selector("[data-city] option[value='geo']", state="attached")
        first = page.eval_on_selector(
            "[data-city] option", "e => [e.value, e.textContent]")
        assert first == ["geo", "My current location"], first
        count = page.locator("[data-city] option").count()
        assert count == 37, count
        print("modal en: My current location + 36 cities OK")

        # ---- Hijri labels in live DOM.
        page.goto(base + "/prayer-times/cairo/", wait_until="domcontentloaded")
        page.wait_for_function(
            "document.getElementById('status').textContent.includes('تقويم أم القرى')",
            timeout=10000)
        page.goto(base + "/en/prayer-times/cairo/", wait_until="domcontentloaded")
        page.wait_for_function(
            "document.getElementById('status').textContent.includes('Umm al-Qura calendar')",
            timeout=10000)
        # Home greeting carries no calendar name (Mo, Dec 24); the labelled
        # Umm al-Qura wording lives on prayer/ramadan pages, checked above.
        page.goto(base + "/", wait_until="domcontentloaded")
        page.wait_for_function(
            "(document.getElementById('hubDate') || {}).textContent?.includes('هـ')",
            timeout=15000)
        page.goto(base + "/en/", wait_until="domcontentloaded")
        page.wait_for_function(
            "((document.getElementById('hubDate') || {}).textContent || '').trim().length > 5",
            timeout=15000)
        page.goto(base + "/ramadan/", wait_until="domcontentloaded")
        page.wait_for_function(
            "(document.getElementById('rmStatus') || {}).textContent?.includes('تقويم أم القرى')",
            timeout=15000)
        page.goto(base + "/en/ramadan/", wait_until="domcontentloaded")
        page.wait_for_function(
            "(document.getElementById('rmStatus') || {}).textContent?.includes('Umm al-Qura calendar')",
            timeout=15000)
        # App prayer view: 36 cities in the picker, labelled date + note.
        page.goto(base + "/#prayer", wait_until="domcontentloaded")
        # The date line itself is short now; the Umm al-Qura label is in the note.
        page.wait_for_function(
            "(document.getElementById('pNote') || {}).textContent?.includes('تقويم أم القرى')",
            timeout=15000)
        note = page.inner_text("#pNote")
        assert "التاريخ الهجري بتقويم أم القرى" in note, note
        city_options = page.locator("#pCity option").count()
        assert city_options >= 36, city_options
        print(f"hijri labels: prayer ar/en, home ar/en, ramadan ar/en, "
              f"app prayer ({city_options} city options) OK")

        browser.close()
    server.shutdown()
    signal.setitimer(signal.ITIMER_REAL, 0)
    assert not errors, errors
    print("ALL OK (note: real closed-app push delivery NOT proven by this QA)")


if __name__ == "__main__":
    main()
