#!/usr/bin/env python3
"""Swap Sakina's hand-drawn icons for Phosphor duotone icons (MIT, phosphoricons.com).

Dec 24, Ahmed's pick: one icon family with one look everywhere. The SVGs are copied
into assets/icons/ (with Phosphor's licence), and this script writes them inline into
the tab bar (scripts/data/shell.json and the hand-kept index pages) and the home
shortcuts. Run it, then the usual build loop. Running it twice changes nothing.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / "assets" / "icons"

TARGETS = [  # (regex for the opening tag, icon name)
    (r'<a [^>]*data-nav="radio"[^>]*>', "radio"),
    (r'<a [^>]*data-nav="quran"[^>]*>', "book-open-text"),
    (r'<a [^>]*data-nav="ruqyah"[^>]*>', "shield-star"),
    (r'<a [^>]*data-nav="adhkar"[^>]*>', "hands-praying"),
    (r'<a [^>]*data-nav="prayer"[^>]*>', "mosque"),
    (r'<button class="discover-card" data-discover="stations"[^>]*>', "radio"),
    (r'<button class="discover-card" data-discover="favorites"[^>]*>', "heart"),
    (r'<button class="discover-card" data-discover="reciters"[^>]*>', "microphone-stage"),
    (r'<button class="discover-card" data-discover="surahs"[^>]*>', "list-numbers"),
    (r'<a class="discover-card" href="/#adhkar"[^>]*>', "hands-praying"),
    (r'<a class="discover-card" href="/#prayer"[^>]*>', "compass"),
    (r'<a class="discover-card" href="/weekly-wird/"[^>]*>', "calendar-check"),
    (r'<a class="discover-card" href="/tasbih/"[^>]*>', "hand-tap"),
    (r'<a class="discover-card" href="/en/#adhkar"[^>]*>', "hands-praying"),
    (r'<a class="discover-card" href="/en/#prayer"[^>]*>', "compass"),
    (r'<a class="discover-card" href="/en/weekly-wird/"[^>]*>', "calendar-check"),
    (r'<a class="discover-card" href="/en/tasbih/"[^>]*>', "hand-tap"),
]

def icon(name: str) -> str:
    raw = (ICONS / f"{name}-duotone.svg").read_text(encoding="utf-8")
    inner = re.search(r"<svg[^>]*>(.*)</svg>", raw, re.S).group(1).strip()
    return f'<svg class="ph" data-ph="{name}" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor">{inner}</svg>'

def apply(text: str) -> tuple[str, int]:
    total = 0
    for pat, name in TARGETS:
        rx = re.compile("(" + pat + r")(\s*(?:<span[^>]*>\s*)?)<svg\b.*?</svg>", re.S)
        text, n = rx.subn(lambda m: m.group(1) + m.group(2) + icon(name), text)
        total += n
    return text, total

def main() -> None:
    files = [ROOT / "index.html", ROOT / "en" / "index.html"]
    for f in files:
        if f.exists():
            t, n = apply(f.read_text(encoding="utf-8")); f.write_text(t, encoding="utf-8"); print(f.relative_to(ROOT), n)
    sj = ROOT / "scripts" / "data" / "shell.json"
    d = json.loads(sj.read_text(encoding="utf-8"))
    d["dock"], n = apply(d["dock"])
    sj.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"); print("shell.json dock", n)

if __name__ == "__main__":
    sys.exit(main())
