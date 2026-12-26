"""Runs in CI (Commons is reachable there): download the checked Commons originals and make the 320x400 WebP card
thumbs the same way scripts/build_reciter_photos.py does (centre crop to 4:5 around the face, resize, WebP 78)."""
import io, sys, urllib.request
from PIL import Image
out = sys.argv[2]
UA = {"User-Agent": "SakinaQuranSite/1.0 (https://sakinaquran.net/sources/)"}
PICKS = {  # slug: (original file URL, focal x, focal y)
    "muhammad-refaat": ("https://upload.wikimedia.org/wikipedia/commons/2/29/Muhammad_Rif%27at.jpg", 0.26, 0.30),
    "hajjaj-al-hindawi": ("https://upload.wikimedia.org/wikipedia/commons/d/d0/Hajjaj_Al-Hindawi%2C_2022%2C_Gharbia.png", 0.42, 0.40),
    "kamel-yusuf-al-bahtimi": ("https://upload.wikimedia.org/wikipedia/commons/1/1e/Kamil_Yusuf_Al-Bahtimi.jpg", 0.50, 0.42),
    "ragheb-ghalwash": ("https://upload.wikimedia.org/wikipedia/commons/b/bd/Ragheb_Mustafa_Ghalwash.png", 0.49, 0.38),
    "abu-al-ainain-shuaisha": ("https://upload.wikimedia.org/wikipedia/commons/6/61/Abul_Ainain_Shuaisha_%E2%80%93_Radio_Magazine_1955.png", 0.50, 0.45),
}
def crop_45(im, fx, fy):
    w, h = im.size; cw = min(w, int(h * 4 / 5)); ch = int(cw * 5 / 4)
    if ch > h: ch, cw = h, int(h * 4 / 5)
    x = min(max(int(fx * w - cw / 2), 0), w - cw); y = min(max(int(fy * h - ch / 2), 0), h - ch)
    return im.crop((x, y, x + cw, y + ch))
import os; os.makedirs(f"{out}/photos", exist_ok=True)
for slug, (url, fx, fy) in PICKS.items():
    raw = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    t = crop_45(im, fx, fy).resize((320, 400), Image.LANCZOS)
    t.save(f"{out}/photos/{slug}.webp", "WEBP", quality=78, method=6)
    print(slug, im.size)
