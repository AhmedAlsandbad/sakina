/* Madina mushaf reader (/mushaf/) — Phase E.
   604 KFGQPC old-Madani pages; lazy-loads current ±1 only, no precache
   (the service worker runtime-caches visited pages under its cap).
   Metadata: Tanzil CC BY 3.0 (mushaf-data.js). */
"use strict";
(function () {
  var root = document.getElementById("mushafReader");
  if (!root || !window.SAKINA_MUSHAF) return;
  var NAMES = window.SAKINA_MUSHAF.names, PAGES = window.SAKINA_MUSHAF.pages;
  var $ = function (s) { return root.querySelector(s); };
  var img = $("#mrImg"), loading = $("#mrLoading"), frame = $("#mrFrame");
  var ar = function (n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var clamp = function (n) { return Math.min(604, Math.max(1, n | 0)); };
  var pageUrl = function (n) { return "/mushaf/pages/p" + String(n).padStart(3, "0") + ".webp"; };

  /* first page of each surah / juz, derived from metadata */
  var surahPage = {}, juzPage = {};
  PAGES.forEach(function (r, i) {
    r[6].forEach(function (s) { if (!(s in surahPage)) surahPage[s] = i + 1; });
    if (!(r[4] in juzPage)) juzPage[r[4]] = i + 1;
  });

  function initialPage() {
    var q = new URLSearchParams(location.search).get("page");
    if (q && +q >= 1 && +q <= 604) return +q;
    var m = location.hash.match(/^#mushaf\/(\d{1,3})$/);
    if (m && +m[1] >= 1 && +m[1] <= 604) return +m[1];
    var s = new URLSearchParams(location.search).get("surah");
    if (s && surahPage[+s]) return surahPage[+s];
    return clamp(store.get("mushafPage", 1) || 1);
  }

  var cur = initialPage();
  var bookmarks = store.get("mushafBookmarks", []);
  if (!Array.isArray(bookmarks)) bookmarks = [];

  function meta(n) { return PAGES[n - 1]; }
  function surahName(s) { return NAMES[s - 1]; }

  function render() {
    var r = meta(cur);
    $("#mrSurah").textContent = "سورة " + r[6].map(surahName).join(" · ");
    $("#mrJuz").textContent = "الجزء " + ar(r[4]) + " · الحزب " + ar(r[5]);
    $("#mrPageNo").textContent = ar(cur);
    $("#mrRange").textContent = surahName(r[0]) + " " + ar(r[1]) + " – " +
      (r[2] === r[0] ? ar(r[3]) : surahName(r[2]) + " " + ar(r[3]));
    img.alt = "صفحة " + cur + " من المصحف المدني: " + $("#mrRange").textContent;
    loading.hidden = false;
    img.onload = function () { loading.hidden = true; };
    img.onerror = function () { loading.textContent = "تعذّر تحميل الصفحة، تحقق من الاتصال ثم حدّث."; loading.hidden = false; };
    if (img.dataset.page !== String(cur)) { img.dataset.page = cur; img.src = pageUrl(cur); }
    else if (img.complete && img.naturalWidth) loading.hidden = true;
    /* lazy-load neighbours only (current ±1) */
    [cur - 1, cur + 1].forEach(function (n) {
      if (n >= 1 && n <= 604) { var pre = new Image(); pre.src = pageUrl(n); }
    });
    $("#mrPrev").disabled = cur <= 1;
    $("#mrNext").disabled = cur >= 604;
    var slider = $("#mrJuzSlider");
    if (document.activeElement !== slider) slider.value = r[4];
    $("#mrJuzLabel").textContent = "الجزء " + ar(r[4]);
    var marked = bookmarks.some(function (b) { return b.page === cur; });
    frame.classList.toggle("bookmarked", marked);
    var bm = $("#mrBookmark");
    bm.setAttribute("aria-pressed", String(marked));
    bm.textContent = marked ? "الشريط هنا" : "ضع شريطًا";
    store.set("mushafPage", cur);
    try { history.replaceState(null, "", "/mushaf/?page=" + cur); } catch (e) {}
    root.querySelectorAll(".mr-index button").forEach(function (b) {
      b.classList.toggle("on", +b.dataset.surah === r[0]);
    });
    updateListenLabel();
  }
  function go(n) { cur = clamp(n); render(); }

  $("#mrNext").onclick = function () { go(cur + 1); };
  $("#mrPrev").onclick = function () { go(cur - 1); };
  document.addEventListener("keydown", function (e) {
    if (e.target.matches("input,select,textarea")) return;
    if (e.key === "ArrowLeft") go(cur + 1);       /* RTL: forward is left */
    else if (e.key === "ArrowRight") go(cur - 1);
  });

  /* swipe + tap zones on the page */
  var stage = $("#mrStage"), tx = null, ty = null, moved = false;
  stage.addEventListener("touchstart", function (e) {
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; moved = false;
  }, { passive: true });
  stage.addEventListener("touchmove", function (e) {
    if (tx !== null && Math.abs(e.touches[0].clientX - tx) > 12) moved = true;
  }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      go(cur + (dx > 0 ? 1 : -1)); /* swipe right = next (RTL book) */
    }
  }, { passive: true });
  stage.addEventListener("click", function (e) {
    if (moved) { moved = false; return; }
    var rect = stage.getBoundingClientRect(), x = (e.clientX - rect.left) / rect.width;
    if (x < 0.28) go(cur + 1);        /* tap left third: next */
    else if (x > 0.72) go(cur - 1);   /* tap right third: previous */
  });

  /* juz slider */
  $("#mrJuzSlider").addEventListener("input", function (e) {
    $("#mrJuzLabel").textContent = "الجزء " + ar(+e.target.value);
  });
  $("#mrJuzSlider").addEventListener("change", function (e) { go(juzPage[+e.target.value]); });

  /* panels: فهرس السور / الشرائط */
  function togglePanel(id, btn) {
    var p = $(id), open = p.hidden;
    ["#mrIndexPanel", "#mrMarksPanel"].forEach(function (s) { $(s).hidden = true; });
    ["#mrIndexBtn", "#mrMarksBtn"].forEach(function (s) { $(s).setAttribute("aria-expanded", "false"); });
    p.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) p.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  $("#mrIndexBtn").onclick = function () { togglePanel("#mrIndexPanel", this); };
  $("#mrMarksBtn").onclick = function () { renderMarks(); togglePanel("#mrMarksPanel", this); };

  var indexBox = $("#mrIndex");
  NAMES.forEach(function (name, i) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.surah = i + 1;
    b.innerHTML = "<span>" + ar(i + 1) + ". " + name + "</span><small>ص " + ar(surahPage[i + 1]) + "</small>";
    b.onclick = function () { go(surahPage[i + 1]); togglePanel("#mrIndexPanel", $("#mrIndexBtn")); frame.scrollIntoView({ block: "start", behavior: "smooth" }); };
    indexBox.appendChild(b);
  });

  function renderMarks() {
    var ul = $("#mrMarks"); ul.innerHTML = "";
    $("#mrMarksEmpty").hidden = bookmarks.length > 0;
    bookmarks.slice().sort(function (a, b) { return a.page - b.page; }).forEach(function (bm) {
      var r = meta(bm.page), li = document.createElement("li");
      var goB = document.createElement("button"); goB.type = "button";
      goB.textContent = "صفحة " + ar(bm.page) + " · سورة " + surahName(r[0]) + " · الجزء " + ar(r[4]);
      goB.onclick = function () { go(bm.page); togglePanel("#mrMarksPanel", $("#mrMarksBtn")); };
      var del = document.createElement("button"); del.type = "button"; del.className = "mr-del";
      del.textContent = "✕"; del.setAttribute("aria-label", "حذف شريط صفحة " + bm.page);
      del.onclick = function () {
        bookmarks = bookmarks.filter(function (b) { return b.page !== bm.page; });
        store.set("mushafBookmarks", bookmarks); renderMarks(); render();
      };
      li.append(goB, del); ul.appendChild(li);
    });
  }
  $("#mrBookmark").onclick = function () {
    if (bookmarks.some(function (b) { return b.page === cur; })) {
      bookmarks = bookmarks.filter(function (b) { return b.page !== cur; });
    } else {
      bookmarks.push({ page: cur, ts: Date.now() });
    }
    store.set("mushafBookmarks", bookmarks); render();
  };

  /* listen: current surah via selected reciter (app lastQueue) or default */
  var audio = new Audio(), listenBtn = $("#mrListen"), listenState = $("#mrListenState");
  function reciter() {
    var q = store.get("lastQueue", null);
    if (q && q.server && /^https:\/\//.test(q.server)) {
      var list = String(q.list || "").split(",").map(Number);
      return { server: q.server, name: q.recName || "", list: list.length > 1 ? list : null };
    }
    return { server: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/", name: "محمود خليل الحصري", list: null };
  }
  function currentSurah() { return meta(cur)[0]; }
  function updateListenLabel() {
    var rec = reciter();
    listenBtn.textContent = (audio.paused ? "استمع لسورة " : "إيقاف سورة ") + surahName(currentSurah());
    listenState.textContent = rec.name ? "بصوت " + rec.name : "";
  }
  listenBtn.onclick = function () {
    var s = currentSurah(), rec = reciter();
    if (rec.list && rec.list.indexOf(s) === -1) {
      rec = { server: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/", name: "محمود خليل الحصري" };
    }
    var url = rec.server.replace(/\/?$/, "/") + String(s).padStart(3, "0") + ".mp3";
    if (!audio.paused && audio.dataset.url === url) { audio.pause(); updateListenLabel(); return; }
    audio.dataset.url = url; audio.src = url;
    listenState.textContent = "جارٍ التحميل… بصوت " + (rec.name || "");
    audio.play().then(updateListenLabel).catch(function () {
      listenState.textContent = "تعذّر التشغيل، حاول مرة أخرى.";
    });
    if (window.sakinaTrack) window.sakinaTrack("play", { content_type: "mushaf_surah", item_name: surahName(s), reciter: rec.name || "" });
  };
  audio.addEventListener("pause", updateListenLabel);
  audio.addEventListener("playing", updateListenLabel);
  audio.addEventListener("ended", updateListenLabel);

  render();
})();
