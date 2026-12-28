"""Row 82/87: why the home scene moves while loading on a slow phone. Chromium at 412x823 with 4x CPU slowdown and a slow
network; logs each layout shift with its sources and every attribute or text change inside the scene with its time.

    python scripts/shift_probe.py BASE_URL OUT_DIR"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent
# gzip like GitHub Pages, so the slow-network timings are real
import http.server, threading, functools, gzip, io
class GzHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        path = self.translate_path(self.path.split("?")[0])
        if pathlib.Path(path).is_dir(): path = str(pathlib.Path(path) / "index.html")
        typ = self.guess_type(path)
        if "gzip" in self.headers.get("Accept-Encoding", "") and pathlib.Path(path).is_file() and \
                any(t in typ for t in ("text", "javascript", "json", "svg", "xml")):
            data = gzip.compress(pathlib.Path(path).read_bytes(), 6)
            self.send_response(200); self.send_header("Content-Type", typ); self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(data))); self.end_headers()
            return io.BytesIO(data)
        return super().send_head()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8011), functools.partial(GzHandler, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:8011"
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
new PerformanceObserver(l => { for (const e of l.getEntries()) if (/\.(css|js)(\?|$)/.test(e.name)) window.__log.push([Math.round(e.responseEnd), 'RES', e.name.split('/').pop().split('?')[0], Math.round(e.startTime)]); })
  .observe({ type: 'resource', buffered: true });
document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(ms => ms.forEach(m => { const n = m.target; if (n.id === 'hubScene' && m.attributeName === 'style') return;
    if (m.type === 'attributes' && /^(sc-|fl-|gl-|hp|tb-)/.test((n.getAttribute && n.getAttribute('class')) || '')) return;
    if (window.__mc = (window.__mc || 0) + 1, window.__mc > 400) return;
    window.__log.push([T(), 'MUT2', m.type, (n.id || (n.getAttribute && n.getAttribute('class')) || n.nodeName).toString().slice(0, 40), m.attributeName || '', m.type === 'attributes' ? String(n.getAttribute(m.attributeName)).slice(0, 60) : (m.addedNodes[0] ? (m.addedNodes[0].nodeName + '.' + ((m.addedNodes[0].getAttribute && m.addedNodes[0].getAttribute('class')) || '')).slice(0, 50) : '')]); }))
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'], childList: true });
});
(function () { const Q = ['header.top', '.radio-basmala', '#hubScene', '.scene-body', '.scene-pill', '#hubDate', '.scene-title', '.scene-acts', '#sceneCards', '.hub-find', '#hubPrayers'], last = {};
  let n = 0; (function f() { if (++n > 900) return; Q.forEach(q => { const e = document.querySelector(q); if (!e) return; const r = e.getBoundingClientRect(), k = Math.round(r.top) + ',' + Math.round(r.height);
    if (last[q] !== k) { last[q] = k; window.__log.push([T(), 'BOX', q, k, (getComputedStyle(e).fontFamily || '').slice(0, 30)]); } }); requestAnimationFrame(f); })(); })();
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
        pg.goto(BASE + path, wait_until="commit", timeout=90000)
        t0 = __import__("time").time()
        for k, at in enumerate((1.6, 2.6, 3.6, 4.6, 6.5, 9.5, 13)):
            left = at - (__import__("time").time() - t0)
            if left > 0: pg.wait_for_timeout(int(left * 1000))
            try: pg.screenshot(path=str(OUT / f"shift-{nm}-{k}.png"), timeout=8000)
            except Exception: pass
        pg.wait_for_load_state("load", timeout=90000); pg.wait_for_timeout(2500)
        res[nm] = {"log": pg.evaluate("() => window.__log"), "loaded": sheets}
        if "ramadan" in nm:
            for vw in (360, 390, 412, 600, 768, 1024, 1440):
                pg.set_viewport_size({"width": vw, "height": h}); pg.wait_for_timeout(400)
                res[nm].setdefault("rmh", []).append([vw, pg.evaluate("""() => { const a = document.getElementById('ramadanApp'), c = document.getElementById('rmCountdown'), q = document.getElementById('rmPrep');
                  return [c && Math.round(c.getBoundingClientRect().height), q && Math.round(q.getBoundingClientRect().height), getComputedStyle(a).display, getComputedStyle(a).rowGap,
                    q && Math.round(q.getBoundingClientRect().top - c.getBoundingClientRect().bottom)]; }""")])
        ctx.close()
    b.close()
json.dump(res, open(OUT / "shift.json", "w"), ensure_ascii=False, indent=0)
for nm, r in res.items():
    print("==", nm)
    for e in r["log"]:
        if e[1] in ("SHIFT", "LCP", "DCL", "FONTS") or (e[1] == "RES" and "css" in e[2]): print(e)
