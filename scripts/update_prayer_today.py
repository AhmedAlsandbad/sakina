#!/usr/bin/env python3
"""Fetch today's prayer times for every city page into scripts/data/prayer-today.json.

Run daily by .github/workflows/prayer-today.yml, then generate_pages.py writes the
times into each city page so they show before JavaScript runs. prayer-page.js
still loads live times on open and replaces the snapshot.

City list, coordinates and methods are read from prayer-page.js so there is one
source of truth. Each city uses its own local date (its time zone), the same
request the page makes in the browser.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "scripts" / "data" / "prayer-today.json"
PRAYERS = ("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")
CFG_RE = re.compile(
    r'"([a-z-]+)":\s*\{\s*name:\s*"[^"]*",\s*lat:\s*(-?[\d.]+),\s*lng:\s*(-?[\d.]+),'
    r'\s*method:\s*(\d+),\s*tz:\s*"([^"]+)"\s*\}')
HHMM = re.compile(r"^(\d{1,2}):(\d{2})")


def cities() -> dict:
    src = (ROOT / "prayer-page.js").read_text(encoding="utf-8")
    found = {m[0]: {"lat": m[1], "lng": m[2], "method": int(m[3]), "tz": m[4]} for m in CFG_RE.findall(src)}
    if len(found) < 20:
        raise SystemExit(f"update_prayer_today: parsed only {len(found)} cities from prayer-page.js")
    return found


def fetch(url: str) -> dict:
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "sakina-prayer-today"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return json.load(r)
        except Exception as e:  # network hiccup: retry, then give up on this city
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(str(last))


def main() -> int:
    old = {}
    if OUT.exists():
        old = json.loads(OUT.read_text(encoding="utf-8")).get("cities", {})
    out, failed = {}, []
    for slug, c in sorted(cities().items()):
        day = datetime.now(ZoneInfo(c["tz"])).strftime("%d-%m-%Y")
        url = (f"https://api.aladhan.com/v1/timings/{day}"
               f"?latitude={c['lat']}&longitude={c['lng']}&method={c['method']}")
        try:
            d = fetch(url)["data"]
            t = {}
            for p in PRAYERS:
                m = HHMM.match(str(d["timings"][p]).strip())
                if not m:
                    raise ValueError(f"{p}={d['timings'][p]!r}")
                t[p] = f"{int(m[1]):02d}:{m[2]}"
            h, g = d["date"]["hijri"], d["date"]["gregorian"]
            if g.get("date") != day:
                raise ValueError(f"date mismatch {g.get('date')} != {day}")
            out[slug] = {
                "day": day,
                "timings": t,
                "hijri": {"day": int(h["day"]), "month_ar": h["month"]["ar"], "month_en": h["month"]["en"], "year": int(h["year"])},
                "greg": {"day": int(g["day"]), "month": int(g["month"]["number"]), "year": int(g["year"])},
            }
        except Exception as e:
            failed.append(f"{slug}: {e}")
            if slug in old:  # keep yesterday's entry; the page treats an old day as no snapshot
                out[slug] = old[slug]
    OUT.write_text(json.dumps({"source": "api.aladhan.com /v1/timings by coordinates, same as prayer-page.js",
                               "cities": out}, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    for f in failed:
        print(f"WARN: {f}")
    print(f"update_prayer_today: {len(out) - len(failed)} updated, {len(failed)} failed")
    return 1 if len(failed) > len(out) // 2 else 0


if __name__ == "__main__":
    sys.exit(main())
