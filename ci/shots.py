import json, sys, time, os
from playwright.sync_api import sync_playwright
BASE, OUT, PART = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
T = {"fajr": "2026-12-30T05:50:00+04:00", "noon": "2026-12-30T12:40:00+04:00", "asr": "2026-12-30T16:00:00+04:00",
     "magh": "2026-12-30T17:30:00+04:00", "isha": "2026-12-30T18:50:00+04:00", "night": "2026-12-30T22:30:00+04:00"}
def clock(at):
    return """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();""" % json.dumps(at)
def ls(theme, extra=None):
    d = {"sakina:theme": json.dumps(theme), "sakina:themeMode": json.dumps("manual")}
    d.update(extra or {})
    return "try{" + "".join("localStorage.setItem(%s,%s);" % (json.dumps(k), json.dumps(v)) for k, v in d.items()) + "}catch(e){}"
log = open(os.path.join(OUT, "report-%s.txt" % PART.replace(":", "-").replace("/", "-").replace(",", "-")), "w")
def say(*a):
    s = " ".join(str(x) for x in a); print(s); log.write(s + "\n"); log.flush()
name, _, rest = PART.partition(":")
eng, _, arg = rest.partition(":")
eng = eng or "chromium"
with sync_playwright() as p:
    br = getattr(p, eng).launch()
    def page(vw, vh, theme, at, reduce=False, path="/", extra=None, scale=2):
        ctx = br.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=scale, timezone_id="Asia/Dubai",
                             locale="ar-EG", reduced_motion="reduce" if reduce else "no-preference", is_mobile=(vw < 700 and eng == "chromium"), has_touch=vw < 700)
        ctx.add_init_script(clock(T[at])); ctx.add_init_script(ls(theme, extra))
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(3500)
        return ctx, pg, errs
    if name == "strip":
        for vw, vh in [(390, 844), (1280, 860)]:
            for theme in ["light", "dark"]:
                for at in T:
                    ctx, pg, errs = page(vw, vh, theme, at)
                    try:
                        n = pg.eval_on_selector_all("#hubPrayers .lp-ic", "e=>e.length")
                        an = pg.evaluate("""()=>[...document.querySelectorAll('#hubPrayers .lp-ic [class^=ic-]')].map(e=>e.getAttribute('class')+':'+getComputedStyle(e).animationName).join(' ')""")
                        nx = pg.evaluate("()=>{var e=document.querySelector('#hubPrayers .hp.next');return e?e.dataset.p:'-'}")
                        say(eng, vw, theme, at, "icons", n, "next", nx, "anim", an, "errors", errs[:3])
                        pg.locator("#sceneCards").screenshot(path=f"{OUT}/strip-{eng}-{vw}-{theme}-{at}.png")
                        if at in ("noon", "isha"): pg.screenshot(path=f"{OUT}/view-{eng}-{vw}-{theme}-{at}.png")
                    except Exception as e:
                        say("FAIL", vw, theme, at, e)
                    ctx.close()
    elif name == "frames":
        for at in ["noon", "isha", "fajr"]:
            ctx, pg, errs = page(390, 844, "dark", at, scale=3)
            for i, w in enumerate([0, 1200, 2400, 5000]):
                pg.wait_for_timeout(w if i == 0 else w - [0, 1200, 2400, 5000][i - 1])
                pg.locator("#hubPrayers").screenshot(path=f"{OUT}/frame-{at}-{i}.png")
            for k in ["Dhuhr", "Maghrib", "Isha"]:
                pg.locator(f'#hubPrayers .hp[data-p="{k}"]').click(); pg.wait_for_timeout(700)
                on = pg.evaluate("()=>{var t=document.querySelector('.hp-tip');return t?t.className+' | '+t.textContent:'none'}")
                say("tip", at, k, on)
                pg.locator("#sceneCards").screenshot(path=f"{OUT}/tip-{at}-{k}.png")
                pg.mouse.click(5, 5); pg.wait_for_timeout(400)
            say("errors", at, errs[:5]); ctx.close()
    elif name == "reduce":
        for red, extra in [(True, None), (False, {"sakina:reduceMotion": "true"})]:
            ctx, pg, errs = page(390, 844, "dark", "noon", reduce=red, extra=extra)
            an = pg.evaluate("""()=>[...document.querySelectorAll('#hubPrayers .lp-ic [class^=ic-]')].map(e=>getComputedStyle(e).animationName).join(' ')""")
            say("reduced", red, extra, "anim", an); ctx.close()
    elif name == "pages":
        for path in arg.split(","):
            for vw, vh in [(390, 844), (1280, 860)]:
                for theme in ["light", "dark"]:
                    ctx, pg, errs = page(vw, vh, theme, "asr", path="/" + path.strip("/") + "/" if path != "home" else "/")
                    pg.screenshot(path=f"{OUT}/page-{path.replace('/', '_')}-{eng}-{vw}-{theme}.png", full_page=True)
                    say("page", path, vw, theme, "errors", errs[:3]); ctx.close()
    elif name == "card":
        import base64
        tz = json.load(open("/tmp/site/scripts/data/quran-text-uthmani.json"))
        def ay(su, n): return [a for a in tz["surahs"][su - 1]["ayahs"] if a["n"] == n][0]["text"]
        cases = [("short", 112, 1, "الإخلاص"), ("mid", 30, 22, "الروم"), ("long", 2, 255, "البقرة")]
        looks = (arg or "tree,garden,dawn,night,dusk,emerald,dawnlight,minimal,mushaf").split(",")
        AR = "٠١٢٣٤٥٦٧٨٩"
        ard = lambda x: "".join(AR[int(c)] for c in str(x))
        for lk in looks:
            for sz in ["square", "post", "story"]:
                ctx, pg, errs = page(390, 844, "dark", "noon", extra={"sakinaVerseCard2": json.dumps({"look": lk, "size": sz})}, scale=1)
                pg.add_script_tag(url="/verse-card.js")
                pg.wait_for_function("()=>!!window.sakinaVerseCard")
                pg.evaluate("""()=>new Promise(r=>{var l=document.createElement('link');l.rel='stylesheet';l.href='/fonts.css';l.onload=r;document.head.appendChild(l)})""")
                for key, su, n, nm in cases:
                    if sz != "post" and key == "mid": pass
                    t = ay(su, n)
                    pg.evaluate("""async(t)=>{await document.fonts.load('500 48px "Scheherazade New"',t);await document.fonts.load('700 40px "Aref Ruqaa"','سورة البقرة');await document.fonts.load('700 40px "Amiri"','بسم');await document.fonts.load('40px "Amiri"','بسم');}""", t)
                    data = pg.evaluate("""(c)=>window.sakinaVerseCard.draw(c).toDataURL('image/png')""", {"kind": "ayah", "lang": "ar", "surah": su, "ayah": n, "title": "سورة " + nm, "text": t, "num": n, "ref": nm + " · الآية " + ard(n), "quran": True})
                    open(f"{OUT}/card-{lk}-{sz}-{key}.png", "wb").write(base64.b64decode(data.split(",")[1]))
                if sz == "post":
                    data = pg.evaluate("""(c)=>window.sakinaVerseCard.draw(c).toDataURL('image/png')""", {"kind": "ayah", "lang": "en", "surah": 30, "ayah": 22, "title": "Ar-Rum", "text": ay(30, 22), "num": 22, "ref": "Ar-Rum 30:22", "quran": True, "note": "And of His signs is the creation of the heavens and the earth, and the difference of your languages and colours. Lo! herein indeed are portents for men of knowledge."})
                    open(f"{OUT}/card-{lk}-{sz}-en.png", "wb").write(base64.b64decode(data.split(",")[1]))
                fl = pg.evaluate("""()=>['500 48px "Scheherazade New"','700 40px "Aref Ruqaa"'].map(f=>f+':'+document.fonts.check(f,'بسم')).join(' ')""")
                say("card", lk, sz, fl, "errors", [e for e in errs if "supabase" not in e][:3]); ctx.close()
    elif name == "sheet":
        for theme in ["light", "dark"]:
            ctx, pg, errs = page(390, 844, theme, "noon", scale=2)
            pg.add_script_tag(url="/verse-card.js"); pg.wait_for_function("()=>!!window.sakinaVerseCard")
            pg.evaluate("""()=>window.sakinaVerseCard.open({kind:'ayah',lang:'ar',surah:30,ayah:22,title:'سورة الروم',text:'وَمِنْ ءَايَٰتِهِۦ خَلْقُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضِ',num:22,ref:'الروم · الآية ٢٢',quran:true})""")
            pg.wait_for_timeout(4000)
            pg.screenshot(path=f"{OUT}/sheet-{theme}.png")
            n = pg.evaluate("()=>document.querySelectorAll('[data-look]').length")
            pg.locator('[data-look="garden"]').first.click(); pg.wait_for_timeout(2500)
            pg.screenshot(path=f"{OUT}/sheet-{theme}-garden.png")
            say("sheet", theme, "looks", n, "errors", [e for e in errs if "supabase" not in e][:3]); ctx.close()
    elif name == "contrast":
        from PIL import Image
        import io, statistics
        HIDE = "*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}"
        JS = """()=>{const out=[];const vh=innerHeight*3;document.querySelectorAll('body *').forEach(el=>{if(el.closest('svg,canvas,.sr-only,[hidden],[aria-hidden=true] svg'))return;let t='';el.childNodes.forEach(n=>{if(n.nodeType===3)t+=n.textContent});t=t.trim();if(!t)return;const cs=getComputedStyle(el);if(cs.visibility!=='visible'||+cs.opacity===0)return;const r=el.getBoundingClientRect();if(r.width<4||r.height<4||r.bottom<0||r.top>vh)return;out.push({t:t.slice(0,40),c:cs.color,fs:parseFloat(cs.fontSize),fw:+cs.fontWeight||400,x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height,cls:(el.className&&el.className.baseVal===undefined?el.className:'')+'',tag:el.tagName})});return out}"""
        def lum(rgb):
            def ch(v):
                v = v / 255
                return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
            return .2126 * ch(rgb[0]) + .7152 * ch(rgb[1]) + .0722 * ch(rgb[2])
        def parse(c):
            import re
            m = re.findall(r"[\d.]+", c); v = [float(x) for x in m]
            return v[:3], (v[3] if len(v) > 3 else 1)
        paths = arg.split(",")
        for path in paths:
            for vw, vh, theme, at in [(390, 844, "light", "noon"), (390, 844, "light", "magh"), (390, 844, "dark", "night"), (390, 844, "dark", "fajr"), (1280, 860, "light", "asr"), (1280, 860, "dark", "night")]:
                url = "/" if path == "home" else "/" + path.strip("/") + "/"
                ctx, pg, errs = page(vw, vh, theme, at, path=url, scale=1)
                try:
                    pg.evaluate("""async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}scrollTo(0,0);await new Promise(r=>setTimeout(r,800))}""")
                    items = pg.evaluate(JS)
                    full = pg.screenshot(full_page=True)
                    pg.add_style_tag(content=HIDE); pg.wait_for_timeout(300)
                    bare = Image.open(io.BytesIO(pg.screenshot(full_page=True))).convert("RGB")
                    tag = f"{path.replace('/','_')}-{vw}-{theme}-{at}"
                    open(f"{OUT}/c-{tag}.png", "wb").write(full)
                    bad = []
                    for it in items:
                        fg, a = parse(it["c"])
                        if a < .2: continue
                        x0, y0 = int(max(0, it["x"])), int(max(0, it["y"])); x1, y1 = int(min(bare.width - 1, it["x"] + it["w"])), int(min(bare.height - 1, it["y"] + it["h"]))
                        if x1 - x0 < 3 or y1 - y0 < 3: continue
                        if it["fs"] < 9 or it["h"] > it["fs"] * 6: continue
                        cw, chh = x1 - x0, y1 - y0; k = max(1, int(((cw * chh) / 1200) ** .5))
                        crop = bare.crop((x0, y0, x1, y1)).resize((max(1, cw // k), max(1, chh // k)))
                        px = list(crop.getdata()); lv = sorted(lum(q) for q in px)
                        lf = lum(fg)
                        worst = min(((max(lf, b) + .05) / (min(lf, b) + .05)) for b in (lv[int(len(lv) * .1)], lv[int(len(lv) * .9)]))
                        large = it["fs"] >= 24 or (it["fs"] >= 18.66 and it["fw"] >= 700)
                        need = 3 if large else 4.5
                        if worst < need:
                            bad.append((round(worst, 2), it["t"], it["c"], it["fs"], it["tag"], it["cls"][:40], int(it["y"])))
                    bad.sort()
                    say("contrast", tag, "texts", len(items), "below", len(bad))
                    for b in bad[:25]: say("   ", b)
                except Exception as e:
                    say("FAIL", path, vw, theme, at, e)
                ctx.close()
    elif name == "cards":
        for vw, vh in [(390, 844), (1280, 860)]:
            for theme in ["light", "dark"]:
                ctx, pg, errs = page(vw, vh, theme, "asr", scale=2)
                pg.evaluate("""async()=>{for(let y=0;y<document.body.scrollHeight;y+=300){scrollTo(0,y);await new Promise(r=>setTimeout(r,150))}}""")
                pg.wait_for_timeout(1200)
                for sel in [".discover-tools", ".why-grid", ".ramadan-home", ".qdays-card"]:
                    loc = pg.locator(sel).first
                    try:
                        if loc.count() and loc.is_visible():
                            loc.scroll_into_view_if_needed(); pg.wait_for_timeout(700)
                            loc.screenshot(path=f"{OUT}/card-{sel.strip('.')}-{vw}-{theme}.png")
                    except Exception as e: say("skip", sel, e)
                say("cards", vw, theme, [e for e in errs if "supabase" not in e][:2]); ctx.close()
    br.close()
log.close()
