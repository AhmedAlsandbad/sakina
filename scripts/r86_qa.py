"""Row 86: taking a station out of the favourites, or removing a recording saved for offline listening, shows a toast
with «تراجع»; tapping it puts the favourite / the saved recording back."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((393, 852), (1440, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 600, has_touch=w < 600, locale="ar", timezone_id="Asia/Dubai")
        ctx.add_init_script(INIT); pg = ctx.new_page(); k = str(w); r = {}
        try:
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(3000)
            fav = lambda: pg.evaluate("() => (JSON.parse(localStorage.getItem('sakina:favorites') || '{}').station || [])")
            sel = "#stations [data-fav-kind=station]"
            sid = pg.evaluate(f"() => {{ const f = document.querySelector('{sel}'); return f && f.dataset.favId; }}")
            if not sid: res["_bad"].append(k + " no station favourite button")
            else:
                pg.evaluate(f"() => document.querySelector('{sel}[data-fav-id=\"{sid}\"]').click()"); pg.wait_for_timeout(300)
                r["added"] = sid in fav()
                pg.evaluate(f"() => document.querySelector('{sel}[data-fav-id=\"{sid}\"]').click()"); pg.wait_for_timeout(300)
                r["removed"] = sid not in fav(); r["undoShown"] = pg.evaluate("() => !!document.querySelector('#toast.show .toast-undo')")
                if w == 393: pg.screenshot(path=f"{out}/r86-toast.png")
                pg.evaluate("() => document.querySelector('#toast .toast-undo').click()"); pg.wait_for_timeout(400)
                r["back"] = sid in fav(); r["pressed"] = pg.evaluate(f"() => document.querySelector('{sel}[data-fav-id=\"{sid}\"]').getAttribute('aria-pressed')")
                if not (r["added"] and r["removed"] and r["undoShown"] and r["back"] and r["pressed"] == "true"): res["_bad"].append(k + f" favourite undo {r}")
            # offline: save a short surah, remove it, undo
            pg.evaluate("() => window.sakinaApp.playSurah(108)"); pg.wait_for_timeout(2500)
            it = pg.evaluate("() => { const i = window.sakinaApp.info().item; window.sakinaApp.pause(); return i && { url: i.url, title: i.title, kind: i.kind, key: i.key }; }")
            pg.evaluate("(it) => window.sakinaTools.offlineSave(it)", it)
            for _ in range(60):
                if pg.evaluate("(u) => window.sakinaTools.offlineSaved(u)", it["url"]): break
                pg.wait_for_timeout(500)
            r["saved"] = pg.evaluate("(u) => window.sakinaTools.offlineSaved(u)", it["url"])
            if r["saved"]:
                pg.evaluate("(u) => window.sakinaTools.offlineRemove(u)", it["url"]); pg.wait_for_timeout(1200)
                r["offRemoved"] = not pg.evaluate("(u) => window.sakinaTools.offlineSaved(u)", it["url"])
                r["offUndo"] = pg.evaluate("() => !!document.querySelector('#toast.show .toast-undo')")
                if r["offUndo"]: pg.evaluate("() => document.querySelector('#toast .toast-undo').click()"); pg.wait_for_timeout(1500)
                r["offBack"] = pg.evaluate("(u) => window.sakinaTools.offlineSaved(u)", it["url"])
                if not (r["offRemoved"] and r["offUndo"] and r["offBack"]): res["_bad"].append(k + f" offline undo {r}")
            else: r["note"] = "could not save the file in CI"
            res[k] = r
        except Exception as e: res[k] = {"error": str(e)[:300], **r}; res["_bad"].append(k + " error")
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/r86.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
