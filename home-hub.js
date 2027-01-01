/* Home hub (scripts nothing at build time; markup and styles are inline in index.html):
   greeting with the Hijri date, the search card, ayah of the day with the Muyassar
   tafsir, short curated clips (per-ayah audio from alquran.cloud), and the
   «يستمعون الآن» counts on the live stations (supabase/functions/listeners).
   Loaded by app-core.js after window.sakinaApp exists. */
"use strict";
(function () {
  var app = window.sakinaApp;
  if (!app || window.__sakinaHub) return;
  window.__sakinaHub = true;
  var $ = function (s) { return document.querySelector(s); };
  var ard = app.ard, esc = app.esc, store = app.store;
  var SLUGS = ["al-fatiha", "al-baqarah", "aal-e-imran", "an-nisa", "al-maidah", "al-anam", "al-araf", "al-anfal", "at-tawba", "yunus", "hud", "yusuf", "ar-rad", "ibrahim", "al-hijr", "an-nahl", "al-isra", "al-kahf", "maryam", "taha", "al-anbiya", "al-hajj", "al-muminun", "an-nur", "al-furqan", "ash-shuara", "an-naml", "al-qasas", "al-ankabut", "ar-rum", "luqman", "as-sajdah", "al-ahzab", "saba", "fatir", "ya-sin", "as-saffat", "sad", "az-zumar", "ghafir", "fussilat", "ash-shura", "az-zukhruf", "ad-dukhan", "al-jathiyah", "al-ahqaf", "muhammad", "al-fath", "al-hujurat", "qaf", "adh-dhariyat", "at-tur", "an-najm", "al-qamar", "ar-rahman", "al-waqiah", "al-hadid", "al-mujadila", "al-hashr", "al-mumtahanah", "as-saff", "al-jumuah", "al-munafiqun", "at-taghabun", "at-talaq", "at-tahrim", "al-mulk", "al-qalam", "al-haqqah", "al-maarij", "nuh", "al-jinn", "al-muzzammil", "al-muddaththir", "al-qiyamah", "al-insan", "al-mursalat", "an-naba", "an-naziat", "abasa", "at-takwir", "al-infitar", "al-mutaffifin", "al-inshiqaq", "al-buruj", "at-tariq", "al-ala", "al-ghashiyah", "al-fajr", "al-balad", "ash-shams", "al-layl", "ad-duha", "ash-sharh", "at-tin", "al-alaq", "al-qadr", "al-bayyinah", "az-zalzalah", "al-adiyat", "al-qariah", "at-takathur", "al-asr", "al-humazah", "al-fil", "quraysh", "al-maun", "al-kawthar", "al-kafirun", "an-nasr", "al-masad", "al-ikhlas", "al-falaq", "an-nas"];
  var NAMES = ["الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر", "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات", "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"];
  var pad = function (n) { return ("00" + n).slice(-3); };
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  function getJSON(url, key, hours) {
    try {
      var c = JSON.parse(localStorage.getItem("sakina:hub:" + key) || "null");
      if (c && Date.now() - c.t < hours * 3600e3) return Promise.resolve(c.d);
    } catch (e) {}
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      try { localStorage.setItem("sakina:hub:" + key, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      return d;
    });
  }

  /* 1. Greeting + Hijri date (Umm al-Qura calendar, as the browser computes it). */
  /* The date follows the chosen city's clock, the same one the prayer times and the Friday state use
     (audit Dec 25, H3): a phone set to another time zone no longer shows Thursday under «جمعة مباركة». */
  function hubDate() {
    var d = new Date(), out = "", tz;
    try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null") || undefined; } catch (e) {}
    try { out = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(d); } catch (e) { try { out = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric" }).format(d); } catch (e2) { try { out = new Intl.DateTimeFormat("ar-u-ca-islamic", { day: "numeric", month: "long", year: "numeric" }).format(d); } catch (e3) {} } }
    var g = "";
    try { g = new Intl.DateTimeFormat("ar-EG-u-nu-arab", { weekday: "long", day: "numeric", month: "long", timeZone: tz }).format(d); } catch (e) { try { g = new Intl.DateTimeFormat("ar-EG-u-nu-arab", { weekday: "long", day: "numeric", month: "long" }).format(d); } catch (e2) {} }
    /* Dec 27 (his screenshot): the date pill stood empty. It must never be:
       plain numbers from the device clock are the last resort. */
    if (!out && !g) g = ard(d.getDate()) + "/" + ard(d.getMonth() + 1) + "/" + ard(d.getFullYear());
    /* Dec 24 (his ask): no calendar name; the Hijri date leads in the naskh face, the weekday and Gregorian date follow, lighter. */
    var el = $("#hubDate");
    if (el) { el.textContent = ""; [[out, "hd-h"], [out && g ? "·" : "", "hd-sep"], [g, "hd-g"]].forEach(function (p) { if (!p[0]) return; var s = document.createElement("span"); s.className = p[1];
      /* row 17: on iPhone «٢٦» drew as one joined shape; each run of digits sits in its own span with the font's digit ligatures off */
      String(p[0]).split(/([0-9\u0660-\u0669]+)/).forEach(function (part, k) { if (!part) return; if (k % 2) { var n = document.createElement("span"); n.className = "hd-n"; n.textContent = part; s.appendChild(n); } else s.appendChild(document.createTextNode(part)); });
      el.appendChild(s); }); }
  }
  hubDate();
  document.addEventListener("sakina:ptready", hubDate);
  /* row 77: a new day while the page stays open (season.js watches the clock) */
  document.addEventListener("sakina:newday", hubDate);

  /* 2. Search card and section cards. */
  var hs = $("#hubSearch");
  if (hs) hs.onclick = function () {
    app.track && app.track("hub_search");
    /* row 115 (Dec 29): the search opens right here on home (sakina-tools.js); the tools load on the first tap, so wait
       for them a moment, and only if they cannot load fall back to the search in «اقرأ واستمع» */
    if (window.sakinaTools && window.sakinaTools.homeSearch && window.sakinaTools.homeSearch()) return;
    var waited = 0; (function wait() {
      if (window.sakinaTools && window.sakinaTools.homeSearch) { if (window.sakinaTools.homeSearch()) return; }
      else if ((waited += 100) < 3000) { setTimeout(wait, 100); return; }
      oldSearch();
    })();
  };
  var oldSearch = function () {
    if (location.hash !== "#quran") location.hash = "#quran";
    var tries = 0;
    (function focus() {
      var i = $("#ayahQ") || $("#recSearch"), v = $("#v-quran");
      /* Router already scrolled to top; focus without a second competing
         smooth scroll that clipped the heading under the sticky header. */
      if (i && v && !v.hidden) { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } return; }
      if (++tries < 30) setTimeout(focus, 100);
    })();
  };
  document.querySelectorAll("[data-hub-scroll]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var t = document.getElementById(a.dataset.hubScroll); if (!t) return;
      e.preventDefault();
      var still = document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
      t.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    });
  });

  /* «كمّل من آخر آية» (Mo, Dec 21): for someone coming back, one tap to the
     last ayah they opened (tafsir / reading view) or the last mushaf page. */
  document.addEventListener("sakina:ayahselect", function (e) {
    var d = e.detail || {}; if (!d.surah || !d.ayah) return;
    store.set("lastRead", { s: +d.surah, a: +d.ayah, x: 1, p: store.get("mushafPage", 0) || undefined, t: Date.now() });
    if (window.sakinaMarkDay) window.sakinaMarkDay();
  });
  (function resumeRead() {
    /* index.html already shows «كمّل القراءة من صفحة N» before first paint;
       when the last thing read was a specific ayah (tafsir or reading view),
       point the same link at that ayah instead. */
    var rr = document.getElementById("resumeRead"), last = store.get("lastRead", null);
    /* Dec 26: the ribbon bookmark wins when it is newer than the auto-saved spot; the card then opens the ribbon's ayah. */
    var marks = store.get("ayahMarks", []), rib = Array.isArray(marks) ? marks.find(function (x) { return x && x.k === "stop" && x.s && x.a; }) : null, byRib = false;
    if (rib && (!last || !last.t || (rib.t || 0) > last.t || (last.s === rib.s && last.a === rib.a))) { last = { s: rib.s, a: rib.a, t: rib.t }; byRib = true; }
    if (!rr || !last || !last.s || !last.a || !NAMES[last.s - 1]) return;
    /* Nothing real to continue (a surah opened at ayah 1, no reading past it): no card (his screenshots, Dec 24 and 25). */
    if (last.a <= 1 && !(last.p > 1)) { var mp0 = store.get("mushafPage", 0); if (!(mp0 > 1)) rr.hidden = true; return; }
    /* Card promises an ayah, so it opens that ayah (was: mushaf at whatever
       page it last sat on; sakina:readAt was write-only). */
    /* row 99 (Dec 28): the ribbon opens in the mushaf, on its page, with the marked ayah glowing */
    /* Dec 29 (row 112): the card opens the mushaf on that page with the ayah lit; a surah read as text goes on as text */
    rr.href = byRib ? "/?ribbon=1#quran" : last.v === "text" ? "/surahs/" + SLUGS[last.s - 1] + "/#ayah-" + last.a : "/?place=1#quran"; if (byRib) rr.dataset.rib = "1";
    var title = rr.querySelector(".rr-title"), meta = rr.querySelector(".rr-meta"), bar = rr.querySelector(".rr-bar i");
    if (title) title.innerHTML = 'سورة ' + esc(NAMES[last.s - 1]);
    var kick = rr.querySelector(".rr-kicker"); if (kick) kick.textContent = byRib ? "قراءة · من الشريطة" : "قراءة";
    if (meta) meta.textContent = 'وقفت عند الآية ' + ard(last.a) + (last.p > 1 && last.v !== "text" ? ' · صفحة ' + ard(last.p) : '');
    if (bar) bar.style.width = (last.s / 114 * 100).toFixed(1) + "%";
    rr.setAttribute("aria-label", "كمّل سورة " + NAMES[last.s - 1] + " من الآية " + ard(last.a));
    rr.hidden = false;
    rr.addEventListener("click", function () { app.track && app.track("resume_reading", { from: "home" }); });
  })();

  /* «أيامك مع القرآن» (Mo, Dec 21 «اعملهم كلهم»): days in a row with a surah
     heard, a mushaf page opened or an ayah read, plus the last 7 days. Shown
     under the resume link only once there is at least one day. */
  (function quranDays() {
    var rr = document.getElementById("resumeRead"); if (!rr || document.getElementById("qdaysCard")) return;
    var days = store.get("qdays", []); if (!Array.isArray(days) || days.length < 2) return; // a first day alone is not news (Dec 23)
    var set = {}; days.forEach(function (k) { set[k] = 1; });
    var key = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    var back = function (n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
    var start = set[key(back(0))] ? 0 : (set[key(back(1))] ? 1 : -1), streak = 0;
    if (start >= 0) while (set[key(back(start + streak))]) streak++;
    var month = 0; for (var i = 0; i < 30; i++) if (set[key(back(i))]) month++;
    var dayNames = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"], dots = "";
    for (var j = 6; j >= 0; j--) { var dd = back(j), on = !!set[key(dd)];
      dots += '<span class="qd-dot' + (on ? " on" : "") + (j === 0 ? " today" : "") + '" title="' + dayNames[dd.getDay()] + '"><i></i></span>'; }
    /* Arabic count agreement (audit L1): يومين متتاليين، ٣–١٠ أيام متتالية، ١١+ يومًا متتاليًا */
    var daysRun = function (n) { return n === 2 ? "يومين متتاليين" : n <= 10 ? ard(n) + " أيام متتالية" : ard(n) + " يومًا متتاليًا"; };
    var head = streak > 1 ? daysRun(streak) : streak === 1 ? (start === 0 ? "اليوم الأول، واصل غدًا" : "واصل اليوم لتستمر السلسلة") : "ابدأ من اليوم";
    var sd = document.getElementById("scDays");
    if (sd) { /* the scene at the top of home carries it now (Dec 23), so no second card */
      document.getElementById("scDaysTx").textContent = streak > 1 ? daysRun(streak) : ard(month) + " من آخر ٣٠ يومًا";
      document.getElementById("scDaysBar").style.width = Math.round(month / 30 * 100) + "%";
      sd.setAttribute("aria-label", "أيامك مع القرآن: " + head + "، " + ard(month) + " من آخر ٣٠ يومًا");
      sd.hidden = false; return;
    }
    var el = document.createElement("section");
    el.id = "qdaysCard"; el.className = "qdays-card"; el.setAttribute("aria-label", "أيامك مع القرآن");
    /* «شجرتك» (row 58): one quiet line on what the flowers on the home tree mean, and where they are kept */
    el.dataset.tree = "1";
    el.innerHTML = '<div class="qd-txt"><b>أيامك مع القرآن</b><span>' + head + ' · ' + ard(month) + ' من آخر ٣٠ يومًا</span><small class="qd-tree">كل يوم تقرأ فيه تتفتح زهرة على شجرة الصفحة الرئيسية. تُحفظ على جهازك فقط، ومسح بيانات المتصفح يمسحها.</small></div><div class="qd-week" aria-hidden="true">' + dots + '</div>';
    rr.insertAdjacentElement("afterend", el);
  })();

  /* Dec 25, his audit («الصفحة الرئيسية مزدحمة»): what you were listening to, where you
     stopped reading and your days with the Quran sit in one card instead of three, right under
     the search. Nothing is removed; the three keep their ids, so the code that fills them is unchanged. */
  /* Dec 26 (his ask): the ayah he marked with the reading pen, one tap away, as a line in the same card. */
  (function stopMarkLine() {
    var rr = document.getElementById("resumeRead"); if (!rr || document.getElementById("stopMark")) return;
    if (rr.dataset.rib && !rr.hidden) return; /* the resume card already opens the ribbon's ayah */
    var list = store.get("ayahMarks", []); if (!Array.isArray(list)) return;
    var m = list.find(function (x) { return x && x.k === "stop"; }); if (!m || !m.s || !m.a || !NAMES[m.s - 1]) return;
    var a = document.createElement("a"); a.id = "stopMark"; a.className = "stop-mark";
    a.href = "/?ribbon=1#quran";
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5h8v19l-4-3.6-4 3.6z" fill="currentColor"/></svg><span>شريطة العلامة: سورة ' + esc(NAMES[m.s - 1]) + '، الآية ' + ard(m.a) + '</span>';
    rr.insertAdjacentElement("afterend", a);
    a.addEventListener("click", function () { app.track && app.track("stop_mark_open", { from: "home" }); });
  })();

  (function yourQuran() {
    var v = document.getElementById("v-radio"); if (!v || document.getElementById("hubYou")) return;
    var EN = document.documentElement.lang === "en", ids = ["sakinaContinue", "resumeRead", "stopMark", "qdaysCard"];
    var g = document.createElement("section");
    g.id = "hubYou"; g.className = "hub-you"; g.setAttribute("aria-label", EN ? "Your Quran" : "وردك مع القرآن");
    v.appendChild(g);
    function pull() {
      ids.forEach(function (id) { var e = document.getElementById(id); if (e && e.parentNode === v) g.appendChild(e); });
      var want = ids.map(function (id) { return document.getElementById(id); }).filter(function (e) { return e && e.parentNode === g; });
      var kids = Array.prototype.slice.call(g.children);
      if (want.some(function (e, i) { return kids[i] !== e; })) want.forEach(function (e) { g.appendChild(e); });
      var hide = !want.some(function (e) { return !e.hidden; });
      if (g.hidden !== hide) g.hidden = hide;
    }
    pull();
    new MutationObserver(pull).observe(v, { childList: true });
    new MutationObserver(pull).observe(g, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  })();

  /* Scene at the top of home (Dec 23, his pick from the Framer references):
     the sky follows the next prayer, and the glass cards mirror the next
     prayer (from the prayer bar) and the live radio (from the hero). */
  (function scene() {
    var sc = document.getElementById("hubScene"); if (!sc) return;
    var SKY = { Fajr: "isha", Asr: "day", Maghrib: "asr", Isha: "maghrib" };
    var hp = document.getElementById("hubPrayers");
    var touring = false;
    function sky() {
      if (touring) return;
      var n = hp && hp.querySelector(".hp.next"); if (!n) return;
      /* the hour is the prayer city's (data-now, minutes), not the device clock, so the sky matches the times shown */
      var nm = parseFloat(hp.dataset.now), hr = isNaN(nm) ? new Date().getHours() : Math.floor(nm / 60) % 24;
      var k = n.dataset.p, v = k === "Dhuhr" ? (hr < 7 ? "fajr" : "duha") : SKY[k];
      if (v && sc.dataset.sky !== v) sc.dataset.sky = v;
    }
    if (hp) { sky(); new MutationObserver(sky).observe(hp, { subtree: true, attributes: true, attributeFilter: ["class"] }); }
    /* Interactive (Dec 24, his ask): the hills and the sun move a little with the finger or
       the mouse and with scrolling; a tap on the sky runs through the day's skies and comes back
       to now; at night a star falls on a tap, and now and then on its own. Reduced motion: still. */
    var still = document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    var tourEl = document.getElementById("sceneTour");
    var NAMES_SKY = { fajr: "الفجر", duha: "الضحى", day: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "الليل" };
    function shoot() { if (still || sc.dataset.sky !== "isha") return; sc.classList.remove("shooting"); void sc.offsetWidth; sc.classList.add("shooting"); setTimeout(function () { sc.classList.remove("shooting"); }, 1200); }
    function tour() {
      if (touring) return; touring = true; shoot();
      var back = sc.dataset.sky, seq = ["fajr", "duha", "day", "asr", "maghrib", "isha"], i = 0;
      sc.classList.add("touring");
      (function step() {
        if (i < seq.length) { sc.dataset.sky = seq[i]; if (tourEl) tourEl.textContent = NAMES_SKY[seq[i]]; i++; setTimeout(step, still ? 700 : 950); return; }
        sc.dataset.sky = back; touring = false; sky();
        setTimeout(function () { sc.classList.remove("touring"); }, 400);
      })();
      if (app && app.track) app.track("scene_tour");
    }
    /* Dec 24 (his ask): a tap no longer changes the scene; the sky follows the prayer times by itself. */
    if (!still) {
      var raf = 0, px = 0, py = 0;
      var put = function () { raf = 0; sc.style.setProperty("--px", px.toFixed(3)); sc.style.setProperty("--py", py.toFixed(3)); };
      var ask = function () { if (!raf) raf = requestAnimationFrame(put); };
      addEventListener("scroll", function () { py = Math.max(0, Math.min(1, scrollY / 420)); ask(); }, { passive: true });
      setInterval(function () { if (!document.hidden && Math.random() < .6) shoot(); }, 14000);
    }
    var bar = document.getElementById("prayerBarText"), pt = document.getElementById("scNextTx"), pc = document.getElementById("hubPrayers");
    function prayer() {
      if (!bar || !pt) return;
      /* Dec 26 (his notes on the line above the strip): one phrase on one baseline: the prayer in the headline's
         face, a soft «بعد», then the time left in full words as the main figure. The clock time is not repeated
         here; it stays once, in the strip. At the adhan itself the line says so. */
      var src = bar.innerHTML, m = src.match(/^<b>([^<]*)<\/b>\s*([^<]*?)\s*<span class="at">/), h;
      var AR = function (n) { return String(n).replace(/\d/g, function (c) { return "٠١٢٣٤٥٦٧٨٩"[c]; }); };
      var en2 = function (t) { return +String(t).replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }); };
      var hrs = function (n) { return n === 1 ? "ساعة" : n === 2 ? "ساعتين" : n <= 10 ? AR(n) + " ساعات" : AR(n) + " ساعة"; };
      var mns = function (n) { return n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? AR(n) + " دقايق" : AR(n) + " دقيقة"; };
      var nowM = pc ? parseFloat(pc.dataset.now) : NaN, adhan = null;
      if (pc && !isNaN(nowM)) pc.querySelectorAll(".hp").forEach(function (e) { var t = e.dataset.t; if (!t || adhan) return; var q = t.split(":"), tm = +q[0] * 60 + +q[1]; if (nowM >= tm && nowM < tm + 2) adhan = (e.querySelector("b") || {}).textContent; });
      /* Dec 27 (row 56): at the adhan the line reads «حان الآن وقت الظهر» for its two minutes */
      if (adhan) h = '<span class="in">حان الآن وقت</span><b>' + adhan + '</b>';
      else if (m) {
        var t = m[2], hh = 0, mm = 0, a = t.match(/([٠-٩0-9]+)\s*س/), b = t.match(/([٠-٩0-9]+)\s*د/);
        if (a) hh = en2(a[1]); if (b) mm = en2(b[1]);
        var left = hh && mm ? hrs(hh) + " و" + mns(mm) : hh ? hrs(hh) : mns(Math.max(1, mm));
        h = '<b>' + m[1] + '</b><span class="in">بعد</span><span class="left">' + left + '</span>';
      } else h = src;
      if (pt.innerHTML !== h) pt.innerHTML = h;
      var pb = document.getElementById("prayerBar"), l = pb && pb.getAttribute("aria-label");
      if (pc) pc.removeAttribute("aria-label");
    }
    if (bar) { prayer(); new MutationObserver(prayer).observe(bar, { subtree: true, childList: true, characterData: true }); }
    var hero = document.getElementById("hero"), title = document.getElementById("heroTitle"), btn = document.getElementById("heroBtn");
    var now = document.getElementById("scNow"), lbl = document.getElementById("scNowLbl"), tx = document.getElementById("scNowTx"), lt = document.getElementById("sceneListenTx");
    function radio() {
      if (!hero) return;
      var on = hero.classList.contains("playing");
      if (now) {
        now.classList.toggle("on", on);
        lbl.textContent = on ? "على الهواء الآن" : "إذاعة اليوم";
        if (title && tx.textContent !== title.textContent) tx.textContent = title.textContent;
        now.setAttribute("aria-label", (on ? "إيقاف " : "تشغيل ") + tx.textContent);
      }
      var busy = !on && document.documentElement.dataset.player === "loading" && btn && btn.getAttribute("aria-busy") === "true";
      /* Row 129 (Dec 30, his motion reference): the sky's radio button shows the connection as it really is. While the
         station connects, two pairs of signal arcs close in on the dial's dot; when sound arrives they meet, the button
         springs once and the label slides to «إيقاف الإذاعة». It never says live before the player plays. Our own
         drawing and code; no motion with reduced motion. */
      var st = on ? "live" : busy ? "loading" : "idle", slp = document.getElementById("sceneListen"), prev = slp && slp.dataset.conn;
      if (slp && prev !== st) {
        if (st === "loading") slp.style.setProperty("min-width", Math.round(slp.getBoundingClientRect().width) + "px", "important"); else slp.style.removeProperty("min-width"); /* the button keeps its width while it connects */
        slp.dataset.conn = st; slp.classList.toggle("loading", st === "loading");
        if (lt) { lt.textContent = on ? "إيقاف الإذاعة" : busy ? "بيتصل…" : "شغّل الإذاعة"; if (prev) { lt.classList.remove("sl-in"); void lt.offsetWidth; lt.classList.add("sl-in"); } }
        var lsv = lt && lt.previousElementSibling;
        if (lsv && lsv.tagName.toLowerCase() === "svg") lsv.innerHTML = on ? '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>' : busy ? '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="sl-a sl-l" d="M8.6 9.2a4.6 4.6 0 0 0 0 6.6"/><path class="sl-a sl-r" d="M15.4 9.2a4.6 4.6 0 0 1 0 6.6"/><path class="sl-a sl-l sl-2" d="M5.4 6.6a8.6 8.6 0 0 0 0 11.8"/><path class="sl-a sl-r sl-2" d="M18.6 6.6a8.6 8.6 0 0 1 0 11.8"/></g><circle class="sl-dot" cx="12" cy="12.5" r="2.1"/>' : '<path d="M7 5v14l11.5-7z"/>';
        if (prev === "loading" && st === "live") { slp.classList.remove("sl-snap"); void slp.offsetWidth; slp.classList.add("sl-snap"); clearTimeout(radio.t); radio.t = setTimeout(function () { slp.classList.remove("sl-snap"); }, 800); }
      }
    }
    if (hero) {
      radio();
      new MutationObserver(radio).observe(hero, { attributes: true, attributeFilter: ["class"] });
      if (title) new MutationObserver(radio).observe(title, { subtree: true, childList: true, characterData: true });
      if (btn) new MutationObserver(radio).observe(btn, { attributes: true, attributeFilter: ["aria-busy"] });
    }
    /* Dec 24: the radio set shows under the stations while a station plays; from the sky's button,
       bring it into view once it starts, so the tap visibly turns the radio on. */
    var reveal = function () {
      if (!hero) return; var n = 0;
      (function wait() { if (hero.classList.contains("playing")) { var r = hero.getBoundingClientRect(); if (r.top > innerHeight - 80 || r.bottom < 0) hero.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" }); return; } if (++n < 40) setTimeout(wait, 250); })();
    };
    var play = function (from) { return function () { var was = hero && hero.classList.contains("playing"); app.track && app.track("scene_listen", { from: from }); if (btn) btn.click(); if (!was) reveal(); }; };
    if (now) now.addEventListener("click", play("card"));
    var sl = document.getElementById("sceneListen"); if (sl) sl.addEventListener("click", play("pill"));
  })();

  /* Station tuner (Dec 24, his ask: stations like a radio app, with motion): the dial's ticks
     slide as the strip scrolls, and the station under the needle grows. */
  (function tuner() {
    var row = document.getElementById("stations"), dial = document.getElementById("tuner"); if (!row || !dial) return;
    var raf = 0;
    /* Dec 24 (his pick from the «مجلس القرّاء» image, our own drawing): names on the dial with the
       red needle on the one in front, a dark-green panel under it, and an «على الهواء» card. */
    var names = document.createElement("div"); names.className = "tuner-names"; names.setAttribute("aria-hidden", "true");
    names.innerHTML = '<span class="tn tn-prev"></span><span class="tn tn-cur"></span><span class="tn tn-next"></span>';
    dial.appendChild(names);
    var stat = document.createElement("i"); stat.className = "tuner-static"; stat.setAttribute("aria-hidden", "true"); dial.appendChild(stat);
    var panel = document.createElement("div"); panel.className = "tuner-panel"; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "أدوات الإذاعة");
    /* Dec 24 (his ask): the tools get icons and a pressed look; pinned and timer show when they're on. */
    var IC = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    panel.innerHTML = '<button type="button" data-tp="fav" aria-pressed="false">' + IC('<path d="M12 17v5M8 3h8l-1 6 3 4H6l3-4z"/>') + '<span>تثبيت</span></button>' +
      '<button type="button" data-tp="share">' + IC('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>') + '<span>مشاركة</span></button>' +
      '<button type="button" data-tp="timer" aria-pressed="false">' + IC('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>') + '<span>مؤقت</span></button>';
    dial.insertAdjacentElement("afterend", panel);
    var air = document.createElement("div"); air.className = "on-air"; air.id = "onAir";
    air.innerHTML = '<span class="oa-art" aria-hidden="true"></span><div class="oa-copy"><span class="oa-kick"><i class="oa-dot" aria-hidden="true"></i><b class="oa-state">المحطة المختارة</b><span class="oa-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="oa-count" hidden></span></span><span class="oa-title"></span><small class="oa-sub"></small></div><button type="button" class="oa-go">استمع مباشرًا</button>';
    var head = document.getElementById("stationsHeading"); (head || dial).insertAdjacentElement(head ? "afterend" : "beforebegin", air);
    var focusCard = null, lastFocus = null, userTuned = false, want = null; var heard = {};
    /* Dec 27 (row 70): while a station plays, its name and state showed three times on home. With the «على الهواء» card
       on screen the mini player steps aside; it comes back as soon as the card scrolls away or another tab opens. */
    if ("IntersectionObserver" in window) {
      var airSeen = false, syncCap = function () {
        var i = app.info(), k = i.item && i.item.key || "", hide = airSeen && k.indexOf("st:") === 0 && document.body.dataset.activeView === "radio";
        if (document.documentElement.classList.contains("air-cap-off") !== hide) document.documentElement.classList.toggle("air-cap-off", hide);
      };
      new IntersectionObserver(function (es) { airSeen = es[0].isIntersecting; syncCap(); }, { threshold: .4 }).observe(air);
      setInterval(syncCap, 1500);
    }
    row.addEventListener("pointerdown", function () { userTuned = true; want = null; }, { passive: true }); row.addEventListener("wheel", function () { userTuned = true; want = null; }, { passive: true });
    function nameOf(c) { var h = c && c.querySelector("h3"); return h ? h.textContent.trim() : ""; }
    function stOf(c) { var b = c && c.querySelector("[data-st]"); return b ? b.dataset.st : ""; }
    function playing() { var i = app.info(); var k = i.item && i.item.key || ""; return k.indexOf("st:") === 0 && i.playing ? k.slice(3) : ""; }
    /* Row 9 (Dec 26): what the station is playing now, from the station's own published schedule. Cairo
       (misrquran.gov.eg) and Riyadh (Saudi Radio+) publish one; Abu Dhabi's official page lists the whole day as one
       block, so it shows the station only. data/schedules.json is refreshed a few times a day by a job. The card
       then reads programme first, then the station. */
    var SCHED = null, SCHED_AT = 0;
    function loadSched() {
      fetch("/data/schedules.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && j.stations) { SCHED = j.stations; SCHED_AT = +j.updated || 0; ask(); } }).catch(function () {});
    }
    function nowProg(st) {
      /* CX audit Dec 31 (14): a schedule not refreshed for 12 hours is not trusted; the card then shows the station only */
      var l = SCHED && SCHED[st], t = Date.now() / 1000; if (!l || (SCHED_AT && t - SCHED_AT > 12 * 3600)) return null;
      /* technical slots in the Cairo list (wave links and switches, a minute or two) mean nothing to a listener:
         during those the card shows the station only; titles are never changed */
      for (var i = 0; i < l.length; i++) if (l[i].s <= t && t < l[i].e) return /^(ربط|انفصال الموجات|التقاء الموجات|الموجات)/.test(l[i].t) ? null : l[i];
      return null;
    }
    /* the lock screen (ui-refresh.js) names the same programme as this card */
    window.sakinaNowProg = function (st) { var p = nowProg(st); return p ? { t: p.t, e: p.e } : null; };
    function hm(sec) { try { return new Date(sec * 1000).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
    setTimeout(loadSched, 1200); setInterval(loadSched, 30 * 60000); setInterval(function () { if (SCHED) ask(); }, 60000);
    function fitSep() {
      var sep = air.querySelector(".oa-sep"), till = air.querySelector(".oa-till");
      if (!sep || !till) return;
      sep.hidden = false;
      var a = sep.getClientRects()[0], b = till.getClientRects()[0];
      if (a && b && b.top > a.top + a.height / 2) sep.hidden = true;
    }
    window.addEventListener("resize", fitSep);
    function paintAir() {
      var on = playing(), ci = app.info(), ck = ci.item && ci.item.key || "", cued = !on && ck.indexOf("st:") === 0 && !userTuned ? ck.slice(3) : "";
      /* a station opened from a link is shown here as ready, not the first station on the dial */
      var card = (on || cued) ? row.querySelector('[data-st="' + (on || cued) + '"]') : null;
      card = card ? card.closest(".station-fav") || card : focusCard;
      var b = card && (card.matches("[data-st]") ? card : card.querySelector("[data-st]"));
      var full = b && b.dataset.key && window.SAKINA && SAKINA.STATIONS ? (SAKINA.STATIONS.find(function (x) { return "st:" + x.id === b.dataset.key; }) || {}).full : "";
      air.classList.toggle("live", !!on && ci.state === "playing");
      air.querySelector(".oa-title").textContent = full || nameOf(card) || "";
      var cnt = b && b.querySelector(".st-count"), txt = cnt && !cnt.hidden ? cnt.textContent.replace(/^\s*·\s*/, "") : "";
      var oc = air.querySelector(".oa-count"); oc.hidden = !txt; oc.textContent = txt;
      /* Dec 26 (his note «على الهواء مش مبين ايه شغال»): the streams carry no programme data, so the card says plainly
         which station it is and what state it is in; the dot and the bars move only while sound is really playing. */
      var mine = !!card && ck === "st:" + stOf(card), live = !!on && ci.state === "playing", err = ci.state === "error" && mine, load = !live && !err && mine && (ci.state === "loading" || !!on);
      if (live) heard[ck] = 1;
      var paused = !live && !err && !load && mine && !!heard[ck];
      var state = live ? "live" : load ? "loading" : err ? "error" : paused ? "paused" : "idle";
      air.dataset.state = state;
      air.querySelector(".oa-state").textContent = { live: "على الهواء الآن", loading: "جارٍ الاتصال…", error: "انقطع البث", paused: "متوقفة مؤقتًا", idle: cued ? "جاهزة للتشغيل" : "المحطة المختارة" }[state];
      oc.hidden = !txt || state !== "live";
      /* Dec 31 review: while this card is on screen the mini player steps aside (row 70), so the slow-start lines of
         row 68 («بيتحمّل» at 8 s, «جرّب إذاعة تانية» at 15 s) are said here too; before they only reached the hidden bar */
      var slow = state === "loading" ? +(document.documentElement.dataset.slow || 0) : 0;
      air.querySelector(".oa-sub").textContent = slow >= 3 ? "التحميل بطيء. لسه بنحاول، أو جرّب إذاعة تانية" : slow >= 2 ? "البث بيتحمّل، لحظات…" : { live: "تسمعها الآن بثًا مباشرًا", loading: "بنوصّل بالبث، لحظات", error: "تعذّر الوصول للبث، جرّب تاني", paused: "اضغط «كمّل» علشان ترجع للبث", idle: "اضغط «استمع» علشان تشغّلها" }[state];
      var pg = nowProg(stOf(card));
      air.classList.toggle("has-prog", !!pg);
      if (pg && slow < 2) {
        air.querySelector(".oa-title").textContent = pg.t;
        var sub = air.querySelector(".oa-sub"), till = document.createElement("span");
        /* CX audit Dec 31 (14): the programme is what the station's own schedule says, and the card says so */
        till.className = "oa-till"; till.textContent = "حتى " + hm(pg.e) + " حسب جدول الإذاعة";
        if (SCHED_AT) till.title = "آخر تحديث للجدول " + hm(SCHED_AT);
        sub.textContent = (full || nameOf(card)) + " "; sub.appendChild(till); /* the dot between them is drawn by CSS, only where both stand on one line */
        /* Dec 31 (his photo: «من القاهرة ·» alone at a line end): the dot is tied to the name and hidden when the time
           drops to the next line */
        var sep = document.createElement("span"); sep.className = "oa-sep"; sep.textContent = "\u00a0·";
        sub.textContent = full || nameOf(card); sub.appendChild(sep); sub.appendChild(document.createTextNode(" ")); sub.appendChild(till);
        fitSep();
      }
      var go = air.querySelector(".oa-go"); go.textContent = live ? "إيقاف" : load ? "إلغاء" : err ? "إعادة المحاولة" : paused ? "كمّل" : "استمع مباشرًا"; go.setAttribute("aria-pressed", String(live || load));
    }
    air.querySelector(".oa-go").addEventListener("click", function () {
      var on = playing(), ci = app.info(), ck = ci.item && ci.item.key || "", cued = !on && !userTuned && ck.indexOf("st:") === 0 ? ck.slice(3) : "", card = (on || cued) ? row.querySelector('[data-st="' + (on || cued) + '"]') : focusCard && focusCard.querySelector("[data-st]");
      if (card) card.click(); app.track && app.track("on_air_card", { st: on || stOf(focusCard) });
    });
    panel.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tp]"); if (!t || !focusCard) return;
      var k = t.dataset.tp, st = stOf(focusCard), nm = nameOf(focusCard);
      if (k === "fav") { var f = focusCard.querySelector(".fav-btn"); if (f) f.click(); setTimeout(ask, 50); }
      else if (k === "share") {
        var url = location.origin + "/?station=" + encodeURIComponent(st), text = "إذاعة القرآن الكريم من " + nm + " على سكينة";
        if (navigator.share) navigator.share({ title: text, text: text, url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { app.toast && app.toast("اتنسخ الرابط"); });
      } else if (k === "timer") {
        /* the timer is for this station (specialist review): it starts the station first if something else is
           loaded, then opens the timer choices right away */
        var info = app.info(), cur = info.item && info.item.key || "", want = "st:" + st;
        var openTimer = function () { var sb = document.getElementById("sleepBtn"); if (sb) sb.click();
          setTimeout(function () { var q = document.querySelector("#sheet .sleep-quick"); if (q) { var f = q.querySelector("[data-sleep], .chip, button:not(.sk-panel-x)"); if (f) f.focus({ preventScroll: true }); } }, 320); };
        /* Dec 30 (live check): opening the timer never starts or switches the radio; it times what plays now */
        openTimer();
      }
      app.track && app.track("tuner_panel", { act: k, st: st });
    });
    function mark() {
      raf = 0;
      dial.style.setProperty("--tune", (row.scrollLeft * -0.6).toFixed(1) + "px");
      var r = row.getBoundingClientRect(), rtl = getComputedStyle(row).direction === "rtl", edge = rtl ? r.right - 16 : r.left + 16, best = null, bd = 1e9;
      Array.prototype.forEach.call(row.children, function (c) {
        var b = c.getBoundingClientRect(), d = Math.abs((rtl ? b.right : b.left) - edge);
        if (d < bd) { bd = d; best = c; }
      });
      /* Dec 31 review: the last stations can't scroll up to the needle (the row ends first, on wide screens most of them),
         so a station picked by the arrows, a card or the dial's own names stays under the needle once the row can go no
         further, as long as its card is in view */
      var room = row.scrollWidth - row.clientWidth;
      if (want && want.parentElement === row && (room <= 1 || Math.abs(row.scrollLeft) >= room - 2)) {
        var wb = want.getBoundingClientRect(); if (wb.left >= r.left - 2 && wb.right <= r.right + 2) best = want;
      }
      Array.prototype.forEach.call(row.children, function (c) { c.classList.toggle("focus", c === best); });
      if (best) {
        focusCard = best;
        var kids = Array.prototype.slice.call(row.children), i = kids.indexOf(best);
        names.querySelector(".tn-prev").textContent = nameOf(kids[i - 1]);
        names.querySelector(".tn-cur").textContent = nameOf(best);
        names.querySelector(".tn-next").textContent = nameOf(kids[i + 1]);
        var fb = best.querySelector(".fav-btn"), fp = panel.querySelector('[data-tp="fav"]');
        if (fb) { var pr = fb.getAttribute("aria-pressed") === "true"; fp.setAttribute("aria-pressed", String(pr)); fp.querySelector("span").textContent = pr ? "مثبّتة" : "تثبيت"; }
        var sb = document.getElementById("sleepBtn"), tp = panel.querySelector('[data-tp="timer"]'), son = !!(sb && sb.classList.contains("on"));
        tp.setAttribute("aria-pressed", String(son)); tp.querySelector("span").textContent = son ? ((document.getElementById("sleepTxt") || {}).textContent || "مؤقت") : "مؤقت";
        /* the needle settles with a small spring and the new name fades in, each time the station under it changes */
        if (best !== lastFocus) {
          lastFocus = best; dial.dataset.st = stOf(best); air.dataset.st = stOf(best);
          dial.setAttribute("aria-valuenow", String(i + 1)); dial.setAttribute("aria-valuetext", nameOf(best));
          dial.classList.remove("tick"); void dial.offsetWidth; dial.classList.add("tick");
          /* a light tick on the phone for each station the needle passes while the dial is held */
          if (drag && drag.moved && !calm()) { try { if (navigator.vibrate) navigator.vibrate(6); } catch (er) {} }
        }
        paintAir();
      }
      /* moving bars on the playing card, and the needle glows while a station plays */
      row.querySelectorAll(".st").forEach(function (b) { if (!b.querySelector(".st-eq")) { var q = document.createElement("span"); q.className = "st-eq"; q.setAttribute("aria-hidden", "true"); q.innerHTML = "<i></i><i></i><i></i><i></i>"; b.appendChild(q); } });
      dial.classList.toggle("live", !!row.querySelector(".st.on"));
    }
    function ask() { if (!raf) raf = requestAnimationFrame(mark); }
    /* Dec 24 (his note: the dial said «اسحب المؤشر» but only the cards moved): the dial itself
       now drags the stations under the needle, a tap on a side name steps to it, and the arrow
       keys step one station. On release the nearest station settles under the needle. */
    function settle(card, smooth) {
      if (!card) return; want = card;
      var r = row.getBoundingClientRect(), b = card.getBoundingClientRect(), rtl = getComputedStyle(row).direction === "rtl";
      var d = rtl ? (b.right - (r.right - 16)) : (b.left - (r.left + 16));
      row.scrollTo({ left: row.scrollLeft + d, behavior: smooth && !(document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) ? "smooth" : "auto" }); ask();
    }
    /* row 117 (Dec 29, his note: moving the dial did not change the station, no motion, no effects): the dial tunes for
       real. When it settles on another station while the radio plays, that station plays; the needle sweeps, the scale
       flickers like a radio finding a signal and the phone ticks once for each station passed. Nothing starts when the
       radio was off: the dial then only picks which station «استمع مباشرًا» plays. */
    var tuneT = 0;
    function tuneSoon(wait) {
      clearTimeout(tuneT);
      tuneT = setTimeout(function () {
        mark(); var on = playing(), st = stOf(focusCard);
        if (!on || !st || st === on) return;
        dial.classList.remove("tuning"); void dial.offsetWidth; dial.classList.add("tuning");
        setTimeout(function () { dial.classList.remove("tuning"); }, 900);
        var b = focusCard.querySelector("[data-st]"); if (b) b.click();
        app.track && app.track("tuner_switch", { st: st });
      }, wait);
    }
    function step(n) { var kids = Array.prototype.slice.call(row.children), i = kids.indexOf(focusCard); settle(kids[Math.max(0, Math.min(kids.length - 1, i + n))], true); tuneSoon(650); }
    dial.tabIndex = 0; dial.removeAttribute("aria-hidden"); dial.setAttribute("role", "slider"); dial.setAttribute("aria-label", "اختار المحطة");
    dial.setAttribute("aria-valuemin", "1"); dial.setAttribute("aria-valuemax", String(row.children.length));
    var drag = null;
    dial.addEventListener("pointerdown", function (e) {
      var tn = e.target.closest(".tn-prev,.tn-next");
      drag = { x: e.clientX, sl: row.scrollLeft, moved: false, tn: tn, id: e.pointerId }; want = null;
      try { dial.setPointerCapture(e.pointerId); } catch (er) {}
      dial.classList.add("grab"); row.style.scrollSnapType = "none";
    });
    dial.addEventListener("pointermove", function (e) {
      if (!drag) return; var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (drag.moved) { row.scrollLeft = drag.sl - dx / 0.6; e.preventDefault(); }
    });
    function end() {
      if (!drag) return; var d = drag; drag = null;
      dial.classList.remove("grab"); row.style.scrollSnapType = "";
      if (!d.moved && d.tn) step(d.tn.classList.contains("tn-next") ? 1 : -1);
      else { mark(); settle(focusCard, true); if (d.moved) tuneSoon(420); }
      app.track && app.track("tuner_drag", { moved: d.moved });
    }
    dial.addEventListener("pointerup", end); dial.addEventListener("pointercancel", end);
    dial.addEventListener("keydown", function (e) {
      var rtl = getComputedStyle(row).direction === "rtl";
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); step((e.key === "ArrowLeft") === rtl ? 1 : -1); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); var b = focusCard && focusCard.querySelector("[data-st]"); if (b) b.click(); }
    });
    row.addEventListener("scroll", ask, { passive: true });
    /* Dec 24 (his ask: the dial still looked static): the needle leans with the movement and
       springs back when it stops, a soft light passes over the ticks now and then while the dial
       is on screen, the ticks nudge once the first time it's seen to show they move, and the
       panel buttons light up where they're pressed. All still with reduced motion. */
    var calm = function () { return document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
    var lastSL = row.scrollLeft, lastT = 0, leanT = 0;
    row.addEventListener("scroll", function () {
      if (calm()) return;
      var now = performance.now(), dt = Math.max(16, now - lastT), v = (row.scrollLeft - lastSL) / dt;
      lastSL = row.scrollLeft; lastT = now;
      dial.style.setProperty("--lean", Math.max(-14, Math.min(14, v * -9)).toFixed(1) + "deg");
      clearTimeout(leanT); leanT = setTimeout(function () { dial.style.setProperty("--lean", "0deg"); }, 120);
    }, { passive: true });
    var seen = false, onScreen = false;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      onScreen = es[0].isIntersecting;
      if (onScreen && !seen && !calm()) { seen = true; setTimeout(function () { dial.classList.remove("nudge"); void dial.offsetWidth; dial.classList.add("nudge"); }, 500); }
    }, { threshold: .6 }).observe(dial);
    setInterval(function () {
      if (calm() || !onScreen || document.hidden || dial.classList.contains("grab")) return;
      dial.classList.remove("shine"); void dial.offsetWidth; dial.classList.add("shine");
    }, 7000);
    panel.addEventListener("pointerdown", function (e) {
      var b = e.target.closest("button"); if (!b) return; var r = b.getBoundingClientRect();
      b.style.setProperty("--rx", (e.clientX - r.left) + "px"); b.style.setProperty("--ry", (e.clientY - r.top) + "px");
      b.classList.add("pressed"); setTimeout(function () { b.classList.remove("pressed"); }, 160);
    });
    addEventListener("resize", ask, { passive: true });
    new MutationObserver(ask).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-pressed", "hidden"], characterData: true });
    app.onChange(ask);
    new MutationObserver(ask).observe(document.documentElement, { attributes: true, attributeFilter: ["data-slow"] });
    /* Dec 31 review: the dial and the «على الهواء» picture follow the station that plays. A station started from the
       arrows, a card, the lock screen or a link used to leave the needle on the old one (it read «القاهرة» while
       Riyadh played). Only when the playing station changes, never while the dial is held, and nothing is started. */
    var followed = "";
    function follow() {
      var on = playing(); if (!on) { followed = ""; return; } if (on === followed || drag) return;
      if (!row.getClientRects().length) return; /* radio tab hidden: tried again when it shows */
      followed = on; if (stOf(focusCard) === on) return;
      var c = row.querySelector('[data-st="' + on + '"]'); while (c && c.parentElement !== row) c = c.parentElement;
      if (c) settle(c, true);
    }
    app.onChange(follow);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting) follow(); }).observe(row);
    document.addEventListener("sakina:sleepchange", ask);
    var sbtn = document.getElementById("sleepBtn"); if (sbtn) new MutationObserver(ask).observe(sbtn, { attributes: true, attributeFilter: ["class"] });
    mark();
  })();

  /* 3. Ayah of the day: a fixed list of short, self-contained ayat, one per day (72 since Dec 26; the text comes from the Uthmani Quran data, the list is only references). */
  var AYAT = [[2,255],[2,152],[2,186],[2,286],[3,8],[3,139],[3,190],[9,51],[10,62],[13,28],[14,7],[16,97],[17,80],[18,10],[18,46],[20,25],[20,114],[21,87],[24,35],[25,74],[29,69],[33,41],[39,53],[40,60],[48,4],[51,56],[55,13],[57,4],[59,22],[93,5],[94,5],[2,45],[2,153],[2,201],[3,26],[3,200],[11,115],[15,99],[23,118],[26,80],[27,62],[35,15],[50,16],[14,40],[17,24],[21,107],[25,63],[65,3],[2,156],[3,134],[3,173],[4,28],[6,162],[7,23],[7,56],[10,57],[12,86],[16,128],[17,82],[20,46],[26,62],[28,24],[33,56],[42,19],[47,7],[52,48],[55,60],[64,11],[67,2],[71,10],[89,27]];
  (function () {
    var card = $("#ayahDay"); if (!card) return;
    /* 103/225: the day follows the prayer city's clock, like the rest of the home; the ayah is read once when the page opens, so a card opened before midnight keeps its ayah. */
    var day = (function () { var tz = null; try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null"); } catch (e) {} try { var p = new Intl.DateTimeFormat("en-CA", { timeZone: tz || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-"); var d = Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); if (d > 0) return d; } catch (e) {} return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60e3) / 864e5); })();
    var ref = AYAT[day % AYAT.length], s = ref[0], a = ref[1], name = NAMES[s - 1];
    $("#ayahDayRef").innerHTML = "<b><span class=\"sr-only\">سورة </span>" + name + "</b> <small>الآية " + ard(a) + "</small>";
    var read = $("#ayahDayRead"); read.href = "/surahs/" + SLUGS[s - 1] + "/#ayah-" + a;
    getJSON("/quran-text/" + pad(s) + ".json", "qt" + s, 720).then(function (d) {
      var t = d.ayahs[a - 1] || "";
      if (a === 1 && s !== 1) t = t.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, "");
      $("#ayahDayText").textContent = t + " ﴿" + ard(a) + "﴾";
      $("#ayahDayPlay").disabled = false;
      /* the verse lights up line by line the first time it is seen */
      var tx = $("#ayahDayText"); if (!calm() && "IntersectionObserver" in window) new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { tx.classList.add("lit"); o.disconnect(); } }, { threshold: .3 }).observe(tx);
    }).catch(function () { $("#ayahDayText").textContent = "تعذّر تحميل الآية الآن."; });
    getJSON("https://api.alquran.cloud/v1/ayah/" + s + ":" + a + "/ar.muyassar", "tf" + s + ":" + a, 720).then(function (d) {
      var t = d && d.data && d.data.text; if (!t) return;
      var el = $("#ayahDayTafsir"); el.textContent = t; el.hidden = false;
      var more = document.getElementById("ayahDayMore"); if (more) more.hidden = false;
    }).catch(function () {});
    $("#ayahDayPlay").onclick = function () {
      var b = this; b.disabled = true;
      getJSON("https://api.alquran.cloud/v1/ayah/" + s + ":" + a + "/ar.alafasy", "au" + s + ":" + a, 720).then(function (d) {
        b.disabled = false;
        var url = d && d.data && d.data.audio; if (!url) throw new Error("no audio");
        app.playItems([{ kind: "file", key: "ayahday:" + s + ":" + a, title: "سورة " + name + " · الآية " + ard(a), sub: "مشاري العفاسي", eyebrow: "آية اليوم", url: url }], 0);
        app.track && app.track("ayah_of_day_play");
      }).catch(function () { b.disabled = false; app.toast && app.toast("تعذّر تشغيل الآية الآن"); });
    };
    var img = $("#ayahDayImg");
    (function waitTools(n) {
      if (window.sakinaTools && window.sakinaTools.ayahImage) { img.disabled = false; img.onclick = function () { window.sakinaTools.ayahImage(s, a, { daily: true }); }; return; }
      if (n < 40) setTimeout(function () { waitTools(n + 1); }, 250); else img.hidden = true;
    })(0);
  })();

  /* 226 (his note, Dec 26): the same ayah card follows the time of day by the city's prayer times, with no
     new card and the scene untouched. The ayah stays; the card's heading and its first button change:
     morning adhkar from Fajr to Dhuhr, the ayah through the day, evening adhkar from Maghrib, sleep adhkar
     from Isha + 60 min until Fajr; al-Kahf in Friday mode (Thursday Maghrib to Friday Maghrib); the day's
     wird only in Ramadan. */
  (function () {
    var card = $("#ayahDay"), hp = document.getElementById("hubPrayers"); if (!card || !hp) return;
    var head = $("#ayahDayTitle"), acts = card.querySelector(".dc-acts"), play = $("#ayahDayPlay");
    if (!head || !acts || !play) return;
    var go = document.createElement("a"); go.className = "dc-btn dc-main"; go.hidden = true; acts.insertBefore(go, acts.firstChild);
    /* Dec 26: the card keeps «آية اليوم» as its title in every state, so the ayah never reads as one of the adhkar;
       the time of day is a small line that belongs to the main button. */
    var note = document.createElement("p"); note.className = "dc-note"; note.hidden = true; acts.insertBefore(note, go);
    var MODES = {
      morning: ["حان وقت أذكار الصباح", "أذكار الصباح", "/?period=morning#adhkar"],
      evening: ["حان وقت أذكار المساء", "أذكار المساء", "/?period=evening#adhkar"],
      sleep: ["قبل أن تنام", "أذكار النوم", "/?period=sleep#adhkar"],
      kahf: ["سورة الكهف يوم الجمعة", "اقرأ سورة الكهف", "/surahs/al-kahf/"],
      wird: ["وردك في رمضان", "ورد اليوم", "/weekly-wird/"]
    };
    var mins = function (k) { var el = hp.querySelector('[data-p="' + k + '"]'), t = el && el.dataset.t; if (!t) return NaN; var m = /^(\d+):(\d+)/.exec(t); return m ? +m[1] * 60 + +m[2] : NaN; };
    function mode() {
      var now = parseFloat(hp.dataset.now), F = mins("Fajr"), D = mins("Dhuhr"), M = mins("Maghrib"), I = mins("Isha");
      if (isNaN(now) || isNaN(F) || isNaN(D) || isNaN(M) || isNaN(I)) return "";
      now = now % 1440;
      if (document.documentElement.dataset.jumuah) return "kahf";
      if (now >= F && now < D) return "morning";
      if (now >= M && now < I + 60) return "evening";
      if (now >= I + 60 || now < F) return "sleep";
      var sc = document.getElementById("hubScene");
      if (sc && sc.classList.contains("ramadan-now")) return "wird";
      return "";
    }
    var last = null;
    function paint() {
      var m = mode(); if (m === last) return; last = m;
      var md = MODES[m];
      head.textContent = "آية اليوم";
      note.textContent = md ? md[0] : ""; note.hidden = !md;
      card.dataset.mode = m || "ayah";
      if (md) { go.textContent = md[1]; go.href = md[2]; go.hidden = false; play.classList.remove("dc-main"); }
      else { go.hidden = true; play.classList.add("dc-main"); }
    }
    paint();
    new MutationObserver(paint).observe(hp, { subtree: true, attributes: true, attributeFilter: ["data-t", "data-now"] });
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-jumuah"] });
    setInterval(function () { if (!document.hidden) paint(); }, 60000);
  })();

  /* 4. Short clips: famous passages, played ayah by ayah in the chosen voice. */
  var VOICES = [["ar.alafasy", "مشاري العفاسي", "العفاسي"], ["ar.husary", "محمود خليل الحصري", "الحصري"], ["ar.minshawi", "محمد صديق المنشاوي", "المنشاوي"], ["ar.abdulbasitmurattal", "عبد الباسط عبد الصمد", "عبد الباسط"]];
  var CLIPS = [
    ["kursi", "آية الكرسي", 2, 255, 255], ["baqarah-end", "خواتيم سورة البقرة", 2, 285, 286], ["kahf-start", "أول سورة الكهف", 18, 1, 10],
    ["imran-end", "خواتيم آل عمران", 3, 190, 200], ["nur", "آية النور", 24, 35, 35], ["rahman-servants", "صفات عباد الرحمن", 25, 63, 77],
    ["luqman", "وصايا لقمان لابنه", 31, 12, 19], ["hashr-end", "آخر سورة الحشر", 59, 21, 24], ["tawbah-end", "آخر سورة التوبة", 9, 128, 129], ["musa-dua", "دعاء موسى عليه السلام", 20, 25, 35]
  ];
  (function () {
    var list = $("#clipList"), vbox = $("#clipVoices"); if (!list || !vbox) return;
    var voice = store.get("clipVoice", "ar.alafasy");
    if (!VOICES.some(function (v) { return v[0] === voice; })) voice = "ar.alafasy";
    function paintVoices() {
      vbox.innerHTML = VOICES.map(function (v) { return '<button type="button" class="chip" data-voice="' + v[0] + '" aria-pressed="' + (v[0] === voice) + '">' + v[2] + '</button>'; }).join("");
    }
    paintVoices();
    vbox.onclick = function (e) { var b = e.target.closest("[data-voice]"); if (!b) return; voice = b.dataset.voice; store.set("clipVoice", voice); paintVoices(); };
    list.innerHTML = CLIPS.map(function (c) {
      var n = c[4] - c[3] + 1;
      return '<button type="button" class="hub-clip" role="listitem" data-clip="' + c[0] + '"><span class="hub-clip-play">' + PLAY + '</span><span class="hub-clip-tx"><b>' + esc(c[1]) + '</b><small>سورة ' + NAMES[c[2] - 1] + ' · ' + (n === 1 ? "آية واحدة" : n === 2 ? "آيتان" : ard(n) + (n <= 10 ? " آيات" : " آية")) + '</small></span></button>';
    }).join("");
    function curClip() { var i = app.info(); var k = i.item && i.item.key || ""; return k.indexOf("clip:") === 0 ? { id: k.split(":")[1], playing: i.playing } : null; }
    function paintOn() {
      var c = curClip();
      list.querySelectorAll(".hub-clip").forEach(function (b) {
        var on = !!(c && c.id === b.dataset.clip);
        b.classList.toggle("on", on);
        b.querySelector(".hub-clip-play").innerHTML = on && c.playing ? PAUSE : PLAY;
      });
    }
    app.onChange(paintOn);
    list.onclick = function (e) {
      var b = e.target.closest("[data-clip]"); if (!b) return;
      var c = curClip(); if (c && c.id === b.dataset.clip) { app.toggle(); return; }
      var clip = CLIPS.filter(function (x) { return x[0] === b.dataset.clip; })[0], v = VOICES.filter(function (x) { return x[0] === voice; })[0];
      var n = clip[4] - clip[3] + 1;
      b.disabled = true;
      getJSON("https://api.alquran.cloud/v1/surah/" + clip[2] + "/" + v[0] + "?offset=" + (clip[3] - 1) + "&limit=" + n, "cl:" + clip[0] + ":" + v[0], 720).then(function (d) {
        b.disabled = false;
        var ay = (d && d.data && d.data.ayahs) || []; if (!ay.length) throw new Error("empty");
        var items = ay.map(function (x, i) {
          return { kind: "file", key: "clip:" + clip[0] + ":" + v[0] + ":" + i, title: clip[1] + " · الآية " + ard(x.numberInSurah), sub: v[1], eyebrow: "مقاطع مختارة · سورة " + NAMES[clip[2] - 1], url: x.audio };
        });
        app.playItems(items, 0);
        app.track && app.track("clip_play", { item_name: clip[1], reciter: v[1] });
      }).catch(function () { b.disabled = false; app.toast && app.toast("تعذّر تشغيل المقطع الآن"); });
    };
  })();

  /* 5. «يستمعون الآن»: about once a minute while the page is visible. */
  (function () {
    var FN = "https://jwkqgjhvblgocgqisdsi.supabase.co/functions/v1/listeners";
    var sid = store.get("listenSid", "");
    if (!/^[a-z0-9]{12,40}$/.test(sid)) { sid = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, "").slice(0, 20); store.set("listenSid", sid); }
    var counts = null, total = 0, fails = 0, timer = 0, lastSt = "";
    var word = function (n) { return n === 1 ? "يستمع الآن" : n === 2 ? "يستمعان الآن" : "يستمعون الآن"; };
    function curStation() { var i = app.info(); var k = i.item && i.item.key || ""; return k.indexOf("st:") === 0 && i.playing ? k.slice(3) : ""; }
    function paint() {
      document.querySelectorAll("#stations [data-st]").forEach(function (b) {
        var sp = b.querySelector(".st-count");
        if (!sp) { sp = document.createElement("span"); sp.className = "st-count"; b.appendChild(sp); } /* Dec 24 (his ask): its own line with a live dot, not cut off inside the note */ // inside the note line, so it never wraps into its own column (Dec 23)
        var n = counts && counts[b.dataset.st] || 0;
        /* Audit L2: «١ يستمع الآن» reads weak (often it is you), so a count shows from ٢. */
        sp.hidden = n < 2; sp.textContent = n >= 2 ? ard(n) + " " + word(n) : "";
      });
      var t = $("#stTotal"); if (t) { t.hidden = total < 2; t.textContent = total >= 2 ? ard(total) + " " + word(total) : ""; }
      /* Dec 24 (his ask): the playing station's count on the player too, not only on the home cards. */
      var st = curStation(), n = st && counts ? (counts[st] || 0) : 0;
      ["#capSub", "#shSub"].forEach(function (q) { var e = $(q); if (!e) return; if (n >= 2) e.dataset.live = "· " + ard(n) + " " + word(n); else delete e.dataset.live; });
    }
    function ping() {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      var st = curStation(); lastSt = st;
      fetch(FN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(st ? { sid: sid, st: st } : { sid: sid }), keepalive: true })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { fails = 0; counts = d.counts || {}; total = d.total || 0; paint(); })
        .catch(function () { fails++; counts = null; total = 0; paint(); })
        .then(function () { timer = setTimeout(ping, fails ? Math.min(600e3, 60e3 * Math.pow(2, fails)) : 60e3); });
    }
    app.onChange(function () { var st = curStation(); if (st !== lastSt) ping(); else paint(); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") ping(); });
    var stations = $("#stations"); if (stations && window.MutationObserver) new MutationObserver(function () { if (counts) paint(); }).observe(stations, { childList: true });
    setTimeout(ping, 1500);
  })();
})();

/* Dec 24: the home scene, alive (headline by time, sun and moon by the clock, tilt, continue buttons, prayer ring). */
(function () { if (!document.getElementById("hubScene")) return; var s = document.createElement("script"); s.src = "/scene-alive.js?v=e1df0101"; s.defer = true; document.head.appendChild(s); })();
