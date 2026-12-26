"""Station schedules (row 9), round 3: how the official Cairo schedule is requested (method, body, headers, CORS), how
their app calls it, whether a page on another site may read it, and the Abu Dhabi station's own page on admn.ae."""
import json, sys, os, re, urllib.request
from playwright.sync_api import sync_playwright
out = sys.argv[2]; os.makedirs(f"{out}/sched", exist_ok=True)
res = {"cairo_req": [], "cairo_js": [], "cors": {}, "admn": {}}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(locale="ar", timezone_id="Asia/Dubai"); pg = ctx.new_page()
    def on_resp(r):
        if "RadioProgrammeSchedule" in r.url:
            try:
                rq = r.request
                res["cairo_req"].append({"url": r.url, "method": rq.method, "post": rq.post_data, "req_headers": rq.headers, "resp_headers": r.headers, "len": len(r.text())})
            except Exception as e: res["cairo_req"].append({"err": str(e)})
        if re.search(r"/js/app\.[0-9a-f]+\.js", r.url):
            try:
                t = r.text()
                for m in re.finditer("RadioProgrammeSchedule", t): res["cairo_js"].append(t[max(0, m.start() - 600): m.end() + 600])
            except Exception as e: res["cairo_js"].append(str(e))
    pg.on("response", on_resp)
    try: pg.goto("https://misrquran.gov.eg/", wait_until="domcontentloaded", timeout=90000); pg.wait_for_timeout(15000)
    except Exception as e: res["cairo_err"] = str(e)[:300]
    # can a page on another origin read it? (what a visitor's browser would do from sakinaquran.net)
    for k, u in {"cairo": "https://api.misrquran.gov.eg/api/RadioProgrammeSchedule/GetByDay", "riyadh": "https://saudiradio.faulio.com/api/v1/pageblocks/vod_program_grid/4"}.items():
        try:
            pg.goto("https://example.com/", wait_until="load", timeout=60000)
            res["cors"][k] = pg.evaluate("async (u) => { try { const r = await fetch(u); const t = await r.text(); return { ok: r.ok, status: r.status, len: t.length }; } catch (e) { return { error: String(e) }; } }", u)
        except Exception as e: res["cors"][k] = {"err": str(e)[:200]}
    # plain server-side fetch, as a daily job would do
    for k, u in {"cairo": "https://api.misrquran.gov.eg/api/RadioProgrammeSchedule/GetByDay", "riyadh": "https://saudiradio.faulio.com/api/v1/pageblocks/vod_program_grid/4"}.items():
        try:
            rq = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
            with urllib.request.urlopen(rq, timeout=30) as r: res["server_" + k] = {"status": r.status, "len": len(r.read())}
        except Exception as e: res["server_" + k] = {"err": str(e)[:200]}
    try:
        pg.goto("https://www.admn.ae/ar/brand/4197608/", wait_until="domcontentloaded", timeout=90000); pg.wait_for_timeout(8000)
        res["admn"]["url"] = pg.url
        res["admn"]["text"] = pg.evaluate("document.body.innerText")[:8000]
        res["admn"]["links"] = pg.evaluate("[...document.querySelectorAll('a')].map(a => [a.textContent.trim().slice(0, 50), a.href]).filter(x => x[0])")[:120]
        pg.screenshot(path=f"{out}/sched/admn-brand.png", full_page=True)
    except Exception as e: res["admn"]["err"] = str(e)[:300]
    b.close()
json.dump(res, open(f"{out}/sched/sched.json", "w"), indent=1, ensure_ascii=False)
print("ok")
