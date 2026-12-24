"""Prerender today's Dubai/Cairo/Riyadh suhoor-iftar cards into /ramadan/ + /en/ramadan/.

generate_pages.py calls apply() after the English pages are built. The cards come
from the same stored data as the prayer city pages (scripts/data/prayer-times.json,
refreshed daily by the Prayer times workflow), so the three cities' times are in
the HTML on first load instead of behind a loading spinner; ramadan.js still
refreshes the chosen city live and honours ?city= from shared links.

Each card carries a light WhatsApp share link (wa.me text card) whose URL is
tagged utm_source=whatsapp&utm_medium=share&utm_campaign=ramadan_test, distinct
from social tags (utm_medium=social), so the 14-day test in
docs/ramadan-test-measurement.md can tell the channels apart in GA4.

The expected Ramadan start is the Umm al-Qura calendar date (AlAdhan HJCoSA
conversion checked 2026-12-22: 1 Ramadan 1448 = Monday 8 Feb 2027). It is always
labelled expected and subject to moon sighting, never stated as confirmed.
"""
from __future__ import annotations

import html
import json
import urllib.parse
from datetime import date as Date
from pathlib import Path

import prayer_render

DATA = Path(__file__).resolve().parent / "data"
CITIES = ("dubai", "cairo", "riyadh")
PLACEHOLDER = '<div id="rmCitiesStatic"></div>'
RAMADAN_START = Date(2027, 2, 8)  # 1 Ramadan 1448, Umm al-Qura (see docstring)
RAMADAN_END = Date(2027, 3, 9)    # 30 Ramadan 1448 at the latest, same calendar
GREG_EN = ["January", "February", "March", "April", "May", "June", "July",
           "August", "September", "October", "November", "December"]
WEEKDAY_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def minus10(hhmm: str) -> str:
    hh, mm = (int(x) for x in hhmm.split(":"))
    total = (hh * 60 + mm - 10) % 1440
    return f"{total // 60:02d}:{total % 60:02d}"


def to12_en(hhmm: str) -> str:
    hh, mm = (int(x) for x in hhmm.split(":"))
    return f"{((hh + 11) % 12) + 1}:{mm:02d} {'PM' if hh >= 12 else 'AM'}"


def city_meta() -> dict:
    raw = json.loads((DATA / "prayer-cities.json").read_text(encoding="utf-8"))
    return {c["slug"]: c for c in raw["existing"] + raw["proposed"]
            + raw.get("added_2026_12_20", [])}


def share_url(slug: str, en: bool) -> str:
    base = "https://sakinaquran.net/en/ramadan/" if en else "https://sakinaquran.net/ramadan/"
    return (f"{base}?city={slug}&utm_source=whatsapp&utm_medium=share"
            f"&utm_campaign=ramadan_test&utm_content={slug}")


def card(slug: str, entry: dict, meta: dict, en: bool) -> str:
    today = next(d for d in entry["days"] if d["date"] == entry["date"])
    g = Date.fromisoformat(entry["date"])
    h, t = today["hijri"], today["timings"]
    imsak = minus10(t["Fajr"])
    # Before Ramadan these are plain prayer times for today, so they carry prayer names, not
    # «الإمساك»/«الإفطار» (Dec 23, Ahmed: keep «مواقيت النهارده» apart from «إمساكية رمضان»).
    fasting = RAMADAN_START <= g <= RAMADAN_END
    if en:
        name = meta["city_en"]
        method = meta["aladhan_method"]["name_en"]
        slots = ([("Imsak", imsak), ("Fajr", t["Fajr"]),
                  ("Iftar (Maghrib)", t["Maghrib"]), ("Isha", t["Isha"])] if fasting else
                 [("Fajr", t["Fajr"]), ("Sunrise", t.get("Sunrise", "")),
                  ("Maghrib", t["Maghrib"]), ("Isha", t["Isha"])])
        slots = [x for x in slots if x[1]]
        date_line = (f"{WEEKDAY_EN[g.weekday()]} {g.day} {GREG_EN[g.month - 1]} {g.year} · "
                     f"{h['day']} {h['month_en']} {h['year']} AH (Umm al-Qura calendar)")
        times_html = "".join(
            f'<div class="time" data-p="{k.split(" ")[0]}"><b>{k}</b><span>{to12_en(v)}</span></div>'
            for k, v in slots)
        if fasting:
            text = (f"Suhoor & iftar times in {name} today ({g.day} {GREG_EN[g.month - 1]}): "
                    f"Imsak {to12_en(imsak)}, Fajr {to12_en(t['Fajr'])}, "
                    f"Iftar {to12_en(t['Maghrib'])}, Isha {to12_en(t['Isha'])}. "
                    f"Ramadan timetable and khatma plan on Sakina:\n{share_url(slug, en)}")
        else:
            text = (f"Today's prayer times in {name} ({g.day} {GREG_EN[g.month - 1]}): "
                    f"Fajr {to12_en(t['Fajr'])}, Maghrib {to12_en(t['Maghrib'])}, "
                    f"Isha {to12_en(t['Isha'])}. The Ramadan 1448 timetable and khatma plan "
                    f"are on Sakina:\n{share_url(slug, en)}")
        wa_label, full_label = "Share on WhatsApp", f"Full prayer times in {name}"
        full_href = f"/en/prayer-times/{slug}/"
        method_line = f"Method: {method} · {meta['timezone']}"
    else:
        name = meta["name_ar"]
        method = prayer_render.METHOD_AR[entry["method"]]
        ard, to12 = prayer_render.ard, prayer_render.to12
        slots = ([("Imsak", "الإمساك", imsak), ("Fajr", "الفجر", t["Fajr"]),
                  ("Maghrib", "الإفطار (المغرب)", t["Maghrib"]), ("Isha", "العشاء", t["Isha"])]
                 if fasting else
                 [("Fajr", "الفجر", t["Fajr"]), ("Sunrise", "الشروق", t.get("Sunrise", "")),
                  ("Maghrib", "المغرب", t["Maghrib"]), ("Isha", "العشاء", t["Isha"])])
        slots = [x for x in slots if x[2]]
        date_line = (f"{prayer_render.WEEKDAY_AR[g.weekday()]} {ard(g.day)} "
                     f"{prayer_render.GREG_AR[g.month - 1]} {ard(g.year)} م · "
                     f"{ard(h['day'])} {h['month_ar']} {ard(h['year'])} هـ (تقويم أم القرى)")
        times_html = "".join(
            f'<div class="time" data-p="{k}"><b>{n}</b><span>{to12(v)}</span></div>'
            for k, n, v in slots)
        dm = f"{ard(g.day)} {prayer_render.GREG_AR[g.month - 1]}"
        if fasting:
            text = (f"مواعيد الإمساك والإفطار في {name} النهارده ({dm}): الإمساك {to12(imsak)}، "
                    f"الفجر {to12(t['Fajr'])}، الإفطار {to12(t['Maghrib'])}، "
                    f"العشاء {to12(t['Isha'])}. إمساكية رمضان وخطة الختمة في سكينة:\n"
                    f"{share_url(slug, en)}")
        else:
            text = (f"مواقيت الصلاة النهارده في {name} ({dm}): الفجر {to12(t['Fajr'])}، "
                    f"المغرب {to12(t['Maghrib'])}، العشاء {to12(t['Isha'])}. "
                    f"وإمساكية رمضان ١٤٤٨ وخطة الختمة في سكينة:\n{share_url(slug, en)}")
        wa_label, full_label = "شارك واتساب", f"مواقيت الصلاة كاملة في {name}"
        full_href = f"/prayer-times/{slug}/"
        method_line = f"طريقة الحساب: {method} · {meta['timezone']}"
    wa = "https://wa.me/?text=" + urllib.parse.quote(text)
    return (f'<article class="rm-city-card" data-city="{slug}">'
            f'<h3>{html.escape(name)}</h3>'
            f'<p class="muted rm-card-date">{html.escape(date_line)}</p>'
            f'<div class="times">{times_html}</div>'
            f'<p class="muted rm-card-method">{html.escape(method_line)}</p>'
            f'<p class="rm-card-actions"><a class="chip" href="{html.escape(wa, quote=True)}" '
            f'target="_blank" rel="noopener noreferrer" data-rm-share="{slug}">{wa_label}</a> '
            f'<a href="{full_href}">{full_label}</a></p></article>')


def expected_line(today: Date, en: bool) -> str:
    if today > RAMADAN_END:
        return ""
    if today >= RAMADAN_START:
        return ('<p class="muted">Ramadan 1448 AH began on the Umm al-Qura calendar on '
                'Monday 8 February 2027; the confirmed start follows the moon sighting '
                'in each country.</p>' if en else
                '<p class="muted">بدأ رمضان ١٤٤٨ هـ بحسب تقويم أم القرى يوم الاثنين '
                '٨ فبراير ٢٠٢٧، والبداية المؤكدة بثبوت رؤية الهلال في كل بلد.</p>')
    days = (RAMADAN_START - today).days
    if en:
        return (f'<p class="muted">Ramadan 1448 AH is expected on Monday 8 February 2027 '
                f'({days} days from today) by the Umm al-Qura calendar, subject to the '
                f'moon sighting. Until then these cards are today\'s prayer times; the Ramadan '
                f'timetable (imsak and iftar for every day of the month) is below.</p>')
    return (f'<p class="muted">رمضان ١٤٤٨ هـ متوقّع يوم الاثنين ٨ فبراير ٢٠٢٧ '
            f'(بعد {prayer_render.ard(days)} يومًا من اليوم) بحسب تقويم أم القرى، '
            f'والبداية المؤكدة بثبوت رؤية الهلال. لحد ما يبدأ، الكروت دي مواقيت الصلاة النهارده، '
            f'وإمساكية رمضان (الإمساك والإفطار لكل أيام الشهر) تحت.</p>')


def block(stored: dict, meta: dict, en: bool) -> str:
    cards = "".join(card(s, stored[s], meta[s], en) for s in CITIES)
    latest = max(Date.fromisoformat(stored[s]["date"]) for s in CITIES)
    return f'<div class="rm-city-cards">{cards}</div>{expected_line(latest, en)}'


IMSAK_SLOT = '<div id="rmImsak"></div>'
IMSAK_CITY = "dubai"  # the page's default city in ramadan.js


def imsak_table(days: list, meta: dict, en: bool) -> str:
    """The month table ramadan.js draws, printed into the HTML for the default city, so
    Google and a first visit see it (Dec 24, his audit). ramadan.js swaps in the
    chosen city's table once it runs."""
    to12 = to12_en if en else prayer_render.to12
    rows = []
    for hday, dmy, imsak, fajr, maghrib, isha in days:
        d, m, y = (int(x) for x in dmy.split("-"))
        g = Date(y, m, d)
        if en:
            label = f"{WEEKDAY_EN[g.weekday()][:3]} {d} {GREG_EN[m - 1][:3]}"
            num = str(hday)
        else:
            label = f"{prayer_render.WEEKDAY_AR[g.weekday()]} {prayer_render.ard(d)} {prayer_render.GREG_AR[m - 1]}"
            num = prayer_render.ard(hday)
        rows.append(f'<tr><th scope="row">{num}<small>{html.escape(label)}</small></th>'
                    f'<td>{to12(imsak)}</td><td>{to12(fajr)}</td><td>{to12(maghrib)}</td><td>{to12(isha)}</td></tr>')
    if en:
        cap = f"Ramadan 2027 (1448 AH) timetable for {meta['city_en']}"
        head = ("Day", "Imsak", "Fajr", "Iftar", "Isha")
    else:
        cap = f"إمساكية رمضان 2027 (١٤٤٨ هـ) في {meta['name_ar']}"
        head = ("رمضان", "الإمساك", "الفجر", "الإفطار", "العشاء")
    ths = "".join(f'<th scope="col">{h}</th>' for h in head)
    return (f'<div id="rmImsak"><div class="rm-imsak-wrap"><table class="rm-imsak-table">'
            f'<caption>{html.escape(cap)}</caption><thead><tr>{ths}</tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table></div></div>')


def apply(data: dict, en_pages: list[dict]) -> list[str]:
    """Fill the placeholder on the Arabic and English Ramadan pages; return problems."""
    stored = prayer_render.load()
    targets = [(p, False) for p in data["pages"] if p["path"] == "ramadan"]
    targets += [(p, True) for p in en_pages if p["path"] == "en/ramadan"]
    errors = []
    if len(targets) != 2:
        return [f"ramadan_render: expected ar+en ramadan pages, found {len(targets)}"]
    meta = city_meta()
    try:
        month = json.loads((DATA / "ramadan-1448.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        month = {}
    for page, en in targets:
        if PLACEHOLDER not in page["main_html"]:
            errors.append(f"{page['path']}: {PLACEHOLDER} placeholder not found")
            continue
        if all(s in stored and s in meta for s in CITIES):
            page["main_html"] = page["main_html"].replace(
                PLACEHOLDER, block(stored, meta, en), 1)
            lastmod = max(stored[s]["date"] for s in CITIES)
            if page.get("sitemap", {}).get("lastmod", "") < lastmod:
                page["sitemap"]["lastmod"] = lastmod
        else:  # no stored data: leave the live JS picker as the only source
            page["main_html"] = page["main_html"].replace(PLACEHOLDER, "", 1)
        days = month.get(IMSAK_CITY)
        if days and IMSAK_CITY in meta and IMSAK_SLOT in page["main_html"]:
            page["main_html"] = page["main_html"].replace(IMSAK_SLOT, imsak_table(days, meta[IMSAK_CITY], en), 1)
    return errors
