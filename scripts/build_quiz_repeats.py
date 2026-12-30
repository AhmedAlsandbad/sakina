#!/usr/bin/env python3
"""Build quiz-repeats.json: every ayah whose wording occurs more than once in
the Quran (in the same surah or in another), so the memorization quiz never
offers a second right answer (Dec 29 audit: «ولا أنتم عابدون ما أعبد» is ayah
3 and ayah 5 of al-Kafirun, and «الم» opens six surahs).

Derived from the same Tanzil Hafs files the quiz reads (quran-text/NNN.json,
CC BY 3.0), with the inline bismillah of ayah 1 removed as the quiz does.
Texts are compared after stripping diacritics and unifying alef/ya/ta forms.
Only positions are stored, never text.

    python3 scripts/build_quiz_repeats.py          # write
    python3 scripts/build_quiz_repeats.py --check  # CI: fail if stale
"""
import collections
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "quiz-repeats.json"


def norm(t: str) -> str:
    t = re.sub(r"[ً-ٰٟۖ-ۭ]", "", t)
    t = re.sub(r"[ٱإأآ]", "ا", t)
    t = t.replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", t).strip()


def build() -> str:
    occ = collections.defaultdict(list)
    for n in range(1, 115):
        ayahs = json.loads((ROOT / f"quran-text/{n:03d}.json").read_text(encoding="utf-8"))["ayahs"]
        for i, t in enumerate(ayahs):
            if i == 0 and n not in (1, 9):
                t = re.sub(r"^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*", "", t)
            occ[norm(t)].append([n, i + 1])
    groups = sorted((v for v in occ.values() if len(v) > 1), key=lambda v: v[0])
    return json.dumps({"note": "Positions [surah, ayah] of ayahs with identical wording; built by scripts/build_quiz_repeats.py",
                       "groups": groups}, ensure_ascii=False, separators=(",", ":")) + "\n"


def main() -> None:
    s = build()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != s:
            sys.exit("quiz-repeats.json is stale: run python3 scripts/build_quiz_repeats.py")
        print("quiz-repeats.json up to date")
        return
    OUT.write_text(s, encoding="utf-8")
    print(f"quiz-repeats.json: {len(json.loads(s)['groups'])} groups")


if __name__ == "__main__":
    main()
