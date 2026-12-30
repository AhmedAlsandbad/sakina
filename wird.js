/* Sakina weekly wird (ورد أسبوعي) — original implementation.
   Local-only plan: pick a weekly amount (juz/pages/surahs), get a daily
   portion, tick days off, repetition counter, streak shared with the
   memorization quiz (sakina:quiz). No account. Hafs/Madinah mushaf pages. */
(function () {
  "use strict";
  var root = document.getElementById("wirdApp");
  if (!root) return;
  var EN = document.documentElement.lang === "en";
  var JUZ_PAGE = [1, 22, 42, 63, 82, 102, 122, 142, 162, 182, 202, 222, 242,
    262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 503, 522, 542, 562, 582];
  var SURAHS = [
    ["al-kahf", "الكهف", "Al-Kahf"], ["maryam", "مريم", "Maryam"],
    ["ya-sin", "يس", "Ya-Sin"], ["ar-rahman", "الرحمن", "Ar-Rahman"],
    ["al-waqiah", "الواقعة", "Al-Waqi'ah"], ["al-mulk", "الملك", "Al-Mulk"],
    ["al-ikhlas", "الإخلاص والمعوذتان", "Al-Ikhlas & Al-Mu'awwidhat"]];
  var PLANS = EN ? [
    ["juz1", "1 juz a week", 20], ["juz3", "3 juz a week", 60],
    ["juz7", "7 juz a week (khatma in ~a month)", 140],
    ["pages", "5 pages a day", 35], ["surahs", "A surah a day", 0]
  ] : [
    ["juz1", "جزء في الأسبوع", 20], ["juz3", "٣ أجزاء في الأسبوع", 60],
    ["juz7", "٧ أجزاء في الأسبوع (ختمة في شهر تقريبًا)", 140],
    ["pages", "٥ صفحات يوميًا", 35], ["surahs", "سورة كل يوم", 0]
  ];
  var T = EN ? {
    pick: "Choose your weekly wird", startJuz: "Start from juz", create: "Start this week",
    today: "Today's portion", pages: "Mushaf pages", open: "Open in the Madinah Mushaf",
    readSurah: "Read the surah", done: "Done for today", undone: "Mark not done",
    week: "Your week", counter: "Repetition counter", reset: "Reset",
    streak: "day streak", newWeek: "Start a new week", change: "Change plan",
    ofWeek: "of the week done", dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    planLabel: "Plan", fromPage: "from page",
    share: "Share wird card", whatsapp: "WhatsApp",
    reminder: "Daily wird reminder", progress: "My progress",
    cardTitle: "Weekly Quran Wird",
    cardText: function (done, pct) { return "My weekly wird: " + done + "/7 days done (" + pct + "%) with Sakina Quran"; },
    streakLine: function (n) { return n + "-day streak"; },
    doneLine: function (done) { return done + " of 7 days done"; },
    shared: "Shared.", downloaded: "Card downloaded as a PNG — send it anywhere, including WhatsApp."
  } : {
    pick: "اختر وردك الأسبوعي", startJuz: "ابدأ من الجزء", create: "ابدأ هذا الأسبوع",
    today: "ورد اليوم", pages: "صفحات المصحف", open: "افتح في المصحف المدني",
    readSurah: "اقرأ السورة", done: "أنجزت ورد اليوم", undone: "إلغاء الإنجاز",
    week: "أسبوعك", counter: "عدّاد التكرار", reset: "تصفير",
    streak: "أيام متتالية", newWeek: "ابدأ أسبوعًا جديدًا", change: "غيّر الخطة",
    ofWeek: "من الأسبوع أُنجز", dayNames: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    planLabel: "الخطة", fromPage: "من صفحة",
    share: "شارك بطاقة الورد", whatsapp: "واتساب",
    reminder: "تذكير الورد اليومي", progress: "تقدمي",
    cardTitle: "الورد الأسبوعي للقرآن الكريم",
    cardText: function (done, pct) { return "وردي الأسبوعي: أنجزت " + num(done) + " من ٧ أيام (" + num(pct) + "٪) مع سكينة قرآن"; },
    streakLine: function (n) { return "سلسلة " + num(n) + " يوم"; },
    doneLine: function (done) { return "أنجزت " + num(done) + " من ٧ أيام"; },
    shared: "تمت المشاركة.", downloaded: "نُزّلت البطاقة صورة PNG — أرسلها أينما شئت، ومنها واتساب."
  };

  var ARD = "٠١٢٣٤٥٦٧٨٩";
  function num(n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return ARD[d]; }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function dstr(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  /* weekStart is unpadded (2026-12-9): new Date(that + "T00:00:00") is
     Invalid in Chrome, which broke portions on single-digit days. */
  function parseDay(str) { var a = String(str || "").split("-").map(Number);
    return a.length === 3 && a[0] ? new Date(a[0], a[1] - 1, a[2]) : new Date(NaN); }
  function load() {
    try { return JSON.parse(localStorage.getItem("sakina:wird") || "null"); }
    catch (e) { return null; }
  }
  function save(w) { try { localStorage.setItem("sakina:wird", JSON.stringify(w)); } catch (e) {} }
  var wird = load();
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  /* one day format for the streak shared with the quiz (sakina:quiz): padded
     YYYY-MM-DD, compared by day number so old unpadded values still match */
  function iso(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function dayNo(str) { var d = parseDay(str); return isNaN(d) ? null : Math.round(d.getTime() / 86400000); }
  /* Auto-rollover: returning after the week ends used to show day 7 forever
     and ticking wrote dates outside the week. Advance whole elapsed weeks
     (start page moves on, done clears, streak/counter history kept).
     Runs after JUZ_N/weekTotal exist (it ran before them and the page hung
     on «جارٍ تجهيز الورد…» from the second week on), and again when the page
     comes back after midnight. */
  function rollover() {
    if (!wird || !wird.weekStart) return false;
    var _ws = parseDay(wird.weekStart), _now = new Date();
    _now.setHours(0, 0, 0, 0);
    if (isNaN(_ws)) return false;
    var _weeks = Math.floor((_now - _ws) / 604800000);
    if (_weeks < 1) return false;
    for (var _w = 0; _w < _weeks; _w++) { var _total = weekTotal(); if (!_total) break; wird.startPage = ((wird.startPage - 1 + _total) % 604) + 1; }
    _ws.setDate(_ws.getDate() + _weeks * 7);
    wird.weekStart = dstr(_ws); wird.done = {};
    save(wird);
    return true;
  }

  function touchStreak() {
    try {
      var s = JSON.parse(localStorage.getItem("sakina:quiz") || "{}");
      var now = new Date(), t = iso(now), tn = dayNo(t);
      if (dayNo(s.lastDay) !== tn) {
        var prev = { streak: s.streak || 0, best: s.best || 0, lastDay: s.lastDay || "", day: t };
        s.streak = dayNo(s.lastDay) === tn - 1 ? (s.streak || 0) + 1 : 1;
        s.best = Math.max(s.best || 0, s.streak);
        s.lastDay = t;
        s.wirdPrev = prev;
        localStorage.setItem("sakina:quiz", JSON.stringify(s));
      }
      return s.streak || 0;
    } catch (e) { return 0; }
  }
  /* unticking today takes back the streak day the tick added, unless the
     quiz was also answered today (then the day still counts) */
  function untouchStreak() {
    try {
      var s = JSON.parse(localStorage.getItem("sakina:quiz") || "{}");
      var t = iso(new Date());
      var p = s.wirdPrev;
      if (!p || p.day !== t || dayNo(s.lastDay) !== dayNo(t)) return;
      if (dayNo(s.day) === dayNo(t) && s.dayCount > 0) return;
      s.streak = p.streak; s.best = p.best; s.lastDay = p.lastDay; delete s.wirdPrev;
      localStorage.setItem("sakina:quiz", JSON.stringify(s));
    } catch (e) {}
  }
  function streakNow() {
    try { return JSON.parse(localStorage.getItem("sakina:quiz") || "{}").streak || 0; }
    catch (e) { return 0; }
  }

  function planPages(kind) {
    for (var i = 0; i < PLANS.length; i++) if (PLANS[i][0] === kind) return PLANS[i][2];
    return 20;
  }
  function planLabel(kind) {
    for (var i = 0; i < PLANS.length; i++) if (PLANS[i][0] === kind) return PLANS[i][1];
    return kind;
  }
  /* juz plans follow the real juz boundaries of the Madinah mushaf (each juz starts at the top of its
     page in JUZ_PAGE), not a fixed 20 pages, so a week ends exactly where a juz ends (specialist review) */
  var JUZ_N = { juz1: 1, juz3: 3, juz7: 7 };
  function weekTotal(w) {
    w = w || wird;
    var n = JUZ_N[w.kind]; if (!n) return planPages(w.kind);
    var j = 0; for (var k = 0; k < 30; k++) if (JUZ_PAGE[k] <= w.startPage) j = k;
    var endJ = j + n, end = endJ < 30 ? JUZ_PAGE[endJ] - 1 : 604;
    var total = end - w.startPage + 1;
    if (endJ > 30) total += JUZ_PAGE[endJ - 30] - 1;
    return total;
  }
  // 7 daily portions starting at wird.weekStart (a date string)
  function portions() {
    var out = [], start = parseDay(wird.weekStart);
    /* balanced split: the remainder goes one page each to the first days, so
       juz 30 (23 pages) is 4,4,3,3,3,3,3 and day 7 no longer reads «2–604» */
    var total = weekTotal(), base = Math.floor(total / 7), extra = total % 7, off = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(start); d.setDate(d.getDate() + i);
      if (wird.kind === "surahs") {
        out.push({ date: dstr(d), day: d.getDay(), surah: SURAHS[i] });
      } else {
        var len = base + (i < extra ? 1 : 0);
        if (len < 1) len = 1;
        var from = ((wird.startPage - 1 + off) % 604) + 1;
        var to = ((wird.startPage - 1 + off + len - 1) % 604) + 1;
        off += len;
        out.push({ date: dstr(d), day: d.getDay(), from: from, to: to });
      }
    }
    return out;
  }

  function cardText(doneCount, pct) {
    var url = "sakinaquran.net" + (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/weekly-wird/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/weekly-wird/");
    return T.cardText(doneCount, pct) + " — https://" + url;
  }
  function cardOpts(doneCount, pct, todayP) {
    var url = "sakinaquran.net" + (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/weekly-wird/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/weekly-wird/");
    var portion = todayP.surah ? (EN ? todayP.surah[2] : todayP.surah[1])
      : T.pages + " " + todayP.from + "–" + todayP.to;
    return {
      brand: EN ? "Sakina Quran" : "سكينة قرآن",
      title: T.cardTitle,
      big: pct + "%",
      sub: T.today + ": " + portion,
      lines: [planLabel(wird.kind), T.doneLine(doneCount), T.streakLine(streakNow())],
      pct: pct,
      url: url,
      text: cardText(doneCount, pct),
      filename: "sakina-wird.png",
      rtl: !EN
    };
  }

  function reminderHtml() {
    return '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="wirdReminder">' +
      T.reminder + '</button><a class="quiz-repeat quiz-wa" href="' +
      (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/progress/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/progress/") + '">' + T.progress + "</a></div>";
  }
  function bindReminder() {
    var b = document.getElementById("wirdReminder");
    if (!b) return;
    b.addEventListener("click", function () {
      if (window.SakinaReminders && window.SakinaReminders.showSettings) {
        window.SakinaReminders.showSettings();
      } else {
        location.href = (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/" : "/") + "?reminders=1";
      }
    });
  }

  function renderSetup() {
    var juzOpts = "", curJ = 1, curKind = wird && wird.kind;
    if (wird && wird.startPage) for (var k = 0; k < 30; k++) if (JUZ_PAGE[k] <= wird.startPage) curJ = k + 1;
    var hasKind = PLANS.some(function (p) { return p[0] === curKind; });
    for (var j = 1; j <= 30; j++)
      juzOpts += '<option value="' + j + '"' + (j === curJ ? " selected" : "") + ">" + num(j) + "</option>";
    root.innerHTML =
      '<div class="quiz-card"><p class="quiz-label">' + T.pick + "</p>" +
      '<div class="quiz-chips" role="radiogroup" aria-label="' + esc(T.pick) + '">' +
      PLANS.map(function (p, i) {
        return '<button type="button" class="quiz-chip" data-plan="' + p[0] +
          '" role="radio" aria-checked="' + (hasKind ? p[0] === curKind : i === 0) + '">' + esc(p[1]) + "</button>";
      }).join("") + "</div>" +
      '<p class="quiz-label"><label for="wirdJuz">' + T.startJuz + '</label></p>' +
      '<select id="wirdJuz" class="wird-select">' + juzOpts + "</select>" +
      '<button type="button" class="quiz-start" id="wirdCreate">' + T.create + "</button>" +
      reminderHtml() + "</div>";
    root.querySelectorAll("[data-plan]").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll("[data-plan]").forEach(function (x) {
          x.setAttribute("aria-checked", x === b ? "true" : "false");
        });
      });
    });
    bindReminder();
    document.getElementById("wirdCreate").addEventListener("click", function () {
      var kind = root.querySelector('[data-plan][aria-checked="true"]').dataset.plan;
      var juz = +document.getElementById("wirdJuz").value;
      /* changing the plan keeps the ticks and the repeat counter already
         recorded (they were wiped with no warning); only the plan restarts today */
      var old = wird || {};
      wird = { kind: kind, startPage: JUZ_PAGE[juz - 1], weekStart: dstr(new Date()),
               done: old.done || {}, counter: old.counter || {} };
      save(wird); renderWeek();
    });
  }

  function portionHtml(p) {
    if (p.surah) {
      var href = (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/surahs/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/surahs/") + p.surah[0] + "/";
      if (p.surah[0] === "al-ikhlas") {
        var base = EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/surahs/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/surahs/";
        return "<strong>" + esc(EN ? p.surah[2] : p.surah[1]) + "</strong> · " +
          [["al-ikhlas", "الإخلاص", "Al-Ikhlas"], ["al-falaq", "الفلق", "Al-Falaq"], ["an-nas", "الناس", "An-Nas"]]
            .map(function (x) { return '<a href="' + base + x[0] + '/">' + esc(EN ? x[2] : x[1]) + "</a>"; }).join(" · ");
      }
      return "<strong>" + esc(EN ? p.surah[2] : p.surah[1]) + '</strong> · <a href="' +
        href + '">' + T.readSurah + "</a>";
    }
    return "<strong>" + T.pages + " " + num(p.from) + "–" + num(p.to) + '</strong> · <a href="' +
      (EN ? "/AhmedAlsandbad/sakina/preview-dec29-quiz/en/mushaf/" : "/AhmedAlsandbad/sakina/preview-dec29-quiz/mushaf/") + "?page=" + p.from + '">' + T.open + "</a>";
  }

  function renderWeek() {
    var ps = portions(), today = dstr(new Date());
    var doneCount = ps.filter(function (p) { return wird.done[p.date]; }).length;
    var pct = Math.round(doneCount / 7 * 100);
    var circ = 2 * Math.PI * 34;
    var todayP = ps.filter(function (p) { return p.date === today; })[0] || ps[6];
    var counter = wird.counter[today] || 0;
    root.innerHTML =
      '<div class="quiz-card quiz-welcome wird-head"><div class="wird-ring" role="img" aria-label="' +
      num(pct) + (EN ? "% " : "٪ ") + esc(T.ofWeek) + '"><svg viewBox="0 0 80 80" width="80" height="80">' +
      '<circle cx="40" cy="40" r="34" class="wird-ring-bg"/>' +
      '<circle cx="40" cy="40" r="34" class="wird-ring-fg" stroke-dasharray="' + circ +
      '" stroke-dashoffset="' + (circ * (1 - pct / 100)) + '"/></svg>' +
      "<strong>" + pct + "%</strong></div><div>" +
      '<p class="quiz-hello">' + T.today + "</p><p>" + portionHtml(todayP) + "</p>" +
      '<p class="quiz-ref">' + T.planLabel + ": " + esc(planLabel(wird.kind)) +
      (wird.kind === "surahs" ? "" : " · " + T.fromPage + " " + num(wird.startPage)) +
      " · <strong>" + num(streakNow()) + "</strong> " + T.streak + "</p></div></div>" +
      '<div class="quiz-card"><p class="quiz-label">' + T.week + '</p><div class="wird-week">' +
      ps.map(function (p) {
        var isToday = p.date === today, isDone = !!wird.done[p.date];
        return '<button type="button" class="wird-day' + (isDone ? " is-done" : "") +
          (isToday ? " is-today" : "") + '" data-date="' + p.date + '" aria-pressed="' + isDone +
          '"><span>' + T.dayNames[p.day] + "</span><small>" +
          (p.surah ? esc(EN ? p.surah[2] : p.surah[1]) : num(p.from) + "–" + num(p.to)) +
          "</small><b>" + (isDone ? "✓" : "") + "</b></button>";
      }).join("") + "</div>" +
      '<button type="button" class="quiz-start" id="wirdDone">' +
      (wird.done[today] ? T.undone : T.done) + "</button>" +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="wirdCounter">' +
      T.counter + ': <strong id="wirdCounterN">' + num(counter) + "</strong></button>" +
      '<button type="button" class="quiz-repeat" id="wirdReset">' + T.reset + "</button></div>" +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="wirdNew">' +
      T.newWeek + '</button><button type="button" class="quiz-repeat" id="wirdChange">' +
      T.change + "</button></div>" +
      '<img class="quiz-card-preview" id="wirdCardPreview" alt="' + esc(T.share) + '" hidden>' +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="wirdShare">' +
      T.share + '</button><a class="quiz-repeat quiz-wa" id="wirdWhatsApp" href="' +
      "https://wa.me/?text=" + encodeURIComponent(cardText(doneCount, pct)) +
      '" target="_blank" rel="noopener noreferrer">' + T.whatsapp + "</a></div>" +
      '<p class="quiz-ref" id="wirdShareStatus" aria-live="polite"></p>' + reminderHtml() + "</div>";

    bindReminder();
    function toggle(date) {
      /* the page may have stayed open past midnight: never record on the old day */
      if (dstr(new Date()) !== today) { rollover(); renderWeek(); return; }
      if (wird.done[date]) { delete wird.done[date]; if (date === today) untouchStreak(); }
      else { wird.done[date] = 1; if (date === today) touchStreak(); }
      save(wird); renderWeek();
    }
    root.querySelectorAll(".wird-day").forEach(function (b) {
      b.addEventListener("click", function () { toggle(b.dataset.date); });
    });
    document.getElementById("wirdDone").addEventListener("click", function () { toggle(today); });
    document.getElementById("wirdCounter").addEventListener("click", function () {
      if (dstr(new Date()) !== today) { rollover(); renderWeek(); return; }
      wird.counter[today] = (wird.counter[today] || 0) + 1;
      save(wird);
      document.getElementById("wirdCounterN").textContent = num(wird.counter[today]);
    });
    document.getElementById("wirdReset").addEventListener("click", function () {
      wird.counter[today] = 0; save(wird);
      document.getElementById("wirdCounterN").textContent = "0";
    });
    document.getElementById("wirdNew").addEventListener("click", function () {
      var total = weekTotal();
      if (total) wird.startPage = ((wird.startPage - 1 + total) % 604) + 1;
      wird.weekStart = today; wird.done = {};
      save(wird); renderWeek();
    });
    document.getElementById("wirdChange").addEventListener("click", renderSetup);
    document.getElementById("wirdShare").addEventListener("click", function () {
      var opts = cardOpts(doneCount, pct, todayP);
      var status = document.getElementById("wirdShareStatus");
      if (window.SakinaShareCard) {
        window.SakinaShareCard.render(opts).then(function (blob) {
          var img = document.getElementById("wirdCardPreview");
          if (img) { img.src = URL.createObjectURL(blob); img.hidden = false; }
        }).catch(function () {});
        window.SakinaShareCard.share(opts).then(function (how) {
          if (status) status.textContent =
            how === "shared" ? T.shared : how === "downloaded" ? T.downloaded : "";
        });
      } else if (navigator.share) {
        navigator.share({ text: opts.text }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(opts.text);
      }
    });
  }

  rollover();
  if (wird && wird.kind) renderWeek(); else renderSetup();
  /* back from the background on a new day: roll the week and redraw today */
  var shownDay = dstr(new Date());
  function recheckDay() {
    if (document.visibilityState === "hidden") return;
    var d = dstr(new Date());
    if (d === shownDay) return;
    shownDay = d;
    if (wird && wird.kind && document.getElementById("wirdDone")) { rollover(); renderWeek(); }
  }
  document.addEventListener("visibilitychange", recheckDay);
  window.addEventListener("pageshow", recheckDay);
  window.addEventListener("focus", recheckDay);
})();
