#!/usr/bin/env python3
"""Release QA (Dec 2026, final production pass). Real checks in real engines, report only:
screenshots across widths, themes and prayer-time states; console errors; horizontal
overflow; layout shift; 200% text; offline; Firefox/WebKit; static internal-link crawl.
Usage: python scripts/release_qa.py --base http://127.0.0.1:8000 --out qa-out [--quick]"""
import argparse, asyncio, json, os, re, pathlib, html
from urllib.parse import urlparse
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WIDTHS = [(320, 640), (360, 720), (375, 667), (390, 685), (430, 800), (768, 1024), (1024, 768), (1366, 768), (1440, 900), (1920, 1080)]
PAGES = ["/", "/#quran", "/radio/", "/adhkar/", "/adhkar/morning/", "/prayer-times/", "/prayer-times/cairo/", "/ruqyah/",
         "/surahs/al-kahf/", "/reciters/", "/mushaf/", "/ramadan/", "/tasbih/", "/weekly-wird/", "/en/", "/en/quran/"]
STATES = [("2026-12-26T03:30:00+04:00", "last-third"), ("2026-12-26T05:30:00+04:00", "fajr"), ("2026-12-26T07:05:00+04:00", "after-shurooq"),
          ("2026-12-26T12:30:00+04:00", "noon"), ("2026-12-26T15:40:00+04:00", "asr"), ("2026-12-26T17:45:00+04:00", "maghrib"),
          ("2026-12-26T21:00:00+04:00", "after-isha"), ("2026-12-25T10:00:00+04:00", "friday"), ("2027-02-12T21:00:00+04:00", "ramadan")]

def init_js(at=None, theme=None, returning=False, big=False):
    s = []
    if at:
        s.append("""(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();""" % json.dumps(at))
    s.append("try{localStorage.setItem('sakina:tipsSeen','true');")
    if theme:
        s.append("localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify(%s));" % json.dumps(theme))
    if returning:
        s.append("""var d=new Date(),k=function(n){var x=new Date(d);x.setDate(x.getDate()-n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
localStorage.setItem('sakina:lastRead',JSON.stringify({s:17,a:105,t:Date.now()}));localStorage.setItem('sakina:mushafPage','293');
localStorage.setItem('sakina:qdays',JSON.stringify([k(0),k(1),k(2)]));localStorage.setItem('sakina:lastStation','1');""")
    s.append("}catch(e){}")
    if big:
        s.append("document.addEventListener('DOMContentLoaded',function(){document.documentElement.style.fontSize='200%'});")
    return "".join(s)

PROBE = """() => {
  const w = innerWidth, out = [];
  const se = document.scrollingElement;
  if (se.scrollWidth > w + 1) {
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      const cs = getComputedStyle(el); if (cs.position === 'fixed' && cs.visibility === 'hidden') continue;
      if (r.right > w + 2 || r.left < -2) {
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) { const s = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(s.overflowX)) { clipped = true; break; } p = p.parentElement; }
        if (!clipped) out.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + [...el.classList].slice(0, 2).join('.')) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
      }
      if (out.length > 8) break;
    }
  }
  return { scrollW: se.scrollWidth, w, overflow: se.scrollWidth > w + 1, offenders: out, cls: window.__cls || 0 };
}"""
CLS_JS = "window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(e){}"

async def shoot(ctx_args, browser, base, path, file, init, wait=2500, full=False, offline=False):
    ctx = await browser.new_context(**ctx_args)
    await ctx.add_init_script(CLS_JS + init)
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:200]))
    page.on("console", lambda m: m.type == "error" and errs.append("console: " + m.text[:200]))
    page.on("requestfailed", lambda r: urlparse(r.url).hostname in ("127.0.0.1", "localhost") and errs.append("failed: " + r.url[-80:]))
    res = {"path": path, "file": file}
    try:
        await page.goto(base + path, wait_until="domcontentloaded", timeout=30000)
        if offline:
            # let the service worker install and take control, as on a second visit, then go offline
            await page.wait_for_timeout(4000); await page.goto(base + "/adhkar/", wait_until="load", timeout=30000)
            await page.wait_for_timeout(2500); await page.reload(wait_until="load"); await page.wait_for_timeout(1500)
            await ctx.set_offline(True)
            await page.goto(base + "/adhkar/", wait_until="domcontentloaded", timeout=15000)
            res["offline_title"] = await page.title()
        await page.wait_for_timeout(wait)
        res.update(await page.evaluate(PROBE))
        await page.screenshot(path=file, full_page=full)
    except Exception as e:
        res["error"] = str(e)[:300]
    res["errors"] = errs[:10]
    await ctx.close()
    return res

def crawl_links():
    """Every internal href/src in every built page must resolve to a file in the repo."""
    bad = {}
    files = [p for p in ROOT.rglob("*.html") if ".git" not in p.parts and "node_modules" not in p.parts and not p.name.startswith(("frame", "grid", "p."))]
    for f in files:
        t = f.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'(?:href|src)="(/[^"#?]*)', t):
            u = html.unescape(m.group(1))
            if u.startswith("//"): continue
            tgt = ROOT / u.lstrip("/")
            ok = tgt.exists() or (tgt / "index.html").exists() or (ROOT / (u.lstrip("/") + ".html")).exists()
            if not ok: bad.setdefault(u, []).append(str(f.relative_to(ROOT)))
    return {"pages": len(files), "broken": {k: v[:3] for k, v in list(bad.items())[:60]}, "broken_count": len(bad)}


async def player_checks(browser, base, out):
    """Full player (surah and radio) screenshots, data kept after reload, one voice across tabs."""
    res = {"shots": [], "persist": None, "one_voice": None}
    for th in ("dark", "light"):
        for (w, h) in ((390, 685), (1440, 900)):
            for kind in ("surah", "radio"):
                ctx = await browser.new_context(viewport={"width": w, "height": h}, is_mobile=w < 700, has_touch=w < 700)
                await ctx.add_init_script(init_js(None, th, returning=True))
                page = await ctx.new_page(); errs = []
                page.on("pageerror", lambda e: errs.append(str(e)[:200]))
                f = str(out / "shots" / f"player-{kind}-{th}-{w}.png")
                try:
                    await page.goto(base + ("/#quran" if kind == "surah" else "/"), wait_until="domcontentloaded", timeout=30000)
                    await page.wait_for_timeout(3500)
                    if kind == "surah":
                        await page.evaluate("() => { const b = document.querySelector('[data-play-rec]'); b && b.click(); }")
                    else:
                        await page.evaluate("() => { const b = document.getElementById('heroBtn'); b && b.click(); }")
                    await page.wait_for_timeout(2500)
                    await page.evaluate("() => { const b = document.getElementById('capOpen'); b && b.click(); }")
                    await page.wait_for_timeout(1200)
                    probe = await page.evaluate("""() => { const s = document.getElementById('sheet'), t = document.getElementById('shTitle');
                      const r = el => el ? el.getBoundingClientRect() : null, a = document.querySelector('#sheet .sk-arch, #sheet .sheet-art');
                      return { open: !!(s && !s.hidden), title: t && t.textContent, titleClipped: !!(t && t.scrollWidth > t.clientWidth + 1),
                        artH: a ? Math.round(r(a).height) : 0, vh: innerHeight, play: (() => { const p = document.getElementById('shPlay'); return p ? Math.round(r(p).width) : 0; })(),
                        overflowX: document.documentElement.scrollWidth > innerWidth + 1 }; }""")
                    await page.screenshot(path=f)
                    res["shots"].append({"kind": kind, "theme": th, "w": w, **probe, "errors": errs[:5]})
                except Exception as e:
                    res["shots"].append({"kind": kind, "theme": th, "w": w, "error": str(e)[:200]})
                await ctx.close()
    # the home sky's height at first paint and once the scene has settled (layout shift source)
    res["scene"] = []
    for (w, h) in ((390, 685), (412, 823)):
        ctx = await browser.new_context(viewport={"width": w, "height": h}, is_mobile=True, has_touch=True)
        await ctx.add_init_script(init_js("2026-12-26T21:00:00+04:00", "dark", returning=True) + """
          window.__sceneH=[];document.addEventListener('DOMContentLoaded',()=>{const m=()=>{const s=document.getElementById('hubScene');if(s){const r=s.getBoundingClientRect();window.__sceneH.push([Math.round(performance.now()),Math.round(r.top),Math.round(r.height),s.className]);}};m();requestAnimationFrame(m);setTimeout(m,300);setTimeout(m,1200);setTimeout(m,2500);setTimeout(m,4500);});""")
        page = await ctx.new_page()
        try:
            await page.goto(base + "/", wait_until="domcontentloaded"); await page.wait_for_timeout(5000)
            res["scene"].append({"w": w, "h": h, "track": await page.evaluate("() => window.__sceneH")})
        except Exception as e:
            res["scene"].append({"w": w, "error": str(e)[:200]})
        await ctx.close()
    # settings and favourites survive a reload
    ctx = await browser.new_context(viewport={"width": 390, "height": 685})
    page = await ctx.new_page()
    try:
        await page.goto(base + "/", wait_until="domcontentloaded"); await page.wait_for_timeout(1500)
        await page.evaluate("() => { localStorage.setItem('sakina:favs', JSON.stringify(['st:cairo'])); localStorage.setItem('sakina:themeMode', JSON.stringify('manual')); localStorage.setItem('sakina:theme', JSON.stringify('light')); }")
        await page.reload(wait_until="domcontentloaded"); await page.wait_for_timeout(2000)
        res["persist"] = await page.evaluate("() => ({ favs: localStorage.getItem('sakina:favs'), theme: document.documentElement.dataset.theme, sw: !!navigator.serviceWorker && !!navigator.serviceWorker.controller })")
    except Exception as e:
        res["persist"] = {"error": str(e)[:200]}
    await ctx.close()
    # one voice: a second tab that starts playing pauses the first
    ctx = await browser.new_context(viewport={"width": 390, "height": 685})
    try:
        p1 = await ctx.new_page(); p2 = await ctx.new_page()
        for p in (p1, p2):
            await p.goto(base + "/#quran", wait_until="domcontentloaded"); await p.wait_for_timeout(3500)
        await p1.evaluate("() => { const b = document.querySelector('[data-play-rec]'); b && b.click(); }")
        await p1.wait_for_timeout(6000)
        before = await p1.evaluate("() => !document.getElementById('audio').paused")
        await p2.evaluate("() => { const b = document.querySelectorAll('[data-play-rec]')[1]; b && b.click(); }")
        await p2.wait_for_timeout(6000)
        res["one_voice"] = {"tab1_playing_before": before, "tab2_playing": await p2.evaluate("() => !document.getElementById('audio').paused"),
                            "tab1_playing_after": await p1.evaluate("() => !document.getElementById('audio').paused")}
    except Exception as e:
        res["one_voice"] = {"error": str(e)[:200]}
    await ctx.close()
    return res

async def ttfa(browser, base):
    """Tap to first sound for every station and a few reciters, on a throttled 4G-like link."""
    out = {"stations": [], "reciters": [], "profile": "latency 150 ms, 1.6 Mbps down"}
    async def run(path, selector, bucket, limit):
        ctx = await browser.new_context(viewport={"width": 390, "height": 685}, is_mobile=True, has_touch=True)
        await ctx.add_init_script(init_js(None, "dark", returning=True))
        page = await ctx.new_page()
        cdp = await ctx.new_cdp_session(page)
        await cdp.send("Network.enable")
        await cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200000, "uploadThroughput": 94000})
        try:
            await page.goto(base + path, wait_until="domcontentloaded", timeout=60000); await page.wait_for_timeout(6000)
            n = await page.evaluate(f"() => document.querySelectorAll({json.dumps(selector)}).length")
            for i in range(min(n, limit)):
                r = await page.evaluate(f"""(i) => new Promise(res => {{
                  const a = document.getElementById('audio'), b = document.querySelectorAll({json.dumps(selector)})[i];
                  if (!a || !b) return res({{error: 'missing'}});
                  const label = b.getAttribute('aria-label') || b.textContent.trim().slice(0, 60);
                  let busyAt = null; const t0 = performance.now();
                  const busy = () => {{ const s = document.getElementById('capBtn') || document.getElementById('shPlay');
                    if (busyAt === null && s && /load|wait|busy/.test(s.className + ' ' + (s.getAttribute('aria-label') || ''))) busyAt = performance.now() - t0; }};
                  const mo = new MutationObserver(busy); mo.observe(document.body, {{subtree: true, attributes: true, attributeFilter: ['class', 'aria-label', 'aria-busy']}});
                  const done = ok => {{ mo.disconnect(); clearTimeout(to); a.removeEventListener('playing', on); res({{label, ok, ms: Math.round(performance.now() - t0), feedback_ms: busyAt === null ? null : Math.round(busyAt), src: (a.currentSrc || '').split('/')[2] || ''}}); }};
                  const on = () => done(true); a.addEventListener('playing', on);
                  const to = setTimeout(() => done(false), 20000);
                  b.click();
                }})""", i)
                bucket.append(r)
                await page.evaluate("() => { const a = document.getElementById('audio'); a && a.pause(); }"); await page.wait_for_timeout(800)
        except Exception as e:
            bucket.append({"error": str(e)[:200]})
        await ctx.close()
    await run("/", "button.st[data-st]", out["stations"], 12)
    await run("/#quran", "[data-play-rec]", out["reciters"], 4)
    return out

async def prayer_share_check(browser, base):
    """Audit 182/183: a day after the page was built, with the times service unreachable, sharing must not
    send the stale times, and a cancelled share must not count as a share."""
    ctx = await browser.new_context(viewport={"width": 390, "height": 685})
    await ctx.add_init_script(init_js("2027-01-03T10:00:00+04:00", "light") + """
      window.__shared = []; window.__events = [];
      navigator.share = d => { window.__shared.push(d.text || ''); return Promise.reject(Object.assign(new Error('x'), {name: 'AbortError'})); };
      window.sakinaTrack = (n, p) => window.__events.push(n);""")
    page = await ctx.new_page()
    await page.route("**/api.aladhan.com/**", lambda r: r.abort())
    try:
        await page.goto(base + "/prayer-times/dubai/", wait_until="domcontentloaded"); await page.wait_for_timeout(3500)
        await page.evaluate("() => { const b = document.getElementById('shareTimes'); b && b.click(); }"); await page.wait_for_timeout(800)
        r = await page.evaluate("() => ({ shared: window.__shared, events: window.__events, status: (document.querySelector('#prayerStatus, .prayer-status') || {}).textContent || '' })")
        r["stale_times_sent"] = any(":" in t and any(d in t for d in "٠١٢٣٤٥٦٧٨٩0123456789") for t in r["shared"])
        r["counted_as_share"] = "share_resolved" in r["events"] or "prayer_share" in r["events"]
    except Exception as e:
        r = {"error": str(e)[:200]}
    await ctx.close()
    return r

async def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--base", default="http://127.0.0.1:8000"); ap.add_argument("--out", default="qa-out"); ap.add_argument("--quick", action="store_true")
    a = ap.parse_args(); out = pathlib.Path(a.out); (out / "shots").mkdir(parents=True, exist_ok=True)
    report = {"widths": [], "states": [], "engines": [], "zoom": [], "offline": [], "landscape": []}
    report["links"] = crawl_links()
    async with async_playwright() as p:
        cr = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        report["player"] = await player_checks(cr, a.base, out)
        report["ttfa"] = await ttfa(cr, a.base)
        report["prayer_share"] = await prayer_share_check(cr, a.base)
        widths = WIDTHS if not a.quick else [(390, 685), (1440, 900)]
        pages = PAGES if not a.quick else ["/", "/#quran"]
        for (w, h) in widths:
            for th in ("dark", "light"):
                for pg in pages:
                    name = f"w{w}-{th}-{re.sub(r'[^a-z0-9]+', '_', pg).strip('_') or 'home'}.png"
                    r = await shoot({"viewport": {"width": w, "height": h}, "device_scale_factor": 1, "is_mobile": w < 760, "has_touch": w < 1024, "locale": "ar"},
                                    cr, a.base, pg, str(out / "shots" / name), init_js("2026-12-26T21:00:00+04:00" if th == "dark" else "2026-12-26T10:00:00+04:00", th, returning=True))
                    r.update(w=w, theme=th); report["widths"].append(r)
        for (w, h) in ((390, 685), (1440, 900)):
            for th in ("dark", "light"):
                for at, label in STATES:
                    name = f"state-{w}-{th}-{label}.png"
                    r = await shoot({"viewport": {"width": w, "height": h}, "is_mobile": w < 760, "has_touch": w < 760}, cr, a.base, "/", str(out / "shots" / name), init_js(at, th, returning=True), wait=3500)
                    r.update(w=w, theme=th, state=label); report["states"].append(r)
        for pg in ("/", "/surahs/al-kahf/", "/radio/"):
            r = await shoot({"viewport": {"width": 844, "height": 390}, "is_mobile": True, "has_touch": True}, cr, a.base, pg, str(out / "shots" / f"landscape-{re.sub(r'[^a-z0-9]+','_',pg).strip('_') or 'home'}.png"), init_js(None, "dark"))
            report["landscape"].append(r)
            r = await shoot({"viewport": {"width": 390, "height": 685}, "is_mobile": True}, cr, a.base, pg, str(out / "shots" / f"zoom200-{re.sub(r'[^a-z0-9]+','_',pg).strip('_') or 'home'}.png"), init_js(None, "light", big=True), full=True)
            report["zoom"].append(r)
        r = await shoot({"viewport": {"width": 390, "height": 685}, "is_mobile": True}, cr, a.base, "/", str(out / "shots" / "offline-adhkar.png"), init_js(None, "dark"), offline=True)
        report["offline"].append(r)
        await cr.close()
        for eng in ("firefox", "webkit"):
            try:
                b = await getattr(p, eng).launch()
                for pg in ("/", "/#quran", "/surahs/al-kahf/", "/radio/"):
                    r = await shoot({"viewport": {"width": 390, "height": 685}}, b, a.base, pg, str(out / "shots" / f"{eng}-{re.sub(r'[^a-z0-9]+','_',pg).strip('_') or 'home'}.png"), init_js(None, "dark", returning=True))
                    r.update(engine=eng); report["engines"].append(r)
                await b.close()
            except Exception as e:
                report["engines"].append({"engine": eng, "error": str(e)[:300]})
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    # summary
    allr = [r for k in ("widths", "states", "engines", "zoom", "offline", "landscape") for r in report[k]]
    s = {"shots": len(allr), "overflow": [f"{r.get('file','').split('/')[-1]}: {r.get('offenders')}" for r in allr if r.get("overflow")],
         "errors": sorted({e for r in allr for e in r.get("errors", [])})[:80], "cls_over_0.1": [f"{r['file'].split('/')[-1]} {r['cls']:.3f}" for r in allr if r.get("cls", 0) > 0.1],
         "failed_loads": [f"{r.get('path')} {r.get('error')}" for r in allr if r.get("error")], "broken_links": report["links"]["broken_count"],
         "player": [{k: v for k, v in r.items() if k != "errors"} for r in report.get("player", {}).get("shots", [])],
         "persist": report.get("player", {}).get("persist"), "scene": report.get("player", {}).get("scene"),
         "offline": [{k: r.get(k) for k in ("offline_title", "error")} for r in report.get("offline", [])], "one_voice": report.get("player", {}).get("one_voice"), "ttfa": report.get("ttfa"), "prayer_share": report.get("prayer_share")}
    (out / "summary.json").write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(s, ensure_ascii=False, indent=1)[:6000])
    # contact sheets
    try:
        from PIL import Image
        groups = {}
        for f in sorted((out / "shots").glob("*.png")):
            key = re.sub(r"-(dark|light).*", "", f.stem) if f.stem.startswith("w") else f.stem.split("-")[0] + "-" + (f.stem.split("-")[1] if f.stem.startswith("state") else "")
            groups.setdefault(key, []).append(f)
        (out / "sheets").mkdir(exist_ok=True)
        for k, fs in groups.items():
            ims = [Image.open(x) for x in fs][:36]; sc = 0.5 if ims[0].width < 800 else 0.25
            ims = [i.resize((int(i.width * sc), int(min(i.height, 1400) * sc))) for i in ims]
            cols = 6 if ims[0].width < 300 else 4; rows = (len(ims) + cols - 1) // cols
            W = max(i.width for i in ims); H = max(i.height for i in ims)
            sheet = Image.new("RGB", (cols * (W + 6), rows * (H + 6)), (40, 40, 40))
            for n, i in enumerate(ims): sheet.paste(i, ((n % cols) * (W + 6), (n // cols) * (H + 6)))
            sheet.save(out / "sheets" / f"{k}.jpg", quality=80)
    except Exception as e:
        print("sheets:", e)

asyncio.run(main())
