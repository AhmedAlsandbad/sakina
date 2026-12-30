"use strict";
(() => {
  if (window.__sakinaRemindersReady) return;
  window.__sakinaRemindersReady = true;

  const CITIES = (window.SAKINA && Array.isArray(window.SAKINA.CITIES) && window.SAKINA.CITIES.length)
    ? window.SAKINA.CITIES
    : [ /* same 36 city points as data.js (scripts/data/prayer-cities.json) */
      { id: "dubai", name: "دبي", city: "Dubai", country: "United Arab Emirates", method: 16, lat: 25.0742823, lng: 55.1885624, tz: "Asia/Dubai" },
      { id: "abudhabi", name: "أبوظبي", city: "Abu Dhabi", country: "United Arab Emirates", method: 16, lat: 24.4538352, lng: 54.3774014, tz: "Asia/Dubai" },
      { id: "sharjah", name: "الشارقة", city: "Sharjah", country: "United Arab Emirates", method: 16, lat: 25.3463, lng: 55.4209, tz: "Asia/Dubai" },
      { id: "alain", name: "العين", city: "Al Ain", country: "United Arab Emirates", method: 16, lat: 24.2248697, lng: 55.7452211, tz: "Asia/Dubai" },
      { id: "cairo", name: "القاهرة", city: "Cairo", country: "Egypt", method: 5, lat: 30.0443879, lng: 31.2357257, tz: "Africa/Cairo" },
      { id: "alex", name: "الإسكندرية", city: "Alexandria", country: "Egypt", method: 5, lat: 31.1991806, lng: 29.8951716, tz: "Africa/Cairo" },
      { id: "makkah", name: "مكة المكرمة", city: "Makkah", country: "Saudi Arabia", method: 4, lat: 21.420847, lng: 39.826869, tz: "Asia/Riyadh" },
      { id: "madinah", name: "المدينة المنورة", city: "Medina", country: "Saudi Arabia", method: 4, lat: 24.471153, lng: 39.6111216, tz: "Asia/Riyadh" },
      { id: "riyadh", name: "الرياض", city: "Riyadh", country: "Saudi Arabia", method: 4, lat: 24.638916, lng: 46.7160104, tz: "Asia/Riyadh" },
      { id: "jeddah", name: "جدة", city: "Jeddah", country: "Saudi Arabia", method: 4, lat: 21.5504432, lng: 39.1742363, tz: "Asia/Riyadh" },
      { id: "doha", name: "الدوحة", city: "Doha", country: "Qatar", method: 10, lat: 25.3108807, lng: 51.5081812, tz: "Asia/Qatar" },
      { id: "kuwait-city", name: "مدينة الكويت", city: "Kuwait City", country: "Kuwait", method: 9, lat: 29.3796532, lng: 47.9734174, tz: "Asia/Kuwait" },
      { id: "amman", name: "عمّان", city: "Amman", country: "Jordan", method: 23, lat: 31.9515694, lng: 35.9239625, tz: "Asia/Amman" },
      { id: "giza", name: "الجيزة", city: "Giza", country: "Egypt", method: 5, lat: 29.9870753, lng: 31.2118063, tz: "Africa/Cairo" },
      { id: "mansoura", name: "المنصورة", city: "Mansoura", country: "Egypt", method: 5, lat: 31.0407773, lng: 31.3581295, tz: "Africa/Cairo" },
      { id: "dammam", name: "الدمام", city: "Dammam", country: "Saudi Arabia", method: 4, lat: 26.4367824, lng: 50.1039991, tz: "Asia/Riyadh" },
      { id: "muscat", name: "مسقط", city: "Muscat", country: "Oman", method: 3, lat: 23.6123628, lng: 58.5938134, tz: "Asia/Muscat" },
      { id: "manama", name: "المنامة", city: "Manama", country: "Bahrain", method: 3, lat: 26.2235041, lng: 50.5822436, tz: "Asia/Bahrain" },
      { id: "beirut", name: "بيروت", city: "Beirut", country: "Lebanon", method: 5, lat: 33.8892265, lng: 35.5025585, tz: "Asia/Beirut" },
      { id: "damascus", name: "دمشق", city: "Damascus", country: "Syria", method: 5, lat: 33.5130695, lng: 36.3095814, tz: "Asia/Damascus" },
      { id: "baghdad", name: "بغداد", city: "Baghdad", country: "Iraq", method: 5, lat: 33.3061701, lng: 44.3872213, tz: "Asia/Baghdad" },
      { id: "jerusalem", name: "القدس", city: "Jerusalem", country: "Palestine", method: 5, lat: 31.7788472, lng: 35.2257856, tz: "Asia/Jerusalem" },
      { id: "casablanca", name: "الدار البيضاء", city: "Casablanca", country: "Morocco", method: 21, lat: 33.5945144, lng: -7.6200284, tz: "Africa/Casablanca" },
      { id: "algiers", name: "الجزائر", city: "Algiers", country: "Algeria", method: 19, lat: 36.7729333, lng: 3.0588445, tz: "Africa/Algiers" },
      { id: "tunis", name: "تونس", city: "Tunis", country: "Tunisia", method: 18, lat: 36.8002068, lng: 10.1857757, tz: "Africa/Tunis" },
      { id: "london", name: "لندن", city: "London", country: "United Kingdom", method: 15, lat: 51.5074456, lng: -0.1277653, tz: "Europe/London", school: 1 },
      { id: "new-york", name: "نيويورك", city: "New York", country: "United States", method: 2, lat: 40.7127281, lng: -74.0060152, tz: "America/New_York" },
      { id: "toronto", name: "تورونتو", city: "Toronto", country: "Canada", method: 2, lat: 43.6534817, lng: -79.3839347, tz: "America/Toronto" },
      { id: "paris", name: "باريس", city: "Paris", country: "France", method: 12, lat: 48.8534951, lng: 2.3483915, tz: "Europe/Paris" },
      { id: "istanbul", name: "إسطنبول", city: "Istanbul", country: "Türkiye", method: 13, lat: 41.006381, lng: 28.9758715, tz: "Europe/Istanbul", school: 1 },
      { id: "kuala-lumpur", name: "كوالالمبور", city: "Kuala Lumpur", country: "Malaysia", method: 17, lat: 3.1516964, lng: 101.6942371, tz: "Asia/Kuala_Lumpur" },
      { id: "rabat", name: "الرباط", city: "Rabat", country: "Morocco", method: 21, lat: 34.0218454, lng: -6.8408929, tz: "Africa/Casablanca" },
      { id: "oran", name: "وهران", city: "Oran", country: "Algeria", method: 19, lat: 35.7044415, lng: -0.6502981, tz: "Africa/Algiers" },
      { id: "khartoum", name: "الخرطوم", city: "Khartoum", country: "Sudan", method: 5, lat: 15.5635972, lng: 32.5349123, tz: "Africa/Khartoum" },
      { id: "gaza", name: "غزة", city: "Gaza", country: "Palestine", method: 5, lat: 31.5220547, lng: 34.451318, tz: "Asia/Gaza" },
      { id: "tanta", name: "طنطا", city: "Tanta", country: "Egypt", method: 5, lat: 30.7833666, lng: 30.9982536, tz: "Africa/Cairo" }
    ];

  const PRAYERS = [
    { k: "Fajr", n: "الفجر" },
    { k: "Dhuhr", n: "الظهر" },
    { k: "Asr", n: "العصر" },
    { k: "Maghrib", n: "المغرب" },
    { k: "Isha", n: "العشاء" }
  ];
  const KEY = "sakina:reminders";
  const FIRED_PREFIX = "sakina:reminder-fired:";
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const timers = [];
  let modal = null;
  let refreshTimer = null;

  const track = (name, params) => {
    try { if (window.sakinaTrack) window.sakinaTrack(name, params || {}); } catch (e) {}
  };
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const ard = value => String(value).replace(/\d/g, d => AR[d]);
  // Pages under /AhmedAlsandbad/sakina/preview-dec29-adhkar/en/ are English (html lang="en"); everything else stays Arabic.
  const EN = document.documentElement.lang === "en";
  const T = (ar, en) => (EN ? en : ar);
  const PAGE_LANG = EN ? "en" : "ar";

  // Notification copy in Arabic or English. The language is the one the person saved the
  // settings in (prefs.lang), so a reminder reads like the pages they use.
  const PRAYER_EN = { Fajr: "Fajr", Dhuhr: "Dhuhr", Asr: "Asr", Maghrib: "Maghrib", Isha: "Isha" };
  function reminderCopy(lang, kind, o) {
    const en = lang === "en";
    o = o || {};
    if (kind === "prayer") return en
      ? { title: `Sakina · ${PRAYER_EN[o.k] || o.k} prayer`, body: o.lead ? `${o.lead} minutes left until ${PRAYER_EN[o.k] || o.k} in ${o.cityEn}.` : `It's time for ${PRAYER_EN[o.k] || o.k} prayer in ${o.cityEn}.`, url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/prayer-times/" }
      : { title: `سكينة قرآن · صلاة ${o.n}`, body: o.lead ? `متبقي ${ard(o.lead)} دقائق على صلاة ${o.n} في ${o.city}.` : `حان الآن وقت صلاة ${o.n} في ${o.city}.`, url: "/#prayer" };
    if (kind === "morning") return en
      ? { title: "Sakina · Morning adhkar", body: "It's time for the morning adhkar. Start your day remembering Allah.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/morning/" }
      : { title: "سكينة قرآن · أذكار الصباح", body: "حان وقت أذكار الصباح. ابدأ يومك بذكر الله.", url: "/?period=morning#adhkar" };
    if (kind === "evening") return en
      ? { title: "Sakina · Evening adhkar", body: "It's time for the evening adhkar. Open Sakina and finish your adhkar.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/evening/" }
      : { title: "سكينة قرآن · أذكار المساء", body: "حان وقت أذكار المساء. افتح سكينة وأكمل أذكارك.", url: "/?period=evening#adhkar" };
    if (kind === "kahf") return en
      ? { title: "Sakina · Surah Al-Kahf", body: "Jumu'ah Mubarak. Open Surah Al-Kahf to read it or listen to it.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/surahs/al-kahf/" }
      : { title: "سكينة قرآن · سورة الكهف", body: "جمعة مباركة. افتح سورة الكهف واقرأها أو استمع لها.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/surahs/al-kahf/" };
    if (kind === "wird") return en
      ? { title: "Sakina · Your daily wird", body: "It's time for today's Quran wird. Open your weekly plan and read today's portion.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/weekly-wird/" }
      : { title: "سكينة قرآن · وردك اليومي", body: "حان وقت وردك اليومي من القرآن. افتح خطتك الأسبوعية واقرأ ورد اليوم.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/weekly-wird/" };
    if (kind === "kahfLater") return en
      ? { title: "Sakina · Surah Al-Kahf reminder", body: "There is still time to read Surah Al-Kahf before Maghrib.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/surahs/al-kahf/" }
      : { title: "سكينة قرآن · تذكير بسورة الكهف", body: "ما زال هناك وقت لقراءة سورة الكهف قبل المغرب.", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/surahs/al-kahf/" };
    return {};
  }
  const kahfActions = lang => lang === "en"
    ? [{ action: "open", title: "Open now" }, { action: "later", title: "Read later" }]
    : [{ action: "open", title: "افتحها الآن" }, { action: "later", title: "اقرأها بعدين" }];

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function currentCityId() {
    const saved = readJSON("sakina:city", null);
    if (saved === "geo") return saved;
    if (saved && CITIES.some(c => c.id === saved)) return saved;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === "Africa/Cairo") return "cairo";
    if (tz === "Asia/Riyadh") return "riyadh";
    return "dubai";
  }
  function defaults() {
    return {
      version: 1,
      enabled: false,
      city: currentCityId(),
      leadMinutes: 0,
      prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
      adhkar: {
        morning: { enabled: true, time: "07:00" },
        evening: { enabled: true, time: "18:00" }
      },
      kahf: { enabled: true, time: "09:00" },
      wird: { enabled: false, time: "08:00" },
      fast: { enabled: false, time: "21:00", suhoor: false }
    };
  }
  function getPrefs() {
    const base = defaults();
    const saved = readJSON(KEY, {});
    const prefs = {
      ...base,
      ...saved,
      prayers: { ...base.prayers, ...(saved.prayers || {}) },
      adhkar: {
        morning: { ...base.adhkar.morning, ...((saved.adhkar && saved.adhkar.morning) || {}) },
        evening: { ...base.adhkar.evening, ...((saved.adhkar && saved.adhkar.evening) || {}) }
      },
      kahf: { ...base.kahf, ...(saved.kahf || {}) },
      wird: { ...base.wird, ...(saved.wird || {}) },
      fast: { ...base.fast, ...(saved.fast || {}) }
    };
    // Chosen in the app prayer view earlier: reuse its stored point so the
    // modal can show «موقعي الحالي» without asking for location again.
    if (prefs.city === "geo" && !validGeo(prefs.geo)) {
      const appGeo = readJSON("sakina:geo", null);
      if (validGeo(appGeo)) {
        const tz = deviceTZ();
        prefs.geo = { lat: +appGeo.lat, lng: +appGeo.lng, tz, method: geoMethod(tz) };
      }
    }
    return prefs;
  }
  function savePrefs(prefs) {
    writeJSON(KEY, prefs);
    writeJSON("sakina:city", prefs.city);
    // Coordinates are kept only while «موقعي الحالي» is the chosen place.
    if (prefs.city === "geo" && validGeo(prefs.geo)) {
      writeJSON("sakina:geo", { lat: +prefs.geo.lat, lng: +prefs.geo.lng });
    } else if (prefs.city !== "geo") {
      try { localStorage.removeItem("sakina:geo"); } catch (e) {}
    }
  }
  function cityTZ(city) {
    return city.tz || (city.country === "Egypt" ? "Africa/Cairo" : city.country === "Saudi Arabia" ? "Asia/Riyadh" : "Asia/Dubai");
  }
  // «موقعي الحالي»: coordinates exist in prefs only when the person chose
  // this option. The device time zone is the country proxy for the
  // calculation method, exactly as in the app prayer view (app-core geoMethod).
  const deviceTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };
  const geoMethod = tz => tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3;
  const validGeo = g => !!g && Number.isFinite(+g.lat) && Number.isFinite(+g.lng)
    && +g.lat >= -90 && +g.lat <= 90 && +g.lng >= -180 && +g.lng <= 180;
  const validTZ = tz => {
    if (!tz || typeof tz !== "string") return false;
    try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return true; } catch (e) { return false; }
  };
  function geoCity(prefs) {
    if (!prefs || prefs.city !== "geo" || !validGeo(prefs.geo)) return null;
    const tz = validTZ(prefs.geo.tz) ? prefs.geo.tz : (deviceTZ() || "UTC");
    const method = [2, 3, 4, 5, 9, 10, 12, 13, 15, 16, 17, 18, 19, 21, 23].includes(Number(prefs.geo.method))
      ? Number(prefs.geo.method) : geoMethod(tz);
    return { id: "geo", name: "موقعك الحالي", city: "your location", country: "",
             method, lat: +prefs.geo.lat, lng: +prefs.geo.lng, tz, school: 0 };
  }
  function resolveCity(prefs) {
    return geoCity(prefs) || CITIES.find(c => c.id === (prefs && prefs.city)) || CITIES[0];
  }
  function requestGeo() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(pos => {
        const tz = deviceTZ();
        resolve({ lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4),
                  tz, method: geoMethod(tz) });
      }, () => resolve(null), { timeout: 10000, maximumAge: 300000 });
    });
  }
  function partsInZone(date, timeZone) {
    const out = {};
    new Intl.DateTimeFormat("en-GB", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).formatToParts(date).forEach(p => { if (p.type !== "literal") out[p.type] = Number(p.value); });
    return out;
  }
  function dateKeyInZone(date, timeZone) {
    const p = partsInZone(date, timeZone);
    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  }
  function addDay(day, count) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + (count || 1))).toISOString().slice(0, 10);
  }
  function apiDate(day) { return day.split("-").reverse().join("-"); }
  function cleanTime(value) {
    const m = String(value || "").match(/(\d{1,2}):(\d{2})/);
    return m ? `${String(m[1]).padStart(2, "0")}:${m[2]}` : null;
  }
  function zonedTimeToEpoch(day, hhmm, timeZone) {
    const [y, mo, d] = day.split("-").map(Number);
    const [h, mi] = hhmm.split(":").map(Number);
    const targetWall = Date.UTC(y, mo - 1, d, h, mi, 0);
    let guess = targetWall;
    for (let i = 0; i < 4; i++) {
      const p = partsInZone(new Date(guess), timeZone);
      const seenWall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0);
      const delta = targetWall - seenWall;
      guess += delta;
      if (Math.abs(delta) < 1000) break;
    }
    return guess;
  }
  async function getRegistration() {
    if (window.SakinaPWA && typeof window.SakinaPWA.getRegistration === "function") return window.SakinaPWA.getRegistration();
    if (!("serviceWorker" in navigator)) return null;
    try { return await navigator.serviceWorker.ready; } catch (e) { return null; }
  }
  function toast(message) {
    if (window.SakinaPWA && typeof window.SakinaPWA.toast === "function") return window.SakinaPWA.toast(message);
    const old = document.getElementById("sakinaReminderToast");
    if (old) old.remove();
    const el = document.createElement("div");
    el.id = "sakinaReminderToast";
    el.textContent = message;
    el.style.cssText = "position:fixed;z-index:100003;left:50%;bottom:24px;transform:translateX(-50%);background:#10251f;color:#fff;border:1px solid rgba(224,184,92,.35);border-radius:999px;padding:10px 16px;font:13px 'Readex Pro',system-ui,sans-serif;direction:rtl;max-width:92vw;text-align:center";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }
  function addStyles() {
    if (document.getElementById("sakinaReminderStyles")) return;
    const style = document.createElement("style");
    style.id = "sakinaReminderStyles";
    style.textContent = `
      .sakina-reminder-backdrop{position:fixed;z-index:100002;inset:0;background:rgba(2,11,9,.72);backdrop-filter:blur(5px);display:flex;align-items:flex-end;justify-content:center;padding:18px 12px calc(18px + env(safe-area-inset-bottom));font-family:"Readex Pro",system-ui,sans-serif}
      .sakina-reminder-card{--rm-line:color-mix(in srgb,var(--ink,#f2ead8) 30%,transparent);width:min(620px,100%);max-height:min(86vh,820px);overflow:auto;overscroll-behavior:contain;background:var(--panel,#0f2823);color:var(--ink,#f2ead8);border:1px solid color-mix(in srgb,var(--gold,#e0b45e) 45%,transparent);border-radius:24px;box-shadow:0 24px 80px rgba(0,0,0,.45);padding:20px 20px 0}
      .sakina-reminder-card .sakina-reminder-head{display:flex;align-items:flex-start;gap:12px}.sakina-reminder-card .sakina-reminder-head img{width:48px;height:48px;border-radius:14px;background:#fff;padding:4px}.sakina-reminder-title{flex:1}.sakina-reminder-title h2{margin:0 0 4px;font-size:20px;color:var(--ink,#f2ead8)}.sakina-reminder-title p{margin:0;color:var(--dim,#a3b4aa);font-size:13px;line-height:1.7}
      .sakina-reminder-close{flex:none;width:40px;height:40px;display:grid;place-items:center;padding:0;border:1.5px solid var(--rm-line);border-radius:50%;background:var(--panel-2,#15332d);color:var(--ink,#f2ead8);cursor:pointer}.sakina-reminder-close svg{width:18px;height:18px}.sakina-reminder-close:hover{border-color:var(--gold,#e0b45e)}
      .sakina-reminder-card :focus-visible{outline:2px solid var(--gold,#e0b45e);outline-offset:2px}
      .sakina-reminder-section{margin-top:18px;padding-top:16px;border-top:1px solid var(--rule,#244a40)}.sakina-reminder-section h3{font-size:15px;margin:0 0 10px;color:var(--gold,#e0b45e)}
      .sakina-reminder-ic{display:inline-grid;place-items:center;width:22px;height:22px;color:var(--gold,#e0b45e);flex:none}.sakina-reminder-ic svg{width:20px;height:20px}
      .sakina-reminder-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.sakina-reminder-field{display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--dim,#a3b4aa)}
      .sakina-reminder-field select,.sakina-reminder-field input[type=time],.sakina-reminder-adhkar input[type=time]{width:100%;box-sizing:border-box;min-height:44px;border:1.5px solid var(--rm-line);border-radius:11px;background:var(--night,#071512);color:var(--ink,#f2ead8);padding:9px 10px;font:inherit;font-size:13px}.sakina-reminder-adhkar input[type=time]{width:auto}
      .sakina-reminder-field select:focus,.sakina-reminder-card input[type=time]:focus{border-color:var(--gold,#e0b45e)}
      .sakina-reminder-checks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.sakina-reminder-check{display:flex;align-items:center;gap:7px;min-height:44px;box-sizing:border-box;border:1.5px solid var(--rm-line);background:var(--panel-2,#15332d);border-radius:12px;padding:8px 10px;font-size:13px;cursor:pointer}.sakina-reminder-check:has(input:checked){border-color:var(--gold,#e0b45e)}
      .sakina-reminder-card input[type=checkbox]{accent-color:var(--gold,#e0b45e);width:18px;height:18px}
      .sakina-reminder-adhkar{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;margin-top:9px}.sakina-reminder-adhkar label{display:flex;align-items:center;gap:8px;font-size:13px}
      .sakina-reminder-note{margin:10px 0 0;font-size:12px;line-height:1.75;color:var(--dim,#a3b4aa)}
      .sakina-reminder-status{display:flex;gap:10px;align-items:flex-start;margin-top:14px;border-radius:13px;padding:11px 12px;background:color-mix(in srgb,var(--gold,#e0b45e) 10%,transparent);border:1.5px solid color-mix(in srgb,var(--gold,#e0b45e) 35%,transparent);font-size:12.5px;line-height:1.75;color:var(--ink,#f2ead8)}.sakina-reminder-status p{margin:0}.sakina-reminder-status b{display:block;font-size:13.5px}
      .sakina-reminder-status[data-state=ok]{background:color-mix(in srgb,var(--ok,#7fc8a0) 12%,transparent);border-color:var(--ok,#7fc8a0)}.sakina-reminder-status[data-state=ok] .sakina-reminder-ic{color:var(--ok,#7fc8a0)}
      .sakina-reminder-status[data-state=warn]{background:color-mix(in srgb,var(--live,#ff6b57) 10%,transparent);border-color:var(--live,#ff6b57)}.sakina-reminder-status[data-state=warn] .sakina-reminder-ic{color:var(--live,#ff6b57)}
      .sakina-reminder-actions{position:sticky;bottom:0;z-index:1;display:flex;flex-wrap:wrap;gap:9px;margin:18px -20px 0;padding:12px 20px calc(12px + env(safe-area-inset-bottom));background:var(--panel,#0f2823);border-top:1px solid var(--rule,#244a40);box-shadow:0 -10px 24px -14px rgba(0,0,0,.5)}
      .sakina-reminder-btn{min-height:44px;border:0;border-radius:12px;padding:10px 15px;font:inherit;font-size:13px;cursor:pointer}.sakina-reminder-btn[hidden]{display:none}.sakina-reminder-btn:disabled{opacity:.6;cursor:progress}
      .sakina-reminder-btn.primary{flex:1 1 160px;background:var(--gold,#e0b45e);color:var(--gold-ink,#1f1608);font-weight:700}.sakina-reminder-btn.secondary{background:transparent;color:var(--ink,#f2ead8);border:1.5px solid var(--rm-line)}
      /* Release v1 (his iPhone screenshot, Dec 25): a real bottom sheet. Height follows the visible
         screen (dvh), the title stays at the top, the buttons stay at the bottom above Safari's bar,
         the five prayers sit in one row. */
      .sakina-reminder-card{max-height:min(90vh,820px);max-height:min(90dvh,820px)}
      .sakina-reminder-card .sakina-reminder-head{position:sticky;top:0;z-index:2;margin:-20px -20px 0;padding:16px 20px 12px;background:var(--panel,#0f2823);border-bottom:1px solid var(--rule,#244a40);align-items:center}
      .sakina-reminder-card .sakina-reminder-head img{width:40px;height:40px;border-radius:12px}.sakina-reminder-close{width:44px;height:44px}
      .sakina-reminder-field select{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:500}
      .sakina-reminder-checks{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:8px}
      .sakina-reminder-check{flex-direction:column;justify-content:center;gap:4px;min-height:64px;padding:8px 4px;text-align:center}
      .sakina-reminder-check span{font-size:13px;line-height:1.3}
      @media(max-width:520px){.sakina-reminder-backdrop{align-items:flex-end;padding:0!important}
        .sakina-reminder-card{width:100%;border-radius:24px 24px 0 0!important;border-bottom:0;max-height:92vh;max-height:92dvh;padding:16px 16px 0!important}
        .sakina-reminder-card .sakina-reminder-head{margin:-16px -16px 0;padding:12px 16px 12px}
        .sakina-reminder-card .sakina-reminder-head::before{content:"";position:absolute;top:6px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:var(--rule,#244a40)}
        .sakina-reminder-actions{margin-inline:-16px!important;padding:12px 16px calc(12px + env(safe-area-inset-bottom))!important}
        .sakina-reminder-checks{gap:6px}}
      @media(max-width:520px){.sakina-reminder-grid{grid-template-columns:1fr}.sakina-reminder-checks{grid-template-columns:repeat(2,minmax(0,1fr))}.sakina-reminder-card{padding:17px 17px 0;border-radius:21px}.sakina-reminder-actions{margin-inline:-17px;padding-inline:17px}.sakina-reminder-backdrop{padding:10px 8px calc(10px + env(safe-area-inset-bottom))}}
    `;
    document.head.appendChild(style);
  }

  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    sun: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
    moon: SVG('<path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/>'),
    book: SVG('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'),
    mosque: SVG('<path d="M12 3c-3 2-5 3.8-5 6.5V21h10V9.5C17 6.8 15 5 12 3z"/><path d="M3 21V11M21 21V11M2 21h20M10 21v-4a2 2 0 0 1 4 0v4"/>'),
    pin: SVG('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    ok: SVG('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.8"/>'),
    warn: SVG('<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
    info: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>'),
    close: SVG('<path d="M6 6l12 12M18 6 6 18"/>')
  };
  // What the device itself has: notification permission plus whether the push service accepted
  // this device (so reminders also arrive while Sakina is closed). Saving settings is a separate fact.
  const PUSH_STATE = "sakina:push-state";
  function permission() { return "Notification" in window ? Notification.permission : "unsupported"; }
  function deviceState() {
    if (!remindersEnabled()) return "off";
    if (permission() !== "granted") return "saved";
    return readJSON(PUSH_STATE, "") === "ok" ? "on" : "partial";
  }
  // Why registering this device for closed-app reminders failed, in plain words, with a short
  // code the person can send us. The stage comes from pwa.js (SakinaPWA.lastPushError).
  function pushFailText() {
    const err = window.SakinaPWA && window.SakinaPWA.lastPushError ? window.SakinaPWA.lastPushError() : null;
    const stage = err && err.stage, detail = err && err.detail ? String(err.detail) : "";
    let why;
    if (stage === "subscribe") why = isIOS
      ? T("لم يسمح الآيفون بتسجيل الجهاز. اضغط «أعد المحاولة»، وإن تكرر ذلك فافتح الإعدادات ثم الإشعارات ثم سكينة، وتأكد من تفعيل «السماح بالإشعارات».", "Your iPhone did not let Sakina register this device. Press “Try again”. If it still fails, open Settings, then Notifications, then Sakina, and check that Allow Notifications is on.")
      : T("لم يسمح المتصفح بتسجيل الجهاز. اضغط «أعد المحاولة»، وإن تكرر ذلك فتأكد من السماح بإشعارات سكينة في إعدادات المتصفح.", "Your browser did not let Sakina register this device. Press “Try again”. If it still fails, check that notifications are allowed for Sakina in your browser settings.");
    else if (stage === "key_changed") why = T("حدّثنا إعدادات الإشعارات لدينا. اضغط «أعد المحاولة» مرة واحدة ليُسجَّل جهازك من جديد.", "We updated the notification settings on our server. Press “Try again” once so this device registers again.");
    else if (stage === "no_sw") why = T("لم تبدأ خدمة التنبيهات في الجهاز. أغلق سكينة تمامًا وافتحه من الأيقونة، ثم اضغط «أعد المحاولة».", "The device's reminder service did not start. Close Sakina completely, open it again from its icon, then press “Try again”.");
    else if (stage === "network") why = T("تعذّر الوصول إلى خادم التنبيهات. تأكد من اتصالك بالإنترنت واضغط «أعد المحاولة».", "Could not reach the reminder server. Check your connection and press “Try again”.");
    else if (stage === "server") why = T("ردّ خادم التنبيهات بخطأ، والمشكلة لدينا لا في جهازك. أرسل إلينا الرمز الظاهر بالأسفل.", "The reminder server returned an error. The problem is on our side, not your device. Please send us the code below.");
    else why = T("تعذّر تسجيل الجهاز للتنبيهات أثناء إغلاق سكينة. اضغط «أعد المحاولة».", "This device could not be registered for reminders while Sakina is closed. Press “Try again”.");
    return stage ? why + " " + T("الكود: ", "Code: ") + stage + (detail ? " · " + detail : "") : why;
  }
  function setStatus(el, state, title, text) {
    const box = el.querySelector("[data-status]");
    if (!box) return;
    const kind = state === "ok" ? "ok" : state === "warn" ? "warn" : "info";
    box.dataset.state = kind;
    box.innerHTML = `<span class="sakina-reminder-ic">${IC[kind]}</span><p>${title ? `<b>${title}</b>` : ""}${text || ""}</p>`;
  }
  // One follow-up button whose job depends on the state: test when the device is set up,
  // retry when saving worked but turning reminders on for the device did not.
  function setNext(el, mode) {
    const btn = el.querySelector("[data-next]");
    if (!btn) return;
    btn.hidden = !mode;
    btn.dataset.mode = mode || "";
    btn.textContent = mode === "retry" ? T("أعد المحاولة", "Try again") : T("أرسل إشعارًا تجريبيًا", "Send a test");
  }
  function showDeviceState(el) {
    const s = deviceState();
    if (s === "on") { setStatus(el, "ok", T("التنبيهات مفعّلة على هذا الجهاز.", "Reminders are on for this device."), T("جهازك مسجّل لتنبيهات وسكينة مقفول، وتعمل دائمًا وسكينة مفتوح. لو لم يصلك تنبيه في موعده فافتح سكينة مرة وتحقق من إذن الإشعارات.", "This device is registered for reminders while Sakina is closed, and they always work while Sakina is open. If one does not arrive on time, open Sakina once and check the notification permission.")); setNext(el, "test"); }
    else if (s === "partial") { setStatus(el, "warn", T("الإعدادات محفوظة، والتنبيهات شغالة وسكينة مفتوح بس.", "Settings are saved, but reminders only work while Sakina is open."), pushFailText()); setNext(el, "retry"); }
    else if (s === "saved") { setStatus(el, "warn", T("حُفظت الإعدادات، لكن التنبيهات غير مفعّلة على هذا الجهاز.", "Settings are saved, but reminders are not on for this device."), permissionText()); setNext(el, ""); }
    else { setStatus(el, "info", "", permissionText()); setNext(el, permission() === "granted" ? "test" : ""); }
  }

  function permissionText() {
    if (!("Notification" in window)) return isIOS && !isStandalone() ? T("على الآيفون: ثبّت سكينة على الشاشة الرئيسية أولًا لتفعيل الإشعارات.", "On iPhone: add Sakina to your Home Screen first to turn on notifications.") : T("المتصفح الحالي لا يتيح إشعارات الويب هنا.", "This browser does not support web notifications here.");
    if (Notification.permission === "granted") return T("الإشعارات مسموحة على هذا الجهاز. اختر مواعيدك ثم اضغط «حفظ وتفعيل».", "Notifications are allowed on this device. Choose your times, then press “Save and turn on”.");
    if (Notification.permission === "denied") return T("الإشعارات محظورة من إعدادات المتصفح/النظام. غيّر الإذن يدويًا ثم جرّب مرة أخرى.", "Notifications are blocked in your browser or system settings. Allow them there, then try again.");
    return T("اضغط «حفظ وتفعيل» ليظهر طلب الإذن من النظام.", "Press “Save and turn on” to see the permission prompt.");
  }

  function closeSettings() {
    if (modal) modal.remove();
    modal = null;
  }

  function showSettings() {
    // Have the server key ready before the save tap (iPhone subscribes inside the tap).
    if (window.SakinaPWA && window.SakinaPWA.refreshServerKey) window.SakinaPWA.refreshServerKey();
    addStyles();
    closeSettings();
    const prefs = getPrefs();
    const el = document.createElement("div");
    el.className = "sakina-reminder-backdrop";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", T("إعدادات تنبيهات الصلاة والأذكار", "Prayer and adhkar reminder settings"));
    el.setAttribute("dir", EN ? "ltr" : "rtl");
    el.setAttribute("lang", PAGE_LANG);
    const cityOptions = `<option value="geo"${prefs.city === "geo" ? " selected" : ""}>${T("موقعي الحالي", "My current location")}</option>`
      + CITIES.map(c => `<option value="${c.id}"${c.id === prefs.city ? " selected" : ""}>${EN ? (c.city || c.name) : c.name}</option>`).join("");
    const prayerChecks = PRAYERS.map(p => `<label class="sakina-reminder-check"><input type="checkbox" data-prayer="${p.k}"${prefs.prayers[p.k] ? " checked" : ""}><span>${EN ? PRAYER_EN[p.k] : p.n}</span></label>`).join("");
    el.innerHTML = `
      <div class="sakina-reminder-card">
        <div class="sakina-reminder-head">
          <svg class="sk-wm" viewBox="0 0 1600 1280" width="56" height="45" aria-hidden="true" focusable="false"><use href="/AhmedAlsandbad/sakina/preview-dec29-adhkar/logo-wordmark.svg?v=1#wm" width="1600" height="1280"/></svg>
          <div class="sakina-reminder-title"><h2>${T("تنبيهات الصلاة والأذكار", "Prayer and adhkar reminders")}</h2><p>${T("اختر ما تريد أن يذكّرك به سكينة على هذا الجهاز.", "Choose what Sakina reminds you about on this device.")}</p></div>
          <button type="button" class="sakina-reminder-close" aria-label="${T("إغلاق", "Close")}">${IC.close}</button>
        </div>
        <div class="sakina-reminder-status" data-status role="status" aria-live="polite"></div>
        <section class="sakina-reminder-section">
          <h3>${T("الموقع والتوقيت", "Location and timing")}</h3>
          <div class="sakina-reminder-grid">
            <label class="sakina-reminder-field">${T("المدينة", "City")}<select data-city>${cityOptions}</select></label>
            <label class="sakina-reminder-field">${T("موعد تنبيه الصلاة", "Prayer reminder")}<select data-lead>
              <option value="0"${Number(prefs.leadMinutes) === 0 ? " selected" : ""}>${T("عند دخول الوقت", "At prayer time")}</option>
              <option value="5"${Number(prefs.leadMinutes) === 5 ? " selected" : ""}>${T("قبلها بـ ٥ دقائق", "5 minutes before")}</option>
              <option value="10"${Number(prefs.leadMinutes) === 10 ? " selected" : ""}>${T("قبلها بـ ١٠ دقائق", "10 minutes before")}</option>
              <option value="15"${Number(prefs.leadMinutes) === 15 ? " selected" : ""}>${T("قبلها بـ ١٥ دقيقة", "15 minutes before")}</option>
            </select></label>
          </div>
          <p class="sakina-reminder-note">${T("إحداثياتك تُحفظ على جهازك وتُرسل لخادم التنبيهات فقط إذا اخترت «موقعي الحالي»، لتُحسب مواعيد الصلاة لموقعك؛ واختيار مدينة لا يرسل أي موقع.", "Your coordinates are stored on this device and sent to the reminder server only if you choose “My current location”, so prayer times can be calculated for where you are; choosing a city sends no location.")}</p>
        </section>
        <section class="sakina-reminder-section">
          <h3>${T("الصلوات", "Prayers")}</h3>
          <div class="sakina-reminder-checks">${prayerChecks}</div>
        </section>
        <section class="sakina-reminder-section">
          <h3>${T("الأذكار", "Adhkar")}</h3>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-adhkar="morning"${prefs.adhkar.morning.enabled ? " checked" : ""}><span class="sakina-reminder-ic">${IC.sun}</span>${T("أذكار الصباح", "Morning adhkar")}</label><input type="time" data-adhkar-time="morning" value="${prefs.adhkar.morning.time}"></div>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-adhkar="evening"${prefs.adhkar.evening.enabled ? " checked" : ""}><span class="sakina-reminder-ic">${IC.moon}</span>${T("أذكار المساء", "Evening adhkar")}</label><input type="time" data-adhkar-time="evening" value="${prefs.adhkar.evening.time}"></div>
        </section>
        <section class="sakina-reminder-section">
          <h3>${T("الورد اليومي", "Daily wird")}</h3>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-wird${prefs.wird.enabled ? " checked" : ""}><span class="sakina-reminder-ic">${IC.book}</span>${T("تذكير بالورد اليومي", "Daily wird reminder")}</label><input type="time" data-wird-time value="${prefs.wird.time}" aria-label="${T("موعد تذكير الورد اليومي", "Daily wird reminder time")}"></div>
          <p class="sakina-reminder-note">${T("اختر الموعد الذي يناسبك (بتوقيت المدينة المختارة أعلاه)، وسيفتح التنبيه صفحة الورد الأسبوعي. يعمل التنبيه وسكينة مفتوح بعد السماح بالإشعارات؛ ووصوله وسكينة مقفول يعتمد على تسجيل جهازك لخدمة إشعارات المتصفح، فلا تعتبره مضمونًا حتى يصلك أول تنبيه فعلي في موعده.", "Choose the time that suits you (in the timezone of the city selected above); the reminder opens your weekly wird page. It works while Sakina is open once notifications are allowed; delivery while Sakina is closed depends on this device's browser push registration, so treat it as unproven until a first reminder actually arrives on time.")}</p>
        </section>
        <section class="sakina-reminder-section">
          <h3>${T("الصيام", "Fasting")}</h3>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-fast${prefs.fast.enabled ? " checked" : ""}><span class="sakina-reminder-ic">${IC.moon}</span>${T("تذكير بليلة الصيام", "Reminder the night before")}</label><input type="time" data-fast-time value="${prefs.fast.time}" aria-label="${T("موعد تذكير الصيام", "Fasting reminder time")}"></div>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-suhoor${prefs.fast.suhoor ? " checked" : ""}><span class="sakina-reminder-ic">${IC.sun}</span>${T("السحور في رمضان: قبل الفجر بـ٤٠ دقيقة", "Suhoor in Ramadan: 40 minutes before Fajr")}</label></div>
          <p class="sakina-reminder-note">${T("قبل الاثنين والخميس والأيام البيض ويوم عرفة وتاسوعاء وعاشوراء، بتقويم أم القرى. لا تذكير في العيدين وأيام التشريق وآخر يومين من شعبان.", "Before Mondays, Thursdays, the White Days, Arafah, Tasu'a and Ashura, by the Umm al-Qura calendar. No reminder on the two Eids, the days of Tashreeq or the last two days of Sha'ban.")}</p>
        </section>
        <section class="sakina-reminder-section">
          <h3>${T("يوم الجمعة", "Friday")}</h3>
          <div class="sakina-reminder-adhkar"><label><input type="checkbox" data-kahf${prefs.kahf.enabled ? " checked" : ""}><span class="sakina-reminder-ic">${IC.book}</span>${T("تذكير بسورة الكهف", "Surah Al-Kahf reminder")}</label><input type="time" data-kahf-time value="${prefs.kahf.time}"></div>
          <p class="sakina-reminder-note">${T("التنبيهات هادئة: تنبيه واحد في كل مرة، وإذا أغلقت تنبيهًا ينتظر الذكر التالي ١٥ دقيقة. تنبيه الصلاة لا يتأخر.", "Reminders stay calm: one at a time, and after you dismiss one the next adhkar reminder waits 15 minutes. Prayer reminders are never delayed.")}</p>
        </section>
        <div class="sakina-reminder-actions">
          <button type="button" class="sakina-reminder-btn primary" data-save>${T("حفظ وتفعيل", "Save and turn on")}</button>
          <button type="button" class="sakina-reminder-btn secondary" data-next hidden></button>
          <button type="button" class="sakina-reminder-btn secondary" data-disable>${T("إيقاف التنبيهات", "Turn off reminders")}</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    modal = el;
    el.querySelector(".sakina-reminder-close").addEventListener("click", closeSettings);
    el.addEventListener("click", e => { if (e.target === el) closeSettings(); });
    const citySelect = el.querySelector("[data-city]");
    let lastCity = citySelect.value;
    citySelect.addEventListener("change", async () => {
      if (citySelect.value !== "geo") { lastCity = citySelect.value; el._geo = null; return; }
      setStatus(el, "info", T("جارٍ تحديد موقعك…", "Finding your location…"), T("وافق على طلب الموقع من المتصفح.", "Allow the browser's location prompt."));
      const geo = await requestGeo();
      if (geo) {
        el._geo = geo; lastCity = "geo";
        setStatus(el, "ok", T("تم تحديد موقعك الحالي.", "Your current location is set."), T("اضغط «حفظ وتفعيل» لتُحسب التنبيهات لموقعك.", "Press “Save and turn on” so reminders are calculated for your location."));
      } else {
        citySelect.value = lastCity === "geo" ? CITIES[0].id : lastCity;
        setStatus(el, "warn", T("تعذّر تحديد موقعك.", "Could not find your location."), T("اختر مدينتك من القائمة، أو اسمح بالموقع من إعدادات المتصفح وحاول مرة أخرى.", "Choose your city from the list, or allow location in your browser settings and try again."));
      }
    });
    el.querySelector("[data-save]").addEventListener("click", () => saveFromModal(el));
    el.querySelector("[data-next]").addEventListener("click", e => { if (e.currentTarget.dataset.mode === "retry") saveFromModal(el); else testNotification(); });
    showDeviceState(el);
    el.querySelector("[data-disable]").addEventListener("click", disableReminders);
    track("reminder_settings_open", { permission: ("Notification" in window) ? Notification.permission : "unsupported" });
  }

  function collectFromModal(el) {
    const prefs = getPrefs();
    prefs.enabled = true;
    prefs.city = el.querySelector("[data-city]").value;
    prefs.leadMinutes = Number(el.querySelector("[data-lead]").value || 0);
    PRAYERS.forEach(p => { prefs.prayers[p.k] = el.querySelector(`[data-prayer="${p.k}"]`).checked; });
    ["morning", "evening"].forEach(kind => {
      prefs.adhkar[kind].enabled = el.querySelector(`[data-adhkar="${kind}"]`).checked;
      prefs.adhkar[kind].time = el.querySelector(`[data-adhkar-time="${kind}"]`).value || (kind === "morning" ? "07:00" : "18:00");
    });
    prefs.kahf = { enabled: el.querySelector("[data-kahf]").checked, time: el.querySelector("[data-kahf-time]").value || "09:00" };
    prefs.wird = { enabled: el.querySelector("[data-wird]").checked, time: el.querySelector("[data-wird-time]").value || "08:00" };
    prefs.fast = { enabled: el.querySelector("[data-fast]").checked, time: el.querySelector("[data-fast-time]").value || "21:00", suhoor: el.querySelector("[data-suhoor]").checked };
    prefs.lang = PAGE_LANG;
    if (prefs.city === "geo") {
      if (validGeo(el._geo)) prefs.geo = el._geo;
      else if (!validGeo(prefs.geo)) delete prefs.geo;
    } else {
      delete prefs.geo;  // coordinates are kept only for «موقعي الحالي»
    }
    return prefs;
  }

  async function requestPermissionFromGesture() {
    if (!("Notification" in window)) {
      if (isIOS && !isStandalone() && window.SakinaPWA) window.SakinaPWA.showInstallPrompt();
      toast(isIOS && !isStandalone() ? T("ثبّت سكينة على الشاشة الرئيسية أولًا، ثم افتحه من الأيقونة لتفعيل الإشعارات.", "Add Sakina to your Home Screen first, then open it from the icon to turn on notifications.") : T("الإشعارات غير مدعومة في هذا المتصفح.", "Notifications are not supported in this browser."));
      return false;
    }
    if (isIOS && !isStandalone()) {
      if (window.SakinaPWA) window.SakinaPWA.showInstallPrompt();
      toast(T("على الآيفون يجب فتح سكينة من الشاشة الرئيسية قبل تفعيل الإشعارات.", "On iPhone, open Sakina from your Home Screen before turning on notifications."));
      return false;
    }
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") {
      toast(T("الإشعارات محظورة. فعّلها من إعدادات المتصفح أو النظام.", "Notifications are blocked. Allow them in your browser or system settings."));
      return false;
    }
    const permission = await Notification.requestPermission();
    track("notification_permission", { permission, source: "reminders" });
    return permission === "granted";
  }

  async function saveFromModal(el) {
    const btn = el.querySelector("[data-save]");
    const label = btn.textContent;
    // iPhone and Safari only create a push subscription inside the tap itself, so it starts here,
    // before anything is awaited.
    const PWA = window.SakinaPWA;
    let pending = permission() === "granted" && PWA && PWA.startPushSubscribe ? PWA.startPushSubscribe() : null;
    try {
      const prefs = collectFromModal(el);
      if (prefs.city === "geo" && !validGeo(prefs.geo)) {
        setStatus(el, "info", T("جارٍ تحديد موقعك…", "Finding your location…"), T("وافق على طلب الموقع من المتصفح.", "Allow the browser's location prompt."));
        prefs.geo = await requestGeo();
        if (!validGeo(prefs.geo)) {
          delete prefs.geo;
          setStatus(el, "warn", T("تعذّر تحديد موقعك، فلم تُحفظ الإعدادات.", "Could not find your location, so settings were not saved."), T("اختر مدينتك من القائمة، أو اسمح بالموقع من إعدادات المتصفح وحاول مرة أخرى.", "Choose your city from the list, or allow location in your browser settings and try again."));
          return;
        }
      }
      // The settings are saved first, whatever happens next with the device.
      savePrefs(prefs);
      if (permission() === "default") {
        // The system permission prompt can sit unanswered, so the button stays usable meanwhile.
        setStatus(el, "info", T("حُفظت الإعدادات.", "Settings saved."), T("وافق على طلب الإشعارات الظاهر لتفعيل التنبيهات على هذا الجهاز.", "Allow the notification prompt so reminders can be turned on for this device."));
        setNext(el, "");
      }
      const allowed = await requestPermissionFromGesture();
      btn.disabled = true;
      btn.textContent = T("جارٍ التفعيل…", "Turning on…");
      if (!allowed) {
        showDeviceState(el);
        track("reminders_saved", { device: "not_allowed", permission: permission() });
        return;
      }
      if (!pending && PWA && PWA.startPushSubscribe) pending = PWA.startPushSubscribe();
      const remote = await syncRemote(prefs, pending);
      await syncToWorker(prefs);
      writeJSON(PUSH_STATE, remote ? "ok" : "failed");
      await registerPeriodicSync();
      scheduleForeground(prefs);
      showDeviceState(el);
      toast(remote ? T("فُعّلت التنبيهات على هذا الجهاز", "Reminders are on for this device") : T("حُفظت الإعدادات، ويحتاج تفعيل الجهاز إلى محاولة أخرى", "Settings saved; turning on this device needs another try"));
      track("reminders_enabled", { city: prefs.city, lead_minutes: prefs.leadMinutes, device: remote ? "push" : "foreground_only" });
    } finally {
      btn.disabled = false;
      btn.textContent = label;
      refreshBell();
    }
  }

  async function disableReminders() {
    const prefs = getPrefs();
    prefs.enabled = false;
    savePrefs(prefs);
    clearTimers();
    await syncToWorker(prefs);
    await syncRemote(prefs, null, true);
    const reg = await getRegistration();
    if (reg && "periodicSync" in reg) {
      try { await reg.periodicSync.unregister("sakina-reminders"); } catch (e) {}
    }
    refreshBell();
    toast(T("تم إيقاف تنبيهات الصلاة والأذكار", "Prayer and adhkar reminders are off"));
    track("reminders_disabled");
    closeSettings();
  }

  async function testNotification() {
    const allowed = await requestPermissionFromGesture();
    if (!allowed) return;
    const reg = await getRegistration();
    if (!reg) return toast(T("تعذّر الوصول إلى خدمة الإشعارات الآن.", "Could not reach the notification service right now."));
    await reg.showNotification(T("سكينة قرآن · اختبار التنبيهات", "Sakina · Test reminder"), {
      body: T("الإشعارات تعمل على هذا الجهاز. يمكنك الآن حفظ مواعيد الصلاة والأذكار.", "Notifications work on this device. You can now save your prayer and adhkar times."),
      icon: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png",
      badge: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png",
      tag: "sakina-reminder-test",
      dir: EN ? "ltr" : "rtl",
      lang: PAGE_LANG,
      data: { url: EN ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/prayer-times/" : "/#prayer" }
    });
    track("reminder_test");
    // When this device is registered, also ask the server for a real push: it is the one that
    // has to arrive while Sakina is closed.
    if (readJSON(PUSH_STATE, "") === "ok" && window.SakinaPWA && window.SakinaPWA.serverTestPush) {
      const r = await window.SakinaPWA.serverTestPush();
      if (r && r.ok) toast(T("بعتنا كمان إشعار من السيرفر. اقفل سكينة، ولو وصلك خلال دقيقة يبقى التنبيهات شغالة وهو مقفول.", "We also sent a notification from the server. Close Sakina: if it arrives within a minute, reminders work while Sakina is closed."));
      else if (r && r.error === "too_soon") toast(T("أُرسل إشعار تجريبي قبل قليل. حاول مرة أخرى بعد ١٠ دقائق.", "A server notification was sent a moment ago. Try again in 10 minutes."));
      else if (r && r.error === "not_registered") toast(T("هذا الجهاز غير مسجل للتنبيهات. افتح التنبيهات واضغط «أعد المحاولة».", "This device is not registered on the server. Open reminders and press “Try again”."));
      else toast(T("السيرفر ما قدرش يبعت إشعار للجهاز ده. الكود: ", "The server could not send a notification to this device. Code: ") + [r && r.error, r && r.push_status, r && r.push_error].filter(Boolean).join(" · ").slice(0, 90));
    }
  }

  async function syncToWorker(prefs) {
    const reg = await getRegistration();
    const worker = reg && (reg.active || reg.waiting || reg.installing);
    const cfg = window.SAKINA_PUSH_CONFIG || {};
    if (worker) worker.postMessage({ type: "REMINDER_PREFS", prefs, subscribeEndpoint: cfg.subscribeEndpoint || "" });
  }
  async function syncRemote(prefs, pending, onlyExisting) {
    if (window.SakinaPWA && typeof window.SakinaPWA.syncPushPreferences === "function") {
      try { return (await window.SakinaPWA.syncPushPreferences(prefs, pending, onlyExisting)) === true; } catch (e) {}
    }
    return false;
  }
  async function registerPeriodicSync() {
    const reg = await getRegistration();
    if (!reg || !("periodicSync" in reg)) return false;
    try {
      await reg.periodicSync.register("sakina-reminders", { minInterval: 15 * 60 * 1000 });
      track("periodic_sync", { status: "registered" });
      return true;
    } catch (e) {
      track("periodic_sync", { status: "unavailable" });
      return false;
    }
  }

  /* Fasting reminders (Dec 23): the night before a sunnah fast (Monday,
     Thursday, the White Days 13-15, Arafah, Tasu'a and Ashura), and in
     Ramadan a suhoor reminder 40 minutes before Fajr. No reminder for the
     two Eids, the days of Tashreeq or the last two days of Sha'ban
     (Bukhari 1914). Umm al-Qura calendar, same as the rest of Sakina. */
  const FAST_HF = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });
  const FAST_M = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  const FAST_M_EN = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Akhir", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  const FAST_D = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const FAST_D_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function fastInfo(dayKey) {
    const d = new Date(`${dayKey}T12:00:00Z`), p = {};
    FAST_HF.formatToParts(d).forEach(x => { if (x.type !== "literal") p[x.type] = +x.value; });
    const m = p.month, h = p.day, wd = d.getUTCDay();
    if (m === 9) return { ramadan: true, m, h, wd };
    if ((m === 10 && h === 1) || (m === 12 && h >= 10 && h <= 13) || (m === 8 && h >= 29)) return null;
    const r = [];
    if (m === 12 && h === 9) r.push("arafah");
    if (m === 1 && h === 9) r.push("tasua");
    if (m === 1 && h === 10) r.push("ashura");
    if (h >= 13 && h <= 15) r.push("white");
    if (wd === 1) r.push("mon");
    if (wd === 4) r.push("thu");
    return r.length ? { reasons: r, m, h, wd } : null;
  }
  function fastCopy(lang, info) {
    const en = lang === "en";
    const L = en ? { white: "one of the White Days", mon: "a Monday", thu: "a Thursday", arafah: "the Day of Arafah", tasua: "the 9th of Muharram", ashura: "the Day of Ashura" }
      : { white: "من الأيام البيض", mon: "يوم اثنين", thu: "يوم خميس", arafah: "يوم عرفة", tasua: "يوم تاسوعاء", ashura: "يوم عاشوراء" };
    const ard = s => String(s).replace(/\d/g, c => "٠١٢٣٤٥٦٧٨٩"[c]);
    const what = info.reasons.map(k => L[k]).join(en ? " and " : "، و");
    return en
      ? { title: "Sakina · Fasting tomorrow", body: `Tomorrow, ${FAST_D_EN[info.wd]} ${info.h} ${FAST_M_EN[info.m - 1]}, is ${what}. A sunnah fast if you are able.`, url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/" }
      : { title: "سكينة قرآن · صيام بكرة", body: `بكرة ${FAST_D[info.wd]} ${ard(info.h)} ${FAST_M[info.m - 1]}: ${what}. صيامه سنة لمن استطاع.`, url: "/#adhkar" };
  }
  function suhoorCopy(lang) {
    return lang === "en"
      ? { title: "Sakina · Suhoor", body: "Fajr is in 40 minutes. «Take suhoor, for in suhoor there is blessing» (Bukhari 1923, Muslim 1095).", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/ramadan/" }
      : { title: "سكينة قرآن · السحور", body: "باقي ٤٠ دقيقة على الفجر. «تسحّروا فإن في السحور بركة» (البخاري ١٩٢٣ ومسلم ١٠٩٥).", url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/ramadan/" };
  }

  const isFriday = day => new Date(`${day}T00:00:00Z`).getUTCDay() === 5;
  // The service worker keeps the "read later" time and the calm state in this cache entry.
  async function readWorkerState() {
    try {
      if (!("caches" in window)) return {};
      const cache = await caches.open("sakina-reminders-v1");
      const res = await cache.match("/__sakina/reminder-state");
      return res ? await res.json() : {};
    } catch (e) { return {}; }
  }

  async function fetchDay(city, day) {
    /* Coordinates endpoint, not timingsByCity (placeholder meta coords,
       name geocoding can return a wrong time zone). */
    const url = `https://api.aladhan.com/v1/timings/${apiDate(day)}?latitude=${city.lat}&longitude=${city.lng}&method=${city.method}&school=${city.school || 0}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    if (!json || !json.data || !json.data.timings) throw new Error("bad-data");
    return json.data.timings;
  }

  async function buildEvents(prefs) {
    const city = resolveCity(prefs);
    const tz = cityTZ(city);
    const today = dateKeyInZone(new Date(), tz);
    const days = [today, addDay(today, 1)];
    // Prayer events need the timings API; wird/adhkar/Kahf do not, so a
    // timings outage must not take their reminders down with it.
    const timings = await Promise.all(days.map(day => fetchDay(city, day).catch(() => null)));
    const later = (await readWorkerState()).kahfLater || null;
    const events = [];
    const lang = prefs.lang === "en" ? "en" : "ar";
    const KAHF_ACTIONS = kahfActions(lang);
    days.forEach((day, dayIndex) => {
      PRAYERS.forEach(prayer => {
        if (!prefs.prayers[prayer.k]) return;
        const hhmm = cleanTime(timings[dayIndex] && timings[dayIndex][prayer.k]);
        if (!hhmm) return;
        const prayerEpoch = zonedTimeToEpoch(day, hhmm, tz);
        const at = prayerEpoch - Number(prefs.leadMinutes || 0) * 60000;
        const lead = Number(prefs.leadMinutes || 0);
        events.push({
          id: `prayer:${prayer.k}:${day}:${lead}`,
          at,
          ...reminderCopy(lang, "prayer", { k: prayer.k, n: prayer.n, lead, city: city.name, cityEn: city.city || city.name }),
          lang,
          tag: `sakina-prayer-${prayer.k}-${day}`,
          kind: "urgent",
          /* the service worker words it when it is shown (audit 202) and ranks it (audit 208) */
          prayerAt: prayerEpoch, lead, pn: lang === "en" ? prayer.k : prayer.n, cityName: lang === "en" ? (city.city || city.name) : city.name, rank: lead ? 2 : 1
        });
      });
      if (prefs.adhkar.morning.enabled) {
        events.push({ id: `adhkar:morning:${day}`, at: zonedTimeToEpoch(day, prefs.adhkar.morning.time, tz), ...reminderCopy(lang, "morning"), lang, tag: `sakina-adhkar-morning-${day}`, rank: 3 });
      }
      if (prefs.adhkar.evening.enabled) {
        events.push({ id: `adhkar:evening:${day}`, at: zonedTimeToEpoch(day, prefs.adhkar.evening.time, tz), ...reminderCopy(lang, "evening"), lang, tag: `sakina-adhkar-evening-${day}`, rank: 3 });
      }
      if (prefs.wird && prefs.wird.enabled) {
        events.push({ id: `wird:${day}`, at: zonedTimeToEpoch(day, cleanTime(prefs.wird.time) || "08:00", tz), ...reminderCopy(lang, "wird"), lang, tag: `sakina-wird-${day}` });
      }
      if (prefs.fast && prefs.fast.enabled) {
        const info = fastInfo(addDay(day, 1));
        if (info && !info.ramadan) events.push({ id: `fast:${day}`, at: zonedTimeToEpoch(day, cleanTime(prefs.fast.time) || "21:00", tz), ...fastCopy(lang, info), lang, tag: `sakina-fast-${day}` });
      }
      if (prefs.fast && prefs.fast.suhoor) {
        const info = fastInfo(day), fajr = cleanTime(timings[dayIndex] && timings[dayIndex].Fajr);
        if (info && info.ramadan && fajr) events.push({ id: `suhoor:${day}`, at: zonedTimeToEpoch(day, fajr, tz) - 40 * 60000, ...suhoorCopy(lang), lang, tag: `sakina-suhoor-${day}`, kind: "urgent" });
      }
      if (isFriday(day)) {
        const maghrib = cleanTime(timings[dayIndex] && timings[dayIndex].Maghrib);
        const maghribAt = maghrib ? zonedTimeToEpoch(day, maghrib, tz) : 0;
        if (prefs.kahf.enabled) {
          events.push({ id: `kahf:${day}`, at: zonedTimeToEpoch(day, cleanTime(prefs.kahf.time) || "09:00", tz), ...reminderCopy(lang, "kahf"), lang, tag: `sakina-kahf-${day}`, actions: KAHF_ACTIONS, data: { kind: "kahf", day } });
        }
        if (later && later.day === day && (!maghribAt || later.at < maghribAt)) {
          events.push({ id: `kahf-later:${day}:${later.at}`, at: later.at, ...reminderCopy(lang, "kahfLater"), lang, tag: `sakina-kahf-${day}`, actions: KAHF_ACTIONS.slice(0, 1), data: { kind: "kahf", day } });
        }
      }
    });
    return events.sort((a, b) => a.at - b.at);
  }

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  function alreadyFired(id) {
    try { return localStorage.getItem(FIRED_PREFIX + id) === "1"; } catch (e) { return false; }
  }
  function markFired(id) {
    try { localStorage.setItem(FIRED_PREFIX + id, "1"); } catch (e) {}
  }
  async function fireEvent(event) {
    if (alreadyFired(event.id)) return;
    const prefs = getPrefs();
    if (!prefs.enabled || !("Notification" in window) || Notification.permission !== "granted") return;
    const reg = await getRegistration();
    if (!reg) return;
    const result = await showThroughWorker(reg, event);
    if (result && result.deferredUntil) {
      // Quiet period after a dismissal: try again when it ends.
      timers.push(setTimeout(() => fireEvent(event), Math.max(1000, result.deferredUntil - Date.now() + 500)));
      return;
    }
    /* marked as sent only when it was shown (specialist review): a failed show is tried again a minute
       later, up to three times */
    if (!result || !result.shown) {
      if (result && result.skipped) { markFired(event.id); return; }
      event.tries = (event.tries || 0) + 1;
      if (event.tries < 3) timers.push(setTimeout(() => fireEvent(event), 60000));
      return;
    }
    markFired(event.id);
    track("reminder_fired", { reminder_id: event.id.split(":").slice(0, 2).join(":"), foreground_scheduler: true });
  }
  // The worker applies the calm rules (one notification at a time, 15 quiet minutes after
  // a dismissal). Without a reachable worker, show the notification directly.
  function showThroughWorker(reg, event) {
    const direct = () => reg.showNotification(event.title, {
      body: event.body, icon: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png", badge: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png", tag: event.tag, renotify: false,
      dir: event.lang === "en" ? "ltr" : "rtl", lang: event.lang === "en" ? "en" : "ar", timestamp: event.at, data: { url: event.url, ...(event.data || {}) },
      actions: event.actions || []
    }).then(() => ({ shown: true }), () => null);
    const worker = reg.active;
    if (worker && typeof MessageChannel === "function") {
      return new Promise(resolve => {
        const channel = new MessageChannel();
        const fallback = setTimeout(() => resolve(direct()), 4000);
        channel.port1.onmessage = e => { clearTimeout(fallback); resolve(e.data || null); };
        worker.postMessage({ type: "SHOW_REMINDER", event }, [channel.port2]);
      });
    }
    return direct();
  }
  async function scheduleForeground(prefsArg) {
    const prefs = prefsArg || getPrefs();
    clearTimers();
    if (!prefs.enabled || !("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const events = await buildEvents(prefs);
      const now = Date.now();
      events.forEach(event => {
        const delay = event.at - now;
        if (delay >= (event.kind === "urgent" ? -10 : -25) * 60 * 1000 && delay <= 28 * 60 * 60 * 1000 && !alreadyFired(event.id)) {
          const timer = setTimeout(() => fireEvent(event), Math.max(250, delay));
          timers.push(timer);
        }
      });
      refreshTimer = setTimeout(() => scheduleForeground(), 6 * 60 * 60 * 1000);
    } catch (e) {
      refreshTimer = setTimeout(() => scheduleForeground(), 30 * 60 * 1000);
    }
  }

  function attachButton() {
    const btn = document.getElementById("remindersBtn");
    if (btn && !btn.dataset.sakinaBound) {
      btn.dataset.sakinaBound = "1";
      btn.addEventListener("click", showSettings);
    }
    refreshBell();
  }
  // The bell shows its state by shape too, not colour alone: a check badge when reminders are on
  // for this device, an exclamation badge when they only work while Sakina is open or are not
  // allowed yet, and no badge when they are off. The label says the same for screen readers.
  function refreshBell() {
    const btn = document.getElementById("remindersBtn") || document.getElementById("sakinaReminderFab");
    if (!btn) return;
    if (!document.getElementById("sakinaBellStyles")) {
      const s = document.createElement("style");
      s.id = "sakinaBellStyles";
      s.textContent = '#remindersBtn,#sakinaReminderFab{position:relative}.sakina-bell-badge{position:absolute;top:3px;inset-inline-end:3px;width:15px;height:15px;border-radius:50%;display:grid;place-items:center;font:700 10px/1 system-ui,sans-serif;pointer-events:none;box-shadow:0 0 0 2px var(--panel,#0f2823)}.sakina-bell-badge svg{width:11px;height:11px}.sakina-bell-badge[data-state=on]{background:var(--ok,#7fc8a0);color:var(--night,#071512)}.sakina-bell-badge[data-state=warn]{background:var(--gold,#e0b45e);color:var(--gold-ink,#1f1608)}';
      document.head.appendChild(s);
    }
    const s = deviceState();
    const state = s === "on" ? "on" : s === "off" ? "" : "warn";
    btn.dataset.bell = s === "on" ? "on" : s === "off" ? "off" : "warn"; // the off state gets a slash across the bell (Dec 23)
    let badge = btn.querySelector(".sakina-bell-badge");
    if (!state) { if (badge) badge.remove(); }
    else {
      if (!badge) { badge = document.createElement("span"); badge.className = "sakina-bell-badge"; badge.setAttribute("aria-hidden", "true"); btn.appendChild(badge); }
      badge.dataset.state = state;
      badge.innerHTML = state === "on" ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' : "!";
    }
    const base = T("إعدادات تنبيهات الصلاة والأذكار", "Prayer and adhkar reminder settings");
    const word = s === "on" ? T("مفعّلة", "on") : s === "off" ? T("متوقفة", "off") : T("محتاجة تفعيل", "need attention");
    btn.setAttribute("aria-label", `${base}: ${word}`);
    btn.title = `${T("تنبيهات الصلاة والأذكار", "Prayer and adhkar reminders")}: ${word}`;
  }
  // Same answer as getPrefs().enabled (the default is false) without building the defaults, whose
  // Intl time-zone lookup is expensive on phones; most visitors never turn reminders on.
  function remindersEnabled() { const s = readJSON(KEY, {}); return !!(s && s.enabled); }
  function init() {
    attachButton();
    if (remindersEnabled()) {
      const prefs = getPrefs();
      syncToWorker(prefs);
      if ("Notification" in window && Notification.permission === "granted") {
        registerPeriodicSync();
        syncRemote(prefs, null, true).then(ok => { writeJSON(PUSH_STATE, ok ? "ok" : "failed"); refreshBell(); });
        scheduleForeground(prefs);
      }
    }
    if (new URLSearchParams(location.search).get("reminders") === "1") setTimeout(showSettings, 350);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && remindersEnabled()) scheduleForeground();
  });
  window.addEventListener("focus", () => { if (remindersEnabled()) scheduleForeground(); });
  window.addEventListener("storage", e => { if (e.key === KEY && remindersEnabled()) scheduleForeground(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
    if (e.data && e.data.type === "REMINDERS_CHANGED" && remindersEnabled()) scheduleForeground();
  });

  /* One prayer's bell on the prayer list (Dec 23). Reminders already on: flip that prayer and resync.
     Not on yet: open the settings, so permission is asked from the person's own tap. */
  async function setPrayer(k, on) {
    const prefs = getPrefs();
    if (!prefs.enabled || permission() !== "granted") { showSettings(); return null; }
    if (!PRAYERS.some(p => p.k === k)) return null;
    prefs.prayers[k] = !!on;
    savePrefs(prefs);
    const PWA = window.SakinaPWA;
    try { await syncRemote(prefs, PWA && PWA.startPushSubscribe ? PWA.startPushSubscribe() : null); } catch (e) {}
    try { await syncToWorker(prefs); } catch (e) {}
    scheduleForeground(prefs);
    track("reminder_prayer_toggle", { prayer: k, on: !!on });
    toast(on ? T("هيوصلك تنبيه بالصلاة دي", "You'll get a reminder for this prayer") : T("التنبيه للصلاة دي اتقفل", "Reminder for this prayer is off"));
    return prefs.prayers[k];
  }
  window.SakinaReminders = { showSettings, schedule: scheduleForeground, getPreferences: getPrefs, refreshBell, buildEvents, setPrayer };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();