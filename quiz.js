/* Sakina memorization quiz — Hafs text only (Tanzil Uthmani, CC BY 3.0).
   Original implementation for Sakina; no third-party code or assets.
   State is local-only (no account): streak, daily goal, mistakes that
   return until answered correctly. */
(function () {
  "use strict";
  var root = document.getElementById("quizApp");
  if (!root) return;
  var EN = document.documentElement.lang === "en";
  var SURAH_EN = ["Al-Fatiha", "Al-Baqarah", "Aal Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir", "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa", "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams", "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat", "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"];
  var SURAH_AR = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
  var T = EN ? {
    welcome: "Welcome back", goal: "Today's goal", questions: "questions",
    streak: "day streak", best: "best", start: "Start the quiz",
    scope: "Scope", mode: "Question type",
    scopes: [["amma", "Juz' Amma (78–114)"], ["short", "Short surahs (93–114)"], ["all", "Whole Quran"]],
    modes: [["mixed", "Mixed"], ["next", "Next ayah"], ["complete", "Complete the ayah"], ["which", "Which surah?"], ["mutashabihat", "Mutashabihat (identical ayahs)"]],
    nextQ: "What is the next ayah?", completeQ: "Complete the ayah",
    whichQ: "In which surah is this ayah?", mutaQ: function (s, a) { return "This ayah is in Surah " + s + ", ayah " + a + ", with exactly the same wording. In which other surah does it also appear?"; },
    correct: "Correct — well done", wrong: "Not quite. The correct answer:",
    next: "Next question", finish: "See result", again: "Play again",
    score: "Your score", review: "Mistakes return in your next session until you master them.",
    repeat: "Repeat counter", loading: "Loading…", error: "Could not load the text. Check your connection and try again.",
    share: "Share result", of: "of", surah: "Surah", ayah: "ayah"
  } : {
    welcome: "أهلًا بعودتك", goal: "هدف اليوم", questions: "أسئلة",
    streak: "أيام متتالية", best: "الأفضل", start: "ابدأ الاختبار",
    scope: "النطاق", mode: "نوع الأسئلة",
    scopes: [["amma", "جزء عمّ (٧٨–١١٤)"], ["short", "قصار السور (٩٣–١١٤)"], ["all", "القرآن كله"]],
    modes: [["mixed", "متنوع"], ["next", "الآية التالية"], ["complete", "أكمل الآية"], ["which", "في أي سورة؟"], ["mutashabihat", "المتشابهات"]],
    nextQ: "ما الآية التالية؟", completeQ: "أكمل الآية",
    whichQ: "في أي سورة هذه الآية؟", mutaQ: function (s, a) { return "هذه الآية في سورة " + s + "، الآية " + a + "، بنفس الألفاظ تمامًا. وفي أي سورة أخرى وردت أيضًا؟"; },
    correct: "أحسنت — إجابة صحيحة", wrong: "ليست الصواب. الإجابة الصحيحة:",
    next: "السؤال التالي", finish: "النتيجة", again: "العب مرة أخرى",
    score: "نتيجتك", review: "أخطاؤك تعود في جلستك القادمة حتى تتقنها.",
    repeat: "عدّاد التكرار", loading: "جارٍ التحميل…", error: "تعذّر تحميل النص. تحقق من الاتصال وحاول مجددًا.",
    share: "شارك النتيجة", of: "من", surah: "سورة", ayah: "الآية"
  };
  var TOTAL = 10, GOAL = 10;
  var cache = {};
  var state = load();
  var session = null;

  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem("sakina:quiz") || "{}");
      return { streak: s.streak || 0, best: s.best || 0, lastDay: s.lastDay || "",
               day: s.day || "", dayCount: s.dayCount || 0, mistakes: s.mistakes || [] };
    } catch (e) { return { streak: 0, best: 0, lastDay: "", day: "", dayCount: 0, mistakes: [] }; }
  }
  function save() { try { localStorage.setItem("sakina:quiz", JSON.stringify(state)); } catch (e) {} }
  function touchDay() {
    var t = today();
    if (state.day !== t) { state.day = t; state.dayCount = 0; }
    if (state.lastDay !== t) {
      var y = new Date(); y.setDate(y.getDate() - 1);
      var ys = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
      state.streak = state.lastDay === ys ? state.streak + 1 : 1;
      state.best = Math.max(state.best, state.streak);
      state.lastDay = t;
    }
    save();
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function norm(s) { return s.replace(/[ً-ٰٟۖ-ۭ]/g, "").replace(/\s+/g, " ").trim(); }

  function fetchSurah(n) {
    if (cache[n]) return Promise.resolve(cache[n]);
    var p = ("00" + n).slice(-3);
    return fetch("/quran-text/" + p + ".json").then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) { cache[n] = d; return d; });
  }
  function range(scope) {
    if (scope === "short") return [93, 114];
    if (scope === "all") return [1, 114];
    return [78, 114];
  }
  function surahName(n, data) { return EN ? SURAH_EN[n - 1] : (data ? data.name : ""); }

  var mutaCache = null;
  function makeMutashabihat(forced) {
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
      if (!g) { g = pick(groups); promptOcc = pick(g.occ); }
      var others = g.occ.filter(function (o) { return o[0] !== promptOcc[0]; });
      var correct = pick(others);
      var inGroup = {}; g.occ.forEach(function (o) { inGroup[o[0]] = 1; });
      var distract = [];
      while (distract.length < 3) {
        var n = 1 + Math.floor(Math.random() * 114);
        if (!inGroup[n] && distract.indexOf(n) < 0) distract.push(n);
      }
      var name = function (n) { return EN ? SURAH_EN[n - 1] : SURAH_AR[n - 1]; };
      var answer = name(correct[0]);
      var occList = g.occ.map(function (o) { return name(o[0]) + " " + o[1]; }).join(EN ? ", " : "، ");
      return { q: T.mutaQ(name(promptOcc[0]), promptOcc[1]), prompt: g.text, answer: answer,
               options: shuffle(distract.map(name).concat([answer])),
               meta: { s: promptOcc[0], a: promptOcc[1] - 1, mode: "mutashabihat" },
               data: { name: SURAH_AR[promptOcc[0] - 1] }, occList: occList };
    });
  }

  function makeQuestion(scope, mode, forced) {
    if (mode === "mutashabihat" || (forced && forced.mode === "mutashabihat"))
      return makeMutashabihat(forced && forced.mode === "mutashabihat" ? forced : null);
    var r = range(scope);
    var n = forced ? forced.s : r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1));
    return fetchSurah(n).then(function (d) {
      var ayahs = d.ayahs;
      var m = mode === "mixed" ? pick(["next", "complete", "which", "mutashabihat"]) : mode;
      if (m === "mutashabihat") return makeMutashabihat(null);
      if (forced && forced.mode) m = forced.mode;
      // Avoid ayah 1 (bismillah is prefixed inline in the Tanzil text),
      // except where it is the only sensible choice.
      var idx;
      if (forced && forced.a >= 1 && forced.a < ayahs.length) idx = forced.a;
      else if (m === "next") idx = 1 + Math.floor(Math.random() * Math.max(1, ayahs.length - 2));
      else idx = 1 + Math.floor(Math.random() * Math.max(1, ayahs.length - 1));
      if (idx >= ayahs.length) idx = ayahs.length - 1;
      if (m === "next" && idx >= ayahs.length - 1) idx = ayahs.length - 2;
      var prompt, answer, options = [], meta = { s: n, a: idx, mode: m };
      if (m === "which") {
        prompt = ayahs[idx];
        answer = surahName(n, d);
        var seen = {}; seen[answer] = 1;
        while (options.length < 3) {
          var other = r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1));
          if (other === n) continue;
          var nm = EN ? SURAH_EN[other - 1] : null;
          if (nm && !seen[nm]) { seen[nm] = 1; options.push(nm); }
          else if (!EN) {
            // Arabic names need the surah file; collect numbers, resolve below.
            if (!seen["#" + other]) { seen["#" + other] = 1; options.push("#" + other); }
          }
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
        if (words.length < 4) return makeQuestion(scope, "next", null);
        var hide = Math.min(3, Math.max(1, Math.floor(words.length / 3)));
        prompt = words.slice(0, words.length - hide).join(" ") + " …";
        answer = words.slice(words.length - hide).join(" ");
        var pool = shuffle(ayahs.slice()).slice(0, 8);
        for (var i = 0; i < pool.length && options.length < 3; i++) {
          var w = pool[i].split(/\s+/);
          if (w.length < 2) continue;
          var cand = w.slice(w.length - hide).join(" ");
          if (norm(cand) !== norm(answer) && options.indexOf(cand) < 0) options.push(cand);
        }
        if (options.length < 3) return makeQuestion(scope, "next", null);
        return { q: T.completeQ, prompt: prompt, answer: answer,
                 options: shuffle(options.concat([answer])), meta: meta, data: d };
      }
      // next ayah
      prompt = ayahs[idx];
      answer = ayahs[idx + 1];
      var cands = shuffle(ayahs.filter(function (_, i) { return i !== idx + 1 && i > 0; }));
      for (var j = 0; j < cands.length && options.length < 3; j++) {
        if (norm(cands[j]) !== norm(answer) && options.indexOf(cands[j]) < 0) options.push(cands[j]);
      }
      if (options.length < 3) return makeQuestion(scope, "which", null);
      return { q: T.nextQ, prompt: prompt, answer: answer,
               options: shuffle(options.concat([answer])), meta: meta, data: d };
    });
  }

  function chips(name, items, selected) {
    return '<div class="quiz-chips" role="radiogroup" aria-label="' + esc(name) + '">' +
      items.map(function (it) {
        return '<button type="button" class="quiz-chip" data-group="' + name + '" data-value="' + it[0] +
          '" aria-checked="' + (it[0] === selected) + '" role="radio">' + esc(it[1]) + "</button>";
      }).join("") + "</div>";
  }

  function renderHome() {
    if (state.day !== today()) { state.day = today(); state.dayCount = 0; }
    var pct = Math.min(100, Math.round(state.dayCount / GOAL * 100));
    root.innerHTML =
      '<div class="quiz-card quiz-welcome"><p class="quiz-hello">' + T.welcome + '</p>' +
      '<div class="quiz-stats"><span><strong>' + state.streak + '</strong> ' + T.streak + '</span>' +
      '<span><strong>' + state.best + '</strong> ' + T.best + "</span></div>" +
      '<div class="quiz-goal"><span>' + T.goal + ": " + state.dayCount + " / " + GOAL + " " + T.questions + "</span>" +
      '<div class="quiz-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div></div>' +
      '<div class="quiz-card"><p class="quiz-label">' + T.scope + "</p>" + chips("scope", T.scopes, "amma") +
      '<p class="quiz-label">' + T.mode + "</p>" + chips("mode", T.modes, "mixed") +
      '<button type="button" class="quiz-start" id="quizStart">' + T.start + "</button></div>";
    root.querySelectorAll(".quiz-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll('[data-group="' + b.dataset.group + '"]').forEach(function (x) {
          x.setAttribute("aria-checked", x === b ? "true" : "false");
        });
      });
    });
    document.getElementById("quizStart").addEventListener("click", function () {
      var scope = root.querySelector('[data-group="scope"][aria-checked="true"]').dataset.value;
      var mode = root.querySelector('[data-group="mode"][aria-checked="true"]').dataset.value;
      start(scope, mode);
    });
  }

  function start(scope, mode) {
    touchDay();
    session = { scope: scope, mode: mode, i: 0, score: 0,
                queue: state.mistakes.slice(0, 3) };
    nextQuestion();
  }

  function nextQuestion() {
    root.innerHTML = '<div class="quiz-card"><p class="quiz-loading">' + T.loading + "</p></div>";
    var forced = session.queue.length ? session.queue.shift() : null;
    makeQuestion(session.scope, session.mode, forced).then(renderQuestion).catch(function () {
      root.innerHTML = '<div class="quiz-card"><p>' + T.error + '</p>' +
        '<button type="button" class="quiz-start" id="quizRetry">' + T.again + "</button></div>";
      document.getElementById("quizRetry").addEventListener("click", renderHome);
    });
  }

  function renderQuestion(q) {
    var pct = Math.round(session.i / TOTAL * 100);
    root.innerHTML =
      '<div class="quiz-card"><div class="quiz-progress"><span>' + (session.i + 1) + " / " + TOTAL + "</span>" +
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
    if (ok) {
      session.score++;
      state.mistakes = state.mistakes.filter(function (m) {
        return !(m.s === q.meta.s && m.a === q.meta.a && m.mode === q.meta.mode);
      });
    } else if (!state.mistakes.some(function (m) {
        return m.s === q.meta.s && m.a === q.meta.a && m.mode === q.meta.mode; })) {
      state.mistakes.push(q.meta);
      if (state.mistakes.length > 50) state.mistakes = state.mistakes.slice(-50);
    }
    state.dayCount++;
    save();
    var fb = root.querySelector(".quiz-feedback");
    var ref = q.occList ? (EN ? "Appears in: " : "وردت في: ") + q.occList
      : T.surah + " " + surahName(q.meta.s, q.data) + " · " + T.ayah + " " + (q.meta.a + 1);
    fb.innerHTML = '<p class="' + (ok ? "quiz-ok" : "quiz-no") + '">' +
      (ok ? T.correct : T.wrong + ' <span lang="ar" dir="rtl">' + esc(q.answer) + "</span>") +
      '</p><p class="quiz-ref">' + esc(ref) + "</p>" +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="quizRepeat">' +
      T.repeat + ': <strong id="quizRepeatN">0</strong></button>' +
      '<button type="button" class="quiz-start quiz-next" id="quizNext">' +
      (session.i + 1 >= TOTAL ? T.finish : T.next) + "</button></div>";
    var n = 0;
    document.getElementById("quizRepeat").addEventListener("click", function () {
      document.getElementById("quizRepeatN").textContent = ++n;
    });
    document.getElementById("quizNext").addEventListener("click", function () {
      session.i++;
      if (session.i >= TOTAL) renderResult(); else nextQuestion();
    });
    document.getElementById("quizNext").focus();
  }

  function renderResult() {
    var pct = Math.round(session.score / TOTAL * 100);
    root.innerHTML =
      '<div class="quiz-card quiz-result"><p class="quiz-label">' + T.score + "</p>" +
      '<p class="quiz-score">' + session.score + " / " + TOTAL + "</p>" +
      '<div class="quiz-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<p class="quiz-review">' + T.review + "</p>" +
      '<div class="quiz-actions"><button type="button" class="quiz-repeat" id="quizShare">' + T.share + "</button>" +
      '<button type="button" class="quiz-start quiz-next" id="quizAgain">' + T.again + "</button></div></div>";
    document.getElementById("quizAgain").addEventListener("click", renderHome);
    document.getElementById("quizShare").addEventListener("click", function () {
      var text = (EN ? "I scored " : "نتيجتي ") + session.score + "/" + TOTAL +
        (EN ? " in Sakina's Quran memorization quiz" : " في اختبار حفظ القرآن على سكينة") +
        " — https://sakinaquran.net" + (EN ? "/en/memorization-quiz/" : "/memorization-quiz/");
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text);
    });
  }

  renderHome();
})();
