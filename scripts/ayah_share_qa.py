#!/usr/bin/env python3
"""Ayah-share guard: every entry point must reach the verse-card sheet with a
deep link to the exact ayah (surah page, mushaf, player, app tools, adhkar).
Static checks only; real-state exercise is done in the browser before merge."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CHECKS = {
    "verse-card.js": ["data-whatsapp", "data-x", "square", "deepUrl", "#ayah-",
                      "صدقة جارية", "Sadaqah jariyah", "wa.me", "twitter.com/intent",
                      "emerald", "dawnlight", "minimal", "data-trans", "data-reciter",
                      "quran-text-en", "safeZone", "vc-swap"],
    "seo-core.js": ["ayah-share-bar", "loadVerseCard", "source: \"surah_page\""],
    "mushaf.js": ["mrShareAyah", "mr-share-row", "source: \"mushaf\""],
    "player-text.js": ["pt-share", "shareActiveAyah", "source: \"player\""],
    "sakina-tools.js": ["surah: s, ayah: a"],
    "en-radio.js": ["surah: ay.s, ayah: ay.a"],
    "seo.css": [".ayah-share-bar"],
    "mushaf.css": [".mr-share-row"],
    "player-text.css": [".pt-share"],
}


def main() -> int:
    bad = []
    for name, needles in CHECKS.items():
        text = (ROOT / name).read_text(encoding="utf-8")
        for n in needles:
            if n not in text:
                bad.append(f"{name}: missing {n!r}")
    # The mushaf share button must stay in the visible toolbar, not «المزيد».
    if '"mrShareAyah"]' not in (ROOT / "mushaf.js").read_text(encoding="utf-8"):
        bad.append("mushaf.js: mrShareAyah not in toolbar keep list")
    if bad:
        print("ayah_share_qa FAILED:")
        print("\n".join(bad))
        return 1
    print("ayah_share_qa passed: all ayah-share entry points wired")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
