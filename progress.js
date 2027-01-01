/* Sakina unified progress dashboard (/progress/, /en/progress/).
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
    reminderSet: "Set the reminder time", marks: "Ayah bookmarks", marksNone: "No ayah bookmarks yet — tap any ayah on a surah page and choose Bookmark.", ayah: "ayah", surahN: "Surah",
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
    reminderSet: "اضبط موعد التذكير", marks: "علامات الآيات", marksNone: "لا علامات آيات بعد — اضغط أي آية في صفحة سورة واختر علامة.", ayah: "الآية", surahN: "سورة",
    note: "كل ما هنا يُقرأ من هذا الجهاز فقط. مسح بيانات المتصفح يمسحه، ولا حساب لاستعادته منه.",
    plans: { juz1: "جزء في الأسبوع", juz3: "٣ أجزاء في الأسبوع", juz7: "٧ أجزاء في الأسبوع", pages: "٥ صفحات يوميًا", surahs: "سورة كل يوم" },
    adhkarPages: { morning: "أذكار الصباح", evening: "أذكار المساء", sleep: "أذكار النوم", "after-prayer": "أذكار بعد الصلاة" }
  };
  var base = EN ? "/en" : "";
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
  var utcDay = todayIso; /* local day since Dec 24; seo-core accepts old UTC once */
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
  /* Home adhkar counters (sakina:adh:<local unpadded day>:<period>) were
     invisible here; merge them in, labelled by period. */
  [["m", "morning"], ["e", "evening"], ["sleep", "sleep"], ["prayer", "after-prayer"]].forEach(function (pr) {
    var v = read("sakina:adh:" + wirdDay(now) + ":" + pr[0], null);
    if (!v || typeof v !== "object") return;
    var sum = 0;
    Object.keys(v).forEach(function (id) { sum += Math.max(0, +v[id] || 0); });
    if (!sum) return;
    var path = base + "/adhkar/" + pr[1] + "/";
    var row = adhkarRows.filter(function (r) { return r.path === path || r.path === "/adhkar/" + pr[1] + "/"; })[0];
    if (row) row.sum += sum;
    else adhkarRows.push({ path: path, label: T.adhkarPages[pr[1]] || pr[1], sum: sum });
    adhkarTotal += sum;
  });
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
    "<div><strong>" + (quiz.streak ? num(quiz.streak) : (EN ? "Not yet" : "لسه")) + "</strong><span>" + esc(T.streak) +
    (quiz.best ? " · " + esc(T.best) + " " + num(quiz.best) : "") + "</span></div>" +
    "<div><strong>" + (dayCount ? num(dayCount) + (EN ? " / " : " من ") + num(10) : (EN ? "0 / 10" : "لسه ما بدأتش")) + "</strong><span>" + esc(T.goal) + "</span></div>" +
    "<div><strong>" + (due.length ? num(due.length) : (EN ? "None" : "مفيش")) + "</strong><span>" + esc(T.due) + "</span></div>" +
    "</div></section>";

  // Weekly wird.
  if (wird && wird.kind) {
    var _wa = String(wird.weekStart || "").split("-").map(Number);
    var start = _wa.length === 3 && _wa[0] ? new Date(_wa[0], _wa[1] - 1, _wa[2]) : new Date(NaN);
    var doneCount = 0;
    /* the wird page rolls a finished week over only when opened; here a
       week that has ended counts as a new week with nothing done yet */
    var today0 = new Date(now); today0.setHours(0, 0, 0, 0);
    var ended = !isNaN(start) && today0 - start >= 604800000;
    if (!isNaN(start) && !ended) {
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
      link(base + "/weekly-wird/", T.openWird));
  } else {
    html += card(T.wird, "<p>" + esc(T.wirdNone) + "</p>" + link(base + "/weekly-wird/", T.wirdStart));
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
      link(base + "/memorization-quiz/", T.startQuiz));
  } else {
    html += card(T.quiz, "<p>" + esc(T.quizNone) + "</p>" + link(base + "/memorization-quiz/", T.startQuiz));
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
      link(base + "/adhkar/", T.openAdhkar));
  } else {
    html += card(T.adhkar, "<p>" + esc(T.adhkarNone) + "</p>" + link(base + "/adhkar/", T.openAdhkar));
  }

  /* Dec 27 (design review finding 21): each recent item opens where it plays, the same item is listed once,
     three show and the rest wait behind «المزيد» */
  function listenHref(it) {
    var k = String(it.key || "");
    if (k.indexOf("st:") === 0) return "/?station=" + encodeURIComponent(k.slice(3));
    if (k.indexOf("rad:") === 0) return "/?radio=" + encodeURIComponent(k.slice(4));
    if (it.rec && it.moshaf && it.n) return "/?reciter=" + encodeURIComponent(it.rec) + "&moshaf=" + encodeURIComponent(it.moshaf) + "&surah=" + encodeURIComponent(it.n);
    return "";
  }
  function listenList() {
    var seen = {}, items = [];
    history.forEach(function (it) {
      if (!it || !it.title) return;
      var id = (it.title || "") + "|" + (it.sub || "");
      if (seen[id]) return; seen[id] = 1; items.push(it);
    });
    var row = function (it) {
      var href = listenHref(it), inner = "<span><b>" + esc(it.title) + "</b>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</span>";
      return "<li>" + (href ? '<a class="prog-go" href="' + esc(href) + '">' + inner + '<span class="prog-play" aria-hidden="true">▶</span></a>' : inner) + "</li>";
    };
    var html = '<ul class="prog-list prog-listen">' + items.slice(0, 3).map(row).join("") + "</ul>";
    if (items.length > 3) html += '<details class="prog-more"><summary>' + (EN ? "More" : "المزيد") + '</summary><ul class="prog-list prog-listen">' + items.slice(3, 8).map(row).join("") + "</ul></details>";
    return html;
  }

  // Listening history + mushaf page.
  html += card(T.listening,
    (history.length
      ? listenList()
      : "<p>" + esc(T.listeningNone) + "</p>") +
    (mushafPage > 1
      ? "<p>" + esc(T.mushaf) + " · " + esc(T.mushafPage) + ": <strong>" + num(mushafPage) + "</strong></p>" +
        link(base + "/mushaf/?page=" + mushafPage, T.openMushaf)
      : link(base + "/mushaf/", T.openMushaf)));

  /* Ayah bookmarks were write-only (saved on surah pages, listed nowhere). */
  var SLUGS = ["al-fatiha","al-baqarah","aal-e-imran","an-nisa","al-maidah","al-anam","al-araf","al-anfal","at-tawba","yunus","hud","yusuf","ar-rad","ibrahim","al-hijr","an-nahl","al-isra","al-kahf","maryam","taha","al-anbiya","al-hajj","al-muminun","an-nur","al-furqan","ash-shuara","an-naml","al-qasas","al-ankabut","ar-rum","luqman","as-sajdah","al-ahzab","saba","fatir","ya-sin","as-saffat","sad","az-zumar","ghafir","fussilat","ash-shura","az-zukhruf","ad-dukhan","al-jathiyah","al-ahqaf","muhammad","al-fath","al-hujurat","qaf","adh-dhariyat","at-tur","an-najm","al-qamar","ar-rahman","al-waqiah","al-hadid","al-mujadila","al-hashr","al-mumtahanah","as-saff","al-jumuah","al-munafiqun","at-taghabun","at-talaq","at-tahrim","al-mulk","al-qalam","al-haqqah","al-maarij","nuh","al-jinn","al-muzzammil","al-muddaththir","al-qiyamah","al-insan","al-mursalat","an-naba","an-naziat","abasa","at-takwir","al-infitar","al-mutaffifin","al-inshiqaq","al-buruj","at-tariq","al-ala","al-ghashiyah","al-fajr","al-balad","ash-shams","al-layl","ad-duha","ash-sharh","at-tin","al-alaq","al-qadr","al-bayyinah","az-zalzalah","al-adiyat","al-qariah","at-takathur","al-asr","al-humazah","al-fil","quraysh","al-maun","al-kawthar","al-kafirun","an-nasr","al-masad","al-ikhlas","al-falaq","an-nas"];
  var marks = read("sakina:ayahMarks", []);
  if (!Array.isArray(marks)) marks = [];
  marks = marks.filter(function (m) { return m && m.s && m.a; });
  var RIB = { "stop": ["شريطة الورد", "Daily reading ribbon", "1"], "stop-hifz": ["شريطة الحفظ", "Memorising ribbon", "hifz"], "stop-rev": ["شريطة المراجعة", "Review ribbon", "rev"] };
  html += card(T.marks, marks.length
    ? '<ul class="prog-list">' + marks.slice(0, 20).map(function (m) {
        var slug = m.slug || SLUGS[(m.s || 1) - 1] || "";
        var label = (m.name || (T.surahN + " " + num(m.s))) + " · " + T.ayah + " " + num(m.a);
        /* the three ribbons go by their names, and open in the mushaf */
        var rib = RIB[m.k]; if (rib) label = rib[EN ? 1 : 0] + " · " + label;
        return '<li><a href="' + (rib && !EN ? "/?ribbon=" + rib[2] + "#quran" : base + "/surahs/" + esc(slug) + "/#ayah-" + (+m.a || 1)) + '">' + esc(label) + "</a></li>";
      }).join("") + "</ul>"
    : "<p>" + esc(T.marksNone) + "</p>");

  /* Row 35 (Dec 31): move your progress to another device. A file with what Sakina keeps on this device (settings,
     wird, quiz, counters, favourites, history), without the caches it can fetch again; restoring it adds those
     entries back on the new device. Nothing leaves the device unless you send the file yourself. */
  var B = EN ? { t: "Move your progress to another device", p: "Save a file with everything Sakina keeps on this device, then open it here on the other device. Nothing is uploaded; the file stays with you. Surahs saved for offline listening stay on this device; save them again on the other one.",
      save: "Save a backup file", load: "Restore from a file", ok: "Restored. The page will reload.", bad: "This file is not a Sakina backup.", ask: "Replace the progress on this device with the one in this file? What is on this device now will be replaced.", fail: "Could not restore: the device has no room to save it. Nothing on this device was changed. Free some space and try again." }
    : { t: "انقل تقدّمك إلى جهاز آخر", p: "احفظ ملفًا فيه كل ما تحفظه سكينة على هذا الجهاز، ثم افتحه من هنا على الجهاز الآخر. لا يُرفع شيء إلى أي مكان، ويبقى الملف معك. السور المحفوظة للاستماع بدون نت تبقى على هذا الجهاز، فاحفظها من جديد على الجهاز الآخر.",
      save: "احفظ نسخة من تقدّمك", load: "استرجع نسخة من ملف", ok: "تمت الاستعادة، وستُحدَّث الصفحة الآن.", bad: "هذا الملف ليس نسخة من سكينة.", ask: "هل تستبدل تقدّم هذا الجهاز بما في الملف؟ سيحل ما في الملف محل ما على الجهاز الآن.", fail: "تعذّر الاسترجاع لعدم توفر مساحة كافية، ولم يتغيّر شيء على الجهاز. أفرغ بعض المساحة ثم جرّب مرة أخرى." };
  html += card(B.t, "<p>" + esc(B.p) + '</p><p class="prog-backup"><button type="button" class="chip" id="progBackup">' + esc(B.save) +
    '</button> <button type="button" class="chip" id="progRestore">' + esc(B.load) + '</button><input type="file" id="progRestoreFile" accept="application/json,.json" hidden></p>' +
    '<p class="muted" id="progBackupMsg" role="status"></p>');

  html += '<p class="prog-note">' + esc(T.note) + "</p>";
  root.innerHTML = html;

  (function backup() {
    /* CX audit Dec 31: caches are left out, and so are entries that only describe this device (the list of surahs whose
       audio files sit in this browser, install and notification prompts), since they mean nothing on another device. */
    var skip = function (k) { return /^sakina:(c:|lru:|pt:|offlineSaved$|push-state$|pwa-install-at$|notify-offer-at$)/.test(k); };
    var cache = function (k) { return /^sakina:(c:|lru:|pt:)/.test(k); };
    var mine = function (k) { return typeof k === "string" && /^sakina[:\-]/.test(k) && !skip(k); };
    var msg = document.getElementById("progBackupMsg"), file = document.getElementById("progRestoreFile");
    var save = document.getElementById("progBackup"), load = document.getElementById("progRestore");
    if (!save || !load || !file) return;
    save.addEventListener("click", function () {
      var data = {};
      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (mine(k)) data[k] = localStorage.getItem(k); } } catch (e) {}
      var d = new Date(), day = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      var blob = new Blob([JSON.stringify({ app: "sakina", v: 1, saved: d.toISOString(), data: data })], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sakina-backup-" + day + ".json";
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
    load.addEventListener("click", function () { file.value = ""; file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var o = null; try { o = JSON.parse(r.result); } catch (e) {}
        var keys = o && o.app === "sakina" && o.data && typeof o.data === "object" ? Object.keys(o.data).filter(function (k) { return mine(k) && typeof o.data[k] === "string"; }) : [];
        if (!keys.length) { msg.textContent = B.bad; return; }
        if (!confirm(B.ask)) return;
        /* CX audit Dec 31 (01, 03): a real replace, checked before it says done. What this device had is kept aside first;
           refetchable caches are cleared to make room; every entry is written and read back. If any write fails, the device
           goes back to exactly what it had and the page does not reload. */
        var before = {}, all = [];
        try { for (var i = 0; i < localStorage.length; i++) all.push(localStorage.key(i)); } catch (e) {}
        all.forEach(function (k) { if (mine(k)) before[k] = localStorage.getItem(k); });
        var ok = true;
        try {
          all.forEach(function (k) { if (typeof k === "string" && cache(k)) localStorage.removeItem(k); });
          Object.keys(before).forEach(function (k) { localStorage.removeItem(k); });
          keys.forEach(function (k) { localStorage.setItem(k, o.data[k]); if (localStorage.getItem(k) !== o.data[k]) throw new Error("verify"); });
        } catch (e) { ok = false; }
        if (!ok) {
          try { keys.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
          Object.keys(before).forEach(function (k) { try { localStorage.setItem(k, before[k]); } catch (e) {} });
          msg.textContent = B.fail; return;
        }
        msg.textContent = B.ok; setTimeout(function () { location.reload(); }, 900);
      };
      r.readAsText(f);
    });
  })();

  var btn = document.getElementById("progReminderBtn");
  if (btn) btn.addEventListener("click", function () {
    if (window.SakinaReminders && window.SakinaReminders.showSettings) {
      window.SakinaReminders.showSettings();
    } else {
      // Reminders module loads lazily; the home page opens the same modal.
      location.href = (EN ? "/en/" : "/") + "?reminders=1";
    }
  });
})();
