"""Audio health check (audit A6/A7/A10).

Recitations: every Hafs moshaf in the mp3quran catalogue plus the site's own CUSTOM_RECITERS, one URL per
surah. Each URL gets one small Range request (first 4 KB); it passes only if real MPEG audio bytes come
back (ID3 tag or an MPEG frame header). Time to first byte is kept, so slow sources show up.
A daily run checks one seventh of the URLs (by a stable hash), so each URL is checked once a week and
the hosts see little load; "--all" checks everything.

Stations: the main stations in data.js and the mp3quran radios. HLS streams are followed to a real
media segment and its bytes are checked; other streams must return audio bytes.

Nothing is removed automatically: the output is a report (JSON + Markdown)."""
import json, re, sys, time, zlib, datetime, urllib.request, urllib.parse, concurrent.futures as cf

ALL = "--all" in sys.argv
OUT = sys.argv[1]
UA = {"User-Agent": "Mozilla/5.0 (sakina audio health check)"}

def req(url, rng=None, timeout=25, limit=65536):
    h = dict(UA)
    if rng: h["Range"] = rng
    t0 = time.time()
    r = urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout)
    body = r.read(limit)
    return r.status, dict(r.headers), body, time.time() - t0, r.geturl()

def is_mpeg(b):
    if b[:3] == b"ID3": return True
    for i in range(min(len(b) - 1, 4096)):
        if b[i] == 0xFF and (b[i + 1] & 0xE0) == 0xE0 and (b[i + 1] & 0x06) != 0: return True
    return False

def is_media(b):
    if is_mpeg(b): return True
    if len(b) > 188 and b[0] == 0x47 and b[188] == 0x47: return True          # MPEG-TS
    if b[:4] == b"OggS" or b[4:8] == b"ftyp": return True
    for i in range(min(len(b) - 1, 4096)):
        if b[i] == 0xFF and (b[i + 1] & 0xF6) == 0xF0: return True               # AAC ADTS
    return False

def check_file(url):
    last = None
    for attempt in range(2):
        try:
            st, h, b, dt, _ = req(url, rng="bytes=0-4095", timeout=30, limit=4096)
            ok = st in (200, 206) and is_mpeg(b)
            return {"url": url, "ok": ok, "status": st, "secs": round(dt, 1), "range": st == 206, "why": "" if ok else "no audio bytes",
                    "attempts": attempt + 1}
        except Exception as e:
            last = str(e)[:90]
            time.sleep(2)
    return {"url": url, "ok": False, "status": None, "secs": None, "why": last, "attempts": 2}

def check_stream(name, url):
    try:
        st, h, b, dt, final = req(url, timeout=20, limit=65536)
        txt = b[:2000].decode("utf-8", "ignore")
        if "#EXTM3U" in txt:
            base = final
            lines = [l.strip() for l in b.decode("utf-8", "ignore").splitlines() if l.strip() and not l.startswith("#")]
            if not lines: return {"name": name, "url": url, "ok": False, "why": "empty playlist", "secs": round(dt, 1)}
            nxt = urllib.parse.urljoin(base, lines[0])
            if ".m3u8" in nxt:  # variant playlist -> media playlist
                st, h, b, dt2, final = req(nxt, timeout=20); base = final
                segs = [l.strip() for l in b.decode("utf-8", "ignore").splitlines() if l.strip() and not l.startswith("#")]
                if not segs: return {"name": name, "url": url, "ok": False, "why": "empty media playlist", "secs": round(dt, 1)}
                nxt = urllib.parse.urljoin(base, segs[-1])
            st, h, seg, dt3, _ = req(nxt, timeout=20, limit=65536)
            ok = is_media(seg)
            return {"name": name, "url": url, "ok": ok, "kind": "hls", "status": st, "secs": round(dt, 1), "why": "" if ok else "segment has no audio"}
        ok = st in (200, 206) and is_media(b)
        return {"name": name, "url": url, "ok": ok, "kind": "stream", "status": st, "secs": round(dt, 1), "why": "" if ok else "no audio bytes"}
    except urllib.error.HTTPError as e:
        return {"name": name, "url": url, "ok": False, "status": e.code, "why": "HTTP %d" % e.code}
    except Exception as e:
        return {"name": name, "url": url, "ok": False, "why": str(e)[:90]}

# ---- collect recitation URLs ----
def jget(u):
    return json.loads(req(u, timeout=60, limit=50_000_000)[2].decode("utf-8"))

urls = []  # (reciter, moshaf, url)
cat = jget("https://www.mp3quran.net/api/v3/reciters?language=ar").get("reciters", [])
for r in cat:
    for m in r.get("moshaf", []):
        if (m.get("rewaya_id") if "rewaya_id" in m else 1) != 1: continue
        for n in (m.get("surah_list") or "").split(","):
            if n.strip().isdigit():
                urls.append((r["name"], m["name"], m["server"] + "%03d.mp3" % int(n)))
import subprocess
js = r"""const fs=require('fs');const s=fs.readFileSync('app-core.js','utf8');const i=s.indexOf('const CUSTOM_RECITERS');
const j=s.indexOf('\n];',i);const k=s.indexOf('function clipSet');eval(s.slice(k,s.indexOf('\n}\n',k)+2));const C=eval(s.slice(i+'const CUSTOM_RECITERS ='.length,j+2));
const surahUrl=(server,files,n)=>server+((files&&files[n])||String(n).padStart(3,'0')+'.mp3');
const out=[];C.forEach(r=>r.moshaf.filter(m=>m.rewaya_id===1).forEach(m=>m.list.forEach(n=>out.push([r.name,m.type,surahUrl(m.server,m.files,n)]))));
console.log(JSON.stringify(out));"""
for name, mos, u in json.loads(subprocess.check_output(["node", "-e", js]).decode("utf-8")):
    urls.append((name, "custom · " + mos, u))
total = len(urls)
day = datetime.datetime.utcnow().weekday()
todo = urls if ALL else [u for u in urls if zlib.crc32(u[2].encode()) % 7 == day]

res = []
with cf.ThreadPoolExecutor(12) as ex:
    for (rec, mos, u), r in zip(todo, ex.map(lambda x: check_file(x[2]), todo)):
        r["reciter"] = rec; r["moshaf"] = mos; res.append(r)

# ---- stations ----
stations = json.loads(subprocess.check_output(["node", "-e",
    "global.window=global;global.SAKINA={};eval(require('fs').readFileSync('data.js','utf8'));"
    "const S=(window.SAKINA||SAKINA).STATIONS||[];console.log(JSON.stringify(S.map(s=>[s.id,s.full||s.name,s.url,!!s.down])))"]).decode("utf-8"))
stations = [(i, n, u) for i, n, u, d in stations if u]
radios = jget("https://www.mp3quran.net/api/v3/radios?language=ar").get("radios", [])
st_list = [(n, u) for _, n, u in stations] + [(r["name"], r["url"]) for r in radios if r.get("url")]
def check_station(name, url):
    r = check_stream(name, url)
    if not r["ok"] and "backup.qurango.net" in url:   # the player tries the primary host too
        r2 = check_stream(name, url.replace("backup.qurango.net", "qurango.net"))
        if r2["ok"]: r2["note"] = "backup host failed (%s), primary host works, as the player does" % r.get("why"); return r2
    return r
with cf.ThreadPoolExecutor(8) as ex:
    st_res = list(ex.map(lambda x: check_station(*x), st_list))

broken = [r for r in res if not r["ok"]]
slow = [r for r in res if r["ok"] and r["secs"] and r["secs"] > 10]
retried = [r for r in res if r["ok"] and r.get("attempts", 1) > 1]
by_rec = {}
for r in broken: by_rec.setdefault(r["reciter"], []).append(r["url"].rsplit("/", 1)[-1])
report = {"when": datetime.datetime.utcnow().isoformat() + "Z", "mode": "all" if ALL else "weekday %d" % day,
          "recitation_urls_total": total, "checked": len(res), "ok": len(res) - len(broken), "broken": len(broken),
          "slow_over_10s": len(slow), "ok_after_retry": len(retried),
          "broken_by_reciter": {k: v[:20] + (["+%d more" % (len(v) - 20)] if len(v) > 20 else []) for k, v in sorted(by_rec.items(), key=lambda x: -len(x[1]))},
          "slow_hosts": {}, "stations_checked": len(st_res), "stations_ok": sum(1 for r in st_res if r["ok"]),
          "stations_broken": [r for r in st_res if not r["ok"]]}
for r in slow:
    host = urllib.parse.urlparse(r["url"]).hostname; report["slow_hosts"][host] = report["slow_hosts"].get(host, 0) + 1
json.dump({"report": report, "files": broken + slow, "stations": st_res}, open(OUT, "w"), ensure_ascii=False, indent=1)
md = ["# Audio health (%s)" % report["when"], "",
      "- Recitation URLs in the site: %d; checked this run: %d (%s)" % (total, len(res), report["mode"]),
      "- Working: %d · broken: %d · slow over 10 s: %d · worked only on the second try: %d" % (report["ok"], len(broken), len(slow), len(retried)),
      "- Stations checked: %d · working: %d" % (len(st_res), report["stations_ok"]), "",
      "## Broken recitations by reciter (nothing is removed automatically)"]
md += ["- %s: %d files (%s)" % (k, len(v), ", ".join(v[:8])) for k, v in by_rec.items()] or ["- none"]
md += ["", "## Slow hosts"] + (["- %s: %d files" % kv for kv in report["slow_hosts"].items()] or ["- none"])
md += ["", "## Stations not working"] + (["- %s: %s" % (r["name"], r["why"]) for r in report["stations_broken"]] or ["- none"])
open(OUT.replace(".json", ".md"), "w").write("\n".join(md) + "\n")
print("\n".join(md[:8]))
