#!/usr/bin/env python3
"""Home scene check on the live code: each prayer-time state at 390px and 1440px, a frame strip
per state (0s, 1.5s, 3s) to prove the motion, and short videos of the sunrise, Maghrib and Isha
transitions. Clock mocked to Dubai (city times from Aladhan, as on the site)."""
import asyncio, json, pathlib, sys
from playwright.async_api import async_playwright
from PIL import Image

BASE = "http://127.0.0.1:8000"
OUT = pathlib.Path("scene-out"); (OUT / "shots").mkdir(parents=True, exist_ok=True); (OUT / "video").mkdir(exist_ok=True)
STATES_ALL = [("03:30", "last-third"), ("05:20", "pre-fajr"), ("05:46", "fajr"), ("07:06", "sunrise"), ("09:30", "mid-morning"),
          ("12:30", "noon"), ("15:30", "asr"), ("17:25", "before-maghrib"), ("17:43", "maghrib"), ("18:15", "after-maghrib"), ("21:00", "night")]
STATES = [x for x in STATES_ALL if x[1] in ("night","sunrise","noon","before-maghrib")] if __import__("os").environ.get("ENGINE")=="webkit" else STATES_ALL
DAY = "2026-12-26"

def init(at):
    return """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();
try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:city',JSON.stringify('dubai'));}catch(e){}""" % json.dumps(at)

PROBE = """() => { const s = document.getElementById('hubScene'); if (!s) return {};
  const q = sel => [...s.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; }).length;
  const anim = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && s.contains(a.effect.target)).length;
  return { sky: s.dataset.sky, cls: s.className, theme: document.documentElement.dataset.theme, running_animations: anim,
    sun: q('.sun'), moon: q('.moon'), stars: q('.stars circle,.stars path,.star'), birds_flying: q('.birds'), tree_bird: q('.ln-bird'),
    bird_state: (s.className.match(/tb-\\w+/) || [''])[0],
    bird_covered: (() => { const b = s.querySelector('.ln-bird'); if (!b) return null; const r = b.getBoundingClientRect();
      return [...s.querySelectorAll('.scene-acts .pill, .scene-title')].some(p => { const o = p.getBoundingClientRect(); return r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top; }); })(),
    sun_disc_opacity: (() => { const d = s.querySelector('.sun-disc'); return d ? +getComputedStyle(d).opacity : null; })(),
    paused: s.classList.contains('sc-paused') }; }"""

async def main():
    res = {"states": [], "videos": []}
    async with async_playwright() as p:
        b = await (p.webkit.launch() if __import__("os").environ.get("ENGINE")=="webkit" else p.chromium.launch())
        for w, h in (((375, 667), (390, 685), (430, 932), (1440, 900)) if __import__("os").environ.get("ENGINE")=="webkit" else ((390, 685), (1440, 900))):
            for hm, label in STATES:
                at = f"{DAY}T{hm}:00+04:00" if label != "last-third" else f"2026-12-27T{hm}:00+04:00"
                ctx = await b.new_context(viewport={"width": w, "height": h}, **({} if __import__("os").environ.get("ENGINE")=="webkit" else {"is_mobile": w < 700}), has_touch=w < 700, timezone_id="Asia/Dubai", locale="ar")
                await ctx.add_init_script(init(at)); page = await ctx.new_page(); errs = []
                page.on("pageerror", lambda e: errs.append(str(e)[:160]))
                try:
                    await page.goto(BASE + "/", wait_until="domcontentloaded", timeout=30000); await page.wait_for_timeout(5000)
                    frames = []
                    for i in range(3):
                        f = OUT / "shots" / f"{w}-{label}-{i}.png"; await page.screenshot(path=str(f)); frames.append(f)
                        if i < 2: await page.wait_for_timeout(1500)
                    probe = await page.evaluate(PROBE)
                    ims = [Image.open(f) for f in frames]; strip = Image.new("RGB", (sum(i.width for i in ims) + 16 * 2, ims[0].height), "white")
                    x = 0
                    for im in ims: strip.paste(im, (x, 0)); x += im.width + 16
                    strip.save(OUT / "shots" / f"strip-{w}-{label}.jpg", quality=80)
                    # motion: how many pixels changed between the first and last frame inside the scene
                    a, c = ims[0].convert("L"), ims[2].convert("L")
                    diff = sum(1 for p1, p2 in zip(a.getdata(), c.getdata()) if abs(p1 - p2) > 12)
                    res["states"].append({"w": w, "state": label, "at": at, **probe, "changed_px_3s": diff, "errors": errs[:3]})
                except Exception as e:
                    res["states"].append({"w": w, "state": label, "error": str(e)[:200]})
                await ctx.close()
        for start, label, secs in (() if __import__("os").environ.get("ENGINE")=="webkit" else (("07:01:30", "sunrise", 45), ("17:39:30", "maghrib", 50), ("18:59:30", "isha", 45))):
            ctx = await b.new_context(viewport={"width": 390, "height": 685}, is_mobile=True, has_touch=True, timezone_id="Asia/Dubai", locale="ar",
                                      record_video_dir=str(OUT / "video"), record_video_size={"width": 390, "height": 685})
            await ctx.add_init_script(init(f"{DAY}T{start}+04:00")); page = await ctx.new_page()
            try:
                await page.goto(BASE + "/", wait_until="domcontentloaded"); before = None
                await page.wait_for_timeout(4000); before = await page.evaluate(PROBE)
                await page.screenshot(path=str(OUT / "shots" / f"tr-{label}-before.png"))
                await page.wait_for_timeout(secs * 1000)
                after = await page.evaluate(PROBE)
                await page.screenshot(path=str(OUT / "shots" / f"tr-{label}-after.png"))
                res["videos"].append({"transition": label, "start": start, "before": before, "after": after})
            except Exception as e:
                res["videos"].append({"transition": label, "error": str(e)[:200]})
            vp = page.video; await ctx.close()
            try: (pathlib.Path(await vp.path())).rename(OUT / "video" / f"{label}.webm")
            except Exception: pass
        await b.close()
    (OUT / "scene.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(res, ensure_ascii=False, indent=1)[:8000])

asyncio.run(main())
