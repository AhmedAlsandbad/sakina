#!/usr/bin/env python3
"""One-time (re-runnable) extraction of the SEO pages into structured data.

Reads the committed pages and writes:
  scripts/data/pages.json       one record per SEO page (268): SEO fields,
                                parsed JSON-LD, preconnects, shell variant,
                                verbatim <main> content, sitemap entry
  scripts/data/shell.json       header/footer/dock templates (asset ?v=
                                values become {{v:/path}} placeholders that
                                the generator fills with current hashes)
  scripts/data/registries.json  reciters / surahs / prayer cities / adhkar /
                                radio stations derived from the pages.
                                Surah records carry text/fadl/tafsir = null
                                slots for future content (no text yet).

After extraction, scripts/generate_pages.py owns the pages: edit the data,
regenerate, and --check proves generated == committed. Re-running this
extractor overwrites the data from the pages, so only use it to re-sync
after deliberate hand edits.
"""
from __future__ import annotations

import hashlib
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts" / "data"
SITE = "https://sakinaquran.net"

ASSET_RE = re.compile(
    r'(?P<path>/[A-Za-z0-9_./-]+\.(?:js|css|png|svg|ico|woff2|webmanifest))\?v=[0-9A-Za-z]+')


def placeholderize(text: str) -> str:
    return ASSET_RE.sub(lambda m: m.group("path") + "?v={{v:" + m.group("path") + "}}", text)


def meta(content: str, key: str) -> str | None:
    m = re.search(r'<meta[^>]*(?:property|name)="' + re.escape(key) +
                  r'"[^>]*content="([^"]*)"', content) or \
        re.search(r'<meta[^>]*content="([^"]*)"[^>]*(?:property|name)="' +
                  re.escape(key) + r'"', content)
    return html.unescape(m.group(1)) if m else None


def block(content: str, pattern: str) -> str:
    m = re.search(pattern, content, re.S)
    assert m, pattern
    return m.group(0)


def page_type(path: str) -> str:
    parts = path.split("/")
    if len(parts) == 2:
        return "section"
    if parts[0] == "reciters" and len(parts) == 3:
        return "reciter-hub"
    if parts[0] == "reciters":
        return "reciter-surah"
    if parts[0] == "surahs":
        return "surah-hub"
    if parts[0] == "prayer-times":
        return "prayer-city"
    if parts[0] == "adhkar":
        return "adhkar-category"
    if parts[0] == "radio":
        return "radio-station"
    return "page"


def main() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    page_files = sorted(p for p in ROOT.rglob("index.html")
                        if p != ROOT / "index.html" and ".git" not in p.parts)
    assert len(page_files) == 268, len(page_files)

    # Sitemap entries in committed order (home first, then the 268 pages).
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    entries = re.findall(
        r"<url><loc>([^<]+)</loc><lastmod>([^<]+)</lastmod>"
        r"(?:<priority>([^<]+)</priority>)?</url>", sitemap)
    assert len(entries) == 269, len(entries)
    sitemap_by_url = {u: {"order": i, "lastmod": lm, "priority": pr or None}
                      for i, (u, lm, pr) in enumerate(entries)}

    headers: dict[str, str] = {}
    footers: dict[str, str] = {}
    dock = None

    def variant(store: dict[str, str], text: str, kind: str) -> str:
        text = placeholderize(text)
        for name, existing in store.items():
            if existing == text:
                return name
        name = f"{kind}-{len(store) + 1}"
        store[name] = text
        return name

    pages = []
    for f in page_files:
        rel = f.relative_to(ROOT).as_posix()
        content = f.read_text(encoding="utf-8")
        head, _, body = content.partition("</head>")
        title = html.unescape(re.search(r"<title>(.*?)</title>", head, re.S).group(1))
        canonical = re.search(r'<link[^>]*rel="canonical"[^>]*href="([^"]*)"', head) or \
            re.search(r'<link[^>]*href="([^"]*)"[^>]*rel="canonical"', head)
        schema = json.loads(re.search(
            r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1))
        preconnect = [[m.group(1), bool(m.group(2))] for m in re.finditer(
            r'<link rel="preconnect" href="([^"]+)"( crossorigin)?>', head)]
        head_extra = []
        for line in head.splitlines():
            if "/reciters/directory." in line:
                head_extra.append(placeholderize(line.strip()))
        header = block(body, r'<header class="top">.*?</header>')
        footer = block(body, r"<footer>.*?</footer>")
        main_html = body[body.index("</header>") + len("</header>"):body.index("<footer>")]
        dock_m = re.search(r'<div class="dock[^"]*">.*?</div>\n', body, re.S)
        if dock_m:
            this_dock = placeholderize(dock_m.group(0))
            assert dock is None or dock == this_dock
            dock = this_dock
        url = SITE + "/" + rel[: -len("index.html")]
        pages.append({
            "path": rel[: -len("/index.html")],
            "type": page_type(rel),
            "title": title,
            "description": meta(head, "description"),
            "robots": meta(head, "robots"),
            "canonical": canonical.group(1),
            "og": {k: meta(head, "og:" + k)
                   for k in ("type", "title", "description", "url", "image")},
            "twitter": {k: meta(head, "twitter:" + k)
                        for k in ("title", "description", "image")},
            "schema": schema,
            "preconnect": preconnect,
            "head_extra": head_extra,
            "shell": {"header": variant(headers, header, "header"),
                      "footer": variant(footers, footer, "footer"),
                      "dock": bool(dock_m)},
            "main_html": main_html,
            "sitemap": sitemap_by_url[url],
        })

    # Majority shell variants get readable names.
    def rename_majority(store: dict[str, str], pages_key: str, new: str) -> None:
        from collections import Counter
        counts = Counter(p["shell"][pages_key] for p in pages)
        old = counts.most_common(1)[0][0]
        store[new] = store.pop(old)
        for p in pages:
            if p["shell"][pages_key] == old:
                p["shell"][pages_key] = new
    rename_majority(headers, "header", "full")
    rename_majority(footers, "footer", "full")

    home_entry = sitemap_by_url[SITE + "/"]
    (DATA / "pages.json").write_text(json.dumps(
        {"home_sitemap": home_entry, "pages": pages},
        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (DATA / "shell.json").write_text(json.dumps(
        {"headers": headers, "footers": footers, "dock": dock},
        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    # ---- Registries derived from the pages ----
    by_path = {p["path"]: p for p in pages}

    def h1(page: dict) -> str:
        return re.sub(r"<[^>]+>", "", re.search(r"<h1[^>]*>(.*?)</h1>",
                                                page["main_html"], re.S).group(1)).strip()

    reciters = []
    for p in pages:
        if p["type"] != "reciter-hub":
            continue
        slug = p["path"].split("/")[1]
        surah_pages = sorted({m.split("/")[3] for m in re.findall(
            r'href="(/reciters/' + slug + r'/[^"]+/)"', p["main_html"])})
        audio = {}
        for s in surah_pages:
            detail = by_path[f"reciters/{slug}/{s}"]["main_html"]
            srcs = re.findall(r'<audio[^>]*src="([^"]+)"', detail)
            audio[s] = srcs[0] if srcs else None
        reciters.append({
            "slug": slug,
            "name": h1(p).removeprefix("القرآن الكريم بصوت ").strip(),
            "surah_pages": surah_pages,
            "audio": audio,
        })

    surahs = []
    for p in pages:
        if p["type"] != "surah-hub":
            continue
        slug = p["path"].split("/")[1]
        facts = re.findall(r"<span><b>(\d+)</b><small>", p["main_html"])
        stated = re.search(r"بصوت\s*(\d+)\s*من", p["main_html"])
        revelation = re.search(r"سورة (مكية|مدنية)", p["main_html"])
        surahs.append({
            "slug": slug,
            "name": h1(p).removeprefix("سورة ").split(" كاملة")[0].strip(),
            "number": int(facts[0]) if facts else None,
            "verses": int(facts[1]) if len(facts) > 1 else None,
            "revelation": revelation.group(1) if revelation else None,
            "reciters": sorted(set(re.findall(
                r'href="/reciters/([^/"]+)/', p["main_html"]))),
            "stated_reciter_count": int(stated.group(1)) if stated else None,
            # Future content slots — intentionally empty, no text yet.
            "text": None,
            "fadl": None,
            "tafsir": None,
        })

    def simple(kind: str) -> list[dict]:
        return [{"slug": p["path"].split("/")[1], "name": h1(p)}
                for p in pages if p["type"] == kind]

    registries = {
        "reciters": reciters,
        "surahs": surahs,
        "prayer_cities": simple("prayer-city"),
        "adhkar": simple("adhkar-category"),
        "radio": simple("radio-station"),
    }
    (DATA / "registries.json").write_text(json.dumps(
        registries, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    print(f"pages={len(pages)} headers={list(headers)} footers={list(footers)}")
    print({k: len(v) for k, v in registries.items()})
    for name in ("pages.json", "shell.json", "registries.json"):
        data = (DATA / name).read_bytes()
        print(name, len(data), hashlib.sha256(data).hexdigest()[:8])


if __name__ == "__main__":
    main()
