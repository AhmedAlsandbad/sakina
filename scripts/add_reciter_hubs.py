#!/usr/bin/env python3
"""Row 67 (Dec 30): reciter hub pages for reciters who are in the app (CUSTOM_RECITERS) with a full mushaf but had no
page of their own. Each page: the 114 surahs (playable, continuing in order), the riwaya, where the recording comes
from, and a bio only where one has a real source (none here, so none is written). Template: Mohamed Obada's page.

    python3 scripts/add_reciter_hubs.py      # add the pages that are missing (idempotent), then run generate_og + generate_pages
"""
from __future__ import annotations
import copy, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
SITE = "https://sakinaquran.net"

# slug, Arabic name (as in the app), English name, app reciter id, moshaf id, server, source link, source label
NEW = [
    ("muhammad-patel", "محمد سليمان باتل", "Muhammad Sulaiman Patel", -127, -1271, "https://download.quranicaudio.com/quran/muhammad_patel/", "https://quranicaudio.com/", "QuranicAudio"),
    ("sadaqat-ali", "صدقات علي", "Sadaqat Ali", -126, -1261, "https://download.quranicaudio.com/quran/sadaqat_ali/", "https://quranicaudio.com/", "QuranicAudio"),
    ("ahmed-kasab", "أحمد كاسب", "Ahmed Kasab", -124, -1241, "https://archive.org/download/ahmed-kasab/", "https://archive.org/details/ahmed-kasab", "archive.org"),
    ("abdulmunim-abdulmubdi", "عبد المنعم عبد المبدئ", "Abdulmun'im Abdulmubdi", -123, -1231, "https://download.quranicaudio.com/quran/abdulmun3im_abdulmubdi2/", "https://quranicaudio.com/", "QuranicAudio"),
    ("hamad-sinan", "حمد سنان", "Hamad Sinan", -122, -1221, "https://download.quranicaudio.com/quran/hamad_sinan/", "https://quranicaudio.com/", "QuranicAudio"),
    ("aziz-alili", "عزيز عليلي", "Aziz Alili", -121, -1211, "https://download.quranicaudio.com/quran/aziz_alili/", "https://quranicaudio.com/", "QuranicAudio"),
    ("asim-abdulaleem", "عاصم عبد العليم", "Asim Abdulaleem", -120, -1201, "https://download.quranicaudio.com/quran/asim_abdulaleem/", "https://quranicaudio.com/", "QuranicAudio"),
]
TEMPLATE = "reciters/mohamed-obada"


def badge(name: str) -> str:
    ch = name.strip()[0]
    return ch


def main() -> int:
    pages = json.loads((DATA / "pages.json").read_text(encoding="utf-8"))
    reg = json.loads((DATA / "registries.json").read_text(encoding="utf-8"))
    en = json.loads((DATA / "en.json").read_text(encoding="utf-8"))
    cdn = json.loads((DATA / "cdn-surahs.json").read_text(encoding="utf-8"))
    by = {p["path"]: p for p in pages["pages"]}
    tpl = by[TEMPLATE]
    tpl_s = json.dumps(tpl, ensure_ascii=False)
    hub = by["reciters"]
    added = 0
    order = max((p.get("sitemap") or {}).get("order", 0) for p in pages["pages"])
    for slug, ar, en_name, rid, mid, server, src, src_label in NEW:
        path = f"reciters/{slug}"
        if path in by:
            continue
        s = tpl_s
        s = s.replace("reciters/mohamed-obada", path).replace("reciters-mohamed-obada", "reciters-" + slug)
        s = s.replace("محمد عبادة", ar).replace("Mohamed Obada", en_name)
        s = s.replace("https://archive.org/download/mohammed-abada/", server)
        s = s.replace("reciter=-125&amp;moshaf=-1251", f"reciter={rid}&amp;moshaf={mid}")
        p = json.loads(s)
        # no photo and no channel for these reciters: the letter mark, no image or sameAs in the schema
        main = p["main_html"]
        main = re.sub(r'<span class="rec-hero-art"><img [^>]*></span>', f'<span class="rec-hero-art rec-hero-mono" aria-hidden="true">{badge(ar)}</span>', main, count=1)
        main = re.sub(r'<p class="rec-bio-src">.*?</p>', f'<p class="rec-bio-src"><a href="{src}" rel="noopener">مصدر التسجيل: {src_label}</a></p>', main, count=1, flags=re.S)
        p["main_html"] = main
        ent = p["schema"]["@graph"][0]["mainEntity"]
        ent.pop("image", None); ent.pop("sameAs", None)
        ent["alternateName"] = [en_name]
        host = re.match(r"https://[^/]+", server).group(0)
        p["preconnect"] = [[host, False]]
        order += 1
        p["sitemap"] = {"order": order, "lastmod": "2026-12-31", "priority": None}
        pages["pages"].append(p); by[path] = p
        # directory card and its ItemList
        card = (f'<a class="card directory-card" href="/{path}/"><b>{ar}</b><small lang="en" dir="ltr">{en_name}</small>'
                '<span class="directory-arrow" aria-hidden="true">‹</span></a>\n')
        anchor = '</div>\n<p><a href="/#quran">تصفح كل القرّاء في المصحف</a></p>'
        assert anchor in hub["main_html"], "directory anchor"
        hub["main_html"] = hub["main_html"].replace(anchor, card + anchor, 1)
        il = next(g for g in hub["schema"]["@graph"] if g.get("@type") == "ItemList")
        il["itemListElement"].append({"@type": "ListItem", "position": len(il["itemListElement"]) + 1, "name": ar, "url": f"{SITE}/{path}/"})
        il["numberOfItems"] = len(il["itemListElement"])
        reg["reciters"].append({"slug": slug, "name": ar, "surah_pages": [], "audio": {"al-fatiha": server + "001.mp3"},
                                "player": f"/?reciter={rid}&amp;moshaf={mid}#quran", "aliases": en_name})
        en["reciters"][slug] = en_name
        cdn["bases"][server] = "all"
        added += 1
    (DATA / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "registries.json").write_text(json.dumps(reg, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "en.json").write_text(json.dumps(en, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "cdn-surahs.json").write_text(json.dumps(cdn, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"add_reciter_hubs: {added} page(s) added")
    return 0


if __name__ == "__main__":
    sys.exit(main())
