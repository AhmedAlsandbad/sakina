#!/usr/bin/env python3
"""Automatable content-accuracy checks for the release (audit part 3, §34).

Runs in GitHub Actions, where the outside sources are reachable:

1. Quran text: scripts/data/quran-text-uthmani.json against the Tanzil Uthmani
   download, ayah by ayah, character for character; plus the standard counts
   (114 surahs, 6236 ayahs).
2. Recitation files: for every reciter on the curated shelves, every surah file
   of its Hafs moshaf must answer, and its size must fit the surah's length
   (a file far smaller than the moshaf's usual bytes-per-letter is likely cut).
   A moshaf with 114 surahs is labelled full; fewer is «تلاوات مختارة».
3. Adhkar: every entry carries a source (data.js and the Hisn data file).
4. Prayer times: today's stored times for three cities against Aladhan, the
   same method and coordinates.

Writes qa-out/content.json. Exit code stays 0: findings are for review.
"""
from __future__ import annotations

import concurrent.futures as cf
import datetime as dt
import json
import re
import statistics
import sys
import urllib.request
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
OUT = ROOT / "qa-out"
UA = {"User-Agent": "sakina-content-qa/1.0"}
TANZIL = "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true&marks=true&sajdah=true&rub=false&tatweel=true"
MP3Q = "https://mp3quran.net/api/v3/reciters?language=ar"


def get(url: str, timeout: int = 40, method: str = "GET"):
    req = urllib.request.Request(url, headers=UA, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, dict(r.headers), (r.read() if method == "GET" else b"")


def quran_text() -> dict:
    src = json.loads((DATA / "quran-text-uthmani.json").read_text(encoding="utf-8"))
    ours = {(s["number"], a["n"]): a["text"] for s in src["surahs"] for a in s["ayahs"]}
    res = {"surahs": len(src["surahs"]), "ayahs": len(ours), "counts_ok": len(src["surahs"]) == 114 and len(ours) == 6236}
    try:
        _, _, body = get(TANZIL, 90)
        theirs = {}
        for line in body.decode("utf-8").splitlines():
            m = re.match(r"^(\d+)\|(\d+)\|(.*)$", line.strip("\ufeff"))
            if m: theirs[(int(m[1]), int(m[2]))] = m[3]
        diff = [k for k in ours if theirs.get(k) != ours[k]]
        import unicodedata
        def loose(t):  # same letters and marks, ignoring Unicode form, tatweel, pause/sajda signs and spacing
            t = unicodedata.normalize("NFC", t or "")
            t = re.sub(r"[\u0640\u06D6-\u06DC\u06DE\u06E9\u200f\u200e]", "", t)
            return re.sub(r"\s+", " ", t).strip()
        loose_diff = [k for k in ours if loose(theirs.get(k)) != loose(ours[k])]
        def cps(t): return " ".join(f"{ord(c):04X}" for c in (t or "")[:40])
        sample = [{"ayah": f"{s}:{a}", "ours": cps(ours[(s, a)]), "tanzil": cps(theirs.get((s, a)))} for s, a in diff[:2]]
        res.update(source="tanzil.net Uthmani", compared=len(theirs), mismatches=len(diff), loose_mismatches=len(loose_diff),
                   first=[f"{s}:{a}" for s, a in diff[:10]], first_loose=[f"{s}:{a}" for s, a in loose_diff[:10]], sample=sample)
    except Exception as e:  # report, never guess
        res.update(source="tanzil.net Uthmani", error=str(e)[:200])
    return res


def recitations() -> dict:
    app = (ROOT / "app-core.js").read_text(encoding="utf-8")
    ids = [int(x) for x in re.findall(r"-?\d+", " ".join(re.findall(r'key: "(?:greats|pioneers)".*?ids: \[([^\]]*)\]', app, re.S)))]
    ids = [i for i in ids if i > 0]
    letters = {}
    src = json.loads((DATA / "quran-text-uthmani.json").read_text(encoding="utf-8"))
    for s in src["surahs"]:
        letters[s["number"]] = sum(len(re.sub(r"[^\u0621-\u064A]", "", a["text"])) for a in s["ayahs"])
    try:
        _, _, body = get(MP3Q, 60)
        cat = {r["id"]: r for r in json.loads(body)["reciters"]}
    except Exception as e:
        return {"error": str(e)[:200]}
    jobs, out = [], {"reciters": [], "missing_ids": [i for i in ids if i not in cat]}
    for rid in ids:
        r = cat.get(rid)
        if not r: continue
        ms = [m for m in r["moshaf"] if "حفص" in m["name"]] or r["moshaf"][:1]
        m = ms[0]
        nums = [int(x) for x in m["surah_list"].split(",") if x]
        row = {"id": rid, "name": r["name"], "moshaf": m["name"], "surahs": len(nums), "label": "المصحف كاملًا" if len(nums) == 114 else "تلاوات مختارة", "bad": [], "small": []}
        out["reciters"].append(row)
        for n in nums:
            jobs.append((row, n, m["server"] + str(n).zfill(3) + ".mp3"))

    def head(job):
        row, n, url = job
        try:
            st, h, _ = get(url, 30, "HEAD")
            return row, n, st, int(h.get("Content-Length") or 0)
        except Exception as e:
            return row, n, str(e)[:60], 0
    sizes: dict[int, list] = {}
    with cf.ThreadPoolExecutor(24) as ex:
        for row, n, st, size in ex.map(head, jobs):
            if st != 200 or not size: row["bad"].append([n, st]); continue
            sizes.setdefault(row["id"], []).append((n, size))
    for row in out["reciters"]:
        pts = sizes.get(row["id"], [])
        if len(pts) < 5: continue
        ratio = statistics.median(size / letters[n] for n, size in pts if letters[n] > 300)
        for n, size in pts:
            if letters[n] > 300 and size / letters[n] < ratio * 0.35: row["small"].append(n)
    # A small file can be a lower bitrate, not a cut recitation: read the first MP3 frame header of
    # each suspect and compare seconds per letter with the reciter's other files.
    BR = {1: 32, 2: 40, 3: 48, 4: 56, 5: 64, 6: 80, 7: 96, 8: 112, 9: 128, 10: 160, 11: 192, 12: 224, 13: 256, 14: 320}
    def kbps(url):
        try:
            req = urllib.request.Request(url, headers={**UA, "Range": "bytes=0-65535"})
            b = urllib.request.urlopen(req, timeout=30).read()
            i = 0
            if b[:3] == b"ID3":
                i = 10 + ((b[6] & 0x7f) << 21 | (b[7] & 0x7f) << 14 | (b[8] & 0x7f) << 7 | (b[9] & 0x7f))
            for j in range(i, min(len(b) - 4, i + 40000)):
                if b[j] == 0xFF and (b[j + 1] & 0xE6) == 0xE2:
                    return BR.get(b[j + 2] >> 4)
        except Exception:
            return None
    for row in out["reciters"]:
        if not row["small"]: continue
        pts = dict(sizes.get(row["id"], []))
        base = [n for n in pts if n not in row["small"] and letters[n] > 300][:3]
        server = next((j[2].rsplit("/", 1)[0] + "/" for j in jobs if j[0] is row), "")
        ref = [(n, kbps(server + str(n).zfill(3) + ".mp3")) for n in base]
        ref_sec = [pts[n] * 8 / (k * 1000) / letters[n] for n, k in ref if k]
        row["checked"] = []
        for n in row["small"]:
            k = kbps(server + str(n).zfill(3) + ".mp3")
            sec = round(pts[n] * 8 / (k * 1000)) if k else None
            ratio = round((sec / letters[n]) / statistics.median(ref_sec), 2) if sec and ref_sec else None
            row["checked"].append({"surah": n, "kbps": k, "seconds": sec, "pace_vs_reciter": ratio,
                                   "verdict": "likely cut" if ratio is not None and ratio < 0.5 else ("lower bitrate, length fits" if ratio else "unknown")})
    # Saving for offline listening fetches the file with mode "cors": a host that sends no
    # Access-Control-Allow-Origin for the site cannot be saved, so check one file per host.
    hosts = {}
    for _, _, url in jobs: hosts.setdefault(url.split("/")[2], url)
    # reciters outside the mp3quran catalogue (archive.org uploads): first listed surah of each
    for srv, lst in re.findall(r'server: "(https://[^"]+/)",\s*list: \[(\d+)', app):
        hosts.setdefault(srv.split("/")[2] + "/" + srv.split("/")[4], srv + lst.zfill(3) + ".mp3")
    def cors(item):
        host, url = item
        try:
            req = urllib.request.Request(url, headers={**UA, "Origin": "https://sakinaquran.net", "Range": "bytes=0-1"})
            with urllib.request.urlopen(req, timeout=30) as r:
                a = r.headers.get("Access-Control-Allow-Origin")
                return host, {"status": r.status, "allow_origin": a, "final_host": urllib.parse.urlsplit(r.geturl()).netloc, "can_save": a in ("*", "https://sakinaquran.net")}
        except Exception as e:
            return host, {"error": str(e)[:80], "can_save": False}
    with cf.ThreadPoolExecutor(8) as ex:
        out["save_offline_cors"] = dict(ex.map(cors, hosts.items()))
    out["files_checked"] = len(jobs)
    out["files_bad"] = sum(len(r["bad"]) for r in out["reciters"])
    out["files_suspect_short"] = sum(len(r["small"]) for r in out["reciters"])
    return out


def adhkar_sources() -> dict:
    data = (ROOT / "data.js").read_text(encoding="utf-8")
    block = data[data.find("SAKINA.ADHKAR = ["):]
    block = block[:block.find("];")]
    rows = re.findall(r"\{ id: \"([^\"]+)\"[^}]*?\}", block)
    nosrc = [i for i in rows if not re.search(r'id: "' + re.escape(i) + r'"[^}]*src: "[^"]+', block)]
    hisn = json.loads((DATA / "adhkar-hisn.json").read_text(encoding="utf-8"))
    missing = [(c["slug"], i) for c in hisn["categories"] for i, t in enumerate(c["texts"]) if not (t.get("reference_ar") or "").strip()]
    return {"home_adhkar": len(rows), "home_without_source": nosrc,
            "hisn_texts": sum(len(c["texts"]) for c in hisn["categories"]), "hisn_without_source": missing}


def prayer_times() -> dict:
    pt = json.loads((DATA / "prayer-times.json").read_text(encoding="utf-8"))["cities"]
    cities = json.loads((DATA / "prayer-cities.json").read_text(encoding="utf-8"))
    allc = {c["slug"]: c for c in cities["existing"] + cities["proposed"] + cities.get("added_2026_12_20", [])}
    res = []
    for slug in ("cairo", "riyadh", "dubai"):
        c, rec = allc.get(slug), pt.get(slug)
        if not c or not rec: res.append({"city": slug, "error": "not in data"}); continue
        day = next((d for d in rec["days"] if d["date"] == rec["date"]), None)
        if not day: res.append({"city": slug, "error": "no stored day " + rec["date"]}); continue
        y, m, d = rec["date"].split("-")
        url = (f"https://api.aladhan.com/v1/timings/{d}-{m}-{y}?latitude={c['latitude']}&longitude={c['longitude']}"
               f"&method={c['aladhan_method']['id']}&school={c.get('school', 0)}")
        try:
            _, _, body = get(url)
            t = json.loads(body)["data"]["timings"]
            diffs = {}
            for k in ("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"):
                if k not in day["timings"]: continue
                a = int(day["timings"][k][:2]) * 60 + int(day["timings"][k][3:5]); b = int(t[k][:2]) * 60 + int(t[k][3:5])
                if abs(a - b) > 1: diffs[k] = [day["timings"][k], t[k][:5]]
            res.append({"city": slug, "date": rec["date"], "method": c["aladhan_method"]["name_en"], "diffs_over_1_min": diffs})
        except Exception as e:
            res.append({"city": slug, "error": str(e)[:200]})
    return {"checked": res}


def main() -> int:
    OUT.mkdir(exist_ok=True)
    report = {"at": dt.datetime.utcnow().isoformat() + "Z", "quran_text": quran_text(), "adhkar": adhkar_sources(), "prayer_times": prayer_times()}
    if "--no-audio" not in sys.argv:
        report["recitations"] = recitations()
    (OUT / "content.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    short = {k: v for k, v in report.items() if k != "recitations"}
    if "recitations" in report:
        r = report["recitations"]
        short["recitations"] = {k: r.get(k) for k in ("files_checked", "files_bad", "files_suspect_short", "missing_ids", "error", "save_offline_cors")}
    print(json.dumps(short, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
