"""Release UI checks: text contrast in the ayah-of-the-day card (Paper and Night, phone and desktop),
and the verse-card editor (desktop side by side, nothing wider than the screen, actions wait while drawing)."""
import json, sys
from playwright.sync_api import sync_playwright
base = sys.argv[1].rstrip("/"); out = sys.argv[2]

CONTRAST = r"""
() => {
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r,g,b] = m.slice(0,3).map(v => { v = v/255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }); return { L: .2126*r + .7152*g + .0722*b, a: m[3] === undefined ? 1 : +m[3] }; };
  /* every colour the text may sit on: a solid background, or each stop of a gradient */
  const bgsOf = e => { while (e) { const cs = getComputedStyle(e); const g = (cs.backgroundImage || '').match(/rgba?\([^)]*\)/g);
      if (g && g.length) return g; const l = lum(cs.backgroundColor); if (l && l.a > .5) return [cs.backgroundColor]; e = e.parentElement; }
    return [getComputedStyle(document.body).backgroundColor || 'rgb(255,255,255)']; };
  const card = document.getElementById('ayahDay'); if (!card || card.hidden) return { missing: true };
  card.scrollIntoView();
  const out = [];
  const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  let n; while ((n = walk.nextNode())) {
    const t = n.textContent.trim(); if (!t) continue;
    const e = n.parentElement, cs = getComputedStyle(e);
    if (cs.visibility !== 'visible' || e.closest('[hidden]') || !e.getClientRects().length) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const fg = lum(cs.color); if (!fg) continue;
    const ratio = Math.min(...bgsOf(e).map(lum).filter(Boolean).map(bg => (Math.max(fg.L, bg.L) + .05) / (Math.min(fg.L, bg.L) + .05)));
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
    out.push({ t: t.slice(0, 30), ratio: Math.round(ratio*100)/100, need: big ? 3 : 4.5, fs: cs.fontSize, color: cs.color, op: cs.opacity });
  }
  return { items: out, low: out.filter(x => x.ratio < x.need) };
}
"""
res = {"contrast": {}, "verse_card": {}}
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme in ("light", "dark"):
        for vw, vh in ((390, 844), (1280, 800)):
            ctx = b.new_context(viewport={"width": vw, "height": vh}, locale="ar")
            ctx.add_init_script("try{localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));localStorage.setItem('sakina:theme',JSON.stringify('%s'))}catch(e){}" % theme)
            pg = ctx.new_page(); pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
            try: res["contrast"]["%s_%d" % (theme, vw)] = pg.evaluate(CONTRAST)
            except Exception as e: res["contrast"]["%s_%d" % (theme, vw)] = {"error": str(e)}
            ctx.close()
    for vw, vh in ((1280, 800), (390, 844)):
        ctx = b.new_context(viewport={"width": vw, "height": vh}, locale="ar"); pg = ctx.new_page()
        pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2000)
        r = {}
        try:
            pg.wait_for_function("document.querySelector('#ayahDayImg') && !document.querySelector('#ayahDayImg').disabled", timeout=15000)
            pg.click("#ayahDayImg"); pg.wait_for_selector(".vc-sheet", timeout=15000)
            pg.wait_for_timeout(120)
            r["acts_disabled_while_drawing"] = pg.evaluate("[...document.querySelectorAll('.vc-acts [data-save]')].map(b=>b.disabled)")
            pg.wait_for_timeout(5000)
            r["acts_enabled_after"] = pg.evaluate("[...document.querySelectorAll('.vc-acts [data-save]')].map(b=>!b.disabled)")
            r["layout"] = pg.evaluate("""()=>{const s=document.querySelector('.vc-sheet'),f=document.querySelector('.vc-frame'),o=document.querySelector('.vc-opts');const a=f.getBoundingClientRect(),c=o.getBoundingClientRect(),sr=s.getBoundingClientRect();
              return {side_by_side: Math.abs(a.top-c.top)<80 && (a.right<=c.left+2 || c.right<=a.left+2), sheet:[Math.round(sr.width),Math.round(sr.height)], scrollW:s.scrollWidth, clientW:s.clientWidth, docOverflow: document.documentElement.scrollWidth>innerWidth, img: document.querySelector('.vc-frame img') && !document.querySelector('.vc-frame img').hidden}}""")
            pg.screenshot(path="%s/verse_card_%d.png" % (out.rsplit('/', 1)[0], vw))
        except Exception as e:
            r["error"] = str(e)
        res["verse_card"][str(vw)] = r
        ctx.close()
    b.close()
json.dump(res, open(out, "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: (v.get("low") if isinstance(v, dict) else v) for k, v in res["contrast"].items()}, ensure_ascii=False))
print(json.dumps(res["verse_card"], ensure_ascii=False))
