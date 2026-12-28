"""Every section at the phone's size and on a desktop, Paper and Night, several hours."""
import sys, os, json; from playwright.sync_api import sync_playwright
B, O = sys.argv[1], sys.argv[2]; os.makedirs(O, exist_ok=True)
SEL = set(filter(None, os.environ.get("ONLY", "").split(",")))
ROUTES = {"listen": "listen", "adhkar": "adhkar", "dhikr": "reader/m:5", "dhikrlong": "reader/m:0", "dhikre": "reader/e:9", "dhikrs": "reader/s:2", "dhikrp": "reader/p:1", "dua": "dua/distress", "dualong": "dua/qunut-witr", "ruqyah": "ruqyah", "tasbih": "tasbih", "mushaf170": "mushaf/170", "mushaf1": "mushaf/1", "mushaf604": "mushaf/604"}
log = []
def page(b, w, h, theme, t, touch=True, scale=2):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=touch, locale="ar", timezone_id="Asia/Dubai"); p = c.new_page()
    p.add_init_script("try{localStorage.setItem('sakinapv:mhelp','1')}catch(e){}")
    p.on("pageerror", lambda e: log.append("ERR " + str(e)[:300])); p.on("console", lambda m: m.type == "error" and log.append("con " + m.text[:200])); p.base = f"{B}/preview/index.html?t={t}&theme={theme}"; return c, p
def go(p, r, wait=1500):
    p.goto("about:blank"); p.goto(p.base + "#" + r); p.wait_for_function("document.documentElement.classList.contains('ready')", timeout=15000); p.evaluate("document.fonts.ready"); p.wait_for_timeout(wait)
    if r.startswith("mushaf"):
        try: p.wait_for_selector('.leaf2[aria-hidden="false"] img.in', timeout=20000)
        except Exception as e: log.append("no page " + r)
        p.wait_for_timeout(400)
def shot(p, n, full=False): p.screenshot(path=f"{O}/{n}.jpg", type="jpeg", quality=82, full_page=full)
def over(p, n):
    r = p.evaluate("[document.documentElement.scrollWidth,innerWidth]"); r[0] > r[1] and log.append(f"overflow {n} {r}")
PART = sys.argv[3]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for theme, t in ([("light", 450)] if PART == "light" else [("dark", 1230)] if PART == "dark" else []):
        c, p = page(b, 440, 763, theme, t)
        for n, r in ROUTES.items(): go(p, r); shot(p, f"after-{n}-{theme}"); over(p, n)
        for n in ["listen", "adhkar", "dua", "ruqyah"]: go(p, ROUTES[n], 700); p.evaluate("document.querySelector('.dock').style.display='none'"); shot(p, f"full-{n}-{theme}", True)
        c.close()
        c, p = page(b, 1440, 900, theme, t, False, 1)
        for n in ["listen", "adhkar", "dhikr", "dua", "ruqyah", "tasbih", "mushaf170"]: go(p, ROUTES[n]); shot(p, f"desk-{n}-{theme}"); over(p, "desk " + n); n in ("listen", "adhkar", "ruqyah") and theme == "light" and shot(p, f"deskfull-{n}", True)
        c.close()
    for t, n in [(330, "fajr"), (430, "rise"), (745, "noon"), (930, "asr"), (1050, "gold"), (1064, "magh"), (1100, "dusk"), (150, "late")] if PART == "hours" else []:
        th = "dark" if t < 423 or t >= 1061 else "light"; c, p = page(b, 440, 763, th, t, scale=1)
        for k in ["listen", "ruqyah", "adhkar"]: go(p, k, 1300); shot(p, f"t-{k}-{n}")
        c.close()
    if PART == "states":
        c, p = page(b, 320, 568, "light", 450, scale=1)
        for n in ["listen", "adhkar", "dhikrlong", "dhikr", "dua", "ruqyah", "mushaf170"]: go(p, ROUTES[n], 900); shot(p, f"s320-{n}"); over(p, "320 " + n)
        c.close(); c, p = page(b, 956, 440, "light", 450, scale=1)
        for n in ["mushaf170", "dhikr", "listen"]: go(p, ROUTES[n], 900); shot(p, f"land-{n}"); over(p, "land " + n)
        c.close(); c, p = page(b, 440, 763, "light", 450)
        go(p, "mushaf/170"); p.evaluate("Mus.tapAyah(7,158)"); p.wait_for_timeout(900); shot(p, "m-ayah"); p.evaluate("Mus.setRib({s:7,a:158})"); p.wait_for_timeout(420); shot(p, "m-rib1"); p.wait_for_timeout(2500); shot(p, "m-rib2")
        p.evaluate("Mus.setUI(true)"); p.wait_for_timeout(700); shot(p, "m-ui"); p.click('[data-t="more"]'); p.wait_for_timeout(700); shot(p, "m-more"); p.click("#shX"); p.wait_for_timeout(400); p.evaluate("Mus.setUI(true)"); p.wait_for_timeout(400); p.click('[data-t="idx"]'); p.wait_for_timeout(700); shot(p, "m-idx"); p.click("#shX"); p.evaluate("Mus.openTaf(7,158)"); p.wait_for_timeout(3000); shot(p, "m-taf")
        p.click("#tfX"); p.wait_for_timeout(500)
        for x1, n in [(300, "m-turn-next"), (-300, "m-turn-prev")]:
            x0 = 60 if x1 > 0 else 390; p.mouse.move(x0, 380); p.mouse.down(); [p.mouse.move(x0 + x1 * i / 12, 380) or p.wait_for_timeout(16) for i in range(1, 9)]; p.wait_for_timeout(200); shot(p, n); p.mouse.move(x0, 380); p.wait_for_timeout(120); p.mouse.up(); p.wait_for_timeout(700)
        p.evaluate("Mus.go(300,false)"); p.wait_for_timeout(2500); shot(p, "m-away")
        go(p, "reader/m:0"); [p.click("#rdK") or p.wait_for_timeout(900) for _ in range(3)]; shot(p, "r-count"); p.click("#rdL"); p.wait_for_timeout(600); shot(p, "r-list")
        p.evaluate("(()=>{const s={d:today(),c:D.sets.m.map(d=>d.c),i:15};s.c[15]--;store.set('s:m',s);store.set('rlist',false)})()"); go(p, "reader/m"); p.click("#rdK"); p.wait_for_timeout(2600); shot(p, "r-fin")
        go(p, "adhkar"); p.click('[data-set="s"]'); p.wait_for_timeout(700); shot(p, "a-lapse"); p.wait_for_timeout(2500); shot(p, "a-sleep"); go(p, "dua/distress"); p.click('[data-k="focus"]'); p.wait_for_timeout(700); shot(p, "d-focus"); [p.mouse.click(220, 600) or p.wait_for_timeout(600) for _ in range(2)]; shot(p, "d-phrase"); go(p, "adhkar"); p.click("#adL"); p.wait_for_timeout(900); shot(p, "a-mini"); go(p, "dua/" + p.evaluate("(()=>{const c=D.duas.find(c=>c.d.some(d=>d.c>1));return c.s+':'+c.d.findIndex(d=>d.c>1)})()")); p.click("#duR"); p.wait_for_timeout(500); shot(p, "d-count")
        go(p, "ruqyah"); p.click("#rqO"); p.wait_for_timeout(700); shot(p, "q-opts"); p.click("#shX"); p.click("#nowB"); p.wait_for_timeout(700); shot(p, "time"); go(p, 'tasbih'); [p.mouse.click(220,330) or p.wait_for_timeout(120) for _ in range(7)]; p.wait_for_timeout(500); shot(p, 'ts-7'); go(p, "listen", 2700); shot(p, "l-leaf"); go(p, "compare"); shot(p, "cmp"); go(p, "radio", 5000); shot(p, "live-radio"); p.click('.dock a[data-v="prayer"]'); p.wait_for_timeout(2500); shot(p, "live-prayer"); go(p, "khatma", 4500); shot(p, "live-khatma")
    b.close()
log = sorted(set(log)); json.dump(log, open(O + f"/log-{PART}.json", "w"), ensure_ascii=False, indent=1); print("\n".join(log))
