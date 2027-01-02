"""Ramadan countdown card and the sadaqa box (Dec 26): Paper and Night, 320/375/390/430, Rajab countdown, the last
day and inside Ramadan. The art never overlaps the words, nothing overflows, and the sadaqa buttons are centred."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
res = {}
CLOCK = """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();"""
M = r"""() => { const el = document.getElementById('ramadanHome'); const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const tx = el && el.querySelector('.rh-tx'), art = el && el.querySelector('.rh-art');
  const d = document.querySelector('#v-radio .dc-sadaqa'), s = d && d.querySelector('.dc-dua>summary'), m = d && d.querySelector('.dc-why'), fr = d, side = s && m && Math.abs(s.getBoundingClientRect().top - m.getBoundingClientRect().top) < 4;
  const c = e => { if (!e) return null; const r = e.getBoundingClientRect(); return Math.round((r.left + r.right) / 2); };
  return { hidden: el ? el.hidden : null, title: el && el.querySelector('.rh-tx b').textContent, small: el && el.querySelector('.rh-tx small').textContent, card: R(el), tx: R(tx), art: R(art),
    overlap: !!(tx && art && !el.hidden && tx.getBoundingClientRect().right > art.getBoundingClientRect().left + 2 && tx.getBoundingClientRect().left < art.getBoundingClientRect().right - 2),
    vw: innerWidth, sw: document.documentElement.scrollWidth, summ: R(s), more: R(m), frameC: side ? null : c(fr), summC: c(s), moreC: c(m), sameW: s && m ? Math.abs(s.getBoundingClientRect().width - m.getBoundingClientRect().width) : null }; }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for k, day in (("rajab", "2026-12-26"), ("last", "2027-02-07"), ("ram", "2027-02-20")):
        for th in ("light", "dark"):
            for w in ((320, 375, 390, 430) if k == "rajab" else (390,)):
                ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
                ctx.add_init_script(CLOCK % json.dumps(day + "T10:00:00+04:00"))
                ctx.add_init_script("try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % th)
                pg = ctx.new_page(); nm = f"{k}-{th}-{w}"
                try:
                    pg.goto(base + "/?today=" + day, wait_until="load"); pg.wait_for_timeout(1800)
                    res[nm] = pg.evaluate(M)
                    el = pg.query_selector("#ramadanHome")
                    if el and el.is_visible(): el.screenshot(path=f"{out}/rm-{nm}.png")
                    if k == "rajab" and w in (375, 430):
                        dd = pg.query_selector("#v-radio .dc-sadaqa")
                        if dd: dd.scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.screenshot(path=f"{out}/sadaqa-{th}-{w}.png")
                except Exception as e:
                    res[nm] = {"error": str(e)[:200]}
                ctx.close()
    b.close()
bad = [k for k, v in res.items() if isinstance(v, dict) and (v.get("error") or v.get("overlap") or v.get("sw", 0) > v.get("vw", 9e9) + 1 or (v.get("summC") and v.get("frameC") and abs(v["summC"] - v["frameC"]) > 2) or (v.get("moreC") and v.get("frameC") and abs(v["moreC"] - v["frameC"]) > 2))]
res["_bad"] = bad
json.dump(res, open(f"{out}/ram.json", "w"), indent=1, ensure_ascii=False)
print("BAD", bad)
