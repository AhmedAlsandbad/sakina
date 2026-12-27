"""Row 80 (Dec 27): does each station start, and if not, is it the stream or the test machine?

Two checks per station, from the CI machine:
1. raw: the stream address itself (HLS: playlist, then a media segment) must return audio bytes; time to first byte kept.
2. app: the home page plays the station in headless Chromium; time until the app says it is playing (up to 25 s).

    python scripts/stations_probe.py BASE_URL OUT_DIR
Writes OUT_DIR/stations.json."""
import json, sys, time, subprocess, pathlib, urllib.request, urllib.parse

BASE, OUT = sys.argv[1], pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"}
st = json.loads(subprocess.check_output(["node", "-e",
    "global.window=global;global.SAKINA={};eval(require('fs').readFileSync('data.js','utf8'));"
    "console.log(JSON.stringify(SAKINA.STATIONS.map(s=>[s.id,s.full,s.url])))"], cwd=ROOT).decode())

def get(u, n=65536, t=15):
    t0 = time.time(); r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t)
    b = r.read(n); return r.status, r.geturl(), b, round(time.time() - t0, 2), r.headers.get("Content-Type", "")

def raw(url):
    try:
        s, f, b, ttfb, ct = get(url)
        if b"#EXTM3U" in b[:200]:
            lines = [l.strip() for l in b.decode("utf-8", "ignore").splitlines() if l.strip() and not l.startswith("#")]
            if not lines: return {"ok": False, "why": "empty playlist", "ttfb": ttfb}
            nxt = urllib.parse.urljoin(f, lines[0])
            if nxt.split("?")[0].endswith(".m3u8"):
                s2, f2, b2, _, _ = get(nxt); lines = [l.strip() for l in b2.decode("utf-8", "ignore").splitlines() if l.strip() and not l.startswith("#")]
                nxt = urllib.parse.urljoin(f2, lines[-1]) if lines else ""
            if not nxt: return {"ok": False, "why": "no segment", "ttfb": ttfb}
            s3, f3, b3, t3, ct3 = get(nxt, 4096)
            return {"ok": len(b3) > 100, "why": "hls segment %d bytes %s" % (len(b3), ct3), "ttfb": ttfb, "seg_ttfb": t3}
        return {"ok": len(b) > 1000, "why": "%d bytes %s" % (len(b), ct), "ttfb": ttfb, "final": f}
    except Exception as e:
        return {"ok": False, "why": str(e)[:160]}

res = {i: {"name": n, "url": u, "raw": raw(u)} for i, n, u in st}

try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        try:
            b = p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"]); res["_browser"] = "Google Chrome"
        except Exception:
            b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"]); res["_browser"] = "Playwright Chromium (no AAC)"
        for i, n, u in st:
            ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ar"); pg = ctx.new_page()
            try:
                pg.goto(BASE + "/", wait_until="load"); pg.wait_for_timeout(2500)
                t0 = time.time()
                pg.evaluate("id => { const b = document.querySelector('#stations .st[data-st=\"' + id + '\"]'); if (b) b.click(); }", i)
                state, waited, err = "", 0, ""
                while time.time() - t0 < 25:
                    pg.wait_for_timeout(500)
                    info = pg.evaluate("() => { const a = document.getElementById('audio'); const i = window.sakinaApp && sakinaApp.info ? sakinaApp.info() : {}; return [i.state || '', a ? a.readyState : -1, a && a.error ? a.error.code : 0, a ? a.currentTime : 0]; }")
                    state = info[0]
                    if state == "playing" and info[3] > 0.5: break
                waited = round(time.time() - t0, 1)
                res[i]["app"] = {"state": state, "ready": info[1], "mediaError": info[2], "time": round(info[3], 1), "seconds": waited}
            except Exception as e:
                res[i]["app"] = {"error": str(e)[:160]}
            ctx.close()
        b.close()
except Exception as e:
    res["_app_error"] = str(e)[:200]
json.dump(res, open(OUT / "stations.json", "w"), ensure_ascii=False, indent=1)
for i, r in res.items():
    if i.startswith("_"): print(i, r); continue
    print(i, "raw", r["raw"].get("ok"), r["raw"].get("why"), r["raw"].get("ttfb"), "| app", r.get("app"))
