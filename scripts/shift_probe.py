"""Row 82/87: why the home scene moves while loading on a slow phone. Chromium at 412x823 with 4x CPU slowdown and a slow
network; logs each layout shift with its sources and every attribute or text change inside the scene with its time.

    python scripts/shift_probe.py BASE_URL OUT_DIR"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
INIT = r"""
window.__log = []; const T = () => Math.round(performance.now());
new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__log.push([T(), 'SHIFT', Math.round(e.value * 1000) / 1000,
  (e.sources || []).map(s => (s.node ? (s.node.id || s.node.className || s.node.nodeName).toString().slice(0, 40) : '') + ' y' + Math.round(s.previousRect.y) + '>' + Math.round(s.currentRect.y) + ' h' + Math.round(s.previousRect.height) + '>' + Math.round(s.currentRect.height))]); })
  .observe({ type: 'layout-shift', buffered: true });
new PerformanceObserver(l => { for (const e of l.getEntries()) window.__log.push([T(), 'LCP', Math.round(e.startTime), e.element ? (e.element.className || e.element.nodeName).toString().slice(0, 40) : '']); })
  .observe({ type: 'largest-contentful-paint', buffered: true });
document.addEventListener('DOMContentLoaded', () => {
  window.__log.push([T(), 'DCL']);
  const sc = document.getElementById('hubScene'); if (!sc) return;
  new MutationObserver(ms => ms.forEach(m => { const n = m.target.nodeType === 1 ? m.target : m.target.parentNode;
    window.__log.push([T(), 'MUT', m.type, (n.id || n.className || n.nodeName).toString().slice(0, 40), m.attributeName || '', (m.type === 'attributes' ? String(n.getAttribute(m.attributeName)).slice(0, 80) : '')]); }))
    .observe(sc, { subtree: true, attributes: true, childList: true, characterData: true });
  const ro = new ResizeObserver(es => es.forEach(e => window.__log.push([T(), 'SIZE', (e.target.id || e.target.className).toString().slice(0, 40), Math.round(e.contentRect.width), Math.round(e.contentRect.height)])));
  ['hubScene', 'sceneCards'].forEach(id => { const e = document.getElementById(id); if (e) ro.observe(e); });
  const b = sc.querySelector('.scene-body'); if (b) ro.observe(b);
});
document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('hubScene')) return;
  const ro = new ResizeObserver(es => es.forEach(e => window.__log.push([T(), 'SIZE', (e.target.id || e.target.className || e.target.nodeName).toString().slice(0, 40), Math.round(e.contentRect.width), Math.round(e.contentRect.height)])));
  document.querySelectorAll('main > *, article > *, .seo-content > *').forEach(e => ro.observe(e));
});
document.fonts && document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', e => window.__log.push([T(), 'FONTS', e.fontfaces.map(f => f.family).join(',')]));
"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for nm, w, h, path in (("phone", 412, 823, "/"), ("desktop", 1440, 900, "/"), ("ramadan-desktop", 1440, 900, "/ramadan/"), ("ramadan-phone", 412, 823, "/ramadan/")):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 1000 else 1, is_mobile=w < 1000, has_touch=w < 1000, locale="ar")
        ctx.add_init_script(INIT); pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        if w < 1000:
            cdp.send("Network.enable"); cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 1.6e6 / 8, "uploadThroughput": 750e3 / 8})
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        sheets = []
        pg.on("response", lambda r: sheets.append([r.url.split("/")[-1][:40], r.request.resource_type]) if r.request.resource_type in ("stylesheet", "script", "font") else None)
        pg.goto(BASE + path, wait_until="load", timeout=90000)
        for k in range(6):
            pg.wait_for_timeout(1500); pg.screenshot(path=str(OUT / f"shift-{nm}-{k}.png"))
        res[nm] = {"log": pg.evaluate("() => window.__log"), "loaded": sheets}
        ctx.close()
    b.close()
json.dump(res, open(OUT / "shift.json", "w"), ensure_ascii=False, indent=0)
for nm, r in res.items():
    print("==", nm)
    for e in r["log"]:
        if e[1] in ("SHIFT", "LCP", "DCL", "FONTS"): print(e)
