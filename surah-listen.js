/* Surah pages: listen inside the text (Dec 24, from his design PDF).
   Tap an ayah -> «استمع للآية»: that ayah only plays (Dec 27, جيمي) in one of five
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
  var timings = null, cur = 0, startAt = 1, singleAyah = 0, token = 0, userScrolled = 0, want = false, retries = 0, retryT = null, stallT = null, resumePos = 0;
  /* Madina page of each ayah, from the page marks the generator put in the text. */
  var pageOf = (function () { var m = {}, pg = 0; Array.prototype.forEach.call(page.querySelectorAll(".pg-mark, .ayah[id^='ayah-']"), function (el) {
    if (el.classList.contains("pg-mark")) pg = +String((el.querySelector("b") || el).textContent).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }) || pg;
    else m[+el.id.slice(5)] = pg; }); return function (a) { return m[a] || 0; }; })();
  var saveRead = function (a) { var p = pageOf(a); store.set("lastRead", { s: n, a: a, p: p || undefined, v: "text", t: Date.now() }); if (p) store.set("mushafPage", p); };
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
    if (retries && want) { bar.querySelector(".sl-where").textContent = L("انقطع البث، جارٍ إعادة الاتصال (" + ard(retries) + ")… · ", "Connection lost, reconnecting (" + retries + ")… · ");
      bar.querySelector(".sl-pp").classList.toggle("paused", audio.paused); return; }
    bar.querySelector(".sl-where").textContent = singleAyah ? L("الآية ", "Ayah ") + ard(singleAyah) + L(" بس · ", " only · ") : (timings ? L("يُسمع من الآية ", "Ayah ") + ard(cur || startAt) + " · " : L("السورة كاملة · ", "Whole surah · "));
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
  function start(a, keepVoice, single) {
    var my = ++token, v = VOICES[vi]; want = true; retries = 0; resumePos = 0; clearTimeout(retryT); retryT = null;
    startAt = a || 1; singleAyah = single ? startAt : 0; timings = null;
    document.querySelectorAll("audio").forEach(function (x) { if (x !== audio && !x.paused) x.pause(); });
    if (window.sakinaMiniPause) try { window.sakinaMiniPause(); } catch (e) {}
    audio.src = "https://cdn.mp3quran.net/audio/" + v.code + "/" + String(n).padStart(3, "0") + ".mp3";
    bar.hidden = false; prog.hidden = false; placeBar(); paintVoice(); paintWhere();
    bar.querySelector(".sl-time").textContent = "…";
    document.documentElement.classList.add("surah-listening");
    var go = function () {
      if (my !== token) return;
      var seek = 0;
      if (timings && (startAt > 1 || singleAyah)) { var row = timings.find(function (r) { return r[0] === startAt; }); if (row) seek = row[1] / 1000; }
      try { audio.currentTime = seek; } catch (e) {}
      audio.play().catch(function (e) { if (e && e.name === "NotAllowedError") { want = false; paintWhere(); } else fail(); });
    };
    fetchTimings(v.code).then(function (t) {
      if (my !== token) return; timings = t;
      if (singleAyah && !t) { want = false; bar.querySelector(".sl-where").textContent = L("توقيت الآية غير متاح دلوقتي · ", "Ayah timing unavailable · "); return; }
      if (audio.readyState >= 1) go(); else { audio.addEventListener("loadedmetadata", go, { once: true }); audio.load(); }
    });
    if (window.sakinaTrack) window.sakinaTrack("surah_listen", { surah: n, ayah: startAt, voice: v.id });
    if ("mediaSession" in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: (document.querySelector(".surah-banner b") || {}).textContent || "", artist: v.name, album: "سكينة", artwork: window.sakinaLockArt ? window.sakinaLockArt({husary:"mahmoud-khalil-al-husary",minshawi:"muhammad-siddiq-al-minshawi",basit:"abdulbasit-abdulsamad",afasy:"mishary-rashid-alafasy",maher:"maher-al-muaiqly"}[v.id]) : undefined }); } catch (e) {}
  }
  /* Dec 27: a dropped recitation reconnects at the second it dropped. */
  function fail() {
    if (!want || bar.hidden || retryT) return;
    if (!navigator.onLine) { paintWhere(); return; }
    if (retries >= 10) { want = false; retries = 0;
      bar.querySelector(".sl-where").textContent = L("هذه التلاوة غير متاحة الآن · ", "Not available now · "); return; }
    retries++;
    if (audio.currentTime > 0) resumePos = audio.currentTime;
    paintWhere();
    var my = token;
    retryT = setTimeout(function () {
      retryT = null; if (!want || my !== token) return;
      audio.load();
      if (resumePos > 0) audio.addEventListener("loadedmetadata", function () {
        if (audio.duration > resumePos + 5) { try { audio.currentTime = resumePos; } catch (e) {} } }, { once: true });
      armStall();
      audio.play().catch(function (e) { if (e && e.name === "NotAllowedError") { want = false; paintWhere(); } else fail(); });
    }, Math.min(30000, 900 * Math.pow(2, Math.min(retries - 1, 5))) + Math.random() * 400);
  }
  function armStall() { clearTimeout(stallT); stallT = setTimeout(function () {
    if (want && (audio.paused || audio.readyState < 3)) fail(); }, 15000); }
  function stop() {
    want = false; singleAyah = 0; retries = 0; clearTimeout(retryT); retryT = null; clearTimeout(stallT);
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
    if (singleAyah && timings && !audio.paused) {
      var row = timings.find(function (r) { return r[0] === singleAyah; });
      if (row && audio.currentTime * 1000 >= row[2] - 40) {
        want = false; audio.pause();
        try { audio.currentTime = row[1] / 1000; } catch (e) {}
        paintWhere();
      }
    }
  });
  ["play", "pause"].forEach(function (ev) { audio.addEventListener(ev, paintWhere); });
  audio.addEventListener("ended", function () { mark(0); paintWhere(); });
  audio.addEventListener("error", function () { if (!bar.hidden) fail(); });
  audio.addEventListener("playing", function () { retries = 0; clearTimeout(stallT); paintWhere(); });
  audio.addEventListener("waiting", function () { if (want) armStall(); });
  audio.addEventListener("stalled", function () { if (want) armStall(); });
  var wdTime = 0, wdAt = Date.now();
  setInterval(function () {
    if (!want || retryT || bar.hidden) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (Math.abs(audio.currentTime - wdTime) > 0.1) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (!audio.paused && Date.now() - wdAt > 20000) { wdAt = Date.now(); fail(); }
  }, 2000);
  window.addEventListener("online", function () { if (want && audio.paused && !retryT) { retries = 0; fail(); } });
  document.addEventListener("play", function (e) { if (e.target !== audio && e.target.tagName === "AUDIO" && want) { want = false; clearTimeout(retryT); retryT = null; audio.pause(); paintWhere(); } }, true);
  addEventListener("wheel", function () { userScrolled = Date.now(); }, { passive: true });
  addEventListener("touchmove", function () { userScrolled = Date.now(); }, { passive: true });
  addEventListener("resize", placeBar); addEventListener("scroll", function () { if (!bar.hidden) placeBar(); }, { passive: true });
  bar.addEventListener("click", function (e) {
    if (e.target.closest(".sl-pp")) {
      if (want) { want = false; retries = 0; clearTimeout(retryT); retryT = null; clearTimeout(stallT); audio.pause(); paintWhere(); }
      else { want = true; audio.play().catch(function () { fail(); }); }
      return; }
    if (e.target.closest(".sl-x")) { stop(); return; }
    if (e.target.closest(".sl-voice")) { menu.hidden = !menu.hidden; bar.querySelector(".sl-voice").setAttribute("aria-expanded", String(!menu.hidden)); return; }
    var vb = e.target.closest("[data-v]");
    if (vb) { vi = +vb.dataset.v; store.set("surahVoice", VOICES[vi].id); menu.hidden = true; start(cur || startAt, false, !!singleAyah); return; }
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
  aa.addEventListener("click", function () { sheet.hidden = !sheet.hidden; if (!sheet.hidden && typeof paintStop === "function") paintStop(); });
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
    if (e.target.closest(".sf-exit")) { var off = topAyah(); setFocus(false); offerRibbon(off); }
  });
  /* A tap on the text itself (not on an ayah's own sheet) leaves no trace; Escape leaves the mode. */
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.documentElement.classList.contains("surah-focus") && !penOn) { var off = topAyah(); setFocus(false); offerRibbon(off); } });
  /* Dec 26 (his ask, then «زي شرايط المصحف»): a ribbon bookmark, like the ribbon sewn into a printed mushaf. In the
     «Aa» panel he places it, then taps the ayah where he stopped: a woven gold ribbon drops from the top edge of the
     page frame to that ayah and settles, while a light highlight spreads over the ayah from right to left. It hangs in
     the frame's margin, never over the text. Coming back, the page opens at the ayah, the ribbon falls into place once
     and the highlight glows briefly. Moving it slides the ribbon; removing it draws the ribbon back up (with undo).
     The mark lives in the same bookmarks store as the ayah sheet's «علامة» (sakina:ayahMarks), as its one entry with
     k "stop"; the automatic resume point (sakina:lastRead) is left alone. The place control turns itself off after one
     mark so taps work as before. */
  var RIB_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5h8v19l-4-3.6-4 3.6z" fill="currentColor" opacity=".9"/><path d="M9.6 2.5v15.6M14.4 2.5v15.6" stroke="#fff" stroke-opacity=".35" stroke-width=".7" stroke-dasharray="1.2 1.2" fill="none"/></svg>';
  var SLUG = location.pathname.replace(/\/$/, "").split("/").pop();
  var bannerName = function () { var b = page.querySelector(".surah-banner b"); return b ? b.textContent.trim() : ""; };
  var readMarks = function () { var l = store.get("ayahMarks", []); return Array.isArray(l) ? l : []; };
  var stopMark = function () { return readMarks().find(function (m) { return m && m.k === "stop"; }) || null; };
  var writeStop = function (m) { var l = readMarks().filter(function (x) { return x && x.k !== "stop"; }); if (m) l.unshift(m); var rb = function (x) { return /^stop/.test(x.k || ""); }; store.set("ayahMarks", l.filter(rb).concat(l.filter(function (x) { return !rb(x); }).slice(0, 50))); };
  var penOn = false, undoPrev = null, toastT = 0;
  /* the ribbon itself: body with a woven texture and stitched edges, a fold where it leaves the frame, a swallowtail end */
  var rib = document.createElement("div"); rib.className = "sk-ribbon"; rib.setAttribute("aria-hidden", "true"); rib.hidden = true;
  rib.innerHTML = '<i class="rb-fold"></i><i class="rb-body"></i><i class="rb-tail"></i>';
  page.appendChild(rib);
  var penRow = document.createElement("div"); penRow.className = "sf-row sf-pen-row";
  penRow.innerHTML = '<span>' + L("شريطة العلامة", "Ribbon bookmark") + '</span>' +
    '<button type="button" class="sf-pen" aria-pressed="false">' + RIB_SVG + '<b></b></button>' +
    '<button type="button" class="sf-pen-go" hidden></button>' +
    '<button type="button" class="sf-pen-clear" hidden>' + L("ارفع الشريطة", "Remove ribbon") + '</button>';
  sheet.insertBefore(penRow, sheet.querySelector(".sf-exit"));
  var penHint = document.createElement("div"); penHint.className = "sf-pen-hint"; penHint.hidden = true; penHint.setAttribute("role", "status");
  document.body.appendChild(penHint);
  var ribTo = 0;
  function placeRibbon(how) {
    var m = stopMark(), el = m && m.s === n && document.getElementById("ayah-" + m.a);
    var shown = el && page.offsetParent !== null && el.getClientRects().length;
    if (!shown) {
      if (!rib.hidden && how === "up") { rib.classList.remove("rb-in"); rib.style.setProperty("--rb-h", "0px"); clearTimeout(ribTo); ribTo = setTimeout(function () { rib.hidden = true; }, reduce() ? 0 : 520); }
      else if (how !== "up") rib.hidden = true;
      return;
    }
    /* the ribbon lies on the Madina page that holds the ayah: it leaves the frame at that page's start mark (or the top of
       the frame on the first page), so a long surah never gets a ribbon running beside every line above */
    var pr = page.getBoundingClientRect(), r = el.getClientRects()[0], top = 0;
    var marks = page.querySelectorAll(".pg-mark");
    for (var k = marks.length - 1; k >= 0; k--) { if (marks[k].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) { var mr = marks[k].getBoundingClientRect(); top = Math.max(0, Math.round(mr.top - pr.top - 8)); break; } }
    rib.style.setProperty("--rb-top", top + "px");
    var h = Math.max(40, Math.round(r.top + r.height / 2 - pr.top + 10 - top));
    clearTimeout(ribTo);
    if (rib.hidden || how === "drop") {
      rib.hidden = false; rib.classList.remove("rb-in"); rib.style.setProperty("--rb-h", "0px");
      void rib.offsetHeight; rib.classList.add("rb-in");
    }
    rib.style.setProperty("--rb-h", h + "px");
  }
  function paintStop(how) {
    var m = stopMark();
    ayahs.forEach(function (el) { var on = !!(m && m.s === n && el.id === "ayah-" + m.a); el.classList.toggle("is-stop", on); if (!on) el.classList.remove("stop-new", "stop-glow"); });
    var go = penRow.querySelector(".sf-pen-go"), clr = penRow.querySelector(".sf-pen-clear"), put = penRow.querySelector(".sf-pen b");
    go.hidden = !m; clr.hidden = !m;
    put.textContent = m ? L("انقل الشريطة", "Move ribbon") : L("ضع الشريطة على آية", "Place the ribbon");
    penRow.classList.toggle("has-mark", !!m);
    if (m) go.textContent = L("اذهب للعلامة · ", "Go to mark · ") + (m.s === n ? L("الآية ", "ayah ") + ard(m.a) : (m.name || "") + " " + ard(m.a));
    placeRibbon(how);
  }
  function hint(html, ms) {
    clearTimeout(toastT); penHint.innerHTML = html; penHint.hidden = false;
    if (ms) toastT = setTimeout(function () { penHint.hidden = true; }, ms);
  }
  function setPen(on) {
    penOn = on; document.documentElement.classList.toggle("pen-on", on);
    penRow.querySelector(".sf-pen").setAttribute("aria-pressed", String(on));
    if (on) { sheet.hidden = true; hint('<span>' + RIB_SVG + L("اضغط على الآية اللي وقفت عندها", "Tap the ayah where you stopped") + '</span><button type="button" data-pen-cancel>' + L("إلغاء", "Cancel") + '</button>'); }
    else if (!undoPrev) penHint.hidden = true;
  }
  penRow.addEventListener("click", function (e) {
    if (e.target.closest(".sf-pen")) { setPen(!penOn); return; }
    if (e.target.closest(".sf-pen-clear")) { undoPrev = stopMark(); writeStop(null); paintStop("up"); sheet.hidden = true;
      hint('<span>' + L("اترفعت الشريطة", "Ribbon removed") + '</span><button type="button" data-pen-undo>' + L("تراجع", "Undo") + '</button>', 6000); return; }
    if (e.target.closest(".sf-pen-go")) { var m = stopMark(); if (!m) return; sheet.hidden = true;
      if (m.s === n) { var el = document.getElementById("ayah-" + m.a); if (el) { el.scrollIntoView({ block: "center", behavior: reduce() ? "auto" : "smooth" }); glow(el); } }
      else location.href = (EN ? "/en" : "") + "/surahs/" + (m.slug || "") + "/#ayah-" + m.a; }
  });
  penHint.addEventListener("click", function (e) {
    if (e.target.closest("[data-pen-cancel]")) { setPen(false); return; }
    if (e.target.closest("[data-pen-undo]")) { writeStop(undoPrev); undoPrev = null; paintStop("drop"); penHint.hidden = true; }
  });
  function glow(el) { el.classList.remove("stop-glow"); void el.offsetWidth; el.classList.add("stop-glow"); setTimeout(function () { el.classList.remove("stop-glow"); }, 1800); }
  /* while placing, a tap on an ayah marks it instead of opening the ayah sheet */
  document.addEventListener("click", function (e) {
    if (!penOn) return;
    var el = e.target.closest && e.target.closest(".surah-text .ayah[id^='ayah-']"); if (!el || !box.contains(el)) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var a = +el.id.slice(5), before = stopMark(); undoPrev = before;
    writeStop({ k: "stop", stop: 1, s: n, a: a, slug: SLUG, name: bannerName(), t: Date.now() });
    setPen(false);
    paintStop(before && before.s === n ? "slide" : "drop");
    el.classList.remove("stop-new"); void el.offsetWidth; el.classList.add("stop-new");
    if (window.sakinaTrack) window.sakinaTrack("stop_mark", { surah: n, ayah: a });
    hint('<span>' + L("الشريطة عند الآية ", "Ribbon at ayah ") + ard(a) + '</span><button type="button" data-pen-undo>' + L("تراجع", "Undo") + '</button>', 6000);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && penOn) setPen(false); });
  addEventListener("storage", function (e) { if (e.key === "sakina:ayahMarks") paintStop("slide"); });
  /* keep the ribbon on its ayah when the text reflows: size steps, rotation, the folded text opening, fonts arriving */
  var reflow = 0, onReflow = function () { cancelAnimationFrame(reflow); reflow = requestAnimationFrame(function () { placeRibbon("slide"); }); };
  if ("ResizeObserver" in window) new ResizeObserver(onReflow).observe(page);
  var det = page.closest("details"); if (det) det.addEventListener("toggle", onReflow);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onReflow);
  /* Leaving reading mode: a quiet offer to put the ribbon on the ayah at the top of the screen, one tap, gone by
     itself after a few seconds; leaving is never held up, and a ribbon placed by hand moves only on that tap. */
  function topAyah() { for (var i = 0; i < ayahs.length; i++) { var r = ayahs[i].getBoundingClientRect(); if (r.bottom > 80) return +ayahs[i].id.slice(5); } return 0; }
  function offerRibbon(a) {
    if (!a || a <= 1) return; var m = stopMark(); if (m && m.s === n && m.a === a) return;
    setTimeout(function () {
      hint('<span>' + RIB_SVG + L("تحط الشريطة عند الآية ", "Put the ribbon at ayah ") + ard(a) + L("؟", "?") + '</span><button type="button" data-pen-offer="' + a + '">' + L("ضعها", "Place it") + '</button>', 8000);
    }, 400);
  }
  penHint.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pen-offer]"); if (!b) return;
    var a = +b.dataset.penOffer, before = stopMark(); undoPrev = before;
    writeStop({ k: "stop", stop: 1, s: n, a: a, slug: SLUG, name: bannerName(), t: Date.now() });
    paintStop(before && before.s === n ? "slide" : "drop");
    var el = document.getElementById("ayah-" + a); if (el) { el.classList.remove("stop-new"); void el.offsetWidth; el.classList.add("stop-new"); }
    if (window.sakinaTrack) window.sakinaTrack("stop_mark", { surah: n, ayah: a, from: "exit" });
    hint('<span>' + L("الشريطة عند الآية ", "Ribbon at ayah ") + ard(a) + '</span><button type="button" data-pen-undo>' + L("تراجع", "Undo") + '</button>', 6000);
  });

  paintStop("drop");
  (function () { var m = stopMark(); if (!m || m.s !== n) return; var el = document.getElementById("ayah-" + m.a); if (el && location.hash === "#ayah-" + m.a) setTimeout(function () { glow(el); }, 350); })();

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
