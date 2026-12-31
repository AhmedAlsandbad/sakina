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
screen, or a hidden element inside a container that is on the first screen. The fold is capped
at 932px (the largest phone viewport): on taller viewports (tablets) the
sadaqa section starts below that line and is styled when the bundle lands right after first paint instead of being inlined. Within a kept rule, only
selector-list parts that matched (plus state/pseudo parts that could match before the bundle
arrives) are inlined. Finally, declarations that a later rule with the identical selector and
media context overrides are dropped (the five source sheets layer redesigns over each other, so
much of the old critical CSS never won the cascade). @media/@supports wrappers, @font-face and
@keyframes are kept around the kept rules. The full bundle is applied as one stylesheet, so
there is never a half-loaded cascade. --check also enforces CRITICAL_BUDGET_BYTES.
"""
from __future__ import annotations

import hashlib
import os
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
SEO_RUNTIME_JS = ["seo.js", "seo-core.js", "prayer-page.js", "ramadan.js", "pwa.js", "reminders.js",
                  "app-loader.js", "analytics.js", "push-config.js", "media-session.js",
                  "smart-audio-cache.js", "reciters/directory.js"]
# Inline critical CSS budget (bytes inside the <style> block). Wave-3 trim landed
# 46.2KB (from 69.1KB); headroom is small on purpose so regrowth is a
# deliberate decision.
# +400 (Dec 2026) for the next-prayer bar, which is above the fold on every view.
CRITICAL_BUDGET_BYTES = 72000
CRIT_RE = re.compile(r'<style id="sakina-critical">/\* critical css for (?P<name>[\w.-]+)@(?P<h>[0-9a-f]{8}) \*/.*?</style>', re.S)


def sha8(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:8]


def minify_css(css: str, aggressive: bool = False) -> str:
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
        if aggressive:
            # CSSOM-serialized critical CSS expands values (0px, rgb(), 0.5);
            # shrink the safe ones. Length units only: 0% / 0s / 0deg can be
            # load-bearing (color-mix, transitions, gradients), so they stay.
            # Only for the inline critical block: the bundles are author-
            # compact already and churning their hashes site-wide for a few
            # bytes is not worth it.
            parts[k] = re.sub(r"(?<![\w.])0(?:px|em|rem|vh|vw|dvh|svh|lvh|vmin|vmax|cm|mm|in|pt|pc|ch|ex)\b", "0", parts[k])
            parts[k] = re.sub(r"(?<![\w.])0\.(\d)", r".\1", parts[k])
            parts[k] = re.sub(r"rgb\((\d+),\s*(\d+),\s*(\d+)\)",
                              lambda m: "#%02x%02x%02x" % tuple(int(v) for v in m.groups()), parts[k])
            parts[k] = re.sub(r",\s+", ",", parts[k])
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


def _corpus(js_names=None, strip_en_radio: bool = True, skip_pages=(), drop_ids=(), loose: bool = False) -> dict[str, set[str]]:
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
        if str(rel) in skip_pages:
            continue
        text = page.read_text(encoding="utf-8", errors="ignore")
        if strip_en_radio:
            text = EN_RADIO_RE.sub(" ", text)
        for m in re.finditer(r'class\s*=\s*"([^"]*)"|class\s*=\s*\'([^\']*)\'', text):
            add_class_attr(m.group(1) or m.group(2) or "")
        ids.update(re.findall(r'id\s*=\s*"([\w-]+)"', text))
        for tag in re.finditer(r"<([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>", text):
            tags.add(tag.group(1).lower())
            attrs.update(a.lower() for a in re.findall(r"\s([a-zA-Z][\w-]*)(?:\s*=|\s|/?>)", tag.group(2)))

    for name in (js_names or SEO_RUNTIME_JS):
        path = ROOT / name
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if loose:
            # every word inside a JS string can be a class handed to a helper (svg("sun", "ph-sun")), so keep them all
            for m in re.finditer(r'"((?:[^"\\\n]|\\.){1,400})"|\'((?:[^\'\\\n]|\\.){1,400})\'|`([^`]{1,600})`', text):
                for tok in re.findall(r"[A-Za-z_][\w-]*", next(g for g in m.groups() if g is not None)):
                    if re.fullmatch(_IDENT, tok):
                        classes.add(tok)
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
    ids.difference_update(drop_ids)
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


def seo_bundle_text(sources=None, js_names=None, strip_en_radio: bool = True, skip_pages=(), drop_ids=(), loose: bool = False) -> str:
    corpus = _corpus(js_names, strip_en_radio, skip_pages, drop_ids, loose)
    used_animations: set[str] = set()
    for name in (js_names or SEO_RUNTIME_JS):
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
    for name in (sources or SEO_SOURCES):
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


# ---------------------------------------------------------------------------
# seo-part2.css (row 105, Dec 29: pages open slowly on his iPhone): ui-part2.css is ~580KB raw / ~130KB gz and
# render-blocked every sub-page, about 0.6 s of the first paint on a phone. Sub-pages now load this copy of it,
# pruned with the same rules as seo.bundle.css against the sub-page corpus plus every script a sub-page can load
# in the same place in the cascade. The Arabic and English home pages keep the whole file. The app's view ids
# (#sheet, #v-radio, ...) appear on sub-pages only as presence checks in shared scripts, so they are left out.
SEO_PART2 = "seo-part2.css"
SEO_PART2_JS = SEO_RUNTIME_JS + ["appearance.js", "surah-listen.js", "verse-card.js", "share-card.js", "wird.js", "tasbih.js",
                                 "quiz.js", "progress.js", "mushaf.js", "mushaf-data.js", "season.js", "en-search.js",
                                 "data/schedules.js", "offline-audio.js", "en-stations.js"]
SEO_PART2_SKIP = ("en/index.html", "sakina-v2.html")
SEO_PART2_DROP_IDS = ("sheet", "v-radio", "v-prayer", "v-adhkar", "v-quran", "v-ruqyah", "capsule", "dock", "stations", "tuner")


def seo_part2_text() -> str:
    return minify_css(drop_overridden(seo_bundle_text(["ui-part2.css"], SEO_PART2_JS, True, SEO_PART2_SKIP, SEO_PART2_DROP_IDS, loose=True)))


# ---------------------------------------------------------------------------
# ui-part2.min.css (row 79): what the home pages load. ui-part2.css stays the file people edit; this copy has no notes and
# no declaration that a later rule with the very same selector, in the very same @media, always beats. No rule is
# guessed to be unused, so the look cannot change: every selector is still here.
HOME_PART2 = "ui-part2.min.css"
_NEWER_VALUE = re.compile(r"color-mix\(|okl(?:ch|ab)\(|\bla[bB]\(|\blch\(|\d(?:dvh|svh|lvh|dvw|svw|lvw|cq\w+)\b|var\(|env\(|min\(|max\(|clamp\(|linear\(|round\(|image-set\(|-webkit-|-moz-|\b(?:clip|balance|pretty|plus-lighter|subgrid|fit-content|safe|unsafe)\b")


def drop_overridden(css: str) -> str:
    items: list[list] = []  # [context, selector, [declaration or None, ...]]

    def walk(text: str, ctx: tuple) -> list:
        out = []
        for prelude, body in _parse_rules(text):
            low = prelude.lower()
            if body is None:
                out.append(prelude)
            elif low.startswith(("@media", "@supports", "@layer", "@container", "@scope")):
                out.append((prelude, walk(body, ctx + (re.sub(r"\s+", " ", prelude),))))
            elif low.startswith("@"):
                out.append(prelude + "{" + body + "}")
            else:
                items.append([ctx, prelude, _split_decls(body)])
                out.append(len(items) - 1)
        return out

    tree = walk(_strip_comments(css), ())
    seen: dict[tuple, list[int]] = {}
    for i, (ctx, sel, _) in enumerate(items):
        seen.setdefault((ctx, re.sub(r"\s+", " ", sel)), []).append(i)
    for same in seen.values():
        if len(same) < 2:
            continue
        last: dict[str, tuple[int, str]] = {}  # property -> (rule, winning value); walked from the end
        for i in reversed(same):
            decls = items[i][2]
            here: dict[str, tuple[int, str]] = {}
            for k in range(len(decls) - 1, -1, -1):
                if ":" not in decls[k]:
                    continue
                prop, val = (x.strip() for x in decls[k].split(":", 1))
                win = last.get(prop)
                if win and (("!important" in win[1]) or ("!important" not in val)) and not (_NEWER_VALUE.search(win[1]) and not _NEWER_VALUE.search(val)):
                    decls[k] = None  # a later rule with this selector sets it again; two values inside one rule are a fallback and stay
                elif prop not in here:
                    here[prop] = (i, val)
            for prop, win in here.items():
                if prop not in last or ("!important" in win[1] and "!important" not in last[prop][1]):
                    last[prop] = win

    def render(nodes: list) -> str:
        parts = []
        for node in nodes:
            if isinstance(node, str):
                parts.append(node)
            elif isinstance(node, tuple):
                inner = render(node[1])
                if inner:
                    parts.append(node[0] + "{" + inner + "}")
            else:
                body = ";".join(d for d in items[node][2] if d)
                if body:
                    parts.append(items[node][1] + "{" + body + "}")
        return "\n".join(parts)

    return render(tree)


def home_part2_text() -> str:
    return minify_css(drop_overridden((ROOT / "ui-part2.css").read_text(encoding="utf-8")))


# ---------------------------------------------------------------------------
# scenery-page.css: the part of scenery.css that places the words of a sub-page with a picture behind it (heights, titles,
# header, the one-at-a-time view). It comes with the page; the whole scenery.css and the drawing come after the first paint.
SCENERY_PAGE = "scenery-page.css"
_SCENERY_KEEP = re.compile(r"main\.seo|\.seo-|\.directory|#directory|\.dk\b|\.dk-|^:root|^html:root|^\.wr-")
_SCENERY_DROP = re.compile(r"#v-|#hero|#onAir|#ayahDay|#stationsHeading|#reminderLead|#tuner|\.wscene|\.wpg|\.wradio|\.wframe|\.wroom(?!-)|\.wfire|\.wp\{|\.wp$|\.wtop|\.wm\d|\.k-|:root\.wp-home")


def scenery_page_text() -> str:
    path = ROOT / "scenery.css"
    if not path.is_file():
        return ""

    def pick(css: str) -> list[str]:
        out = []
        for prelude, body in _parse_rules(css):
            if body is None:
                continue
            if prelude.lower().startswith(("@media", "@supports")):
                inner = pick(body)
                if inner:
                    out.append(prelude + "{" + "".join(inner) + "}")
            elif not prelude.startswith("@"):
                keep = [x for x in _split_selector_list(prelude) if _SCENERY_KEEP.search(x) and not _SCENERY_DROP.search(x)]
                if keep:
                    out.append(",".join(keep) + "{" + body + "}")
        return out

    return minify_css("\n".join(pick(_strip_comments(path.read_text(encoding="utf-8")))))


# ---------------------------------------------------------------------------
# en-radio.css: the vintage radio of the Arabic home (index.html #v-radio) for
# the English home, which carries the same DOM between <!--en-radio--> markers
# (scripts/en_pages.py radio_device). The device is kept out of the seo.bundle
# corpus so the other sub-pages do not grow; instead this file takes, from the
# app SOURCES in app order, every rule whose selector names something in the
# device and needs nothing outside it (plus html/body and runtime state).
# en-radio.js adds no classes beyond EN_RADIO_STATE.
# ---------------------------------------------------------------------------
EN_RADIO = "en-radio.css"
EN_RADIO_PAGE = "en/index.html"
EN_RADIO_RE = re.compile(r"<!--en-radio-->.*?<!--/en-radio-->", re.S)
EN_RADIO_STATE = {"playing", "tuning", "on", "live", "err"}
# Small additions the English markup needs (links in place of buttons, meanings under the Arabic dhikr).
EN_RADIO_EXTRA = """
#v-radio a.discover-card{text-decoration:none}
.daily-dhikr .dhikr-text{flex:1;min-width:0}
.daily-dhikr .dhikr-meaning{margin:4px 0 0;color:var(--dim);font-size:var(--fs-sm);line-height:1.55}
.dedication .dua-meaning{color:var(--dim);font-size:var(--fs-sm);line-height:1.6}
.dedication-names span[lang="ar"],.daily-dhikr [lang="ar"]{font-family:var(--f-naskh)}
"""


def en_radio_text() -> str:
    page = (ROOT / EN_RADIO_PAGE).read_text(encoding="utf-8")
    m = EN_RADIO_RE.search(page)
    if not m:
        return ""
    dom = m.group(0)
    classes = set(EN_RADIO_STATE)
    for v in re.findall(r'class="([^"]*)"', dom):
        classes.update(v.split())
    ids = set(re.findall(r'id="([\w-]+)"', dom))
    tags = {t.lower() for t in re.findall(r"<([a-zA-Z][\w-]*)", dom)} | {"html", "body"}
    attrs = {a.lower() for t in re.findall(r"<[a-zA-Z][\w-]*([^>]*)>", dom)
             for a in re.findall(r"\s([a-zA-Z][\w-]*)=", t)} | {"lang", "dir", "class", "id"}
    corpus = {"classes": classes, "ids": ids, "tags": tags, "attrs": attrs}
    own_classes = classes - {"sr-only"}

    def names_device(sel: str) -> bool:
        return (any(c in own_classes for c in re.findall(r"\.(" + _IDENT + r")", sel))
                or any(i in ids for i in re.findall(r"#([\w-]+)", sel)))

    def strict_match(sel: str) -> bool:
        # _selector_can_match, but against the device alone and without the
        # seo safelists (state classes are in the corpus already).
        saved = SEO_SAFELIST_CLASSES.copy()
        try:
            SEO_SAFELIST_CLASSES.clear()
            return _selector_can_match(sel, corpus) and not re.search(
                r"\.(?:sp|sakina)-", re.sub(r":(?:not|is|where|has)\([^)]*\)", "", sel))
        finally:
            SEO_SAFELIST_CLASSES.update(saved)

    used: set[str] = set()

    def pick(css: str) -> list[tuple[str, str]]:
        out: list[tuple[str, str]] = []
        for prelude, body in _parse_rules(_strip_comments(css)):
            if body is None:
                continue
            low = prelude.lower()
            if low.startswith(("@media", "@supports", "@container", "@layer")):
                inner = pick(body)
                if inner:
                    out.append(("group", prelude + "{" + "".join(t for _, t in inner) + "}"))
                continue
            if low.startswith(("@keyframes", "@-webkit-keyframes")):
                out.append(("keyframes:" + prelude.split(None, 1)[1].strip(), prelude + "{" + body + "}"))
                continue
            if low.startswith("@"):
                continue  # fonts, view transitions: already on every page
            keep = [sel for sel in _split_selector_list(prelude) if names_device(sel) and strict_match(sel)]
            if keep:
                out.append(("rule", ",".join(keep) + "{" + body + "}"))
                for a in re.finditer(r"animation(?:-name)?\s*:\s*([^;}]+)", body):
                    used.update(re.findall(r"[a-zA-Z_][\w-]*", a.group(1)))
        return out

    kept: list[tuple[str, str]] = []
    for name in SOURCES:
        kept.extend(pick((ROOT / name).read_text(encoding="utf-8")))
    parts = [t for k, t in kept if not k.startswith("keyframes:") or k.split(":", 1)[1] in used]
    # nested keyframes inside groups
    parts = [re.sub(r"@(?:-webkit-)?keyframes\s+([\w-]+)\{(?:[^{}]|\{[^{}]*\})*\}",
                    lambda m: m.group(0) if m.group(1) in used else "", t) for t in parts]
    return minify_css("\n".join(parts) + EN_RADIO_EXTRA)


EXTRACT_JS = r"""
(() => {
  const FOLD_PAD = 120;
  // Cap the fold: without it, tall viewports (820x1180 tablet) pull the whole
  // sadaqa/friday sections (~10KB) into the inline CSS even though they sit
  // below the first screen on every phone and on desktop. On a tablet that
  // section is styled when the bundle applies right after first paint.
  const fold = Math.min(innerHeight + FOLD_PAD, 932);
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
  // Selector-list parts that describe a state an element could enter before
  // the bundle lands (focus, playing, aria toggles, [hidden]) are
  // kept even when nothing matches them during extraction.
  const STATE_PART = /:(?:focus|focus-visible|focus-within|checked|disabled|target|placeholder-shown)|\.(?:playing|on|show|open|active|live|ready|visible|expanded|selected|current|paused|loading|error|warn|fav|favorite|player-idle|theme-anim|views-ready)\b|\[(?:aria-|hidden)/;
  // Hover/active styles are not first-paint critical: the bundle lands right
  // after FCP, before any realistic hover/press. Dropping them saves ~2KB.
  const HOVER_PART = /:(?:hover|active)\b/;
  const matchParts = sel => {
    const out = [];
    splitSel(sel).forEach((part, idx) => {
      let base = part.replace(STRIP, "").replace(/:is\(\s*\)|:where\(\s*\)/g, "").trim();
      base = base.replace(/([>+~])\s*$/, "").trim();
      if (!base || /^[>+~]/.test(base)) base = "*";
      const pool = /hidden/.test(base) ? rel.concat(hiddenRel) : rel;
      if (HOVER_PART.test(part) && !/:focus/.test(part)) return;
      let hit = false;
      try { hit = pool.some(el => el.matches(base)); }
      catch (e) { hit = true; } // unknown syntax: keep the part
      if (!hit && !STATE_PART.test(part)) return;
      // Prune inside :is()/:where(): keep only inner selectors that match a
      // relevant element (with the part's prefix) or describe a state.
      const isMatch = part.match(/^(.*?):(is|where)\((.*)\)(.*)$/s);
      if (isMatch && !isMatch[4].trim()) {
        const inner = splitSel(isMatch[3]);
        if (inner.length > 1) {
          const keptInner = [];
          inner.forEach((sel, j) => {
            if (HOVER_PART.test(sel)) return;
            let b = (isMatch[1] + " " + sel).replace(STRIP, "").trim();
            let ok = STATE_PART.test(sel);
            if (!ok) { try { ok = pool.some(el => el.matches(b)); } catch (e) { ok = true; } }
            if (ok) keptInner.push(j);
          });
          if (keptInner.length && keptInner.length < inner.length) {
            out.push(idx + ":" + keptInner.join("."));
            return;
          }
          if (!keptInner.length) return;
        }
      }
      out.push(idx);
    });
    return out;
  };
  const sheet = [...document.styleSheets].find(s => s.href && s.href.includes("/app.bundle.css"));
  if (!sheet) return { error: "bundle stylesheet not loaded" };
  const keep = [];
  const walk = (rules, path) => {
    [...rules].forEach((r, i) => {
      const p = path.concat(i);
      if (r.type === CSSRule.STYLE_RULE) { const mp = matchParts(r.selectorText); if (mp.length) keep.push(p.join(".") + "|" + mp.join(",")); }
      else if (r.cssRules) walk(r.cssRules, p);
    });
  };
  walk(sheet.cssRules, []);
  return { keep };
})()
"""

SERIALIZE_JS = r"""
(keepList) => {
  const keep = new Map();
  for (const entry of keepList) {
    const [path, idx] = entry.split("|");
    const set = keep.get(path) || new Map();
    (idx ? idx.split(",") : []).forEach(tok => {
      const [i, inner] = tok.split(":");
      const prev = set.get(Number(i));
      if (inner === undefined) set.set(Number(i), null); // whole part
      else if (prev !== null) {
        const merged = prev || new Set();
        inner.split(".").forEach(j => merged.add(Number(j)));
        set.set(Number(i), merged);
      }
    });
    keep.set(path, set);
  }
  const splitSel = s => { const out = []; let depth = 0, cur = ""; for (const ch of s) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(x => x.trim()).filter(Boolean); };
  const sheet = [...document.styleSheets].find(s => s.href && s.href.includes("/app.bundle.css"));
  const used = new Set();
  const out = [];
  const ser = (rules, path) => {
    const parts = [];
    [...rules].forEach((r, i) => {
      const p = path.concat(i), key = p.join(".");
      if (r.type === CSSRule.STYLE_RULE) {
        if (keep.has(key)) {
          const idx = keep.get(key);
          const sels = splitSel(r.selectorText);
          const sel = sels.map((part, j) => [part, idx.get(j)]).filter((_, j) => idx.has(j)).map(([part, inner]) => {
            if (!inner) return part;
            const m = part.match(/^(.*?):(is|where)\((.*)\)(.*)$/s);
            if (!m) return part;
            const kept = splitSel(m[3]).filter((_, k) => inner.has(k));
            return kept.length ? m[1] + ":" + m[2] + "(" + kept.join(",") + ")" + m[4] : part;
          }).join(",");
          parts.push(sel + "{" + r.style.cssText + "}");
          const m = r.style.animationName || r.style.animation; if (m) m.split(/[\s,]+/).forEach(n => used.add(n));
        }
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

# ---------------------------------------------------------------------------
# Critical-CSS declaration dedupe.
#
# The five bundle sources layer redesigns over each other, so the extracted
# critical CSS contains many declarations that never win: a later rule with
# the identical selector in the identical media context redeclares the same
# property. Dropping the earlier declaration cannot change rendering (same
# specificity, later wins) — with two guards:
#   * !important anywhere in the group: keep everything (order vs importance
#     is not a plain last-wins).
#   * the winning value uses a newer feature (color-mix, dvh, var(), env(),
#     oklch...) that the earlier value does not: the earlier declaration is a
#     fallback for browsers that drop the newer value, so keep it.
# Shorthand/longhand interactions are untouched: only exact property names
# are deduped, so e.g. an earlier `background` overridden by a later
# `background-color` stays (and vice versa).
# ---------------------------------------------------------------------------

_MODERN_VALUE = re.compile(r"color-mix\(|oklch\(|oklab\(|\blab\(|\blch\(|dvh|svh|lvh|dvw|svw|lvw|var\(|env\(|:has\(")


def _split_decls(body: str) -> list[str]:
    out, depth, cur, i = [], 0, "", 0
    while i < len(body):
        c = body[i]
        if c in "\"'":
            j = i + 1
            while j < len(body) and body[j] != c:
                j += 2 if body[j] == "\\" else 1
            cur += body[i:j + 1]; i = j + 1; continue
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
        if c == ";" and depth == 0:
            out.append(cur); cur = ""
        else:
            cur += c
        i += 1
    if cur.strip():
        out.append(cur)
    return [d.strip() for d in out if d.strip()]

def dedupe_declarations(css: str) -> str:
    items: list[list] = []  # [media_tuple, selector, [decl, ...]]

    def walk(text: str, media: tuple) -> list:
        out = []
        for prelude, body in _parse_rules(_strip_comments(text)):
            if body is None:
                out.append(("raw", prelude))
                continue
            low = prelude.lower()
            if low.startswith(("@media", "@supports", "@layer", "@container", "@scope")):
                out.append(("group", prelude, walk(body, media + (prelude,))))
            elif low.startswith("@"):
                out.append(("raw", prelude + "{" + body + "}"))
            else:
                decls = _split_decls(body)
                items.append([media, prelude, decls])
                out.append(("rule", len(items) - 1))
        return out

    tree = walk(css, ())
    # Transitions are not first-paint critical (the bundle lands right after
    # FCP); dropping them saves ~1.7KB. Animations stay: entrance/reveal
    # animations must not restart when the bundle applies.
    for _media, _sel, decls in items:
        decls[:] = [d for d in decls if not d.startswith(("transition:", "transition-property:",
                    "transition-duration:", "transition-timing-function:", "transition-delay:"))]
    from collections import defaultdict
    groups: dict = defaultdict(list)
    for i, (media, sel, _decls) in enumerate(items):
        groups[(media, sel)].append(i)
    for idxs in groups.values():
        if len(idxs) < 2:
            continue
        by_prop: dict = defaultdict(list)
        for i in idxs:
            for decl in items[i][2]:
                if ":" in decl:
                    by_prop[decl.split(":", 1)[0].strip()].append((i, decl))
        for occ in by_prop.values():
            if len(occ) < 2:
                continue
            if any("!important" in decl for _i, decl in occ):
                continue
            winner = occ[-1][1]
            for i, decl in occ[:-1]:
                if _MODERN_VALUE.search(winner) and not _MODERN_VALUE.search(decl):
                    continue  # earlier value is the fallback; keep it
                items[i][2].remove(decl)

    def render(nodes: list) -> str:
        parts = []
        for node in nodes:
            if node[0] == "raw":
                parts.append(node[1])
            elif node[0] == "group":
                inner = render(node[2])
                if inner:
                    parts.append(node[1] + "{" + inner + "}")
            else:
                _media, sel, decls = items[node[1]]
                if decls:
                    parts.append(sel + "{" + ";".join(decls) + "}")
        return "".join(parts)

    return render(tree)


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
                                          has_touch=mobile, user_agent=MOBILE_UA if mobile else None, service_workers="block", bypass_csp=True)
                def route(r):
                    u = r.request.url
                    if not u.startswith(base): return r.abort()
                    # Release v1: ui-part2.css is deferred with the bundle, so its first-screen rules
                    # (the full-bleed sky, the calm search, the cards) must be in the critical CSS too,
                    # or the first paint shows an older layout that then jumps.
                    if "/app.bundle.css" in u and os.environ.get("CRIT_WITH_PART2", "1") == "1":
                        body = (ROOT / BUNDLE).read_text(encoding="utf-8") + "\n" + (ROOT / "ui-part2.css").read_text(encoding="utf-8")
                        return r.fulfill(status=200, content_type="text/css", body=body)
                    return r.continue_()
                ctx.route("**/*", route)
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
    block_css = minify_css(dedupe_declarations(css), aggressive=True)
    block_css = "\n".join(line.rstrip() for line in block_css.split("\n"))
    return f'<style id="sakina-critical">/* critical css for {BUNDLE}@{h} */\n{block_css}</style>'


def main() -> int:
    bundle_path = ROOT / BUNDLE
    want = bundle_text()
    seo_path = ROOT / SEO_BUNDLE
    seo_want = seo_bundle_text()
    index = ROOT / "index.html"
    en_radio_path = ROOT / EN_RADIO
    en_radio_want = en_radio_text()
    part2_path = ROOT / SEO_PART2
    part2_want = seo_part2_text()
    home2_path = ROOT / HOME_PART2
    home2_want = home_part2_text()
    scenery_path = ROOT / SCENERY_PAGE
    scenery_want = scenery_page_text()
    if "--check" in sys.argv:
        problems = []
        if scenery_want and (not scenery_path.exists() or scenery_path.read_text(encoding="utf-8") != scenery_want):
            problems.append(f"{SCENERY_PAGE} is out of date with scenery.css")
        if not home2_path.exists() or home2_path.read_text(encoding="utf-8") != home2_want:
            problems.append(f"{HOME_PART2} is out of date with ui-part2.css")
        if not part2_path.exists() or part2_path.read_text(encoding="utf-8") != part2_want:
            problems.append(f"{SEO_PART2} is out of date with ui-part2.css or the sub-page DOM corpus")
        if not en_radio_path.exists() or en_radio_path.read_text(encoding="utf-8") != en_radio_want:
            problems.append(f"{EN_RADIO} is out of date with {', '.join(SOURCES)} or the {EN_RADIO_PAGE} radio")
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
        if m:
            size = len(m.group(0).encode("utf-8"))
            if size > CRITICAL_BUDGET_BYTES:
                problems.append(f"index.html critical CSS is {size} bytes, over the "
                                f"{CRITICAL_BUDGET_BYTES}-byte budget (CRITICAL_BUDGET_BYTES)")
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
    if scenery_want and (not scenery_path.exists() or scenery_path.read_text(encoding="utf-8") != scenery_want):
        scenery_path.write_text(scenery_want, encoding="utf-8")
        print(f"{SCENERY_PAGE} rebuilt ({len(scenery_want.encode('utf-8'))} bytes).")
    if not home2_path.exists() or home2_path.read_text(encoding="utf-8") != home2_want:
        home2_path.write_text(home2_want, encoding="utf-8")
        print(f"{HOME_PART2} rebuilt ({len(home2_want.encode('utf-8'))} bytes).")
    if not part2_path.exists() or part2_path.read_text(encoding="utf-8") != part2_want:
        part2_path.write_text(part2_want, encoding="utf-8")
        print(f"{SEO_PART2} rebuilt ({len(part2_want.encode('utf-8'))} bytes).")
    if not en_radio_path.exists() or en_radio_path.read_text(encoding="utf-8") != en_radio_want:
        en_radio_path.write_text(en_radio_want, encoding="utf-8")
        print(f"{EN_RADIO} rebuilt ({len(en_radio_want.encode('utf-8'))} bytes).")
    if "--critical" in sys.argv:
        css = extract_critical()
        text = index.read_text(encoding="utf-8")
        block = critical_block(css)
        if not CRIT_RE.search(text):
            print("index.html has no critical block to replace")
            return 1
        index.write_text(CRIT_RE.sub(lambda m: block, text, count=1), encoding="utf-8")
        print(f"critical CSS: {len(block.encode('utf-8'))} bytes inlined into index.html (budget {CRITICAL_BUDGET_BYTES})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
