"""Prerender today's Dubai/Cairo/Riyadh suhoor-iftar cards into /ramadan/ + /en/ramadan/.

generate_pages.py calls apply() after the English pages are built. The cards come
from the same stored data as the prayer city pages (scripts/data/prayer-times.json,
refreshed daily by the Prayer times workflow), so the three cities' times are in
the HTML on first load instead of behind a loading spinner; ramadan.js still
refreshes the chosen city live and honours ?city= from shared links.

Each card carries a light WhatsApp share link (wa.me text card) whose URL is
tagged utm_source=whatsapp&utm_medium=share&utm_campaign=ramadan, distinct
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
CITIES = ("dubai", "abu-dhabi", "cairo", "riyadh")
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
            f"&utm_campaign=ramadan&utm_content={slug}")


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
        method_line = f"Method: {method}, {name} time"  # Dec 31 sweep: no raw "Asia/Dubai" on the page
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
        method_line = f"طريقة الحساب: {method}، بتوقيت {name}"
    wa = "https://wa.me/?text=" + urllib.parse.quote(text)
    return (f'<article class="rm-city-card" data-city="{slug}" data-date="{g.isoformat()}">'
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
                f'timetable (imsak and iftar for every day of the month) is on this page.</p>')
    return (f'<p class="muted">رمضان ١٤٤٨ هـ متوقّع يوم الاثنين ٨ فبراير ٢٠٢٧ '
            f'(بعد {prayer_render.ard(days)} يومًا من اليوم) بحسب تقويم أم القرى، '
            f'والبداية المؤكدة بثبوت رؤية الهلال. وحتى يبدأ، تعرض هذه البطاقات مواقيت صلاة اليوم، '
            f'وإمساكية رمضان (الإمساك والإفطار لكل أيام الشهر) في الصفحة نفسها.</p>')


def block(stored: dict, meta: dict, en: bool) -> str:
    cards = "".join(card(s, stored[s], meta[s], en) for s in CITIES)
    latest = max(Date.fromisoformat(stored[s]["date"]) for s in CITIES)
    return f'<div class="rm-city-cards">{cards}</div>{expected_line(latest, en)}'


IMSAK_SLOT = '<div id="rmImsak"></div>'
IMSAK_CITY = "dubai"  # the page's default city in ramadan.js
WITR = {21, 23, 25, 27, 29}


def _t(hhmm: str, en: bool) -> str:
    """12-hour time without am/pm; the column heading says which (all imsak/fajr are morning,
    all iftar/isha evening), so the four times fit a 390px phone."""
    hh, mm = (int(x) for x in hhmm.split(":"))
    v = f"{((hh + 11) % 12) + 1}:{mm:02d}"
    return v if en else prayer_render.ard(v)


def imk_block(slug: str, name: str, days: list, en: bool, hidden: bool) -> str:
    """One city's month (Dec 25 redesign, his note «شكل الامساكيه مش الي متوقعه»): a calm header
    with the city and the date range, a sticky row of column names, compact rows with the
    Ramadan day in a small badge, Fridays and the odd nights of the last ten marked. ramadan.js
    builds the same markup for cities that are not printed here, and marks today."""
    ard = (lambda x: str(x)) if en else prayer_render.ard
    rows, first, last = [], None, None
    for hday, dmy, imsak, fajr, maghrib, isha in days:
        d, m, y = (int(x) for x in dmy.split("-"))
        g = Date(y, m, d)
        first = first or g; last = g
        wd = WEEKDAY_EN[g.weekday()][:3] if en else prayer_render.WEEKDAY_AR[g.weekday()]
        mon = GREG_EN[m - 1][:3] if en else prayer_render.GREG_AR[m - 1]
        cls = [c for c, on in (("fri", g.weekday() == 4), ("l10", hday >= 21), ("witr", hday in WITR)) if on]
        rows.append(f'<tr data-d="{g.isoformat()}"{(" class=" + chr(34) + " ".join(cls) + chr(34)) if cls else ""}>'
                    f'<th scope="row"><span class="rm-dn">{ard(hday)}</span><span class="rm-dd"><span class="rm-wd">{wd}</span> <span class="rm-dm">{ard(d)} {mon}</span></span></th>'
                    f'<td class="k">{_t(imsak, en)}</td><td>{_t(fajr, en)}</td><td class="k">{_t(maghrib, en)}</td><td>{_t(isha, en)}</td></tr>')
    n = len(days)
    if en:
        title = f"Ramadan 1448 timetable · {name}"
        rng = (f"1–{n} Ramadan · {WEEKDAY_EN[first.weekday()][:3]} {first.day} {GREG_EN[first.month - 1][:3]} – "
               f"{WEEKDAY_EN[last.weekday()][:3]} {last.day} {GREG_EN[last.month - 1][:3]} {last.year}")
        head = [("Day", ""), ("Imsak", "am"), ("Fajr", "am"), ("Iftar", "pm"), ("Isha", "pm")]
        legend = '<span class="lg-fri">Friday</span><span class="lg-witr">Odd nights of the last ten</span>'
        cap = f"Ramadan 2027 (1448 AH) timetable for {name}"
        today = "Today"
    else:
        title = f"إمساكية رمضان ١٤٤٨ · {name}"
        rng = (f"١–{ard(n)} رمضان · {prayer_render.WEEKDAY_AR[first.weekday()]} {ard(first.day)} {prayer_render.GREG_AR[first.month - 1]} – "
               f"{prayer_render.WEEKDAY_AR[last.weekday()]} {ard(last.day)} {prayer_render.GREG_AR[last.month - 1]} {ard(last.year)}")
        head = [("اليوم", ""), ("الإمساك", "ص"), ("الفجر", "ص"), ("الإفطار", "م"), ("العشاء", "م")]
        legend = '<span class="lg-fri">الجمعة</span><span class="lg-witr">ليالي الوتر من العشر الأواخر</span>'
        cap = f"إمساكية رمضان 2027 (١٤٤٨ هـ) في {name}"
        today = "النهارده"
    ths = "".join(f'<th scope="col"{" class=" + chr(34) + "k" + chr(34) if i in (1, 3) else ""}>{h}{f"<small>{sub}</small>" if sub else ""}</th>'
                  for i, (h, sub) in enumerate(head))
    return (f'<div class="rm-imk" data-city="{slug}"{" hidden" if hidden else ""}>'
            f'<header class="rm-imk-head"><span class="rm-imk-orn" aria-hidden="true"></span>'
            f'<h3>{html.escape(title)}</h3><p class="rm-imk-range">{html.escape(rng)}</p>'
            f'<p class="rm-imk-legend">{legend}</p>'
            f'<a class="rm-imk-today chip" href="#" hidden data-today>{today}</a></header>'
            f'<table class="rm-imsak-table rm-imk-t"><caption class="sr-only">{html.escape(cap)}</caption>'
            f'<thead><tr>{ths}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>')


def imsak_table(month: dict, meta: dict, en: bool) -> str:
    """All three printed cities' months in the HTML (Dec 25, his note: Google saw Dubai only),
    with a city switch; ramadan.js shows the chosen city and fetches any other."""
    seg, blocks = [], []
    for slug in CITIES:
        if slug not in month or slug not in meta:
            continue
        name = meta[slug]["city_en"] if en else meta[slug]["name_ar"]
        on = slug == IMSAK_CITY
        seg.append(f'<button type="button" data-imk-city="{slug}" aria-pressed="{"true" if on else "false"}">{html.escape(name)}</button>')
        blocks.append(imk_block(slug, name, month[slug], en, not on))
    label = "City" if en else "المدينة"
    print_l = "Print" if en else "اطبع الإمساكية"
    return (f'<div id="rmImsak"><div class="rm-imk-bar"><div class="rm-imk-seg" role="group" aria-label="{label}">{"".join(seg)}</div>'
            f'<button type="button" class="chip rm-imk-print" data-imk-print>{print_l}</button></div>'
            f'{"".join(blocks)}</div>')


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
        if month.get(IMSAK_CITY) and IMSAK_CITY in meta and IMSAK_SLOT in page["main_html"]:
            page["main_html"] = page["main_html"].replace(IMSAK_SLOT, imsak_table(month, meta, en), 1)
    return errors
