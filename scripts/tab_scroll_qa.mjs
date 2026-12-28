/* Tab scroll (Dec 27 evening, his word): «الاذاعات لما ادوس عليها تفتح فوق
   الرئيسية مش تحت» — every tab (data-nav) opens its view from the top,
   Radios included, even when re-tapped while scrolled down. Only non-tab
   /radio/ links in the page body still land on the stations section. */
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8917").replace(/\/$/, "");
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar", timezoneId: "Asia/Dubai" });
await ctx.addInitScript(`try{localStorage.setItem('sakina:tipsSeen','true')}catch(e){}`);
const pg = await ctx.newPage();
const errors = [];
pg.on("pageerror", e => errors.push(String(e)));
await pg.goto(base + "/", { waitUntil: "load" });
await pg.waitForTimeout(6000);
const res = {};
const state = () => pg.evaluate(() => ({ hash: location.hash, y: Math.round(scrollY),
  stationsTop: Math.round(document.getElementById("stationsHeading").getBoundingClientRect().top) }));
/* scroll deep, then tap Radios tab -> must land at top */
await pg.evaluate(() => scrollTo(0, 1600));
await pg.waitForTimeout(300);
res.before = await state();
await pg.click(".tabs-bottom a[data-nav='radio']");
await pg.waitForTimeout(1200);
res.radioTab = await state();
/* every other tab from a scrolled position -> top */
for (const tab of ["quran", "ruqyah", "adhkar", "prayer", "radio"]) {
  await pg.evaluate(() => scrollTo(0, 1400));
  await pg.waitForTimeout(250);
  await pg.click(`.tabs-bottom a[data-nav='${tab}']`);
  await pg.waitForTimeout(900);
  res["tab_" + tab] = await state();
}
/* re-tap Radios while already on #radio and scrolled down -> top */
await pg.evaluate(() => scrollTo(0, 1600));
await pg.waitForTimeout(250);
await pg.click(".tabs-bottom a[data-nav='radio']");
await pg.waitForTimeout(900);
res.radioRetap = await state();
/* non-tab /radio/ body link still goes down to the stations */
await pg.evaluate(() => { const a = [...document.querySelectorAll("a[href='/radio/']")].find(x => !x.dataset.nav); a.scrollIntoView(); a.click(); });
await pg.waitForTimeout(1500);
res.bodyRadioLink = await state();
await pg.screenshot({ path: "tab-scroll-qa.png" });
await b.close();
const bad = [];
if (!(res.before.y > 800)) bad.push("setup-not-scrolled");
for (const k of ["radioTab", "tab_quran", "tab_ruqyah", "tab_adhkar", "tab_prayer", "tab_radio", "radioRetap"])
  if (!res[k] || res[k].y > 4) bad.push(k + "-not-top:" + JSON.stringify(res[k]));
if (res.radioTab.hash !== "#radio") bad.push("radio-hash");
if (!res.bodyRadioLink || Math.abs(res.bodyRadioLink.stationsTop) > 260 || res.bodyRadioLink.y < 200)
  bad.push("body-radio-link-not-stations:" + JSON.stringify(res.bodyRadioLink));
if (errors.length) bad.push("pageerrors:" + errors.join("|").slice(0, 300));
console.log(JSON.stringify(res, null, 1));
console.log("BAD", bad);
process.exit(bad.length ? 1 : 0);
