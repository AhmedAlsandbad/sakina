"""Row 105 (Dec 28, his iPhone: «الموقع بيفتح ببطء»): where the time goes when a page opens on a phone.

1. Lighthouse, mobile profile, median of 3: the live site (real server and CDN) and this build served locally the way
   GitHub Pages serves it (gzip): score, first paint, LCP, blocking time, server response, the LCP element and its
   phases, render-blocking files, script time per file, fonts, bytes by type
2. first visit and return visit (service worker in place) in Chromium with a slow phone: 4x CPU, 1.6 Mb/s, 150 ms:
   first paint, LCP, requests and bytes that went to the network

    python scripts/speed_probe.py BASE_URL OUT_DIR   (BASE_URL is ignored: the local gzip server is used)"""
import json, sys, subprocess, statistics, pathlib, gzip, time
OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent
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
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8012), functools.partial(GzHandler, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
LOCAL, LIVE = "http://127.0.0.1:8012", "https://sakinaquran.net"
PAGES = ["/", "/quran/", "/surahs/al-kahf/", "/adhkar/", "/radio/"]
res = {"lighthouse": {}, "visits": {}}

def lh(url, f):
    subprocess.run(["npx", "--yes", "lighthouse@12", url, "--quiet", "--only-categories=performance", "--output=json", f"--output-path={f}",
                    "--chrome-flags=--headless=new --no-sandbox"], capture_output=True, timeout=300)
    j = json.load(open(f)); a = j["audits"]
    def items(k): return ((a.get(k) or {}).get("details") or {}).get("items") or []
    el = items("largest-contentful-paint-element")
    phases = el[1]["items"] if len(el) > 1 and isinstance(el[1], dict) and "items" in el[1] else []
    node = el[0]["items"][0]["node"]["snippet"][:140] if el and el[0].get("items") else ""
    rs = {x["resourceType"]: [x.get("requestCount"), round(x.get("transferSize", 0) / 1024)] for x in items("resource-summary")}
    return {"score": round(j["categories"]["performance"]["score"] * 100), "fcp": round(a["first-contentful-paint"]["numericValue"]),
            "lcp": round(a["largest-contentful-paint"]["numericValue"]), "tbt": round(a["total-blocking-time"]["numericValue"]),
            "si": round(a["speed-index"]["numericValue"]), "ttfb": round((a.get("server-response-time") or {}).get("numericValue", 0)),
            "lcp_el": node, "phases": [[p.get("phase"), round(p.get("timing", 0))] for p in phases],
            "blocking": [[x["url"].split("/")[-1][:40], round(x.get("wastedMs", 0))] for x in items("render-blocking-resources")][:8],
            "scripts": sorted([[x["url"].split("/")[-1][:40], round(x.get("total", 0))] for x in items("bootup-time")], key=lambda r: -r[1])[:8],
            "fonts": [x["url"].split("/")[-1][:40] for x in items("network-requests") if x.get("resourceType") == "Font"],
            "bytes": rs}

for base, tag in ((LIVE, "live"), (LOCAL, "build")):
    for path in PAGES:
        runs = []
        for k in range(3):
            try: runs.append(lh(base + path, OUT / f"lh-{tag}{path.replace('/', '_')}{k}.json"))
            except Exception as e: runs.append({"error": str(e)[:160]})
        ok = [r for r in runs if "score" in r]
        med = {m: statistics.median([r[m] for r in ok]) for m in ("score", "fcp", "lcp", "tbt", "si", "ttfb")} if ok else {}
        mid = sorted(ok, key=lambda r: r["lcp"])[len(ok) // 2] if ok else {}
        res["lighthouse"][f"{tag} {path}"] = {"median": med, "detail": {k: mid.get(k) for k in ("lcp_el", "phases", "blocking", "scripts", "fonts", "bytes")}}
        print("LH", tag, path, med, flush=True)

VIT = ("window.__v={fcp:0,lcp:0};new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.name==='first-contentful-paint')window.__v.fcp=e.startTime}}).observe({type:'paint',buffered:true});"
       "new PerformanceObserver(l=>{for(const e of l.getEntries())window.__v.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});")
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    for base, tag in ((LIVE, "live"), (LOCAL, "build")):
        for path in PAGES:
            rows = []
            for k in range(2):
                ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True, locale="ar")
                ctx.add_init_script(VIT); pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
                cdp.send("Network.enable"); cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200000, "uploadThroughput": 90000})
                cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                one = {}
                for visit in ("first", "return"):
                    net = {"n": 0, "kb": 0}
                    def on_resp(r, net=net):
                        try:
                            if not r.from_service_worker:
                                net["n"] += 1; net["kb"] += int(r.headers.get("content-length", "0") or 0) / 1024
                        except Exception: pass
                    pg.on("response", on_resp)
                    t0 = time.time(); pg.goto(base + path, wait_until="load"); load = round((time.time() - t0) * 1000)
                    pg.wait_for_timeout(5000)
                    v = pg.evaluate("() => window.__v")
                    one[visit] = {"fcp": round(v["fcp"]), "lcp": round(v["lcp"]), "load": load, "net_requests": net["n"], "net_kb": round(net["kb"])}
                    pg.remove_listener("response", on_resp)
                    if visit == "first": pg.wait_for_timeout(4000)  # let the service worker install and cache
                rows.append(one); ctx.close()
            res["visits"][f"{tag} {path}"] = rows
            print("VISIT", tag, path, rows, flush=True)
    b.close()
json.dump(res, open(OUT / "speed.json", "w"), ensure_ascii=False, indent=1)
