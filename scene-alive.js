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

  /* 2. Sun and moon by the clock, riding the day's arc (Dec 25, his pick: «قوس الشمس»).
     One arc in the sky from Fajr to Isha, a dot for each prayer, the stretch already passed drawn
     solid in the colour of the hour. The sun crosses the horizon at sunrise and at Maghrib, so at
     Fajr and Isha it sits just under the hills, as it really does. After Isha the arc becomes the
     night, Isha to Fajr, with the moon on it and a small star where the last third of the night
     begins (for Qiyam). The arc is drawn inside the sky picture, so the hills and the parallax
     stay as they are. Reduced motion: no pulse or ripple, everything else the same. */
  var NS = "http://www.w3.org/2000/svg", art = sc.querySelector(".scene-art"), sunG = art && art.querySelector(".sun");
  var arc = null, YH = 152, H = 86, DEPTH = 16, X0 = EN ? 70 : 330, X1 = EN ? 330 : 70;
  var mk = function (tag, cls, parent) { var e = document.createElementNS(NS, tag); if (cls) e.setAttribute("class", cls); (parent || arc).appendChild(e); return e; };
  function buildArc() {
    if (arc || !art || !sunG) return;
    arc = document.createElementNS(NS, "g"); arc.setAttribute("class", "sc-arc"); arc.setAttribute("aria-hidden", "true");
    art.insertBefore(arc, sunG);
    mk("path", "arc-all"); mk("path", "arc-done");
    var dots = mk("g", "arc-dots");
    ORDER.forEach(function (k) { var c = mk("circle", "arc-dot", dots); c.setAttribute("r", "2.6"); c.dataset.p = k; });
    var q = mk("path", "arc-qiyam"); q.setAttribute("d", "M0-4.2L1.1-1.1 4.2 0 1.1 1.1 0 4.2-1.1 1.1-4.2 0-1.1-1.1z");
  }
  /* Point on the arc at 0..1 along it. g is the same moment measured from sunrise (0) to Maghrib (1). */
  /* Dec 25 (his iPhone at 20:23): on phones the arc gets its own band of sky between the buttons
     and the times, so no words ever sit on it and the moon is never hidden. The band's place is read
     from the page and turned into the picture's units (the picture fills the sky with "slice" from
     the bottom). Sun and moon are drawn a little smaller there. Wide screens keep the first layout. */
  var SK = 1;
  function fit() {
    if (!art) return false;
    var acts = sc.querySelector(".scene-acts"), nx = sc.querySelector(".scene-next") || sc.querySelector(".scene-cards");
    var w = sc.clientWidth, h = sc.clientHeight;
    var wide = window.innerWidth > 760, cards = sc.querySelector(".scene-cards");
    if (!acts || !nx || !w || !h || (wide && !cards)) { YH = 152; H = 86; DEPTH = 16; X0 = EN ? 70 : 330; X1 = EN ? 330 : 70; SK = 1; sc.classList.remove("arc-fit"); sc.style.removeProperty("--hd"); return false; }
    var r = sc.getBoundingClientRect(), s = Math.max(w / 400, h / 260), ox = (w - 400 * s) / 2, oy = h - 260 * s;
    /* Wide screens (his review item «desktop hero row»): the words keep their side, and the arc rides
       above the prayer times on the other side, so sky, arc and times read as one instrument and the
       track never crosses the headline. */
    var top = wide ? 28 : acts.getBoundingClientRect().bottom - r.top, bot = nx.getBoundingClientRect().top - r.top;
    if (bot - top < 100) return false;
    SK = wide ? 0.72 : 0.56;
    var rad = 18 * SK * s + 6;
    var uy = function (py) { return (py - oy) / s; }, ux = function (px) { return (px - ox) / s; };
    YH = uy(bot - rad); H = YH - uy(top + rad); DEPTH = Math.min(10, (rad - 6) / s);
    var m = 40; X0 = ux(EN ? m : w - m); X1 = ux(EN ? w - m : m);
    if (wide) { var cr = cards.getBoundingClientRect(), cl = cr.left - r.left + 16, crr = cr.right - r.left - 16; X0 = ux(EN ? cl : crr); X1 = ux(EN ? crr : cl); }
    /* The hills start about 164 down the picture; when the band's horizon sits lower, the hills
       move down with it, so the arc never runs behind them. */
    sc.style.setProperty("--hd", Math.max(0, Math.round(YH + 4 - 164)) + "px");
    sc.classList.add("arc-fit"); return true;
  }
  var fitKey = "";
  function refit() {
    var k = sc.clientWidth + "x" + sc.clientHeight + "x" + window.innerWidth;
    if (k === fitKey) return; fitKey = k; fit(); lastArc = "";
  }
  function pt(f, g, night) {
    var x = X0 + (X1 - X0) * f, y;
    if (night) y = YH - H * 0.86 * Math.sin(Math.PI * f);
    else if (g >= 0 && g <= 1) y = YH - H * Math.sin(Math.PI * g);
    else y = YH + DEPTH * Math.sin(Math.min(Math.PI / 2, (g < 0 ? -g : g - 1) * Math.PI / 0.3));
    return [x, y];
  }
  /* The track and its dots never go below the horizon (his iPhone, Dec 25 21:07: the end dots were half
     under the hills and the passed stretch ended in the air). The sun itself still sinks under it. */
  var arcY = function (y) { return Math.min(y, YH - 7); };
  function line(n0, n1, map) {
    var d = "", steps = 40;
    for (var i = 0; i <= steps; i++) { var p = map(n0 + (n1 - n0) * i / steps); d += (i ? "L" : "M") + p[0].toFixed(1) + " " + arcY(p[1]).toFixed(1); }
    return d;
  }
  /* A sky that changes through the day like the real one (Dec 25, his ask: «الصبح طيور والشمس وشروق
     وغروب ... كانها واقعيه»). The five fixed skies stay as the first paint; once the times are known
     the colours move smoothly between them by the minute: night, the first light before Fajr, a pink
     sunrise at Shurooq, a clear morning, a pale noon, warm Asr, a golden hour just before Maghrib, the
     red of Maghrib, then dusk deepening into night. Birds are out most in the morning and fly home
     at sunset; clouds thin out at night; the stars come out as dusk falls. */
  var PAL = {
    night: ["#0c1730", "#1b2c52", "#384870", "#f3e6c4", "#1c2745", "#141c34", "#0b1122", 1, .07, 0],
    fajr: ["#26345a", "#7b6f9a", "#f0b98a", "#ffd9a8", "#4a4f6e", "#343a58", "#1f2440", .35, .35, .7],
    rise: ["#3a4c7e", "#d98f86", "#ffc98f", "#ffcf8f", "#5d5a72", "#403f5a", "#26263e", .08, .5, 1],
    morn: ["#3f73a6", "#7eaacd", "#e3d3ab", "#fff4cf", "#6f8f88", "#4e6e67", "#2e4a45", 0, .8, .9],
    noon: ["#356a9c", "#6f9fc6", "#cfdde0", "#fffbe6", "#6c8b84", "#4b6a63", "#2c4742", 0, .9, .55],
    asr: ["#5d5486", "#c98a5e", "#f2c47c", "#ffe2a3", "#7d5d4c", "#5b4136", "#3a2a24", 0, .7, .55],
    gold: ["#4f4a80", "#d8875c", "#f7bf75", "#ffc98a", "#6e4c45", "#4e3532", "#2f2022", 0, .6, .9],
    magh: ["#352a52", "#ad5568", "#f19b5c", "#ffb877", "#4d3047", "#35223b", "#1f1527", .25, .45, .9],
    dusk: ["#1e2346", "#4a3a66", "#8a5a72", "#f3e6c4", "#2a2a48", "#1c1d36", "#10122a", .7, .2, 0]
  };
  var VARS = ["--s1", "--s2", "--s3", "--sun", "--h1", "--h2", "--h3", "--st", "--cl", "--bd"], tinted = false;
  function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
  function mixC(a, b, f) { var x = hex(a), y = hex(b); return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * f); }).join(",") + ")"; }
  function tint(n, F, R, D, A, M, I) {
    /* wait for the city's own clock (data-now), so the first tint is never the phone's time zone */
    if (sc.classList.contains("touring") || !(hp && hp.dataset.now)) return;
    var keys = [[F - 15, "night"], [F + 20, "fajr"], [R, "rise"], [R + 75, "morn"], [D, "noon"], [A, "asr"], [M - 25, "gold"], [M, "magh"], [M + (I - M) / 2, "dusk"], [I, "night"]];
    for (var j = 1; j < keys.length; j++) if (keys[j][0] <= keys[j - 1][0]) keys[j][0] = keys[j - 1][0] + 1;
    var a = keys[keys.length - 1], b = keys[0], f = 0;
    if (n >= keys[0][0] && n < keys[keys.length - 1][0]) {
      for (var i = 0; i < keys.length - 1; i++) if (n >= keys[i][0] && n < keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; f = (n - a[0]) / (b[0] - a[0]); break; }
    } else { a = b = ["", "night"]; }
    var pa = PAL[a[1]], pb = PAL[b[1]];
    if (!tinted) { sc.classList.add("sky-now"); requestAnimationFrame(function () { requestAnimationFrame(function () { sc.classList.remove("sky-now"); }); }); tinted = true; }
    VARS.forEach(function (v, k) { sc.style.setProperty(v, k < 7 ? mixC(pa[k], pb[k], f) : (pa[k] + (pb[k] - pa[k]) * f).toFixed(2)); });
  }

  var ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  var lastArc = "";
  function place() {
    if (sc.classList.contains("touring")) { sc.style.removeProperty("--sx"); sc.style.removeProperty("--sy"); return; }
    refit();
    var T = times(), n = nowMin();
    var F = T.Fajr != null ? T.Fajr : 300, I = T.Isha != null ? T.Isha : 1160, M = T.Maghrib != null ? T.Maghrib : 1080;
    var R = mins(hp && hp.dataset.rise); if (R == null || R <= F || R >= M) R = F + 80;
    var night = n >= I || n < F, p, mapT;
    if (!night) {
      mapT = function (t) { return pt((t - F) / (I - F), (t - R) / (M - R), false); };
      p = mapT(n);
    } else {
      var nS = I, nE = F + 1440, m = n < F ? n + 1440 : n;
      mapT = function (t) { return pt((t - nS) / (nE - nS), 0, true); };
      p = mapT(m);
    }
    /* The sun disc's centre is (96,132) in the picture and the crescent's about (101,119). */
    var cx = night ? 101 : 96, cy = night ? 119 : 132;
    sc.style.setProperty("--sx", Math.round(p[0] - cx) + "px");
    sc.style.setProperty("--sy", Math.round(p[1] - cy) + "px");
    sc.style.setProperty("--so", cx + "px " + cy + "px"); sc.style.setProperty("--sk", SK);
    tint(n, F, R, T.Dhuhr != null ? T.Dhuhr : (R + M) / 2, T.Asr != null ? T.Asr : M - 150, M, I);
    buildArc(); if (!arc) return;
    arc.classList.toggle("night", night);
    /* Sunrise and sunset glow (Dec 25, his ask: the day should feel real): a warm light spreads
       along the horizon around Shurooq and Maghrib, strongest at the moment itself. */
    var gl = art.querySelector(".sc-glow");
    if (!gl) {
      var defs = art.querySelector("defs") || art.insertBefore(document.createElementNS(NS, "defs"), art.firstChild);
      var rg = document.createElementNS(NS, "radialGradient"); rg.setAttribute("id", "scGlowG");
      [["0", "#ffd9a0", ".85"], [".45", "#f6a96b", ".35"], ["1", "#f6a96b", "0"]].forEach(function (st) {
        var e = document.createElementNS(NS, "stop"); e.setAttribute("offset", st[0]); e.setAttribute("stop-color", st[1]); e.setAttribute("stop-opacity", st[2]); rg.appendChild(e); });
      defs.appendChild(rg);
      gl = document.createElementNS(NS, "ellipse"); gl.setAttribute("class", "sc-glow"); gl.setAttribute("fill", "url(#scGlowG)");
      art.insertBefore(gl, arc);
    }
    var near = function (t) { return Math.max(0, 1 - Math.abs(n - t) / 45); }, gR = near(R), gM = near(M), gk = Math.max(gR, gM);
    if (gk > 0) { var gp = mapT(gR >= gM ? R : M); gl.setAttribute("cx", gp[0].toFixed(1)); gl.setAttribute("cy", YH.toFixed(1)); gl.setAttribute("rx", "150"); gl.setAttribute("ry", "46"); }
    gl.style.opacity = gk.toFixed(2);
    var key = (night ? "n" : "d") + F + "," + I + "," + M + "," + R;
    if (key !== lastArc) {
      lastArc = key;
      arc.querySelector(".arc-all").setAttribute("d", night ? line(I, F + 1440, mapT) : line(F, I, mapT));
      arc.querySelectorAll(".arc-dot").forEach(function (c) {
        var k = c.dataset.p, t = T[k], show = !night ? t != null : (k === "Isha" || k === "Fajr");
        c.style.display = show ? "" : "none"; if (!show) return;
        var q = night ? mapT(k === "Isha" ? I : F + 1440) : mapT(t);
        c.setAttribute("cx", q[0].toFixed(1)); c.setAttribute("cy", arcY(q[1]).toFixed(1));
      });
      var qs = arc.querySelector(".arc-qiyam");
      if (night) { var third = F + 1440 - (F + 1440 - M) / 3, qq = mapT(third); qs.setAttribute("transform", "translate(" + qq[0].toFixed(1) + " " + qq[1].toFixed(1) + ")"); }
      qs.style.display = night ? "" : "none";
    }
    arc.querySelector(".arc-done").setAttribute("d", night ? line(I, n < F ? n + 1440 : n, mapT) : line(F, n, mapT));
    var nextEl = hp && hp.querySelector(".hp.next"), nk = nextEl && nextEl.dataset.p;
    arc.querySelectorAll(".arc-dot").forEach(function (c) {
      var k = c.dataset.p, t = T[k];
      c.classList.toggle("past", !night ? t != null && t <= n : k === "Isha");
      c.classList.toggle("next", k === nk);
      var d = t != null ? n - t : -1; c.classList.toggle("arrived", d >= 0 && d < 10);
    });
    var qn = night ? F + 1440 - (F + 1440 - M) / 3 : 0, mm = n < F ? n + 1440 : n;
    arc.querySelector(".arc-qiyam").classList.toggle("on", night && mm >= qn);
  }
  /* Tap a prayer: a small glass note with its time and how long until it (or since it). The note
     links to the full prayer times, which a tap on the row used to open. */
  var tip = null, tipFor = "", tipTimer = 0;
  var dur = function (m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60), r = m % 60;
    return EN ? (h ? h + "h " : "") + r + "m" : (h ? ard(h) + " س " : "") + (r || !h ? ard(r) + " د" : "").trim(); };
  function hideTip() { if (tip) { tip.classList.remove("on"); tipFor = ""; } clearTimeout(tipTimer); }
  function showTip(el) {
    var wrap = document.getElementById("sceneCards") || hp.parentNode; if (!wrap) return;
    if (!tip) {
      tip = document.createElement("div"); tip.className = "hp-tip"; tip.setAttribute("role", "status");
      wrap.appendChild(tip);
      document.addEventListener("click", function (e) { if (tip && !tip.contains(e.target) && !hp.contains(e.target)) hideTip(); });
    }
    var k = el.dataset.p, T = times(), n = nowMin(), t = T[k];
    var name = (el.querySelector("b") || {}).textContent || "", at = (el.querySelector("span") || {}).textContent || "";
    var rest = "";
    if (t != null) {
      var ahead = t - n; if (el.classList.contains("next") && ahead < 0) ahead += 1440;
      rest = ahead > 0 ? (EN ? "in " + dur(ahead) : "باقي " + dur(ahead)) : (EN ? dur(-ahead) + " ago" : "عدّى عليها " + dur(-ahead));
    }
    tip.innerHTML = "<b></b><span></span><small></small><a></a>";
    var ic = { Fajr: '<path d="M3 17h18M6 17a6 6 0 0 1 12 0M12 7v2M5.6 10.6l1.4 1.4M18.4 10.6 17 12"/>',
      Dhuhr: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
      Asr: '<path d="M3 19h18"/><circle cx="12" cy="13" r="3.5"/><path d="M12 5v2M5.5 9.5 7 11M18.5 9.5 17 11"/>',
      Maghrib: '<path d="M3 17h18M7 17a5 5 0 0 1 10 0M12 13V7M9.5 9.5 12 7l2.5 2.5"/>',
      Isha: '<path d="M16.5 15.5A7 7 0 0 1 9 6a7 7 0 1 0 7.5 9.5z"/>' }[k];
    tip.querySelector("b").textContent = name;
    if (ic) tip.querySelector("b").insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24" aria-hidden="true">' + ic + "</svg>"); tip.querySelector("span").textContent = at;
    if (sc.classList.contains("ramadan-now") && (k === "Maghrib" || k === "Fajr")) rest = (k === "Maghrib" ? (EN ? "Iftar · " : "الإفطار · ") : (EN ? "Suhoor ends · " : "الإمساك · ")) + rest;
    tip.querySelector("small").textContent = rest;
    var a = tip.querySelector("a"); a.href = "#prayer"; a.textContent = EN ? "All times ›" : "كل المواقيت ‹";
    var wr = wrap.getBoundingClientRect(), er = el.getBoundingClientRect();
    var x = er.left + er.width / 2 - wr.left;
    tip.style.setProperty("--tx", Math.round(x) + "px");
    tip.style.top = Math.round(er.top - wr.top) + "px";
    tip.classList.remove("on"); void tip.offsetWidth; tip.classList.add("on"); tipFor = k;
    var tw = tip.offsetWidth, half = tw / 2, minX = half + 6, maxX = wr.width - half - 6;
    tip.style.setProperty("--tx", Math.round(Math.max(minX, Math.min(maxX, x))) + "px");
    tip.style.setProperty("--ax", Math.round(x - Math.max(minX, Math.min(maxX, x))) + "px");
    clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 5000);
    if (window.sakinaApp && window.sakinaApp.track) window.sakinaApp.track("prayer_tip", { p: k });
  }
  if (hp) hp.addEventListener("click", function (e) {
    var el = e.target.closest(".hp"); if (!el) return;
    e.preventDefault();
    if (tipFor === el.dataset.p) { hideTip(); return; }
    showTip(el);
  });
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
      var base = EN ? "/en/surahs/al-kahf/" : "/surahs/al-kahf/";
      a.setAttribute("href", base + (inKahf ? "#ayah-" + lr.a : ""));
      setLabel(a, EN ? (inKahf ? "Al-Kahf · ayah " + lr.a : "Surah al-Kahf") : (inKahf ? "كمّل الكهف · آية " + ard(lr.a) : "سورة الكهف"),
        EN ? (inKahf ? "Continue Surah al-Kahf from ayah " + lr.a : "Read Surah al-Kahf") : (inKahf ? "كمّل سورة الكهف من الآية " + ard(lr.a) : "اقرأ سورة الكهف"));
      return;
    }
    if (a.getAttribute("href") !== a.dataset.href0) a.setAttribute("href", a.dataset.href0);
    if (!lr || !lr.s || Date.now() - (lr.t || 0) > 30 * 864e5) { setLabel(a, EN ? "Open the Quran" : "افتح المصحف", ""); return; }
    var name = (window.sakinaSurahName && window.sakinaSurahName(lr.s)) || "";
    /* Dec 25 (his question «ايه كمل الملك ٢ دي»): say what the number is, «كمّل الملك · آية ٢». */
    var label = EN ? "Continue reading" : (name ? "كمّل " + name + (lr.a > 1 ? " · آية " + ard(lr.a) : "") : "كمّل القراءة");
    setLabel(a, label, EN ? "Continue reading where you stopped" : (name ? "كمّل سورة " + name + (lr.a > 1 ? " من الآية " + ard(lr.a) : "") : "كمّل القراءة"));
  }
  function setLabel(a, label, aria) {
    var tn = null; a.childNodes.forEach(function (c) { if (c.nodeType === 3 && c.textContent.trim()) tn = c; });
    if (tn) { if (tn.textContent !== label) tn.textContent = label; } else a.appendChild(document.createTextNode(label));
    if (aria) a.setAttribute("aria-label", aria); else a.removeAttribute("aria-label");
  }

  /* 5. The next prayer's ring and the glow when a prayer comes. */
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

  /* Quiet bars while the times load (no dashes jumping to numbers). */
  function waiting() { if (hp) hp.classList.toggle("hp-wait", !hp.querySelector(".hp[data-t]")); }
  /* Ramadan (Dec 25, his ask to build it now): from the first night of Ramadan the crescent in the sky
     is tonight's real moon, growing night by night, and a fine garland of small 8-point stars hangs
     across the top of the sky. A new Hijri day starts at Maghrib, so after Maghrib it is already the
     next night. Before Ramadan nothing here shows. Test with ?today=YYYY-MM-DD (season.js keeps it). */
  var HF = null; try { HF = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { month: "numeric", day: "numeric" }); } catch (e) {}
  function hijriNight() {
    if (!HF) return null;
    var d = new Date(), o = (location.search.match(/today=(\d{4}-\d{2}-\d{2})/) || [])[1] || null; if (!o) try { o = sessionStorage.getItem("sakina:today"); } catch (e) {}
    if (o && /^\d{4}-\d{2}-\d{2}$/.test(o)) { var p = o.split("-"); d.setFullYear(+p[0], +p[1] - 1, +p[2]); }
    var T = times(); if (T.Maghrib != null && nowMin() >= T.Maghrib) d = new Date(d.getTime() + 864e5);
    var r = {}; HF.formatToParts(d).forEach(function (x) { r[x.type] = +x.value; }); return r;
  }
  var garland = null;
  function ramadan() {
    var h = hijriNight(), on = !!(h && h.month === 9);
    sc.classList.toggle("ramadan-now", on);
    if (!art) return;
    var hil = art.querySelector(".hilal");
    if (hil && !hil.dataset.d0) hil.dataset.d0 = hil.getAttribute("d");
    if (!on) { if (hil && hil.dataset.d0) hil.setAttribute("d", hil.dataset.d0); if (garland) garland.style.display = "none"; return; }
    var day = Math.max(1, Math.min(30, h.day)), ph = Math.max(0.05, Math.min(0.95, day / 29.53)) * 2 * Math.PI, k = Math.cos(ph), rx = Math.abs(k) * 17, wax = ph < Math.PI;
    var cx = 101, cy = 119, R = 17;
    if (hil) hil.setAttribute("d", "M" + cx + " " + (cy - R) + "A" + R + " " + R + " 0 0 " + (wax ? 1 : 0) + " " + cx + " " + (cy + R) + "A" + rx.toFixed(2) + " " + R + " 0 0 " + (wax ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)) + " " + cx + " " + (cy - R) + "Z");
    if (!garland) {
      garland = document.createElementNS(NS, "g"); garland.setAttribute("class", "sc-garland"); garland.setAttribute("aria-hidden", "true");
      var cord = document.createElementNS(NS, "path"); cord.setAttribute("class", "gl-cord"); cord.setAttribute("d", "M40 6Q120 34 200 14T360 8"); garland.appendChild(cord);
      [[70, 17, 6], [104, 24, 9], [140, 25, 5], [176, 20, 8], [214, 13, 6], [250, 12, 9], [288, 14, 5], [326, 10, 7]].forEach(function (g, i) {
        var y = g[1] + g[2], st = document.createElementNS(NS, "path");
        st.setAttribute("class", "gl-star"); st.style.setProperty("--i", i);
        st.setAttribute("d", "M" + g[0] + " " + (y - 3.4) + "l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z");
        var th = document.createElementNS(NS, "path"); th.setAttribute("class", "gl-cord"); th.setAttribute("d", "M" + g[0] + " " + g[1] + "V" + (y - 3.4));
        garland.appendChild(th); garland.appendChild(st);
      });
      var anchor = art.querySelector(".lanterns") || sunG; art.insertBefore(garland, anchor);
    }
    garland.style.display = "";
  }
  /* A fuller night sky (Dec 25, his ask: the sky should show its stars and motion): more small
     stars, each twinkling at its own slow pace. Same layer as the first stars, so they show only
     when the sky is dark and stay still under reduced motion. */
  (function moreStars() {
    var g = art && art.querySelector(".stars"); if (!g || g.dataset.more) return; g.dataset.more = "1";
    var seed = 7, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (var i = 0; i < 22; i++) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", (8 + rnd() * 384).toFixed(1)); c.setAttribute("cy", (6 + rnd() * 132).toFixed(1));
      c.setAttribute("r", (0.35 + rnd() * 0.6).toFixed(2));
      c.style.animationDuration = (3.2 + rnd() * 4).toFixed(1) + "s"; c.style.animationDelay = (rnd() * 4).toFixed(1) + "s";
      g.appendChild(c);
    }
  })();
  /* A second, farther flock that crosses the other way, slower and smaller (it fades with the
     same light as the first, so it's there in the morning and on the way home at sunset). */
  (function moreBirds() {
    var b = art && art.querySelector(".birds"); if (!b || art.querySelector(".birds.b2")) return;
    var g = document.createElementNS(NS, "g"); g.setAttribute("class", "birds b2");
    ["M0 0q2-2 4 0q2-2 4 0", "M10 -4q1.6-1.6 3.2 0q1.6-1.6 3.2 0", "M6 5q1.5-1.5 3 0q1.5-1.5 3 0", "M18 2q1.4-1.4 2.8 0q1.4-1.4 2.8 0"].forEach(function (d) {
      var e = document.createElementNS(NS, "path"); e.setAttribute("d", d); g.appendChild(e); });
    b.parentNode.insertBefore(g, b.nextSibling);
  })();
  /* Life in the sky (Dec 25, his idea: «عصفور نايم واقف علي غصن شجره ... والصبح الطيور بتطير وبالليل
     نايمه والمغرب بتروح تسكن»). A branch reaches in from the side where the day's arc ends, swaying a
     little in a soft breeze. A small bird lives on it by the city's prayer times: awake on the branch
     at Fajr, it flies off soon after Shurooq, comes home a little before Maghrib, and sleeps from just
     after Maghrib until Fajr, head tucked, breathing slowly. Around it, kept quiet: the minaret's
     lantern glows for two minutes at each adhan, the mosque and two small houses light their windows
     after Maghrib and dim late at night, a thin mist lies on the horizon at Fajr and lifts as the sun
     climbs, and in Ramadan a small fanous hangs from the branch. Motion is transform and opacity only,
     eased out; it all pauses when the sky is off-screen or the tab is hidden; with reduced motion the
     scene is the same picture, standing still. The path of the arc also passes behind the moon now,
     a small gap is cut in it around the moon (his iPhone, Dec 25 22:22). */
  var lifeEl = null, birdState = "", birdT = 0;
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e); return e;
  }
  function buildLife() {
    if (lifeEl || !art) return;
    var defs = art.querySelector("defs") || art.insertBefore(document.createElementNS(NS, "defs"), art.firstChild);
    var mg = el("radialGradient", { id: "scMistG" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff4e6", "stop-opacity": ".55" }, mg); el("stop", { offset: "1", "stop-color": "#fff4e6", "stop-opacity": "0" }, mg);
    var ag = el("radialGradient", { id: "scAdhanG" }, defs);
    el("stop", { offset: "0", "stop-color": "#ffe3a3", "stop-opacity": ".95" }, ag); el("stop", { offset: "1", "stop-color": "#f6cf7e", "stop-opacity": "0" }, ag);
    var mk2 = el("mask", { id: "scArcMask", maskUnits: "userSpaceOnUse", x: "-200", y: "-200", width: "800", height: "700" }, defs);
    el("rect", { x: "-200", y: "-200", width: "800", height: "700", fill: "#fff" }, mk2);
    el("circle", { class: "arc-hole", cx: "-99", cy: "-99", r: "0", fill: "#000" }, mk2);
    /* mist on the horizon, in front of the far sky and behind the hills */
    var ly1 = art.querySelector(".ly1");
    var mist = el("g", { class: "sc-mist", "aria-hidden": "true" });
    el("ellipse", { class: "ms1", cx: "120", cy: "160", rx: "170", ry: "16", fill: "url(#scMistG)" }, mist);
    el("ellipse", { class: "ms2", cx: "300", cy: "166", rx: "150", ry: "13", fill: "url(#scMistG)" }, mist);
    if (ly1) art.insertBefore(mist, ly1); else art.appendChild(mist);
    /* the minaret's lantern, the mosque's windows and two small houses, on the nearest hills */
    var ly3 = art.querySelector(".ly3");
    if (ly3) {
      el("rect", { class: "h3", x: "262", y: "215", width: "12", height: "10" }, ly3);
      el("path", { class: "h3", d: "M260.5 215.5 268 210l7.5 5.5z" }, ly3);
      el("rect", { class: "h3", x: "279", y: "212", width: "10", height: "13" }, ly3);
      var win = el("g", { class: "sc-win" }, ly3);
      [[210.2, 216.4], [216.7, 214.6], [223.2, 216.4], [265, 218.4], [269.6, 218.4], [282.2, 215.6], [282.2, 220.2]].forEach(function (q, i) {
        el("rect", { x: q[0], y: q[1], width: "2.4", height: "3.4", rx: i < 3 ? "1.2" : ".4", style: "--wd:" + (i * 0.37).toFixed(2) + "s" }, win); });
      var ad = el("g", { class: "sc-adhan" }, ly3);
      el("circle", { cx: "236", cy: "200", r: "11", fill: "url(#scAdhanG)" }, ad);
      el("circle", { class: "ad-core", cx: "236", cy: "200", r: "1.3" }, ad);
    }
    /* the branch and its bird, drawn in screen pixels and scaled in by placeLife() */
    var tree = el("g", { class: "sc-tree", "aria-hidden": "true" }), sw = el("g", { class: "tr-sway" }, tree);
    el("path", { class: "tr-limb", d: "M-8-6C14-4 34 2 56 3C74 4 92 8 112 16C94 12 74 10 56 9C34 8 14 6-8 6Z" }, sw);
    el("path", { class: "tr-twig", d: "M40 5C46-4 52-10 62-14M78 8C82 11 85 15 87 19M96 12C102 8 108 6 116 6M20 0C24-6 28-10 34-13" }, sw);
    var lv = el("g", { class: "tr-leaves" }, sw);
    [[62, -14, -30], [55, -9, -64], [66, -8, 14], [87, 19, 70], [83, 13, 30], [116, 6, 0], [108, 3, -42], [34, -13, -40], [28, -9, -78], [100, 17, 34], [12, 6, 50], [74, 12, 70]].forEach(function (q) {
      el("path", { d: "M0 0c3-3.2 8-3.2 11 0c-3 3.2-8 3.2-11 0z", transform: "translate(" + q[0] + " " + q[1] + ") rotate(" + q[2] + ")" }, lv); });
    var fan = el("g", { class: "tr-fanous" }, sw);
    el("path", { class: "tr-twig", d: "M98 14v12" }, fan);
    el("use", { href: "#scLan", x: "92", y: "25", width: "12", height: "20" }, fan);
    var bird = el("g", { class: "tr-bird", transform: "translate(58 3.4)" }, sw);
    var zz = el("g", { class: "b-sleep" }, bird);
    el("path", { class: "b-body", d: "M-6-4l-6.5 2.2 5.6 1z" }, zz);
    el("ellipse", { class: "b-body b-breathe", cx: "0", cy: "-5.4", rx: "7", ry: "6" }, zz);
    el("circle", { class: "b-body", cx: "4.2", cy: "-9.4", r: "3.6" }, zz);
    el("path", { class: "b-eye", d: "M3.8-9.8q1.3.9 2.6 0" }, zz);
    var aw = el("g", { class: "b-awake" }, bird);
    el("path", { class: "b-body", d: "M-5.6-3.4-13-.6l6.2.2z" }, aw);
    el("ellipse", { class: "b-body", cx: "-.6", cy: "-5.4", rx: "6.6", ry: "5.2", transform: "rotate(-12 -.6 -5.4)" }, aw);
    el("circle", { class: "b-body b-head", cx: "4.8", cy: "-11.8", r: "3.4" }, aw);
    el("path", { class: "b-beak", d: "M8-12.6l3.2.8-3.2.9z" }, aw);
    el("circle", { class: "b-dot", cx: "5.9", cy: "-12.6", r: ".75" }, aw);
    el("path", { class: "b-leg", d: "M-1.2 0v-1.6M2 0v-1.6" }, aw);
    var fly = el("g", { class: "b-fly" }, bird);
    el("path", { class: "b-wing", d: "M-9-6q4.5-6 9 0q4.5-6 9 0" }, fly);
    el("ellipse", { class: "b-body", cx: "0", cy: "-5.6", rx: "3.4", ry: "2.4" }, fly);
    art.appendChild(tree);
    lifeEl = tree;
  }
  function placeLife() {
    if (!lifeEl) return;
    var w = sc.clientWidth, h = sc.clientHeight; if (!w || !h) return;
    var s = Math.max(w / 400, h / 260), ox = (w - 400 * s) / 2, oy = h - 260 * s, r = sc.getBoundingClientRect();
    var wide = window.innerWidth > 760, acts = sc.querySelector(".scene-acts");
    var py = wide ? 44 : (acts ? acts.getBoundingClientRect().bottom - r.top + 12 : h * 0.34), px = EN ? w : 0, k = wide ? 1.3 : 1.15;
    var f = k / s;
    lifeEl.setAttribute("transform", "translate(" + ((px - ox) / s).toFixed(1) + " " + ((py - oy) / s).toFixed(1) + ") scale(" + (EN ? -f : f).toFixed(4) + " " + f.toFixed(4) + ")");
    /* the mist follows the horizon the arc was fitted to */
    var ms = art.querySelector(".sc-mist"); if (ms) ms.setAttribute("transform", "translate(0 " + (YH - 158).toFixed(1) + ")");
  }
  function cutArc() {
    var hole = art && art.querySelector(".arc-hole"), moon = art && art.querySelector(".moon"); if (!hole || !arc) return;
    if (!arc.getAttribute("mask")) arc.setAttribute("mask", "url(#scArcMask)");
    var on = moon && arc.classList.contains("night") && parseFloat(getComputedStyle(moon).opacity) > .05;
    if (!on) { hole.setAttribute("r", "0"); return; }
    var mb = moon.getBoundingClientRect(), m = arc.getScreenCTM(); if (!m || !mb.width) return;
    var inv = m.inverse(), P = function (x, y) { var q = art.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(inv); };
    var c = P(mb.left + mb.width / 2, mb.top + mb.height / 2), e = P(mb.left + mb.width / 2 + Math.max(mb.width, mb.height) / 2, mb.top + mb.height / 2);
    hole.setAttribute("cx", c.x.toFixed(1)); hole.setAttribute("cy", c.y.toFixed(1));
    hole.setAttribute("r", (Math.abs(e.x - c.x) + 3).toFixed(1));
  }
  function life() {
    if (!art || sc.classList.contains("touring")) return;
    buildLife(); placeLife();
    var T = times(), n = nowMin();
    var F = T.Fajr != null ? T.Fajr : 300, I = T.Isha != null ? T.Isha : 1160, M = T.Maghrib != null ? T.Maghrib : 1080;
    var R = mins(hp && hp.dataset.rise); if (R == null || R <= F || R >= M) R = F + 80;
    var ready = !!(hp && hp.dataset.now);
    /* the bird */
    var want = n >= F && n < R + 20 ? "awake" : n >= R + 20 && n < M - 15 ? "away" : n >= M - 15 && n < M + 30 ? "awake" : "sleep";
    if (ready && want !== birdState) {
      var live = birdState && !still();
      sc.classList.remove("tb-awake", "tb-away", "tb-sleep", "tb-leave", "tb-arrive");
      clearTimeout(birdT);
      if (live && want === "away") { sc.classList.add("tb-leave"); birdT = setTimeout(function () { sc.classList.remove("tb-leave"); sc.classList.add("tb-away"); }, 1900); }
      else if (live && birdState === "away") { sc.classList.add("tb-arrive"); birdT = setTimeout(function () { sc.classList.remove("tb-arrive"); sc.classList.add("tb-" + want); }, 2300); }
      else sc.classList.add("tb-" + want);
      birdState = want;
    }
    /* the adhan lantern: two minutes from each prayer's time */
    var adhan = ORDER.some(function (k) { var t = T[k]; return t != null && n >= t && n < t + 2; });
    sc.classList.toggle("adhan-now", ready && adhan);
    /* windows: lit after Maghrib, most go dark late at night, none by day */
    var wl = !ready ? 0 : (n >= M + 5 || n < F) ? ((n >= 1410 || n < F) ? .35 : 1) : 0;
    var win = art.querySelector(".sc-win"); if (win) win.style.opacity = wl;
    /* mist: gathers before Fajr, thickest from a little after Fajr to Shurooq, gone an hour after */
    var mo = !ready ? 0 : n < F - 20 || n > R + 70 ? 0 : n < F + 20 ? (n - (F - 20)) / 40 : n <= R ? 1 : 1 - (n - R) / 70;
    var ms = art.querySelector(".sc-mist"); if (ms) ms.style.opacity = Math.max(0, Math.min(1, mo)).toFixed(2);
    cutArc();
  }
  /* pause every loop in the sky while it can't be seen */
  (function pauseOff() {
    var vis = true, setP = function () { sc.classList.toggle("sc-paused", document.hidden || !vis); };
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; setP(); }).observe(sc);
    document.addEventListener("visibilitychange", setP);
  })();
  var _place = place;
  place = function () { _place(); life(); };
  function all() { waiting(); headline(); place(); ring(); ramadan(); }
  all(); buttons();
  new MutationObserver(function () { headline(); place(); }).observe(sc, { attributes: true, attributeFilter: ["data-sky", "class"] });
  if (hp) new MutationObserver(function () { waiting(); place(); ring(); headline(); buttons(); ramadan(); }).observe(hp, { subtree: true, attributes: true, attributeFilter: ["data-t", "data-rise", "class"] });
  /* Friday state is known only once prayer times arrive (app-core sets data-jumuah then): show the Friday line and the Kahf button at once, not on the next 30s tick. */
  new MutationObserver(function () { headline(); buttons(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-jumuah"] });
  var hero = document.getElementById("hero");
  if (hero) new MutationObserver(buttons).observe(hero, { attributes: true, attributeFilter: ["class"] });
  var ht = document.getElementById("heroTitle"); if (ht) new MutationObserver(buttons).observe(ht, { subtree: true, childList: true, characterData: true });
  /* At night on phones the sky also runs up behind the header and the basmala: the scene is pulled up
     by the height above it (measured), and the header goes clear while the page is at the top. */
  var de = document.documentElement;
  function skyUp() {
    de.classList.remove("sky-up");
    if (window.innerWidth > 760 || !sc.offsetParent) return;
    var pull = Math.round(sc.getBoundingClientRect().top + window.scrollY);
    if (pull > 0 && pull < 280) { de.style.setProperty("--pull", pull + "px"); de.classList.add("sky-up"); }
  }
  var atTop = function () { de.classList.toggle("at-top", window.scrollY < 8); };
  window.addEventListener("scroll", atTop, { passive: true }); atTop();
  skyUp();
  /* Any change in the sky's size (theme switch, the times arriving, fonts) re-fits the arc. */
  if (window.ResizeObserver) new ResizeObserver(function () { place(); }).observe(sc);
  new MutationObserver(function () { setTimeout(function () { skyUp(); fitKey = ""; place(); }, 40); }).observe(de, { attributes: true, attributeFilter: ["data-theme"] });
  var rzT = 0; window.addEventListener("resize", function () { clearTimeout(rzT); rzT = setTimeout(function () { skyUp(); place(); }, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { skyUp(); fitKey = ""; place(); });
  window.addEventListener("hashchange", function () { setTimeout(function () { skyUp(); fitKey = ""; place(); }, 60); });
  setInterval(function () { if (!document.hidden) { place(); ring(); headline(); buttons(); ramadan(); } }, 30000);
})();
