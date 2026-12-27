"""Row 72 (Dec 27): where every cdn.mp3quran.net/audio/<slug>/r<N>/<NNN>.mp3 link on the site really ends.

The cdn address redirects to a reciter's own folder on serverX.mp3quran.net. A link whose final folder differs from
the folder most of the same slug's links end in has gone to another recording (another reciter or another edition).
It also reads the mp3quran catalogue so each final folder can be named.

    python scripts/cdn_redirects.py OUT_DIR
Writes OUT_DIR/cdn.json (every link, final address, verdict) and prints the outliers."""
import json, re, sys, pathlib, collections, urllib.request, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (sakina link check)", "Range": "bytes=0-1"}
RX = re.compile(r'https://cdn\.mp3quran\.net/audio/[a-z0-9-]+/r\d+/\d{3}\.mp3')

pages = collections.defaultdict(set)
for p in ROOT.rglob("*.html"):
    if any(x in p.parts for x in (".git", "node_modules", "out")): continue
    for u in set(RX.findall(p.read_text(encoding="utf-8", errors="ignore"))):
        pages[u].add(str(p.relative_to(ROOT)))
for p in list(ROOT.glob("*.js")) + list((ROOT / "scripts" / "data").glob("*.json")):
    for u in set(RX.findall(p.read_text(encoding="utf-8", errors="ignore"))):
        pages[u].add(str(p.relative_to(ROOT)))

def final(u):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30)
        return u, r.geturl(), r.status
    except Exception as e:
        return u, "", str(e)[:80]

with cf.ThreadPoolExecutor(12) as ex:
    res = {u: (f, s) for u, f, s in ex.map(final, sorted(pages))}

# name the folders from the catalogue
names = {}
try:
    cat = json.load(urllib.request.urlopen(urllib.request.Request("https://mp3quran.net/api/v3/reciters?language=ar", headers={"User-Agent": UA["User-Agent"]}), timeout=40))
    for r in cat.get("reciters", []):
        for m in r.get("moshaf", []):
            names[m.get("server", "").rstrip("/") + "/"] = r.get("name", "") + " · " + m.get("name", "")
except Exception as e:
    names["_error"] = str(e)[:120]

def folder(f): return f.rsplit("/", 1)[0] + "/" if f else ""
by = collections.defaultdict(list)
for u, (f, s) in res.items():
    slug = "/".join(u.split("/")[4:6])
    by[slug].append((u, folder(f)))
rows, bad = [], []
for slug, lst in sorted(by.items()):
    c = collections.Counter(fo for _, fo in lst if fo)
    main = c.most_common(1)[0][0] if c else ""
    for u, fo in lst:
        f, s = res[u]
        v = "ok" if fo and fo == main else ("unreachable" if not fo else "other-folder")
        row = {"url": u, "final": f, "status": s, "folder": fo, "folder_name": names.get(fo, ""), "slug_main": main,
               "slug_main_name": names.get(main, ""), "verdict": v, "pages": sorted(pages[u])}
        rows.append(row)
        if v != "ok": bad.append(row)
json.dump({"count": len(rows), "bad": bad, "rows": rows, "catalog_error": names.get("_error")}, open(OUT / "cdn.json", "w"), ensure_ascii=False, indent=1)
print("links", len(rows), "not ok", len(bad))
for b in bad: print(b["verdict"], b["url"], "->", b["final"], b["folder_name"], "| expected", b["slug_main_name"], "|", len(b["pages"]), "pages")

# Reciter hubs play base + NNN.mp3 for all 114 surahs (seo-core.js recAll). For every base, list the surahs whose
# address ends in the base's own recording, so the player can skip the rest instead of playing another reciter.
BASE_RX = re.compile(r'data-server="(https://[^"]+/)"')
bases = set()
for p in ROOT.rglob("index.html"):
    if any(x in p.parts for x in (".git", "out")): continue
    bases.update(BASE_RX.findall(p.read_text(encoding="utf-8", errors="ignore")))
jobs = [(b, n) for b in sorted(bases) for n in range(1, 115)]
def fin(job):
    b, n = job; u, f, s = final(b + "%03d.mp3" % n); return b, n, f, s
with cf.ThreadPoolExecutor(16) as ex:
    out = list(ex.map(fin, jobs))
have, other = collections.defaultdict(list), collections.defaultdict(list)
for b, n, f, s in out:
    if "cdn.mp3quran.net/" in b:
        ok = bool(f) and f.split("/")[4] == b.split("/")[4] and f.split("/")[5] == b.split("/")[5]
    else:  # a server or archive folder: the file must be there, under the same folder, with no error
        ok = bool(f) and str(s) in ("200", "206") and (f.startswith(b) or "archive.org" in b)
    if ok: have[b].append(n)
    else: other[b].append([n, f, str(s)])
json.dump({"have": {b: sorted(v) for b, v in have.items()}, "other": other, "bases": sorted(bases)}, open(OUT / "cdn-bases.json", "w"), ensure_ascii=False, indent=0)
print("bases", len(bases), "surah links", len(out))
for b in sorted(bases): print(b, "own", len(have[b]), "elsewhere", len(other[b]))
