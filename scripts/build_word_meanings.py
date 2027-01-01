#!/usr/bin/env python3
"""Arabic word meanings for the ayah sheet, one small file per surah in word-meanings/.

Source: «الميسر في غريب القرآن الكريم», King Fahd Complex, simplified-quran-vocabulary.docx from
https://qurancomplex.gov.sa/quran-developer-platform . The meanings are copied exactly as they stand.
The word itself is shown in the site's own Quran text (quran-text/), found in its ayah letter by letter,
because the file uses marks that only the Complex's own font draws. An entry that is not found stops the
script, unless it is listed in HELD with its reason: a held entry is left out until the scholar's review.

    python3 scripts/build_word_meanings.py path/to/simplified-quran-vocabulary.docx [--check]
"""
import hashlib, json, os, re, sys, unicodedata, zipfile
from xml.etree import ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHA = "8a7af5decb94ee465b77c0eded05e018c6bf813fc544455bd0faebfcc84a8cb2"
SOURCE = "الميسر في غريب القرآن الكريم · مجمع الملك فهد"
HELD = {(30, 49, "بعد موتها"): "printed under 49, the words are in 50"}
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def lines(path):
    root = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml"))
    for par in root.iter(W + "p"):
        out = ""
        for el in par.iter():
            if el.tag == W + "t": out += el.text or ""
            elif el.tag in (W + "br", W + "cr"): out += "\n"
            elif el.tag == W + "tab": out += " "
        yield from out.split("\n")


def plain(text):
    """letters only: no vowels, no marks, one form of alef and yeh"""
    text = unicodedata.normalize("NFKD", text)
    text = re.sub("[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d0-\u08ff\u200c-\u200f\u2060\ufeffـ]", "", text)
    text = re.sub("[ٱأإآ]", "ا", text).replace("ى", "ي").replace("ی", "ي").replace("ک", "ك")
    return re.sub("[^\u0621-\u064a]+", " ", text).strip()


def entries(path):
    """(surah, [ayahs], words as printed, meaning as printed)"""
    out, surah, ayahs = [], 0, []
    for raw in lines(path):
        line = raw.strip()
        if not line: continue
        if line.startswith("سورة ") and "﴿" not in line:
            surah += 1; ayahs = []; continue
        m = re.match(r"^(?:\((\d+)(?:\s*[-–،,]\s*(\d+))?\)\s*)?﴿([^﴾]+)﴾\s*(?::\s*)?(.+)$", line)
        if m:
            if m.group(1): ayahs = sorted(int(x) for x in m.groups()[:2] if x)
            words, rest = m.group(3).strip(), m.group(4).strip()
            while True:   # a few lines carry two entries; a quotation comes after a colon and stays inside its meaning
                k = re.search(r"(?<![:\s])\s*﴿([^﴾]+)﴾\s*:\s*", rest)
                out.append([surah, ayahs, words, (rest[:k.start()] if k else rest).strip()])
                if not k: break
                words, rest = k.group(1).strip(), rest[k.end():]
        elif line.startswith("(") and out and out[-1][0] == surah:
            out[-1][3] += " " + line   # a note in brackets that belongs to the meaning above it
        else: sys.exit(f"cannot read a line in surah {surah} after ayah {ayahs}: {line}")
    if surah != 114: sys.exit(f"{surah} surahs")
    return out


def place(words, ayah):
    """the same words in the site's own text, or None"""
    want = plain(words).replace(" ", "")
    toks = ayah.split(); bare = [plain(t).replace(" ", "") for t in toks]
    for i in range(len(toks)):
        if not bare[i]: continue
        got = ""
        for j in range(i, len(toks)):
            got += bare[j]
            if got == want: return " ".join(toks[i:j + 1])
            if not want.startswith(got): break
    for i, t in enumerate(toks):   # printed without the joined «و» or «ف»: the same words, less that one letter
        m = re.match("[وف][\u064b-\u0652\u0670]*(?=.)", t)
        if m and want.startswith(plain(t[m.end():]).replace(" ", "")):
            cut = place(words, " ".join([t[m.end():]] + toks[i + 1:]))
            if cut and (t[m.end():]).startswith(cut.split()[0][:3]): return cut
    return None


def quote(words, ayah, text):
    """an ayah quoted inside a meaning, in the site's own text"""
    for t in [ayah] + [a for n in text for a in text[n]]:
        got = place(words, t)
        if got: return got
    sys.exit("quotation not found: " + words)


def main():
    path = sys.argv[1]
    if hashlib.sha256(open(path, "rb").read()).hexdigest() != SHA: sys.exit("not the file the Complex published")
    data = {n: {} for n in range(1, 115)}; count = held = 0; lost = []
    text = {n: json.load(open(f"{ROOT}/quran-text/{n:03}.json", encoding="utf-8"))["ayahs"] for n in data}
    for surah, ayahs, words, mean in entries(path):
        if (surah, ayahs[0], plain(words)) in HELD: held += 1; continue
        whole = " ".join(text[surah][a - 1] for a in ayahs) if ayahs[-1] <= len(text[surah]) else ""
        show = place(words, whole)
        if not show: lost.append((surah, ayahs, words)); continue
        show = re.sub("[\u06d6-\u06dc\u06de\u06e9 ]+$", "", show)
        mean = re.sub("﴿([^﴾]+)﴾", lambda q: "﴿" + quote(q.group(1), whole, text) + "﴾", mean).rstrip("\\")   # one line ends in a stray backslash
        for a in ayahs: data[surah].setdefault(str(a), []).append([show, mean])
        count += 1
    if lost: print(len(lost), "not found in their ayah"); print(*lost[:60], sep="\n"); sys.exit(1)
    print(f"{count} meanings, {held} held for review, {sum(map(len, data.values()))} ayahs")
    os.makedirs(ROOT + "/word-meanings", exist_ok=True); bad = 0
    for n, d in data.items():
        f = f"{ROOT}/word-meanings/{n:03}.json"
        new = json.dumps({"surah": n, "source": SOURCE, "ayahs": d}, ensure_ascii=False, separators=(",", ":")) + "\n"
        if "--check" in sys.argv: bad += not os.path.exists(f) or open(f, encoding="utf-8").read() != new
        else: open(f, "w", encoding="utf-8").write(new)
    if bad: sys.exit(f"{bad} files differ")


main()
