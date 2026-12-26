"""Station schedules (row 9): fetch the official schedule pages in CI (they are not reachable from the work machine) and
save them as they are, plus any JSON they load, so the format can be read before anything is built."""
import re, sys, urllib.request, os
out = sys.argv[2]; os.makedirs(f"{out}/sched", exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; SakinaQuranSite/1.0; +https://sakinaquran.net/sources/)", "Accept-Language": "ar,en"}
PAGES = {"cairo-home": "https://misrquran.gov.eg/home", "cairo-root": "https://misrquran.gov.eg/", "cairo-sched": "https://misrquran.gov.eg/schedule",
         "admn-home": "https://www.admn.ae/", "admn-quran": "https://www.admn.ae/ar/radio/quran-kareem", "riyadh-grid": "https://radioplus.sba.sa/ar/program-grid/4"}
log = []
for k, u in PAGES.items():
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40); b = r.read()
        open(f"{out}/sched/{k}.html", "wb").write(b); log.append(f"{k} {r.status} {len(b)} {r.geturl()}")
        txt = b.decode("utf-8", "replace")
        for m in sorted(set(re.findall(r'["\'](/?[^"\'\s<>]*(?:api|json|schedule|program|grid|برامج)[^"\'\s<>]*)["\']', txt)))[:40]: log.append("   link " + m)
    except Exception as e:
        log.append(f"{k} ERR {e}")
open(f"{out}/sched/log.txt", "w").write("\n".join(log)); print("\n".join(log))
