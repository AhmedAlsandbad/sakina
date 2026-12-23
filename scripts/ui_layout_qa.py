#!/usr/bin/env python3
"""Phone layout check (390x844): lists every visible button or link that sits partly
outside the screen, including ones pushed out of a row that scrolls sideways, and writes
the mushaf tool row's button boxes, in normal and full-screen view. Report only.

Run with a local server:  python -m http.server 8000 &  python scripts/ui_layout_qa.py
"""
from __future__ import annotations

import argparse, json, time
from playwright.sync_api import sync_playwright

PAGES = ["/mushaf/", "/#quran", "/surahs/al-kahf/", "/quran/", "/ramadan/", "/en/mushaf/", "/", "/en/",
         "/en/quran/", "/prayer-times/dubai/"]
W, H = 390, 844

OFF_JS = r"""
() => {
  const W = innerWidth, out = [];
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    for (let p = el; p; p = p.parentElement) { const s = getComputedStyle(p);
      if (p.hidden || s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; } return true; };
  document.querySelectorAll("button, a[href], [role=button], select, input").forEach(el => {
    if (!vis(el)) return;
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1) {
      let scroller = null;
      for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p);
        if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) { scroller = p; break; } }
      out.push({ label: (el.getAttribute("aria-label") || el.innerText || el.id || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50),
        id: el.id, left: Math.round(r.left), right: Math.round(r.right),
        in_scroller: scroller ? (scroller.id || scroller.className || scroller.tagName).toString().slice(0, 50) : "" });
    }
  });
  return out;
}
"""

SMALL_JS = r"""
() => { const out = []; const seen = new Set();
  document.querySelectorAll("button, a[href], [role=button], summary").forEach(el => {
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.height >= 40) return;
    for (let p = el; p; p = p.parentElement) { const s = getComputedStyle(p); if (p.hidden || s.display === "none" || s.visibility === "hidden") return; }
    if (getComputedStyle(el).display === "inline" && el.closest("p, li") && el.tagName === "A") return; // links inside running text
    const k = el.tagName + "." + String(el.className || "").split(" ")[0] + "@" + (el.parentElement && String(el.parentElement.className || "").split(" ")[0]);
    if (seen.has(k)) return; seen.add(k);
    out.push([k, Math.round(r.width) + "x" + Math.round(r.height), (el.getAttribute("aria-label") || el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30)]);
  }); return out.slice(0, 25); }
"""

HEAD_JS = r"""
() => { const hd = document.querySelector("header.top"); if (!hd) return null;
  return [...hd.querySelectorAll("a, button")].filter(x => x.offsetParent).map(x => { const r = x.getBoundingClientRect();
    return [(x.id || x.className || x.tagName).toString().slice(0, 30), Math.round(r.left), Math.round(r.right), Math.round(r.top)]; }); }
"""

BAR_JS = r"""
() => { const bar = document.querySelector(".mr-bar"); if (!bar) return null;
  const b = bar.getBoundingClientRect();
  return { bar: [Math.round(b.left), Math.round(b.right), Math.round(bar.scrollWidth), Math.round(bar.clientWidth)],
    body: document.body.className.slice(0, 80),
    buttons: [...bar.children].filter(x => x.offsetParent).map(x => { const r = x.getBoundingClientRect();
      return [x.id || x.tagName, Math.round(r.left), Math.round(r.right)]; }) }; }
"""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8000")
    ap.add_argument("--out", default="ui-layout-qa.json")
    args = ap.parse_args()
    report = {}
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={"width": W, "height": H}, device_scale_factor=3, is_mobile=True,
                             has_touch=True, locale="ar")
        page = ctx.new_page()
        for path in PAGES:
            entry = {}
            try:
                page.goto(args.base + path, wait_until="networkidle", timeout=45000)
            except Exception as e:  # noqa: BLE001
                entry["load_error"] = str(e)[:200]
            time.sleep(1.5)
            entry["off_screen"] = page.evaluate(OFF_JS)
            entry["mushaf_bar"] = page.evaluate(BAR_JS)
            entry["small_targets"] = page.evaluate(SMALL_JS)
            entry["header"] = page.evaluate(HEAD_JS)
            if entry["mushaf_bar"] and page.locator("#mrFull").count():
                try:
                    if not page.locator("#mrFull").is_visible() and page.locator("#mrMore").count():
                        page.locator("#mrMore").click()
                        time.sleep(0.4)
                    page.locator("#mrFull").click()
                    time.sleep(1.2)
                    entry["mushaf_bar_full"] = page.evaluate(BAR_JS)
                    entry["off_screen_full"] = page.evaluate(OFF_JS)
                except Exception as e:  # noqa: BLE001
                    entry["full_error"] = str(e)[:200]
            if path == "/ramadan/":
                time.sleep(4)
                entry["ramadan"] = page.evaluate("""() => ({ status: (document.getElementById("rmStatus") || {}).textContent,
                  live: [...document.querySelectorAll("#rmTimes .time b")].map(b => b.textContent),
                  rows: document.querySelectorAll(".rm-imsak-table tbody tr").length,
                  first: ((document.querySelector(".rm-imsak-table tbody tr") || {}).innerText || "").replace(/\\s+/g, " "),
                  box: ((document.getElementById("rmImsak") || {}).innerText || "").slice(0, 120) })""")
            if path == "/surahs/al-kahf/":
                page.evaluate("() => { const d = document.querySelector('.surah-tafsir-details'); if (d) d.open = true; }")
                time.sleep(4)
                entry["tafsir"] = page.evaluate("""() => ({ items: document.querySelectorAll(".surah-tafsir-list li").length,
                  first: ((document.querySelector(".surah-tafsir-list li") || {}).textContent || "").slice(0, 80),
                  status: (document.querySelector(".surah-tafsir-status") || {}).textContent })""")
            report[path] = entry
        br.close()
    text = json.dumps(report, ensure_ascii=False)
    open(args.out, "w", encoding="utf-8").write(text)
    for i in range(0, len(text), 3500):
        print(f"::notice title=UI layout QA {i // 3500 + 1}::{text[i:i + 3500]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
