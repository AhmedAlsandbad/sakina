"""Quran passages inside adhkar and ruqyah vs the Uthmani source (audit 206).

Reads every Quran passage the registry lists (data/religious-content-registry.json, type "quran"), splits
it at the ayah-number marks ﴿n﴾, and looks each ayah up in quran-text/all.json (Tanzil Uthmani) after
removing diacritics, Quranic marks and alif spellings, so the two scripts' spelling differences don't
count. It only reports; it never edits any text. A mismatch is for a person to look at.

    python3 scripts/check_quran_refs.py   # prints a summary, writes the report next to the checklist
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPORT = Path("/mnt/project-files/sakina-quran-refs-report.md")
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
MARK = re.compile(r"﴿([٠-٩0-9]+)﴾")


def skel(t: str) -> str:
    t = t.replace("ىٰ", "ا")
    t = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", t)
    t = t.replace("ٱ", "ا").translate(str.maketrans({"أ": "", "إ": "", "آ": "", "ا": "", "ء": "", "ؤ": "", "ئ": "", "ى": "ي", "ة": "ه", "۝": " "}))
    return re.sub(r"\s+", "", t)


def main() -> None:
    q = json.loads((ROOT / "quran-text" / "all.json").read_text(encoding="utf-8"))
    names = q["names"]
    index = {}
    for s, ayahs in enumerate(q["ayahs"], 1):
        for a, txt in enumerate(ayahs, 1):
            k = skel(txt)
            index.setdefault(k, []).append((s, a))
            # Tanzil puts the basmala in front of ayah 1 of most surahs; index it without it too
            b = skel("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")
            if a == 1 and s != 1 and k.startswith(b):
                index.setdefault(k[len(b):], []).append((s, a))
    reg = json.loads((ROOT / "data" / "religious-content-registry.json").read_text(encoding="utf-8"))
    ok, bad = 0, []
    for it in reg["items"]:
        if it["type"] != "quran" or not it["text"]:
            continue
        body = it["text"].replace("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝", "")
        parts = MARK.split(body)
        for i in range(0, len(parts) - 1, 2):
            frag, num = parts[i].strip(), int(parts[i + 1].translate(AR))
            if not frag:
                continue
            hits = index.get(skel(frag), [])
            if any(a == num for _, a in hits):
                ok += 1
            else:
                bad.append((it["page"], it["title"], num, frag[:80], hits[:3]))
    lines = ["# Quran passages in adhkar and ruqyah vs the Uthmani text", "",
             f"Checked ayahs: {ok + len(bad)}. Matched (text and ayah number): {ok}. To look at: {len(bad)}.",
             "Spelling differences between the scripts (diacritics, marks, alif forms) are ignored. Nothing was edited.", ""]
    for page, title, num, frag, hits in bad:
        where = ", ".join(f"{names[s - 1] if s - 1 < len(names) else s} {a}" for s, a in hits) or "no exact match"
        lines.append(f"- {title} ({page}), marked ayah {num}: «{frag}…» — Uthmani: {where}")
    if REPORT.parent.exists():
        REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"ayahs checked {ok + len(bad)}, matched {ok}, to look at {len(bad)}")
    for b in bad[:12]:
        print(" ", b[0], b[2], b[3][:50], b[4][:2])


if __name__ == "__main__":
    main()
