#!/usr/bin/env python3
"""Bundled CSS: app.bundle.css + critical CSS for the home page, seo.bundle.css for sub-pages.

index.html used to block first paint on five stylesheets. It now inlines the rules needed for the
first screen and loads app.bundle.css (the same five files, same order) without blocking.
Sub-pages (the 260 SEO pages) used to render-block on four sheets (styles.css, seo.css,
app-feel.css, ui-refresh.css — 106KB raw) of which ~70% of rule bytes target home-page-only DOM.
They now load seo.bundle.css: those four sources in the same cascade order, pruned to rules that
can match sub-page DOM (see seo_bundle_text for the conservative safelist logic).

    python3 scripts/build_css.py             # rebuild app.bundle.css + seo.bundle.css
    python3 scripts/build_css.py --critical  # also re-extract the inlined critical CSS
                                             # (needs Playwright + Chrome: pip install playwright)
    python3 scripts/build_css.py --check     # CI: bundles match sources, critical CSS was made
                                             # from the current bundle

Then run scripts/version_assets.py. After editing styles.css, polish.css, app-feel.css,
player-ui.css, ui-refresh.css or seo.css: run `python3 scripts/build_css.py --critical` and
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
SEO_BUNDLE = "seo.bundle.css"
# Cascade order exactly as the sub-page <head> linked them before the bundle.
SEO_SOURCES = ["styles.css", "seo.css", "app-feel.css", "ui-refresh.css"]
# JS that can run on sub-pages and inject/toggle DOM at runtime; its class/id/tag
# vocabulary is part of the used-selector corpus for pruning. (ui-refresh.js and
# ux-enhancements.js are home-only since perf PR #25 and deliberately excluded.)
SEO_RUNTIME_JS = ["seo.js", "seo-core.js", "prayer-page.js", "pwa.js", "reminders.js",
                  "app-loader.js", "analytics.js", "push-config.js", "media-session.js",
                  "smart-audio-cache.js", "reciters/directory.js"]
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


# ---------------------------------------------------------------------------
# seo.bundle.css: prune SEO_SOURCES to rules that can match sub-page DOM.
#
# Conservative by construction — a style rule is dropped only when EVERY
# selector in it requires a class, id, tag or attribute that appears nowhere
# in the corpus:
#   * every non-home HTML page (classes, ids, tags, attribute names), and
#   * the runtime JS that loads on sub-pages (SEO_RUNTIME_JS): class=/id=
#     template attributes, className/classList strings, querySelector/
#     closest/getElementById arguments, createElement tags, setAttribute and
#     dataset names, innerHTML tags.
# Safelists (runtime state the corpus cannot prove):
#   * class prefixes "sp-" (seo-core player) and "sakina-" (pwa/reminders/
#     install UI injected at runtime),
#   * generic state classes toggled from JS strings (playing, on, show, ...),
#   * any [data-*] or [aria-*] attribute selector (dataset/theme/motion state).
# Selector parts that do not require presence are ignored rather than treated
# as requirements: :not()/:is()/:where()/:has() arguments, pseudo-classes and
# pseudo-elements. A selector with no remaining requirements (:root, *,
# ::selection, html[data-theme=...]) is always kept, as are @font-face,
# @view-transition and other non-style at-rules. @keyframes are kept when a
# kept rule (or runtime JS) names them in animation/animation-name.
# When in doubt the rule stays; the screenshot diff in the PR is the backstop.
# ---------------------------------------------------------------------------

SEO_SAFELIST_CLASS_PREFIXES = ("sp-", "sakina-")
SEO_SAFELIST_CLASSES = {"playing", "on", "show", "open", "active", "live", "next",
                        "primary", "secondary", "theme-anim", "visible", "ready"}
_IDENT = r"-?[_a-zA-Z][\w-]*"


def _corpus() -> dict[str, set[str]]:
    classes: set[str] = set()
    ids: set[str] = set()
    tags: set[str] = set()
    attrs: set[str] = set()

    def add_class_attr(value: str) -> None:
        for tok in re.split(r"\s+", re.sub(r"\$\{[^}]*\}", " ", value)):
            if re.fullmatch(_IDENT, tok):
                classes.add(tok)

    for page in sorted(ROOT.rglob("*.html")):
        rel = page.relative_to(ROOT)
        if rel.parts[0] in (".git", "scripts", "tools") or page.name in ("index.html",) and len(rel.parts) == 1:
            continue  # home page DOM is not part of the sub-page corpus
        if page.name.startswith("google") and len(rel.parts) == 1:
            continue  # Search Console verification file, not a page
        text = page.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'class\s*=\s*"([^"]*)"|class\s*=\s*\'([^\']*)\'', text):
            add_class_attr(m.group(1) or m.group(2) or "")
        ids.update(re.findall(r'id\s*=\s*"([\w-]+)"', text))
        for tag in re.finditer(r"<([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>", text):
            tags.add(tag.group(1).lower())
            attrs.update(a.lower() for a in re.findall(r"\s([a-zA-Z][\w-]*)(?:\s*=|\s|/?>)", tag.group(2)))

    for name in SEO_RUNTIME_JS:
        path = ROOT / name
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'class\s*=\s*"([^"]*)"|class\s*=\s*\'([^\']*)\'|class\s*=\s*`([^`]*)`', text):
            add_class_attr(next(g for g in m.groups() if g is not None))
        for m in re.finditer(r'className\s*(?:=[^=;]*?)?=\s*"([^"]*)"|className\s*\+=\s*"([^"]*)"'
                             r"|className\s*(?:=[^=;]*?)?=\s*'([^']*)'", text):
            add_class_attr(next(g for g in m.groups() if g is not None))
        for m in re.finditer(r'classList\.(?:add|remove|toggle|contains)\(\s*"([\w-]+)"', text):
            classes.add(m.group(1))
        ids.update(re.findall(r'getElementById\(\s*"([\w-]+)"', text))
        ids.update(re.findall(r'\.id\s*=\s*"([\w-]+)"', text))
        ids.update(re.findall(r'id\s*=\s*"([\w-]+)"', text))
        tags.update(t.lower() for t in re.findall(r'createElement\(\s*"([a-zA-Z][\w-]*)"', text))
        tags.update(t.lower() for t in re.findall(r"<([a-zA-Z][\w-]*)[\s>]", text))
        attrs.update(a.lower() for a in re.findall(r'setAttribute\(\s*"([\w-]+)"', text))
        attrs.update(re.findall(r"\b(data-[\w-]+)\s*=", text))
        for m in re.finditer(r'dataset\.([a-zA-Z][\w]*)', text):
            attrs.add("data-" + re.sub(r"(?<!^)(?=[A-Z])", "-", m.group(1)).lower())
        # Selector strings passed to querySelector/closest/matches: their
        # .class/#id/[attr]/tag parts describe sub-page DOM by definition.
        for m in re.finditer(r'(?:querySelector(?:All)?|closest|matches)\(\s*"([^"]*)"', text):
            sel = m.group(1)
            classes.update(re.findall(r"\.(" + _IDENT + r")", sel))
            ids.update(re.findall(r"#([\w-]+)", sel))
            attrs.update(a.lower() for a in re.findall(r"\[([\w-]+)", sel))
    tags.update({"html", "body", "head"})
    attrs.update({"class", "id", "hidden", "open", "checked", "disabled", "href", "src",
                  "type", "role", "dir", "lang", "data-theme", "data-motion"})
    return {"classes": classes, "ids": ids, "tags": tags, "attrs": attrs}


def _strip_comments(css: str) -> str:
    out, i, n = [], 0, len(css)
    while i < n:
        if css.startswith("/*", i):
            j = css.find("*/", i + 2)
            i = n if j < 0 else j + 2
        elif css[i] in "\"'":
            j = i + 1
            while j < n and css[j] != css[i]:
                j += 2 if css[j] == "\\" else 1
            out.append(css[i:j + 1]); i = j + 1
        else:
            out.append(css[i]); i += 1
    return "".join(out)


def _parse_rules(css: str) -> list[tuple[str, str | None]]:
    """Split CSS into (prelude, body) rules; body None for ;-statements."""
    rules, i, n = [], 0, len(css)
    while i < n:
        while i < n and css[i].isspace():
            i += 1
        if i >= n:
            break
        start, depth = i, 0
        while i < n:
            c = css[i]
            if c in "\"'":
                i += 1
                while i < n and css[i] != c:
                    i += 2 if css[i] == "\\" else 1
            elif c in "([":
                depth += 1
            elif c in ")]":
                depth -= 1
            elif depth == 0 and c in "{;":
                break
            i += 1
        prelude = css[start:i].strip()
        if i >= n:
            if prelude:
                rules.append((prelude, None))
            break
        if css[i] == ";":
            if prelude:
                rules.append((prelude + ";", None))
            i += 1
            continue
        depth, body_start = 0, i + 1
        while i < n:
            c = css[i]
            if c in "\"'":
                i += 1
                while i < n and css[i] != c:
                    i += 2 if css[i] == "\\" else 1
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    break
            i += 1
        rules.append((prelude, css[body_start:i]))
        i += 1
    return rules


def _split_selector_list(selector: str) -> list[str]:
    out, depth, cur = [], 0, ""
    for ch in selector:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        if ch == "," and depth == 0:
            out.append(cur); cur = ""
        else:
            cur += ch
    out.append(cur)
    return [s.strip() for s in out if s.strip()]


def _selector_can_match(selector: str, corpus: dict[str, set[str]]) -> bool:
    if "\\" in selector:
        return True  # escaped identifiers: keep, do not guess
    sel = selector
    # Drop functional pseudo-classes with their arguments: :not()/:is()/
    # :where()/:has() arguments are not presence requirements, and
    # :nth-child() & friends only constrain position.
    while True:
        m = re.search(r":[a-zA-Z-]+\(", sel)
        if not m:
            break
        depth, j = 0, m.end() - 1
        while j < len(sel):
            if sel[j] == "(":
                depth += 1
            elif sel[j] == ")":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        sel = sel[:m.start()] + " " + sel[j + 1:]
    attrs = [a.lower() for a in re.findall(r"\[([\w-]+)", sel)]
    sel = re.sub(r"\[[^\]]*\]", " ", sel)
    sel = re.sub(r"::?[a-zA-Z-]+", " ", sel)  # pseudo-classes/elements
    classes = re.findall(r"\.(" + _IDENT + r")", sel)
    ids = re.findall(r"#([\w-]+)", sel)
    tags = []
    for compound in re.split(r"[\s>+~]+", sel):
        m = re.match(r"([a-zA-Z][\w-]*)", compound)
        if m:
            tags.append(m.group(1).lower())
    for cls in classes:
        if cls in corpus["classes"] or cls in SEO_SAFELIST_CLASSES:
            continue
        if cls.startswith(SEO_SAFELIST_CLASS_PREFIXES):
            continue
        return False
    if any(i not in corpus["ids"] for i in ids):
        return False
    if any(t not in corpus["tags"] for t in tags):
        return False
    for attr in attrs:
        if attr in corpus["attrs"] or attr.startswith(("data-", "aria-")):
            continue
        return False
    return True


def seo_bundle_text() -> str:
    corpus = _corpus()
    used_animations: set[str] = set()
    for name in SEO_RUNTIME_JS:
        path = ROOT / name
        if path.is_file():
            used_animations.update(re.findall(r"animation(?:-name)?\s*:\s*([\w-]+)",
                                              path.read_text(encoding="utf-8", errors="ignore")))

    def prune(css: str) -> list[tuple[str, str]]:
        """Return [(kind, text)] with kind 'rule' or 'keyframes:<name>'."""
        out: list[tuple[str, str]] = []
        for prelude, body in _parse_rules(_strip_comments(css)):
            if body is None:
                out.append(("rule", prelude))  # @import/@charset style statements
                continue
            low = prelude.lower()
            if low.startswith(("@media", "@supports", "@layer", "@container", "@scope")):
                inner = prune(body)
                if inner:
                    out.append(("group", prelude + "{" + "\x00".join(t for _, t in inner) + "}"))
                continue
            if low.startswith(("@keyframes", "@-webkit-keyframes")):
                name = prelude.split(None, 1)[1].strip() if len(prelude.split(None, 1)) > 1 else ""
                out.append(("keyframes:" + name, prelude + "{" + body + "}"))
                continue
            if low.startswith("@"):
                out.append(("rule", prelude + "{" + body + "}"))  # @font-face, @view-transition, ...
                continue
            if any(_selector_can_match(s, corpus) for s in _split_selector_list(prelude)):
                out.append(("rule", prelude + "{" + body + "}"))
                for m in re.finditer(r"animation(?:-name)?\s*:\s*([^;}]+)", body):
                    used_animations.update(re.findall(r"[a-zA-Z_][\w-]*", m.group(1)))
        return out

    kept: list[tuple[str, str]] = []
    for name in SEO_SOURCES:
        kept.extend(prune((ROOT / name).read_text(encoding="utf-8")))
    parts = []
    for kind, text in kept:
        if kind.startswith("keyframes:"):
            if kind.split(":", 1)[1] not in used_animations:
                continue
            text = text.replace("\x00", "")
        elif kind == "group":
            # Drop keyframes nested in the group that nothing animates with.
            text = re.sub(r"@(?:-webkit-)?keyframes\s+([\w-]+)\{(?:[^{}]|\{[^{}]*\})*\}",
                          lambda m: m.group(0) if m.group(1) in used_animations else "",
                          text.replace("\x00", ""))
            if not re.search(r"\{[^{}]*[a-zA-Z-]+\s*:", text):
                continue
        parts.append(text)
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
    seo_path = ROOT / SEO_BUNDLE
    seo_want = seo_bundle_text()
    index = ROOT / "index.html"
    if "--check" in sys.argv:
        problems = []
        if not bundle_path.exists() or bundle_path.read_text(encoding="utf-8") != want:
            problems.append(f"{BUNDLE} is out of date with {', '.join(SOURCES)}")
        if not seo_path.exists() or seo_path.read_text(encoding="utf-8") != seo_want:
            problems.append(f"{SEO_BUNDLE} is out of date with {', '.join(SEO_SOURCES)} "
                            "or the sub-page DOM corpus")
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
        print("CSS bundles and critical CSS are up to date.")
        return 0
    if not bundle_path.exists() or bundle_path.read_text(encoding="utf-8") != want:
        bundle_path.write_text(want, encoding="utf-8")
        print(f"{BUNDLE} rebuilt.")
    if not seo_path.exists() or seo_path.read_text(encoding="utf-8") != seo_want:
        seo_path.write_text(seo_want, encoding="utf-8")
        print(f"{SEO_BUNDLE} rebuilt ({len(seo_want.encode('utf-8'))} bytes).")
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
