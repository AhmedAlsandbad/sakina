"""English pages for Sakina (/en/...), built from the same structured data.

Imported by generate_pages.py; every English page is a page dict in the
same shape as scripts/data/pages.json entries, plus:
  lang      "en"
  alt       path of the Arabic page it pairs with ("" = the home page)
  body_attrs  extra attributes for <body> (data-reciter for the player)

Content rules:
- Names (surahs, reciters, stations, adhkar, cities) come from
  scripts/data/en.json; facts (verse counts, order, Makki/Madani, audio and
  stream URLs, Mushaf pages, juz) come from registries.json, the Tanzil
  metadata and the Arabic page data, so the two languages never disagree.
- The Quran text and the adhkar are shown in Arabic (lang="ar" dir="rtl");
  nothing religious is machine-translated. English translations are
  Pickthall's Quran (public domain, via Tanzil) on the surah pages and
  OpenDua's Hisn al-Muslim translation/transliteration (CC BY 4.0,
  scripts/data/adhkar-en.json, matched text-by-text to the Arabic) on the
  adhkar pages. Fadl hadith texts stay on the Arabic pages.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
SITE = "https://sakinaquran.net"
LASTMOD = "2026-12-15"
# Pages changed by the English-translation wave carry their own lastmod;
# untouched English pages keep LASTMOD so the sitemap stays truthful.
WAVE_LASTMOD = "2026-12-17"
# Item 7 expansion (2026-12-20): new dua categories and prayer cities.
NEW_LASTMOD = "2026-12-20"
# SEO/UX wave (2026-12-22): titles, robots, prayer prerender, Ramadan twin.
WAVE2_LASTMOD = "2026-12-22"
NEW_ADHKAR = {"opening-dua", "dua-in-sujud", "dua-after-tashahhud", "dua-for-newborn-children",
              "dua-for-marriage", "dua-for-deceased", "dua-breaking-fast", "dua-for-rain-seeking",
              "virtues-of-tasbih", "hajj-umrah-duas", "dua-when-difficult", "kaffarat-al-majlis",
              "dua-for-parents", "dua-for-rizq"}
NEW_CITIES = {"london", "new-york", "toronto", "paris", "istanbul", "kuala-lumpur",
              "rabat", "oran", "khartoum", "gaza", "tanta", "al-ain"}
AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def esc(value) -> str:
    return html.escape(str(value), quote=True)


def ar_num(n) -> str:
    return str(n).translate(AR_DIGITS)


# --------------------------------------------------------------------------
# Shell (header / footer / dock) in English, derived from the Arabic shell so
# icons and structure stay identical.
# --------------------------------------------------------------------------
NAV = [("radio", "Radio", "Live Quran radio"), ("quran", "Quran", "Read and listen to the Quran"),
       ("reciters", "Reciters", None), ("surahs", "Surahs", None),
       ("ruqyah", "Ruqyah", "Ruqyah from the Quran"), ("adhkar", "Adhkar", "Daily adhkar"),
       ("tasbih", "Tasbih", "Digital tasbih counter"), ("prayer-times", "Prayer", "Prayer times"),
       ("ramadan", "Ramadan", "Ramadan: imsakiya and khatma plan")]


def en_header(shell: dict) -> str:
    links = "".join(
        f'<a href="/en/{seg}/"' + (f' aria-label="{esc(label)}"' if label else "") + f">{name}</a>"
        for seg, name, label in NAV)
    return ('<header class="top"><div class="wrap">\n'
            '  <a class="logo" href="/en/" aria-label="Sakina Quran, home"><svg class="logo-wm" viewBox="0 0 1600 1280" width="60" height="48" aria-hidden="true" focusable="false"><use href="/logo-wordmark.svg?v=1#wm" width="1600" height="1280"/></svg></a>\n'
            f'  <nav class="tabs-top" aria-label="Sections">{links}</nav>\n'
            '  <div class="hd">\n'
            '    <a class="chip primary" href="/en/#hero" style="text-decoration:none" lang="en">Open player</a>\n'
            '    <button class="icon-btn sakina-reminder-head" id="remindersBtn" type="button" aria-label="Prayer and adhkar reminder settings" title="Prayer and adhkar reminders"><svg class="ph" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"><path d="M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,139.81,56,104a72,72,0,0,1,144,0c0,35.82,8.3,64.6,14.9,76A8,8,0,0,1,208,192Z" opacity="0.2"/><path d="M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a64,64,0,1,1,128,0c0,36.05,8.28,66.73,16,80Z"/></svg></button><button class="icon-btn ts-btn" id="textSizeBtn" type="button" aria-label="Text size" title="Text size"><svg class="ph" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"><path d="M232,164c0,15.46-14.33,28-32,28s-32-12.54-32-28,14.33-28,32-28S232,148.54,232,164ZM34.82,152h90.36L80,56Z" opacity="0.2"/><path d="M87.24,52.59a8,8,0,0,0-14.48,0l-64,136a8,8,0,1,0,14.48,6.81L39.9,160h80.2l16.66,35.4a8,8,0,1,0,14.48-6.81ZM47.43,144,80,74.79,112.57,144ZM200,96c-12.76,0-22.73,3.47-29.63,10.32a8,8,0,0,0,11.26,11.36c3.8-3.77,10-5.68,18.37-5.68,13.23,0,24,9,24,20v3.22A42.76,42.76,0,0,0,200,128c-22.06,0-40,16.15-40,36s17.94,36,40,36a42.73,42.73,0,0,0,24-7.25,8,8,0,0,0,16-.75V132C240,112.15,222.06,96,200,96Zm0,88c-13.23,0-24-9-24-20s10.77-20,24-20,24,9,24,20S213.23,184,200,184Z"/></svg></button>\n'
            '    <button class="icon-btn" id="themeBtn" aria-label="Switch dark and light mode"><svg viewBox="0 0 24 24" '
            'fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'
            '</svg></button>\n'
            '    <script src="/en-search.js?v={{v:/en-search.js}}" defer></script>\n'
            '  </div>\n'
            '</div></header>\n')


def en_footer(shell: dict) -> str:
    links = [("/en/quran/", "The Holy Quran"), ("/en/reciters/", "Quran reciters"), ("/en/surahs/", "Surahs of the Quran"),
             ("/en/radio/", "Live Quran radio"), ("/en/radio/cairo/", "Holy Quran Radio Cairo"),
             ("/en/radio/sharjah/", "Sharjah Holy Quran Radio"), ("/en/radio/riyadh/", "Saudi Holy Quran Radio"),
             ("/en/ruqyah/", "Ruqyah"), ("/en/adhkar/", "Daily adhkar"),
             ("/en/tasbih/", "Digital tasbih counter"), ("/en/prayer-times/", "Prayer times"),
             ("/en/about/", "About Sakina")]
    links += [("/en/mushaf/", "Madinah Mushaf"), ("/en/privacy/", "Privacy policy"), ("/en/contact/", "Contact us"),
              ("/en/terms/", "Terms of use"), ("/en/sitemap/", "Site guide")]
    items = "".join(f'\n    <a href="{h}">{t}</a>' for h, t in links)
    return ('<footer><div class="wrap">\n'
            '  <details class="foot-sadaqa footer-links"><summary>Site links</summary>\n'
            f'  <nav class="footer-links-list" aria-label="Sakina Quran links">{items}\n  </nav>\n'
            '  </details>\n'
            # Credit stays on the home page only (his word, Dec 25).
            '</div></footer>\n')


def en_dock(shell: dict) -> str:
    dock = shell["dock"]
    for nav, href, ar, en in (("radio", "/en/", "الإذاعات", "Radio"), ("quran", "/en/quran/", "اقرأ واستمع", "Quran"),
                              ("ruqyah", "/en/ruqyah/", "الرقية", "Ruqyah"), ("adhkar", "/en/adhkar/", "الأذكار", "Adhkar"),
                              ("prayer", "/en/prayer-times/", "الصلاة", "Prayer")):
        dock, n = re.subn(r'<a href="[^"]*"(?: aria-label="[^"]*")? data-nav="' + nav + r'">(<svg.*?</svg>)'
                          + re.escape(ar) + "</a>",
                          lambda m: f'<a href="{href}" data-nav="{nav}">{m.group(1)}{en}</a>', dock, count=1,
                          flags=re.S)
        assert n == 1, nav
    return dock.replace('aria-label="الأقسام"', 'aria-label="Sections"')


SHARE_ROW_EN = None  # filled by generate_pages (needs its icon constants)


# --------------------------------------------------------------------------
# Data
# --------------------------------------------------------------------------
class Ctx:
    def __init__(self, data: dict, registries: dict):
        self.en = json.loads((DATA / "en.json").read_text(encoding="utf-8"))
        self.reg = registries
        self.pages = {p["path"]: p for p in data["pages"]}
        quran = json.loads((DATA / "quran-text-uthmani.json").read_text(encoding="utf-8"))
        self.quran = {s["number"]: s for s in quran["surahs"]}
        trans = json.loads((DATA / "quran-translation-pickthall.json").read_text(encoding="utf-8"))
        self.translation = {s["number"]: s for s in trans["surahs"]}
        assert sum(s["ayah_count"] for s in trans["surahs"]) == 6236
        for n, s in self.translation.items():
            assert s["ayah_count"] == self.quran[n]["ayah_count"], n
            assert [a["n"] for a in s["ayahs"]] == list(range(1, s["ayah_count"] + 1)), n
        self.surahs = {s["slug"]: s for s in registries["surahs"]}
        self.by_number = {s["number"]: s for s in registries["surahs"]}
        self.reciters = {r["slug"]: r for r in registries["reciters"]}
        mushaf = json.loads((DATA / "mushaf-pages.json").read_text(encoding="utf-8"))["pages"]
        self.mushaf_page, self.juz = {}, {}
        import sys as _sys; _sys.path.insert(0, str(Path(__file__).resolve().parent))
        from quran_divisions import juz_of  # Dec 30: each ayah's own juz, not its page's first ayah's
        for su in registries["surahs"]:
            self.juz[su["number"]] = {juz_of(su["number"], a) for a in range(1, su["verses"] + 1)}
        for pg in mushaf:
            for s in pg["starts"]:
                self.mushaf_page.setdefault(s, pg["p"])
        # The juz of the page holding a surah's first ayah counts even when the
        # page started in the previous surah: use first/last ayah ranges.
        self.adhkar = {c["slug"]: dict(c, texts=[t for t in c["texts"] if not t.get("held")]) for c in json.loads(
            (DATA / "adhkar-hisn.json").read_text(encoding="utf-8"))["categories"]}  # held texts stay out (Dec 31)
        self.adhkar_en = json.loads(
            (DATA / "adhkar-en.json").read_text(encoding="utf-8"))["categories"]

    def sname(self, slug):
        return self.en["surahs"][slug]["name"]

    def smeaning(self, slug):
        return self.en["surahs"][slug]["meaning"]

    def rname(self, slug):
        return self.en["reciters"][slug]

    def revelation(self, slug) -> str:
        s = self.surahs[slug]
        base = "Makki" if s["revelation"] == "مكية" else "Madani"
        hub = self.pages.get(f"surahs/{slug}")
        if hub and "بحسب مصحف المدينة" in hub["main_html"]:
            return base + " (according to the Madinah Mushaf)"
        return base

    def juz_text(self, number: int) -> str:
        js = sorted(self.juz.get(number, []))
        if not js:
            return ""
        if len(js) == 1:
            return f"juz {js[0]}"
        if len(js) == 2:
            return f"juz {js[0]} and {js[1]}"
        return f"juz {js[0]} to {js[-1]}"

    def surah_cards(self, slug):
        """(reciter slug, audio url, Arabic link target) for the hub's players."""
        hub = self.pages[f"surahs/{slug}"]["main_html"]
        return re.findall(r'<div class="card"><a href="/reciters/([^/"]+)/?(?:[^"]*)?">'
                          r'<b>[^<]+</b>(?:<small[^>]*>[^<]*</small>)?</a>'
                          r'<audio[^>]*src="([^"]+)"', hub)

    def reciter_cards(self, slug):
        """(surah slug, audio url) for the reciter hub's players, one per surah."""
        hub = self.pages[f"reciters/{slug}"]["main_html"]
        out, seen = [], set()
        for audio_src in re.findall(r'<audio[^>]*src="([^"]+)"', hub):
            n = re.search(r"/(\d{3})\.mp3$", audio_src)
            if not n or int(n.group(1)) not in self.by_number:
                continue
            sslug = self.by_number[int(n.group(1))]["slug"]
            if sslug not in seen:
                seen.add(sslug)
                out.append((sslug, audio_src))
        return out

    def detail_exists(self, reciter, surah) -> bool:
        return surah in self.reciters[reciter]["surah_pages"]


# --------------------------------------------------------------------------
# Page assembly helpers
# --------------------------------------------------------------------------
def crumbs(items) -> str:
    out = []
    for i, (href, label) in enumerate(items):
        if i:
            out.append('<span class="sep" aria-hidden="true">›</span>')
        out.append(f'<span aria-current="page">{esc(label)}</span>' if href is None
                   else f'<a href="{href}">{esc(label)}</a>')
    return '<nav class="crumbs" aria-label="Breadcrumb">' + "".join(out) + "</nav>"


def breadcrumb_schema(items) -> dict:
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": label, "item": SITE + href}
        for i, (href, label) in enumerate(items)]}


CTA = ('<div class="cta"><div><b>Listen in the Sakina player</b><span>{text}</span></div>'
       '<a class="chip primary" data-open-ar="1" href="{href}" hreflang="ar">Open Sakina (Arabic app)</a></div>')


# Calm night sky shown at the top of the Quran-before-sleep pages (Arabic page
# carries the same markup and CSS in pages.json). Pure CSS, decorative only,
# and still for people who ask for reduced motion.
SLEEP_CSS = '<style id="sleep-sky">.sleep-sky{position:relative;height:170px;margin:0 0 18px;border-radius:22px;overflow:hidden;background:linear-gradient(180deg,#0a1230 0%,#142451 55%,#1f3a63 100%);box-shadow:inset 0 -30px 60px rgba(7,21,18,.35)}.sleep-sky i{position:absolute;width:3px;height:3px;border-radius:50%;background:#fff7dc;opacity:.25;animation:sleep-tw 5s ease-in-out infinite}.sleep-sky i:nth-child(3n){width:2px;height:2px}.sleep-moon{position:absolute;top:30px;inset-inline-end:46px;width:58px;height:58px;border-radius:50%;box-shadow:-13px 7px 0 0 #f4e6bd;filter:drop-shadow(0 0 14px rgba(244,230,189,.55));animation:sleep-float 10s ease-in-out infinite}.sleep-halo{position:absolute;top:6px;inset-inline-end:14px;width:130px;height:130px;border-radius:50%;background:radial-gradient(circle,rgba(244,230,189,.22),rgba(244,230,189,0) 70%);animation:sleep-breathe 8s ease-in-out infinite}.sleep-cloud{position:absolute;height:26px;border-radius:26px;background:rgba(214,226,255,.10);filter:blur(2px)}.sleep-cloud.c1{width:180px;bottom:28px;left:-200px;animation:sleep-drift 60s linear infinite}.sleep-cloud.c2{width:120px;bottom:58px;left:-140px;animation:sleep-drift 85s linear infinite 20s}@keyframes sleep-tw{0%,100%{opacity:.2}50%{opacity:.95}}@keyframes sleep-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}@keyframes sleep-breathe{0%,100%{transform:scale(.92);opacity:.7}50%{transform:scale(1.08);opacity:1}}@keyframes sleep-drift{to{transform:translateX(calc(100vw + 400px))}}.sleep-list li{margin:0 0 14px;line-height:1.9}@media (prefers-reduced-motion:reduce){.sleep-sky *{animation:none!important}.sleep-sky i{opacity:.6}}</style>'
SLEEP_STARS = [(12, 8, 0), (22, 20, 1.6), (9, 33, 3.1), (30, 41, .8), (15, 55, 2.4), (36, 63, 4), (8, 72, 1.2),
               (26, 84, 3.4), (44, 12, 2.8), (50, 30, .4), (48, 52, 3.7), (56, 74, 1.9), (40, 92, .6), (62, 44, 2.2)]
SLEEP_SKY = ('<div class="sleep-sky" aria-hidden="true"><span class="sleep-halo"></span><span class="sleep-moon"></span>'
             + "".join(f'<i style="top:{t}%;left:{l}%;animation-delay:{d}s"></i>' for t, l, d in SLEEP_STARS)
             + '<span class="sleep-cloud c1"></span><span class="sleep-cloud c2"></span></div>')


def related(links) -> str:
    return ('<nav class="related" aria-label="Related pages"><h2>Related pages</h2><div class="seo-content">'
            '<div class="links">' + "".join(f'<a href="{h}">{esc(t)}</a>' for h, t in links) + "</div></div></nav>")


def audio(src: str) -> str:
    return f'<audio controls="" preload="none" src="{esc(src)}"></audio>'


def fit(options, limit: int) -> str:
    """First option within Google's display limit (titles 60, descriptions 160), else the last."""
    if isinstance(options, str):
        if len(esc(options)) <= limit:
            return options
        cut = options[:limit - 1].rsplit(" ", 1)[0].rstrip(",;: ")
        return cut + "."
    for o in options:
        if len(esc(o)) <= limit:  # measured as written in the HTML
            return o
    return options[-1]


def make_page(ctx: Ctx, *, path: str, alt: str, title: str, description: str, h1: str, intro: str,
              body: str, trail, schema_extra=(), page_type="WebPage", cta=None, links=(),
              preconnect=(), image=None, sitemap=None, body_attrs="", audio_ids=None,
              lead="", styles_extra=(), head_extra=(), main_entity=None) -> dict:
    title, description = fit(title, 60), fit(description, 160)
    url = f"{SITE}/{path}/"
    ar_page = ctx.pages.get(alt)
    if image is None:
        # English share card (scripts/generate_og_en.py) when it exists, so a shared English page shows English text
        en_img = "og/en-" + path[3:].replace("/", "-") + ".webp" if path != "en" else "og/en-home.webp"
        image = (f"{SITE}/{en_img}" if (ROOT / en_img).exists()
                 else ar_page["og"]["image"] if ar_page else f"{SITE}/og-image.jpg")
    webpage = {"@type": page_type, "@id": url + "#webpage", "name": h1, "url": url, "inLanguage": "en",
               "description": description,
               "isPartOf": {"@type": "WebSite", "@id": SITE + "/#website", "name": "Sakina Quran", "url": SITE + "/"}}
    if page_type != "WebPage":
        webpage["@type"] = [page_type, "WebPage"] if page_type not in ("WebPage",) else "WebPage"
    if main_entity:
        webpage["mainEntity"] = main_entity
    if audio_ids:
        webpage["audio"] = [{"@id": i} for i in audio_ids] if len(audio_ids) > 1 else {"@id": audio_ids[0]}
    graph = [webpage, breadcrumb_schema([(h if h else "/" + path + "/", t) for h, t in
                                         [(h if h is not None else None, t) for h, t in trail]])]
    graph += list(schema_extra)
    main = ('\n<main class="wrap seo" id="main">\n' + lead
            + crumbs(trail) + '\n<article class="seo-content">\n'
            f'<div class="seo-head"><h1>{esc(h1)}</h1>{intro}</div>{body}\n</article>\n'
            + (cta or "") + ("\n" + related(links) if links else "") + "\n</main>\n")
    sm = sitemap or {"lastmod": LASTMOD, "priority": None}
    return {
        "path": path, "lang": "en", "alt": alt, "body_attrs": body_attrs,
        "title": title, "description": description, "robots": "index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1",
        "canonical": url,
        "og": {"type": "website", "title": h1, "description": description, "url": url, "image": image},
        "twitter": {"title": h1, "description": description, "image": image},
        "schema": {"@context": "https://schema.org", "@graph": graph},
        "preconnect": [list(p) for p in preconnect], "head_extra": list(head_extra),
        "styles_extra": list(styles_extra),
        "shell": {"header": "en", "footer": "en", "dock": True},
        "main_html": main,
        "sitemap": {"lastmod": sm["lastmod"], "priority": sm.get("priority"), "order": 0},
    }


def ar_sitemap(ctx: Ctx, alt: str) -> dict:
    p = ctx.pages.get(alt)
    return {"lastmod": WAVE2_LASTMOD, "priority": p["sitemap"]["priority"] if p else None}


def wave_sitemap(ctx: Ctx, alt: str) -> dict:
    """Sitemap entry for a page changed by the translation wave."""
    sm = ar_sitemap(ctx, alt)
    sm["lastmod"] = WAVE2_LASTMOD
    return sm


def audio_object(url: str, key: str, name: str, src: str, creator: str | None) -> dict:
    o = {"@type": "AudioObject", "@id": f"{url}#{key}", "name": name, "inLanguage": "ar",
         "contentUrl": src, "encodingFormat": "audio/mpeg", "isPartOf": {"@id": url + "#webpage"}}
    if creator:
        o["creator"] = {"@type": "Person", "name": creator}
    return o


# --------------------------------------------------------------------------
# Sections
# --------------------------------------------------------------------------
HOME_TRAIL = ("/en/", "Sakina Quran")
POPULAR_SURAHS = ["al-fatiha", "al-baqarah", "al-kahf", "ya-sin", "ar-rahman", "al-waqiah", "al-mulk",
                  "yusuf", "maryam", "al-ikhlas", "al-falaq", "an-nas"]


def surah_text_box(ctx: Ctx, number: int, sname: str) -> str:
    s = ctx.quran[number]
    ayahs = " ".join(
        f'<span class="ayah{" sajda" if "۩" in a["text"] else ""}" id="ayah-{a["n"]}">{esc(a["text"])} '
        f'<span class="ayah-num" aria-label="Verse {a["n"]}">﴿{ar_num(a["n"])}﴾</span>'
        # Dec 25 (design plan): the 15 places of prostration get a small star and the words «Prostration».
        f'{"<small class=\"sajda-note\">Prostration</small>" if "۩" in a["text"] else ""}</span>'
        for a in s["ayahs"])
    open_attr = " open" if s["ayah_count"] <= 40 else ""
    return (f'<section class="box surah-text-box" id="text"><h2>Full Arabic text of Surah {esc(sname)}</h2>'
            f'<details class="surah-text-details"{open_attr}>'
            f'<summary>Read the whole surah in Arabic ({s["ayah_count"]} verses)</summary>'
            f'<p class="quran surah-text" lang="ar" dir="rtl">{ayahs}</p></details>'
            '<p class="muted">The Quran text is in the Uthmani script, Hafs narration from Asim, from the '
            '<a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">Tanzil Project</a>, '
            'published under the Creative Commons CC BY 3.0 license with no change to the text. '
            f'The English meaning is in the <a href="#translation">Pickthall translation of Surah {esc(sname)} '
            'below</a>.</p></section>')


def translation_box(ctx: Ctx, number: int, sname: str) -> str:
    s = ctx.translation[number]
    ayahs = " ".join(
        f'<span class="ayah-en" id="en-ayah-{a["n"]}"><sup class="ayah-en-num">{a["n"]}</sup> {esc(a["text"])}</span>'
        for a in s["ayahs"])
    open_attr = " open" if s["ayah_count"] <= 40 else ""
    return (f'<section class="box surah-translation-box" id="translation">'
            f'<h2>Surah {esc(sname)} in English (Pickthall translation)</h2>'
            f'<details class="surah-text-details"{open_attr}>'
            f'<summary>Read the whole surah in English ({s["ayah_count"]} verses)</summary>'
            f'<p class="surah-translation">{ayahs}</p></details>'
            '<p class="muted">English translation by Mohammed Marmaduke William Pickthall (1875–1936), '
            'from the <a href="https://tanzil.net/trans/en.pickthall" target="_blank" '
            'rel="noopener noreferrer">Tanzil Project</a>, shown verse by verse with no change to the wording. '
            'A translation gives the meaning in English; it is not a replacement for the Arabic Quran above. '
            'Details on the <a href="/en/sources/">sources page</a>.</p></section>')


def build_surahs(ctx: Ctx) -> list[dict]:
    pages = []
    cards = []
    for s in ctx.reg["surahs"]:
        slug, n = s["slug"], s["number"]
        cards.append(f'<a class="card" href="/en/surahs/{slug}/"><b>{n}. Surah {esc(ctx.sname(slug))}</b>'
                     f'<small>{esc(ctx.smeaning(slug))} · {s["verses"]} verses</small></a>')
    trail = [HOME_TRAIL, (None, "Surahs")]
    pages.append(make_page(
        ctx, path="en/surahs", alt="surahs", page_type="CollectionPage",
        title="All 114 Surahs: English Translation, MP3 and Arabic | Sakina",
        description="All 114 surahs of the Holy Quran in one list. Open any surah to read its English "
                    "translation and Arabic text and listen in MP3. Free, with no ads.",
        h1="The 114 Surahs of the Holy Quran",
        intro="<p>Pick a surah to listen to it by well-known reciters, in the Hafs narration, to read its "
              "full Arabic text in the Uthmani script, and to read its meaning in English in the Pickthall "
              "translation, verse by verse. Audio only loads when you press play.</p>",
        body='<div class="grid">' + "".join(cards) + "</div>",
        trail=trail, cta=CTA.format(text="Choose any reciter and listen with continuous play and a sleep timer",
                                    href="/#quran"),
        links=[("/en/", "Sakina Quran"), ("/en/reciters/", "Reciters"), ("/en/quran/", "The Holy Quran"),
               ("/en/memorization-quiz/", "Memorization quiz"), ("/en/weekly-wird/", "Weekly wird")],
        sitemap=wave_sitemap(ctx, "surahs")))

    for s in ctx.reg["surahs"]:
        slug, n = s["slug"], s["number"]
        name, meaning = ctx.sname(slug), ctx.smeaning(slug)
        path, url = f"en/surahs/{slug}", f"{SITE}/en/surahs/{slug}/"
        rev = ctx.revelation(slug)
        rev_short = rev.split(" ")[0]
        juz = ctx.juz_text(n)
        page_no = ctx.mushaf_page.get(n)
        card_html, objs, ids, named = [], [], [], []
        for rslug, src, in ((c[0], c[1]) for c in ctx.surah_cards(slug)):
            rn = ctx.rname(rslug)
            href = f"/en/reciters/{rslug}/{slug}/" if ctx.detail_exists(rslug, slug) else f"/en/reciters/{rslug}/"
            card_html.append(f'<div class="card"><a href="{href}"><b>{esc(rn)}</b></a>{audio(src)}</div>')
            key = f"audio-{rslug}"
            objs.append(audio_object(url, key, f"Surah {name} recited by {rn}", src, rn))
            ids.append(f"{url}#{key}")
            named.append(rn)
        details = [r["slug"] for r in ctx.reg["reciters"] if slug in r["surah_pages"]]
        by = ", ".join(named[:2]) + (" and others" if len(named) > 2 else "")
        facts = (f'<div class="facts"><span>Surah {n}</span><span>{s["verses"]} verses</span>'
                 f'<span>{esc(rev_short)}</span></div>')
        mushaf = (f'<p><a class="chip" href="/en/mushaf/?surah={n}">Read it in the Madinah Mushaf, '
                  f'page {page_no}</a></p>') if page_no else ""
        intro = (f'<p>Listen to Surah {esc(name)} ({esc(meaning)}) in full by {len(named)} well-known reciters on '
                 f'one page, read its complete Arabic text, and read its meaning in English in the Pickthall '
                 f'translation. Surah {esc(name)} is a {esc(rev)} surah, number {n} '
                 f'in the Quran, with {s["verses"]} verses' + (f", in {juz}" if juz else "") + ".</p>"
                 + facts + mushaf)
        body = (f'<section class="box"><h2>Surah {esc(name)} recited by well-known reciters</h2>'
                + "".join(card_html) + "</section>"
                + surah_text_box(ctx, n, name)
                + translation_box(ctx, n, name)
                + f'<section class="box"><h2>Questions about Surah {esc(name)}</h2>'
                f'<h3>How many verses are in Surah {esc(name)}?</h3><p>{s["verses"]} verses.</p>'
                f'<h3>Where is Surah {esc(name)} in the Quran?</h3><p>It is surah number {n}'
                + (f", in {juz}" if juz else "") + ".</p>"
                f'<h3>Is Surah {esc(name)} Makki or Madani?</h3><p>{esc(rev)}.</p>'
                f'<h3>What does Surah {esc(name)} mean in English?</h3><p>{esc(meaning)}. The full English '
                f'translation of Surah {esc(name)} by Mohammed Marmaduke William Pickthall is '
                f'<a href="#translation">on this page</a>, verse by verse.</p></section>')
        if details:
            body += ('<p class="muted" data-reciter-pages>Listen to Surah ' + esc(name) + " by: "
                     + " · ".join(f'<a href="/en/reciters/{r}/{slug}/">{esc(ctx.rname(r))}</a>' for r in details)
                     + "</p>")
        pre = sorted({re.match(r"https://[^/]+", src).group(0) for _, src in ctx.surah_cards(slug)})
        neighbours = []
        if n > 1:
            pslug = ctx.by_number[n - 1]["slug"]
            neighbours.append((f"/en/surahs/{pslug}/", f"Previous surah: Surah {ctx.sname(pslug)}"))
        if n < 114:
            nslug = ctx.by_number[n + 1]["slug"]
            neighbours.append((f"/en/surahs/{nslug}/", f"Next surah: Surah {ctx.sname(nslug)}"))
        pages.append(make_page(
            ctx, path=path, alt=f"surahs/{slug}",
            title=(f"Surah {name} English Translation, MP3 and Arabic Text | Sakina",
                   f"Surah {name}: English Translation and MP3 | Sakina",
                   f"Surah {name} English Translation | Sakina"),
            description=(f"Surah {name} ({meaning}) in English: the full Pickthall translation and Arabic text "
                         f"({s['verses']} verses), and MP3 recitations by {by}. No ads.",
                         f"Surah {name} ({meaning}) in English: Pickthall translation, Arabic text "
                         f"({s['verses']} verses) and MP3 by {by}. No ads.",
                         f"Surah {name} in English: the full Pickthall translation and Arabic text, "
                         f"{s['verses']} verses, with MP3 recitations. No ads."),
            h1=f"Surah {name} ({meaning}): English Translation, Listen and Read",
            intro=intro, body=body,
            trail=[HOME_TRAIL, ("/en/surahs/", "Surahs"), (None, f"Surah {name}")],
            schema_extra=objs, audio_ids=ids,
            cta=CTA.format(text="Choose any reciter and listen with continuous play and a sleep timer", href="/#quran"),
            links=neighbours + [("/en/surahs/", "All 114 surahs"), ("/en/reciters/", "Reciters")],
            preconnect=[(p, False) for p in pre], sitemap=wave_sitemap(ctx, f"surahs/{slug}")))
    return pages


BIOS_EN = json.loads((DATA / "reciter-bios-en.json").read_text(encoding="utf-8"))
PLAY_ALL_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>'


def full_quran_box(ctx: Ctx, r: dict, rn: str) -> str:
    """All 114 surahs for the reciter, played one after another (seo-core.js recAll)."""
    base = sorted(r["audio"].values())[0].rsplit("/", 1)[0] + "/"
    items = "".join(f'<li><button type="button" data-n="{s["number"]}"><span class="rec-n">{s["number"]}</span>'
                    f'{esc(ctx.sname(s["slug"]))}</button></li>'
                    for s in sorted(ctx.reg["surahs"], key=lambda x: x["number"]))
    return (f'<section class="box rec-all" data-server="{esc(base)}" data-reciter="{esc(rn)}"><div class="rec-all-head">'
            f'<h2>The whole Quran recited by {esc(rn)}</h2><button type="button" class="chip primary rec-play-all">'
            f'{PLAY_ALL_SVG}<span>Play from Al-Fatiha</span></button></div><p class="rec-now" hidden></p>'
            f'<ol class="rec-surahs">{items}</ol><p class="rec-all-note">Tap any surah to listen, and playback moves on '
            "to the next surah by itself. Surahs this reciter has not recorded are skipped.</p></section>")


def reciter_hero(main_html: str, slug: str, rn: str) -> str:
    """Photo or monogram beside the title, with a short bio where Wikipedia has one."""
    art = (f'<span class="rec-hero-art"><img src="/reciters/photos/{slug}.webp" alt="Photo of {esc(rn)}" width="320" '
           f'height="400" decoding="async"></span>' if reciter_photo(slug)
           else f'<span class="rec-hero-art rec-hero-mono" aria-hidden="true">{esc(en_initial(rn))}</span>')
    bio = ""
    if slug in BIOS_EN:
        title, text = BIOS_EN[slug]
        url = "https://en.wikipedia.org/wiki/" + title.replace(" ", "_")
        bio = (f'<p class="rec-bio">{esc(text)}</p><p class="rec-bio-src">Adapted from <a href="{esc(url)}" '
               'rel="noopener">Wikipedia</a>, CC BY-SA 4.0</p>')
    m = re.search(r'<div class="seo-head">(<h1>.*?</h1>)(.*?)</div>', main_html, re.S)
    assert m, slug
    return (main_html[:m.start()] + f'<div class="rec-hero">{art}<div class="seo-head">{m.group(1)}{bio}{m.group(2)}'
            '</div></div>' + main_html[m.end():])



def build_reciters(ctx: Ctx) -> list[dict]:
    pages = []
    directory = ctx.pages["reciters"]["main_html"]
    order = re.findall(r'directory-card" href="/reciters/([^/]+)/">', directory)
    cards = "".join(f'<a class="card" href="/en/reciters/{r}/"><b>{esc(ctx.rname(r))}</b>' +
                    (f'<small>{len(ctx.reciters[r]["surah_pages"])} dedicated surah pages</small></a>' if ctx.reciters[r]["surah_pages"] else '<small>Full Quran · 114 surahs</small></a>') for r in order)
    pages.append(make_page(
        ctx, path="en/reciters", alt="reciters", page_type="CollectionPage",
        title="Quran Reciters: Listen to Quran Recitations MP3 | Sakina",
        description="Listen to the Holy Quran by famous reciters such as Abdul Basit, Al-Husary, Al-Minshawi "
                    "and Mishary Alafasy. Free MP3 recitations in the Hafs narration.",
        h1="Quran Reciters",
        intro="<p>Choose a reciter and listen to the Holy Quran in the Hafs narration.</p>",
        body='<div class="grid">' + cards + "</div>",
        trail=[HOME_TRAIL, (None, "Reciters")],
        cta=CTA.format(text="Every reciter and every surah, with continuous play and a sleep timer", href="/#quran"),
        links=[("/en/", "Sakina Quran"), ("/en/surahs/", "Surahs"), ("/en/quran/", "The Holy Quran")],
        sitemap=ar_sitemap(ctx, "reciters")))

    for r in ctx.reg["reciters"]:
        rslug, rn = r["slug"], ctx.rname(r["slug"])
        path, url = f"en/reciters/{rslug}", f"{SITE}/en/reciters/{rslug}/"
        cards = []
        for sslug, src in ctx.reciter_cards(rslug):
            s = ctx.surahs[sslug]
            href = f"/en/reciters/{rslug}/{sslug}/" if ctx.detail_exists(rslug, sslug) else f"/en/surahs/{sslug}/"
            cards.append(f'<div class="card"><a href="{href}"><b>Surah {esc(ctx.sname(sslug))} by {esc(rn)}</b>'
                         f'<small class="surah-meta">Surah {s["number"]}, {s["verses"]} verses</small></a>'
                         f'{audio(src)}</div>')
        shown = {c for c, _ in ctx.reciter_cards(rslug)}
        extra = [s for s in r["surah_pages"] if s not in shown]
        more = "".join(f'<a href="/en/reciters/{rslug}/{s}/">Surah {esc(ctx.sname(s))} by {esc(rn)}</a>'
                       for s in extra) + '<a href="/en/surahs/">All surahs of the Quran</a>'
        body = ((f'<section class="box"><h2>Well-known surahs by {esc(rn)}</h2>' + "".join(cards) + "</section>"
                 if cards else "")
                + full_quran_box(ctx, r, rn)
                + f'<section class="box"><h2>More recitations</h2><div class="links">{more}</div></section>'
                + '<section class="box"><h2>Questions</h2><h3>Does the audio play by itself?</h3>'
                '<p>No. A recitation only starts loading when you press play.</p>'
                f'<h3>Where can I hear the full Quran by {esc(rn)}?</h3><p>In the Sakina player, which has every '
                'surah available for this reciter, with continuous play and a sleep timer.</p></section>')
        pre = sorted({re.match(r"https://[^/]+", src).group(0) for _, src in ctx.reciter_cards(rslug)}) or \
            [re.match(r"https://[^/]+", next(iter(r["audio"].values()))).group(0)]
        person = {"@type": "Person", "@id": url + "#person", "name": rn, "alternateName": [r["name"]]}
        pages.append(make_page(
            ctx, path=path, alt=f"reciters/{rslug}", page_type="ProfilePage",
            title=(f"{rn}: Quran Recitation MP3 | Sakina", f"{rn} Quran MP3 | Sakina", f"{rn} | Sakina"),
            description=(f"Listen to the Holy Quran recited by Sheikh {rn} on Sakina Quran: well-known surahs "
                         "in MP3, free and with no ads, with continuous play in the Sakina player.",
                         f"Listen to the Holy Quran recited by Sheikh {rn}: well-known surahs in MP3, "
                         "free and with no ads.",
                         f"The Holy Quran recited by {rn}: well-known surahs in MP3, free, with no ads."),
            h1=f"The Holy Quran recited by {rn}",
            intro=(f"<p>Listen to recitations of the Holy Quran by Sheikh {esc(rn)}. The audio files only load "
                   "when you press play, so the page stays fast.</p>"),
            body=body, trail=[HOME_TRAIL, ("/en/reciters/", "Reciters"), (None, rn)],
            main_entity=person,
            cta=CTA.format(text="Every surah by this reciter, with continuous play and a sleep timer", href=r.get("player", "/#quran")),
            links=[("/en/", "Sakina Quran"), ("/en/quran/", "The Holy Quran"), ("/en/reciters/", "Reciters"),
                   ("/en/surahs/", "Surahs")],
            preconnect=[(p, False) for p in pre], sitemap=ar_sitemap(ctx, f"reciters/{rslug}")))
        pages[-1]["main_html"] = reciter_hero(pages[-1]["main_html"], rslug, rn)

        if r.get("channel"):
            note = f'<p>Hafs from Asim · 114 surahs · <a href="{esc(r["channel"])}" rel="noopener">Photo from the reciter’s channel</a></p>'
            pages[-1]["main_html"] = pages[-1]["main_html"].replace("</h1>", "</h1>" + note, 1)
        for sslug in r["surah_pages"]:
            s, sn = ctx.surahs[sslug], ctx.sname(sslug)
            src = r["audio"][sslug]
            dpath, durl = f"en/reciters/{rslug}/{sslug}", f"{SITE}/en/reciters/{rslug}/{sslug}/"
            others = [x["slug"] for x in ctx.reg["reciters"] if sslug in x["surah_pages"] and x["slug"] != rslug]
            # Audit Dec 25 (H1): a page-specific window of six instead of the same full list on every page.
            if len(others) > 6:
                st = sum(ord(c) for c in dpath) % len(others)
                others = [others[(st + i) % len(others)] for i in range(6)]
            juz = ctx.juz_text(s["number"])
            rev = ctx.revelation(sslug)
            other_links = " · ".join(f'<a href="/en/reciters/{o}/{sslug}/">Surah {esc(sn)} by {esc(ctx.rname(o))}</a>'
                                     for o in others)
            other_links = (other_links + " · " if other_links else "") + \
                f'<a href="/en/surahs/{sslug}/">Surah {esc(sn)} by all reciters</a>'
            same = " · ".join(f'<a href="/en/reciters/{rslug}/{x}/">Surah {esc(ctx.sname(x))} by {esc(rn)}</a>'
                              for x in r["surah_pages"] if x != sslug)
            same = (same + " · " if same else "") + f'<a href="/en/reciters/{rslug}/">All recitations by {esc(rn)}</a>'
            # Audit Dec 25 (H1): pages for one surah by different reciters shared most of their text.
            # Each one now carries what is true of this reciter only: the sourced bio line from the
            # reciter page (Wikipedia, CC BY-SA), and where this recording is hosted. Nothing generated.
            about = ""
            if rslug in BIOS_EN:
                btitle, btext = BIOS_EN[rslug]
                burl = "https://en.wikipedia.org/wiki/" + btitle.replace(" ", "_")
                about = (f'<section class="box rec-about"><h2>About {esc(rn)}</h2><p>{esc(btext)}</p>'
                         f'<p class="rec-bio-src">Adapted from <a href="{esc(burl)}" rel="noopener">Wikipedia</a>, CC BY-SA 4.0. '
                         f'This recording of Surah {esc(sn)} streams from mp3quran.net.</p></section>')
            body = (f'<div class="box">{audio(src)}</div>' + about +
                    f'<section class="box" data-related="surah"><h2>Surah {esc(sn)} by other reciters</h2>'
                    f'<p>{other_links}</p></section>'
                    f'<section class="box" data-related="reciter"><h2>The Holy Quran recited by {esc(rn)}</h2>'
                    f'<p>{same}</p></section>')
            obj = audio_object(durl, "audio", f"Surah {sn} recited by {rn}", src, rn)
            pages.append(make_page(
                ctx, path=dpath, alt=f"reciters/{rslug}/{sslug}",
                title=(f"Surah {sn} by {rn} MP3 | Sakina", f"Surah {sn} by {rn} | Sakina",
                       f"{sn} by {rn} | Sakina"),
                description=(f"Listen to Surah {sn} in full, recited by Sheikh {rn}, in high-quality MP3 with no "
                             f"ads ({s['verses']} verses, {rev.split(' ')[0]}). Keeps playing with the screen locked.",
                             f"Surah {sn} recited by Sheikh {rn}: the full surah in MP3 with no ads "
                             f"({s['verses']} verses). Keeps playing with the screen locked.",
                             f"Surah {sn} recited by {rn}: the full surah in MP3 with no ads, "
                             f"{s['verses']} verses."),
                h1=f"Surah {sn} recited by Sheikh {rn}",
                intro=(f"<p>Listen to Surah {esc(sn)} ({esc(ctx.smeaning(sslug))}) in full, recited by Sheikh "
                       f"{esc(rn)}, with no ads. The recitation keeps playing in the background and with the screen "
                       f"locked. Surah {esc(sn)} is a {esc(rev)} surah, number {s['number']} in the Quran, with "
                       f"{s['verses']} verses" + (f", in {juz}" if juz else "") + ".</p>"),
                body=body,
                trail=[HOME_TRAIL, ("/en/reciters/", "Reciters"), (f"/en/reciters/{rslug}/", rn),
                       (None, f"Surah {sn}")],
                schema_extra=[obj, {"@type": "FAQPage", "mainEntity": [
                    {"@type": "Question", "name": f"How many verses does Surah {sn} have?",
                     "acceptedAnswer": {"@type": "Answer", "text": f"Surah {sn} has {s['verses']} verses and is surah number {s['number']} in the Quran."}},
                    {"@type": "Question", "name": f"Where can I read Surah {sn} with English translation?",
                     "acceptedAnswer": {"@type": "Answer", "text": f"Read the full Arabic text with the Pickthall English translation on the Surah {sn} page, or open it in the Madina mushaf."}}]}],
                audio_ids=[obj["@id"]],
                cta=CTA.format(text="Every surah by this reciter, with continuous play and a sleep timer",
                               href="/#quran"),
                links=[("/en/", "Sakina Quran"), (f"/en/surahs/{sslug}/", f"Surah {sn}"),
                       (f"/en/reciters/{rslug}/", rn)],
                preconnect=[(re.match(r"https://[^/]+", src).group(0), False)],
                sitemap=ar_sitemap(ctx, f"reciters/{rslug}/{sslug}"),
                body_attrs=f' data-reciter="{esc(rn)}"'))
    return pages


PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>'
RADIO_ORDER = ["cairo", "makkah", "sharjah", "riyadh", "ruqyah", "abu-dhabi", "makkah-live", "oman", "zitouna"]


def station_stream(ctx: Ctx, slug: str) -> str:
    main = ctx.pages[f"radio/{slug}"]["main_html"]
    m = re.search(r'<audio[^>]*src="([^"]+)"', main) or re.search(r'data-play-stream="([^"]+)"', main)
    return m.group(1)


def station_cards(ctx: Ctx) -> str:
    out = []
    for slug in RADIO_ORDER:
        st = ctx.en["radio"][slug]
        out.append(f'<div class="card station-card"><a href="/en/radio/{slug}/"><b>{esc(st["name"])}</b>'
                   f'<small>{esc(st["summary"])}</small></a><button class="station-play" type="button" '
                   f'data-play-stream="{esc(station_stream(ctx, slug))}" aria-pressed="false" '
                   f'aria-label="Play {esc(st["name"])}">{PLAY_SVG}</button></div>')
    streams = data_streams()
    for sid, name, summary in EXTRA_STATIONS:
        out.append(f'<div class="card station-card"><a href="/en/?station={sid}#hero"><b>{esc(name)}</b>'
                   f'<small>{esc(summary)}</small></a><button class="station-play" type="button" '
                   f'data-play-stream="{esc(streams[sid])}" aria-pressed="false" '
                   f'aria-label="Play {esc(name)}">{PLAY_SVG}</button></div>')
    return '<div class="grid">' + "".join(out) + "</div>"


# The English home carries the same vintage radio as the Arabic home (index.html
# #v-radio): same DOM and classes, English labels, LTR. Its styles come from
# en-radio.css (built by build_css.py from the app CSS for exactly this markup)
# and en-radio.js drives it. The markers keep it out of the seo.bundle.css corpus.
HERO_STATIONS = [  # (station id as in data.js, English radio page or None, eyebrow tag, card title, card note, device title)
    ("cairo", "cairo", "Egypt", "Cairo", "Since 1964", "Quran Radio Cairo"),
    ("riyadh", "riyadh", "Saudi Arabia", "Riyadh", "The official station", "Quran Radio Riyadh"),
    ("abudhabi", "abu-dhabi", "UAE", "Abu Dhabi", "Live", "Quran Radio Abu Dhabi"),
    ("sharjah", "sharjah", "UAE", "Sharjah", "Live", "Quran Radio Sharjah"),
    ("mecca", "makkah-live", "Saudi Arabia", "Makkah", "Live", "Quran Radio Makkah"),
    ("makkah", "makkah", "24/7", "Recitations", "Recitations around the clock", "Quran Recitations"),
    ("oman", "oman", "Oman", "Muscat", "Live", "Quran Radio Oman"),
    ("zitouna", "zitouna", "Tunisia", "Zitouna", "From Tunis", "Zitouna Quran Radio"),
    ("roqiah", "ruqyah", "24/7", "Ruqyah", "Ruqyah around the clock", "Ruqyah Radio"),
]
# Stations with no English page of their own (the Arabic player has them all).
EXTRA_STATIONS = []  # every station now has its own English page (RADIO_ORDER)


def data_streams() -> dict:
    """Station id -> live stream, from data.js (the same list the Arabic player uses)."""
    js = (ROOT / "data.js").read_text(encoding="utf-8")
    block = js[js.index("STATIONS = ["):]
    block = block[:block.index("];")]
    return dict(re.findall(r'\{ id: "([a-z]+)",.*?url: "([^"]+)" \}', block))


SVG_A = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
DISCOVER = [  # (English link, label, Arabic label whose icon the Arabic home uses)
    ("/en/prayer-times/", "Prayer & qibla", "القبلة"),
    ("/en/weekly-wird/", "Weekly wird", "الختمة"),
    ("/en/tasbih/", "Tasbih", "التسبيح"),
]


def discover_icon(ar_label: str) -> str:
    page = ar_home()
    i = page.index('discover-tools')
    j = page.index("<b>" + ar_label + "</b>", i)
    k = page.rindex("<svg", i, j)
    return page[k:page.index("</svg>", k) + 6]

DEDICATION_NAMES = [("The late", "فؤاد مراد"), ("The late", "محاسن الشرقاوي"), ("The late", "نادية القوصي"), ("The late", "أحمد السيد")]
CHEV_DOWN = ('<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
             'stroke-linejoin="round" aria-hidden="true" width="16" height="16"><path d="m6 9 6 6 6-6"/></svg>')


DC_LAMPS = '<svg class="dc-art" viewBox="0 0 200 184" preserveAspectRatio="xMinYMax meet" aria-hidden="true"><circle class="d1" cx="92" cy="96" r="62"/><path class="d2" d="M0 142C50 126 120 130 210 142S480 160 1400 144V186H0Z"/><path class="d3" d="M70 150V128H74C74 112 86 106 93 96C100 106 112 112 112 128H116V150ZM124 150V104H121V99H124V90L128 81L132 90V99H135V104H132V150Z"/><path class="df" d="M88 150V136C88 131 93 129 93 125C93 129 98 131 98 136V150Z"/><path class="dl" d="M0 20C40 46 130 54 210 30S400 -4 520 -14"/><g transform="translate(24 33)"><g class="dc-lamp" style="--k:0"><path class="dl" d="M0 -2V10"/><circle class="dg" cx="0" cy="27" r="22"/><path class="dm" d="M-6 16H6L3.5 10H-3.5ZM-5.5 39H5.5L3.5 43H-3.5Z"/><path class="df" d="M-6 17H6L9 27 5.5 38H-5.5L-9 27Z"/><path class="ds" d="M0 17V38M-9 27H9"/></g></g><g transform="translate(66 43)"><g class="dc-lamp" style="--k:1"><path class="dl" d="M0 -2V10"/><circle class="dg" cx="0" cy="27" r="22"/><path class="dm" d="M-6 16H6L3.5 10H-3.5ZM-5.5 39H5.5L3.5 43H-3.5Z"/><path class="df" d="M-6 17H6L9 27 5.5 38H-5.5L-9 27Z"/><path class="ds" d="M0 17V38M-9 27H9"/></g></g><g transform="translate(110 44)"><g class="dc-lamp" style="--k:2"><path class="dl" d="M0 -2V10"/><circle class="dg" cx="0" cy="27" r="22"/><path class="dm" d="M-6 16H6L3.5 10H-3.5ZM-5.5 39H5.5L3.5 43H-3.5Z"/><path class="df" d="M-6 17H6L9 27 5.5 38H-5.5L-9 27Z"/><path class="ds" d="M0 17V38M-9 27H9"/></g></g><g transform="translate(154 40)"><g class="dc-lamp" style="--k:3"><path class="dl" d="M0 -2V10"/><circle class="dg" cx="0" cy="27" r="22"/><path class="dm" d="M-6 16H6L3.5 10H-3.5ZM-5.5 39H5.5L3.5 43H-3.5Z"/><path class="df" d="M-6 17H6L9 27 5.5 38H-5.5L-9 27Z"/><path class="ds" d="M0 17V38M-9 27H9"/></g></g><path class="dl dc-wave" d="M18 158H66M84 160H126M146 157H186"/><path class="dg0" d="M0 168C60 158 140 160 210 168S520 180 1400 170V186H0Z"/></svg>'
DC_BOOK = '<svg class="dc-art" viewBox="0 0 200 184" preserveAspectRatio="xMinYMax meet" aria-hidden="true"><circle class="d1" cx="96" cy="92" r="66"/><path class="d2" d="M0 138C50 122 120 124 210 138S480 158 1400 140V186H0Z"/><path class="dl dc-ray" d="M96 62V40M70 66L58 47M122 66L134 47M48 78L31 65M144 78L161 65"/><path class="dt" d="M64 168L116 122H128L76 168ZM128 168L76 122H64L116 168Z"/><path class="dd" d="M96 128C82 114 58 110 34 114V120C58 116 82 120 96 134C110 120 134 116 158 120V114C134 110 110 114 96 128Z"/><path class="dw" d="M96 126C82 112 58 108 36 112V86C58 82 82 86 96 100C110 86 134 82 156 86V112C134 108 110 112 96 126Z"/><path class="ds" d="M96 100V126M46 92C60 90 74 93 86 99M46 99C60 97 74 100 86 106M46 106C60 104 74 107 86 113M146 92C132 90 118 93 106 99M146 99C132 97 118 100 106 106M146 106C132 104 118 107 106 113"/><g class="dc-up"><circle class="df" cx="78" cy="74" r="1.8"/><circle class="df" cx="112" cy="68" r="1.5"/><circle class="df" cx="98" cy="54" r="1.3"/></g><path class="dg0" d="M0 164C60 152 140 154 210 164S520 178 1400 166V186H0Z"/></svg>'
DC_DUSK = '<svg class="dc-art" viewBox="0 0 200 120" preserveAspectRatio="xMinYMax meet" aria-hidden="true"><circle class="d1" cx="104" cy="52" r="44"/><path class="d2" d="M0 98C40 86 100 84 200 94S440 112 1400 98V122H0Z"/><path class="d3" d="M66 106V74H71C71 54 86 47 95 34C104 47 119 54 119 74H124V106ZM36 106V38H33V33H36V22L41 12L46 22V33H49V38H46V106Z"/><path class="df" d="M88 106V88C88 82 95 79 95 74C95 79 102 82 102 88V106Z"/><path class="dl" d="M95 34V26M41 12V6"/><path class="dl dc-wave" d="M136 34q5-5 9 0q4-5 9 0M154 48q3-3 6 0q3-3 6 0"/><path class="dg0" d="M0 108C60 100 140 102 210 108S520 118 1400 110V122H0Z"/></svg>'


def home_extras() -> str:
    """The Arabic home's ongoing-charity dedication and dhikr break, in English."""
    names = "".join(f'<li><small>{esc(t)}</small><span lang="ar">{esc(n)}</span></li>' for t, n in DEDICATION_NAMES)
    arrow = lambda d: (f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
                       f'stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="{d}"/></svg>')
    star = ('<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2.5l2.2 4.4 4.6-1.6-1.6 4.6 '
            '4.3 2.1-4.3 2.1 1.6 4.6-4.6-1.6L12 21.5l-2.2-4.4-4.6 1.6 1.6-4.6-4.3-2.1 4.3-2.1-1.6-4.6 4.6 1.6z"/></svg>')
    return (
        f'<section class="dc dc-sadaqa" aria-labelledby="sadaqaTitle"><div class="dc-head">{DC_LAMPS}'
        '<p class="dc-k">This website is</p><h2 class="dc-t" id="sadaqaTitle">A sadaqah jariyah</h2></div>'
        f'<div class="dc-body"><p class="dc-sub">An ongoing charity for the souls of our loved ones</p><ul class="dc-names">{names}</ul>'
        '<p class="dc-prayer">O Allah, forgive them and all Muslims who have passed away, have mercy on them, '
        'and make the Quran a light for them.</p>'
        f'<div class="dc-acts"><details class="dc-dua"><summary class="dc-btn dc-main">Make dua for them {CHEV_DOWN}</summary>'
        '<p class="dua" lang="ar" dir="rtl">اللَّهُمَّ اغْفِرْ لَهُمْ وَلِمَوْتَى الْمُسْلِمِينَ وَارْحَمْهُمْ، وَعَافِهِمْ وَاعْفُ عَنْهُمْ، '
        'وَأَكْرِمْ نُزُلَهُمْ، وَوَسِّعْ مُدْخَلَهُمْ، وَاجْعَلْ كُلَّ آيَةٍ تُسْمَعُ هُنَا فِي مِيزَانِ حَسَنَاتِهِمْ</p>'
        '<p class="dua-meaning">O Allah, forgive them and all Muslims who have passed away, have mercy on them, grant them '
        'wellbeing and pardon them, make their resting place honourable and their graves spacious, and count every '
        'verse heard here among their good deeds.</p>'
        '<div class="dc-acts"><a class="dc-btn" href="/en/surahs/al-fatiha/">Listen to Al-Fatiha</a>'
        '<button class="dc-btn" type="button" data-share-sadaqa>Share Sakina as sadaqah for them</button></div>'
        '<p class="dc-src">Each time someone hears a verse because you shared it, you and our loved ones '
        'share in its reward, God willing.</p></details></div></div></section>\n'
        '<section class="friday-card" aria-labelledby="fridayTitle"><div class="friday-head">' + DC_DUSK + '<div>'
        '<span class="friday-label" id="fridayLabel">Remembrance and calm</span><h2 id="fridayTitle">A dhikr break</h2>'
        f'<p id="fridayHint">Moments to remember Allah</p></div><span class="friday-mark" aria-hidden="true">{star}</span></div>'
        '<div class="daily-dhikr"><div class="dhikr-text"><p id="dailyDhikr" lang="ar" dir="rtl">أستغفر الله وأتوب إليه</p>'
        '<p class="dhikr-meaning" id="dailyDhikrEn">I ask Allah for forgiveness and turn to Him in repentance.</p></div>'
        '<div class="dhikr-controls" role="group" aria-label="Browse the adhkar">'
        f'<button type="button" id="dhikrPrev" aria-label="Previous dhikr">{arrow("m15 6-6 6 6 6")}</button>'
        f'<button type="button" id="dhikrNext" aria-label="Next dhikr">{arrow("m9 6 6 6-6 6")}</button></div></div>'
        '<div class="friday-actions" id="fridayActions" hidden><a class="chip primary" href="/en/surahs/al-kahf/">'
        'Read and listen to Surah Al-Kahf</a></div>'
        f'<details class="friday-details" id="fridayDetails" hidden><summary>Friday sunnahs and etiquette {CHEV_DOWN}</summary>'
        '<ul><li>Reading Surah Al-Kahf on Friday.</li><li>Sending plenty of blessings upon the Prophet ﷺ.</li>'
        '<li>Bathing, wearing perfume and going early to the Friday prayer, and listening quietly to the sermon.</li>'
        '<li>Making plenty of dua and seeking the hour when prayers are answered.</li></ul></details></section>\n')


CAL_SVG = ('<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" '
           'stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/>'
           '<path d="M4 10h16M9 3v4M15 3v4"/></svg>')
def ar_home() -> str:
    return (ROOT / "index.html").read_text(encoding="utf-8")


# The Arabic home's scene (index.html #hubScene: sky by the next prayer, glass cards with today's
# times), with its words in English. The drawing is copied at build time so both stay the same.
SCENE_EN = [
    ('لحظة <em>سكينة</em> مع القرآن، كل يوم', 'A moment of <em>calm</em> with the Quran, every day'),
    ('<span id="sceneListenTx">شغّل الإذاعة</span>', '<span id="sceneListenTx">Play the radio</span>'),
    ('href="/?quran=read#quran"', 'href="/en/quran/"'),
    ('افتح المصحف</a>', 'Open the Quran</a>'),
    ('id="hubPrayers" href="#prayer"', 'id="hubPrayers" href="/en/prayer-times/"'),
    ('<b>الفجر</b>', '<b>Fajr</b>'), ('<b>الظهر</b>', '<b>Dhuhr</b>'), ('<b>العصر</b>', '<b>Asr</b>'),
    ('<b>المغرب</b>', '<b>Maghrib</b>'), ('<b>العشاء</b>', '<b>Isha</b>'),
]


def scene_en() -> str:
    page = ar_home()
    i = page.index('<div class="scene" id="hubScene"')
    j = page.index('</section>', i)  # the scene runs to the end of the home's hub section
    out = page[i:j].rstrip()
    for a, b in SCENE_EN:
        if a not in out:
            raise SystemExit(f"en_pages: Arabic scene changed, missing {a!r}")
        out = out.replace(a, b)
    if re.search(r"[\u0600-\u06FF]", re.sub(r"<script>.*?</script>", "", out, flags=re.S)):
        raise SystemExit("en_pages: Arabic words left in the English scene")
    return out


def scene_css() -> str:
    m = re.search(r'<style id="sceneCss">(.*?)</style>', ar_home(), re.S)
    return '<style id="sceneCss">' + (m.group(1) if m else "") + "</style>"


def cities_json() -> str:
    """Prayer cities for the scene's times (data.js, the list the Arabic prayer tab uses)."""
    js = (ROOT / "data.js").read_text(encoding="utf-8")
    block = js[js.index("CITIES = ["):]
    block = block[:block.index("];")]
    out = []
    for line in block.splitlines():
        m = re.search(r'id: "([a-z-]+)"', line)
        if not m:
            continue
        g = lambda k, d=None: (re.search(k + r': ("?)([^,"}]+)\1', line) or [None, None, d])[2]
        out.append({"id": m.group(1), "lat": float(g("lat")), "lng": float(g("lng")), "method": int(g("method")),
                    "school": int(g("school", 0) or 0), "tz": g("tz", "Asia/Dubai")})
    return ('<script type="application/json" id="enCities">'
            + json.dumps(out, separators=(",", ":")) + "</script>")


def hub_hello() -> str:
    return ('<section class="hub" aria-label="Welcome to Sakina">' + scene_en()
            + '<div class="hub-hello"><a class="hub-note" href="#sadaqaTitle">Sakina is an ongoing charity for people '
            'dear to me, and I hope it keeps you company with the Quran every day. '
            '<span class="hub-note-by">Ahmed</span></a>'
            '<a class="hub-search" href="/en/surahs/"><span class="hub-search-ic"><svg viewBox="0 0 24 24" fill="none" '
            'stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/>'
            '<path d="m20 20-3.5-3.5"/></svg></span><span class="hub-search-tx"><b>Search Sakina…</b>'
            '<small>Surahs, reciters, adhkar and prayer times</small></span></a></div></section>\n'
            + cities_json() + "\n")


# Same lists as the Arabic home (index.html rail, home-hub.js AYAT and CLIPS).
HUB_RECITERS = ["mahmoud-khalil-al-husary", "muhammad-siddiq-al-minshawi", "abdulbasit-abdulsamad",
                "mishary-rashid-alafasy", "abdulrahman-al-sudais", "saud-al-shuraim", "maher-al-muaiqly",
                "yasser-al-dosari", "mostafa-ismail", "muhammad-refaat", "nasser-al-qatami", "abdullah-al-juhani",
                "bandar-balila", "ali-al-hudhaifi", "islam-sobhi", "raad-al-kurdi"]
HUB_AYAT = [(2, 255), (2, 152), (2, 186), (2, 286), (3, 8), (3, 139), (3, 190), (9, 51), (10, 62), (13, 28), (14, 7),
            (16, 97), (17, 80), (18, 10), (18, 46), (20, 25), (20, 114), (21, 87), (24, 35), (25, 74), (29, 69),
            (33, 41), (39, 53), (40, 60), (48, 4), (51, 56), (55, 13), (57, 4), (59, 22), (93, 5), (94, 5), (2, 45),
            (2, 153), (2, 201), (3, 26), (3, 200), (11, 115), (15, 99), (23, 118), (26, 80), (27, 62), (35, 15),
            (50, 16), (14, 40), (17, 24), (21, 107), (25, 63), (65, 3)]
HUB_CLIPS = [("kursi", "Ayat al-Kursi", 2, 255, 255), ("baqarah-end", "The last verses of Al-Baqarah", 2, 285, 286),
             ("kahf-start", "The opening of Al-Kahf", 18, 1, 10), ("imran-end", "The last verses of Al Imran", 3, 190, 200),
             ("nur", "The Verse of Light", 24, 35, 35), ("rahman-servants", "The servants of the Most Merciful", 25, 63, 77),
             ("luqman", "Luqman's advice to his son", 31, 12, 19), ("hashr-end", "The end of Al-Hashr", 59, 21, 24),
             ("tawbah-end", "The end of At-Tawbah", 9, 128, 129), ("musa-dua", "The dua of Musa", 20, 25, 35)]
HUB_VOICES = [("ar.alafasy", "Mishary Rashid Alafasy", "Alafasy"), ("ar.husary", "Mahmoud Khalil Al-Husary", "Al-Husary"),
              ("ar.minshawi", "Muhammad Siddiq Al-Minshawi", "Al-Minshawi"),
              ("ar.abdulbasitmurattal", "Abdul Basit Abdul Samad", "Abdul Basit")]
BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"


def reciter_photo(slug: str) -> bool:
    return (ROOT / "reciters" / "photos" / f"{slug}.webp").exists()


def en_initial(name: str) -> str:
    return re.sub(r"^(Al-|El-)", "", name)[:1].upper()


def verses(n: int) -> str:
    return "1 verse" if n == 1 else f"{n} verses"


def hub_blocks(ctx: Ctx) -> str:
    rail = "".join(
        f'<a class="hub-rec" role="listitem" href="/en/reciters/{r}/"><span class="hub-ring">'
        + (f'<img src="/reciters/photos/{r}.webp" alt="Photo of {esc(ctx.rname(r))}" width="72" height="72" loading="lazy" decoding="async">'
           if reciter_photo(r) else f'<span class="hub-mono is-name">{esc(ctx.rname(r).split()[-1])}</span>')
        + f'</span><span>{esc(ctx.rname(r))}</span></a>' for r in HUB_RECITERS)
    ayat = []
    for s, a in HUB_AYAT:
        text = ctx.quran[s]["ayahs"][a - 1]["text"]
        if a == 1 and s != 1:
            text = text.replace(BASMALA, "", 1).strip()
        slug = ctx.by_number[s]["slug"]
        ayat.append({"s": s, "a": a, "ar": text, "en": ctx.translation[s]["ayahs"][a - 1]["text"],
                     "name": ctx.sname(slug), "slug": slug})
    data = json.dumps({"ayat": ayat, "clips": [list(c) + [ctx.sname(ctx.by_number[c[2]]["slug"])] for c in HUB_CLIPS],
                       "voices": [list(v) for v in HUB_VOICES]}, ensure_ascii=False, separators=(",", ":"))
    data = data.replace("</", "<\\/")
    return (
        '<section class="hub-block" aria-labelledby="hubRecTitle"><div class="hub-head"><h2 id="hubRecTitle">'
        'Featured reciters</h2><a href="/en/reciters/">All reciters <span aria-hidden="true">›</span></a></div>'
        f'<div class="hub-rail" role="list">{rail}</div></section>\n'
        '<section class="dc dc-ayah" id="ayahDay" aria-labelledby="ayahDayTitle"><div class="dc-head">' + DC_BOOK +
        '<h2 class="dc-k" id="ayahDayTitle">Ayah of the day</h2><p class="dc-t" id="ayahDayRef"></p></div>'
        '<div class="dc-body"><p class="dc-verse" id="ayahDayText" lang="ar" dir="rtl">&#8203;</p>'
        '<p class="dc-tafsir" id="ayahDayTafsir"></p><div class="dc-acts">'
        '<button type="button" class="dc-btn dc-main" id="ayahDayPlay" disabled>Listen to the ayah</button><button type="button" class="dc-btn" id="ayahDayImg" disabled>Share as image</button>'
        '<a class="dc-btn" id="ayahDayRead" href="/en/surahs/">Read the surah</a></div>'
        '<p class="dc-src">Translation: Pickthall · Text: Madinah Mushaf (Tanzil)</p></div></section>\n'
        '<section class="hub-block" id="hubClips" aria-labelledby="hubClipsTitle"><div class="hub-head">'
        '<h2 id="hubClipsTitle">Short clips</h2><div class="chips hub-clip-voices" role="group" '
        'aria-label="Choose the reciter for the clips" id="clipVoices"></div></div>'
        '<div class="hub-clips" id="clipList" role="list"></div></section>\n'
        f'<script type="application/json" id="hubData">{data}</script>\n')


def en_hub_css() -> str:
    """The Arabic home's hub styles (index.html #hubCss), inline on the English home too."""
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<style id="hubCss">(.*?)</style>', page, re.S)
    return '<style id="hubCss">' + (m.group(1) if m else "") + "</style>"



# The full station list (reciter radios and more), filled at runtime by en-stations.js.
ALL_STATIONS = ('<section class="box enx" id="enAllStations" aria-labelledby="enxTitle"><div class="enx-head">'
                '<h2 id="enxTitle">All Quran stations</h2><span class="enx-count"></span></div>'
                '<p class="enx-sub">Stations that play around the clock: reciter radios (Hafs narration only), plus adhkar and hadith stations such as Sahih al-Bukhari and Sahih Muslim. Each row says which kind it is.</p>'
                '<input class="enx-q" type="search" placeholder="Search a reciter or station" aria-label="Search the stations">'
                '<p class="enx-note">Loading the stations…</p><ul class="enx-list" aria-busy="true">' + '<li class="enx-sk" aria-hidden="true"></li>' * 6 + '</ul>'
                '<button type="button" class="enx-more" hidden>Show more stations</button></section>\n')
ENX_JS = '<script src="/en-stations.js?v={{v:/en-stations.js}}" defer></script>'

def radio_device(ctx: Ctx) -> str:
    first = HERO_STATIONS[0][1:]
    chev = lambda d: (f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
                      f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{d}"/></svg>')
    streams = data_streams()
    cards = "".join(
        f'<div class="station-fav"><button class="st" type="button" data-st="{sid}" aria-pressed="false" '
        f'data-stream="{esc(streams[sid])}" data-eyebrow="Live · {esc(tag)}" '
        f'data-title="{esc(full)}" data-sub="{esc(note)}"><span class="sr-only">Play </span>'
        f'<span class="st-emblem" aria-hidden="true">{esc(name[:1])}</span>'
        f'<span class="flag">{esc(tag)}</span><h3>{esc(name)}</h3><small>{esc(note)}</small>'
        f'<span class="mini pi">{PLAY_SVG}</span></button></div>'
        for sid, _page, tag, name, note, full in HERO_STATIONS)
    tiles = "".join(f'<a class="discover-card" href="{h}"><span aria-hidden="true">{discover_icon(ar)}</span>'
                    f'<b>{esc(t)}</b></a>' for h, t, ar in DISCOVER)
    return (
        '<!--en-radio-->\n<section class="view" id="v-radio" aria-label="Live Quran radio">\n'
        '<p class="radio-basmala" lang="ar" aria-label="In the name of Allah, the Most Gracious, the Most Merciful">﷽</p>\n'
        + hub_hello() +
        '<div class="niche" id="hero"><div class="radio-front"><div class="radio-display">'
        f'<div class="eyebrow" id="heroEyebrow">Live · {esc(first[1])}</div>'
        f'<div class="now-title" id="heroTitle">{esc(first[4])}</div>'
        f'<div class="now-sub" id="heroSub">{esc(first[3])}</div>'
        '<div class="radio-station-controls" role="group" aria-label="Change station">'
        f'<button type="button" id="radioPrev" aria-label="Previous station">{chev("m14 6-6 6 6 6")}</button>'
        '<span>Change station</span>'
        f'<button type="button" id="radioNext" aria-label="Next station">{chev("m10 6 6 6-6 6")}</button></div>'
        '</div><div class="radio-speaker" aria-hidden="true"><span></span></div></div>'
        '<div class="radio-console">'
        f'<button class="big" id="heroBtn" type="button" aria-label="Play the radio" aria-describedby="heroTitle">{PLAY_SVG}</button>'
        '<div class="radio-console-copy"><span class="radio-brand" lang="ar">سَكِينَة</span><span class="radio-status">'
        '<span class="radio-live-light" aria-hidden="true"></span><span class="status" id="heroStatus">Ready</span></span></div>'
        '<span class="hero-action" id="heroAction">Play the radio</span>'
        '<button type="button" class="radio-knob" id="radioVolumeBtn" role="slider" aria-label="Volume, turn the knob" '
        'aria-valuemin="0" aria-valuemax="100" aria-valuenow="90" title="Turn the knob to change the volume"></button></div>'
        '<div class="radio-volume-panel" id="radioVolumePanel" hidden><p id="radioVolumeHint">Use the volume buttons '
        'on your iPhone to change the volume.</p></div>'
        '<button class="link-btn" id="retryBtn" type="button" hidden>Try again</button></div>\n'
        '<section class="discover" aria-labelledby="discoverTitle"><div class="discover-heading">'
        f'<h2 id="discoverTitle">Quick access</h2></div><div class="discover-grid discover-tools" aria-label="Shortcuts">{tiles}</div></section>\n'
        '<div class="sh" id="stationsHeading"><h2>Holy Quran radio stations</h2><p>Live day and night from Cairo, Riyadh, '
        'Abu Dhabi, Sharjah, Makkah, Muscat and Tunis <span class="st-total" id="stTotal" hidden></span></p></div>\n'
        '<div class="tuner" id="tuner" aria-hidden="true"><span class="tuner-scale"></span><i class="tuner-needle"></i></div>'
        f'<div class="stations" id="stations">{cards}</div>\n'
        + hub_blocks(ctx) + home_extras() + '</section>\n<!--/en-radio-->\n')


# English-only touches for the home: the clips sit after the day's ayah, as the Arabic home's order
# has no place for them; the shortcut tiles take the English labels' width.
EN_HOME_GUARD = '<script>/* Dec 27 regression guard: the date pill is filled before the page scripts run.\n   The date pill used to stand empty until home-hub ran. */\n(function(){try{var el=document.getElementById("hubDate");if(el&&!el.textContent.replace(/\\u200b/g,"").trim()){var d=new Date(),tz=null;try{tz=JSON.parse(localStorage.getItem("sakina:cityTz")||"null")}catch(e){}\nvar out="",g="";try{out=new Intl.DateTimeFormat("en-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric",timeZone:tz||undefined}).format(d)}catch(e){try{out=new Intl.DateTimeFormat("en-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}).format(d)}catch(e2){}}\ntry{g=new Intl.DateTimeFormat("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:tz||undefined}).format(d)}catch(e){}\nif(!out&&!g)g=d.getDate()+"/"+(d.getMonth()+1)+"/"+d.getFullYear();\nel.textContent=[out,g].filter(Boolean).join(" · ");}}catch(e){}\n/* Dec 31 (his report from Google): the English home loads no app router, so the tab-switch guard copied from the Arabic home held every tap on Radio, Quran, Ruqyah, Adhkar and Prayer and only changed the hash. The links now open their pages. */\n})();</script>'
EN_HOME_CSS = ('<style id="enHomeCss">#v-radio>#hubClips{order:10}#v-radio>#ayahDay{order:9}'
               '#v-radio .discover-tools .discover-card b{font-size:.82rem;line-height:1.25}'
               'a.hub-search,a.hub-search *{text-decoration:none;color:inherit}a.hub-search small{color:var(--dim)}'
               # English times ("12:22 PM") are wider than the Arabic ones: on wide screens give the times column more room.
               '@media(min-width:760px){.scene{grid-template-columns:minmax(0,1fr) minmax(340px,1fr)!important}'
               '.scene .hub-prayers .hp span{font-size:.76rem!important}}</style>')


def build_radio(ctx: Ctx) -> list[dict]:
    pages = [make_page(
        ctx, path="en/radio", alt="radio", page_type="CollectionPage",
        title="Live Quran Radio Stations | Sakina",
        description="Listen live to Holy Quran Radio from Cairo, Riyadh, Abu Dhabi, Sharjah, Makkah, Muscat and "
                    "Tunis, continuous recitations and Ruqyah Radio. Free, with no ads.",
        h1="Live Quran Radio Stations",
        intro="<p>Pick a station to listen live to Holy Quran Radio from Cairo, Riyadh, Abu Dhabi, Sharjah, Makkah, "
              "Muscat or Tunis, or open the Ruqyah Radio. The stream only connects when you press play.</p>",
        body=station_cards(ctx) + ALL_STATIONS, head_extra=[ENX_JS], trail=[HOME_TRAIL, (None, "Radio")],
        cta=CTA.format(text="All the stations in one place, with a sleep timer and lock-screen controls",
                       href="/en/#hero"),
        links=[("/en/", "Sakina Quran"), ("/en/radio/cairo/", "Holy Quran Radio Cairo"),
               ("/en/ruqyah/", "Ruqyah")],
        sitemap=ar_sitemap(ctx, "radio"))]
    for slug in RADIO_ORDER:
        st = ctx.en["radio"][slug]
        src = station_stream(ctx, slug)
        fm = ""
        if st.get("fm"):
            fm = (f'<section class="box"><h2>{esc(st["name"])} frequency</h2><p>In {esc(st["fm_area"])} you can '
                  f'tune in on <b dir="ltr">{esc(st["fm"])}</b>. To listen online, use the live player at the top '
                  'of this page, no radio needed.</p></section>')
        player = audio(src) if not re.search(r"\.m3u8(\?|$)", src) else (
            f'<div class="grid"><div class="card station-card"><a href="/en/radio/"><b>{esc(st["name"])}</b><small>{esc(st["summary"])}</small></a>'
            f'<button class="station-play" type="button" data-play-stream="{esc(src)}" aria-pressed="false" aria-label="Play {esc(st["name"])}">{PLAY_SVG}</button></div></div>')
        # design review finding 25: Cairo and Riyadh publish a schedule, so their pages show what is on air now
        air = f'<p class="st-air" data-air="{slug}" hidden></p>' if slug in ("cairo", "riyadh") else ""
        body = (f'<div class="box"><h2>Listen live to {esc(st["name"])}</h2>{player}{air}<p class="note">If the stream stops for a '
                'moment, press play again after a few seconds: it is a live source.</p></div>' + fm
                + f'<section class="box"><h2>What you hear</h2><p>{esc(st["about"])}</p></section>'
                '<section class="box"><h2>Questions</h2><h3>Is it a live broadcast?</h3><p>Yes, the player on '
                'this page uses the station\'s live stream link.</p><h3>Is there a fixed daily schedule?</h3>'
                + ('<p>The programme changes from day to day, so instead of fixed times this page shows what is on air '
                   'now from the station\'s official schedule.</p>' if air else
                   '<p>The programme changes from day to day, so this page does not show fixed times.</p>') +
                '<h3>Does the radio slow down the page?</h3><p>No. Nothing is loaded in advance; the stream only '
                'connects when you press play.</p></section>')
        others = [(f"/en/radio/{o}/", ctx.en["radio"][o]["short"]) for o in RADIO_ORDER if o != slug][:4]
        pages.append(make_page(
            ctx, path=f"en/radio/{slug}", alt=f"radio/{slug}",
            title=f"{st['name']} Live Stream | Sakina",
            description=f"Listen to {st['name']} live, free and with no ads. {st['summary']}"[:160].rstrip(),
            h1=f"{st['name']}: Live Stream",
            intro=f"<p>{esc(st['summary'])} The stream only starts loading when you press play.</p>",
            body=body, trail=[HOME_TRAIL, ("/en/radio/", "Radio"), (None, st["name"])],
            cta=CTA.format(text="All the stations in one place, with a sleep timer and lock-screen controls",
                           href="/en/#hero"),
            links=[("/en/", "Sakina Quran"), ("/en/radio/", "Live Quran radio")] + others,
            preconnect=[(re.match(r"https://[^/]+", src).group(0), False)],
            sitemap=ar_sitemap(ctx, f"radio/{slug}")))
    return pages


def count_en(n: int) -> str:
    return {1: "Once", 2: "Twice"}.get(n, f"{n} times")


ADHKAR_MAIN = ["morning", "evening", "sleep", "after-prayer"]


AR_COUNT_WORDS = {"مرة واحدة": 1, "مرتان": 2}


def parse_ar_count(text: str) -> int:
    text = text.strip()
    if text in AR_COUNT_WORDS:
        return AR_COUNT_WORDS[text]
    digits = re.sub(r"\D", "", text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")))
    return int(digits) if digits else 1


def handwritten_adhkar(ctx: Ctx, slug: str) -> tuple[list[dict], str]:
    """Sections of the four hand-written Arabic pages (morning, evening...)."""
    main = ctx.pages[f"adhkar/{slug}"]["main_html"]
    items = []
    for m in re.finditer(r'<section class="box" id="([^"]+)"><h2>([^<]+)</h2><p class="count">([^<]+)</p>'
                         r'<p class="(quran|dhikr)">(.*?)</p><p class="muted">المصدر: ([^<]+)</p></section>', main, re.S):
        items.append({"id": m.group(1), "title_ar": m.group(2), "count": parse_ar_count(m.group(3)),
                      "cls": m.group(4), "text_ar": m.group(5), "reference_ar": m.group(6)})
    audio_m = re.search(r'<audio[^>]*src="([^"]+)"', main)
    return items, (audio_m.group(1) if audio_m else "")


def build_adhkar(ctx: Ctx) -> list[dict]:
    names = ctx.en["adhkar"]
    for slug in ADHKAR_MAIN:
        items, _ = handwritten_adhkar(ctx, slug)
        ctx.adhkar[slug] = {"texts": items}
    # Dec 30 (live check of #284): the cards say only what each page has, from the same data as the pages
    def has_en(slug):
        items = ctx.adhkar_en.get(slug)
        if not items:
            return "with English translation"
        n, n_tr = len(items), sum(1 for e in items if e.get("translation"))
        return ("with English translation" if n_tr == n else
                f"with English translation for {n_tr} of {n}" if n_tr else "(English translation not added yet)")
    main = "".join(f'<a class="card" href="/en/adhkar/{s}/"><b>{esc(names[s])}</b>'
                   f'<small>{len(ctx.adhkar[s]["texts"])} adhkar in Arabic {has_en(s)}, count and source.</small></a>'
                   for s in ADHKAR_MAIN)
    def adhkar_card(a, note):
        return (f'<a class="card" href="/en/adhkar/{a["slug"]}/"><b>{esc(names[a["slug"]])}</b>'
                f'<small>{note}</small></a>')
    rest = "".join(adhkar_card(a, f"In Arabic {has_en(a['slug'])}, source and count.")
                   for a in ctx.reg["adhkar"]
                   if a["slug"] not in ADHKAR_MAIN
                   and ctx.adhkar[a["slug"]].get("source_kind") not in ("quran", "sunnah", "composite"))
    quran_cards = "".join(adhkar_card(a, "Complete verses in Arabic with Pickthall translation, surah and verse number.")
                          for a in ctx.reg["adhkar"]
                          if ctx.adhkar[a["slug"]].get("source_kind") == "quran")
    pages = [make_page(
        ctx, path="en/adhkar", alt="adhkar", page_type="CollectionPage",
        title="Morning & Evening Adhkar with Counter | Sakina",
        description="Morning, evening, sleep and after-prayer adhkar in Arabic with English translation, a counter and favourites for each dhikr. Free, no ads.",
        h1="Daily Adhkar: Morning, Evening and Sleep",
        intro="<p>The daily adhkar in Arabic, with a counter that keeps your place for today. Each card says whether "
              "its page has an English translation yet.</p>",
        body=(f'<div class="grid">{main}<a class="card" href="/en/tasbih/"><b>Digital tasbih counter</b>'
              '<small>Count Subhan Allah and istighfar to a target, with vibration and today\'s total saved.</small></a>'
              '<a class="card" href="/en/quran-before-sleep/"><b>Quran before sleep</b>'
              '<small>Surahs and verses from the Sunnah, with audio and a sleep timer.</small></a></div>'
              f'<h2>Adhkar and duas from Hisn al-Muslim</h2><div class="grid">{rest}</div>'
              + ('<h2>Comprehensive duas</h2><div class="grid">' + "".join(
                  adhkar_card(a, f"In Arabic {has_en(a['slug'])} and an honest source breakdown for each part.")
                  for a in ctx.reg["adhkar"]
                  if ctx.adhkar[a["slug"]].get("source_kind") == "composite") + '</div>')
              + f'<h2>Duas from the Quran</h2><div class="grid">{quran_cards}</div>'),
        trail=[HOME_TRAIL, (None, "Adhkar")],
        cta=CTA.format(text="The adhkar with a counter and daily reminders", href="/#adhkar"),
        links=[("/en/", "Sakina Quran"), ("/en/ruqyah/", "Ruqyah"), ("/en/prayer-times/", "Prayer times"),
               ("/en/memorization-quiz/", "Memorization quiz"), ("/en/weekly-wird/", "Weekly wird")],
        sitemap={"lastmod": NEW_LASTMOD, "priority": "0.8"})]
    for a in ctx.reg["adhkar"]:
        if a["slug"] not in names or ctx.adhkar.get(a["slug"], {}).get("source_kind") == "sunnah":
            continue  # S11 pages: Arabic only until a licensed English translation exists
        slug, name = a["slug"], names[a["slug"]]
        cat = ctx.adhkar[slug]
        boxes = []
        main_cat = slug in ADHKAR_MAIN
        if main_cat:
            _, aud = handwritten_adhkar(ctx, slug)
            if aud:
                boxes.append(f'<div class="box"><h2>Listen to the {esc(name.lower())}, recited by Mishary Alafasy</h2>'
                             f'{audio(aud)}<p class="muted">Recording by Sheikh Mishary Alafasy from IslamHouse. '
                             'Nothing loads until you press play.</p></div>')
        en_items = ctx.adhkar_en.get(slug, [])
        assert len(en_items) == len(cat["texts"]), f"adhkar-en misaligned: {slug}"
        for i, t in enumerate(cat["texts"], 1):
            sid = t.get("id", f"dhikr-{i}")
            en_title = en_items[i - 1].get("title_en") if i - 1 < len(en_items) else None
            title = (esc(en_title) if en_title
                     else f'<span lang="ar" dir="rtl">{esc(t["title_ar"])}</span>' if t.get("title_ar")
                     else f"{esc(name)} ({i})")
            text = t["text_ar"] if t.get("cls") else esc(t["text_ar"])  # hand-written text is already HTML
            en = en_items[i - 1]
            extra = ""
            if en.get("transliteration"):
                extra += f'<p class="muted"><i>{esc(en["transliteration"])}</i></p>'
            if en.get("translation"):
                extra += f'<p>{esc(en["translation"])}</p>'
            elif cat.get("source_kind") != "quran":
                extra += '<p class="muted">English translation not added yet.</p>'
            boxes.append(f'<section class="box" id="{esc(sid)}"><h2>{title}</h2>'
                         f'<p class="count">{count_en(t["count"])}</p>'
                         f'<p class="{t.get("cls", "dhikr")}" lang="ar" dir="rtl">{text}</p>{extra}'
                         f'<p class="muted">Source: <span lang="ar" dir="rtl">{esc(t["reference_ar"])}</span></p></section>')
        if cat.get("source_kind") == "quran":
            boxes.append('<p class="muted">The verses are complete ayahs in the Uthmani script, Hafs narration '
                         'from Asim, from the <a href="https://tanzil.net/" target="_blank" '
                         'rel="noopener noreferrer">Tanzil Project</a> (CC BY 3.0, unchanged). English translation '
                         'by Mohammed Marmaduke William Pickthall, via Tanzil. A translation gives the meaning; '
                         'it is not a replacement for the Arabic Quran above.</p>')
        elif cat.get("source_kind") == "composite":
            boxes.append('<p class="muted">This dua is composed of parts from different sources; it is not a '
                         'single text from Hisn al-Muslim nor one hadith. The source of each part is stated in '
                         'the source line above, and what is not established from the Prophet ﷺ is not '
                         'attributed to him. English translation prepared for Sakina.</p>')
        else:
            boxes.append('<p class="muted">Arabic texts are from Hisn al-Muslim (Fortress of the Muslim) by '
                         'Dr. Said bin Ali bin Wahf Al-Qahtani, with references as given in the book. English '
                         'translation and transliteration: OpenDua dataset v0.0.5 (opendua.org) by Ihsan Labs at '
                         'the Human Development Fund, CC BY 4.0; Quranic surahs use Pickthall\'s translation.</p>')
        related = {"morning": ["evening", "waking-up", "after-prayer"], "evening": ["morning", "sleep", "istighfar"],
                   "sleep": ["evening", "dreams", "waking-up"], "after-prayer": ["morning", "evening", "istighfar"],
                   "anxiety-sorrow": ["distress", "istighfar", "sleep"], "distress": ["anxiety-sorrow", "debt", "istighfar"],
                   "debt": ["distress", "anxiety-sorrow", "istighfar"], "istighfar": ["salawat", "morning", "evening"],
                   "salawat": ["istighfar", "adhan", "after-prayer"], "waking-up": ["morning", "clothes", "rooster-donkey", "wudu"],
                   "wudu": ["mosque", "adhan", "after-prayer"], "mosque": ["adhan", "wudu", "home"],
                   "adhan": ["mosque", "after-prayer", "salawat"], "home": ["travel", "clothes", "toilet", "rooster-donkey"],
                   "travel": ["home", "entering-market", "rain"], "food": ["home", "travel", "istighfar"],
                   "rain": ["wind-thunder", "dua-for-rain-seeking", "new-moon"], "visiting-sick": ["dua-for-pain", "sneezing", "condolence"],
                   "condolence": ["calamity", "visiting-graves", "dua-for-deceased"], "anger": ["istighfar", "anxiety-sorrow", "salawat"],
                   "dreams": ["sleep", "evening", "istighfar"], "qunut-witr": ["sleep", "istighfar", "after-prayer"],
                   "istikhara": ["distress", "anxiety-sorrow", "istighfar"], "entering-market": ["travel", "home", "debt"],
                   "opening-dua": ["dua-in-sujud", "dua-after-tashahhud", "adhan"],
                   "dua-in-sujud": ["opening-dua", "dua-after-tashahhud", "qunut-witr"],
                   "dua-after-tashahhud": ["dua-in-sujud", "istighfar", "after-prayer"],
                   "dua-for-newborn-children": ["dua-for-parents", "dua-for-marriage", "morning"],
                   "dua-for-marriage": ["dua-for-newborn-children", "dua-for-parents", "istikhara"],
                   "dua-for-deceased": ["visiting-graves", "condolence", "dua-for-parents"],
                   "dua-breaking-fast": ["food", "new-moon", "rain"],
                   "dua-for-rain-seeking": ["rain", "istighfar", "distress"],
                   "virtues-of-tasbih": ["salawat", "istighfar", "morning"],
                   "hajj-umrah-duas": ["travel", "dua-for-parents", "istighfar"],
                   "dua-when-difficult": ["distress", "anxiety-sorrow", "istikhara"],
                   "kaffarat-al-majlis": ["istighfar", "salawat", "anger"],
                   "dua-for-parents": ["dua-for-newborn-children", "dua-for-deceased", "dua-for-rizq"],
                   "dua-for-rizq": ["debt", "dua-for-parents", "entering-market"],
                   "dua-surrender-overthinking": ["anxiety-sorrow", "distress", "istikhara"],
                   "dua-for-pain": ["visiting-sick", "distress", "anxiety-sorrow"],
                   "rooster-donkey": ["waking-up", "home", "morning"],
                   "clothes": ["waking-up", "home", "morning"],
                   "toilet": ["home", "wudu", "waking-up"],
                   "wind-thunder": ["rain", "dua-for-rain-seeking", "travel"],
                   "new-moon": ["rain", "dua-breaking-fast", "morning"],
                   "sneezing": ["visiting-sick", "food", "kaffarat-al-majlis"],
                   "calamity": ["condolence", "dua-for-deceased", "istighfar"],
                   "visiting-graves": ["dua-for-deceased", "condolence", "istighfar"]}
        others = [(f"/en/adhkar/{o}/", names[o]) for o in related.get(slug, ADHKAR_MAIN) if o != slug and o in names][:4]
        # Ring-link next two registry categories (mirrors Arabic): Dec 30
        # Hisn categories are in no curated map and sat at indegree 2.
        order = list(names)
        if slug in order:
            i = order.index(slug)
            for k in (1, 2):
                o = order[(i + k) % len(order)]
                if (f"/en/adhkar/{o}/", names[o]) not in others:
                    others.append((f"/en/adhkar/{o}/", names[o]))
        n = len(cat["texts"])
        # Dec 29 audit: titles and intros promised a translation and transliteration
        # that some pages lack (e.g. Wearing Clothes), and composite duas were
        # introduced as "from Hisn al-Muslim". Say only what the page has.
        n_tr = sum(1 for e in en_items if e.get("translation"))
        n_tl = sum(1 for e in en_items if e.get("transliteration"))
        if n_tr == n and n_tl == n:
            has = "with English translation and transliteration"
        elif n_tr == n:
            has = "with English translation"
        elif n_tr:
            has = f"with English translation for {n_tr} of {n}"
        else:
            has = "(English translation not added yet)"
        from_hisn = (not main_cat and cat.get("source_kind") not in ("quran", "sunnah", "composite"))
        titles = ((f"{name} with Counter and Translation | Sakina",
                   f"{name} in Arabic with English Translation | Sakina",
                   f"{name} with English Translation | Sakina", f"{name} | Sakina")
                  if n_tr == n else
                  (f"{name} in Arabic with Counter | Sakina", f"{name} in Arabic | Sakina", f"{name} | Sakina"))
        pages.append(make_page(
            ctx, path=f"en/adhkar/{slug}", alt=f"adhkar/{slug}",
            title=titles,
            description=((f"{name}: {n} complete verses of the Quran in Arabic with Pickthall's English "
                          "translation, each with its surah and verse number. Free, with no ads.",
                          f"{name}: {n} complete Quranic verses in Arabic with Pickthall's English translation.")
                         if cat.get("source_kind") == "quran" else
                         (f"{name}: {n} {'dhikr' if n == 1 else 'adhkar'} in Arabic {has}, "
                          "each with count, source, a counter and favourites. Free, no ads.",
                          f"{name}: {n} {'dhikr' if n == 1 else 'adhkar'} in Arabic {has}, "
                          "count and source.")),
            h1=name,
            intro=(f"<p>{n} complete verses of the Quran in their original Arabic with Pickthall's English "
                   "translation, each with its surah and verse number, to read and make dua with.</p>"
                   if cat.get("source_kind") == "quran" else
                   f"<p>{n} {'dhikr' if n == 1 else 'adhkar'} {'from Hisn al-Muslim ' if from_hisn else ''}in their original Arabic {has}, "
                   "each with how many times to say it and its source. Tap the "
                   "counter under each one; your progress is kept for today.</p>"),
            body="".join(boxes), trail=[HOME_TRAIL, ("/en/adhkar/", "Adhkar"), (None, name)],
            cta=CTA.format(text="The adhkar with a counter and daily reminders", href="/#adhkar"),
            links=[("/en/", "Sakina Quran"), ("/en/adhkar/", "Daily adhkar")] + others,
            sitemap=({"lastmod": NEW_LASTMOD, "priority": None} if slug in NEW_ADHKAR
                     else ar_sitemap(ctx, f"adhkar/{slug}"))))
    return pages


PRAYER_EN = ("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")
MONTH_EN = ["January", "February", "March", "April", "May", "June", "July",
            "August", "September", "October", "November", "December"]
WEEKDAY_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _to12_en(hhmm: str) -> str:
    hh, mm = (int(x) for x in hhmm.split(":"))
    return f"{((hh + 11) % 12) + 1}:{mm:02d} {'PM' if hh >= 12 else 'AM'}"


def prayer_prerender(slug: str, city: str):
    """Dated/timed title, description and visible cards from the same stored
    times the Arabic city pages prerender (scripts/prayer_render.py), so the
    English twin is not a bare 'loading' page for crawlers. Returns None when
    no stored times exist for the city."""
    import datetime as _dt
    f = DATA / "prayer-times.json"
    if not f.exists():
        return None
    entry = json.loads(f.read_text(encoding="utf-8"))["cities"].get(slug)
    if not entry:
        return None
    today = next((d for d in entry["days"] if d["date"] == entry["date"]), None)
    if not today:
        return None
    g = _dt.date.fromisoformat(entry["date"])
    dm = f"{g.day} {MONTH_EN[g.month - 1]}"
    dmy = f"{dm} {g.year}"
    wd = WEEKDAY_EN[g.weekday()]
    times = {k: _to12_en(today["timings"][k]) for k in PRAYER_EN}
    listing = ", ".join(f"{k} {times[k]}" for k in PRAYER_EN)
    # fixed title, date stays on the page (same rule as the Arabic pages, Dec 23)
    title = fit((f"Prayer Times in {city} | Sakina", f"Prayer Times in {city}"), 60)
    # evergreen (Dec 26): no date or day's times in the description, so search results never show a stale day
    desc = fit((f"Prayer times in {city} today: Fajr, Dhuhr, Asr, Maghrib and Isha, with sunrise, qibla direction and this month's table, updated every day.",
                f"Prayer times in {city} today, with sunrise, qibla direction and this month's table, updated every day."), 160)
    h = today["hijri"]
    status = f"{h['day']} {h['month_en']} {h['year']} AH (Umm al-Qura calendar) · {dmy}"
    dd = f"{g.day:02d}-{g.month:02d}-{g.year}"
    card_list = []
    for i, k in enumerate(PRAYER_EN):
        card_list.append(f'<div class="time" data-p="{k}" data-t="{today["timings"][k]}"><b>{k}</b>'
                         f'<span>{times[k]}</span><small class="left" aria-live="off"></small></div>')
        sunrise = today["timings"].get("Sunrise")
        if i == 0 and sunrise:
            card_list.append(f'<div class="time minor" data-p="Sunrise" data-t="{sunrise}"><b>Sunrise</b>'
                             f'<span>{_to12_en(sunrise)}</span><small class="left" aria-live="off"></small></div>')
    cards = "".join(card_list)
    summary = (f'<p id="prayerSummary">Prayer times in {esc(city)} today, {wd} {dmy}: '
               f'{esc(listing)}.</p>')
    cols = [PRAYER_EN[0], "Sunrise", *PRAYER_EN[1:]] if any(
        "Sunrise" in d["timings"] for d in entry["days"]) else list(PRAYER_EN)
    head = "<tr><th>Day</th><th>Hijri (Umm al-Qura)</th>" + "".join(f"<th>{k}</th>" for k in cols) + "</tr>"
    rows = []
    for d in entry["days"]:
        cur = ' aria-current="date"' if d["date"] == entry["date"] else ""
        cells = "".join(f"<td>{_to12_en(d['timings'][k]) if k in d['timings'] else '—'}</td>" for k in cols)
        rows.append(f"<tr{cur}><td>{int(d['date'][8:])}</td>"
                    f"<td>{d['hijri']['day']} {esc(d['hijri']['month_en'])}</td>{cells}</tr>")
    month = (f'<div id="monthlyTimes" data-month="{dd[3:]}"><div class="monthly-wrap">'
             f'<table class="monthly"><thead>{head}</thead><tbody>{"".join(rows)}</tbody>'
             "</table></div></div>")
    return {"title": title, "desc": desc, "status": status, "dd": dd,
            "cards": cards, "summary": summary, "month": month,
            "date": entry["date"]}


def build_prayer(ctx: Ctx) -> list[dict]:
    cities = ctx.en["prayer_cities"]
    raw_cities = json.loads((DATA / "prayer-cities.json").read_text(encoding="utf-8"))
    city_cfg = {c["slug"]: c for group in ("existing", "proposed", "added_2026_12_20")
                for c in raw_cities.get(group, [])}
    cards = "".join(f'<a class="card" href="/en/prayer-times/{c["slug"]}/"><b><span class="sr-only">Prayer times in </span>'
                    f'{esc(cities[c["slug"]]["name"])}</b><small>{esc(cities[c["slug"]]["country"])}</small></a>'
                    for c in ctx.reg["prayer_cities"])
    pages = [make_page(
        ctx, path="en/prayer-times", alt="prayer-times", page_type="CollectionPage",
        title="Prayer Times Today, Sunrise & Qibla | Sakina",
        description="Today's prayer times and sunrise in Cairo, Dubai, Riyadh, Makkah and more cities, with a next-prayer countdown and qibla direction.",
        h1="Prayer Times Today by City",
        intro="<p>Choose a city to see today's times for Fajr, Dhuhr, Asr, Maghrib and Isha.</p>",
        body=f'<section><h2>All cities</h2><div class="grid">{cards}</div></section>',
        trail=[HOME_TRAIL, (None, "Prayer times")],
        cta=CTA.format(text="Prayer times with adhan alerts in the Sakina app", href="/#prayer"),
        links=[("/en/", "Sakina Quran"), ("/en/adhkar/", "Daily adhkar")],
        sitemap={"lastmod": NEW_LASTMOD, "priority": "0.8"})]
    for c in ctx.reg["prayer_cities"]:
        slug = c["slug"]
        city, country = cities[slug]["name"], cities[slug]["country"]
        ar = ctx.pages[f"prayer-times/{slug}"]["main_html"]
        near = [h for h in re.findall(r'<a href="/prayer-times/([^/"]+)/">', ar) if h in cities and h != slug][:6]
        near_links = "".join(f'<a href="/en/prayer-times/{h}/">{esc(cities[h]["name"])}</a>' for h in near)
        cfg = city_cfg.get(slug, {})
        method_en = cfg.get("aladhan_method", {}).get("name_en", "")
        school_en = ", with Asr calculated by the Hanafi school" if cfg.get("school") == 1 else ""
        method_note = (f"Calculation method: {esc(method_en)}{school_en}. Hijri dates use the Umm al-Qura calendar. "
                       "Times may differ by a minute or two from the official calendar or your local mosque's adhan."
                       if method_en else
                       f"The times are calculated with the method Sakina uses for {esc(city)}, and Hijri dates use the "
                       "Umm al-Qura calendar, so they may differ slightly from the local calendar or the adhan of a "
                       "nearby mosque.")
        # Medium/low-medium confidence in prayer-cities.json = no dedicated
        # AlAdhan method for this city; the Arabic pages already carry this
        # approximation note, the English twins now say it too.
        approx_note = ""
        if "medium" in str(cfg.get("method_confidence", "")):
            approx_note = (f'<p class="muted">Note: AlAdhan has no dedicated calculation method for '
                           f'{esc(city)}, so the closest available method is used as an approximation; '
                           'times may differ from the official local calendar, so check your local '
                           "calendar or your nearby mosque's adhan.</p>")
        pre = prayer_prerender(slug, city)
        if pre:
            times_box = (f'<div class="muted" id="status" data-city="{esc(city)}">{esc(pre["status"])}</div>'
                         + f'<div class="times" id="times" data-date="{pre["dd"]}">{pre["cards"]}</div>'
                         + pre["summary"])
            month_box = pre["month"]
        else:
            times_box = (f'<div class="muted" id="status" data-city="{esc(city)}">'
                         'Loading prayer times…</div><div class="times" id="times"></div>')
            month_box = '<div id="monthlyTimes"><p class="muted">Preparing this month\'s table…</p></div>'
        body = (f'<section class="box"><h2>Today\'s prayer times</h2>' + times_box
                + f'<p class="muted">{method_note}</p></section>'
                f'<section class="box"><h2>About prayer times in {esc(city)}</h2><p>This page shows today\'s five '
                f'daily prayer times in {esc(city)}, {esc(country)}: Fajr, Dhuhr, Asr, Maghrib and Isha, in local '
                'time. They are loaded when you open the page from the AlAdhan service using the city\'s '
                'coordinates, together with today\'s Hijri date (Umm al-Qura calendar), so there is no fixed table that can go out of '
                f'date.</p>{approx_note}<details class="monthly-shell"><summary>Prayer times in {esc(city)} this month</summary>'
                + month_box + '</details></section>'
                f'<section class="box"><h2>Questions</h2><h3>Do the prayer times in {esc(city)} change every day?</h3>'
                '<p>Yes. Today\'s data is loaded each time you open the page.</p><h3>Which prayers are shown?</h3>'
                '<p>Fajr, Dhuhr, Asr, Maghrib and Isha.</p>'
                + (f'<h3>Which calculation method is used for {esc(city)}?</h3><p>{esc(method_en)}{school_en}.</p>'
                   if method_en else "") + '</section>'
                + (f'<section class="box"><h2>Other cities</h2><div class="links">{near_links}</div></section>'
                   if near_links else ""))
        pages.append(make_page(
            ctx, path=f"en/prayer-times/{slug}", alt=f"prayer-times/{slug}",
            title=pre["title"] if pre else f"Prayer Times Today in {city} | Sakina",
            description=pre["desc"] if pre else (
                f"Today's prayer times in {city}: Fajr, sunrise, Dhuhr, Asr, Maghrib and Isha, with countdown, qibla direction and this month's table."),
            h1=f"Prayer Times Today in {city}",
            intro=f"<p>This page shows the current prayer times in {esc(city)} when you open it: Fajr, Dhuhr, "
                  "Asr, Maghrib and Isha.</p>",
            body=body, trail=[HOME_TRAIL, ("/en/prayer-times/", "Prayer times"), (None, city)],
            cta=CTA.format(text="Prayer times with adhan alerts in the Sakina app", href="/#prayer"),
            links=[("/en/", "Sakina Quran"), ("/en/prayer-times/", "Prayer times"), ("/en/adhkar/", "Daily adhkar")],
            preconnect=[("https://api.aladhan.com", False)],
            sitemap={"lastmod": pre["date"] if pre else WAVE2_LASTMOD, "priority": None}))
    return pages


RUQYAH = [  # (title, reference, surah, first ayah, last ayah)
    ("Surah Al-Fatiha", "Al-Fatiha 1–7", 1, 1, 7),
    ("Ayat al-Kursi", "Al-Baqarah 255", 2, 255, 255),
    ("The last two verses of Surah Al-Baqarah", "Al-Baqarah 285–286", 2, 285, 286),
    ("Surah Al-Ikhlas", "Al-Ikhlas 1–4", 112, 1, 4),
    ("Surah Al-Falaq", "Al-Falaq 1–5", 113, 1, 5),
    ("Surah An-Nas", "An-Nas 1–6", 114, 1, 6),
]


def build_misc(ctx: Ctx) -> list[dict]:
    pages = []
    # Ruqyah
    parts = []
    for title, ref, s, a1, a2 in RUQYAH:
        ayahs = " ".join(f'{esc(a["text"])} ﴿{ar_num(a["n"])}﴾' for a in ctx.quran[s]["ayahs"] if a1 <= a["n"] <= a2)
        parts.append(f'<h3>{esc(title)} <small class="muted">({esc(ref)})</small></h3>'
                     f'<p class="quran" lang="ar" dir="rtl">{ayahs}</p>')
    body = ('<section class="box"><h2>Verses and surahs of the ruqyah</h2>'
            '<p><a data-open-ar="1" href="/#ruqyah">Start the ruqyah in the Sakina player →</a></p><ul>'
            + "".join(f"<li>{esc(t)}</li>" for t, *_ in RUQYAH)
            + '</ul></section><p>Sakina has a ruqyah section that brings reading and listening together, with a choice of reciter '
              'and repeat options, all on one page.</p>'
            '<section class="box"><h2>The ruqyah from the Quran, in Arabic</h2><p>The verses are read in this '
            'order, and the last three surahs (Al-Ikhlas, Al-Falaq and An-Nas) are repeated three times.</p>'
            + "".join(parts)
            + '<p class="muted">Quran text: Uthmani script, Hafs narration, from the '
            '<a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">Tanzil Project</a> '
            '(CC BY 3.0), unchanged.</p></section>'
            '<section class="box"><h2>Listen to the ruqyah</h2><p>You can also listen to a continuous ruqyah '
            'stream on <a href="/en/radio/ruqyah/">Ruqyah Radio</a>.</p></section>')
    pages.append(make_page(
        ctx, path="en/ruqyah", alt="ruqyah",
        title="Ruqyah Shariah | Read and Listen to Quranic Ruqyah",
        description="The ruqyah from the Holy Quran: Al-Fatiha, Ayat al-Kursi, the end of Al-Baqarah and the last "
                    "three surahs, in Arabic, with a player to listen and repeat.",
        h1="Ruqyah from the Quran: Read and Listen",
        intro="<p>Read and listen to the ruqyah, with a choice of reciter and repeat options.</p>",
        body=body, trail=[HOME_TRAIL, (None, "Ruqyah")],
        cta=CTA.format(text="The ruqyah with a reciter of your choice and repeat", href="/#ruqyah"),
        links=[("/en/", "Sakina Quran"), ("/en/radio/ruqyah/", "Ruqyah Radio"), ("/en/adhkar/", "Daily adhkar")],
        sitemap=ar_sitemap(ctx, "ruqyah")))

    # Quran
    qmain = ctx.pages["quran"]["main_html"]
    popular_r = [r for r in re.findall(r'<a href="/reciters/([^/"]+)/">', qmain) if r in ctx.reciters][:16]
    rlinks = "".join(f'<a href="/en/reciters/{r}/">{esc(ctx.rname(r))}</a>' for r in dict.fromkeys(popular_r))
    slinks = "".join(f'<a href="/en/surahs/{s}/">Surah {esc(ctx.sname(s))}</a>' for s in POPULAR_SURAHS)
    pages.append(make_page(
        ctx, path="en/quran", alt="quran",
        title="Read and Listen to the Holy Quran Online | Sakina",
        description="Read the Holy Quran in the Madinah Mushaf and listen to every surah by well-known reciters "
                    "in the Hafs narration. Free, with no ads and no account.",
        h1="Read and Listen to the Holy Quran",
        intro=('<p>Read the Holy Quran in the electronic Mushaf, or choose a surah and a reciter to listen from the '
               'pages below.</p><p class="quran-entries"><a class="chip primary" href="/en/mushaf/">Open the '
               'Madinah Mushaf</a> <a class="chip" href="/en/memorization-quiz/">Memorization quiz</a> <a class="chip" href="/en/weekly-wird/">Weekly wird</a> <a class="chip" href="/en/progress/">My progress</a></p>'),
        body=(f'<section><h2>Well-known reciters</h2><div class="links">{rlinks}</div>'
              '<p><a href="/en/reciters/">All reciters →</a></p></section>'
              f'<section><h2>Popular surahs</h2><div class="links">{slinks}</div>'
              '<p><a href="/en/surahs/">All 114 surahs →</a></p></section>'
              '<section><h2>Surahs in English translation</h2><p>Every surah page carries the full English '
              'translation by Pickthall, verse by verse, next to the Arabic text:</p><div class="links">'
              + "".join(f'<a href="/en/surahs/{s}/#translation">Surah {esc(ctx.sname(s))} in English</a>'
                        for s in ("al-kahf", "ya-sin", "al-mulk", "ar-rahman", "al-baqarah", "al-fatiha"))
              + '</div></section>'
              '<section><h2>Daily adhkar, sleep and radio</h2><div class="links">'
              '<a href="/en/adhkar/morning/">Morning adhkar</a>'
              '<a href="/en/adhkar/evening/">Evening adhkar</a>'
              '<a href="/en/quran-before-sleep/">Quran before sleep</a>'
              '<a href="/en/radio/cairo/">Holy Quran Radio Cairo, live</a></div></section>'),
        trail=[HOME_TRAIL, (None, "The Holy Quran")],
        cta=CTA.format(text="The whole Quran by more than 240 reciters, with continuous play", href="/#quran"),
        links=[("/en/", "Sakina Quran"), ("/en/surahs/", "Surahs"), ("/en/reciters/", "Reciters")],
        sitemap=wave_sitemap(ctx, "quran")))

    # Quran before sleep
    sleep_items = [
        (["/en/surahs/as-sajdah/", "As-Sajdah", "/en/surahs/al-mulk/", "Al-Mulk", "32,67"], "Surah As-Sajdah and Surah Al-Mulk",
         "The Prophet ﷺ would not sleep until he had recited Alif Lam Mim Tanzil (As-Sajdah) and Tabarak "
         "(Al-Mulk).", "Jami at-Tirmidhi 2892, graded sahih by Al-Albani; some scholars question its chain."),
        (["/en/surahs/al-isra/", "Al-Isra", "/en/surahs/az-zumar/", "Az-Zumar", "17,39"], "Surah Al-Isra and Surah Az-Zumar",
         "The Prophet ﷺ would not sleep until he had recited Bani Isra'il (Al-Isra) and Az-Zumar.",
         "Jami at-Tirmidhi 2920, graded hasan by At-Tirmidhi and sahih by Al-Albani."),
        ("/en/surahs/al-kafirun/", "Surah Al-Kafirun",
         "The Prophet ﷺ said: recite Al-Kafirun, then sleep at its end, for it is a declaration of freedom "
         "from shirk.", "Sunan Abi Dawud 5055, graded sahih by Al-Albani."),
    ]
    verse_items = [
        ("/en/surahs/al-baqarah/#ayah-255", "Ayat al-Kursi",
         "Whoever recites it on going to bed has a guardian from Allah, and no devil comes near him until morning.",
         "Sahih al-Bukhari 5010."),
        ("/en/surahs/al-baqarah/#ayah-285", "The last two verses of Surah Al-Baqarah (2:285-286)",
         "Whoever recites the last two verses of Surah Al-Baqarah at night, they will suffice him.",
         "Sahih al-Bukhari 5009 and Sahih Muslim 807."),
        (["/en/surahs/al-ikhlas/", "Al-Ikhlas", "/en/surahs/al-falaq/", "Al-Falaq", "/en/surahs/an-nas/", "An-Nas", "112,113,114"], "Al-Ikhlas, Al-Falaq and An-Nas",
         "On going to bed, the Prophet ﷺ would cup his hands, blow into them and recite these three surahs, then "
         "wipe as much of his body as he could, three times.", "Sahih al-Bukhari 5017."),
    ]

    def sleep_head(h, t):
        # one link per surah, plus one that plays the group in order (Mishary Alafasy, Hafs)
        if isinstance(h, str):
            return f'<a href="{h}"><b>{esc(t)}</b></a>'
        links = " · ".join(f'<a href="{h[i]}">{esc(h[i + 1])}</a>' for i in range(0, len(h) - 1, 2))
        return f'<b>{esc(t)}</b> · {links} · <a href="/?reciter=123&amp;moshaf=123&amp;surahs={h[-1]}#quran" lang="en">Play {"both" if len(h) == 5 else "them in order"} in the player ▶</a>'
    def sleep_list(items):
        return '<ul class="sleep-list">' + "".join(
            f'<li>{sleep_head(h, t)}<br>{esc(x)}<br><small class="muted">Source: {esc(s)}</small></li>'
            for h, t, x, s in items) + "</ul>"
    sleep_page = make_page(
        ctx, path="en/quran-before-sleep", alt="quran-before-sleep",
        title="Quran Before Sleep: Surahs from the Sunnah | Sakina",
        description="Quran to recite before sleep from the Sunnah: Al-Mulk, As-Sajdah, Ayat al-Kursi, the end of "
                    "Al-Baqarah and the last three surahs, with a sleep timer.",
        h1="Quran Before Sleep",
        intro=(SLEEP_SKY + "<p>Surahs and verses the Prophet ﷺ recited or recommended before sleep, each with its "
               "source in the books of hadith, and links to listen to them by well-known reciters with a timer "
               "that stops the recitation after you fall asleep.</p>"),
        body=('<section class="box"><h2>Surahs to recite before sleep</h2>' + sleep_list(sleep_items)
              + '<p><a class="btn" href="/?reciter=123&amp;moshaf=123&amp;surahs=32,67,112,113,114#quran">'
              'Bedtime set: As-Sajdah, Al-Mulk and the last three surahs in order ▶</a></p>'
              '<p class="muted">Recited by Mishary Alafasy. The player opens in the Arabic app, where you can '
              'pick another reciter.</p></section>'
              '<section class="box"><h2>Verses and adhkar before sleep</h2>' + sleep_list(verse_items)
              + '<p><a href="/en/adhkar/sleep/">The sleep adhkar in full Arabic text →</a></p></section>'
              '<section class="box"><h2>Listen to the Quran before sleep</h2><p>Pick a surah and a reciter whose '
              'voice you find calming, start the recitation and set the sleep timer in the Sakina player so the '
              'sound stops by itself after the time you choose. Playback keeps going with the screen locked.</p>'
              '<p><a href="/en/reciters/maher-al-muaiqly/al-mulk/">Surah Al-Mulk by Maher Al-Muaiqly</a> · '
              '<a href="/en/reciters/mishary-rashid-alafasy/al-mulk/">Surah Al-Mulk by Mishary Alafasy</a> · '
              '<a href="/en/radio/makkah/">Continuous recitation, around the clock</a></p></section>'
              '<section class="box"><h2>Popular narrations that are not authentic</h2><p>The hadith about reading '
              'Surah Al-Waqiah every night to keep poverty away is weak, and so are the narrations that give Surah '
              'Ya-Sin a special virtue at night. Reciting them at night is still good, as part of the general '
              'virtue of reading the Quran.</p><p class="muted">Source: Al-Albani graded the Al-Waqiah hadith weak '
              'in Silsilat al-Ahadith ad-Da\'ifa 289.</p></section>'),
        trail=[HOME_TRAIL, (None, "Quran before sleep")],
        schema_extra=[{"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": "Which surahs are recited before sleep?",
             "acceptedAnswer": {"@type": "Answer", "text": "The Sunnah mentions Al-Mulk and As-Sajdah, Al-Isra and "
                                "Az-Zumar, and Al-Kafirun, together with Ayat al-Kursi, the last two verses of "
                                "Al-Baqarah and the last three surahs."}},
            {"@type": "Question", "name": "Can I play the Quran until I fall asleep?",
             "acceptedAnswer": {"@type": "Answer", "text": "Yes. In the Sakina player you pick a surah and a "
                                "reciter and set the sleep timer, and the sound stops by itself after the time "
                                "you choose."}}]}],
        cta=CTA.format(text="Every surah by more than 240 reciters, with a sleep timer", href="/#quran"),
        links=[("/en/adhkar/sleep/", "Sleep adhkar"), ("/en/surahs/al-mulk/", "Surah Al-Mulk"),
               ("/en/ruqyah/", "Ruqyah"), ("/en/surahs/", "Surahs"),
               ("/en/memorization-quiz/", "Memorization quiz"), ("/en/weekly-wird/", "Weekly wird")],
        sitemap=ar_sitemap(ctx, "quran-before-sleep"))
    sleep_page["head_extra"] = [SLEEP_CSS]
    pages.append(sleep_page)

    # About
    pages.append(make_page(
        ctx, path="en/about", alt="about", page_type="AboutPage",
        title="About Sakina Quran: a Free Quran Website with No Ads",
        description="Sakina Quran is a free Quran website with no ads and no account: live Quran radio, recitations "
                    "by more than 240 reciters, ruqyah, adhkar and prayer times.",
        h1="About Sakina Quran",
        intro="<p>Sakina Quran is a free website that makes it easy to listen to and read the Holy Quran, live "
              "Quran radio, the ruqyah, the daily adhkar and prayer times, through a simple and fast interface.</p>",
        body=('<section class="box"><h2>What is Sakina Quran?</h2><p>A free website with no ads and no account, '
              'made as an ongoing charity (sadaqa jariya). It brings together the heritage live Quran radio stations '
              'of Cairo (on air since 1964), Riyadh and Sharjah; recitations by more than 240 reciters in the Hafs '
              'narration from Asim only; the Madinah Mushaf with all 604 pages; the surah text in sync with the verse '
              'being recited where timings are available; and the ruqyah, adhkar with a counter and favourites, a digital tasbih counter, and prayer times with sunrise and qibla direction. It can be '
              'installed as an app on your home screen (PWA).</p></section>'
              '<section class="box"><h2>What Sakina offers</h2><ul><li>Listening to the Holy Quran by many '
              'reciters.</li><li>Dedicated pages for reciters, surahs and popular recitations.</li><li>Holy Quran '
              'Radio from Cairo, Sharjah and Riyadh.</li><li>The ruqyah, to read and to listen.</li><li>Morning, '
              'evening, sleep and after-prayer adhkar.</li><li>Prayer times for a number of cities.</li></ul></section>'
              '<section class="box"><h2>Sources</h2><p>Recitations and reciter radios come from '
              '<a href="https://mp3quran.net/" target="_blank" rel="noopener noreferrer">MP3Quran</a>; the Quran '
              'text from the <a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">Tanzil '
              'Project</a>; the adhkar from Hisn al-Muslim; prayer times from the AlAdhan service. See the full '
              '<a href="/en/sources/">sources page</a>.</p></section>'
              '<section class="box"><h2>Languages</h2><p>Sakina is an Arabic website first. These English pages '
              'cover the radio, surahs, reciters, the Madinah Mushaf, ruqyah, adhkar and prayer times, and every '
              'surah page carries the English translation by Pickthall next to the Arabic text; the Sakina '
              'player itself is in Arabic for now.</p></section>'
              '<p><a href="/en/why-sakina/">Why Sakina?</a> · <a href="/en/editorial-policy/">Editorial policy</a> · '
              '<a href="/en/privacy/">Privacy policy</a> · <a href="/en/terms/">Terms of use</a> · '
              '<a href="/en/contact/">Contact us</a></p>'),
        trail=[HOME_TRAIL, (None, "About")],
        links=[("/en/", "Sakina Quran"), ("/en/quran/", "The Holy Quran"), ("/en/radio/", "Live Quran radio")],
        sitemap=wave_sitemap(ctx, "about")))

    # Memorization quiz (Hafs text only; original Sakina implementation)
    pages.append(make_page(
        ctx, path="en/memorization-quiz", alt="memorization-quiz",
        title="Quran Memorization Quiz: Complete the Ayah | Sakina",
        description="Quran memorization quiz (Hafs): complete the ayah, next ayah, mutashabihat. "
                    "One surah or juz, 5/10/20 questions, spaced review. Free, no account.",
        h1="Quran Memorization Quiz",
        intro="<p>Test your hifz in the Hafs narration: complete the ayah, the next ayah, and mutashabihat.</p>",
        body=('<div id="quizApp"><p>Preparing the quiz…</p></div>'
              '<section class="box"><h2>How the quiz works</h2>'
              '<p>The quiz also asks: in which surah is this ayah? Mutashabihat are ayahs with identical wording in different surahs. Choose Juz\' Amma, the short surahs, the whole Quran, or one surah or one juz of your choice — '
              '5, 10 or 20 questions a session, a daily goal and a day streak. Your mistakes return on a spaced-repetition schedule until you master them, and you can share your result as an image card. No account, no ads; your progress stays on '
              'your device.</p><p>Questions are generated from the '
              'Uthmani-script Quran text in the Hafs narration, from the Tanzil Project. '
              '"Next ayah" tests the sequence of your memorization, "complete the ayah" hides its last '
              'words, and "which surah?" tests placing the ayah. A repeat counter after each question '
              'helps you fix the ayah by repetition before moving on.</p>'
              '<p>Spaced repetition: each mistake returns after 1 day; answer correctly and it advances to 3, 7, 14 then 30 days, answer wrongly and it resets to tomorrow. Ayahs due today are listed at the top with their own review session, and at the end of a session a result card image is generated in your browser to share or download.</p>'
              '<p>Mutashabihat are derived from the Tanzil text itself: ayahs identical in wording in two or more surahs (65 groups); you are asked for the other surah, and every occurrence is shown after you answer.</p>'
              '<p>Fix it with the <a href="/en/weekly-wird/">weekly wird</a>, revise from the <a href="/en/mushaf/">Madinah Mushaf</a>, listen on the '
              '<a href="/en/surahs/">surah pages</a>, then come back and test yourself, and track it all on '
              '<a href="/en/progress/">your progress page</a>.</p>'
              '<p class="muted">Quran text: Uthmani script, Hafs narration, from the '
              '<a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">Tanzil Project</a> '
              '(CC BY 3.0), unchanged.</p></section>'),
        trail=[HOME_TRAIL, (None, "Memorization quiz")],
        links=[("/en/quran/", "The Holy Quran"), ("/en/surahs/", "Surahs"), ("/en/mushaf/", "Madinah Mushaf")],
        head_extra=['<link rel="stylesheet" href="/quiz.css?v={{v:/quiz.css}}">',
                    '<script src="/share-card.js?v={{v:/share-card.js}}" defer></script>',
                    '<script src="/quiz.js?v={{v:/quiz.js}}" defer></script>'],
        sitemap={"lastmod": "2026-12-19", "priority": "0.8"}))

    # Weekly wird (local-only plan; original Sakina implementation)
    pages.append(make_page(
        ctx, path="en/weekly-wird", alt="weekly-wird",
        title="Weekly Quran Wird: Reading & Hifz Plan | Sakina",
        description="A weekly Quran wird (Hafs): one, three or seven juz a week, five pages a day, or a "
                    "surah a day, with a daily reminder. Free, no account.",
        h1="Weekly Quran Wird",
        intro="<p>A simple weekly wird plan in the Hafs narration: one, three or seven juz a week, five pages a day, or a surah a day.</p>",
        body=('<div id="wirdApp"><p>Preparing your wird…</p></div>'
              '<section class="box"><h2>How the weekly wird works</h2>'
              '<p>You get today\'s portion in Madinah Mushaf pages, tick off finished days in the week view, and track a progress ring, '
              'a repetition counter, a day streak shared with the memorization quiz, a shareable image card of your progress, and a daily wird reminder at a time you choose. No account, '
              'no ads; your plan stays on your device.</p><p>Pick the weekly amount and '
              'where to start, and the wird is split over seven days in Madinah Mushaf pages (604 in '
              'all); each day opens its pages directly in the Mushaf. Mark the day done and the '
              'progress ring fills; use the repetition counter to fix what you memorized. A new week '
              'continues from where you stopped, through the khatma and back to the start.</p>'
              '<p>Test what you read in the <a href="/en/memorization-quiz/">memorization quiz</a>, '
              'listen on the <a href="/en/surahs/">surah pages</a>, read in the '
              '<a href="/en/mushaf/">Madinah Mushaf</a>, and track everything on '
              '<a href="/en/progress/">your progress page</a>.</p>'
              '<p>Daily wird reminder: from the reminders button, choose a time that suits you and a reminder '
              'will open this page. It works while Sakina is open once notifications are allowed; delivery while '
              'Sakina is closed depends on this device\'s browser push registration.</p>'
              '<p class="muted">Quran text: Uthmani script, Hafs narration, from the '
              '<a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">Tanzil Project</a> '
              '(CC BY 3.0), unchanged.</p></section>'),
        trail=[HOME_TRAIL, (None, "Weekly wird")],
        links=[("/en/memorization-quiz/", "Memorization quiz"), ("/en/quran/", "The Holy Quran"),
               ("/en/mushaf/", "Madinah Mushaf")],
        head_extra=['<link rel="stylesheet" href="/quiz.css?v={{v:/quiz.css}}">',
                    '<link rel="stylesheet" href="/wird.css?v={{v:/wird.css}}">',
                    '<script src="/share-card.js?v={{v:/share-card.js}}" defer></script>',
                    '<script src="/wird.js?v={{v:/wird.js}}" defer></script>'],
        sitemap={"lastmod": "2026-12-19", "priority": "0.8"}))

    # Unified progress dashboard (read-only over on-device state)
    pages.append(make_page(
        ctx, path="en/progress", alt="progress",
        title="My Quran Progress: Wird, Quiz, Adhkar | Sakina",
        description="Your Quran progress in one place, on your device only: weekly wird, quiz spaced review, "
                    "today's adhkar counters and recent listening. No account.",
        h1="My Quran Progress",
        intro=("<p>All your progress in one place, from this device only and with no account: your "
               '<a href="/en/weekly-wird/">weekly wird</a> and its daily reminder time, the '
               '<a href="/en/memorization-quiz/">memorization quiz</a> with the spaced review due today, '
               'today\'s <a href="/en/adhkar/">adhkar</a> counters, your recent listening, and the last page '
               'you reached in the <a href="/en/mushaf/">Madinah Mushaf</a>.</p>'),
        body=('<div id="progressApp"><p>Gathering your progress from this device…</p></div>'
              '<section class="box"><h2>How this page is built</h2><p>No account and no server: the page reads '
              'what your browser already saved — your wird plan, finished days and repetition counter; your quiz '
              'day streak, today\'s goal and your mistakes with their review dates (after 1, then 3, 7, 14 and '
              '30 days); today\'s morning, evening and other adhkar counters and the tasbih counter; your recent '
              'listening and your last Mushaf page. Open Sakina on another device and this device\'s progress '
              'will not be there, and clearing the browser data clears it.</p>'
              '<p>Start or continue: <a href="/en/weekly-wird/">weekly wird</a> · '
              '<a href="/en/memorization-quiz/">memorization quiz</a> · '
              '<a href="/en/mushaf/">Madinah Mushaf with hide-ayah review</a> · '
              '<a href="/en/adhkar/morning/">morning adhkar</a> · '
              '<a href="/en/adhkar/evening/">evening adhkar</a></p></section>'),
        trail=[HOME_TRAIL, (None, "My progress")],
        links=[("/en/weekly-wird/", "Weekly wird"), ("/en/memorization-quiz/", "Memorization quiz"),
               ("/en/mushaf/", "Madinah Mushaf"), ("/en/adhkar/", "Daily adhkar")],
        head_extra=['<link rel="stylesheet" href="/progress.css?v={{v:/progress.css}}">',
                    '<script src="/progress.js?v={{v:/progress.js}}" defer></script>'],
        sitemap={"lastmod": "2026-12-19", "priority": "0.8"}))


    # Digital tasbih counter (shares the app modal's on-device state)
    pages.append(make_page(
        ctx, path="en/tasbih", alt="tasbih",
        title="Free Digital Tasbih Counter Online | Sakina",
        description="Count tasbih, istighfar and salawat online. Set a target or follow the after-prayer sequence. Your count stays on this device.",
        h1="Digital Tasbih Counter Online",
        intro="<p>A free dhikr counter that runs in your browser with no account and no ads: choose the "
              "dhikr and a target of 33, 99, 100, 1000 or an open count, then tap the circle or press "
              "Space with every repetition. It includes the after-prayer tasbih 33·33·33 with the "
              "completion of the hundred, moving on by itself, vibration when you reach the target, and "
              "today's total, your all-time total and your day streak saved on your device and shown on "
              '<a href="/en/progress/">your progress page</a>.</p>',
        body=('<div id="tasbihApp"><p>Preparing the tasbih…</p></div>'
              '<section class="box"><h2>How to use the digital tasbih</h2><p>Pick a ready dhikr — Subhan '
              'Allah, Alhamdu lillah, Allahu Akbar, La ilaha illa Allah, Astaghfirullah, Subhan Allahi wa '
              'bihamdih, salawat on the Prophet ﷺ — or write your own, set the target, and tap the circle '
              'with every repetition. The ring fills as you near the target and the phone vibrates when '
              'you reach it, if vibration is on. Undo fixes a wrong tap; reset starts the round again '
              'without touching today\'s total.</p>'
              '<p>The tasbih after prayer: the Prophet ﷺ said that whoever glorifies Allah thirty-three '
              'times after every prayer, praises Him thirty-three times and magnifies Him thirty-three '
              'times — that is ninety-nine — and completes the hundred with “La ilaha illa Allahu wahdahu '
              'la sharika lah, lahul-mulku wa lahul-hamd, wa huwa ala kulli shay\'in qadir”, his sins are '
              'forgiven even if they were like the foam of the sea (Sahih Muslim). The after-prayer '
              'button walks you through this sequence and moves on by itself.</p>'
              '<p>Continue with the <a href="/en/adhkar/morning/">morning adhkar</a>, '
              '<a href="/en/adhkar/evening/">evening adhkar</a> and '
              '<a href="/en/adhkar/after-prayer/">adhkar after prayer</a>, read the '
              '<a href="/en/adhkar/virtues-of-tasbih/">virtues of tasbih</a>, and keep up with '
              '<a href="/en/prayer-times/">prayer times</a> and the '
              '<a href="/en/weekly-wird/">weekly wird</a>.</p></section>'
              '<section class="box"><h2>Frequently asked questions</h2>'
              '<h3>Is the digital tasbih free?</h3><p>Yes, completely free with no account and no ads, '
              'in the browser on phone and computer.</p>'
              '<h3>Is my count saved if I close the page?</h3><p>Yes. The count, target, today\'s total, '
              'all-time total and day streak are saved on your device and are there when you return. '
              'Clearing browser data clears them; nothing is sent to a server.</p>'
              '<h3>How many times do I say tasbih after prayer?</h3><p>Thirty-three Subhan Allah, '
              'thirty-three Alhamdu lillah and thirty-three Allahu Akbar, completing the hundred with '
              '“La ilaha illa Allahu wahdahu la sharika lah…”, as in the hadith in Sahih Muslim above.</p>'
              '</section>'),
        trail=[HOME_TRAIL, ("/en/adhkar/", "Adhkar"), (None, "Digital tasbih")],
        links=[("/en/adhkar/", "Daily adhkar"), ("/en/adhkar/after-prayer/", "Adhkar after prayer"),
               ("/en/prayer-times/", "Prayer times"), ("/en/progress/", "My progress")],
        head_extra=['<link rel="stylesheet" href="/tasbih.css?v={{v:/tasbih.css}}">',
                    '<script src="/tasbih.js?v={{v:/tasbih.js}}" defer></script>'],
        sitemap={"lastmod": "2026-12-22", "priority": "0.8"}))

    # Ramadan (English twin of /ramadan/ so hreflang pairs both ways)
    juz_links = "".join(
        f'<li><a href="/en/mushaf/?page={pg}">Juz {i + 1}</a></li>'
        for i, pg in enumerate([1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582]))
    pages.append(make_page(
        ctx, path="en/ramadan", alt="ramadan",
        title="Ramadan 2027 Timetables and Khatma Plan | Sakina Quran",
        description="Ramadan 2027 (1448 AH) timetables for Dubai, Abu Dhabi, Cairo and Riyadh. Check local suhoor and iftar times and plan your Quran reading.",
        h1="Ramadan on Sakina",
        intro="<p>Today's prayer times, the Ramadan timetable for your city, a simple plan to finish the Quran in the month "
              "that keeps your progress on your device with no account, and Ramadan adhkar and duas.</p>",
        body=('<div id="ramadanApp">'
              '<section class="box rm-times"><h2>Today\'s prayer times</h2>'
              '<p class="rm-lead">These are today\'s prayer times only. Imsak and iftar for every day of Ramadan are in the '
              '<a href="#rmImsakBox">Ramadan timetable</a>.</p>'
              '<div id="rmCitiesStatic"></div>'
              '<div class="rm-city"><label for="rmCity">City</label>'
              '<select id="rmCity"><option value="dubai">Dubai</option></select></div>'
              '<div class="muted" id="rmStatus">Loading today\'s prayer times…</div>'
              '<div class="times" id="rmTimes"></div>'
              '<p class="muted">Times may differ by a minute or two from the official calendar or your local mosque.</p>'
              '<p><a id="rmCityLink" href="/en/prayer-times/dubai/">Full prayer times in Dubai</a></p></section>'
              '<section class="box"><h2>Ramadan khatma plan</h2>'
              '<div class="rm-plan" role="group" aria-label="Number of khatmas">'
              '<button type="button" data-plan="1" aria-pressed="true">One khatma · about 21 pages a day</button>'
              '<button type="button" data-plan="2" aria-pressed="false">Two khatmas · about 42 pages a day</button></div>'
              '<p class="rm-today" id="rmToday" aria-live="polite"></p>'
              '<progress class="rm-bar" id="rmBar" max="30" value="0" aria-label="Khatma progress"></progress>'
              '<p class="rm-sum" id="rmSum" aria-live="polite"></p>'
              f'<ol class="rm-grid" id="rmJuz">{juz_links}</ol>'
              '<p><button type="button" class="chip" id="rmReset" hidden>Reset progress</button></p></section>'
              '<section class="box rm-imsak" id="rmImsakBox"><h2>Ramadan 2027 timetable (1448 AH)</h2>'
              '<p class="muted">Ramadan is expected to begin on Monday 8 February 2027 by the Umm al-Qura calendar, '
              'subject to the moon sighting. Imsak is ten minutes before Fajr as a precaution; fasting begins at dawn. '
              'The table follows the city you picked for today\'s times.</p><div id="rmImsak"></div></section>'
              '<section class="box"><h2>Ramadan adhkar and duas</h2>'
              '<p><a href="/en/adhkar/dua-breaking-fast/">Dua when breaking the fast</a> · '
              '<a href="/en/adhkar/morning/">Morning adhkar</a> · '
              '<a href="/en/adhkar/evening/">Evening adhkar</a> · '
              '<a href="/en/memorization-quiz/">Memorization quiz</a> · '
              '<a href="/en/weekly-wird/">Weekly wird</a></p></section>'
              '</div>'),
        trail=[HOME_TRAIL, (None, "Ramadan")],
        links=[("/en/prayer-times/", "Prayer times"), ("/en/mushaf/", "Madinah Mushaf"),
               ("/en/adhkar/", "Daily adhkar")],
        head_extra=['<script src="/ramadan.js?v={{v:/ramadan.js}}" defer></script>', '<script src="/season.js?v={{v:/season.js}}" defer></script>'],
        sitemap={"lastmod": WAVE2_LASTMOD, "priority": "0.8"}))

    # Home
    sections = [("/en/surahs/", "Surahs", "All 114 surahs, to listen to and read."),
                ("/en/reciters/", "Reciters", "Recitations by famous reciters."),
                ("/en/radio/", "Live radio", "Quran radio from Cairo, Riyadh, Abu Dhabi, Makkah and more."),
                ("/en/ruqyah/", "Ruqyah", "The ruqyah verses, to read and to listen."),
                ("/en/adhkar/", "Adhkar", "Morning, evening and sleep adhkar with a counter."),
                ("/en/quran-before-sleep/", "Quran before sleep", "Surahs from the Sunnah, with a sleep timer."),
                ("/en/prayer-times/", "Prayer times", "Today's prayer times by city."),
                ("/en/memorization-quiz/", "Memorization quiz", "Test your hifz: complete the ayah, next ayah, which surah, mutashabihat."),
                ("/en/weekly-wird/", "Weekly wird", "A weekly Quran reading plan with a daily portion and progress ring."),
                ("/en/progress/", "My progress", "Wird, quiz review, adhkar counters and recent listening in one place."),
                ("/en/ramadan/", "Ramadan", "Suhoor and iftar times and a Quran khatma plan."),
                ("/en/ayat-al-sakina/", "Ayat al-Sakina", "The six verses of tranquillity in the Quran.")]
    live = ctx.en["radio"]["cairo"]
    station_links = "".join(f'<a href="/en/radio/{slug}/">{esc(ctx.en["radio"][slug]["name"])}</a>'
                            for slug in RADIO_ORDER)
    home_body = (f'<section class="box"><h2>Live Quran radio stations</h2><div class="links">{station_links}</div></section>'
                 '<section class="box"><h2>Explore Sakina</h2><div class="grid">'
                 + "".join(f'<a class="card" href="{h}"><b>{esc(t)}</b><small>{esc(d)}</small></a>'
                           for h, t, d in sections) + "</div></section>"
                 f'<section class="box"><h2>Popular surahs</h2><div class="links">{slinks}</div>'
                 '<p>Each surah page has the Arabic text, MP3 recitations and the full English translation '
                 'by Pickthall.</p></section>'
                 '<section class="box"><h2>Daily adhkar</h2><div class="links">'
                 '<a href="/en/adhkar/morning/">Morning adhkar</a>'
                 '<a href="/en/adhkar/evening/">Evening adhkar</a>'
                 '<a href="/en/adhkar/sleep/">Sleep adhkar</a>'
                 '<a href="/en/adhkar/after-prayer/">Adhkar after prayer</a>'
                 '<a href="/en/quran-before-sleep/">Quran before sleep</a></div></section>'
                 f'<section class="box"><h2>Well-known reciters</h2><div class="links">{rlinks}</div></section>'
                 '<section class="box"><h2>The Sakina player</h2><p>The full Sakina player has every surah by more '
                 'than 240 reciters, continuous play, a sleep timer and lock-screen controls. Its interface is in '
                 'Arabic for now.</p><p><a class="chip primary" data-open-ar="1" href="/#radio">Open the Sakina player</a></p></section>' + EN_HOME_GUARD)
    pages.append(make_page(
        ctx, path="en", alt="",
        title="Sakina Quran | Read and Listen to the Quran Online Free",
        description="Read the Holy Quran online and listen to 240+ reciters for free without ads. Explore live Quran radio, daily adhkar, ruqyah and prayer times.",
        h1="Sakina Quran | Read and Listen to the Holy Quran",
        intro="<p>A free Quran website with no ads and no account, made as an ongoing charity. Listen to live Quran "
              "radio, recitations by well-known reciters in the Hafs narration, the ruqyah and the daily adhkar, "
              "and check today's prayer times.</p>",
        body=home_body, trail=[(None, "Sakina Quran")],
        links=[("/en/surahs/", "Surahs"), ("/en/reciters/", "Reciters"), ("/en/about/", "About Sakina")],
        preconnect=[("https://stream.radiojar.com", False)],
        schema_extra=[
            {"@type": "WebSite", "@id": SITE + "/#website", "url": SITE + "/",
             "name": "Sakina Quran", "alternateName": ["سكينة قرآن", "Sakina", "Sakinah Quran", "Sakina Al Quran", "SakinaQuran", "sakinaquran.net"],
             "inLanguage": ["ar", "en"],
             "description": "A free Quran website with no ads: live Quran radio, recitations, the Madinah Mushaf, ruqyah, adhkar and prayer times."},
            {"@type": "Organization", "@id": SITE + "/#organization", "name": "Sakina Quran",
             "alternateName": ["سكينة قرآن", "Sakinah Quran", "Sakina"],
             "url": SITE + "/", "logo": {"@id": SITE + "/#logo"},
             "sameAs": ["https://www.facebook.com/profile.php?id=61598072707862"]},
            {"@type": "WebApplication", "@id": SITE + "/#app", "url": SITE + "/",
             "name": "Sakina Quran", "alternateName": "سكينة قرآن",
             "applicationCategory": "LifestyleApplication", "operatingSystem": "Any",
             "inLanguage": ["ar", "en"], "isAccessibleForFree": True,
             "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}],
        lead=radio_device(ctx), styles_extra=['<link rel="stylesheet" href="/en-radio.css?v={{v:/en-radio.css}}">', en_hub_css(), scene_css(), EN_HOME_CSS],
        head_extra=['<script src="/en-radio.js?v={{v:/en-radio.js}}" defer></script>',
                    '<script src="/en-home.js?v={{v:/en-home.js}}" defer></script>'],
        sitemap={"lastmod": WAVE_LASTMOD, "priority": "1.0"}))
    return pages


def search_index(data: dict, registries: dict, pages: list[dict]) -> str:
    """What the English search finds (Dec 25, his review: the English site had no search). Surahs
    carry their number, English name and meaning and the Arabic name, so «kahf», «cave», «18» and
    «الكهف» all find Al-Kahf; reciters carry both names; other sections go by their headings.
    Reciter x surah pages and legal pages stay out, so the file stays small."""
    ctx = Ctx(data, registries)
    have = {p["path"] for p in pages}
    out = []
    for s in registries["surahs"]:
        slug = s["slug"]
        out.append({"k": "s", "n": s["number"], "t": "Surah " + ctx.sname(slug), "m": ctx.smeaning(slug),
                    "a": s["name"], "v": s["verses"], "u": f"/en/surahs/{slug}/"})
    for r in registries["reciters"]:
        slug = r["slug"]
        if f"en/reciters/{slug}" in have:
            out.append({"k": "r", "t": ctx.rname(slug), "a": (r["name"] + " " + r.get("aliases", "")).strip(), "u": f"/en/reciters/{slug}/"})
    for r in json.loads((DATA / "player-recitation-names.json").read_text()):
        out.append({"k":"r", "t":r["en"], "a":r["ar"], "u":"/en/reciters/"+r["slug"]+"/"})
    skip = re.compile(r"^en/(surahs|reciters)/|^en/(privacy|terms|sitemap|contact|editorial-policy|sources)$|^en$")
    for p in pages:
        if skip.search(p["path"]):
            continue
        kind = "p" if p["path"].startswith("en/prayer-times/") else "d" if p["path"].startswith("en/adhkar/") else "g"
        out.append({"k": kind, "t": p["og"]["title"], "u": "/" + p["path"] + "/"})
    return json.dumps(out, ensure_ascii=False, separators=(",", ":"))


def build(data: dict, registries: dict) -> list[dict]:
    ctx = Ctx(data, registries)
    import en_info
    pages = (build_misc(ctx) + en_info.build_info(ctx) + build_surahs(ctx) + build_reciters(ctx)
             + build_radio(ctx) + build_adhkar(ctx) + build_prayer(ctx))
    # Widgets for other sites (audit Dec 31: embeddable widgets, optional attribution)
    def _snip(path, height, title):
        code = (f'<iframe src="https://sakinaquran.net{path}" width="100%" height="{height}" '
                f'style="border:0" loading="lazy" title="{title}"></iframe>')
        return f'<pre dir="ltr" style="overflow:auto"><code>{esc(code)}</code></pre>'
    wbody = (
        '<section class="box"><h2>Ayah of the day widget</h2>'
        '<p>A new Quranic verse every day with its surah name and ayah number, Hafs narration.</p>'
        '<iframe src="/widgets/embed/ayah/?lang=en" width="100%" height="220" style="border:0" loading="lazy" title="Ayah of the day from Sakina Quran"></iframe>'
        + _snip("/widgets/embed/ayah/?lang=en", 220, "Ayah of the day from Sakina Quran") + '</section>'
        '<section class="box"><h2>Live Quran radio widget</h2>'
        '<p>Holy Quran Radio from Cairo, live inside your site. Audio only starts when a visitor presses play.</p>'
        '<iframe src="/widgets/embed/radio/?lang=en" width="100%" height="180" style="border:0" loading="lazy" title="Holy Quran Radio Cairo live"></iframe>'
        + _snip("/widgets/embed/radio/?lang=en", 180, "Holy Quran Radio Cairo live") + '</section>'
        '<section class="box"><h2>Prayer times widget</h2>'
        '<p>Today\'s five prayer times and sunrise for your city — change city and country in the code.</p>'
        '<iframe src="/widgets/embed/prayer/?city=Cairo&country=Egypt&lang=en" width="100%" height="260" style="border:0" loading="lazy" title="Prayer times today"></iframe>'
        + _snip("/widgets/embed/prayer/?city=Cairo&country=Egypt&lang=en", 260, "Prayer times today") + '</section>'
        '<section class="box"><h2>Customise</h2>'
        '<p>Add theme=dark for dark mode, lang=ar for Arabic, and credit=0 to hide the small '
        '“from Sakina Quran” line. Attribution is entirely optional; no link is required in exchange for using a widget.</p></section>')
    pages.append(make_page(
        ctx, path="en/widgets", alt="widgets",
        title="Free Quran Widgets for Your Website | Sakina",
        description="Free Quran widgets for your website: ayah of the day, live Quran radio and prayer times. One iframe snippet, no ads, no account, attribution optional.",
        h1="Free Quran Widgets for Your Website",
        intro="<p>Add a Sakina Quran widget to your site or blog with one iframe snippet: ayah of the day, live Quran radio from Cairo, or prayer times for your city. Lightweight, mobile-friendly, no ads and no account.</p>",
        body=wbody, trail=[HOME_TRAIL, (None, "Widgets")],
        cta=CTA.format(text="Listen to live Quran radio and daily adhkar on Sakina", href="/en/radio/cairo/"),
        links=[("/en/", "Sakina Quran"), ("/en/radio/cairo/", "Quran Radio Cairo live"), ("/en/prayer-times/", "Prayer times"), ("/en/why-sakina/", "Why Sakina?")],
        sitemap=ar_sitemap(ctx, "widgets")))

    # Ayat as-Sakina (Dec 31 GEO: AI Overview disambiguation, six verses)
    _refs=[(2,248,"al-baqarah"),(9,26,"at-tawba"),(9,40,"at-tawba"),(48,4,"al-fath"),(48,18,"al-fath"),(48,26,"al-fath")]
    _secs=""
    for _s,_a,_slug in _refs:
        _ar=ctx.quran[_s]["ayahs"][_a-1]["text"]
        _en=ctx.translation[_s]["ayahs"][_a-1]["text"]
        _secs+=(f'<section class="box"><h2>Surah {esc(ctx.sname(_slug))} — verse {_a} ({_s}:{_a})</h2>'
                f'<p class="quran" lang="ar" dir="rtl">{esc(_ar)} ﴿{_a}﴾</p><p>{esc(_en)}</p>'
                f'<p><a href="/en/surahs/{_slug}/#ayah-{_a}">Read and listen to Surah {esc(ctx.sname(_slug))}</a></p></section>')
    _body=('<section class="box"><h2>What are Ayat as-Sakina?</h2><p>Ayat as-Sakina are the six verses of the Quran that contain the word '
           'as-sakina (tranquillity): Al-Baqarah 248, At-Tawba 26 and 40, and Al-Fath 4, 18 and 26. They are often read when seeking '
           'calm and reassurance in times of anxiety or hardship.</p></section>'+_secs+
           '<section class="box"><h2>Sakina Quran — the website</h2><p>Sakina Quran (سكينة قرآن) is also the name of this website, '
           'sakinaquran.net: a free Quran website with no ads and no account — read and listen to the Quran, live Quran radio, the Madina '
           'mushaf, adhkar, ruqyah and prayer times. Its official Facebook Page is «سكينة قرآن».</p></section>'
           '<p class="muted">Arabic text: Uthmani script, Hafs narration, from the <a href="https://tanzil.net/" target="_blank" '
           'rel="noopener noreferrer">Tanzil Project</a> (CC BY 3.0, unchanged). English meaning: Pickthall translation via Tanzil.</p>')
    pages.append(make_page(
        ctx, path="en/ayat-al-sakina", alt="ayat-al-sakina",
        title="Ayat as-Sakina: The Six Verses of Tranquillity | Sakina",
        description="Ayat as-Sakina — the six Quranic verses of tranquillity (2:248, 9:26, 9:40, 48:4, 48:18, 48:26) in Arabic with Pickthall translation, free on Sakina Quran.",
        h1="Ayat as-Sakina: The Six Verses of Tranquillity",
        intro="<p>The six verses of the Quran containing the word as-sakina (tranquillity), in full Arabic with English translation.</p>",
        body=_body, trail=[HOME_TRAIL, (None, "Ayat as-Sakina")],
        cta=CTA.format(text="Listen to live Quran radio on Sakina", href="/en/radio/cairo/"),
        links=[("/en/", "Sakina Quran"), ("/en/surahs/al-baqarah/", "Surah Al-Baqarah"), ("/en/adhkar/", "Adhkar"), ("/en/why-sakina/", "Why Sakina?")],
        sitemap=ar_sitemap(ctx, "ayat-al-sakina")))
    pages.append(en_info.sitemap_page(ctx, pages))
    for i, p in enumerate(pages):
        p["sitemap"]["order"] = 100000 + i
    return pages
