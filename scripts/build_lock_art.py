"""Rows 118 and 119 (Dec 30, his fourth ask on the lock screen: one big flat logo on an empty square was rejected).
Square 512 px JPEG pictures at plain https addresses, the kind iOS shows on the lock screen and in Control Center
(a canvas picture with a data: address was not reliably shown there, row 108).

The pictures are drawn from the home scene itself: the same sky colours for each hour, the stars and the moon at night
or the sun by day, the hills and the mosque, taken from ui-refresh.js (sceneSVG) so the player, the home page and the
lock screen are one drawing.
- reciters/lock/scene-<phase>.jpg: no photo (live stations, reciters without a photo, single ayat): the mosque stands in
  the middle, larger, under the sky of that hour. Nine phases, the same keys as the player (night, fajr, rise, morn,
  noon, asr, gold, magh, dusk).
- reciters/lock/<slug>-day.jpg and <slug>-night.jpg: the reciter's photo in the Sakina arch, face centred, over the
  day or the night scene.
- reciters/lock/sakina.png stays for old pages still cached.
No words in the pictures: the lock screen prints the title and the reciter beside it.

Needs node (to run the scene code) and cairosvg.

    python3 scripts/build_lock_art.py"""
import io, json, pathlib, re, subprocess
import cairosvg
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "reciters" / "lock"; OUT.mkdir(parents=True, exist_ok=True)
S = 512
PHASES = ["night", "fajr", "rise", "morn", "noon", "asr", "gold", "magh", "dusk"]
# face boxes measured by hand (centre x, centre y, width, as fractions of the 320x400 photo); same table as the player
FACE = {'abdulbasit-abdulsamad':(.50,.44,.42),'abdullah-al-juhani':(.51,.39,.48),'abdulrahman-al-sudais':(.52,.36,.29),'abu-al-ainain-shuaisha':(.56,.50,.71),
'adel-al-kalbani':(.48,.31,.44),'ahmad-al-ajmi':(.58,.43,.42),'ahmad-naina':(.41,.32,.45),'ali-al-hudhaifi':(.52,.35,.54),'bandar-balila':(.50,.36,.37),
'hajjaj-al-hindawi':(.40,.35,.30),'hazza-al-balushi':(.43,.33,.52),'islam-sobhi':(.67,.28,.46),'kamel-yusuf-al-bahtimi':(.59,.44,.64),'maher-al-muaiqly':(.44,.50,.46),
'mahmoud-ali-al-banna':(.54,.43,.60),'mahmoud-khalil-al-husary':(.50,.50,.80),'mishary-rashid-alafasy':(.39,.42,.77),'mostafa-ismail':(.50,.45,.50),
'muhammad-jibreel':(.66,.35,.50),'muhammad-refaat':(.49,.42,.44),'muhammad-siddiq-al-minshawi':(.40,.36,.58),'nasser-al-qatami':(.49,.29,.40),
'raad-al-kurdi':(.40,.29,.37),'ragheb-ghalwash':(.58,.43,.50),'saad-al-ghamdi':(.49,.38,.73),'saud-al-shuraim':(.56,.26,.28),'yasser-al-dosari':(.47,.49,.42)}


def scene_code() -> str:
    src = (ROOT / "ui-refresh.js").read_text(encoding="utf-8")
    return src[src.index("  const SKY = {"):src.index("  /* Reciter photo cover")]


def scenes(jobs):
    """jobs: list of [W, H, phase, o2]; returns the SVG markup for each, drawn by ui-refresh.js's own sceneSVG."""
    js = ("const document={getElementById:()=>null};const localStorage={getItem:()=>null};\n" + scene_code() +
          "\nconst jobs=" + json.dumps(jobs) + ";\nprocess.stdout.write(JSON.stringify(jobs.map(([W,H,p,o])=>"
          "'<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 '+W+' '+H+'\" width=\"'+W+'\" height=\"'+H+'\">'"
          "+sceneSVG(W,H,{c:SKY[p].slice(0,7),st:SKY[p][7]},'near',o)+'</svg>')));")
    out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def crescents(svg: str) -> str:
    """cairosvg ignores masks, so each masked moon (a circle with a darker circle taken out) becomes the same crescent as a path"""
    import math
    pat = re.compile(r'<mask id="(\w+)"><rect[^>]*/><circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="#000"/></mask>'
                     r'<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)" mask="url\(#\1\)"/>')
    def one(m):
        bx, by, br, ax, ay, ar = map(float, m.group(2, 3, 4, 5, 6, 7)); fill = m.group(8)
        d = math.hypot(bx - ax, by - ay)
        if d >= ar + br or d <= abs(ar - br):
            return f'<circle cx="{ax}" cy="{ay}" r="{ar}" fill="{fill}"/>'
        a = (ar * ar - br * br + d * d) / (2 * d); h = math.sqrt(max(0, ar * ar - a * a))
        ux, uy = (bx - ax) / d, (by - ay) / d
        mx, my = ax + a * ux, ay + a * uy
        p1 = (mx + h * uy, my - h * ux); p2 = (mx - h * uy, my + h * ux)
        # outer arc of the moon (the long way round, away from the bite), then the bite's edge back
        return (f'<path fill="{fill}" d="M{p1[0]:.2f} {p1[1]:.2f} A{ar} {ar} 0 1 0 {p2[0]:.2f} {p2[1]:.2f} '
                f'A{br} {br} 0 0 1 {p1[0]:.2f} {p1[1]:.2f} Z"/>')
    return pat.sub(one, svg)


def raster(svg: str, size: int) -> Image.Image:
    svg = crescents(svg)
    png = cairosvg.svg2png(bytestring=svg.encode("utf-8"), output_width=size, output_height=size)
    return Image.open(io.BytesIO(png)).convert("RGB")


def arch_mask(w, h, r_bottom):
    m = Image.new("L", (w * 4, h * 4), 0); d = ImageDraw.Draw(m); W, H, rb = w * 4, h * 4, r_bottom * 4
    d.ellipse((0, 0, W, W), fill=255); d.rounded_rectangle((0, W // 2, W, H), radius=rb, fill=255); d.rectangle((0, W // 2, W, H - rb), fill=255)
    return m.resize((w, h), Image.LANCZOS)


def main():
    # no photo: the mosque in the middle, larger, moon or sun high on the left
    hero = {"mx": .5, "ms": 2.3, "sun": [92, 100], "R": 22, "id": "lk"}
    for p, svg in zip(PHASES, scenes([[400, 400, p, hero] for p in PHASES])):
        raster(svg, S).save(OUT / f"scene-{p}.jpg", quality=86, optimize=True)

    # photo: the arch over the scene for day or night; the mosque sits to the right, mostly behind the arch
    back = {"mx": .9, "ms": 1.15, "sun": [56, 92], "R": 17, "id": "lb"}
    bg = dict(zip(["day", "night"], [raster(s, S) for s in scenes([[400, 400, "morn", back], [400, 400, "night", back]])]))
    W, H = 316, 396
    X, Y = (S - W) // 2, S - H - 34
    mask = arch_mask(W, H, 26)
    big, inner = arch_mask(W + 8, H + 8, 30), Image.new("L", (W + 8, H + 8), 0)
    inner.paste(mask, (4, 4)); ring = ImageChops.subtract(big, inner)
    n = 0
    for f in sorted((ROOT / "reciters" / "photos").glob("*.webp")):
        k = f.stem; cx, cy, fw = FACE.get(k, (.5, .4, .45))
        ph = Image.open(f).convert("RGB")
        # Square source portraits need the same aspect ratio as the arch.
        if ph.width == ph.height:
            inset = ph.width // 10
            ph = ph.crop((inset, 0, ph.width - inset, ph.height))
        sc = max(1.0, min(1.25, .45 / fw)); pw, phh = round(W * sc), round(H * sc)
        ph = ph.resize((pw, phh), Image.LANCZOS)
        ox = min(0, max(W - pw, round(W * .5 - cx * pw))); oy = min(0, max(H - phh, round(H * .40 - cy * phh)))
        tile = Image.new("RGB", (W, H)); tile.paste(ph, (ox, oy))
        for part, base in bg.items():
            im = base.copy()
            sh = Image.new("L", (S, S), 0); sh.paste(mask, (X, Y + 12)); sh = sh.filter(ImageFilter.GaussianBlur(16))
            im.paste(Image.new("RGB", (S, S), (4, 8, 16)), (0, 0), sh.point(lambda v: int(v * .5)))
            im.paste(tile, (X, Y), mask)
            im.paste(Image.new("RGB", (W + 8, H + 8), (0xe6, 0xc3, 0x7a)), (X - 4, Y - 4), ring)
            im.save(OUT / f"{k}-{part}.jpg", quality=86, optimize=True)
            n += 1
    # the old single pictures are no longer used
    for f in OUT.glob("*.jpg"):
        if not re.search(r"(-day|-night)\.jpg$|^scene-", f.name):
            f.unlink()
    print("lock art:", len(PHASES), "scenes,", n, "photo pictures")


if __name__ == "__main__":
    main()
