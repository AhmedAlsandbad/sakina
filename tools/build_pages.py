#!/usr/bin/env python3
"""Wrap every content page (all *.html except the app's index.html) in the Sakina site shell.

Keeps each page's own <head> SEO tags, JSON-LD, headings, text and links. Adds the shared
header, breadcrumbs (+ BreadcrumbList schema), styled players, an open-in-app card and the
shared footer copied from index.html. Safe to re-run: pages already wrapped are rebuilt from
their original content.

Usage:  python3 tools/build_pages.py --out /tmp/pages   (dry run: write rebuilt pages elsewhere and diff)
        python3 tools/build_pages.py --force             (rewrite the live pages in place)

The shared <head> template matches the live pages (non-blocking fonts, app-feel.css, static
ui-refresh.css link, ?v= values taken from scripts/version_assets.py so they always equal the
content hashes / pinned icon versions).

WARNING (Dec 2026): the published pages have since been edited by hand, so a rebuild is NOT
byte-identical. A --out dry run against the live tree differs on all 114 pages in these ways:
  - BeautifulSoup re-serialises page-owned tags (attribute order, `/>`, hidden="").
  - It adds a separate BreadcrumbList (#crumbs-ld) although pages now carry it inside their
    @graph -> scripts/schema_qa.py fails on the duplicate.
  - The footer/bottom nav are copied from index.html, which has app-only controls (appearance
    options, hidden /sources/ link, #hash nav) that the live subpages do not have.
  - Page-specific head assets (e.g. /reciters/directory.css + directory.js) are dropped.
  - Pages without the Amiri link / with a different viewport string get the template's version.
So edit pages directly, run python3 scripts/version_assets.py, then the QA scripts. Use --force
only after fixing the differences above.
"""
import json, re, sys
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://sakinaquran.net"
sys.path.insert(0, str(ROOT / "scripts"))
import version_assets  # noqa: E402  (?v= values come from content hashes / pinned icon versions)

def V(path: str) -> str:
    """Current ?v= for an asset, exactly as scripts/version_assets.py would write it."""
    f = ROOT / path.lstrip("/")
    if f.suffix in version_assets.HASHED_EXT: return version_assets.sha8(f.read_bytes())
    return version_assets.load_pins()[path]["v"]

SECTION = {
    "quran": "القرآن الكريم", "reciters": "القرّاء", "surahs": "السور", "radio": "الإذاعات",
    "adhkar": "الأذكار", "prayer-times": "مواقيت الصلاة", "ruqyah": "الرقية الشرعية",
    "about": "عن سكينة", "privacy": "سياسة الخصوصية", "editorial-policy": "سياسة المحتوى", "sitemap": "دليل الموقع",
}
APP_LINK = {  # section -> (hash in the app, call-to-action text)
    "quran": ("#quran", "المصحف كامل بأكثر من ٢٠٠ قارئ، مع تشغيل متواصل ومؤقت نوم"),
    "reciters": ("#quran", "كل سور المصحف بصوت القارئ، مع تشغيل متواصل ومؤقت نوم"),
    "surahs": ("#quran", "اختر أي قارئ واستمع للسورة مع تشغيل متواصل ومؤقت نوم"),
    "radio": ("#radio", "كل الإذاعات في مكان واحد، مع مؤقت نوم وتحكم من شاشة القفل"),
    "ruqyah": ("#ruqyah", "الرقية كاملة مع التكرار وتكرار المعوذات ثلاثًا"),
    "adhkar": ("#adhkar", "عدّاد لكل ذكر يحفظ تقدمك طوال اليوم"),
    "prayer-times": ("#prayer", "عدّ تنازلي للصلاة القادمة في مدينتك"),
}

index_html = (ROOT / "index.html").read_text(encoding="utf-8")
FOOTER = re.search(r"<footer>.*?</footer>", index_html, re.S).group(0)
BOTTOM_NAV = re.search(r'<nav class="tabs-bottom".*?</nav>', index_html, re.S).group(0).replace('href="#', 'href="/#')

HEADER = f'''<header class="top"><div class="wrap">
  <a class="logo" href="/" aria-label="سكينة قرآن، الصفحة الرئيسية"><span>سكينة</span><img src="/icon.svg?v={V('/icon.svg')}" alt="" width="36" height="36"></a>
  <nav class="tabs-top" aria-label="الأقسام">
    <a href="/radio/">الإذاعات</a><a href="/quran/">المصحف</a><a href="/reciters/">القرّاء</a><a href="/surahs/">السور</a><a href="/ruqyah/">الرقية</a><a href="/adhkar/">الأذكار</a><a href="/prayer-times/">الصلاة</a>
  </nav>
  <div class="hd">
    <a class="chip primary" href="/#radio" style="text-decoration:none">افتح سكينة</a>
    <button class="icon-btn" id="themeBtn" aria-label="تبديل الوضع الليلي والنهاري"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg></button>
  </div>
</div></header>'''

HEAD_ADD = f'''<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5efe0">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#071512">
<link rel="icon" href="/favicon.ico?v={V('/favicon.ico')}" sizes="48x48">
<link rel="icon" href="/favicon.svg?v={V('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v={V('/apple-touch-icon.png')}">
<link rel="manifest" href="/manifest.webmanifest">
{{preconnect}}<link rel="preload" href="/fonts/readex-pro-400-arabic.woff2?v={V('/fonts/readex-pro-400-arabic.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/aref-ruqaa-700-arabic-subset.woff2?v={V('/fonts/aref-ruqaa-700-arabic-subset.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/fonts.css?v={V('/fonts.css')}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="/fonts.css?v={V('/fonts.css')}"></noscript>
{{quran_font}}<link rel="stylesheet" href="/styles.css?v={V('/styles.css')}">
<link rel="stylesheet" href="/seo.css?v={V('/seo.css')}">
<link rel="stylesheet" href="/app-feel.css?v={V('/app-feel.css')}">
<link rel="stylesheet" href="/ui-refresh.css?v={V('/ui-refresh.css')}" data-sakina-ui-refresh="1">
<script src="/analytics.js?v={V('/analytics.js')}" defer></script>
<script>try{{var t=localStorage.getItem("sakina:theme");if(t)document.documentElement.dataset.theme=JSON.parse(t)}}catch(e){{}}</script>'''
QURAN_FONT = ''  # Amiri Quran is defined in /fonts.css

def url_of(path: Path) -> str:
    rel = path.relative_to(ROOT).as_posix()
    if rel == "404.html": return "/404.html"
    return "/" + rel[: -len("index.html")]

def page_title(href: str) -> str:
    f = ROOT / href.strip("/") / "index.html"
    if not f.exists(): return ""
    d = BeautifulSoup(f.read_text(encoding="utf-8"), "html.parser")
    h1 = d.find("h1")
    return h1.get_text(" ", strip=True) if h1 else ""

def crumb_name(href: str, links: dict, i: int, segs: list) -> str:
    if href in links: return links[href]
    if i == 0: return SECTION.get(segs[0], segs[0])
    # leaf of /reciters/x/<surah>/ -> the surah's own name
    if segs[0] == "reciters" and i == 2 and f"/surahs/{segs[2]}/" in links: return links[f"/surahs/{segs[2]}/"]
    t = page_title(href)
    return t or segs[i]

def build(path: Path):
    html = path.read_text(encoding="utf-8")
    d = BeautifulSoup(html, "html.parser")
    url = url_of(path)
    segs = [s for s in url.strip("/").split("/") if s and s != "404.html"]

    # ---- recover the original content ----
    if d.body and "seo-page" in (d.body.get("class") or []):
        art = d.select_one("article.seo-content")
        head_box = art.select_one(".seo-head")
        if head_box: head_box.unwrap()
        rel = d.select_one("nav.related")
        orig_nav = BeautifulSoup(f"<nav>{''.join(str(a) for a in rel.find_all('a'))}</nav>", "html.parser").nav if rel else None
        content = list(art.contents)
    else:
        main = d.find("main") or d.body
        orig_nav = main.find("nav", recursive=False)
        if orig_nav: orig_nav.extract()
        content = list(main.contents)

    links = {}
    if orig_nav:
        for a in orig_nav.find_all("a"):
            h = a.get("href", "")
            if h.startswith(SITE): h = h[len(SITE):]
            if h.startswith("/"): links[h] = a.get_text(" ", strip=True)

    # ---- head ----
    head = d.head
    for t in head.find_all(["style"]): t.decompose()
    for t in head.find_all("meta", attrs={"name": ["viewport", "theme-color"]}): t.decompose()
    for t in head.find_all("link"):
        if set(t.get("rel") or []) & {"icon", "stylesheet", "preconnect", "manifest", "apple-touch-icon"}: t.decompose()
    for t in head.find_all("script"):
        if t.get("id") == "crumbs-ld" or (t.get("type") != "application/ld+json"): t.decompose()
    for t in head.find_all("meta", attrs={"charset": True}): t.decompose()
    for t in head.find_all("noscript"): t.decompose()  # the template re-adds the font <noscript> fallback

    # ---- breadcrumbs ----
    crumbs = [("سكينة قرآن", "/")]
    for i in range(len(segs)):
        href = "/" + "/".join(segs[: i + 1]) + "/"
        crumbs.append((crumb_name(href, links, i, segs), href))
    if url == "/404.html": crumbs.append(("الصفحة غير موجودة", url))
    crumb_html = '<nav class="crumbs" aria-label="مسار التنقل">' + '<span class="sep" aria-hidden="true">‹</span>'.join(
        (f'<span aria-current="page">{n}</span>' if k == len(crumbs) - 1 else f'<a href="{h}">{n}</a>') for k, (n, h) in enumerate(crumbs)) + "</nav>"
    crumbs_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": k + 1, "name": n, "item": SITE + h} for k, (n, h) in enumerate(crumbs)]}

    # ---- content: wrap h1 + its intro paragraph in a header card ----
    body_html = "".join(str(c) for c in content).strip()
    cd = BeautifulSoup(f"<div>{body_html}</div>", "html.parser").div
    h1 = cd.find("h1", recursive=False)
    if h1:
        box = cd.new_tag("div", attrs={"class": "seo-head"})
        h1.insert_before(box)
        nxt = h1.find_next_sibling()
        box.append(h1.extract())
        if nxt is not None and nxt.name == "p": box.append(nxt.extract())
        fx = cd.find("div", class_="facts", recursive=False)
        if fx is not None and fx.find_previous_sibling() is box: box.append(fx.extract())
    has_quran = bool(cd.select(".quran"))
    article = "".join(str(c) for c in cd.contents)

    sec = segs[0] if segs else ""
    cta = ""
    if sec in APP_LINK:
        h, txt = APP_LINK[sec]
        cta = f'<div class="cta"><div><b>استمع في مشغل سكينة</b><span>{txt}</span></div><a class="chip primary" href="/{h}">افتح سكينة</a></div>'
    related = ""
    if links:
        related = '<nav class="related" aria-label="صفحات ذات صلة"><h2>صفحات ذات صلة</h2><div class="seo-content"><div class="links">' + \
            "".join(f'<a href="{h}">{n}</a>' for h, n in links.items()) + "</div></div></nav>"

    # Connection hints: preconnect only origins this page actually uses —
    # the audio element's host (media fetch, no crossorigin), and the prayer
    # API on city pages (fetch, crossorigin). Never blanket-hint.
    hints = [f'<link rel="preconnect" href="https://{h}">'
             for h in sorted(set(re.findall(r'<audio[^>]*\bsrc="https://([^/"]+)', article)))]
    if sec == "prayer-times" and len(segs) > 1:
        hints.append('<link rel="preconnect" href="https://api.aladhan.com" crossorigin>')
    preconnect = "".join(h + "\n" for h in hints)

    head_inner = "".join(str(c) for c in head.contents if not (isinstance(c, NavigableString) and not c.strip()))
    out = f'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
{head_inner}
<script type="application/ld+json" id="crumbs-ld">{json.dumps(crumbs_ld, ensure_ascii=False)}</script>
{HEAD_ADD.replace("{quran_font}", QURAN_FONT if has_quran else "").replace("{preconnect}", preconnect)}
</head>
<body class="seo-page">
{HEADER}
<main class="wrap seo" id="main">
{crumb_html}
<article class="seo-content">
{article}
</article>
{cta}
{related}
</main>
{FOOTER}
<div class="dock seo-dock">
{BOTTOM_NAV}
</div>
<script src="/seo.js?v={V('/seo.js')}" defer></script>
</body>
</html>
'''
    dest = OUT / path.relative_to(ROOT) if OUT else path
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(out, encoding="utf-8")
    return url

OUT = None

def main():
    global OUT
    if "--out" in sys.argv:  # dry run: write the rebuilt pages under another directory for diffing
        OUT = Path(sys.argv[sys.argv.index("--out") + 1]).resolve()
    if "--force" not in sys.argv and OUT is None:
        sys.exit("build_pages.py is outdated (see the warning at the top). Edit pages directly; rerun with --force only if you know why.")
    pages = sorted(p for p in ROOT.rglob("*.html") if p != ROOT / "index.html" and "tools" not in p.parts and ".git" not in p.parts
                   and not re.fullmatch(r"google[0-9a-f]+\.html", p.name))  # Search Console verification file must stay as-is
    for p in pages: build(p)
    print(f"wrapped {len(pages)} pages")

if __name__ == "__main__":
    main()
