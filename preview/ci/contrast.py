"""Measures every visible word against what is really behind it: the page is photographed with and without its text, and the
contrast of the text colour is worked out against the pixels under it. Large text needs 3, the rest 4.5."""
import sys, io, json; from playwright.sync_api import sync_playwright; from PIL import Image
B, O, PART = sys.argv[1:4]; out = []
JS = """()=>{const r=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.textContent.trim();if(!t)continue;const e=n.parentElement,c=getComputedStyle(e);if(c.visibility!=='visible'||e.closest('[aria-hidden="true"],script,style,.sr,.sr-only,option'))continue;let o=1;for(let q=e;q;q=q.parentElement)o*=+getComputedStyle(q).opacity;if(o<.35)continue;const g=document.createRange();g.selectNodeContents(n);for(const b of g.getClientRects()){if(b.width<4||b.height<6||b.bottom<0||b.top>innerHeight||b.right<0||b.left>innerWidth)continue;const m=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,b.left+b.width/2)),Math.min(innerHeight-1,Math.max(0,b.top+b.height/2)));if(!m||!(m===e||e.contains(m)||m.contains(e)))continue;r.push([t.slice(0,32),b.left,b.top,b.width,b.height,c.color,parseFloat(c.fontSize),+c.fontWeight,o])}}return r}"""
def lin(v): v /= 255; return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
def lum(c): return .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2])
def col(s):
    import re; v = [float(x) for x in re.findall(r"[\d.]+", s.replace("srgb", ""))]; v = [x * 255 for x in v[:3]] + v[3:] if "color(" in s else v; return v[:3], (v[3] if len(v) > 3 else 1)
def look(p, name):
    T = p.evaluate(JS); p.add_style_tag(content="*{-webkit-text-fill-color:transparent!important;text-shadow:none!important}.__x{}"); p.wait_for_timeout(60); im = Image.open(io.BytesIO(p.screenshot(type="png"))).convert("RGB"); worst = {}
    for t, x, y, w, h, c, fs, fw, o in T:
        bx = (max(0, int(x)), max(0, int(y + h * .12)), min(im.size[0], int(x + w) + 1), min(im.size[1], int(y + h * .88) + 1))
        if bx[2] - bx[0] < 3 or bx[3] - bx[1] < 3: continue
        q = im.crop(bx).resize((24, 6), Image.BOX); f, a = col(c); a *= o; vals = []
        for px in q.getdata(): fg = [f[i] * a + px[i] * (1 - a) for i in range(3)]; l1, l2 = lum(fg), lum(px); vals.append((max(l1, l2) + .05) / (min(l1, l2) + .05))
        vals.sort(); v = vals[len(vals) // 10]; need = 3 if fs >= 24 or (fs >= 18.6 and fw >= 700) else 4.5
        if v < need and (t not in worst or v < worst[t][0]): worst[t] = (round(v, 2), need, round(fs), round(y))
    for t, r in worst.items(): out.append([name, r[0], r[1], r[2], r[3], t])
HOURS = {"a": [(330, "dark"), (430, "light"), (570, "light")], "b": [(745, "light"), (930, "light"), (745, "dark")], "c": [(1050, "light"), (1064, "dark"), (1100, "dark")], "d": [(1230, "dark"), (1230, "light"), (1064, "light")]}[PART[0]]
APP = ["listen", "adhkar", "reader/m:5", "reader/e:9", "reader/s:2", "reader/p:1", "dua/distress", "ruqyah", "tasbih"]; PAGES = ["home", "home#prayer", "reciters", "ramadan", "khatma", "quiz"]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for t, th in HOURS:
        c = b.new_context(viewport={"width": 440, "height": 763}, has_touch=True, locale="ar", timezone_id="Asia/Dubai", reduced_motion="reduce"); c.add_init_script("try{localStorage.setItem('sakina:tipsSeen','1')}catch(e){}"); p = c.new_page()
        for r in (APP if PART.endswith("app") else PAGES):
            n, _, h = r.partition("#"); u = f"{B}/preview/index.html?t={t}&theme={th}#{r}" if PART.endswith("app") else f"{B}/preview/site/{n}.html?t={t}&theme={th}" + ("#" + h if h else "")
            for k in range(3 if r in ("listen", "adhkar", "dua/distress", "ruqyah") or not PART.endswith("app") else 1):
                p.goto("about:blank"); p.goto(u); p.wait_for_timeout(1100 if PART.endswith("app") else 2000); p.evaluate(f"scrollTo({{top:{k * 640},behavior:'instant'}})"); p.wait_for_timeout(350)
                try: look(p, f"{r}@{t}{th[0]}+{k}")
                except Exception as e: out.append([r, 0, 0, 0, 0, "ERR " + str(e)[:120]])
        c.close()
    b.close()
out.sort(); json.dump(out, open(f"{O}/contrast-{PART}.json", "w"), ensure_ascii=False, indent=0)
