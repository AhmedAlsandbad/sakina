#!/usr/bin/env python3
"""Static SEO QA for sakinaquran.net.

Uses Python stdlib only. Exits non-zero on SEO regressions that can affect
crawlability, structured data, indexation, analytics coverage, internal discovery,
or media performance.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "https://sakinaquran.net"
SKIP_DIRS = {".git", ".github", "scripts"}
# Utility/preview pages intentionally excluded from search. They must stay
# noindex, stay out of sitemap.xml, and canonicalise to an indexable page.
# /sakina-v2.html is the isolated noindex design preview (Dec 27): it mirrors
# the homepage title/canonical on purpose, so duplicate-title/canonical and
# sitemap/orphan checks must not treat it as an indexable page.
# /widgets/embed/* are iframe endpoints for other sites (Dec 31): noindex,
# out of the sitemap, canonicalising to the /widgets/ landing page.
NOINDEX_OK = {"/404.html", "/offline.html",
              "/widgets/embed/ayah/index.html", "/widgets/embed/radio/index.html", "/widgets/embed/prayer/index.html"}
# Adhkar pages held for a scholar's review (row 148, Dec 30): noindex, out of the
# sitemap and the search index until released; same rules as the utility pages.
try:
    NOINDEX_OK |= {f"/{p['path']}/index.html" for p in json.loads(
        (ROOT / "scripts" / "data" / "pages.json").read_text(encoding="utf-8"))["pages"] if p.get("held")}
except (OSError, ValueError, KeyError):
    pass
HREFLANG_RE = re.compile(
    r'<link\s+[^>]*rel=["\']alternate["\'][^>]*hreflang=["\']([^"\']+)["\'][^>]*href=["\']([^"\']+)["\']'
    r'|<link\s+[^>]*href=["\']([^"\']+)["\'][^>]*hreflang=["\']([^"\']+)["\']', re.I | re.S)
VERIFICATION_FILE_RE = re.compile(r"^(google[a-z0-9_-]+\.html|BingSiteAuth\.xml)$", re.I)

TITLE_RE = re.compile(r"<title>(.*?)</title>", re.I | re.S)
DESC_RE = re.compile(r'<meta\s+[^>]*name=["\']description["\'][^>]*content=["\']([^"\']*)["\']|<meta\s+[^>]*content=["\']([^"\']*)["\'][^>]*name=["\']description["\']', re.I | re.S)
CANON_RE = re.compile(r'<link\s+[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']+)["\']|<link\s+[^>]*href=["\']([^"\']+)["\'][^>]*rel=["\']canonical["\']', re.I | re.S)
ROBOTS_RE = re.compile(r'<meta\s+[^>]*name=["\']robots["\'][^>]*content=["\']([^"\']*)["\']|<meta\s+[^>]*content=["\']([^"\']*)["\'][^>]*name=["\']robots["\']', re.I | re.S)
OG_URL_RE = re.compile(r'<meta\s+[^>]*property=["\']og:url["\'][^>]*content=["\']([^"\']+)["\']|<meta\s+[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:url["\']', re.I | re.S)
H1_RE = re.compile(r"<h1\b", re.I)
OG_TYPE_RE = re.compile(r'<meta\s+[^>]*property=["\']og:type["\'][^>]*content=["\']([^"\']+)["\']|<meta\s+[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:type["\']', re.I | re.S)
OG_TITLE_RE = re.compile(r'<meta\s+[^>]*property=["\']og:title["\'][^>]*content=["\']([^"\']+)["\']|<meta\s+[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:title["\']', re.I | re.S)
OG_IMAGE_RE = re.compile(r'<meta\s+[^>]*property=["\']og:image["\'][^>]*content=["\']([^"\']+)["\']|<meta\s+[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:image["\']', re.I | re.S)
TWITTER_CARD_RE = re.compile(r'<meta\s+[^>]*name=["\']twitter:card["\']', re.I)
FOREIGN_HOST_RE = re.compile(r'ahmedalsandbad\.github\.io|http://sakinaquran\.net', re.I)
HREF_RE = re.compile(r'<a\s+[^>]*href=["\']([^"\']+)["\']', re.I)
HTML_TAG_RE = re.compile(r"<html\b([^>]*)>", re.I | re.S)
LD_JSON_RE = re.compile(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', re.I | re.S)
AUDIO_TAG_RE = re.compile(r"<audio\b[^>]*>", re.I | re.S)
ANALYTICS_RE = re.compile(r'<script\b[^>]*src=["\']/analytics\.js\?v=[0-9A-Za-z]+["\'][^>]*>', re.I | re.S)


def first_group(match):
    if not match:
        return None
    return next((g.strip() for g in match.groups() if g is not None), None)


def attr_value(tag: str, name: str) -> str | None:
    m = re.search(rf'\b{re.escape(name)}\s*=\s*["\']([^"\']*)["\']', tag, re.I | re.S)
    return m.group(1).strip() if m else None


def page_url(path: Path) -> str:
    rel = path.relative_to(ROOT).as_posix()
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel


def internal_candidate(href: str, source: Path) -> Path | None:
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
        return None
    parsed = urlparse(href)
    if parsed.scheme in {"http", "https"}:
        if parsed.netloc not in {"sakinaquran.net", "www.sakinaquran.net"}:
            return None
        p = parsed.path
    else:
        p = parsed.path
    if not p:
        return None
    if p.startswith("/"):
        candidate = ROOT / p.lstrip("/")
    else:
        candidate = source.parent / p
    try:
        candidate = candidate.resolve()
        candidate.relative_to(ROOT.resolve())
    except ValueError:
        return None
    if candidate.is_dir():
        candidate = candidate / "index.html"
    elif not candidate.suffix:
        candidate = candidate / "index.html"
    return candidate


def internal_target_exists(href: str, source: Path) -> bool:
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
        return True
    parsed = urlparse(href)
    if parsed.scheme in {"http", "https"} and parsed.netloc not in {"sakinaquran.net", "www.sakinaquran.net"}:
        return True
    candidate = internal_candidate(href, source)
    if candidate is None:
        return True
    return candidate.exists()


def linked_page_url(href: str, source: Path) -> str | None:
    candidate = internal_candidate(href, source)
    if candidate is None or not candidate.exists() or candidate.suffix.lower() != ".html":
        return None
    try:
        return page_url(candidate)
    except ValueError:
        return None


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    # Generated pages must match their structured data (scripts/data/).
    import subprocess
    gen = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "generate_pages.py"), "--check"],
        capture_output=True, text=True)
    print(gen.stdout.strip())
    if gen.returncode != 0:
        errors.append("generated pages differ from scripts/data/ "
                      "(run python3 scripts/generate_pages.py)")
    titles: dict[str, str] = {}
    canonicals: dict[str, str] = {}
    hreflangs: dict[str, dict[str, str]] = {}
    indexable_urls: set[str] = set()
    linked_urls: set[str] = set()
    inbound_sources: dict[str, set[str]] = {}
    analytics_pages = 0

    pages = []
    for p in ROOT.rglob("*.html"):
        rel_parts = set(p.relative_to(ROOT).parts)
        if rel_parts & SKIP_DIRS:
            continue
        if p.parent == ROOT and VERIFICATION_FILE_RE.match(p.name):
            continue
        # Retired URLs kept as noindex redirect stubs (meta refresh + canonical to the new page).
        stub = p.read_text(encoding="utf-8", errors="replace")
        if 'http-equiv="refresh"' in stub and "noindex" in stub:
            if ("/" + p.relative_to(ROOT).as_posix()).replace("index.html", "") in (ROOT / "sitemap.xml").read_text(encoding="utf-8"):
                print(f"ERROR: redirect stub {p} is still listed in sitemap.xml"); raise SystemExit(1)
            continue
        pages.append(p)

    for path in sorted(pages):
        rel = "/" + path.relative_to(ROOT).as_posix()
        html = path.read_text(encoding="utf-8", errors="replace")
        expected = page_url(path)
        title_match = TITLE_RE.search(html)
        title = title_match.group(1).strip() if title_match else ""
        desc = first_group(DESC_RE.search(html))
        canonical = first_group(CANON_RE.search(html))
        og_url = first_group(OG_URL_RE.search(html))
        robots = (first_group(ROBOTS_RE.search(html)) or "").lower()
        h1_count = len(H1_RE.findall(html))
        noindex = "noindex" in robots

        html_tag = HTML_TAG_RE.search(html)
        if not html_tag:
            errors.append(f"{rel}: missing <html> element")
        else:
            attrs = html_tag.group(1)
            lang = attr_value(attrs, "lang")
            direction = attr_value(attrs, "dir")
            # Arabic is the default; English pages live under /en/ (LTR).
            want_lang, want_dir = ("en", "ltr") if rel.startswith("/en/") else ("ar", "rtl")
            if lang != want_lang:
                errors.append(f"{rel}: expected html lang=\"{want_lang}\", found {lang!r}")
            if direction != want_dir:
                errors.append(f"{rel}: expected html dir=\"{want_dir}\", found {direction!r}")

        if 'media="print" onload' in html:
            errors.append(f"{rel}: deferred stylesheet (media=print onload) breaks first-paint design; CSS must block")
        if FOREIGN_HOST_RE.search(html):
            errors.append(f"{rel}: references github.io or plain-http sakinaquran.net (splits indexing signals)")
        if not title:
            errors.append(f"{rel}: missing <title>")
        elif len(title) > 60 and rel not in NOINDEX_OK:
            warnings.append(f"{rel}: title is long ({len(title)} chars; Google shows about 60)")
        if title and rel not in NOINDEX_OK:
            if title in titles:
                errors.append(f"{rel}: duplicate title with {titles[title]}: {title}")
            else:
                titles[title] = rel

        if rel not in NOINDEX_OK:
            if not desc:
                errors.append(f"{rel}: missing meta description")
            elif len(desc) > 160:
                warnings.append(f"{rel}: description is long ({len(desc)} chars)")
            og_image = first_group(OG_IMAGE_RE.search(html))
            if not og_image or not og_image.startswith(DOMAIN + "/"):
                errors.append(f"{rel}: missing absolute og:image on {DOMAIN}")
            if not TWITTER_CARD_RE.search(html):
                errors.append(f"{rel}: missing twitter:card")

            if not canonical:
                errors.append(f"{rel}: missing canonical")
            else:
                if not canonical.startswith(DOMAIN):
                    errors.append(f"{rel}: canonical is outside primary domain: {canonical}")
                else:
                    cpath = urlparse(canonical).path
                    if cpath != expected:
                        errors.append(f"{rel}: canonical path {cpath} does not match expected {expected}")
                if canonical in canonicals:
                    errors.append(f"{rel}: duplicate canonical with {canonicals[canonical]}: {canonical}")
                else:
                    canonicals[canonical] = rel

            if not first_group(OG_TYPE_RE.search(html)):
                errors.append(f"{rel}: missing og:type")
            if not first_group(OG_TITLE_RE.search(html)):
                errors.append(f"{rel}: missing og:title")
            if og_url and canonical and og_url != canonical:
                errors.append(f"{rel}: og:url does not match canonical ({og_url} != {canonical})")
            elif not og_url:
                errors.append(f"{rel}: missing og:url")

            if noindex:
                errors.append(f"{rel}: unexpectedly noindex")
            if h1_count != 1:
                errors.append(f"{rel}: expected exactly 1 H1, found {h1_count}")

            if not ANALYTICS_RE.search(html):
                errors.append(f"{rel}: missing versioned /analytics.js GA4 loader")
            else:
                analytics_pages += 1

            indexable_urls.add(expected)
            alts: dict[str, str] = {}
            for m in HREFLANG_RE.finditer(html):
                lang = m.group(1) or m.group(4)
                href = m.group(2) or m.group(3)
                if lang in alts:
                    errors.append(f"{rel}: duplicate hreflang=\"{lang}\"")
                alts[lang] = href
            hreflangs[expected] = alts
        else:
            if not noindex:
                errors.append(f"{rel}: utility/preview page must stay noindex")
            if canonical and not canonical.startswith(DOMAIN + "/") and canonical != DOMAIN + "/":
                errors.append(f"{rel}: noindex page canonical is outside primary domain: {canonical}")

        for i, payload in enumerate(LD_JSON_RE.findall(html), start=1):
            payload = payload.strip()
            if not payload:
                errors.append(f"{rel}: empty JSON-LD block #{i}")
                continue
            try:
                json.loads(payload)
            except json.JSONDecodeError as e:
                errors.append(f"{rel}: invalid JSON-LD block #{i}: {e.msg} at line {e.lineno} col {e.colno}")

        for audio in AUDIO_TAG_RE.findall(html):
            preload = attr_value(audio, "preload")
            if preload != "none":
                errors.append(f"{rel}: audio must use preload=\"none\" for performance (found {preload!r})")

        for href in HREF_RE.findall(html):
            if not internal_target_exists(href, path):
                errors.append(f"{rel}: broken internal link -> {href}")
            # Canonical-variant guard (GSC "alternate page with proper
            # canonical", Jan 1): internal page links must use the canonical
            # trailing-slash URL on the apex domain. Linking /index.html,
            # www, or a slash-less variant manufactures duplicate URLs that
            # Google then has to fold into the canonical.
            _p = urlparse(href)
            if _p.netloc == "www.sakinaquran.net":
                errors.append(f"{rel}: internal link uses www variant -> {href}")
            if _p.netloc in ("", "sakinaquran.net", "www.sakinaquran.net") and _p.path:
                if _p.path.endswith("/index.html") or _p.path == "/index.html":
                    errors.append(f"{rel}: internal link uses index.html variant -> {href}")
                elif (not _p.path.endswith("/")
                      and "." not in _p.path.rsplit("/", 1)[-1]
                      and linked_page_url(href, path)):
                    errors.append(f"{rel}: internal page link missing trailing slash -> {href}")
            target_url = linked_page_url(href, path)
            if target_url and target_url != expected:
                linked_urls.add(target_url)
                inbound_sources.setdefault(target_url, set()).add(expected)

    sitemap_path = ROOT / "sitemap.xml"
    if not sitemap_path.exists():
        errors.append("/sitemap.xml: missing")
        sitemap_urls = set()
        sitemap_alts = {}
    else:
        try:
            tree = ET.parse(sitemap_path)
            ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            for node in tree.findall(".//s:loc", ns):
                loc = (node.text or "").strip()
                if (not loc.startswith(DOMAIN + "/") or "?" in loc
                        or loc.endswith("/index.html") or not loc.endswith("/")):
                    errors.append(f"sitemap.xml: non-canonical loc {loc}")
            sitemap_urls = {
                (node.text or "").strip().replace(DOMAIN, "", 1) or "/"
                for node in tree.findall(".//s:loc", ns)
                if (node.text or "").strip().startswith(DOMAIN)
            }
            xns = {"s": ns["s"], "x": "http://www.w3.org/1999/xhtml"}
            sitemap_alts: dict[str, dict[str, str]] = {}
            for url_node in tree.findall(".//s:url", xns):
                loc = (url_node.findtext("s:loc", default="", namespaces=xns) or "").strip()
                path = loc.replace(DOMAIN, "", 1) or "/"
                sitemap_alts[path] = {
                    link.get("hreflang"): link.get("href")
                    for link in url_node.findall("x:link", xns)
                }
        except ET.ParseError as e:
            errors.append(f"/sitemap.xml: invalid XML: {e}")
            sitemap_urls = set()
            sitemap_alts = {}

    missing = sorted(indexable_urls - sitemap_urls)
    extra = sorted(sitemap_urls - indexable_urls)
    for u in missing:
        errors.append(f"sitemap.xml missing indexable page: {u}")
    for u in extra:
        warnings.append(f"sitemap.xml contains URL without matching HTML page: {u}")

    for u in sorted({x.removesuffix("index.html") for x in NOINDEX_OK} & sitemap_urls):
        errors.append(f"sitemap.xml must not list a page held for review: {u}")
    for u in sorted(NOINDEX_OK & sitemap_urls):
        errors.append(f"sitemap.xml must not list noindex utility/preview page: {u}")

    # Internal search index must cover every Arabic adhkar/prayer page in the
    # sitemap (Dec 29 audit: 10 adhkar pages missing, search could not find
    # published content). Regenerate with scripts/build_site_index.py.
    try:
        import json as _json
        _idx = {e.get("u") for e in _json.loads((ROOT / "site-index.json").read_text(encoding="utf-8"))}
        for u in sorted(sitemap_urls):
            if (u.startswith("/adhkar/") or u.startswith("/prayer-times/")) and u.count("/") == 3 and u not in _idx:
                errors.append(f"site-index.json missing searchable page: {u} (run scripts/build_site_index.py)")
    except Exception as e:
        errors.append(f"site-index.json unreadable: {e}")

    # Hreflang: every indexable page declares ar + en + x-default (= ar),
    # self-references its own locale, its twin reciprocates, and the sitemap
    # alternates agree with the in-page tags. A one-way hreflang is ignored
    # by Google, silently losing the EN variant.
    for url in sorted(indexable_urls):
        alts = hreflangs.get(url, {})
        # Paired pages: ar + en + x-default. Arabic-only pages (no EN twin
        # yet): ar + x-default self-declaration, no en tag.
        if set(alts) not in ({"ar", "en", "x-default"}, {"ar", "x-default"}):
            errors.append(f"{url}: hreflang set {sorted(alts)} is not ar+en+x-default or ar+x-default")
            continue
        if url.startswith("/en/") and "en" not in alts:
            errors.append(f"{url}: English page must declare hreflang en")
            continue
        self_lang = "en" if url.startswith("/en/") else "ar"
        if alts[self_lang] != DOMAIN + url:
            errors.append(f"{url}: hreflang {self_lang} does not self-reference ({alts[self_lang]})")
        if alts["x-default"] != alts["ar"]:
            errors.append(f"{url}: hreflang x-default must equal the ar URL")
        if "en" in alts:
            twin = alts["en" if self_lang == "ar" else "ar"].replace(DOMAIN, "", 1) or "/"
            twin_alts = hreflangs.get(twin)
            if twin_alts is None:
                errors.append(f"{url}: hreflang twin {twin} is not an indexable page")
            elif twin_alts.get("ar") != alts["ar"] or twin_alts.get("en") != alts["en"]:
                errors.append(f"{url}: hreflang not reciprocal with {twin}")
        if sitemap_alts.get(url) != alts:
            errors.append(f"{url}: sitemap hreflang alternates differ from in-page hreflang")

    # llms.txt is the canonical fact sheet for AI assistants: every internal
    # URL it cites must resolve to a real file.
    llms_path = ROOT / "llms.txt"
    if not llms_path.exists():
        errors.append("/llms.txt: missing")
    else:
        # row 93: its counts and per-city facts come from the site (scripts/build_llms.py)
        try:
            sys.path.insert(0, str(ROOT / "scripts"))
            import build_llms
            if build_llms.build(llms_path.read_text(encoding="utf-8")) != llms_path.read_text(encoding="utf-8"):
                errors.append("/llms.txt: counts or city facts out of date; run python3 scripts/build_llms.py")
        except SystemExit as e:
            errors.append(f"/llms.txt: {e}")
        for link in sorted(set(re.findall(
                r"https://sakinaquran\.net(/[^\s\)\]]*)",
                llms_path.read_text(encoding="utf-8", errors="replace")))):
            path = link.split("#")[0].split("?")[0]
            target = ROOT / path.lstrip("/")
            if path.endswith("/"):
                target = target / "index.html"
            if not target.exists():
                errors.append(f"/llms.txt: dead internal link {DOMAIN}{link}")

    orphaned = sorted((indexable_urls - {"/"}) - linked_urls)
    for u in orphaned:
        errors.append(f"orphan indexable page: {u} has no inbound HTML link from another page")
    # Weak-inbound guard (Jan 2 full crawl): a page linked only from its hub
    # and language twin (2 sources) is effectively buried. New adhkar
    # categories shipped that way twice; fail so the ring/related maps grow.
    for u in sorted(indexable_urls - {"/"}):
        n = len(inbound_sources.get(u, ()))
        if 0 < n < 3:
            errors.append(f"weak inbound links: {u} linked from only {n} page(s)")

    robots_path = ROOT / "robots.txt"
    if not robots_path.exists():
        errors.append("/robots.txt: missing")
    else:
        robots_txt = robots_path.read_text(encoding="utf-8", errors="replace")
        if "Sitemap: https://sakinaquran.net/sitemap.xml" not in robots_txt:
            errors.append("/robots.txt: sitemap directive missing or incorrect")
        if re.search(r"(?im)^\s*Disallow:\s*/\s*$", robots_txt):
            errors.append("/robots.txt: entire site is disallowed")

    print(f"Checked {len(pages)} HTML pages")
    print(f"Indexable pages: {len(indexable_urls)}; linked internally: {len(linked_urls & indexable_urls)}")
    print(f"GA4 loader coverage: {analytics_pages}/{len(indexable_urls)} indexable pages")
    for w in warnings:
        print(f"WARNING: {w}")
    for e in errors:
        print(f"ERROR: {e}")

    if errors:
        print(f"SEO QA failed: {len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"SEO QA passed: {len(warnings)} warning(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
