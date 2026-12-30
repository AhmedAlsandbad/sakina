"""Rows 118 + 119 (Dec 30): the lock-screen picture and the full player for a station (no photo) and a reciter with a
photo, Paper and Night, at three hours (Dubai 10:30, 17:40, 21:30), 393x852 in Google Chrome.
Checks: the picture address is a scene or photo JPEG that opens (never the logo), the station player shows no arch,
the timer's time is written once on the player.

    python scripts/lock_qa.py BASE_URL OUT_DIR"""
import datetime, json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
SEED = """(function(t){try{localStorage.setItem('sakina:theme',JSON.stringify(t));localStorage.setItem('sakina:themeMode',JSON.stringify('manual'));
localStorage.setItem('sakina:onboarded',JSON.stringify(true));}catch(e){}})(%s);"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)
ART = "() => { const m = navigator.mediaSession && navigator.mediaSession.metadata; return m && m.artwork && m.artwork[0] ? m.artwork[0].src : ''; }"
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"])
    for th in ("light", "dark"):
        for hh, mm in ((10, 30), (17, 40), (21, 30)):
            tag = f"{th}-{hh:02d}{mm:02d}"
            c = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
            c.add_init_script(SEED % json.dumps(th))
            c.clock.set_fixed_time(datetime.datetime(2026, 12, 30, hh - 4, mm, tzinfo=datetime.timezone.utc))
            pg = c.new_page()
            pg.goto(base + "/", wait_until="load"); pg.wait_for_timeout(2500)
            for what, start in (("station", "() => { const b = document.querySelector('#stations .st[data-st=\"cairo\"]') || document.querySelector('#stations .st[data-st]'); b.click(); }"),
                                ("husary", "() => window.sakinaApp.playSurah(36, { husary: true })")):
                pg.evaluate(start); pg.wait_for_timeout(2500)
                pg.evaluate("() => window.sakinaApp.openSheet()"); pg.wait_for_timeout(1200)
                if what == "station" and th == "light" and hh == 21:
                    # a timer: its time shows in the pill only
                    pg.evaluate("() => { const s = document.getElementById('sleepSel'); s.value = '15'; s.dispatchEvent(new Event('change', { bubbles: true })); }")
                    pg.wait_for_timeout(1300)
                    n = pg.evaluate("""() => [...document.querySelectorAll('#sheet *')].filter(e => e.children.length === 0 && e.getClientRects().length
                        && getComputedStyle(e).visibility !== 'hidden' && /[٠-٩0-9]{1,2}:[٠-٩0-9]{2}/.test(e.textContent)).map(e => e.className || e.tagName)""")
                    res[f"timer-shown-{tag}"] = n
                    if len([x for x in n if "seek" not in str(x) and "time" not in str(x)]) > 1: bad(f"{tag}: timer time shown more than once {n}")
                pg.screenshot(path=f"{out}/lk-player-{what}-{tag}.png")
                src = pg.evaluate(ART)
                res[f"art-{what}-{tag}"] = src
                want = "/reciters/lock/scene-" if what == "station" else "/reciters/lock/mahmoud-khalil-al-husary-"
                if want not in src: bad(f"{tag} {what}: lock picture is {src}")
                else:
                    r = c.request.get(src)
                    if r.status != 200 or "image/jpeg" not in r.headers.get("content-type", ""): bad(f"{tag} {what}: {src} -> {r.status}")
                    else: open(f"{out}/lk-art-{what}-{tag}.jpg", "wb").write(r.body())
                vis = pg.evaluate("() => { const a = document.querySelector('#sheet .sk-arch'); return a ? getComputedStyle(a).visibility : 'none'; }")
                res[f"arch-{what}-{tag}"] = vis
                if what == "station" and vis != "hidden": bad(f"{tag}: station player still shows the arch")
                if what == "husary" and vis == "hidden": bad(f"{tag}: photo arch hidden")
                pg.evaluate("() => { const x = document.getElementById('sheetClose'); if (x) x.click(); }"); pg.wait_for_timeout(600)
            c.close()
    b.close()
json.dump(res, open(f"{out}/lock.json", "w"), ensure_ascii=False, indent=1)
print("bad:", len(res["_bad"]))
