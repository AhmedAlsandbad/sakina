/* Surah pages: listen inside the text (Dec 24, from his design PDF).
   Tap an ayah -> «استمع من هنا»: the whole surah plays from that ayah in one of five
   voices, the ayah being recited is marked in gold with a side bar, a thin line under
   the header says where it is, and a 2px gold line at the top shows progress. The
   reciter's name is the switcher. Timings: mp3quran v4 ayah-timings for the same file.
   Without timings the surah plays from its start and nothing is marked.
   Also: a reading mode (header and tabs hidden, 48px «Aa» button for size and theme). */
(function () {
  "use strict";
  var page = document.querySelector(".surah-page"), box = document.getElementById("text");
  if (!page || !box) return;
  var EN = document.documentElement.lang === "en";
  var L = function (a, e) { return EN ? e : a; };
  var ard = function (n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); };
  var n = +page.dataset.surah || 0;
  var ayahs = Array.prototype.slice.call(page.querySelectorAll(".ayah[id^='ayah-']"));
  if (!n || !ayahs.length) return;
  var VOICES = [
    { id: "husary", name: L("الحصري", "Al-Husary"), code: "mahmoud-husary/r1" },
    { id: "minshawi", name: L("المنشاوي", "Al-Minshawi"), code: "muhammad-minshawi/r1" },
    { id: "basit", name: L("عبدالباسط", "Abdul Basit"), code: "abdulbasit-abdulsamad/r3" },
    { id: "afasy", name: L("العفاسي", "Alafasy"), code: "mishary-alafasy/r1" },
    { id: "maher", name: L("المعيقلي", "Al-Muaiqly"), code: "maher-muaiqly/r1" }
  ];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("sakina:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var reduce = function () { return document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var vi = Math.max(0, VOICES.findIndex(function (v) { return v.id === store.get("surahVoice", "husary"); }));
  var audio = new Audio(); audio.preload = "none";
  var timings = null, cur = 0, startAt = 1, token = 0, userScrolled = 0;
  /* Madina page of each ayah, from the page marks the generator put in the text. */
  var pageOf = (function () { var m = {}, pg = 0; Array.prototype.forEach.call(page.querySelectorAll(".pg-mark, .ayah[id^='ayah-']"), function (el) {
    if (el.classList.contains("pg-mark")) pg = +String((el.querySelector("b") || el).textContent).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }) || pg;
    else m[+el.id.slice(5)] = pg; }); return function (a) { return m[a] || 0; }; })();
  var saveRead = function (a) { store.set("lastRead", { s: n, a: a, p: pageOf(a) || undefined, t: Date.now() }); };
  var mmss = function (t) { t = Math.max(0, Math.floor(t || 0)); return ard(Math.floor(t / 60)) + ":" + ard(String(t % 60).padStart(2, "0")); };

  /* UI: progress line + "now" line under the header. */
  var prog = document.createElement("div"); prog.className = "sl-progress"; prog.setAttribute("aria-hidden", "true"); prog.hidden = true;
  var bar = document.createElement("div"); bar.className = "sl-bar"; bar.hidden = true; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", L("الاستماع للسورة", "Listening"));
  bar.innerHTML = '<button type="button" class="sl-pp" aria-label="' + L("إيقاف مؤقت", "Pause") + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="i-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="i-play" d="M7 5v14l11.5-7z"/></svg></button>' +
    '<span class="sl-txt" aria-live="polite"><span class="sl-where"></span><button type="button" class="sl-voice" aria-haspopup="true" aria-expanded="false"></button></span>' +
    '<span class="sl-time"></span><button type="button" class="sl-x" aria-label="' + L("إغلاق الاستماع", "Stop listening") + '">✕</button>' +
    '<div class="sl-menu" role="menu" hidden></div>';
  document.body.appendChild(prog); document.body.appendChild(bar);
  var menu = bar.querySelector(".sl-menu");
  menu.innerHTML = VOICES.map(function (v, i) { return '<button type="button" role="menuitemradio" data-v="' + i + '">' + v.name + '</button>'; }).join("") +
    '<a href="#listen" class="sl-more" role="menuitem">' + L("⋯ قرّاء أكتر", "⋯ More reciters") + '</a>';
  function placeBar() {
    var h = document.querySelector("header.top"), b = h && !document.documentElement.classList.contains("surah-focus") ? Math.max(0, h.getBoundingClientRect().bottom) : 0;
    bar.style.top = b + "px";
  }
  function paintVoice() {
    bar.querySelector(".sl-voice").textContent = VOICES[vi].name + " ▾";
    menu.querySelectorAll("[data-v]").forEach(function (b) { b.setAttribute("aria-checked", String(+b.dataset.v === vi)); });
  }
  function paintWhere() {
    bar.querySelector(".sl-where").textContent = timings ? L("يُسمع من الآية ", "Ayah ") + ard(cur || startAt) + " · " : L("السورة كاملة · ", "Whole surah · ");
    bar.querySelector(".sl-pp").classList.toggle("paused", audio.paused);
    document.documentElement.classList.toggle("sl-paused", audio.paused);
    bar.querySelector(".sl-pp").setAttribute("aria-label", audio.paused ? L("تشغيل", "Play") : L("إيقاف مؤقت", "Pause"));
  }
  function mark(a) {
    if (a === cur) return;
    var old = cur && document.getElementById("ayah-" + cur); if (old) old.classList.remove("is-playing");
    cur = a;
    var el = a && document.getElementById("ayah-" + a);
    if (el) {
      /* Dec 25 (design plan): a thin gold line runs under the ayah for as long as it is recited. */
      if (timings) {
        var i = timings.findIndex(function (r) { return r[0] === a; }), st = i >= 0 ? timings[i][1] : 0;
        var end = i >= 0 && timings[i + 1] ? timings[i + 1][1] : (audio.duration || 0) * 1000;
        var dur = Math.max(800, end - st), done = Math.min(dur, Math.max(0, audio.currentTime * 1000 - st));
        el.style.setProperty("--ay-dur", Math.round(dur) + "ms"); el.style.setProperty("--ay-at", -Math.round(done) + "ms");
      }
      el.classList.add("is-playing");
      if (Date.now() - userScrolled > 4000) {
        var r = el.getBoundingClientRect(), top = bar.getBoundingClientRect().bottom + 12, bottom = innerHeight - 110;
        if (r.top < top || r.bottom > bottom) scrollTo({ top: scrollY + r.top - top - 40, behavior: reduce() ? "auto" : "smooth" });
      }
      saveRead(a);
    }
    paintWhere();
  }
  function fetchTimings(code) {
    var key = "sakina:timings:" + code + "|" + n;
    try { var c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 7 * 864e5 && c.d && c.d.length) return Promise.resolve(c.d); } catch (e) {}
    return fetch("https://api.mp3quran.net/v4/recitations/" + code.split("/").map(encodeURIComponent).join("/") + "/surahs/" + n + "/ayah-timings")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (p) {
        var d = p && p.data, out = [], prev = -1;
        if (!d || d.surah !== n || !Array.isArray(d.ayahs)) return null;
        for (var i = 0; i < d.ayahs.length; i++) { var e = d.ayahs[i];
          if (!Array.isArray(e) || e.length < 3 || !isFinite(e[1]) || e[1] < prev) return null; prev = e[1]; out.push([e[0], e[1], e[2]]); }
        if (!out.length) return null;
        try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: out })); } catch (e) {}
        return out;
      }).catch(function () { return null; });
  }
  function ayahAt(t) {
    if (!timings) return 0; var ms = t * 1000, a = 0;
    for (var i = 0; i < timings.length; i++) { if (timings[i][1] <= ms + 60) a = timings[i][0]; else break; }
    return a > 0 ? a : (a === 0 ? 1 : 0);
  }
  function start(a, keepVoice) {
    var my = ++token, v = VOICES[vi];
    startAt = a || 1; timings = null;
    document.querySelectorAll("audio").forEach(function (x) { if (x !== audio && !x.paused) x.pause(); });
    if (window.sakinaMiniPause) try { window.sakinaMiniPause(); } catch (e) {}
    audio.src = "https://cdn.mp3quran.net/audio/" + v.code + "/" + String(n).padStart(3, "0") + ".mp3";
    bar.hidden = false; prog.hidden = false; placeBar(); paintVoice(); paintWhere();
    bar.querySelector(".sl-time").textContent = "…";
    document.documentElement.classList.add("surah-listening");
    var go = function () {
      if (my !== token) return;
      var seek = 0;
      if (timings && startAt > 1) { var row = timings.find(function (r) { return r[0] === startAt; }); if (row) seek = row[1] / 1000; }
      try { audio.currentTime = seek; } catch (e) {}
      audio.play().catch(function () { paintWhere(); });
    };
    fetchTimings(v.code).then(function (t) {
      if (my !== token) return; timings = t;
      if (audio.readyState >= 1) go(); else { audio.addEventListener("loadedmetadata", go, { once: true }); audio.load(); }
    });
    if (window.sakinaTrack) window.sakinaTrack("surah_listen", { surah: n, ayah: startAt, voice: v.id });
    if ("mediaSession" in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: (document.querySelector(".surah-banner b") || {}).textContent || "", artist: v.name, album: "سكينة" }); } catch (e) {}
  }
  function stop() {
    token++; audio.pause(); bar.hidden = true; prog.hidden = true; menu.hidden = true;
    var old = cur && document.getElementById("ayah-" + cur); if (old) old.classList.remove("is-playing"); cur = 0;
    document.documentElement.classList.remove("surah-listening");
  }
  audio.addEventListener("timeupdate", function () {
    /* A last timeupdate can arrive after the close button stopped it: don't mark an ayah again. */
    if (bar.hidden) return;
    var d = audio.duration; prog.style.transform = "scaleX(" + (d ? Math.min(1, audio.currentTime / d) : 0) + ")";
    bar.querySelector(".sl-time").textContent = mmss(audio.currentTime);
    var a = ayahAt(audio.currentTime); if (a) mark(a);
  });
  ["play", "pause"].forEach(function (ev) { audio.addEventListener(ev, paintWhere); });
  audio.addEventListener("ended", function () { mark(0); paintWhere(); });
  audio.addEventListener("error", function () { if (bar.hidden) return; bar.querySelector(".sl-where").textContent = L("هذه التلاوة غير متاحة الآن · ", "Not available now · "); });
  document.addEventListener("play", function (e) { if (e.target !== audio && e.target.tagName === "AUDIO" && !audio.paused) audio.pause(); }, true);
  addEventListener("wheel", function () { userScrolled = Date.now(); }, { passive: true });
  addEventListener("touchmove", function () { userScrolled = Date.now(); }, { passive: true });
  addEventListener("resize", placeBar); addEventListener("scroll", function () { if (!bar.hidden) placeBar(); }, { passive: true });
  bar.addEventListener("click", function (e) {
    if (e.target.closest(".sl-pp")) { if (audio.paused) audio.play().catch(function () {}); else audio.pause(); return; }
    if (e.target.closest(".sl-x")) { stop(); return; }
    if (e.target.closest(".sl-voice")) { menu.hidden = !menu.hidden; bar.querySelector(".sl-voice").setAttribute("aria-expanded", String(!menu.hidden)); return; }
    var vb = e.target.closest("[data-v]");
    if (vb) { vi = +vb.dataset.v; store.set("surahVoice", VOICES[vi].id); menu.hidden = true; start(cur || startAt); return; }
    if (e.target.closest(".sl-more")) { menu.hidden = true; stop(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) menu.hidden = true; });

  window.sakinaSurahListen = { start: start, stop: stop, playing: function () { return !audio.paused; } };

  /* Reading mode: hide the site around the text; a 48px «Aa» button for size and theme. */
  var aa = document.createElement("button"); aa.type = "button"; aa.className = "sf-aa"; aa.hidden = true; aa.textContent = "Aa"; aa.setAttribute("aria-label", L("حجم الخط والمظهر", "Text size and theme"));
  var sheet = document.createElement("div"); sheet.className = "sf-sheet"; sheet.hidden = true; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", L("إعدادات القراءة", "Reading settings"));
  sheet.innerHTML = '<div class="sf-row"><span>' + L("حجم الخط", "Text size") + '</span><button type="button" data-sf="-1">' + L("أ−", "A−") + '</button><button type="button" data-sf="1">' + L("أ+", "A+") + '</button></div>' +
    '<div class="sf-row"><span>' + L("المظهر", "Theme") + '</span><button type="button" data-th="light">' + L("ورق", "Paper") + '</button><button type="button" data-th="dark">' + L("ليل", "Night") + '</button><button type="button" data-th="tahajjud">' + L("تهجّد", "Tahajjud") + '</button></div>' +
    '<button type="button" class="sf-exit">' + L("اخرج من وضع القراءة", "Leave reading mode") + '</button>';
  document.body.appendChild(aa); document.body.appendChild(sheet);
  var rp = document.createElement("div"); rp.className = "sf-progress"; rp.setAttribute("aria-hidden", "true"); rp.hidden = true; document.body.appendChild(rp);
  var focusBtn = document.createElement("button"); focusBtn.type = "button"; focusBtn.className = "sf-enter"; focusBtn.textContent = L("وضع القراءة", "Reading mode");
  var sizeBar = document.querySelector(".surah-size");
  (sizeBar || page).insertAdjacentElement(sizeBar ? "beforeend" : "beforebegin", focusBtn);
  function readProgress() {
    if (rp.hidden) return; var r = page.getBoundingClientRect(), total = r.height - innerHeight;
    rp.style.transform = "scaleX(" + Math.max(0, Math.min(1, total > 0 ? -r.top / total : 1)) + ")";
  }
  function setFocus(on) {
    var de = document.documentElement;
    var doit = function () { de.classList.toggle("surah-focus", on); aa.hidden = !on; rp.hidden = !on; sheet.hidden = true; if (!on) de.classList.remove("tahajjud"); else if (store.get("tahajjud", false)) de.classList.add("tahajjud"); placeBar(); readProgress(); };
    if (document.startViewTransition && !reduce()) document.startViewTransition(doit); else doit();
    if (on) { var a = cur || (location.hash.match(/^#ayah-(\d+)$/) || [])[1]; var el = a && document.getElementById("ayah-" + a); (el || page).scrollIntoView({ block: el ? "center" : "start" }); }
  }
  focusBtn.addEventListener("click", function () { setFocus(true); if (window.sakinaTrack) window.sakinaTrack("surah_focus", { on: 1 }); });
  aa.addEventListener("click", function () { sheet.hidden = !sheet.hidden; });
  sheet.addEventListener("click", function (e) {
    var s = e.target.closest("[data-sf]"); if (s && sizeBar) { var b = sizeBar.querySelector('[data-size="' + s.dataset.sf + '"]'); if (b && !b.disabled) b.click(); return; }
    var t = e.target.closest("[data-th]");
    if (t) {
      var de = document.documentElement, th = t.dataset.th;
      var doit = function () {
        if (th === "tahajjud") { de.classList.add("tahajjud"); de.dataset.theme = "dark"; store.set("tahajjud", true); }
        else { de.classList.remove("tahajjud"); de.dataset.theme = th; store.set("tahajjud", false); }
        store.set("theme", de.dataset.theme);
      };
      if (document.startViewTransition && !reduce()) { de.classList.add("vt-fast"); document.startViewTransition(doit).finished.finally(function () { de.classList.remove("vt-fast"); }); } else doit();
      return;
    }
    if (e.target.closest(".sf-exit")) setFocus(false);
  });
  /* A tap on the text itself (not on an ayah's own sheet) leaves no trace; Escape leaves the mode. */
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("surah-focus")) setFocus(false); });
  /* In reading mode the place you reach is saved, so the surah index and the home card can bring you back. */
  var saveT = 0;
  addEventListener("scroll", function () {
    readProgress();
    if (!document.documentElement.classList.contains("surah-focus") || !audio.paused) return;
    clearTimeout(saveT); saveT = setTimeout(function () {
      for (var i = 0; i < ayahs.length; i++) { var r = ayahs[i].getBoundingClientRect(); if (r.bottom > 80) { saveRead(+ayahs[i].id.slice(5)); break; } }
    }, 600);
  }, { passive: true });
})();

/* Dec 24 (his ask, calm motion): on surah pages the ayahs below the first screen come in softly,
   one after another, the first time they scroll into view. Nothing is hidden from search engines or
   from anyone with reduced motion; the text is in the page either way. */
(function () {
  var de = document.documentElement;
  if (de.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  var ays = document.querySelectorAll(".surah-text .ayah"); if (!ays.length) return;
  var vh = innerHeight, k = 0;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); var el = e.target; el.style.setProperty("--d", (k++ % 6) * 45 + "ms"); el.classList.add("ay-in"); });
  }, { rootMargin: "0px 0px -8% 0px" });
  var arm = function () { ays.forEach(function (a) { if (a.classList.contains("ay-rise") || a.classList.contains("ay-in")) return; var r = a.getBoundingClientRect(); if (r.height && r.top > vh) { a.classList.add("ay-rise"); io.observe(a); } }); };
  arm();
  /* the full text sits in a folded section: arm it when it opens */
  var d = ays[0].closest("details"); if (d) d.addEventListener("toggle", function () { if (d.open) requestAnimationFrame(arm); });
})();
