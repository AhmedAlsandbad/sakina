"""Row 35 (quiz deep links): /memorization-quiz/?surah=67&mode=next&count=5 opens set to Al-Mulk; the surah page links to it."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, locale="ar")
    pg = ctx.new_page(); pg.goto(base + "/surahs/al-mulk/", wait_until="load")
    href = pg.get_attribute('a[href*="memorization-quiz/?surah=67"]', "href"); res["link"] = href
    if not href: res["_bad"].append("no link")
    pg.goto(base + "/memorization-quiz/?surah=67&mode=next&count=5", wait_until="load"); pg.wait_for_timeout(1500)
    res["prefs"] = pg.evaluate("(() => { const b = document.querySelector('#quizApp, main'); return { selects: [...document.querySelectorAll('select')].map(s => s.value), pressed: [...document.querySelectorAll('[aria-pressed=\"true\"],[aria-checked=\"true\"],input:checked')].map(x => x.value || x.textContent.trim()).slice(0, 10) }; })()")
    pg.screenshot(path=f"{out}/r35d.png")
    st = [x for x in pg.query_selector_all("button") if "ابدأ" in (x.inner_text() or "")]
    if st: st[0].click(); pg.wait_for_timeout(2500); res["q"] = pg.inner_text("main")[:400]
    if "الملك" not in res.get("q", ""): res["_bad"].append("quiz not on Al-Mulk")
    b.close()
json.dump(res, open(f"{out}/r35d.json", "w"), indent=1, ensure_ascii=False); print(res)
