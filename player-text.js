"use strict";
/* Player sheet surah text + ayah tracking (Phase D).
   Loaded lazily by app-core.js the first time the user taps «نص السورة» in the
   player sheet, together with player-text.css — neither is in the initial load.

   Text: one JSON per surah from /AhmedAlsandbad/sakina/preview-dec29-adhkar/quran-text/NNN.json (Tanzil Uthmani v1.1,
   Hafs, CC BY 3.0 verbatim; split by scripts/build_surah_text.py). Only the
   surah being played is fetched; the service worker runtime cache and the
   in-memory map below serve repeats.

   Timings: mp3quran v4 ayah-timings, keyed by the recitation code embedded in
   the audio URL itself (cdn.mp3quran.net/audio/{code}/018.mp3), so the timings
   describe the exact file being played. Highlight + autoscroll + tap-to-seek
   exist ONLY when that fetch succeeds and validates for this code+surah.
   Any failure (404 for untimed/partial moshafs, archive.org reciters with no
   code, offline, malformed payload) degrades silently to plain scrollable
   text — never a guessed highlight. */
(function () {
  if (window.sakinaPlayerText) return;

  var audio = document.getElementById("audio");
  var sheet = document.getElementById("sheet");
  var btn = document.getElementById("shTextBtn");
  if (!audio || !sheet || !btn) return;

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (s) { return String(s).replace(/\d/g, function (d) { return AR[d]; }); };
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var MANUAL_PAUSE_MS = 6000;
  var TIMING_CACHE_MS = 7 * 24 * 3600e3; // mp3quran sends max-age=86400 + 7d SWR

  var open = false;
  var panel = null, scrollEl = null, headEl = null, noteEl = null, resumeBtn = null, shareBtn = null, curData = null, cardP = null;
  var curKey = "";          // code|surah|url of what the panel currently shows
  var entries = null;       // validated [[ayah,start_ms,end_ms],...] or null
  var firstStart = null;    // ayah -> first start_ms (tap-to-seek)
  var ayahEls = {};         // ayah number -> element (0 = basmalah line)
  var activeAyah = null, activeIdx = -1;
  var pauseUntil = 0, resumeTimer = null;
  var reqSeq = 0;
  var textCache = new Map();
  var timingCache = new Map(); // code|surah -> entries|null (session, incl. 404s)

  function surahOf(it) {
    if (!it || it.kind !== "file") return 0;
    var n = Number(it.n) || 0;
    if (!(n >= 1 && n <= 114)) {
      var k = String(it.key || "");
      var m = k.match(/^(?:q:[^:]+|r|sleep):(\d{1,3})$/);
      if (m) n = Number(m[1]);
      else if (k === "fatiha:sadaqa") n = 1;
    }
    return n >= 1 && n <= 114 ? n : 0;
  }
  function codeOf(it) {
    var m = String((it && it.url) || "").match(/cdn\.mp3quran\.net\/audio\/(.+?)\/\d{3}\.mp3(?:[?#]|$)/);
    return m ? m[1] : "";
  }
  function currentItem() {
    var st = window.sakinaPlayerState ? window.sakinaPlayerState() : null;
    return st && st.current ? st.item : null;
  }
  function track(name, params) {
    try { if (window.sakinaTrack) window.sakinaTrack(name, params || {}); } catch (e) {}
  }

  function buildPanel() {
    panel = document.createElement("section");
    panel.className = "pt-panel";
    panel.id = "shTextPanel";
    panel.setAttribute("aria-label", "نص السورة");
    panel.hidden = true;
    btn.setAttribute("aria-controls", "shTextPanel");

    var head = document.createElement("div");
    head.className = "pt-head";
    headEl = document.createElement("b");
    headEl.className = "pt-title";
    resumeBtn = document.createElement("button");
    resumeBtn.type = "button";
    resumeBtn.className = "pt-resume";
    resumeBtn.textContent = "متابعة التمرير التلقائي";
    resumeBtn.hidden = true;
    resumeBtn.addEventListener("click", function () {
      pauseUntil = 0;
      resumeBtn.hidden = true;
      scrollToAyah(activeAyah, false);
    });
    shareBtn = document.createElement("button");
    shareBtn.type = "button"; shareBtn.className = "pt-share"; shareBtn.hidden = true;
    shareBtn.textContent = "مشاركة الآية";
    shareBtn.addEventListener("click", shareActiveAyah);
    head.appendChild(headEl);
    head.appendChild(shareBtn);
    head.appendChild(resumeBtn);

    scrollEl = document.createElement("div");
    scrollEl.className = "pt-scroll";
    scrollEl.setAttribute("tabindex", "0");
    scrollEl.setAttribute("aria-label", "نص السورة، قابل للتمرير");

    noteEl = document.createElement("p");
    noteEl.className = "pt-note";

    panel.appendChild(head);
    panel.appendChild(scrollEl);
    panel.appendChild(noteEl);

    var row = sheet.querySelector(".sheet-row");
    sheet.insertBefore(panel, row || null);

    scrollEl.addEventListener("click", onAyahTap);
    ["wheel", "touchmove", "pointerdown"].forEach(function (ev) {
      scrollEl.addEventListener(ev, onManualScroll, { passive: true });
    });
    scrollEl.addEventListener("keydown", function (e) {
      if (/Arrow|Page|Home|End| /.test(e.key)) onManualScroll();
    });
  }

  function onManualScroll() {
    if (!entries) return;
    pauseUntil = Date.now() + MANUAL_PAUSE_MS;
    resumeBtn.hidden = false;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(function () {
      resumeBtn.hidden = true;
      if (open) scrollToAyah(activeAyah, false);
    }, MANUAL_PAUSE_MS + 50);
  }

  function loadCard() {
    if (window.sakinaVerseCard) return Promise.resolve(window.sakinaVerseCard);
    return cardP || (cardP = new Promise(function (res, rej) {
      var t = document.createElement("script"); t.src = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/verse-card.js?v=a1940818"; t.async = true;
      t.onload = function () { window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card")); };
      t.onerror = function () { cardP = null; rej(new Error("card")); };
      document.head.appendChild(t);
    }));
  }
  function paintShareBtn() {
    if (shareBtn) shareBtn.hidden = !(curData && activeAyah >= 1);
  }
  function shareActiveAyah() {
    if (!curData || !(activeAyah >= 1)) return;
    var n = curData.surah, a = activeAyah, text = curData.ayahs[a - 1];
    if (!text) return;
    if (a === 1 && n !== 1 && n !== 9) text = text.replace(/^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*/, "");
    shareBtn.disabled = true;
    loadCard().then(function (card) {
      var it = currentItem();
      card.open({ kind: "ayah", lang: "ar", surah: n, ayah: a, title: "سورة " + curData.name,
        text: text, num: a, quran: true, ref: curData.name + " · الآية " + ard(a),
        reciter: it && it.sub ? it.sub : "",
        file: "sakina-" + n + "-" + a,
        track: function (name, p) { track(name, Object.assign({ surah: n, ayah: a, source: "player" }, p || {})); } });
    }).catch(function () {}).finally(function () { shareBtn.disabled = false; });
  }
  function onAyahTap(e) {
    if (!entries || !firstStart) return;
    var el = e.target.closest ? e.target.closest("[data-ayah]") : null;
    if (!el || !scrollEl.contains(el)) return;
    var ayah = Number(el.getAttribute("data-ayah"));
    if (!firstStart.has(ayah) || !audio.getAttribute("src")) return;
    pauseUntil = 0;
    resumeBtn.hidden = true;
    try { audio.currentTime = firstStart.get(ayah) / 1000; } catch (err) { return; }
    track("player_text_ayah_seek", { ayah: ayah });
    updateHighlight(true);
  }

  function setNote(timed) {
    noteEl.textContent = "";
    var credit = document.createElement("span");
    credit.appendChild(document.createTextNode("النص القرآني بالرسم العثماني برواية حفص عن عاصم، مصدره "));
    var a = document.createElement("a");
    a.href = "https://tanzil.net/";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "مشروع تنزيل (Tanzil Project)";
    credit.appendChild(a);
    credit.appendChild(document.createTextNode(" برخصة CC BY 3.0 دون تغيير في النص."));
    noteEl.appendChild(credit);
    if (timed === true) {
      var t = document.createElement("span");
      t.appendChild(document.createTextNode(" توقيت الآيات تلقائي وقد لا يكون دقيقًا تمامًا — المصدر: "));
      var m = document.createElement("a");
      m.href = "https://mp3quran.net/";
      m.target = "_blank";
      m.rel = "noopener noreferrer";
      m.textContent = "mp3quran.net";
      t.appendChild(m);
      t.appendChild(document.createTextNode(". اضغط أي آية للانتقال إليها."));
      noteEl.appendChild(t);
    } else if (timed === false) {
      var u = document.createElement("span");
      u.textContent = " التتبّع التلقائي للآيات غير متاح لهذه التلاوة.";
      noteEl.appendChild(u);
    }
  }

  function renderText(data) {
    curData = data;
    ayahEls = {};
    activeAyah = null;
    activeIdx = -1;
    scrollEl.textContent = "";
    scrollEl.scrollTop = 0;
    var p = document.createElement("p");
    p.className = "pt-text";
    p.lang = "ar";
    data.ayahs.forEach(function (text, i) {
      var n = i + 1;
      var body = text;
      /* Tanzil prefixes the basmalah inline to ayah 1 (except al-Fatiha,
         where it IS ayah 1, and at-Tawba, which has none). The stored text
         stays verbatim; at render time the 4-word basmalah becomes its own
         line so an ayah-0 timing entry highlights the basmalah alone
         instead of the whole first ayah. */
      if (n === 1 && data.surah !== 1 && data.surah !== 9) {
        var toks = text.split(" ");
        if (toks.length > 4) {
          var bas = document.createElement("span");
          bas.className = "pt-basmalah pt-ayah";
          bas.setAttribute("data-ayah", "0");
          bas.textContent = toks.slice(0, 4).join(" ");
          p.appendChild(bas);
          ayahEls[0] = bas;
          body = toks.slice(4).join(" ");
        }
      }
      var span = document.createElement("span");
      span.className = "pt-ayah";
      span.setAttribute("data-ayah", String(n));
      span.appendChild(document.createTextNode(body + " "));
      var num = document.createElement("span");
      num.className = "pt-num";
      num.setAttribute("aria-label", "الآية " + ard(n));
      num.textContent = "﴿" + ard(n) + "﴾";
      span.appendChild(num);
      p.appendChild(span);
      p.appendChild(document.createTextNode(" "));
      ayahEls[n] = span;
    });
    scrollEl.appendChild(p);
  }

  function fetchText(n) {
    if (textCache.has(n)) return Promise.resolve(textCache.get(n));
    var url = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/quran-text/" + String(n).padStart(3, "0") + ".json?v=1";
    return fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        if (!d || d.surah !== n || !Array.isArray(d.ayahs) || d.ayahs.length !== d.ayah_count) {
          throw new Error("bad text payload");
        }
        textCache.set(n, d);
        return d;
      });
  }

  function validateTimings(payload, n, ayahCount) {
    var d = payload && payload.data;
    if (!d || d.surah !== n || !Array.isArray(d.ayahs) || !d.ayahs.length) return null;
    var out = [];
    var prevStart = -1;
    for (var i = 0; i < d.ayahs.length; i++) {
      var e = d.ayahs[i];
      if (!Array.isArray(e) || e.length < 3) return null;
      var ayah = e[0], start = e[1], end = e[2];
      if (!Number.isInteger(ayah) || ayah < -1 || ayah > ayahCount) return null;
      if (!isFinite(start) || !isFinite(end) || start < 0 || end < start) return null;
      if (start < prevStart) return null; // heard order must be monotonic
      prevStart = start;
      out.push([ayah, start, end]);
    }
    /* Edition guard: timings for a different recording of the same surah
       would run well past this file's duration. The closing du'a tail is
       inside the file, so last end must not exceed it by more than slack. */
    var dur = audio.duration;
    if (isFinite(dur) && dur > 0 && out[out.length - 1][2] / 1000 > dur + 30) return null;
    return out;
  }

  function fetchTimings(code, n, ayahCount) {
    if (!code) return Promise.resolve(null);
    var key = code + "|" + n;
    if (timingCache.has(key)) return Promise.resolve(timingCache.get(key));
    var lsKey = "sakina:timings:" + key;
    try {
      var cached = JSON.parse(localStorage.getItem(lsKey));
      if (cached && Date.now() - cached.t < TIMING_CACHE_MS) {
        var valid = validateTimings({ data: { surah: n, ayahs: cached.d } }, n, ayahCount);
        if (valid) { timingCache.set(key, valid); return Promise.resolve(valid); }
      }
    } catch (e) {}
    var url = "https://api.mp3quran.net/v4/recitations/" +
      code.split("/").map(encodeURIComponent).join("/") +
      "/surahs/" + n + "/ayah-timings";
    return fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (payload) {
        var valid = validateTimings(payload, n, ayahCount);
        timingCache.set(key, valid);
        if (valid) {
          try { localStorage.setItem(lsKey, JSON.stringify({ t: Date.now(), d: valid })); } catch (e) {}
        }
        return valid;
      })
      .catch(function () {
        timingCache.set(key, null); // silent fallback for this session
        return null;
      });
  }

  function scrollToAyah(ayah, instant) {
    if (ayah === null || ayah === undefined || ayah < 0) return;
    var el = ayahEls[ayah];
    if (!el || !open || sheet.hidden) return;
    var target = el.offsetTop - scrollEl.clientHeight / 2 + el.offsetHeight / 2;
    target = Math.max(0, target);
    var reduce = reducedMotion.matches || document.documentElement.dataset.motion === "reduce";
    var far = Math.abs(target - scrollEl.scrollTop) > scrollEl.clientHeight * 1.5;
    scrollEl.scrollTo({ top: target, behavior: instant || reduce || far ? "auto" : "smooth" });
  }

  function updateHighlight(forceScroll) {
    if (!open || !entries) return;
    var t = audio.currentTime * 1000;
    var lo = 0, hi = entries.length - 1, idx = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (entries[mid][1] <= t) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    /* Last entry with start <= t: gaps between ayahs and the closing du'a
       tail keep the last heard ayah lit; before the first start (istiadhah
       with no -1 row) nothing is lit. Duplicate entries (repeated ayahs)
       resolve by interval, so a repeat re-lights and re-scrolls naturally. */
    var ayah = idx < 0 ? null : entries[idx][0];
    if (ayah === activeAyah && idx === activeIdx) {
      if (forceScroll) scrollToAyah(ayah, false);
      return;
    }
    if (activeAyah !== null && ayahEls[activeAyah]) ayahEls[activeAyah].classList.remove("on");
    activeAyah = ayah;
    activeIdx = idx;
    if (ayah !== null && ayahEls[ayah]) ayahEls[ayah].classList.add("on");
    panel.dataset.activeAyah = ayah === null ? "" : String(ayah);
    paintShareBtn();
    if (Date.now() >= pauseUntil) scrollToAyah(ayah, false);
  }

  function syncToItem() {
    var it = currentItem();
    var n = surahOf(it);
    if (!n) { close(); return; }
    var code = codeOf(it);
    var key = code + "|" + n + "|" + it.url;
    if (key === curKey && panel.dataset.state === "ready") { updateHighlight(true); return; }
    curKey = key;
    var seq = ++reqSeq;
    entries = null;
    firstStart = null;
    curData = null;
    activeAyah = null;
    activeIdx = -1;
    pauseUntil = 0;
    resumeBtn.hidden = true;
    panel.dataset.state = "loading";
    panel.dataset.surah = String(n);
    panel.dataset.timed = "pending";
    panel.dataset.activeAyah = "";
    panel.classList.remove("pt-timed");
    headEl.textContent = "نص السورة";
    scrollEl.textContent = "";
    var loading = document.createElement("p");
    loading.className = "pt-loading";
    loading.textContent = "جارٍ تحميل نص السورة…";
    scrollEl.appendChild(loading);
    setNote(null);

    fetchText(n).then(function (data) {
      if (seq !== reqSeq) return null;
      headEl.textContent = "نص سورة " + data.name + " · " + ard(data.ayah_count) + " آية";
      renderText(data);
      panel.dataset.state = "ready";
      return fetchTimings(code, n, data.ayah_count);
    }).then(function (valid) {
      if (seq !== reqSeq || valid === undefined) return;
      entries = valid;
      panel.dataset.timed = valid ? "true" : "false";
      panel.classList.toggle("pt-timed", !!valid);
      if (valid) {
        firstStart = new Map();
        valid.forEach(function (e) { if (!firstStart.has(e[0])) firstStart.set(e[0], e[1]); });
      }
      setNote(!!valid);
      track("player_text_open", { surah: n, timed: !!valid });
      updateHighlight(true);
    }).catch(function () {
      if (seq !== reqSeq) return;
      panel.dataset.state = "error";
      panel.dataset.timed = "false";
      scrollEl.textContent = "";
      var p = document.createElement("p");
      p.className = "pt-loading";
      p.textContent = "تعذّر تحميل نص السورة. تحقق من الإنترنت ثم حاول مرة أخرى.";
      var retry = document.createElement("button");
      retry.type = "button";
      retry.className = "pt-resume";
      retry.textContent = "إعادة المحاولة";
      retry.addEventListener("click", function () { curKey = ""; syncToItem(); });
      p.appendChild(document.createElement("br"));
      p.appendChild(retry);
      scrollEl.appendChild(p);
      setNote(false);
    });
  }

  function loadQuranFont() {
    if (document.querySelector('link[data-sakina-quran-font]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/fonts.css?v=18bd6d95";
    l.dataset.sakinaQuranFont = "1";
    document.head.appendChild(l);
  }

  function openPanel() {
    if (!panel) buildPanel();
    open = true;
    panel.hidden = false;
    sheet.classList.add("text-open");
    btn.setAttribute("aria-expanded", "true");
    loadQuranFont();
    syncToItem();
  }
  function close() {
    open = false;
    if (panel) panel.hidden = true;
    btn.setAttribute("aria-controls", "shTextPanel");
    sheet.classList.remove("text-open");
    btn.setAttribute("aria-expanded", "false");
  }

  ["timeupdate", "seeked", "playing"].forEach(function (ev) {
    audio.addEventListener(ev, function () { updateHighlight(false); });
  });
  document.addEventListener("sakina:trackchange", function () {
    if (open) syncToItem();
    else curKey = ""; // next open re-derives from the new track
  });
  document.addEventListener("sakina:sheetopen", function () {
    if (open) updateHighlight(true);
  });

  window.sakinaPlayerText = {
    toggle: function () { if (open) close(); else openPanel(); },
    close: close,
    isOpen: function () { return open; },
    /* Shared with player-stage.js (وضع العرض) so both views read the same
       verbatim text, the same validated timings and the same caches. */
    api: {
      surahOf: surahOf,
      codeOf: codeOf,
      currentItem: currentItem,
      fetchText: fetchText,
      fetchTimings: fetchTimings
    }
  };
})();
