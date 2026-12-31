/* Sakina memorization quiz — Hafs text only (Tanzil Uthmani, CC BY 3.0).
   Original implementation for Sakina; no third-party code or assets.
   State is local-only (no account): streak, daily goal, and mistakes on a
   spaced-repetition schedule (1, 3, 7, 14, 30 days; a correct review
   advances the interval, a wrong one resets it to tomorrow, and a correct
   answer after the 30-day interval masters the ayah). Custom sessions:
   a single surah or a single juz, 5/10/20 questions. */
(function () {
  "use strict";
  var root = document.getElementById("quizApp");
  if (!root) return;
  var EN = document.documentElement.lang === "en";
  var SURAH_EN = ["Al-Fatiha", "Al-Baqarah", "Aal Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir", "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat", "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"];
  var SURAH_AR = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
  // Ayah counts per surah (Hafs); verified against /quran-text/*.json (6236).
  var AYAH_COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  // Juz starts [surah, ayah] (Tanzil quran-data, same table as seo-core.js).
  var JUZ_START = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
  var INTERVALS = [1, 3, 7, 14, 30];
  var T = EN ? {
    welcome: "Welcome back", goal: "Today's goal", questions: "questions",
    streak: "day streak", best: "best", start: "Start the quiz",
    scope: "Scope", mode: "Question type", count: "Questions",
    scopes: [["amma", "Juz' Amma (78–114)"], ["short", "Short surahs (93–114)"], ["all", "Whole Quran"],
             ["surah", "One surah…"], ["juz", "One juz…"]],
    modes: [["mixed", "Mixed"], ["next", "Next ayah"], ["complete", "Complete the ayah"], ["which", "Which surah?"], ["mutashabihat", "Mutashabihat (identical ayahs)"]],
    counts: [["5", "5"], ["10", "10"], ["20", "20"]],
    pickSurah: "Choose a surah", pickJuz: "Choose a juz", juz: "Juz",
    nextQ: "What is the next ayah?", completeQ: "Complete the ayah",
    whichQ: "In which surah is this ayah?", mutaQ: function (s, a) { return "This ayah is in Surah " + s + ", ayah " + a + ", with exactly the same wording. In which other surah does it also appear?"; },
    correct: "Correct — well done", wrong: "Not quite. The correct answer:",
    next: "Next question", finish: "See result", again: "Play again",
    score: "Your score", loading: "Loading…", error: "Could not load the text. Check your connection and try again.",
    repeat: "Repeat counter", share: "Share result card", whatsapp: "WhatsApp", of: "of", surah: "Surah", ayah: "ayah",
    dueTitle: "Review due today", dueNone: "No review due today.",
    dueStart: "Start review", upcoming: function (n, d) { return n + " in your review queue — next due " + d + "."; },
    dueCount: function (n) { return n + (n === 1 ? " ayah" : " ayahs") + " to review"; },
    srsNote: "Mistakes return on a spaced schedule: after 1, 3, 7, 14 then 30 days. Answer correctly to advance; a wrong answer sends it back to tomorrow.",
    backTomorrow: "It will return tomorrow for review.",
    backIn: function (d) { return "Next review in " + d + (d === 1 ? " day." : " days."); },
    mastered: "Mastered — it leaves your review queue.",
    reviewSession: "Review session",
    cardTitle: "Quran Memorization Quiz",
    cardText: function (s, t) { return "I scored " + s + "/" + t + " in Sakina's Quran memorization quiz"; },
    streakLine: function (n) { return n + "-day streak"; },
    dueLine: function (n) { return n + " ayahs due for review"; },
    shared: "Shared.", downloaded: "Card downloaded as a PNG — send it anywhere, including WhatsApp."
  } : {
    welcome: "أهلًا بعودتك", goal: "هدف اليوم", questions: "أسئلة",
    streak: "أيام متتالية", best: "الأفضل", start: "ابدأ الاختبار",
    scope: "النطاق", mode: "نوع الأسئلة", count: "عدد الأسئلة",
    scopes: [["amma", "جزء عمّ (٧٨–١١٤)"], ["short", "قصار السور (٩٣–١١٤)"], ["all", "القرآن كله"],
             ["surah", "سورة واحدة…"], ["juz", "جزء واحد…"]],
    modes: [["mixed", "متنوع"], ["next", "الآية التالية"], ["complete", "أكمل الآية"], ["which", "في أي سورة؟"], ["mutashabihat", "المتشابهات"]],
    counts: [["5", "٥"], ["10", "١٠"], ["20", "٢٠"]],
    pickSurah: "اختر السورة", pickJuz: "اختر الجزء", juz: "الجزء",
    nextQ: "ما الآية التالية؟", completeQ: "أكمل الآية",
    whichQ: "في أي سورة هذه الآية؟", mutaQ: function (s, a) { return "هذه الآية في سورة " + s + "، الآية " + a + "، بنفس الألفاظ تمامًا. وفي أي سورة أخرى وردت أيضًا؟"; },
    correct: "أحسنت — إجابة صحيحة", wrong: "ليست الصواب. الإجابة الصحيحة:",
    next: "السؤال التالي", finish: "النتيجة", again: "العب مرة أخرى",
    score: "نتيجتك", loading: "جارٍ التحميل…", error: "تعذّر تحميل النص. تحقق من الاتصال وحاول مجددًا.",
    repeat: "عدّاد التكرار", share: "شارك بطاقة النتيجة", whatsapp: "واتساب", of: "من", surah: "سورة", ayah: "الآية",
    dueTitle: "مراجعة مستحقة اليوم", dueNone: "لا مراجعة مستحقة اليوم.",
    dueStart: "ابدأ المراجعة", upcoming: function (n, d) { return num(n) + " في قائمة مراجعتك — أقربها " + num(d) + "."; },
    dueCount: function (n) { return num(n) + " للمراجعة"; },
    srsNote: "أخطاؤك تعود بجدول متباعد: بعد يوم، ثم ٣، ٧، ١٤، ٣٠ يومًا. الإجابة الصحيحة تقدّمها، والخطأ يعيدها إلى الغد.",
    backTomorrow: "ستعود غدًا للمراجعة.",
    backIn: function (d) { return "المراجعة القادمة بعد " + num(d) + (d === 1 ? " يوم." : " أيام."); },
    mastered: "أتقنتها — خرجت من قائمة المراجعة.",
    reviewSession: "جلسة مراجعة",
    cardTitle: "اختبار حفظ القرآن الكريم",
    cardText: function (s, t) { return "نتيجتي " + num(s) + "/" + num(t) + " في اختبار حفظ القرآن على سكينة"; },
    streakLine: function (n) { return "سلسلة " + num(n) + " يوم"; },
    dueLine: function (n) { return num(n) + " مستحقة للمراجعة"; },
    shared: "تمت المشاركة.", downloaded: "نُزّلت البطاقة صورة PNG — أرسلها أينما شئت، ومنها واتساب."
  };
  var GOAL = 10;
  var cache = {};
  var state = load();
  var session = null;
  /* row 35 (Dec 31): links can open the quiz already set up, e.g. /memorization-quiz/?surah=67 or ?juz=29&mode=next&count=5.
     Only known values are taken; the choice is kept like any other pick. */
  (function deepLink() {
    try {
      var q = new URLSearchParams(location.search), P = state.prefs, n;
      if ((n = parseInt(q.get("surah"), 10)) >= 1 && n <= 114) { P.scope = "surah"; P.surah = n; }
      else if ((n = parseInt(q.get("juz"), 10)) >= 1 && n <= 30) { P.scope = "juz"; P.juz = n; }
      else if (["amma", "short", "all"].indexOf(q.get("scope")) >= 0) P.scope = q.get("scope");
      if (["mixed", "next", "complete", "which", "mutashabihat"].indexOf(q.get("mode")) >= 0) P.mode = q.get("mode");
      if ([5, 10, 20].indexOf(parseInt(q.get("count"), 10)) >= 0) P.count = parseInt(q.get("count"), 10);
    } catch (e) {}
  })();

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var ARD = "٠١٢٣٤٥٦٧٨٩";
  function num(n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return ARD[d]; }); }
  function scrollToQuiz() {
    var reduce = window.matchMedia && (document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches);
    try { root.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }); } catch (e) {}
  }
  function fmt(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return fmt(new Date()); }
  function dayNum(s) {
    var p = String(s || "").split("-");
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return Math.round(d.getTime() / 86400000);
  }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return fmt(d); }

  // Migrate pre-SRS mistakes ({s,a,mode} only): they become due today at
  // step 0, preserving the old "returns next session" promise.
  function migrateMistakes(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (m) {
      if (!m || !(m.s >= 1 && m.s <= 114) || !(m.a >= 0)) return;
      var mode = ["next", "complete", "which", "mutashabihat"].indexOf(m.mode) >= 0 ? m.mode : "next";
      var key = m.s + ":" + m.a + ":" + mode;
      if (seen[key]) return;
      seen[key] = 1;
      var step = Math.min(INTERVALS.length - 1, Math.max(0, m.step | 0));
      var due = dayNum(m.due) === null ? today() : m.due;
      out.push({ s: m.s | 0, a: m.a | 0, mode: mode, step: step, due: due,
                 lapses: m.lapses | 0 });
    });
    return out.slice(-100);
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem("sakina:quiz") || "{}");
      var prefs = s.prefs || {};
      return { streak: s.streak || 0, best: s.best || 0, lastDay: s.lastDay || "",
               day: s.day || "", dayCount: s.dayCount || 0,
               mistakes: migrateMistakes(s.mistakes),
               prefs: { scope: prefs.scope || "amma", mode: prefs.mode || "mixed",
                        count: [5, 10, 20].indexOf(prefs.count) >= 0 ? prefs.count : 10,
                        surah: prefs.surah >= 1 && prefs.surah <= 114 ? prefs.surah : 112,
                        juz: prefs.juz >= 1 && prefs.juz <= 30 ? prefs.juz : 30 } };
    } catch (e) {
      return { streak: 0, best: 0, lastDay: "", day: "", dayCount: 0, mistakes: [],
               prefs: { scope: "amma", mode: "mixed", count: 10, surah: 112, juz: 30 } };
    }
  }
  function save() { try { localStorage.setItem("sakina:quiz", JSON.stringify(state)); } catch (e) {} }
  function touchDay() {
    var t = today();
    if (state.day !== t) { state.day = t; state.dayCount = 0; }
    /* the weekly wird writes the same streak; compare by day number so
       2027-1-2 and 2027-01-02 are one day (it used to reset to 1) */
    if (dayNum(state.lastDay) !== dayNum(t)) {
      state.streak = dayNum(state.lastDay) === dayNum(t) - 1 ? state.streak + 1 : 1;
      state.best = Math.max(state.best, state.streak);
      state.lastDay = t;
    }
    save();
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function norm(s) { return s.replace(/[ً-ٰٟۖ-ۭ]/g, "").replace(/\s+/g, " ").trim(); }
  /* stronger form used for "is this the same wording" checks (alef/ya/ta
     forms unified), matching scripts/build_quiz_repeats.py */
  function norm2(s) { return norm(String(s || "")).replace(/[ٱإأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه"); }
  /* positions of ayahs with identical wording elsewhere (same surah or
     another), so a question never has a second right answer (Dec 29 audit) */
  var repIndex = null;
  function loadRepeats() {
    if (repIndex) return Promise.resolve(repIndex);
    return fetch("/quiz-repeats.json").then(function (r) {
      if (!r.ok) throw new Error(r.status); return r.json();
    }).then(function (d) {
      repIndex = {};
      (d.groups || []).forEach(function (g) { g.forEach(function (o) { repIndex[o[0] + ":" + o[1]] = g; }); });
      return repIndex;
    }).catch(function () { repIndex = {}; return repIndex; });
  }
  function repeatsOf(s, a) {
    var g = repIndex && repIndex[s + ":" + a];
    return g ? g.filter(function (o) { return !(o[0] === s && o[1] === a); }) : [];
  }
  function surahLabel(n) { return EN ? SURAH_EN[n - 1] : SURAH_AR[n - 1]; }
  function modeLabel(mode) {
    for (var i = 0; i < T.modes.length; i++) if (T.modes[i][0] === mode) return T.modes[i][1];
    return mode;
  }

  function dueMistakes() {
    var t = dayNum(today());
    return state.mistakes.filter(function (m) { return dayNum(m.due) <= t; })
      .sort(function (x, y) { return dayNum(x.due) - dayNum(y.due); });
  }
  function findMistake(meta) {
    for (var i = 0; i < state.mistakes.length; i++) {
      var m = state.mistakes[i];
      if (m.s === meta.s && m.a === meta.a && m.mode === meta.mode) return m;
    }
    return null;
  }

  function fetchSurah(n) {
    if (cache[n]) return Promise.resolve(cache[n]);
    var p = ("00" + n).slice(-3);
    return fetch("/quran-text/" + p + ".json").then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) {
      /* Tanzil prints the basmala at the start of ayah 1 of every surah but al-Fatiha and at-Tawbah;
         in Hafs counting it isn't part of the ayah, so a question never shows it as such (audit Dec 25, M7). */
      if (n !== 1 && n !== 9 && d && d.ayahs && d.ayahs[0]) d.ayahs[0] = d.ayahs[0].replace(/^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*/, "");
      cache[n] = d; return d;
    });
  }
  // Bounds: {fromS, fromA, toS, toA} with 1-based ayahs; custom = surah/juz.
  function boundsFor(scope, prefs) {
    if (scope === "surah") {
      var n = prefs.surah;
      return { fromS: n, fromA: 1, toS: n, toA: AYAH_COUNTS[n - 1], custom: true };
    }
    if (scope === "juz") {
      var j = prefs.juz, start = JUZ_START[j - 1];
      var end = j < 30 ? JUZ_START[j] : null;
      var toS = end ? (end[1] > 1 ? end[0] : end[0] - 1) : 114;
      var toA = end ? (end[1] > 1 ? end[1] - 1 : AYAH_COUNTS[toS - 1]) : AYAH_COUNTS[113];
      return { fromS: start[0], fromA: start[1], toS: toS, toA: toA, custom: true };
    }
    if (scope === "short") return { fromS: 93, fromA: 1, toS: 114, toA: AYAH_COUNTS[113] };
    if (scope === "all") return { fromS: 1, fromA: 1, toS: 114, toA: AYAH_COUNTS[113] };
    return { fromS: 78, fromA: 1, toS: 114, toA: AYAH_COUNTS[113] };
  }
  function inBounds(b, s, a1) {
    if (s < b.fromS || s > b.toS) return false;
    if (s === b.fromS && a1 < b.fromA) return false;
    if (s === b.toS && a1 > b.toA) return false;
    return true;
  }
  // Ayah-weighted random pick inside bounds (custom scopes), honouring the
  // mode's index constraints and avoiding ayah 1 (bismillah prefixed inline).
  function pickInBounds(b, mode) {
    for (var tries = 0; tries < 60; tries++) {
      var total = 0, s;
      for (s = b.fromS; s <= b.toS; s++) {
        var lo = s === b.fromS ? b.fromA : 1;
        var hi = s === b.toS ? b.toA : AYAH_COUNTS[s - 1];
        total += Math.max(0, hi - lo + 1);
      }
      var r = Math.floor(Math.random() * total), chosen = null;
      for (s = b.fromS; s <= b.toS && !chosen; s++) {
        var lo2 = s === b.fromS ? b.fromA : 1;
        var hi2 = s === b.toS ? b.toA : AYAH_COUNTS[s - 1];
        var span = Math.max(0, hi2 - lo2 + 1);
        if (r < span) chosen = { s: s, a1: lo2 + r };
        else r -= span;
      }
      if (!chosen) continue;
      var idx = chosen.a1 - 1;
      if (idx < 1) continue;
      if (mode === "next" && idx >= AYAH_COUNTS[chosen.s - 1] - 1) continue;
      if (mode === "next" && chosen.s === b.toS && chosen.a1 >= b.toA) continue;
      return { s: chosen.s, idx: idx };
    }
    return { s: b.fromS, idx: Math.max(1, b.fromA - 1) };
  }

  var mutaCache = null;
  function makeMutashabihat(forced, bounds) {
    var load = mutaCache ? Promise.resolve(mutaCache)
      : fetch("/mutashabihat.json").then(function (r) {
          if (!r.ok) throw new Error(r.status); return r.json();
        }).then(function (d) { mutaCache = d.groups; return mutaCache; });
    return load.then(function (groups) {
      var g = null, promptOcc = null;
      if (forced) {
        for (var i = 0; i < groups.length; i++) {
          var hit = groups[i].occ.filter(function (o) { return o[0] === forced.s && o[1] === forced.a + 1; });
          if (hit.length) { g = groups[i]; promptOcc = hit[0]; break; }
        }
      }
      if (!g && bounds && bounds.custom) {
        var inScope = groups.filter(function (gr) {
          return gr.occ.some(function (o) { return inBounds(bounds, o[0], o[1]); });
        });
        if (!inScope.length) return null; // caller falls back in-scope
        g = pick(inScope);
        promptOcc = pick(g.occ.filter(function (o) { return inBounds(bounds, o[0], o[1]); }));
      }
      if (!g) { g = pick(groups); promptOcc = pick(g.occ); }
      var others = g.occ.filter(function (o) { return o[0] !== promptOcc[0]; });
      var correct = pick(others);
      var inGroup = {}; g.occ.forEach(function (o) { inGroup[o[0]] = 1; });
      var distract = [];
      while (distract.length < 3) {
        var n = 1 + Math.floor(Math.random() * 114);
        if (!inGroup[n] && distract.indexOf(n) < 0) distract.push(n);
      }
      var answer = surahLabel(correct[0]);
      var occList = g.occ.map(function (o) { return surahLabel(o[0]) + " " + o[1]; }).join(EN ? ", " : "، ");
      return { q: T.mutaQ(surahLabel(promptOcc[0]), promptOcc[1]), prompt: g.text, answer: answer,
               options: shuffle(distract.map(surahLabel).concat([answer])),
               meta: { s: promptOcc[0], a: promptOcc[1] - 1, mode: "mutashabihat" },
               data: { name: SURAH_AR[promptOcc[0] - 1] }, occList: occList };
    });
  }

  // Distractors from other surahs when this surah is too short to supply
  // three (e.g. next-ayah in Al-Ikhlas): keeps the question in scope
  // instead of silently switching type/surah. hide>0 = last-N-words form.
  function fillOptions(options, answer, hide, bounds, skip) {
    if (options.length >= 3) return Promise.resolve(options);
    var lo = bounds.toS - bounds.fromS >= 3 ? bounds.fromS : 1;
    var hi = bounds.toS - bounds.fromS >= 3 ? bounds.toS : 114;
    var n = lo + Math.floor(Math.random() * (hi - lo + 1));
    return fetchSurah(n).then(function (d) {
      var pool = shuffle(d.ayahs.slice(1));
      for (var i = 0; i < pool.length && options.length < 3; i++) {
        var cand = pool[i];
        var full = cand;
        if (hide) {
          var w = cand.split(/\s+/);
          if (w.length < 2) continue;
          cand = w.slice(w.length - hide).join(" ");
        }
        if (skip && skip(full, cand)) continue;
        if (norm(cand) !== norm(answer) && options.indexOf(cand) < 0) options.push(cand);
      }
      return fillOptions(options, answer, hide, bounds, skip);
    });
  }

  function makeQuestion(scope, mode, forced, bounds) {
    bounds = bounds || boundsFor(scope, state.prefs);
    if (mode === "mutashabihat" || (forced && forced.mode === "mutashabihat")) {
      return makeMutashabihat(forced && forced.mode === "mutashabihat" ? forced : null,
                             forced ? null : bounds).then(function (q) {
        return q || makeQuestion(scope, "next", null, bounds);
      });
    }
    var m = mode === "mixed"
      ? pick(bounds.custom ? ["next", "complete", "which"] : ["next", "complete", "which", "mutashabihat"])
      : mode;
    if (forced && forced.mode) m = forced.mode;
    if (m === "mutashabihat") return makeQuestion(scope, "mutashabihat", forced, bounds);
    var spot = forced ? { s: forced.s, idx: forced.a }
      : bounds.custom ? pickInBounds(bounds, m)
      : { s: bounds.fromS + Math.floor(Math.random() * (bounds.toS - bounds.fromS + 1)), idx: null };
    var n = spot.s;
    return loadRepeats().then(function () { return fetchSurah(n); }).then(function (d) {
      var ayahs = d.ayahs;
      var idx;
      if (spot.idx !== null && spot.idx >= 1 && spot.idx < ayahs.length) idx = spot.idx;
      else if (m === "next") idx = 1 + Math.floor(Math.random() * Math.max(1, ayahs.length - 2));
      else idx = 1 + Math.floor(Math.random() * Math.max(1, ayahs.length - 1));
      if (idx >= ayahs.length) idx = ayahs.length - 1;
      if (m === "next" && idx >= ayahs.length - 1) idx = ayahs.length - 2;
      var prompt, answer, options = [], meta = { s: n, a: idx, mode: m };
      if (m === "which") {
        prompt = ayahs[idx];
        answer = EN ? SURAH_EN[n - 1] : d.name;
        var seen = {}; seen[answer] = 1;
        // A one-surah scope cannot supply distractors; draw them from the
        // whole Quran so the question stays answerable.
        var poolLo = bounds.toS - bounds.fromS >= 3 ? bounds.fromS : 1;
        var poolHi = bounds.toS - bounds.fromS >= 3 ? bounds.toS : 114;
        /* a surah where the same ayah also occurs is another right answer:
           never offer it («الم» opens six surahs) */
        var excl = {}; repeatsOf(n, idx + 1).forEach(function (o) { excl[o[0]] = 1; });
        var free = 0; for (var k = poolLo; k <= poolHi; k++) if (k !== n && !excl[k]) free++;
        if (free < 3) { poolLo = 1; poolHi = 114; }
        while (options.length < 3) {
          var other = poolLo + Math.floor(Math.random() * (poolHi - poolLo + 1));
          if (other === n || excl[other]) continue;
          var nm = EN ? SURAH_EN[other - 1] : null;
          if (nm && !seen[nm]) { seen[nm] = 1; options.push(nm); }
          else if (!EN && !seen["#" + other]) { seen["#" + other] = 1; options.push("#" + other); }
        }
        var resolve = EN ? Promise.resolve(options)
          : Promise.all(options.map(function (o) {
              return fetchSurah(+o.slice(1)).then(function (od) { return od.name; });
            }));
        return resolve.then(function (opts) {
          return { q: T.whichQ, prompt: prompt, answer: answer,
                   options: shuffle(opts.concat([answer])), meta: meta, data: d };
        });
      }
      if (m === "complete") {
        var words = ayahs[idx].split(/\s+/);
        if (words.length < 4) return makeQuestion(scope, "next", null, bounds);
        var hide = Math.min(3, Math.max(1, Math.floor(words.length / 3)));
        var keep = words.length - hide, head = norm2(words.slice(0, keep).join(" "));
        prompt = words.slice(0, keep).join(" ") + " …";
        answer = words.slice(keep).join(" ");
        /* another ayah that starts with the same words would make its ending a
           second right answer: never offer it */
        /* endings of every ayah in this surah that starts with the same words: any of them, from whichever ayah it is
           taken («القارعة» from «ما القارعة»), completes the prompt too (Dec 30, a test run found it at 101:10) */
        var badEnd = {};
        ayahs.forEach(function (t, i) {
          if (i === idx || !t) return; var tw = String(t).split(/\s+/);
          if (tw.length > keep && norm2(tw.slice(0, keep).join(" ")) === head) badEnd[norm2(tw.slice(keep).join(" "))] = 1;
        });
        var sameStart = function (full, cand) {
          if (badEnd[norm2(cand)]) return true;
          var fw = String(full).split(/\s+/);
          return fw.length > keep && norm2(fw.slice(0, keep).join(" ")) === head &&
            (norm2(fw.slice(keep).join(" ")) === norm2(cand) || norm2(fw.slice(fw.length - hide).join(" ")) === norm2(cand));
        };
        var pool = shuffle(ayahs.slice()).slice(0, 8);
        for (var i = 0; i < pool.length && options.length < 3; i++) {
          var w = pool[i].split(/\s+/);
          if (w.length < 2) continue;
          var cand = w.slice(w.length - hide).join(" ");
          if (sameStart(pool[i], cand)) continue;
          if (norm(cand) !== norm(answer) && options.indexOf(cand) < 0) options.push(cand);
        }
        return fillOptions(options, answer, hide, bounds, sameStart).then(function (opts) {
          return { q: T.completeQ, prompt: prompt, answer: answer,
                   options: shuffle(opts.concat([answer])), meta: meta, data: d };
        });
      }
      prompt = ayahs[idx];
      answer = ayahs[idx + 1];
      /* the same ayah elsewhere (al-Kafirun 3 and 5) has its own next ayah,
         which would be a second right answer: drop those from the options and
         name the position in the question */
      var others = repeatsOf(n, idx + 1);
      return Promise.all(others.map(function (o) {
        return fetchSurah(o[0]).then(function (od) { return od.ayahs[o[1]] || ""; }).catch(function () { return ""; });
      })).then(function (alts) {
        var bad = {};
        alts.forEach(function (t) { if (t && norm2(t) !== norm2(answer)) bad[norm2(t)] = 1; });
        var skipAlt = function (full) { return !!bad[norm2(full)]; };
        var cands = shuffle(ayahs.filter(function (_, i) { return i !== idx + 1 && i > 0; }));
        for (var j = 0; j < cands.length && options.length < 3; j++) {
          if (skipAlt(cands[j])) continue;
          if (norm(cands[j]) !== norm(answer) && options.indexOf(cands[j]) < 0) options.push(cands[j]);
        }
        return fillOptions(options, answer, 0, bounds, skipAlt).then(function (opts) {
          var qText = others.length
            ? T.nextQ + " (" + (EN ? SURAH_EN[n - 1] : d.name) + " · " + T.ayah + " " + num(idx + 1) + ")"
            : T.nextQ;
          return { q: qText, prompt: prompt, answer: answer,
                   options: shuffle(opts.concat([answer])), meta: meta, data: d };
        });
      });
    });
  }

  function chips(name, items, selected) {
    return '<div class="quiz-chips" role="radiogroup" aria-label="' + esc(name) + '">' +
      items.map(function (it) {
        return '<button type="button" class="quiz-chip" data-group="' + name + '" data-value="' + it[0] +
          '" aria-checked="' + (String(it[0]) === String(selected)) + '" role="radio">' + esc(it[1]) + "</button>";
      }).join("") + "</div>";
  }
  function surahOptions(selected) {
    var out = "";
    for (var i = 1; i <= 114; i++)
      out += '<option value="' + i + '"' + (i === selected ? " selected" : "") + ">" +
        i + " · " + esc(surahLabel(i)) + "</option>";
    return out;
  }
  function juzOptions(selected) {
    var out = "";
    for (var j = 1; j <= 30; j++) {
      var b = boundsFor("juz", { juz: j });
      out += '<option value="' + j + '"' + (j === selected ? " selected" : "") + ">" +
        T.juz + " " + j + " · " + esc(surahLabel(b.fromS)) + " " + b.fromA +
        " – " + esc(surahLabel(b.toS)) + " " + b.toA + "</option>";
    }
    return out;
  }

  function renderHome() {
    if (state.day !== today()) { state.day = today(); state.dayCount = 0; }
    var pct = Math.min(100, Math.round(state.dayCount / GOAL * 100));
    var due = dueMistakes();
    var dueHtml;
    if (due.length) {
      dueHtml = '<div class="quiz-card quiz-due"><p class="quiz-label">' + T.dueTitle +
        " · " + T.dueCount(due.length) + '</p><ul class="quiz-due-list">' +
        due.slice(0, 5).map(function (m) {
          return "<li>" + T.surah + " " + esc(surahLabel(m.s)) + " · " + T.ayah + " " +
            num(m.a + 1) + " <small>(" + esc(modeLabel(m.mode)) + ")</small></li>";
        }).join("") + "</ul>" +
        (due.length > 5 ? '<p class="quiz-ref">+ ' + (due.length - 5) + "</p>" : "") +
        '<p class="quiz-ref">' + T.srsNote + "</p>" +
        '<button type="button" class="quiz-start" id="quizReview">' + T.dueStart +
        " (" + Math.min(due.length, 20) + ")</button></div>";
    } else if (state.mistakes.length) {
      var nextDue = state.mistakes.map(function (m) { return m.due; }).sort()[0];
      dueHtml = '<div class="quiz-card quiz-due"><p class="quiz-label">' + T.dueTitle + "</p>" +
        "<p>" + T.dueNone + " " + T.upcoming(state.mistakes.length, nextDue) + "</p>" +
        '<p class="quiz-ref">' + T.srsNote + "</p></div>";
    } else {
      /* design review finding 29: an empty review card is left out until there is something to review */
      dueHtml = "";
    }
    var p = state.prefs;
    /* a first visit goes straight to choosing; the welcome back, the streak and today's goal appear once there is something in them */
    var fresh = !state.best && !state.streak && !state.dayCount && !state.mistakes.length;
    root.innerHTML =
      (fresh ? "" : '<div class="quiz-card quiz-welcome"><p class="quiz-hello">' + T.welcome + '</p>' +
      (state.streak || state.best ? '<div class="quiz-stats"><span><strong>' + num(state.streak) + '</strong> ' + T.streak + '</span>' +
      '<span><strong>' + num(state.best) + '</strong> ' + T.best + "</span></div>" : "") +
      '<div class="quiz-goal"><span>' + T.goal + ": " + num(state.dayCount) + (EN ? " / " : " من ") + num(GOAL) + " " + T.questions + "</span>" +
      '<div class="quiz-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div></div>') +
      dueHtml +
      '<div class="quiz-card"><p class="quiz-label">' + T.scope + "</p>" + chips("scope", T.scopes, p.scope) +
      '<div class="quiz-custom" id="quizCustomSurah"' + (p.scope === "surah" ? "" : " hidden") + '>' +
      '<p class="quiz-label"><label for="quizSurah">' + T.pickSurah + '</label></p>' +
      '<select id="quizSurah" class="quiz-select">' + surahOptions(p.surah) + "</select></div>" +
      '<div class="quiz-custom" id="quizCustomJuz"' + (p.scope === "juz" ? "" : " hidden") + '>' +
      '<p class="quiz-label"><label for="quizJuz">' + T.pickJuz + '</label></p>' +
      '<select id="quizJuz" class="quiz-select">' + juzOptions(p.juz) + "</select></div>" +
      '<p class="quiz-label">' + T.mode + "</p>" + chips("mode", T.modes, p.mode) +
      '<p class="quiz-label">' + T.count + "</p>" + chips("count", T.counts, p.count) +
      '<button type="button" class="quiz-start" id="quizStart">' + T.start + "</button></div>";
    root.querySelectorAll(".quiz-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll('[data-group="' + b.dataset.group + '"]').forEach(function (x) {
          x.setAttribute("aria-checked", x === b ? "true" : "false");
        });
        if (b.dataset.group === "scope") {
          document.getElementById("quizCustomSurah").hidden = b.dataset.value !== "surah";
          document.getElementById("quizCustomJuz").hidden = b.dataset.value !== "juz";
        }
      });
    });
    var reviewBtn = document.getElementById("quizReview");
    if (reviewBtn) reviewBtn.addEventListener("click", startReview);
    document.getElementById("quizStart").addEventListener("click", function () {
      state.prefs = {
        scope: root.querySelector('[data-group="scope"][aria-checked="true"]').dataset.value,
        mode: root.querySelector('[data-group="mode"][aria-checked="true"]').dataset.value,
        count: +root.querySelector('[data-group="count"][aria-checked="true"]').dataset.value,
        surah: +document.getElementById("quizSurah").value,
        juz: +document.getElementById("quizJuz").value
      };
      save();
      start(state.prefs);
    });
  }

  function start(prefs) {
    /* the day counts once a question is answered, not on opening (a failed
       load or an empty session used to keep the streak alive) */
    var bounds = boundsFor(prefs.scope, prefs);
    // Due mistakes inside the chosen scope come first (up to 3), as before;
    // not-yet-due mistakes stay on their schedule.
    var queue = dueMistakes().filter(function (m) {
      return inBounds(bounds, m.s, m.a + 1);
    }).slice(0, 3);
    session = { scope: prefs.scope, mode: prefs.mode, bounds: bounds,
                total: prefs.count, i: 0, score: 0, queue: queue, review: false };
    nextQuestion();
  }
  function startReview() {
    var queue = dueMistakes().slice(0, 20);
    if (!queue.length) { renderHome(); return; }
    session = { scope: "all", mode: "mixed", bounds: boundsFor("all", state.prefs),
                total: queue.length, i: 0, score: 0, queue: queue, review: true };
    nextQuestion();
  }

  function nextQuestion() {
    root.innerHTML = '<div class="quiz-card"><p class="quiz-loading">' + T.loading + "</p></div>";
    scrollToQuiz();
    var forced = session.queue.length ? session.queue.shift() : null;
    /* no question twice in one session: try another, and when a short
       surah has run out of different questions, end with what was asked
       (al-Kawthar used to ask the same question five times) */
    session.seen = session.seen || {};
    var tries = 0;
    function qKey(q) { return q.meta.s + ":" + q.meta.a + ":" + q.meta.mode + ":" + norm2(q.prompt); }
    function attempt() {
      return makeQuestion(session.scope, session.mode, forced, session.bounds).then(function (q) {
        if (forced || !session.seen[qKey(q)]) return q;
        if (++tries < 12) return attempt();
        return null;
      });
    }
    attempt().then(function (q) {
      if (!q) {
        if (session.i > 0) { session.total = session.i; renderResult(); return; }
        throw new Error("no question");
      }
      session.seen[qKey(q)] = 1;
      renderQuestion(q);
    }).catch(function () {
      root.innerHTML = '<div class="quiz-card"><p>' + T.error + '</p>' +
        '<button type="button" class="quiz-start" id="quizRetry">' + T.again + "</button></div>";
      document.getElementById("quizRetry").addEventListener("click", renderHome);
    });
  }

  function renderQuestion(q) {
    var pct = Math.round(session.i / session.total * 100);
    root.innerHTML =
      '<div class="quiz-card"><div class="quiz-progress"><span>' + num(session.i + 1) + " / " + num(session.total) + "</span>" +
      (session.review ? '<span class="quiz-review-tag">' + T.reviewSession + "</span>" : "") +
      '<div class="quiz-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div>' +
      '<p class="quiz-q">' + esc(q.q) + "</p>" +
      '<p class="quiz-prompt" lang="ar" dir="rtl">' + esc(q.prompt) + "</p>" +
      '<div class="quiz-options">' + q.options.map(function (o) {
        return '<button type="button" class="quiz-option" lang="ar" dir="rtl">' + esc(o) + "</button>";
      }).join("") + "</div>" +
      '<div class="quiz-feedback" aria-live="polite"></div></div>';
    root.querySelectorAll(".quiz-option").forEach(function (b) {
      b.addEventListener("click", function () { answer(q, b); });
    });
  }

  function answer(q, btn) {
    var ok = btn.textContent === q.answer;
    root.querySelectorAll(".quiz-option").forEach(function (b) {
      b.disabled = true;
      if (b.textContent === q.answer) b.classList.add("is-correct");
      else if (b === btn) b.classList.add("is-wrong");
    });
    var existing = findMistake(q.meta);
    var srsLine = "";
    if (ok) {
      session.score++;
      if (existing) {
        if (existing.step >= INTERVALS.length - 1) {
          state.mistakes = state.mistakes.filter(function (m) { return m !== existing; });
          srsLine = T.mastered;
        } else {
          existing.step += 1;
          existing.due = addDays(INTERVALS[existing.step]);
          srsLine = T.backIn(INTERVALS[existing.step]);
        }
      }
    } else if (existing) {
      existing.step = 0;
      existing.due = addDays(INTERVALS[0]);
      existing.lapses = (existing.lapses || 0) + 1;
      srsLine = T.backTomorrow;
    } else {
      state.mistakes.push({ s: q.meta.s, a: q.meta.a, mode: q.meta.mode,
                            step: 0, due: addDays(INTERVALS[0]), lapses: 0 });
      if (state.mistakes.length > 100) state.mistakes = state.mistakes.slice(-100);
      srsLine = T.backTomorrow;
    }
    touchDay();
    state.dayCount++;
    save();
    var fb = root.querySelector(".quiz-feedback");
    var ref = q.occList ? (EN ? "Appears in: " : "وردت في: ") + q.occList
      : T.surah + " " + (EN ? SURAH_EN[q.meta.s - 1] : (q.data ? q.data.name : SURAH_AR[q.meta.s - 1])) +
        " · " + T.ayah + " " + num(q.meta.a + 1);
    fb.innerHTML = '<p class="' + (ok ? "quiz-ok" : "quiz-no") + '">' +
      (ok ? T.correct : T.wrong + ' <span lang="ar" dir="rtl">' + esc(q.answer) + "</span>") +
      '</p><p class="quiz-ref">' + esc(ref) + "</p>" +
      (srsLine ? '<p class="quiz-ref quiz-srs">' + esc(srsLine) + "</p>" : "") +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="quizRepeat">' +
      T.repeat + ': <strong id="quizRepeatN">0</strong></button>' +
      '<button type="button" class="quiz-start quiz-next" id="quizNext">' +
      (session.i + 1 >= session.total ? T.finish : T.next) + "</button></div>";
    var n = 0;
    document.getElementById("quizRepeat").addEventListener("click", function () {
      document.getElementById("quizRepeatN").textContent = num(++n);
    });
    document.getElementById("quizNext").addEventListener("click", function () {
      session.i++;
      if (session.i >= session.total) renderResult(); else nextQuestion();
    });
    document.getElementById("quizNext").focus();
  }

  function scopeLabel() {
    if (session.review) return T.reviewSession;
    if (session.scope === "surah") return T.surah + " " + surahLabel(state.prefs.surah);
    if (session.scope === "juz") return T.juz + " " + state.prefs.juz;
    for (var i = 0; i < T.scopes.length; i++)
      if (T.scopes[i][0] === session.scope) return T.scopes[i][1];
    return "";
  }
  function cardOpts() {
    var due = dueMistakes().length;
    var url = "sakinaquran.net" + (EN ? "/en/memorization-quiz/" : "/memorization-quiz/");
    return {
      brand: EN ? "Sakina Quran" : "سكينة قرآن",
      title: T.cardTitle,
      big: session.score + " / " + session.total,
      sub: scopeLabel(),
      lines: [T.streakLine(state.streak), due ? T.dueLine(due) : ""],
      pct: Math.round(session.score / session.total * 100),
      url: url,
      text: T.cardText(session.score, session.total) + " — https://" + url,
      filename: "sakina-quiz-result.png",
      rtl: !EN
    };
  }

  function renderResult() {
    scrollToQuiz();
    var pct = Math.round(session.score / session.total * 100);
    var due = dueMistakes().length;
    var opts = cardOpts();
    var wa = "https://wa.me/?text=" + encodeURIComponent(opts.text);
    root.innerHTML =
      '<div class="quiz-card quiz-result"><p class="quiz-label">' + T.score + "</p>" +
      '<p class="quiz-score">' + num(session.score) + " / " + num(session.total) + "</p>" +
      '<div class="quiz-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<p class="quiz-review">' + (due ? T.dueCount(due) + ". " : "") + T.srsNote + "</p>" +
      '<img class="quiz-card-preview" id="quizCardPreview" alt="' + esc(T.share) + '" hidden>' +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="quizShare">' + T.share + "</button>" +
      '<a class="quiz-repeat quiz-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">' + T.whatsapp + "</a>" +
      '<button type="button" class="quiz-start quiz-next" id="quizAgain">' + T.again + "</button></div>" +
      '<p class="quiz-ref" id="quizShareStatus" aria-live="polite"></p></div>';
    document.getElementById("quizAgain").addEventListener("click", renderHome);
    if (window.SakinaShareCard) {
      window.SakinaShareCard.render(opts).then(function (blob) {
        var img = document.getElementById("quizCardPreview");
        if (!img) return;
        img.src = URL.createObjectURL(blob);
        img.hidden = false;
      }).catch(function () {});
    }
    document.getElementById("quizShare").addEventListener("click", function () {
      var status = document.getElementById("quizShareStatus");
      if (window.SakinaShareCard) {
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

  renderHome();
})();
