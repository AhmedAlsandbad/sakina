#!/usr/bin/env python3
"""Build Sakina's logo files (Ahmed's pick, 2026-12-23).

Two marks:
- Wordmark: the word «سكينة» in Aref Ruqaa 700 (OFL, already self-hosted in /fonts), its
  letters bent so the line they sit on becomes the top edges of an open mushaf. The kaf's stem
  lands on the spine, the ya's dots are cut out of the left page, a small star sits over the kaf.
  Used in the Arabic header, share images and OG images.
- Icon: a thin crescent cradling a sound wave. The word can't be read at 16-48px, so favicons,
  app icons, the PWA badge and the English header use this.

Outputs (repo root): logo-wordmark.svg (symbol #wm in currentColor, for <use> in the header),
logo-wordmark-night.svg / logo-wordmark-day.svg (gold gradients), icon.svg, favicon.svg,
sakina-logo.svg, icon-maskable.svg, favicon.ico, favicon-32.png, apple-touch-icon.png,
icon-192.png, icon-512.png, icon-maskable-512.png, badge-96.png, and the canvas path data
between the SAKINA-MARK markers in verse-card.js and share-card.js.

Needs: pip install fonttools brotli uharfbuzz cairosvg pillow
Run:   python3 scripts/build_logo.py && python3 scripts/version_assets.py
"""
from __future__ import annotations

import io
import json
import re
from pathlib import Path

import cairosvg
import uharfbuzz as hb
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "fonts" / "aref-ruqaa-700-arabic-subset.woff2"

GOLD = {"night": ("#f8e2ab", "#c3923f"), "day": ("#b27e16", "#6e4808")}
STAR_HI = {"night": "#f5dc9d", "day": "#a06f12"}

# ---------------------------------------------------------------- wordmark
SPINE, LEFT, RIGHT, BEND = 830.0, -9.0, 1491.0, 165.0   # font units, baseline y=0
TOP, DEPTH, GAP = -14.0, 200.0, 16.0
VB = (-60, -1025, 1600, 1280)                            # tight box around the mark


def _bend(x: float) -> float:
    u = (SPINE - x) / (SPINE - LEFT) if x < SPINE else (x - SPINE) / (RIGHT - SPINE)
    return -BEND * (max(0.0, min(1.05, u)) ** 1.15)


def _num(s: str) -> str:
    return re.sub(r"-?\d+\.\d+", lambda m: str(round(float(m.group())) or 0), s)


def wordmark_paths() -> dict[str, str]:
    f = TTFont(FONT)
    buf = io.BytesIO(); f.flavor = None; f.save(buf)
    font = hb.Font(hb.Face(buf.getvalue()))
    b = hb.Buffer(); b.add_str("سكينة"); b.guess_segment_properties(); hb.shape(font, b, {})
    gs, order = f.getGlyphSet(), f.getGlyphOrder()
    letters, dots, x = [], "", 0
    for i, (info, pos) in enumerate(zip(b.glyph_infos, b.glyph_positions)):
        rp = DecomposingRecordingPen(gs)
        drop = 22 if i == 4 else 0          # glyph 4 = the ya's two dots, nudged into the page
        gs[order[info.codepoint]].draw(TransformPen(rp, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset - drop)))
        sp = SVGPathPen(None)
        for op, args in rp.value:
            getattr(sp, op)(*[((a[0], a[1] + _bend(a[0])) if isinstance(a, tuple) and len(a) == 2 else a) for a in args])
        (letters.append(sp.getCommands()) if i != 4 else None)
        if i == 4:
            dots = sp.getCommands()
        x += pos.x_advance

    def curve(y0, k, x0, x1, n=40):
        return [(x0 + (x1 - x0) * j / n, y0 + k * _bend(x0 + (x1 - x0) * j / n)) for j in range(n + 1)]

    def poly(top, bot):
        pts = top + bot[::-1]
        return "M" + "L".join(f"{a:.0f} {b:.0f}" for a, b in pts) + "Z"

    pages = (poly(curve(TOP, 1, LEFT - 40, SPINE - GAP), curve(TOP + DEPTH, .55, LEFT - 40, SPINE - GAP))
             + poly(curve(TOP, 1, SPINE + GAP, RIGHT + 40), curve(TOP + DEPTH, .55, SPINE + GAP, RIGHT + 40)))
    cv = curve(TOP + DEPTH + 46, .5, LEFT - 10, SPINE, 24) + curve(TOP + DEPTH + 46, .5, SPINE, RIGHT + 10, 24)[1:]
    cover = "M" + "L".join(f"{a:.0f} {b:.0f}" for a, b in cv)
    s = 2.2
    star = "M{0} {1}l{2} {3} {3} {2} -{3} {2} -{2} {3} -{2} -{3} -{3} -{2} {3} -{2}z".format(
        SPINE, -1010, round(12 * s), round(30 * s))
    return {"pages": _num(pages + dots), "letters": _num("".join(letters)), "cover": cover,
            "coverWidth": 22, "star": star}


def wordmark_svg(p: dict, theme: str | None) -> str:
    x, y, w, h = VB
    if theme is None:   # one colour, follows CSS `color`
        body = (f'<symbol id="wm" viewBox="{x} {y} {w} {h}">'
                f'<path fill="currentColor" fill-rule="evenodd" d="{p["pages"]}"/>'
                f'<path fill="currentColor" d="{p["letters"]}"/>'
                f'<path fill="none" stroke="currentColor" stroke-width="{p["coverWidth"]}" stroke-linecap="round" stroke-linejoin="round" d="{p["cover"]}"/>'
                f'<path fill="currentColor" d="{p["star"]}"/></symbol>'
                f'<use href="#wm" width="{w}" height="{h}" style="color:#e0b45e"/>')
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>\n'
    g1, g2 = GOLD[theme]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}"><defs><linearGradient id="g" '
            f'gradientUnits="userSpaceOnUse" x1="0" y1="-950" x2="0" y2="220"><stop stop-color="{g1}"/>'
            f'<stop offset="1" stop-color="{g2}"/></linearGradient></defs>'
            f'<path fill="url(#g)" fill-rule="evenodd" d="{p["pages"]}"/><path fill="url(#g)" d="{p["letters"]}"/>'
            f'<path fill="none" stroke="url(#g)" stroke-width="{p["coverWidth"]}" stroke-linecap="round" stroke-linejoin="round" d="{p["cover"]}"/>'
            f'<path fill="{STAR_HI[theme]}" d="{p["star"]}"/></svg>\n')


# ---------------------------------------------------------------- icon
BG = ('<radialGradient id="b" cx=".5" cy=".28" r=".9"><stop stop-color="#1a4a3e"/>'
      '<stop offset="1" stop-color="#081d18"/></radialGradient>')
FG = ('<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="80" x2="0" y2="430">'
      '<stop stop-color="#f8e2ab"/><stop offset="1" stop-color="#c3923f"/></linearGradient>')


def crescent(fill: str) -> str:
    bars = "".join(f'<rect x="{x - 19}" y="{238 - h / 2:g}" width="38" height="{h}" rx="19" fill="{fill}"/>'
                   for x, h in [(140, 48), (198, 112), (256, 180), (314, 112), (372, 48)])
    return f'<path d="M92 168A172 172 0 1 0 420 168A160 160 0 1 1 92 168Z" fill="{fill}"/>' + bars


def icon_svg(rx: int = 116, scale: float = 1.0, bg: bool = True, fill: str = "url(#g)") -> str:
    mark = crescent(fill)
    if scale != 1:
        mark = f'<g transform="translate(256 256) scale({scale}) translate(-256 -256)">{mark}</g>'
    defs = f"<defs>{BG if bg else ''}{FG if fill == 'url(#g)' else ''}</defs>"
    back = f'<rect width="512" height="512"{f" rx={chr(34)}{rx}{chr(34)}" if rx else ""} fill="url(#b)"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{defs}{back}{mark}</svg>\n'


def png(svg: str, out: str, px: int) -> None:
    cairosvg.svg2png(bytestring=svg.encode(), write_to=str(ROOT / out), output_width=px, output_height=px)


def patch_js(p: dict) -> None:
    data = json.dumps({"vb": VB, **p}, ensure_ascii=False, separators=(",", ":"))
    block = f"/* SAKINA-MARK:START (generated by scripts/build_logo.py) */var SAKINA_MARK={data};/* SAKINA-MARK:END */"
    for name in ("verse-card.js", "share-card.js"):
        f = ROOT / name
        t = f.read_text(encoding="utf-8")
        t2, n = re.subn(r"/\* SAKINA-MARK:START.*?SAKINA-MARK:END \*/", lambda _m: block, t, flags=re.S)
        if n != 1:
            raise SystemExit(f"{name}: SAKINA-MARK markers not found exactly once")
        f.write_text(t2, encoding="utf-8")


def main() -> None:
    p = wordmark_paths()
    (ROOT / "logo-wordmark.svg").write_text(wordmark_svg(p, None), encoding="utf-8")
    for t in GOLD:
        (ROOT / f"logo-wordmark-{t}.svg").write_text(wordmark_svg(p, t), encoding="utf-8")
    rounded, square = icon_svg(), icon_svg(rx=0)
    for name in ("icon.svg", "favicon.svg", "sakina-logo.svg"):
        (ROOT / name).write_text(rounded, encoding="utf-8")
    maskable = icon_svg(rx=0, scale=.78)          # keeps the mark inside the 80% safe circle
    (ROOT / "icon-maskable.svg").write_text(maskable, encoding="utf-8")
    png(rounded, "icon-192.png", 192)
    png(rounded, "icon-512.png", 512)
    png(rounded, "favicon-32.png", 32)
    png(square, "apple-touch-icon.png", 180)      # iOS rounds the corners itself
    png(maskable, "icon-maskable-512.png", 512)
    png(icon_svg(bg=False, fill="#ffffff", scale=1.12), "badge-96.png", 96)   # Android badge: alpha only
    sizes = []
    for px in (16, 32, 48):
        b = io.BytesIO(); cairosvg.svg2png(bytestring=rounded.encode(), write_to=b, output_width=px, output_height=px)
        sizes.append(Image.open(io.BytesIO(b.getvalue())).convert("RGBA"))
    sizes[-1].save(ROOT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=sizes[:-1])
    patch_js(p)
    print("logo files written")


if __name__ == "__main__":
    main()
