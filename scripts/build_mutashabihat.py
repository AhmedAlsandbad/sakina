#!/usr/bin/env python3
"""Build mutashabihat.json: ayahs whose wording is identical in 2+ surahs.

Derived algorithmically from the Tanzil Uthmani text already in the repo
(scripts/data/quran-text-uthmani.json, Hafs, CC BY 3.0) — no third-party
mutashabihat dataset. Two ayahs are grouped when their texts are equal after
stripping diacritics/pause marks and unifying alef/ya/ta-marbuta forms, i.e.
the same words in the same order. Ayah 1 of each surah is excluded (the
bismillah is prefixed inline by Tanzil), as are ayahs shorter than 3 words.
Display text is the verbatim Tanzil text of the first occurrence.
"""
import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def norm(t: str) -> str:
    t = re.sub(r"[ً-ٰٟۖ-ۭ]", "", t)
    t = re.sub(r"[ٱإأآ]", "ا", t)
    t = t.replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", t).strip()


def main() -> None:
    data = json.loads((ROOT / "scripts/data/quran-text-uthmani.json").read_text())
    groups = collections.defaultdict(list)
    for sur in data["surahs"]:
        for a in sur["ayahs"]:
            if a["n"] == 1:
                continue
            n = norm(a["text"])
            if len(n.split()) >= 3:
                groups[n].append([sur["number"], a["n"], a["text"]])
    out = []
    for occ in groups.values():
        if len({o[0] for o in occ}) > 1:
            out.append({"text": occ[0][2], "occ": [[o[0], o[1]] for o in occ]})
    out.sort(key=lambda g: g["occ"][0])
    payload = {
        "_meta": {
            "source": "Derived from Tanzil Quran Text (Uthmani v1.1, Hafs, CC BY 3.0, tanzil.net)",
            "method": "Ayahs grouped when identical in wording across 2+ surahs "
                      "(diacritic-insensitive comparison; ayah 1 and <3-word ayahs excluded)",
            "groups": len(out),
        },
        "groups": out,
    }
    (ROOT / "mutashabihat.json").write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"mutashabihat.json: {len(out)} groups, "
          f"{sum(len(g['occ']) for g in out)} occurrences")


if __name__ == "__main__":
    main()
