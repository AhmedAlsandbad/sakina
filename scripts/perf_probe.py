"""Rows 82, 87, 79 (Dec 27): mobile speed and layout shift, median of three runs.

1. Lighthouse (mobile, simulated throttling) three times for each page: performance, LCP, TBT, CLS.
2. Layout shift while loading, in Chromium at 390, 768 and 1440, three runs each, for the pages the reviews named.
3. Bytes of the main files as served (raw and gzip).

    python scripts/perf_probe.py BASE_URL OUT_DIR"""
import json, sys, subprocess, statistics, pathlib, gzip, urllib.request

BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent

# GitHub Pages sends text files gzipped; the plain test server does not, which would make every file look 4x heavier.
import http.server, threading, functools
class GzHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        path = self.translate_path(self.path)
        if pathlib.Path(path).is_dir(): path = str(pathlib.Path(path) / "index.html")
        typ = self.guess_type(path)
        if "gzip" in self.headers.get("Accept-Encoding", "") and pathlib.Path(path).is_file() and \
                any(t in typ for t in ("text", "javascript", "json", "svg", "xml")):
            data = gzip.compress(pathlib.Path(path).read_bytes(), 6)
            self.send_response(200); self.send_header("Content-Type", typ); self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(len(data))); self.end_headers()
            import io; return io.BytesIO(data)
        return super().send_head()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8010), functools.partial(GzHandler, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:8010"
LH_PAGES = ["/", "/surahs/al-kahf/", "/adhkar/morning/", "/radio/"]
# A/B for the home stylesheet loader: the old one (each sheet on as it arrives) as /perf-v1.html, 5 runs each
import re as _re, os as _os
if _os.environ.get("PERF_AB") or True:
    _h = (ROOT / "index.html").read_text(encoding="utf-8")
    _m = _re.search(r'function run\(\)\{if\(done\)return;done=1;/\*.*?setTimeout\(function\(\)\{n=1;on\(\)\},8000\)\}', _h, _re.S)
    if _m:
        _a = _re.search(r'l\.href="(/app\.bundle\.css\?v=[0-9a-f]+)"', _m.group(0)).group(1); _b = _re.search(r'l2\.href="(/ui-part2\.css\?v=[0-9a-f]+)"', _m.group(0)).group(1)
        _old = ('function run(){if(done)return;done=1;var l=d.createElement("link");l.rel="stylesheet";l.href="' + _a + '";l.setAttribute("data-sakina-player-ui","1");l.setAttribute("data-sakina-ui-refresh","1");d.head.appendChild(l);var l2=d.createElement("link");l2.rel="stylesheet";l2.href="' + _b + '";d.head.appendChild(l2)}')
        (ROOT / "perf-v1.html").write_text(_h[:_m.start()] + _old + _h[_m.end():], encoding="utf-8")
        LH_PAGES = ["/", "/perf-v1.html"] + LH_PAGES[1:]
CLS_PAGES = ["/", "/ramadan/", "/tasbih/", "/weekly-wird/", "/mushaf/", "/prayer-times/cairo/", "/adhkar/morning/"]
res = {"lighthouse": {}, "cls": {}, "bytes": {}}

for path in LH_PAGES:
    runs = []
    for k in range(5 if path in ("/", "/perf-v1.html") else 3):
        f = OUT / f"lh{path.replace('/', '_')}{k}.json"
        subprocess.run(["npx", "--yes", "lighthouse@12", BASE + path, "--quiet", "--only-categories=performance",
                        "--output=json", f"--output-path={f}", "--chrome-flags=--headless=new --no-sandbox"],
                       capture_output=True, timeout=240)
        try:
            j = json.load(open(f)); a = j["audits"]
            runs.append({"score": round(j["categories"]["performance"]["score"] * 100), "lcp": round(a["largest-contentful-paint"]["numericValue"]),
                         "tbt": round(a["total-blocking-time"]["numericValue"]), "cls": round(a["cumulative-layout-shift"]["numericValue"], 3),
                         "lcp_el": (a.get("largest-contentful-paint-element", {}).get("details", {}).get("items") or [{}])[0].get("items", [{}])[0].get("node", {}).get("snippet", "")[:120] if a.get("largest-contentful-paint-element") else "",
                         "bootup": round(a["bootup-time"]["numericValue"]), "mainthread": round(a["mainthread-work-breakdown"]["numericValue"])})
            if k: f.unlink()
        except Exception as e:
            runs.append({"error": str(e)[:120]})
    ok = [r for r in runs if "score" in r]
    med = {m: statistics.median([r[m] for r in ok]) for m in ("score", "lcp", "tbt", "cls", "bootup", "mainthread")} if ok else {}
    res["lighthouse"][path] = {"median": med, "runs": runs}

CLS = ("window.__cls=0;window.__sh=[];new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput){window.__cls+=e.value;"
       "window.__sh.push([Math.round(e.value*1000)/1000,(e.sources||[]).map(s=>(s.node?(s.node.id||s.node.className||s.node.nodeName).toString().slice(0,30):'')"
       "+' '+Math.round(s.previousRect.y)+'>'+Math.round(s.currentRect.y)+' h'+Math.round(s.previousRect.height)+'>'+Math.round(s.currentRect.height)).slice(0,3)])}}})"
       ".observe({type:'layout-shift',buffered:true});")
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((390, 844), (768, 1024), (1440, 900)):
        for path in CLS_PAGES:
            vals, worst = [], None
            for k in range(3):
                ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 1000 else 1, is_mobile=w < 1000, has_touch=w < 1000, locale="ar")
                ctx.add_init_script(CLS); pg = ctx.new_page()
                pg.goto(BASE + path, wait_until="load"); pg.wait_for_timeout(4500)
                v, sh = pg.evaluate("() => [Math.round(window.__cls*1000)/1000, window.__sh.slice(0,6)]")
                vals.append(v)
                if worst is None or v > worst[0]: worst = (v, sh)
                ctx.close()
            res["cls"][f"{path} {w}"] = {"median": statistics.median(vals), "runs": vals, "worst_sources": worst[1]}
    b.close()

for rel in ("index.html", "ui-part2.css", "app-core.js", "app.bundle.css", "seo.bundle.css", "styles.css", "app-feel.css", "home-hub.js", "scene-alive.js", "ui-refresh.js", "seo-core.js", "data.js"):
    f = ROOT / rel
    if f.exists():
        raw = f.read_bytes(); res["bytes"][rel] = [len(raw), len(gzip.compress(raw, 9))]

json.dump(res, open(OUT / "perf.json", "w"), ensure_ascii=False, indent=1)
for k, v in res["lighthouse"].items(): print("LH", k, v["median"])
for k, v in res["cls"].items(): print("CLS", k, v["median"], v["runs"])
