"""Rows 106/108 (lock screen): square 512 px PNG pictures at plain https addresses, the kind iOS shows on the lock screen
(a picture drawn on a canvas, a data: address, was not reliably shown there).
- reciters/lock/<photo>.jpg: the reciter photo in the Sakina arch with its gold line, face centred, on the night green
- reciters/lock/sakina.png: the Sakina mark, full square, for surahs without a photo, single ayat and live radio
No words in the picture: the lock screen prints the title and the reciter beside it, and words this small do not read.

    python3 scripts/build_lock_art.py"""
import pathlib, math
from PIL import Image, ImageDraw, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "reciters" / "lock"; OUT.mkdir(parents=True, exist_ok=True)
S = 512
# face boxes measured by hand (centre x, centre y, width, as fractions of the 320x400 photo); same table as the player
FACE = {'abdulbasit-abdulsamad':(.50,.44,.42),'abdullah-al-juhani':(.51,.39,.48),'abdulrahman-al-sudais':(.52,.36,.29),'abu-al-ainain-shuaisha':(.56,.50,.71),
'adel-al-kalbani':(.48,.31,.44),'ahmad-al-ajmi':(.58,.43,.42),'ahmad-naina':(.41,.32,.45),'ali-al-hudhaifi':(.52,.35,.54),'bandar-balila':(.50,.36,.37),
'hajjaj-al-hindawi':(.40,.35,.30),'hazza-al-balushi':(.43,.33,.52),'islam-sobhi':(.67,.28,.46),'kamel-yusuf-al-bahtimi':(.59,.44,.64),'maher-al-muaiqly':(.44,.50,.46),
'mahmoud-ali-al-banna':(.54,.43,.60),'mahmoud-khalil-al-husary':(.50,.50,.80),'mishary-rashid-alafasy':(.39,.42,.77),'mostafa-ismail':(.50,.45,.50),
'muhammad-jibreel':(.66,.35,.50),'muhammad-refaat':(.49,.42,.44),'muhammad-siddiq-al-minshawi':(.40,.36,.58),'nasser-al-qatami':(.49,.29,.40),
'raad-al-kurdi':(.40,.29,.37),'ragheb-ghalwash':(.58,.43,.50),'saad-al-ghamdi':(.49,.38,.73),'saud-al-shuraim':(.56,.26,.28),'yasser-al-dosari':(.47,.49,.42)}

def bg():
    im = Image.new("RGB", (S, S)); px = im.load()
    for y in range(S):
        for x in range(S):
            d = min(1, math.hypot(x - S / 2, y - S * .38) / (S * .78))
            a, b = (0x1d, 0x4d, 0x40), (0x08, 0x22, 0x1b)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * d) for i in range(3))
    return im

def arch_mask(w, h, r_bottom):
    m = Image.new("L", (w * 4, h * 4), 0); d = ImageDraw.Draw(m); W, H, rb = w * 4, h * 4, r_bottom * 4
    d.ellipse((0, 0, W, W), fill=255); d.rounded_rectangle((0, W // 2, W, H), radius=rb, fill=255); d.rectangle((0, W // 2, W, H - rb), fill=255)
    return m.resize((w, h), Image.LANCZOS)

base = bg()
icon = Image.open(ROOT / "icon-512.png").convert("RGBA")
g = base.copy(); g.paste(icon, (0, 0), icon); g.save(OUT / "sakina.png", optimize=True)

W, H, X, Y = 300, 376, (S - 300) // 2, 70
mask = arch_mask(W, H, 26)
for f in sorted((ROOT / "reciters" / "photos").glob("*.webp")):
    k = f.stem; cx, cy, fw = FACE.get(k, (.5, .4, .45))
    ph = Image.open(f).convert("RGB")
    s = max(1.0, min(1.25, .45 / fw)); pw, phh = round(W * s), round(H * s)
    ph = ph.resize((pw, phh), Image.LANCZOS)
    ox = min(0, max(W - pw, round(W * .5 - cx * pw))); oy = min(0, max(H - phh, round(H * .40 - cy * phh)))
    tile = Image.new("RGB", (W, H)); tile.paste(ph, (ox, oy))
    im = base.copy()
    sh = Image.new("L", (S, S), 0); sh.paste(mask, (X, Y + 14)); sh = sh.filter(ImageFilter.GaussianBlur(18))
    im.paste(Image.new("RGB", (S, S), (2, 10, 8)), (0, 0), sh.point(lambda v: int(v * .55)))
    im.paste(tile, (X, Y), mask)
    # gold line round the arch
    ring = Image.new("L", (W + 8, H + 8), 0); big = arch_mask(W + 8, H + 8, 30); inner = Image.new("L", (W + 8, H + 8), 0); inner.paste(arch_mask(W, H, 26), (4, 4))
    from PIL import ImageChops
    ring = ImageChops.subtract(big, inner)
    im.paste(Image.new("RGB", (W + 8, H + 8), (0xe0, 0xb4, 0x5e)), (X - 4, Y - 4), ring)
    im.save(OUT / (k + ".jpg"), quality=88, optimize=True, progressive=False)
print("lock art", len(list(OUT.glob("*.*"))))
