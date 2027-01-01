"use strict";
(() => {
  const status = document.getElementById("status");
  const times = document.getElementById("times");
  if (!status || !times) return;

  // Coordinates endpoint (not timingsByCity): name geocoding returned a
  // wrong timezone for Jerusalem in testing. City points: OpenStreetMap
  // Nominatim (ODbL). Methods: AlAdhan IDs; Levant/Gulf approximations are
  // flagged on their pages. Source data: scripts/data/prayer-cities.json
  const cfgs = {
    "cairo": { name: "القاهرة", lat: 30.0443879, lng: 31.2357257, method: 5, tz: "Africa/Cairo" },
    "alexandria": { name: "الإسكندرية", lat: 31.1991806, lng: 29.8951716, method: 5, tz: "Africa/Cairo" },
    "dubai": { name: "دبي", lat: 25.0742823, lng: 55.1885624, method: 16, tz: "Asia/Dubai" },
    "sharjah": { name: "الشارقة", lat: 25.3463, lng: 55.4209, method: 16, tz: "Asia/Dubai" },
    "abu-dhabi": { name: "أبوظبي", lat: 24.4538352, lng: 54.3774014, method: 16, tz: "Asia/Dubai" },
    "riyadh": { name: "الرياض", lat: 24.638916, lng: 46.7160104, method: 4, tz: "Asia/Riyadh" },
    "makkah": { name: "مكة المكرمة", lat: 21.420847, lng: 39.826869, method: 4, tz: "Asia/Riyadh" },
    "madinah": { name: "المدينة المنورة", lat: 24.471153, lng: 39.6111216, method: 4, tz: "Asia/Riyadh" },
    "jeddah": { name: "جدة", lat: 21.5504432, lng: 39.1742363, method: 4, tz: "Asia/Riyadh" },
    "doha": { name: "الدوحة", lat: 25.3108807, lng: 51.5081812, method: 10, tz: "Asia/Qatar" },
    "kuwait-city": { name: "مدينة الكويت", lat: 29.3796532, lng: 47.9734174, method: 9, tz: "Asia/Kuwait" },
    "amman": { name: "عمّان", lat: 31.9515694, lng: 35.9239625, method: 23, tz: "Asia/Amman" },
    "giza": { name: "الجيزة", lat: 29.9870753, lng: 31.2118063, method: 5, tz: "Africa/Cairo" },
    "mansoura": { name: "المنصورة", lat: 31.0407773, lng: 31.3581295, method: 5, tz: "Africa/Cairo" },
    "dammam": { name: "الدمام", lat: 26.4367824, lng: 50.1039991, method: 4, tz: "Asia/Riyadh" },
    "muscat": { name: "مسقط", lat: 23.6123628, lng: 58.5938134, method: 3, tz: "Asia/Muscat" },
    "manama": { name: "المنامة", lat: 26.2235041, lng: 50.5822436, method: 3, tz: "Asia/Bahrain" },
    "beirut": { name: "بيروت", lat: 33.8892265, lng: 35.5025585, method: 5, tz: "Asia/Beirut" },
    "damascus": { name: "دمشق", lat: 33.5130695, lng: 36.3095814, method: 5, tz: "Asia/Damascus" },
    "baghdad": { name: "بغداد", lat: 33.3061701, lng: 44.3872213, method: 5, tz: "Asia/Baghdad" },
    "jerusalem": { name: "القدس", lat: 31.7788472, lng: 35.2257856, method: 5, tz: "Asia/Jerusalem" },
    "casablanca": { name: "الدار البيضاء", lat: 33.5945144, lng: -7.6200284, method: 21, tz: "Africa/Casablanca" },
    "algiers": { name: "الجزائر", lat: 36.7729333, lng: 3.0588445, method: 19, tz: "Africa/Algiers" },
    "tunis": { name: "تونس", lat: 36.8002068, lng: 10.1857757, method: 18, tz: "Africa/Tunis" },
    "london": { name: "لندن", lat: 51.5074456, lng: -0.1277653, method: 15, tz: "Europe/London", school: 1 },
    "new-york": { name: "نيويورك", lat: 40.7127281, lng: -74.0060152, method: 2, tz: "America/New_York" },
    "toronto": { name: "تورونتو", lat: 43.6534817, lng: -79.3839347, method: 2, tz: "America/Toronto" },
    "paris": { name: "باريس", lat: 48.8534951, lng: 2.3483915, method: 12, tz: "Europe/Paris" },
    "istanbul": { name: "إسطنبول", lat: 41.006381, lng: 28.9758715, method: 13, tz: "Europe/Istanbul", school: 1 },
    "kuala-lumpur": { name: "كوالالمبور", lat: 3.1516964, lng: 101.6942371, method: 17, tz: "Asia/Kuala_Lumpur" },
    "rabat": { name: "الرباط", lat: 34.0218454, lng: -6.8408929, method: 21, tz: "Africa/Casablanca" },
    "oran": { name: "وهران", lat: 35.7044415, lng: -0.6502981, method: 19, tz: "Africa/Algiers" },
    "khartoum": { name: "الخرطوم", lat: 15.5635972, lng: 32.5349123, method: 5, tz: "Africa/Khartoum" },
    "gaza": { name: "غزة", lat: 31.5220547, lng: 34.451318, method: 5, tz: "Asia/Gaza" },
    "tanta": { name: "طنطا", lat: 30.7833666, lng: 30.9982536, method: 5, tz: "Africa/Cairo" },
    "al-ain": { name: "العين", lat: 24.2248697, lng: 55.7452211, method: 16, tz: "Asia/Dubai" },
  };

  const parts = location.pathname.split("/").filter(Boolean);
  const key = parts[parts.indexOf("prayer-times") + 1] || "";
  // English pages (/en/prayer-times/...) reuse this script with English labels.
  const EN = document.documentElement.lang === "en";
  const cfg = cfgs[key];
  if (!cfg) return;

  const AR = "٠١٢٣٤٥٦٧٨٩";
  const ard = s => EN ? String(s) : String(s).replace(/\d/g, d => AR[d]);
  const prayers = [
    ["Fajr", "الفجر"], ["Dhuhr", "الظهر"], ["Asr", "العصر"],
    ["Maghrib", "المغرب"], ["Isha", "العشاء"]
  ].map(([k, n]) => [k, EN ? k : n]);
  // Dec 25: on Friday in the city's own time zone, the noon prayer is Jumu'ah (as on the home page).
  // Dec 30: worked out again on every load, so Thursday→Friday at midnight renames it without a reload.
  const syncNoonName = () => {
    let fri = false;
    try { fri = new Intl.DateTimeFormat("en-US", { timeZone: cfg.tz, weekday: "short" }).format(new Date()) === "Fri"; } catch (e) {}
    prayers[1][1] = fri ? (EN ? "Jumu'ah" : "الجمعة") : (EN ? "Dhuhr" : "الظهر");
  };
  syncNoonName();
  const methodNameEn = { 16: "Dubai", 5: "Egyptian General Authority of Survey", 4: "Umm al-Qura", 10: "Qatar", 9: "Kuwait", 23: "Jordan Ministry of Awqaf", 3: "Muslim World League", 21: "Morocco", 19: "Algeria", 18: "Tunisia", 15: "Moonsighting Committee Worldwide", 2: "Islamic Society of North America (ISNA)", 12: "Union Organization Islamic de France", 13: "Diyanet, Turkey", 17: "JAKIM, Malaysia" };
  const methodName = { 16: "دبي", 5: "الهيئة المصرية العامة للمساحة", 4: "أم القرى", 10: "قطر", 9: "الكويت", 23: "وزارة الأوقاف الأردنية", 3: "رابطة العالم الإسلامي", 21: "المغرب", 19: "الجزائر", 18: "تونس", 15: "لجنة رؤية الهلال العالمية", 2: "ISNA", 12: "فرنسا", 13: "ديانت تركيا", 17: "JAKIM ماليزيا" };

  const cityDate = () => {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, day: "2-digit", month: "2-digit", year: "numeric" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return `${p.day}-${p.month}-${p.year}`;
  };
  /* 12 or 24 hours: one choice for the whole site, made here or on the prayer tab */
  const clock24 = () => { try { return localStorage.getItem("sakina:clock24") === "true"; } catch (e) { return false; } };
  const to12 = value => {
    const clean = String(value || "").replace(/\s*\(.+\)\s*$/, "").trim();
    const [hh, mm] = clean.split(":").map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return clean;
    if (clock24()) return `${ard(hh)}:${ard(String(mm).padStart(2, "0"))}`;
    const period = EN ? (hh >= 12 ? "PM" : "AM") : (hh >= 12 ? "م" : "ص");
    const h = ((hh + 11) % 12) + 1;
    return `${ard(h)}:${ard(String(mm).padStart(2, "0"))} ${period}`;
  };

  const GREG_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const GREG_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const method = () => (EN ? methodNameEn : methodName)[cfg.method];
  const cityName = EN ? (status.dataset.city || cfg.name) : cfg.name;
  let timings = null, nextTimer = 0, loadedDate = "", loading = false, summaryFor = "";
  let tomorrowFajr = null, tomorrowFor = "", tomorrowTryAt = 0;
  const nextDayStr = s => { const [d, m, y] = s.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + 1));
    return `${String(t.getUTCDate()).padStart(2, "0")}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${t.getUTCFullYear()}`; };
  /* HIG Wave 1: last-known times, date-labelled, so a failed refresh shows
     real times with their date + retry instead of silent dashes. */
  const cacheKey = "sakina:prayer-last:" + key;
  const saveLast = (date, t) => { try { localStorage.setItem(cacheKey, JSON.stringify({ date, timings: t })); } catch (e) {} };
  const readLast = () => { try { const v = JSON.parse(localStorage.getItem(cacheKey) || "null");
    return v && v.date && v.timings && prayers.every(([k]) => v.timings[k]) ? v : null; } catch (e) { return null; } };
  const timingsUrl = date => `https://api.aladhan.com/v1/timings/${date}?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}&school=${cfg.school || 0}`;
  /* After Isha the next prayer is tomorrow's Fajr, which drifts a minute a
     day from today's: fetch it once (retry at most every 5 minutes on
     failure, when today's Fajr stands in as the estimate). */
  function fetchTomorrowFajr() {
    if (!loadedDate || (tomorrowFor === loadedDate && (tomorrowFajr || Date.now() - tomorrowTryAt < 300000))) return;
    tomorrowFor = loadedDate; tomorrowTryAt = Date.now();
    const forDate = loadedDate;
    fetch(timingsUrl(nextDayStr(forDate)), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (j && j.data && j.data.timings && forDate === loadedDate) { tomorrowFajr = j.data.timings.Fajr; markNext(); } })
      .catch(() => {});
  }
  const minsOf = v => { const [hh, mm] = String(v || "").replace(/\s*\(.+\)\s*$/, "").split(":").map(Number); return hh * 60 + mm; };
  const nowMinsInCity = () => {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return (+p.hour) * 60 + (+p.minute) + (+p.second) / 60;
  };
  /* Next prayer glows with a countdown; earlier ones fade (same look as the
     app's prayer view). Countdowns ceil to whole minutes, so "0 min" never
     shows before the adhan; during the prayer minute itself the state is
     "حان الآن / now". At city midnight the page reloads the new day. */
  function markNext() {
    clearTimeout(nextTimer);
    if (!timings) return;
    if (loadedDate && loadedDate !== cityDate()) { load(); return; }
    const now = nowMinsInCity();
    const current = prayers.find(([k]) => { const d = now - minsOf(timings[k]); return d >= 0 && d < 1; });
    const upcoming = current || prayers.find(([k]) => minsOf(timings[k]) > now);
    const afterIsha = !upcoming;
    if (afterIsha) fetchTomorrowFajr();
    const nk = upcoming ? upcoming[0] : "Fajr";
    const target = afterIsha && tomorrowFajr ? tomorrowFajr : timings[nk];
    let diff = Math.ceil(minsOf(target) - now); if (diff < 0) diff += 1440;
    const hh = Math.floor(diff / 60), mm = diff % 60;
    /* design review finding 32: the same words as home («ساعتين و١٣ دقيقة», «٧ ساعات») */
    const arLeft = (h, m) => { const H = h === 1 ? "ساعة" : h === 2 ? "ساعتين" : h <= 10 ? ard(h) + " ساعات" : ard(h) + " ساعة";
      const M = m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : m <= 10 ? ard(m) + " دقايق" : ard(m) + " دقيقة";
      return h && m ? H + " و" + M : h ? H : M; };
    const leftShort = current ? (EN ? "now" : "حان الآن")
      : EN ? "in " + (hh ? hh + " h " : "") + mm + " min"
      : "بعد " + (hh ? ard(hh) + " س و" : "") + ard(mm) + " د";
    const leftLong = current ? (EN ? "now" : "حان الآن")
      : (afterIsha ? (EN ? "tomorrow · " : "غدًا · ") : "") + (EN ? leftShort
      : "بعد " + arLeft(hh, mm));
    times.querySelectorAll(".time").forEach(el => {
      const k = el.dataset.p, isNext = k === nk;
      el.classList.toggle("next", isNext);
      el.classList.toggle("past", !isNext && (afterIsha || minsOf(timings[k]) <= now));
      const left = el.querySelector(".left");
      if (left) left.textContent = isNext ? leftShort : "";
    });
    const heroEl = document.querySelector(".prayer-hero");
    if (heroEl) {
      const nName = (prayers.find(([k]) => k === nk) || [])[1] || nk;
      heroEl.hidden = false;
      heroEl.querySelector(".ph-name").textContent = nName;
      heroEl.querySelector(".ph-time").textContent = to12(target);
      heroEl.querySelector(".ph-left").textContent = leftLong;
    }
    nextTimer = setTimeout(markNext, current || diff <= 2 ? 10000 : 30000);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (!timings || (loadedDate && loadedDate !== cityDate())) load(); else markNext();
  });

  // Arabic pages ship today's times in the HTML (scripts/prayer_render.py, refreshed daily).
  // When they are for today's date in the city, use them as they are: no request, no flash.
  const summary = document.getElementById("prayerSummary");

  /* Next-prayer countdown hero + qibla/share tools, injected around the
     times grid so prerendered and live pages get them alike. Qibla bearing
     is the great-circle initial bearing from the city point to the Kaaba;
     the compass button rotates the needle with the device heading where
     the browser provides one (iOS asks permission first). */
  const KAABA = [21.4225, 39.8262];
  const qibla = (() => {
    const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
    const f1 = rad(cfg.lat), f2 = rad(KAABA[0]), dl = rad(KAABA[1] - cfg.lng);
    const b = (deg(Math.atan2(Math.sin(dl) * Math.cos(f2),
      Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl))) + 360) % 360;
    const h = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
    return { bearing: Math.round(b), km: Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))) };
  })();
  const hero = document.createElement("div");
  hero.className = "prayer-hero"; hero.hidden = true;
  hero.innerHTML = '<span class="ph-label">' + (EN ? "Next prayer" : "الصلاة التالية") + '</span>' +
    '<span class="ph-name"></span><span class="ph-time"></span><span class="ph-left" aria-live="off"></span>';
  times.before(hero);
  const tools = document.createElement("div");
  tools.className = "prayer-tools";
  tools.innerHTML =
    '<svg class="pt-dial" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="var(--rule)" stroke-width="2"/>' +
    '<g class="pt-needle"><path d="M24 7 L28 24 L24 20 L20 24 Z" fill="var(--gold)"/></g>' +
    '<circle cx="24" cy="24" r="2.4" fill="var(--gold)"/></svg>' +
    '<span class="pt-info">' + (EN
      ? "Qibla from " + cityName + ": " + qibla.bearing + "° from north · " + qibla.km.toLocaleString("en") + " km to the Kaaba"
      : "اتجاه القبلة من " + cfg.name + ": " + ard(qibla.bearing) + "° من الشمال · " + ard(qibla.km >= 10000 ? qibla.km.toLocaleString("en").replace(/,/g, "٬") : String(qibla.km)) + " كم إلى الكعبة") + "</span>" +
    '<button type="button" class="pt-btn" id="qiblaCompass">' + (EN ? "Use compass" : "استخدم البوصلة") + "</button>" +
    '<button type="button" class="pt-btn" id="shareTimes">' + (EN ? "Share times" : "مشاركة المواقيت") + "</button>" +
    '<button type="button" class="pt-btn" id="clockKind"></button>' +
    '<span class="pt-info" id="ptNote" aria-live="polite"></span>';
  times.after(tools);
  const needle = tools.querySelector(".pt-needle");
  needle.style.transform = "rotate(" + qibla.bearing + "deg)";
  let heading = null;
  const paintNeedle = () => {
    needle.style.transform = "rotate(" + (qibla.bearing - (heading || 0)) + "deg)";
  };
  /* Dec 29 audit: only a true-north heading (iOS webkitCompassHeading, or an
     absolute orientation event) may move the needle and say "you are facing
     the qibla"; a relative reading points anywhere. The button is kept before
     the permission await (currentTarget is null after it, which showed
     "not available" on iPhone after allowing), the screen rotation is taken
     into account, and a second tap turns the compass off instead of adding
     listeners. */
  let compassOn = false, onOrient = null, relTimer = 0;
  const compassBtn = tools.querySelector("#qiblaCompass");
  const btnIdle = compassBtn.textContent;
  const stopCompass = () => {
    if (onOrient) {
      window.removeEventListener("deviceorientationabsolute", onOrient, true);
      window.removeEventListener("deviceorientation", onOrient, true);
    }
    clearTimeout(relTimer);
    onOrient = null; compassOn = false; heading = null;
    compassBtn.textContent = btnIdle;
    paintNeedle();
  };
  compassBtn.addEventListener("click", async () => {
    const note = tools.querySelector("#ptNote");
    const btn = compassBtn;
    if (compassOn) { stopCompass(); note.textContent = ""; return; }
    const begin = () => {
      let aligned = false, sx = null, sy = null, trusted = false;
      compassOn = true;
      onOrient = ev => {
        let h = null;
        if (ev.webkitCompassHeading != null && Number.isFinite(ev.webkitCompassHeading)) h = ev.webkitCompassHeading;
        else if ((ev.type === "deviceorientationabsolute" || ev.absolute === true) && ev.alpha != null) h = 360 - ev.alpha;
        if (h == null || !Number.isFinite(h)) return;
        trusted = true;
        const turn = (screen.orientation && typeof screen.orientation.angle === "number") ? screen.orientation.angle
          : (typeof window.orientation === "number" ? window.orientation : 0);
        h = (h + turn + 360) % 360;
        /* Circular EMA: raw sensor heading jittered the needle every event. */
        const rad = h * Math.PI / 180, a = 0.15;
        sx = sx == null ? Math.sin(rad) : sx + a * (Math.sin(rad) - sx);
        sy = sy == null ? Math.cos(rad) : sy + a * (Math.cos(rad) - sy);
        heading = (Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360;
        paintNeedle();
        const off = Math.abs(((qibla.bearing - heading + 540) % 360) - 180);
        const nowAligned = off <= 5;
        if (nowAligned !== aligned) {
          aligned = nowAligned;
          note.textContent = aligned ? (EN ? "You are facing the qibla" : "أنت تواجه القبلة الآن") : "";
          if (aligned && navigator.vibrate) { try { navigator.vibrate(30); } catch (err) {} }
        }
      };
      window.addEventListener("deviceorientationabsolute", onOrient, true);
      window.addEventListener("deviceorientation", onOrient, true);
      btn.textContent = EN ? "Compass on — turn until the needle points up (tap to stop)" : "البوصلة تعمل — أدر الهاتف حتى يشير السهم لأعلى (اضغط للإيقاف)";
      relTimer = setTimeout(() => {
        if (!trusted && compassOn) {
          stopCompass();
          note.textContent = EN ? "This browser gives no true-north reading; use the bearing above." : "هذا المتصفح لا يعطي اتجاه الشمال الحقيقي؛ استخدم الدرجة أعلاه.";
        }
      }, 2500);
    };
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      let s = "denied";
      try { s = await DeviceOrientationEvent.requestPermission(); }
      catch (err) { note.textContent = EN ? "Compass is not available here." : "البوصلة غير متاحة هنا."; return; }
      if (s === "granted") begin();
      else note.textContent = EN ? "Compass permission was not granted." : "لم يُسمح باستخدام البوصلة.";
    } else if ("DeviceOrientationEvent" in window) begin();
    else note.textContent = EN ? "This device has no compass; use the bearing above." : "لا بوصلة في هذا الجهاز؛ استخدم الدرجة أعلاه.";
    if (window.sakinaTrack) window.sakinaTrack("qibla_compass", { page_path: location.pathname });
  });
  /* Share only today's times (audit 182): the summary goes out only when it was written for the
     city's date today and nothing is loading; otherwise the share carries the city page alone, so
     yesterday's times hidden after a failed refresh can never be sent. Each outcome has its own
     event, and a cancelled share is not counted as a share (audit 183). */
  tools.querySelector("#shareTimes").addEventListener("click", async () => {
    const fresh = summary && summary.textContent && !summary.hidden && summaryFor === cityDate() && !loading;
    const text = fresh ? summary.textContent : (EN ? "Prayer times in " + cityName : "مواقيت الصلاة في " + cfg.name);
    const url = location.href.split("?")[0], ev = n => window.sakinaTrack && window.sakinaTrack(n, { page_path: location.pathname, content: "prayer_times", with_times: !!fresh });
    ev("share_opened");
    try {
      if (navigator.share) { await navigator.share({ title: document.title, text, url }); ev("share_resolved"); }
      else {
        await navigator.clipboard.writeText(text + "\n" + url);
        tools.querySelector("#ptNote").textContent = EN ? "Copied" : "تم النسخ";
        ev("link_copied");
      }
    } catch (err) { ev(err && err.name === "AbortError" ? "share_cancelled" : "share_failed"); }
  });

  function paintClock() {
    times.querySelectorAll(".time[data-p]").forEach(el => { const v = el.dataset.t || (timings && timings[el.dataset.p]), s = el.querySelector("span"); if (v && s) s.textContent = to12(v); });
  }

  function usePrerendered() {
    syncNoonName();
    const cards = [...times.querySelectorAll(".time[data-t]")]
      .filter(el => prayers.some(([k]) => k === el.dataset.p));
    if (times.dataset.date !== cityDate() || cards.length !== prayers.length) return false;
    timings = {};
    cards.forEach(el => {
      timings[el.dataset.p] = el.dataset.t;
      // Prerendered labels are fixed at build time; on Friday the noon card reads الجمعة.
      const lab = el.querySelector("b"), nm = (prayers.find(([k]) => k === el.dataset.p) || [])[1];
      if (lab && nm && lab.textContent !== nm) lab.textContent = nm;
    });
    if (clock24()) paintClock();
    loadedDate = times.dataset.date; tomorrowFajr = null; tomorrowFor = ""; saveLast(loadedDate, timings);
    summaryFor = loadedDate;  // the prerendered summary was written for this same date
    markNext();
    return true;
  }

  async function load() {
    if (loading) return;
    loading = true;
    syncNoonName();
    const shareBtn = tools.querySelector("#shareTimes"); if (shareBtn) shareBtn.disabled = true;
    const forDate = cityDate();
    status.textContent = EN ? "Loading prayer times…" : "جارٍ تحميل المواقيت…";
    times.innerHTML = "";
    try {
      const url = timingsUrl(forDate);
      const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      if (!j || !j.data || !j.data.timings) throw new Error("invalid-response");
      const d = j.data;
      const h = d.date && d.date.hijri;
      const g = d.date && d.date.gregorian;
      const dateBits = [];
      if (EN) {
        if (g) dateBits.push(`${g.day} ${GREG_EN[(+(g.month && g.month.number) || 0) - 1] || ""} ${g.year}`.replace(/\s+/g, " "));
        if (h) dateBits.push(`${h.day} ${h.month && h.month.en ? h.month.en : ""} ${h.year} AH (Umm al-Qura calendar)`.replace(/\s+/g, " "));
        status.textContent = dateBits.join(" · ") || `Today's prayer times in ${cityName}`;
      } else {
        if (h) dateBits.push(`${ard(h.day)} ${h.month && h.month.ar ? h.month.ar : ""} ${ard(h.year)} هـ (تقويم أم القرى)`);
        if (g) dateBits.push(`${ard(g.day)} ${GREG_AR[(+(g.month && g.month.number) || 0) - 1] || ""} ${ard(g.year)} م`.replace(/\s+/g, " "));
        status.textContent = dateBits.join("، الموافق ") || `مواقيت اليوم في ${cfg.name}`;
      }
      const sunrise = d.timings.Sunrise
        ? `<div class="time minor" data-p="Sunrise"><b>${EN ? "Sunrise" : "الشروق"}</b><span>${to12(d.timings.Sunrise)}</span><small class="left" aria-live="off"></small></div>` : "";
      times.innerHTML = prayers.map(([k, n], i) =>
        `<div class="time" data-p="${k}"><b>${n}</b><span>${to12(d.timings[k])}</span><small class="left" aria-live="off"></small></div>` + (i === 0 ? sunrise : "")).join("");
      timings = d.timings; saveLast(forDate, timings);
      loadedDate = forDate; tomorrowFajr = null; tomorrowFor = "";
      markNext();
      if (summary) { summary.hidden = false; summaryFor = forDate; }
      if (summary) summary.textContent = EN
        ? `Prayer times in ${cityName} today${g ? `, ${g.day} ${GREG_EN[(+(g.month && g.month.number) || 0) - 1] || ""} ${g.year}` : ""}: `
          + prayers.map(([k, n]) => `${n} ${to12(d.timings[k])}`).join(", ") + "."
        : `مواقيت الصلاة في ${cfg.name} اليوم${g ? `، ${ard(g.day)} ${GREG_AR[(+(g.month && g.month.number) || 0) - 1] || ""} ${ard(g.year)} م` : ""}: `
          + prayers.map(([k, n]) => `${n} ${to12(d.timings[k])}`).join("، و") + `، بطريقة حساب ${methodName[cfg.method]}.`;
      const note = document.querySelector(".seo-content .box .muted:last-child");
      if (note && EN && /calculated|method/i.test(note.textContent)) note.textContent = `Calculation method: ${method()}${cfg.school === 1 ? ", with Asr calculated by the Hanafi school" : ""}. Hijri dates use the Umm al-Qura calendar. Times may differ by a minute or two from the official calendar or your local mosque's adhan.`;
      else if (note && /تُحسب|تحسب|طريقة/.test(note.textContent)) note.textContent = `طريقة الحساب: ${methodName[cfg.method]}${cfg.school === 1 ? "، وتُحسب صلاة العصر بالمذهب الحنفي" : ""}. التاريخ الهجري بتقويم أم القرى. قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي أو أذان المسجد القريب.`;
    } catch (e) {
      timings = null; hero.hidden = true;
      if (summary) { summary.hidden = true; summary.textContent = ""; summaryFor = ""; }  // yesterday's line would be wrong now
      status.textContent = EN ? "Couldn't load the prayer times right now." : "تعذّر تحميل المواقيت الآن.";
      const last = readLast();
      const lastHtml = last ? '<p class="muted">' + (EN ? "Last saved times (" + last.date + "): " : "آخر مواقيت محفوظة (" + ard(last.date) + "): ")
        + prayers.map(([k, n]) => n + " " + to12(last.timings[k])).join(EN ? ", " : "، ") + "</p>" : "";
      times.innerHTML = '<div class="empty">' + lastHtml + (EN ? 'Check your connection, then <button class="link-btn" id="prayerRetry" type="button">try again</button></div>'
        : 'تحقق من الاتصال ثم <button class="link-btn" id="prayerRetry" type="button">أعد المحاولة</button></div>');
      const b = document.getElementById("prayerRetry");
      if (b) b.onclick = load;
    } finally {
      loading = false;
      const shareBtn = tools.querySelector("#shareTimes"); if (shareBtn) shareBtn.disabled = false;
    }
  }

  // Monthly shell: static <details> in the page, filled lazily on first open
  // from the AlAdhan calendar endpoint (coordinates), never a stale table.
  const monthlyBox = document.getElementById("monthlyTimes");
  const monthlyDetails = monthlyBox && monthlyBox.closest("details");
  // Already in the HTML for this month (data-month is MM-YYYY in the city's time zone).
  /* the table remembers which month it shows (MM-YYYY), so a page left open into a new month
     loads the new month when the section is opened or the page comes back (audit 184) */
  let monthlyFor = monthlyBox && monthlyBox.dataset.month === cityDate().slice(3) && !clock24() ? monthlyBox.dataset.month : "";
  async function loadMonthly() {
    const want = cityDate().slice(3);
    if (!monthlyBox || monthlyFor === want) return;
    monthlyFor = want;
    try {
      const [, mm, yy] = cityDate().split("-");
      const url = `https://api.aladhan.com/v1/calendar/${yy}/${+mm}?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}&school=${cfg.school || 0}`;
      const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      const days = (j && j.data) || [];
      if (!days.length) throw new Error("empty");
      const hasSunrise = days.some(d => d.timings && d.timings.Sunrise);
      const cols = hasSunrise ? [prayers[0], ["Sunrise", EN ? "Sunrise" : "الشروق"], ...prayers.slice(1)] : prayers;
      const head = (EN ? "<tr><th>Day</th><th>Hijri (Umm al-Qura)</th>" : "<tr><th>اليوم</th><th>هجري (أم القرى)</th>") + cols.map(([, n]) => `<th>${n}</th>`).join("") + "</tr>";
      const rows = days.map(d => {
        const g = d.date && d.date.gregorian, h = d.date && d.date.hijri;
        const cells = cols.map(([k]) => `<td>${d.timings[k] ? to12(d.timings[k]) : "—"}</td>`).join("");
        return `<tr><td>${ard(g ? g.day : "")}</td><td>${ard(h ? h.day : "")} ${h && h.month ? (EN ? h.month.en : h.month.ar) : ""}</td>${cells}</tr>`;
      }).join("");
      monthlyBox.innerHTML = `<div class="monthly-wrap"><table class="monthly"><thead>${head}</thead><tbody>${rows}</tbody></table></div><p class="muted">${EN ? `Calculation method: ${method()}${cfg.school === 1 ? ", with Asr calculated by the Hanafi school" : ""}. Hijri dates use the Umm al-Qura calendar. Times may differ by a minute or two from the official local calendar.` : `طريقة الحساب: ${methodName[cfg.method]}${cfg.school === 1 ? "، وتُحسب صلاة العصر بالمذهب الحنفي" : ""}. التاريخ الهجري بتقويم أم القرى. قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي المحلي.`}</p>`;
    } catch (e) {
      monthlyFor = "";
      monthlyBox.innerHTML = EN ? '<p class="muted">Couldn\'t load this month\'s table right now. <button class="link-btn" id="monthlyRetry" type="button">Try again</button></p>'
        : '<p class="muted">تعذّر تحميل جدول الشهر الآن. <button class="link-btn" id="monthlyRetry" type="button">أعد المحاولة</button></p>';
      const mb = document.getElementById("monthlyRetry");
      if (mb) mb.onclick = loadMonthly;
    }
  }
  if (monthlyDetails) monthlyDetails.addEventListener("toggle", () => { if (monthlyDetails.open) loadMonthly(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && monthlyDetails && monthlyDetails.open) loadMonthly(); });

  const clockBtn = tools.querySelector("#clockKind"), clockName = () => { clockBtn.textContent = clock24() ? (EN ? "12-hour clock" : "نظام ١٢ ساعة") : (EN ? "24-hour clock" : "نظام ٢٤ ساعة"); };
  clockBtn.onclick = () => {
    try { localStorage.setItem("sakina:clock24", String(!clock24())); } catch (e) {}
    clockName(); paintClock(); if (timings) markNext();
    monthlyFor = ""; if (monthlyDetails && monthlyDetails.open) loadMonthly();
  };
  clockName();
  if (!usePrerendered()) load();
})();