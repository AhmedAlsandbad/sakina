"""The site's own pages inside the preview, with the scenery behind them: phone and desktop, Paper and Night, several hours."""
import sys, os, json, io; from PIL import Image; from playwright.sync_api import sync_playwright
B, O, PART = sys.argv[1:4]; log = []
def page(b, w, h, theme, t, scale=1.5):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=w < 900, is_mobile=w < 900, locale="ar", timezone_id="Asia/Dubai"); c.add_init_script("try{localStorage.setItem('sakina:tipsSeen','1')}catch(e){}"); p = c.new_page(); p.on("pageerror", lambda e: log.append("ERR " + str(e)[:260])); p.q = f"?t={t}&theme={theme}"; return c, p
INIT = "try{localStorage.setItem('sakina:wird',JSON.stringify({kind:'juz1',startPage:1,weekStart:'2026-12-26',counter:{},done:{'2026-12-26':1,'2026-12-27':1,'2026-12-28':1}}))}catch(e){}"
def go(p, n, h="", wait=3200): p.goto(f"{B}/preview/site/{n}.html{p.q}{h}"); p.wait_for_timeout(wait)
def full(p, n):
    """the page as it is seen: one screen at a time, joined"""
    vw, vh = p.evaluate("[innerWidth,innerHeight]"); H = p.evaluate("document.documentElement.scrollHeight"); y = 0; parts = []
    while y < min(H, 5200):
        p.evaluate(f"scrollTo({{top:{y},behavior:'instant'}})"); p.wait_for_timeout(420 if y else 900); ry = p.evaluate("scrollY"); im = Image.open(io.BytesIO(p.screenshot(type="png"))); k = im.size[0] / vw
        if y == 0: p.add_style_tag(content="header.top,#dock,.dock,.tabs-bottom{visibility:hidden!important}"); parts.append(im)
        else: parts.append(im.crop((0, round((y - ry) * k), im.size[0], im.size[1])))
        y += vh; H = p.evaluate("document.documentElement.scrollHeight")
    out = Image.new("RGB", (parts[0].size[0], sum(q.size[1] for q in parts))); yy = 0
    for q in parts: out.paste(q, (0, yy)); yy += q.size[1]
    out.save(f"{O}/live-{n}.jpg", quality=80)
    r = p.evaluate("[document.documentElement.scrollWidth,innerWidth]"); r[0] > r[1] + 1 and log.append(f"overflow {n} {r}")
    log.append(n + " " + p.evaluate("""(()=>{const t=document.querySelector('.wtop'),r=t.getBoundingClientRect();return JSON.stringify([r.top+scrollY,r.height,t.innerHTML.length,t.className,document.documentElement.className.slice(0,80),getComputedStyle(document.querySelector('main')).backgroundColor])})()"""))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    if PART in ("light", "dark"):
        c, p = page(b, 440, 763, PART, 570 if PART == "light" else 1230)
        for n, h in [("home", ""), ("home", "#prayer"), ("reciters", ""), ("ramadan", ""), ("khatma", ""), ("quiz", "")]:
            if n == "khatma": p.evaluate(INIT)
            go(p, n, h); full(p, f"{'prayer' if h else n}-{PART}")
        c.close()
    if PART == "desk":
        for th, t in [("light", 570), ("dark", 1230)]:
            c, p = page(b, 1440, 900, th, t, 1)
            for n, h in [("home", ""), ("reciters", ""), ("khatma", "")]: go(p, n, h); full(p, f"d-{n}-{th}")
            c.close()
    if PART == "hours":
        for t, n in [(330, "fajr"), (430, "rise"), (745, "noon"), (930, "asr"), (1064, "magh"), (1100, "dusk")]:
            c, p = page(b, 440, 763, "dark" if t < 423 or t >= 1061 else "light", t, 1); go(p, "home"); full(p, "h-" + n); c.close()
    b.close()
json.dump(sorted(set(log)), open(f"{O}/log-live-{PART}.json", "w"), ensure_ascii=False, indent=1)
