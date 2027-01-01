/* Sakina living pieces (row 161, Dec 31): «تلاوة اليوم» in «اقرأ واستمع», and the ayah being recited in
   the small player. Loaded when the browser is idle; nothing on the first screen waits for it. */
"use strict";
(function () {
  if (/^en/i.test(document.documentElement.lang || "")) return;
  var app = window.sakinaApp; if (!app) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, ard = app.ard, esc = app.esc;
  var calm = function () { return document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };

  /* ---------- «تلاوة اليوم»: three recitations a day, the same for everyone, from what the site already plays ---------- */
  var VOICES = [118, 51, 112, 125, 121, 54, 102, 123, 31, 30], SURAHS = [55, 18, 36, 67, 19, 56, 12, 20, 50, 76, 24, 25, 31, 32, 14, 39, 57, 73];
  var SCENES = [
    /* a lantern in a mihrab */
    '<circle class="d1" cx="96" cy="96" r="84"/><path class="d2" d="M34 200V96C34 58 66 40 96 14C126 40 158 58 158 96V200Z"/><path class="d3" d="M48 200V100C48 70 74 54 96 34C118 54 144 70 144 100V200Z"/><g class="td-sw"><path class="dl" d="M96 34V78"/><circle class="dg" cx="96" cy="112" r="40"/><path class="dm" d="M84 88H108L102 78H90ZM86 136H106L101 145H91Z"/><path class="df" d="M84 90H108L114 112L107 134H85L78 112Z"/><path class="dl" d="M84 90L78 112L85 134M108 90L114 112L107 134M96 90V134M78 112H114"/></g>',
    /* a dome and a minaret at dusk */
    '<circle class="d1" cx="118" cy="78" r="58"/><path class="d2" d="M0 200V150C40 136 90 132 200 146S420 168 900 152V200Z"/><path class="d3" d="M66 200V136H72C72 108 92 98 104 80C116 98 136 108 136 136H142V200ZM30 200V84H26V76H32V58L40 42L48 58V76H54V84H50V200Z"/><path class="df" d="M96 200V166C96 158 104 154 104 148C104 154 112 158 112 166V200ZM37 74V64H43V74Z"/><path class="dl" d="M104 80V68M40 42V32"/><g class="td-fl"><path class="dl" d="M142 48q6-6 11 0q5-6 11 0M164 66q4-4 8 0q4-4 8 0"/></g>',
    /* palms by the water */
    '<circle class="d1" cx="104" cy="72" r="46"/><path class="d2" d="M0 142C50 124 120 128 200 140S420 162 900 150V200H0Z"/><path class="d3" d="M0 166C60 156 140 158 200 166S420 180 900 174V200H0Z"/><path class="dl td-wv" d="M20 180H74M96 176H132M60 190H112M140 188H180"/><g class="td-sw2"><path class="dt" d="M58 160C60 130 62 110 72 86L78 88C70 112 68 134 68 160Z"/><path class="dp" d="M75 88C58 70 36 72 24 86C42 80 58 82 75 88C62 82 40 94 38 112C50 98 62 92 75 88C72 74 82 58 104 60C92 66 82 76 75 88C90 76 112 82 118 98C104 90 90 88 75 88C88 90 100 102 98 118C92 104 84 94 75 88Z"/></g><g class="td-sw2 two"><path class="dt" d="M146 160C146 140 144 126 138 112L143 110C150 126 153 142 153 160Z"/><path class="dp" d="M140 112C128 98 112 102 104 112C118 108 130 108 140 112C130 110 116 120 116 132C124 122 132 116 140 112C138 100 148 90 164 94C152 98 146 104 140 112C152 104 168 110 170 122C160 114 150 112 140 112Z"/></g>'];
  var day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), box = null, items = [];
  function pick() {
    var rs = app.reciters().filter(function (r) { return r.moshaf && r.moshaf.length; }); if (rs.length < 20 || !app.recItem) return [];
    var out = [], used = {};
    for (var i = 0; i < 40 && out.length < 3; i++) {
      var id = VOICES[(day * 3 + i) % VOICES.length], n = SURAHS[(day * 5 + i * 7) % SURAHS.length]; if (used[id] || used["s" + n]) continue;
      var it = app.recItem(id, n); if (!it) continue; used[id] = used["s" + n] = 1; out.push({ id: id, n: n, it: it });
    }
    return out;
  }
  function tilawa() {
    var host = $("#v-quran #qPick"), go = $("#qGo"); if (!host || !go || box) return;
    items = pick(); if (items.length < 2) return;
    box = document.createElement("section"); box.id = "dayTilawa"; box.setAttribute("aria-label", "تلاوة اليوم");
    box.innerHTML = '<div class="td-rail" role="list">' + items.map(function (x, i) {
      return '<article class="td-card c' + i + '" role="listitem" data-i="' + i + '"><svg class="td-art" viewBox="0 0 200 200" preserveAspectRatio="xMinYMax meet" aria-hidden="true">' + SCENES[(day + i) % 3] + '</svg><div class="td-tx"><small>تلاوة اليوم</small><h3>' + esc(x.it.title.replace(/^سورة /, "")) + '</h3><b>' + esc(x.it.sub) + '</b><span>' + esc(x.it.eyebrow) + '</span></div><div class="td-acts"><button type="button" class="td-play">اسمعها</button>' +
        '<button type="button" class="td-fav" data-fav-kind="reciter" data-fav-id="' + x.id + '" aria-pressed="' + app.isFav("reciter", x.id) + '" aria-label="' + esc(x.it.sub) + ' في المفضلة"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10C19.500 15.400 12 20 12 20z"/></svg></button></div></article>'; }).join("") +
      '</div><div class="td-dots" aria-hidden="true">' + items.map(function () { return "<i></i>"; }).join("") + "</div>";
    host.insertBefore(box, go);
    var rail = $(".td-rail", box), dotsEl = [].slice.call(box.querySelectorAll(".td-dots i")), cards = [].slice.call(rail.children), tick = 0;
    var at = function () { tick = 0; var m = rail.getBoundingClientRect(), c = m.left + m.width / 2, b = 0, bd = 1e9; cards.forEach(function (e, i) { var r = e.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - c); if (d < bd) { bd = d; b = i; } }); if (rail.scrollWidth - rail.clientWidth - Math.abs(rail.scrollLeft) < 4) b = cards.length - 1; if (Math.abs(rail.scrollLeft) < 4) b = 0; dotsEl.forEach(function (e, i) { e.classList.toggle("on", i === b); }); };
    rail.addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(at); }, { passive: true }); at();
    box.addEventListener("click", function (e) {
      var c = e.target.closest(".td-card"); if (!c) return; var x = items[+c.dataset.i];
      if (e.target.closest(".td-fav")) { app.toggleFav("reciter", x.id); paint(); return; }
      if (e.target.closest(".td-play")) { app.track("day_tilawa_play", { surah: x.n, reciter: x.it.sub }); app.playRec(x.id, x.n); }
    });
    paint(); app.onChange(paint);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { box.classList.toggle("off", !en[0].isIntersecting); }).observe(box);
  }
  function paint() {
    if (!box) return; var i = app.info();
    [].forEach.call(box.querySelectorAll(".td-card"), function (c) { var x = items[+c.dataset.i], on = !!(i.item && i.item.key === x.it.key && i.playing), b = $(".td-play", c); c.classList.toggle("on", on); b.textContent = on ? "إيقاف" : "اسمعها"; b.setAttribute("aria-label", (on ? "إيقاف " : "اسمع ") + x.it.title + " بصوت " + x.it.sub); $(".td-fav", c).setAttribute("aria-pressed", String(app.isFav("reciter", x.id))); });
  }
  document.addEventListener("sakina:favchange", paint);
  var tries = 0, wait = function () { if (location.hash !== "#quran" || box) return; tilawa(); if (!box && ++tries < 60) setTimeout(wait, 400); };
  wait(); addEventListener("hashchange", function () { tries = 0; wait(); });

  /* ---------- the ayah being recited, in the small player ---------- */
  var cap = $("#capOpen"), sub = $("#capSub"), line = null, was = "";
  document.addEventListener("sakina:nowayah", function (e) {
    if (!cap || !sub) return; var d = e.detail || {};
    if (!d.text) { if (line) line.hidden = true; cap.classList.remove("has-ayah"); was = ""; return; }
    if (!line) { line = document.createElement("small"); line.id = "capAyah"; line.setAttribute("aria-hidden", "true"); sub.after(line); }
    var k = d.surah + ":" + d.ayah; if (k === was) return; was = k;
    line.textContent = d.text + " ﴿" + ard(d.ayah) + "﴾"; line.hidden = false; cap.classList.add("has-ayah");
    if (!calm() && line.animate) line.animate([{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.3,1)" });
  });
})();
