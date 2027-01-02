/* Sakina tools: the Madinah mushaf in an overlay (so the player keeps
   playing), ayah search, memorising repeat, khatma / daily wird, tasbih,
   qibla and ayah images. Loaded by app-core.js after first paint; everything
   here talks to the one shared player through window.sakinaApp. */
(function () {
  "use strict";
  if (window.sakinaTools) return;
  var app = window.sakinaApp;
  if (!app) return;
  var tools = window.sakinaTools = {};

  var store = app.store, ard = app.ard, esc = app.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var toast = function (m, undo) { try { app.toast(m, undo); } catch (e) {} };
  var track = function (n, p) { try { app.track(n, p || {}); } catch (e) {} };
  var vibrate = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
  var todayKey = function () { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var html = function (tag, cls, inner) { var e = document.createElement(tag); if (cls) e.className = cls; if (inner != null) e.innerHTML = inner; return e; };
  var IC = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    beads: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="4.5" r="2"/><circle cx="6.5" cy="7.5" r="2"/><circle cx="17.5" cy="7.5" r="2"/><circle cx="5" cy="13.5" r="2"/><circle cx="19" cy="13.5" r="2"/><path d="M12 15.5v3.5M10.5 21h3"/></svg>'
  };

  /* ---------- Quran text (one file for search, previews and images) ---------- */
  var quranP = null;
  function quran() {
    if (!quranP) {
      quranP = fetch("/quran-text/all.json?v=1")
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          if (!d || !Array.isArray(d.ayahs) || d.ayahs.length !== 114 || !Array.isArray(d.names)) throw new Error("bad");
          /* Tanzil prefixes the basmalah to ayah 1 of every surah except
             al-Fatiha (where it is ayah 1) and at-Tawba. It is not part of
             that ayah, so drop it for search results, previews and images. */
          d.ayahs.forEach(function (list, i) {
            if (i === 0 || i === 8 || !list[0]) return;
            var toks = list[0].split(" ");
            if (toks.length > 4) list[0] = toks.slice(4).join(" ");
          });
          return d;
        })
        .catch(function (e) { quranP = null; throw e; });
    }
    return quranP;
  }
  var surahName = function (d, s) { return (d && d.names[s - 1]) || ard(s); };
  var START = app.surahStartPage || [];
  function surahAtPage(p) { var s = 1; for (var i = 0; i < START.length; i++) { if (START[i] <= p) s = i + 1; else break; } return s; }
  function pageOfAyah(s) { return START[s - 1] || 1; }

  /* ---------- Shared modal ---------- */
  var openModals = [];
  function makeModal(id, title) {
    var root = html("div", "st-modal");
    root.id = id; root.hidden = true;
    root.innerHTML = '<div class="st-modal-scrim" data-close></div><div class="st-modal-box" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t"><div class="st-modal-head"><h2 id="' + id + '-t">' + title + '</h2><button type="button" class="st-x" data-close aria-label="إغلاق">×</button></div><div class="st-modal-body"></div></div>';
    var m = { root: root, body: $(".st-modal-body", root), title: $("h2", root), isOpen: false, onclose: null, ret: null };
    m.open = function () {
      if (m.isOpen) return;
      m.isOpen = true; m.ret = document.activeElement;
      document.body.appendChild(root); root.inert = false; root.hidden = false;
      void root.offsetHeight; root.classList.add("show");
      history.pushState(Object.assign({}, history.state || {}, { tool: id }), "", location.href);
      openModals.push(m);
      var f = $("[data-autofocus]", root) || $(".st-x", root); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    };
    m.close = function (fromPop) {
      if (!m.isOpen) return;
      if (fromPop !== true && history.state && history.state.tool === id) { history.back(); return; }
      m.isOpen = false; root.classList.remove("show"); root.hidden = true;
      openModals = openModals.filter(function (x) { return x !== m; });
      if (m.onclose) m.onclose();
      try { if (m.ret && m.ret.isConnected) m.ret.focus({ preventScroll: true }); } catch (e) {}
    };
    root.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) m.close(); });
    return m;
  }
  /* Escape closes the top modal even when focus has fallen back to <body>
     (e.g. after the button that had focus was re-rendered). */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.defaultPrevented || !openModals.length) return;
    e.preventDefault(); e.stopPropagation();
    openModals[openModals.length - 1].close();
  }, true);
  window.addEventListener("popstate", function (e) {
    var st = e.state || {};
    openModals.slice().forEach(function (m) { if (st.tool !== m.root.id) m.close(true); });
    if (Mushaf.isOpen() && !(st.mushaf || st.sheet || st.tool)) Mushaf.close(true);
  });

  /* =========================================================
     1. MUSHAF OVERLAY — the player keeps playing underneath
     ========================================================= */
  var Mushaf = (function () {
    var ov = null, frame = null, loaded = false, open = false, ret = null, ro = null;
    function build() {
      ov = html("div", "mo");
      ov.id = "mushafOverlay"; ov.hidden = true;
      ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "المصحف المدني");
      ov.innerHTML = '<div class="mo-bar"><button type="button" class="mo-back">' + IC.back + 'رجوع</button><b>المصحف المدني</b><span class="mo-note">الصوت مستمر</span></div><div class="mo-body"><p class="mo-load">جارٍ فتح المصحف…</p></div>';
      document.body.appendChild(ov);
      $(".mo-back", ov).onclick = function () { close(); };
      ov.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
      var dock = $("#dock");
      /* The overlay runs to the bottom edge (so nothing shows through the dock's
         transparent strip) and pads its content clear of the dock. */
      var fit = function () { ov.style.paddingBottom = (dock && getComputedStyle(dock).display !== "none" ? dock.offsetHeight : 0) + "px"; };
      if (dock && window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(dock); }
      window.addEventListener("resize", fit); fit();
    }
    function src(q) { return "/mushaf/?embed=1" + (q ? "&" + q : ""); }
    function openAt(q) {
      /* row 130: in the app the main mushaf takes these; the dialog stays only where that reader is missing */
      if (window.sakinaMushafAt) { var g = function (k) { var m = new RegExp("(?:^|&)" + k + "=(\\d+)").exec(q || ""); return m ? +m[1] : 0; }; window.sakinaMushafAt(g("surah"), g("ayah"), g("page")); return; }
      if (!ov) build();
      var page = /(?:^|&)page=(\d+)/.exec(q || "");
      if (!frame) {
        frame = document.createElement("iframe");
        frame.title = "المصحف المدني";
        frame.setAttribute("allow", "fullscreen; screen-wake-lock");
        frame.setAttribute("allowfullscreen", "");
        frame.addEventListener("load", function () { loaded = true; ov.classList.add("ready"); });
        frame.src = src(q);
        $(".mo-body", ov).appendChild(frame);
      } else if (q) {
        var w = null; try { w = frame.contentWindow; } catch (e) {}
        if (loaded && page && w && typeof w.sakinaMushafGo === "function") w.sakinaMushafGo(+page[1]);
        else { loaded = false; ov.classList.remove("ready"); frame.src = src(q); }
      }
      if (open) return;
      open = true; ret = document.activeElement;
      ov.inert = false; ov.hidden = false;
      document.body.classList.add("mushaf-open");
      history.pushState(Object.assign({}, history.state || {}, { mushaf: 1 }), "", location.href);
      try { $(".mo-back", ov).focus({ preventScroll: true }); } catch (e) {}
      track("mushaf_overlay_open", { page: page ? +page[1] : 0 });
    }
    function close(fromPop) {
      if (!open) return;
      if (fromPop !== true && history.state && history.state.mushaf) { history.back(); return; }
      open = false; ov.hidden = true;
      document.body.classList.remove("mushaf-open");
      try { if (ret && ret.isConnected) ret.focus({ preventScroll: true }); } catch (e) {}
      Khatma.paint();
    }
    /* Plain left-clicks on /mushaf/ links open the overlay; new-tab clicks
       still open the real page. */
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href^="/mushaf/"]');
      if (a && !(ov && ov.contains(a))) {
        var href = a.getAttribute("href"), qi = href.indexOf("?");
        e.preventDefault();
        openAt(qi >= 0 ? href.slice(qi + 1).replace(/(^|&)embed=1/, "") : "");
        return;
      }
      /* Switching section from the bottom tabs closes the overlay without
         leaving a dead history step behind. */
      if (open && e.target.closest && e.target.closest("[data-nav], .tabs-bottom a, .tabs-top a")) {
        try { var st = Object.assign({}, history.state || {}); delete st.mushaf; history.replaceState(st, "", location.href); } catch (x) {}
        close(true);
      }
    }, true);
    window.addEventListener("hashchange", function () { if (open) close(true); });
    return { openAt: openAt, close: close, isOpen: function () { return open; } };
  })();
  tools.openMushaf = Mushaf.openAt;

  /* =========================================================
     Ayah timings (shared by «listen from ayah» and memorising)
     ========================================================= */
  function textApi() {
    return app.loadPlayerText().then(function () {
      var api = window.sakinaPlayerText && window.sakinaPlayerText.api;
      if (!api) throw new Error("no api");
      return api;
    });
  }
  /* Resolves {item, timings|null, count}. */
  function timingsFor(s, opts) {
    var item = app.surahItem(s, opts);
    if (!item) return Promise.reject(new Error("no item"));
    return textApi().then(function (api) {
      return api.fetchText(s).then(function (t) {
        var code = api.codeOf(item);
        if (!code) return { item: item, timings: null, count: t.ayah_count };
        return api.fetchTimings(code, s, t.ayah_count).then(function (tm) { return { item: item, timings: tm, count: t.ayah_count }; });
      });
    });
  }
  var entryOf = function (tm, a) { if (!tm) return null; for (var i = 0; i < tm.length; i++) if (tm[i][0] === a) return tm[i]; return null; };

  /* Dec 27 (جيمي): tapping an ayah played the whole surah. «استمع» on an
     ayah now plays that ayah only and pauses at its end (seeking back to its
     start, so play replays the same ayah). Page-level listening keeps the
     old continue-from-here behaviour via listenPageFrom below. */
  var single = null, singleIv = 0;
  function cancelSingle() { single = null; clearInterval(singleIv); }
  function armSingle(key, s, a, startMs, endMs) {
    cancelSingle();
    single = { key: key, s: s, a: a, startMs: startMs, endMs: endMs };
    singleIv = setInterval(function () {
      if (!single) return;
      var inf = app.info();
      if (!inf.item || inf.item.key !== single.key) { cancelSingle(); return; }
      if (!inf.playing) return;
      var au = app.audio, t = au.currentTime * 1000, end = single.endMs;
      if (au.duration && isFinite(au.duration)) end = Math.min(end, au.duration * 1000 - 250);
      /* the listener seeked away from this ayah: hand playback back to them. Only once playback has reached the ayah:
         right after the tap the file still sits at 0 while it seeks, which used to cancel the stop, so the
         recitation ran on into the next ayat (row 98, coordinator's live check Dec 28) */
      if (!single.seen) { if (t >= single.startMs - 400 && t <= single.endMs) single.seen = true; else return; }
      if (t < single.startMs - 1500) { cancelSingle(); return; }
      if (t < end - 40) return;
      var done = single; cancelSingle();
      app.pause();
      try { au.currentTime = done.startMs / 1000; } catch (e) {}
      toast("خلصت الآية " + ard(done.a) + " — اضغط تشغيل لسماعها تاني");
    }, 80);
  }
  function listenAyah(s, a) {
    toast("جارٍ التشغيل…");
    if (typeof Memo !== "undefined" && Memo.stop) Memo.stop(false);
    timingsFor(s).then(function (r) {
      var e = entryOf(r.timings, a);
      if (e) {
        app.playSurah(s, { atMs: e[1] });
        armSingle(r.item.key, s, a, e[1], e[2]);
        toast("الآية " + ard(a) + " بس");
        track("ayah_listen", { surah: s, ayah: a, timed: true, single: true });
        return;
      }
      /* no timings for this voice: never fall back to the whole surah —
         play the one ayah in Husary's timed voice instead, and say so */
      return timingsFor(s, { husary: true }).then(function (h) {
        var he = entryOf(h.timings, a);
        if (!he) { toast("توقيت الآية غير متاح دلوقتي"); return; }
        app.playSurah(s, { atMs: he[1], husary: true });
        armSingle(h.item.key, s, a, he[1], he[2]);
        toast("الآية " + ard(a) + " بس، بصوت الحصري عشان توقيتها متاح");
        track("ayah_listen", { surah: s, ayah: a, timed: true, single: true, husary: true });
      });
    }).catch(function () { toast("تعذّر تشغيل الآية، تحقّق من الاتصال"); });
  }
  function listenPageFrom(s, a) {
    cancelSingle();
    toast("جارٍ التشغيل…");
    timingsFor(s).then(function (r) {
      var e = entryOf(r.timings, a);
      if (e) { app.playSurah(s, { atMs: e[1] }); toast("يبدأ من الآية " + ard(a)); }
      else { app.playSurah(s, { atMs: 0 }); if (a > 1) toast("توقيت الآيات غير متاح لهذا القارئ، فيبدأ من أول السورة"); }
      track("ayah_listen", { surah: s, ayah: a, timed: !!e });
    }).catch(function () { app.playSurah(s, { atMs: 0 }); });
  }

  /* =========================================================
     2. AYAH SEARCH
     ========================================================= */
  var OPT = "\u06DF";
  function textSkel(s) {
    var t = "", map = [];
    var push = function (ch, i, opt) { t += ch; map.push(i); if (opt) { t += OPT; map.push(i); } };
    for (var i = 0; i < s.length; i++) {
      var c = s[i], nx = s[i + 1] || "";
      if (c === "\u0648" && nx === "\u0670") { push("\u0648", i, true); continue; }
      if (c === "\u0670") { push("\u0627", i, true); continue; }
      if (c === "\u06E5") { push("\u0648", i, true); continue; }
      if (c === "\u06E6" || c === "\u06E7") { push("\u064A", i, true); continue; }
      if (c === "\u06DF" || c === "\u06E0") { if (t && t[t.length - 1] !== OPT && t[t.length - 1] !== " ") { t += OPT; map.push(i); } continue; }
      if (c === "\u0622") { push("\u0621", i); push("\u0627", i); continue; }
      if ("\u0623\u0625\u0671\u0627".indexOf(c) >= 0) { push("\u0627", i); continue; }
      if (c === "\u0654") { push("\u0621", i); continue; }
      if (c === "\u0649" || c === "\u0626") { push("\u064A", i); continue; }
      if (c === "\u0624") { push("\u0648", i); continue; }
      if (c === "\u0629") { push("\u0647", i); continue; }
      if (c === "\u0621") { push("\u0621", i); continue; }
      if (c === " ") { if (t && t[t.length - 1] !== " ") { t += " "; map.push(i); } continue; }
      if (c >= "\u0628" && c <= "\u064A" && c !== "\u0640") { push(c, i); continue; }
    }
    return { t: t, map: map };
  }
  var JUNK_LOOSE = "(?:[^ " + OPT + "]" + OPT + "| )*?";
  var JUNK_STRICT = "(?:[^ " + OPT + "]" + OPT + ")*?";
  function queryRe(q, loose) {
    var J = loose ? JUNK_LOOSE : JUNK_STRICT;
    q = String(q || "").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "").replace(/[^\u0621-\u064A\u0671\s]/g, " ").replace(/\s+/g, " ").trim();
    var words = [], letters = 0;
    q.split(" ").forEach(function (w) {
      var parts = [];
      for (var k = 0; k < w.length; k++) {
        var c = w[k], cls;
        if (c === "\u0627" || c === "\u0671") cls = "\u0627";
        else if (c === "\u0623" || c === "\u0625") cls = "[\u0627\u0621]";
        else if (c === "\u0622") cls = "\u0621?" + J + "\u0627";
        else if (c === "\u0621") cls = "\u0621";
        else if (c === "\u0624") cls = "[\u0648\u0621]";
        else if (c === "\u0626") cls = "[\u064A\u0621]";
        else if (c === "\u0649" || c === "\u064A") cls = "\u064A";
        else if (c === "\u0629" || c === "\u0647") cls = "\u0647";
        else if (c >= "\u0628" && c <= "\u064A") cls = c;
        else continue;
        letters++;
        parts.push(cls + OPT + "?");
      }
      if (parts.length) words.push(parts.join(J));
    });
    if (letters < 2) return null;
    return new RegExp(words.join(JUNK_LOOSE + " ?"), "g");
  }
  var INDEX = null;
  function buildIndex(d) {
    if (INDEX) return INDEX;
    INDEX = [];
    d.ayahs.forEach(function (list, si) {
      list.forEach(function (txt, ai) { var k = textSkel(txt); INDEX.push({ s: si + 1, a: ai + 1, txt: txt, t: k.t, map: k.map }); });
    });
    return INDEX;
  }
  var MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
  function runSearch(q) {
    var out = [];
    [false, true].some(function (loose) {
      var re = queryRe(q, loose); if (!re) return true;
      INDEX.forEach(function (row) {
        re.lastIndex = 0;
        var m, spans = [];
        while ((m = re.exec(row.t))) {
          if (!m[0].length) { re.lastIndex++; continue; }
          var a = row.map[m.index], b = row.map[m.index + m[0].length - 1] + 1;
          while (b < row.txt.length && MARK.test(row.txt[b])) b++;
          spans.push([a, b]);
        }
        if (spans.length) out.push({ row: row, spans: spans });
      });
      return out.length > 0;
    });
    return out;
  }
  function highlight(txt, spans) {
    var h = "", at = 0;
    spans.forEach(function (sp) { if (sp[0] < at) return; h += esc(txt.slice(at, sp[0])) + "<mark>" + esc(txt.slice(sp[0], sp[1])) + "</mark>"; at = sp[1]; });
    return h + esc(txt.slice(at));
  }

  /* Search by reference (Dec 30, review report): «2:255», «البقرة 255», «صفحة 300», «جزء 15» (and page 300, juz 15)
     go straight to that place. The juz start pages are the weekly wird's own (wird.js JUZ_PAGE). */
  var JUZ_PAGE = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  var refNorm = function (t) { return String(t || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[،,؛:：\/\-]+/g, ":").replace(/\s*:\s*/g, ":").replace(/\s+/g, " ").trim().toLowerCase(); };
  function parseRef(q, aliases, data) {
    var t = refNorm(q), m, names = (app.suwar && app.suwar()) || {};
    var count = function (s) { return data && data.ayahs && data.ayahs[s - 1] ? data.ayahs[s - 1].length : 286; };
    var surahRef = function (s, a) { if (!(s >= 1 && s <= 114) || !(a >= 1 && a <= count(s))) return null;
      return { kind: "ayah", s: s, a: a, label: "سورة " + names[s] + "، الآية " + ard(a), q: "surah=" + s + "&ayah=" + a }; };
    if ((m = /^(\d{1,3}):(\d{1,3})$/.exec(t))) return surahRef(+m[1], +m[2]);
    if ((m = /^(?:صفحه|الصفحه|ص|page|p)\s*:?\s*(\d{1,3})$/.exec(t)) && +m[1] >= 1 && +m[1] <= 604)
      return { kind: "page", p: +m[1], label: "صفحة " + ard(+m[1]) + " في المصحف", q: "page=" + m[1] };
    if ((m = /^(?:جزء|الجزء|ج|juz|juzz|para)\s*:?\s*(\d{1,2})$/.exec(t)) && +m[1] >= 1 && +m[1] <= 30)
      return { kind: "juz", j: +m[1], label: "الجزء " + ard(+m[1]) + "، من صفحة " + ard(JUZ_PAGE[m[1] - 1]), q: "page=" + JUZ_PAGE[m[1] - 1] };
    if ((m = /^(?:سوره\s+)?(.+?)\s*:?\s*(\d{1,3})$/.exec(t))) {
      var nm = m[1].trim().replace(/^ال/, ""), want = +m[2], hit = 0;
      if (aliases && aliases[m[1].trim()]) hit = aliases[m[1].trim()];
      for (var i = 1; i <= 114 && !hit; i++) { var n2 = refNorm(names[i] || "").replace(/^ال/, ""); if (n2 && n2 === nm) hit = i; }
      if (hit) return surahRef(hit, want);
    }
    return null;
  }

  var Search = (function () {
    var box, input, status, list, more, surahBox, hits = [], shown = 0, timer = 0, data = null, lastQ = "", refinements = 0, started = false;
    /* Sakina's own pages (adhkar, prayer cities, tools), from site-index.json built by
       scripts/build_site_index.py. Every typed word must appear in the title or its keywords. */
    var SITE = null, ALIAS = { "ياسين": 36, "يسن": 36, "تبارك": 67, "عم": 78, "عم يتساءلون": 78, "الحمد": 1, "ام الكتاب": 1, "قل هو الله احد": 112, "قل هو الله": 112, "بني اسرائيل": 17, "الدهر": 76, "المعوذتين": 113, "المعوذات": 113, "قل اعوذ برب الناس": 114, "قل اعوذ برب الفلق": 113 };
    /* Row 74 (Dec 30): names people type for a group of surahs or ayat. A group shows first, with
       one button that plays the whole group in order. Keys are normName() forms (no hamza, ة as ه). */
    var BAQ_END = { label: "آخر آيتين من سورة البقرة: الآيتان ٢٨٥ و٢٨٦", s: 2, a: 285, toEnd: true },
      KURSI = { label: "آية الكرسي: سورة البقرة، الآية ٢٥٥", s: 2, a: 255 },
      MU2 = { label: "المعوذتان: الفلق والناس", surahs: [113, 114] },
      MU3 = { label: "المعوذات: الإخلاص والفلق والناس", surahs: [112, 113, 114] };
    var GROUPS = { "المعوذتين": MU2, "المعوذتان": MU2, "معوذتين": MU2, "المعوذات": MU3, "معوذات": MU3, "المعوذات الثلاث": MU3,
      "ايه الكرسي": KURSI, "ايت الكرسي": KURSI, "الكرسي": KURSI,
      "اخر ايتين من البقره": BAQ_END, "اخر ايتين في البقره": BAQ_END, "اخر ايتين البقره": BAQ_END, "اخر ايتين من سوره البقره": BAQ_END,
      "اخر ايتين في سوره البقره": BAQ_END, "خواتيم البقره": BAQ_END, "خواتيم سوره البقره": BAQ_END, "اواخر البقره": BAQ_END, "امن الرسول": BAQ_END };
    function playGroup(g) {
      if (g.surahs) {
        var items = g.surahs.map(function (n) { return app.surahItem(n); }).filter(Boolean);
        if (items.length) app.playItems(items, 0);
      } else if (g.toEnd) {
        /* only these ayat: the surah alone from ayah a to its end, so it stops after ٢٨٦ instead of going on to Al Imran */
        toast("جارٍ التشغيل…");
        timingsFor(g.s).then(function (r) {
          var e = entryOf(r.timings, g.a), it = r.item; if (!it) return;
          if (e) it.seekAt = Math.max(0.01, e[1] / 1000);
          app.playItems([it], 0);
          toast(e ? "يبدأ من الآية " + ard(g.a) : "توقيت الآيات غير متاح لهذا القارئ، فيبدأ من أول السورة");
        }).catch(function () { var it = app.surahItem(g.s); if (it) app.playItems([it], 0); });
      } else listenAyah(g.s, g.a);
    }
    function groupHref(g) { return "/mushaf/?surah=" + (g.surahs ? g.surahs[0] : g.s) + (g.a ? "&ayah=" + g.a : ""); }
    function loadSite() {
      if (SITE) return; SITE = [];
      fetch("/site-index.json").then(function (r) { return r.ok ? r.json() : []; }).then(function (d) {
        SITE = (d || []).map(function (e) { e.n = normName(e.t + " " + (e.w || "")).replace(/(^| )ال/g, "$1"); return e; });
        if (input && input.value.trim()) live();
      }).catch(function () {});
    }
    function pages(nq, rec) {
      if (!SITE || !nq || nq.length < 2) return [];
      var words = nq.split(" ").map(function (w) { return w.replace(/^ال(?=..)/, ""); }).filter(function (w) { return w.length > 1; });
      if (!words.length) return [];
      /* row 29 (his audit): «يس» matched «باريس»; a typed word now has to start a word of the title or keywords */
      return SITE.filter(function (e) { if ((e.k === "قارئ") !== !!rec) return false; var tk = e.tk || (e.tk = e.n.split(" ")); return words.every(function (w) { return tk.some(function (t) { return t.indexOf(w) === 0; }); }); }).slice(0, 5);
    }
    /* Dec 31 brand audit: common misspellings people type (قرءان، سكنية، Koran, Azkar,
       Roqya) fold to the canonical word, so internal search finds the right page.
       Titles stay correctly spelled; only the query/index keys are folded. */
    var SPELL = { "قرءان": "قران", "قراءن": "قران", "سكنيه": "سكينه", "koran": "quran", "quraan": "quran", "azkar": "adhkar", "athkar": "adhkar", "roqya": "ruqyah", "ruqya": "ruqyah", "sakinah": "sakina" };
    var normName = function (t) { return String(t || "").toLowerCase().replace(/['\u2019]/g, "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/^سوره\s+/, "").replace(/\s+/g, " ").trim().split(" ").map(function (w) { return SPELL[w] || w; }).join(" "); };
    function live() {
      var q = input.value.trim(), view = $("#v-quran");
      view.classList.toggle("q-searching", !!q);
      ["#recSearch", "#radSearch"].forEach(function (sel) {
        var rs = $(sel);
        if (rs && rs.value !== q) { rs.value = q; rs.dispatchEvent(new Event("input", { bubbles: true })); }
      });
      var hb = $("#ayahHits"); if (hb) hb.hidden = !q;
      /* surahs: by name (hamza and tashkeel ignored) or by number */
      var names = (app.suwar && app.suwar()) || {}, nq = normName(q), out = [];
      var num = +q.replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); });
      if (q) for (var i = 1; i <= 114 && out.length < 6; i++) {
        var nm = names[i]; if (!nm) continue;
        if ((num && num === i) || (nq.length > 1 && normName(nm).indexOf(nq) === 0)) out.push(i);
      }
      /* common names people type for a surah (Dec 25, his audit: search) */
      var alias = ALIAS[nq]; if (q && alias && out.indexOf(alias) < 0) out.unshift(alias);
      var grp = q ? GROUPS[nq] : null;
      if (grp && grp.surahs) out = grp.surahs.concat(out.filter(function (n) { return grp.surahs.indexOf(n) < 0; })).slice(0, 6);
      if (q && out.length < 6 && nq.length > 2) for (var j = 1; j <= 114 && out.length < 6; j++) {
        if (names[j] && out.indexOf(j) < 0 && normName(names[j]).indexOf(nq) > 0) out.push(j);
      }
      var pg = pages(nq), ref = q ? parseRef(q, ALIAS, data) : null;
      surahBox.hidden = !out.length && !pg.length && !ref && !grp;
      var grpRow = grp ? '<div class="group-h">مجموعة</div><div class="qs-surah qs-group"><b>' + esc(grp.label) + '</b>' +
        '<button type="button" class="chip" data-sq="group-listen">' + (grp.surahs ? "استمع للكل" : "استمع") + '</button>' +
        '<button type="button" class="chip" data-sq="group-read">اقرأ</button></div>' : "";
      surahBox.innerHTML = grpRow + (ref ? '<div class="group-h">انتقل إلى</div><a class="qs-page qs-ref" href="/mushaf/?' + esc(ref.q) + '"><b>' + esc(ref.label) + '</b><small>في المصحف</small></a>' : "") + (out.length ? '<div class="group-h">السور</div>' + out.map(function (n) {
        return '<div class="qs-surah"><span class="qs-num">' + ard(n) + '</span><b>سورة ' + esc(names[n]) + '</b><button type="button" class="chip" data-sq="listen" data-s="' + n + '">استمع</button><button type="button" class="chip" data-sq="read" data-s="' + n + '">اقرأ</button></div>';
      }).join("") : "") + (pg.length ? '<div class="group-h">في سكينة</div><div class="qs-pages">' + pg.map(function (e) {
        return '<a class="qs-page" href="' + esc(e.u) + '"><b>' + esc(e.t) + '</b><small>' + esc(e.k) + '</small></a>';
      }).join("") + '</div>' : "");
    }
    function mount() {
      var view = $("#v-quran"), entry = view && ($(".mushaf-entry", view) || $("#qOpenMushaf", view));
      if (!entry || $("#ayahSearch")) return;
      /* One search for the whole Quran screen (Mo, Dec 21): surahs, reciters
         and ayahs from a single field at the top. Nothing shows under it
         until something is typed. Reciter matches reuse the reciter list
         (the old reciter field is hidden and fed from here). */
      box = html("section", "qs qs-top");
      box.id = "ayahSearch"; box.setAttribute("aria-label", "البحث في القرآن: سورة أو قارئ أو آية");
      box.innerHTML = '<div class="search">' + IC.search + '<input id="ayahQ" type="search" placeholder="ابحث عن سورة أو قارئ أو آية أو ذكر" autocomplete="off" enterkeyhint="search" aria-label="ابحث عن سورة أو قارئ أو آية أو ذكر أو مدينة" aria-describedby="ayahQStatus"></div><div class="qs-surahs" hidden></div>';
      var now = $("#qNow", view); view.insertBefore(box, now ? now.nextSibling : view.firstElementChild && view.firstElementChild.nextElementSibling);
      var hitsBox = html("section", "qs qs-hits");
      hitsBox.id = "ayahHits"; hitsBox.hidden = true; hitsBox.setAttribute("aria-label", "الآيات");
      hitsBox.innerHTML = '<div class="group-h">الآيات</div><p class="qs-status" id="ayahQStatus" aria-live="polite"></p><ol class="qs-list"></ol><button type="button" class="more qs-more" hidden>عرض المزيد</button>';
      /* ayah results sit right under the search field (his review: they started 608px lower, after the other sections) */
      box.insertAdjacentElement("afterend", hitsBox);
      input = $("#ayahQ", box); status = $(".qs-status", hitsBox); list = $(".qs-list", hitsBox); more = $(".qs-more", hitsBox);
      surahBox = $(".qs-surahs", box);
      var recEl = document.getElementById("recList");
      if (recEl) new MutationObserver(function () { syncEmpty(); }).observe(recEl, { childList: true });
      /* a reciter found only as a radio station counts as a result too (specialist review: «عبدالعزيز سحيم» showed the station and "not found") */
      var radEl = document.getElementById("radList");
      if (radEl) new MutationObserver(function () { syncEmpty(); }).observe(radEl, { childList: true });
      new MutationObserver(function () { syncEmpty(); }).observe(surahBox, { attributes: true, attributeFilter: ["hidden"] });
      input.addEventListener("focus", prime, { once: true });
      input.addEventListener("input", function () { live(); clearTimeout(timer); timer = setTimeout(go, 280); });
      /* ?q= from the Quran hub page's search field (Dec 24): search it at once, then drop it from the address. */
      try { var u = new URL(location.href), q0 = (u.searchParams.get("q") || "").trim().slice(0, 80);
        if (q0) { input.value = q0; prime(); live(); go(); u.searchParams.delete("q"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } } catch (e) {}
      surahBox.addEventListener("click", function (e) {
        var pg = e.target.closest(".qs-page");
        if (pg) { track("search_result_click", { area: "unified", kind: "page", refinements: refinements }); return; }
        var b = e.target.closest("[data-sq]"); if (!b) return;
        if (b.dataset.sq === "group-listen" || b.dataset.sq === "group-read") {
          var g = GROUPS[normName(input.value.trim())]; if (!g) return;
          track("search_result_click", { area: "unified", kind: "group", refinements: refinements });
          if (b.dataset.sq === "group-read") Mushaf.openAt(groupHref(g).replace("/mushaf/?", ""));
          else playGroup(g);
          track("unified_search_pick", { kind: "group_" + (b.dataset.sq === "group-read" ? "read" : "listen"), label: g.label });
          return;
        }
        track("search_result_click", { area: "unified", kind: "surah", refinements: refinements });
        var n = +b.dataset.s;
        if (b.dataset.sq === "listen") { app.playSurah(n); track("unified_search_pick", { kind: "surah_listen", surah: n }); }
        else { Mushaf.openAt("surah=" + n); track("unified_search_pick", { kind: "surah_read", surah: n }); }
      });
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { clearTimeout(timer); go(); input.blur(); } });
      more.onclick = function () { render(30); };
      list.addEventListener("click", act);
    }
    /* Dec 25 (his review: typing only «الحصري» filtered the reciters but still said «لم نجد»):
       the reciter and surah lists can fill in after the ayah search answers, so the "nothing
       found" note is re-checked whenever they change, and hides while any of them has results. */
    function otherHits() { return !surahBox.hidden || !!document.querySelector("#recList [data-rec], #recList [data-sura-search], #recList [data-combo], #recList a.item, #radList button:not(.link-btn)"); }
    function syncEmpty() { var hb = $("#ayahHits"); if (hb && lastQ && !hits.length) hb.hidden = otherHits(); }
    function prime() { loadSite(); try { app.loadQuranFont(); } catch (e) {} quran().then(function (d) { data = d; }).catch(function () {}); }
    function go() {
      var q = input.value.trim(), t0 = performance.now();
      if (q === lastQ) return;
      if (lastQ && q) { refinements++; track("search_refinement", { area: "unified", query_length: q.length, refinements: refinements }); }
      if (q && !started) { started = true; track("search_started", { area: "unified" }); }
      lastQ = q;
      list.innerHTML = ""; more.hidden = true; hits = []; shown = 0;
      if (!q) { status.textContent = ""; return; }
      if (!queryRe(q, false)) { status.textContent = ""; $("#ayahHits").hidden = true; return; }
      status.textContent = "جارٍ البحث…";
      prime();
      quran().then(function (d) {
        data = d; buildIndex(d);
        if (input.value.trim() !== q) return;
        hits = runSearch(q);
        /* review report: a found ayah stayed hidden when the search before it had none (the list was hidden then and
           nothing showed it again) */
        if (hits.length) $("#ayahHits").hidden = false;
        syncEmpty();
        status.textContent = hits.length ? (hits.length === 1 ? "آية واحدة" : ard(hits.length) + " آية") + " فيها «" + q + "»"
          : "مفيش نتايج لـ«" + q + "». جرّب كلمة أقصر أو اكتبها من غير همزات وتشكيل.";
        render(30);
        /* Privacy (Dec 29 audit P0): never send the raw query — a search can
           hold a personal dua. Length/counts/timing only, per privacy policy. */
        track("search_quality", { area: "ayah", query_length: q.length, results_count: hits.length, has_results: hits.length > 0, response_ms: Math.round(performance.now() - t0), refinements: refinements });
        if (!hits.length) track("search_zero_results", { area: "ayah", query_length: q.length, refinements: refinements });
      }).catch(function () { status.textContent = "تعذّر تحميل نص القرآن. تحقّق من الاتصال وحاول مرة أخرى."; lastQ = ""; });
    }
    function render(n) {
      var frag = document.createDocumentFragment();
      hits.slice(shown, shown + n).forEach(function (h) {
        var r = h.row, li = html("li", "qs-item");
        li.dataset.s = r.s; li.dataset.a = r.a;
        li.innerHTML = '<div class="qs-ref">سورة ' + esc(surahName(data, r.s)) + ' · الآية ' + ard(r.a) + '</div><p class="qs-text">' + highlight(r.txt, h.spans) + '</p>' +
          '<div class="qs-acts"><button type="button" class="chip" data-act="listen">استمع</button><button type="button" class="chip" data-act="mushaf">في المصحف</button><button type="button" class="chip qs-more" data-act="more" aria-expanded="false" aria-label="خيارات أكثر للآية">⋯</button><span class="qs-extra" hidden><button type="button" class="chip" data-act="memo">كرّر للحفظ</button><button type="button" class="chip" data-act="share">صورة للمشاركة</button></span></div>';
        frag.appendChild(li);
      });
      shown = Math.min(hits.length, shown + n);
      list.appendChild(frag);
      more.hidden = shown >= hits.length;
      if (!more.hidden) more.textContent = "عرض المزيد (" + ard(hits.length - shown) + ")";
    }
    function act(e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var li = b.closest(".qs-item"), s = +li.dataset.s, a = +li.dataset.a;
      if (b.dataset.act !== "more") track("search_result_click", { area: "ayah", kind: b.dataset.act, refinements: refinements });
      /* design review finding 23: «استمع» and «في المصحف» show; the rest waits under «⋯» */
      if (b.dataset.act === "more") { var x = li.querySelector(".qs-extra"), open = x.hidden; x.hidden = !open; b.setAttribute("aria-expanded", String(open)); if (open) b.hidden = true; return; }
      ayahAction(b.dataset.act, s, a);
    }
    return { mount: mount, normName: normName, alias: ALIAS, groups: GROUPS, playGroup: playGroup, groupHref: groupHref, loadSite: loadSite, pages: function (nq) { return pages(nq); }, reciterPages: function (nq) { return pages(nq, true); } };
  })();
  function ayahAction(kind, s, a) {
    if (kind === "listen") listenAyah(s, a);
    else if (kind === "listenPage") listenPageFrom(s, a);
    else if (kind === "mushaf") Mushaf.openAt("surah=" + s + "&ayah=" + a);
    else if (kind === "memo") Memo.open(s, a, a);
    else if (kind === "share") AyahImage.open(s, a);
  }
  tools.ayahAction = ayahAction;

  /* =========================================================
     3. MEMORISING REPEAT (one ayah or a range)
     ========================================================= */
  var Memo = (function () {
    var m = null, form, R = { on: false }, iv = 0, sheetBtn = null;
    function build() {
      m = makeModal("memoTool", "تكرار للحفظ");
      m.body.innerHTML =
        '<form class="mz" novalidate>' +
        '<label class="mz-f">السورة<select name="s" data-autofocus></select></label>' +
        '<div class="mz-row"><label class="mz-f">من الآية<input name="from" type="number" inputmode="numeric" min="1" value="1"></label><label class="mz-f">إلى الآية<input name="to" type="number" inputmode="numeric" min="1" value="1"></label></div>' +
        '<div class="mz-row"><label class="mz-f">عدد مرات التكرار<select name="times"><option value="3">٣ مرات</option><option value="5" selected>٥ مرات</option><option value="7">٧ مرات</option><option value="10">١٠ مرات</option><option value="20">٢٠ مرة</option><option value="0">بلا توقف</option></select></label>' +
        '<label class="mz-f">مهلة بعد كل مرة<select name="gap"><option value="0">بلا مهلة</option><option value="3" selected>٣ ثوانٍ</option><option value="5">٥ ثوانٍ</option><option value="10">١٠ ثوانٍ</option></select></label></div>' +
        '<p class="mz-preview" aria-label="نص الآيات المختارة"></p>' +
        '<div class="mz-hide-row"><button type="button" class="chip" data-hide aria-pressed="false">إخفاء النص للتسميع</button><small class="dim" data-hide-tip hidden>اضغط على الآية لتظهر لحظات</small></div>' +
        '<p class="mz-reciter dim"></p>' +
        '<div class="mz-note" hidden><p></p><button type="button" class="chip" data-husary>ابدأ بصوت الحصري</button></div>' +
        '<div class="mz-acts"><button type="submit" class="chip primary">ابدأ التكرار</button><button type="button" class="chip" data-stop hidden>إيقاف التكرار</button><button type="button" class="chip" data-share>صورة للآية</button></div>' +
        '<p class="mz-status" aria-live="polite"></p></form>';
      form = $("form", m.body);
      quran().then(function (d) {
        form.s.innerHTML = d.names.map(function (n, i) { return '<option value="' + (i + 1) + '">' + ard(i + 1) + '. ' + esc(n) + '</option>'; }).join("");
        form.s.value = String(R.s || form.s.dataset.want || 1);
        clamp(); preview();
      }).catch(function () {});
      form.s.onchange = function () { form.from.value = 1; form.to.value = 1; clamp(); preview(); };
      form.from.oninput = form.to.oninput = function () { preview(); };
      form.from.onchange = form.to.onchange = function () { clamp(); preview(); };
      form.onsubmit = function (e) { e.preventDefault(); start(false); };
      $("[data-husary]", form).onclick = function () { start(true); };
      $("[data-stop]", form).onclick = function () { stop(true); };
      $("[data-share]", form).onclick = function () { clamp(); AyahImage.open(+form.s.value, +form.from.value); };
      /* Hide the text to recite from memory; ayah numbers stay visible.
         A tap on the text shows it for a few seconds. */
      $("[data-hide]", form).onclick = function () { hideOn = !hideOn; store.set("memoHide", hideOn); paintHide(); track("memorize_hide", { on: hideOn }); };
      $(".mz-preview", form).addEventListener("click", function () {
        if (!hideOn) return;
        var pv = this; pv.classList.add("mz-peek"); clearTimeout(peekT);
        peekT = setTimeout(function () { pv.classList.remove("mz-peek"); }, 3000);
      });
      paintHide();
    }
    var hideOn = !!store.get("memoHide", false), peekT = 0;
    function paintHide() {
      if (!form) return;
      var b = $("[data-hide]", form), pv = $(".mz-preview", form);
      pv.classList.toggle("mz-masked", hideOn); pv.classList.remove("mz-peek");
      pv.setAttribute("aria-label", hideOn ? "نص الآيات مخفي للتسميع، اضغط لإظهاره لحظات" : "نص الآيات المختارة");
      b.setAttribute("aria-pressed", String(hideOn));
      b.textContent = hideOn ? "إظهار النص" : "إخفاء النص للتسميع";
      $("[data-hide-tip]", form).hidden = !hideOn;
    }
    function count() { var d = quranCache; var s = +form.s.value || 1; return d ? d.ayahs[s - 1].length : 286; }
    function clamp() {
      var c = count(), f = Math.min(c, Math.max(1, Math.round(+form.from.value || 1))), t = Math.min(c, Math.max(f, Math.round(+form.to.value || f)));
      form.from.max = form.to.max = c; form.from.value = f; form.to.value = t;
    }
    function preview() {
      var p = $(".mz-preview", form), d = quranCache; if (!d) return;
      var s = +form.s.value || 1, c = d.ayahs[s - 1].length, f = Math.max(1, Math.min(c, +form.from.value || 1)), t = Math.max(f, Math.min(c, +form.to.value || f));
      var txt = d.ayahs[s - 1].slice(f - 1, Math.min(t, f + 4)).map(function (x, i) { return '<span class="mz-t">' + esc(x) + '</span> <span class="mz-n">' + ard(f + i) + '</span>'; }).join(" ");
      p.innerHTML = txt + (t > f + 4 ? " …" : "");
      var it = app.surahItem(s); $(".mz-reciter", form).textContent = it ? "بصوت " + it.sub : "";
    }
    var quranCache = null;
    quran().then(function (d) { quranCache = d; }).catch(function () {});
    function open(s, from, to) {
      if (!m) build();
      try { app.loadQuranFont(); } catch (e) {}
      var inf = app.info();
      s = s || R.s || inf.n || 1;
      var setVals = function () {
        if (form.s.options.length) form.s.value = String(s); else form.s.dataset.want = s;
        if (from) { form.from.value = from; form.to.value = to || from; }
        else if (!R.on && inf.n !== s) { form.from.value = 1; form.to.value = 1; }
        if (form.s.options.length) clamp();
        preview(); paint();
      };
      if (R.on) { s = R.s; from = R.from; to = R.to; }
      setVals();
      $(".mz-note", form).hidden = true;
      m.open();
    }
    function note(msg) { var n = $(".mz-note", form); $("p", n).textContent = msg; n.hidden = false; }
    function start(husary) {
      clamp();
      var s = +form.s.value, from = +form.from.value, to = +form.to.value, times = +form.times.value, gap = +form.gap.value;
      stop(false); cancelSingle();
      $(".mz-status", form).textContent = "جارٍ تجهيز التكرار…";
      $(".mz-note", form).hidden = true;
      timingsFor(s, husary ? { husary: true } : null).then(function (r) {
        var a = entryOf(r.timings, from), b = entryOf(r.timings, to);
        if (!a || !b) {
          $(".mz-status", form).textContent = "";
          note("توقيت الآيات غير متاح لصوت " + (r.item.sub || "هذا القارئ") + "، فلا يمكن تكرار آية بعينها. التكرار يعمل مع قرّاء مثل الحصري والمنشاوي والعفاسي من قائمة القرّاء.");
          if (husary) $("[data-husary]", form).hidden = true; else $("[data-husary]", form).hidden = false;
          return;
        }
        R = { on: true, s: s, from: from, to: to, times: times, gap: gap, count: 1, startMs: a[1], endMs: b[2], key: r.item.key, waiting: false };
        app.playSurah(s, { atMs: R.startMs, husary: !!husary });
        if (husary) { var hi = app.surahItem(s, { husary: true }); if (hi) R.key = hi.key; }
        clearInterval(iv); iv = setInterval(tick, 120);
        paint();
        track("memorize_start", { surah: s, from: from, to: to, times: times });
      }).catch(function () { $(".mz-status", form).textContent = "تعذّر تجهيز التكرار. تحقّق من الاتصال وحاول مرة أخرى."; });
    }
    function stop(user) {
      if (!R.on) return;
      R.on = false; clearInterval(iv); clearTimeout(R.gapT);
      if (user) toast("أُوقف التكرار، والتلاوة مستمرة");
      paint();
    }
    function tick() {
      if (!R.on || R.waiting) return;
      var inf = app.info();
      if (!inf.item || inf.item.key !== R.key) { stop(false); return; }
      if (!inf.playing) return;
      var au = app.audio, t = au.currentTime * 1000, end = R.endMs;
      if (au.duration && isFinite(au.duration)) end = Math.min(end, au.duration * 1000 - 400);
      if (t < end - 40) return;
      if (R.times && R.count >= R.times) {
        app.pause(); R.on = false; clearInterval(iv);
        try { au.currentTime = R.startMs / 1000; } catch (e) {}
        toast("تمّ التكرار " + ard(R.times) + " مرات، بارك الله في حفظك");
        vibrate(120); paint(); return;
      }
      R.count++;
      try { au.currentTime = R.startMs / 1000; } catch (e) {}
      if (R.gap) {
        R.waiting = true; app.pause();
        R.gapT = setTimeout(function () { R.waiting = false; if (R.on) app.resume(); }, R.gap * 1000);
      }
      paint();
    }
    function label() {
      return "الآية " + ard(R.from) + (R.to > R.from ? "–" + ard(R.to) : "") + " · المرة " + ard(R.count) + (R.times ? " من " + ard(R.times) : "");
    }
    function paint() {
      if (form) {
        $("[data-stop]", form).hidden = !R.on;
        $('button[type="submit"]', form).textContent = R.on ? "ابدأ من جديد" : "ابدأ التكرار";
        $(".mz-status", form).textContent = R.on ? "يكرّر الآن: " + label() : "";
      }
      if (sheetBtn) {
        sheetBtn.hidden = !app.info().n;
        sheetBtn.querySelector("span").textContent = R.on ? "التكرار: " + ard(R.count) + (R.times ? "/" + ard(R.times) : "") : "تكرار للحفظ";
        sheetBtn.classList.toggle("on", R.on);
      }
    }
    function mountSheet() {
      var ref = $("#shStageBtn") || $("#shTextBtn");
      if (!ref || $("#shMemoBtn")) return;
      /* Dec 26 (his screenshot): in the player's tools grid, styled like the other tools (icon over a full label). */
      /* its own mark (a loop with «١»), so it doesn't look like the whole-surah repeat next to it */
      var memoIc = IC.repeat.replace('<path d="M21 13v1a4 4 0 0 1-4 4H3"/>', '<path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>');
      sheetBtn = html("button", ($(".sk-actions") ? "sk-pill" : "chip") + " sh-memo", memoIc + ' <span class="sk-pill-t">تكرار للحفظ</span>');
      sheetBtn.type = "button"; sheetBtn.id = "shMemoBtn"; sheetBtn.hidden = true;
      ref.parentNode.insertBefore(sheetBtn, ref.nextSibling);
      sheetBtn.onclick = function () { open(app.info().n); };
      paint();
    }
    app.onChange(paint);
    document.addEventListener("sakina:sheetopen", paint);
    return { open: open, mountSheet: mountSheet, stop: stop };
  })();
  tools.memorize = Memo.open;

  /* =========================================================
     4. KHATMA PLAN + DAILY WIRD (same maths as mushaf.js)
     ========================================================= */
  var Khatma = (function () {
    var card = null, setupDays = 30, setupFrom = 1;
    function state() {
      var k = store.get("khatma", null);
      if (!k || !(k.start >= 1) || !(k.days >= 1) || !k.from) return null;
      var p = String(k.from).split("-").map(Number), d0 = Date.UTC(p[0], p[1] - 1, p[2]);
      var n = new Date(), d1 = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
      var rawDay = Math.floor((d1 - d0) / 864e5), day = Math.max(0, Math.min(k.days - 1, rawDay));
      var done = +k.done || k.start - 1, first = Math.ceil((605 - k.start) / k.days), today = todayKey();
      /* The day's share (row 124). At the first look of each day the pages still to read are shared over the days left, so missed days
         spread out instead of piling up, and reading ahead makes the next days lighter. k.on and k.at keep the day and where it
         began; plans made before this (without them) go on from where they are. The same rule is in mushaf.js (wirdState). */
      if (k.on !== today) { k.at = k.on ? done : Math.min(done, Math.min(604, k.start - 1 + first * day)); k.on = today; delete k.back; store.set("khatma", k); }
      var left = Math.max(1, k.days - rawDay), per = Math.ceil((604 - k.at) / left), target = Math.min(604, k.at + per);
      return { k: k, per: per, first: first, day: day, rawDay: rawDay, done: done, target: target };
    }
    function range(a, b) {
      var s1 = surahAtPage(a), s2 = surahAtPage(b), n = quranNames;
      var nm = function (s) { return n ? n[s - 1] : ard(s); };
      return "من صفحة " + ard(a) + " إلى " + ard(b) + " · " + (s1 === s2 ? "سورة " + nm(s1) : "من " + nm(s1) + " إلى " + nm(s2));
    }
    var quranNames = null;
    quran().then(function (d) { quranNames = d.names; paint(); }).catch(function () {});
    function mount() {
      var view = $("#v-quran"), entry = view && ($(".mushaf-entry", view) || $("#ayahSearch", view) || $("#qNow", view) || $("#qOpenMushaf", view));
      if (!entry || $("#khatmaCard")) return;
      card = html("section", "st-card kh");
      card.id = "khatmaCard"; card.setAttribute("aria-label", "خطة الختمة والورد اليومي");
      entry.parentNode.insertBefore(card, entry.nextSibling);
      card.addEventListener("click", onClick);
      paint();
    }
    function paint() {
      if (!card) return;
      var w = state();
      if (!w) {
        var last = +store.get("mushafPage", 1) || 1;
        if (!card.classList.contains("setup")) {
          card.innerHTML = '<div class="kh-intro"><div><b>ورد يومي وخطة ختمة</b><small>اختر مدة الختمة، ونقسّم لك المصحف وردًا لكل يوم.</small></div><button type="button" class="chip primary" data-k="setup">ابدأ خطة</button></div>';
          return;
        }
        var days = [7, 10, 15, 30, 60];
        card.innerHTML = '<b class="kh-h">في كم يومًا تريد أن تختم؟</b>' +
          '<div class="chips" role="group" aria-label="مدة الختمة">' + days.map(function (d) { return '<button type="button" class="chip" data-days="' + d + '" aria-pressed="' + (d === setupDays) + '">' + ard(d) + ' يومًا</button>'; }).join("") + '</div>' +
          '<p class="kh-calc dim">نحو ' + ard(Math.ceil((605 - setupFrom) / setupDays)) + ' صفحة كل يوم.</p>' +
          (last > 1 ? '<div class="chips" role="group" aria-label="بداية الختمة"><button type="button" class="chip" data-from="1" aria-pressed="' + (setupFrom === 1) + '">من أول المصحف</button><button type="button" class="chip" data-from="' + last + '" aria-pressed="' + (setupFrom === last) + '">من صفحة ' + ard(last) + ' حيث وقفت</button></div>' : '') +
          '<div class="kh-acts"><button type="button" class="chip primary" data-k="begin">ابدأ الختمة</button><button type="button" class="link-btn" data-k="cancelsetup">إلغاء</button></div>';
        return;
      }
      card.classList.remove("setup");
      var k = w.k, total = 605 - k.start, readPages = Math.max(0, w.done - (k.start - 1));
      var pct = Math.round(Math.min(1, readPages / total) * 100);
      var head = '<div class="kh-top"><b>ختمة في ' + ard(k.days) + ' يومًا</b><span class="dim">اليوم ' + ard(Math.min(k.days, w.rawDay + 1)) + ' من ' + ard(k.days) + '</span></div>' +
        '<div class="pbar kh-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="تقدّم الختمة"><i style="width:' + pct + '%"></i></div>';
      if (w.done >= 604) {
        card.innerHTML = head + '<p class="kh-done">أتممتَ الختمة، تقبّل الله منك.</p><div class="kh-acts"><button type="button" class="chip primary" data-k="again">ابدأ ختمة جديدة</button></div>';
        return;
      }
      var from = w.done + 1, to = Math.max(from, w.target), msg, cls = "";
      if (w.done >= w.target) { msg = "أتممتَ ورد اليوم، تقبّل الله. ورد الغد: " + range(from, Math.min(604, w.target + w.per)) + "."; cls = "ok"; to = Math.min(604, from + w.per - 1); }
      else {
        msg = "ورد اليوم: " + range(from, to) + ".";
        if (w.per > w.first) msg += " وزّعنا ما فات على الأيام الباقية، فالورد الآن " + ard(w.per) + " صفحة.";
        if (w.rawDay >= k.days) { msg = "انتهت مدة الخطة، وبقي " + ard(604 - w.done) + " صفحة: " + range(from, 604) + "."; cls = "late"; }
      }
      card.innerHTML = head + '<p class="kh-msg ' + cls + '">' + msg + '</p>' +
        '<div class="kh-acts"><button type="button" class="chip primary" data-k="read" data-p="' + from + '">اقرأ ورد اليوم</button>' +
        (w.done < w.target ? '<button type="button" class="chip" data-k="mark">أتممت ورد اليوم</button>' : k.back >= 0 ? '<button type="button" class="link-btn" data-k="unmark">تراجع عن الإتمام</button>' : '') +
        '<button type="button" class="link-btn" data-k="reset">إلغاء الخطة</button></div>';
    }
    function onClick(e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.days) { setupDays = +b.dataset.days; paint(); return; }
      if (b.dataset.from) { setupFrom = +b.dataset.from; paint(); return; }
      var k = b.dataset.k, w = state();
      if (k === "setup" || k === "again") { if (k === "again") store.set("khatma", null); setupFrom = 1; card.classList.add("setup"); paint(); return; }
      if (k === "cancelsetup") { card.classList.remove("setup"); paint(); return; }
      if (k === "begin") {
        store.set("khatma", { start: setupFrom, days: setupDays, from: todayKey(), done: setupFrom - 1 });
        card.classList.remove("setup"); paint();
        toast("بدأت الختمة، وردك اليوم جاهز");
        track("khatma_start", { days: setupDays, start: setupFrom });
        return;
      }
      if (k === "read") { if (window.sakinaPlace && sakinaPlace.page) sakinaPlace.page(+b.dataset.p, true); else Mushaf.openAt("page=" + b.dataset.p); return; }
      if (k === "unmark" && w && w.k.back >= 0) { w.k.done = w.k.back; delete w.k.back; store.set("khatma", w.k); paint(); return; }
      if (k === "mark" && w) { w.k.back = w.done; w.k.done = w.target; store.set("khatma", w.k); paint(); toast("تقبّل الله منك"); track("khatma_wird_done", { day: w.day + 1 }); return; }
      if (k === "reset") { if (confirmInline(b, "تأكيد الإلغاء")) { store.set("khatma", null); paint(); } }
    }
    function confirmInline(b, txt) {
      if (b.dataset.armed) return true;
      b.dataset.armed = "1"; var old = b.textContent; b.textContent = txt;
      setTimeout(function () { if (b.isConnected) { delete b.dataset.armed; b.textContent = old; } }, 3500);
      return false;
    }
    /* the main mushaf moves the plan by itself: a page counts when it follows the last one read (one skipped page allowed), once
       the reader has counted it as read. A look elsewhere changes nothing. */
    function read(first, last) {
      var w = state(); if (!w || !(first > 0)) return null;
      if (last > w.done && first <= w.done + 2 && last >= w.k.start) {
        var was = w.done; w.k.done = Math.min(604, last); delete w.k.back; store.set("khatma", w.k); w = state(); paint();
        w.finished = was < w.target && w.done >= w.target; if (w.finished) track("khatma_wird_done", { day: w.day + 1, by: "reading" });
      }
      return w;
    }
    window.sakinaKhatma = { state: state, read: read };
    window.addEventListener("storage", function (e) { if (e.key === "sakina:khatma") paint(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) paint(); });
    window.addEventListener("hashchange", function () { if (location.hash === "#quran") paint(); });
    return { mount: mount, paint: paint };
  })();

  /* =========================================================
     5a. TASBIH
     ========================================================= */
  var Tasbih = (function () {
    var m = null, S, PRESETS = ["سبحان الله", "الحمد لله", "الله أكبر", "لا إله إلا الله", "أستغفر الله", "اللهم صلِّ وسلّم على نبينا محمد", "سبحان الله وبحمده", "لا حول ولا قوة إلا بالله"];
    var SEQ = [["سبحان الله", 33], ["الحمد لله", 33], ["الله أكبر", 33], ["لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير", 1]];
    function load() {
      S = store.get("tasbih", null) || {};
      if (S.date !== todayKey()) { S.date = todayKey(); S.total = 0; S.count = 0; S.seq = null; S.undo = []; }
      if (!S.dhikr) S.dhikr = PRESETS[0];
      if (S.target == null) S.target = 33;
      if (!S.byDhikr || typeof S.byDhikr !== "object") S.byDhikr = {};
      if (S.lifetime == null) S.lifetime = S.total || 0;
      if (!Array.isArray(S.undo)) S.undo = [];
    }
    /* same day streak rule as the /tasbih/ page, which shares this record */
    function markDay() {
      var t = todayKey(), y = new Date(); y.setDate(y.getDate() - 1);
      var yk = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0");
      if (S.lastDay === t) return;
      S.streak = S.lastDay === yk ? (S.streak || 0) + 1 : 1; S.lastDay = t;
    }
    /* the /tasbih/ page's vibration switch counts here too */
    function buzz(p) { if (S.vibrate === false) return; vibrate(p); }
    function save() { store.set("tasbih", S); }
    var beadsN = 0;
    function build() {
      m = makeModal("tasbihTool", "السبحة");
      m.body.innerHTML =
        '<div class="tb-presets chips" role="group" aria-label="الذكر">' + PRESETS.map(function (p, i) { return '<button type="button" class="chip" data-p="' + i + '">' + p + '</button>'; }).join("") + '</div>' +
        '<ol class="tb-steps" aria-label="تسبيح ما بعد الصلاة" hidden>' + SEQ.map(function (x, i) { return '<li data-s="' + i + '"><i></i><span>' + (i < 3 ? x[0] : "تمام المئة") + '</span><small>' + ard(x[1]) + '</small></li>'; }).join("") + '</ol>' +
        '<button type="button" class="tb-btn" data-autofocus><svg class="tb-beads" viewBox="0 0 200 200" aria-hidden="true"></svg><span class="tb-core"><span class="tb-dhikr"></span><b class="tb-n">٠</b><small class="tb-goal"></small></span></button>' +
        '<p class="tb-hint dim">اضغط في أي مكان على الدائرة مع كل ذكر</p>' +
        '<div class="tb-row"><div class="chips" role="group" aria-label="العدد المستهدف"><button type="button" class="chip" data-t="33">٣٣</button><button type="button" class="chip" data-t="100">١٠٠</button><button type="button" class="chip" data-t="0">بلا حد</button></div><button type="button" class="link-btn" data-reset>تصفير</button></div>' +
        '<button type="button" class="tb-seq" data-seq><span class="tb-seq-ic" aria-hidden="true">' + IC.beads + '</span><span><b>تسبيح ما بعد الصلاة</b><small>٣٣ تسبيحة، ثم ٣٣ تحميدة، ثم ٣٣ تكبيرة، وتمام المئة. ينتقل وحده.</small></span></button>' +
        '<p class="tb-total dim" aria-live="polite"></p>';
      var btn = $(".tb-btn", m.body);
      btn.addEventListener("click", tap);
      m.body.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b || b === btn) return;
        load();
        if (b.dataset.p) { if (S.seq != null || S.dhikr !== PRESETS[+b.dataset.p]) { S.dhikr = PRESETS[+b.dataset.p]; S.count = 0; S.seq = null; } }
        else if (b.dataset.t != null) { S.target = +b.dataset.t; S.seq = null; if (S.target && S.count >= S.target) S.count = 0; }
        else if (b.hasAttribute("data-reset")) { S.count = 0; if (S.seq) S.seq = 0; }
        else if (b.hasAttribute("data-seq")) { S.seq = 0; S.count = 0; }
        else return;
        save(); paint();
      });
    }
    /* One bead per count, up to 100; "no limit" cycles a 33-bead string. */
    function beads(n) {
      if (n === beadsN) return;
      beadsN = n;
      var r = n > 40 ? 2.6 : 5.4, out = "";
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 - Math.PI / 2;
        out += '<circle cx="' + (100 + 88 * Math.cos(a)).toFixed(2) + '" cy="' + (100 + 88 * Math.sin(a)).toFixed(2) + '" r="' + r + '"/>';
      }
      $(".tb-beads", m.body).innerHTML = '<circle class="tb-track" cx="100" cy="100" r="88"/>' + out;
    }
    function cur() { if (S.seq != null && SEQ[S.seq]) return { d: SEQ[S.seq][0], t: SEQ[S.seq][1] }; return { d: S.dhikr, t: S.target }; }
    function flash(cls) { var b = $(".tb-btn", m.body); b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); }
    function tap() {
      /* start from what is saved now (another tab or the /tasbih/ page may have
         counted), and keep lifetime, per-dhikr, streak and undo in step with
         that page, which shares this record (Dec 29 audit) */
      load();
      var c = cur(), done = false;
      S.undo.push({ d: c.d, s: S.seq, c: S.count || 0, k: S.dhikr });
      if (S.undo.length > 60) S.undo = S.undo.slice(-60);
      S.count++; S.total = (S.total || 0) + 1;
      S.lifetime = (S.lifetime || 0) + 1; S.byDhikr[c.d] = (S.byDhikr[c.d] || 0) + 1; markDay();
      if (c.t && S.count >= c.t) {
        buzz([40, 60, 120]); done = true;
        if (S.seq != null) {
          if (S.seq < SEQ.length - 1) { S.seq++; S.count = 0; }
          else { S.seq = null; S.count = 0; toast("أتممتَ تسبيح ما بعد الصلاة، تقبّل الله"); }
        } else { toast("أتممتَ " + ard(c.t) + "، بارك الله فيك"); S.count = 0; }
      } else if (!c.t && S.count % 33 === 0) { buzz([20, 40, 20]); done = true; }
      else buzz(10);
      save(); paint(true);
      if (done) flash("tb-done");
    }
    function paint(fromTap) {
      if (!m) return;
      var c = cur(), b = m.body, n = c.t && c.t <= 100 ? c.t : 33;
      if (c.t === 1) n = 1;
      beads(n === 1 ? 33 : n);
      var lit = c.t === 1 ? (S.count ? 33 : 0) : (c.t ? S.count : S.count % 33);
      var cs = b.querySelectorAll(".tb-beads circle:not(.tb-track)");
      for (var i = 0; i < cs.length; i++) { cs[i].classList.toggle("on", i < lit); cs[i].classList.toggle("now", i === lit - 1); }
      $(".tb-dhikr", b).textContent = c.d;
      $(".tb-dhikr", b).classList.toggle("long", c.d.length > 30);
      $(".tb-n", b).textContent = ard(S.count);
      $(".tb-goal", b).textContent = c.t ? "من " + ard(c.t) : "بلا حد";
      $(".tb-btn", b).setAttribute("aria-label", c.d + "، العدد " + S.count + (c.t ? " من " + c.t : ""));
      b.querySelectorAll("[data-p]").forEach(function (x) { x.setAttribute("aria-pressed", String(S.seq == null && PRESETS[+x.dataset.p] === S.dhikr)); });
      b.querySelectorAll("[data-t]").forEach(function (x) { x.setAttribute("aria-pressed", String(S.seq == null && +x.dataset.t === S.target)); });
      $("[data-seq]", b).setAttribute("aria-pressed", String(S.seq != null));
      var steps = $(".tb-steps", b); steps.hidden = S.seq == null;
      steps.querySelectorAll("li").forEach(function (li) { var k = +li.dataset.s; li.className = S.seq == null ? "" : k < S.seq ? "done" : k === S.seq ? "cur" : ""; });
      $(".tb-total", b).textContent = "مجموع أذكارك في السبحة اليوم: " + ard(S.total || 0);
      if (fromTap) { var nn = $(".tb-n", b); nn.classList.remove("pop"); void nn.offsetWidth; nn.classList.add("pop"); }
    }
    function open() { load(); if (!m) build(); paint(); m.open(); track("tasbih_open"); }
    function mount() {
      var view = $("#v-adhkar"); if (!view || $("#tasbihCard")) return;
      var c = html("button", "st-card st-launch");
      c.type = "button"; c.id = "tasbihCard";
      c.innerHTML = '<span class="st-launch-ic">' + IC.beads + '</span><span class="st-launch-copy"><b>السبحة</b><small>عدّاد للتسبيح والاستغفار مع تسبيح ما بعد الصلاة</small></span><span class="st-launch-go" aria-hidden="true">‹</span>';
      c.onclick = open;
      var sc = $("#seasonCard");  /* the season card (season.js) stays on top */
      view.insertBefore(c, sc && sc.parentNode === view ? sc.nextSibling : view.firstChild);
    }
    return { mount: mount, open: open };
  })();

  /* =========================================================
     5b. QIBLA
     ========================================================= */
  var Qibla = (function () {
    var card, KAABA = [21.4225, 39.8262], bearing = null, heading = null, listening = false, aligned = false;
    var rad = function (d) { return d * Math.PI / 180; }, deg = function (r) { return r * 180 / Math.PI; };
    function calc(lat, lng) {
      var f1 = rad(lat), f2 = rad(KAABA[0]), dl = rad(KAABA[1] - lng);
      var b = (deg(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl))) + 360) % 360;
      var h = Math.sin((f2 - f1) / 2) * Math.sin((f2 - f1) / 2) + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) * Math.sin(dl / 2);
      return { b: b, km: Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))) };
    }
    var DIRS = ["الشمال", "الشمال الشرقي", "الشرق", "الجنوب الشرقي", "الجنوب", "الجنوب الغربي", "الغرب", "الشمال الغربي"];
    function coord() {
      var ok = function (v) { return v && isFinite(v.lat) && isFinite(v.lng) && Math.abs(+v.lat) <= 90 && Math.abs(+v.lng) <= 180; };
      var c = store.get("prayerCoord", null);
      /* Placeholder meta coordinates an older build stored from
         timingsByCity (8.8888888/7.7777777): never a real city point here. */
      if (c && Math.abs(+c.lat - 8.8888888) < 0.0001 && Math.abs(+c.lng - 7.7777777) < 0.0001) {
        if (store.del) store.del("prayerCoord");
        c = null;
      }
      if (ok(c)) return { lat: +c.lat, lng: +c.lng, name: c.name || "" };
      var g = store.get("geo", null);
      if (ok(g)) return { lat: +g.lat, lng: +g.lng, name: "موقعك الحالي" };
      return null;
    }
    function mount() {
      var view = $("#v-prayer"), times = view && $("#pTimes", view);
      if (!times || $("#qiblaCard")) return;
      card = html("section", "st-card qb");
      card.id = "qiblaCard"; card.setAttribute("aria-labelledby", "qiblaH");
      card.innerHTML = '<h3 id="qiblaH">اتجاه القبلة</h3><div class="qb-body">' +
        '<div class="qb-dial" aria-hidden="true"><svg viewBox="0 0 200 200"><g class="qb-rose"><circle cx="100" cy="100" r="92" class="qb-ring" pathLength="1"/>' +
        [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { return '<line x1="100" y1="12" x2="100" y2="' + (a % 90 ? 20 : 26) + '" transform="rotate(' + a + ' 100 100)"/>'; }).join("") +
        /* design review finding 31: the letters sit inside the ticks, clear of them, and above the needle with a halo */
        '</g><g class="qb-needle"><path d="M100 30 L108 100 L100 92 L92 100 Z"/><rect x="92" y="18" width="16" height="16" rx="2"/></g><circle cx="100" cy="100" r="5" class="qb-hub"/>' +
        '<g class="qb-rose qb-letters"><text x="100" y="58" text-anchor="middle">ش</text><text x="100" y="152" text-anchor="middle">ج</text><text x="150" y="105" text-anchor="middle">ق</text><text x="50" y="105" text-anchor="middle">غ</text></g></svg></div>' +
        '<div class="qb-info"><p class="qb-main"></p><p class="qb-sub dim"></p><div class="qb-acts"><button type="button" class="chip primary" data-compass>تشغيل البوصلة</button><button type="button" class="chip" data-geo>استخدم موقعي</button></div><p class="qb-note dim" aria-live="polite"></p></div></div>';
      var ps = $("#pStrip"); times.parentNode.insertBefore(card, (ps || times).nextSibling);
      $("[data-compass]", card).onclick = compass;
      $("[data-geo]", card).onclick = locate;
      paint();
      new MutationObserver(function () { paint(); }).observe(times, { childList: true });
      try { if (sessionStorage.getItem("sakina:goQibla")) { sessionStorage.removeItem("sakina:goQibla"); setTimeout(function () { card.scrollIntoView({ block: "center" }); }, 120); } } catch (e) {}
    }
    function paint() {
      if (!card) return;
      var c = coord();
      if (!c) { bearing = null; $(".qb-main", card).textContent = "اختر مدينتك في مواقيت الصلاة أو استخدم موقعك لنحدّد اتجاه القبلة."; $(".qb-sub", card).textContent = ""; rotate(); return; }
      var r = calc(c.lat, c.lng); bearing = r.b;
      $(".qb-main", card).innerHTML = "القبلة على <b>" + ard(Math.round(r.b)) + "°</b> من الشمال، نحو " + DIRS[Math.round(r.b / 45) % 8] + ".";
      $(".qb-sub", card).textContent = (c.name ? c.name + "، " : "") + "المسافة إلى مكة نحو " + ard(r.km) + " كم";
      rotate();
    }
    function rotate() {
      if (!card) return;
      var rose = $(".qb-rose", card), needle = $(".qb-needle", card), h = heading == null ? 0 : heading;
      card.querySelectorAll(".qb-rose").forEach(function (g) { g.setAttribute("transform", "rotate(" + (-h) + " 100 100)"); });
      needle.setAttribute("transform", "rotate(" + ((bearing == null ? 0 : bearing) - h) + " 100 100)");
      needle.style.opacity = bearing == null ? ".25" : "1";
      if (heading != null && bearing != null) {
        var diff = Math.abs(((bearing - heading + 540) % 360) - 180);
        var ok = diff <= 4;
        card.classList.toggle("aligned", ok);
        if (ok && !aligned) vibrate(60);
        aligned = ok;
        /* turn guidance: which way and how far, in plain words */
        var turn = ((bearing - heading + 540) % 360) - 180;
        $(".qb-note", card).innerHTML = ok ? "<b>أنت الآن باتجاه القبلة.</b>" :
          "<b>لف " + (turn > 0 ? "يمين" : "شمال") + " " + ard(Math.round(Math.abs(turn))) + "°</b> وأنت ماسك الهاتف مستويًا.";
        card.setAttribute("data-turn", ok ? "ok" : (turn > 0 ? "right" : "left"));
      }
    }
    function onOrient(e) {
      var h = null;
      if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;
      else if (e.absolute && typeof e.alpha === "number") h = 360 - e.alpha;
      if (h == null || !isFinite(h)) return;
      var ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      var raw = (h + ang + 360) % 360;
      /* Circular EMA, same as the prayer page: raw compass events jitter,
         so ease toward each reading instead of snapping to it. */
      if (heading == null) heading = raw;
      else { var d = ((raw - heading + 540) % 360) - 180; heading = (heading + d * 0.18 + 360) % 360; }
      rotate();
    }
    function compass() {
      var note = $(".qb-note", card);
      if (listening) {
        listening = false; heading = null; card.classList.remove("live", "aligned");
        window.removeEventListener("deviceorientationabsolute", onOrient); window.removeEventListener("deviceorientation", onOrient);
        $("[data-compass]", card).textContent = "تشغيل البوصلة"; note.textContent = ""; rotate(); return;
      }
      var begin = function () {
        listening = true; card.classList.add("live");
        $("[data-compass]", card).textContent = "إيقاف البوصلة";
        if ("ondeviceorientationabsolute" in window) window.addEventListener("deviceorientationabsolute", onOrient);
        else window.addEventListener("deviceorientation", onOrient);
        note.textContent = "حرّك الهاتف على شكل ٨ إن بدا الاتجاه غير دقيق.";
        setTimeout(function () { if (listening && heading == null) note.textContent = "لا تتوفر بوصلة في هذا الجهاز. وجّه أعلى الدائرة نحو الشمال، فيشير السهم إلى القبلة."; }, 2500);
        track("qibla_compass");
      };
      if (!window.DeviceOrientationEvent) { note.textContent = "لا تتوفر بوصلة في هذا المتصفح. وجّه أعلى الدائرة نحو الشمال، فيشير السهم إلى القبلة."; return; }
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().then(function (s) { if (s === "granted") begin(); else note.textContent = "لم يُسمح باستخدام البوصلة. يمكنك السماح بها من إعدادات المتصفح."; })
          .catch(function () { note.textContent = "تعذّر تشغيل البوصلة."; });
      } else begin();
    }
    function locate() {
      var note = $(".qb-note", card);
      if (!navigator.geolocation) { note.textContent = "تحديد الموقع غير متاح في هذا المتصفح."; return; }
      note.textContent = "جارٍ تحديد موقعك…";
      navigator.geolocation.getCurrentPosition(function (p) {
        store.set("geo", { lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4) });
        store.set("prayerCoord", { id: "geo", name: "موقعك الحالي", lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4) });
        note.textContent = ""; paint();
      }, function () { note.textContent = "لم نتمكّن من تحديد موقعك. اختر مدينتك من القائمة بالأعلى."; }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 6e5 });
    }
    window.addEventListener("hashchange", function () { if (listening && location.hash !== "#prayer") compass(); });
    return { mount: mount };
  })();

  /* =========================================================
     6. AYAH AS AN IMAGE
     ========================================================= */
  var AyahImage = (function () {
    /* The share image is drawn by verse-card.js (shared with the adhkar and
       the English site): a mushaf-like page with balanced lines, the surah in
       a cartouche, and the tafsir as an option. */
    function loadCard() {
      if (window.sakinaVerseCard) return Promise.resolve(window.sakinaVerseCard);
      return new Promise(function (res, rej) {
        var sc = document.createElement("script"); sc.src = "/verse-card.js?v=9b8c2861"; sc.async = true;
        sc.onload = function () { window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card")); }; sc.onerror = rej;
        document.head.appendChild(sc);
      });
    }
    function tafsir(s, a) {
      return fetch("https://api.alquran.cloud/v1/ayah/" + s + ":" + a + "/ar.muyassar").then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { return d && d.data && d.data.text || ""; }).catch(function () { return ""; });
    }
    function open(s, a, o) {
      o = o || {};
      try { app.loadQuranFont(); } catch (e) {}
      Promise.all([quran(), loadCard(), tafsir(s, a)]).then(function (r) {
        var d = r[0], card = r[1], text = d.ayahs[s - 1] && d.ayahs[s - 1][a - 1]; if (!text) throw new Error("no ayah");
        if (a === 1 && s !== 1 && s !== 9) text = text.replace(/^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*/, "");
        var name = surahName(d, s);
        card.open({ kind: "ayah", lang: "ar", surah: s, ayah: a, title: (o.daily ? "آية اليوم · " : "") + "سورة " + name, text: text, num: a, ref: name + " · الآية " + ard(a), quran: true,
          note: r[2] || "", noteLabel: "مع التفسير الميسر", file: (o.daily ? "sakina-ayah-of-the-day-" : "sakina-") + s + "-" + a,
          track: function (n, p) { track(n.replace(/^ayah_image/, "ayah_image"), Object.assign({ surah: s, ayah: a }, p || {})); } });
      }).catch(function () { toast("تعذّر تجهيز الصورة الآن"); });
    }
    return { open: open };
  })();
  tools.ayahImage = AyahImage.open;

  /* Dec 26: the ayah actions moved out from under the tafsir into the mushaf's own ayah bar (app-core.js);
     the word-by-word box opens in the same sheet as the tafsir. */
  /* Dec 26: while a surah plays and the mushaf is open, the recited ayah is announced so the mushaf can light it
     and turn to its page (timings from mp3quran's ayah-timings, the same as the player's text view). */
  (function recited() {
    var tm = null, key = "", lastA = 0, words = null, said = 0;
    /* row 161: the same ayah, with its words, for the small player (living.js) */
    var say = function (s, a) { if (!s && !said) return; said = s ? s + ":" + a : 0; try { document.dispatchEvent(new CustomEvent("sakina:nowayah", { detail: s ? { surah: s, ayah: a, text: words && words[a - 1] || "" } : {} })); } catch (e) {} };
    setInterval(function () {
      if (document.hidden) return;
      var i = app.info(); if (!i || !i.item || i.item.kind !== "file" || !i.n) { say(0); return; } if (!i.playing) return;
      var k = (i.item.key || "") + "|" + i.n;
      if (k !== key) { key = k; tm = null; lastA = 0; words = null; say(0);
        timingsFor(i.n).then(function (r) { if (key !== k) return; tm = r.item && r.item.key === i.item.key && r.timings || [];
          if (tm.length) return textApi().then(function (api) { return api.fetchText(i.n); }).then(function (t) { if (key === k) words = t.ayahs; }); }).catch(function () { if (key === k && !tm) tm = []; }); return; }
      if (!tm || !tm.length) return;
      var au = document.getElementById("audio"); if (!au) return;
      var ms = au.currentTime * 1000, a = 0;
      for (var j = 0; j < tm.length; j++) { if (tm[j][1] <= ms && (tm[j][2] == null || ms < tm[j][2])) { a = tm[j][0]; break; } }
      if (!a) return;
      if (said !== i.n + ":" + a && words) say(i.n, a);
      /* the mushaf is told only while it is open: it turns to the page of this ayah */
      var qr = $("#qReading"); if (!qr || qr.hidden) { lastA = 0; return; }
      if (a !== lastA) { lastA = a; try { document.dispatchEvent(new CustomEvent("sakina:recitedayah", { detail: { surah: i.n, ayah: a } })); } catch (e) {} }
    }, 700);
  })();
  /* Dec 30 (row 124): the Arabic meanings of an ayah's words, word for word from «الميسر في غريب القرآن الكريم»
     (word-meanings/, built by scripts/build_word_meanings.py). Not shown to visitors until a scholar has gone over
     them: MEANINGS_LIVE turns them on for all, and /?meanings=1 on one device for the review (0 turns it off). */
  var MEANINGS_LIVE = false, MEANINGS_V = "1", meanKept = {};
  try { var mq = /[?&]meanings=([01])/.exec(((performance.getEntriesByType("navigation")[0] || {}).name || "") + location.search); /* the address may be cleaned before this file loads */ if (mq) { if (mq[1] === "1") localStorage.setItem("sakina:meanings", "1"); else localStorage.removeItem("sakina:meanings"); } } catch (e) {}
  tools.meaningsOn = MEANINGS_LIVE || (function () { try { return localStorage.getItem("sakina:meanings") === "1"; } catch (e) { return false; } })();
  tools.meanings = function (s) {
    return meanKept[s] || (meanKept[s] = fetch("/word-meanings/" + String(s).padStart(3, "0") + ".json?v=" + MEANINGS_V)
      .then(function (r) { if (!r.ok) throw Error("meanings"); return r.json(); }).catch(function (e) { delete meanKept[s]; throw e; }));
  };
  function meaningsInto(panel, anchor, s, a, tafsir) {
    var old = $(".wmean", panel); if (old) old.remove();
    var box = html("div", "wmean", '<p class="wbw-note dim" role="status">جارٍ تحميل المعاني…</p>'); anchor.before(box);
    var btn = anchor.querySelector("button"); btn.hidden = false; btn.className = "chip wmean-en"; btn.textContent = "كلمة بكلمة بالإنجليزي"; btn.setAttribute("aria-expanded", "false");
    btn.onclick = function () { Words.toggle(panel, btn, s, a); };
    tools.meanings(s).then(function (d) {
      if (!box.isConnected) return; var list = d.ayahs[a];
      box.innerHTML = (list ? "<dl>" + list.map(function (x) { return '<div><dt lang="ar">' + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>"
        : '<p class="wmean-none">مفيش كلمات مشروحة للآية دي في «الميسر في غريب القرآن».</p><button type="button" class="chip wmean-taf">افتح التفسير</button>') +
        '<p class="wmean-src">المصدر: ' + esc(d.source) + (MEANINGS_LIVE ? "" : ". نسخة للمراجعة") + "</p>";
      var t = $(".wmean-taf", box); if (t) t.onclick = tafsir;
      track("word_meanings", { surah: s, ayah: a });
    }).catch(function () {
      if (!box.isConnected) return;
      box.innerHTML = '<p class="wbw-note">' + (navigator.onLine === false ? "المعاني محتاجة النت أول مرة." : "تعذّر تحميل المعاني.") + '</p><button type="button" class="chip">جرّب تاني</button>';
      $("button", box).onclick = function () { meaningsInto(panel, anchor, s, a, tafsir); };
    });
  }
  tools.wordsInto = function (panel, s, a, tafsir) {
    var anchor = $(".tp-words-anchor", panel);
    if (!anchor) { anchor = html("div", "tp-words-anchor"); anchor.innerHTML = '<button type="button" data-act="words" hidden></button>'; var txt = $("#tafsirText", panel); panel.insertBefore(anchor, txt ? txt : null); }
    Words.close(panel); if (tools.meaningsOn) meaningsInto(panel, anchor, s, a, tafsir); else Words.toggle(panel, anchor.querySelector("button"), s, a);
  };

  /* Word by word (Quran.com API): tap a word to hear it (audio.qurancdn.com)
     and see how it is read in Latin letters and its meaning in English.
     Quran.com has no Arabic word meanings, so the English stays labelled. */
  var Words = (function () {
    var cache = {}, audio = null;
    function close(panel) {
      var box = $(".wbw", panel); if (box) box.remove();
      var b = $('[data-act="words"]', panel); if (b) b.setAttribute("aria-expanded", "false");
    }
    function toggle(panel, btn, s, a) {
      if ($(".wbw", panel)) { close(panel); return; }
      btn.setAttribute("aria-expanded", "true");
      var box = html("div", "wbw", '<p class="wbw-note dim">جارٍ تحميل الكلمات…</p>');
      btn.parentNode.after(box);
      var key = s + ":" + a;
      (cache[key] ? Promise.resolve(cache[key]) :
        fetch("https://api.quran.com/api/v4/verses/by_key/" + key + "?words=true&word_fields=text_uthmani")
          .then(function (r) { if (!r.ok) throw Error("wbw"); return r.json(); })
          .then(function (d) { cache[key] = (d.verse && d.verse.words || []).filter(function (w) { return w.char_type_name === "word"; }); return cache[key]; }))
        .then(function (words) {
          if (!box.isConnected) return;
          box.innerHTML = '<div class="wbw-words" role="list">' + words.map(function (w, i) {
            return '<button type="button" class="wbw-w" role="listitem" data-i="' + i + '" lang="ar">' + esc(w.text_uthmani || w.text || "") + "</button>";
          }).join("") + '</div><p class="wbw-out" aria-live="polite"><span class="dim">اضغط أي كلمة تسمع نطقها وتشوف معناها.</span></p><small class="dim wbw-src">الكلمات ونطقها: Quran.com</small>';
          box.querySelector(".wbw-words").addEventListener("click", function (ev) {
            var b = ev.target.closest(".wbw-w"); if (!b) return;
            var w = words[+b.dataset.i]; if (!w) return;
            box.querySelectorAll(".wbw-w").forEach(function (x) { x.classList.toggle("on", x === b); });
            var tr = w.transliteration && w.transliteration.text, mean = w.translation && w.translation.text;
            box.querySelector(".wbw-out").innerHTML = '<b lang="ar">' + esc(w.text_uthmani || "") + "</b>" +
              (tr ? ' <span class="wbw-tr" lang="en" dir="ltr">' + esc(tr) + "</span>" : "") +
              (mean ? '<span class="wbw-mean">المعنى بالإنجليزية: <span lang="en" dir="ltr">' + esc(mean) + "</span></span>" : "");
            if (w.audio_url) {
              if (!audio) audio = new Audio();
              audio.src = "https://audio.qurancdn.com/" + w.audio_url;
              audio.play().catch(function () {});
            }
            track("word_by_word", { surah: s, ayah: a });
          });
        })
        .catch(function () { if (box.isConnected) box.innerHTML = '<p class="wbw-note dim">تعذّر تحميل الكلمات الآن. تحقق من الاتصال وجرّب تاني.</p>'; });
    }
    return { toggle: toggle, close: close };
  })();

  /* =========================================================
     Offline surahs: the listener saves a surah on purpose and it plays
     from this device with no connection. Files live in IndexedDB
     (sakina-offline-v1), apart from the silent two-item cache in
     smart-audio-cache.js, and are never evicted by it. app-core.js asks
     localSrc(url) before using the network, so a saved surah plays from
     the device online and offline alike.
     ========================================================= */
  var Offline = (function () {
    var DB = "sakina-offline-v1", ST = "files", MAX_FILE = 400 * 1024 * 1024;
    var dbp = null, urls = {}, jobs = {}, chip = null, card = null;
    /* (row 64) a surah saved before the names were unified shows the site's own name */
    var fixName = function (x) { var m = /^q:[^:]+:(\d+)$/.exec(x.key || ""), nm = m && window.sakinaSurahName && window.sakinaSurahName(+m[1]); if (nm && /^سورة /.test(x.title || "")) x.title = "سورة " + nm; return x; };
    var idx = function () { var l = store.get("offlineSaved", []); return Array.isArray(l) ? l.filter(function (x) { return x && x.url; }).map(fixName) : []; };
    var setIdx = function (l) { store.set("offlineSaved", l); };
    var isSaved = function (url) { return idx().some(function (x) { return x.url === url; }); };
    function db() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        if (!("indexedDB" in window)) return rej(new Error("no_idb"));
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore(ST, { keyPath: "url" }); };
        /* row 78: a connection the browser closed is not kept for the whole visit */
        r.onsuccess = function () { var d = r.result; d.onclose = function () { dbp = null; }; d.onversionchange = function () { d.close(); dbp = null; }; res(d); };
        r.onerror = function () { dbp = null; rej(r.error); };
      });
      return dbp;
    }
    function tx(mode, fn, again) {
      return db().then(function (d) {
        var t; try { t = d.transaction(ST, mode); } catch (e) { dbp = null; if (again) throw e; return tx(mode, fn, true); }
        return new Promise(function (res, rej) {
          var out = fn(t.objectStore(ST));
          t.oncomplete = function () { res(out && out.result); };
          t.onerror = t.onabort = function () { rej(t.error || new Error("idb")); };
        });
      });
    }
    /* Object URLs for every saved file, made once so app-core can swap the
       source synchronously inside the user's tap (iOS needs that). */
    function prime() {
      var l = idx(); if (!l.length) return;
      tx("readonly", function (s) { return s.getAll(); }).then(function (rows) {
        var have = {};
        (rows || []).forEach(function (r) { if (r && r.blob && r.blob.size) { have[r.url] = 1; if (!urls[r.url]) urls[r.url] = URL.createObjectURL(r.blob); } });
        var kept = idx().filter(function (x) { return have[x.url]; });
        if (kept.length !== idx().length) { setIdx(kept); paintAll(); }
      }).catch(function () {});
    }
    var mb = function (b) { return ard(Math.max(1, Math.round(b / 1048576))) + " م.ب"; };
    function save(it) {
      if (!it || it.kind !== "file" || !/^https:\/\//.test(it.url || "")) return;
      if (isSaved(it.url) || jobs[it.url]) return;
      if (!navigator.onLine) { toast("الحفظ يحتاج اتصالًا بالإنترنت"); return; }
      var job = jobs[it.url] = { got: 0, total: 0, ctl: "AbortController" in window ? new AbortController() : null };
      paintAll();
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      function download(url) {
        return fetch(url, { mode: "cors", credentials: "omit", cache: "no-store", signal: job.ctl ? job.ctl.signal : undefined }).then(function (r) {
          var type = r.headers.get("content-type") || "";
          if (r.status !== 200 || r.type === "opaque" || /^(text\/|application\/(json|xml))/i.test(type)) throw new Error("http");
          return r;
        });
      }
      download(it.url).catch(function (err) {
        var alt = app.alternateAudio && app.alternateAudio(it.url);
        if (!alt || err.name === "AbortError") throw err;
        return download(alt);
      }).then(function (r) {
        job.total = +r.headers.get("content-length") || 0;
        if (job.total > MAX_FILE) throw new Error("big");
        var room = navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null);
        return room.catch(function () { return null; }).then(function (e) {
          if (e && e.quota && job.total && e.quota - e.usage < job.total * 1.2) throw new Error("room");
          if (!r.body || !r.body.getReader) return r.blob();
          var rd = r.body.getReader(), parts = [];
          var pump = function () {
            return rd.read().then(function (x) {
              if (x.done) return new Blob(parts, { type: r.headers.get("content-type") || "audio/mpeg" });
              parts.push(x.value); job.got += x.value.length;
              if (job.got > MAX_FILE) { rd.cancel(); throw new Error("big"); }
              if (!job.lastPaint || Date.now() - job.lastPaint > 250) { job.lastPaint = Date.now(); paintAll(); }
              return pump();
            });
          };
          return pump();
        });
      }).then(function (blob) {
        if (!blob || blob.size < 1024 || (job.total && blob.size < job.total)) throw new Error("empty");
        if (blob.size > MAX_FILE) throw new Error("big");
        return tx("readwrite", function (s) { return s.put({ url: it.url, blob: blob }); }).then(function () {
          urls[it.url] = URL.createObjectURL(blob);
          var keep = { kind: "file", url: it.url, key: it.key || "", title: it.title || "تلاوة", sub: it.sub || "", eyebrow: it.eyebrow || "",
            rec: it.rec, moshaf: it.moshaf, n: it.n, size: blob.size, at: Date.now() };
          setIdx(idx().filter(function (x) { return x.url !== it.url; }).concat([keep]));
          if (!isSaved(it.url)) {
            URL.revokeObjectURL(urls[it.url]); delete urls[it.url];
            return tx("readwrite", function (s) { return s.delete(it.url); }).then(function () { throw new Error("index"); });
          }
          toast("حُفظت " + (it.title || "التلاوة") + "، وتعمل الآن بدون إنترنت");
          track("offline_save", { item_name: it.title || "", reciter: it.sub || "", size_mb: Math.round(blob.size / 1048576) });
        });
      }).catch(function (e) {
        var m = e && e.message;
        if (e && e.name === "AbortError") toast("أُلغي الحفظ");
        else if (m === "room" || e.name === "QuotaExceededError") toast("لا توجد مساحة كافية على الجهاز");
        else if (m === "big") toast("الملف كبير جدًا للحفظ");
        else if (!navigator.onLine) toast("انقطع الاتصال. اتصل بالإنترنت ثم اضغط على السورة لإعادة الحفظ");
        else if (m === "index" || m === "idb" || /^(SecurityError|InvalidStateError|UnknownError|DataCloneError)$/.test(e.name)) toast("تعذّر التخزين على الجهاز. تأكد من السماح للموقع بحفظ البيانات");
        else toast("لم يكتمل تنزيل السورة. اضغط عليها لإعادة المحاولة أو استمع عبر الإنترنت");
        track("offline_save_failed", { reason: m || (e && e.name) || "failed" });
      }).then(function () { delete jobs[it.url]; paintAll(); });
    }
    function remove(url, quiet) {
      if (jobs[url] && jobs[url].ctl) { jobs[url].ctl.abort(); return; }
      var entry = idx().filter(function (x) { return x.url === url; })[0];
      setIdx(idx().filter(function (x) { return x.url !== url; }));
      /* row 86 (Dec 30): the file is read before it goes, so «تراجع» can put it back for a few seconds */
      tx("readonly", function (s) { return s.get(url); }).catch(function () { return null; }).then(function (rec) {
        /* Keep the object URL alive if it is playing now; the file goes from storage. */
        if (urls[url] && app.audio.getAttribute("src") !== urls[url]) { URL.revokeObjectURL(urls[url]); delete urls[url]; }
        tx("readwrite", function (s) { return s.delete(url); }).catch(function () {});
        if (quiet) return;
        toast("حُذفت من المحفوظة", rec && rec.blob && entry ? function () {
          tx("readwrite", function (s) { return s.put({ url: url, blob: rec.blob }); }).then(function () {
            if (!urls[url]) urls[url] = URL.createObjectURL(rec.blob);
            setIdx(idx().filter(function (x) { return x.url !== url; }).concat([entry])); paintAll();
          }).catch(function () { toast("تعذّر الرجوع، احفظها تاني"); });
        } : null);
      });
      paintAll();
    }
    function cur() { var i = app.info(); return i.item && i.item.kind === "file" && i.n ? i.item : null; }
    function paintChip() {
      if (!chip) return;
      var it = cur(); chip.hidden = !it; if (!it) return;
      var j = jobs[it.url], s = isSaved(it.url), t = chip.querySelector("span");
      t.textContent = j ? (j.total ? "جارٍ الحفظ " + ard(Math.min(99, Math.floor(j.got * 100 / j.total))) + "٪" : "جارٍ الحفظ…") : s ? "محفوظة بدون نت" : "حفظ بدون نت";
      chip.classList.toggle("on", s);
      chip.setAttribute("aria-label", j ? "إلغاء الحفظ" : s ? "حذف من المحفوظة للاستماع بدون نت" : "حفظ للاستماع بدون إنترنت");
    }
    function paintCard() {
      if (!card) return;
      var l = idx(); card.hidden = !l.length && !Object.keys(jobs).length; if (card.hidden) return;
      var total = l.reduce(function (a, x) { return a + (+x.size || 0); }, 0), playing = app.info().item;
      card.innerHTML = '<div class="off-top"><b>محفوظة للاستماع بدون نت</b><small class="dim">' + ard(l.length) + (l.length === 1 ? " تلاوة" : " تلاوات") + " · " + mb(total) + '</small></div>' +
        '<div class="off-list">' + l.map(function (x, i) {
          var on = playing && playing.url === x.url;
          return '<div class="off-row' + (on ? " on" : "") + '"><button type="button" class="off-play" data-play="' + i + '"><b>' + esc(x.title) + '</b><small>' + esc(x.sub || "") + " · " + mb(x.size) + '</small></button>' +
            '<button type="button" class="off-del" data-del="' + i + '" aria-label="حذف ' + esc(x.title) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>';
        }).join("") + "</div>" +
        '<div class="off-foot"><small class="dim" id="offQuota"></small>' +
        (l.length > 1 ? '<button type="button" class="off-clear" data-clear="1">حذف الكل</button>' : "") +
        '<small class="dim">المحفوظة على هذا الجهاز فقط، وقد يحذفها المتصفح عند ضغط المساحة أو بعد غياب طويل، خاصة على آيفون إن لم يُضف الموقع للشاشة الرئيسية.</small></div>';
      /* Honest storage picture: what this origin uses vs its quota, and
         whether the browser granted persistent storage. */
      if (navigator.storage && navigator.storage.estimate) {
        navigator.storage.estimate().then(function (e) {
          var q = card.querySelector("#offQuota"); if (!q || !e) return;
          var txt = "مساحة الموقع على الجهاز: " + mb(e.usage || 0);
          if (e.quota) txt += " من نحو " + mb(e.quota) + " متاحة";
          q.textContent = txt;
          if (navigator.storage.persisted) navigator.storage.persisted().then(function (p) {
            if (p && q.isConnected) q.textContent += " · التخزين محمي من الحذف التلقائي";
          }).catch(function () {});
        }).catch(function () {});
      }
    }
    function paintAll() { paintChip(); paintCard(); try { document.dispatchEvent(new CustomEvent("sakina:offlinechange")); } catch (e) {} }
    function mount() {
      var ref = $("#shMemoBtn") || $("#shStageBtn") || $("#shTextBtn");
      if (ref && !$("#shOfflineBtn")) {
        chip = html("button", ($(".sk-actions") ? "sk-pill" : "chip") + " sh-off", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg> <span class="sk-pill-t">حفظ بدون نت</span>');
        chip.type = "button"; chip.id = "shOfflineBtn"; chip.hidden = true;
        ref.parentNode.insertBefore(chip, ref.nextSibling);
        chip.onclick = function () { var it = cur(); if (!it) return; if (jobs[it.url] || isSaved(it.url)) remove(it.url); else save(it); };
      }
      var view = $("#v-quran"), after = view && ($("#radMore", view) || $("#khatmaCard", view) || $(".mushaf-entry", view) || $("#qOpenMushaf", view)); /* what was saved is sound, so it lives in the listening side, after the radios */
      if (after && !$("#offlineCard")) {
        card = html("section", "st-card off"); card.id = "offlineCard"; card.setAttribute("aria-label", "التلاوات المحفوظة للاستماع بدون إنترنت");
        after.parentNode.insertBefore(card, after.nextSibling);
        card.addEventListener("click", function (e) {
          var l = idx(), p = e.target.closest("[data-play]"), d = e.target.closest("[data-del]");
          if (e.target.closest("[data-clear]")) { idx().slice().forEach(function (x) { remove(x.url, true); }); toast("حُذفت كل المحفوظة"); return; }
          if (p) { var i = +p.dataset.play; app.playItems(l.map(function (x) { return Object.assign({}, x); }), i); }
          else if (d) { var x = l[+d.dataset.del]; if (x) remove(x.url); }
        });
      }
      paintAll(); prime();
    }
    app.onChange(paintAll);
    document.addEventListener("sakina:sheetopen", paintChip);
    return {
      mount: mount, save: save, remove: remove, isSaved: isSaved,
      /* A save in progress: { got, total } in bytes, or null. */
      job: function (url) { var j = jobs[url]; return j ? { got: j.got, total: j.total } : null; },
      /* Sync: the saved copy's object URL, or "" to use the network. */
      localSrc: function (url) { return (url && urls[url] && isSaved(url)) ? urls[url] : ""; },
      drop: function (url) { if (urls[url]) { try { URL.revokeObjectURL(urls[url]); } catch (e) {} delete urls[url]; } }
    };
  })();
  tools.offlineSrc = Offline.localSrc;
  tools.offlineDrop = Offline.drop;
  tools.offlineSave = Offline.save;
  tools.offlineRemove = Offline.remove;
  tools.offlineSaved = Offline.isSaved;
  tools.offlineJob = Offline.job;

  /* ---------- mount ---------- */
  /* =========================================================
     Home search in place (row 115, Dec 29 his note: the home search sent him to «اقرأ واستمع» to search again)
     The card on home opens into a field with the results right under it: places by reference, surahs, reciters,
     stations, Sakina's pages and ayat; each result opens straight away.
     ========================================================= */
  var HomeSearch = (function () {
    var card, panel, input, res, timer = 0, data = null, q0 = "";
    function open() {
      card = $("#hubSearch"); if (!card) return false;
      if (!panel) build();
      card.hidden = true; panel.hidden = false;
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      /* the field moves to the top of the screen, under the header, so the results have the room under it */
      var hd = document.querySelector(".site-header, header"), off = hd ? hd.getBoundingClientRect().height + 8 : 72;
      var y = panel.getBoundingClientRect().top + window.scrollY - off;
      window.scrollTo({ top: Math.max(0, y), behavior: document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      Search.loadSite(); quran().then(function (d) { data = d; if (input.value.trim()) paint(); }).catch(function () {});
      track("hub_search_open");
      return true;
    }
    function close() { if (!panel) return; panel.hidden = true; card.hidden = false; input.value = ""; res.innerHTML = ""; try { card.focus({ preventScroll: true }); } catch (e) {} }
    function build() {
      panel = html("section", "hs-panel"); panel.setAttribute("role", "search"); panel.setAttribute("aria-label", "ابحث في سكينة");
      panel.innerHTML = '<div class="search hs-field">' + IC.search + '<input id="hubQ" type="search" placeholder="سورة، قارئ، آية، إذاعة، ذكر… أو ٢:٢٥٥" autocomplete="off" enterkeyhint="search" aria-label="ابحث عن سورة أو قارئ أو آية أو إذاعة أو ذكر">'
        + '<button type="button" class="hs-x" aria-label="إغلاق البحث"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
        + '<div class="hs-res" aria-live="polite"></div>';
      card.insertAdjacentElement("afterend", panel);
      input = $("#hubQ", panel); res = $(".hs-res", panel);
      input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(paint, 160); });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { close(); return; }
        if (e.key === "Enter") { var f = res.querySelector("a,button"); if (f) f.click(); }
      });
      $(".hs-x", panel).onclick = close;
      res.addEventListener("click", function (e) { pick(e, input.value.trim(), "home"); });
    }
    /* Jan 2 (the TV helper): the same results and the same taps also work inside the TV's screen (mountInto) */
    function pick(e, qv, area, done) {
        var b = e.target.closest("[data-h]"); if (!b) return;
        var k = b.dataset.h; track("search_result_click", { area: area, kind: k });
        if (done) done(k);
        if (k === "page" || k === "ref" || k === "read" || k === "ayah") return; /* plain links; /mushaf/ links open the overlay */
        e.preventDefault();
        if (k === "listen") app.playSurah(+b.dataset.s);
        else if (k === "group") { var g = Search.groups[Search.normName(qv)]; if (g) Search.playGroup(g); }
        else if (k === "ayahListen") listenAyah(+b.dataset.s, +b.dataset.a);
        else if (k === "rec" && app.openReciter) app.openReciter(+b.dataset.id);
        else if (k === "st") { var st = document.querySelector('#stations .st[data-st="' + b.dataset.st + '"]'); if (st) st.click(); }
        else if (k === "allAyat") { var qq = qv; location.hash = "#quran";
          var tries = 0; (function fill() { var i = $("#ayahQ"); if (i && $("#v-quran") && !$("#v-quran").hidden) { i.value = qq; i.dispatchEvent(new Event("input", { bubbles: true })); return; } if (++tries < 40) setTimeout(fill, 100); })(); }
    }
    function group(h, rows) { return rows ? '<div class="group-h">' + h + "</div>" + rows : ""; }
    function paint() {
      var q = input.value.trim(), key = q + (data ? "|d" : ""); if (key === q0 && res.innerHTML) return; q0 = key;
      if (!q) { res.innerHTML = ""; return; }
      res.innerHTML = results(q, "home");
    }
    function results(q, area) {
      var nn = Search.normName, nq = nn(q), names = (app.suwar && app.suwar()) || {}, o = "";
      var ref = parseRef(q, Search.alias, data);
      if (ref) o += group("انتقل إلى", '<a class="hs-row hs-ref" data-h="ref" href="/mushaf/?' + esc(ref.q) + '"><b>' + esc(ref.label) + '</b><small>افتحها في المصحف</small></a>');
      /* surahs by name, number or the names people use */
      var num = +q.replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }), out = [];
      var grp = Search.groups[nq];
      if (grp) { o = group("مجموعة", '<div class="hs-row hs-surah hs-group"><a href="' + Search.groupHref(grp) + '" data-h="read"><b>' + esc(grp.label) + '</b></a>'
        + '<button type="button" class="chip" data-h="group">' + (grp.surahs ? "استمع للكل" : "استمع") + '</button></div>') + o; if (grp.surahs) out = grp.surahs.slice(0, 4); }
      var al = Search.alias[nq]; if (al && out.indexOf(al) < 0) out.push(al);
      for (var i = 1; i <= 114 && out.length < 4; i++) { var nm = names[i]; if (!nm || out.indexOf(i) >= 0) continue;
        var n2 = nn(nm); if ((num && num === i && !ref) || (nq.length > 1 && (n2.indexOf(nq) === 0 || n2.replace(/^ال/, "").indexOf(nq.replace(/^ال/, "")) === 0))) out.push(i); }
      o += group("السور", out.map(function (n) {
        return '<div class="hs-row hs-surah"><a href="/mushaf/?surah=' + n + '" data-h="read" data-s="' + n + '"><span class="qs-num">' + ard(n) + '</span><b>سورة ' + esc(names[n]) + '</b></a>'
          + '<button type="button" class="chip" data-h="listen" data-s="' + n + '">استمع</button></div>';
      }).join(""));
      /* reciters (the app's own list, as in «اقرأ واستمع») */
      var recs = (app.reciters && app.reciters()) || [], rq = nq.replace(/^ال/, "");
      if (rq.length > 1) {
        var rr = recs.filter(function (r) { var rn = nn(r.name); if (r.aliases && r.aliases.toLowerCase().includes(nq.toLowerCase())) return true; return rn.split(" ").some(function (w) { return w.replace(/^ال/, "").indexOf(rq) === 0; }) || rn.indexOf(nq) === 0; }).slice(0, 5);
        o += group("القرّاء", rr.map(function (r) { return '<a class="hs-row" href="#quran" data-h="rec" data-id="' + r.id + '"><b>' + esc(r.name) + '</b><small>افتح القارئ</small></a>'; }).join(""));
        /* CX audit Dec 31 (09): when the full reciters list could not load, the reciters with their own page still show */
        if (!recs.length) o += group("القرّاء", Search.reciterPages(nq.replace(/(^| )ال/g, "$1")).map(function (e) { return '<a class="hs-row" data-h="page" href="' + esc(e.u) + '"><b>' + esc(e.t) + '</b><small>صفحة القارئ</small></a>'; }).join(""));
      }
      /* stations */
      var sts = (window.SAKINA && SAKINA.STATIONS) || [];
      if (nq.length > 1) {
        var ss = sts.filter(function (x) { var t = nn((x.name || "") + " " + (x.full || "") + " " + (x.tag || "")); return t.split(" ").some(function (w) { return w.replace(/^ال/, "").indexOf(rq) === 0; }); }).slice(0, 3);
        o += group("الإذاعات", ss.map(function (x) { return '<a class="hs-row" href="#radio" data-h="st" data-st="' + esc(x.id) + '"><b>' + esc(x.full || x.name) + '</b><small>استمع مباشرًا</small></a>'; }).join(""));
      }
      /* Sakina's pages (adhkar, prayer times, tools) */
      var pg = Search.pages(nq.replace(/(^| )ال/g, "$1"));
      o += group("في سكينة", pg.map(function (e) { return '<a class="hs-row" data-h="page" href="' + esc(e.u) + '"><b>' + esc(e.t) + '</b><small>' + esc(e.k) + '</small></a>'; }).join(""));
      /* ayat */
      var ay = "";
      if (data && queryRe(q, false)) {
        buildIndex(data);
        var hits = runSearch(q);
        ay = hits.slice(0, 4).map(function (h) { var r = h.row;
          return '<div class="hs-row hs-ayah"><a href="/mushaf/?surah=' + r.s + '&ayah=' + r.a + '" data-h="ayah" data-s="' + r.s + '" data-a="' + r.a + '"><p class="qs-text">' + highlight(r.txt, h.spans) + '</p><small>سورة ' + esc(names[r.s] || "") + ' · الآية ' + ard(r.a) + '</small></a>'
            + '<button type="button" class="chip" data-h="ayahListen" data-s="' + r.s + '" data-a="' + r.a + '">استمع</button></div>'; }).join("")
          + (hits.length > 4 ? '<button type="button" class="more hs-all" data-h="allAyat">كل الآيات (' + ard(hits.length) + ')</button>' : "");
      }
      /* CX audit Dec 31 (10): the heading says these are words found in the Quran's ayat, so a search for «أحاديث» does not read as hadith */
      o += group("في آيات القرآن", ay);
      /* Dec 30 (his iPhone, a reciter not on the site yet): words that read like a name get the reciters list, a number the 2:255 hint */
      var looksName = !/[0-9٠-٩:]/.test(q) && q.replace(/\s+/g, "").length > 2;
      var html0 = o || '<p class="hs-none">مفيش نتايج لـ«' + esc(q) + '».' + (looksName
        ? ' لو بتدوّر على قارئ:</p><a class="hs-row hs-ref" data-h="page" href="/reciters/?q=' + encodeURIComponent(q.slice(0, 60)) + '"><b>دوّر على «' + esc(q) + '» في كل القرّاء</b><small>قائمة القرّاء</small></a>'
        : ' جرّب كلمة أقصر، أو رقم سورة وآية زي ٢:٢٥٥.</p>');
      track("search_quality", { area: area, query_length: q.length, has_results: !!o });
      return html0;
    }
    function mountInto(inp, out, done) {
      Search.loadSite(); quran().then(function (d) { data = d; if (inp.value.trim()) out.innerHTML = results(inp.value.trim(), "tv"); }).catch(function () {});
      var t = 0;
      inp.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { var q = inp.value.trim(); out.innerHTML = q ? results(q, "tv") : ""; if (done && done.painted) done.painted(q); }, 160); });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var f = out.querySelector("a,button"); if (f) f.click(); } });
      out.addEventListener("click", function (e) { pick(e, inp.value.trim(), "tv", done); });
      return { paint: function () { var q = inp.value.trim(); out.innerHTML = q ? results(q, "tv") : ""; } };
    }
    return { open: open, mountInto: mountInto };
  })();
  tools.homeSearch = HomeSearch.open;
  tools.searchInto = HomeSearch.mountInto;

  function mountAll() { Search.mount(); Khatma.mount(); Memo.mountSheet(); Offline.mount(); Tasbih.mount(); Qibla.mount(); }
  /* home shortcut «القبلة»: open the prayer tab and bring the qibla card into view */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('[data-goto="qibla"]'); if (!a) return;
    var c = document.getElementById("qiblaCard");
    if (c) setTimeout(function () { c.scrollIntoView({ block: "center" }); }, 250);
    else try { sessionStorage.setItem("sakina:goQibla", "1"); } catch (err) {}
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountAll); else mountAll();
})();
