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
  /* ---- unified audio events (Dec 29 audit §7: one definition per event, no double count) ----
     audio_play_attempt: playback requested (play event / player hook), once per source until pause/error.
     audio_play_success: first audible "playing" after that attempt (connect_ms = attempt->audible).
     audio_start_failed: error before first success. audio_reconnect_attempt: waiting/stalled after
     success (once until it resolves); audio_reconnect_success / audio_reconnect_failed resolve it.
     audio_station_switch: an attempt for a different item while another was active.
     audio_handoff_success: a cross-page handoff actually became audible (subset of success, not a play).
     audio_listen (below) stays the listened-duration event. Legacy audio_play / play / play_started /
     audio_error are retired so a start is never counted twice. Detached players (station directory,
     handoff, mushaf) register via sakinaAudioWatch; DOM players are caught by capture listeners. */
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
    p = p.replace(/^\/en(?=\/)/, "");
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
  var audioState = typeof WeakMap === "function" ? new WeakMap() : null;
  var lastActiveItem = "";
  function aState(a) {
    var st = audioState && audioState.get(a);
    if (!st) { st = { phase: "idle", src: "", meta: null, attemptAt: 0, reconnectAt: 0, fails: 0 }; if (audioState) audioState.set(a, st); }
    return st;
  }
  function aParams(a, st, extra) {
    var m = st.meta || {};
    var out = { content_type: m.content_type || contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar",
      item_name: m.item_name || itemLabel(a), page_path: location.pathname, non_interaction: true };
    if (m.reciter) out.reciter = m.reciter;
    if (extra) for (var k in extra) out[k] = extra[k];
    return out;
  }
  function hostOf(a) { try { return new URL(a.currentSrc || a.src || "", location.href).hostname; } catch (e) { return ""; } }
  function audioAttempt(a, meta) {
    if (!a || a.muted) return;
    var st = aState(a), src = a.currentSrc || a.src || "";
    if (meta) st.meta = meta;
    if ((st.phase === "attempting" || st.phase === "playing" || st.phase === "reconnecting") && st.src === src && src) return;
    var item = (st.meta && st.meta.item_name) || itemLabel(a);
    if (lastActiveItem && item && lastActiveItem !== item)
      window.sakinaTrack("audio_station_switch", aParams(a, st, { from_item: lastActiveItem, to_item: item }));
    lastActiveItem = item || lastActiveItem;
    st.phase = "attempting"; st.src = src; st.attemptAt = Date.now();
    window.sakinaTrack("audio_play_attempt", aParams(a, st));
  }
  function audioPlaying(a) {
    if (!a || a.muted) return;
    var st = aState(a);
    if (st.phase === "reconnecting") {
      st.phase = "playing";
      window.sakinaTrack("audio_reconnect_success", aParams(a, st, { recovery_ms: Date.now() - st.reconnectAt }));
    } else if (st.phase === "attempting") {
      st.phase = "playing";
      window.sakinaTrack("audio_play_success", aParams(a, st, { connect_ms: Date.now() - st.attemptAt }));
      if (st.meta && st.meta.handoff) { st.meta.handoff = false; window.sakinaTrack("audio_handoff_success", aParams(a, st, { from_page: st.meta.from_page || "" })); }
    }
  }
  function audioWaiting(a) {
    if (!a || a.muted) return;
    var st = aState(a);
    if (st.phase !== "playing") return;
    st.phase = "reconnecting"; st.reconnectAt = Date.now();
    window.sakinaTrack("audio_reconnect_attempt", aParams(a, st));
  }
  function audioFailed(a) {
    if (!a || a.muted) return;
    var st = aState(a);
    if (st.phase !== "attempting" && st.phase !== "reconnecting") return;
    if (++st.fails > 5) { st.phase = "idle"; return; }
    var name = st.phase === "reconnecting" ? "audio_reconnect_failed" : "audio_start_failed";
    st.phase = "idle";
    window.sakinaTrack(name, aParams(a, st, { source_host: hostOf(a), error_code: a.error && a.error.code ? a.error.code : 0 }));
  }
  /* Players call this before play() so the attempt carries the right item even
     when the DOM label has not updated yet; the capture listener then dedupes. */
  window.sakinaAudioAttempt = audioAttempt;
  window.sakinaAudioWatch = function (a, meta) {
    if (!a) return a;
    var st = aState(a); if (meta) st.meta = meta;
    if (!a.__sakinaWatched) {
      a.__sakinaWatched = true;
      a.addEventListener("play", function () { audioAttempt(a); });
      a.addEventListener("playing", function () { audioPlaying(a); });
      a.addEventListener("waiting", function () { audioWaiting(a); });
      a.addEventListener("stalled", function () { audioWaiting(a); });
      a.addEventListener("error", function () { audioFailed(a); });
      a.addEventListener("pause", function () { var s = aState(a); if (s.phase === "playing") s.phase = "idle"; });
    }
    return a;
  };
  [["play", audioAttempt], ["playing", audioPlaying], ["waiting", audioWaiting], ["stalled", audioWaiting], ["error", audioFailed]]
    .forEach(function (pair) {
      document.addEventListener(pair[0], function (e) {
        var a = e.target;
        if (a && a.tagName === "AUDIO" && !a.__sakinaWatched) pair[1](a);
      }, true);
    });
  document.addEventListener("pause", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO" && !a.__sakinaWatched) { var st = aState(a); if (st.phase === "playing") st.phase = "idle"; }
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
    if (!st) { st = { listened: 0, wall: 0, lastT: null, lastW: 0, maxPos: 0, lastSent: 0, src: "", seeks: 0, cov: null, covN: 0, tot: 0, m5: false }; if (listenState) listenState.set(a, st); }
    var src = a.currentSrc || a.src || "";
    if (src !== st.src) { st.src = src; resetSeg(st); st.cov = null; st.covN = 0; st.tot = 0; st.m5 = false; }
    return st;
  }
  /* audit 200/201: real time listened (wall clock, so 1.5x speed doesn't inflate it), media seconds heard,
     farthest point, unique part of the file heard, seeks, and whether it ended by itself */
  function resetSeg(st) { st.listened = 0; st.wall = 0; st.lastT = null; st.lastW = 0; st.maxPos = 0; st.seeks = 0; }
  function cover(st, a, from, to) {
    var d = a.duration; if (!isFinite(d) || d <= 0 || d > 6 * 3600) return;
    if (!st.cov || st.cov.length !== Math.ceil(d)) { st.cov = new Uint8Array(Math.ceil(d)); st.covN = 0; }
    for (var i = Math.max(0, Math.floor(from)); i <= Math.min(st.cov.length - 1, Math.floor(to)); i++) if (!st.cov[i]) { st.cov[i] = 1; st.covN++; }
  }
  function bucketSeeks(n) { return n === 0 ? "0" : n === 1 ? "1" : n < 5 ? "2-4" : "5+"; }
  function sendListen(a, ended, leaving) {
    if (!listenState) return;
    var st = stateFor(a);
    var d = a.duration, pct = isFinite(d) && d > 0 ? Math.min(100, Math.max(st.maxPos, a.currentTime || 0) / d * 100) : null;
    var now = Date.now();
    var worth = ended ? (st.listened >= 5 || (pct != null && pct >= 90)) : (st.listened >= 10 && (leaving || now - st.lastSent >= 30000));
    if (!worth) { if (ended) resetSeg(st); return; }
    var covPct = st.cov && st.cov.length ? st.covN / st.cov.length * 100 : null;
    st.lastSent = now;
    window.sakinaTrack("audio_listen", {
      content_type: contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar", item_name: itemLabel(a), page_path: location.pathname,
      listened_bucket: bucketSeconds(st.listened), completion_bucket: bucketCompletion(pct),
      wall_bucket: bucketSeconds(st.wall / 1000), coverage_bucket: bucketCompletion(covPct), seeks_bucket: bucketSeeks(st.seeks),
      end_type: ended ? (covPct != null && covPct < 50 ? "skipped_to_end" : "natural") : (leaving ? "left_page" : "paused"),
      playback_rate: String(Math.round((a.playbackRate || 1) * 100) / 100),
      ended: !!ended, non_interaction: true
    });
    resetSeg(st);
  }
  document.addEventListener("timeupdate", function (e) {
    var a = e.target;
    if (!a || a.tagName !== "AUDIO" || !listenState) return;
    var st = stateFor(a), t = a.currentTime || 0;
    /* Only forward playback counts: seeks (big jumps either way) are ignored. */
    var w = performance.now();
    if (st.lastT != null && !a.paused) {
      var delta = t - st.lastT;
      if (delta > 0 && delta < 2 * Math.max(1, a.playbackRate || 1)) { st.listened += delta; cover(st, a, st.lastT, t); if (st.lastW && w - st.lastW < 3000) { st.wall += w - st.lastW; st.tot += w - st.lastW; } }
      /* row 92 (Dec 30): one event when five real minutes of the same recording or station have been heard */
      if (!st.m5 && st.tot >= 300000) { st.m5 = true;
        window.sakinaTrack("audio_listen_5min", { content_type: contentType(a), language: /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar", item_name: itemLabel(a), page_path: location.pathname, non_interaction: true }); }
    }
    st.lastT = t; st.lastW = a.paused ? 0 : w;
    if (t > st.maxPos) st.maxPos = t;
  }, true);
  document.addEventListener("seeking", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO" && listenState && !a.paused) { var st = stateFor(a); st.seeks++; st.lastT = null; st.lastW = 0; }
  }, true);
  /* leaving the page while audio plays still reports the segment */
  addEventListener("pagehide", function () {
    try { document.querySelectorAll("audio").forEach(function (a) { if (!a.paused && !a.ended) sendListen(a, false, true); }); } catch (e) {}
  });
  document.addEventListener("pause", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO" && !a.ended) sendListen(a, false);
  }, true);
  document.addEventListener("ended", function (e) {
    var a = e.target;
    if (a && a.tagName === "AUDIO") sendListen(a, true);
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
  /* row 105 (Dec 29): only after the page has finished loading and settled, so it never competes with the
     first screen on a slow phone; a tap or key still loads it at once */
  var idle = function () { if ("requestIdleCallback" in window) requestIdleCallback(loadGtag, { timeout: 4000 }); else setTimeout(loadGtag, 1500); };
  if (document.readyState === "complete") setTimeout(idle, 3000);
  else addEventListener("load", function () { setTimeout(idle, 3000); }, { once: true });
  ["pointerdown", "keydown"].forEach(function (ev) {
    addEventListener(ev, loadGtag, { once: true, passive: true });
  });

})();
