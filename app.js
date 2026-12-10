"use strict";
(function () {
  if (window.__sakinaAppBootstrap) return;
  window.__sakinaAppBootstrap = true;

  function appendScript(src, marker, done) {
    if (document.querySelector('script[data-sakina-' + marker + ']')) {
      if (done) done();
      return;
    }
    var s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.dataset['sakina' + marker.replace(/(^|-)([a-z])/g, function (_, __, c) { return c.toUpperCase(); })] = "1";
    if (done) {
      s.onload = done;
      s.onerror = done;
    }
    document.head.appendChild(s);
  }

  function loadRuntime() {
    if (window.__sakinaPwaLoader || document.querySelector('script[data-sakina-runtime-loader]')) return;
    var s = document.createElement("script");
    s.src = "/app-loader.js?v=ba44efab";
    s.async = false;
    s.dataset.sakinaRuntimeLoader = "1";
    document.head.appendChild(s);
  }

  // Let the browser show the server-rendered home (hero + pre-rendered stations) first; the app
  // runtime loads once the first contentful paint has been presented. Hidden tabs never paint,
  // and the timeout covers browsers without paint timing.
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

  afterFirstPaint(function () { appendScript("/app-core.js?v=e8a19d0d", "app-core", loadRuntime); });
})();
