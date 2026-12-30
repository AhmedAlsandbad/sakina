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
    br.close()
log.close()
