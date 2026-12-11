#!/usr/bin/env python3
"""Home-page CSS: one bundled stylesheet plus inlined critical (above-the-fold) CSS.

index.html used to block first paint on five stylesheets. It now inlines the rules needed for the
first screen and loads app.bundle.css (the same five files, same order) without blocking.
Sub-pages keep their individual stylesheets.

    python3 scripts/build_css.py             # rebuild app.bundle.css from the sources
    python3 scripts/build_css.py --critical  # also re-extract the inlined critical CSS
                                             # (needs Playwright + Chrome: pip install playwright)
    python3 scripts/build_css.py --check     # CI: bundle matches sources, critical CSS was made
                                             # from the current bundle

Then run scripts/version_assets.py. After editing styles.css, polish.css, app-feel.css,
player-ui.css or ui-refresh.css: run `python3 scripts/build_css.py --critical` and
`python3 scripts/version_assets.py`.

How the critical CSS is chosen: index.html is loaded in Chrome at several phone/desktop sizes,
with and without the light theme, reduced motion and the idle player. A rule is kept when its
selector (ignoring :hover/:focus/::before-style parts) matches an element that is on the first
screen, or a hidden element inside a container that is on the first screen. @media/@supports
wrappers, @font-face and @keyframes are kept around the kept rules. The full bundle is applied as
one stylesheet, so there is never a half-loaded cascade.
"""
from __future__ import annotations

import hashlib
import re
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUNDLE = "app.bundle.css"
SOURCES = ["styles.css", "polish.css", "app-feel.css", "player-ui.css", "ui-refresh.css"]
CRIT_RE = re.compile(r'<style id="sakina-critical">/\* critical css for (?P<name>[\w.-]+)@(?P<h>[0-9a-f]{8}) \*/.*?</style>', re.S)


def sha8(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:8]


def minify_css(css: str) -> str:
    """Conservative CSS minifier: strips comments and collapsible whitespace
    outside strings/url(). Keeps spaces calc() and media queries need."""
    out, i, n = [], 0, len(css)
    while i < n:
        c = css[i]
        if css.startswith("/*", i):
            j = css.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in "\"'":
            j = i + 1
            while j < n and css[j] != c:
                j += 2 if css[j] == "\\" else 1
            out.append(css[i:j + 1]); i = j + 1; continue
        if css.startswith("url(", i):
            j = css.find(")", i)
            out.append(css[i:j + 1]); i = j + 1; continue
        out.append(c); i += 1
    s = "".join(out)
    # collapse whitespace, then drop it around punctuation (strings already
    # protected above only for comment stripping; re-protect for this pass)
    parts = re.split(r'("[^"]*"|\'[^\']*\'|url\([^)]*\))', s)
    for k in range(0, len(parts), 2):
        parts[k] = re.sub(r"\s+", " ", parts[k])
        parts[k] = re.sub(r"\s*([{};,>~])\s*", r"\1", parts[k])
        # colon: drop space after it only; a space before it is a descendant
        # combinator in selectors (html :is(...) must not become html:is(...))
        parts[k] = re.sub(r":\s+", ":", parts[k])
        parts[k] = re.sub(r"\(\s+", "(", parts[k]); parts[k] = re.sub(r"\s+\)", ")", parts[k])
        parts[k] = parts[k].replace(";}", "}")
    return "".join(parts).strip() + "\n"


def bundle_text() -> str:
    parts = []
    for name in SOURCES:
        parts.append((ROOT / name).read_text(encoding="utf-8"))
    return minify_css("\n".join(parts))


EXTRACT_JS = r"""
(() => {
  const FOLD_PAD = 120;
  const fold = innerHeight + FOLD_PAD;
  const relevant = new Set([document.documentElement, document.body]);
  const visibleBox = el => { const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0 ? r : null; };
  for (const el of document.body.querySelectorAll("*")) {
    if (/^(SCRIPT|TEMPLATE|NOSCRIPT|STYLE|LINK)$/.test(el.tagName)) continue;
    let r = visibleBox(el);
    if (!r) {
      // Box-less element: only needed when *author CSS* hides it (so the hiding rule must be in the
      // critical CSS). Anything under a [hidden] attribute is hidden by the browser already.
      if (el.closest("[hidden]")) continue;
      let a = el;
      while (!r && a.parentElement) { a = a.parentElement; r = visibleBox(a); }
    }
    if (r && r.top < fold) relevant.add(el);  // includes off-screen-above helpers like the skip link
  }
  const rel = [...relevant];
  // Elements hidden with the [hidden] attribute inside a first-screen container: rules that target
  // them through [hidden] (e.g. to beat a display:flex!important) must be inlined too.
  const hiddenRel = [...document.body.querySelectorAll("[hidden]")].filter(el => {
    let a = el, r = null;
    while (!r && a.parentElement) { a = a.parentElement; r = visibleBox(a); }
    return r && r.top < fold;
  });
  const STRIP = /::?(?:before|after|placeholder|selection|marker|backdrop|-webkit-[\w-]+|-moz-[\w-]+|hover|focus-visible|focus-within|focus|active|visited|focus-ring|target|checked|disabled|enabled|invalid|valid|placeholder-shown|autofill)(?:\([^)]*\))?/g;
  const splitSel = s => { const out = []; let depth = 0, cur = ""; for (const ch of s) { if (ch === "(" ) depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(x => x.trim()).filter(Boolean); };
  const matchAny = sel => {
    for (const part of splitSel(sel)) {
      let base = part.replace(STRIP, "").replace(/:is\(\s*\)|:where\(\s*\)/g, "").trim();
      base = base.replace(/([>+~])\s*$/, "").trim();
      if (!base || /^[>+~]/.test(base)) base = "*";
      const pool = /hidden/.test(base) ? rel.concat(hiddenRel) : rel;
      try { if (pool.some(el => el.matches(base))) return true; }
      catch (e) { return true; } // unknown syntax: keep the rule
    }
    return false;
  };
  const sheet = [...document.styleSheets].find(s => s.href && s.href.includes("/app.bundle.css"));
  if (!sheet) return { error: "bundle stylesheet not loaded" };
  const keep = [];
  const walk = (rules, path) => {
    [...rules].forEach((r, i) => {
      const p = path.concat(i);
      if (r.type === CSSRule.STYLE_RULE) { if (matchAny(r.selectorText)) keep.push(p.join(".")); }
      else if (r.cssRules) walk(r.cssRules, p);
    });
  };
  walk(sheet.cssRules, []);
  return { keep };
})()
"""

SERIALIZE_JS = r"""
(keepList) => {
  const keep = new Set(keepList);
  const sheet = [...document.styleSheets].find(s => s.href && s.href.includes("/app.bundle.css"));
  const used = new Set();
  const out = [];
  const ser = (rules, path) => {
    const parts = [];
    [...rules].forEach((r, i) => {
      const p = path.concat(i), key = p.join(".");
      if (r.type === CSSRule.STYLE_RULE) {
        if (keep.has(key)) { parts.push(r.cssText); const m = r.style.animationName || r.style.animation; if (m) m.split(/[\s,]+/).forEach(n => used.add(n)); }
      } else if (r.type === CSSRule.FONT_FACE_RULE) parts.push(r.cssText);
      else if (r.type === CSSRule.KEYFRAMES_RULE) parts.push({ kf: r.name, css: r.cssText });
      else if (r.cssRules) {
        const inner = ser(r.cssRules, p);
        if (inner.some(x => typeof x === "string")) {
          const head = r.cssText.slice(0, r.cssText.indexOf("{")).trim();
          parts.push(head + "{" + inner.filter(x => typeof x === "string").join("") + "}");
        }
      }
    });
    return parts;
  };
  const top = ser(sheet.cssRules, []);
  // keyframes only when a kept rule animates with them
  return top.map(x => typeof x === "string" ? x : (used.has(x.kf) ? x.css : "")).filter(Boolean).join("\n");
}
"""

VARIANTS = [
    # (width, height, dpr, mobile)
    (360, 740, 3, True),
    (412, 823, 1.75, True),
    (430, 932, 3, True),
    (820, 1180, 2, True),
    (1350, 940, 1, False),
]
STATES = [
    "",  # default (dark/system theme)
    "document.documentElement.dataset.theme='light'",
    "document.documentElement.dataset.theme='dark'",
    "document.documentElement.dataset.motion='reduce'",
    "document.body.classList.remove('player-idle')",
]
MOBILE_UA = ("Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) "
             "Chrome/124.0.0.0 Mobile Safari/537.36")


def extract_critical() -> str:
    import contextlib
    import http.server
    import socketserver
    import threading
    from functools import partial
    from playwright.sync_api import sync_playwright

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = partial(Quiet, directory=str(ROOT))
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as httpd:
        port = httpd.server_address[1]
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{port}"
        keep: set[str] = set()
        with sync_playwright() as p:
            exe = "/usr/bin/google-chrome" if Path("/usr/bin/google-chrome").exists() else None
            browser = p.chromium.launch(executable_path=exe, args=["--no-sandbox"])
            ready = "[...document.styleSheets].some(s => s.href && s.href.includes('/app.bundle.css'))"

            def open_page(w, h, dpr, mobile):
                ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=mobile,
                                          has_touch=mobile, user_agent=MOBILE_UA if mobile else None, service_workers="block")
                ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
                return ctx, ctx.new_page()

            for (w, h, dpr, mobile) in VARIANTS:
                ctx, page = open_page(w, h, dpr, mobile)
                for state in STATES:
                    page.goto(base + "/", wait_until="load")
                    page.wait_for_function(ready)
                    page.wait_for_timeout(800)  # let the app runtime render (icons, install card, dock state)
                    if state:
                        page.evaluate(state)
                    res = page.evaluate(EXTRACT_JS)
                    if "error" in res:
                        raise SystemExit("build_css: " + res["error"])
                    keep.update(res["keep"])
                ctx.close()
            ctx, page = open_page(412, 823, 1.75, True)
            page.goto(base + "/", wait_until="load")
            page.wait_for_function(ready)
            css = page.evaluate(SERIALIZE_JS, sorted(keep))
            ctx.close()
            browser.close()
        httpd.shutdown()
    return css


def critical_block(css: str) -> str:
    h = sha8((ROOT / BUNDLE).read_bytes())
    return f'<style id="sakina-critical">/* critical css for {BUNDLE}@{h} */\n{minify_css(css)}</style>'


def main() -> int:
    bundle_path = ROOT / BUNDLE
    want = bundle_text()
    index = ROOT / "index.html"
    if "--check" in sys.argv:
        problems = []
        if not bundle_path.exists() or bundle_path.read_text(encoding="utf-8") != want:
            problems.append(f"{BUNDLE} is out of date with {', '.join(SOURCES)}")
        m = CRIT_RE.search(index.read_text(encoding="utf-8"))
        if not m:
            problems.append("index.html has no <style id=\"sakina-critical\"> block")
        elif m.group("h") != sha8(want.encode("utf-8")):
            problems.append("index.html critical CSS was extracted from an older bundle")
        if problems:
            print("CSS build is stale. Run: python3 scripts/build_css.py --critical && python3 scripts/version_assets.py")
            for p in problems:
                print(" -", p)
            return 1
        print("CSS bundle and critical CSS are up to date.")
        return 0
    if not bundle_path.exists() or bundle_path.read_text(encoding="utf-8") != want:
        bundle_path.write_text(want, encoding="utf-8")
        print(f"{BUNDLE} rebuilt.")
    if "--critical" in sys.argv:
        css = extract_critical()
        text = index.read_text(encoding="utf-8")
        block = critical_block(css)
        if not CRIT_RE.search(text):
            print("index.html has no critical block to replace")
            return 1
        index.write_text(CRIT_RE.sub(lambda m: block, text, count=1), encoding="utf-8")
        print(f"critical CSS: {len(css.encode('utf-8'))} bytes inlined into index.html")
    return 0


if __name__ == "__main__":
    sys.exit(main())
