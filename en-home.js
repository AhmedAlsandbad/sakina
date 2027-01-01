/* Sakina: the English home's scene, today's prayer times and the station tuner,
   the same as the Arabic home (home-hub.js scene + tuner, app-core.js prayer row).
   The sky follows the next prayer; a tap on the sky runs through the day's skies;
   the hills and the sun move a little with the finger and with scrolling.
   Prayer times: the city saved by the Arabic prayer tab, or the device's place by
   its time zone (Dubai, Cairo, Riyadh), else Dubai; the same aladhan endpoint and
   methods as the Arabic tab. Reduced motion: still. */
(() => {
  const $ = s => document.querySelector(s);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const track = (n, p) => { try { window.sakinaTrack && window.sakinaTrack(n, p || {}); } catch (e) {} };
  const still = document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Scene: sky, tour, parallax, a falling star at night. */
  const sc = $("#hubScene"), hp = $("#hubPrayers");
  if (sc) {
    const SKY = { Fajr: "isha", Asr: "day", Maghrib: "asr", Isha: "maghrib" };
    const NAMES = { fajr: "Fajr", duha: "Duha", day: "Midday", asr: "Asr", maghrib: "Maghrib", isha: "Night" };
    const tourEl = $("#sceneTour");
    let touring = false;
    const sky = () => {
      if (touring || !hp) return;
      const n = hp.querySelector(".hp.next"); if (!n) return;
      const nm = parseFloat(hp.dataset.now), hr = isNaN(nm) ? new Date().getHours() : Math.floor(nm / 60) % 24;
      const k = n.dataset.p, v = k === "Dhuhr" ? (hr < 7 ? "fajr" : "duha") : SKY[k];
      if (v && sc.dataset.sky !== v) sc.dataset.sky = v;
    };
    if (hp) new MutationObserver(sky).observe(hp, { subtree: true, attributes: true, attributeFilter: ["class"] });
    const shoot = () => { if (still || sc.dataset.sky !== "isha") return; sc.classList.remove("shooting"); void sc.offsetWidth; sc.classList.add("shooting"); setTimeout(() => sc.classList.remove("shooting"), 1200); };
    const tour = () => {
      if (touring) return; touring = true; shoot();
      const back = sc.dataset.sky, seq = ["fajr", "duha", "day", "asr", "maghrib", "isha"]; let i = 0;
      sc.classList.add("touring");
      (function step() {
        if (i < seq.length) { sc.dataset.sky = seq[i]; if (tourEl) tourEl.textContent = NAMES[seq[i]]; i++; setTimeout(step, still ? 700 : 950); return; }
        sc.dataset.sky = back; touring = false; sky();
        setTimeout(() => sc.classList.remove("touring"), 400);
      })();
      track("scene_tour", { lang: "en" });
    };
    /* Dec 24 (his ask): a tap no longer changes the scene; the sky follows the prayer times by itself. */
    if (!still) {
      let raf = 0, px = 0, py = 0;
      const put = () => { raf = 0; sc.style.setProperty("--px", px.toFixed(3)); sc.style.setProperty("--py", py.toFixed(3)); };
      const ask = () => { if (!raf) raf = requestAnimationFrame(put); };
      addEventListener("scroll", () => { py = Math.max(0, Math.min(1, scrollY / 420)); ask(); }, { passive: true });
      setInterval(() => { if (!document.hidden && Math.random() < .5) shoot(); }, 18000);
    }

    /* The «Listen to the radio» pill plays the radio of the hidden set (en-radio.js). */
    const hero = $("#hero"), btn = $("#heroBtn"), lt = $("#sceneListenTx"), pill = $("#sceneListen");
    const radio = () => { if (hero && lt) lt.textContent = hero.classList.contains("playing") ? "Stop the radio" : "Play the radio"; };
    if (hero) { radio(); new MutationObserver(radio).observe(hero, { attributes: true, attributeFilter: ["class"] }); }
    const reveal = () => {
      let n = 0;
      (function wait() { if (hero && hero.classList.contains("playing")) { const r = hero.getBoundingClientRect(); if (r.top > innerHeight - 80 || r.bottom < 0) hero.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" }); return; } if (++n < 40) setTimeout(wait, 250); })();
    };
    if (pill) pill.addEventListener("click", () => { const was = hero && hero.classList.contains("playing"); track("scene_listen", { from: "pill", lang: "en" }); if (btn) btn.click(); if (!was) reveal(); });
  }

  /* 2. Today's prayer times in the scene. */
  if (hp) {
    let cities = [];
    try { cities = JSON.parse(($("#enCities") || {}).textContent || "[]"); } catch (e) {}
    const deviceTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };
    const TZ_CITY = { "Asia/Dubai": "dubai", "Africa/Cairo": "cairo", "Asia/Riyadh": "riyadh" };
    const geoMethod = tz => tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3;
    const pick = () => {
      const saved = store.get("city", null), geo = store.get("geo", null);
      if (saved === "geo" && geo && isFinite(+geo.lat) && isFinite(+geo.lng)) { const tz = deviceTZ(); return { id: "geo", lat: +geo.lat, lng: +geo.lng, method: geoMethod(tz), school: 0, tz: tz || "Asia/Dubai" }; }
      return cities.find(c => c.id === (saved || TZ_CITY[deviceTZ()] || "dubai")) || cities.find(c => c.id === "dubai") || cities[0];
    };
    const city = pick(); if (!city) return;
    const dayIn = tz => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const addDay = d => { const [y, m, x] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, x + 1)).toISOString().slice(0, 10); };
    const secIn = tz => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); const g = t => +p.find(x => x.type === t).value; return g("hour") * 3600 + g("minute") * 60 + g("second"); };
    const mins = hm => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + m; };
    const to12 = hm => { let [h, m] = String(hm).split(":").map(Number); try { if (localStorage.getItem("sakina:clock24") === "true") return h + ":" + String(m).padStart(2, "0"); } catch (e) {} const s = h < 12 ? "AM" : "PM"; h = h % 12 || 12; return h + ":" + String(m).padStart(2, "0") + " " + s; };
    const ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
    const get = day => {
      const key = "enpt:" + (+city.lat).toFixed(2) + "," + (+city.lng).toFixed(2) + ":m" + city.method + ":s" + (city.school || 0) + ":" + day;
      const hit = store.get(key, null); if (hit && ORDER.every(p => /^\d{1,2}:\d{2}/.test(String(hit[p] || "")))) return Promise.resolve(hit);
      const url = "https://api.aladhan.com/v1/timings/" + day.split("-").reverse().join("-") + "?latitude=" + city.lat + "&longitude=" + city.lng + "&method=" + city.method + "&school=" + (city.school || 0);
      return fetch(url).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { const t = j && j.data && j.data.timings; if (!t || !ORDER.every(p => /^\d{1,2}:\d{2}/.test(String(t[p] || "")))) throw 0; /* Dec 27: never a partial day (Maghrib/Isha bars) */ /* Auto theme (Dec 25): paper from Shurooq to Maghrib, by this city's times. */ try { const hm = x => { const [h, m] = String(x || "").split(":").map(Number); return h * 60 + m; }; const a = hm(t.Sunrise), b = hm(t.Maghrib); if (a > 0 && b > a) { localStorage.setItem("sakina:dayWindow", JSON.stringify({ a, b })); const tm = localStorage.getItem("sakina:themeMode"), mode = tm ? JSON.parse(tm) : (localStorage.getItem("sakina:theme") ? "manual" : "time"); if (mode === "time") { const d = new Date(), n = d.getHours() * 60 + d.getMinutes(), th = n >= a && n < b ? "light" : "dark"; if (document.documentElement.dataset.theme !== th) { document.documentElement.classList.add("theme-anim"); setTimeout(() => document.documentElement.classList.remove("theme-anim"), 450); document.documentElement.dataset.theme = th; } } } } catch (e) {} const k = {}; ORDER.forEach(p => { k[p] = String(t[p]).slice(0, 5); }); store.set(key, k); return k; });
    };
    let T = null, N = null, day = "";
    const txt = $("#scNextTx");
    const tick = () => {
      if (!T) return;
      if (dayIn(city.tz) !== day) { load(); return; }
      const now = secIn(city.tz);
      let nx = ORDER.find(k => mins(T[k]) * 60 > now), tomorrow = false;
      if (!nx) { nx = "Fajr"; tomorrow = true; }
      hp.dataset.now = (now / 60).toFixed(2);
      /* Dec 24 (parity with Arabic): from Thursday Maghrib to Friday the noon prayer reads Jumu'ah */
      const wd = new Intl.DateTimeFormat("en-US", { timeZone: city.tz, weekday: "short" }).format(new Date());
      const fri = wd === "Fri" || (wd === "Thu" && T.Maghrib && now >= mins(T.Maghrib) * 60);
      hp.querySelectorAll(".hp").forEach(el => {
        if (el.dataset.p === "Dhuhr") { const b = el.querySelector("b"), nm = fri ? "Jumu'ah" : "Dhuhr"; if (b && b.textContent !== nm) b.textContent = nm; }
        const k = el.dataset.p, s = el.querySelector("span"), v = to12(tomorrow && k === "Fajr" && N && N.Fajr ? N.Fajr : T[k]);
        if (T[k] && el.dataset.t !== T[k]) el.dataset.t = T[k];
        if (s.textContent !== v) s.textContent = v;
        el.classList.toggle("next", k === nx);
        el.classList.toggle("past", tomorrow ? k !== "Fajr" : mins(T[k]) * 60 <= now);
      });
      const at = tomorrow ? (N && N.Fajr) : T[nx];
      if (!at || !txt) return;
      let diff = mins(at) * 60 - now; if (tomorrow) diff += 86400;
      const left = Math.max(1, Math.ceil(diff / 60)), lh = Math.floor(left / 60), lm = left % 60;
      const inText = lh ? (lm ? "in " + lh + " h " + lm + " min" : "in " + lh + " h") : "in " + lm + " min";
      const fullH = lh === 1 ? "1 hour" : lh + " hours", fullM = lm === 1 ? "1 minute" : lm + " minutes";
      const html = "<b>" + nx + '</b><span class="in">in</span><span class="left">' + (lh ? (lm ? fullH + " " + fullM : fullH) : (lm === 1 ? "1 minute" : lm + " minutes")) + "</span>";
      if (txt.innerHTML !== html) txt.innerHTML = html;
      hp.setAttribute("aria-label", nx + " prayer " + inText + ", at " + to12(at) + ". Today's prayer times");
    };
    const load = () => {
      day = dayIn(city.tz);
      Promise.all([get(day), get(addDay(day)).catch(() => null)]).then(([a, b]) => { T = a; N = b; tick(); }).catch(() => {
        /* Fallback: yesterday's cached day beats skeleton bars; retry in a minute. */
        const q = day.split("-").map(Number), y = new Date(Date.UTC(q[0], q[1] - 1, q[2] - 1)).toISOString().slice(0, 10);
        get(y).then(a => { T = a; N = null; tick(); }).catch(() => {});
        setTimeout(load, 60000);
      });
    };
    load();
    setInterval(() => { if (!document.hidden) tick(); }, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  }

  /* 3. Station tuner: the dial's ticks slide with the strip, the card under the needle grows,
     moving bars on the playing card, and the needle glows while a station plays. */
  const row = $("#stations"), dial = $("#tuner");
  if (row && dial) {
    let raf = 0;
    /* Dec 27 (design review finding 42): the dial carries the station names like the Arabic one, the one in front in red */
    const names = document.createElement("div"); names.className = "tuner-names"; names.setAttribute("aria-hidden", "true");
    names.innerHTML = '<span class="tn tn-prev"></span><span class="tn tn-cur"></span><span class="tn tn-next"></span>';
    dial.appendChild(names);
    const nameOf = c => { const h = c && c.querySelector("h3"); return h ? h.textContent.trim() : ""; };
    const mark = () => {
      raf = 0;
      const rtl = getComputedStyle(row).direction === "rtl";
      dial.style.setProperty("--tune", (row.scrollLeft * -0.6).toFixed(1) + "px");
      const r = row.getBoundingClientRect(), edge = rtl ? r.right - 16 : r.left + 16;
      let best = null, bd = 1e9;
      Array.prototype.forEach.call(row.children, c => { const b = c.getBoundingClientRect(), d = Math.abs((rtl ? b.right : b.left) - edge); if (d < bd) { bd = d; best = c; } });
      Array.prototype.forEach.call(row.children, c => c.classList.toggle("focus", c === best));
      const kids = Array.prototype.filter.call(row.children, c => c.offsetParent !== null), i = kids.indexOf(best);
      names.querySelector(".tn-prev").textContent = nameOf(kids[i - 1]);
      names.querySelector(".tn-cur").textContent = nameOf(best);
      names.querySelector(".tn-next").textContent = nameOf(kids[i + 1]);
      row.querySelectorAll(".st").forEach(b => { if (!b.querySelector(".st-eq")) { const q = document.createElement("span"); q.className = "st-eq"; q.setAttribute("aria-hidden", "true"); q.innerHTML = "<i></i><i></i><i></i><i></i>"; b.appendChild(q); } });
      dial.classList.toggle("live", !!row.querySelector(".st.on"));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(mark); };
    row.addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask, { passive: true });
    new MutationObserver(ask).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    mark();
  }
})();

/* Dec 24: the home scene, alive (headline by time, sun and moon by the clock, tilt, continue buttons, prayer ring). */
(function () { if (!document.getElementById("hubScene")) return; var s = document.createElement("script"); s.src = "/scene-alive.js?v=e1df0101"; s.defer = true; document.head.appendChild(s); })();

/* First visit only (row 165): the small radio that shows four parts of the page; /en/?guide=1 opens it again. */
(function () {
  try { if (localStorage.getItem("sakina:tipsSeen") && !/[?&]guide=1\b/.test(location.search)) return; } catch (e) { return; }
  if (!document.getElementById("sceneListen")) return;
  var s = document.createElement("script"); s.src = "/guide.js?v=c91d781b"; s.async = true; document.head.appendChild(s);
})();
