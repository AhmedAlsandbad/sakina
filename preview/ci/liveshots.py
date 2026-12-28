"""The site's own pages inside the preview, with the scenery behind them: phone and desktop, Paper and Night, several hours."""
import sys, os, json; from playwright.sync_api import sync_playwright
B, O, PART = sys.argv[1:4]; log = []
def page(b, w, h, theme, t, scale=1.5):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=w < 900, is_mobile=w < 900, locale="ar", timezone_id="Asia/Dubai"); p = c.new_page(); p.on("pageerror", lambda e: log.append("ERR " + str(e)[:260])); p.q = f"?t={t}&theme={theme}"; return c, p
def go(p, n, h="", wait=3200): p.goto(f"{B}/preview/site/{n}.html{p.q}{h}"); p.wait_for_timeout(wait)
def full(p, n):
    H = p.evaluate("document.documentElement.scrollHeight"); y = 0
    while y < H: p.evaluate(f"scrollTo(0,{y})"); p.wait_for_timeout(180); y += 700
    p.evaluate("scrollTo(0,0);document.querySelectorAll('#dock,.dock,.tabs-bottom').forEach(e=>e.style.visibility='hidden')"); p.wait_for_timeout(500); p.screenshot(path=f"{O}/live-{n}.jpg", type="jpeg", quality=80, full_page=True)
    r = p.evaluate("[document.documentElement.scrollWidth,innerWidth]"); r[0] > r[1] + 1 and log.append(f"overflow {n} {r}")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    if PART in ("light", "dark"):
        c, p = page(b, 440, 763, PART, 570 if PART == "light" else 1230)
        for n, h in [("home", ""), ("home", "#prayer"), ("reciters", ""), ("ramadan", ""), ("khatma", ""), ("quiz", "")]: go(p, n, h); full(p, f"{'prayer' if h else n}-{PART}")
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
