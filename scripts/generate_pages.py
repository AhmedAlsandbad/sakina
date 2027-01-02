#!/usr/bin/env python3
"""Data-driven generator for Sakina's SEO pages + sitemap.xml.

Source of truth (edit these, not the HTML):
  scripts/data/pages.json       per-page SEO fields, JSON-LD, shell variant,
                                <main> content, sitemap entry
  scripts/data/shell.json       header/footer/dock templates
  scripts/data/registries.json  reciters/surahs/prayer/adhkar/radio
  scripts/data/quran-text-uthmani.json  Tanzil Uthmani v1.1 verbatim text
                                (CC BY 3.0 + Tanzil terms; see _meta)
  scripts/data/fadl.json        sourced fadl entries only (null = publish
                                no fadl section; never invent a virtue)
  scripts/data/adhkar-hisn.json Hisn al-Muslim categories (MIT transcription)

Phase B placeholders in main_html, expanded here from the data files:
  {{surah_text:N}} {{surah_fadl:slug}} {{adhkar_texts:slug}}
Bismillah: Tanzil prefixes it inline to ayah 1 (except 1 and 9); it is
rendered verbatim inline, never split or stripped (verbatim term). Surah
hubs only wrap it in a span to show it on its own line (style_surah_text).

    python3 scripts/generate_pages.py           # rewrite pages + sitemap
    python3 scripts/generate_pages.py --check   # fail if generated != committed
                                                # (wired into seo_qa.py + CI)

The homepage (index.html, the app) is not generated; only its sitemap entry
is. Asset ?v= values are filled from current content hashes / pinned icon
versions exactly as scripts/version_assets.py writes them, so a hash bump
never makes --check stale. The head is emitted in one normalized form
(attribute order); title/description/robots/canonical/OG/Twitter/JSON-LD
values come from the data verbatim. Hafs-only is enforced: any riwaya
mention in page content must be حفص.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
SITE = "https://sakinaquran.net"
sys.path.insert(0, str(ROOT / "scripts"))
import version_assets  # noqa: E402
import en_pages  # noqa: E402
import prayer_render  # noqa: E402
import search_pages
import ramadan_render  # noqa: E402


def asset_v(path: str) -> str:
    f = ROOT / path.lstrip("/")
    if f.suffix in version_assets.HASHED_EXT:
        return version_assets.sha8(f.read_bytes())
    return version_assets.load_pins()[path]["v"]


def fill(text: str) -> str:
    return re.sub(r"\{\{v:([^}]+)\}\}", lambda m: asset_v(m.group(1)), text)


def esc(value: str) -> str:
    return html.escape(value, quote=True)


# Amiri 700 arabic (86,916 B) is the h1/heading font on every SEO page; it
# was not preloaded, so headings swapped late after the async fonts.css.
# Preloading adds no bytes (the font already downloads for the h1) and
# starts it in parallel with the CSS. Switching the heading font itself is
# a pending design decision, deliberately not done here.
HEAD_ASSETS = """<meta name="color-scheme" content="light dark">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5efe0">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#071512">
<link rel="icon" href="/favicon.ico?v={{v:/favicon.ico}}" sizes="48x48">
<link rel="icon" href="/favicon.svg?v={{v:/favicon.svg}}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v={{v:/apple-touch-icon.png}}">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="{app_title}">
{preconnect}{preloads}{fonts}
<link rel="stylesheet" href="/seo.bundle.css?v={{v:/seo.bundle.css}}" data-sakina-ui-refresh="1">
{styles_extra}{ui_part2}
<script src="/analytics.js?v={{v:/analytics.js}}" defer></script>
<script src="/appearance.js?v={{v:/appearance.js}}" defer></script>
<script>try{var t=localStorage.getItem("sakina:theme"),mr=localStorage.getItem("sakina:themeMode"),mode=mr?JSON.parse(mr):(t?"manual":"time");if(mode==="time"){var w=JSON.parse(localStorage.getItem("sakina:dayWindow")||"null")||{a:360,b:1065};if(w){var d=new Date(),n=d.getHours()*60+d.getMinutes();document.documentElement.dataset.theme=(n>=w.a&&n<w.b)?"light":"dark"}}else if(t)document.documentElement.dataset.theme=JSON.parse(t);var z=JSON.parse(localStorage.getItem("sakina:textSize")||"null");if(z==="lg"||z==="xl")document.documentElement.dataset.text=z;if(JSON.parse(localStorage.getItem("sakina:reduceMotion")||"false"))document.documentElement.dataset.motion="reduce"}catch(e){}</script>
{lang_js}
"""


# The @font-face rules are inlined (about 900 bytes gzipped) instead of loading
# fonts.css asynchronously: the browser can match every font on first layout and
# fonts no longer wait for a second request (PageSpeed "network dependency tree").
# fonts.css stays the single source; index.html and 404.html are kept in sync too.
FONTS_BLOCK_RE = re.compile(
    r'<link rel="stylesheet" href="/fonts\.css\?v=[^"]*" media="print" onload="this\.media=\'all\'">\n'
    r'<noscript><link rel="stylesheet" href="/fonts\.css\?v=[^"]*"></noscript>'
    r'|<style id="sakina-fonts">.*?</style>', re.S)


# Pages with their own picture behind them (scenery.js), and the picture's name there
SCENERY = {"reciters": "reciters", "ramadan": "ramadan", "weekly-wird": "khatma", "memorization-quiz": "quiz",
           "quran": "listen", "adhkar": "adhkar", "adhkar/morning": "morning", "adhkar/evening": "evening", "adhkar/sleep": "sleep",
           "ruqyah": "ruqyah", "tasbih": "adhkar"}
# every dua page of the Arabic site stands in the mihrab; pages that hold several texts show them one at a time (dhikr-deck.js)


def scenery_of(path):
    """The English pages stand in the same pictures as their Arabic twins (Dec 31, his note: English felt like another site).
    Their prayer page is what the prayer tab opens there, so it has the courtyard too."""
    if path == "en/prayer-times":
        return "prayer"
    path = path[3:] if path.startswith("en/") else path
    if path in SCENERY:
        return SCENERY[path]
    if path == "adhkar/after-prayer":
        return "adhkar"
    return "dua" if path.startswith("adhkar/") else None




def scenery_inline(name: str) -> str:
    """The rules of scenery-page.css that this page's picture uses, inlined: no extra request before the first paint."""
    from build_css import _parse_rules, _split_selector_list
    plain = name in ("reciters", "ramadan", "khatma", "quiz")

    def other(sel):  # a rule for another page's picture, or for the one-at-a-time view this page does not have
        used = re.findall(r"\.w[pr]-(\w+)", sel)
        if used:
            return name not in used
        return ".wroom-on" in sel and plain or ".dk" in sel and (plain or name in ("listen", "ruqyah"))

    def pick(css):
        out = []
        for pre, body in _parse_rules(css):
            if pre.startswith("@"):
                inner = pick(body)
                out += [pre + "{" + inner + "}"] if inner else []
            else:
                keep = [x for x in _split_selector_list(pre) if not other(x)]
                out += [",".join(keep) + "{" + body + "}"] if keep else []
        return "".join(out)
    return '<style id="scenery-page">' + pick((ROOT / "scenery-page.css").read_text(encoding="utf-8")).strip() + "</style>\n"


def fonts_inline() -> str:
    css = (ROOT / "fonts.css").read_text(encoding="utf-8")
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S).strip()
    return f'<style id="sakina-fonts">{css}</style>'


def sync_fonts(rel: str) -> str:
    text = (ROOT / rel).read_text(encoding="utf-8")
    new, n = FONTS_BLOCK_RE.subn(lambda m: fonts_inline(), text, count=1)
    return new


AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def ar_num(n) -> str:
    return str(n).translate(AR_DIGITS)


def ayah_word(n: int) -> str:
    """Arabic counted noun: 3-10 (and 103-110, ...) take the plural."""
    return "آيات" if 3 <= n % 100 <= 10 else "آية"


def load_content() -> dict:
    quran = json.loads((DATA / "quran-text-uthmani.json").read_text(encoding="utf-8"))
    fadl = json.loads((DATA / "fadl.json").read_text(encoding="utf-8"))
    adhkar = json.loads((DATA / "adhkar-hisn.json").read_text(encoding="utf-8"))
    return {
        "surahs": {s["number"]: s for s in quran["surahs"]},
        "fadl": {e["slug"]: e for e in fadl["entries"]},
        # texts marked held stay out of every page until a scholar confirms them (Dec 31)
        "adhkar": {c["slug"]: dict(c, texts=[t for t in c["texts"] if not t.get("held")]) for c in adhkar["categories"]},
        "surahs_reg": json.loads((DATA / "registries.json").read_text(encoding="utf-8"))["surahs"],
    }


FADL_TYPE_AR = {
    "virtue": "فضل ثابت",
    "prophetic-practice": "من هدي النبي ﷺ",
    "companions-practice": "من عمل الصحابة",
    "status": "منزلة السورة في السنة",
}


def render_surah_text(content: dict, number: int) -> str:
    s = content["surahs"][number]
    ayahs = " ".join(
        f'<span class="ayah{" sajda" if "۩" in a["text"] else ""}" id="ayah-{a["n"]}">{esc(a["text"])} '
        f'<span class="ayah-num" aria-label="الآية {a["n"]}">﴿{ar_num(a["n"])}﴾</span>'
        # Dec 25 (design plan): the 15 places of prostration get a small star and the words «موضع سجود».
        f'{"<small class=\"sajda-note\">موضع سجود</small>" if "۩" in a["text"] else ""}</span>'
        for a in s["ayahs"])
    open_attr = " open"  # Dec 24 (his PDF): the text is the page itself, open for every surah
    return (
        f'<section class="box surah-text-box" id="text"><h2>نص سورة {esc(s["name_ar"])} '
        f'كاملة بالتشكيل</h2>'
        f'<details class="surah-text-details"{open_attr}>'
        f'<summary>اقرأ نص السورة كاملًا ({ar_num(s["ayah_count"])} {ayah_word(s["ayah_count"])})</summary>'
        f'<p class="quran surah-text" lang="ar">{ayahs}</p></details>'
        '<p class="muted">النص القرآني بالرسم العثماني برواية حفص عن عاصم، '
        'مصدره <a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">'
        'مشروع تنزيل (Tanzil Project)</a>، منشور برخصة المشاع الإبداعي '
        'CC BY 3.0 دون تغيير في النص.</p></section>'
        + render_surah_tafsir(s, number))


def render_surah_tafsir(s: dict, number: int) -> str:
    """A visible al-Muyassar section on the surah page itself (Dec 23, Ahmed's audit: the
    tafsir only showed after tapping an ayah). seo-core.js loads the text when it opens."""
    name = esc(s["name_ar"])
    return (
        f'<section class="box surah-tafsir" id="tafsir"><h2>تفسير سورة {name} (التفسير الميسّر)</h2>'
        f'<p>معنى آيات سورة {name} بكلام قريب وواضح، آية آية، من التفسير الميسّر. '
        'ويمكنك الضغط على أي آية في النص أعلاه ليظهر تفسيرها تحتها مباشرة.</p>'
        f'<details class="surah-tafsir-details" data-surah="{number}">'
        f'<summary>اعرض تفسير الآيات ({ar_num(s["ayah_count"])} {ayah_word(s["ayah_count"])})</summary>'
        '<p class="muted surah-tafsir-status" aria-live="polite"></p>'
        '<ol class="surah-tafsir-list"></ol></details>'
        '<p class="muted">التفسير الميسّر من إعداد نخبة من العلماء، مجمع الملك فهد لطباعة المصحف '
        'الشريف، ويتحمّل من خدمة Al Quran Cloud لما تفتح القسم.</p></section>')


def render_surah_fadl(content: dict, slug: str) -> str:
    e = content["fadl"].get(slug)
    if not e or not e.get("fadl_ar"):
        return ""
    src = e["source"]
    return (
        f'<section class="box" id="fadl"><h2>فضل سورة {esc(e["name_ar"])}</h2>'
        f'<p class="muted">{esc(FADL_TYPE_AR.get(e["type"], ""))}</p>'
        f'<p>{esc(e["fadl_ar"])}</p>'
        f'<blockquote class="hadith">«{esc(e["hadith_text_ar"])}»</blockquote>'
        f'<p class="muted">المصدر: {esc(src["collection"])} {esc(str(src["number"]).translate(AR_DIGITS))}'
        f' — {esc(src["grading"])}.</p></section>')


COUNT_AR = {1: "مرة واحدة", 2: "مرتان", 3: "٣ مرات", 4: "٤ مرات", 5: "٥ مرات",
            7: "٧ مرات", 10: "١٠ مرات", 33: "٣٣ مرة", 100: "١٠٠ مرة"}


ORDINAL_AR = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"]


def render_adhkar_texts(content: dict, slug: str) -> str:
    cat = content["adhkar"][slug]
    out = []
    for i, t in enumerate(cat["texts"], 1):
        count = (None if t.get("count") is None
                 else COUNT_AR.get(t["count"], f'{ar_num(t["count"])} {"مرات" if 3 <= t["count"] <= 10 else "مرة"}'))
        heading = t.get("title_ar") or cat["name_ar"]
        h2 = f'{esc(heading)} ({ar_num(i)})'
        if cat.get("source_kind") == "quran":
            # «الدعاء الأول · سورة الإسراء • الآية ٢٤», the surah and ayah opening the verse in place (audit 88)
            m = re.match(r"سورة (.+?)، الآية (\d+)", t["reference_ar"])
            sr = m and next((x for x in content["surahs_reg"] if x["name"] == m.group(1)), None)
            if sr:
                n = int(m.group(2))
                href = (f'/surahs/{sr["slug"]}/#ayah-{n}' if (ROOT / "surahs" / sr["slug"] / "index.html").exists()
                        else f'/mushaf/?surah={sr["number"]}&amp;ayah={n}')
                h2 = (f'الدعاء {ORDINAL_AR[i] if i < len(ORDINAL_AR) else ar_num(i)} · '
                      f'<a href="{href}">سورة {esc(sr["name"])} • الآية {ar_num(n)}</a>')
        out.append(
            f'<section class="box" id="dhikr-{i}"><h2>{h2}</h2>' + (f'<p class="count">{count}</p>' if count else '') +
            f'<p class="dhikr">{esc(t["text_ar"])}</p>' + (
                # Row 149 (Dec 30/31): the reference sits behind a small «من حصن المسلم» tap, not a full line
                f'<details class="dhikr-src"><summary>من حصن المسلم</summary><p class="muted">المصدر: '
                f'{esc(t["reference_ar"].translate(AR_DIGITS))}</p></details></section>'
                if cat.get("source_fold") else
                f'<p class="muted">المصدر: {esc(t["reference_ar"].translate(AR_DIGITS))}</p></section>'))
    if cat.get("source_kind") == "quran":
        out.append(
            '<p class="muted">الآيات كاملة بالنص العثماني برواية حفص عن عاصم، مصدرها '
            '<a href="https://tanzil.net/" target="_blank" rel="noopener noreferrer">'
            'مشروع تنزيل (Tanzil Project)</a> برخصة المشاع الإبداعي CC BY 3.0 دون تغيير. '
            'راجع <a href="/terms/">شروط الاستخدام</a> و<a href="/sources/">المصادر</a>.</p>')
    elif cat.get("source_kind") == "sunnah":
        # S11 (Dec 26): exact text of the hadith as on sunnah.com; listed for a scholar's review
        out.append(
            f'<p class="muted">النص بالتشكيل من <a href="{esc(cat["source_url"])}" target="_blank" '
            'rel="noopener noreferrer">sunnah.com</a> كما هو دون تغيير، والعدد كما ورد في الحديث فقط؛ '
            'والنص في انتظار مراجعة أهل العلم. '
            'راجع <a href="/terms/">شروط الاستخدام</a> و<a href="/sources/">المصادر</a>.</p>')
    elif cat.get("source_kind") == "composite":
        out.append(
            '<p class="muted">هذا الدعاء مركّب من مقاطع من مصادر مختلفة، وليس نصًّا واحدًا '
            'من كتاب «حصن المسلم» ولا حديثًا واحدًا؛ مصدر كل مقطع مبيّن في سطر المصدر أعلاه، '
            'وما لم يثبت عن النبي ﷺ لم يُنسب إليه. راجع <a href="/terms/">شروط الاستخدام</a> '
            'و<a href="/sources/">المصادر</a>.</p>')
    else:
        out.append(
            '<p class="muted">النصوص من كتاب «حصن المسلم من أذكار الكتاب والسنة» '
            'للدكتور سعيد بن علي بن وهف القحطاني، بمراجعها كما وردت فيه؛ '
            'النسخ الرقمي من مشروع HisnElMuslim برخصة MIT. '
            'راجع <a href="/terms/">شروط الاستخدام</a> و<a href="/sources/">المصادر</a>.</p>')
    return "".join(out)


def expand_content(main_html: str, content: dict) -> str:
    main_html = re.sub(r"\{\{surah_text:(\d+)\}\}",
                       lambda m: render_surah_text(content, int(m.group(1))), main_html)
    main_html = re.sub(r"\{\{surah_fadl:([a-z0-9-]+)\}\}",
                       lambda m: render_surah_fadl(content, m.group(1)), main_html)
    main_html = re.sub(r"\{\{adhkar_texts:([a-z0-9-]+)\}\}",
                       lambda m: render_adhkar_texts(content, m.group(1)), main_html)
    return main_html


SHARE_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
              'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" '
              'aria-hidden="true"><circle cx="6" cy="12" r="2.5"/>'
              '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/>'
              '<path d="m8.2 10.8 7-4M8.2 13.2l7 4"/></svg>')
LINK_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
             'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" '
             'aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/>'
             '<path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>')
WA_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
           'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" '
           'aria-hidden="true"><path d="M3.8 20.2l1.2-4.1A8.5 8.5 0 1 1 8 19.1z"/>'
           '<path d="M9 8.6c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.6l-.5.6c.6 1.2 1.6 2.2 2.8 2.8l.6-.5c.2-.2.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.6-.6.8-.9.4-2.2.3-3.9-.8a10 10 0 0 1-3-3c-1.1-1.7-1.2-3-.8-3.9z"/></svg>')
# Share row injected under the <h1> of every generated page (Phase C).
# Behaviour lives in seo-core.js: Web Share API with copy-link fallback;
# on single-player pages the URL carries ?t=<seconds> for the current
# playback position, and opening such a URL seeks the player on load.
SHARE_ROW = (
    '<div class="seo-share">'
    f'<button type="button" class="seo-share-btn" data-share>{SHARE_ICON}'
    '<span>مشاركة</span></button>'
    f'<button type="button" class="seo-share-btn" data-copy-link>{LINK_ICON}'
    '<span>نسخ الرابط</span></button>'
    f'<button type="button" class="seo-share-btn" data-share-whatsapp>{WA_ICON}'
    '<span>واتساب</span></button></div>')
SHARE_ROW_EN = (
    '<div class="seo-share">'
    f'<button type="button" class="seo-share-btn" data-share>{SHARE_ICON}'
    '<span>Share</span></button>'
    f'<button type="button" class="seo-share-btn" data-copy-link>{LINK_ICON}'
    '<span>Copy link</span></button>'
    f'<button type="button" class="seo-share-btn" data-share-whatsapp>{WA_ICON}'
    '<span>WhatsApp</span></button></div>')

ADHKAR_DESC_RE = re.compile(r'(<div class="seo-head">.*?</div>)(<p>(?:(?!</p>).)*</p>)(?=<div class="box"><h2>[^<]*(?:مسموعة|audio)|<section class="box" id="dhikr-)', re.S)
# A page tool right after the page head (tasbih, quiz, weekly wird): the head's intro paragraph moves under the tool.
REC_SRC_RE = re.compile(r'(<p class="rec-bio-src">(?:(?!</p>).)*</p>)((?:<p>(?:(?!</p>).)*</p>)+)(</div></div>)', re.S)
TOOL_INTRO_RE = re.compile(r'(<div class="seo-head">(?:(?!</div>).)*?</h1>)(<p>(?:(?!</p>).)*</p>)(</div>)\s*(<div id="\w+App">(?:(?!</div>).)*</div>)', re.S)

# Surah hub pages (/surahs/<slug>/ and /en/surahs/<slug>/): two buttons right
# under the <h1> so a visitor from search reaches the text or the audio in one
# tap. «اقرأ السورة» -> #text (seo-core.js opens the collapsed text and scrolls
# to it); «استمع للسورة» -> #listen, the section holding the first recitation
# (seo-core.js scrolls there and plays it). Without JS both are plain anchors.
BOOK_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" '
             'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" '
             'aria-hidden="true"><path d="M12 6.5C10.4 5.2 8.2 4.5 4 4.5v13c4.2 0 6.4.7 8 2 1.6-1.3 3.8-2 8-2v-13c-4.2 0-6.4.7-8 2z"/>'
             '<path d="M12 6.5v13"/></svg>')
PLAY_ICON = ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
             '<path d="M8 5.5v13l10.5-6.5z"/></svg>')
SURAH_HUB_RE = re.compile(r"(?:en/)?surahs/[a-z0-9-]+")


def surah_cta(en: bool) -> str:
    read, listen, label = (("Read the surah", "Listen to the surah", "Read or listen") if en
                           else ("اقرأ السورة", "استمع للسورة", "اقرأ أو استمع"))
    return (f'<div class="surah-cta" role="group" aria-label="{label}">'
            f'<a class="surah-cta-btn read" href="#ayah-1" data-cta-read>{BOOK_ICON}<span>{read}</span></a>'
            f'<a class="surah-cta-btn listen" href="#listen" data-cta-listen>{PLAY_ICON}<span>{listen}</span></a>'
            '</div>')


_SURAH_NAV = None


def surah_nav_data():
    """Surah order and names (Arabic from the registry, English from en.json)."""
    global _SURAH_NAV
    if _SURAH_NAV is None:
        reg = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))
        en = json.loads((DATA / "en.json").read_text(encoding="utf-8"))["surahs"]
        _SURAH_NAV = ({s["slug"]: s for s in reg["surahs"]},
                      {s["number"]: s for s in reg["surahs"]},
                      {k: v["name"] for k, v in en.items()})
    return _SURAH_NAV


def surah_pager(slug: str, en: bool) -> str:
    """Previous / next surah links under the surah text, so a reader can go on
    without going back to the index. They open the next page at its text."""
    by_slug, by_number, en_names = surah_nav_data()
    s = by_slug.get(slug)
    if not s:
        return ""
    n, base = s["number"], "/en/surahs/" if en else "/surahs/"
    links = []
    for num, cls, rel, label in ((n - 1, "prev", "prev", "Previous surah" if en else "السورة السابقة"),
                                 (n + 1, "next", "next", "Next surah" if en else "السورة التالية")):
        o = by_number.get(num)
        if not o:
            continue
        name = f"Surah {esc(en_names[o['slug']])}" if en else f"سورة {esc(o['name'])}"
        links.append(f'<a class="surah-pager-link {cls}" href="{base}{o["slug"]}/#text" rel="{rel}">'
                     f'<small>{label}</small><b>{name}</b></a>')
    aria = "Previous and next surah" if en else "السورة السابقة والتالية"
    return f'<nav class="surah-pager" aria-label="{aria}">{"".join(links)}</nav>'


# Arabic pages write numbers in Arabic-Indic digits; a few fact boxes in
# pages.json had Western digits (e.g. Al-Kahf: "110" next to "صفحة ٢٩٣").
FACTS_RE = re.compile(r'<div class="facts">.*?</div>', re.S)


_MUSHAF = None


def mushaf_pages():
    """Madina mushaf pagination (scripts/data/mushaf-pages.json, Tanzil CC BY 3.0)."""
    global _MUSHAF
    if _MUSHAF is None:
        _MUSHAF = json.loads((DATA / "mushaf-pages.json").read_text(encoding="utf-8"))["pages"]
    return _MUSHAF


def surah_page_starts(n: int):
    """[(page, first ayah of surah n on that page, juz)] for every page that holds surah n."""
    out = []
    for pg in mushaf_pages():
        if n in pg["surahs"]:
            a = pg["first"][1] if pg["first"][0] == n else 1
            out.append((pg["p"], a, pg["juz"]))
    return out


SURAH_FIND = {
    False: ('<div class="surah-find"><input type="search" id="surahFind" inputmode="search" autocomplete="off" '
            'placeholder="ابحث باسم السورة أو رقمها" aria-label="ابحث باسم السورة أو رقمها" aria-controls="surahGrid">'
            '<p class="surah-find-none" hidden>لم نجد نتائج. جرّب كلمة أقصر أو اكتبها بلا همزات وتشكيل.</p></div>'),
    True: ('<div class="surah-find"><input type="search" id="surahFind" inputmode="search" autocomplete="off" '
           'placeholder="Search by surah name or number" aria-label="Search by surah name or number" aria-controls="surahGrid">'
           '<p class="surah-find-none" hidden>No surah matches that name or number.</p></div>'),
}


QURAN_FIND = {
    False: ('<form class="surah-find quran-find" action="/#quran" method="get" role="search">'
            '<input type="search" name="q" inputmode="search" autocomplete="off" enterkeyhint="search" required '
            'placeholder="ابحث عن سورة أو قارئ أو آية" aria-label="ابحث عن سورة أو قارئ أو آية"></form>'),
    True: ('<form class="surah-find quran-find" action="/en/#quran" method="get" role="search">'
           '<input type="search" name="q" inputmode="search" autocomplete="off" enterkeyhint="search" required '
           'placeholder="Search a surah, reciter or ayah" aria-label="Search a surah, reciter or ayah"></form>'),
}


RECITER_COUNT_RE = re.compile(r"بصوت ([٠-٩0-9]+) من أشهر القرّاء، (?:ومعاها|ومعها) روابط لتلاواتها بصوت [٠-٩0-9]+ (?:قارئًا|قارئ|قرّاء) (?:تانيين|آخرين)")


RECITER_HUB_RE = re.compile(r"^(en/)?reciters/([a-z0-9-]+)$")
_REL_RECITERS = None

def add_related_reciters(main_html: str, path: str, en: bool) -> str:
    """Audit Dec 31: 8 Arabic reciter hubs had only 2 inbound internal links
    (Al-Muaiqly 130 vs Mohamed Obada 2). Every reciter hub now links the next
    eight reciters in registry order (wrapping), so each hub gains exactly
    eight inbound links from sibling hubs in each language. Titles untouched."""
    global _REL_RECITERS
    m = RECITER_HUB_RE.fullmatch(path.strip("/"))
    if not m or 'class="related-reciters"' in main_html:
        return main_html
    if _REL_RECITERS is None:
        reg = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))["reciters"]
        en_names = json.loads((DATA / "en.json").read_text(encoding="utf-8"))["reciters"]
        _REL_RECITERS = [(r["slug"], r["name"], en_names.get(r["slug"], r["name"])) for r in reg]
    slugs = [s for s, _, _ in _REL_RECITERS]
    if m.group(2) not in slugs:
        return main_html
    i = slugs.index(m.group(2))
    picks = [_REL_RECITERS[(i + k) % len(slugs)] for k in range(1, 9)]
    if en:
        links = "".join(f'<a href="/en/reciters/{s}/">{html.escape(en_name)}</a>' for s, _, en_name in picks)
        block = ('<section class="box related-reciters"><h2>More reciters you may like</h2>'
                 f'<div class="links">{links}</div>'
                 '<p><a href="/en/reciters/">All Quran reciters</a></p></section>')
    else:
        links = "".join(f'<a href="/reciters/{s}/">القرآن الكريم بصوت {html.escape(name)}</a>' for s, name, _ in picks)
        block = ('<section class="box related-reciters"><h2>قرّاء آخرون قد يعجبونك</h2>'
                 f'<div class="links">{links}</div>'
                 '<p><a href="/reciters/">كل قرّاء القرآن الكريم</a></p></section>')
    at = main_html.rfind("</article>")
    return main_html[:at] + block + main_html[at:] if at >= 0 else main_html + block


# Phase 2 (Dec 31 audit): quotable answers + cross-cluster internal links +
# English spelling variants in BODY copy only. No title/description changes
# (measured until Jan 19 verdict). Ruqyah copy reuses existing sourced
# content, makes no medical promises.
SURAH_VARIANTS = {
 "ya-sin": ("Yaseen", "Yasin", "Ya Sin"), "al-baqarah": ("Al-Baqara", "Baqarah"),
 "al-mulk": ("Tabarak", "Al-Mulk"), "al-waqiah": ("Al-Waqi'ah", "Waqiah"),
 "al-kahf": ("Al-Kahf", "Kahf"), "ar-rahman": ("Ar-Rahman", "Rahman"),
 "al-fatihah": ("Al-Fatiha", "Fatihah"), "al-ikhlas": ("Al-Ikhlas", "Ikhlas"),
}
def add_phase2(main_html: str, path: str, en: bool) -> str:
    if 'class="box phase2"' in main_html:
        return main_html
    path = path.strip("/")
    block = ""
    m = re.fullmatch(r"(en/)?surahs/([a-z0-9-]+)", path)
    if m and m.group(2) in SURAH_VARIANTS:
        slug = m.group(2); vars_ = ", ".join(SURAH_VARIANTS[slug])
        if en:
            block = ('<section class="box phase2"><h2>Read and listen</h2>'
              f'<p>This surah is also searched as {vars_}. You can read the full Arabic text with '
              'diacritics and English translation on this page, listen to it recited by the reciters '
              'linked above, or open it in the <a href="/en/mushaf/">Madina mushaf</a>. '
              'Continue with <a href="/en/adhkar/morning/">morning adhkar</a>, '
              '<a href="/en/ruqyah/">ruqyah</a> and <a href="/en/prayer-times/">prayer times</a> — '
              'free, with no ads and no account.</p></section>')
        else:
            block = ('<section class="box phase2"><h2>اقرأ واستمع</h2>'
              '<p>نص السورة كاملًا بالتشكيل في هذه الصفحة، واستماعها بأصوات القرّاء في الروابط أعلاه، '
              'أو افتحها في <a href="/mushaf/">المصحف المدني</a>. وأكمل يومك مع '
              '<a href="/adhkar/morning/">أذكار الصباح</a> و<a href="/ruqyah/">الرقية الشرعية</a> '
              'و<a href="/prayer-times/">مواقيت الصلاة</a> — مجانًا من غير إعلانات ومن غير حساب.</p></section>')
    elif path in ("ruqyah", "en/ruqyah"):
        if en:
            block = ('<section class="box phase2"><h2>What is ruqyah?</h2>'
              '<p>Ruqyah is reciting verses of the Quran and authentic supplications over oneself or '
              'another person, seeking Allah\'s protection and healing. On Sakina Quran you can read '
              'the ruqyah verses written in full above and listen to them with your choice of reciter '
              'and repetition, or hear the <a href="/en/radio/ruqyah/">live ruqyah radio</a>. '
              'See also <a href="/en/adhkar/morning/">morning adhkar</a>, '
              '<a href="/en/adhkar/evening/">evening adhkar</a> and '
              '<a href="/en/ayat-al-sakina/">the verses of Sakina (tranquility)</a>. '
              'Ruqyah does not replace medical care when it is needed.</p></section>')
        else:
            block = ('<section class="box phase2"><h2>ما الرقية الشرعية؟</h2>'
              '<p>الرقية الشرعية هي قراءة آيات من القرآن الكريم وأدعية مأثورة على النفس أو على الغير '
              'طلبًا لحفظ الله وشفائه. في سكينة قرآن تقرأ آيات الرقية مكتوبة كاملة أعلاه وتستمع إليها '
              'باختيار القارئ وعدد مرات التكرار، أو تسمع <a href="/radio/ruqyah/">إذاعة الرقية الشرعية '
              'بث مباشر</a>. وانظر أيضًا <a href="/adhkar/morning/">أذكار الصباح</a> و'
              '<a href="/adhkar/evening/">أذكار المساء</a> و<a href="/ayat-al-sakina/">آيات السكينة</a>. '
              'والرقية لا تغني عن العلاج الطبي عند الحاجة إليه.</p></section>')
    elif re.fullmatch(r"(en/)?adhkar/[a-z0-9-]+", path):
        if en:
            block = ('<section class="box phase2"><h2>Complete your day</h2><p>'
              '<a href="/en/tasbih/">Digital tasbih counter</a> · '
              '<a href="/en/prayer-times/">Prayer times and qibla</a> · '
              '<a href="/en/ruqyah/">Ruqyah written and audio</a> · '
              '<a href="/en/surahs/al-kahf/">Surah Al-Kahf</a></p></section>')
        else:
            block = ('<section class="box phase2"><h2>أكمل يومك</h2><p>'
              '<a href="/tasbih/">سبحة إلكترونية بعدّاد</a> · '
              '<a href="/prayer-times/">مواقيت الصلاة والقبلة</a> · '
              '<a href="/ruqyah/">الرقية الشرعية مكتوبة ومسموعة</a> · '
              '<a href="/surahs/al-kahf/">سورة الكهف</a></p></section>')
    elif path in ("about", "why-sakina", "contact", "en/about", "en/why-sakina", "en/contact"):
        # Widgets page sat at indegree 2 (Jan 2 crawl); link it where site
        # owners reading about Sakina will actually see the offer.
        if en:
            block = ('<section class="box phase2"><h2>Free widgets for your website</h2><p>'
              'Add the <a href="/en/widgets/">ayah of the day, live Quran radio and prayer times '
              'widgets</a> to your site with one snippet — free, no ads, attribution optional.</p></section>')
        else:
            block = ('<section class="box phase2"><h2>ويدجت مجانية لموقعك</h2><p>'
              'أضف <a href="/widgets/">ويدجت آية اليوم وإذاعة القرآن ومواقيت الصلاة</a> '
              'إلى موقعك بسطر واحد — مجانًا من غير إعلانات، ونسبة المصدر اختيارية.</p></section>')
    if not block:
        return main_html
    at = main_html.rfind("</article>")
    return main_html[:at] + block + main_html[at:] if at >= 0 else main_html + block


def fix_reciter_count(main_html: str, en: bool) -> str:
    """Surah intros: the "other reciters" count is the distinct reciters linked on the page minus the
    featured ones (it used to be written by hand and counted the featured ones twice, audit Dec 26)."""
    if en:
        return main_html
    m = RECITER_COUNT_RE.search(main_html)
    if not m:
        return main_html
    slugs = set(re.findall(r'href="/reciters/([a-z0-9-]+)/', main_html)) - {"photos"}
    sec = main_html[main_html.find("<h2"):]
    sec = sec[:sec.find("<h2", 5)] if sec.find("<h2", 5) > 0 else sec
    featured = set(re.findall(r'href="/reciters/([a-z0-9-]+)/', sec)) - {"photos"}
    others = len(slugs - featured)
    n = len(featured) or int(m.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")))
    ar = lambda x: str(x).translate(AR_DIGITS)
    if others <= 0:
        tail = ""
    elif others == 1:
        tail = "، ومعها رابط لتلاوتها بصوت قارئ آخر"
    elif others == 2:
        tail = "، ومعها روابط لتلاواتها بصوت قارئين آخرين"
    elif others <= 10:
        tail = f"، ومعها روابط لتلاواتها بصوت {ar(others)} قرّاء آخرين"
    else:
        tail = f"، ومعها روابط لتلاواتها بصوت {ar(others)} قارئًا آخرين"
    lead = f"بصوت {ar(n)} من أشهر القرّاء" if n > 2 else ("بصوت قارئين من أشهر القرّاء" if n == 2 else "بصوت واحد من أشهر القرّاء")
    return main_html[:m.start()] + lead + tail + main_html[m.end():]


def add_quran_find(main_html: str, path: str, en: bool) -> str:
    """Dec 24 (his audit: the «اقرأ واستمع» tab page had no working search): the Quran hub
    page gets the same search field as the app; it opens the app's Quran screen with the
    words already searched (sakina-tools.js reads ?q=)."""
    if en or path != "quran" or "<section><h2>" not in main_html:
        return main_html
    return main_html.replace("<section><h2>", QURAN_FIND[en] + "<section><h2>", 1)


REC_PAGES_RE = re.compile(r'<p class="muted" data-reciter-pages>([^<]*)((?:<a href="[^"]+">[^<]*</a>(?: · )?)+)</p>')
REC_TOP = ["abdulbasit-abdulsamad", "mahmoud-khalil-al-husary", "muhammad-siddiq-al-minshawi", "mishary-rashid-alafasy", "maher-al-muaiqly",
           "abdulrahman-al-sudais", "saud-al-shuraim", "saad-al-ghamdi", "yasser-al-dosari", "ahmad-al-ajmi"]


def reciter_chips(main_html: str, en: bool) -> str:
    """Design review finding 24: the surah page's reciter links are six chips, then «كل القرّاء» opens the rest
    (every link stays in the page)."""
    def sub(m):
        links = re.findall(r'<a href="([^"]+)">([^<]*)</a>', m.group(2))
        def rank(l):
            slug = l[0].strip("/").split("/")[-2] if l[0].count("/") > 3 else ""
            return REC_TOP.index(slug) if slug in REC_TOP else len(REC_TOP)
        links = sorted(links, key=rank)
        chip = lambda l: f'<a class="chip" href="{l[0]}">{l[1]}</a>'
        top, rest = links[:6], links[6:]
        out = f'<div class="rec-links" data-reciter-pages><p class="muted">{m.group(1).strip().rstrip(":")}:</p><div class="rec-chips">' + "".join(map(chip, top)) + "</div>"
        if rest:
            lbl = f"All reciters ({len(links)})" if en else f"كل القرّاء ({ar_num(len(links))})"
            out += f'<details class="rec-more"><summary>{lbl}</summary><div class="rec-chips">' + "".join(map(chip, rest)) + "</div></details>"
        return out + "</div>"
    main_html = REC_PAGES_RE.sub(sub, main_html, count=1)
    # one card in the «أشهر القراء» list was written as a sentence; it reads as the name, like the others
    i = main_html.find('<section class="box" id="listen">')
    if i >= 0:
        j = main_html.find("</section>", i)
        part = re.sub(r'<b>(?:سورة [^<]*? بصوت|Surah [^<]*? by) ([^<]+)</b>', r'<b>\1</b>', main_html[i:j])
        main_html = main_html[:i] + part + main_html[j:]
    return main_html


def add_surah_find(main_html: str, path: str, en: bool) -> str:
    """Search box above the surah index grid (filtered in seo-core.js)."""
    if path not in ("surahs", "en/surahs") or '<div class="grid">' not in main_html:
        return main_html
    main_html = main_html.replace('<div class="grid">', SURAH_FIND[en] + '<div class="grid" id="surahGrid">', 1)
    if en:
        return main_html
    _, by_num, _ = surah_nav_data()

    def row(m):
        n = int(m.group(2).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")))
        sv = by_num.get(n)
        starts = surah_page_starts(n)
        if not sv or not starts:
            return m.group(0)
        v = sv["verses"]
        return (f'<a class="card ix" href="{m.group(1)}">{m.group(2)}. {m.group(3)}'
                f'<span class="ix-meta" aria-hidden="true"><small>{ar_num(v)} {ayah_word(v)}</small>'
                f'<i class="ix-lead"></i><b>{ar_num(starts[0][0])}</b></span></a>')
    # Dec 24 (his PDF): one row per surah like a book's contents page, with the bookmark on top (seo-core.js).
    return re.sub(r'<a class="card" href="(/surahs/[^"]+/)">([٠-٩]+)\. ([^<]+)</a>', row, main_html)


def add_surah_cta(main_html: str, path: str, en: bool) -> str:
    """Insert the read/listen row on surah hubs; tag the first audio section #listen."""
    if not SURAH_HUB_RE.fullmatch(path) or 'id="text"' not in main_html:
        return main_html
    first = main_html.find("<audio")
    if first < 0 or 'id="listen"' in main_html:
        return main_html
    # The section that holds the first player; on pages whose player cards sit
    # directly in the article (al-Fatiha), the first card itself.
    start = main_html.rfind('<section class="box">', 0, first)
    tag = '<section class="box">'
    if start < 0 or "</section>" in main_html[start:first]:
        start, tag = main_html.rfind('<div class="card">', 0, first), '<div class="card">'
    if start < 0:
        return main_html
    main_html = main_html[:start] + tag[:-1] + ' id="listen">' + main_html[start + len(tag):]
    text_at = main_html.find('id="text"')
    end = main_html.find("</details>", text_at)
    if end > 0:
        end += len("</details>")
        main_html = main_html[:end] + surah_pager(path.rsplit("/", 1)[-1], en) + main_html[end:]
    main_html = style_surah_text(main_html, path.rsplit("/", 1)[-1])
    return main_html.replace("</h1>", "</h1>" + surah_cta(en), 1)


def add_quiz_link(main_html: str, path: str, en: bool) -> str:
    """Row 35 (quiz deep links): each surah page links to the memorization quiz set to that surah."""
    if not SURAH_HUB_RE.fullmatch(path.strip("/")) or "memorization-quiz/?surah=" in main_html:
        return main_html
    by_slug, _, en_names = surah_nav_data()
    slug = path.strip("/").rsplit("/", 1)[-1]; s = by_slug.get(slug)
    at = main_html.find('<nav class="related"')
    if not s or at < 0:
        return main_html
    at = main_html.find('<div class="links">', at)
    if at < 0:
        return main_html
    at += len('<div class="links">')
    a = (f'<a href="/en/memorization-quiz/?surah={s["number"]}">Test your memorization of Surah {esc(en_names.get(slug, slug))}</a>' if en
         else f'<a href="/memorization-quiz/?surah={s["number"]}">اختبر حفظك لسورة {esc(s["name"])}</a>')
    return main_html[:at] + a + main_html[at:]
_CONTENT = None


def _content() -> dict:
    global _CONTENT
    if _CONTENT is None:
        _CONTENT = load_content()
    return _CONTENT


def add_surah_opening(main_html: str, page: dict, en: bool, content: dict) -> str:
    """Row 28 (thin reciter x surah pages, T-20): each page also shows the opening ayahs of the surah, verbatim from the
    Tanzil Uthmani text the surah pages use, and where the surah sits in the Madina mushaf, with links to read it."""
    if not re.fullmatch(r"(en/)?reciters/[a-z0-9-]+/[a-z0-9-]+", page["path"].strip("/")) or 'class="box rs-open"' in main_html \
            or 'data-related="surah"' not in main_html:
        return main_html
    slug = page["path"].rstrip("/").rsplit("/", 1)[-1]
    by_slug, _, en_names = surah_nav_data()
    reg = by_slug.get(slug)
    if not reg:
        return main_html
    n = reg["number"]; s = content["surahs"][n]
    picked, words = [], 0
    for a in s["ayahs"]:
        picked.append(a); words += len(a["text"].split())
        if words >= 24 or len(picked) == 5:
            break
    text = " ".join(f'{esc(a["text"])} <span class="ayah-num">﴿{ar_num(a["n"])}﴾</span>' for a in picked)
    if n not in (1, 9):  # the basmala on a line of its own, as on the surah page; the text itself is unchanged
        m = re.match(r"(\S+ \S+ \S+ \S+) ", text)
        if m and HARAKAT_RE.sub("", m.group(1)) == BASMALA_BARE:
            text = '<span class="basmala">' + m.group(1) + "</span> " + text[m.end():]
    pages = [p for p, _, _ in surah_page_starts(n)]
    name = esc(s["name_ar"]) if not en else esc(en_names.get(slug) or s["name_translit"])
    hub = f'/en/surahs/{slug}/' if en else f'/surahs/{slug}/'
    mus = f'/mushaf/?surah={n}'
    if en:
        where = (f"In the Madina mushaf, Surah {name} is on page {pages[0]}." if len(pages) == 1 else
                 f"In the Madina mushaf, Surah {name} runs from page {pages[0]} to page {pages[-1]}.") if pages else ""
        head = f"Text of Surah {name}" if len(picked) == len(s["ayahs"]) else f"Opening of Surah {name}"
        box = (f'<section class="box rs-open"><h2>{head}</h2>'
               f'<p class="quran" lang="ar" dir="rtl">{text}</p>'
               f'<p>{where} <a href="{hub}#text">Read the whole surah</a> · <a href="{mus}">Open it in the mushaf</a></p>'
               '<p class="muted">Quran text in the Uthmani script, Hafs from Asim, from the Tanzil Project (CC BY 3.0), unchanged.</p></section>')
    else:
        where = (f"تقع سورة {name} في مصحف المدينة في الصفحة {ar_num(pages[0])}." if len(pages) == 1 else
                 f"تقع سورة {name} في مصحف المدينة من الصفحة {ar_num(pages[0])} إلى الصفحة {ar_num(pages[-1])}.") if pages else ""
        head = f"نص سورة {name}" if len(picked) == len(s["ayahs"]) else f"مطلع سورة {name}"
        box = (f'<section class="box rs-open"><h2>{head}</h2>'
               f'<p class="quran" lang="ar">{text}</p>'
               f'<p>{where} <a href="{hub}#text">اقرأ السورة كاملة</a> · <a href="{mus}">افتحها في المصحف</a></p>'
               '<p class="muted">النص القرآني بالرسم العثماني برواية حفص عن عاصم، من مشروع تنزيل (CC BY 3.0) دون تغيير.</p></section>')
    at = main_html.find('<section class="box" data-related="surah">')
    if at < 0:
        at = main_html.rfind("</article>")
    return main_html if at < 0 else main_html[:at] + box + main_html[at:]


BASMALA_RE = re.compile(r'(<span class="ayah" id="ayah-1">)(\S+ \S+ \S+ \S+) ')
BASMALA_BARE = "بسم ٱلله ٱلرحمن ٱلرحيم"
HARAKAT_RE = re.compile("[\u064b-\u0652\u0670]")
AYAH_NUM_RE = re.compile(r'(<span class="ayah-num" aria-label="[^"]+">)﴿([٠-٩]+)﴾</span>')


def style_surah_text(main_html: str, slug: str) -> str:
    """Dress the surah text as a page of its own: a framed panel with the
    surah's name at the top, the basmala on a line of its own, and each verse
    number in a gold medallion. The Tanzil text stays verbatim and in place:
    the basmala is only wrapped (still inside verse 1), and the ﴿﴾ around
    each number stay in the text for copying, hidden from view."""
    by_slug, _, _ = surah_nav_data()
    s = by_slug.get(slug)
    start = main_html.find('<p class="quran surah-text"')
    if not s or start < 0:
        return main_html
    end = main_html.find("</p>", start)
    body = main_html[start:end]
    if s["number"] not in (1, 9):
        m = BASMALA_RE.search(body)
        if m and HARAKAT_RE.sub("", m.group(2)) == BASMALA_BARE:
            body = (body[:m.start()] + m.group(1) + '<span class="basmala">' + m.group(2)
                    + "</span> " + body[m.end():])
    # Dec 26 (his note: numbers sat low in the star): the digits get their own span, sized by how many there are,
    # so the stylesheet can centre one, two and three digits; the text stays the same for copying.
    body = AYAH_NUM_RE.sub(lambda m: m.group(1) + '<span class="an-b">﴿</span><span class="an-d" data-d="' + str(len(m.group(2))) + '">' + m.group(2) + '</span><span class="an-b">﴾</span></span>', body)
    body = body.replace("۞", '<span class="hizb">۞</span>')
    starts = surah_page_starts(s["number"])
    # Dec 30: juz from each ayah's own place (quran_divisions.py), not from the page's first ayah, which put al-Ahqaf
    # in juz 25 too and marked a juz's start one page late
    from quran_divisions import juz_of, starts as div_starts
    juz = sorted({juz_of(s["number"], a) for a in range(1, s["verses"] + 1)})
    juz_txt = ("الجزء " + ar_num(juz[0])) if len(juz) == 1 else ("الأجزاء " + ar_num(juz[0]) + "–" + ar_num(juz[-1])) if juz else ""
    banner = (f'<div class="surah-banner" aria-hidden="true"><b>سورة {esc(s["name"])}</b>'
              f'<small>{ar_num(s["verses"])} {ayah_word(s["verses"])} · {esc(s["revelation"])}'
              + (f' · {juz_txt}' if juz_txt else "") + '</small></div>')
    # A small gold page number where each Madina page starts, and the juz at the very ayah where one starts.
    juz_at = {a: k for k, ((su, a), _) in div_starts("juz").items() if su == s["number"] and a > 1}
    for pg, a, j in starts:
        label = f'<b>{ar_num(pg)}</b>' + (f'<i>الجزء {ar_num(juz_at.pop(a))}</i>' if a in juz_at else "")
        m_tag = re.search(rf'<span class="ayah(?: sajda)?" id="ayah-{a}">', body)
        k = m_tag.start() if m_tag else -1
        if k >= 0:
            body = body[:k] + f'<span class="pg-mark" title="صفحة {ar_num(pg)} في مصحف المدينة">{label}</span>' + body[k:]
    for a, k in juz_at.items():  # a juz that starts inside a page, not at its top
        m_tag = re.search(rf'<span class="ayah(?: sajda)?" id="ayah-{a}">', body)
        if m_tag:
            body = body[:m_tag.start()] + f'<span class="pg-mark"><i>الجزء {ar_num(k)}</i></span>' + body[m_tag.start():]
    return (main_html[:start] + f'<div class="surah-page" data-surah="{s["number"]}">' + banner + body
            + "</p></div>" + main_html[end + len("</p>"):])


# Remembers the language picked with the EN / ع switch (sakina:lang) so the
# whole site follows it: an Arabic page with an English twin opens the twin,
# and the other way round. Only a click on the switch sets it, so search
# engines (no stored value) always get the page they asked for. Since Dec 30
# the redirect keeps the query (?page=300, utm_*) and the #ayah, and a visit
# that comes straight from a search engine stays on the language it clicked. A link that
# deliberately opens the other language (the Arabic player from an English
# page) is let through once. index.html carries the same script by hand.
LANG_JS = (
    '<script>try{(function(){var d=document,s=sessionStorage,h=d.documentElement.lang,'
    'L=localStorage.getItem("sakina:lang");if(s.getItem("sakina:langOnce")===h){s.removeItem("sakina:langOnce")}'
    'else if(L&&L!==h){var a=d.querySelector(\'link[rel="alternate"][hreflang="\'+L+\'"]\'),u=a&&a.href,'
    'm={"#radio":"radio/","#quran":"quran/","#ruqyah":"ruqyah/","#adhkar":"adhkar/","#prayer":"prayer-times/"};'
    'if(u&&L==="en"&&/\\/en\\/$/.test(u)&&m[location.hash])u+=m[location.hash];'
    'if(u&&u!==location.href.split(/[?#]/)[0]&&!/(^|\\.)(google|bing|duckduckgo|yahoo|yandex|baidu|ecosia|search\\.brave)\\./.test(d.referrer.split("/")[2]||""))location.replace(u+location.search+(u!==a.href?"":location.hash))}'
    'd.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[hreflang],a[data-open-ar]");if(!a)return;if(a.hasAttribute("data-open-ar")){try{s.setItem("sakina:langOnce","ar")}catch(x){}return}'
    'try{if(a.classList.contains("lang-switch"))localStorage.setItem("sakina:lang",a.hreflang);'
    'else if(a.hreflang!==h)s.setItem("sakina:langOnce",a.hreflang)}catch(x){}})})()}catch(e){}</script>')


# Language switch (EN / العربية) added to every page's header, just before the
# header closes. Arabic is the default; an Arabic page with an English twin
# links to it, otherwise to the English home. Inline style keeps it out of
# the CSS budgets.
SWITCH_STYLE = "font:600 13px system-ui,sans-serif;text-decoration:none"
HEADER_END_RE = re.compile(r"(\s*</div>\s*</div></header>)\s*$")


def lang_switch(href: str, to_en: bool) -> str:
    if to_en:
        return (f'<a class="icon-btn lang-switch" href="{href}" hreflang="en" lang="en" '
                f'aria-label="EN, English version" title="English" style="{SWITCH_STYLE}">EN</a>')
    return (f'<a class="icon-btn lang-switch" href="{href}" hreflang="ar" lang="ar" '
            f'aria-label="النسخة العربية" title="العربية" style="{SWITCH_STYLE};width:auto;padding:0 12px">العربية</a>')


def add_switch(header: str, switch: str) -> str:
    out, n = HEADER_END_RE.subn(lambda m: switch + m.group(1), header.rstrip("\n"), count=1)
    if n != 1:
        raise ValueError("header has no closing </div></div></header> for the language switch")
    return out + "\n"


# Which bottom tab / top link is "current" for a page, by its first path
# segment. Pages outside these sections (about, sources, sitemap...) mark none.
# Reciter pages deliberately mark no dock tab: the dock has no reciters tab,
# and highlighting "القرآن" there read as the wrong section. The top nav
# still marks القرّاء.
DOCK_SECTION = {"": "radio", "radio": "radio", "quran": "quran", "mushaf": "quran",
                "surahs": "quran", "ruqyah": "ruqyah",
                "adhkar": "adhkar", "prayer-times": "prayer"}
TOP_SECTION = {"mushaf": "quran", "surahs": "surahs", "reciters": "reciters"}


def mark_current(html: str, path: str) -> str:
    prefix = ""
    if path == "en" or path.startswith("en/"):
        path, prefix = path[3:], "en/"
    seg = path.split("/", 1)[0]
    nav = DOCK_SECTION.get(seg)
    if nav:
        html = html.replace(f'data-nav="{nav}">',
                            f'data-nav="{nav}" aria-current="page">', 1)
    top = TOP_SECTION.get(seg, seg if seg in DOCK_SECTION else None)
    if top:
        html = re.sub(r'(<nav class="tabs-top"[^>]*>.*?<a href="/' + prefix + re.escape(top)
                      + r'/")', r'\1 aria-current="page"', html, count=1, flags=re.S)
    return html


def add_visible_faq(main_html: str, page: dict, en: bool) -> str:
    """FAQPage schema must match visible content (Google policy): render any
    schema Q/A pair whose question is not already in the page text."""
    graph = page.get("schema", {}).get("@graph", []) if isinstance(page.get("schema"), dict) else []
    pairs = []
    for e in graph:
        if e.get("@type") == "FAQPage":
            for q in e.get("mainEntity", []):
                ans = (q.get("acceptedAnswer") or {}).get("text", "")
                if q.get("name") and ans:
                    pairs.append((q["name"], ans))
    if not pairs:
        return main_html
    text = html.unescape(re.sub(r"<[^>]+>", " ", main_html))
    text = re.sub(r"\s+", " ", text)
    missing = [(q, a) for q, a in pairs if re.sub(r"\s+", " ", q) not in text]
    if not missing:
        return main_html
    items = "".join(f"<h3>{esc(q)}</h3><p>{esc(a)}</p>" for q, a in missing)
    # A visible FAQ section with differently-worded questions already exists on
    # many pages; merge the schema pairs into it instead of a second heading.
    m = re.search(r"<h2>(?:أسئلة شائعة|Common questions|Questions)</h2>", main_html)
    if m:
        end = main_html.find("</section>", m.end())
        if end > 0:
            return main_html[:end] + items + main_html[end:]
    heading = "Common questions" if en else "أسئلة شائعة"
    sec = f'<section class="box faq-visible"><h2>{heading}</h2>{items}</section>'
    if "</article>" in main_html:
        return main_html.replace("</article>", sec + "</article>", 1)
    return main_html + sec


DAILY_LINK_TYPES = {"reciter-surah", "surah-hub", "reciter-hub", "radio-station"}

RECITER_SURAH_RE = re.compile(r"(?:en/)?reciters/[a-z0-9-]+/([a-z0-9-]+)")
# Generic player notes repeated verbatim on ~200 Arabic reciter×surah pages.
PLAYER_NOTE_RE = re.compile(
    r"<p>(?:لا يبدأ تحميل (?:ملف )?(?:التلاوة|الصوت)[^<]*|يبدأ تحميل الصوت[^<]*"
    r"|اضغط تشغيل للاستماع[^<]*)</p>")
VISIBLE_FAQ_AR_RE = re.compile(
    r'<section class="box"><h2>أسئلة شائعة</h2>.*?</section>', re.S)


_RECITER_BIO_AR: dict | None = None


def _load_reciter_bios_ar() -> dict:
    """slug -> (bio text html, source line html) from each AR reciter page's own hero."""
    global _RECITER_BIO_AR
    if _RECITER_BIO_AR is None:
        _RECITER_BIO_AR = {}
        data = json.loads((ROOT / "scripts" / "data" / "pages.json").read_text(encoding="utf-8"))
        for pg in data["pages"]:
            m = re.fullmatch(r"reciters/([a-z0-9-]+)", pg["path"])
            if not m:
                continue
            b = re.search(r'<p class="rec-bio">(.*?)</p><p class="rec-bio-src">(.*?)</p>', pg["main_html"], re.S)
            n = re.search(r"<h1>القرآن الكريم بصوت (.*?)</h1>", pg["main_html"])
            if b:
                src = re.sub(r"\s*$", "", b.group(2))
                _RECITER_BIO_AR[m.group(1)] = (b.group(1), src + "." if not src.endswith(".") else src,
                                               n.group(1) if n else "")
    return _RECITER_BIO_AR


def reciter_bio_ar(slug: str):
    v = _load_reciter_bios_ar().get(slug)
    return (v[0], v[1]) if v else None


def reciter_name_ar(slug: str) -> str:
    v = _load_reciter_bios_ar().get(slug)
    return v[2] if v else ""


OTHER_RECITERS_SHOWN = 6


def pick_others(links: list, key: str, n: int = OTHER_RECITERS_SHOWN) -> list:
    """A fixed, page-specific window of n links (audit Dec 25, H1). The full list of up to 41
    reciters was the same block on every page of a surah; each page now links its own six, so
    together the pages still link every reciter, and the surah hub keeps the complete list."""
    if len(links) <= n:
        return links
    start = sum(ord(c) for c in key) % len(links)
    return [links[(start + i) % len(links)] for i in range(n)]


def cap_other_reciters(main_html: str, path: str) -> str:
    m = re.search(r'(<section class="box" data-related="surah"><h2>[^<]*</h2><p>)(.*?)(</p>)', main_html, re.S)
    if not m:
        return main_html
    parts = [x for x in m.group(2).split(" · ") if x.strip()]
    tail = [x for x in parts if "/surahs/" in x and "/reciters/" not in x]
    reciters = [x for x in parts if "/reciters/" in x]
    kept = pick_others(reciters, path) + tail
    return main_html[:m.start(2)] + " · ".join(kept) + main_html[m.end(2):]


def slim_reciter_surah(main_html: str, page: dict, en: bool) -> str:
    """Reciter×surah pages focus on the recitation itself. The surah hub is
    the primary place for surah facts, text and fadl, so the repeated
    surah-facts sentence, facts chips, generic FAQ (verses/order/other
    reciters — identical for every reciter of the same surah) and generic
    player note are dropped here, and the intro links to the hub instead.
    Titles, URLs and canonicals are untouched; the FAQPage schema is
    stripped in render_page so schema still matches visible text."""
    m = RECITER_SURAH_RE.fullmatch(page["path"])
    if not m:
        return main_html
    slug = m.group(1)
    by_slug, _, en_names = surah_nav_data()
    surah = by_slug.get(slug)
    if not surah:
        return main_html
    if en:
        hub = (f' Read the text, translation and surah information on the '
               f'<a href="/en/surahs/{slug}/">Surah {esc(en_names[slug])} page</a>.')
        keep_sentences = 2
    else:
        hub = (f' نص السورة ومعلوماتها وفضلها في '
               f'<a href="/surahs/{slug}/">صفحة سورة {esc(surah["name"])}</a>.')
        keep_sentences = 1

    def trim_intro(match: re.Match) -> str:
        intro = match.group(1)
        parts = intro.split(". ")
        if len(parts) <= keep_sentences:
            return match.group(0)
        kept = ". ".join(parts[:keep_sentences])
        if not kept.endswith("."):
            kept += "."
        return f"</h1><p>{kept}{hub}</p>"

    main_html = re.sub(r"</h1><p>(.*?)</p>", trim_intro, main_html, count=1, flags=re.S)
    # Audit Dec 25 (H1): pages for one surah by different reciters shared most of their text. Each
    # one now carries what is true of this reciter only: the sourced bio from the reciter's own page
    # (Wikipedia, CC BY-SA, with its credit line) and where this recording is hosted. Nothing generated.
    if en:
        rslug = page["path"].split("/")[2]
        bios_en = json.loads((DATA / "reciter-bios-en.json").read_text(encoding="utf-8"))
        if rslug in bios_en and 'class="box rec-about"' not in main_html:
            name_en, bio_en = bios_en[rslug]
            about = (f'<section class="box rec-about"><h2>About {esc(name_en)}</h2><p>{esc(bio_en)}</p></section>')
            main_html = re.sub(r'(<section class="box" data-related=)', about + r'\1', main_html, count=1)
    if not en:
        rslug = page["path"].split("/")[1]
        bio = reciter_bio_ar(rslug)
        if bio and 'class="box rec-about"' not in main_html:
            text, src = bio
            about = (f'<section class="box rec-about"><h2>عن الشيخ {esc(reciter_name_ar(rslug))}</h2><p>{text}</p>'
                     f'<p class="rec-bio-src">{src} وتلاوة سورة {esc(surah["name"])} دي مسموعة من mp3quran.net.</p></section>')
            main_html = re.sub(r'(<section class="box" data-related=)', about + r'\1', main_html, count=1)
    main_html = cap_other_reciters(main_html, page["path"])
    main_html = FACTS_RE.sub("", main_html, count=1)
    main_html = VISIBLE_FAQ_AR_RE.sub("", main_html, count=1)
    main_html = PLAYER_NOTE_RE.sub("", main_html, count=1)
    return main_html


def strip_faq_schema(page: dict) -> dict:
    """Copy of the page schema without FAQPage (reciter×surah slimming)."""
    schema = page.get("schema")
    if not isinstance(schema, dict) or "@graph" not in schema:
        return schema
    graph = [e for e in schema["@graph"] if e.get("@type") != "FAQPage"]
    if len(graph) == len(schema["@graph"]):
        return schema
    return {**schema, "@graph": graph}


def add_cluster_content(main_html: str, page: dict, en: bool, content: dict) -> str:
    """Topical-cluster depth on proven-impression pages (seo_audit
    rankings-push: positions 8-20, add the missing section + contextual
    links, smallest change). Sourced fadl only (fadl.json); Ya-Sin has
    none by policy. English gets extractable FAQ + read/translation links
    (ai_seo), no machine-rendered fadl claims."""
    path = page["path"]
    seg = path[3:] if path.startswith("en/") else path
    by_slug, _, en_names = surah_nav_data()
    block = ""
    m = re.fullmatch(r"reciters/[a-z0-9-]+/([a-z0-9-]+)", seg)
    if m and m.group(1) in by_slug:
        slug = m.group(1); surah = by_slug[slug]
        if en:
            # No generic FAQ here: the surah hub carries the surah facts,
            # text and translation; this page links to it (slimming wave).
            sn = en_names[slug]
            block = ('<section class="box cluster-links"><h2>Read and reflect</h2><div class="links">'
                     f'<a href="/en/surahs/{slug}/#text">Surah {esc(sn)} text with English translation</a>'
                     f'<a href="/mushaf/?surah={surah["number"]}">Read it in the Madina mushaf</a>'
                     "</div></section>")
        else:
            # Fadl lives on the surah hub only; link to it instead of
            # repeating the same section on every reciter's page.
            has_fadl = bool((content["fadl"].get(slug) or {}).get("fadl_ar"))
            links = [f'<a href="/surahs/{slug}/#text">سورة {esc(surah["name"])} مكتوبة كاملة بالتشكيل</a>',
                     f'<a href="/mushaf/?surah={surah["number"]}">اقرأها في المصحف المدني</a>']
            if has_fadl:
                links.append(f'<a href="/surahs/{slug}/#fadl">فضل سورة {esc(surah["name"])}</a>')
            if slug == "al-mulk":
                links += ['<a href="/quran-before-sleep/">قرآن قبل النوم</a>',
                          '<a href="/adhkar/sleep/">أذكار النوم مكتوبة</a>']
            if slug == "al-baqarah":
                links += ['<a href="/ruqyah/">الرقية الشرعية وخواتيم البقرة</a>',
                          '<a href="/adhkar/sleep/">أذكار النوم وآخر آيتين من البقرة</a>']
            block = ('<section class="box cluster-links"><h2>اقرأ وتدبر</h2><div class="links">'
                     + "".join(links) + "</div></section>")
    elif seg in ("adhkar/evening", "adhkar/morning") and not en:
        when = "المساء" if seg.endswith("evening") else "الصباح"
        block = ('<section class="box faq-visible"><h2>أسئلة شائعة</h2>'
                 f'<h3>هل أذكار {when} مكتوبة كاملة بالتشكيل؟</h3>'
                 f'<p>نعم، أذكار {when} في هذه الصفحة مكتوبة كاملة بالتشكيل مع عدد مرات كل ذكر '
                 'ومصدره، وبعدّاد يساعدك على إتمام التكرار دون إعلانات.</p>' +
                 ('<h3>كلمات أذكار الصباح مشاري راشد العفاسي مكتوبة؟</h3>'
                 '<p>نعم، كلمات أذكار الصباح مكتوبة كاملة بالتشكيل في هذه الصفحة، والتسجيل الصوتي بصوت مشاري راشد العفاسي.</p>' if when == "الصباح" else '') +
                 f'<h3>هل توجد أذكار {when} مسموعة؟</h3>'
                 '<p>نعم، يوجد تسجيل صوتي أعلى الصفحة لا يبدأ تحميله إلا عند الضغط على تشغيل.</p>'
                 '<div class="links"><a href="/prayer-times/">مواقيت الصلاة اليوم</a>'
                 '<a href="/tasbih/">سبحة إلكترونية وعدّاد تسبيح</a>'
                 '<a href="/quran-before-sleep/">قرآن قبل النوم</a>'
                 '<a href="/surahs/al-baqarah/#text">آية الكرسي في سورة البقرة مكتوبة</a>'
                 '<a href="/surahs/al-ikhlas/#text">سورة الإخلاص مكتوبة</a></div></section>')
    elif seg.startswith("adhkar/") and not en and seg not in ("adhkar/morning", "adhkar/evening"):
        # Arabic adhkar detail pages had indegree 2 (hub + language twin)
        # while English twins carry curated related links (en_pages.py).
        # Mirror that map with Arabic anchors from the registry names.
        related = {"sleep": ["evening", "dreams", "waking-up"], "after-prayer": ["morning", "evening", "kaffarat-al-majlis"],
                   "anxiety-sorrow": ["distress", "istighfar", "sleep"], "distress": ["anxiety-sorrow", "dua-for-pain", "debt", "dua-when-difficult"],
                   "debt": ["distress", "anxiety-sorrow", "istighfar"], "istighfar": ["salawat", "morning", "evening"],
                   "salawat": ["istighfar", "adhan", "after-prayer"], "waking-up": ["morning", "clothes", "rooster-donkey", "wudu"],
                   "wudu": ["mosque", "adhan", "after-prayer"], "mosque": ["adhan", "wudu", "home"],
                   "adhan": ["mosque", "after-prayer", "salawat"], "home": ["travel", "clothes", "toilet", "rooster-donkey"],
                   "travel": ["home", "hajj-umrah-duas", "rain"], "food": ["home", "travel", "dua-breaking-fast"],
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
                   "dua-for-pain": ["visiting-sick", "distress", "anxiety-sorrow"],
                   "rooster-donkey": ["waking-up", "home", "morning"],
                   "clothes": ["waking-up", "home", "morning"],
                   "toilet": ["home", "wudu", "waking-up"],
                   "wind-thunder": ["rain", "dua-for-rain-seeking", "travel"],
                   "new-moon": ["rain", "dua-breaking-fast", "morning"],
                   "sneezing": ["visiting-sick", "food", "kaffarat-al-majlis"],
                   "calamity": ["condolence", "dua-for-deceased", "istighfar"],
                   "visiting-graves": ["dua-for-deceased", "condolence", "istighfar"]}
        # Row 89 (Dec 30): thirteen pages had only the hub and their twin linking to them. Add them where they belong,
        # on the pages of the same need, so each has at least four real links in.
        more = {"anxiety-sorrow": ["anger", "dua-surrender-overthinking"], "istighfar": ["anger", "virtues-of-tasbih", "dua-for-rizq"],
                "distress": ["calamity", "dua-surrender-overthinking"], "dua-when-difficult": ["calamity"],
                "waking-up": ["dreams"], "istikhara": ["dua-for-marriage", "dua-surrender-overthinking"],
                "dua-for-rizq": ["dua-for-marriage"], "debt": ["dua-for-rizq", "dua-when-difficult"],
                "entering-market": ["dua-for-rizq"], "calamity": ["dua-when-difficult"], "food": ["entering-market", "sneezing"],
                "mosque": ["hajj-umrah-duas"], "salawat": ["hajj-umrah-duas", "virtues-of-tasbih"], "kaffarat-al-majlis": ["sneezing"],
                "wudu": ["toilet"], "clothes": ["toilet"], "after-prayer": ["virtues-of-tasbih"],
                "new-moon": ["wind-thunder"], "travel": ["wind-thunder", "entering-market"],
                "dua-surrender-overthinking": ["anxiety-sorrow", "distress", "istikhara"], "dreams": ["anxiety-sorrow"]}
        for k, v in more.items():
            related[k] = related.get(k, []) + [o for o in v if o not in related.get(k, [])]
        slug = seg.split("/", 1)[1]
        names = {a["slug"]: a["name"] for a in
                 json.loads((DATA / "registries.json").read_text(encoding="utf-8"))["adhkar"]}
        links = [f'<a href="/adhkar/{o}/">{esc(names[o])}</a>'
                 for o in related.get(slug, []) if o in names and o != slug]
        # Ring-link the next two registry categories: the 32 Hisn categories
        # added Dec 30 are in no curated map, so they sat at indegree 2
        # (hub + twin). The ring guarantees every category real inbound links.
        order = list(names)
        if slug in order:
            i = order.index(slug)
            for k in (1, 2):
                o = order[(i + k) % len(order)]
                link = f'<a href="/adhkar/{o}/">{esc(names[o])}</a>'
                if link not in links:
                    links.append(link)
        if slug in ("dua-for-pain", "visiting-sick"):  # row 89: pain and visiting the sick go with the ruqyah page
            links.append('<a href="/ruqyah/">الرقية الشرعية من القرآن والسنة</a>')
        links.append('<a href="/tasbih/">سبحة إلكترونية وعدّاد تسبيح</a>')
        block = ('<section class="box cluster-links"><h2>أذكار وأدعية ذات صلة</h2><div class="links">'
                 + "".join(links) + "</div></section>")
    elif seg.startswith("prayer-times/"):
        # Ring-link each city to the next three in registry order so no
        # city page sits at indegree 2 (hub + language twin only).
        cities = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))["prayer_cities"]
        slugs = [c["slug"] for c in cities]
        slug = seg.split("/", 1)[1]
        if slug in slugs:
            i = slugs.index(slug)
            nxt = [cities[(i + k) % len(cities)] for k in (1, 2, 3)]
            if en:
                links = [f'<a href="/en/prayer-times/{c["slug"]}/">Prayer times in '
                         f'{esc(c["slug"].replace("-", " ").title())} today</a>' for c in nxt]
                block = ('<section class="box cluster-links"><h2>More cities</h2><div class="links">'
                         + "".join(links) + "</div></section>")
            else:
                links = [f'<a href="/prayer-times/{c["slug"]}/">{esc(c["name"])}</a>' for c in nxt]
                # Dec 25 (site pass): the page already has an «مدن أخرى» box; add the
                # ring links into it instead of a second box with the same purpose.
                head = '<h2>مدن أخرى</h2><div class="links">'
                if head in main_html:
                    i = main_html.index(head) + len(head)
                    j = main_html.index("</div>", i)
                    have = main_html[i:j]
                    extra = "".join(a for a, c in zip(links, nxt) if f'/prayer-times/{c["slug"]}/' not in have)
                    return main_html[:j] + extra + main_html[j:]
                block = ('<section class="box cluster-links"><h2>مواقيت الصلاة في مدن أخرى</h2><div class="links">'
                         + "".join(links) + "</div></section>")
    elif seg == "radio/cairo":
        if en:
            block = ('<section class="box cluster-links"><h2>More on Sakina</h2><div class="links">'
                     '<a href="/en/prayer-times/cairo/">Prayer times in Cairo today</a>'
                     '<a href="/en/radio/makkah/">Makkah Quran radio live</a>'
                     '<a href="/en/radio/ruqyah/">Ruqyah radio live</a></div></section>')
        else:
            block = ('<section class="box cluster-links"><h2>روابط ذات صلة</h2><div class="links">'
                     '<a href="/prayer-times/cairo/">مواقيت الصلاة في القاهرة اليوم</a>'
                     '<a href="/radio/makkah/">إذاعة القرآن الكريم من مكة مباشر</a>'
                     '<a href="/radio/ruqyah/">إذاعة الرقية الشرعية مباشر</a></div></section>')
    if not block:
        return main_html
    if 'class="daily-links"' in main_html:
        return main_html.replace('<section class="box daily-links"', block + '<section class="box daily-links"', 1)
    if 'class="related"' in main_html:
        return main_html.replace('<nav class="related"', block + '<nav class="related"', 1)
    if "</article>" in main_html:
        return main_html.replace("</article>", block + "</article>", 1)
    return main_html + block


# Jan 2 GSC push: exact-anchor internal links to pages earning impressions
# near page 1 (Bandar Baqarah 195 impr/0 clicks pos 9.9, Mulk Maher,
# Maryam/Nur/Ya-Sin, adhkar sabah). Hazza Baqarah is withdrawn (wrong
# audio) and deliberately not linked.
GSC_PUSH = {
    "surahs/al-baqarah": [("/reciters/bandar-balila/al-baqarah/", "بندر بليلة سورة البقرة كاملة بدون إعلانات"),
                          ("/reciters/islam-sobhi/al-baqarah/", "سورة البقرة بصوت إسلام صبحي")],
    "reciters/bandar-balila": [("/reciters/bandar-balila/al-baqarah/", "سورة البقرة بصوت بندر بليلة كاملة")],
    "surahs/al-mulk": [("/reciters/maher-al-muaiqly/al-mulk/", "سورة الملك بصوت ماهر المعيقلي كاملة")],
    "reciters/maher-al-muaiqly": [("/reciters/maher-al-muaiqly/al-mulk/", "ماهر المعيقلي سورة الملك كاملة")],
    "adhkar": [("/adhkar/morning/", "أذكار الصباح مكتوبة كاملة بالتشكيل")],
    "adhkar/evening": [("/adhkar/morning/", "أذكار الصباح مكتوبة")],
    "surahs": [("/surahs/maryam/", "سورة مريم كاملة مكتوبة"), ("/surahs/an-nur/", "سورة النور كاملة مكتوبة"),
               ("/surahs/ya-sin/", "سورة يس كاملة مكتوبة")],
    "quran-before-sleep": [("/reciters/maher-al-muaiqly/al-mulk/", "سورة الملك بصوت ماهر المعيقلي قبل النوم")],
    "reciters": [("/surahs/", "سور القرآن الكريم مكتوبة واستماع"), ("/mushaf/", "المصحف المدني قراءة"), ("/radio/", "إذاعة القرآن الكريم بث مباشر")],
    "radio": [("/ruqyah/", "الرقية الشرعية مكتوبة ومسموعة"), ("/prayer-times/", "مواقيت الصلاة اليوم"), ("/adhkar/morning/", "أذكار الصباح مكتوبة")],
    "prayer-times": [("/adhkar/after-prayer/", "أذكار بعد الصلاة مكتوبة"), ("/ramadan/", "إمساكية رمضان ومواقيت الإفطار")],
    "ruqyah": [("/surahs/al-baqarah/", "سورة البقرة كاملة مكتوبة واستماع"), ("/adhkar/sleep/", "أذكار النوم مكتوبة")],
    "ramadan": [("/weekly-wird/", "ختمة القرآن وورد يومي"), ("/prayer-times/", "مواقيت الصلاة اليوم"), ("/adhkar/", "أذكار وأدعية مكتوبة")],
    "weekly-wird": [("/memorization-quiz/", "حفظ القرآن واختبار الحفظ"), ("/mushaf/", "المصحف المدني")],
    "memorization-quiz": [("/weekly-wird/", "ورد ختمة القرآن اليومي"), ("/surahs/", "سور القرآن مكتوبة بالتشكيل")],
    "en/reciters": [("/en/surahs/", "Quran surahs text and audio"), ("/en/radio/", "Quran radio live")],
    "en/radio": [("/en/ruqyah/", "Ruqyah written and audio"), ("/en/prayer-times/", "Prayer times today")],
    "en/adhkar": [("/en/adhkar/morning/", "Morning adhkar written with counter")],
    "en/ramadan": [("/en/weekly-wird/", "Quran khatma daily wird"), ("/en/prayer-times/", "Prayer times today")],
}

def add_gsc_push(main_html: str, page: dict, en: bool) -> str:
    links = GSC_PUSH.get(page["path"])
    if not links:
        return main_html
    items = "".join(f'<a href="{u}">{t}</a>' for u, t in links)
    if not items:
        return main_html
    head = 'Most listened and read' if en else 'الأكثر استماعًا وقراءة'
    block = ('<section class="box cluster-links"><h2>' + head + '</h2>'
             f'<div class="links">{items}</div></section>')
    if 'class="daily-links"' in main_html:
        return main_html.replace('<section class="box daily-links"', block + '<section class="box daily-links"', 1)
    if 'class="related"' in main_html:
        return main_html.replace('<nav class="related"', block + '<nav class="related"', 1)
    return main_html + block


def add_daily_links(main_html: str, page: dict, en: bool) -> str:
    """Contextual internal links from the high-impression listening pages
    (reciter/surah/radio) to the daily-intent pages (adhkar, tasbih,
    prayer) whose queries we are trying to rank for. One compact block
    before the related nav; nav/footer links alone carry little context."""
    path = page["path"]
    if en:
        seg = path[3:] if path.startswith("en/") else path
        if not seg.startswith(("reciters/", "surahs/", "radio/")):
            return main_html
        block = ('<section class="box daily-links"><h2>Complete your day on Sakina</h2>'
                 '<div class="links">'
                 '<a href="/en/adhkar/morning/">Morning adhkar with counter</a>'
                 '<a href="/en/adhkar/evening/">Evening adhkar with counter</a>'
                 '<a href="/en/tasbih/">Digital tasbih counter</a>'
                 '<a href="/en/prayer-times/">Prayer times today</a>'
                 "</div></section>")
    else:
        if page.get("type") not in DAILY_LINK_TYPES:
            return main_html
        block = ('<section class="box daily-links"><h2>أكمل يومك في سكينة</h2>'
                 '<div class="links">'
                 '<a href="/adhkar/morning/">أذكار الصباح مكتوبة بعدّاد</a>'
                 '<a href="/adhkar/evening/">أذكار المساء مكتوبة بعدّاد</a>'
                 '<a href="/tasbih/">سبحة إلكترونية وعدّاد تسبيح</a>'
                 '<a href="/prayer-times/">مواقيت الصلاة اليوم</a>'
                 "</div></section>")
    if 'class="related"' in main_html:
        return main_html.replace('<nav class="related"', block + '<nav class="related"', 1)
    if "</article>" in main_html:
        return main_html.replace("</article>", block + "</article>", 1)
    return main_html


# Audit M9 (Dec 25): GitHub Pages sends no headers, so the policy rides in a meta tag. Scripts only
# from this site, Google Tag Manager and jsDelivr (hls.js); audio, pictures and API calls stay open
# because the radio streams redirect across many hosts.
CSP_META = '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\' https://www.googletagmanager.com https://cdn.jsdelivr.net; style-src \'self\' \'unsafe-inline\' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src \'self\' data: https://cdn.jsdelivr.net https://fonts.gstatic.com; img-src * data: blob:; media-src * data: blob:; connect-src * data: blob:; frame-src \'self\'; worker-src \'self\' blob:; manifest-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\'">\n<meta name="referrer" content="strict-origin-when-cross-origin">'


def preloads_for(page: dict, en: bool) -> str:
    """Preload only fonts the first screen uses: English pages get the Latin
    subsets (not the 87KB Arabic Amiri), app-style Arabic pages
    (quiz/wird/progress) skip the Amiri heading preload."""
    def link(f):
        return (f'<link rel="preload" href="/fonts/{f}?v={{{{v:/fonts/{f}}}}}" '
                'as="font" type="font/woff2" crossorigin>\n')
    if en:
        files = ["readex-pro-400-latin.woff2", "amiri-700-latin.woff2"]
    elif page["path"].startswith(("surahs/", "mushaf")) or re.fullmatch(r"reciters/[a-z0-9-]+/[a-z0-9-]+", page["path"]):
        # Jan 2 perf: the 87KB Amiri preload only where Quran text/headings
        # are the first paint (surah, mushaf, reciter x surah).
        files = ["readex-pro-400-arabic.woff2", "reem-kufi-600-arabic.woff2",
                 "amiri-700-arabic.woff2"]
    else:
        files = ["readex-pro-400-arabic.woff2", "reem-kufi-600-arabic.woff2"]
    if not en and scenery_of(page["path"]) and "amiri-700-arabic.woff2" in files:
        files = ["aref-ruqaa-700-arabic-subset.woff2"] + files[:-1]  # the title over the picture is in Aref Ruqaa: half the size of the font it replaces
    return "".join(link(f) for f in files)


# Portraits are approved assets in reciters/photos. Match exact slugs in both
# languages. The initials are decorative and must not change directory search.
PORTRAIT_CSS = """<style>
html body main .seo-content a.card:has(>.reader-face){position:relative;padding-inline-start:62px;min-height:68px}
html body main .seo-content a.card:has(>.reader-face)::before{display:none}
.reader-face{position:absolute;inset-inline-start:10px;top:50%;transform:translateY(-50%);width:42px;height:48px;border-radius:24px 24px 9px 9px;overflow:hidden;display:grid;place-items:center;background:var(--panel);color:var(--gold);box-shadow:0 0 0 1px var(--rule);font-size:19px;font-weight:700}
.reader-face::before{content:attr(data-letter)}
.reader-face img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 24%}
@media(max-width:540px){html body main .seo-content a.directory-card:has(>.reader-face){padding-inline:47px 6px;gap:4px}
.directory-card .reader-face{width:34px;height:41px;inset-inline-start:7px}}
</style>"""


def with_reciter_photos(markup: str, path: str) -> str:
    photos = ROOT / "reciters" / "photos"
    if path in ("reciters", "en/reciters"):
        def portrait(m):
            link, slug, name = m.groups()
            image = (f'<img src="/reciters/photos/sm/{slug}.webp" width="42" height="48" '
                     'alt="" loading="lazy" decoding="async" onerror="this.remove()">'
                     if (photos / (slug + ".webp")).is_file() else "")
            initial = html.escape(html.unescape(name).strip()[:1])
            return (link + f'<span class="reader-face" data-letter="{initial}" aria-hidden="true">'
                    + image + '</span><b>' + name + '</b>')
        return re.sub(r'(<a class="card(?: directory-card)?" href="/(?:en/)?reciters/([a-z0-9-]+)/">)<b>([^<]+)</b>',
                      portrait, markup)
    detail = re.fullmatch(r"(?:en/)?reciters/([a-z0-9-]+)/[a-z0-9-]+", path)
    if detail and (photos / (detail[1] + ".webp")).is_file():
        # Link back to the exact reciter, using the same approved portrait on both locales.
        lang = "/en/" if path.startswith("en/") else "/"
        slug = detail[1]
        target = f'href="{lang}reciters/{slug}/">'
        portrait = (f'<img src="/reciters/photos/{slug}.webp" width="44" height="44" alt="" '
                    'style="vertical-align:middle;object-fit:cover;border-radius:50%;margin-inline-end:6px" '
                    'decoding="async" onerror="this.remove()">')
        return markup.replace(target, target + portrait, 1)
    hub = RECITER_HUB_RE.fullmatch(path)
    if hub and (photos / (hub[2] + ".webp")).is_file():
        # The adjacent heading already supplies the full reciter name.
        return re.sub(r'<span class="rec-hero-art rec-hero-mono" aria-hidden="true">[^<]*</span>',
                      f'<span class="rec-hero-art"><img src="/reciters/photos/{hub[2]}.webp" '
                      'width="320" height="400" alt="" decoding="async"></span>', markup, count=1)
    return markup


def render_page(page: dict, shell: dict, content: dict, en_twins: set[str] = frozenset()) -> str:
    og, tw = page["og"], page["twitter"]
    en = page.get("lang") == "en"
    if en:
        ar_url = SITE + "/" + (page["alt"] + "/" if page["alt"] else "")
        en_url = page["canonical"]
        switch = lang_switch("/" + (page["alt"] + "/" if page["alt"] else ""), to_en=False)
    else:
        ar_url = page["canonical"]
        en_url = SITE + "/en/" + page["path"] + "/" if page["path"] in en_twins else None
        switch = lang_switch(en_url[len(SITE):] if en_url else "/en/", to_en=True)
    head = [
        "<!doctype html>",
        ('<html lang="en" dir="ltr"' if en else '<html lang="ar" dir="rtl"')
        + (f' class="{html_cls}">' if (html_cls := " ".join(filter(None, [
            "rm-page" if page["path"] in ("ramadan", "en/ramadan") else "",
            ("wp-" if scenery_of(page["path"]) in ("reciters", "ramadan", "khatma", "quiz") else "wroom-on wr-") + scenery_of(page["path"]) if scenery_of(page["path"]) else ""]))) else ">"),
        "<head>",
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
        *(['<script>try{var o={};new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn",{month:"numeric"}).formatToParts(new Date()).forEach(function(x){o[x.type]=x.value});if(+o.month===9)document.documentElement.classList.add("rm-now")}catch(e){}</script>']
          if page["path"] in ("ramadan", "en/ramadan") else []),
        CSP_META,
        f"<title>{esc(fit_title(page['title']))}</title>",
        f'<meta name="description" content="{esc(page["description"])}">',
        f'<meta name="robots" content="{esc(page["robots"])}">',
        f'<link rel="canonical" href="{esc(page["canonical"])}">',
    ]
    if en_url:
        head += [f'<link rel="alternate" hreflang="ar" href="{esc(ar_url)}">',
                 f'<link rel="alternate" hreflang="en" href="{esc(en_url)}">',
                 f'<link rel="alternate" hreflang="x-default" href="{esc(ar_url)}">']
    else:
        # Arabic-only page (no EN twin yet): still self-declare ar +
        # x-default so the locale signal is explicit instead of absent.
        head += [f'<link rel="alternate" hreflang="ar" href="{esc(ar_url)}">',
                 f'<link rel="alternate" hreflang="x-default" href="{esc(ar_url)}">']
    # og:type/og:title are required by the Open Graph protocol; fall back to
    # website/<title> rather than omitting them (66 pages shipped without
    # og:type and 40 without og:title before the Phase A sweep).
    head.append(f'<meta property="og:type" content="{esc(og["type"] or "website")}">')
    head.append(f'<meta property="og:title" content="{esc(og["title"] or page["title"])}">')
    head += [
        f'<meta property="og:description" content="{esc(og["description"])}">',
        f'<meta property="og:url" content="{esc(og["url"])}">',
        f'<meta property="og:image" content="{esc(og["image"])}">',
        # Per-page cards are WebP (scripts/generate_og.py); the generic
        # fallback stays JPEG. Type is derived so data cannot drift.
        f'<meta property="og:image:type" content="image/'
        f'{"webp" if og["image"].endswith(".webp") else "jpeg"}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{esc(og["title"] or page["title"])}">',
        '<meta property="og:site_name" content="Sakina Quran">' if en
        else '<meta property="og:site_name" content="سكينة قرآن">',
        '<meta property="og:locale" content="en_US">' if en else '<meta property="og:locale" content="ar_AR">',
    ]
    if en_url:
        head.append('<meta property="og:locale:alternate" content="ar_AR">' if en
                    else '<meta property="og:locale:alternate" content="en_US">')
    head += [
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{esc(tw["title"])}">',
        f'<meta name="twitter:description" content="{esc(tw["description"])}">',
        f'<meta name="twitter:image" content="{esc(tw["image"])}">',
        f'<meta name="twitter:image:alt" content="{esc(tw["title"])}">',
        '<script type="application/ld+json">'
        + json.dumps(strip_faq_schema(page) if RECITER_SURAH_RE.fullmatch(page["path"])
                     else page["schema"], ensure_ascii=False, separators=(",", ":"))
        + "</script>",
    ]
    preconnect = "".join(
        f'<link rel="preconnect" href="{href}"{" crossorigin" if cors else ""}>\n'
        for href, cors in page["preconnect"])
    styles_extra = "".join(line + "\n" for line in page.get("styles_extra", ()))
    # Dec 27 (Mo: duas open slowly): ui-part2.css is 569KB raw / ~127KB gz and
    # render-blocked every adhkar page. The dua design now lives in seo.css
    # (inside seo.bundle.css), so adhkar pages load ui-part2 deferred; it only
    # polishes below-the-fold chrome there. Other pages keep it blocking.
    # Dec 29 (row 105): sub-pages load seo-part2.css, ui-part2.css pruned to what sub-pages can show (~27KB gz in
    # place of ~130KB, scripts/build_css.py); the English home carries the app's radio and keeps the whole file.
    p2 = "/ui-part2.min.css" if page["path"] == "en" else "/seo-part2.css"
    if False:  # Jan 2 REVERTED: deferred part2 broke the design (FOUC/unstyled sections); part2 must block first paint
        ui_part2 = (f'<link rel="stylesheet" href="{p2}?v={{{{v:{p2}}}}}" '
                    'media="print" onload="this.media=\'all\'">\n'
                    f'<noscript><link rel="stylesheet" href="{p2}?v={{{{v:{p2}}}}}"></noscript>\n')
    else:
        ui_part2 = f'<link rel="stylesheet" href="{p2}?v={{{{v:{p2}}}}}">\n'
    assets = fill(HEAD_ASSETS.replace("{app_title}", "Sakina" if en else "سكينة").replace("{preconnect}", preconnect).replace("{styles_extra}", styles_extra).replace("{ui_part2}", ui_part2).replace("{preloads}", preloads_for(page, en))).replace("{fonts}", fonts_inline()).replace("{lang_js}", LANG_JS)
    extra = "".join(fill(line) + "\n" for line in page["head_extra"])
    if scenery_of(page["path"]):
        # the words are placed by scenery-page.css (only this page's rules, inlined); the picture's own styles and drawing come after the page has loaded
        extra += fill(scenery_inline(scenery_of(page["path"])) +
                      '<script>(function(d){var r=d.documentElement,s=function(){r.classList.toggle("wscr",scrollY>24)};addEventListener("scroll",s,{passive:true});'
                      'addEventListener("load",function(){s();var c=navigator.connection;if(c&&c.saveData)return;var l=d.createElement("link"),j=d.createElement("script");'
                      'j.src="/scenery.js?v={{v:/scenery.js}}";j.dataset.page="'+scenery_of(page["path"])+'";l.rel="stylesheet";l.href="/scenery.css?v={{v:/scenery.css}}";'
                      'l.onload=function(){d.body.appendChild(j)};d.head.appendChild(l)})})(document)</script>\n')
        if page["path"].removeprefix("en/").startswith("adhkar/"):
            extra += fill('<script src="/dhikr-deck.js?v={{v:/dhikr-deck.js}}" defer></script>\n')
    header = add_switch(mark_current(fill(shell["headers"][page["shell"]["header"]]), page["path"]), switch)
    footer = fill(shell["footers"][page["shell"]["footer"]])
    dock_html = shell["dock_en"] if en else shell["dock"]
    dock = mark_current(fill(dock_html), page["path"]) if page["shell"]["dock"] else ""
    seo_js = f'<script src="/seo.js?v={asset_v("/seo.js")}" defer></script>\n'
    tail = ("\n" + dock + seo_js) if dock else ("\n" + seo_js)
    main_html = slim_reciter_surah(expand_content(page["main_html"], content), page, en)
    if not RECITER_SURAH_RE.fullmatch(page["path"]):
        # Reciter×surah pages carry no FAQ at all (schema stripped above).
        main_html = add_visible_faq(main_html, page, en)
    main_html = add_gsc_push(add_cluster_content(add_daily_links(main_html, page, en), page, en, content), page, en)
    if page["path"] in ("ramadan", "en/ramadan"):
        # Row 87 (Dec 27): season.js fills these two; printing them here, with their room kept, stops the page jumping
        main_html = main_html.replace('<section class="box rm-times">',
                                      '<section id="rmCountdown" class="sakina-cd rm-ph"></section>'
                                      '<section class="sakina-prep rm-ph" id="rmPrep"></section>'
                                      '<section class="box rm-times">', 1)
    if en:
        main_html = main_html.replace('href="/mushaf/?surah=', 'href="/en/mushaf/?surah=')  # the English mushaf reader exists; stay on the English site
    if not en:
        main_html = FACTS_RE.sub(lambda m: m.group(0).translate(AR_DIGITS), main_html)
    if main_html.count("</h1>") == 1:
        share = SHARE_ROW_EN if en else SHARE_ROW
        t = main_html.find('id="times"')
        end = main_html.find("</section>", t) if t >= 0 else -1
        if end >= 0:
            # prayer city pages: people come for the times, so the times come first and the
            # share row follows them (Dec 23 design review)
            end += len("</section>")
            main_html = main_html[:end] + share.replace('class="seo-share"', 'class="seo-share seo-share-after"', 1) + main_html[end:]
        else:
            # Dec 27 (design review finding 2): people come from search for the tool, so the first screen is the title,
            # one line and the tool. Share is one small icon beside the title; the full share row (copy link, WhatsApp)
            # moves to the end of the article. A page tool's long intro follows the tool, its words unchanged.
            end = main_html.rfind("</article>")
            if end >= 0:
                main_html = main_html[:end] + share.replace('class="seo-share"', 'class="seo-share seo-share-after"', 1) + main_html[end:]
            else:
                main_html = main_html.replace("</h1>", "</h1>" + share, 1)
            main_html = TOOL_INTRO_RE.sub(lambda m: m.group(1) + m.group(3) + m.group(4) + m.group(2), main_html, count=1)
        # design review finding 20: on a reciter page the licence line closes the intro, in small type
        main_html = REC_SRC_RE.sub(lambda m: m.group(2) + m.group(1) + m.group(3), main_html, count=1)
        main_html = add_surah_cta(main_html, page["path"], en)
        main_html = add_surah_find(main_html, page["path"], en)
        main_html = reciter_chips(main_html, en)
        main_html = add_quran_find(main_html, page["path"], en)
        main_html = fix_reciter_count(main_html, en)
        main_html = add_related_reciters(main_html, page["path"], en)
        main_html = add_phase2(main_html, page["path"], en)
        main_html = add_quiz_link(main_html, page["path"], en)
        main_html = add_surah_opening(main_html, page, en, _content())
        icon = (f'<button type="button" class="seo-share-ic" data-share aria-label="{"Share this page" if en else "مشاركة الصفحة"}">{SHARE_ICON}</button>')
        main_html = main_html.replace("</h1>", "</h1>" + icon, 1)
        # adhkar/dua pages (Mo, Dec 27: design + slow opening): the dua itself
        # is the tool, so the long intro paragraph leaves the head and follows
        # the adhkar list, words unchanged. First screen = title + the text.
        if page["path"].startswith("adhkar"):
            m = re.search(r'(<div class="seo-head">.*?</h1>(?:<button[^>]*class="seo-share-ic".*?</button>)?)(<p>(?:(?!</p>).)*</p>)(</div>)', main_html, re.S)
            if m and ('id="dhikr-' in main_html or 'class="grid"' in main_html):
                intro = m.group(2).replace("<p>", '<p class="adhkar-intro-after">', 1)
                cut = main_html[:m.start(2)] + main_html[m.end(2):]
                at = min([i for i in (cut.find('<section class="box faq-visible"'), cut.find('<div class="seo-share seo-share-after">'), cut.rfind("</article>")) if i >= 0] or [-1])
                if at >= 0: main_html = cut[:at] + intro + cut[at:]
    main_html = with_reciter_photos(main_html, page["path"])
    if page["path"] in ("reciters", "en/reciters"):
        extra += PORTRAIT_CSS
    return ("\n".join(head) + "\n" + assets + extra + "</head>\n"
            f'<body class="seo-page"{page.get("body_attrs", "")}>\n'
            + (f'<a class="skip-link" href="#main">{"Skip to content" if en else "تخطَّ إلى المحتوى"}</a>\n' if 'id="main"' in main_html and "skip-link" not in header else "")
            + header + main_html
            + footer + tail + "</body>\n</html>\n")


def fit_title(t: str) -> str:
    """Dec 24 (his audit: ~50 titles cut off in search results): keep a title within the
    ~60 characters Google shows. Drop the «بدون إعلانات» tag first, then shorten the
    brand suffix; the words people search for stay."""
    for a, b in ((" بدون إعلانات", ""), (" | سكينة قرآن", " | سكينة"), (" without ads", ""),
                 (" | Sakina Quran", " | Sakina")):
        if len(t) <= 60:
            break
        t = t.replace(a, b)
    return t


LASTMOD_STORE = DATA / "lastmod.json"
ASSET_V_RE = re.compile(r"\?v=[0-9a-f]{6,}")


def content_fingerprint(text: str) -> str:
    """The page's own content only: title, description and <main>, without asset ?v= hashes, so a change
    to the shared header, footer, scripts or styles does not move every page's lastmod (audit 116)."""
    import hashlib
    t = ASSET_V_RE.sub("", text)
    parts = [m.group(0) for m in re.finditer(r"<title>.*?</title>|<meta name=\"description\"[^>]*>", t, re.S)]
    m = re.search(r"<main\b.*?</main>", t, re.S)
    parts.append(m.group(0) if m else t)
    return hashlib.sha1("\n".join(parts).encode("utf-8")).hexdigest()[:16]


def stamp_lastmod(data: dict, en: list, outputs: dict, write: bool) -> None:
    """Sitemap lastmod follows each page's real content (Dec 24, his audit: 872
    pages kept an old date after the whole site was rebuilt). A page's
    fingerprint is its generated HTML without the asset ?v= hashes; when it
    differs from the stored one, the page's lastmod becomes today (Dubai). An
    unchanged page keeps its stored date, so a rebuild on a later day with no
    change, or the --check run in CI, gives the same sitemap."""
    import datetime, hashlib
    try:
        store = json.loads(LASTMOD_STORE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        store = {}
    today = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=4)).date().isoformat()
    new = {}
    for p in list(data["pages"]) + list(en):
        text = outputs.get(f"{p['path']}/index.html")
        if text is None:
            continue
        h = content_fingerprint(text)
        prev = store.get(p["path"])
        d = prev["d"] if prev and prev.get("h") == h else today
        d = max(d, p["sitemap"]["lastmod"])
        p["sitemap"]["lastmod"] = d
        new[p["path"]] = {"h": h, "d": d}
    home = (ROOT / "index.html").read_text(encoding="utf-8")
    h = hashlib.sha1(ASSET_V_RE.sub("", home).encode("utf-8")).hexdigest()[:16]
    prev = store.get("/")
    d = max(prev["d"] if prev and prev.get("h") == h else today, data["home_sitemap"]["lastmod"])
    data["home_sitemap"]["lastmod"] = d
    new["/"] = {"h": h, "d": d}
    if write and new != store:
        LASTMOD_STORE.write_text(json.dumps(new, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8")


def render_sitemap(data: dict, en: list[dict] = ()) -> str:
    entries = [(data["home_sitemap"], SITE + "/")]
    # Pages held for a scholar's review (row 148) stay out until they are released.
    entries += [(p["sitemap"], SITE + "/" + p["path"] + "/") for p in list(data["pages"]) + list(en) if not p.get("held")]
    # Arabic and English twins list each other (and x-default = Arabic), the
    # same pairs as the hreflang links in each page's head.
    pairs = {}
    for p in en:
        ar = SITE + "/" + (p["alt"] + "/" if p["alt"] else "")
        pairs[ar] = pairs[p["canonical"]] = (ar, p["canonical"])
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             "<!-- IndexNow enabled for changed URL discovery. -->",
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
             'xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for entry, url in sorted(entries, key=lambda e: e[0]["order"]):
        priority = (f"<priority>{entry['priority']}</priority>"
                    if entry["priority"] else "")
        alts = ""
        if url in pairs:
            ar, en_url = pairs[url]
            alts = (f'<xhtml:link rel="alternate" hreflang="ar" href="{ar}"/>'
                    f'<xhtml:link rel="alternate" hreflang="en" href="{en_url}"/>'
                    f'<xhtml:link rel="alternate" hreflang="x-default" href="{ar}"/>')
        elif "/en/" not in url:
            # Arabic-only page: mirror the in-page ar + x-default self tags.
            alts = (f'<xhtml:link rel="alternate" hreflang="ar" href="{url}"/>'
                    f'<xhtml:link rel="alternate" hreflang="x-default" href="{url}"/>')
        lines.append(f"<url><loc>{url}</loc><lastmod>{entry['lastmod']}</lastmod>"
                     f"{priority}{alts}</url>")
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def validate(data: dict, registries: dict) -> list[str]:
    errors = []
    pages = {p["path"]: p for p in data["pages"]}
    if len(pages) != len(data["pages"]):
        errors.append("duplicate page paths in pages.json")
    for p in data["pages"]:
        if p["canonical"] != f"{SITE}/{p['path']}/":
            errors.append(f"{p['path']}: canonical {p['canonical']}")
        if not p["og"]["type"] or not p["og"]["title"]:
            errors.append(f"{p['path']}: og:type/og:title missing in data")
        if p["og"]["url"] != p["canonical"]:
            errors.append(f"{p['path']}: og:url {p['og']['url']} != canonical")
        # Per-page OG cards (scripts/generate_og.py): the wired image must
        # exist in the repo, and twitter:image must match og:image.
        if p["twitter"]["image"] != p["og"]["image"]:
            errors.append(f"{p['path']}: twitter:image != og:image")
        if p["og"]["image"].startswith(SITE + "/"):
            rel = p["og"]["image"][len(SITE) + 1:]
            if not (ROOT / rel).exists():
                errors.append(f"{p['path']}: og:image file missing: {rel}")
        else:
            errors.append(f"{p['path']}: og:image not on site: {p['og']['image']}")
        if p["main_html"].count("</h1>") != 1:
            errors.append(f"{p['path']}: expected exactly one </h1> for share row")
        for riwaya in re.findall(r"رواية\s+([؀-ۿ]+)", p["main_html"]):
            riwaya = riwaya.strip("،.")
            if riwaya not in ("حفص", "المعتمدة"):
                errors.append(f"{p['path']}: non-Hafs riwaya mention {riwaya!r}")
    for r in registries["reciters"]:
        if f"reciters/{r['slug']}" not in pages:
            errors.append(f"reciter {r['slug']}: hub page missing")
        for s in r["surah_pages"]:
            detail = pages.get(f"reciters/{r['slug']}/{s}")
            if not detail:
                errors.append(f"reciter {r['slug']}/{s}: detail page missing")
            elif r["audio"].get(s) not in detail["main_html"]:
                errors.append(f"reciter {r['slug']}/{s}: registry audio not in page")
    # --- Audit guards (2026-12-13): attribution must come from the actual
    # player audio on the page, never from a stale template. ---
    card_re = re.compile(
        r'<div class="card"><a href="/reciters/([^/"]+)/?(?:[^"]*)?">'
        r'<b>([^<]+)</b>(?:<small[^>]*>[^<]*</small>)?</a>'
        r'<audio[^>]*src="([^"]+)"')
    banned_hamza = ("ابراهيم", "سبإ", "الانسان", "النبإ", "الإنفطار", "الإنشقاق")
    for p in data["pages"]:
        blob = p["title"] + p["description"] + p["main_html"]
        for bad in banned_hamza:
            if bad in blob:
                errors.append(f"{p['path']}: non-canonical hamza form {bad!r}")
        if "قراءة يوم الجمعة" in p["title"] and p["path"] != "surahs/al-kahf":
            errors.append(f"{p['path']}: Friday-reading title suffix outside al-kahf")
    for slug in ("ar-rad", "al-hajj", "al-insan", "al-bayyinah", "az-zalzalah"):
        hub = pages.get(f"surahs/{slug}")
        if hub and "بحسب مصحف المدينة" not in hub["main_html"]:
            errors.append(f"surahs/{slug}: revelation qualifier missing")
    directory = pages.get("reciters")
    if directory:
        cards = re.findall(r'directory-card" href="/reciters/([^/]+)/">'
                           r'<b>([^<]+)</b>', directory["main_html"])
        item_lists = [o for o in directory["schema"].get("@graph", [])
                      if o.get("@type") == "ItemList"]
        if len(cards) != len(registries["reciters"]):
            errors.append(f"reciters directory: {len(cards)} cards != "
                          f"{len(registries['reciters'])} registry reciters")
        for il in item_lists:
            if il.get("numberOfItems") != len(cards) or \
                    len(il.get("itemListElement", [])) != len(cards):
                errors.append("reciters directory: JSON-LD ItemList count "
                              f"{il.get('numberOfItems')} != {len(cards)} cards")
    for s in registries["surahs"]:
        hub = pages.get(f"surahs/{s['slug']}")
        if hub:
            cards = [(slug, re.sub(r"^سورة .+? بصوت ", "", name), url)
                     for slug, name, url in card_re.findall(hub["main_html"])]
            audios = re.findall(r'<audio[^>]*src="([^"]+)"', hub["main_html"])
            schema_audios = [o for o in hub["schema"].get("@graph", [])
                             if o.get("@type") == "AudioObject"]
            if [c[2] for c in cards] != audios:
                errors.append(f"surah {s['slug']}: player cards != audio tags")
            if [o.get("creator", {}).get("name") for o in schema_audios] != \
                    [c[1] for c in cards]:
                errors.append(f"surah {s['slug']}: schema creator attribution "
                              "does not match player audio")
            if [o.get("contentUrl") for o in schema_audios] != audios:
                errors.append(f"surah {s['slug']}: schema contentUrl != player audio")
            for (slug, _name, _url), obj in zip(cards, schema_audios):
                if not obj.get("@id", "").endswith(f"#audio-{slug}"):
                    errors.append(f"surah {s['slug']}: schema @id slug mismatch "
                                  f"for {slug}")
            m = re.search(r"بصوت (.+?) وغيرهم", hub["description"])
            if m:
                named = [x.strip() for x in m.group(1).split("،")]
                if named != [c[1] for c in cards[:len(named)]]:
                    errors.append(f"surah {s['slug']}: description reciters "
                                  f"{named} != player {[c[1] for c in cards]}")
            player = len(audios)
            m = re.search(r"بصوت (\d+) من أشهر القراء في صفحة واحدة",
                          hub["main_html"])
            if m and int(m.group(1)) > player:
                errors.append(f"surah {s['slug']}: intro claims بصوت "
                              f"{m.group(1)} on page but player has {player}")
            m = re.search(r"بصوت (\d+) من أشهر القراء في هذه الصفحة، "
                          r"وروابط لتلاوات (\d+) قارئًا", hub["main_html"])
            if m and (int(m.group(1)) != player or
                      int(m.group(2)) != len(s["reciters"])):
                errors.append(f"surah {s['slug']}: honest-count wording "
                              f"{m.groups()} != player {player}/"
                              f"total {len(s['reciters'])}")
            m = re.search(r"<b>(\d+)</b><small>ترتيب السورة</small>",
                          hub["main_html"])
            if m and int(m.group(1)) != s["number"]:
                errors.append(f"surah {s['slug']}: order chip {m.group(1)} "
                              f"!= {s['number']}")
        for slot in ("text", "fadl", "tafsir"):
            if slot not in s or not (s[slot] is None or isinstance(s[slot], str)):
                errors.append(f"surah {s['slug']}: {slot} slot missing/not null-or-text")
        if s["stated_reciter_count"] != len(s["reciters"]):
            errors.append(f"surah {s['slug']}: stated count "
                          f"{s['stated_reciter_count']} != {len(s['reciters'])} reciters")
        if f"surahs/{s['slug']}" not in pages:
            errors.append(f"surah {s['slug']}: hub page missing")
        elif s.get("number") and f"{{{{surah_text:{s['number']}}}}}" not in pages[f"surahs/{s['slug']}"]["main_html"]:
            errors.append(f"surah {s['slug']}: text placeholder missing")
    if len(registries["surahs"]) != 114:
        errors.append(f"surah registry has {len(registries['surahs'])}, expected 114")
    for a in registries["adhkar"]:
        if f"adhkar/{a['slug']}" not in pages:
            errors.append(f"adhkar {a['slug']}: page missing")
    held = {a["slug"] for a in registries["adhkar"]}
    for p in data["pages"]:
        if p.get("held"):
            if "noindex" not in p["robots"]:
                errors.append(f"{p['path']}: held for review but indexable")
            if p["path"].removeprefix("adhkar/") in held:
                errors.append(f"{p['path']}: held for review but listed in the adhkar registry")
    for c in registries["prayer_cities"]:
        if f"prayer-times/{c['slug']}" not in pages:
            errors.append(f"prayer {c['slug']}: page missing")
    return errors


def validate_en(en: list[dict], data: dict) -> list[str]:
    errors, seen_titles = [], {}
    ar_paths = {p["path"] for p in data["pages"]}
    for p in en:
        where = p["path"]
        if p["alt"] and p["alt"] not in ar_paths:
            errors.append(f"{where}: Arabic twin {p['alt']} missing")
        if p["canonical"] != f"{SITE}/{where}/" or p["og"]["url"] != p["canonical"]:
            errors.append(f"{where}: canonical/og:url mismatch")
        if p["main_html"].count("</h1>") != 1:
            errors.append(f"{where}: expected exactly one </h1>")
        if re.search(r'href="/(?!en/|#|\?|mushaf/|privacy/|contact/|terms/|sources/)[a-z]', p["main_html"]):
            errors.append(f"{where}: links to an Arabic page without hreflang")
        if p["title"] in seen_titles:
            errors.append(f"{where}: duplicate title with {seen_titles[p['title']]}")
        seen_titles[p["title"]] = where
    return errors


# Row 72: cdn addresses that redirect to a different reciter. Checked with scripts/cdn_redirects.py.
WRONG_AUDIO = ("https://cdn.mp3quran.net/audio/hazza-balushi/r1/002.mp3",
               "https://cdn.mp3quran.net/audio/shaban-sayyad/r1/036.mp3")
WITHDRAWN = (("reciters/hazza-al-balushi/al-baqarah", "hazza-al-balushi", "هزاع البلوشي", "Hazza Al-Balushi"),
             ("reciters/shaban-al-sayyad/ya-sin", "shaban-al-sayyad", "شعبان الصياد", "Shaban Al-Sayyad"))


def withdrawn_stub(target: str, name: str, en: bool) -> str:
    """A page that is no longer kept: not indexed, pointing to the reciter's own page."""
    lang, d = ("en", "ltr") if en else ("ar", "rtl")
    title = f"{name} | Sakina Quran" if en else f"{name} | سكينة قرآن"
    text = (f'This recording is not available. <a href="{target}">Listen to {name}</a>.' if en
            else f'التسجيل ده مش متاح. <a href="{target}">استمع للشيخ {name}</a>.')
    return (f'<!doctype html>\n<html lang="{lang}" dir="{d}"><head><meta charset="utf-8"><title>{title}</title>'
            f'<meta name="robots" content="noindex,follow"><link rel="canonical" href="{SITE}{target}">'
            f'<meta http-equiv="refresh" content="0; url={target}"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'</head><body><p>{text}</p></body></html>\n')


def main() -> int:
    check = "--check" in sys.argv
    data = json.loads((DATA / "pages.json").read_text(encoding="utf-8"))
    shell = json.loads((DATA / "shell.json").read_text(encoding="utf-8"))
    registries = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))

    errors = prayer_render.apply(data)  # today's stored prayer times into the city pages
    errors += validate(data, registries)
    content = load_content()
    en = en_pages.build(data, registries)
    errors += ramadan_render.apply(data, en)  # static Dubai/Cairo/Riyadh cards
    search_pages.apply(data["pages"], en)
    shell["headers"]["en"] = en_pages.en_header(shell)
    shell["footers"]["en"] = en_pages.en_footer(shell)
    shell["dock_en"] = en_pages.en_dock(shell)
    twins = {p["alt"] for p in en}
    errors += validate_en(en, data)
    if LANG_JS not in (ROOT / "index.html").read_text(encoding="utf-8"):
        errors.append("index.html: language-memory script differs from LANG_JS in generate_pages.py")
    outputs = {f"{p['path']}/index.html": render_page(p, shell, content, twins) for p in data["pages"]}
    outputs.update({f"{p['path']}/index.html": render_page(p, shell, content) for p in en})
    stamp_lastmod(data, en, outputs, write=not check)
    outputs["sitemap.xml"] = render_sitemap(data, en)
    outputs["en/search-index.json"] = en_pages.search_index(data, registries, en)
    # Slimming guard: reciter×surah pages must not regrow the generic FAQ,
    # the repeated fadl section, or lose the link to the surah hub.
    for rel, text in outputs.items():
        path = rel.removesuffix("/index.html")
        m = RECITER_SURAH_RE.fullmatch(path)
        if not m:
            continue
        hub = f'href="/{"en/" if path.startswith("en/") else ""}surahs/{m.group(1)}/"'
        if "FAQPage" in text or "أسئلة شائعة" in text or "Common questions" in text:
            errors.append(f"{path}: generic FAQ back on reciter×surah page")
        if 'id="fadl"' in text:
            errors.append(f"{path}: fadl section repeated off the surah hub")
        if hub not in text:
            errors.append(f"{path}: surah hub link missing from intro")
    # Row 72 (Dec 27): two cdn addresses redirected to another reciter's recording (Hazza Al-Balushi's Al-Baqarah and
    # Shaban Al-Sayyad's Ya-Sin both ended at Muhammad Siddiq Al-Minshawi). No true recording is linked, so their pages
    # are gone and the old addresses lead to the reciter's own page. The build fails if either address comes back.
    for path, hub, ar_name, en_name in WITHDRAWN:
        for en_side in (False, True):
            pre = "en/" if en_side else ""
            target = f"/{pre}reciters/{hub}/"
            if f"{pre}{path}/index.html" in outputs:
                errors.append(f"{pre}{path}: withdrawn page generated again")
            outputs[f"{pre}{path}/index.html"] = withdrawn_stub(target, en_name if en_side else ar_name, en_side)
    # Dec 27 (coordinator's live check): a reciter's Arabic bio writes its years in Arabic digits, like the rest of the page.
    for rel in list(outputs):
        if rel.startswith("en/") or ('class="rec-bio"' not in outputs[rel] and 'class="box rec-about"' not in outputs[rel]):
            continue
        outputs[rel] = re.sub(r'(<p class="rec-bio">)([^<]*)(</p>)', lambda m: m.group(1) + m.group(2).translate(AR_DIGITS) + m.group(3), outputs[rel])
        # design finding 47 (Dec 30): the short bio on reciter × surah pages too (plain text paragraphs only)
        outputs[rel] = re.sub(r'<section class="box rec-about">.*?</section>', lambda sec: re.sub(
            r'(<p>)([^<]*)(</p>)', lambda m: m.group(1) + m.group(2).translate(AR_DIGITS) + m.group(3), sec.group(0)), outputs[rel], flags=re.S)
    # Row 72: a reciter page's full-Quran list plays only the surahs that are that reciter's own recording.
    have_map = json.loads((DATA / "cdn-surahs.json").read_text(encoding="utf-8"))["bases"]
    for rel in list(outputs):
        text = outputs[rel]
        if 'rec-all" data-server="' not in text:
            continue
        def tag(m, rel=rel):
            base = m.group(1)
            if base not in have_map:
                errors.append(f"{rel}: full-Quran list {base} not scanned; run scripts/cdn_redirects.py and update scripts/data/cdn-surahs.json")
                return m.group(0)
            h = have_map[base]
            return m.group(0) if h == "all" else m.group(0) + f' data-have="{",".join(map(str, h))}"'
        text = re.sub(r'<section class="box rec-all" data-server="([^"]+)"', tag, text)
        m = re.search(r'data-have="([^"]+)"', text)
        if m:
            have = set(map(int, m.group(1).split(",")))
            text = re.sub(r'<button type="button" data-n="(\d+)">', lambda b: b.group(0) if int(b.group(1)) in have else
                          f'<button type="button" data-n="{b.group(1)}" class="na" disabled>', text)
            n_have = len(have)
            # the page no longer says the whole Quran where the reciter has gaps (title, cards, heading, questions)
            text = re.sub(r'<h2>المصحف كاملًا بصوت ([^<]+)</h2>', lambda h: f"<h2>السور المتاحة بصوت {h.group(1)} ({ar_num(n_have)} سورة)</h2>", text)
            text = re.sub(r'<h2>The whole Quran recited by ([^<]+)</h2>', lambda h: f"<h2>Surahs recited by {h.group(1)} ({n_have} available)</h2>", text)
            text = text.replace("القرآن الكريم كامل بصوت", "القرآن الكريم بصوت")
            text = re.sub(r'Where can I hear the full Quran by ([^?]+)\?', r'Where can I hear more recitations by \1?', text)
            first = min(have)
            if first != 1:
                nm = next((x["name"] for x in registries["surahs"] if x["number"] == first), "")
                en_nm = re.search(r'data-n="%d"[^>]*><span class="rec-n">[^<]*</span>([^<]+)</button>' % first, text)
                text = text.replace("<span>شغّل من الفاتحة</span>", f"<span>شغّل من سورة {nm}</span>").replace(
                    "<span>Play from Al-Fatiha</span>", f"<span>Play from {en_nm.group(1) if en_nm else nm}</span>")
        outputs[rel] = text
    for rel, text in outputs.items():
        for bad_url in WRONG_AUDIO:
            if bad_url in text:
                errors.append(f"{rel}: audio address that plays another reciter: {bad_url}")
    for rel in ("index.html", "404.html"):
        outputs[rel] = sync_fonts(rel)

    # Both players derive their media artwork URLs from the portrait slug.
    for photo in (ROOT / "reciters/photos").glob("*.webp"):
        for light in ("day", "night"):
            cover = ROOT / "reciters/lock" / f"{photo.stem}-{light}.jpg"
            if not cover.is_file() or not cover.stat().st_size:
                errors.append(f"Missing artwork {cover.name}. Run scripts/build_lock_art.py")
        for lang in ("", "en/"):
            profile = f"{lang}reciters/{photo.stem}/index.html"
            if profile in outputs and f'/reciters/photos/{photo.name}' not in outputs[profile]:
                errors.append(f"{profile}: missing available portrait {photo.name}")

    changed = []
    for rel, text in sorted(outputs.items()):
        target = ROOT / rel
        current = target.read_text(encoding="utf-8") if target.exists() else None
        if current != text:
            changed.append(rel)
            if not check:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(text, encoding="utf-8")

    for e in errors:
        print(f"ERROR: {e}")
    if check:
        if changed:
            print(f"generate_pages --check: {len(changed)} file(s) differ from data:")
            for rel in changed[:20]:
                print(f"  {rel}")
            print("Run: python3 scripts/generate_pages.py")
        else:
            print(f"generate_pages --check: {len(outputs)} generated files match committed")
        return 1 if (changed or errors) else 0
    print(f"generate_pages: wrote {len(changed)} changed file(s) "
          f"of {len(outputs)} generated")
    # row 93: the fact sheet's counts follow the sitemap just written
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import build_llms
        build_llms.main()
    except SystemExit as e:
        errors.append(f"llms.txt: {e}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
