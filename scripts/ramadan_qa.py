#!/usr/bin/env python3
"""Static checks for the Ramadan test pages (docs/ramadan-test-measurement.md).

Asserts the generated /ramadan/ and /en/ramadan/ HTML itself carries today's
Dubai/Cairo/Riyadh imsak/fajr/iftar/isha cards matching
scripts/data/prayer-times.json (so first load needs no fetch), each card's
WhatsApp share link is tagged utm_source=whatsapp&utm_medium=share&
utm_campaign=ramadan_test with its own utm_content, and the expected Ramadan
date is labelled expected/Umm al-Qura, never confirmed.
"""
from __future__ import annotations

import json
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import prayer_render  # noqa: E402
import ramadan_render  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    stored = prayer_render.load()
    errors = []
    for rel, en in (("ramadan/index.html", False), ("en/ramadan/index.html", True)):
        page = (ROOT / rel).read_text(encoding="utf-8")
        if 'id="rmCitiesStatic"' in page:
            errors.append(f"{rel}: placeholder not rendered")
        for slug in ramadan_render.CITIES:
            entry = stored[slug]
            today = next(d for d in entry["days"] if d["date"] == entry["date"])
            t = today["timings"]
            fmt = ramadan_render.to12_en if en else prayer_render.to12
            fasting = entry["date"] >= ramadan_render.RAMADAN_START.isoformat()
            slots = (("fajr", t["Fajr"]), ("maghrib", t["Maghrib"]), ("isha", t["Isha"]))
            if fasting:
                slots += (("imsak", ramadan_render.minus10(t["Fajr"])),)
            else:
                # before Ramadan the cards are today's prayer times, never imsak/iftar (Dec 23)
                card = page.split(f'data-city="{slug}"', 1)[-1].split("</article>", 1)[0]
                for word in (("Imsak", "Iftar") if en else ("الإمساك", "الإفطار")):
                    if word in card:
                        errors.append(f"{rel}: {slug} card says {word} before Ramadan")
            for label, value in slots:
                if fmt(value) not in page:
                    errors.append(f"{rel}: {slug} {label} {fmt(value)} missing from HTML")
            if f'data-city="{slug}"' not in page:
                errors.append(f"{rel}: {slug} card missing")
            if ramadan_render.share_url(slug, en) not in urllib.parse.unquote(page):
                errors.append(f"{rel}: {slug} WhatsApp share URL/UTM tags missing")
        marker = "expected on Monday 8 February 2027" if en else "متوقّع يوم الاثنين ٨ فبراير ٢٠٢٧"
        if entry["date"] < "2027-02-08" and marker not in page:
            errors.append(f"{rel}: expected-Ramadan label missing")
        if 'id="rmImsak"' not in page or 'id="rmImsakBox"' not in page:
            errors.append(f"{rel}: Ramadan timetable section missing")
        if "Umm al-Qura" not in page and "أم القرى" not in page:
            errors.append(f"{rel}: Umm al-Qura label missing")
    js = (ROOT / "ramadan.js").read_text(encoding="utf-8")
    if 'get("city")' not in js or "ramadan_share_whatsapp" not in js:
        errors.append("ramadan.js: ?city= handling or share event missing")
    for e in errors:
        print(f"ERROR: {e}")
    print(f"ramadan_qa: {'FAILED' if errors else 'ok'} "
          f"({len(ramadan_render.CITIES)} cities x ar/en, data date "
          f"{max(stored[s]['date'] for s in ramadan_render.CITIES)})")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
