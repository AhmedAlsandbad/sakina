"""Station schedules for the «على الهواء» card (row 9). Official sources only:
- Cairo: the station's own site, misrquran.gov.eg (its API, the same call its home page makes for «برامج يوم»).
- Riyadh: Saudi Radio+ (radioplus.sba.sa, the Saudi Broadcasting Authority), its programme grid for the Quran station.
- Abu Dhabi: admn.ae lists the station as one block, 00:00 to 23:59, with no programmes, so it gets no schedule.
Writes data/schedules.json: for each station a list of programmes with start and end in Unix seconds and the title as
the station publishes it. A source that fails keeps the programmes already saved that have not ended yet."""
import json, os, sys, urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "schedules.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; SakinaSchedule/1.0)", "Accept": "application/json"}
CAIRO = ZoneInfo("Africa/Cairo")


def get(url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    h = dict(UA, **({"Content-Type": "application/json"} if data else {}))
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h, method="POST" if data else "GET"), timeout=40) as r:
        return json.loads(r.read().decode("utf-8"))


def cairo():
    out = []
    today = datetime.now(CAIRO).date()
    for d in (None, (today + timedelta(days=1)).isoformat()):
        try: js = get("https://api.misrquran.gov.eg/api/RadioProgrammeSchedule/GetByDay", {"Date": d})
        except Exception as e:
            print("cairo", d, "failed:", e); continue
        for it in js.get("data") or []:
            try:
                day = datetime.fromisoformat(it["day"][:10]).date()
                if d and day.isoformat() != d: continue
                s = datetime.strptime(f"{day} {it['fromTime']}", "%Y-%m-%d %I:%M %p").replace(tzinfo=CAIRO)
                e = datetime.strptime(f"{day} {it['toTime']}", "%Y-%m-%d %I:%M %p").replace(tzinfo=CAIRO)
                e += timedelta(minutes=1)  # the site gives the last minute ("07:59 PM"); the next item starts on the minute
                if e <= s: e += timedelta(days=1)
                t = " ".join((it.get("title") or "").split())
                if t: out.append({"s": int(s.timestamp()), "e": int(e.timestamp()), "t": t})
            except Exception as ex: print("cairo item skipped:", ex)
    return out


def riyadh():
    js = get("https://saudiradio.faulio.com/api/v1/pageblocks/vod_program_grid/4")
    out = []
    for blk in js:
        for o in blk.get("programgriditemsobjects") or []:
            for g in o.get("grid") or []:
                if g.get("channel") != 4: continue
                t = " ".join((g.get("title_grid") or g.get("title") or "").split())
                if t and g.get("dt_stamp") and g.get("dt_end"): out.append({"s": int(g["dt_stamp"]), "e": int(g["dt_end"]), "t": t})
    return out


def main():
    now = int(datetime.now().timestamp())
    try: old = json.load(open(OUT))
    except Exception: old = {"stations": {}}
    st = {}
    for k, fn in (("cairo", cairo), ("riyadh", riyadh)):
        try: items = fn()
        except Exception as e:
            print(k, "failed:", e); items = []
        if not items: items = [x for x in old.get("stations", {}).get(k, []) if x["e"] > now]
        seen, clean = set(), []
        for x in sorted(items, key=lambda x: x["s"]):
            if x["e"] <= now - 3600 or (x["s"], x["t"]) in seen: continue
            seen.add((x["s"], x["t"])); clean.append(x)
        st[k] = clean
        print(k, len(clean), "programmes")
    src = {"cairo": "https://misrquran.gov.eg/", "riyadh": "https://radioplus.sba.sa/ar/program-grid/4"}
    new = {"stations": st, "sources": src}
    if {"stations": old.get("stations"), "sources": old.get("sources")} == new:
        print("unchanged"); return
    new["updated"] = now
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(new, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    print("written")


if __name__ == "__main__":
    main()
