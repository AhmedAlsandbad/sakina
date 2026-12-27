#!/usr/bin/env python3
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
errors = []

sys.path.insert(0, str(Path(__file__).resolve().parent))
from version_assets import check as version_check  # noqa: E402
errors.extend(f"asset versions: {p}" for p in version_check())

def read(path):
    p = ROOT / path
    if not p.exists():
        errors.append(f"missing required file: {path}")
        return ""
    return p.read_text(encoding="utf-8", errors="replace")

analytics = read("analytics.js")
app_boot = read("app.js")
seo_boot = read("seo.js")
loader = read("app-loader.js")
sw_boot = read("sw.js")
sw_core = read("sw-core.js")

for token in ("__sakinaPwaLoader", "/pwa.js", "/reminders.js", "/ui-refresh.js", "/smart-audio-cache.js"):
    if token in analytics:
        errors.append(f"analytics.js still owns critical runtime token: {token}")

for token in ("/app-core.js?v=", "/app-loader.js?v="):
    if token not in app_boot:
        errors.append(f"app.js bootstrap missing: {token}")

for token in ("/seo-core.js?v=", "/app-loader.js?v="):
    if token not in seo_boot:
        errors.append(f"seo.js bootstrap missing: {token}")

for token in ("__sakinaPwaLoader", "/pwa.js?v=", "/reminders.js?v=", "/ui-refresh.js?v=", "/push-config.js?v=", "/media-session.js?v="):
    if token not in loader:
        errors.append(f"app-loader.js missing: {token}")

if not re.search(r'importScripts\("/sw-core\.js\?v=[0-9a-f]+"\)', sw_boot):
    errors.append("sw.js is not using a versioned sw-core bootstrap")

for token in ('const V = "sakina-', '"/app-core.js?v=', '"/app-loader.js?v=', '"/seo-core.js?v='):
    if token not in sw_core:
        errors.append(f"sw-core.js missing cache/runtime requirement: {token}")

for path in ("app-core.js", "seo-core.js", "sw-core.js", "media-session.js"):
    if not (ROOT / path).exists():
        errors.append(f"missing preserved core/runtime file: {path}")

index = read("index.html")
# Merging branches with different cache hashes can duplicate both entry points.
for path, source, marker in (("index.html", index, 'src="app.js?v='), ("app.js", app_boot, "/app-core.js?v=")):
    if re.search(r"(?m)^(?:<<<<<<< |=======\s*$|>>>>>>> )", source):
        errors.append(f"{path}: unresolved merge conflict")
    if source.count(marker) != 1:
        errors.append(f"{path}: expected exactly one {marker} reference")
# Regression guard (2026-12-13): PR #39 referenced #shRepeat in app-core.js
# without the element in index.html; the null .onclick crashed the whole app
# boot (empty play icons, stuck skeletons, dead tabs/notifications/prayer).
# Every static $("#id") app-core touches must exist in index.html, except
# retry buttons it injects itself.
import re as _re
_dynamic = {"ptRetry", "radRetry", "recRetry", "shortcutsBtn", "shortcutsDlg"}  # the last two are built by app-core.js at runtime, guarded
for _id in sorted(set(_re.findall(r'\$\("#([\w-]+)"\)', read("app-core.js"))) - _dynamic):
    if f'id="{_id}"' not in index:
        errors.append(f"app-core.js references #{_id} but index.html has no such element (boot crash risk)")
if 'app.js?v=' not in index:
    errors.append("index.html no longer loads app.js bootstrap")

seo_pages = 0
for page in ROOT.rglob("*.html"):
    if ".git" in page.parts or "tools" in page.parts or page == ROOT / "index.html":
        continue
    text = page.read_text(encoding="utf-8", errors="ignore")
    if "/seo.js" in text:
        seo_pages += 1
if seo_pages == 0:
    errors.append("no SEO pages load seo.js bootstrap")

if errors:
    print("Runtime loader QA failed:")
    for error in errors:
        print(" -", error)
    sys.exit(1)
print(f"Runtime loader QA passed; {seo_pages} SEO pages use the safe bootstrap and a content-hashed PWA cache.")
