#!/usr/bin/env python3
"""Reciter shelf photo thumbs (Phase F).

Source photos are the verified Wikimedia Commons files listed in
/sources/#reciter-photos (attribution manifest). Only the clean-license rows
are used; reciters without a verified photo get typographic cards in the app,
never a scraped image.

    python3 scripts/build_reciter_photos.py ~/workspace/sakina-reciter-photos

Each photo is centre-cropped to 4:5 around a hand-checked focal point (the
face), resized to 320x400 and saved as WebP (quality 78) under
reciters/photos/<slug>.webp. Cropping/resizing is the only edit; the sources
page states that change next to every credit, as CC BY/BY-SA require.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "reciters" / "photos"

# slug -> (source file, focal x, focal y) as fractions of the source frame.
PHOTOS = {
    "maher-al-muaiqly": ("maher-al-muaiqly.png", 0.44, 0.36),
    "abdulrahman-al-sudais": ("sudais.jpg", 0.50, 0.34),
    "saud-al-shuraim": ("shuraim.png", 0.52, 0.32),
    "abdulbasit-abdulsamad": ("abdulbasit.jpg", 0.60, 0.36),
    "yasser-al-dosari": ("yasser-al-dosari.jpg", 0.50, 0.46),
    "nasser-al-qatami": ("nasser-al-qatami.jpg", 0.50, 0.36),
    "abdullah-al-juhani": ("abdullah-al-juhani.png", 0.50, 0.38),
    "bandar-balila": ("bandar-balila.jpg", 0.47, 0.38),
    "raad-al-kurdi": ("raad-al-kurdi.png", 0.44, 0.36),
    "islam-sobhi": ("islam-sobhi.jpg", 0.50, 0.36),
    "ali-al-hudhaifi": ("ali-al-hudhaifi-alt.jpg", 0.50, 0.40),
}

TARGET_W, TARGET_H = 320, 400  # 4:5 portrait card thumb (2x of the 118px card)


def crop_45(im: Image.Image, fx: float, fy: float) -> Image.Image:
    w, h = im.size
    cw = min(w, int(h * 4 / 5))
    ch = int(cw * 5 / 4)
    if ch > h:
        ch, cw = h, int(h * 4 / 5)
    x = min(max(int(fx * w - cw / 2), 0), w - cw)
    y = min(max(int(fy * h - ch / 2), 0), h - ch)
    return im.crop((x, y, x + cw, y + ch))


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    src = Path(sys.argv[1]).expanduser()
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for slug, (name, fx, fy) in PHOTOS.items():
        im = Image.open(src / name).convert("RGB")
        thumb = crop_45(im, fx, fy).resize((TARGET_W, TARGET_H), Image.LANCZOS)
        dest = OUT / f"{slug}.webp"
        thumb.save(dest, "WEBP", quality=78, method=6)
        size = dest.stat().st_size
        total += size
        print(f"{slug}.webp  {im.size[0]}x{im.size[1]} -> {TARGET_W}x{TARGET_H}  {size / 1024:.1f} KB")
    print(f"total {total / 1024:.1f} KB for {len(PHOTOS)} thumbs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
