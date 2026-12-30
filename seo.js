"use strict";
(function () {
  if (window.__sakinaSeoBootstrap) return;
  window.__sakinaSeoBootstrap = true;

  function loadRuntime() {
    if (window.__sakinaPwaLoader || document.querySelector('script[data-sakina-runtime-loader]')) return;
    var runtime = document.createElement("script");
    runtime.src = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app-loader.js?v=8613db5f";
    runtime.async = false;
    runtime.dataset.sakinaRuntimeLoader = "1";
    document.head.appendChild(runtime);
  }

  // Same as app.js: let the first contentful paint happen before the page runtime loads.
  function afterFirstPaint(fn) {
    var done = false;
    function run() { if (done) return; done = true; fn(); }
    if (document.visibilityState === "hidden") { run(); return; }
    try {
      if (performance.getEntriesByName("first-contentful-paint").length) { run(); return; }
      new PerformanceObserver(function (list, obs) {
        if (list.getEntriesByName("first-contentful-paint").length) { obs.disconnect(); setTimeout(run, 0); }
      }).observe({ type: "paint", buffered: true });
    } catch (e) { run(); return; }
    setTimeout(run, 1500);
  }

  // Surah pages: «اقرأ السورة» (and a link to #ayah-N) opens the folded text and
  // lands on the ayah in one tap, even before seo-core.js has loaded.
  function openSurahText(id, behavior) {
    var d = document.querySelector("details.surah-text-details");
    var t = id && document.getElementById(id);
    if (!d || !t || !(t.id === "text" || d.contains(t))) return false;
    d.open = true;
    if (t.id === "text") t = document.getElementById("ayah-1") || t;
    requestAnimationFrame(function () { t.scrollIntoView({ behavior: behavior || "auto", block: "center" }); });
    return true;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-cta-read]");
    if (a && openSurahText("ayah-1", "smooth")) e.preventDefault();
  }, true);
  function fromHash() { try { openSurahText(decodeURIComponent(location.hash.slice(1)), "auto"); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fromHash); else fromHash();

  afterFirstPaint(function () {
    if (document.querySelector('script[data-sakina-seo-core]')) {
      loadRuntime();
      return;
    }
    var core = document.createElement("script");
    core.src = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo-core.js?v=9af6d1fe";
    core.async = false;
    core.dataset.sakinaSeoCore = "1";
    core.onload = loadRuntime;
    core.onerror = loadRuntime;
    document.head.appendChild(core);
  });
})();
/* Language switch keeps where you are (his review, Dec 26): the ayah (#ayah-5), the mushaf page (?page=) and
   other anchors ride along to the other language's page. */
(function () {
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a.lang-switch"); if (!a) return;
    try {
      var u = new URL(a.getAttribute("href"), location.href);
      if (location.search && !u.search) u.search = location.search;
      if (location.hash && /^#[\w-]{1,40}$/.test(location.hash) && !u.hash) u.hash = location.hash;
      a.href = u.pathname + u.search + u.hash;
    } catch (err) {}
  }, true);
})();
/* Dec 27 (Mo: duas take long to open): prefetch a same-origin page the moment
   a finger/pointer lands on its link, so the tap opens from cache. */
(function () {
  var done = {};
  function prefetch(a) {
    try {
      var u = new URL(a.getAttribute("href"), location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname || done[u.pathname]) return;
      if (navigator.connection && navigator.connection.saveData) return;
      done[u.pathname] = 1;
      var l = document.createElement("link");
      l.rel = "prefetch"; l.href = u.pathname;
      document.head.appendChild(l);
    } catch (e) {}
  }
  ["touchstart", "pointerover", "focusin"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="/AhmedAlsandbad/sakina/preview-dec29-adhkar/adhkar/"],a[href^="/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/"]');
      if (a) prefetch(a);
    }, { passive: true, capture: true });
  });
})();
