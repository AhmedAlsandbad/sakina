"""Write the stored prayer times (scripts/data/prayer-times.json) into the Arabic city pages.

generate_pages.py calls apply() on the loaded pages data. For every city with stored
times it swaps the "loading" placeholders for today's cards, a quotable summary line,
the status date and this month's table, and puts the date and times in the title,
description, schema dateModified and sitemap lastmod. Everything comes from the data
file, never the clock, so --check stays reproducible. Without the data file the
pages are left exactly as they are and prayer-page.js loads the times in the browser.
"""
from __future__ import annotations

import html
import json
import re
from datetime import date as Date
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
PRAYERS = (("Fajr", "الفجر"), ("Dhuhr", "الظهر"), ("Asr", "العصر"), ("Maghrib", "المغرب"), ("Isha", "العشاء"))
GREG_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
WEEKDAY_AR = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"]
METHOD_AR = {16: "دبي", 5: "الهيئة المصرية العامة للمساحة", 4: "أم القرى", 10: "قطر", 9: "الكويت",
             23: "وزارة الأوقاف الأردنية", 3: "رابطة العالم الإسلامي", 21: "المغرب", 19: "الجزائر", 18: "تونس",
             15: "لجنة رؤية الهلال العالمية", 2: "ISNA", 12: "فرنسا", 13: "ديانت تركيا",
             17: "JAKIM ماليزيا"}
BRAND = " | سكينة قرآن"

# The placeholders every Arabic city page carries (see prayer-page.js).
STATUS_PH = '<div class="muted" id="status">جارٍ تحميل المواقيت…</div><div class="times" id="times"></div>'
NOTE_RE = re.compile(re.escape(STATUS_PH) + r'<p class="muted">[^<]*</p>')
MONTH_PH = '<div id="monthlyTimes"><p class="muted">جارٍ تجهيز جدول الشهر…</p></div>'


def ard(value) -> str:
    return str(value).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))


def to12(hhmm: str) -> str:
    hh, mm = (int(x) for x in hhmm.split(":"))
    return f"{ard(((hh + 11) % 12) + 1)}:{ard(f'{mm:02d}')} {'م' if hh >= 12 else 'ص'}"


def load() -> dict:
    path = DATA / "prayer-times.json"
    return json.loads(path.read_text(encoding="utf-8"))["cities"] if path.exists() else {}


def fit(options: list[str], limit: int) -> str:
    return next((o for o in options if len(o) <= limit), options[-1])


def city_parts(city: str, entry: dict) -> dict:
    today = next(d for d in entry["days"] if d["date"] == entry["date"])
    g = Date.fromisoformat(entry["date"])
    h = today["hijri"]
    t = {k: to12(today["timings"][k]) for k, _ in PRAYERS}
    return {
        "today": today, "g": g, "t": t, "method": METHOD_AR[entry["method"]],
        "wd": WEEKDAY_AR[g.weekday()],
        "dm": f"{ard(g.day)} {GREG_AR[g.month - 1]}",
        "dmy": f"{ard(g.day)} {GREG_AR[g.month - 1]} {ard(g.year)}",
        "hijri": f"{ard(h['day'])} {h['month_ar']} {ard(h['year'])} هـ (تقويم أم القرى)",
        "list": "، ".join(f"{n} {t[k]}" for k, n in PRAYERS),
        "list_and": "، و".join(f"{n} {t[k]}" for k, n in PRAYERS),
        "city": city,
    }


def title(p: dict) -> str:
    # A fixed title (Dec 23, Ahmed's ask): a date in the title made the search result look old
    # the next day. The date stays on the page itself and in the description.
    c = p["city"]
    return fit([f"مواقيت الصلاة في {c}{BRAND}", f"مواقيت الصلاة في {c}"], 60)


def description(p: dict) -> str:
    # Evergreen (Dec 26, Ahmed's ask): a date or the day's times in the description go stale in
    # search results the next day; today's date and times are on the page itself.
    c = p["city"]
    return fit([f"مواقيت الصلاة في {c} اليوم: الفجر والظهر والعصر والمغرب والعشاء بطريقة حساب {p['method']}، مع الشروق واتجاه القبلة وجدول الشهر، وتتحدّث كل يوم.",
                f"مواقيت الصلاة في {c} اليوم: الفجر والظهر والعصر والمغرب والعشاء، مع الشروق واتجاه القبلة وجدول الشهر، وتتحدّث كل يوم.",
                f"مواقيت الصلاة في {c} اليوم، مع الشروق واتجاه القبلة وجدول الشهر، وتتحدّث كل يوم."], 160)


def cards(p: dict) -> str:
    out = []
    for i, (k, n) in enumerate(PRAYERS):
        out.append(f'<div class="time" data-p="{k}" data-t="{p["today"]["timings"][k]}"><b>{n}</b>'
                   f'<span>{p["t"][k]}</span><small class="left" aria-live="off"></small></div>')
        sunrise = p["today"]["timings"].get("Sunrise")
        if i == 0 and sunrise:
            out.append(f'<div class="time minor" data-p="Sunrise" data-t="{sunrise}"><b>الشروق</b>'
                       f'<span>{to12(sunrise)}</span><small class="left" aria-live="off"></small></div>')
    return "".join(out)


def month_table(entry: dict, method: str, school: int = 0) -> str:
    has_sunrise = any("Sunrise" in d["timings"] for d in entry["days"])
    cols = [PRAYERS[0], ("Sunrise", "الشروق"), *PRAYERS[1:]] if has_sunrise else list(PRAYERS)
    head = "<tr><th>اليوم</th><th>هجري (أم القرى)</th>" + "".join(f"<th>{n}</th>" for _, n in cols) + "</tr>"
    rows = []
    for d in entry["days"]:
        cur = ' aria-current="date"' if d["date"] == entry["date"] else ""
        cells = "".join(f"<td>{to12(d['timings'][k]) if k in d['timings'] else '—'}</td>" for k, _ in cols)
        rows.append(f"<tr{cur}><td>{ard(int(d['date'][8:]))}</td>"
                    f"<td>{ard(d['hijri']['day'])} {html.escape(d['hijri']['month_ar'])}</td>{cells}</tr>")
    school_note = "، وتُحسب صلاة العصر بالمذهب الحنفي" if school == 1 else ""
    return (f'<div class="monthly-wrap"><table class="monthly"><thead>{head}</thead><tbody>{"".join(rows)}'
            f'</tbody></table></div><p class="muted">طريقة الحساب: {method}{school_note}. التاريخ الهجري بتقويم أم القرى. '
            f'قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي المحلي.</p>')


def apply(data: dict) -> list[str]:
    """Render stored times into the Arabic city pages in place; return problems found."""
    stored = load()
    if not stored:
        return []
    raw = json.loads((DATA / "prayer-cities.json").read_text(encoding="utf-8"))
    names = {c["slug"]: c["name_ar"]
             for c in raw["existing"] + raw["proposed"] + raw.get("added_2026_12_20", [])}
    pages = {p["path"]: p for p in data["pages"]}
    errors = []
    for slug, entry in stored.items():
        page = pages.get(f"prayer-times/{slug}")
        if not page or slug not in names:
            errors.append(f"prayer-times.json: {slug} has no Arabic city page")
            continue
        p = city_parts(names[slug], entry)
        dd = f"{p['g'].day:02d}-{p['g'].month:02d}-{p['g'].year}"
        body = page["main_html"]
        note = NOTE_RE.search(body)
        if STATUS_PH not in body or not note:
            errors.append(f"prayer-times/{slug}: loading placeholders not found, can't prerender times")
            continue
        status = (f'<div class="muted" id="status">{html.escape(p["hijri"])}، الموافق {p["dmy"]} م</div>'
                  f'<div class="times" id="times" data-date="{dd}">{cards(p)}</div>')
        summary = (f'<p id="prayerSummary">مواقيت الصلاة في {p["city"]} اليوم، {p["wd"]} {p["dmy"]} م: '
                   f'{p["list_and"]}، بطريقة حساب {p["method"]}.</p>')
        school_note = "، وتُحسب صلاة العصر بالمذهب الحنفي" if entry.get("school") == 1 else ""
        method_note = (f'<p class="muted">طريقة الحساب: {p["method"]}{school_note}. التاريخ الهجري بتقويم أم القرى. '
                       f'قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي أو أذان المسجد القريب.</p>')
        # design review finding 32: the times as tiles first, the same times in a sentence under them
        body = body[:note.start()] + status + summary + method_note + body[note.end():]
        if MONTH_PH in body:  # Makkah and Madinah have no month section
            body = body.replace(MONTH_PH, f'<div id="monthlyTimes" data-month="{dd[3:]}">'
                                          f'{month_table(entry, p["method"], entry.get("school", 0))}</div>', 1)
        page["main_html"] = body
        t, d = title(p), description(p)
        page["title"] = page["og"]["title"] = page["twitter"]["title"] = t
        page["description"] = page["og"]["description"] = page["twitter"]["description"] = d
        for node in page["schema"].get("@graph", []):
            if node.get("@type") == "WebPage":
                node["dateModified"] = entry["date"]
        page["sitemap"]["lastmod"] = entry["date"]
    return errors
