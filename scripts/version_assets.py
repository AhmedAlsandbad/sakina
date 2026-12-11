#!/usr/bin/env python3
"""Content-hash cache busting for Sakina.

Run after editing any JS/CSS (or a pinned image):

    python3 scripts/version_assets.py          # rewrite every ?v= and the SW cache name
    python3 scripts/version_assets.py --check  # exit 1 if anything is stale (used by CI)

Rules
- JS/CSS/fonts referenced with ?v= get ?v=<first 8 hex of sha256(file)>. Because files such as
  app.js or sw-core.js contain ?v= references themselves, rewriting repeats until nothing changes.
  Font URLs are versioned everywhere they appear (fonts.css @font-face src, HTML preload links,
  sw-core.js SHELL) so a changed font can never be served stale by the SW's cache-first handler,
  and unchanged fonts are copy-forward eligible at SW install. The preload href and the
  @font-face src for a font must stay byte-identical (query included) or browsers download twice;
  both are rewritten from the same content hash here, so they cannot drift.
- Images (png/svg/ico) keep their existing integer ?v= so manifest icon URLs stay stable
  (changing them can make installed apps prompt for an icon update). Their content hash is
  pinned in scripts/asset_pins.json; if the bytes change, write mode bumps the integer once.
- Unversioned references are never touched.
- sw-core.js `const V = "sakina-<hash>"` is a hash of every SHELL entry plus the content of the
  file it points at, so it changes whenever any precached asset changes.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PINS_FILE = ROOT / "scripts" / "asset_pins.json"
HASHED_EXT = {".js", ".css", ".woff2"}
PINNED_EXT = {".png", ".svg", ".ico"}
SCAN_EXT = {".html", ".js", ".css", ".webmanifest"}
SKIP_DIRS = {".git", "scripts", "tools", "supabase", "node_modules"}

REF_RE = re.compile(
    r'(?<=["\'(=\s])(?P<path>(?:\.{0,2}/)?[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:js|css|png|svg|ico|webmanifest|woff2))\?v=(?P<v>[0-9A-Za-z]+)'
)
SW_NAME_RE = re.compile(r'const V = "sakina-[0-9A-Za-z]+";')
SHELL_RE = re.compile(r"const SHELL = \[(.*?)\];", re.S)


def sha8(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:8]


def scan_files() -> list[Path]:
    out = []
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file() or p.suffix not in SCAN_EXT:
            continue
        if SKIP_DIRS & set(p.relative_to(ROOT).parts):
            continue
        out.append(p)
    return out


def resolve(ref: str, holder: Path) -> Path:
    if ref.startswith("/"):
        return ROOT / ref.lstrip("/")
    return (holder.parent / ref).resolve()


def load_pins() -> dict:
    try:
        return json.loads(PINS_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


def key_of(target: Path) -> str:
    return "/" + target.relative_to(ROOT).as_posix()


def wanted_version(target: Path, current: str, pins: dict, write: bool, errors: list[str]) -> str:
    data = target.read_bytes()
    if target.suffix in HASHED_EXT:
        return sha8(data)
    if target.suffix in PINNED_EXT or target.suffix == ".webmanifest":
        key, h = key_of(target), sha8(data)
        pin = pins.get(key)
        if pin is None:
            if write:
                pins[key] = {"v": current, "sha": h}
            else:
                errors.append(f"{key}: versioned image is not pinned in scripts/asset_pins.json (run version_assets.py)")
            return current
        if pin["sha"] != h:
            if write:
                bumped = str(int(pin["v"]) + 1) if str(pin["v"]).isdigit() else h
                pins[key] = {"v": bumped, "sha": h}
                return bumped
            errors.append(f"{key}: content changed since it was pinned at ?v={pin['v']} (run version_assets.py)")
        return pins[key]["v"]
    return current


def shell_cache_name(sw_core: str) -> str | None:
    m = SHELL_RE.search(sw_core)
    if not m:
        return None
    h = hashlib.sha256()
    for entry in re.findall(r'"([^"]+)"', m.group(1)):
        path = entry.split("?", 1)[0]
        f = ROOT / ("index.html" if path == "/" else path.lstrip("/"))
        h.update(entry.encode())
        h.update(f.read_bytes() if f.is_file() else b"<missing>")
    return "sakina-" + h.hexdigest()[:8]


def run(write: bool) -> list[str]:
    """Return a list of problems. In write mode, files are fixed and the list holds only hard errors."""
    pins = load_pins()
    files = scan_files()
    stale: list[str] = []
    errors: list[str] = []
    for _ in range(12):  # references nest (sw-core -> app.js -> app-core), so iterate to a fixed point
        changed = False
        for holder in files:
            text = holder.read_text(encoding="utf-8")

            def sub(m: re.Match) -> str:
                target = resolve(m.group("path"), holder)
                if not target.is_file():
                    msg = f"{holder.relative_to(ROOT)}: reference to missing file {m.group('path')}"
                    if msg not in errors:
                        errors.append(msg)
                    return m.group(0)
                v = wanted_version(target, m.group("v"), pins, write, errors)
                if v != m.group("v"):
                    stale.append(f"{holder.relative_to(ROOT)}: {m.group('path')}?v={m.group('v')} should be ?v={v}")
                return f"{m.group('path')}?v={v}"

            new = REF_RE.sub(sub, text)
            if holder.name == "sw-core.js" and holder.parent == ROOT:
                name = shell_cache_name(new)
                if name is None or not SW_NAME_RE.search(new):
                    errors.append("sw-core.js: SHELL list or `const V = \"sakina-…\"` not found")
                elif f'const V = "{name}";' not in new:
                    stale.append(f"sw-core.js: cache name should be {name}")
                    new = SW_NAME_RE.sub(f'const V = "{name}";', new)
            if new != text:
                changed = True
                if write:
                    holder.write_text(new, encoding="utf-8")
        if not write or not changed:
            break
    if write:
        PINS_FILE.write_text(json.dumps(dict(sorted(pins.items())), indent=2) + "\n", encoding="utf-8")
        return errors
    return errors + sorted(set(stale))


def check() -> list[str]:
    return run(write=False)


def main() -> int:
    if "--check" in sys.argv:
        problems = check()
        if problems:
            print("Asset versions are stale. Run: python3 scripts/version_assets.py")
            for p in problems:
                print(" -", p)
            return 1
        print("Asset versions are up to date.")
        return 0
    errors = run(write=True)
    for e in errors:
        print("ERROR:", e)
    if errors:
        return 1
    leftover = check()
    if leftover:
        for p in leftover:
            print("STILL STALE:", p)
        return 1
    print("Asset versions updated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
