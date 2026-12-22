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
    "sharjah": { name: "الشارقة", lat: 25.2691848, lng: 55.6934811, method: 16, tz: "Asia/Dubai" },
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
    "muscat": { name: "مسقط", lat: 23.6123628, lng: 58.5938134, method: 8, tz: "Asia/Muscat" },
    "manama": { name: "المنامة", lat: 26.2235041, lng: 50.5822436, method: 8, tz: "Asia/Bahrain" },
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
  const methodNameEn = { 16: "Dubai", 5: "Egyptian General Authority of Survey", 4: "Umm al-Qura", 10: "Qatar", 9: "Kuwait", 23: "Jordan Ministry of Awqaf", 8: "Gulf Region", 21: "Morocco", 19: "Algeria", 18: "Tunisia", 15: "Moonsighting Committee Worldwide", 2: "Islamic Society of North America (ISNA)", 12: "Union Organization Islamic de France", 13: "Diyanet, Turkey", 17: "JAKIM, Malaysia" };
  const methodName = { 16: "دبي", 5: "الهيئة المصرية العامة للمساحة", 4: "أم القرى", 10: "قطر", 9: "الكويت", 23: "وزارة الأوقاف الأردنية", 8: "منطقة الخليج", 21: "المغرب", 19: "الجزائر", 18: "تونس", 15: "لجنة رؤية الهلال العالمية", 2: "ISNA", 12: "فرنسا", 13: "ديانت تركيا", 17: "JAKIM ماليزيا" };

  const cityDate = () => {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, day: "2-digit", month: "2-digit", year: "numeric" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return `${p.day}-${p.month}-${p.year}`;
  };
  const to12 = value => {
    const clean = String(value || "").replace(/\s*\(.+\)\s*$/, "").trim();
    const [hh, mm] = clean.split(":").map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return clean;
    const period = EN ? (hh >= 12 ? "PM" : "AM") : (hh >= 12 ? "م" : "ص");
    const h = ((hh + 11) % 12) + 1;
    return `${ard(h)}:${ard(String(mm).padStart(2, "0"))} ${period}`;
  };

  const GREG_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const GREG_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const method = () => (EN ? methodNameEn : methodName)[cfg.method];
  const cityName = EN ? (status.dataset.city || cfg.name) : cfg.name;
  let timings = null, nextTimer = 0;
  const minsOf = v => { const [hh, mm] = String(v || "").replace(/\s*\(.+\)\s*$/, "").split(":").map(Number); return hh * 60 + mm; };
  const nowMinsInCity = () => {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
    return (+p.hour) * 60 + (+p.minute) + (+p.second) / 60;
  };
  /* Next prayer glows with a countdown; earlier ones fade (same look as the app's prayer view). */
  function markNext() {
    clearTimeout(nextTimer);
    if (!timings) return;
    const now = nowMinsInCity();
    const next = prayers.find(([k]) => minsOf(timings[k]) > now);
    times.querySelectorAll(".time").forEach(el => {
      const k = el.dataset.p, isNext = next ? k === next[0] : k === "Fajr";
      el.classList.toggle("next", isNext);
      el.classList.toggle("past", !!next && minsOf(timings[k]) <= now);
      const left = el.querySelector(".left");
      if (!left) return;
      if (!isNext) { left.textContent = ""; return; }
      let diff = Math.round(minsOf(timings[k]) - now); if (diff < 0) diff += 1440;
      const hh = Math.floor(diff / 60), mm = diff % 60;
      left.textContent = EN ? "in " + (hh ? hh + " h " : "") + mm + " min" : "بعد " + (hh ? ard(hh) + " س و" : "") + ard(mm) + " د";
    });
    nextTimer = setTimeout(markNext, 30000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) markNext(); });

  // Arabic pages ship today's times in the HTML (scripts/prayer_render.py, refreshed daily).
  // When they are for today's date in the city, use them as they are: no request, no flash.
  const summary = document.getElementById("prayerSummary");
  function usePrerendered() {
    const cards = times.querySelectorAll(".time[data-t]");
    if (times.dataset.date !== cityDate() || cards.length !== prayers.length) return false;
    timings = {};
    cards.forEach(el => { timings[el.dataset.p] = el.dataset.t; });
    markNext();
    return true;
  }

  async function load() {
    status.textContent = EN ? "Loading prayer times…" : "جارٍ تحميل المواقيت…";
    times.innerHTML = "";
    try {
      const url = `https://api.aladhan.com/v1/timings/${cityDate()}?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}&school=${cfg.school || 0}`;
      const r = await fetch(url, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      if (!j || !j.data || !j.data.timings) throw new Error("invalid-response");
      const d = j.data;
      const h = d.date && d.date.hijri;
      const g = d.date && d.date.gregorian;
      const dateBits = [];
      if (EN) {
        if (g) dateBits.push(`${g.day} ${GREG_EN[(+(g.month && g.month.number) || 0) - 1] || ""} ${g.year}`.replace(/\s+/g, " "));
        if (h) dateBits.push(`${h.day} ${h.month && h.month.en ? h.month.en : ""} ${h.year} AH`.replace(/\s+/g, " "));
        status.textContent = dateBits.join(" · ") || `Today's prayer times in ${cityName}`;
      } else {
        if (h) dateBits.push(`${ard(h.day)} ${h.month && h.month.ar ? h.month.ar : ""} ${ard(h.year)} هـ`);
        if (g) dateBits.push(`${ard(g.day)} ${GREG_AR[(+(g.month && g.month.number) || 0) - 1] || ""} ${ard(g.year)} م`.replace(/\s+/g, " "));
        status.textContent = dateBits.join("، الموافق ") || `مواقيت اليوم في ${cfg.name}`;
      }
      times.innerHTML = prayers.map(([k, n]) => `<div class="time" data-p="${k}"><b>${n}</b><span>${to12(d.timings[k])}</span><small class="left" aria-live="off"></small></div>`).join("");
      timings = d.timings;
      markNext();
      if (summary) summary.textContent = EN
        ? `Prayer times in ${cityName} today${g ? `, ${g.day} ${GREG_EN[(+(g.month && g.month.number) || 0) - 1] || ""} ${g.year}` : ""}: `
          + prayers.map(([k, n]) => `${n} ${to12(d.timings[k])}`).join(", ") + "."
        : `مواقيت الصلاة في ${cfg.name} اليوم${g ? `، ${ard(g.day)} ${GREG_AR[(+(g.month && g.month.number) || 0) - 1] || ""} ${ard(g.year)} م` : ""}: `
          + prayers.map(([k, n]) => `${n} ${to12(d.timings[k])}`).join("، و") + `، بطريقة حساب ${methodName[cfg.method]}.`;
      const note = document.querySelector(".seo-content .box .muted:last-child");
      if (note && EN && /calculated|method/i.test(note.textContent)) note.textContent = `Calculation method: ${method()}${cfg.school === 1 ? ", with Asr calculated by the Hanafi school" : ""}. Times may differ by a minute or two from the official calendar or your local mosque's adhan.`;
      else if (note && /تُحسب|تحسب|طريقة/.test(note.textContent)) note.textContent = `طريقة الحساب: ${methodName[cfg.method]}${cfg.school === 1 ? "، وتُحسب صلاة العصر بالمذهب الحنفي" : ""}. قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي أو أذان المسجد القريب.`;
    } catch (e) {
      if (summary) summary.hidden = true;  // yesterday's line would be wrong now
      status.textContent = EN ? "Couldn't load the prayer times right now." : "تعذّر تحميل المواقيت الآن.";
      times.innerHTML = EN ? '<div class="empty">Check your connection, then <button class="link-btn" id="prayerRetry" type="button">try again</button></div>'
        : '<div class="empty">تحقق من الاتصال ثم <button class="link-btn" id="prayerRetry" type="button">أعد المحاولة</button></div>';
      const b = document.getElementById("prayerRetry");
      if (b) b.onclick = load;
    }
  }

  // Monthly shell: static <details> in the page, filled lazily on first open
  // from the AlAdhan calendar endpoint (coordinates), never a stale table.
  const monthlyBox = document.getElementById("monthlyTimes");
  const monthlyDetails = monthlyBox && monthlyBox.closest("details");
  // Already in the HTML for this month (data-month is MM-YYYY in the city's time zone).
  let monthlyLoaded = !!monthlyBox && monthlyBox.dataset.month === cityDate().slice(3);
  async function loadMonthly() {
    if (monthlyLoaded || !monthlyBox) return;
    monthlyLoaded = true;
    try {
      const [, mm, yy] = cityDate().split("-");
      const url = `https://api.aladhan.com/v1/calendar/${yy}/${+mm}?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}&school=${cfg.school || 0}`;
      const r = await fetch(url, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      const days = (j && j.data) || [];
      if (!days.length) throw new Error("empty");
      const head = (EN ? "<tr><th>Day</th><th>Hijri</th>" : "<tr><th>اليوم</th><th>هجري</th>") + prayers.map(([, n]) => `<th>${n}</th>`).join("") + "</tr>";
      const rows = days.map(d => {
        const g = d.date && d.date.gregorian, h = d.date && d.date.hijri;
        const cells = prayers.map(([k]) => `<td>${to12(d.timings[k])}</td>`).join("");
        return `<tr><td>${ard(g ? g.day : "")}</td><td>${ard(h ? h.day : "")} ${h && h.month ? (EN ? h.month.en : h.month.ar) : ""}</td>${cells}</tr>`;
      }).join("");
      monthlyBox.innerHTML = `<div class="monthly-wrap"><table class="monthly"><thead>${head}</thead><tbody>${rows}</tbody></table></div><p class="muted">${EN ? `Calculation method: ${method()}${cfg.school === 1 ? ", with Asr calculated by the Hanafi school" : ""}. Times may differ by a minute or two from the official local calendar.` : `طريقة الحساب: ${methodName[cfg.method]}${cfg.school === 1 ? "، وتُحسب صلاة العصر بالمذهب الحنفي" : ""}. قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي المحلي.`}</p>`;
    } catch (e) {
      monthlyLoaded = false;
      monthlyBox.innerHTML = EN ? '<p class="muted">Couldn\'t load this month\'s table right now. Close the section and open it again to retry.</p>'
        : '<p class="muted">تعذّر تحميل جدول الشهر الآن. أغلق القسم وافتحه للمحاولة مرة أخرى.</p>';
    }
  }
  if (monthlyDetails) monthlyDetails.addEventListener("toggle", () => { if (monthlyDetails.open) loadMonthly(); });

  if (!usePrerendered()) load();
})();