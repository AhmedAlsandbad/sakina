#!/usr/bin/env python3
"""Fetch the Ramadan 1448 timetable (imsak, fajr, iftar, isha for every day) for the
cities whose cards are prerendered on /ramadan/ into scripts/data/ramadan-1448.json.

ramadan_render.py prints these tables into the page HTML, so Google and a first
visit see the imsakiya without waiting for JavaScript (Dec 24, his audit: the
table was drawn by ramadan.js only). ramadan.js still swaps in the chosen city.

The same AlAdhan endpoint, coordinates and method as ramadan.js are used, read
from ramadan.js itself, so the printed table matches the live one. Times for a
Hijri month do not change, so a city is fetched once; --force refetches.

  python3 scripts/ramadan_month.py           # fetch cities missing from the file
  python3 scripts/ramadan_month.py --force   # refetch all
  python3 scripts/ramadan_month.py --check   # validate the stored file (no network)
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
YEAR = 1448
OUT = ROOT / "scripts" / "data" / f"ramadan-{YEAR}.json"
CITIES = ("dubai", "abu-dhabi", "cairo", "riyadh")
API = "https://api.aladhan.com/v1/hijriCalendar/{y}/9?latitude={lat}&longitude={lng}&method={method}"
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
DMY = re.compile(r"^\d{2}-\d{2}-\d{4}$")


def city_cfg() -> dict:
    js = (ROOT / "ramadan.js").read_text(encoding="utf-8")
    out = {}
    for slug in CITIES:
        m = re.search(r'"%s":\s*\{[^}]*lat:\s*([\d.]+),\s*lng:\s*([\d.]+),\s*method:\s*(\d+)' % re.escape(slug), js)
        if not m:
            raise SystemExit(f"ramadan_month: {slug} not found in ramadan.js CITIES")
        out[slug] = {"lat": m.group(1), "lng": m.group(2), "method": m.group(3)}
    return out


def fetch(url: str, tries: int = 3) -> dict:
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "sakina-ramadan-page"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url}: {last}")


def hhmm(v: str) -> str:
    return str(v).split(" ")[0]


def rows(payload: dict) -> list[list]:
    out = []
    for d in payload.get("data") or []:
        t, g, h = d["timings"], d["date"]["gregorian"]["date"], d["date"]["hijri"]["day"]
        out.append([int(h), g, hhmm(t["Imsak"]), hhmm(t["Fajr"]), hhmm(t["Maghrib"]), hhmm(t["Isha"])])
    return out


def problems(data: dict) -> list[str]:
    errs = []
    for slug in CITIES:
        days = data.get(slug)
        if days is None:
            continue
        if not 29 <= len(days) <= 30:
            errs.append(f"{slug}: {len(days)} days")
        for i, r in enumerate(days, 1):
            if r[0] != i or not DMY.match(r[1]) or not all(HHMM.match(x) for x in r[2:]):
                errs.append(f"{slug}: bad row {r}")
                break
    return errs


def main() -> int:
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    if "--check" in sys.argv:
        errs = problems(data)
        for e in errs:
            print("ERROR:", e)
        print(f"ramadan_month --check: {len([c for c in CITIES if c in data])}/{len(CITIES)} cities stored")
        return 1 if errs else 0
    force, failed = "--force" in sys.argv, 0
    for slug, cfg in city_cfg().items():
        if slug in data and not force:
            continue
        try:
            got = rows(fetch(API.format(y=YEAR, **cfg)))
            if not problems({slug: got}):
                data[slug] = got
            else:
                failed += 1
                print(f"ramadan_month: {slug}: unexpected data, kept the old one")
        except RuntimeError as e:
            failed += 1
            print(f"ramadan_month: {e}")
    errs = problems(data)
    if data and not errs:
        OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for e in errs:
        print("ERROR:", e)
    print(f"ramadan_month: {len(data)}/{len(CITIES)} cities stored")
    return 1 if failed or errs else 0


if __name__ == "__main__":
    sys.exit(main())
