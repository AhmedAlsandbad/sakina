"""Reframe one licensed reciter photo from its Wikimedia Commons source (crop and resize only, as build_reciter_photos.py
does), at a few focal points, so the face sits whole inside the player's arch. Outputs candidates for a person to pick."""
import io, sys, urllib.request
from PIL import Image
out = sys.argv[1]
URL = "https://commons.wikimedia.org/wiki/Special:FilePath/Abdul_Basit_Abd_us-Samad_in_South_Africa_in_1966_(3)_(cropped).jpg"
req = urllib.request.Request(URL, headers={"User-Agent": "sakina-build/1.0"})
im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert("RGB")
print("source", im.size)
im.save(f"{out}/abdulbasit-source.jpg", quality=85)
def crop_45(im, fx, fy, zoom=1.0):
    w, h = im.size
    cw = min(w, int(h * 4 / 5)); ch = int(cw * 5 / 4)
    if ch > h: ch, cw = h, int(h * 4 / 5)
    cw, ch = int(cw / zoom), int(ch / zoom)
    x = min(max(int(fx * w - cw / 2), 0), w - cw); y = min(max(int(fy * h - ch / 2), 0), h - ch)
    return im.crop((x, y, x + cw, y + ch))
for fx in (0.36, 0.42, 0.48, 0.54, 0.60):
    for z in (1.0, 1.25):
        crop_45(im, fx, 0.40, z).resize((320, 400), Image.LANCZOS).save(f"{out}/abdulbasit-fx{int(fx*100)}-z{int(z*100)}.webp", "WEBP", quality=78, method=6)
