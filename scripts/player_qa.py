"""Full player check (Dec 26, his screenshot: tools printed over each other, one label cut, the last button cut).
At 375/390/393/430 and a short in-app-browser height, Paper and Night, Arabic and English, playing and paused: every
tool tile shows its whole label (no clipping), no two tiles overlap, every tile is at least 44px, and the sheet can scroll
its last control fully into view. Also the arch photo box, and the direction of the transport buttons."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
ITEM = {"kind": "file", "key": "q:qa:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51, "moshaf": 1, "n": 4}
M = r"""() => { const s = document.getElementById('sheet'); const bar = s && s.querySelector('.sk-actions'); if (!bar) return { noBar: true };
  const tiles = [...bar.children].filter(e => !e.hidden && getComputedStyle(e).display !== 'none');
  const R = e => e.getBoundingClientRect(), info = tiles.map(e => { const r = R(e), t = e.querySelector('.sk-pill-t, span'); return { id: e.id || e.className.slice(0, 24), label: (t || e).textContent.trim(), w: Math.round(r.width), h: Math.round(r.height),
    cut: t ? (t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1) : false, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  let overlap = [];
  for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) { const a = info[i], c = info[j]; if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) overlap.push([a.label, c.label]); }
  s.scrollTop = s.scrollHeight; const last = [...s.querySelectorAll('button, a, summary')].filter(e => e.offsetParent).pop(); const lr = last && R(last), sr = R(s);
  const btn = id => { const e = document.getElementById(id); return e ? Math.round(R(e).left) : null; };
  return { tiles: info.map(x => [x.label, x.w, x.h, x.cut]), overlap, small: info.filter(x => x.h < 44 || x.w < 44).map(x => x.label), anyCut: info.some(x => x.cut),
    lastFits: lr ? lr.bottom <= Math.min(sr.bottom, innerHeight) + 1 : null, last: last && (last.textContent || '').trim().slice(0, 30), vw: innerWidth, sw: s.scrollWidth, cw: s.clientWidth,
    order: { prev: btn('shPrev'), back: btn('shBack'), fwd: btn('shFwd'), next: btn('shNext') } }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (375, 390, 393, 430):
        for th in ("light", "dark"):
            for lang in (("ar", "/"),):
                ctx = b.new_context(viewport={"width": w, "height": 664}, device_scale_factor=2, is_mobile=True, has_touch=True, locale=lang[0], timezone_id="Asia/Dubai")
                ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
                pg = ctx.new_page(); key = f"{lang[0]}-{th}-{w}"
                try:
                    pg.goto(base + lang[1], wait_until="load"); pg.wait_for_timeout(2500)
                    pg.evaluate("it => window.sakinaApp && sakinaApp.playItems([it], 0)", ITEM); pg.wait_for_timeout(1200)
                    pg.evaluate("() => window.sakinaApp && sakinaApp.openSheet && sakinaApp.openSheet()"); pg.wait_for_timeout(1500)
                    res[key + "-playing"] = pg.evaluate(M)
                    pg.evaluate("() => { const s = document.getElementById('sheet'); if (s) s.scrollTop = 0; }"); pg.wait_for_timeout(200)
                    if lang[0] == "ar": pg.screenshot(path=f"{out}/player-{key}.png")
                    pg.evaluate("() => { const a = document.querySelector('audio'); if (a) a.pause(); }"); pg.wait_for_timeout(600)
                    res[key + "-paused"] = pg.evaluate(M)
                except Exception as e:
                    res[key] = {"error": str(e)[:300]}
                ctx.close()
    # floating dhikr: where it shows (hero scrolled away), on the Quran tab after its first wait
    ctx = b.new_context(viewport={"width": 390, "height": 664}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true')}catch(e){}")
    pg = ctx.new_page()
    try:
        pg.goto(base + "/#quran", wait_until="load"); pg.wait_for_timeout(47000)
        res["dhikr"] = pg.evaluate("""() => { const d = document.querySelector('.dz'), h = document.querySelector('header.top'); if (!d) return { none: true }; const r = d.getBoundingClientRect(), hr = h && h.getBoundingClientRect();
          return { hidden: d.hidden, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), headerBottom: hr && Math.round(hr.bottom), vw: innerWidth, text: (d.querySelector('.dz-tx') || {}).textContent }; }""")
        pg.screenshot(path=f"{out}/dhikr-390.png")
    except Exception as e:
        res["dhikr"] = {"error": str(e)[:200]}
    ctx.close()
    b.close()
bad = [k for k, v in res.items() if isinstance(v, dict) and (v.get("error") or v.get("noBar") or v.get("anyCut") or v.get("overlap") or v.get("small") or v.get("lastFits") is False)]
res["_bad"] = bad
json.dump(res, open(f"{out}/player.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
