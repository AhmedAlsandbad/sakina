/* Home prayer strip failure states (Dec 27, his screenshot: Maghrib/Isha were
   skeleton bars, date pill empty, Radio tab inconsistent). Simulates partial
   AlAdhan payload + total API failure with yesterday/scene cache only.
   Strip must show five real times; date non-empty; Radio tab -> top of home
   (Dec 27 evening: «تفتح فوق الرئيسية مش تحت»). */
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const base = process.argv[2].replace(/\/$/, "");
const TIMES = { Fajr: "05:41", Sunrise: "07:03", Dhuhr: "12:25", Asr: "15:21", Maghrib: "17:38", Isha: "18:59" };
const PARTIAL = { Fajr: "05:41", Dhuhr: "12:25", Asr: "15:21" };
const payload = t => ({ code: 200, data: { timings: t, meta: { timezone: "Asia/Dubai" },
  date: { readable: "27 Dec 2026", hijri: { day: "8", month: { ar: "رجب" }, year: "1448" } } } });
const READ = () => [...document.querySelectorAll("#hubPrayers .hp")].map(el => ({
  p: el.dataset.p, t: el.dataset.t || null, empty: el.classList.contains("hp-empty"),
  text: (el.querySelector(":scope>span:not(.lp-ic)") || {}).textContent }));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date());
const yest = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
const apiToday = today.split("-").reverse().join("-");
const res = {};
const b = await chromium.launch();
for (const [name, mode, seed] of [
  ["partial", "partial", ""],
  ["api-down-yesterday", "down",
   `localStorage.setItem('sakina:pt:dubai:${yest}:25.07,55.19:m16:s0',JSON.stringify({t:Date.now(),d:${JSON.stringify(payload(TIMES))}}));`],
  ["api-down-scene", "down",
   `localStorage.setItem('sakina:sceneTimes',JSON.stringify({d:'${yest}',at:Date.now(),t:{Fajr:341,Dhuhr:745,Asr:921,Maghrib:1058,Isha:1139},j:''}));`],
]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ar", timezoneId: "Asia/Dubai" });
  await ctx.addInitScript(`try{localStorage.setItem('sakina:city',JSON.stringify('dubai'));localStorage.setItem('sakina:tipsSeen','true');${seed}}catch(e){}`);
  const pg = await ctx.newPage();
  await pg.route("**/*", r => {
    if (!r.request().url().includes("api.aladhan.com")) return r.continue();
    if (mode === "down") return r.abort();
    return r.fulfill({ json: payload(r.request().url().includes(apiToday) ? PARTIAL : TIMES) });
  });
  await pg.goto(base + "/", { waitUntil: "load" });
  await pg.waitForTimeout(9000);
  res[name] = await pg.evaluate(READ);
  if (name === "partial") {
    res.date = await pg.evaluate(() => document.getElementById("hubDate").textContent.trim());
    await pg.click(".tabs-bottom a[data-nav='radio']");
    await pg.waitForTimeout(1500);
    res.radio_tab = await pg.evaluate(() => ({ url: location.href, hash: location.hash,
      stationsTop: Math.round(document.getElementById("stationsHeading").getBoundingClientRect().top), y: Math.round(scrollY) }));
    await pg.screenshot({ path: "prayer-strip-qa.png" });
  }
  await ctx.close();
}
await b.close();
const bad = [];
for (const n of ["partial", "api-down-yesterday", "api-down-scene"]) {
  const rows = res[n] || [];
  if (rows.length !== 5 || rows.some(r => r.empty || !/[0-9٠-٩]/.test(r.text || ""))) bad.push(n);
}
if (!res.date || res.date.length < 5) bad.push("date-empty");
const rt = res.radio_tab || {};
if (rt.hash !== "#radio" || (rt.url || "").includes("/radio/") || (rt.y ?? 9999) > 4) bad.push("radio-tab");
console.log(JSON.stringify(res, null, 1));
console.log("BAD", bad);
process.exit(bad.length ? 1 : 0);
