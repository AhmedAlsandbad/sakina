/* Madina mushaf reader (/mushaf/) — Phase E + part-2 polish.
   604 KFGQPC old-Madani pages; lazy-loads current ±2 only, no precache
   (the service worker runtime-caches visited pages under its cap).
   Metadata: Tanzil CC BY 3.0 (mushaf-data.js).
   Listen/index/bookmarks follow the surah the reader came for (intent),
   not merely the first surah printed on the page: on the 51 pages where a
   new surah starts mid-page (e.g. p293 الإسراء→الكهف) the button offers
   الكهف, and keeps offering it while flipping through its pages. */
"use strict";
(function () {
  var lrTimer = 0;
  var root = document.getElementById("mushafReader");
  if (!root || !window.SAKINA_MUSHAF) return;
  var NAMES = window.SAKINA_MUSHAF.names, PAGES = window.SAKINA_MUSHAF.pages, NAMES_AR = NAMES;
  /* English page (/en/mushaf/): same reader, English labels, Western digits,
     English surah names from the page's #mrNamesEn JSON. The pages stay
     a right-to-left printed Mushaf, so swipe and tap directions are kept. */
  var EN = /^en/i.test(document.documentElement.lang || "");
  var T = function (arText, enText) { return EN ? enText : arText; };
  var BASE = EN ? "/en/mushaf/" : "/mushaf/";
  if (EN) {
    try {
      var enNames = JSON.parse(document.getElementById("mrNamesEn").textContent);
      if (enNames.length === 114) NAMES = enNames;
    } catch (e) {}
  }
  var HUSARY = T("محمود خليل الحصري", "Mahmoud Khalil Al-Husary");
  var $ = function (s) { return root.querySelector(s); };
  var img = $("#mrImg"), loading = $("#mrLoading"), frame = $("#mrFrame");
  var ar = function (n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); };
  var norm = function (s) {
    return String(s || "").replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().toLowerCase();
  };
  var latin = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  /* «أيامك مع القرآن»: one mark per local day (same key as app-core.js). */
  var markDay = function () {
    var d = new Date(), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    var days = store.get("qdays", []); if (!Array.isArray(days)) days = [];
    if (days[days.length - 1] !== k) { days.push(k); store.set("qdays", days.slice(-120)); }
  };
  var clamp = function (n) { return Math.min(604, Math.max(1, n | 0)); };
  var pageUrl = function (n) { return "/mushaf/pages/p" + String(n).padStart(3, "0") + ".webp"; };

  /* first page of each surah / juz, derived from metadata */
  var surahPage = {}, juzPage = {};
  PAGES.forEach(function (r, i) {
    r[6].forEach(function (s) { if (!(s in surahPage)) surahPage[s] = i + 1; });
    if (!(r[4] in juzPage)) juzPage[r[4]] = i + 1;
  });
  function meta(n) { return PAGES[n - 1]; }
  function surahName(s) { return NAMES[s - 1]; }
  function pageSurahs(n) { return meta(n)[6]; }

  var params = new URLSearchParams(location.search);
  /* Embedded in the home app (sakina-tools.js opens /mushaf/?embed=1 in a
     full-screen frame), so the home player keeps playing while reading:
     the page drops its site chrome, and «استمع» drives the home player
     instead of a second audio element here. */
  var HOST = null;
  if (params.get("embed") === "1" && window.parent !== window) {
    try { if (window.parent.sakinaApp && window.parent.location.origin === location.origin) HOST = window.parent.sakinaApp; } catch (e) {}
  }
  if (HOST) document.documentElement.classList.add("mr-embed");
  var savedPage = clamp(store.get("mushafPage", 1) || 1);
  var resumed = false, intent = 0, cur;
  (function init() {
    var s = +params.get("surah");
    if (s >= 1 && s <= 114 && surahPage[s]) {
      cur = surahPage[s]; intent = s;
      var a = +params.get("ayah");
      if (a > 1) {
        for (var i = surahPage[s] - 1; i < PAGES.length; i++) {
          var r = PAGES[i], after = r[0] < s || (r[0] === s && r[1] <= a), before = r[2] > s || (r[2] === s && r[3] >= a);
          if (after && before) { cur = i + 1; break; }
          if (r[0] > s) break;
        }
      }
      return;
    }
    var q = +params.get("page");
    if (q >= 1 && q <= 604) { cur = q; return; }
    var m = location.hash.match(/^#mushaf\/(\d{1,3})$/);
    if (m && +m[1] >= 1 && +m[1] <= 604) { cur = +m[1]; return; }
    cur = savedPage; resumed = savedPage > 1;
  })();
  if (!intent) { var ps = pageSurahs(cur); intent = ps[ps.length - 1]; }
  var bookmarks = store.get("mushafBookmarks", []);
  if (!Array.isArray(bookmarks)) bookmarks = [];

  var statusEl = $("#mrResume");
  function setStatus(html) {
    if (!statusEl) return;
    if (!html) { statusEl.hidden = true; statusEl.innerHTML = ""; return; }
    statusEl.innerHTML = html; statusEl.hidden = false;
    /* in full screen the tip floats over the page, so it leaves on its own */
    clearTimeout(setStatus.t);
    if (document.body.classList.contains("mr-immersive")) setStatus.t = setTimeout(function () { setStatus(""); }, 4500);
  }
  if (resumed) {
    setStatus(T("أكملت من صفحة ", "Picking up from page ") + ar(cur) + T(" · سورة ", " · Surah ") + surahName(intent) +
      ' <button type="button" id="mrRestart">' + T("البدء من الفاتحة", "Start from Al-Fatiha") + '</button>');
    var rb = $("#mrRestart");
    if (rb) rb.onclick = function () { setStatus(""); go(1, 1); };
  }

  /* Page turn: the current page stays on screen until the next one has loaded and decoded, then
     the new page slides in briefly from the side the reader is turning towards. With reduced
     motion (system setting or Sakina's own) the page is swapped with no movement. The loading
     note only shows when a page takes a while, so a quick turn does not flash it. */
  var turnToken = 0, shownPage = 0;
  function calmMotion() {
    return document.documentElement.dataset.motion === "reduce" ||
      (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function showPage(n) {
    if (img.dataset.page === String(n)) {
      if (img.complete && img.naturalWidth) loading.hidden = true;
      return;
    }
    var token = ++turnToken, from = shownPage, src = pageUrl(n);
    var failed = function () {
      img.style.opacity = "";
      loading.textContent = T("تعذّر تحميل الصفحة، تحقق من الاتصال ثم حدّث.", "Couldn't load the page. Check your connection, then refresh.");
      loading.hidden = false;
    };
    if (!from) {
      /* first page of the visit: load straight into the page image (it has fetchpriority=high) */
      loading.textContent = T("جارٍ تحميل الصفحة…", "Loading the page…");
      loading.hidden = false;
      img.onload = function () { if (token === turnToken) loading.hidden = true; };
      img.onerror = function () { if (token === turnToken) failed(); };
      /* the early script in the page may already show this page; the header is filled now, so it shows */
      if (img.getAttribute("src") !== src) img.src = src; else if (img.complete && img.naturalWidth) loading.hidden = true;
      img.dataset.page = n; shownPage = n; if (frame) frame.classList.remove("mr-pending");
      return;
    }
    img.onload = img.onerror = null;
    var slow = setTimeout(function () {
      if (token !== turnToken) return;
      loading.textContent = T("جارٍ تحميل الصفحة…", "Loading the page…");
      loading.hidden = false;
    }, 350);
    var next = new Image();
    var done = function (ok) {
      clearTimeout(slow);
      if (token !== turnToken) return;
      if (!ok) { failed(); return; }
      img.dataset.page = n;
      img.src = src;
      shownPage = n;
      loading.hidden = true;
      var dragged = img.style.opacity === "0"; img.style.opacity = "";
      if (img.animate && !calmMotion() && !root.classList.contains("mr-zoomed")) {
        /* The mushaf reads right to left: a later page comes in from the left, an earlier one from the right.
           After a finger turn the new page lies in from a little further, like paper settling. */
        var dx = (n > from ? -1 : 1) * (dragged ? 44 : 28);
        img.animate([
          { transform: "translateX(" + dx + "px)", opacity: dragged ? 0 : 0.4 },
          { transform: "none", opacity: 1 }
        ], { duration: dragged ? 320 : 220, easing: "cubic-bezier(.33,1,.68,1)" });
      }
    };
    next.onload = function () {
      if (next.decode) next.decode().then(function () { done(true); }, function () { done(true); });
      else done(true);
    };
    next.onerror = function () { done(false); };
    next.src = src;
  }

  function render() {
    var r = meta(cur);
    $("#mrSurah").textContent = T("سورة ", "Surah ") + r[6].map(surahName).join(" · ");
    $("#mrJuz").textContent = T("الجزء ", "Juz ") + ar(r[4]) + T(" · الحزب ", " · Hizb ") + ar(r[5]);
    $("#mrPageNo").textContent = ar(cur);
    /* Jan 2 (final review): the reader sees where this page sits in the whole mushaf, «صفحة ٥ من ٦٠٤» */
    $("#mrPageNo").setAttribute("aria-label", T("صفحة ", "Page ") + ar(cur) + T(" من ٦٠٤", " of 604"));
    var dash = EN ? "–" : " – ";
    $("#mrRange").textContent = surahName(r[0]) + " " + ar(r[1]) + dash +
      (r[2] === r[0] ? ar(r[3]) : surahName(r[2]) + " " + ar(r[3]));
    img.alt = T("صفحة ", "Page ") + ar(cur) + T(" من المصحف المدني: ", " of the Madinah Mushaf: ") + $("#mrRange").textContent;
    showPage(cur);
    [cur - 2, cur - 1, cur + 1, cur + 2].forEach(function (n) {
      if (n >= 1 && n <= 604) { var pre = new Image(); pre.src = pageUrl(n); }
    });
    $("#mrPrev").disabled = cur <= 1;
    $("#mrNext").disabled = cur >= 604;
    var slider = $("#mrJuzSlider");
    if (document.activeElement !== slider) slider.value = r[4];
    $("#mrJuzLabel").textContent = T("الجزء ", "Juz ") + ar(r[4]);
    var marked = bookmarks.some(function (b) { return b.page === cur; });
    frame.classList.toggle("bookmarked", marked);
    var bm = $("#mrBookmark");
    bm.setAttribute("aria-pressed", String(marked));
    var bmLabel = $("#mrBookmarkLabel");
    if (bmLabel) bmLabel.textContent = marked ? T("الشريط هنا", "Bookmarked") : T("ضع شريطًا", "Add bookmark");
    var count = $("#mrMarksCount");
    if (count) { count.hidden = !bookmarks.length; count.textContent = ar(bookmarks.length); }
    store.set("mushafPage", cur); markDay();
    /* Dec 24: «كمّل سورة … من الآية …» from the first ayah of the page being read; Dec 25: only after
       12 seconds on the page, so a glance doesn't count as reading */
    clearTimeout(lrTimer); var lrPage = cur; lrTimer = setTimeout(function () { if (cur === lrPage) store.set("lastRead", { s: r[0], a: r[1], p: cur, t: Date.now() }); }, 12000);
    try { history.replaceState(null, "", BASE + (HOST ? "?embed=1&page=" : "?page=") + cur); } catch (e) {}
    trackWird();
    root.querySelectorAll(".mr-index button").forEach(function (b) {
      b.classList.toggle("on", +b.dataset.surah === intent);
    });
    updateListenLabel();
    paintHide();
    if (typeof paintShare === "function") paintShare();
  }
  function go(n, newIntent) {
    var prev = cur;
    cur = clamp(n);
    if (newIntent) intent = newIntent;
    else if (pageSurahs(cur).indexOf(intent) === -1) {
      var ps = pageSurahs(cur);
      intent = cur >= prev ? ps[0] : ps[ps.length - 1];
    }
    render();
  }

  $("#mrNext").onclick = function () { go(cur + 1); };
  $("#mrPrev").onclick = function () { go(cur - 1); };
  document.addEventListener("keydown", function (e) {
    if (e.target.matches("input,select,textarea")) return;
    if (e.key === "ArrowLeft") go(cur + 1);       /* RTL: forward is left */
    else if (e.key === "ArrowRight") go(cur - 1);
    else if (e.key === "Escape" && immersive && !document.fullscreenElement) setImmersive(false);
  });

  /* swipe + tap zones on the page (disabled while zoomed: pan instead).
     Dec 25 (design plan): the page follows the finger like paper, pivoting on the spine side,
     and finishes the turn in up to 320ms when let go (or settles back if the pull was short).
     Reduced motion: no drag movement, the swipe just changes the page. */
  var stage = $("#mrStage"), tx = null, ty = null, moved = false, dragging = false, dragX = 0;
  var EASE = "cubic-bezier(.33,1,.68,1)";
  var paint = function (x) {
    var w = stage.clientWidth || 360, f = Math.min(1, Math.abs(x) / w);
    img.style.transformOrigin = x > 0 ? "100% 50%" : "0% 50%";
    img.style.transform = "translateX(" + x.toFixed(1) + "px) rotateY(" + ((x > 0 ? -1 : 1) * f * 14).toFixed(2) + "deg)";
    img.style.filter = "brightness(" + (1 - f * 0.18).toFixed(3) + ")";
  };
  var clearDrag = function () { img.style.transform = img.style.filter = img.style.transformOrigin = ""; };
  stage.addEventListener("touchstart", function (e) {
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; moved = false; dragging = false; dragX = 0;
  }, { passive: true });
  stage.addEventListener("touchmove", function (e) {
    if (tx === null) return;
    var dx = e.touches[0].clientX - tx, dy = e.touches[0].clientY - ty;
    if (Math.abs(dx) > 12) moved = true;
    if (root.classList.contains("mr-zoomed") || calmMotion() || !img.animate) return;
    if (!dragging && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) dragging = true;
    if (!dragging) return;
    var edge = (dx > 0 && cur >= 604) || (dx < 0 && cur <= 1);
    dragX = edge ? dx * 0.25 : dx;
    paint(dragX);
  }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    var swipe = !root.classList.contains("mr-zoomed") && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4;
    var target = swipe ? clamp(cur + (dx > 0 ? 1 : -1)) : cur; /* swipe right = next (RTL book) */
    if (!dragging) { if (swipe) go(cur + (dx > 0 ? 1 : -1)); return; }
    dragging = false;
    var from = img.style.transform, fromF = img.style.filter, w = stage.clientWidth || 360;
    if (target !== cur) {
      var sign = dx > 0 ? 1 : -1, left = Math.max(0, 1 - Math.abs(dragX) / w);
      var a = img.animate([{ transform: from, filter: fromF },
        { transform: "translateX(" + (sign * w * 0.7) + "px) rotateY(" + (-sign * 22) + "deg)", filter: "brightness(.8)", opacity: 0 }],
        { duration: Math.max(140, Math.round(320 * left)), easing: EASE, fill: "forwards" });
      a.onfinish = function () { img.style.opacity = "0"; a.cancel(); clearDrag(); go(target); };
    } else {
      clearDrag();
      img.animate([{ transform: from, filter: fromF }, { transform: "none", filter: "none" }],
        { duration: 260, easing: "cubic-bezier(.34,1.3,.64,1)" });
    }
  }, { passive: true });
  stage.addEventListener("click", function (e) {
    if (moved) { moved = false; return; }
    if (root.classList.contains("mr-zoomed")) return;
    var rect = stage.getBoundingClientRect(), x = (e.clientX - rect.left) / rect.width;
    if (x < 0.28) go(cur + 1);        /* tap left third: next */
    else if (x > 0.72) go(cur - 1);   /* tap right third: previous */
    else if (immersive) toggleChrome();
  });

  /* juz slider: live preview of the destination page, jump on release */
  $("#mrJuzSlider").addEventListener("input", function (e) {
    var j = +e.target.value;
    $("#mrJuzLabel").textContent = T("الجزء ", "Juz ") + ar(j) + T(" · صفحة ", " · page ") + ar(juzPage[j]);
  });
  $("#mrJuzSlider").addEventListener("change", function (e) { go(juzPage[+e.target.value]); });

  /* direct page jump */
  var pageInput = $("#mrPageInput");
  function jumpToPage() {
    var n = parseInt(String(pageInput.value).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }), 10);
    if (n >= 1 && n <= 604) { go(n); frame.scrollIntoView({ block: "start", behavior: "smooth" }); }
  }
  if (pageInput) {
    $("#mrPageGo").onclick = jumpToPage;
    pageInput.addEventListener("keydown", function (e) { if (e.key === "Enter") jumpToPage(); });
  }

  /* panels: فهرس السور / الشرائط */
  function togglePanel(id, btn) {
    var p = $(id), open = p.hidden;
    ["#mrIndexPanel", "#mrMarksPanel"].forEach(function (s) { $(s).hidden = true; });
    ["#mrIndexBtn", "#mrMarksBtn"].forEach(function (s) { $(s).setAttribute("aria-expanded", "false"); });
    p.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      p.scrollIntoView({ block: "start", behavior: "smooth" });
      if (id === "#mrIndexPanel") {
        var on = p.querySelector(".mr-index button.on");
        if (on) setTimeout(function () { on.scrollIntoView({ block: "center" }); }, 60);
      }
    }
  }
  $("#mrIndexBtn").onclick = function () { togglePanel("#mrIndexPanel", this); };
  $("#mrMarksBtn").onclick = function () { renderMarks(); togglePanel("#mrMarksPanel", this); };

  var indexBox = $("#mrIndex");
  NAMES.forEach(function (name, i) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.surah = i + 1;
    b.dataset.name = norm(name) + (EN ? " " + norm(NAMES_AR[i]) + " " + latin(name) : "");
    b.innerHTML = "<span>" + ar(i + 1) + ". " + name + "</span><small>" + T("ص ", "p. ") + ar(surahPage[i + 1]) + "</small>";
    b.onclick = function () {
      go(surahPage[i + 1], i + 1);
      togglePanel("#mrIndexPanel", $("#mrIndexBtn"));
      frame.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    indexBox.appendChild(b);
  });
  var indexSearch = $("#mrIndexSearch");
  if (indexSearch) indexSearch.addEventListener("input", function () {
    var q = norm(indexSearch.value), q2 = EN ? latin(indexSearch.value) : "", shown = 0;
    indexBox.querySelectorAll("button").forEach(function (b) {
      var hit = !q || b.dataset.name.indexOf(q) !== -1 || b.dataset.surah === q ||
        (q2 && b.dataset.name.indexOf(q2) !== -1);
      b.hidden = !hit; if (hit) shown++;
    });
    var empty = $("#mrIndexEmpty"); if (empty) empty.hidden = shown > 0;
  });

  function renderMarks() {
    var ul = $("#mrMarks"); ul.innerHTML = "";
    $("#mrMarksEmpty").hidden = bookmarks.length > 0;
    bookmarks.slice().sort(function (a, b) { return a.page - b.page; }).forEach(function (bm) {
      var r = meta(bm.page), li = document.createElement("li");
      var s = bm.surah && pageSurahs(bm.page).indexOf(bm.surah) !== -1 ? bm.surah : pageSurahs(bm.page).slice(-1)[0];
      var goB = document.createElement("button"); goB.type = "button";
      goB.textContent = T("صفحة ", "Page ") + ar(bm.page) + T(" · سورة ", " · Surah ") + surahName(s) + T(" · الجزء ", " · Juz ") + ar(r[4]);
      goB.onclick = function () { go(bm.page, s); togglePanel("#mrMarksPanel", $("#mrMarksBtn")); };
      var del = document.createElement("button"); del.type = "button"; del.className = "mr-del";
      del.textContent = "✕"; del.setAttribute("aria-label", T("حذف شريط صفحة ", "Remove the bookmark on page ") + ar(bm.page));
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
      bookmarks.push({ page: cur, surah: intent, ts: Date.now() });
    }
    store.set("mushafBookmarks", bookmarks); render();
  };

  /* zoom: enlarge the page and pan (older readers); tap zones off */
  var zoomBtn = $("#mrZoom");
  /* Dec 25 (his review item «mushaf default zoom»): the page keeps its size by default («سيبها»), and
     the reader's own choice is remembered, so who reads zoomed in opens zoomed in next time. */
  function setZoom(on, scroll) {
    root.classList.toggle("mr-zoomed", on);
    zoomBtn.setAttribute("aria-pressed", String(on));
    zoomBtn.querySelector("span").textContent = on ? T("تصغير", "Zoom out") : T("تكبير", "Zoom in");
    if (on && scroll) frame.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  if (zoomBtn) {
    zoomBtn.onclick = function () { var on = !root.classList.contains("mr-zoomed"); store.set("mushafZoom", on); setZoom(on, true); };
    if (store.get("mushafZoom", false)) setZoom(true, false);
  }

  /* Night reading: a dimmer, warmer page for a dark room. The page image
     keeps its own text and colours (no inversion); only the paper dims. */
  var nightOn = !!store.get("mushafNight", false);
  var nightBtn = null;
  function paintNight() {
    root.classList.toggle("mr-night", nightOn);
    document.body.classList.toggle("mr-night-body", nightOn);
    if (!nightBtn) return;
    nightBtn.setAttribute("aria-pressed", String(nightOn));
    nightBtn.querySelector("span").textContent = T("قراءة ليلية", "Night reading");
  }
  if (zoomBtn && zoomBtn.parentNode) {
    nightBtn = document.createElement("button");
    nightBtn.type = "button"; nightBtn.id = "mrNight";
    nightBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg><span></span>';
    zoomBtn.parentNode.insertBefore(nightBtn, zoomBtn.nextSibling);
    nightBtn.onclick = function () { nightOn = !nightOn; store.set("mushafNight", nightOn); paintNight(); };
  }
  paintNight();

  /* Hide-ayah review mode: the printed page is an image, so per-ayah hiding
     cannot mask glyphs on it. Instead the page image blurs and the page's
     ayahs (Tanzil Hafs text, /quran-text/) list below it, each blurred
     until tapped. Revealed state resets on every page turn, so navigating
     always starts a fresh recall test. */
  var hideOn = !!store.get("mushafHideAyah", false);
  var hideBtn = null, hidePanel = null, hideToken = 0, hideCache = {}, hidePage = 0;
  function fetchSurahText(n) {
    if (hideCache[n]) return Promise.resolve(hideCache[n]);
    return fetch("/quran-text/" + String(n).padStart(3, "0") + ".json")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { var ay = (d.ayahs || []).slice(); if (ay[0]) ay[0] = stripBasmala(n, 1, ay[0]); hideCache[n] = ay; return ay; }); /* no basmala inside ayah 1 (audit Dec 25, M7) */
  }
  function paintHideCount() {
    if (!hidePanel) return;
    var all = hidePanel.querySelectorAll(".mr-ayah"), shown = hidePanel.querySelectorAll(".mr-ayah.is-shown");
    var el = hidePanel.querySelector(".mr-hide-count");
    if (el) el.textContent = all.length ? ar(shown.length) + T(" من ", " of ") + ar(all.length) + T(" آية ظاهرة", " ayahs revealed") : "";
  }
  function paintHide() {
    root.classList.toggle("mr-hide-mode", hideOn);
    if (hideBtn) {
      hideBtn.setAttribute("aria-pressed", String(hideOn));
      hideBtn.querySelector("span").textContent = hideOn ? T("إظهار الصفحة", "Show page") : T("إخفاء الآيات", "Hide ayahs");
    }
    if (!hidePanel) return;
    hidePanel.hidden = !hideOn;
    if (!hideOn) return;
    if (hidePage === cur && hidePanel.querySelector(".mr-ayah")) { paintHideCount(); return; }
    hidePage = cur;
    var token = ++hideToken, r = meta(cur), list = hidePanel.querySelector(".mr-hide-list");
    list.innerHTML = '<p class="mr-empty">' + T("جارٍ تجهيز آيات الصفحة…", "Preparing this page's ayahs…") + "</p>";
    paintHideCount();
    var surahs = [];
    for (var sn = r[0]; sn <= r[2]; sn++) surahs.push(sn);
    Promise.all(surahs.map(fetchSurahText)).then(function (texts) {
      if (token !== hideToken || !hideOn) return;
      list.innerHTML = "";
      surahs.forEach(function (sn, i) {
        var ayahs = texts[i], from = sn === r[0] ? r[1] : 1, to = sn === r[2] ? r[3] : ayahs.length;
        for (var a = from; a <= to; a++) {
          (function (sn2, a2, text) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "mr-ayah"; b.setAttribute("aria-pressed", "false");
            b.dataset.surah = sn2; b.dataset.ayah = a2;
            b.setAttribute("aria-label", T("سورة ", "Surah ") + surahName(sn2) + T("، الآية ", ", ayah ") + ar(a2) +
              T("، مخفية. اضغط لإظهارها", ", hidden. Tap to reveal it"));
            b.innerHTML = '<small>' + surahName(sn2) + " " + ar(a2) + '</small><span dir="rtl" lang="ar" aria-hidden="true"></span>';
            b.querySelector("span").textContent = text;
            b.onclick = function () {
              var shown = b.classList.toggle("is-shown");
              b.setAttribute("aria-pressed", String(shown));
              b.querySelector("span").setAttribute("aria-hidden", String(!shown));
              b.setAttribute("aria-label", T("سورة ", "Surah ") + surahName(sn2) + T("، الآية ", ", ayah ") + ar(a2) +
                (shown ? T("، ظاهرة. اضغط لإخفائها", ", revealed. Tap to hide it")
                       : T("، مخفية. اضغط لإظهارها", ", hidden. Tap to reveal it")));
              paintHideCount();
            };
            list.appendChild(b);
          })(sn, a, ayahs[a - 1]);
        }
      });
      paintHideCount();
    }).catch(function () {
      if (token !== hideToken) return;
      hidePage = 0;
      list.innerHTML = '<p class="mr-empty">' + T("تعذّر تحميل نص الآيات، تحقق من الاتصال.", "Couldn't load the ayah text. Check your connection.") +
        ' <button type="button" class="mr-hide-retry">' + T("حاول مجددًا", "Try again") + "</button></p>";
      var rb = list.querySelector(".mr-hide-retry");
      if (rb) rb.onclick = paintHide;
    });
  }
  if (zoomBtn && zoomBtn.parentNode) {
    hideBtn = document.createElement("button");
    hideBtn.type = "button"; hideBtn.id = "mrHide";
    hideBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.2A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13.4 13.4 0 0 1-2.7 3.6M6.6 6.9A13.2 13.2 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7 1.4 0 2.7-.4 3.9-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg><span></span>';
    zoomBtn.parentNode.insertBefore(hideBtn, (nightBtn || zoomBtn).nextSibling);
    hidePanel = document.createElement("div");
    hidePanel.className = "mr-panel mr-hide-panel"; hidePanel.id = "mrHidePanel"; hidePanel.hidden = true;
    hidePanel.innerHTML = "<h2>" + T("مراجعة بإخفاء الآيات", "Hide-ayah review") + "</h2>" +
      '<p class="mr-empty">' + T("الصفحة مخفية. سمّع الآية من حفظك ثم اضغطها لتظهر وتتحقق، واضغطها مجددًا لتختفي. تقليب الصفحة يبدأ اختبارًا جديدًا.",
        "The page is hidden. Recite each ayah from memory, then tap it to reveal and check; tap again to hide it. Turning the page starts a fresh test.") + "</p>" +
      '<div class="mr-hide-tools"><button type="button" class="mr-hide-all">' + T("إظهار الكل", "Reveal all") +
      '</button><button type="button" class="mr-hide-none">' + T("إخفاء الكل", "Hide all") +
      '</button><span class="mr-hide-count" aria-live="polite"></span></div><div class="mr-hide-list"></div>';
    var nav = root.querySelector(".mr-nav");
    nav.parentNode.insertBefore(hidePanel, nav);
    hidePanel.querySelector(".mr-hide-all").onclick = function () {
      hidePanel.querySelectorAll(".mr-ayah:not(.is-shown)").forEach(function (b) { b.click(); });
    };
    hidePanel.querySelector(".mr-hide-none").onclick = function () {
      hidePanel.querySelectorAll(".mr-ayah.is-shown").forEach(function (b) { b.click(); });
    };
    hideBtn.onclick = function () {
      hideOn = !hideOn; store.set("mushafHideAyah", hideOn); hidePage = 0; paintHide();
      if (hideOn) hidePanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
  }

  /* Share an ayah from this page: the printed page is an image with no ayah
     coordinates, so this lists the page's ayat (Tanzil text) and each opens
     the verse-card sheet with a deep link to that exact ayah. */
  var shareBtn = null, sharePanel = null, shareToken = 0, sharePage = 0, cardP = null;
  function loadCard() {
    if (window.sakinaVerseCard) return Promise.resolve(window.sakinaVerseCard);
    return cardP || (cardP = new Promise(function (res, rej) {
      var t = document.createElement("script"); t.src = "/verse-card.js?v=9b8c2861"; t.async = true;
      t.onload = function () { window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card")); };
      t.onerror = function () { cardP = null; rej(new Error("card")); };
      document.head.appendChild(t);
    }));
  }
  function stripBasmala(sn, a, text) {
    return a === 1 && sn !== 1 && sn !== 9 ? text.replace(/^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*/, "") : text;
  }
  function paintShare() {
    if (!sharePanel || sharePanel.hidden) return;
    if (sharePage === cur && sharePanel.querySelector(".mr-share-row")) return;
    sharePage = cur;
    var token = ++shareToken, r = meta(cur), list = sharePanel.querySelector(".mr-hide-list");
    list.innerHTML = '<p class="mr-empty">' + T("جارٍ تجهيز آيات الصفحة…", "Preparing this page's ayahs…") + "</p>";
    var surahs = [];
    for (var sn = r[0]; sn <= r[2]; sn++) surahs.push(sn);
    Promise.all(surahs.map(fetchSurahText)).then(function (texts) {
      if (token !== shareToken || sharePanel.hidden) return;
      list.innerHTML = "";
      surahs.forEach(function (sn, i) {
        var ayahs = texts[i], from = sn === r[0] ? r[1] : 1, to = sn === r[2] ? r[3] : ayahs.length;
        for (var a = from; a <= to; a++) {
          (function (sn2, a2, text) {
            var row = document.createElement("div"); row.className = "mr-share-row";
            var tx = document.createElement("p"); tx.className = "mr-share-text"; tx.dir = "rtl"; tx.lang = "ar";
            tx.innerHTML = "<small></small><span></span>";
            tx.querySelector("small").textContent = T("سورة ", "Surah ") + surahName(sn2) + T(" · الآية ", " · ayah ") + ar(a2);
            tx.querySelector("span").textContent = stripBasmala(sn2, a2, text);
            var b = document.createElement("button"); b.type = "button"; b.className = "mr-share-btn";
            b.textContent = T("مشاركة", "Share");
            b.setAttribute("aria-label", T("مشاركة سورة ", "Share Surah ") + surahName(sn2) + T(" الآية ", " ayah ") + ar(a2));
            b.onclick = function () {
              b.disabled = true;
              loadCard().then(function (card) {
                card.open({ kind: "ayah", lang: EN ? "en" : "ar", surah: sn2, ayah: a2,
                  title: T("سورة " + NAMES_AR[sn2 - 1], "Surah " + NAMES[sn2 - 1]),
                  text: stripBasmala(sn2, a2, text), num: a2, quran: true,
                  ref: T(NAMES_AR[sn2 - 1] + " · الآية " + ar(a2), "Surah " + NAMES[sn2 - 1] + " · ayah " + a2),
                  file: "sakina-" + sn2 + "-" + a2,
                  track: function (n, p) { if (window.sakinaTrack) window.sakinaTrack(n, Object.assign({ surah: sn2, ayah: a2, source: "mushaf" }, p || {})); } });
              }).catch(function () {}).finally(function () { b.disabled = false; });
            };
            row.appendChild(tx); row.appendChild(b); list.appendChild(row);
          })(sn, a, ayahs[a - 1]);
        }
      });
    }).catch(function () {
      if (token !== shareToken) return;
      sharePage = 0;
      list.innerHTML = '<p class="mr-empty">' + T("تعذّر تحميل نص الآيات، تحقق من الاتصال.", "Couldn't load the ayah text. Check your connection.") + "</p>";
    });
  }
  if (zoomBtn && zoomBtn.parentNode) {
    shareBtn = document.createElement("button");
    shareBtn.type = "button"; shareBtn.id = "mrShareAyah"; shareBtn.setAttribute("aria-expanded", "false");
    shareBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>' + T("مشاركة آية", "Share ayah") + "</span>";
    zoomBtn.parentNode.insertBefore(shareBtn, (hideBtn || nightBtn || zoomBtn).nextSibling);
    sharePanel = document.createElement("div");
    sharePanel.className = "mr-panel mr-share-panel"; sharePanel.id = "mrSharePanel"; sharePanel.hidden = true;
    sharePanel.innerHTML = "<h2>" + T("مشاركة آية من هذه الصفحة", "Share an ayah from this page") + "</h2>" +
      '<p class="mr-empty">' + T("اختر آية لعمل صورة لها ومشاركتها واتساب أو X أو نسخها مع رابطها المباشر.", "Pick an ayah to make its image and share it on WhatsApp or X, or copy it with its direct link.") + '</p><div class="mr-hide-list"></div>';
    var nav2 = root.querySelector(".mr-nav");
    nav2.parentNode.insertBefore(sharePanel, nav2);
    shareBtn.onclick = function () {
      sharePanel.hidden = !sharePanel.hidden;
      shareBtn.setAttribute("aria-expanded", String(!sharePanel.hidden));
      if (!sharePanel.hidden) { paintShare(); sharePanel.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    };
  }

  /* Fullscreen (Tier 1) + immersive fallback (Tier 2, iPhone Safari has no
     element Fullscreen API — only <video>). One layout class drives both;
     the exit button stays visible and Esc/swipe-down restore the page. */
  var immersive = false, wakeLock = null, chromeTimer = null, scrollBefore = 0;
  var fullBtn = $("#mrFull"), fullLabel = $("#mrFullLabel");
  function toggleChrome(force) {
    var hide = typeof force === "boolean" ? force : !root.classList.contains("mr-chrome-hidden");
    root.classList.toggle("mr-chrome-hidden", hide);
    clearTimeout(chromeTimer);
    /* Dec 27 (Mo): the bottom options must stay showing in full screen —
       no auto-hide timer. A tap on the page still toggles them. */
  }
  /* While the page fills the screen, the browser/status bar takes the
     paper colour so the page reads as one sheet from edge to edge. */
  var themeMetas = Array.prototype.slice.call(document.querySelectorAll('meta[name="theme-color"]'));
  function paintBars(on) {
    var dark = document.documentElement.dataset.theme === "dark" ||
      (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    themeMetas.forEach(function (m) {
      if (!m.dataset.base) m.dataset.base = m.getAttribute("content");
      m.setAttribute("content", on ? (dark ? "#e9dcbc" : "#f8f2df") : m.dataset.base);
    });
  }
  function setImmersive(on) {
    immersive = on;
    document.body.classList.toggle("mr-immersive", on);
    paintBars(on);
    if (!on) setStatus("");
    if (fullBtn) fullBtn.setAttribute("aria-pressed", String(on));
    if (fullLabel) fullLabel.textContent = on ? T("خروج", "Exit") : T("ملء الشاشة", "Full screen");
    /* the icon turns from "open out" to "close in" so the exit reads at a glance */
    var fullPath = fullBtn && fullBtn.querySelector("svg path");
    if (fullPath) fullPath.setAttribute("d", on ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5");
    if (on) {
      scrollBefore = window.scrollY;
      toggleChrome(false);
      if (navigator.wakeLock) navigator.wakeLock.request("screen")
        .then(function (w) { wakeLock = w; }).catch(function () {});
    } else {
      root.classList.remove("mr-chrome-hidden");
      clearTimeout(chromeTimer);
      if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
      window.scrollTo(0, scrollBefore);
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (immersive && !document.hidden && navigator.wakeLock && !wakeLock)
      navigator.wakeLock.request("screen").then(function (w) { wakeLock = w; }).catch(function () {});
  });
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (ev) {
    document.addEventListener(ev, function () {
      var fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs && !immersive) setImmersive(true);
      else if (!fs && immersive) setImmersive(false);
    });
  });
  if (fullBtn) fullBtn.onclick = function () {
    if (immersive) {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else setImmersive(false);
      return;
    }
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req) {
      try {
        var p = req.call(root, { navigationUI: "hide" });
        if (p && p.catch) p.catch(function () { setImmersive(true); });
        /* Safari may not fire fullscreenchange for the prefixed call */
        setTimeout(function () {
          if ((document.fullscreenElement || document.webkitFullscreenElement) && !immersive) setImmersive(true);
        }, 300);
      } catch (e) { setImmersive(true); }
    } else {
      /* iPhone Safari has no element Fullscreen API, so the page fills the
         whole viewport instead. Only the home-screen app can hide Safari's
         own bars; say so once, plainly. */
      setImmersive(true);
      var standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
      var tipSeen = store.get("mushafFullTip", false);
      if (standalone || tipSeen) setStatus(T("المس وسط الصفحة لإظهار الأدوات، واسحب لتقليب الصفحات.",
        "Tap the middle of the page for the tools, and swipe to turn pages."));
      else {
        store.set("mushafFullTip", true);
        setStatus(T("المس وسط الصفحة لإظهار الأدوات. ولإخفاء شريط سفاري كمان: أضف سكينة للشاشة الرئيسية وافتح المصحف منها.",
          "Tap the middle of the page for the tools. To hide Safari's bars too, add Sakina to your Home Screen and open the Mushaf from there."));
      }
    }
  };

  /* listen: the intent surah via selected reciter (app lastQueue) or default.
     While audio plays, the label names the playing surah, not the page's. */
  var audio = new Audio(); if (window.sakinaAudioWatch) window.sakinaAudioWatch(audio, { content_type: "mushaf_surah" }); var listenBtn = $("#mrListen"), listenState = $("#mrListenState");
  var playingSurah = 0, want = false, retries = 0, retryT = null, stallT = null, resumePos = 0;
  function reciter() {
    var q = store.get("lastQueue", null);
    if (q && q.server && /^https:\/\//.test(q.server)) {
      var list = String(q.list || "").split(",").map(Number);
      return { server: q.server, files: q.files || null, name: q.recName || "", list: list.length > 1 ? list : null };
    }
    return { server: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/", name: HUSARY, list: null };
  }
  function updateListenLabel() {
    if (HOST) { paintHostListen(); return; }
    var rec = reciter(), label = $("#mrListenLabel");
    var shown = !audio.paused && playingSurah ? playingSurah : intent;
    var text = (audio.paused ? T("استمع لسورة ", "Listen to Surah ") : T("إيقاف سورة ", "Stop Surah ")) + surahName(shown);
    if (label) label.textContent = text; else listenBtn.textContent = text;
    listenBtn.setAttribute("aria-pressed", String(!audio.paused));
    if (retries && want) listenState.textContent = T("انقطع البث، جارٍ إعادة الاتصال (" + retries + ")… اضغط للإيقاف", "Connection lost, reconnecting (" + retries + ")… tap to stop");
    else if (!audio.dataset.loading) listenState.textContent = rec.name ? T("بصوت ", "Recited by ") + rec.name : "";
  }
  listenBtn.onclick = function () {
    /* The label names the PLAYING surah («إيقاف سورة الكهف») even after
       paging to another surah, so a tap while playing must pause — it
       used to start the new page's surah instead. Paused on the same
       surah, resume in place instead of reloading from zero. */
    if (want) { want = false; retries = 0; clearTimeout(retryT); retryT = null; clearTimeout(stallT); delete audio.dataset.loading; audio.pause(); updateListenLabel(); return; }
    var s = intent, rec = reciter();
    if (rec.list && rec.list.indexOf(s) === -1) {
      rec = { server: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/", name: HUSARY };
    }
    var url = rec.server.replace(/\/?$/, "/") + ((rec.files && rec.files[s]) || String(s).padStart(3, "0") + ".mp3");
    if (audio.dataset.url === url && audio.getAttribute("src") && audio.currentTime > 0) {
      playingSurah = s; want = true; retries = 0;
      audio.play().then(function () { updateListenLabel(); }).catch(function (e) {
        if (e && e.name === "NotAllowedError") { want = false; updateListenLabel(); } else fail();
      });
      return;
    }
    audio.dataset.url = url; audio.dataset.loading = "1"; audio.src = url;
    playingSurah = s; want = true; retries = 0; resumePos = 0;
    listenState.textContent = T("جارٍ التحميل… بصوت ", "Loading… recited by ") + (rec.name || "");
    audio.play().then(function () { delete audio.dataset.loading; updateListenLabel(); })
      .catch(function (e) {
        if (e && e.name === "NotAllowedError") { want = false; delete audio.dataset.loading; updateListenLabel(); }
        else fail();
      });
  };
  /* Embedded: the home player plays; this button only names and toggles it. */
  function hostInfo() { try { return HOST.info(); } catch (e) { return { n: 0, playing: false, recName: "" }; } }
  function paintHostListen() {
    var st = hostInfo(), label = $("#mrListenLabel");
    var on = st.playing && st.n >= 1;
    var text = (on ? T("إيقاف سورة ", "Stop Surah ") : T("استمع لسورة ", "Listen to Surah ")) + surahName(on ? st.n : intent);
    if (label) label.textContent = text; else listenBtn.textContent = text;
    listenBtn.setAttribute("aria-pressed", String(on));
    listenState.textContent = on && st.recName ? T("بصوت ", "Recited by ") + st.recName + T(" · يستمر الصوت أثناء التقليب", "") : "";
  }
  if (HOST) {
    listenBtn.onclick = function () {
      var st = hostInfo();
      if (st.playing && st.n >= 1) { HOST.toggle(); return; }
      HOST.playSurah(intent, { names: NAMES_AR });
    };
    try { HOST.onChange(paintHostListen); } catch (e) {}
  }
  /* Dec 27: a dropped recitation reconnects at the second it dropped
     (standalone mushaf only; embedded playback is app-core's engine). */
  function fail() {
    if (!want || HOST || retryT) return;
    if (!navigator.onLine) { updateListenLabel(); return; }
    if (retries >= 10) { want = false; retries = 0; delete audio.dataset.loading;
      listenState.textContent = T("تعذّر التشغيل، حاول مرة أخرى.", "Couldn't play it. Please try again."); return; }
    retries++;
    if (audio.currentTime > 0) resumePos = audio.currentTime;
    audio.dataset.loading = "1"; updateListenLabel();
    retryT = setTimeout(function () {
      retryT = null; if (!want) return;
      audio.load();
      if (resumePos > 0) audio.addEventListener("loadedmetadata", function () {
        if (audio.duration > resumePos + 5) { try { audio.currentTime = resumePos; } catch (e) {} } }, { once: true });
      armStall();
      audio.play().catch(function (e) { if (e && e.name === "NotAllowedError") { want = false; delete audio.dataset.loading; updateListenLabel(); } else fail(); });
    }, Math.min(30000, 900 * Math.pow(2, Math.min(retries - 1, 5))) + Math.random() * 400);
  }
  function armStall() { clearTimeout(stallT); stallT = setTimeout(function () {
    if (want && (audio.paused || audio.readyState < 3)) fail(); }, 15000); }
  audio.addEventListener("pause", updateListenLabel);
  audio.addEventListener("playing", function () { retries = 0; clearTimeout(stallT); delete audio.dataset.loading; updateListenLabel(); });
  audio.addEventListener("ended", function () { want = false; updateListenLabel(); });
  audio.addEventListener("error", function () { if (want && audio.getAttribute("src")) fail(); });
  audio.addEventListener("waiting", function () { if (want) armStall(); });
  audio.addEventListener("stalled", function () { if (want) armStall(); });
  var wdTime = 0, wdAt = Date.now();
  setInterval(function () {
    if (!want || HOST || retryT) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (Math.abs(audio.currentTime - wdTime) > 0.1) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (!audio.paused && Date.now() - wdAt > 20000) { wdAt = Date.now(); fail(); }
  }, 2000);
  window.addEventListener("online", function () { if (want && audio.paused && !retryT) { retries = 0; fail(); } });

  /* Daily wird / khatma plan (set up on the home page, sakina-tools.js):
     reading on counts the page as read when it follows the last one read
     (one skipped page allowed), so a quick look elsewhere does not. */
  function wirdState() {
    var k = store.get("khatma", null);
    if (!k || !(k.start >= 1) || !(k.days >= 1) || !k.from) return null;
    var p = String(k.from).split("-").map(Number), d0 = Date.UTC(p[0], p[1] - 1, p[2]);
    var n = new Date(), d1 = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
    var raw = Math.floor((d1 - d0) / 864e5), day = Math.max(0, Math.min(k.days - 1, raw)), done = +k.done || k.start - 1;
    /* the same rule as sakina-tools.js (Khatma): what is left is shared over the days left, once a day */
    var today = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");
    if (k.on !== today) { k.at = k.on ? done : Math.min(done, Math.min(604, k.start - 1 + Math.ceil((605 - k.start) / k.days) * day)); k.on = today; delete k.back; store.set("khatma", k); }
    return { k: k, target: Math.min(604, k.at + Math.ceil((604 - k.at) / Math.max(1, k.days - raw))) };
  }
  var wirdEl = null;
  function trackWird() {
    var w = wirdState();
    if (!w) { if (wirdEl) wirdEl.hidden = true; return; }
    var k = w.k, done = +k.done || k.start - 1;
    if (cur > done && cur <= done + 2 && cur >= k.start) { k.done = cur; done = cur; store.set("khatma", k); }
    if (EN) return;
    if (!wirdEl) {
      wirdEl = document.createElement("p");
      wirdEl.className = "mr-wird";
      wirdEl.setAttribute("aria-live", "polite");
      listenState.parentNode.insertBefore(wirdEl, listenState.nextSibling);
    }
    wirdEl.hidden = false;
    if (done >= 604) wirdEl.textContent = "أتممتَ ختمة القرآن، تقبّل الله منك.";
    else if (done >= w.target) wirdEl.textContent = "أتممتَ ورد اليوم، تقبّل الله. ورد الغد يبدأ من صفحة " + ar(done + 1) + ".";
    else wirdEl.textContent = "ورد اليوم: بقيت " + ar(w.target - done) + " صفحة، حتى صفحة " + ar(w.target) + ".";
  }
  window.sakinaMushafGo = function (n) { if (n >= 1 && n <= 604) go(n); };

  /* Tools row: index, zoom and night reading stay in view, the rest open
     under «المزيد», so no tool sits off screen on a phone (Ahmed, Dec 21).
     Full screen keeps a visible exit while the page is immersive. */
  (function () {
    var bar = $(".mr-bar"); if (!bar) return;
    var keep = ["mrIndexBtn", "mrZoom", "mrNight", "mrShareAyah"];
    var rest = [].slice.call(bar.children).filter(function (b) { return b.tagName === "BUTTON" && keep.indexOf(b.id) < 0; });
    if (rest.length < 2) return;
    var more = document.createElement("button");
    more.type = "button"; more.id = "mrMore";
    more.setAttribute("aria-expanded", "false"); more.setAttribute("aria-controls", "mrMoreMenu");
    more.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg><span>' + T("المزيد", "More") + "</span>";
    var menu = document.createElement("div");
    menu.className = "mr-more"; menu.id = "mrMoreMenu"; menu.hidden = true;
    menu.setAttribute("role", "group"); menu.setAttribute("aria-label", T("أدوات أخرى", "More tools"));
    rest.forEach(function (b) { menu.appendChild(b); });
    bar.appendChild(more);
    if (fullBtn) {
      var exit = document.createElement("button");
      exit.type = "button"; exit.id = "mrExit";
      exit.setAttribute("aria-label", T("الخروج من ملء الشاشة", "Exit full screen"));
      exit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg><span>' + T("خروج", "Exit") + "</span>";
      exit.onclick = function () { fullBtn.click(); };
      bar.insertBefore(exit, bar.firstChild);
    }
    bar.parentNode.insertBefore(menu, bar.nextSibling);
    /* Short labels on a phone, so five tools fit one row at 390px without crowding (his PDF, Dec 24).
       The full name stays as the accessible name. */
    var SHORT = { mrIndexBtn: T("الفهرس", "Index"), mrNight: T("ليلي", "Night"), mrShareAyah: T("مشاركة", "Share") };
    Object.keys(SHORT).forEach(function (id) {
      var b = document.getElementById(id); if (!b) return;
      [].slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var sp = document.createElement("span"); sp.textContent = n.textContent.trim(); b.replaceChild(sp, n); } });
      var full = b.querySelector("span"); if (full && !b.getAttribute("aria-label")) b.setAttribute("aria-label", full.textContent);
      b.dataset.short = SHORT[id];
    });
    function setOpen(on) {
      menu.hidden = !on; more.setAttribute("aria-expanded", String(on));
      menu.classList.toggle("in", false);
      if (on) requestAnimationFrame(function () { menu.classList.add("in"); });
    }
    more.onclick = function () { setOpen(menu.hidden); };
    menu.addEventListener("click", function (e) { if (e.target.closest("button")) setTimeout(function () { setOpen(false); }, 0); });
    document.addEventListener("click", function (e) { if (!menu.hidden && !e.target.closest("#mrMoreMenu,#mrMore")) setOpen(false); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setOpen(false); more.focus(); } });
  })();

  render();
  /* First paint no longer shows page 1's header and alt text before the page asked for (audit Dec 25, H4). */
  document.documentElement.classList.add("mr-ready");
  /* Returning/deep-linked readers land on the page itself, not under the
     SEO hero; first-time visitors (page 1, no params) keep the intro. */
  if (HOST) window.scrollTo(0, 0);
  else if (resumed || params.get("page") || params.get("surah")) {
    requestAnimationFrame(function () {
      $(".mr-bar").scrollIntoView({ block: "start", behavior: "auto" });
      /* The page and its caption should end above the bottom tab bar (audit Dec 25, H6): when the
         toolbar start leaves the caption under the bar, scroll a little further, as long as the
         top of the page itself stays in view under the header. */
      var fr = $(".mr-frame"), hd = document.querySelector("header.top");
      if (!fr) return;
      var dock = parseFloat(getComputedStyle(document.body).getPropertyValue("--dock-h")) || 0;
      var r = fr.getBoundingClientRect(), top = hd ? hd.getBoundingClientRect().bottom : 0;
      var over = r.bottom - (innerHeight - dock - 8);
      if (over > 0) window.scrollBy(0, Math.min(over, Math.max(0, r.top - top - 4)));
    });
  }
})();
