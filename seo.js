"use strict";
(function () {
  if (window.__sakinaSeoBootstrap) return;
  window.__sakinaSeoBootstrap = true;

  function loadRuntime() { return;
    if (window.__sakinaPwaLoader || document.querySelector('script[data-sakina-runtime-loader]')) return;
    var runtime = document.createElement("script");
    runtime.src = "https://raw.githack.com/AhmedAlsandbad/sakina/preview-rd-1/app-loader.js?v=7383a456";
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
    core.src = "https://raw.githack.com/AhmedAlsandbad/sakina/preview-rd-1/seo-core.js?v=f735f6af";
    core.async = false;
    core.dataset.sakinaSeoCore = "1";
    core.onload = loadRuntime;
    core.onerror = loadRuntime;
    document.head.appendChild(core);
  });
})();
