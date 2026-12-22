#!/usr/bin/env python3
"""Headless QA for the tasbih/adhkar/prayer competitive wave.

Exercises real states in Chromium (Playwright) against a local server:
tasbih counting to target, after-prayer sequence auto-advance, custom
dhikr, undo, streak/lifetime persistence across reload, adhkar
favourites star + filter, and prayer city page (sunrise card, next-prayer
countdown hero, qibla bearing/distance, share button) in Arabic and
English. Zero page errors required.

    python3 scripts/tasbih_prayer_qa.py
"""
from __future__ import annotations

import functools
import http.server
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def serve() -> tuple[http.server.ThreadingHTTPServer, str]:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def main() -> None:
    from playwright.sync_api import sync_playwright

    srv, base = serve()
    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            try:
                browser = pw.chromium.launch()
            except Exception:
                # Sandbox may carry an older cached Chromium than the
                # installed Playwright expects; use it directly.
                import glob
                exe = sorted(glob.glob(str(Path.home() / ".cache/ms-playwright/chromium-*/chrome-linux64/chrome")))
                if not exe:
                    raise
                browser = pw.chromium.launch(executable_path=exe[-1])
            page = browser.new_page(viewport={"width": 390, "height": 844})
            page.on("pageerror", lambda e: errors.append(str(e)))

            # --- Tasbih (Arabic): count to a small target via preset+target
            page.goto(base + "/tasbih/")
            page.wait_for_selector("#tbTap")
            assert page.locator(".tb-dhikr").inner_text() == "سبحان الله"
            for _ in range(5):
                page.click("#tbTap")
            assert page.locator(".tb-n").inner_text() == "٥", page.locator(".tb-n").inner_text()
            assert page.locator('[data-st="today"]').inner_text() == "٥"
            assert page.locator('[data-st="streak"]').inner_text() == "١"
            # undo
            page.click("#tbUndo")
            assert page.locator(".tb-n").inner_text() == "٤"
            # keyboard space counts (focus body first)
            page.evaluate("document.activeElement.blur()")
            page.keyboard.press("Space")
            assert page.locator(".tb-n").inner_text() == "٥"
            # persistence across reload
            page.reload()
            page.wait_for_selector("#tbTap")
            assert page.locator(".tb-n").inner_text() == "٥"
            assert page.locator('[data-st="life"]').inner_text() == "٥"
            # custom dhikr
            page.fill("#tbCustomText", "يا حي يا قيوم")
            page.click('#tbCustom button[type="submit"]')
            assert page.locator(".tb-dhikr").inner_text() == "يا حي يا قيوم"
            assert page.locator(".tb-n").inner_text() == "٠"
            # after-prayer sequence: 33 taps advance to Alhamdu lillah
            page.click("#tbSeq")
            assert page.locator(".tb-steps").is_visible()
            for _ in range(33):
                page.click("#tbTap")
            assert page.locator(".tb-dhikr").inner_text() == "الحمد لله", page.locator(".tb-dhikr").inner_text()
            assert page.locator(".tb-n").inner_text() == "٠"
            # target 99 chip
            page.click('[data-p="3"]')  # La ilaha illa Allah, preset target 100
            page.click('[data-t="99"]')
            assert page.locator(".tb-goal").inner_text() == "من ٩٩"
            state = page.evaluate("JSON.parse(localStorage.getItem('sakina:tasbih'))")
            assert state["total"] == 5 + 33, state
            assert state["lifetime"] == 5 + 33, state
            assert state["byDhikr"]["سبحان الله"] == 38, state  # 5 free + 33 sequence

            # --- Tasbih (English) shares the same on-device state
            page.goto(base + "/en/tasbih/")
            page.wait_for_selector("#tbTap")
            assert page.locator('[data-st="today"]').inner_text() == "38"
            page.click('[data-p="0"]')
            assert page.locator(".tb-dhikr").inner_text() == "Subhan Allah"

            # --- Adhkar favourites: star two, filter, unstar
            page.goto(base + "/adhkar/morning/")
            page.wait_for_selector(".fav-btn")
            total_boxes = page.locator(".seo-content .box:has(.count)").count()
            assert total_boxes >= 10, total_boxes
            page.locator(".fav-btn").nth(0).click()
            page.locator(".fav-btn").nth(2).click()
            assert page.locator(".fav-btn").nth(0).get_attribute("aria-pressed") == "true"
            page.click(".fav-filter")
            visible = page.evaluate(
                "[...document.querySelectorAll('.seo-content .box')]"
                ".filter(b => b.querySelector(':scope > .count') && !b.hidden).length")
            assert visible == 2, visible
            page.click(".fav-filter")
            visible = page.evaluate(
                "[...document.querySelectorAll('.seo-content .box')]"
                ".filter(b => b.querySelector(':scope > .count') && !b.hidden).length")
            assert visible == total_boxes, (visible, total_boxes)
            favs = page.evaluate("JSON.parse(localStorage.getItem('sakina:adhkarFav'))")
            assert len(favs) == 2 and all(f.startswith("/adhkar/morning/#") for f in favs), favs
            # counter still works with favourites present
            page.locator(".count-btn").nth(0).click()
            assert "١ من" in page.locator(".dhikr-tap small").nth(0).inner_text()

            # --- Prayer city (Arabic, prerendered): sunrise, hero, qibla
            page.goto(base + "/prayer-times/cairo/")
            page.wait_for_selector(".prayer-hero:not([hidden])")
            assert page.locator('.time[data-p="Sunrise"]').count() == 1
            assert "الشروق" in page.locator('.time[data-p="Sunrise"]').inner_text()
            hero = page.locator(".prayer-hero").inner_text()
            # "بعد …" normally, "حان الآن" during the prayer minute itself.
            assert "الصلاة التالية" in hero and ("بعد" in hero or "حان الآن" in hero), hero
            tools = page.locator(".prayer-tools").inner_text()
            assert "اتجاه القبلة من القاهرة" in tools and "°" in tools and "كم إلى الكعبة" in tools, tools
            assert page.locator("#shareTimes").count() == 1
            assert page.locator("#qiblaCompass").count() == 1
            # Cairo qibla bearing is ~136 degrees
            assert "١٣٦°" in tools or "١٣٥°" in tools or "١٣٧°" in tools, tools

            # --- Prayer city (English, live fetch may fail offline: tools
            # must still render; hero appears only with timings)
            page.goto(base + "/en/prayer-times/dubai/")
            page.wait_for_selector(".prayer-tools")
            tools_en = page.locator(".prayer-tools").inner_text()
            assert "Qibla from Dubai" in tools_en and "km to the Kaaba" in tools_en, tools_en
            # Dubai qibla bearing is ~258 degrees
            assert "258°" in tools_en or "257°" in tools_en or "259°" in tools_en, tools_en

            browser.close()
    finally:
        srv.shutdown()
    assert not errors, f"page errors: {errors}"
    print("tasbih_prayer_qa: all real-state checks passed, zero page errors")


if __name__ == "__main__":
    main()
