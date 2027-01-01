"use strict";
/* /ramadan/: today's prayer times (imsak/iftar in Ramadan), the month's Ramadan timetable, and a 30-juz
   khatma plan whose progress stays on this device (no account). */
(() => {
  const root = document.getElementById("ramadanApp");
  if (!root) return;

  const EN = document.documentElement.lang === "en";
  const T = (ar, en) => EN ? en : ar;
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const ar = s => EN ? String(s) : String(s).replace(/\d/g, d => AR[d]);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sakina:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const track = (name, params) => { try { if (window.gtag) window.gtag("event", name, params || {}); } catch (e) { /* ignore */ } };

  /* ---------- Times ---------- */
  // Same city points and methods as prayer-page.js (scripts/data/prayer-cities.json).
  const CITIES = {
    "dubai": { name: "دبي", nameEn: "Dubai", lat: 25.0742823, lng: 55.1885624, method: 16, tz: "Asia/Dubai" },
    "sharjah": { name: "الشارقة", nameEn: "Sharjah", lat: 25.3463, lng: 55.4209, method: 16, tz: "Asia/Dubai" },
    "abu-dhabi": { name: "أبوظبي", nameEn: "Abu Dhabi", lat: 24.4538352, lng: 54.3774014, method: 16, tz: "Asia/Dubai" },
    "cairo": { name: "القاهرة", nameEn: "Cairo", lat: 30.0443879, lng: 31.2357257, method: 5, tz: "Africa/Cairo" },
    "alexandria": { name: "الإسكندرية", nameEn: "Alexandria", lat: 31.1991806, lng: 29.8951716, method: 5, tz: "Africa/Cairo" },
    "riyadh": { name: "الرياض", nameEn: "Riyadh", lat: 24.638916, lng: 46.7160104, method: 4, tz: "Asia/Riyadh" },
    "makkah": { name: "مكة المكرمة", nameEn: "Makkah", lat: 21.420847, lng: 39.826869, method: 4, tz: "Asia/Riyadh" },
    "madinah": { name: "المدينة المنورة", nameEn: "Madinah", lat: 24.471153, lng: 39.6111216, method: 4, tz: "Asia/Riyadh" },
    "jeddah": { name: "جدة", nameEn: "Jeddah", lat: 21.5504432, lng: 39.1742363, method: 4, tz: "Asia/Riyadh" },
    "doha": { name: "الدوحة", nameEn: "Doha", lat: 25.3108807, lng: 51.5081812, method: 10, tz: "Asia/Qatar" },
    "kuwait-city": { name: "مدينة الكويت", nameEn: "Kuwait City", lat: 29.3796532, lng: 47.9734174, method: 9, tz: "Asia/Kuwait" }
  };
  // In Ramadan the day's card is imsak/iftar; before it, it is today's prayer times with prayer
  // names, so it never reads as the Ramadan timetable (that is the «إمساكية رمضان» table below).
  const FAST_SLOTS = [["Imsak", "الإمساك", "Imsak"], ["Fajr", "الفجر", "Fajr"], ["Maghrib", "الإفطار (المغرب)", "Iftar (Maghrib)"], ["Isha", "العشاء", "Isha"]];
  const DAY_SLOTS = [["Fajr", "الفجر", "Fajr"], ["Sunrise", "الشروق", "Sunrise"], ["Maghrib", "المغرب", "Maghrib"], ["Isha", "العشاء", "Isha"]];
  let SLOTS = DAY_SLOTS;

  const status = document.getElementById("rmStatus");
  const times = document.getElementById("rmTimes");
  const picker = document.getElementById("rmCity");
  const cityLink = document.getElementById("rmCityLink");
  let key = new URLSearchParams(location.search).get("city") || store.get("ramadanCity", "dubai");
  if (!CITIES[key]) key = "dubai";
  let timings = null, timer = 0, hijri = null, loadSeq = 0, loadedDay = "";
  /* the address follows the chosen city, so a refresh or a shared link keeps
     it (?city=doha used to win over the city picked after it) */
  function keepCityInUrl() {
    try { const u = new URL(location.href); u.searchParams.set("city", key); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) { /* old browser */ }
  }

  /* Row 22 (his notes, Dec 26): today's times show once. The page carries printed cards for Dubai, Cairo and Riyadh;
     the picker shows the chosen city's card when there is one, and the live times only for the other cities. */
  /* the printed card counts only for the city's own date today; a card left
     from an earlier day gives way to the live times (Dec 29 audit) */
  const cityDate = cfg => { const p = partsOf(cfg); return p.year + "-" + p.month + "-" + p.day; };
  function partsOf(cfg) {
    return new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, day: "2-digit", month: "2-digit", year: "numeric" })
      .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
  }
  function syncCards() {
    const sec = picker && picker.closest(".rm-times"); if (!sec) return;
    let card = sec.querySelector(`.rm-city-card[data-city="${key}"]`);
    if (card && card.dataset.date && card.dataset.date !== cityDate(CITIES[key])) card = null;
    sec.classList.toggle("rm-one", !!card);
    sec.querySelectorAll(".rm-city-card").forEach(c => c.classList.toggle("on", c === card));
  }
  if (picker) {
    picker.innerHTML = Object.keys(CITIES).map(k => `<option value="${k}">${EN ? CITIES[k].nameEn : CITIES[k].name}</option>`).join("");
    picker.value = key;
    picker.closest(".rm-times") && picker.closest(".rm-times").classList.add("rm-js");
    syncCards();
    picker.addEventListener("change", () => {
      key = picker.value; store.set("ramadanCity", key);
      track("ramadan_city", { city: key });
      keepCityInUrl();
      syncCards();
      loadTimes();
    });
  }

  const cityParts = cfg => new Intl.DateTimeFormat("en-GB", { timeZone: cfg.tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).reduce((o, x) => (o[x.type] = x.value, o), {});
  const minsOf = v => { const [h, m] = String(v || "").replace(/\s*\(.+\)\s*$/, "").split(":").map(Number); return h * 60 + m; };
  const to12 = v => {
    const [h, m] = String(v || "").replace(/\s*\(.+\)\s*$/, "").split(":").map(Number);
    if (!Number.isFinite(h)) return String(v || "");
    try { if (localStorage.getItem("sakina:clock24") === "true") return `${ar(h)}:${ar(String(m).padStart(2, "0"))}`; } catch (e) {}
    return `${ar(((h + 11) % 12) + 1)}:${ar(String(m).padStart(2, "0"))} ${EN ? (h >= 12 ? "PM" : "AM") : (h >= 12 ? "م" : "ص")}`;
  };

  function markNext() {
    clearTimeout(timer);
    if (!timings) return;
    const p = cityParts(CITIES[key]);
    const now = (+p.hour) * 60 + (+p.minute) + (+p.second) / 60;
    const next = SLOTS.find(([k]) => minsOf(timings[k]) > now);
    times.querySelectorAll(".time").forEach(el => {
      const k = el.dataset.p, isNext = next ? k === next[0] : k === "Imsak";
      el.classList.toggle("next", isNext);
      el.classList.toggle("past", !!next && minsOf(timings[k]) <= now);
      const left = el.querySelector(".left");
      if (!isNext) { left.textContent = ""; return; }
      let diff = Math.round(minsOf(timings[k]) - now); if (diff < 0) diff += 1440;
      const hh = Math.floor(diff / 60), mm = diff % 60;
      left.textContent = EN ? "in " + (hh ? hh + " h " : "") + mm + " min" : "بعد " + (hh ? ar(hh) + " س و" : "") + ar(mm) + " د";
    });
    timer = setTimeout(markNext, 30000);
    newDayCheck();
  }
  /* a page left open past midnight (or brought back the next day) fetches the
     new day: times, Hijri day, fasting slots and today's wird */
  function newDayCheck() {
    if (!loadedDay || cityDate(CITIES[key]) === loadedDay) return;
    loadedDay = "";
    syncCards();
    loadTimes();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { markNext(); newDayCheck(); } });

  async function loadTimes() {
    /* only the newest request may draw: on a slow line an older city's answer
       arrived last and showed Doha's times under Makkah (Dec 29 audit) */
    const my = ++loadSeq, k = key;
    const cfg = CITIES[k];
    loadImsakiya();
    if (cityLink) { cityLink.href = (EN ? "/en/prayer-times/" : "/prayer-times/") + key + "/"; cityLink.textContent = EN ? "Full prayer times in " + cfg.nameEn : "مواقيت الصلاة كاملة في " + cfg.name; }
    status.textContent = T("جارٍ تحميل مواعيد اليوم…", "Loading today's times…");
    times.innerHTML = "";
    timings = null;
    try {
      const p = cityParts(cfg);
      const url = `https://api.aladhan.com/v1/timings/${p.day}-${p.month}-${p.year}?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}`;
      const r = await fetch(url, { headers: { Accept: "application/json" } });
      if (my !== loadSeq) return;
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      if (my !== loadSeq) return;
      const d = j && j.data;
      if (!d || !d.timings) throw new Error("invalid-response");
      loadedDay = cityDate(cfg);
      hijri = d.date && d.date.hijri;
      SLOTS = hijri && hijri.month && +hijri.month.number === 9 ? FAST_SLOTS : DAY_SLOTS;
      const hText = hijri ? (EN ? `${hijri.day} ${hijri.month && hijri.month.en ? hijri.month.en : ""} ${hijri.year} AH (Umm al-Qura calendar)` : `${ar(hijri.day)} ${hijri.month && hijri.month.ar ? hijri.month.ar : ""} ${ar(hijri.year)} هـ (تقويم أم القرى)`) : "";
      const fasting = SLOTS === FAST_SLOTS;
      status.textContent = (hText ? hText + " · " : "") + (fasting ? (EN ? "Imsak and iftar today in " + cfg.nameEn : "الإمساك والإفطار النهارده في " + cfg.name) : (EN ? "Today's prayer times in " + cfg.nameEn : "مواقيت الصلاة النهارده في " + cfg.name));
      times.innerHTML = SLOTS.map(([k, n, ne]) => `<div class="time" data-p="${k}"><b>${EN ? ne : n}</b><span>${to12(d.timings[k])}</span><small class="left" aria-live="off"></small></div>`).join("");
      timings = d.timings;
      markNext();
      renderToday();
    } catch (e) {
      if (my !== loadSeq) return;
      status.textContent = T("تعذّر تحميل المواعيد الآن.", "Couldn't load the times right now.");
      times.innerHTML = EN ? '<div class="empty">Check your connection, then <button class="link-btn" id="rmRetry" type="button">try again</button></div>' : '<div class="empty">تحقق من الاتصال ثم <button class="link-btn" id="rmRetry" type="button">أعد المحاولة</button></div>';
      const b = document.getElementById("rmRetry");
      if (b) b.onclick = loadTimes;
    }
  }

  /* ---------- Ramadan timetable («إمساكية رمضان») ----------
     The whole month for the chosen city from AlAdhan's Hijri calendar (Umm al-Qura dates), so
     it is apart from today's prayer times above. Dates stay "expected" until the moon sighting. */
  const RM_YEAR = 1448;
  const imsakBox = document.getElementById("rmImsak");
  const imsakCache = {};
  const dmy = g => { const [d, m, y] = String(g || "").split("-").map(Number); return d ? new Date(Date.UTC(y, m - 1, d)) : null; };
  const dayLabel = dt => dt ? new Intl.DateTimeFormat(EN ? "en-GB" : "ar-EG", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(dt) : "";
  /* Dec 25 redesign (his note «شكل الامساكيه مش الي متوقعه»): Dubai, Cairo and Riyadh are printed
     in the page (scripts/ramadan_render.py); this shows the chosen one, builds the same markup for
     any other city, marks today, and offers a jump to today's row and printing. */
  const WD_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MO_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const MO_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const t12 = v => { const [h, m] = String(v || "").replace(/\s*\(.+\)\s*$/, "").split(":").map(Number); return isNaN(h) ? "" : ar(((h + 11) % 12) + 1 + ":" + String(m).padStart(2, "0")); };
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function imkBlock(k, cfg, days) {
    const name = EN ? cfg.nameEn : cfg.name;
    let first = null, last = null;
    const rows = days.map(d => {
      const t = d.timings, g = dmy(d.date && d.date.gregorian && d.date.gregorian.date), hd = +(d.date && d.date.hijri && d.date.hijri.day) || 0;
      if (!g) return ""; first = first || g; last = g;
      const cls = [g.getUTCDay() === 5 && "fri", hd >= 21 && "l10", [21, 23, 25, 27, 29].includes(hd) && "witr"].filter(Boolean).join(" ");
      const wd = EN ? WD_EN[g.getUTCDay()] : WD_AR[g.getUTCDay()], mo = EN ? MO_EN[g.getUTCMonth()] : MO_AR[g.getUTCMonth()];
      return `<tr data-d="${g.toISOString().slice(0, 10)}"${cls ? ` class="${cls}"` : ""}><th scope="row"><span class="rm-dn">${ar(hd)}</span><span class="rm-dd"><span class="rm-wd">${wd}</span> <span class="rm-dm">${ar(g.getUTCDate())} ${mo}</span></span></th>`
        + `<td class="k">${t12(t.Imsak)}</td><td>${t12(t.Fajr)}</td><td class="k">${t12(t.Maghrib)}</td><td>${t12(t.Isha)}</td></tr>`;
    }).join("");
    const lab = g => g ? (EN ? WD_EN[g.getUTCDay()] + " " + g.getUTCDate() + " " + MO_EN[g.getUTCMonth()] : WD_AR[g.getUTCDay()] + " " + ar(g.getUTCDate()) + " " + MO_AR[g.getUTCMonth()]) : "";
    const n = days.length, yr = last ? ar(last.getUTCFullYear()) : "";
    const head = EN ? [["Day", ""], ["Imsak", "am"], ["Fajr", "am"], ["Iftar", "pm"], ["Isha", "pm"]] : [["اليوم", ""], ["الإمساك", "ص"], ["الفجر", "ص"], ["الإفطار", "م"], ["العشاء", "م"]];
    return `<div class="rm-imk" data-city="${k}"><header class="rm-imk-head"><span class="rm-imk-orn" aria-hidden="true"></span>`
      + `<h3>${esc(T("إمساكية رمضان ١٤٤٨ · " + name, "Ramadan 1448 timetable · " + name))}</h3>`
      + `<p class="rm-imk-range">${esc(T("١–" + ar(n) + " رمضان · " + lab(first) + " – " + lab(last) + " " + yr, "1–" + n + " Ramadan · " + lab(first) + " – " + lab(last) + " " + yr))}</p>`
      + `<p class="rm-imk-legend">${T('<span class="lg-fri">الجمعة</span><span class="lg-witr">ليالي الوتر من العشر الأواخر</span>', '<span class="lg-fri">Friday</span><span class="lg-witr">Odd nights of the last ten</span>')}</p>`
      + `<a class="rm-imk-today chip" href="#" hidden data-today>${T("النهارده", "Today")}</a></header>`
      + `<table class="rm-imsak-table rm-imk-t"><caption class="sr-only">${esc(T("إمساكية رمضان 2027 (" + ar(RM_YEAR) + " هـ) في " + name, "Ramadan 2027 (" + RM_YEAR + " AH) timetable for " + name))}</caption>`
      + `<thead><tr>${head.map(([h, sub], i) => `<th scope="col"${i === 1 || i === 3 ? ' class="k"' : ""}>${h}${sub ? `<small>${sub}</small>` : ""}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function imkShow(k) {
    let found = null;
    imsakBox.querySelectorAll(".rm-imk").forEach(b => { const on = b.dataset.city === k; b.hidden = !on; if (on) found = b; });
    imsakBox.querySelectorAll("[data-imk-city]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.imkCity === k)));
    if (!found) return null;
    const p = cityParts(CITIES[k]), iso = `${p.year}-${p.month}-${p.day}`;
    found.querySelectorAll("tr.rm-now").forEach(r => { r.classList.remove("rm-now"); r.removeAttribute("aria-current"); });
    const row = found.querySelector(`tr[data-d="${iso}"]`), jump = found.querySelector("[data-today]");
    if (row) { row.classList.add("rm-now"); row.setAttribute("aria-current", "date"); }
    /* design review finding 34: today and the next six days first, the whole month one tap away («كل الشهر») */
    const rows = [...found.querySelectorAll("tbody tr")], at = row ? rows.indexOf(row) : (rows[0] && rows[0].dataset.d > iso ? 0 : -1);
    rows.forEach((r, i) => r.classList.toggle("rm-far", at < 0 ? false : (i < at || i > at + 6)));
    imsakBox.classList.toggle("rm-week", at >= 0 && rows.length > 7);
    if (jump) { jump.hidden = !row; jump.onclick = e => { e.preventDefault(); if (row) row.scrollIntoView({ block: "center", behavior: (document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) ? "auto" : "smooth" }); }; }
    return found;
  }
  if (imsakBox) {
    /* one city choice for the page: the table follows the city picked for today's times */
    if (picker) imsakBox.classList.add("rm-one-city");
    const barEl = imsakBox.querySelector(".rm-imk-bar");
    if (barEl && !imsakBox.querySelector("[data-imk-all]")) {
      const all = document.createElement("button"); all.type = "button"; all.className = "chip rm-imk-all"; all.setAttribute("data-imk-all", ""); all.setAttribute("aria-expanded", "false");
      all.textContent = T("كل الشهر", "The whole month"); barEl.insertBefore(all, barEl.firstChild);
      all.addEventListener("click", () => { const open = !imsakBox.classList.contains("rm-all"); imsakBox.classList.toggle("rm-all", open); all.setAttribute("aria-expanded", String(open)); all.textContent = open ? T("أسبوع فقط", "One week") : T("كل الشهر", "The whole month"); track("ramadan_month", { open }); });
    }
    imsakBox.addEventListener("click", e => {
      const c = e.target.closest("[data-imk-city]");
      if (c && CITIES[c.dataset.imkCity]) { key = c.dataset.imkCity; store.set("ramadanCity", key); if (picker) picker.value = key; track("ramadan_city", { city: key, from: "imsakiya" }); keepCityInUrl(); syncCards(); loadTimes(); return; }
      if (e.target.closest("[data-imk-print]")) { track("ramadan_print", { city: key }); window.print(); }
    });
  }
  async function loadImsakiya() {
    if (!imsakBox) return;
    const k = key, cfg = CITIES[k];
    if (imkShow(k)) return;
    const status = document.createElement("p"); status.className = "muted rm-imk-status"; status.textContent = T("جارٍ تحميل إمساكية " + cfg.name + "…", "Loading the " + cfg.nameEn + " timetable…");
    imsakBox.querySelectorAll(".rm-imk").forEach(b => { b.hidden = true; }); imsakBox.querySelectorAll(".rm-imk-status").forEach(x => x.remove()); imsakBox.appendChild(status);
    imsakBox.querySelectorAll("[data-imk-city]").forEach(b => b.setAttribute("aria-pressed", "false"));
    try {
      let days = imsakCache[k];
      if (!days) {
        const r = await fetch(`https://api.aladhan.com/v1/hijriCalendar/${RM_YEAR}/9?latitude=${cfg.lat}&longitude=${cfg.lng}&method=${cfg.method}`, { headers: { Accept: "application/json" } });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        days = imsakCache[k] = (j && j.data) || [];
        if (!days.length) throw new Error("empty");
      }
      if (k !== key) return;
      status.remove();
      imsakBox.insertAdjacentHTML("beforeend", imkBlock(k, cfg, days));
      imkShow(k);
    } catch (e) {
      if (k !== key) return;
      status.innerHTML = `${T("تعذّر تحميل الإمساكية الآن.", "Couldn't load the timetable right now.")} <button class="link-btn" type="button" id="rmImsakRetry">${T("حاول تاني", "Try again")}</button>`;
      const b = document.getElementById("rmImsakRetry"); if (b) b.onclick = loadImsakiya;
    }
  }

  /* ---------- Khatma ---------- */
  // First mushaf page of each juz, from mushaf-data.js (Tanzil metadata).
  const JUZ_PAGE = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const grid = document.getElementById("rmJuz");
  const bar = document.getElementById("rmBar");
  const sum = document.getElementById("rmSum");
  const today = document.getElementById("rmToday");
  const planBtns = root.querySelectorAll("[data-plan]");
  const reset = document.getElementById("rmReset");
  const fresh = () => ({ plan: 1, round: 0, done: [] });
  let st = store.get("ramadanKhatma", null);
  if (!st || !Array.isArray(st.done)) st = fresh();
  st.plan = st.plan === 2 ? 2 : 1;
  st.done = st.done.filter(n => n >= 1 && n <= 30);
  const save = () => store.set("ramadanKhatma", st);

  if (grid) {
    grid.innerHTML = JUZ_PAGE.map((pg, i) => {
      const n = i + 1;
      return `<li><button type="button" class="rm-juz" data-juz="${n}" aria-pressed="false"><span class="rm-n">${ar(n)}</span><span class="rm-l">${T("الجزء", "Juz")}</span></button><a class="rm-open" href="${EN ? "/en/mushaf/" : "/mushaf/"}?page=${pg}" aria-label="${EN ? "Open juz " + n + " in the Mushaf" : "افتح الجزء " + ar(n) + " في المصحف"}">${T("افتح", "Open")}</a></li>`;
    }).join("");
    grid.addEventListener("click", e => {
      const b = e.target.closest(".rm-juz");
      if (!b) return;
      const n = +b.dataset.juz;
      const i = st.done.indexOf(n);
      if (i >= 0) st.done.splice(i, 1); else st.done.push(n);
      let finished = false;
      if (st.done.length === 30) { st.round += 1; st.done = []; finished = true; }
      save();
      track("ramadan_juz", { juz: n, done: i < 0 });
      render(finished);
    });
  }
  planBtns.forEach(b => b.addEventListener("click", () => {
    st.plan = +b.dataset.plan === 2 ? 2 : 1; save();
    track("ramadan_plan", { plan: st.plan });
    render(false);
  }));
  if (reset) reset.addEventListener("click", () => {
    if (!st.done.length && !st.round) return;
    if (!window.confirm(T("تمسح تقدّم الختمة من هذا الجهاز؟", "Clear your khatma progress on this device?"))) return;
    st = Object.assign(fresh(), { plan: st.plan }); save();
    render(false);
  });

  /* A plan that always finishes (his audit, Dec 26): a juz a day leaves the last juz unread when the
     month is 29 days, so the wird is counted in mushaf pages spread over 29 days (604 pages, or 1208
     for two khatmas), and the 30th day, when it comes, is for review or catching up. */
  const PAGES = 604, DAYS = 29;
  const JUZ_LEN = JUZ_PAGE.map((p, i) => (JUZ_PAGE[i + 1] || PAGES + 1) - p);
  const wrapPg = x => ((x - 1) % PAGES) + 1;
  const cut = (d, plan) => Math.round(d * PAGES * plan / DAYS);
  const perDay = plan => Math.round(PAGES * plan / DAYS);
  const juzOf = pg => { let j = 0; while (j < 29 && JUZ_PAGE[j + 1] <= pg) j++; return j + 1; };
  function renderToday() {
    if (!today) return;
    const inRamadan = hijri && hijri.month && +hijri.month.number === 9;
    if (!inRamadan) {
      const n = perDay(st.plan);
      today.textContent = EN
        ? `Plan: about ${n} pages a day for 29 days, so the ${st.plan === 2 ? "two khatmas finish" : "khatma finishes"} even if the month has 29 days; a 30th day is for review.`
        : `الخطة: نحو ${ar(n)} صفحة كل يوم لمدة ٢٩ يومًا، فت${st.plan === 2 ? "كتمل الختمتان" : "كتمل الختمة"} ولو كان الشهر ٢٩ يومًا، ويبقى اليوم الثلاثون للمراجعة.`;
      grid && grid.querySelectorAll(".rm-juz").forEach(b => b.classList.remove("rm-due"));
      return;
    }
    const day = Math.min(30, Math.max(1, +hijri.day || 1));
    if (day > DAYS) {
      today.textContent = EN ? "Day 30 of Ramadan: a day to review, or to catch up on what you missed." : "اليوم الثلاثون من رمضان: يوم للمراجعة، أو لتعويض ما فاتك.";
      grid && grid.querySelectorAll(".rm-juz").forEach(b => b.classList.remove("rm-due"));
      return;
    }
    const a = cut(day - 1, st.plan) + 1, b = cut(day, st.plan), from = wrapPg(a), to = wrapPg(b);
    const due = new Set(); for (let x = a; x <= b; x++) due.add(juzOf(wrapPg(x)));
    /* across the end of the mushaf (two khatmas) the wird is two stretches,
       not «من صفحة ٥٨٤ إلى صفحة ٢١» */
    const wraps = to < from;
    let t = wraps
      ? (EN ? `Day ${day} of Ramadan: your wird is ${b - a + 1} pages, pages ${from} to ${PAGES} to finish this khatma, then pages 1 to ${to} of the next.`
        : `اليوم ${ar(day)} رمضان: وِردك ${ar(b - a + 1)} صفحة، من صفحة ${ar(from)} إلى ${ar(PAGES)} لتختم، ثم من صفحة ${ar(1)} إلى ${ar(to)} من الختمة التالية.`)
      : (EN ? `Day ${day} of Ramadan: your wird is pages ${from} to ${to} (${b - a + 1} pages).`
        : `اليوم ${ar(day)} رمضان: وِردك من صفحة ${ar(from)} إلى صفحة ${ar(to)} (${ar(b - a + 1)} صفحة).`);
    /* an early word when the ticked juz fall behind the plan, with what keeps the goal in reach */
    const read = Math.min(st.plan, st.round) * PAGES + st.done.reduce((s, j) => s + JUZ_LEN[j - 1], 0);
    const expected = cut(day - 1, st.plan);
    if (read + perDay(st.plan) <= expected) {
      const need = Math.ceil((PAGES * st.plan - read) / (DAYS - day + 1));
      t += EN ? ` You're behind the plan; about ${need} pages a day from today keeps it on time.` : ` أنت متأخر عن الخطة، ولتكملها في موعدها اقرأ نحو ${ar(need)} صفحة يوميًا من اليوم.`;
    }
    today.textContent = t;
    grid && grid.querySelectorAll(".rm-juz").forEach(el => el.classList.toggle("rm-due", due.has(+el.dataset.juz)));
  }

  function render(finished) {
    planBtns.forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.plan === st.plan)));
    if (grid) grid.querySelectorAll(".rm-juz").forEach(b => {
      const on = st.done.includes(+b.dataset.juz);
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("on", on);
    });
    const total = 30 * st.plan;
    const read = Math.min(total, st.round * 30 + st.done.length);
    if (bar) { bar.max = total; bar.value = read; }
    if (sum) {
      const doneRounds = Math.min(st.round, st.plan);
      let t = EN ? `Read ${read} of ${total} juz` : `قرأت ${ar(read)} من ${ar(total)} جزءًا`;
      if (doneRounds) t += EN ? ` · ${doneRounds} khatma${doneRounds > 1 ? "s" : ""} completed` : ` · أتممت ${doneRounds === 1 ? "ختمة" : "ختمتين"}`;
      if (finished) t = (EN ? (st.round >= st.plan ? "May Allah accept it — plan complete. " : "May Allah accept it — khatma complete. ") : (st.round >= st.plan ? "تقبّل الله، أتممت خطتك. " : "تقبّل الله، تمّت ختمة. ")) + t;
      sum.textContent = t;
    }
    if (reset) reset.hidden = !st.done.length && !st.round;
    renderToday();
  }

  root.querySelectorAll("[data-rm-share]").forEach(a =>
    a.addEventListener("click", () => track("ramadan_share_whatsapp", { city: a.dataset.rmShare })));

  render(false);
  loadTimes();
})();
