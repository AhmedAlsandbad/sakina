/* Sakina motion layer (Dec 24, his references: Framer's site, the showcase-motion guide,
   React Bits, Scrolltide, Refero). Our own small code, no library:
   - sections and cards rise in once as they scroll into view (ease-out, 45-85 ms stagger),
     and never replay when the page scrolls back a little;
   - the header gains depth as the page scrolls (a scroll-linked value, smootherstep);
   - a soft light follows the pointer on cards (mouse and trackpad only);
   - the player bar: the station's colour, moving bars and a breathing ring while it plays,
     swipe left or right to change station or surah, and the full player grows out of the bar.
   Everything decorative ignores the pointer, pauses off screen, and is off with reduced motion. */
(function () {
  "use strict";
  var de = document.documentElement;
  var reduced = function () { return de.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* 1. Rise-in on scroll. Only what starts below the fold is held back, so the first screen
     paints as it always did; each element is shown once and then left alone. */
  var SEL = [".view > section", ".view > .box", ".view .box", ".shelf li", ".rec-card", "#stations > *",
    ".rm-city-card", ".adh-card", ".ruq-card", ".pt-card", ".qs-surah", "#ayahDay", ".sadaqa", "#fridayCard", "#whySakina .why-item", "body > footer"].join(",");
  var io = null, seen = new WeakSet();
  /* row 105 (Dec 29, slow first visit on his iPhone): every position is read first and every class written after,
     in two passes, so the page is laid out once per scan instead of once per card (it cost ~1 s on a phone). */
  function scan(root) {
    if (!io || reduced()) return;
    var list = (root || document).querySelectorAll(SEL), groups = new Map(), todo = [];
    Array.prototype.forEach.call(list, function (el) {
      var p = el.parentNode, n = groups.get(p) || 0; groups.set(p, n + 1);
      if (seen.has(el) || el.closest(".scene,#sheet,.dock,.st-modal")) return;
      seen.add(el); todo.push([el, n]);
    });
    if (!todo.length) return;
    var h = innerHeight * 0.92, off = todo.map(function (t) { var r = t[0].getBoundingClientRect(); return !(r.top < h && r.bottom > 0); });
    todo.forEach(function (t, k) {
      if (!off[k]) return; /* already on screen: leave it */
      t[0].classList.add("mo-rise"); t[0].style.setProperty("--mo-d", ((t[1] % 6) * 60) + "ms"); io.observe(t[0]);
    });
  }
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("mo-in"); io.unobserve(e.target);
        setTimeout(function () { e.target.classList.remove("mo-rise", "mo-in"); e.target.style.removeProperty("--mo-d"); }, 1100);
      });
    }, { rootMargin: "0px 0px 320px 0px", threshold: 0.08 });
    var pending = 0;
    new MutationObserver(function () { if (!pending) pending = requestAnimationFrame(function () { pending = 0; scan(); }); })
      .observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
    addEventListener("hashchange", function () { setTimeout(scan, 30); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { scan(); }); else scan();
  }

  /* Dec 30 (row 134, his note: the duas and hadiths did not move): on the adhkar tab each piece comes in when it is really
     in view, one after another, and the words of a dhikr open from the top. The words themselves are not touched; a piece
     is shown again after its motion ends, whatever happens, so nothing can stay hidden. */
  var ADH = "#v-adhkar .adh-more>h3,#v-adhkar .adh-more-grid>a,#v-adhkar .dua-groups>details,#v-adhkar #seasonCard,#v-adhkar .adh-audio,#v-adhkar .sleep-listen,#v-adhkar .dhikr-cell,#v-adhkar #tasbihCard";
  if ("IntersectionObserver" in window && document.getElementById("v-adhkar")) {
    var adh = document.getElementById("v-adhkar"), had = new WeakSet(), turn = 0, turnT = 0;
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; var t = e.target; near.unobserve(t);
        var n = performance.now(); if (n - turnT > 240) turn = 0; turnT = n;
        t.style.setProperty("--ad", Math.min(turn++, 7) * 70 + "ms"); t.classList.add("ad-in");
        setTimeout(function () { t.classList.remove("ad-wait", "ad-in"); t.style.removeProperty("--ad"); }, 1700);
      });
    }, { rootMargin: "0px 0px -5% 0px", threshold: 0.02 });
    var bring = function () {
      if (adh.hidden || reduced()) return;
      adh.querySelectorAll(ADH).forEach(function (el) { if (had.has(el)) return; had.add(el); el.classList.add("ad-wait"); near.observe(el); });
    };
    var bt = 0, again = function () { if (!bt) bt = requestAnimationFrame(function () { bt = 0; bring(); }); };
    new MutationObserver(again).observe(adh, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] }); bring();
  }

  /* 2. Header depth follows the scroll (0 at the top, full after 160px). */
  var hdr = document.querySelector("header, .topbar"), raf = 0;
  function depth() {
    raf = 0; if (!hdr) return;
    var u = Math.min(1, Math.max(0, scrollY / 160)), s = u * u * u * (u * (u * 6 - 15) + 10);
    hdr.style.setProperty("--mo-scroll", s.toFixed(3));
  }
  addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(depth); }, { passive: true });
  depth();

  /* 3. Pointer light on cards (desktop only). */
  if (fine) document.addEventListener("pointermove", function (e) {
    var c = e.target.closest && e.target.closest(".rec-card,.shelf li,.station-fav,.st,.box,.rm-city-card,.on-air");
    if (!c || reduced()) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty("--mo-x", (e.clientX - r.left) + "px"); c.style.setProperty("--mo-y", (e.clientY - r.top) + "px");
    c.classList.add("mo-lit");
  }, { passive: true });

  /* The page always ends above the player: the bottom space follows the dock's real height
     (it changes with the player, the tabs and the phone), so the last lines and the footer
     are never covered (Dec 24, his note). */
  var dock = document.getElementById("dock") || document.querySelector(".seo-dock");
  /* row 36 (Dec 31): article pages only; on the app, app-core.js is the one writer of --dock-h. */
  if (dock && dock.id !== "dock" && "ResizeObserver" in window) {
    var dockLast = "";
    new ResizeObserver(function () {
      var h = dock.getBoundingClientRect().height, v = h > 20 ? Math.round(h + 8) + "px" : "";
      if (v && v !== dockLast) { dockLast = v; de.style.setProperty("--dock-h", v); }
    }).observe(dock);
  }

  /* Bottom tabs: one soft pill that slides to the tab you open (instead of jumping). */
  var tabs = document.querySelector(".tabs-bottom");
  if (tabs && !tabs.querySelector(".tab-ind")) {
    var ind = document.createElement("span"); ind.className = "tab-ind"; ind.setAttribute("aria-hidden", "true"); tabs.insertBefore(ind, tabs.firstChild);
    var moveInd = function (instant) {
      var a = tabs.querySelector('a[aria-current="page"]');
      if (!a) { ind.style.opacity = "0"; return; }
      var tr = tabs.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (!r.width) return;
      if (instant || reduced()) ind.style.transition = "none";
      ind.style.width = r.width + "px"; ind.style.height = r.height + "px";
      ind.style.transform = "translate(" + Math.round(r.left - tr.left) + "px," + Math.round(r.top - tr.top) + "px)";
      ind.style.opacity = "1";
      if (instant || reduced()) { void ind.offsetWidth; ind.style.transition = ""; }
      tabs.classList.add("has-ind");
    };
    moveInd(true);
    new MutationObserver(function () { moveInd(false); }).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    addEventListener("resize", function () { moveInd(true); }, { passive: true });
  }

  /* 4. Player bar. */
  var cap = document.getElementById("capsule"), sheet = document.getElementById("sheet");
  if (cap) {
    var eq = document.createElement("span"); eq.className = "mo-eq"; eq.setAttribute("aria-hidden", "true");
    eq.innerHTML = "<i></i><i></i><i></i><i></i>";
    var info = document.getElementById("capOpen"); if (info) info.appendChild(eq);
    /* the bar takes the colour of what plays (the same tint the full player uses) */
    var tint = function () { var t = sheet && sheet.style.getPropertyValue("--tint"); if (t) cap.style.setProperty("--mo-tint", t.trim()); };
    if (sheet) new MutationObserver(tint).observe(sheet, { attributes: true, attributeFilter: ["style"] });
    tint();
    /* swipe the bar sideways: next or previous station or surah, the title slides with the finger */
    var sx = 0, sy = 0, dx = 0, on = false, title = document.getElementById("capTitle");
    cap.addEventListener("pointerdown", function (e) { if (e.target.closest("#capBtn,#sleepBtn")) return; on = true; sx = e.clientX; sy = e.clientY; dx = 0; }, { passive: true });
    cap.addEventListener("pointermove", function (e) {
      if (!on) return; dx = e.clientX - sx;
      if (Math.abs(e.clientY - sy) > 28) { on = false; dx = 0; }
      if (title && !reduced()) title.style.transform = "translateX(" + Math.max(-40, Math.min(40, dx * 0.5)) + "px)";
    }, { passive: true });
    var swiped = false;
    function up() {
      if (!on) return; on = false;
      if (title) { title.style.transition = "transform .26s cubic-bezier(.22,1,.36,1)"; title.style.transform = ""; setTimeout(function () { title.style.transition = ""; }, 280); }
      if (Math.abs(dx) < 56) return;
      var rtl = getComputedStyle(cap).direction === "rtl", nextWay = rtl ? dx > 0 : dx < 0;
      var b = document.getElementById(nextWay ? "shNext" : "shPrev");
      if (b && !b.disabled && !b.hidden) { swiped = true; b.click(); cap.classList.remove("mo-slide-n", "mo-slide-p"); void cap.offsetWidth; cap.classList.add(nextWay ? "mo-slide-n" : "mo-slide-p"); }
    }
    cap.addEventListener("pointerup", up); cap.addEventListener("pointercancel", function () { on = false; if (title) title.style.transform = ""; });
    /* a swipe is not a tap: don't open the full player after one */
    cap.addEventListener("click", function (e) { if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); } }, true);
    /* the full player grows out of the bar: it starts at the bar's place and size */
    if (sheet) new MutationObserver(function () {
      if (sheet.hidden || reduced()) return;
      var r = cap.getBoundingClientRect(), s = sheet.getBoundingClientRect();
      if (!r.width || !s.width) return;
      sheet.animate([
        { transformOrigin: "50% 100%", transform: "translateY(" + Math.round(r.top - s.top) * 0.35 + "px) scale(" + Math.max(.9, r.width / s.width).toFixed(3) + ")", opacity: .4, borderRadius: "22px" },
        { transformOrigin: "50% 100%", transform: "none", opacity: 1 }
      ], { duration: 440, easing: "cubic-bezier(.22,1,.36,1)" });
    }).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
    /* swipe the full player down to tuck it back into the bar (audit part 2 §17): only from the top
       of the sheet and when it is scrolled to the top, so reading the queue still scrolls normally */
    if (sheet) {
      var dy0 = null, dyv = 0;
      sheet.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" || sheet.scrollTop > 0 || !e.target.closest(".grab,.sheet-art,.sk-art,.sk-backdrop")) return;
        dy0 = e.clientY; dyv = 0;
      }, { passive: true });
      sheet.addEventListener("pointermove", function (e) {
        if (dy0 == null) return; dyv = Math.max(0, e.clientY - dy0);
        if (dyv > 6 && !reduced()) { sheet.style.transition = "none"; sheet.style.transform = "translateY(" + Math.round(dyv * 0.85) + "px)"; }
      }, { passive: true });
      var drop = function () {
        if (dy0 == null) return; dy0 = null;
        sheet.style.transition = "transform .3s cubic-bezier(.33,1,.68,1)";
        if (dyv > 96) { var c = document.getElementById("sheetClose"); if (c) c.click(); setTimeout(function () { sheet.style.transform = ""; sheet.style.transition = ""; }, 320); }
        else { sheet.style.transform = ""; setTimeout(function () { sheet.style.transition = ""; }, 320); }
        dyv = 0;
      };
      sheet.addEventListener("pointerup", drop); sheet.addEventListener("pointercancel", drop);
    }
  }
})();
