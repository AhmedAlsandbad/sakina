"""Row 88 (review Dec 27): accessibility check of home, Al-Kahf, Ramadan, a prayer page and the player.

- axe-core (contrast, names, labels that differ from the visible text, roles), Paper and Night
- live regions: how often each one changes in 6 seconds (a counter read out every second is a finding)
- the full player by keyboard: Tab order stays inside, Escape closes it, focus comes back

    python scripts/a11y_qa.py BASE_URL OUT_DIR"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
AXE = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js"
PAGES = ["/", "/surahs/al-kahf/", "/ramadan/", "/prayer-times/cairo/"]
SEED = "try { localStorage.setItem('theme', %s); localStorage.setItem('sakina:theme', %s); } catch (e) {}"
LIVE = """() => new Promise(done => {
  const sel = '[aria-live]:not([aria-live="off"]),[role=status],[role=alert],[role=log],[role=timer],output';
  const els = [...document.querySelectorAll(sel)]; const n = new Map(els.map(e => [e, 0]));
  const mo = new MutationObserver(ms => ms.forEach(m => { let t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
    while (t && !n.has(t)) t = t.parentElement; if (t) n.set(t, n.get(t) + 1); }));
  els.forEach(e => mo.observe(e, { subtree: true, childList: true, characterData: true }));
  setTimeout(() => { mo.disconnect(); done([...n].filter(([e, c]) => c > 2).map(([e, c]) => [e.id || e.className || e.tagName, c, (e.textContent || '').trim().slice(0, 60)])); }, 6000);
})"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("light", "dark"):
        for path in PAGES:
            tag = f"{th} {path}"
            ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Africa/Cairo", bypass_csp=True)
            ctx.add_init_script(SEED % (json.dumps(th), json.dumps(th)))
            pg = ctx.new_page()
            try:
                pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(3500)
                pg.add_script_tag(url=AXE)
                r = pg.evaluate("""() => axe.run(document, { resultTypes: ['violations'], rules: { 'label-content-name-mismatch': { enabled: true } } })
                  .then(x => x.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length,
                    nodes: v.nodes.slice(0, 12).map(d => ({ t: d.target.join(' '), h: d.html.slice(0, 160), m: (d.any[0] || d.all[0] || d.none[0] || {}).message }) ) })))""")
                res[tag + " axe"] = r
                for v in r:
                    if v["impact"] in ("serious", "critical") or v["id"] in ("label-content-name-mismatch", "color-contrast"): bad(f"{tag} {v['id']} x{v['n']}")
                lv = pg.evaluate(LIVE); res[tag + " live"] = lv
                for x in lv: bad(f"{tag} live region changes often {x}")
                pg.screenshot(path=str(OUT / f"a11y-{th}-{path.strip('/').replace('/', '-') or 'home'}.png"))
            except Exception as e: bad(f"{tag} error {str(e)[:200]}")
            ctx.close()
    # the player by keyboard
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, locale="ar"); pg = ctx.new_page()
    try:
        pg.goto(BASE + "/", wait_until="load"); pg.wait_for_timeout(3000)
        pg.evaluate("it => sakinaApp.playItems([it], 0)", {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51})
        pg.wait_for_timeout(800); pg.evaluate("() => sakinaApp.openSheet()"); pg.wait_for_timeout(900)
        seq = []
        for i in range(40):
            pg.keyboard.press("Tab"); pg.wait_for_timeout(60)
            seq.append(pg.evaluate("() => { const a = document.activeElement; const s = document.getElementById('sheet'); return [a ? (a.id || a.className || a.tagName) : '', !!(s && s.contains(a)), a ? (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30) : '', a ? getComputedStyle(a).outlineStyle + ' ' + getComputedStyle(a).boxShadow.slice(0, 20) : ''] }"))
        res["player tab"] = seq
        ids = [x[0] for x in seq]
        if "sk-pill sk-sleep" in ids and "shRepeat" in ids and ids.index("sk-pill sk-sleep") > ids.index("shRepeat"): bad("player: timer comes after repeat by keyboard")
        out = [x for x in seq if not x[1]]
        if out: bad(f"player: focus left the sheet {out[:3]}")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(600)
        res["player esc"] = pg.evaluate("() => [document.getElementById('sheet').hidden, document.activeElement && (document.activeElement.id || document.activeElement.className)]")
        if not res["player esc"][0]: bad("player: Escape did not close the sheet")
    except Exception as e: bad(f"player keyboard error {str(e)[:200]}")
    b.close()
(OUT / "a11y.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
print("BAD COUNT", len(res["_bad"]))
