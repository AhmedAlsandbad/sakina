/* One appearance sheet (his design-review items, approved Dec 25): the moon button in the header
   opens a small sheet with the three looks, Paper, Night and Auto (paper from Shurooq, night after
   Maghrib by the saved city's times), and the reduce-motion switch, on every page, Arabic and
   English. It writes the same keys the app and the page-head script already read
   (sakina:theme, sakina:themeMode, sakina:reduceMotion), so nothing else changes. */
(function () {
  "use strict";
  var root = document.documentElement, en = (root.lang || "").indexOf("en") === 0, sheet, lastFocus;
  var T = en ? { title: "Appearance", paper: "Paper", night: "Night", auto: "Auto", autoSub: "Paper from sunrise, night after Maghrib", motion: "Reduce motion", motionSub: "Calmer screens, no moving sky", done: "Done" }
             : { title: "المظهر", paper: "ورقي", night: "ليلي", auto: "تلقائي", autoSub: "ورقي من الشروق، وليلي بعد المغرب", motion: "تقليل الحركة", motionSub: "شاشات أهدأ، والسماء ثابتة", done: "تم" };
  function get(k, d) { try { var v = localStorage.getItem("sakina:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  function mode() { var m = get("themeMode", null); if (m) return m === "time" ? "auto" : (get("theme", null) === "light" ? "paper" : get("theme", null) === "dark" ? "night" : "auto"); return get("theme", null) ? (get("theme") === "light" ? "paper" : "night") : "auto"; }
  function fade() { root.classList.add("theme-anim"); setTimeout(function () { root.classList.remove("theme-anim"); }, 450); }
  /* Row 126 (Dec 30): Auto never falls back to the phone's own setting. Until the city's Shurooq and Maghrib are
     known it uses the same hours as the first paint of every page (06:00 to 17:45), so the look does not jump after
     a minute, and every page (not only home) turns to Night at Maghrib and to Paper at Shurooq while it is open. */
  function dayWin() { var w = get("dayWindow", null); return w && w.a > 0 && w.b > w.a ? w : { a: 360, b: 1065 }; }
  function applyAuto() {
    var w = dayWin(), d = new Date(), n = d.getHours() * 60 + d.getMinutes(), t = n >= w.a && n < w.b ? "light" : "dark";
    if (root.dataset.theme && root.dataset.theme !== t && !root.classList.contains("tahajjud")) fade();
    if (!root.classList.contains("tahajjud")) root.dataset.theme = t;
  }
  function tick() { if (!document.hidden && mode() === "auto") applyAuto(); }
  setInterval(tick, 60000);
  document.addEventListener("visibilitychange", tick);
  function choose(m) {
    fade();
    if (m === "auto") { set("themeMode", "time"); applyAuto(); }
    else { var t = m === "paper" ? "light" : "dark"; set("theme", t); set("themeMode", "manual"); root.dataset.theme = t; }
    var s = document.getElementById("themeSchedule"); if (s) s.value = m === "auto" ? "time" : "manual";
    sync();
  }
  function motion(on) {
    set("reduceMotion", on);
    if (on) root.dataset.motion = "reduce"; else delete root.dataset.motion;
    var c = document.getElementById("reduceMotion"); if (c) c.checked = on;
    sync();
  }
  function sync() {
    if (!sheet) return;
    var m = mode();
    Array.prototype.forEach.call(sheet.querySelectorAll("[data-look]"), function (b) { b.setAttribute("aria-checked", String(b.dataset.look === m)); b.tabIndex = b.dataset.look === m ? 0 : -1; });
    sheet.querySelector("[data-motion-sw]").setAttribute("aria-checked", String(!!get("reduceMotion", false)));
  }
  function look(k, label, sub) {
    /* the class names are written out whole so the sub-page stylesheet keeps their colours (Dec 31: empty tiles on inner pages) */
    var SW = { paper: "apx-sw-paper", night: "apx-sw-night", auto: "apx-sw-auto" };
    return '<button type="button" class="apx-look" role="radio" data-look="' + k + '"><span class="apx-sw ' + SW[k] + '" aria-hidden="true"><i></i><i></i><i></i></span><b>' + label + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</button>";
  }
  function build() {
    sheet = document.createElement("div");
    sheet.className = "apx"; sheet.hidden = true;
    sheet.innerHTML = '<div class="apx-veil" data-apx-close></div><div class="apx-card" role="dialog" aria-modal="true" aria-labelledby="apxT">' +
      '<span class="apx-grab" aria-hidden="true"></span><div class="apx-head"><h2 id="apxT">' + T.title + '</h2><button type="button" class="apx-done" data-apx-close>' + T.done + "</button></div>" +
      '<div class="apx-looks" role="radiogroup" aria-label="' + T.title + '">' + look("paper", T.paper) + look("night", T.night) + look("auto", T.auto) + "</div>" +
      '<p class="apx-note">' + T.autoSub + "</p>" +
      '<button type="button" class="apx-row" role="switch" data-motion-sw><span><b>' + T.motion + "</b><small>" + T.motionSub + '</small></span><span class="apx-tg" aria-hidden="true"><i></i></span></button></div>';
    document.body.appendChild(sheet);
    sheet.addEventListener("click", function (e) {
      var l = e.target.closest("[data-look]"); if (l) { choose(l.dataset.look); return; }
      if (e.target.closest("[data-motion-sw]")) { motion(!get("reduceMotion", false)); return; }
      if (e.target.closest("[data-apx-close]")) close();
    });
    sheet.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { close(); return; }
      var l = e.target.closest && e.target.closest("[data-look]");
      if (l && /Arrow(Left|Right|Up|Down)/.test(e.key)) {
        e.preventDefault();
        var all = Array.prototype.slice.call(sheet.querySelectorAll("[data-look]")), i = all.indexOf(l);
        var fwd = e.key === "ArrowDown" || (e.key === "ArrowLeft") === !en;
        var nx = all[(i + (fwd ? 1 : all.length - 1)) % all.length]; choose(nx.dataset.look); nx.focus();
      }
      if (e.key === "Tab") {
        var f = sheet.querySelectorAll('button:not([tabindex="-1"])'), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
  }
  function open() {
    if (!sheet) build();
    lastFocus = document.activeElement; sync();
    sheet.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add("in"); }); });
    var cur = sheet.querySelector('[data-look][aria-checked="true"]'); if (cur) cur.focus();
  }
  function close() {
    sheet.classList.remove("in");
    setTimeout(function () { sheet.hidden = true; }, root.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#themeBtn");
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); open();
  }, true);
  function label() {
    var b = document.getElementById("themeBtn");
    if (b) { b.setAttribute("aria-label", en ? "Appearance: paper, night or auto" : "المظهر: ورقي أو ليلي أو تلقائي"); b.setAttribute("aria-haspopup", "dialog"); b.title = T.title; }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", label); else label();
})();

/* Dec 30 (his iPhone): while a text field has the keyboard, the tab bar and the mini player step aside instead of
   standing over the page above the keyboard; --vvh is the height left above the keyboard, for lists that scroll there.
   Jan 1 (his iPhone, row 174): on iOS a field keeps focus after the keyboard is put away, so focus alone left the tab
   bar hidden with search open. The bar now hides only while a field has focus AND the visible height is clearly
   shorter than it was without the keyboard, and comes back as soon as the keyboard goes down, the field blurs or
   search closes. */
(function () {
  var r = document.documentElement, t = 0, vv = window.visualViewport, base = 0, bw = 0;
  if (!window.matchMedia || !matchMedia("(pointer: coarse)").matches) return;
  var field = function (e) { return !!e && (e.tagName === "TEXTAREA" || e.isContentEditable || (e.tagName === "INPUT" && !/^(checkbox|radio|range|button|submit|reset|file|color|image|hidden)$/i.test(e.type || ""))); };
  var seen = function () { return vv ? vv.height * (vv.scale || 1) : 0; };
  function sync() {
    var f = field(document.activeElement), h = seen();
    if (vv) {
      if (innerWidth !== bw) { bw = innerWidth; base = 0; }            /* rotation: measure again */
      if (!f || h > base) base = Math.max(f ? base : 0, h);            /* the height with no keyboard */
      r.style.setProperty("--vvh", Math.round(vv.height) + "px");
    }
    r.classList.toggle("kb-open", f && (!vv || base - h > 120));
  }
  document.addEventListener("focusin", function (e) { if (field(e.target)) { clearTimeout(t); sync(); t = setTimeout(sync, 400); } });
  document.addEventListener("focusout", function (e) { if (field(e.target)) { clearTimeout(t); t = setTimeout(sync, 150); } });
  if (vv) { vv.addEventListener("resize", sync); }
  sync();
})();
