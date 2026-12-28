"""The 604 drawn mushaf pages: the real viewBox and the real ink box of each (from pixels), so the full-screen
page can use the whole width and never cut a line."""
import json, sys, concurrent.futures as cf, urllib.request, time
from playwright.sync_api import sync_playwright
out = sys.argv[1]
U = "https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc/%03d.svg"
def get(n):
    for i in range(4):
        try: return n, urllib.request.urlopen(urllib.request.Request(U % n, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read().decode("utf-8")
        except Exception as e: err = str(e); time.sleep(1.5)
    return n, "ERR " + err
JS = r"""async ({t, W}) => {
  const d = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
  const vb = (d.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number), wh = [d.getAttribute('width'), d.getAttribute('height')];
  const polys = [...d.querySelectorAll('.ayahPolygon')]; const cls = {}; d.querySelectorAll('*').forEach(e => { const k = e.localName + '.' + (e.getAttribute('class') || ''); cls[k] = (cls[k] || 0) + 1; });
  polys.forEach(p => p.remove());
  const H = Math.round(W * vb[3] / vb[2]); d.setAttribute('width', W); d.setAttribute('height', H);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(d)); await im.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H);
  const a = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (a[(y * W + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const k = vb[2] / W; return { vb, wh, n: polys.length, cls: Object.keys(cls).slice(0, 12).map(z => z + ':' + cls[z]), ink: [vb[0] + x0 * k, vb[1] + y0 * k, vb[0] + (x1 + 1) * k, vb[1] + (y1 + 1) * k].map(v => +v.toFixed(2)) }; }"""
res, bytes_ = {}, {}
with cf.ThreadPoolExecutor(6) as ex: txt = dict(ex.map(get, range(1, 605)))
bad = [n for n, t in txt.items() if t.startswith("ERR")]
print("bad", bad[:10], len(bad))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto("about:blank")
    for n in range(1, 605):
        if n in bad: continue
        r = pg.evaluate(JS, {"t": txt[n], "W": 700}); bytes_[n] = len(txt[n].encode())
        if n not in (1, 2, 50, 77, 170, 293, 604): r.pop("cls"); r.pop("wh")
        res[n] = r
json.dump({"pages": res, "bytes": [min(bytes_.values()), max(bytes_.values()), sum(bytes_.values()) // len(bytes_)]}, open(out + "/pages.json", "w"))
import os; os.makedirs(out + "/svg", exist_ok=True)
for n in (1, 2, 77, 170, 604): open(out + "/svg/%03d.svg" % n, "w").write(txt[n])
