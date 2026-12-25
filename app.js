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
    s.src = "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/app-loader.js?v=59cfc5d9";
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

  afterFirstPaint(function () { appendScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/app-core.js?v=7e960e6b", "app-core", loadRuntime); });
})();

/* Sadaqa share loop: share Sakina as sadaqa jariya (native share, clipboard fallback). */
(function(){var btns=document.querySelectorAll("[data-share-sadaqa]");if(!btns.length)return;
var data={title:"سكينة قرآن",text:"سكينة قرآن — إذاعات القرآن التراثية وتلاوات هادية ومصحف المدينة، مجانًا بلا إعلانات وبلا حساب. شاركه صدقةً جارية.",url:"https://sakinaquran.net/"};
btns.forEach(function(b){b.addEventListener("click",function(){
if(navigator.share){navigator.share(data).catch(function(){});return;}
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(data.text+" "+data.url).then(function(){var t=document.getElementById("toast");if(t){t.textContent="اتنسخ رابط سكينة — الصقه وشاركه صدقةً جارية";t.classList.add("show");setTimeout(function(){t.classList.remove("show")},2600);}}).catch(function(){});}
});});})();
