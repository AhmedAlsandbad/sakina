"""Row 105: the pruned stylesheet for sub-pages (seo-part2.css) must look exactly like the whole one (ui-part2.css).
Renders sub-pages twice, once as built and once with seo-part2.css answered by ui-part2.css, at 390 and 1280,
Paper and Night, and compares the pictures pixel by pixel (the clock is frozen so both runs show the same moment).

    python scripts/part2_diff.py BASE_URL OUT_DIR"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent
FULL = (ROOT / "ui-part2.css").read_bytes()
PAGES = ["/radio/", "/quran/", "/surahs/al-kahf/", "/adhkar/", "/adhkar/morning/", "/reciters/", "/reciters/abdulbasit-abdulsamad/",
         "/prayer-times/cairo/", "/ramadan/", "/tasbih/", "/mushaf/", "/weekly-wird/", "/ruqyah/", "/en/radio/", "/en/surahs/al-kahf/",
         "/progress/", "/memorization-quiz/", "/why-sakina/", "/radio/cairo/"]
CLOCK = """(() => { const T = %d; const D = Date; class FD extends D { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }
  window.Date = FD; })();"""
FREEZE = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for th, t in (("light", 1798520000000), ("dark", 1798560000000)):
        for w, h in ((390, 844), (1280, 800)):
            for path in PAGES:
                shots = []
                for mode in ("pruned", "full"):
                    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, locale="ar", timezone_id="Asia/Dubai", reduced_motion="reduce")
                    ctx.add_init_script(CLOCK % t)
                    ctx.add_init_script("try{localStorage.setItem('theme','%s');localStorage.setItem('sakina:theme','%s')}catch(e){}" % (th, th))
                    if mode == "full":
                        ctx.route("**/seo-part2.css*", lambda r: r.fulfill(status=200, body=FULL, headers={"content-type": "text/css"}))
                    pg = ctx.new_page()
                    try:
                        pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(2500)
                        pg.add_style_tag(content=FREEZE); pg.wait_for_timeout(300)
                        f = OUT / f"d-{th}-{w}-{path.strip('/').replace('/', '_') or 'home'}-{mode}.png"
                        pg.screenshot(path=str(f), full_page=True); shots.append(f)
                    except Exception as e: res["_bad"].append(f"{th} {w} {path} {mode} error {str(e)[:120]}")
                    ctx.close()
                if len(shots) == 2:
                    a, c = Image.open(shots[0]).convert("RGB"), Image.open(shots[1]).convert("RGB")
                    key = f"{th} {w} {path}"
                    if a.size != c.size:
                        res[key] = {"size": [a.size, c.size]}; res["_bad"].append(key + f" height differs {a.size[1]} vs {c.size[1]}")
                        continue
                    d = ImageChops.difference(a, c); bbox = d.getbbox()
                    n = sum(1 for px in d.getdata() if max(px) > 24) if bbox else 0
                    res[key] = {"diff_px": n, "bbox": bbox}
                    if n > 40: res["_bad"].append(f"{key}: {n} pixels differ in {bbox}"); d.point(lambda v: 255 if v > 24 else 0).save(OUT / f"diff-{th}-{w}-{path.strip('/').replace('/', '_')}.png")
                    else:
                        for f in shots: f.unlink()
    b.close()
(OUT / "part2.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
print("BAD", len(res["_bad"]))
