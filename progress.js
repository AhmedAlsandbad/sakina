/* Sakina unified progress dashboard (/AhmedAlsandbad/sakina/preview-fix-quran-2/progress/, /en/progress/).
   Read-only view over what already lives on this device — weekly wird
   (sakina:wird), memorization quiz + SRS (sakina:quiz), adhkar counters
   (sakina:seoAdhkar:<path> per page, sakina:tasbih), listening history
   (sakina:history / sakina:lastItem) and the mushaf page
   (sakina:mushafPage). No account, nothing is sent anywhere. */
(function () {
  "use strict";
  var root = document.getElementById("progressApp");
  if (!root) return;
  var EN = document.documentElement.lang === "en";
  var T = EN ? {
    streak: "day streak", best: "best", goal: "Today's quiz goal", questions: "questions",
    wird: "Weekly wird", wirdNone: "No weekly wird plan yet on this device.",
    wirdStart: "Start your weekly wird", todayDone: "Today's portion is done — may Allah accept it.",
    todayTodo: "Today's portion is still waiting.", weekDone: "of 7 days done this week",
    counter: "Repetition counter today", openWird: "Open the weekly wird",
    quiz: "Memorization quiz", quizNone: "No quiz progress yet on this device.",
    due: "ayahs due for review today", dueNone: "No review due today.",
    queue: "in your review queue", nextDue: "next due", startQuiz: "Open the quiz",
    adhkar: "Adhkar today", adhkarNone: "No adhkar counted yet today on this device.",
    counted: "counted today", tasbih: "Tasbih counter", openAdhkar: "Open the adhkar",
    listening: "Recent listening", listeningNone: "Nothing listened to yet on this device.",
    mushaf: "Madinah Mushaf", mushafPage: "Last page you read", openMushaf: "Continue in the Mushaf",
    reminder: "Daily wird reminder", reminderOn: "On, every day at", reminderOff: "Off — choose a time and Sakina will remind you of your daily wird.",
    reminderSet: "Set the reminder time",
    note: "Everything here is read from this device only. Clearing the browser data clears it; there is no account to restore it from.",
    plans: { juz1: "1 juz a week", juz3: "3 juz a week", juz7: "7 juz a week", pages: "5 pages a day", surahs: "A surah a day" },
    adhkarPages: { morning: "Morning adhkar", evening: "Evening adhkar", sleep: "Sleep adhkar", "after-prayer": "After-prayer adhkar" }
  } : {
    streak: "أيام متتالية", best: "الأفضل", goal: "هدف اختبار اليوم", questions: "أسئلة",
    wird: "الورد الأسبوعي", wirdNone: "لا خطة ورد أسبوعي بعد على هذا الجهاز.",
    wirdStart: "ابدأ وردك الأسبوعي", todayDone: "أنجزت ورد اليوم، تقبّل الله.",
    todayTodo: "ورد اليوم ما زال ينتظرك.", weekDone: "من ٧ أيام أُنجزت هذا الأسبوع",
    counter: "عدّاد التكرار اليوم", openWird: "افتح الورد الأسبوعي",
    quiz: "اختبار الحفظ", quizNone: "لا تقدم في الاختبار بعد على هذا الجهاز.",
    due: "مستحقة للمراجعة اليوم", dueNone: "لا مراجعة مستحقة اليوم.",
    queue: "في قائمة مراجعتك", nextDue: "أقربها", startQuiz: "افتح الاختبار",
    adhkar: "أذكار اليوم", adhkarNone: "لم تُعدّ أذكار بعد اليوم على هذا الجهاز.",
    counted: "عُدّت اليوم", tasbih: "عدّاد السبحة", openAdhkar: "افتح الأذكار",
    listening: "الاستماع الأخير", listeningNone: "لا استماع بعد على هذا الجهاز.",
    mushaf: "المصحف المدني", mushafPage: "آخر صفحة قرأتها", openMushaf: "أكمل في المصحف",
    reminder: "تذكير الورد اليومي", reminderOn: "مفعّل، كل يوم الساعة", reminderOff: "متوقف — اختر موعدًا وسيذكّرك سكينة بوردك اليومي.",
    reminderSet: "اضبط موعد التذكير",
    note: "كل ما هنا يُقرأ من هذا الجهاز فقط. مسح بيانات المتصفح يمسحه، ولا حساب لاستعادته منه.",
    plans: { juz1: "جزء في الأسبوع", juz3: "٣ أجزاء في الأسبوع", juz7: "٧ أجزاء في الأسبوع", pages: "٥ صفحات يوميًا", surahs: "سورة كل يوم" },
    adhkarPages: { morning: "أذكار الصباح", evening: "أذكار المساء", sleep: "أذكار النوم", "after-prayer": "أذكار بعد الصلاة" }
  };
  var base = EN ? "/AhmedAlsandbad/sakina/preview-fix-quran-2/en" : "";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function num(n) {
    return EN ? String(n) : String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; });
  }
  function read(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  // wird.js writes unpadded local dates (2026-12-9); quiz.js writes padded.
  function wirdDay(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function isoDay(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  var now = new Date();
  var quiz = read("sakina:quiz", {}) || {};
  var wird = read("sakina:wird", null);
  var mistakes = Array.isArray(quiz.mistakes) ? quiz.mistakes : [];
  var todayIso = isoDay(now);
  var due = mistakes.filter(function (m) { return m && (!m.due || String(m.due) <= todayIso); });
  var upcoming = mistakes.filter(function (m) { return m && m.due && String(m.due) > todayIso; })
    .sort(function (a, b) { return String(a.due) < String(b.due) ? -1 : 1; });
  var dayCount = quiz.day === todayIso ? (quiz.dayCount || 0) : 0;

  // Adhkar: per-page counters saved by seo-core.js under a UTC day key,
  // plus the home tasbih (local day). Only today's counts are shown.
  var adhkarRows = [], adhkarTotal = 0;
  var utcDay = now.toISOString().slice(0, 10);
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf("sakina:seoAdhkar:") !== 0) continue;
      var v = read(k, null);
      if (!v || v.day !== utcDay || !v.c) continue;
      var sum = 0;
      Object.keys(v.c).forEach(function (id) { sum += Math.max(0, +v.c[id] || 0); });
      if (!sum) continue;
      var path = k.slice("sakina:seoAdhkar:".length);
      var slug = path.split("/").filter(Boolean).pop() || "";
      adhkarRows.push({ path: path, label: T.adhkarPages[slug] || slug, sum: sum });
      adhkarTotal += sum;
    }
  } catch (e) {}
  adhkarRows.sort(function (a, b) { return b.sum - a.sum; });
  var tasbih = read("sakina:tasbih", null);
  var tasbihToday = tasbih && tasbih.date === todayIso ? (tasbih.total || 0) : 0;

  var history = read("sakina:history", []);
  if (!Array.isArray(history)) history = [];
  var last = read("sakina:lastItem", null);
  if (!history.length && last && last.title) history = [last];
  var mushafPage = read("sakina:mushafPage", 0) || 0;
  var reminders = read("sakina:reminders", {}) || {};
  var wirdReminder = reminders.wird || {};

  function card(title, bodyHtml) {
    return '<section class="prog-card"><h2>' + esc(title) + "</h2>" + bodyHtml + "</section>";
  }
  function link(href, label) {
    return '<p class="prog-link"><a href="' + href + '">' + esc(label) + (EN ? " →" : " ←") + "</a></p>";
  }

  var html = "";
  // Headline: streak + today's quiz goal.
  html += '<section class="prog-card prog-hero"><div class="prog-stats">' +
    "<div><strong>" + num(quiz.streak || 0) + "</strong><span>" + esc(T.streak) +
    (quiz.best ? " · " + esc(T.best) + " " + num(quiz.best) : "") + "</span></div>" +
    "<div><strong>" + num(dayCount) + (EN ? " / " : " من ") + num(10) + "</strong><span>" + esc(T.goal) + "</span></div>" +
    "<div><strong>" + num(due.length) + "</strong><span>" + esc(T.due) + "</span></div>" +
    "</div></section>";

  // Weekly wird.
  if (wird && wird.kind) {
    var start = new Date(String(wird.weekStart || "") + "T00:00:00");
    var doneCount = 0;
    if (!isNaN(start)) {
      for (var d = 0; d < 7; d++) {
        var day = new Date(start); day.setDate(day.getDate() + d);
        if (wird.done && wird.done[wirdDay(day)]) doneCount++;
      }
    }
    var todayDone = !!(wird.done && wird.done[wirdDay(now)]);
    var counter = (wird.counter && wird.counter[wirdDay(now)]) || 0;
    html += card(T.wird,
      '<p class="prog-big">' + num(doneCount) + " " + esc(T.weekDone) + "</p>" +
      "<p>" + esc(T.plans[wird.kind] || wird.kind) + " · " + esc(todayDone ? T.todayDone : T.todayTodo) + "</p>" +
      (counter ? "<p>" + esc(T.counter) + ": <strong>" + num(counter) + "</strong></p>" : "") +
      link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/weekly-wird/", T.openWird));
  } else {
    html += card(T.wird, "<p>" + esc(T.wirdNone) + "</p>" + link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/weekly-wird/", T.wirdStart));
  }

  // Daily wird reminder status (setting lives in the reminders modal).
  html += card(T.reminder,
    "<p>" + esc(wirdReminder.enabled
      ? T.reminderOn + " " + num(wirdReminder.time || "08:00")
      : T.reminderOff) + "</p>" +
    '<p class="prog-link"><button type="button" class="prog-btn" id="progReminderBtn">' +
    esc(T.reminderSet) + "</button></p>");

  // Quiz SRS.
  if (quiz.streak || mistakes.length || dayCount) {
    html += card(T.quiz,
      '<p class="prog-big">' + (due.length ? num(due.length) + " " + esc(T.due) : esc(T.dueNone)) + "</p>" +
      (upcoming.length
        ? "<p>" + num(upcoming.length) + " " + esc(T.queue) + " · " + esc(T.nextDue) + " " +
          esc(num(upcoming[0].due)) + "</p>"
        : "") +
      "<p>" + esc(T.goal) + ": <strong>" + num(dayCount) + "/" + num(10) + "</strong> " + esc(T.questions) + "</p>" +
      link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/memorization-quiz/", T.startQuiz));
  } else {
    html += card(T.quiz, "<p>" + esc(T.quizNone) + "</p>" + link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/memorization-quiz/", T.startQuiz));
  }

  // Adhkar counters.
  if (adhkarTotal || tasbihToday) {
    html += card(T.adhkar,
      '<p class="prog-big">' + num(adhkarTotal + tasbihToday) + " " + esc(T.counted) + "</p>" +
      (adhkarRows.length
        ? '<ul class="prog-list">' + adhkarRows.map(function (r) {
            return '<li><a href="' + esc(r.path) + '">' + esc(r.label) + "</a><strong>" + num(r.sum) + "</strong></li>";
          }).join("") + "</ul>"
        : "") +
      (tasbihToday ? "<p>" + esc(T.tasbih) + ": <strong>" + num(tasbihToday) + "</strong></p>" : "") +
      link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/adhkar/", T.openAdhkar));
  } else {
    html += card(T.adhkar, "<p>" + esc(T.adhkarNone) + "</p>" + link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/adhkar/", T.openAdhkar));
  }

  // Listening history + mushaf page.
  html += card(T.listening,
    (history.length
      ? '<ul class="prog-list">' + history.slice(0, 8).map(function (it) {
          return "<li><span><b>" + esc(it.title || "") + "</b>" +
            (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</span></li>";
        }).join("") + "</ul>"
      : "<p>" + esc(T.listeningNone) + "</p>") +
    (mushafPage > 1
      ? "<p>" + esc(T.mushaf) + " · " + esc(T.mushafPage) + ": <strong>" + num(mushafPage) + "</strong></p>" +
        link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/mushaf/?page=" + mushafPage, T.openMushaf)
      : link(base + "/AhmedAlsandbad/sakina/preview-fix-quran-2/mushaf/", T.openMushaf)));

  html += '<p class="prog-note">' + esc(T.note) + "</p>";
  root.innerHTML = html;

  var btn = document.getElementById("progReminderBtn");
  if (btn) btn.addEventListener("click", function () {
    if (window.SakinaReminders && window.SakinaReminders.showSettings) {
      window.SakinaReminders.showSettings();
    } else {
      // Reminders module loads lazily; the home page opens the same modal.
      location.href = (EN ? "/AhmedAlsandbad/sakina/preview-fix-quran-2/en/" : "/") + "?reminders=1";
    }
  });
})();
