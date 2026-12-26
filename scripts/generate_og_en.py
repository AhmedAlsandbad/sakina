#!/usr/bin/env python3
"""English share images (audit: English pages showed Arabic OG cards).

    python3 scripts/generate_og_en.py           # render og/en-*.webp for every English page
    python3 scripts/generate_og_en.py --check   # every English page has its image, 1200x630

Same frame, stars, arch and wordmark as scripts/generate_og.py, set left to right in the site's
Latin faces. Text is the page's own English heading; nothing is translated here. en_pages.py
points each English page at its image when the file exists."""
import json, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import generate_og as G  # noqa: E402
import en_pages  # noqa: E402

ROOT, DATA = G.ROOT, G.DATA
EYEBROW = {"surahs": "A surah of the Holy Quran", "reciters": "Quran recitation", "adhkar": "Adhkar and duas",
           "prayer-times": "Prayer times", "radio": "Live Quran radio, around the clock", "ruqyah": "Ruqyah",
           "quran": "The Holy Quran", "mushaf": "The Madinah Mushaf", "ramadan": "Ramadan", "tasbih": "Tasbih counter"}
SUB = {"surahs": "Read in Arabic, listen and follow along", "reciters": "Hafs narration from Asim, free and without ads",
       "adhkar": "Arabic with English meaning, count and source", "prayer-times": "Fajr, Dhuhr, Asr, Maghrib and Isha",
       "radio": "Listen now on Sakina Quran"}


def en_path(page_path: str) -> str:
    return "og/en-" + page_path[3:].replace("/", "-") + ".webp" if page_path != "en" else "og/en-home.webp"


def latin_fonts():
    import io, tempfile
    from fontTools.ttLib import TTFont
    from PIL import ImageFont
    tmp = Path(tempfile.mkdtemp(prefix="sakina-og-en-"))
    files = {}
    for name in ("amiri-700-latin", "amiri-400-latin", "readex-pro-400-latin"):
        f = TTFont(str(ROOT / "fonts" / f"{name}.woff2")); f.flavor = None
        buf = io.BytesIO(); f.save(buf); p = tmp / f"{name}.ttf"; p.write_bytes(buf.getvalue()); files[name] = str(p)
    cache = {}
    def font(name, size):
        if (name, size) not in cache:
            cache[(name, size)] = ImageFont.truetype(files.get(name, "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"), size)
        return cache[(name, size)]
    return font


def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if cur and d.textlength(t, font=f) > width: lines.append(cur); cur = w
        else: cur = t
    lines.append(cur)
    return lines


def render(font, eyebrow, title, sub):
    from PIL import Image, ImageDraw
    W, H = G.W, G.H
    img = Image.new("RGB", (W, H), G.NIGHT); d = ImageDraw.Draw(img, "RGBA")
    def star(cx, cy, r, alpha, width=2):
        pts = [(cx + (r if i % 2 == 0 else r * .55) * math.cos(math.pi * i / 8), cy + (r if i % 2 == 0 else r * .55) * math.sin(math.pi * i / 8)) for i in range(16)]
        d.polygon(pts, outline=G.GOLD + (alpha,), width=width)
    for cx, cy in [(72, 72), (W - 72, 72), (72, H - 72), (W - 72, H - 72)]: star(cx, cy, 40, 80)
    d.rounded_rectangle([28, 28, W - 28, H - 28], radius=26, outline=G.GOLD + (170,), width=2)
    d.rounded_rectangle([40, 40, W - 40, H - 40], radius=20, outline=G.RULE + (255,), width=1)
    d.rounded_rectangle([W / 2 - 440, 84, W / 2 + 440, H - 84], radius=220, outline=G.GOLD + (52,), width=2)
    d.text((W / 2, 104), eyebrow, font=font("readex-pro-400-latin", 30), fill=G.GOLD, anchor="ma")
    cx, cy = W / 2, 196
    star(cx, cy, 44, 210)
    # title: up to two lines, as large as fits
    y0 = 250
    for size in range(92, 40, -4):
        f = font("amiri-700-latin", size); lines = wrap(d, title, f, 960); lh = int(size * 1.18)
        # title, rule and subtitle must end above the wordmark (bottom ~ H - 112)
        if len(lines) <= 2 and y0 + len(lines) * lh + 24 + 24 + 44 <= H - 112: break
    for i, ln in enumerate(lines): d.text((W / 2, y0 + i * lh), ln, font=f, fill=G.INK, anchor="ma")
    y = y0 + len(lines) * lh + 28
    d.line([W / 2 - 160, y, W / 2 - 28, y], fill=G.GOLD + (190,), width=2)
    d.line([W / 2 + 28, y, W / 2 + 160, y], fill=G.GOLD + (190,), width=2)
    star(W / 2, y, 15, 230)
    if sub:
        for ss in (38, 34, 30):
            sf = font("amiri-400-latin", ss)
            if d.textlength(sub, font=sf) <= 1000: break
        d.text((W / 2, y + 24), sub, font=sf, fill=G.DIM, anchor="ma")
    mark = G.brand_mark()
    if mark is not None: img.paste(mark, (int(W / 2 - mark.width / 2), H - 56 - mark.height), mark)
    d.text((W / 2, H - 50), "sakinaquran.net", font=font("latin", 22), fill=G.DIM, anchor="ma")
    return img


def main():
    data = json.loads((DATA / "pages.json").read_text(encoding="utf-8"))
    reg = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))
    pages = en_pages.build(data, reg, images=False) if "images" in en_pages.build.__code__.co_varnames else en_pages.build(data, reg)
    if "--check" in sys.argv:
        from PIL import Image
        bad = [p["path"] for p in pages if not (ROOT / en_path(p["path"])).exists()]
        for p in pages:
            f = ROOT / en_path(p["path"])
            if f.exists():
                with Image.open(f) as im:
                    if im.size != (G.W, G.H): bad.append(p["path"] + " size")
        print(f"generate_og_en --check: {len(pages)} pages, {len(bad)} missing"); return 1 if bad else 0
    font = latin_fonts(); total = 0
    for p in pages:
        parts = p["path"].split("/"); sec = parts[1] if len(parts) > 1 else ""
        title = p["og"]["title"]
        eyebrow = EYEBROW.get(sec, "Sakina Quran")
        sub = SUB.get(sec, "Quran, radio and adhkar, free and without ads")
        out = ROOT / en_path(p["path"])
        render(font, eyebrow, title, sub).save(out, "WEBP", quality=62, method=6); total += out.stat().st_size
    print(f"generate_og_en: {len(pages)} images, {total / 1e6:.2f} MB — now run scripts/generate_pages.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
