"""Design finding 11: titles still in the old Naskh face (Amiri) after the move to one heading face. Lists every heading
or title-like element whose first font is Amiri, Amiri Quran or Traditional Arabic, in each tab and in the reminders
sheet, at 393 wide, light and dark. Quran, dhikr and dua text are left out on purpose."""
import json, sys
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]
INIT = "try{localStorage.setItem('sakina:tipsSeen','true');localStorage.setItem('sakina:dhikrFloat','false');}catch(e){}"
SCAN = """() => { const out = []; const skip = '.dhikr,.ayah,.qs-text,.dua,.dhikr-text,.surah-text,.verse,.ruqyah-text,.sakina-quran,.hd-h,.rh-n,.logo,.brand,[lang="en"]';
  document.querySelectorAll('h1,h2,h3,h4,.sheet-title,[class*="title"],.card b,.st-card b').forEach(e => {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return; if (e.closest(skip)) return;
    const f = getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim(); const t = (e.textContent || '').trim().slice(0, 40);
    if (t && /^(Amiri|Amiri Quran|Traditional Arabic)$/i.test(f)) out.push({ sel: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : ''), font: f, text: t }); });
  return out; }"""
res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme in ("light", "dark"):
        ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar", timezone_id="Asia/Dubai", color_scheme=theme)
        ctx.add_init_script(INIT + f"try{{localStorage.setItem('sakina:theme',JSON.stringify('{'dark' if theme == 'dark' else 'light'}'));}}catch(e){{}}"); pg = ctx.new_page()
        for view in ("", "#quran", "#adhkar", "#prayer", "#ruqyah", "#radio"):
            k = f"{theme}-{view or 'home'}"
            try:
                pg.goto(base + "/" + view, wait_until="load"); pg.wait_for_timeout(2500)
                r = pg.evaluate(SCAN); res[k] = r
                if r: res["_bad"].append(k + f": {len(r)} title(s) in the old face")
            except Exception as e: res[k] = {"error": str(e)[:200]}; res["_bad"].append(k + " error")
        try:
            pg.goto(base + "/#prayer", wait_until="load"); pg.wait_for_timeout(2000)
            pg.evaluate("() => window.SakinaReminders && window.SakinaReminders.showSettings && window.SakinaReminders.showSettings()"); pg.wait_for_timeout(1200)
            r = pg.evaluate(SCAN); res[f"{theme}-reminders"] = r
            if r: res["_bad"].append(f"{theme}-reminders: {len(r)} title(s) in the old face")
        except Exception as e: res[f"{theme}-reminders"] = {"error": str(e)[:200]}
        ctx.close()
    b.close()
json.dump(res, open(f"{out}/f11.json", "w"), indent=1, ensure_ascii=False); print(json.dumps(res, ensure_ascii=False)[:3000])
