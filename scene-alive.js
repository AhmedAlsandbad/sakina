/* Home scene, alive (Dec 24, his pick: all five ideas). Loaded by home-hub.js (Arabic) and
   en-home.js (English). The sky itself, its colours, birds and stars stay as they are.
   1. The headline follows the time of day, its words appearing one after another.
   2. The sun and the moon sit where the clock puts them.
   3. The hills and clouds move a little with scrolling and, where the phone allows it without
      asking, with tilting (never a permission prompt).
   4. The two buttons continue what you were doing: the radio you were listening to, the surah
      and ayah you were reading.
   5. The next prayer's card fills a ring as its time nears, and glows softly when it comes.
   6. Friday, from Thursday's Maghrib: a warmer scene, bakhoor smoke and a Friday headline.
   Reduced motion: no word reveal, no tilt, no glow, still smoke. */
(function () {
  "use strict";
  var sc = document.getElementById("hubScene"); if (!sc || sc.dataset.alive) return; sc.dataset.alive = "1";
  var EN = document.documentElement.lang === "en";
  var still = function () { return document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var read = function (k) { try { return JSON.parse(localStorage.getItem("sakina:" + k)); } catch (e) { return null; } };
  var AR_D = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return AR_D[d]; }); };
  var hp = document.getElementById("hubPrayers");

  /* 1. Headline by the time of day. */
  var LINES = EN ? {
    fajr: "Morning <em>light</em> with the Quran",
    duha: "A moment of <em>calm</em> with the Quran, every day",
    day: "A <em>quiet</em> pause in your day",
    asr: "A few <em>calm</em> minutes before Maghrib",
    maghrib: "End your day <em>with a verse</em>",
    isha: "A <em>peaceful</em> night with the Quran"
  } : {
    fajr: "صباح <em>النور</em> مع القرآن",
    duha: "لحظة <em>سكينة</em> مع القرآن، كل يوم",
    day: "استراحة <em>هادية</em> في نص يومك",
    asr: "دقايق <em>سكينة</em> قبل المغرب",
    maghrib: "ختام يومك <em>بآية</em>",
    isha: "ليلة <em>هادية</em> مع القرآن"
  };
  /* Friday (Dec 24, his ask): from Thursday's Maghrib to Friday's Maghrib the scene is warmer, with
     a little bakhoor smoke, and the headline speaks of Friday. */
  var FRI = EN ? {
    eve: "Friday <em>eve</em>, with al-Kahf",
    day: "Jumu'ah <em>Mubarak</em>",
    asr: "The <em>hour</em> of dua, before Maghrib"
  } : {
    eve: "ليلة <em>الجمعة</em> مع الكهف",
    day: "جمعة <em>مباركة</em>",
    asr: "تحرّى ساعة <em>الإجابة</em> قبل المغرب"
  };
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function jumuah() {
    if (window.sakinaJumuah) { var j = window.sakinaJumuah(); if (j || hp && hp.dataset.now) return j; }
    var T = times(), n = nowMin(), wd = WD[new Date().getDay()];
    /* Dec 24 (his note: it still opened on the plain night line, then switched to Friday): until
       the prayer times arrive, keep the Friday state the inline first-paint script chose, instead
       of switching it off for a moment. */
    if (T.Maghrib == null) return document.documentElement.dataset.jumuah || "";
    return wd === "Fri" && n < T.Maghrib ? "day" : wd === "Thu" && n >= T.Maghrib ? "eve" : "";
  }
  var smoke = null, stars = null;
  function friday() {
    var j = jumuah(), de = document.documentElement;
    de.classList.toggle("jumuah", !!j); sc.classList.toggle("jumuah", !!j);
    if (j && !smoke) { smoke = document.createElement("span"); smoke.className = "sc-bakhoor"; smoke.setAttribute("aria-hidden", "true"); smoke.innerHTML = "<i></i><i></i><i></i>"; sc.insertBefore(smoke, sc.firstChild.nextSibling); }
    if (smoke) smoke.hidden = !j;
    if (j && !stars) { stars = document.createElement("span"); stars.className = "sc-fri-stars"; stars.setAttribute("aria-hidden", "true"); sc.insertBefore(stars, smoke); }
    if (stars) stars.hidden = !j;
    return j;
  }
  var title = sc.querySelector(".scene-title"), shown = sc.dataset.hk || ""; /* the inline first-paint script already wrote this line */
  function headline() {
    if (!title || sc.classList.contains("touring")) return;
    var v = sc.dataset.sky, j = friday(), html = LINES[v], key = v;
    if (j) { key = j === "day" && v === "asr" ? "fri-asr" : "fri-" + j; html = j === "day" && v === "asr" ? FRI.asr : FRI[j]; }
    if (!html || shown === key) return;
    shown = key;
    var i = 0, out = html.split(/(<em>.*?<\/em>)/).map(function (part) {
      if (/^<em>/.test(part)) return '<em class="w" style="--i:' + (i++) + '">' + part.slice(4, -5) + "</em>";
      return part.split(/(\s+)/).map(function (w) { return /^\s*$/.test(w) ? w : '<span class="w" style="--i:' + (i++) + '">' + w + "</span>"; }).join("");
    }).join("");
    title.innerHTML = out;
    if (!still()) { title.classList.remove("reveal"); void title.offsetWidth; title.classList.add("reveal"); }
  }

  /* Times of today's prayers from the cards (data-t is "HH:MM", set by the page). */
  var mins = function (t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  function times() {
    var o = {}; if (!hp) return o;
    hp.querySelectorAll(".hp").forEach(function (el) { var m = mins(el.dataset.t); if (m != null) o[el.dataset.p] = m; });
    return o;
  }
  /* "Now" in the prayer city's own time, as the page wrote it (data-now, minutes), moved on by the time since. */
  var nowAt = 0, nowVal = null;
  if (hp) new MutationObserver(function () { nowVal = parseFloat(hp.dataset.now); nowAt = Date.now(); }).observe(hp, { attributes: true, attributeFilter: ["data-now"] });
  var nowMin = function () {
    if (nowVal == null && hp && hp.dataset.now) { nowVal = parseFloat(hp.dataset.now); nowAt = Date.now(); }
    if (nowVal != null && !isNaN(nowVal)) return (nowVal + (Date.now() - nowAt) / 60000) % 1440;
    var d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  };

  /* 2. Sun and moon by the clock. */
  function place() {
    if (sc.classList.contains("touring")) { sc.style.removeProperty("--sx"); sc.style.removeProperty("--sy"); return; }
    var T = times(), n = nowMin(), f, rise, set;
    rise = T.Fajr != null ? T.Fajr + 80 : 6 * 60; set = T.Maghrib != null ? T.Maghrib : 18 * 60;
    if (n >= rise && n <= set) f = (n - rise) / (set - rise);
    else { var a = set, b = rise + 1440, m = n < rise ? n + 1440 : n; f = (m - a) / (b - a); }
    f = Math.max(0, Math.min(1, f));
    sc.style.setProperty("--sx", Math.round(-50 + f * 250) + "px");
    sc.style.setProperty("--sy", Math.round(92 - Math.sin(Math.PI * f) * 128) + "px");
  }
  /* Dec 24 (his ask): no tap changes the scene, so the sun and moon show nothing on a tap. */

  /* 3. A little tilt, only where no permission is asked (iPhone asks, so it keeps the scroll movement). */
  if (!still() && "DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") {
    var raf = 0, gx = 0;
    addEventListener("deviceorientation", function (e) {
      if (e.gamma == null) return;
      gx = Math.max(-1, Math.min(1, e.gamma / 30));
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; sc.style.setProperty("--px", gx.toFixed(3)); });
    }, { passive: true });
  }

  /* 4. Buttons that continue where you were. */
  function buttons() {
    var hero = document.getElementById("hero"), lt = document.getElementById("sceneListenTx");
    var playing = hero && hero.classList.contains("playing");
    if (lt && !playing && read("lastStation") && document.documentElement.dataset.player !== "loading") lt.textContent = EN ? "Continue the radio" : "كمّل الإذاعة";
    var lr = read("lastRead"), a = sc.querySelector(".scene-acts .pill-ghost");
    if (!a) return;
    if (!a.dataset.href0) a.dataset.href0 = a.getAttribute("href") || "";
    /* Friday (his ask): from Thursday's Maghrib the second button is Surah al-Kahf, and «كمّل الكهف 13»
       when the last reading was in al-Kahf. It goes back to the mushaf after Friday's Maghrib. */
    if (jumuah()) {
      var inKahf = lr && lr.s === 18 && lr.a > 1 && lr.a < 110 && Date.now() - (lr.t || 0) < 2 * 864e5;
      var base = EN ? "/AhmedAlsandbad/sakina/audit-dec25/en/surahs/al-kahf/" : "/AhmedAlsandbad/sakina/audit-dec25/surahs/al-kahf/";
      a.setAttribute("href", base + (inKahf ? "#ayah-" + lr.a : ""));
      setLabel(a, EN ? (inKahf ? "Continue al-Kahf " + lr.a : "Surah al-Kahf") : (inKahf ? "كمّل الكهف " + ard(lr.a) : "سورة الكهف"),
        EN ? (inKahf ? "Continue Surah al-Kahf from ayah " + lr.a : "Read Surah al-Kahf") : (inKahf ? "كمّل سورة الكهف من الآية " + ard(lr.a) : "اقرأ سورة الكهف"));
      return;
    }
    if (a.getAttribute("href") !== a.dataset.href0) a.setAttribute("href", a.dataset.href0);
    if (!lr || !lr.s || Date.now() - (lr.t || 0) > 30 * 864e5) { setLabel(a, EN ? "Open the Quran" : "افتح المصحف", ""); return; }
    var name = (window.sakinaSurahName && window.sakinaSurahName(lr.s)) || "";
    var label = EN ? "Continue reading" : (name ? "كمّل " + name + (lr.a > 1 ? " " + ard(lr.a) : "") : "كمّل القراءة");
    setLabel(a, label, EN ? "Continue reading where you stopped" : (name ? "كمّل سورة " + name + (lr.a > 1 ? " من الآية " + ard(lr.a) : "") : "كمّل القراءة"));
  }
  function setLabel(a, label, aria) {
    var tn = null; a.childNodes.forEach(function (c) { if (c.nodeType === 3 && c.textContent.trim()) tn = c; });
    if (tn) { if (tn.textContent !== label) tn.textContent = label; } else a.appendChild(document.createTextNode(label));
    if (aria) a.setAttribute("aria-label", aria); else a.removeAttribute("aria-label");
  }

  /* 5. The next prayer's ring and the glow when a prayer comes. */
  var ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  function ring() {
    if (!hp) return;
    var T = times(), n = nowMin(), cards = {};
    hp.querySelectorAll(".hp").forEach(function (el) { cards[el.dataset.p] = el; });
    var marked = hp.querySelector(".hp.next"), nextK = null; ORDER.forEach(function (k) { if (!nextK && T[k] != null && T[k] > n) nextK = k; });
    if (marked && marked.dataset.p !== nextK) nextK = marked.dataset.p === "Fajr" && n > (T.Isha || 0) ? null : marked.dataset.p;
    var to = nextK ? T[nextK] : (T.Fajr != null ? T.Fajr + 1440 : null);
    var i = nextK ? ORDER.indexOf(nextK) : 0, prevK = ORDER[(i + 4) % 5];
    var from = T[prevK] != null ? (prevK === "Isha" && nextK === "Fajr" ? T.Isha - 1440 : T[prevK]) : null;
    if (!nextK) from = T.Isha;
    var nextCard = cards[nextK || "Fajr"];
    ORDER.forEach(function (k) { if (cards[k] && cards[k] !== nextCard) cards[k].style.removeProperty("--pr"); });
    if (nextCard && to != null && from != null && to > from) nextCard.style.setProperty("--pr", Math.max(0, Math.min(1, (n - from) / (to - from))).toFixed(3));
    ORDER.forEach(function (k) { var c = cards[k]; if (!c) return; var d = T[k] != null ? n - T[k] : -1; c.classList.toggle("arrived", d >= 0 && d < 10); });
  }

  function all() { headline(); place(); ring(); }
  all(); buttons();
  new MutationObserver(function () { headline(); place(); }).observe(sc, { attributes: true, attributeFilter: ["data-sky", "class"] });
  if (hp) new MutationObserver(function () { place(); ring(); headline(); buttons(); }).observe(hp, { subtree: true, attributes: true, attributeFilter: ["data-t", "class"] });
  /* Friday state is known only once prayer times arrive (app-core sets data-jumuah then): show the Friday line and the Kahf button at once, not on the next 30s tick. */
  new MutationObserver(function () { headline(); buttons(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-jumuah"] });
  var hero = document.getElementById("hero");
  if (hero) new MutationObserver(buttons).observe(hero, { attributes: true, attributeFilter: ["class"] });
  var ht = document.getElementById("heroTitle"); if (ht) new MutationObserver(buttons).observe(ht, { subtree: true, childList: true, characterData: true });
  setInterval(function () { if (!document.hidden) { place(); ring(); headline(); buttons(); } }, 30000);
})();
