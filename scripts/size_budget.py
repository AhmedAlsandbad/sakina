#!/usr/bin/env python3
"""Row 36 (size checks): the size of the files every visitor downloads, raw and gzipped, against a budget, and against
main when a base ref is given. Over budget or more than 5 KB (gz) heavier than main shows as a warning on the PR;
it does not fail the run, so no release is blocked by it.

    python3 scripts/size_budget.py [--base origin/main]
"""
from __future__ import annotations
import gzip, os, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# gzipped KB; set Dec 31 about 5% above the sizes then, so growth shows; lower them as files get lighter (row 79)
BUDGET_GZ_KB = {
    "index.html": 52, "app.bundle.css": 28, "ui-part2.min.css": 110, "ui-refresh.css": 4.5,
    "app-core.js": 119, "data.js": 7, "app.js": 1.5, "scene-alive.js": 30, "scenery.js": 22, "home-hub.js": 21,
    "ui-refresh.js": 24, "guide.js": 5.5, "motion.js": 4.5, "sakina-tools.js": 34, "seo.js": 2, "seo-core.js": 35, "sw.js": 0.5,
}


def size(data: bytes) -> tuple[int, int]:
    return len(data), len(gzip.compress(data, 9))


def main() -> int:
    base = sys.argv[sys.argv.index("--base") + 1] if "--base" in sys.argv else None
    rows, warn = [], []
    for name, budget in BUDGET_GZ_KB.items():
        p = ROOT / name
        if not p.exists():
            continue
        raw, gz = size(p.read_bytes())
        line = f"{name:18} {raw/1024:8.1f} KB raw {gz/1024:7.1f} KB gz  (budget {budget} KB gz)"
        if gz / 1024 > budget:
            warn.append(f"{name} is {gz/1024:.1f} KB gzipped, over its {budget} KB budget")
        if base:
            try:
                old = subprocess.run(["git", "show", f"{base}:{name}"], cwd=ROOT, capture_output=True, check=True).stdout
                d = gz - size(old)[1]
                line += f"  {'+' if d >= 0 else ''}{d/1024:.1f} KB vs {base}"
                if d > 5 * 1024:
                    warn.append(f"{name} is {d/1024:.1f} KB (gz) heavier than {base}")
            except subprocess.CalledProcessError:
                line += "  (new file)"
        rows.append(line)
    print("\n".join(rows))
    for w in warn:
        print(f"::warning title=File size::{w}" if os.environ.get("GITHUB_ACTIONS") else f"WARNING {w}")
    summ = os.environ.get("GITHUB_STEP_SUMMARY")
    if summ:
        with open(summ, "a", encoding="utf-8") as f:
            f.write("### File sizes\n```\n" + "\n".join(rows) + "\n```\n" + "".join(f"- {w}\n" for w in warn))
    return 0


if __name__ == "__main__":
    sys.exit(main())
