#!/usr/bin/env python3
"""Regenerate the generic brand images from the current logo (2026-12-23 pick).

Outputs:
- og-image.jpg (1200x630): the generic Open Graph card wired on the home page
  and the static pages (about/contact/privacy/…, see scripts/generate_og.py).
- splash/apple-splash-*.png: the 14 iOS `apple-touch-startup-image` sizes
  linked from index.html.

Both used to be one-off exports with no generator, so when the logo changed
from the mihrab mark to the crescent-and-wave icon + mushaf wordmark
(scripts/build_logo.py) they kept showing the old mark. Run this after any
logo change, together with build_logo.py:

    python3 scripts/build_logo.py
    python3 scripts/build_brand_assets.py
    python3 scripts/version_assets.py

Needs: pip install cairosvg pillow fonttools brotli
(Pillow needs raqm to shape the Arabic tagline.)
"""
from __future__ import annotations

import io
import math
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw, ImageFont, features

ROOT = Path(__file__).resolve().parent.parent

# styles.css dark tokens, matching scripts/generate_og.py
NIGHT = (7, 21, 18)
CENTER = (18, 58, 47)
INK = (242, 234, 216)
TAGLINE = "قرآن وإذاعات وأذكار ومواقيت صلاة، مجانًا بلا إعلانات ولا حساب"

SPLASH_SIZES = [
    (640, 1136), (750, 1334), (828, 1792), (1125, 2436), (1170, 2532),
    (1179, 2556), (1206, 2622), (1242, 2688), (1284, 2778), (1290, 2796), (1320, 2868),
    (1536, 2048), (1668, 2388), (2048, 2732),
]


def svg_image(name: str, height: int) -> Image.Image:
    """Render a repo-root SVG at the given height, keeping its aspect ratio."""
    raw = cairosvg.svg2png(bytestring=(ROOT / name).read_bytes(), output_height=height)
    return Image.open(io.BytesIO(raw)).convert("RGBA")


def background(w: int, h: int) -> Image.Image:
    """Deep-green radial wash, brightest above centre (like icon.svg)."""
    small_w, small_h = 160, max(1, round(160 * h / w))
    img = Image.new("RGB", (small_w, small_h))
    px = img.load()
    cx, cy = small_w / 2, small_h * 0.34
    max_d = math.hypot(small_w / 2, small_h * 0.66)
    for y in range(small_h):
        for x in range(small_w):
            t = min(1.0, math.hypot(x - cx, y - cy) / max_d)
            px[x, y] = tuple(round(CENTER[i] + (NIGHT[i] - CENTER[i]) * t) for i in range(3))
    return img.resize((w, h), Image.BICUBIC)


def paste_centered(canvas: Image.Image, art: Image.Image, center_y: int) -> None:
    canvas.paste(art, (round(canvas.width / 2 - art.width / 2),
                       round(center_y - art.height / 2)), art)


def tagline_font(size: int) -> ImageFont.FreeTypeFont:
    """Readex Pro from the site's own woff2, decompressed like generate_og.py."""
    import tempfile

    from fontTools.ttLib import TTFont

    f = TTFont(str(ROOT / "fonts" / "readex-pro-400-arabic.woff2"))
    f.flavor = None
    path = Path(tempfile.mkdtemp(prefix="sakina-brand-font-")) / "readex.ttf"
    f.save(str(path))
    return ImageFont.truetype(str(path), size)


def render_og() -> None:
    img = background(1200, 630)
    paste_centered(img, svg_image("icon.svg", 250), 205)
    paste_centered(img, svg_image("logo-wordmark-night.svg", 150), 435)
    if features.check("raqm"):
        d = ImageDraw.Draw(img)
        d.text((600, 545), TAGLINE, font=tagline_font(34), fill=INK,
               anchor="ma", direction="rtl", language="ar")
    img.save(ROOT / "og-image.jpg", "JPEG", quality=88, optimize=True)
    print("og-image.jpg 1200x630")


def render_splash() -> None:
    out_dir = ROOT / "splash"
    out_dir.mkdir(exist_ok=True)
    for w, h in SPLASH_SIZES:
        img = background(w, h)
        icon_h = round(min(w, h) * 0.34)
        paste_centered(img, svg_image("icon.svg", icon_h), round(h * 0.44))
        paste_centered(img, svg_image("logo-wordmark-night.svg", round(icon_h * 0.62)),
                       round(h * 0.44) + round(icon_h * 0.85))
        name = f"apple-splash-{w}x{h}.png"
        img.save(out_dir / name, "PNG", optimize=True)
        print(f"splash/{name}")


if __name__ == "__main__":
    render_og()
    render_splash()
