#!/usr/bin/env python3
"""Pre-render the home page station cards into index.html from data.js.

app-core.js still renders the interactive cards (icons, favourite buttons) on start-up, but
shipping the same cards in the HTML means the first paint already has the final layout, so
filling #stations no longer pushes the rest of the page down (CLS) and LCP is not delayed.

    python3 scripts/prerender_stations.py          # rewrite the block in index.html
    python3 scripts/prerender_stations.py --check  # exit 1 if it is out of date (CI)

Run scripts/version_assets.py afterwards (index.html is part of the SW shell).
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLOCK_RE = re.compile(r'<div class="stations" id="stations">.*?</div><!-- /stations -->|<div class="stations" id="stations"></div>', re.S)
FIELD_RE = re.compile(r'(\w+):\s*"((?:[^"\\]|\\.)*)"')


def stations() -> list[dict]:
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    body = src.split("SAKINA.STATIONS = [", 1)[1].split("];", 1)[0]
    out = []
    for line in body.splitlines():
        fields = dict(FIELD_RE.findall(line))
        if "id" in fields:
            out.append(fields)
    if not out:
        raise SystemExit("prerender_stations: no stations found in data.js")
    return out


def emblem(name: str) -> str:
    """First letter of the city name (without «ال»), the same rule app-core.js uses."""
    n = name[2:] if name.startswith("ال") and len(name) > 3 else name
    return n[:1]


def render() -> str:
    cards = "".join(
        '<div class="station-fav"><button class="st" data-key="st:{id}" data-st="{id}"><span class="sr-only">تشغيل </span>'
        '<span class="st-emblem" aria-hidden="true">{initial}</span><span class="flag">{tag}</span><h3>{name}</h3><small>{note}</small><span class="mini pi">'
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg></span></button></div>'.format(
            initial=html.escape(emblem(s.get("name", ""))),
            **{k: html.escape(s.get(k, "")) for k in ("id", "tag", "name", "note")})
        for s in stations()
    )
    return f'<div class="stations" id="stations">{cards}</div><!-- /stations -->'


def main() -> int:
    index = ROOT / "index.html"
    text = index.read_text(encoding="utf-8")
    if not BLOCK_RE.search(text):
        print("prerender_stations: #stations block not found in index.html")
        return 1
    new = BLOCK_RE.sub(lambda m: render(), text, count=1)
    if "--check" in sys.argv:
        if new != text:
            print("index.html station cards are stale. Run: python3 scripts/prerender_stations.py")
            return 1
        print("Station cards are up to date.")
        return 0
    if new != text:
        index.write_text(new, encoding="utf-8")
        print("index.html station cards updated.")
    else:
        print("Station cards already up to date.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
