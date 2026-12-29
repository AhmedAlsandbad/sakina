"""Rows 107 and 108 (his iPhone, Dec 29: echo, drop-outs in the radio, lock screen not right).

Runs in Chrome twice: as an iPhone (iPhone user agent and touch, so the app takes its one-connection path) and as a
desktop; and once in WebKit as an iPhone where WebKit here can decode the stream. For each run:
1. three stations for 75 s each: how many elements are heard at each second (must be at most 1), stream requests
   opened, seconds with no progress while wanted, reconnects
2. the same on a slow 3G-like link, with an 8 s network cut in the middle: time back to sound
3. stop: every element silent and paused
4. lock screen: picture address and type, title, state after play, pause, station change, a surah and a single ayah

    python scripts/radio_qa.py BASE_URL OUT_DIR"""
import json, sys, time, pathlib, subprocess
from playwright.sync_api import sync_playwright
BASE, OUT = sys.argv[1].rstrip("/"), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1"
HOOK = """(() => { window.__els = new Set(); const pl = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { window.__els.add(this); return pl.apply(this, arguments); }; })();"""
PROBE = """() => { const els = [...(window.__els || [])]; const a = document.getElementById('audio'); const i = sakinaApp.info();
  const ms = navigator.mediaSession || {}; const md = ms.metadata;
  return { t: a.currentTime, state: i.state, want: i.playing, audible: els.filter(e => !e.paused && !e.muted && e.volume > 0).length,
    playing: els.filter(e => !e.paused).length, gap: i.gap, lock: md ? { title: md.title, artist: md.artist, art: (md.artwork || []).map(x => x.src + ' ' + x.type) } : null, lockState: ms.playbackState }; }"""
res = {"_bad": []}
def bad(m): res["_bad"].append(m); print("BAD", m)

def run(p, label, launch, ua, mobile):
    try: b = launch()
    except Exception as e: res[label] = "could not start: " + str(e)[:160]; return
    ctx = b.new_context(viewport={"width": 393, "height": 852} if mobile else {"width": 1280, "height": 800}, user_agent=ua, is_mobile=mobile and label.startswith("chrome"), has_touch=mobile, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(HOOK)
    pg = ctx.new_page(); reqs = []
    pg.on("request", lambda r: reqs.append(r.url) if r.resource_type == "media" or any(h in r.url for h in ("qurango", "radiojar", "zeno", ".m3u8", "mp3quran.net/radio", "stream")) else None)
    out = res.setdefault(label, {})
    try:
        pg.goto(BASE + "/", wait_until="load"); pg.wait_for_timeout(3000)
        ids = pg.evaluate("() => [...document.querySelectorAll('#stations .st[data-st]')].slice(0, 3).map(b => b.dataset.st)")
        cdp = None
        try: cdp = ctx.new_cdp_session(pg)
        except Exception: pass
        for phase in ("normal", "slow"):
            if phase == "slow":
                if not cdp: out["slow"] = "no network control in this browser"; break
                cdp.send("Network.enable"); cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 300, "downloadThroughput": 90000, "uploadThroughput": 40000})
            for sid in (ids if phase == "normal" else ids[:1]):
                n0 = len(reqs); pg.evaluate("id => document.querySelector('#stations .st[data-st=\"' + id + '\"]').click()", sid)
                t0 = time.time(); first = None; frozen = 0; last = -1; maxaud = 0; series = []; cut = None; back = None
                dur = 75 if phase == "normal" else 90
                while time.time() - t0 < dur:
                    pg.wait_for_timeout(1000); s = pg.evaluate(PROBE); el = round(time.time() - t0)
                    maxaud = max(maxaud, s["audible"])
                    if s["state"] == "playing" and first is None and s["t"] > 0.3: first = el
                    if first is not None and s["want"] and abs(s["t"] - last) < 0.05: frozen += 1
                    if cut and back is None and abs(s["t"] - last) > 0.05 and time.time() > cut + 8: back = round(time.time() - cut - 8, 1)
                    last = s["t"]; series.append([el, round(s["t"], 1), s["state"], s["audible"], s["playing"]])
                    if phase == "slow" and cdp and cut is None and first is not None and el > 30:
                        cdp.send("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0}); cut = time.time()
                    if cut and time.time() > cut + 8 and time.time() < cut + 9.2:
                        cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 300, "downloadThroughput": 90000, "uploadThroughput": 40000})
                info = pg.evaluate(PROBE)
                r = {"first_sound_s": first, "frozen_s": frozen, "max_heard_at_once": maxaud, "stream_requests": len(reqs) - n0, "retries": info["gap"], "back_after_cut_s": back,
                     "lock": info["lock"], "lockState": info["lockState"], "series": series[::5]}
                out[phase + " " + sid] = r
                if maxaud > 1: bad(f"{label} {phase} {sid}: {maxaud} elements heard at once")
                if first is None: bad(f"{label} {phase} {sid}: no sound")
                if label.startswith("chrome-iphone") and phase == "normal" and len(reqs) - n0 > 2: bad(f"{label} {sid}: {len(reqs) - n0} stream requests on the one-connection path")
                if info["lock"] and not any(a.startswith("https://") or a.startswith("http://127") for a in [x.split(" ")[0] for x in info["lock"]["art"]][:1]): bad(f"{label} {sid}: lock picture not a plain address {info['lock']['art'][:1]}")
                if info["lock"] and info["lock"]["art"] and "data:" in info["lock"]["art"][0]: bad(f"{label} {sid}: lock picture is a data address")
            if phase == "slow" and cdp: cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
        # pause from the lock screen's own action, then stop
        pg.evaluate("() => sakinaApp.pause()"); pg.wait_for_timeout(1500)
        s = pg.evaluate(PROBE); out["after stop"] = {"audible": s["audible"], "playing": s["playing"], "lockState": s["lockState"], "standby": s["gap"]["standby"]}
        if s["playing"] or s["audible"]: bad(f"{label}: something still plays after stop {s['playing']}")
        if s["lockState"] != "paused": bad(f"{label}: lock screen shows {s['lockState']} after stop")
        # a surah with a photo and a single ayah
        pg.evaluate("it => sakinaApp.playItems([it], 0)", {"kind": "file", "key": "q:basit:4", "title": "سورة النساء", "sub": "عبدالباسط عبدالصمد", "eyebrow": "حفص عن عاصم", "url": "https://server7.mp3quran.net/basit/004.mp3", "rec": 51})
        pg.wait_for_timeout(6000); s = pg.evaluate(PROBE); out["surah"] = {"lock": s["lock"], "lockState": s["lockState"], "state": s["state"]}
        if not s["lock"] or "/reciters/lock/abdulbasit-abdulsamad.jpg" not in s["lock"]["art"][0]: bad(f"{label}: surah lock picture {s['lock']}")
        pg.evaluate("() => sakinaApp.pause()"); pg.wait_for_timeout(800)
        try:
            pg.evaluate("() => sakinaTools && sakinaTools.ayahAction && sakinaTools.ayahAction('listen', 18, 10)"); pg.wait_for_timeout(6000)
            s = pg.evaluate(PROBE); out["ayah"] = {"lock": s["lock"], "lockState": s["lockState"], "state": s["state"]}
        except Exception as e: out["ayah"] = "error " + str(e)[:120]
        for k in ("al-kahf",):
            pass
    except Exception as e: bad(f"{label} error {str(e)[:220]}")
    try: pg.screenshot(path=str(OUT / f"radio-{label}.png"))
    except Exception: pass
    b.close()

with sync_playwright() as p:
    A = ["--autoplay-policy=no-user-gesture-required"]
    run(p, "chrome-iphone", lambda: p.chromium.launch(channel="chrome", args=A), IPHONE, True)
    run(p, "chrome-desktop", lambda: p.chromium.launch(channel="chrome", args=A), None, False)
    run(p, "webkit-iphone", lambda: p.webkit.launch(), IPHONE, True)
(OUT / "radio.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
print("BAD COUNT", len(res["_bad"]))
