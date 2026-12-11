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

  var played = typeof WeakSet === "function" ? new WeakSet() : null;
  document.addEventListener("play", function (e) {
    var a = e.target;
    if (!a || a.tagName !== "AUDIO" || a.id === "audio") return;
    if (played && played.has(a)) return;
    if (played) played.add(a);
    var p = location.pathname;
    var type = p.indexOf("/radio/") === 0 ? "radio"
      : p.indexOf("/surahs/") === 0 ? "surah"
      : p.indexOf("/reciters/") === 0 ? "reciter_surah"
      : p.indexOf("/ruqyah/") === 0 ? "ruqyah"
      : "audio";
    var card = a.closest ? a.closest(".card") : null;
    var label = card && card.querySelector("b") ? card.querySelector("b").textContent.trim() : "";
    if (!label) { var h1 = document.querySelector("h1"); label = h1 ? h1.textContent.trim() : document.title; }
    window.sakinaTrack("audio_play", { content_type: type, item_name: label, page_path: p });
  }, true);
})();
