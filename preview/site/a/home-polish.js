/* Home and player polish (Dec 24, from his iPhone screenshots). Loaded by app-core.js.
   1. The player bar has a close button: it stops the sound and slides the bar away, giving the
      page its bottom space back. The bar comes back with the next play.
   2. The «add to Home Screen» card: hidden for good once the site has run as an installed app on
      this device, shown at most once every 7 days, and its close button sits in the card's corner.
   3. Friday sunnahs: a swipeable row of tiles, always in view, with a «عملتها» check each and a
      ring beside the card title; a tap opens the hadith and its grade in a bottom sheet.
   4. «آية اليوم»: the tafsir stays folded until asked for, and the choice is remembered.
   5. The home scene: what it showed last is kept, so the next visit paints the right sky, Friday
      state and headline from the first frame (see the inline script after #hubScene). */
(function () {
  "use strict";
  var de = document.documentElement, $ = function (s, r) { return (r || document).querySelector(s); };
  var EN = de.lang === "en";
  var still = function () { return de.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var AR = "٠١٢٣٤٥٦٧٨٩", ard = function (n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return AR[d]; }); };

  /* 1. Close the player bar. */
  var cap = $("#capsule"), dock = $("#dock");
  if (cap && dock && !$("#capClose")) {
    var x = document.createElement("button");
    x.type = "button"; x.id = "capClose"; x.className = "cap-close";
    x.setAttribute("aria-label", EN ? "Close the player" : "إغلاق المشغل");
    x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
    cap.appendChild(x);
    x.addEventListener("click", function (e) {
      e.stopPropagation();
      var a = document.querySelector("audio"); if (a && !a.paused) { var b = $("#capBtn"); if (b) b.click(); else a.pause(); }
      try { sessionStorage.removeItem("sakina:played"); } catch (er) {}
      var hide = function () { document.body.classList.add("player-idle"); };
      if (still() || !cap.animate) { hide(); return; }
      cap.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(28px)", opacity: 0 }], { duration: 300, easing: "cubic-bezier(.4,0,.2,1)" }).onfinish = hide;
    });
  }

  /* 2. The install card. Safari's tab and the Home Screen app share storage on Android and the
     desktop, so «ran as an app» is remembered there; on iPhone they don't, so the 7-day limit and
     the close button are what keep it quiet. */
  var standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (standalone) ls.set("sakina:ranAsApp", "1");
  var card = $("#sakinaHomeInstall");
  if (card) {
    var inSess = false; try { inSess = !!sessionStorage.getItem("sakina:instSess"); } catch (e) {}
    if (standalone || ls.get("sakina:ranAsApp") || (!inSess && Date.now() - (+ls.get("sakina:installShown") || 0) < 7 * 864e5)) card.hidden = true;
    else if (!card.hidden) { ls.set("sakina:installShown", String(Date.now())); try { sessionStorage.setItem("sakina:instSess", "1"); } catch (e) {} }
  }

  /* 3. Friday sunnahs (his note Dec 24: «وطريقه عرض سنن الجمعه»): always in view, no tap to unfold.
     Six tiles (a three-column grid since Dec 25, all in view), each with its line icon, short title and a «عملتها» check; a ring
     beside the card title counts this Friday's checks. A tap on a tile opens its hadith and grade in
     a bottom sheet. The checks are kept per Friday, as before. */
  var ICONS = [
    '<path d="M12 7c-1.8-1.6-4.3-2.3-8-2.3v13c3.7 0 6.2.7 8 2.3 1.8-1.6 4.3-2.3 8-2.3v-13c-3.7 0-6.2.7-8 2.3zM12 7v13"/>',
    '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    '<path d="M12 4c-3 1.4-5 3.5-5 6h10c0-2.5-2-4.6-5-6zM5 21v-8h14v8M10 21v-3a2 2 0 0 1 4 0v3M3 21h18"/>',
    '<path d="M4 12a8 8 0 0 1 8-8M12 4v4M20 12a8 8 0 0 1-8 8M12 20v-4"/><circle cx="12" cy="12" r="1.6"/><path d="M8.5 15.5 6 18M15.5 8.5 18 6"/>',
    '<path d="M7 3h10M7 21h10M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9"/>'
  ];
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var svgIc = function (i) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[i] || ICONS[0]) + '</svg>'; };
  function fridayKey() {
    var d = new Date(), wd = d.getDay(); if (wd === 4) d.setDate(d.getDate() + 1); else if (wd !== 5) d.setDate(d.getDate() + (5 - wd + 7) % 7);
    return "sakina:fridayDone:" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  var list = $(".friday-sunan"), fdet = $("#fridayDetails");
  if (list && fdet && !list.dataset.rows) {
    list.dataset.rows = "1";
    var done = {}; try { done = JSON.parse(ls.get(fridayKey()) || "{}") || {}; } catch (e) {}
    var items = Array.prototype.slice.call(list.children), total = items.length, data = [];
    /* The fold goes: the list stays open, and its summary becomes a plain label. */
    fdet.open = true; fdet.classList.add("fsn-strip");
    var sum = fdet.querySelector("summary");
    if (sum) {
      var lab = document.createElement("p"); lab.className = "fsn-label"; lab.textContent = EN ? "Friday sunnahs" : "سنن الجمعة";
      var hint = document.createElement("span"); hint.className = "fsn-hint"; hint.textContent = EN ? "Tap one for its hadith" : "اضغط على أي سنّة لحديثها";
      lab.appendChild(hint); fdet.insertBefore(lab, sum); sum.hidden = true;
      fdet.addEventListener("toggle", function () { if (!fdet.open) fdet.open = true; });
    }
    /* Ring beside the card title. */
    var ft = $("#fridayTitle"), ring = document.createElement("span");
    ring.className = "fsn-ring"; ring.setAttribute("role", "img");
    ring.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="t"/><circle cx="18" cy="18" r="15" class="v" pathLength="100"/></svg><b></b>';
    if (ft) { var hw = document.createElement("div"); hw.className = "fsn-titlerow"; ft.parentNode.insertBefore(hw, ft); hw.appendChild(ft); hw.appendChild(ring); }
    var count = function () {
      var n = Object.keys(done).filter(function (k) { return done[k]; }).length;
      ring.querySelector("b").textContent = EN ? n + " of " + total : ard(n) + " من " + ard(total);
      ring.style.setProperty("--p", String(Math.round(n / total * 100)));
      ring.setAttribute("aria-label", EN ? n + " of " + total + " Friday sunnahs done" : "عملت " + ard(n) + " من " + ard(total) + " سنن الجمعة");
      ring.classList.toggle("full", n === total);
    };
    var setters = [];
    items.forEach(function (li, i) {
      var b = li.querySelector("b"), q = li.querySelector("q"), sm = li.querySelector("small");
      if (!b || !q) return;
      var src = sm ? sm.textContent : "", grade = /متفق عليه|البخاري.*ومسلم|Bukhari and Muslim|agreed/i.test(src) ? (EN ? "Agreed upon" : "متفق عليه") : /صحح|صحيح|sahih|authentic/i.test(src) ? (EN ? "Sahih" : "صحيح") : /حسن|hasan/i.test(src) ? (EN ? "Hasan" : "حسن") : "";
      data[i] = { t: b.textContent, q: q.textContent, src: src, g: grade };
      li.className = "fsn"; li.dataset.i = i; li.style.setProperty("--i", i);
      li.innerHTML = '<button type="button" class="fsn-tile" aria-haspopup="dialog"><span class="fsn-ic">' + svgIc(i) + '</span><b></b>' + (grade ? '<span class="fsn-grade"></span>' : "") + '</button>' +
        '<button type="button" class="fsn-done" aria-pressed="false">' + CHECK + '</button>';
      li.querySelector(".fsn-tile b").textContent = b.textContent;
      if (grade) li.querySelector(".fsn-grade").textContent = grade;
      li.querySelector(".fsn-tile").setAttribute("aria-label", b.textContent + (EN ? ": read the hadith" : ": اقرأ الحديث"));
      var dn = li.querySelector(".fsn-done");
      dn.setAttribute("aria-label", (EN ? "Done: " : "عملتها: ") + b.textContent);
      var set = function (on) { dn.setAttribute("aria-pressed", String(!!on)); li.classList.toggle("is-done", !!on); };
      setters[i] = set; set(done[i]);
      dn.addEventListener("click", function () { toggle(i); });
      li.querySelector(".fsn-tile").addEventListener("click", function (e) { openSheet(i, e.currentTarget); });
    });
    var toggle = function (i) { done[i] = !done[i]; setters[i](done[i]); ls.set(fridayKey(), JSON.stringify(done)); count(); if (sheet && sheet.dataset.i == i) sheetDone(); };
    /* Edge fade: only on the side that still has tiles to swipe to. */
    var edges = function () {
      var max = list.scrollWidth - list.clientWidth, x = Math.abs(list.scrollLeft);
      list.classList.toggle("fade-end", max - x > 4); list.classList.toggle("fade-start", x > 4);
    };
    list.addEventListener("scroll", edges, { passive: true }); addEventListener("resize", edges); requestAnimationFrame(edges);
    count();

    /* The bottom sheet. */
    var sheet = null, lastFocus = null;
    var sheetDone = function () {
      var i = +sheet.dataset.i, on = !!done[i], btn = sheet.querySelector(".fsh-done");
      btn.setAttribute("aria-pressed", String(on));
      btn.querySelector("span").textContent = on ? (EN ? "Done" : "عملتها") : (EN ? "Mark as done" : "علّمها إني عملتها");
    };
    var closeSheet = function () {
      if (!sheet || !sheet.classList.contains("on")) return;
      sheet.classList.remove("on");
      var s = sheet; setTimeout(function () { if (!s.classList.contains("on")) s.hidden = true; }, still() ? 0 : 320);
      if (lastFocus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    };
    function build() {
      sheet = document.createElement("div"); sheet.className = "fsh"; sheet.hidden = true;
      sheet.innerHTML = '<div class="fsh-back"></div><div class="fsh-panel" role="dialog" aria-modal="true" aria-labelledby="fshTitle"><span class="fsh-grip" aria-hidden="true"></span>' +
        '<div class="fsh-head"><span class="fsn-ic"></span><h3 id="fshTitle"></h3><button type="button" class="fsh-x" aria-label="' + (EN ? "Close" : "إغلاق") + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>' +
        '<q class="fsh-q"></q><p class="fsh-src"><span class="fsn-grade"></span><small></small></p>' +
        '<button type="button" class="fsh-done" aria-pressed="false">' + CHECK + '<span></span></button></div>';
      document.body.appendChild(sheet);
      sheet.querySelector(".fsh-back").addEventListener("click", closeSheet);
      sheet.querySelector(".fsh-x").addEventListener("click", closeSheet);
      sheet.querySelector(".fsh-done").addEventListener("click", function () { toggle(+sheet.dataset.i); });
      sheet.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); closeSheet(); }
        if (e.key === "Tab") { var f = sheet.querySelectorAll("button"), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
      });
      /* Drag the panel down to close it. */
      var p = sheet.querySelector(".fsh-panel"), y0 = null;
      p.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; y0 = e.clientY; p.classList.add("drag"); });
      p.addEventListener("pointermove", function (e) { if (y0 == null) return; p.style.setProperty("--dy", Math.max(0, e.clientY - y0) + "px"); });
      var up = function (e) { if (y0 == null) return; var dy = e.clientY - y0; y0 = null; p.classList.remove("drag"); p.style.removeProperty("--dy"); if (dy > 70) closeSheet(); };
      p.addEventListener("pointerup", up); p.addEventListener("pointercancel", up);
    }
    function openSheet(i, from) {
      if (!sheet) build();
      var d = data[i]; lastFocus = from;
      sheet.dataset.i = i;
      sheet.querySelector(".fsh-head .fsn-ic").innerHTML = svgIc(i);
      sheet.querySelector("#fshTitle").textContent = d.t;
      sheet.querySelector(".fsh-q").textContent = d.q;
      var g = sheet.querySelector(".fsh-src .fsn-grade"); g.textContent = d.g; g.hidden = !d.g;
      sheet.querySelector(".fsh-src small").textContent = d.src;
      sheetDone();
      sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add("on");
      setTimeout(function () { try { sheet.querySelector(".fsh-x").focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
  }

  /* 4. «آية اليوم»: tafsir folded by default, remembered once opened. */
  var more = $("#ayahDayMore");
  if (more) {
    if (ls.get("sakina:ayahTafsir") === "1") more.open = true;
    more.addEventListener("toggle", function () { ls.set("sakina:ayahTafsir", more.open ? "1" : "0"); });
  }

  /* Dhikr counter: the ring pulses once on each tap (the list re-renders, so find the new ring). */
  var al = $("#adhList");
  if (al) al.addEventListener("click", function (e) {
    var b = e.target.closest("[data-dh]"); if (!b || still()) return; var id = b.dataset.dh;
    requestAnimationFrame(function () { var n = al.querySelector('[data-dh="' + id + '"] .ring'); if (n) { n.classList.remove("mo-tap"); void n.offsetWidth; n.classList.add("mo-tap"); } });
  });

  /* 5. Remember the scene for the next visit's first paint. */
  var sc = $("#hubScene"), hp = $("#hubPrayers");
  if (sc && hp) {
    var save = function () {
      var t = {}; hp.querySelectorAll(".hp").forEach(function (el) { var m = /^(\d{1,2}):(\d{2})/.exec(el.dataset.t || ""); if (m) t[el.dataset.p] = +m[1] * 60 + +m[2]; });
      if (!["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].every(function (k) { return t[k] != null; })) return; /* Dec 27: a partial save hid Maghrib/Isha on the next visit */
      var d = new Date();
      ls.set("sakina:sceneTimes", JSON.stringify({ d: d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), at: Date.now(), t: t, j: de.dataset.jumuah || "" }));
    };
    new MutationObserver(save).observe(hp, { subtree: true, attributes: true, attributeFilter: ["data-t"] });
    save();
  }
})();
