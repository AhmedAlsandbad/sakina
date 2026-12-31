#!/usr/bin/env python3
"""Submit Sakina URLs to IndexNow (api.indexnow.org + Bing).

    python3 scripts/indexnow_submit.py                 # all sitemap.xml URLs
    python3 scripts/indexnow_submit.py --wait-publish  # wait until the live
        sitemap matches the repo sitemap (GitHub Pages lag) before submitting
    python3 scripts/indexnow_submit.py --changed BEFORE_SHA HEAD
        # only pages changed between the two commits (all sitemap URLs when
        # sitemap.xml itself changed) — used by .github/workflows/indexnow.yml

Every request has a hard timeout and retries with backoff; the actual HTTP
status of each endpoint tried is printed and the exit code is non-zero
unless one answers 200/202. A timeout is reported as a timeout, never
as success.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://sakinaquran.net"
HOST = "sakinaquran.net"
# Public by design: the same key is served at /<key>.txt and named in the workflow.
KEY = os.environ.get("INDEXNOW_KEY", "fc2f13ca9038ec3aac41849d58aab04c")
# Bing first: api.indexnow.org read-times-out from some networks (observed
# 2026-12-12 from the dev VM: 4x30s timeouts while Bing answered 200 at
# once). Per the IndexNow protocol one participating endpoint shares the
# submission with the others, so we stop at the first 200/202 and only fall
# through to the next endpoint on failure.
ENDPOINTS = ["https://www.bing.com/indexnow", "https://api.indexnow.org/indexnow"]
TIMEOUT = 30
RETRY_DELAYS = [5, 15, 45]


def sitemap_urls(text: str) -> list[str]:
    return sorted(set(re.findall(r"<loc>(https://[^<]+)</loc>", text)))


def changed_urls(before: str, sha: str) -> list[str]:
    try:
        out = subprocess.check_output(
            ["git", "diff", "--name-only", before, sha], cwd=ROOT, text=True)
        files = [x.strip() for x in out.splitlines() if x.strip()]
    except Exception:
        files = []
    if "sitemap.xml" in files or not files:
        return sitemap_urls((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    # Never submit noindex utility/preview/verification pages to IndexNow:
    # asking engines to index /sakina-v2.html or /offline.html contradicts
    # their noindex. Shared shell assets map to the homepage as the
    # representative URL (a full-sitemap submit happens when sitemap.xml
    # itself changes, which any generated-page change causes).
    noindex_pages = {"404.html", "offline.html", "sakina-v2.html"}
    shared_assets = {"app.js", "app-core.js", "app-loader.js", "data.js",
                     "seo.js", "seo-core.js", "analytics.js", "appearance.js",
                     "app.bundle.css", "seo.bundle.css", "ui-part2.css", "ui-part2.min.css",
                     "fonts.css", "sw.js", "manifest.webmanifest",
                     "robots.txt", "llms.txt"}
    urls = set()
    for p in files:
        if p in noindex_pages or re.fullmatch(r"google[a-z0-9_-]+\.html", p, re.I):
            continue
        if p == "index.html":
            urls.add(SITE + "/")
        elif p.endswith("/index.html"):
            urls.add(SITE + "/" + p[: -len("index.html")])
        elif p.endswith(".html"):
            urls.add(SITE + "/" + p)
        elif p in shared_assets:
            urls.add(SITE + "/")
    return sorted(urls) or [SITE + "/"]


def fetch(url: str, timeout: int = 20) -> tuple[int, str]:
    req = urllib.request.Request(url, headers={"User-Agent": "sakina-indexnow/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read().decode("utf-8", "replace")


def wait_for_publish(local_urls: list[str], max_wait: int = 300) -> bool:
    """Poll until the live key file answers and the live sitemap lists exactly
    the repo URLs, so we never submit pages Pages has not published yet."""
    deadline = time.time() + max_wait
    attempt = 0
    while True:
        attempt += 1
        try:
            status, body = fetch(f"{SITE}/{KEY}.txt")
            key_ok = status == 200 and body.strip() == KEY
        except Exception as e:
            key_ok, status = False, repr(e)
        live = []
        try:
            _, sm = fetch(f"{SITE}/sitemap.xml?cb={int(time.time())}")
            live = sitemap_urls(sm)
        except Exception:
            pass
        print(f"wait-for-publish #{attempt}: key_ok={key_ok} "
              f"live_sitemap={len(live)} repo_sitemap={len(local_urls)}")
        if key_ok and live == local_urls:
            return True
        if time.time() >= deadline:
            print("wait-for-publish: timed out; submitting anyway is NOT done — failing.")
            return False
        time.sleep(15)


def submit(endpoint: str, payload: dict) -> int | None:
    data = json.dumps(payload).encode("utf-8")
    for i, delay in enumerate([0] + RETRY_DELAYS):
        if delay:
            print(f"  retry {i} after {delay}s …")
            time.sleep(delay)
        req = urllib.request.Request(
            endpoint, data=data, method="POST",
            headers={"Content-Type": "application/json; charset=utf-8",
                     "User-Agent": "sakina-indexnow/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                body = r.read().decode("utf-8", "replace")[:200]
                print(f"{endpoint} -> HTTP {r.status} {body!r}")
                return r.status
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:200]
            print(f"{endpoint} -> HTTP {e.code} {body!r}")
            if e.code in (400, 403, 422):  # payload/key problem: retrying cannot help
                return e.code
        except Exception as e:  # timeout / DNS / connection reset
            print(f"{endpoint} -> ERROR {type(e).__name__}: {e}")
    return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--changed", nargs=2, metavar=("BEFORE", "SHA"))
    ap.add_argument("--wait-publish", action="store_true")
    ap.add_argument("--max-wait", type=int, default=300)
    args = ap.parse_args()

    local = sitemap_urls((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    urls = changed_urls(*args.changed) if args.changed else local
    print(f"Submitting {len(urls)} URL(s) (repo sitemap: {len(local)})")

    if args.wait_publish and not wait_for_publish(local, args.max_wait):
        return 1

    payload = {"host": HOST, "key": KEY,
               "keyLocation": f"{SITE}/{KEY}.txt", "urlList": urls[:10000]}
    results = {}
    for ep in ENDPOINTS:
        results[ep] = submit(ep, payload)
        if results[ep] in (200, 202):
            break
    print("Results:", results)
    return 0 if any(v in (200, 202) for v in results.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
