#!/usr/bin/env python3
"""Split the Pickthall translation into one small JSON per surah under
quran-text-en/NNN.json, mirroring quran-text/ (Tanzil Uthmani). The ayah
share card fetches only the surah it needs, only when the translation chip
is on. Source data: scripts/data/quran-translation-pickthall.json
(Mohammed Marmaduke William Pickthall, public domain, via Tanzil)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts/data/quran-translation-pickthall.json"
OUT = ROOT / "quran-text-en"
SOURCE = ("English translation by Mohammed Marmaduke William Pickthall "
          "(1875-1936), public domain, via the Tanzil Project, "
          "https://tanzil.net/trans/en.pickthall")


def main() -> int:
    data = json.loads(SRC.read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    total = 0
    for surah in data["surahs"]:
        ayahs = [a["text"] for a in sorted(surah["ayahs"], key=lambda a: a["n"])]
        assert len(ayahs) == surah["ayah_count"], surah["number"]
        total += len(ayahs)
        doc = {"surah": surah["number"], "ayah_count": len(ayahs),
               "source": SOURCE, "ayahs": ayahs}
        (OUT / f"{surah['number']:03d}.json").write_text(
            json.dumps(doc, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")
    assert total == 6236, total
    print(f"quran-text-en: 114 surahs, {total} ayahs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
