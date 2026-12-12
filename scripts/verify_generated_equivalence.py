#!/usr/bin/env python3
"""Prove generated pages preserve the pre-generator pages semantically.

Compares every SEO page in a git ref (default HEAD) with the working tree:
title, description, robots, canonical, OG/Twitter values, JSON-LD (deep
equal), <main> content (byte equal), internal href multiset, audio/stream
src multiset. Head attribute order / JSON spacing may differ; nothing
user- or crawler-visible may.

    python3 scripts/verify_generated_equivalence.py [git-ref]
"""
from __future__ import annotations

import collections
import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def meta(content: str, key: str) -> str | None:
    m = re.search(r'<meta[^>]*(?:property|name)="' + re.escape(key) +
                  r'"[^>]*content="([^"]*)"', content) or \
        re.search(r'<meta[^>]*content="([^"]*)"[^>]*(?:property|name)="' +
                  re.escape(key) + r'"', content)
    return html.unescape(m.group(1)) if m else None


def fields(content: str) -> dict:
    head = content.split("</head>")[0]
    canonical = re.search(r'<link[^>]*rel="canonical"[^>]*href="([^"]*)"', head) or \
        re.search(r'<link[^>]*href="([^"]*)"[^>]*rel="canonical"', head)
    return {
        "title": html.unescape(re.search(r"<title>(.*?)</title>", head, re.S).group(1)),
        "description": meta(head, "description"),
        "robots": meta(head, "robots"),
        "canonical": canonical.group(1) if canonical else None,
        "og": {k: meta(head, "og:" + k)
               for k in ("type", "title", "description", "url", "image")},
        "twitter": {k: meta(head, "twitter:" + k)
                    for k in ("title", "description", "image")},
        "schema": json.loads(re.search(
            r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1)),
        "main": content[content.index("</header>"):content.index("<footer>")],
        "hrefs": collections.Counter(re.findall(r'href="([^"]*)"', content)),
        "audio": collections.Counter(re.findall(
            r'(?:src|data-src|data-stream)="((?:https?:)?//[^"]+)"', content)),
        "preconnect": collections.Counter(re.findall(
            r'<link rel="preconnect" href="([^"]+)"', head)),
    }


def main() -> int:
    ref = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
    files = subprocess.check_output(
        ["git", "ls-tree", "-r", "--name-only", ref], cwd=ROOT, text=True).splitlines()
    pages = [f for f in files if f.endswith("/index.html")]
    problems = []
    for rel in pages:
        old = subprocess.check_output(["git", "show", f"{ref}:{rel}"],
                                      cwd=ROOT, text=True)
        new = (ROOT / rel).read_text(encoding="utf-8")
        fo, fn = fields(old), fields(new)
        for key in fo:
            if fo[key] != fn[key]:
                problems.append(f"{rel}: {key} differs")
    print(f"compared {len(pages)} pages vs {ref}: {len(problems)} difference(s)")
    for p in problems[:30]:
        print(" ", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
