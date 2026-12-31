"""Row 35 (data backup): save a backup on /progress/, clear the device, restore it, and check the data came back."""
import sys, json
from playwright.sync_api import sync_playwright
base, out = sys.argv[1].rstrip("/"), sys.argv[2]; res = {"_bad": []}
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True, locale="ar", accept_downloads=True)
    pg = ctx.new_page(); pg.goto(base + "/progress/", wait_until="load")
    pg.evaluate("localStorage.setItem('sakina:favorites', JSON.stringify({radio:['x']})); localStorage.setItem('sakina:mushafPage','42'); localStorage.setItem('sakina:c:qread:1','{}')")
    pg.reload(wait_until="load"); pg.wait_for_timeout(800)
    with pg.expect_download() as d: pg.click("#progBackup")
    path = f"{out}/backup.json"; d.value.save_as(path); data = json.load(open(path))
    res["saved_keys"] = sorted(data["data"].keys())
    if "sakina:c:qread:1" in data["data"]: res["_bad"].append("cache saved")
    if data["data"].get("sakina:mushafPage") != "42": res["_bad"].append("mushafPage missing")
    pg.evaluate("localStorage.clear()"); pg.reload(wait_until="load"); pg.wait_for_timeout(500)
    pg.on("dialog", lambda dl: dl.accept())
    pg.set_input_files("#progRestoreFile", path); pg.wait_for_timeout(2500)
    res["after"] = pg.evaluate("[localStorage.getItem('sakina:mushafPage'), localStorage.getItem('sakina:favorites')]")
    if res["after"][0] != "42": res["_bad"].append("restore failed")
    pg.set_input_files("#progRestoreFile", files=[{"name": "x.json", "mimeType": "application/json", "buffer": b'{"a":1}'}]); pg.wait_for_timeout(600)
    res["badmsg"] = pg.inner_text("#progBackupMsg")
    pg.screenshot(path=f"{out}/r35b.png", full_page=True)
    b.close()
json.dump(res, open(f"{out}/r35b.json", "w"), indent=1, ensure_ascii=False); print(res)
