"""Reciter photos (Dec 26, his ask: use the photos that exist, free licences only). Runs in CI, where Wikimedia Commons
is reachable: for every shelf reciter without a photo, search Commons files by name, keep each hit's licence, author
and description, and save small thumbs so each candidate can be checked by eye before anything is used."""
import json, re, sys, urllib.parse, urllib.request
out = sys.argv[2]
UA = {"User-Agent": "SakinaQuranSite/1.0 (https://sakinaquran.net/sources/)"}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r: return r.read()
def api(**q):
    q.update(format="json", formatversion="2")
    return json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q)))
src = open("app-core.js", encoding="utf-8").read()
have_ids = set(int(x) for x in re.findall(r"(-?\d+):\s*\"[a-z-]+\"", src.split("const REC_PHOTOS")[1].split("};")[0]))
shelves = [int(x) for blk in re.findall(r"ids: \[([^\]]+)\]", src.split("const SHELVES")[1].split("];")[0]) for x in blk.split(",")]
names = {}
try:
    data = json.loads(get("https://www.mp3quran.net/api/v3/reciters?language=ar"))
    for r in data.get("reciters", []):
        names[r["id"]] = r["name"]
        if r["id"] in shelves:
            for m in r.get("moshaf", []):
                seg = urllib.parse.urlparse(m.get("server", "")).path.strip("/").split("/")
                names.setdefault(("folder", r["id"]), seg[1] if seg and seg[0] == "audio" and len(seg) > 1 else (seg[0] if seg else ""))
except Exception as e:
    print("api", e)
for m in re.finditer(r"\{ id: (-\d+), name: \"([^\"]+)\"", src): names[int(m.group(1))] = m.group(2)
folders = set(re.findall(r"\"([a-z-]+)\": \"[a-z-]+\"", src.split("const PHOTO_BY_FOLDER")[1].split("};")[0]))
EN = {"محمد رفعت": "Muhammad Rifat", "حجاج الهنداوي": "Hagag Hendawy", "الشحات محمد أنور": "Shahat Mohamed Anwar", "محمود الخشت": "Mahmoud El Khasht",
      "محمد أحمد حسن": "Mohamed Ahmed Hassan", "أحمد الرزيقي": "Ahmed El Rezeiky", "محمد عبد العزيز حصان": "Mohamed Abdel Aziz Hassan",
      "كامل يوسف البهتيمي": "Kamel Yousef El Behtimy", "راغب مصطفى غلوش": "Ragheb Mostafa Ghalwash", "أبو العينين شعيشع": "Abu al-Ainain Shuaisha",
      "شيخ أبو بكر الشاطري": "Abu Bakr al-Shatri", "صلاح البدير": "Salah al-Budair", "خالد القحطاني": "Khalid al-Qahtani reciter", "توفيق الصايغ": "Tawfeeq As-Sayegh",
      "عبدالله خياط": "Abdullah Khayyat", "عبدالله بصفر": "Abdullah Basfar", "محمد المحيسني": "Muhammad al-Luhaidan Muhaisni", "عبدالبارئ الثبيتي": "Abdulbari ath-Thubaity",
      "حسين آل الشيخ": "Hussain Al ash-Sheikh", "محمد الطبلاوي": "Mohamed Mahmoud El Tablawy", "محمد أيوب": "Muhammad Ayyub reciter", "علي جابر": "Ali Abdullah Jaber",
      "شعبان الصياد": "Shaaban al-Sayyad", "علي حجاج السويسي": "Ali Hajjaj al-Souissi", "أحمد عيسى المعصراوي": "Ahmed Issa Al-Masarawi"}
EXTRA = {"محمد رفعت": ["Muhammad Rif'at"], "حجاج الهنداوي": ["Hajjaj al-Hindawi", "Haggag El Hendawy"], "أبو العينين شعيشع": ["Abu El Einein Shuaisha", "Shuaisha"],
         "محمد عبد العزيز حصان": ["Mohamed Hassan reciter Egypt"], "أحمد الرزيقي": ["Ahmed al-Ruzaiqi"], "محمود الخشت": ["Mahmoud Al-Khasht"]}
res = []
for rid in shelves:
    nm = names.get(rid, ""); fo = names.get(("folder", rid), "")
    if rid in have_ids or fo in folders or not nm: continue
    queries = [nm] + ([EN[nm]] if nm in EN else []) + EXTRA.get(nm, [])
    seen, hits = set(), []
    for q in queries:
        try: found = api(action="query", list="search", srnamespace="6", srsearch=q, srlimit="6").get("query", {}).get("search", [])
        except Exception as e: print("search", q, e); continue
        for f in found:
            if f["title"] in seen: continue
            seen.add(f["title"]); hits.append(f["title"])
    cands = []
    for i, t in enumerate(hits[:10]):
        try:
            pg = api(action="query", titles=t, prop="imageinfo|categories", iiprop="url|size|extmetadata", iiurlwidth="400", cllimit="20")["query"]["pages"][0]
            ii = pg.get("imageinfo", [{}])[0]; md = ii.get("extmetadata", {})
            v = lambda k: re.sub("<[^>]+>", "", str(md.get(k, {}).get("value", "")))[:300]
            c = {"title": t, "url": ii.get("descriptionurl"), "orig": ii.get("url"), "w": ii.get("width"), "h": ii.get("height"),
                 "license": v("LicenseShortName"), "usage": v("UsageTerms"), "artist": v("Artist"), "credit": v("Credit"), "desc": v("ImageDescription"),
                 "date": v("DateTimeOriginal"), "cats": [x["title"] for x in pg.get("categories", [])][:12]}
            th = ii.get("thumburl")
            if th and re.search(r"\.(jpe?g|png|webp)$", t, re.I):
                fn = f"commons/{rid}-{i}.jpg"; open(f"{out}/{fn}", "wb").write(get(th)); c["thumb"] = fn
            cands.append(c)
        except Exception as e:
            print("info", t, e)
    res.append({"id": rid, "name": nm, "folder": fo, "queries": queries, "cands": cands})
    print(rid, nm, len(cands))
json.dump(res, open(f"{out}/commons.json", "w"), indent=1, ensure_ascii=False)
