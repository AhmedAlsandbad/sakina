"""Station schedules (row 9): the official schedule sites are single-page apps, so open them in a browser in CI, keep the
JSON they load (URL and a sample), the rendered text and the links, to find where each schedule comes from."""
import json, sys, os
from playwright.sync_api import sync_playwright
out = sys.argv[2]; os.makedirs(f"{out}/sched", exist_ok=True)
PAGES = {"cairo": "https://misrquran.gov.eg/", "riyadh": "https://radioplus.sba.sa/ar/program-grid/4", "admn": "https://www.admn.ae/ar/our-brands"}
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for k, u in PAGES.items():
        ctx = b.new_context(locale="ar", timezone_id="Asia/Dubai", viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
        js = []
        def on_resp(r, js=js):
            try:
                ct = r.headers.get("content-type", "")
                if ("json" in ct or "misrquran" in r.url and r.request.resource_type in ("xhr", "fetch")) and len(js) < 80: js.append({"url": r.url, "status": r.status, "body": r.text()[:(200000 if "program_grid" in r.url or "misrquran" in r.url else 3000)]})
            except Exception: pass
        pg.on("response", on_resp)
        try:
            pg.goto(u, wait_until="domcontentloaded", timeout=90000); pg.wait_for_timeout(12000)
            links = pg.evaluate("[...document.querySelectorAll('a')].map(a => [a.textContent.trim().slice(0, 40), a.href]).filter(x => x[0])")
            text = pg.evaluate("document.body.innerText")[:12000]
            pg.screenshot(path=f"{out}/sched/{k}.png", full_page=True)
            for t, h in links:
                if any(w in t for w in ("جدول", "الخريطة", "البرامج", "خريطة", "القرآن")) and h.startswith("http"):
                    try:
                        pg.goto(h, wait_until="networkidle", timeout=60000); pg.wait_for_timeout(4000)
                        text += "\n\n==== " + h + "\n" + pg.evaluate("document.body.innerText")[:16000]
                        pg.screenshot(path=f"{out}/sched/{k}-2.png", full_page=True)
                    except Exception as e: text += f"\n follow {h} {e}"
                    break
            res[k] = {"links": links[:150], "text": text, "json": js}
        except Exception as e:
            res[k] = {"error": str(e)[:300], "json": js}
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/sched/sched.json", "w"), indent=1, ensure_ascii=False)
print("ok")
