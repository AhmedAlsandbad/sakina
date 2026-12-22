#!/usr/bin/env python3
"""Fetch each prayer city's month of times from AlAdhan into scripts/data/prayer-times.json.

The daily "Prayer times" workflow runs this, then generate_pages.py writes today's
times and the month table into every Arabic city page, so the HTML itself carries
the answer (title, description, cards, table) instead of a loading spinner.

A city is refetched only when its local date moved past the stored one, so each
run touches just the cities whose day has started. A city that fails keeps its
previous data; the script still writes what succeeded and exits 1 so the run shows red.

  python3 scripts/prayer_today.py              # refetch cities whose day changed
  python3 scripts/prayer_today.py --all        # refetch every city
  python3 scripts/prayer_today.py --check      # validate the stored file only (no network)
"""
from __future__ import annotations

import calendar
import json
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
OUT = DATA / "prayer-times.json"
PRAYERS = ("Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha")
# Sunrise joined 2026-12-22; older stored months lack it, so checks treat
# it as optional until the daily fetch rewrites the data file.
REQUIRED = ("Fajr", "Dhuhr", "Asr", "Maghrib", "Isha")
HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
API = ("https://api.aladhan.com/v1/calendar/{y}/{m}?latitude={lat}&longitude={lng}"
       "&method={method}&school={school}")


def cities() -> list[dict]:
    raw = json.loads((DATA / "prayer-cities.json").read_text(encoding="utf-8"))
    return raw["existing"] + raw["proposed"] + raw.get("added_2026_12_20", [])


def local_date(tz: str, now: datetime) -> str:
    return now.astimezone(ZoneInfo(tz)).date().isoformat()


def fetch_json(url: str, tries: int = 3) -> dict:
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"Accept": "application/json",
                                                       "User-Agent": "sakina-prayer-pages"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url}: {last}")


def parse_month(payload: dict, year: int, month: int) -> list[dict]:
    days = payload.get("data") or []
    out = []
    for d in days:
        g = d["date"]["gregorian"]
        h = d["date"]["hijri"]
        day, mon, yr = (int(x) for x in g["date"].split("-"))
        if (yr, mon) != (year, month):
            raise ValueError(f"unexpected date {g['date']}")
        t = {k: d["timings"][k].split(" ")[0] for k in PRAYERS}
        out.append({"date": f"{yr:04d}-{mon:02d}-{day:02d}",
                    "hijri": {"day": int(h["day"]), "month_ar": h["month"]["ar"],
                              "month_en": h["month"]["en"], "year": int(h["year"])},
                    "timings": t})
    return out


def check_city(slug: str, entry: dict) -> list[str]:
    errs = []
    date = entry.get("date", "")
    days = entry.get("days") or []
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date):
        return [f"{slug}: bad date {date!r}"]
    y, m = int(date[:4]), int(date[5:7])
    if len(days) != calendar.monthrange(y, m)[1]:
        errs.append(f"{slug}: {len(days)} days for {y}-{m:02d}")
    seen = [d["date"] for d in days]
    if date not in seen:
        errs.append(f"{slug}: today {date} missing from month")
    if seen != sorted(seen) or len(set(seen)) != len(seen):
        errs.append(f"{slug}: days out of order")
    for d in days:
        bad = [k for k in REQUIRED if not HHMM.match(d["timings"].get(k, ""))]
        if "Sunrise" in d["timings"] and not HHMM.match(d["timings"]["Sunrise"]):
            bad.append("Sunrise")
        if bad:
            errs.append(f"{slug} {d['date']}: bad timings {bad}")
        mins = [int(d["timings"][k][:2]) * 60 + int(d["timings"][k][3:])
                for k in PRAYERS if k in d["timings"] and k not in bad]
        if not bad and mins != sorted(mins):
            errs.append(f"{slug} {d['date']}: prayers out of order")
        if not (1 <= d["hijri"]["day"] <= 30 and d["hijri"]["month_ar"] and d["hijri"]["year"] > 1400):
            errs.append(f"{slug} {d['date']}: bad hijri date")
    return errs


def check(data: dict) -> list[str]:
    errs = []
    known = {c["slug"] for c in cities()}
    for slug, entry in data.get("cities", {}).items():
        if slug not in known:
            errs.append(f"{slug}: not a prayer city")
        errs += check_city(slug, entry)
    return errs


def main() -> int:
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"cities": {}}
    if "--check" in sys.argv:
        errs = check(data)
        for e in errs:
            print(f"ERROR: {e}")
        print(f"prayer_today --check: {len(data['cities'])} cities, {len(errs)} problem(s)")
        return 1 if errs else 0

    now = datetime.now(timezone.utc)
    failed = []
    fetched = 0
    for c in cities():
        slug = c["slug"]
        today = local_date(c["timezone"], now)
        old = data["cities"].get(slug)
        if old and old.get("date") == today and "--all" not in sys.argv:
            continue
        y, m = int(today[:4]), int(today[5:7])
        url = API.format(y=y, m=m, lat=c["latitude"], lng=c["longitude"],
                         method=c["aladhan_method"]["id"], school=c.get("school", 0))
        try:
            entry = {"date": today, "method": c["aladhan_method"]["id"],
                     "school": c.get("school", 0),
                     "days": parse_month(fetch_json(url), y, m)}
            errs = check_city(slug, entry)
            if errs:
                raise ValueError("; ".join(errs[:3]))
        except Exception as e:  # keep the previous data for this city
            failed.append(f"{slug}: {e}")
            continue
        data["cities"][slug] = entry
        fetched += 1
        time.sleep(0.5)

    data["cities"] = dict(sorted(data["cities"].items()))
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"prayer_today: refreshed {fetched} city/cities, {len(failed)} failed")
    for f in failed:
        print(f"ERROR: {f}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
