"use strict";
(function () {
  if (window.__sakinaSeoBootstrap) return;
  window.__sakinaSeoBootstrap = true;

  function loadRuntime() {
    if (window.__sakinaPwaLoader || document.querySelector('script[data-sakina-runtime-loader]')) return;
    var runtime = document.createElement("script");
    runtime.src = "/AhmedAlsandbad/sakina/preview-prayer-today-1/app-loader.js?v=dfd9ceb0";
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

  afterFirstPaint(function () {
    if (document.querySelector('script[data-sakina-seo-core]')) {
      loadRuntime();
      return;
    }
    var core = document.createElement("script");
    core.src = "/AhmedAlsandbad/sakina/fd81ed6ddefb15d1d4ff78aeaa02117d499cd4c7/seo-core.js?v=a1a0ce81";
    core.async = false;
    core.dataset.sakinaSeoCore = "1";
    core.onload = loadRuntime;
    core.onerror = loadRuntime;
    document.head.appendChild(core);
  });
})();
