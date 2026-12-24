"""Capture the manifest screenshots (pwa-screenshot-*.png) from a local server.

Serve the repo first:  python3 -m http.server 8000
Then:                  python3 scripts/capture_pwa.py

The shots must show the real home screen in the brand's dark theme, with no
first-visit tips sheet or service-worker update prompt over it — the previous
pair (2026-12-22) showed both, plus the pre-2026-12-23 logo.
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8000/#radio'


def capture(browser, viewport, filename):
    context = browser.new_context(
        viewport=viewport,
        device_scale_factor=1,
        color_scheme='dark',
        service_workers='block',
        timezone_id='Asia/Dubai',
    )
    context.add_init_script(
        "try { localStorage.setItem('sakina:tipsSeen', String(Date.now())); } catch (e) {}"
    )
    page = context.new_page()
    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_timeout(3200)
    try:  # let the hero prayer strip fill in when the timings API answers
        page.wait_for_function(
            "() => ![...document.querySelectorAll('.hub-prayers .hp span')]"
            ".some(b => b.textContent.trim() === '—')",
            timeout=8000,
        )
    except Exception:
        pass
    page.screenshot(path=str(ROOT / filename), full_page=False)
    context.close()


with sync_playwright() as p:
    browser = p.chromium.launch()
    capture(browser, {"width": 390, "height": 844}, 'pwa-screenshot-mobile.png')
    capture(browser, {"width": 1280, "height": 720}, 'pwa-screenshot-wide.png')
    browser.close()

print('PWA screenshots captured.')
