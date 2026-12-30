"""Row 127: the 56 ayat whose page differs between the 1405H and 1441H editions. For each, in the main reader:
the way back («ارجع إلى …»), your last place («كمّل» / «مكاني»), the ribbon, and the page following the recitation
must open the page whose art holds that ayah's outline and light it up. [surah, ayah, page in 1405H, page in 1441H]."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
AYAT = [[5,77,121,120],[5,83,122,121],[5,90,123,122],[6,131,144,145],[55,17,532,531],[55,18,532,531],[55,41,533,532],[55,68,534,533],[55,69,534,533],[68,16,565,564],[69,35,568,567],[70,40,570,569],[74,18,576,575],[79,16,584,583],[80,41,585,586],[80,42,585,586],[83,5,587,588],[83,6,587,588],[83,34,588,589],[84,25,589,590],[87,11,591,592],[87,12,591,592],[87,13,591,592],[87,14,591,592],[87,15,591,592],[88,23,592,593],[88,24,592,593],[88,25,592,593],[88,26,592,593],[89,23,593,594],[90,19,594,595],[90,20,594,595],[92,10,595,596],[92,11,595,596],[92,12,595,596],[92,13,595,596],[92,14,595,596],[94,3,596,597],[94,4,596,597],[94,5,596,597],[94,6,596,597],[94,7,596,597],[94,8,596,597],[96,13,597,598],[96,14,597,598],[96,15,597,598],[96,16,597,598],[96,17,597,598],[96,18,597,598],[96,19,597,598],[98,6,598,599],[98,7,598,599],[100,6,599,600],[100,7,599,600],[100,8,599,600],[100,9,599,600]]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');localStorage.setItem('sakina:mushafPage','5');}catch(e){}"
CASE = """async ([kind, s, a, wrong]) => { const set = (k, v) => localStorage.setItem('sakina:' + k, JSON.stringify(v)); ['lastRead', 'ayahMarks', 'readBack'].forEach(k => localStorage.removeItem('sakina:' + k));
  document.querySelectorAll('#qReading .is-place,#qReading .is-recited').forEach(e => e.classList.remove('is-place', 'is-recited'));
  const t = Date.now(); const sel = '#readingVerses .ayahPolygon[surah="' + s + '"][ayah="' + a + '"]';
  if (kind === 'read') set('lastRead', { s, a, p: wrong, t }); if (kind === 'ribbon') set('ayahMarks', [{ k: 'stop', s, a, t }]); if (kind === 'back') set('readBack', { s, a, p: wrong, t });
  if (kind === 'recite') document.dispatchEvent(new CustomEvent('sakina:recitedayah', { detail: { surah: s, ayah: a } })); else await window.sakinaPlace.open(kind === 'read' ? 'read' : kind);
  const cls = kind === 'recite' ? 'is-recited' : 'is-place';
  for (let i = 0; i < 60; i++) { const e = document.querySelector(sel); if (e && e.classList.contains(cls)) return [1, +localStorage.getItem('sakina:mushafPage')]; await new Promise(r => setTimeout(r, 150));
    if (kind === 'recite' && i % 10 === 9) document.dispatchEvent(new CustomEvent('sakina:recitedayah', { detail: { surah: s, ayah: a } })); }
  return [0, +localStorage.getItem('sakina:mushafPage'), !!document.querySelector(sel)]; }"""
res = {"fail": [], "n": 0}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai")
    ctx.add_init_script(INIT); pg = ctx.new_page()
    pg.goto(base + "/?quran=read#quran", wait_until="load"); pg.wait_for_selector("#qReading .mushaf-art", timeout=25000); pg.wait_for_timeout(1500)
    for s, a, old, new in AYAT:
        for kind in ("back", "read", "ribbon", "recite"):
            if kind == "recite":
                pg.evaluate("() => { localStorage.setItem('sakina:lastRead', JSON.stringify({ s: 2, a: 5, t: Date.now() })); return window.sakinaPlace.open('read'); }"); pg.wait_for_timeout(900)
            r = pg.evaluate(CASE, [kind, s, a, old]); res["n"] += 1
            if not (r[0] and r[1] == new): res["fail"].append([kind, s, a, old, new, r])
    pg.screenshot(path=f"{out}/p127-last.png"); b.close()
json.dump(res, open(f"{out}/p127.json", "w"), ensure_ascii=False); print(json.dumps(res)[:3000])
