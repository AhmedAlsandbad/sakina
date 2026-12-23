#!/usr/bin/env python3
"""Headless QA for items 4-6: daily wird reminder UI/prefs, mushaf
hide-ayah review, unified progress dashboard (ar+en).

Exercises real states in Chromium (Playwright): seeded localStorage for
the dashboard, tap-to-reveal + page-turn reset in the mushaf reader, and
the reminders modal saving a user-chosen wird time through the sync
layer (stubbed at SakinaPWA.syncPushPreferences — this proves the client
hands the preference to the push-sync layer, NOT that a real push
arrives; VAPID/cron delivery still needs a real-device test).

Every wait is bounded (10s default, 15s navigation, 180s watchdog) and
off-origin requests are aborted, so a failure reports the step and the
page state instead of hanging. Headless Chromium reports notification
permission "denied" even after grant_permissions, which made the save
flow stop before the sync layer and this script wait out its full
timeout; the permission is therefore stubbed to "granted" for the save
step, like the push-sync layer itself.

    python3 scripts/progress_hide_wird_qa.py
"""
from __future__ import annotations

import functools
import http.server
import os
import signal
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def static_checks() -> None:
    for page in ("progress/index.html", "en/progress/index.html"):
        html = (ROOT / page).read_text()
        assert "/progress.js?v=" in html and "/progress.css?v=" in html, page
        assert 'id="progressApp"' in html, page
    sitemap = (ROOT / "sitemap.xml").read_text()
    assert "https://sakinaquran.net/progress/" in sitemap
    assert "https://sakinaquran.net/en/progress/" in sitemap
    llms = (ROOT / "llms.txt").read_text()
    assert "/progress/" in llms and "hide-ayah" in llms
    # Internal links into the dashboard.
    for page in ("quran/index.html", "weekly-wird/index.html", "memorization-quiz/index.html"):
        assert 'href="/progress/"' in (ROOT / page).read_text(), page
    for page in ("en/quran/index.html", "en/weekly-wird/index.html", "en/memorization-quiz/index.html"):
        assert 'href="/en/progress/"' in (ROOT / page).read_text(), page
    print("static: progress pages, sitemap, llms.txt, internal links OK")


def main() -> None:
    # Backstop: never hang a terminal/CI job; fail with a clear message.
    def watchdog(signum, frame):
        print("FAIL: progress_hide_wird_qa exceeded its 180s watchdog; "
              "a step above did not finish (see last printed step).", flush=True)
        os._exit(2)
    signal.signal(signal.SIGALRM, watchdog)
    signal.setitimer(signal.ITIMER_REAL, 180)
    static_checks()
    from playwright.sync_api import sync_playwright

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    errors: list[str] = []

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
        def local_only(route):
            # Abort analytics/push/AlAdhan etc.: this QA is about local
            # state, and a slow external request must not hang it.
            if route.request.url.startswith(base) or route.request.url.startswith(("data:", "blob:")):
                route.continue_()
            else:
                route.abort()

        ctx = browser.new_context()
        ctx.route("**/*", local_only)
        ctx.grant_permissions(["notifications"], origin=base)
        page = ctx.new_page()
        page.set_default_timeout(10000)
        page.set_default_navigation_timeout(15000)
        page.on("pageerror", lambda e: errors.append(str(e)))

        # ---- 5) Hide-ayah review, Arabic mushaf page 1 (Al-Fatiha, 7 ayahs)
        page.goto(base + "/mushaf/?page=1", wait_until="domcontentloaded")
        page.wait_for_selector("#mrMore")
        page.click("#mrMore")
        page.click("#mrHide")
        page.wait_for_selector("#mrHidePanel .mr-ayah")
        ayahs = page.locator("#mrHidePanel .mr-ayah")
        assert ayahs.count() == 7, ayahs.count()
        assert page.locator("#mushafReader.mr-hide-mode").count() == 1
        assert ayahs.first.get_attribute("aria-pressed") == "false"
        assert ayahs.first.locator("span").get_attribute("aria-hidden") == "true"
        # Tap reveals, tap again hides.
        ayahs.first.click()
        assert ayahs.first.get_attribute("aria-pressed") == "true"
        assert "بِسْمِ" in ayahs.first.inner_text()
        assert "١ من ٧" in page.inner_text("#mrHidePanel")
        ayahs.first.click()
        assert ayahs.first.get_attribute("aria-pressed") == "false"
        # Reveal all, then turn the page: fresh hidden set for page 2.
        page.click("#mrHidePanel .mr-hide-all")
        assert page.locator("#mrHidePanel .mr-ayah.is-shown").count() == 7
        page.click("#mrNext")
        page.wait_for_function(
            "document.querySelectorAll('#mrHidePanel .mr-ayah').length > 0 && "
            "document.querySelectorAll('#mrHidePanel .mr-ayah.is-shown').length === 0 && "
            "document.querySelector('#mrPageNo').textContent === '٢'")
        n2 = page.locator("#mrHidePanel .mr-ayah").count()
        assert 1 <= n2 <= 10, n2  # Al-Baqarah opening ayahs on page 2
        # Hide-all after revealing one; toggle off restores the page.
        page.locator("#mrHidePanel .mr-ayah").first.click()
        page.click("#mrHidePanel .mr-hide-none")
        assert page.locator("#mrHidePanel .mr-ayah.is-shown").count() == 0
        page.click("#mrMore")
        page.click("#mrHide")
        assert page.locator("#mrHidePanel").is_hidden()
        assert page.locator("#mushafReader.mr-hide-mode").count() == 0
        print(f"hide-ayah ar: 7 hidden, tap reveal/hide, reveal-all, "
              f"page-turn reset ({n2} ayahs p2), toggle off OK")

        # ---- 5b) English labels
        page.goto(base + "/en/mushaf/?page=1", wait_until="domcontentloaded")
        page.wait_for_selector("#mrMore")
        page.click("#mrMore")
        assert "Hide ayahs" in page.inner_text("#mrHide")
        page.click("#mrHide")
        page.wait_for_selector("#mrHidePanel .mr-ayah")
        assert "Hide-ayah review" in page.inner_text("#mrHidePanel")
        assert "Reveal all" in page.inner_text("#mrHidePanel")
        print("hide-ayah en: labels OK")

        # ---- 6) Progress dashboard, seeded Arabic state
        page.goto(base + "/progress/", wait_until="domcontentloaded")
        page.evaluate("""() => {
          const now = new Date();
          const pad = n => String(n).padStart(2, '0');
          const iso = d => d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
          const wirdDay = d => d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
          const minus = n => { const d = new Date(now); d.setDate(d.getDate()-n); return d; };
          const plus = n => { const d = new Date(now); d.setDate(d.getDate()+n); return d; };
          localStorage.setItem('sakina:quiz', JSON.stringify({
            streak: 5, best: 9, lastDay: iso(now), day: iso(now), dayCount: 4,
            mistakes: [
              {s: 36, a: 10, mode: 'next', step: 1, due: iso(now)},
              {s: 67, a: 2, mode: 'next', step: 0, due: iso(minus(1))},
              {s: 112, a: 1, mode: 'next', step: 2, due: iso(plus(3))}]}));
          const done = {}; done[wirdDay(now)] = 1; done[wirdDay(minus(1))] = 1;
          const counter = {}; counter[wirdDay(now)] = 33;
          localStorage.setItem('sakina:wird', JSON.stringify({
            kind: 'juz3', startPage: 42, weekStart: wirdDay(minus(2)), done, counter}));
          localStorage.setItem('sakina:seoAdhkar:/adhkar/morning/', JSON.stringify({
            day: now.toISOString().slice(0,10), c: {'0': 3, '1': 2}}));
          localStorage.setItem('sakina:tasbih', JSON.stringify({
            date: iso(now), total: 40, count: 7, dhikr: 'سبحان الله'}));
          localStorage.setItem('sakina:history', JSON.stringify([
            {title: 'سورة الكهف', sub: 'مشاري راشد العفاسي', key: 'x1', url: 'https://example.invalid/1.mp3'},
            {title: 'سورة الملك', sub: 'ماهر المعيقلي', key: 'x2', url: 'https://example.invalid/2.mp3'}]));
          localStorage.setItem('sakina:mushafPage', JSON.stringify(293));
          localStorage.setItem('sakina:reminders', JSON.stringify({
            enabled: true, wird: {enabled: true, time: '06:30'}}));
        }""")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".prog-card")
        text = page.inner_text("#progressApp")
        for needle in ("٥", "أيام متتالية", "٤/١٠", "٢ من ٧", "أنجزت ورد اليوم",
                       "٣٣", "٢ مستحقة للمراجعة اليوم", "٤٥", "أذكار الصباح",
                       "سورة الكهف", "٢٩٣", "مفعّل، كل يوم الساعة ٠٦:٣٠"):
            assert needle in text, (needle, text)
        print("progress ar seeded: streak/goal/wird/SRS due/adhkar/history/page/reminder OK")

        # ---- 6b) English empty state (fresh context)
        ctx2 = browser.new_context()
        ctx2.route("**/*", local_only)
        page2 = ctx2.new_page()
        page2.set_default_timeout(10000)
        page2.set_default_navigation_timeout(15000)
        page2.on("pageerror", lambda e: errors.append(str(e)))
        page2.goto(base + "/en/progress/", wait_until="domcontentloaded")
        page2.wait_for_selector(".prog-card")
        text2 = page2.inner_text("#progressApp")
        for needle in ("My Quran Progress" if False else "Weekly wird",
                       "No weekly wird plan yet", "No quiz progress yet",
                       "No adhkar counted yet", "Nothing listened to yet",
                       "Off — choose a time"):
            assert needle in text2, (needle, text2)
        print("progress en empty-state OK")

        # ---- 4) Wird reminder modal: opt-in default off, chosen time
        # saved locally and handed to the push-sync layer.
        page.goto(base + "/progress/", wait_until="domcontentloaded")
        page.mouse.down(); page.mouse.up()  # trigger deferred runtime load
        page.wait_for_function(
            "!!window.SakinaReminders && !!(window.SakinaPWA && "
            "window.SakinaPWA.syncPushPreferences)", timeout=15000)
        page.evaluate("""() => {
          window.__synced = null;
          // Headless Chromium says "denied" even after grant_permissions;
          // stub the permission (not the save flow) so saving can proceed.
          Object.defineProperty(Notification, "permission",
                                { get: () => "granted" });
          Notification.requestPermission = async () => "granted";
          window.SakinaPWA.syncPushPreferences =
            async p => { window.__synced = p; return true; };
        }""")
        page.click("#progReminderBtn")
        page.wait_for_selector("[data-wird]")
        # Seeded enabled 06:30 above, so it must show that; then change it.
        assert page.is_checked("[data-wird]")
        assert page.input_value("[data-wird-time]") == "06:30"
        page.fill("[data-wird-time]", "05:45")
        page.click("[data-save]")
        try:
            page.wait_for_function(
                "window.__synced && window.__synced.wird && "
                "window.__synced.wird.time === '05:45'", timeout=10000)
        except Exception as exc:
            state = page.evaluate("""() => ({
              permission: Notification.permission,
              synced: window.__synced,
              saved: localStorage.getItem("sakina:reminders"),
              status: (document.querySelector("[data-status]") || {}).textContent,
            })""")
            raise AssertionError(
                f"wird save did not reach the push-sync layer in 10s; "
                f"page state: {state}") from exc
        saved = page.evaluate(
            "JSON.parse(localStorage.getItem('sakina:reminders'))")
        assert saved["wird"] == {"enabled": True, "time": "05:45"}, saved
        modal = page.inner_text(".sakina-reminder-card")
        assert "الورد اليومي" in modal and "لا تعتبره مضمونًا" in modal, modal
        print("wird reminder: modal shows saved time, new time saved + "
              "handed to sync layer, honest closed-app wording OK")

        # Default-off for a fresh device.
        page2.goto(base + "/en/progress/", wait_until="domcontentloaded")
        page2.mouse.down(); page2.mouse.up()
        page2.wait_for_function("!!window.SakinaReminders", timeout=15000)
        page2.click("#progReminderBtn")
        page2.wait_for_selector("[data-wird]")
        assert not page2.is_checked("[data-wird]")
        assert page2.input_value("[data-wird-time]") == "08:00"
        assert "Daily wird" in page2.inner_text(".sakina-reminder-card")
        print("wird reminder en: opt-in default off, 08:00 default OK")

        browser.close()
    server.shutdown()
    signal.setitimer(signal.ITIMER_REAL, 0)
    assert not errors, errors
    print("ALL OK (note: real push delivery NOT proven by this QA)")


if __name__ == "__main__":
    main()
