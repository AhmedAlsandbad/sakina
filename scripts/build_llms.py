#!/usr/bin/env python3
"""Row 93 (Dec 30): the counts and per-city facts in llms.txt come from the site itself, so they never go stale.

    python3 scripts/build_llms.py          # rewrite llms.txt in place
    python3 scripts/build_llms.py --check  # fail if llms.txt is out of date

What it writes:
- the «Site size» line, counted from sitemap.xml (pages held for review are not in the sitemap);
- the number of adhkar sections, and the reciter count used on the site's own pages («أكثر من N قارئ» on /about/);
- the one definition, in Arabic and in English, with that same reciter count;
- each prayer city's calculation method, from data.js (the method id the app sends to AlAdhan) and AlAdhan's own
  names for those ids (https://api.aladhan.com/v1/methods, read Dec 30 2026).
"""
from __future__ import annotations

import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AR = "٠١٢٣٤٥٦٧٨٩"
to_ar = lambda n: "".join(AR[int(c)] for c in str(n))
from_ar = lambda s: int("".join(str(AR.index(c)) if c in AR else c for c in s))

# AlAdhan method ids -> AlAdhan's names (api.aladhan.com/v1/methods)
ALADHAN = {1: "University of Islamic Sciences, Karachi", 2: "Islamic Society of North America (ISNA)", 3: "Muslim World League",
           4: "Umm Al-Qura University, Makkah", 5: "Egyptian General Authority of Survey", 7: "Institute of Geophysics, University of Tehran",
           8: "Gulf Region", 9: "Kuwait", 10: "Qatar", 11: "Majlis Ugama Islam Singapura, Singapore", 12: "Union Organization Islamic de France",
           13: "Diyanet İşleri Başkanlığı, Turkey (experimental)", 14: "Spiritual Administration of Muslims of Russia",
           15: "Moonsighting Committee Worldwide (Moonsighting.com)", 16: "Dubai (experimental)", 17: "Jabatan Kemajuan Islam Malaysia (JAKIM)",
           18: "Tunisia", 19: "Algeria", 20: "Kementerian Agama Republik Indonesia", 21: "Morocco", 22: "Comunidade Islamica de Lisboa",
           23: "Ministry of Awqaf, Islamic Affairs and Holy Places, Jordan"}

DEF_AR = ("سكينة قرآن (Sakina Quran) موقع عربي مجاني بلا إعلانات وبلا حساب، قُصد به أن يكون صدقة جارية، يجمع إذاعات القرآن التراثية "
          "المباشرة من القاهرة (منذ ١٩٦٤) والرياض والشارقة، وتلاوات أكثر من {n} قارئًا برواية حفص عن عاصم فقط، ومصحف المدينة المنورة "
          "بصفحاته الـ٦٠٤، ونص السورة متزامنًا مع الآية أثناء التلاوة حيث تتوفر التوقيتات، ورفوف اكتشاف هادئة مثل «أصوات هادية تستحق "
          "الاكتشاف»، والرقية الشرعية والأذكار ومواقيت الصلاة، ويُثبَّت كتطبيق على الشاشة الرئيسية (PWA).")
DEF_EN = ("Sakina Quran (سكينة قرآن) is a free Arabic website with no ads and no account, meant as sadaqa jariya. It brings together "
          "heritage live Quran radio from Cairo (since 1964), Riyadh and Sharjah, recitations by more than {n} reciters in Hafs 'an 'Asim "
          "only, the 604-page Madina mushaf, the surah text synced to the ayah during recitation where timings exist, calm discovery "
          "shelves such as «أصوات هادية تستحق الاكتشاف», ruqyah, adhkar and prayer times, and it installs as an app on the home screen (PWA).")


def facts():
    sm = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    urls = re.findall(r"<loc>https://sakinaquran\.net(/[^<]*)</loc>", sm)
    en = [u for u in urls if u.startswith("/en/") or u == "/en/"]
    ar = [u for u in urls if u not in en]
    cnt = lambda lst, pre: sum(1 for u in lst if re.fullmatch(pre + r"[a-z0-9-]+/", u))
    about = (ROOT / "about" / "index.html").read_text(encoding="utf-8")
    m = re.search(r"أكثر من ([٠-٩]+) قارئ", about)
    if not m:
        raise SystemExit("ERROR: no «أكثر من N قارئ» on /about/")
    return {"total": len(urls), "ar": len(ar), "en": len(en),
            "surah_ar": cnt(ar, "/surahs/"), "surah_en": cnt(en, "/en/surahs/"),
            "profiles": cnt(ar, "/reciters/"), "tracks": cnt(ar, "/reciters/[a-z0-9-]+/"),
            "adh_ar": cnt(ar, "/adhkar/"), "adh_en": cnt(en, "/en/adhkar/"),
            "pt_ar": cnt(ar, "/prayer-times/"), "pt_en": cnt(en, "/en/prayer-times/"),
            "rad_ar": cnt(ar, "/radio/"), "rad_en": cnt(en, "/en/radio/"), "reciters": from_ar(m.group(1))}


def city_methods():
    js = (ROOT / "data.js").read_text(encoding="utf-8")
    cities = [(n, int(mt)) for n, mt in re.findall(r'name: "([^"]+)",[^}]*?method: (\d+)', js)]
    reg = json.loads((ROOT / "scripts" / "data" / "registries.json").read_text(encoding="utf-8"))["prayer_cities"]
    out = {}
    for c in reg:
        label = c["name"].replace("مواقيت الصلاة اليوم في ", "").strip()
        hit = [mt for n, mt in cities if n == label] or [mt for n, mt in cities if label in n or n in label]
        if not hit:
            raise SystemExit(f"ERROR: no data.js city for {c['slug']} ({label})")
        if hit[0] not in ALADHAN:
            raise SystemExit(f"ERROR: method {hit[0]} for {c['slug']} has no AlAdhan name here")
        out[c["slug"]] = ALADHAN[hit[0]]
    return out


def build(text: str) -> str:
    f = facts()
    when = datetime.date.today().isoformat()
    m0 = re.search(r"^Site size \(sitemap\.xml, (\d{4}-\d{2}-\d{2})\): (.*)$", text, re.M)
    if not m0:
        raise SystemExit("ERROR: no «Site size» line in llms.txt")
    body = (f"{f['total']} indexable pages — {f['ar']} Arabic and {f['en']} English; {f['surah_ar']} surah pages in each language"
            if f["surah_ar"] == f["surah_en"] else
            f"{f['total']} indexable pages — {f['ar']} Arabic and {f['en']} English; {f['surah_ar']} Arabic and {f['surah_en']} English surah pages")
    body += (f", {f['adh_ar']} Arabic adhkar sections and {f['adh_en']} English adhkar sections, prayer times for {f['pt_ar']} cities in each language"
             f" and {f['rad_ar']} radio station pages in each language.")
    body += f" Reciter directory per language: {f['profiles']} profiles and {f['tracks']} individual reciter-surah pages."
    # keep the old date when nothing changed, so --check doesn't fail just because a day passed
    stamp = m0.group(1) if m0.group(2) == body else when
    # GEO guard: one Site size line, no stale "no official profiles" beside the official Page
    text = re.sub(r"^Official social profiles: none yet\..*\n", "", text, flags=re.M)
    parts = re.split(r"(?m)^(Site size \(sitemap\.xml, .*)$", text)
    if len(parts) > 3:
        text = parts[0] + parts[1] + "".join(parts[2::2][1:]) + "".join(parts[3::2])
        m0 = re.search(r"^Site size \(sitemap\.xml, (\d{4}-\d{2}-\d{2})\): (.*)$", text, re.M)
    text = re.sub(r"(\[الأذكار\]\(https://sakinaquran\.net/adhkar/\): )\d+ قسمًا", rf"\g<1>{f['adh_ar']} قسمًا", text)
    text = text[:m0.start()] + f"Site size (sitemap.xml, {stamp}): {body}" + text[m0.end():]
    text = re.sub(r"adhkar in \d+ sections", f"adhkar in {f['adh_ar']} sections", text)
    text = re.sub(r"More than \d+ reciters", f"More than {f['reciters']} reciters", text)
    # the one definition, Arabic then English
    d_ar, d_en = DEF_AR.format(n=to_ar(f["reciters"])), DEF_EN.format(n=f["reciters"])
    text = re.sub(r"^> سكينة قرآن \(Sakina Quran\).*$", lambda m: "> " + d_ar, text, count=1, flags=re.M)
    text = re.sub(r"^- What is Sakina Quran\? .*$", lambda m: "- What is Sakina Quran? " + d_ar + " In English: " + d_en, text, count=1, flags=re.M)
    if "\n> Sakina Quran (سكينة قرآن)" in text:
        text = re.sub(r"^> Sakina Quran \(سكينة قرآن\).*$", lambda m: "> " + d_en, text, count=1, flags=re.M)
    else:
        text = re.sub(r"^(> سكينة قرآن \(Sakina Quran\).*)$", lambda m: m.group(1) + "\n>\n> " + d_en, text, count=1, flags=re.M)
    # prayer cities: each line names its calculation method
    meth = city_methods()
    def city(m):
        slug = m.group(2)
        return f"- [{m.group(1)}](https://sakinaquran.net/prayer-times/{slug}/)" + (f" — calculation method: {meth[slug]}" if slug in meth else "")
    text = re.sub(r"^- \[([^\]]+)\]\(https://sakinaquran\.net/prayer-times/([a-z0-9-]+)/\)(?: — calculation method: .*)?$", city, text, flags=re.M)
    return text


def main() -> int:
    p = ROOT / "llms.txt"
    old = p.read_text(encoding="utf-8")
    new = build(old)
    if "--check" in sys.argv:
        if new != old:
            print("ERROR: llms.txt is out of date. Run: python3 scripts/build_llms.py")
            return 1
        print("build_llms --check: llms.txt up to date")
        return 0
    if new != old:
        p.write_text(new, encoding="utf-8")
    print("build_llms: llms.txt " + ("updated" if new != old else "unchanged"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
