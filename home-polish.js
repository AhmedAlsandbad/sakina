/* Home and player polish (Dec 24, from his iPhone screenshots). Loaded by app-core.js.
   1. The player bar has a close button: it stops the sound and slides the bar away, giving the
      page its bottom space back. The bar comes back with the next play.
   2. The «add to Home Screen» card: hidden for good once the site has run as an installed app on
      this device, shown at most once every 7 days, and its close button sits in the card's corner.
   3. Friday sunnahs: one clean row each, with its own line icon, the title, one line of the hadith
      and its grade; a tap opens the full text, and «عملتها» marks it done for this Friday only.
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

  /* 3. Friday sunnahs. */
  var ICONS = [
    '<path d="M12 7c-1.8-1.6-4.3-2.3-8-2.3v13c3.7 0 6.2.7 8 2.3 1.8-1.6 4.3-2.3 8-2.3v-13c-3.7 0-6.2.7-8 2.3zM12 7v13"/>',
    '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    '<path d="M12 4c-3 1.4-5 3.5-5 6h10c0-2.5-2-4.6-5-6zM5 21v-8h14v8M10 21v-3a2 2 0 0 1 4 0v3M3 21h18"/>',
    '<path d="M4 12a8 8 0 0 1 8-8M12 4v4M20 12a8 8 0 0 1-8 8M12 20v-4"/><circle cx="12" cy="12" r="1.6"/><path d="M8.5 15.5 6 18M15.5 8.5 18 6"/>',
    '<path d="M7 3h10M7 21h10M8 3c0 4 8 5 8 9s-8 5-8 9M16 3c0 4-8 5-8 9s8 5 8 9"/>'
  ];
  function fridayKey() {
    var d = new Date(), wd = d.getDay(); if (wd === 4) d.setDate(d.getDate() + 1); else if (wd !== 5) d.setDate(d.getDate() + (5 - wd + 7) % 7);
    return "sakina:fridayDone:" + d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  var list = $(".friday-sunan");
  if (list && !list.dataset.rows) {
    list.dataset.rows = "1";
    var done = {}; try { done = JSON.parse(ls.get(fridayKey()) || "{}") || {}; } catch (e) {}
    var items = Array.prototype.slice.call(list.children), total = items.length;
    var sum = $(".friday-details > summary"), prog = document.createElement("span");
    prog.className = "fsn-prog"; if (sum) sum.appendChild(prog);
    var count = function () { var n = Object.keys(done).filter(function (k) { return done[k]; }).length; prog.textContent = n ? (EN ? n + " of " + total : ard(n) + " من " + ard(total)) : ""; prog.hidden = !n; };
    items.forEach(function (li, i) {
      var b = li.querySelector("b"), q = li.querySelector("q"), sm = li.querySelector("small");
      if (!b || !q) return;
      var src = sm ? sm.textContent : "", grade = /متفق عليه|Bukhari and Muslim|agreed/i.test(src) ? (EN ? "Agreed upon" : "متفق عليه") : /صحح|صحيح|sahih|authentic/i.test(src) ? (EN ? "Sahih" : "صحيح") : /حسن|hasan/i.test(src) ? (EN ? "Hasan" : "حسن") : "";
      li.className = "fsn"; li.dataset.i = i;
      li.innerHTML = '<button type="button" class="fsn-row" aria-expanded="false"><span class="fsn-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[i] || ICONS[0]) + '</svg></span><span class="fsn-tx"><b></b><span class="fsn-line"></span></span>' + (grade ? '<span class="fsn-grade"></span>' : "") + '</button>' +
        '<button type="button" class="fsn-done" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></button>' +
        '<div class="fsn-more"><div><q></q><small></small></div></div>';
      li.querySelector(".fsn-tx b").textContent = b.textContent;
      li.querySelector(".fsn-line").textContent = q.textContent;
      if (grade) li.querySelector(".fsn-grade").textContent = grade;
      li.querySelector(".fsn-more q").textContent = q.textContent;
      li.querySelector(".fsn-more small").textContent = src;
      var dn = li.querySelector(".fsn-done");
      dn.setAttribute("aria-label", (EN ? "Done: " : "عملتها: ") + b.textContent);
      var set = function (on) { dn.setAttribute("aria-pressed", String(!!on)); li.classList.toggle("is-done", !!on); };
      set(done[i]);
      dn.addEventListener("click", function () { done[i] = !done[i]; set(done[i]); ls.set(fridayKey(), JSON.stringify(done)); count(); });
      var row = li.querySelector(".fsn-row");
      row.addEventListener("click", function () { var o = !li.classList.contains("open"); li.classList.toggle("open", o); row.setAttribute("aria-expanded", String(o)); });
    });
    count();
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
      if (t.Maghrib == null) return;
      var d = new Date();
      ls.set("sakina:sceneTimes", JSON.stringify({ d: d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), t: t, j: de.dataset.jumuah || "" }));
    };
    new MutationObserver(save).observe(hp, { subtree: true, attributes: true, attributeFilter: ["data-t"] });
    save();
  }
})();
