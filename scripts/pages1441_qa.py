"""Row 127: which ayat each page of the main reader's art holds. Opens the site, and inside it reads the same page
SVGs the reader draws (sourceBase in app-core.js), listing the ayah outlines on each page. Pages: those where the
1441H table differs from mushaf-data.js (1405H), plus their neighbours."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
PAGES = sorted({q for p in [120,121,122,123,144,145,531,532,533,534,564,565,567,568,569,570,575,576,583,584,585,586,587,588,589,590,591,592,593,594,595,596,597,598,599,600] for q in (p - 1, p, p + 1)})
JS = """async (pages) => { const base = "https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc/"; const res = {};
  for (const n of pages) { try { const t = await (await fetch(base + String(n).padStart(3, "0") + ".svg")).text();
    const d = new DOMParser().parseFromString(t, "image/svg+xml"); const a = [...d.querySelectorAll(".ayahPolygon")].map(p => [+p.getAttribute("surah"), +p.getAttribute("ayah")]);
    const k = a.map(x => x[0] * 1000 + x[1]); res[n] = k.length ? [Math.floor(Math.min(...k) / 1000), Math.min(...k) % 1000, Math.floor(Math.max(...k) / 1000), Math.max(...k) % 1000, new Set(k).size] : null; } catch (e) { res[n] = String(e); } }
  return res; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto(base + "/?quran=read#quran", wait_until="load"); pg.wait_for_timeout(1500)
    res = pg.evaluate(JS, PAGES); b.close()
json.dump(res, open(f"{out}/pages1441.json", "w"), ensure_ascii=False); print(json.dumps(res)[:2000])
