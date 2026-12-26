import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import webpush from "npm:web-push@3.6.7";

type City = { name: string; city: string; country: string; method: number; tz: string; lat: number; lng: number; school?: number };
/* All 36 prayer cities, mirroring data.js (scripts/data/prayer-cities.json);
   the first ten ids are the long-standing saved-preference ids. */
const CITIES: Record<string, City> = {
  dubai: { name: "دبي", city: "Dubai", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 25.0742823, lng: 55.1885624 },
  abudhabi: { name: "أبوظبي", city: "Abu Dhabi", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 24.4538352, lng: 54.3774014 },
  sharjah: { name: "الشارقة", city: "Sharjah", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 25.3463, lng: 55.4209 },
  alain: { name: "العين", city: "Al Ain", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 24.2248697, lng: 55.7452211 },
  cairo: { name: "القاهرة", city: "Cairo", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 30.0443879, lng: 31.2357257 },
  alex: { name: "الإسكندرية", city: "Alexandria", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 31.1991806, lng: 29.8951716 },
  makkah: { name: "مكة المكرمة", city: "Makkah", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 21.420847, lng: 39.826869 },
  madinah: { name: "المدينة المنورة", city: "Medina", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 24.471153, lng: 39.6111216 },
  riyadh: { name: "الرياض", city: "Riyadh", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 24.638916, lng: 46.7160104 },
  jeddah: { name: "جدة", city: "Jeddah", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 21.5504432, lng: 39.1742363 },
  doha: { name: "الدوحة", city: "Doha", country: "Qatar", method: 10, tz: "Asia/Qatar", lat: 25.3108807, lng: 51.5081812 },
  "kuwait-city": { name: "مدينة الكويت", city: "Kuwait City", country: "Kuwait", method: 9, tz: "Asia/Kuwait", lat: 29.3796532, lng: 47.9734174 },
  amman: { name: "عمّان", city: "Amman", country: "Jordan", method: 23, tz: "Asia/Amman", lat: 31.9515694, lng: 35.9239625 },
  giza: { name: "الجيزة", city: "Giza", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 29.9870753, lng: 31.2118063 },
  mansoura: { name: "المنصورة", city: "Mansoura", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 31.0407773, lng: 31.3581295 },
  dammam: { name: "الدمام", city: "Dammam", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 26.4367824, lng: 50.1039991 },
  muscat: { name: "مسقط", city: "Muscat", country: "Oman", method: 3, tz: "Asia/Muscat", lat: 23.6123628, lng: 58.5938134 },
  manama: { name: "المنامة", city: "Manama", country: "Bahrain", method: 3, tz: "Asia/Bahrain", lat: 26.2235041, lng: 50.5822436 },
  beirut: { name: "بيروت", city: "Beirut", country: "Lebanon", method: 5, tz: "Asia/Beirut", lat: 33.8892265, lng: 35.5025585 },
  damascus: { name: "دمشق", city: "Damascus", country: "Syria", method: 5, tz: "Asia/Damascus", lat: 33.5130695, lng: 36.3095814 },
  baghdad: { name: "بغداد", city: "Baghdad", country: "Iraq", method: 5, tz: "Asia/Baghdad", lat: 33.3061701, lng: 44.3872213 },
  jerusalem: { name: "القدس", city: "Jerusalem", country: "Palestine", method: 5, tz: "Asia/Jerusalem", lat: 31.7788472, lng: 35.2257856 },
  casablanca: { name: "الدار البيضاء", city: "Casablanca", country: "Morocco", method: 21, tz: "Africa/Casablanca", lat: 33.5945144, lng: -7.6200284 },
  algiers: { name: "الجزائر", city: "Algiers", country: "Algeria", method: 19, tz: "Africa/Algiers", lat: 36.7729333, lng: 3.0588445 },
  tunis: { name: "تونس", city: "Tunis", country: "Tunisia", method: 18, tz: "Africa/Tunis", lat: 36.8002068, lng: 10.1857757 },
  london: { name: "لندن", city: "London", country: "United Kingdom", method: 15, tz: "Europe/London", lat: 51.5074456, lng: -0.1277653, school: 1 },
  "new-york": { name: "نيويورك", city: "New York", country: "United States", method: 2, tz: "America/New_York", lat: 40.7127281, lng: -74.0060152 },
  toronto: { name: "تورونتو", city: "Toronto", country: "Canada", method: 2, tz: "America/Toronto", lat: 43.6534817, lng: -79.3839347 },
  paris: { name: "باريس", city: "Paris", country: "France", method: 12, tz: "Europe/Paris", lat: 48.8534951, lng: 2.3483915 },
  istanbul: { name: "إسطنبول", city: "Istanbul", country: "Türkiye", method: 13, tz: "Europe/Istanbul", lat: 41.006381, lng: 28.9758715, school: 1 },
  "kuala-lumpur": { name: "كوالالمبور", city: "Kuala Lumpur", country: "Malaysia", method: 17, tz: "Asia/Kuala_Lumpur", lat: 3.1516964, lng: 101.6942371 },
  rabat: { name: "الرباط", city: "Rabat", country: "Morocco", method: 21, tz: "Africa/Casablanca", lat: 34.0218454, lng: -6.8408929 },
  oran: { name: "وهران", city: "Oran", country: "Algeria", method: 19, tz: "Africa/Algiers", lat: 35.7044415, lng: -0.6502981 },
  khartoum: { name: "الخرطوم", city: "Khartoum", country: "Sudan", method: 5, tz: "Africa/Khartoum", lat: 15.5635972, lng: 32.5349123 },
  gaza: { name: "غزة", city: "Gaza", country: "Palestine", method: 5, tz: "Asia/Gaza", lat: 31.5220547, lng: 34.451318 },
  tanta: { name: "طنطا", city: "Tanta", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 30.7833666, lng: 30.9982536 },
};
const PRAYERS = [
  { k: "Fajr", n: "الفجر" }, { k: "Dhuhr", n: "الظهر" }, { k: "Asr", n: "العصر" }, { k: "Maghrib", n: "المغرب" }, { k: "Isha", n: "العشاء" },
];
const AR = "٠١٢٣٤٥٦٧٨٩";
const ard = (value: number | string) => String(value).replace(/\d/g, d => AR[Number(d)]);
const PRAYER_EN: Record<string, string> = { Fajr: "Fajr", Dhuhr: "Dhuhr", Asr: "Asr", Maghrib: "Maghrib", Isha: "Isha" };
// Reminder texts in the language the person saved their settings in (preferences.lang).
function copy(lang: string, kind: string, o: any = {}) {
  const en = lang === "en";
  if (kind === "prayer") { const p = PRAYER_EN[o.k] || o.k; return en
    ? { title: `Sakina · ${p} prayer`, body: o.lead ? `${o.lead} minutes left until ${p} in ${o.cityEn}.` : `It's time for ${p} prayer in ${o.cityEn}.`, url: "/en/prayer-times/" }
    : { title: `سكينة قرآن · صلاة ${o.n}`, body: o.lead ? `متبقي ${ard(o.lead)} دقائق على صلاة ${o.n} في ${o.city}.` : `حان الآن وقت صلاة ${o.n} في ${o.city}.`, url: "/#prayer" }; }
  if (kind === "morning") return en
    ? { title: "Sakina · Morning adhkar", body: "It's time for the morning adhkar. Start your day remembering Allah.", url: "/en/adhkar/morning/" }
    : { title: "سكينة قرآن · أذكار الصباح", body: "حان وقت أذكار الصباح. ابدأ يومك بذكر الله.", url: "/?period=morning#adhkar" };
  if (kind === "evening") return en
    ? { title: "Sakina · Evening adhkar", body: "It's time for the evening adhkar. Open Sakina and finish your adhkar.", url: "/en/adhkar/evening/" }
    : { title: "سكينة قرآن · أذكار المساء", body: "حان وقت أذكار المساء. افتح سكينة وأكمل أذكارك.", url: "/?period=evening#adhkar" };
  if (kind === "wird") return en
    ? { title: "Sakina · Your daily wird", body: "It's time for today's Quran wird. Open your weekly plan and read today's portion.", url: "/en/weekly-wird/" }
    : { title: "سكينة قرآن · وردك اليومي", body: "حان وقت وردك اليومي من القرآن. افتح خطتك الأسبوعية واقرأ ورد اليوم.", url: "/weekly-wird/" };
  if (kind === "kahf") return en
    ? { title: "Sakina · Surah Al-Kahf", body: "Jumu'ah Mubarak. Open Surah Al-Kahf to read it or listen to it.", url: "/en/surahs/al-kahf/" }
    : { title: "سكينة قرآن · سورة الكهف", body: "جمعة مباركة. افتح سورة الكهف واقرأها أو استمع لها.", url: "/surahs/al-kahf/" };
  return en
    ? { title: "Sakina · Surah Al-Kahf reminder", body: "There is still time to read Surah Al-Kahf before Maghrib.", url: "/en/surahs/al-kahf/" }
    : { title: "سكينة قرآن · تذكير بسورة الكهف", body: "ما زال هناك وقت لقراءة سورة الكهف قبل المغرب.", url: "/surahs/al-kahf/" };
}
const cleanTime = (value: unknown) => { const m = String(value || "").match(/(\d{1,2}):(\d{2})/); return m ? `${String(m[1]).padStart(2, "0")}:${m[2]}` : null; };

function zoneParts(date: Date, timeZone: string) {
  const out: Record<string, number> = {};
  new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date).forEach(p => { if (p.type !== "literal") out[p.type] = Number(p.value); });
  return out;
}
function dateKey(date: Date, timeZone: string) { const p = zoneParts(date, timeZone); return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`; }
function apiDate(day: string) { return day.split("-").reverse().join("-"); }
function zonedEpoch(day: string, hhmm: string, timeZone: string) {
  const [y, mo, d] = day.split("-").map(Number); const [h, mi] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, 0); let guess = wall;
  for (let i = 0; i < 4; i++) { const p = zoneParts(new Date(guess), timeZone); const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0); const delta = wall - seen; guess += delta; if (Math.abs(delta) < 1000) break; }
  return guess;
}
/* «موقعي الحالي» preferences carry coordinates only because the person chose
   that option; validate ranges/method/timezone here and fall back to Dubai
   (the unknown-city fallback) rather than trusting stored values. */
const METHODS = [2, 3, 4, 5, 9, 10, 12, 13, 15, 16, 17, 18, 19, 21, 23];
function validTZ(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz) return false;
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return true; } catch { return false; }
}
function resolveCity(sub: any): City {
  const prefs = sub?.preferences || {};
  if (prefs.city === "geo") {
    const g = prefs.geo || {};
    const lat = Number(g.lat), lng = Number(g.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      const tz = validTZ(g.tz) ? g.tz : (validTZ(sub?.timezone) ? sub.timezone : "UTC");
      const method = METHODS.includes(Number(g.method)) ? Number(g.method)
        : (tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3);
      return { name: "موقعك الحالي", city: "your location", country: "", method, tz, lat, lng, school: 0 };
    }
    console.error("geo prefs invalid; falling back to dubai");
    return CITIES.dubai;
  }
  return CITIES[prefs.city] || CITIES.dubai;
}
async function timings(city: City, day: string, cache: Map<string, any>) {
  const key = `${city.lat},${city.lng}:${city.method}:${city.school || 0}:${day}`; if (cache.has(key)) return cache.get(key);
  /* Coordinates endpoint, not timingsByCity (placeholder meta coords, and
     name geocoding has returned a wrong time zone). school=1 is Hanafi Asr
     for London and Istanbul. */
  const url = `https://api.aladhan.com/v1/timings/${apiDate(day)}?latitude=${city.lat}&longitude=${city.lng}&method=${city.method}&school=${city.school || 0}`;
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!res.ok) throw new Error(`aladhan_${res.status}`);
  const json = await res.json(); const t = json?.data?.timings; if (!t) throw new Error("aladhan_data"); cache.set(key, t); return t;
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
function fastInfo(dayKey: string): any {
  const d = new Date(`${dayKey}T12:00:00Z`), p: Record<string, number> = {};
  FAST_HF.formatToParts(d).forEach(x => { if (x.type !== "literal") p[x.type] = +x.value; });
  const m = p.month, h = p.day, wd = d.getUTCDay();
  if (m === 9) return { ramadan: true, m, h, wd };
  if ((m === 10 && h === 1) || (m === 12 && h >= 10 && h <= 13) || (m === 8 && h >= 29)) return null;
  const r: string[] = [];
  if (m === 12 && h === 9) r.push("arafah");
  if (m === 1 && h === 9) r.push("tasua");
  if (m === 1 && h === 10) r.push("ashura");
  if (h >= 13 && h <= 15) r.push("white");
  if (wd === 1) r.push("mon");
  if (wd === 4) r.push("thu");
  return r.length ? { reasons: r, m, h, wd } : null;
}
function fastCopy(lang: string, info: any) {
  const en = lang === "en";
  const L: Record<string, string> = en ? { white: "one of the White Days", mon: "a Monday", thu: "a Thursday", arafah: "the Day of Arafah", tasua: "the 9th of Muharram", ashura: "the Day of Ashura" }
    : { white: "من الأيام البيض", mon: "يوم اثنين", thu: "يوم خميس", arafah: "يوم عرفة", tasua: "يوم تاسوعاء", ashura: "يوم عاشوراء" };
  const ard = (s: unknown) => String(s).replace(/\d/g, (c: string) => "٠١٢٣٤٥٦٧٨٩"[c]);
  const what = info.reasons.map((k: string) => L[k]).join(en ? " and " : "، و");
  return en
    ? { title: "Sakina · Fasting tomorrow", body: `Tomorrow, ${FAST_D_EN[info.wd]} ${info.h} ${FAST_M_EN[info.m - 1]}, is ${what}. A sunnah fast if you are able.`, url: "/en/adhkar/" }
    : { title: "سكينة قرآن · صيام بكرة", body: `بكرة ${FAST_D[info.wd]} ${ard(info.h)} ${FAST_M[info.m - 1]}: ${what}. صيامه سنة لمن استطاع.`, url: "/#adhkar" };
}
function suhoorCopy(lang: string) {
  return lang === "en"
    ? { title: "Sakina · Suhoor", body: "Fajr is in 40 minutes. «Take suhoor, for in suhoor there is blessing» (Bukhari 1923, Muslim 1095).", url: "/en/ramadan/" }
    : { title: "سكينة قرآن · السحور", body: "باقي ٤٠ دقيقة على الفجر. «تسحّروا فإن في السحور بركة» (البخاري ١٩٢٣ ومسلم ١٠٩٥).", url: "/ramadan/" };
}

function dueEvents(row: any, city: City, day: string, t: any, now: number) {
  const prefs = row.preferences || {}; const lang = prefs.lang === "en" ? "en" : "ar"; const events: any[] = []; const lead = [0,5,10,15].includes(Number(prefs.leadMinutes)) ? Number(prefs.leadMinutes) : 0;
  const lower = 0; const upper = 150000;
  for (const prayer of PRAYERS) {
    if (!prefs.prayers?.[prayer.k]) continue; const hm = cleanTime(t?.[prayer.k]); if (!hm) continue;
    const at = zonedEpoch(day, hm, city.tz) - lead * 60000; const delta = now - at;
    if (delta >= lower && delta < upper) events.push({ key: `prayer:${prayer.k}:${day}:${lead}`, ...copy(lang, "prayer", { k: prayer.k, n: prayer.n, lead, city: city.name, cityEn: city.city }), lang, tag: `sakina-prayer-${prayer.k}-${day}`, timestamp: at, rank: lead ? 2 : 1,
      prayer: { at: zonedEpoch(day, hm, city.tz), lead, n: lang === "en" ? (PRAYER_EN[prayer.k] || prayer.k) : prayer.n, city: lang === "en" ? city.city : city.name } });
  }
  const adhkar = prefs.adhkar || {};
  for (const [kind, fallback] of [["morning", "07:00"], ["evening", "18:00"]] as const) {
    if (!adhkar[kind]?.enabled) continue; const hm = /^\d{2}:\d{2}$/.test(adhkar[kind]?.time || "") ? adhkar[kind].time : fallback;
    const at = zonedEpoch(day, hm, city.tz); const delta = now - at;
    if (delta >= lower && delta < upper) events.push({ key: `adhkar:${kind}:${day}`, ...copy(lang, kind), lang, tag: `sakina-adhkar-${kind}-${day}`, timestamp: at });
  }
  // Daily wird at the user-chosen time (city timezone, like adhkar).
  if (prefs.wird?.enabled) {
    const hm = /^\d{2}:\d{2}$/.test(prefs.wird.time || "") ? prefs.wird.time : "08:00";
    const at = zonedEpoch(day, hm, city.tz); const delta = now - at;
    if (delta >= lower && delta < upper) events.push({ key: `wird:${day}`, ...copy(lang, "wird"), lang, tag: `sakina-wird-${day}`, timestamp: at });
  }
  // Friday: Surat Al-Kahf in the morning, and again when the person tapped "read later" (before Maghrib).
  if (new Date(`${day}T00:00:00Z`).getUTCDay() === 5) {
    const kahf = prefs.kahf || {}; const data = { kind: "kahf", day };
    const actions = lang === "en" ? [{ action: "open", title: "Open now" }, { action: "later", title: "Read later" }] : [{ action: "open", title: "افتحها الآن" }, { action: "later", title: "اقرأها بعدين" }];
    if (kahf.enabled !== false) {
      const hm = /^\d{2}:\d{2}$/.test(kahf.time || "") ? kahf.time : "09:00"; const at = zonedEpoch(day, hm, city.tz); const delta = now - at;
      if (delta >= lower && delta < upper) events.push({ key: `kahf:${day}`, ...copy(lang, "kahf"), lang, tag: `sakina-kahf-${day}`, timestamp: at, actions, data });
    }
    const laterAt = Number(prefs.kahfLaterAt); const maghrib = cleanTime(t?.Maghrib); const maghribAt = maghrib ? zonedEpoch(day, maghrib, city.tz) : 0;
    if (Number.isFinite(laterAt) && dateKey(new Date(laterAt), city.tz) === day && (!maghribAt || laterAt < maghribAt)) {
      const delta = now - laterAt;
      if (delta >= lower && delta < upper) events.push({ key: `kahf-later:${day}:${laterAt}`, ...copy(lang, "kahfLater"), lang, tag: `sakina-kahf-${day}`, timestamp: laterAt, actions: actions.slice(0, 1), data });
    }
  }
  // Fasting: the night before a sunnah fast; suhoor 40 minutes before Fajr in Ramadan.
  const fast = prefs.fast || {};
  if (fast.enabled) {
    const next = new Date(`${day}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
    const info = fastInfo(next.toISOString().slice(0, 10));
    const hm = /^\d{2}:\d{2}$/.test(fast.time || "") ? fast.time : "21:00";
    const at = zonedEpoch(day, hm, city.tz); const delta = now - at;
    if (info && !info.ramadan && delta >= lower && delta < upper) events.push({ key: `fast:${day}`, ...fastCopy(lang, info), lang, tag: `sakina-fast-${day}`, timestamp: at });
  }
  if (fast.suhoor) {
    const info = fastInfo(day); const fajr = cleanTime(t?.Fajr);
    if (info && info.ramadan && fajr) {
      const at = zonedEpoch(day, fajr, city.tz) - 40 * 60000; const delta = now - at;
      if (delta >= lower && delta < upper) events.push({ key: `suhoor:${day}`, ...suhoorCopy(lang), lang, tag: `sakina-suhoor-${day}`, timestamp: at });
    }
  }
  return events;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { "Content-Type": "application/json" } });
  const url = Deno.env.get("SUPABASE_URL"); const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return new Response(JSON.stringify({ error: "server_config" }), { status: 500, headers: { "Content-Type": "application/json" } });
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: cfg, error: cfgErr } = await db.from("push_server_config").select("vapid_public_key,vapid_private_key,vapid_subject,cron_secret").eq("id", "primary").maybeSingle();
  if (cfgErr || !cfg) return new Response(JSON.stringify({ error: "missing_config" }), { status: 503, headers: { "Content-Type": "application/json" } });
  const supplied = req.headers.get("x-cron-secret") || ""; if (!supplied || supplied !== cfg.cron_secret) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: { "Content-Type": "application/json" } });
  webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public_key, cfg.vapid_private_key);

  const { data: subs, error } = await db.from("push_subscriptions").select("id,endpoint,p256dh,auth,preferences,timezone,locale,failure_count").eq("enabled", true).limit(2000);
  if (error) return new Response(JSON.stringify({ error: "database_error" }), { status: 500, headers: { "Content-Type": "application/json" } });
  const now = Date.now(); const cache = new Map<string, any>(); let sent = 0, disabled = 0, failed = 0, due = 0;

  for (const sub of subs || []) {
    const city = resolveCity(sub); const day = dateKey(new Date(now), city.tz); let t: any;
    // A timings outage must not block wird/adhkar/Kahf, which need no API.
    try { t = await timings(city, day, cache); } catch (e) { console.error("timings", city.city, String(e)); t = null; }
    const events = dueEvents(sub, city, day, t, now); due += events.length;
    for (const event of events) {
      const { error: reserveErr } = await db.from("push_reminder_deliveries").insert({ subscription_id: sub.id, reminder_key: event.key, status: "reserved" });
      if (reserveErr) { if (reserveErr.code === "23505") continue; console.error("reserve", reserveErr.code, reserveErr.message); continue; }
      const payload = JSON.stringify({ title: event.title, body: event.body, url: event.url, tag: event.tag, lang: event.lang, timestamp: event.timestamp, rank: event.rank || (/^sakina-adhkar/.test(event.tag || "") ? 3 : /^sakina-(wird|kahf)/.test(event.tag || "") ? 4 : 5), prayer: event.prayer || undefined, icon: "/icon-192.png", badge: "/icon-192.png", ...(event.actions ? { actions: event.actions } : {}), ...(event.data ? { data: event.data } : {}) });
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 300, urgency: "normal" });
        await db.from("push_reminder_deliveries").update({ status: "sent", sent_at: new Date().toISOString(), error_text: null }).eq("subscription_id", sub.id).eq("reminder_key", event.key);
        await db.from("push_subscriptions").update({ failure_count: 0 }).eq("id", sub.id); sent++;
      } catch (e: any) {
        const status = Number(e?.statusCode || e?.status || 0); const message = String(e?.body || e?.message || e).slice(0, 500); failed++;
        if (status === 404 || status === 410) {
          await db.from("push_subscriptions").update({ enabled: false, failure_count: Number(sub.failure_count || 0) + 1 }).eq("id", sub.id);
          await db.from("push_reminder_deliveries").update({ status: "failed", error_text: `gone:${status}` }).eq("subscription_id", sub.id).eq("reminder_key", event.key); disabled++;
        } else {
          await db.from("push_reminder_deliveries").delete().eq("subscription_id", sub.id).eq("reminder_key", event.key);
          // Keep a record of the failure under its own key (the reminder can still be retried):
          // the push-subscribe health check reads the latest one.
          await db.from("push_reminder_deliveries").insert({ subscription_id: sub.id, reminder_key: `${event.key}:fail`, status: "failed", error_text: `${status} ${message}`.slice(0, 300) });
          await db.from("push_subscriptions").update({ failure_count: Number(sub.failure_count || 0) + 1 }).eq("id", sub.id);
          console.error("push send", status, message);
        }
      }
    }
  }
  await db.from("push_reminder_deliveries").delete().lt("created_at", new Date(Date.now() - 45 * 86400000).toISOString());
  return new Response(JSON.stringify({ ok: true, subscriptions: (subs || []).length, due, sent, failed, disabled }), { status: 200, headers: { "Content-Type": "application/json" } });
});