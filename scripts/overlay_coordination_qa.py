#!/usr/bin/env python3
"""Floating cards must not cover a task already started.

First-visit tips wait for an idle moment and close when typing/search
starts; the floating dhikr (ar+en) stays away while tips, install sheets
or the update prompt are visible.
"""
import functools, http.server, threading
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent

def main():
    for name in ("app-core.js", "en-radio.js"):
        text = (ROOT / name).read_text()
        assert ".first-tips.in, .sakina-pwa-sheet, #sakinaUpdatePrompt" in text, name
    from playwright.sync_api import sync_playwright
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--no-sandbox"])
        # Busy visitor: starts searching immediately; tips must not appear.
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page = ctx.new_page(); errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "/", wait_until="domcontentloaded"); page.wait_for_timeout(1200)
        page.locator("#hubSearch").click(); page.wait_for_timeout(800)
        # per-list fields are CSS-hidden; the unified search is the visible one
        page.locator("#ayahQ").fill("الكهف")
        page.wait_for_timeout(9000)
        assert page.locator(".first-tips.in").count() == 0, "tips covered active search"
        assert not errors, errors
        ctx.close()
        # Idle visitor: tips appear, then starting to type dismisses them.
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page = ctx.new_page(); page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "/", wait_until="domcontentloaded")
        page.wait_for_selector(".first-tips.in", timeout=15000)
        page.evaluate("document.querySelector('#hubSearch').click()")
        page.wait_for_timeout(1200)
        assert page.locator(".first-tips.in").count() == 0, "tips stayed over search"
        assert not errors, errors
        ctx.close(); browser.close()
    print("overlay coordination OK: tips wait for idle, close on search, dhikr yields")

if __name__ == "__main__":
    main()
