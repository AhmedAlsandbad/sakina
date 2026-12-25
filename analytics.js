/* Google Analytics 4 for Sakina. Non-critical: the app must keep working if this file is blocked. */
(function () {
  var GA_ID = "G-5VX3Y4M3FV";
  window.sakinaTrack = function (name, params) { try { if (window.gtag) window.gtag("event", name, params || {}); } catch (e) {} };

  /* Error telemetry: at most 3 js_error events per page load. Only errors from this site's own
     scripts are sent (extensions and cross-origin "Script error." are ignored). */
  var errorsSent = 0, seenErrors = {};
  function baseName(src) { try { return new URL(src, location.href).pathname.split("/").pop() || "/"; } catch (e) { return ""; } }
  function ownSource(src) {
    if (!src) return false;
    try { return new URL(src, location.href).origin === location.origin; } catch (e) { return false; }
  }
  window.sakinaReportError = function (type, message, source, line) {
    try {
      var msg = String(message || "").replace(/\s+/g, " ").slice(0, 150);
      var key = type + "|" + msg + "|" + source + "|" + line;
      if (errorsSent >= 3 || seenErrors[key]) return;
      seenErrors[key] = 1; errorsSent++;
      window.sakinaTrack("js_error", { error_type: type, error_message: msg, error_source: source || "", error_line: line || 0, page_path: location.pathname, non_interaction: true });
    } catch (e) {}
  };
  window.addEventListener("error", function (e) {
    if (!e || e.target !== window && e.target && e.target.tagName) return; // resource load errors (img/audio) are not JS errors
    var src = e.filename || "";
    if (!ownSource(src) || /^Script error\.?$/i.test(e.message || "")) return;
    window.sakinaReportError("error", e.message, baseName(src), e.lineno);
  });
  window.addEventListener("unhandledrejection", function (e) {
    var r = e && e.reason, stack = r && r.stack ? String(r.stack) : "";
    if (/(chrome|moz|safari(-web)?)-extension:\/\//.test(stack)) return;
    var m = stack.match(/(https?:\/\/[^\s)]+?):(\d+):\d+/);
    if (m && !ownSource(m[1])) return;
    window.sakinaReportError("unhandledrejection", r && r.message ? r.message : String(r), m ? baseName(m[1]) : "", m ? +m[2] : 0);
  });
  /* Service worker: report a failed registration, or an install that ends redundant (e.g. a
     SHELL entry failing cache.addAll) without a newer worker taking over. */
  window.sakinaWatchSw = function (reg) {
    if (!reg || reg.__sakinaWatched) return reg; reg.__sakinaWatched = true;
    function watch(w) {
      if (!w) return;
      w.addEventListener("statechange", function () {
        if (w.state === "redundant" && !reg.installing && reg.waiting !== w && reg.active !== w) window.sakinaReportError("sw_install", "service worker install failed", "sw.js", 0);
      });
    }
    watch(reg.installing);
    reg.addEventListener("updatefound", function () { watch(reg.installing); });
    return reg;
  };
  /* ---- audio engagement events (all pages, incl. the app player) ----
     audio_play: first play per element (app player excluded: app-core sends
       play/play_started for it).
     audio_listen: how long a segment was actually listened to + how far into
       the file playback got, sent on pause (only if >=10s listened and >=30s
       since the last send for that element) and on ended (>=5s or >=90%
       complete). Seconds and completion are bucketed, never exact.
     audio_error: source HOST + MediaError code only (no path/query, which can
       carry tokens), deduped per host+code for 60s, max 5 per page load —
       the players retry, so one outage must not flood events. */
  function contentType(a) {
    var p = location.pathname;
    if (a.id === "audio") {
      try {
        var last = JSON.parse(localStorage.getItem("sakina:lastItem") || "null"), k = last && last.key || "";
        if (k.indexOf("q:") === 0) return "surah";
        if (k.indexOf("r:") === 0) return "ruqyah";
        if (k.indexOf("st:") === 0 || k.indexOf("rad:") === 0) return "radio";
        if (last && last.kind) return last.kind === "live" ? "radio" : "audio";
      } catch (e) {}
      return "audio";
    }
    p = p.replace(/^\/en(?=\/)/, ""); /* the English pages count the same as the Arabic ones; language goes in its own field */
    return p.indexOf("/radio/") === 0 ? "radio"
      : p.indexOf("/surahs/") === 0 ? "surah"
      : p.indexOf("/reciters/") === 0 ? "reciter_surah"
      : p.indexOf("/ruqyah/") === 0 ? "ruqyah"
      : "audio";
  }
  function itemLabel(a) {
    if (a.id === "audio") {
      var t = document.getElementById("shTitle");
      if (t && t.textContent.trim()) return t.textContent.trim();
      try { var last = JSON.parse(localStorage.getItem("sakina:lastItem") || "null"); if (last && last.title) return last.title; } catch (e) {}
    }
    var card = a.closest ? a.closest(".card") : null;
    var label = card && card.querySelector("b") ? card.querySelector("b").textContent.trim() : "";
    if (!label) { var h1 = document.querySelector("h1"); label = h1 ? h1.textContent.trim() : document.title; }
    return label;
  }
  var played = typeof WeakSet === "function" ? new WeakSet() : null;
  document.addEventListener("play", function (e) {
    var a = e.target;
    if (!a || a.tagName !== "AUDIO" || a.id === "audio") return;
    if (played && played.has(a)) return;
    if (played) played.add(a);
    window.sakinaTrack("audio_play", { content_type: contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar", item_name: itemLabel(a), page_path: location.pathname });
  }, true);

  var listenState = typeof WeakMap === "function" ? new WeakMap() : null;
  function bucketSeconds(sec) {
    return sec < 10 ? "0-9" : sec < 30 ? "10-29" : sec < 60 ? "30-59" : sec < 180 ? "60-179" : sec < 600 ? "180-599" : "600+";
  }
  function bucketCompletion(pct) {
    return pct == null ? "live_or_unknown" : pct < 25 ? "0-24" : pct < 50 ? "25-49" : pct < 75 ? "50-74" : pct < 90 ? "75-89" : "90-100";
  }
  function stateFor(a) {
    var st = listenState && listenState.get(a);
    if (!st) { st = { listened: 0, lastT: null, maxPos: 0, lastSent: 0, src: "" }; if (listenState) listenState.set(a, st); }
    var src = a.currentSrc || a.src || "";
    if (src !== st.src) { st.src = src; st.listened = 0; st.lastT = null; st.maxPos = 0; }
    return st;
  }
  function sendListen(a, ended) {
    if (!listenState) return;
    var st = stateFor(a);
    var d = a.duration, pct = isFinite(d) && d > 0 ? Math.min(100, Math.max(st.maxPos, a.currentTime || 0) / d * 100) : null;
    var now = Date.now();
    var worth = ended ? (st.listened >= 5 || (pct != null && pct >= 90)) : (st.listened >= 10 && now - st.lastSent >= 30000);
    if (!worth) { if (ended) { st.listened = 0; st.maxPos = 0; st.lastT = null; } return; }
    st.lastSent = now;
    window.sakinaTrack("audio_listen", {
      content_type: contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar", item_name: itemLabel(a), page_path: location.pathname,
      listened_bucket: bucketSeconds(st.listened), completion_bucket: bucketCompletion(pct),
      ended: !!ended, non_interaction: true
    });
    st.listened = 0; st.maxPos = 0; st.lastT = null;
  }
  document.addEventListener("timeupdate", function (e) {
    var a = e.target;
    if (!a || a.tagName !== "AUDIO" || !listenState) return;
    var st = stateFor(a), t = a.currentTime || 0;
    /* Only forward playback counts: seeks (big jumps either way) are ignored. */
    if (st.lastT != null && !a.paused) { var delta = t - st.lastT; if (delta > 0 && delta < 2) st.listened += delta; }
    st.lastT = t;
    if (t > st.maxPos) st.maxPos = t;
  }, true);
  document.addEventListener("pause", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO" && !a.ended) sendListen(a, false);
  }, true);
  document.addEventListener("ended", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO") sendListen(a, true);
  }, true);

  var audioErrorsSent = 0, audioErrorSeen = {};
  document.addEventListener("error", function (e) {
    var a = e.target;
    if (!a || a.tagName !== "AUDIO") return;
    var src = a.currentSrc || a.src || "";
    if (!src || audioErrorsSent >= 5) return;
    var host = "";
    try { host = new URL(src, location.href).hostname; } catch (err) { return; }
    var code = a.error && a.error.code ? a.error.code : 0;
    var key = host + "|" + code, now = Date.now();
    if (audioErrorSeen[key] && now - audioErrorSeen[key] < 60000) return;
    audioErrorSeen[key] = now; audioErrorsSent++;
    window.sakinaTrack("audio_error", {
      content_type: contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar", source_host: host, error_code: code,
      page_path: location.pathname, non_interaction: true
    });
  }, true);
  if (!/^G-[A-Z0-9]{6,}$/.test(GA_ID) || GA_ID === "G-XXXXXXXXXX") return;
  if (location.hostname !== "sakinaquran.net" && location.hostname !== "www.sakinaquran.net") return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);

  /* gtag.js is the largest script on the page and purely observational, so it loads at
     idle (or first interaction) instead of competing with LCP/first paint. The stub above
     queues js/config and every sakinaTrack event in dataLayer meanwhile, in order, and
     gtag.js drains the queue when it arrives. Trade-off: a visit shorter than the idle
     timeout with no interaction may not register a pageview. */
  var gtagLoaded = false;
  function loadGtag() {
    if (gtagLoaded) return; gtagLoaded = true;
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }
  if ("requestIdleCallback" in window) requestIdleCallback(loadGtag, { timeout: 3000 });
  else setTimeout(loadGtag, 3000);
  ["pointerdown", "keydown"].forEach(function (ev) {
    addEventListener(ev, loadGtag, { once: true, passive: true });
  });

})();
