#!/usr/bin/env python3
"""Split the Tanzil Quran text into one lazy-loadable JSON per surah.

Source of truth: scripts/data/quran-text-uthmani.json (Tanzil Uthmani v1.1,
Hafs, CC BY 3.0, verbatim — see its _meta.copyright_notice). The player sheet
(player-text.js) fetches only the surah being played from quran-text/NNN.json
instead of shipping the full 1.6MB text in the initial load. quran-text/all.json
holds every ayah in one file for the in-app text search, loaded on demand.

    python3 scripts/build_surah_text.py           # rewrite quran-text/*.json
    python3 scripts/build_surah_text.py --check   # CI: split files == source

Ayah strings are copied character-for-character; only the container changes.
Each file carries the Tanzil attribution, and quran-text/LICENSE-TANZIL.txt
holds the full copyright notice from the source data.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "data" / "quran-text-uthmani.json"
OUT_DIR = ROOT / "quran-text"
ATTRIBUTION = "Tanzil Project — Tanzil Quran Text (Uthmani, Version 1.1), CC BY 3.0, https://tanzil.net/"


def expected_files() -> dict[str, bytes]:
    data = json.loads(SOURCE.read_text(encoding="utf-8"))
    files: dict[str, bytes] = {}
    total_ayahs = 0
    for surah in data["surahs"]:
        ayahs = [a["text"] for a in surah["ayahs"]]
        assert [a["n"] for a in surah["ayahs"]] == list(range(1, len(ayahs) + 1)), surah["number"]
        assert len(ayahs) == surah["ayah_count"], surah["number"]
        total_ayahs += len(ayahs)
        payload = {
            "surah": surah["number"],
            "name": surah["name_ar"],
            "ayah_count": surah["ayah_count"],
            "source": ATTRIBUTION,
            "ayahs": ayahs,
        }
        files[f"{surah['number']:03d}.json"] = (
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
        ).encode("utf-8")
    assert len(files) == 114, len(files)
    assert total_ayahs == 6236, total_ayahs
    # One-file copy for the in-app Quran text search (sakina-tools.js): it is
    # fetched only when someone searches, and gzips to about 270KB.
    files["all.json"] = (
        json.dumps(
            {
                "source": ATTRIBUTION,
                "names": [s["name_ar"] for s in data["surahs"]],
                "ayahs": [[a["text"] for a in s["ayahs"]] for s in data["surahs"]],
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n"
    ).encode("utf-8")
    files["LICENSE-TANZIL.txt"] = (data["_meta"]["copyright_notice"].strip() + "\n").encode("utf-8")
    return files


def main() -> int:
    check = "--check" in sys.argv
    files = expected_files()
    problems: list[str] = []
    if check:
        on_disk = {p.name for p in OUT_DIR.glob("*")} if OUT_DIR.is_dir() else set()
        for name in sorted(set(files) | on_disk):
            path = OUT_DIR / name
            if name not in files:
                problems.append(f"quran-text/{name}: not generated from source (remove it)")
            elif not path.is_file():
                problems.append(f"quran-text/{name}: missing")
            elif path.read_bytes() != files[name]:
                problems.append(f"quran-text/{name}: differs from scripts/data/quran-text-uthmani.json")
        if problems:
            print("Surah text split is stale. Run: python3 scripts/build_surah_text.py")
            for p in problems:
                print(" -", p)
            return 1
        print(f"Surah text split up to date ({len(files)} files).")
        return 0
    OUT_DIR.mkdir(exist_ok=True)
    for name, blob in files.items():
        (OUT_DIR / name).write_bytes(blob)
    for path in OUT_DIR.glob("*"):
        if path.name not in files:
            path.unlink()
    total = sum(len(b) for b in files.values())
    print(f"Wrote {len(files)} files to quran-text/ ({total} bytes total).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
