"""Probe candidate reciters before adding them (run on CI, which can reach the audio hosts).
For each candidate: look for duplicates in the mp3quran catalogue and the site's own list, find it on
QuranicAudio (qaris API) and archive.org, then check 001..114 on the server: exists, size, bitrate ->
duration, and flag surahs much shorter than the reciter's own norm (excerpts)."""
import json, re, sys, struct, urllib.request, urllib.parse, concurrent.futures as cf

UA = {"User-Agent": "Mozilla/5.0 (sakina release check)"}
def get(url, rng=None, method="GET", timeout=40):
    h = dict(UA)
    if rng: h["Range"] = rng
    req = urllib.request.Request(url, headers=h, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, dict(r.headers), (r.read() if method != "HEAD" else b"")

def jget(url):
    try: return json.loads(get(url)[2].decode("utf-8", "replace"))
    except Exception as e: return {"error": str(e)}

AR_NORM = str.maketrans("أإآٱة", "اااا" + "ه")
def norm(s): return re.sub(r"\s+", " ", re.sub(r"[\u064B-\u0652\u0640]", "", (s or "")).translate(AR_NORM)).strip()

CANDS = [
  {"ar": "أحمد طاحون", "en": ["tahoun", "tahon", "tahun"], "qa": "ahmad_tahoun/mp3/"},
  {"ar": "فرمان شواني", "en": ["shawani", "farman"], "qa": "farman_shawani/mp3/"},
  {"ar": "عاصم عبد العليم", "en": ["abdulaleem", "abdul aleem", "asim abd"], "qa": "asim_abdulaleem/"},
  {"ar": "عزيز عليلي", "en": ["alili", "aziz"], "qa": "aziz_alili/"},
  {"ar": "حمد سنان", "en": ["hamad sinan", "sinan"], "qa": "hamad_sinan/"},
  {"ar": "عبد المنعم عبد المبدئ", "en": ["abdulmun3im", "abdulmubdi", "abdelmoneim"], "qa": "abdulmun3im_abdulmubdi2/"},
  {"ar": "أحمد كاسب", "en": ["kaseb", "kasib", "kassab"]},
  {"ar": "زايد العطية", "en": ["al-attiyah", "alattiyah", "attiya", "zayed"]},
  {"ar": "عبد الله شعبان", "en": ["shaaban", "shaban", "sha'ban"]},
  {"ar": "إبراهيم كشيدان", "en": ["kshidan", "kushaydan", "kashidan", "keshidan"]},
  {"ar": "عكاشة كميني", "en": ["kamini", "kemini", "okasha", "ukasha"]},
]

MPEG_BR = {1: [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320], 2: [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]}
def bitrate(buf):
    i = 0
    if buf[:3] == b"ID3":
        sz = (buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]; i = 10 + sz
    while i < len(buf) - 4:
        if buf[i] == 0xFF and (buf[i+1] & 0xE0) == 0xE0:
            ver = (buf[i+1] >> 3) & 3; lay = (buf[i+1] >> 1) & 3; bi = buf[i+2] >> 4
            if lay == 1 and 0 < bi < 15:
                tab = MPEG_BR[1] if ver == 3 else MPEG_BR[2]
                # Xing/Info VBR header -> frames count
                x = buf.find(b"Xing", i, i + 200); x = x if x >= 0 else buf.find(b"Info", i, i + 200)
                if x >= 0 and len(buf) > x + 12:
                    flags = struct.unpack(">I", buf[x+4:x+8])[0]
                    if flags & 1:
                        frames = struct.unpack(">I", buf[x+8:x+12])[0]
                        sr_i = (buf[i+2] >> 2) & 3
                        sr = [[11025,12000,8000],[0,0,0],[22050,24000,16000],[44100,48000,32000]][ver][sr_i]
                        spf = 1152 if ver == 3 else 576
                        if sr: return {"kbps": tab[bi], "vbr_secs": frames * spf / sr}
                return {"kbps": tab[bi]}
        i += 1
    return None

def probe_file(url):
    try:
        st, h, body = get(url, rng="bytes=0-65535", timeout=60)
        cr = h.get("Content-Range", ""); size = int(cr.split("/")[-1]) if "/" in cr else int(h.get("Content-Length", 0))
        br = bitrate(body) or {}
        secs = br.get("vbr_secs") or (size * 8 / (br["kbps"] * 1000) if br.get("kbps") else None)
        return {"ok": st in (200, 206), "size": size, "kbps": br.get("kbps"), "secs": round(secs) if secs else None,
                "cors": h.get("Access-Control-Allow-Origin"), "range": st == 206, "type": h.get("Content-Type")}
    except Exception as e:
        return {"ok": False, "err": str(e)[:80]}

def probe_server(server):
    with cf.ThreadPoolExecutor(12) as ex:
        res = dict(zip(range(1, 115), ex.map(lambda n: probe_file(server + "%03d.mp3" % n), range(1, 115))))
    return res

out = {"mp3quran": {}, "quranicaudio": {}, "archive": {}, "servers": {}, "reference": {}}
mq_ar = jget("https://www.mp3quran.net/api/v3/reciters?language=ar").get("reciters", [])
mq_en = jget("https://www.mp3quran.net/api/v3/reciters?language=eng").get("reciters", [])
en_by_id = {r["id"]: r["name"] for r in mq_en}
qaris = jget("https://quranicaudio.com/api/qaris")
qaris = qaris if isinstance(qaris, list) else []
out["qaris_total"] = len(qaris); out["mp3quran_total"] = len(mq_ar)
for c in CANDS:
    key = c["ar"]; ar_tokens = norm(key).split(" ")
    hits = []
    for r in mq_ar:
        n = norm(r["name"]); en = (en_by_id.get(r["id"]) or "").lower()
        if (ar_tokens[-1] in n and ar_tokens[0] in n) or any(e in en for e in c["en"]):
            hits.append({"id": r["id"], "name": r["name"], "en": en_by_id.get(r["id"]), "moshaf": [{"id": m["id"], "name": m["name"], "server": m["server"], "count": m["surah_total"], "rewaya": m.get("rewaya_id") if "rewaya_id" in m else None} for m in r.get("moshaf", [])]})
    out["mp3quran"][key] = hits
    qh = []
    for q in qaris:
        nm = (q.get("name") or "") + " " + (q.get("arabic_name") or ""); rp = q.get("relative_path") or ""
        if any(e.replace(" ", "") in nm.lower().replace(" ", "") or e.replace(" ", "_") in rp for e in c["en"]) or (ar_tokens[-1] in norm(q.get("arabic_name") or "")):
            qh.append({k: q.get(k) for k in ("id", "name", "arabic_name", "relative_path", "file_formats", "section_id", "home", "description", "torrent_filename")})
    out["quranicaudio"][key] = qh
    a = jget("https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": '"%s"' % key, "fl[]": ["identifier", "title", "licenseurl", "item_size", "num_files"], "rows": 15, "output": "json"}, doseq=True))
    out["archive"][key] = a.get("response", {}).get("docs", []) if isinstance(a, dict) else a
    if c.get("qa"):
        out["servers"][key] = probe_server("https://download.quranicaudio.com/quran/" + c["qa"])
out["qa_sections"] = jget("https://quranicaudio.com/api/sections")
# reference durations: Mishary Alafasy on QuranicAudio (full Hafs mushaf)
out["reference"] = probe_server("https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/")
json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
for k, v in out["servers"].items():
    ok = [n for n, r in v.items() if r.get("ok")]
    print(k, "files:", len(ok))
