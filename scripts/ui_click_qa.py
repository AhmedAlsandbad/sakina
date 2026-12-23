#!/usr/bin/env python3
"""Click every visible button on Sakina's main screens and report the ones that do nothing.

Run against a local static server (python -m http.server 8000) with Playwright installed:
    python scripts/ui_click_qa.py [--base http://127.0.0.1:8000] [--strict]

For each page (and each tab of the app), every visible, enabled button is clicked on a fresh
load of that page. A button counts as working when, within ~0.8 s, the click changes the DOM
(nodes, attributes or text), the URL, the scroll position, opens a window, or starts audio.
It also records uncaught page errors, console errors and same-origin requests that fail.

Report-only by default (exit 0); --strict exits 1 when anything is found.
Audio and video requests are blocked so the run stays fast; the play state still changes.
"""
import argparse, json, os, sys, time
from playwright.sync_api import sync_playwright

PAGES = [
    "/#radio", "/#quran", "/#adhkar", "/#ruqyah", "/#prayer",
    "/en/#radio", "/en/#quran",
    "/quran/", "/mushaf/", "/surahs/al-kahf/", "/reciters/abdulbasit-abdulsamad/",
    "/adhkar/morning/", "/ramadan/", "/tasbih/", "/prayer-times/", "/weekly-wird/",
    "/memorization-quiz/", "/progress/", "/radio/", "/ruqyah/",
]
MAX_PER_PAGE = 70
SETTLE = 0.8

FIND_JS = r"""
() => {
  const vis = el => { const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    const s = getComputedStyle(el); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false;
    for (let p = el; p; p = p.parentElement) { if (p.hidden || getComputedStyle(p).display === "none") return false; } return true; };
  const els = [...document.querySelectorAll('button, [role="button"], summary, input[type="checkbox"], input[type="radio"]')]
    .filter(el => !el.disabled && el.getAttribute("aria-disabled") !== "true" && vis(el) && !(el.tagName === "INPUT" && el.closest("label")));
  const seen = new Map(); const out = [];
  els.forEach((el, i) => {
    const label = (el.getAttribute("aria-label") || el.innerText || el.title || el.id || el.className || el.tagName).trim().replace(/\s+/g, " ").slice(0, 60);
    // the same kind of button (e.g. 114 surah buttons) is tried twice, not 114 times
    const kind = el.tagName + "|" + (el.className || "") + "|" + [...el.attributes].map(a => a.name).filter(n => n.startsWith("data-")).sort().join(",");
    const n = seen.get(kind) || 0; seen.set(kind, n + 1);
    if (n >= 2 && !el.id) return;
    el.setAttribute("data-qa-idx", String(i));
    out.push({ idx: i, label, id: el.id || "", cls: String(el.className || "").slice(0, 60) });
  });
  return out;
}
"""

ARM_JS = r"""
() => {
  // phase "base": note every node the page changes by itself; phase "click": count only other changes
  window.__qa = { m: 0, url: location.href, y: scrollY, play: 0, open: 0, phase: "base", noise: new Set() };
  const inNoise = n => { for (let p = n; p; p = p.parentNode) if (window.__qa.noise.has(p)) return true; return false; };
  new MutationObserver(l => { for (const r of l) {
    if (window.__qa.phase === "base") { if (![document.documentElement, document.body, document.head].includes(r.target)) window.__qa.noise.add(r.target); continue; }
    if (!inNoise(r.target)) window.__qa.m++;
  } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  window.open = () => { window.__qa.open++; return null; };
  try { const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__qa.play++; return P.call(this).catch(() => {}); }; } catch (e) {}
}
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8000")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--out", default="ui-click-qa.json")
    ap.add_argument("--pages", default="", help="comma-separated paths instead of the default list")
    a = ap.parse_args()
    report = {"dead": [], "errors": [], "failed_requests": [], "pages": {}}
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                             locale="ar", user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")
        ctx.route("**/*", lambda r: r.abort() if r.request.resource_type == "media" or r.request.url.endswith((".mp3", ".m4a", ".aac", ".m3u8")) else r.continue_())
        # first-visit tips and the install card would cover the screen on every fresh load
        ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','1');localStorage.setItem('sakina:installClosed',String(Date.now()))}catch(e){}")
        for path in ([x.strip() for x in a.pages.split(",") if x.strip()] or PAGES):
            url = a.base + path
            page = ctx.new_page()
            errs = []
            page.on("pageerror", lambda e, p=path: errs.append({"page": p, "type": "pageerror", "text": str(e)[:300]}))
            # the Supabase functions only answer the real site's origin, so their CORS errors here are expected
            page.on("console", lambda m, p=path: errs.append({"page": p, "type": "console", "text": m.text[:300]}) if m.type == "error" and "supabase.co" not in m.text and "ERR_FAILED" not in m.text else None)
            page.on("response", lambda r, p=path: report["failed_requests"].append({"page": p, "status": r.status, "url": r.url}) if r.url.startswith(a.base) and r.status >= 400 else None)
            try:
                page.goto(a.base + "/robots.txt")
                page.evaluate("() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} }")
                page.goto(url, wait_until="networkidle", timeout=30000)
            except Exception as e:
                report["errors"].append({"page": path, "type": "load", "text": str(e)[:200]}); page.close(); continue
            time.sleep(1.2)
            buttons = page.evaluate(FIND_JS)[:MAX_PER_PAGE]
            report["pages"][path] = len(buttons)
            for b in buttons:
                try:
                    # a same-URL goto with a #hash keeps the page (and any sheet a click opened), so leave first
                    # every click starts from a first visit: what an earlier click saved (a mode, a played
                    # station) can hide this button, which a fresh visitor would see
                    try: page.evaluate("() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} }")
                    except Exception: pass
                    page.goto("about:blank"); page.goto(url, wait_until="networkidle", timeout=30000); time.sleep(0.9)
                    found = page.evaluate(FIND_JS)
                    match = next((x for x in found if x["idx"] == b["idx"] and x["label"] == b["label"]), None) \
                        or next((x for x in found if x["label"] == b["label"] and x["cls"] == b["cls"]), None)
                    if not match:
                        continue
                    # what the page changes by itself (timers, rotating dhikr) is not the click's doing
                    page.evaluate(ARM_JS); time.sleep(SETTLE)
                    page.evaluate("() => { window.__qa.phase = 'click'; window.__qa.m = 0; }")
                    pages_before = len(ctx.pages)
                    # a person scrolls a button to the middle before tapping it; Playwright scrolls the
                    # least it can, which can leave it under the fixed tab bar or mini player
                    page.evaluate("i => { const el = document.querySelector(`[data-qa-idx=\"${i}\"]`); if (el) el.scrollIntoView({block: 'center', behavior: 'instant'}); }", match["idx"])
                    time.sleep(0.15)
                    page.evaluate("() => { window.__qa.y = scrollY; }")
                    page.locator(f'[data-qa-idx="{match["idx"]}"]').first.click(timeout=3000)
                    time.sleep(SETTLE)
                    if len(ctx.pages) > pages_before:
                        for extra in ctx.pages[pages_before:]: extra.close()
                        continue
                    if page.url != url and page.url.split("#")[0] != url.split("#")[0]:
                        continue  # navigated to another page: works
                    st = page.evaluate("() => window.__qa ? { m: window.__qa.m, url: location.href, y: scrollY, play: window.__qa.play, open: window.__qa.open, y0: window.__qa.y, u0: window.__qa.url } : null")
                    if st is None:
                        continue  # page reloaded itself
                    if st["m"] == 0 and st["url"] == st["u0"] and abs(st["y"] - st["y0"]) < 2 and not st["play"] and not st["open"]:
                        report["dead"].append({"page": path, **b})
                except Exception as e:
                    msg = str(e)
                    cover = ""
                    try:
                        cover = page.evaluate("""i => { const el = document.querySelector(`[data-qa-idx="${i}"]`); if (!el) return "gone";
                          el.scrollIntoView({block: "center"}); const r = el.getBoundingClientRect();
                          const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                          if (!t || el.contains(t)) return "";
                          const d = x => x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (x.className && typeof x.className === "string" ? "." + x.className.trim().split(/\\s+/).join(".") : "");
                          let s = d(t); for (let p = t.parentElement, n = 0; p && n < 3; p = p.parentElement, n++) s = d(p) + " > " + s; return s; }""", match["idx"])
                    except Exception:
                        pass
                    keep = [l.strip(" -") for l in msg.split("\n") if any(k in l for k in ("intercepts", "not stable", "outside of the viewport", "not visible", "not enabled"))]
                    tail = " / ".join(dict.fromkeys(keep))[:220] or " / ".join(l.strip(" -") for l in msg.split("\n")[-3:] if l.strip())[:200]
                    why = "covered by " + cover if cover else (("timeout: " + tail) if "Timeout" in msg else msg.split("\n")[0][:120])
                    report["errors"].append({"page": path, "type": "click", "button": b["label"], "text": why})
            report["errors"].extend(_uniq(errs))
            page.close()
        br.close()
    report["errors"] = _uniq(report["errors"])
    seen = set(); fr = []
    for r in report["failed_requests"]:
        k = (r["status"], r["url"])
        if k not in seen: seen.add(k); fr.append(r)
    report["failed_requests"] = fr
    json.dump(report, open(a.out, "w"), ensure_ascii=False, indent=1)
    lines = [f"## UI click QA", f"Pages: {len(report['pages'])}, buttons tried: {sum(report['pages'].values())}",
             f"Dead buttons: {len(report['dead'])}, errors: {len(report['errors'])}, failed same-origin requests: {len(report['failed_requests'])}", ""]
    for d in report["dead"]: lines.append(f"- DEAD {d['page']} :: {d['label']} (#{d['id']} .{d['cls']})")
    for e in report["errors"]: lines.append(f"- ERROR {e['page']} [{e['type']}] {e.get('button','')[:40]} :: {e['text'][:160]}")
    for r in report["failed_requests"]: lines.append(f"- {r['status']} {r['page']} {r['url']}")
    text = "\n".join(lines)
    print(text)
    if os.environ.get("GITHUB_ACTIONS"):
        # one annotation holds the whole report, so it can be read from the check run
        enc = text.replace("%", "%25").replace("\r", "").replace("\n", "%0A")
        for i in range(0, len(enc), 3500):
            print(f"::notice title=UI click QA {i // 3500 + 1}::{enc[i:i + 3500]}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(text + "\n")
    found = report["dead"] or report["errors"] or report["failed_requests"]
    sys.exit(1 if (a.strict and found) else 0)

def _uniq(items):
    seen = set(); out = []
    for i in items:
        k = json.dumps(i, sort_keys=True, ensure_ascii=False)
        if k not in seen: seen.add(k); out.append(i)
    return out

if __name__ == "__main__":
    main()
