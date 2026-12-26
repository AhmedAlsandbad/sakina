"""Home hero at his iPhone viewport and desktop, day and night, each sky and Friday: screenshots plus
measurements (gaps between header, basmala, pill, headline, buttons, scene art, next-prayer line and the
prayer row; how many words the headline's last line holds)."""
import json, sys
from playwright.sync_api import sync_playwright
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

base, out = sys.argv[1].rstrip("/"), sys.argv[2]
MEASURE = r"""() => {
  const q = s => document.querySelector(s), R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(r.left), Math.round(r.right)]; };
  const t = q('#hubScene .scene-title'); let lines = [];
  if (t) { const rg = document.createRange(); rg.selectNodeContents(t); const rs = [...rg.getClientRects()]; const tops = [...new Set(rs.map(r => Math.round(r.top / 4)))];
    lines = tops.length;
    // words on the last line
    const words = t.textContent.trim().split(/\s+/); let last = 0; const w2 = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); let n; const lastTop = Math.max(...rs.map(r => r.top));
    while ((n = w2.nextNode())) { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const r2 = document.createRange(); r2.setStart(n, m.index); r2.setEnd(n, m.index + m[0].length); const rr = r2.getBoundingClientRect(); if (Math.abs(rr.top - lastTop) < 6) last++; } }
    lines = { count: tops.length, lastLineWords: last, words: words.length }; }
  return { vw: innerWidth, header: R(q('header.top')), basm: R(q('.radio-basmala')), pill: R(q('#hubScene .scene-pill')), title: R(t), lines,
    acts: R(q('#hubScene .scene-acts')), btns: [...document.querySelectorAll('#hubScene .scene-acts .pill')].map(R), art: R(q('#hubScene svg')),
    sun: R(q('#hubScene .sun')), next: R(q('#scNextTx')), prayers: R(q('#hubPrayers')), scene: R(q('#hubScene')), sky: q('#hubScene') && q('#hubScene').dataset.sky, ayahMode: q('#ayahDay') && q('#ayahDay').dataset.mode, ayahHead: (q('#ayahDayTitle')||{}).textContent, ayahGo: (q('.ayah-mode-go')||{}).textContent, ayahGoHidden: !!(q('.ayah-mode-go')||{}).hidden };
}"""
TIMES = {"fajr": "2026-12-27T05:20:00+04:00", "duha": "2026-12-27T09:31:00+04:00", "day": "2026-12-27T13:30:00+04:00",
         "asr": "2026-12-27T16:30:00+04:00", "maghrib": "2026-12-27T18:30:00+04:00", "isha": "2026-12-27T22:30:00+04:00",
         "fri": "2026-12-25T10:00:00+04:00"}
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, h, dpr, tag) in ((390, 844, 3, "iphone"), (1440, 900, 1, "desktop")):
        for theme in ("light", "dark"):
            for k, at in TIMES.items():
                if tag == "desktop" and k not in ("duha", "isha", "fri"): continue
                ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=w < 700, has_touch=w < 700, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(init_js(at, theme))
                pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3500)
                name = f"{tag}-{theme}-{k}"
                try: res[name] = pg.evaluate(MEASURE)
                except Exception as e: res[name] = {"error": str(e)}
                pg.screenshot(path=f"{out}/{name}.png")
                ctx.close()
    b.close()
json.dump(res, open(f"{out}/hero.json", "w"), indent=1, ensure_ascii=False)
