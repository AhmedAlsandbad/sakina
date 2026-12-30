"""Every juz and hizb start page holds that juz's or hizb's first ayah, and every copy of the table agrees (Dec 30)."""
import json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(R / "scripts"))
from quran_divisions import starts, juz_pages, hizb_pages, page_of
P = json.loads((R / "scripts/data/mushaf-pages.json").read_text(encoding="utf-8"))["pages"]
bad = []
for f in ("juz", "hizb"):
    for k, ((s, a), pg) in starts(f).items():
        p = P[pg - 1]; first, last = tuple(p["first"]), tuple(p["last"])
        if not (first <= (s, a) <= last): bad.append(f"{f} {k}: {s}:{a} not on page {pg}")
        if pg > 1 and P[pg - 2]["last"] >= [s, a]: bad.append(f"{f} {k}: page {pg - 1} already holds {s}:{a}")
quiz = json.loads(re.search(r"JUZ_START = (\[\[.*?\]\]);", (R / "quiz.js").read_text(encoding="utf-8")).group(1))
if quiz != [list(starts("juz")[k][0]) for k in range(1, 31)]: bad.append("quiz.js JUZ_START differs from the computed juz starts")
J = juz_pages()
for f in ("wird.js", "ramadan.js", "sakina-tools.js", "scripts/en_info.py", "scripts/en_pages.py"):
    lists = [[int(x) for x in re.findall(r"\d+", m)] for m in re.findall(r"\[\s*1,\s*22,\s*42,[\d,\s]*?\]", (R / f).read_text(encoding="utf-8"))]
    if not lists or any(l != J for l in lists): bad.append(f"{f}: juz page table {lists} != {J}")
window = {}
src = (R / "mushaf-data.js").read_text(encoding="utf-8"); rows = json.loads(re.search(r"pages:(\[\[.*\]\])\}", src).group(1))
first = {}; firsth = {}
for i, r in enumerate(rows):
    first.setdefault(r[4], i + 1); firsth.setdefault(r[5], i + 1)
if [first[k] for k in range(1, 31)] != J: bad.append("mushaf-data.js juz starts differ")
if [firsth[k] for k in range(1, 61)] != hizb_pages(): bad.append("mushaf-data.js hizb starts differ")
pj = (R / "scripts/data/pages.json").read_text(encoding="utf-8")
for k in range(1, 31):
    ar = str(k).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
    for m in re.findall(r'/mushaf/\?page=(\d+)\\">الجزء ' + ar + "<", pj):
        if int(m) != J[k - 1]: bad.append(f"pages.json juz {k} link page {m} != {J[k - 1]}")
print("divisions:", "ok" if not bad else bad); sys.exit(1 if bad else 0)
