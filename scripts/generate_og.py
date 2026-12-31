#!/usr/bin/env python3
"""Per-page Open Graph images (1200x630 WebP) for Sakina's content pages.

Typographic/ornamental only — no reciter photos. Sakina dark palette
(styles.css tokens), Amiri for headings, Aref Ruqaa for the brand line,
Readex Pro for the eyebrow. Fonts are the site's own woff2 files,
decompressed in memory with fontTools; Arabic shaping needs Pillow's
raqm support (features.check('raqm')).

    python3 scripts/generate_og.py           # render og/*.webp + wire pages.json
    python3 scripts/generate_og.py --check   # every wired og:image exists, 1200x630

Coverage: 114 surah hubs, 49 reciter hubs, every reciter/surah detail page,
38 adhkar + 36 prayer-city pages, 5 radio stations and the section hubs.
Static pages (about/contact/privacy/…) keep the generic /og-image.jpg.
The image path is derived from the page path (og/<path with '-' for '/'>.webp)
so generate_pages.py can validate existence without a manifest. Wiring writes
og.image/twitter.image in scripts/data/pages.json (the generator's source of
truth); run scripts/generate_pages.py afterwards to rewrite the HTML.

Requires: pip install pillow fonttools brotli (dev-only; CI only checks that
the committed images exist, via generate_pages.py validation).
"""
from __future__ import annotations

import io
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
OG_DIR = ROOT / "og"
SITE = "https://sakinaquran.net"
W, H = 1200, 630

# styles.css dark tokens
NIGHT = (7, 21, 18)
INK = (242, 234, 216)
DIM = (163, 180, 170)
GOLD = (224, 180, 94)
GOLD2 = (246, 216, 150)
RULE = (36, 74, 64)

AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
ar_num = lambda n: str(n).translate(AR_DIGITS)  # noqa: E731

# Pages that keep the generic og-image.jpg (no per-page card).
# Row 91 (Dec 30): the eight site pages used the general picture; each now has its own card. GENERIC stays for
# any page added later without one.
GENERIC: set[str] = set()

HUB_CARDS = {
    "surahs": ("سور القرآن الكريم", "سور القرآن الكريم",
               "١١٤ سورة مكتوبة كاملة بالتشكيل واستماع بأصوات القرّاء", "۞"),
    "reciters": ("قرّاء القرآن الكريم", "قرّاء سكينة قرآن",
                 "استمع إلى القرآن الكريم بأصوات أشهر القرّاء", "۞"),
    "adhkar": ("الأذكار", "أذكار الصباح والمساء",
               "أذكار مكتوبة كاملة بالتشكيل من حصن المسلم", "۞"),
    "prayer-times": ("مواقيت الصلاة", "مواقيت الصلاة اليوم",
                     "الفجر والظهر والعصر والمغرب والعشاء حسب المدينة", "۞"),
    "radio": ("إذاعات القرآن الكريم", "إذاعة القرآن الكريم بث مباشر",
              "مصر والسعودية والإمارات على مدار الساعة", "۞"),
    "quran": ("المصحف الإلكتروني", "المصحف الإلكتروني",
              "اقرأ القرآن الكريم واستمع إلى تلاوته", "۞"),
    "mushaf": ("المصحف المدني", "المصحف المدني",
               "٦٠٤ صفحات · فهرس السور والأجزاء · إشارات مرجعية", "۞"),
    "ruqyah": ("الرقية الشرعية", "الرقية الشرعية كاملة",
               "مكتوبة ومسموعة من القرآن والسنة", "۞"),
    "quran-before-sleep": ("القرآن قبل النوم", "القرآن قبل النوم",
                           "سور وآيات من السنة · استماع مع مؤقت للنوم", "۞"),
    "ramadan": ("رمضان", "رمضان في سكينة",
                "مواعيد السحور والإفطار · خطة ختمة القرآن", "۞"),
    "memorization-quiz": ("اختبار الحفظ", "اختبار حفظ القرآن الكريم",
                          "أكمل الآية · الآية التالية · المتشابهات", "۞"),
    "weekly-wird": ("الورد الأسبوعي", "الورد الأسبوعي للقرآن",
                    "خطة قراءة وحفظ · ورد يومي · تذكير", "۞"),
    "progress": ("تقدمي", "تقدمي في القرآن",
                 "الورد والاختبار والأذكار في مكان واحد", "۞"),
    "tasbih": ("السبحة الإلكترونية", "سبحة إلكترونية وعدّاد تسبيح",
               "هدف ٣٣ أو ١٠٠ · تسبيح ما بعد الصلاة · اهتزاز", "۞"),
    "about": ("عن الموقع", "عن سكينة قرآن", "موقع عربي مجاني للاستماع إلى القرآن الكريم وقراءته", "۞"),
    "why-sakina": ("عن الموقع", "ليه سكينة؟", "إذاعات مباشرة وأصوات هادية ونص متزامن، بلا إعلانات", "۞"),
    "contact": ("تواصل", "تواصل معنا", "للإبلاغ عن رابط لا يعمل أو خطأ أو اقتراح", "۞"),
    "sources": ("المصادر", "مصادر سكينة قرآن", "مصادر التلاوات ومواقيت الصلاة ومنهجية البيانات", "۞"),
    "editorial-policy": ("سياسة المحتوى", "سياسة المحتوى والتحرير", "الدقة وتحديث المعلومات ومراجعة النصوص", "۞"),
    "privacy": ("الخصوصية", "سياسة الخصوصية", "التحليلات والتخزين المحلي والخدمات الخارجية", "۞"),
    "terms": ("شروط الاستخدام", "شروط الاستخدام", "موقع مجاني صدقة جارية", "۞"),
    "sitemap": ("دليل الصفحات", "دليل صفحات سكينة قرآن", "القرآن والقرّاء والسور والإذاعات والأذكار", "۞"),
}


def og_relpath(page_path: str) -> str:
    return "og/" + page_path.replace("/", "-") + ".webp"


def badge_letter(text: str) -> str:
    ch = text.strip()[0]
    return ch if ch not in "اإآأ" else "۞"


def clean_adhkar(name: str) -> str:
    name = re.sub(r"\s+مكتوبة كاملة.*$", "", name)
    name = re.sub(r"\s+مكتوبة$", "", name)
    return name.strip()


def cards(registries: dict) -> dict[str, tuple[str, str, str, str]]:
    """page path -> (eyebrow, title, subtitle, badge)"""
    out: dict[str, tuple[str, str, str, str]] = dict(HUB_CARDS)
    surah_by_slug = {s["slug"]: s for s in registries["surahs"]}
    for s in registries["surahs"]:
        out[f"surahs/{s['slug']}"] = (
            "سورة من القرآن الكريم",
            f"سورة {s['name']}",
            f"{s['revelation']} · {ar_num(s['verses'])} آية · استماع وقراءة",
            ar_num(s["number"]),
        )
    for r in registries["reciters"]:
        out[f"reciters/{r['slug']}"] = (
            "قارئ من قرّاء سكينة",
            r["name"],
            "تلاوات قرآنية · رواية حفص عن عاصم",
            badge_letter(r["name"]),
        )
        for slug in r["surah_pages"]:
            s = surah_by_slug[slug]
            out[f"reciters/{r['slug']}/{slug}"] = (
                "تلاوة قرآنية",
                f"سورة {s['name']}",
                f"بصوت {r['name']}",
                ar_num(s["number"]),
            )
    for a in registries["adhkar"]:
        title = clean_adhkar(a["name"])
        eyebrow = ("دعاء جامع" if a["slug"] == "dua-surrender-overthinking"
                   else "أدعية من القرآن الكريم" if a["slug"] in ("dua-for-parents", "dua-for-rizq")
                   else "أذكار من السنة الصحيحة" if a["slug"] in ("dua-for-pain", "rooster-donkey")
                   else "أذكار من حصن المسلم")
        out[f"adhkar/{a['slug']}"] = (
            eyebrow, title,
            ("نص الحديث بالتشكيل مع مصدره" if a["slug"] in ("dua-for-pain", "rooster-donkey")
             else "مكتوبة كاملة بالتشكيل مع عدد مرات التكرار"), badge_letter(title),
        )
    for c in registries["prayer_cities"]:
        city = c["name"].replace("مواقيت الصلاة اليوم في ", "")
        out[f"prayer-times/{c['slug']}"] = (
            "مواقيت الصلاة", f"مواقيت الصلاة في {city}",
            "الفجر والظهر والعصر والمغرب والعشاء", badge_letter(city),
        )
    for st in registries["radio"]:
        title = re.sub(r"\s+(بث مباشر|مباشر)$", "", st["name"]).strip()
        out[f"radio/{st['slug']}"] = (
            "بث مباشر على مدار الساعة", title,
            "استمع الآن على سكينة قرآن", badge_letter(title),
        )
    return out


def load_fonts():
    """Decompress the site woff2 fonts to temp TTFs Pillow can open."""
    import io
    import tempfile

    from fontTools.ttLib import TTFont
    from PIL import ImageFont

    cache: dict[tuple[str, int], object] = {}
    tmp = Path(tempfile.mkdtemp(prefix="sakina-og-fonts-"))
    files = {}
    for name in ("amiri-700-arabic", "amiri-400-arabic",
                 "aref-ruqaa-700-arabic-subset", "readex-pro-400-arabic"):
        f = TTFont(str(ROOT / "fonts" / f"{name}.woff2"))
        f.flavor = None
        buf = io.BytesIO()
        f.save(buf)
        p = tmp / f"{name}.ttf"
        p.write_bytes(buf.getvalue())
        files[name] = str(p)
    latin = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

    def font(name: str, size: int):
        key = (name, size)
        if key not in cache:
            cache[key] = ImageFont.truetype(files.get(name, latin), size)
        return cache[key]

    return font


_MARK = []


def brand_mark(height: int = 44):
    """logo-wordmark-night.svg as an RGBA image, or None without cairosvg / the file."""
    if not _MARK:
        try:
            import cairosvg
            from PIL import Image
            svg = (ROOT / "logo-wordmark-night.svg").read_bytes()
            raw = cairosvg.svg2png(bytestring=svg, output_height=height * 2)
            im = Image.open(io.BytesIO(raw)).convert("RGBA")
            _MARK.append(im.resize((round(im.width / 2), height), Image.LANCZOS))
        except Exception:  # noqa: BLE001 - fall back to the text brand line
            _MARK.append(None)
    return _MARK[0]


def render(font, eyebrow: str, title: str, sub: str, badge: str):
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (W, H), NIGHT)
    d = ImageDraw.Draw(img, "RGBA")

    def star(cx, cy, r, alpha, width=2):
        pts = []
        for i in range(16):
            ang = math.pi * i / 8
            rad = r if i % 2 == 0 else r * 0.55
            pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
        d.polygon(pts, outline=GOLD + (alpha,), width=width)

    def center(y, text, f, fill):
        d.text((W / 2, y), text, font=f, fill=fill, anchor="ma",
               direction="rtl", language="ar")

    for cx, cy in [(72, 72), (W - 72, 72), (72, H - 72), (W - 72, H - 72)]:
        star(cx, cy, 40, 80)
    d.rounded_rectangle([28, 28, W - 28, H - 28], radius=26,
                        outline=GOLD + (170,), width=2)
    d.rounded_rectangle([40, 40, W - 40, H - 40], radius=20,
                        outline=RULE + (255,), width=1)
    # Mihrab arch niche behind the title (the site's .niche motif).
    d.rounded_rectangle([W / 2 - 440, 84, W / 2 + 440, H - 84], radius=220,
                        outline=GOLD + (52,), width=2)

    center(100, eyebrow, font("readex-pro-400-arabic", 30), GOLD)
    if badge:
        cx, cy = W / 2, 198
        star(cx, cy, 54, 210)
        d.ellipse([cx - 35, cy - 35, cx + 35, cy + 35],
                  outline=GOLD + (210,), width=2)
        size = 42 if len(badge) <= 2 else 34
        d.text((cx, cy), badge, font=font("amiri-700-arabic", size),
               fill=GOLD2, anchor="mm", direction="rtl", language="ar")

    size = 108
    while size > 46:
        f = font("amiri-700-arabic", size)
        if d.textlength(title, font=f, direction="rtl", language="ar") <= 1000:
            break
        size -= 6
    center(258, title, f, INK)

    y = 258 + size + 64
    d.line([W / 2 - 160, y, W / 2 - 28, y], fill=GOLD + (190,), width=2)
    d.line([W / 2 + 28, y, W / 2 + 160, y], fill=GOLD + (190,), width=2)
    star(W / 2, y, 15, 230)
    if sub:
        sub_size = 42
        while sub_size > 30:
            sf = font("amiri-400-arabic", sub_size)
            if d.textlength(sub, font=sf, direction="rtl", language="ar") <= 1020:
                break
            sub_size -= 4
        center(y + 24, sub, sf, DIM)

    mark = brand_mark()
    if mark is not None:   # the wordmark (scripts/build_logo.py): the word drawn as an open mushaf
        img.paste(mark, (int(W / 2 - mark.width / 2), H - 56 - mark.height), mark)
    else:
        center(H - 124, "سكينة قرآن", font("aref-ruqaa-700-arabic-subset", 36), GOLD)
    d.text((W / 2, H - 50), "sakinaquran.net", font=font("latin", 22),
           fill=DIM, anchor="ma")
    return img


def main() -> int:
    check = "--check" in sys.argv
    registries = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))
    data = json.loads((DATA / "pages.json").read_text(encoding="utf-8"))
    card_map = cards(registries)
    page_paths = [p["path"] for p in data["pages"]]
    missing_cards = [p for p in page_paths if p not in card_map and p not in GENERIC]
    if missing_cards:
        print(f"ERROR: no OG card defined for: {missing_cards}")
        return 1
    stale = [p for p in card_map if p not in page_paths]
    if stale:
        print(f"ERROR: OG cards for unknown pages: {stale}")
        return 1

    if check:
        from PIL import Image
        errors = []
        total = 0
        for path in sorted(card_map):
            f = ROOT / og_relpath(path)
            if not f.exists():
                errors.append(f"{path}: {og_relpath(path)} missing")
                continue
            total += f.stat().st_size
            with Image.open(f) as im:
                if im.size != (W, H):
                    errors.append(f"{path}: {im.size} != {(W, H)}")
        for p in data["pages"]:
            want = (SITE + "/" + og_relpath(p["path"])) if p["path"] in card_map \
                else SITE + "/og-image.jpg"
            if p["og"]["image"] != want or p["twitter"]["image"] != want:
                errors.append(f"{p['path']}: og/twitter image not wired to {want}")
        for e in errors:
            print(f"ERROR: {e}")
        print(f"generate_og --check: {len(card_map)} images, "
              f"{total / 1e6:.2f} MB total, {len(errors)} error(s)")
        return 1 if errors else 0

    from PIL import features
    if not features.check("raqm"):
        print("ERROR: Pillow without raqm cannot shape Arabic; aborting")
        return 1
    font = load_fonts()
    OG_DIR.mkdir(exist_ok=True)
    total = 0
    for path, (eyebrow, title, sub, badge) in sorted(card_map.items()):
        img = render(font, eyebrow, title, sub, badge)
        out = ROOT / og_relpath(path)
        img.save(out, "WEBP", quality=76, method=6)
        total += out.stat().st_size
    # Remove orphans from renamed/removed pages.
    wanted = {og_relpath(p) for p in card_map}
    for f in OG_DIR.glob("*.webp"):
        if "og/" + f.name not in wanted and not f.name.startswith("en-"):  # en-*: scripts/generate_og_en.py
            f.unlink()
            print(f"removed orphan {f.name}")
    # Wire pages.json (generator source of truth).
    changed = 0
    for p in data["pages"]:
        want = (SITE + "/" + og_relpath(p["path"])) if p["path"] in card_map \
            else SITE + "/og-image.jpg"
        if p["og"]["image"] != want or p["twitter"]["image"] != want:
            p["og"]["image"] = want
            p["twitter"]["image"] = want
            changed += 1
    (DATA / "pages.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"generate_og: {len(card_map)} images, {total / 1e6:.2f} MB total "
          f"({total / len(card_map) / 1024:.1f} KB avg); wired {changed} page(s) "
          f"in pages.json — now run scripts/generate_pages.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
