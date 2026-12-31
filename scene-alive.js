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
    duha: "لحظة <em>سكينة</em> مع القرآن، كل يوم",
    day: "استراحة <em>هادية</em> في نص يومك",
    asr: "دقايق <em>سكينة</em> قبل المغرب",
    maghrib: "ختام يومك <em>بآية</em>",
    isha: "ليلة <em>هادية</em> مع القرآن"
  };
  /* Friday (Dec 24, his ask): from Thursday's Maghrib to Friday's Maghrib the scene is warmer, with
     a little bakhoor smoke, and the headline speaks of Friday. */
  var FRI = EN ? {
    eve: "Friday <em>eve</em>⁠, with al-Kahf",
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
    /* the line that is there when the page opens shows at once (it is the largest text the visitor sees
       first, so it must not wait on an animation); later changes, like Maghrib or Friday, still reveal word by word */
    if (!still() && performance.now() > 3000) { title.classList.remove("reveal"); void title.offsetWidth; title.classList.add("reveal"); }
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
    ORDER.forEach(function (k) { var c = mk("circle", "arc-dot", dots); c.setAttribute("r", "1.7"); c.dataset.p = k; });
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
    /* Dec 25 (his iPhone 23:19): the tree stands on the side where the day ends (Isha), so the arc
       ends short of it there and its last dot never touches the trunk or the leaves. */
    var m = 40, tm = Math.round(Math.min(124, Math.max(100, w * 0.27)));
    X0 = ux(EN ? m : w - m); X1 = ux(EN ? w - tm : tm);
    if (wide) { var cr = cards.getBoundingClientRect(), cl = cr.left - r.left + 16, crr = cr.right - r.left - 16; X0 = ux(EN ? cl : crr); X1 = ux(EN ? Math.min(crr, w - 132) : Math.max(cl, 132)); }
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
  /* Dec 27 (row 55): the track eases into the horizon instead of meeting it at a corner, so it reads as one smooth arc */
  var arcY = function (y) { var c = YH - 7, k = 3.2, x = (c - y) / k; return c - k * (x > 30 ? x : Math.log(1 + Math.exp(x))); };
  function line(n0, n1, map) {
    var d = "", steps = 96;
    for (var i = 0; i <= steps; i++) { var p = map(n0 + (n1 - n0) * i / steps); d += (i ? "L" : "M") + p[0].toFixed(1) + " " + arcY(p[1]).toFixed(1); }
    return d;
  }
  /* A sky that changes through the day like the real one (Dec 25, his ask: «الصبح طيور والشمس وشروق
     وغروب ... كانها واقعيه»). The five fixed skies stay as the first paint; once the times are known
     the colours move smoothly between them by the minute: night, the first light before Fajr, a pink
     sunrise at Shurooq, a clear morning, a pale noon, warm Asr, a golden hour just before Maghrib, the
     red of Maghrib, then dusk deepening into night. Birds are out most in the morning and fly home
     at sunset; clouds thin out at night; the stars come out as dusk falls. */
  /* Dec 27 (row 55): a warm sun with a soft glow that fades out, in place of a pale disc inside a flat ring */
  (function () { var defs = art && art.querySelector("defs"), gl = art && art.querySelector(".sun-glow"); if (!defs || !gl || art.querySelector("#scSunG")) return;
    var g = document.createElementNS(NS, "radialGradient"); g.setAttribute("id", "scSunG");
    [["0", ".95"], [".38", ".45"], [".7", ".14"], ["1", "0"]].forEach(function (q) { var st = document.createElementNS(NS, "stop"); st.setAttribute("offset", q[0]); st.setAttribute("stop-color", "var(--sun)"); st.setAttribute("style", "stop-color:var(--sun)"); st.setAttribute("stop-opacity", q[1]); g.appendChild(st); });
    defs.appendChild(g); gl.setAttribute("r", "46"); gl.setAttribute("fill", "url(#scSunG)"); gl.classList.add("sun-glow2"); })();
  var SLOTS = null;
  var PAL = {
    night: ["#0c1730", "#1b2c52", "#384870", "#f3e6c4", "#1c2745", "#141c34", "#0b1122", 1, .07, 0],
    fajr: ["#26345a", "#7b6f9a", "#f0b98a", "#ffd9a8", "#4a4f6e", "#343a58", "#1f2440", .35, .35, .7],
    rise: ["#3a4c7e", "#d98f86", "#ffc98f", "#ffcf8f", "#5d5a72", "#403f5a", "#26263e", .08, .5, 1],
    morn: ["#3f73a6", "#7eaacd", "#e8d9b0", "#ffd98a", "#86a98f", "#5f8a6d", "#3f6550", 0, .8, .9],
    noon: ["#356a9c", "#6f9fc6", "#d4e0df", "#ffe7a6", "#83a48c", "#5c8569", "#3d614d", 0, .9, .55],
    asr: ["#5d5486", "#c98a5e", "#f2c47c", "#ffe2a3", "#7d5d4c", "#5b4136", "#3a2a24", 0, .7, .55],
    gold: ["#4f4a80", "#d8875c", "#f7bf75", "#ffc98a", "#6e4c45", "#4e3532", "#2f2022", 0, .6, .9],
    magh: ["#352a52", "#ad5568", "#f19b5c", "#ffb877", "#4d3047", "#35223b", "#1f1527", .25, .45, .9],
    dusk: ["#1e2346", "#4a3a66", "#8a5a72", "#f3e6c4", "#2a2a48", "#1c1d36", "#10122a", .7, .2, 0]
  };
  (function () { var cl = art && art.querySelector(".clouds"); if (!cl || cl.querySelector(".cl4")) return;
    var g = document.createElementNS(NS, "g"); g.setAttribute("class", "cl cl4");
    g.innerHTML = '<path d="M176 38c-5 0-6-6-1-7 1.6-5 8-6 11-2.6 2.6-5 10-4.6 12 .8 4.4-.8 7 3.4 5 6.8 2 1.6 0 3.4-2 3.4-8.6 1-17.6 1-25-1.4z"/>';
    cl.appendChild(g); })();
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
    /* The sun shows only while it is up: it fades in over the minutes around Shurooq and out just after
       Maghrib, so it never sits peeking over the hills from Fajr to Shurooq or from Maghrib to Isha
       (Dec 26 check: a pale half disc stayed on the horizon until Isha). */
    var sv = night ? 0 : n < R - 4 ? 0 : n < R + 4 ? (n - (R - 4)) / 8 : n <= M + 4 ? 1 : n < M + 16 ? 1 - (n - M - 4) / 12 : 0;
    sc.style.setProperty("--sv", sv.toFixed(2));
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
    var ic = LP_ICON[k]; /* row 139: the same five drawings as on the strip (the tip had older ones), one identity */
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
    if (lt && !playing && read("lastStation") && document.documentElement.dataset.player !== "loading") lt.textContent = EN ? "Play the radio" : "شغّل الإذاعة";
    var a = sc.querySelector(".scene-acts .pill-ghost");
    if (!a) return;
    if (!a.dataset.href0) a.dataset.href0 = a.getAttribute("href") || "";
    /* Friday (his ask): from Thursday's Maghrib the second button is Surah al-Kahf, and «كمّل الكهف 13»
       when the last reading was in al-Kahf. It goes back to the mushaf after Friday's Maghrib. */
    /* Dec 26 (his notes «التكملة مكررة», then «خلي في تنوع»): «كمّل» lives only in the card under the scene. This
       button opens something of the site's that fits the hour in the visitor's city: adhkar after an adhan, morning and
       evening adhkar, a short recitation, the memory quiz, the ruqyah, the sleep adhkar or Quran before sleep, al-Kahf on
       Friday, the khatma plan at midday in Ramadan. It alternates by day and holds still within a slot. */
    if (!window.sakinaHourPick) return;
    if (!hp || !hp.dataset.now || times().Maghrib == null) return; /* wait for the city's own times; the button stays blank until then */
    var TT = times(), RS = mins(hp && hp.dataset.rise); if (RS != null) TT.Sunrise = RS;
    var pk = window.sakinaHourPick(TT, nowMin(), EN, new Date());
    if (a.getAttribute("href") !== pk.href) a.setAttribute("href", pk.href);
    var sv = a.querySelector("svg"); if (sv && sv.dataset.k !== pk.k) { sv.dataset.k = pk.k; sv.innerHTML = pk.icon; }
    setLabel(a, pk.label, "");
    a.classList.remove("pk-wait");
  }
  function setLabel(a, label, aria) {
    var tn = null; a.childNodes.forEach(function (c) { if (c.nodeType === 3 && c.textContent.trim()) tn = c; });
    if (tn) { if (tn.textContent !== label) tn.textContent = label; } else a.appendChild(document.createTextNode(label));
    /* the visible words are the accessible name (a different aria-label failed WCAG 2.5.3) */
    if (aria && aria.indexOf(label) === 0) a.setAttribute("aria-label", aria); else a.removeAttribute("aria-label");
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
    lightPath(T, n, nextK, to, cards);
  }

  /* Dec 26 (his note «ممكن يبقي كريتيف احلي وملفت»): the prayer strip as one path of light. A low curve runs from
     Fajr to Isha through five small drawings of each prayer's light (first light on the horizon, the high sun, the low
     sun with its long shadow, the half sun setting, the crescent). The stretch already passed is lit in gold; a small
     point of light rides the path at the true moment with a short trail and a calm breath; now and then a shimmer runs
     along the lit part. The next prayer is the largest, with a soft halo that warms in its last ten minutes. After
     Isha the path rests, dim, and the light waits at Isha until Fajr. Transform and opacity only; still with reduced
     motion; paused off screen. Times, the city and the tap to the prayer page are unchanged. */
  /* Dec 30 (row 138, his pick «حلو الايقونات الحيه»): each drawing has a quiet life of its own, in CSS (ui-part2.css,
     «the five drawings breathe»): the dawn rays glow one after another, the noon rays turn slowly, the afternoon
     shadow comes and goes, the setting sun's light shimmers on the ground, the crescent glows and its star twinkles.
     Same drawings, sizes and places as before; the parts only carry a class. */
  var LP_ICON = {
    Fajr: '<path d="M3 17h18"/><path class="ic-rise" d="M7.5 17a4.5 4.5 0 0 1 9 0"/><path class="ic-ray" d="M12 8.5v2" stroke-dasharray="1.6 1.8"/><path class="ic-ray" style="--k:1" d="M7.2 11l1.2 1" stroke-dasharray="1.6 1.8"/><path class="ic-ray" style="--k:2" d="M16.8 11l-1.2 1" stroke-dasharray="1.6 1.8"/>',
    Dhuhr: '<circle class="ic-core" cx="12" cy="12" r="4"/><path class="ic-spin" d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/>',
    Asr: '<circle class="ic-core" cx="9" cy="10" r="3.6"/><path d="M3 18.5h18"/><path class="ic-shade" d="M10 18.5 20 15.5" opacity=".55"/>',
    Maghrib: '<path d="M3 15.5h18"/><path class="ic-sink" d="M7 15.5a5 5 0 0 1 10 0z" fill="currentColor" fill-opacity=".35"/><path class="ic-wave" d="M6 19h12" opacity=".55"/><path class="ic-wave" style="--k:1" d="M9 22h6" opacity=".55"/>',
    Isha: '<path class="ic-moon" d="M16.5 15.8A6.3 6.3 0 0 1 9.6 6a6.3 6.3 0 1 0 6.9 9.8z"/><path class="ic-star" d="M18.5 5.5v2.6M17.2 6.8h2.6"/>'
  };
  var LP_Y = [15, 11, 9.5, 11, 15]; /* the curve's height under each prayer, in px from the top of the path */
  function lpY(t) { /* t from 0 (Fajr) to 1 (Isha): a smooth curve through the five points */
    var f = t * 4, i = Math.min(3, Math.floor(f)), u = f - i, a = LP_Y[i], b = LP_Y[i + 1];
    var s2 = u * u * (3 - 2 * u); return a + (b - a) * s2;
  }
  var lp = null, lpSeen = false;
  function lightPath(T, n, nextK, to, cards) {
    if (!hp || !sc.contains(hp)) return;
    var rtl = !EN;
    if (!lp) {
      var pts = [0, 1, 2, 3, 4].map(function (i) { var x = 10 + 20 * i; return [rtl ? 100 - x : x, LP_Y[i]]; });
      var d = "M" + pts[0][0] + " " + pts[0][1];
      for (var i = 1; i < 5; i++) { var p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2; d += " C" + mx + " " + p0[1] + " " + mx + " " + p1[1] + " " + p1[0] + " " + p1[1]; }
      lp = document.createElement("span"); lp.className = "lp"; lp.setAttribute("aria-hidden", "true");
      lp.innerHTML = '<svg class="lp-svg" viewBox="0 0 100 26" preserveAspectRatio="none"><defs><clipPath id="lpClip"><rect class="lp-clip" x="0" y="0" width="100" height="26"/></clipPath>' +
        '<linearGradient id="lpShine" x1="0" x2="1"><stop offset="0" stop-color="#fff6dc" stop-opacity="0"/><stop offset=".5" stop-color="#fff6dc" stop-opacity=".95"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></linearGradient>' +
        '<mask id="lpMask"><path d="' + d + '" stroke="#fff" stroke-width="3.2" fill="none" vector-effect="non-scaling-stroke"/></mask></defs>' +
        '<path class="lp-base" d="' + d + '" vector-effect="non-scaling-stroke"/>' +
        '<g clip-path="url(#lpClip)"><path class="lp-lit" d="' + d + '" vector-effect="non-scaling-stroke"/>' +
        '<g mask="url(#lpMask)"><rect class="lp-shine" x="-24" y="0" width="24" height="26" fill="url(#lpShine)"/></g></g></svg>' +
        '<span class="lp-mover"><i class="lp-dot"><i class="lp-trail"></i></i></span>';
      hp.appendChild(lp);
      Object.keys(cards).forEach(function (k) {
        var c = cards[k]; if (!c || c.querySelector(".lp-ic")) return;
        var ic = document.createElement("i"); ic.className = "lp-ic"; /* an <i>, not a <span>: the page writes the time into the first <span> of each prayer */ ic.setAttribute("aria-hidden", "true");
        ic.style.setProperty("--lp-y", LP_Y[ORDER.indexOf(k)] + "px");
        ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + LP_ICON[k] + '</svg>';
        c.insertBefore(ic, c.firstChild);
      });
      hp.classList.add("lp-on");
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { hp.classList.toggle("lp-off", !es[0].isIntersecting); }).observe(hp);
    }
    var have = ORDER.every(function (k) { return T[k] != null; });
    hp.classList.toggle("lp-notimes", !have);
    if (!have) return;
    /* the true place of now on the path: between the last prayer and the next; before Fajr it waits at Isha's end */
    var pos;
    if (n >= T.Isha || n < T.Fajr) pos = 1;
    else { pos = 0; for (var j = 0; j < 4; j++) { var a = T[ORDER[j]], b = T[ORDER[j + 1]]; if (n >= a && n < b) { pos = (j + (n - a) / (b - a)) / 4; break; } } }
    var night = n >= T.Isha || n < T.Fajr;
    var x = 10 + 80 * pos, xs = rtl ? 100 - x : x;
    hp.style.setProperty("--lp-p", (0.1 + 0.8 * pos).toFixed(4));
    hp.style.setProperty("--lp-x", xs.toFixed(3));
    hp.style.setProperty("--lp-yy", lpY(pos).toFixed(2) + "px");
    hp.classList.toggle("lp-night", night);
    var left = to != null ? to - n : 999;
    hp.classList.toggle("lp-soon", left > 0 && left <= 10);
    if (!lpSeen) { lpSeen = true; hp.classList.add("lp-draw"); setTimeout(function () { hp.classList.remove("lp-draw"); }, 1800); }
  }

  /* Quiet bars while the times load (no dashes jumping to numbers). */
  function waiting() { if (!hp) return;
    /* Dec 27 (his screenshot): the skeleton hid every time, even ones already
       filled from cache, while Maghrib/Isha stayed bars. Skeleton is per
       prayer now: only a slot with no real time text gets the bar. */
    var any = false;
    hp.querySelectorAll(".hp").forEach(function (el) { var sp = el.querySelector("span"), has = !!el.dataset.t || /[0-9٠-٩]/.test(sp ? sp.textContent : ""); el.classList.toggle("hp-empty", !has); if (has) any = true; });
    hp.classList.toggle("hp-wait", !any);
  }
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
  /* The landscape (Dec 25, his iPhone at 23:19: «المشهد لسا مش كامل», and «يتحركوا وحدهم بدون لمس»).
     One composed picture under the sky, drawn in screen pixels so every line stays crisp on a phone:
     far dunes on the horizon, a middle hill with the mosque, its minaret and three small houses on the
     skyline (below the arc, never behind the words), the near ground the prayer times stand on, and a
     whole tree rooted on the side where the day ends, its branch carrying the bird. The arc, the sun
     and the moon keep the open sky above. Everything moves on its own, nothing waits for a touch: the
     leaves stir in a breeze, a leaf falls now and then by day, the bird breathes in its sleep and looks
     about and hops when awake, flies off after Shurooq and comes home before Maghrib, windows light
     after Maghrib and flicker softly, the minaret lantern glows at each adhan, mist lies on the
     horizon at Fajr, and in Ramadan a small fanous hangs from the branch. Transform and opacity only;
     paused off-screen; with reduced motion it is the same picture, standing still. */
  var land = null, landKey = "", birdState = "", birdT = 0;
  var r1 = function (v) { return Math.round(v * 10) / 10; };
  function wave(x0, x1, f) { var d = "", n = 48; for (var i = 0; i <= n; i++) { var x = x0 + (x1 - x0) * i / n; d += (i ? "L" : "M") + r1(x) + " " + r1(f(x)); } return d; }
  function moonHalo() {
    if (!sunG || sunG.querySelector(".moon-halo")) return;
    var defs = art.querySelector("defs"), g = document.createElementNS(NS, "radialGradient");
    g.setAttribute("id", "scMoonG");
    [["0", ".5"], [".55", ".16"], ["1", "0"]].forEach(function (q) { var s = document.createElementNS(NS, "stop"); s.setAttribute("offset", q[0]); s.setAttribute("stop-color", "#f6ebcf"); s.setAttribute("stop-opacity", q[1]); g.appendChild(s); });
    defs.appendChild(g);
    var c = document.createElementNS(NS, "circle"); c.setAttribute("class", "moon-halo"); c.setAttribute("cx", "101"); c.setAttribute("cy", "119"); c.setAttribute("r", "34"); c.setAttribute("fill", "url(#scMoonG)");
    sunG.insertBefore(c, sunG.querySelector(".moon"));
  }
  /* the bird, facing the open sky, feet on the branch at 0,0 */
  var BIRD = '<g class="b-sleep"><path class="bd" d="M-6.4-4.6-14.6-1.4l1.4-1.6-2.2-.2L-6-2.4z"/><ellipse class="bd" cx="0" cy="-6.4" rx="7.6" ry="6.2"/>' +
    '<path class="bl" d="M-5.6-7.6C-2.6-4.4 2.2-3.6 5.6-5.6"/><circle class="bd" cx="4.8" cy="-11" r="4"/><path class="bl" d="M4.2-11.6q1.3 1 2.6 0"/>' +
    '<path class="bk" d="M8.4-10.6l2 .6-2 .7z"/><path class="bf" d="M-1.6-.4v-1.6M1.8-.4v-1.6M-3 0h2.6M.4 0h2.8"/></g>' +
    '<g class="b-awake"><g class="b-hop"><path class="bd" d="M-6-5.4-14.4-8.2l1-1.4-2.4.6L-5.6-3z"/><ellipse class="bd" cx="-.4" cy="-6.2" rx="7" ry="5.4" transform="rotate(-14 -.4 -6.2)"/>' +
    '<path class="bl" d="M-5.4-7.8C-2.4-5 1.6-4.4 4.6-6.4"/><g class="b-head"><circle class="bd" cx="5.4" cy="-12.6" r="3.7"/><circle class="be" cx="6.5" cy="-13.3" r=".8"/>' +
    '<path class="bk" d="M8.8-13.4l3 .8-3 .9z"/></g><path class="bf" d="M-1.4-.4v-2M1.8-.4v-2M-2.8 0h2.6M.4 0h2.8"/></g></g>' +
    '<g class="b-fly"><path class="bw" d="M-10-7q5-6 10 0q5-6 10 0"/><ellipse class="bd" cx="0" cy="-6.4" rx="4" ry="2.6"/><circle class="bd" cx="3.8" cy="-7.6" r="1.9"/></g>';
  /* Dec 26 (his ask): a round brown owl that always lives on the tree, with big warm eyes on a light face disc.
     Its eyelids tell its day: open by day, heavy before Isha, closed after it with one eye opening now and then,
     and a stretch at Fajr. Feet on the branch at 0,0, about 34px tall. */
  var OWL = '<g class="ow-body-g"><path class="ow-wing ow-wl" d="M-8.6-19.6C-12.4-14-12-6.6-8.4-2.2c2-1.4 3.2-4.4 3-7.6-.2-4-1.4-7.6-3.2-9.8z"/>' +
    '<path class="ow-wing ow-wr" d="M8.6-19.6C12.4-14 12-6.6 8.4-2.2c-2-1.4-3.2-4.4-3-7.6.2-4 1.4-7.6 3.2-9.8z"/>' +
    '<ellipse class="ow-body" cx="0" cy="-12" rx="9" ry="11.6"/><path class="ow-belly" d="M-5.6-5.4c1.6 4.6 9.6 4.6 11.2 0 .4-4.4-1.6-8.6-5.6-9.6-4 1-6 5.2-5.6 9.6z"/>' +
    '<path class="ow-mark" d="M-3.2-9.4l1 .9 1-.9M1.2-9.4l1 .9 1-.9M-1-6.4l1 .9 1-.9"/>' +
    '<path class="ow-feet" d="M-3.8-.4v-1.6M-2-.4v-1.6M2-.4v-1.6M3.8-.4v-1.6"/></g>' +
    '<g class="ow-head"><path class="ow-tuft" d="M-8.4-28.6-10.4-34.6l5.4 3.4zM8.4-28.6l2-6-5.4 3.4z"/>' +
    '<path class="ow-skull" d="M-10.6-23.2c0-6.6 4.6-10 10.6-10s10.6 3.4 10.6 10c0 5.4-4.6 8.2-10.6 8.2s-10.6-2.8-10.6-8.2z"/>' +
    '<ellipse class="ow-face" cx="-4.4" cy="-23" rx="4.9" ry="4.7"/><ellipse class="ow-face" cx="4.4" cy="-23" rx="4.9" ry="4.7"/>' +
    '<g class="ow-eye ow-el"><circle class="ow-iris" cx="-4.4" cy="-23" r="3.3"/><circle class="ow-pup" cx="-4.2" cy="-22.8" r="1.7"/><circle class="ow-hl" cx="-3.4" cy="-23.8" r=".7"/>' +
    '<ellipse class="ow-lid ow-ll" cx="-4.4" cy="-23" rx="3.7" ry="3.7"/></g>' +
    '<g class="ow-eye ow-er"><circle class="ow-iris" cx="4.4" cy="-23" r="3.3"/><circle class="ow-pup" cx="4.6" cy="-22.8" r="1.7"/><circle class="ow-hl" cx="5.4" cy="-23.8" r=".7"/>' +
    '<ellipse class="ow-lid ow-lr" cx="4.4" cy="-23" rx="3.7" ry="3.7"/></g>' +
    '<path class="ow-beak" d="M-1.2-20.2 0-17l1.2-3.2z"/></g>';
  /* a small bird in flight, facing right, wings beating then gliding */
  var FBIRD = '<g class="fb-wings"><path class="fb-w fb-w2" d="M-.6-1.2C-2.6-5.6-5.6-8-9.6-8.6c2.4 2 3.8 4.8 4.4 7.8z"/></g>' +
    '<path class="fb-body" d="M-7 .6C-4.6-1.6-.2-2.2 3.8-1.4l2.6-1.6.8.8-1.8 1.6C3.8 1.6-1.2 2.4-7 .6z"/>' +
    '<g class="fb-wings"><path class="fb-w" d="M.6-1.2C-.6-6.6-3.6-10-8.4-11.4c2.8 2.8 4.2 6.4 4.4 10.6z"/></g>';
  var GEO = null, WIDE = false;
  function drawLand(w, h, hz, top, lb, tb, mx, clear) {
    var tree = [], g = [];
    /* the tree's room: left of the buttons and clear of the words above them */
    /* Dec 26 (his ask): a bigger, fuller green crown, growing up and out to the edge, still clear of the words */
    var CR = Math.max(60, Math.min(lb - 12, 116)), CT = Math.max(tb + 18, top - 104), CB = top + Math.min(30, (hz - top) * 0.26);
    /* when the buttons reach the tree's edge the crown grows below them (never behind a button), as far down as
       the sun and the moon allow */
    if (lb < 70) { CR = 112; var lim2 = 1e4; for (var xq = 0; xq <= CR; xq += 4) lim2 = Math.min(lim2, clear(xq) - 6); CT = top + 8; CB = Math.max(CB, Math.min(CT + 76, lim2)); if (CB - CT < 40) CB = CT + 40; }
    else if (CB - CT < 56) CT = CB - 56;
    var Wc = CR + 40, Hc = CB - CT, cx0 = lb < 70 ? -28 : -40;
    var tx = 16, ty = CB - Hc * 0.18, bx = 2, L = h - ty;
    /* the bird's branch sits as low as it can while it, its leaves and the Ramadan fanous stay above
       every place the moon or the sun passes; on a short sky it moves up beside the buttons */
    var room = function (x0, x1, y) { for (var x = x0; x <= x1; x += 3) if (y > clear(x) - 8) return false; return true; };
    var by, bx2, bend, lim = CT + Hc * .42;
    for (by = top + Math.min(40, (hz - top) * 0.36); by >= lim; by -= 3) {
      /* below the buttons nothing covers the branch, so it may reach past their edge; beside them it
         stops short of it (Dec 26: on a 390px phone the old limit pushed the bird under «افتح المصحف») */
      bx2 = Math.min(CR + 44, by > top + 4 ? Math.max(lb + 30, CR + 40) : lb - 10, 148);
      for (; bx2 >= CR + 12; bx2 -= 4) if (room(tx, bx2 + 8, by + 13)) break;
      if (bx2 >= CR + 12) break;
    }
    if (by < lim) { by = lim; bx2 = CR + 12; }
    bend = by + 7;
    var fx = bx2 - 6; while (fx > tx + 24 && !room(fx - 8, fx + 6, bend + 32)) fx -= 4;
    var fan = room(fx - 8, fx + 6, bend + 32);
    var bxB = bx2 - Math.max(16, (bx2 - tx) * .34), byB = by + (bend - by) * (bxB - tx) / (bx2 - tx) - 2.2;
    /* Dec 26 (his note): a trunk that tapers and stands on roots at the ground line, not a straight post */
    var gy = r1(hz + 33 + 3 * Math.sin(1.1)), gL = gy - ty;
    tree.push('<path class="ln-trunk" d="M' + (bx - 15) + " " + gy + "C" + (bx - 11) + " " + r1(gy - gL * .3) + " " + (tx - 14) + " " + r1(ty + gL * .5) + " " + (tx - 7) + " " + r1(ty) +
      "L" + (tx + 7) + " " + r1(ty) + "C" + (tx + 4) + " " + r1(ty + gL * .45) + " " + (bx + 15) + " " + r1(gy - gL * .35) + " " + (bx + 16) + " " + gy + 'Z"/>');
    tree.push('<path class="ln-trunk ln-root" d="M' + (bx - 30) + " " + r1(gy + 5) + "Q" + (bx - 18) + " " + r1(gy + 1) + " " + (bx - 14) + " " + r1(gy - 9) + "L" + (bx + 15) + " " + r1(gy - 9) +
      "Q" + (bx + 19) + " " + r1(gy + 1) + " " + (bx + 34) + " " + r1(gy + 6) + "Q" + (bx + 2) + " " + r1(gy + 9) + " " + (bx - 30) + " " + r1(gy + 5) + 'Z"/>');
    tree.push('<path class="ln-limb" d="M' + tx + " " + r1(ty + 4) + "C" + (tx + 8) + " " + r1(ty - Hc * .2) + " " + r1(CR * .45) + " " + r1(CT + Hc * .55) + " " + r1(CR * .6) + " " + r1(CT + Hc * .42) +
      "M" + (tx - 2) + " " + r1(ty + 2) + "C" + (tx - 6) + " " + r1(ty - Hc * .3) + " " + r1(CR * .05) + " " + r1(CT + Hc * .4) + " " + r1(CR * .1) + " " + r1(CT + Hc * .3) + '"/>');
    /* the bird's branch, with a few leaves at its tip, and the Ramadan fanous */
    var br = '<g class="ln-branch"><path class="ln-bark" d="M' + (tx + 2) + " " + r1(by - 4.5) + "C" + r1(tx + (bx2 - tx) * .35) + " " + r1(by - 4.5) + " " + r1(tx + (bx2 - tx) * .7) + " " + r1(by - 1.2) + " " + bx2 + " " + r1(bend) +
      "C" + r1(tx + (bx2 - tx) * .7) + " " + r1(by + 2.6) + " " + r1(tx + (bx2 - tx) * .35) + " " + r1(by + 4.6) + " " + (tx + 2) + " " + r1(by + 5) + 'Z"/>';
    /* Dec 26 (row 47): the branch grows out of the trunk in a curved fork, thick at the joint and thinning outward */
    br += '<path class="ln-bark ln-fork" d="M' + (tx - 2) + " " + r1(by - 16) + "Q" + (tx + 3) + " " + r1(by - 5.5) + " " + (tx + 26) + " " + r1(by - 4.2) + "L" + (tx + 26) + " " + r1(by + 4.4) +
      "Q" + (tx + 6) + " " + r1(by + 6) + " " + (tx - 1) + " " + r1(by + 22) + 'Z"/>';
    br += '<path class="ln-twig" d="M' + r1(bx2 - 14) + " " + r1(bend - 2) + "q6-6 13-8M" + r1(bx2 - 30) + " " + r1(by + 1) + 'q3-7 10-10"/>';
    [[bx2 - 1, bend - 10, -24], [bx2 + 1, bend - 1, 18], [bx2 - 22, by - 9, -50], [bx2 - 9, bend + 1, 46]].forEach(function (q) {
      br += '<path class="ln-leaf" d="M0 0c3.4-3.6 9-3.6 12.4 0c-3.4 3.6-9 3.6-12.4 0z" transform="translate(' + r1(q[0]) + " " + r1(q[1]) + ") rotate(" + q[2] + ')"/>'; });
    var fy = by + (bend - by) * (fx - tx) / (bx2 - tx);
    if (fan) br += '<g class="ln-fanous"><path class="ln-twig" d="M' + r1(fx) + " " + r1(fy) + "v10\"/><use href=\"#scLan\" x=\"" + r1(fx - 6) + '" y="' + r1(fy + 9) + '" width="12" height="20"/></g>';
    /* three birds share the branch, the owl sits near the trunk on the same branch */
    var onBranch = function (x) { return by + (bend - by) * (x - tx) / (bx2 - tx) - 2.2; };
    var span = bx2 - tx, perch = [[tx + span * .84, 1.1], [tx + span * .7, 1.0], [tx + span * .57, .92]];
    perch.forEach(function (q, i) {
      /* they face the owl and each other (mirrored), the middle one turned back toward the outer one */
      var fx2 = i === 1 ? q[1] : -q[1];
      br += '<g class="ln-bird lb' + i + '" style="--bi:' + i + '" transform="translate(' + r1(q[0]) + " " + r1(onBranch(q[0])) + ') scale(' + fx2 + " " + q[1] + ')">' + BIRD + '</g>';
    });
    var owx = tx + Math.max(18, Math.min(30, span * .22)), owy = onBranch(owx) + .6;
    br += '<g class="ln-owl" transform="translate(' + r1(owx) + " " + r1(owy) + ') scale(1.02)">' + OWL + '</g></g>';
    GEO = { perch: perch.map(function (q) { return [EN ? w - q[0] : q[0], onBranch(q[0]) - 8, q[1]]; }), top: top, hz: hz, w: w, clear: clear, tree: EN ? w - bx2 : bx2 };
    /* the crown: three scalloped lobes that stir at their own pace, lit a little from the sky side */
    var seed = 11, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    var blob = function (cx, cy, rx, ry, n, b) {
      var p = [], d = "";
      for (var i = 0; i <= n; i++) { var a = -Math.PI / 2 + i / n * Math.PI * 2, j = i === n ? p[0][2] : 1 + (rnd() - .5) * .14; p.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j, j]); }
      d = "M" + r1(p[0][0]) + " " + r1(p[0][1]);
      for (var k = 1; k <= n; k++) { var am = -Math.PI / 2 + (k - .5) / n * Math.PI * 2, jm = (p[k - 1][2] + p[k][2]) / 2 * (1 + b); d += "Q" + r1(cx + Math.cos(am) * rx * jm) + " " + r1(cy + Math.sin(am) * ry * jm) + " " + r1(p[k][0]) + " " + r1(p[k][1]); }
      return d + "Z";
    };
    var lobes = [[.3, .64, .38, .4], [.52, .38, .42, .44], [.76, .62, .3, .36], [.3, .26, .34, .32], [.62, .82, .3, .24]], cg = ["", "", ""], hl = "";
    var LB = [];
    lobes.forEach(function (q, i) {
      var ex = cx0 + Wc * q[0], ey = CT + Hc * q[1], rx = Wc * q[2], ry = Hc * q[3];
      if (ex + rx > CR) rx = Math.max(14, CR - ex);
      LB.push([ex, ey, rx, ry]);
      cg[i % 3] += '<path class="ln-can' + (i > 2 ? ' ln-can2' : '') + '" d="' + blob(ex, ey, rx, ry, 9 + i, .2) + '"/>';
      hl += '<path class="ln-hl" d="' + blob(ex + rx * .18, ey - ry * .28, rx * .5, ry * .36, 7, .16) + '"/>';
    });
    [[.97, .48, 20], [.88, .16, -34], [.6, .02, -76], [.3, .1, -104], [.76, .9, 64], [.44, .96, 92]].forEach(function (q, i) {
      cg[i % 3] += '<path class="ln-leaf" d="M0 0c3.4-3.6 9-3.6 12.4 0c-3.4 3.6-9 3.6-12.4 0z" transform="translate(' + r1(Math.min(CR - 8, cx0 + Wc * q[0])) + " " + r1(CT + Hc * q[1]) + ") rotate(" + q[2] + ')"/>'; });
    /* «شجرتك» (Dec 27, row 58, his yes): a flower opens on the crown for each day the visitor read their wird, from the reading
       days the site already keeps for «أيامك مع القرآن» (stored on this device only). A missed day takes nothing away. Each
       flower has its own place, the same on every visit; the crown holds up to 42, so it stays light and beautiful. A new
       visitor sees the plain green tree. The flower of today opens softly once (still with reduced motion). */
    var fw = "", days = (function () { var d = read("qdays"); return Array.isArray(d) ? d : []; })(), nF = Math.min(days.length, 42);
    if (nF) {
      /* each slot is a point in the crown's own unit box (made once, the same on every screen and visit), so day 1 sits in
         the same spot whatever the crown's size; the flower grows and shrinks with the crown */
      if (!SLOTS) {
        SLOTS = [];
        var fs = 7, frnd = function () { fs = (fs * 9301 + 49297) % 233280; return fs / 233280; };
        var wts = lobes.map(function (q) { return q[2] * q[3]; }), tot = wts.reduce(function (a, b) { return a + b; }, 0);
        for (var k2 = 0; k2 < 8000 && SLOTS.length < 96; k2++) {
          var pick = frnd() * tot, li = 0; while (li < lobes.length - 1 && pick > wts[li]) { pick -= wts[li]; li++; }
          var a = frnd() * Math.PI * 2, rr = Math.sqrt(frnd()) * .86, l = lobes[li], u = l[0] + Math.cos(a) * l[2] * rr, v = l[1] + Math.sin(a) * l[3] * rr;
          if (u < .04 || u > .97 || v < .02 || v > .98) continue;
          if (SLOTS.some(function (q) { return Math.hypot(q[0] - u, q[1] - v) < .085; })) continue;
          SLOTS.push([u, v]);
        }
      }
      var today = new Date(), tk = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      var fsz = Math.max(4.4, Math.min(7.6, Wc * .06));
      /* (live check, Dec 27: 4 days, 3 flowers seen) only spots on the visible part of the crown count, so the flowers on the
         screen always match the reading days; part of the crown runs past the screen's edge on a phone */
      var vis = SLOTS.filter(function (q) { return cx0 + Wc * q[0] >= 8 && CT + Hc * q[1] >= 4; });
      vis.slice(0, nF).forEach(function (q, i) {
        var fx3 = Math.min(CR - 5, cx0 + Wc * q[0]), fy3 = CT + Hc * q[1];
        /* the owl stays clear: a flower that would sit on it moves out past the owl's edge (an ellipse round its body) */
        var erx = 20 + fsz / 2, ery = 25 + fsz / 2, ocy = owy - 15, ox = (fx3 - owx) / erx, oy = (fy3 - ocy) / ery, od = Math.hypot(ox, oy);
        if (od < 1) { if (od < .01) { ox = 0; oy = -1; od = 1; } fx3 = owx + ox / od * erx; fy3 = ocy + oy / od * ery; }
        var newest = i === nF - 1 && days[days.length - 1] === tk;
        fw += '<use href="#lnFlw" class="tf tf' + (i % 3) + (newest ? " tf-new" : "") + '" x="' + r1(fx3 - fsz / 2) + '" y="' + r1(fy3 - fsz / 2) + '" width="' + r1(fsz) + '" height="' + r1(fsz) + '"/>';
      });
    }
    tree.push('<g class="ln-crown"><g class="ln-c1">' + cg[0] + '</g><g class="ln-c3">' + cg[2] + '</g><g class="ln-c2">' + cg[1] + "</g>" + '<g class="ln-hls">' + hl + "</g>" + (fw ? '<g class="ln-tflowers">' + fw + "</g>" : "") + "</g>");
    tree.push(br);
    /* Dec 27 (his note: a leaf behind EN): the falling leaf's animation replaced its place on the tree, so it fell from the
       top-left corner of the sky; it now falls inside a group that holds its place */
    tree.push('<g transform="translate(' + r1(CR * .55) + " " + r1(CB - 6) + ')"><path class="ln-fall" d="M0 0c3.4-3.6 9-3.6 12.4 0c-3.4 3.6-9 3.6-12.4 0z"/></g>');
    /* ground: far dunes, the middle hill with the village, the near ground */
    var far = wave(-10, w + 10, function (x) { return hz + 9 + 4 * Math.sin(x / w * 7.6 + .6) + 2 * Math.sin(x / w * 17); }) + "L" + (w + 10) + " " + (h + 2) + "L-10 " + (h + 2) + "Z";
    var sp = Math.max(110, w * 0.3);
    /* on wide screens the time-left line sits just under the horizon: the hill and the mosque rise a little to keep clear of it */
    var lift = WIDE ? 18 : 0;
    var mid = wave(-10, w + 10, function (x) { var d = (x - mx) / sp; return hz + 24 - (20 + lift) * Math.exp(-d * d) + 2.4 * Math.sin(x / w * 9 + 2); }) + "L" + (w + 10) + " " + (h + 2) + "L-10 " + (h + 2) + "Z";
    var near = wave(-10, w + 10, function (x) { return hz + 32 + 3 * Math.sin(x / w * 5.2 + 1.1); }) + "L" + (w + 10) + " " + (h + 2) + "L-10 " + (h + 2) + "Z";
    /* Dec 27 (rows 55, 57, his ask «فكر اكتر», the scene is the site's signature): the mosque is the heart of the picture,
       larger and drawn with a hall, arched windows, a door, a dome on its drum and a minaret with a balcony; an original
       drawing in the scene's own flat style. A path climbs to its door with four small lanterns that light one by one as the
       next adhan nears (an hour, 40, 20 and 8 minutes before); at the adhan the whole mosque glows. A small still pool
       beside it holds the sun by day and the moon by night. Two small houses stand on the far side of the minaret. */
    var y0 = hz + 5 - lift, v = "", L = EN ? 1 : -1, X = function (dx) { return r1(mx + L * dx); };
    var mnx = mx - L * 34;
    /* hall, side domes, drum, dome, finial */
    v += '<g class="ln-ms">';
    v += '<path class="ms-wall" d="M' + (mx - 27) + " " + (y0 + 6) + "V" + (y0 - 19) + "H" + (mx + 27) + "V" + (y0 + 6) + 'Z"/>';
    v += '<path class="ms-trim" d="M' + (mx - 28) + " " + (y0 - 19) + "h56v-2.4h-56z\"/>";
    v += '<path class="ms-dome" d="M' + (mx - 25) + " " + (y0 - 21.4) + "a5 5 0 0 1 10 0zM" + (mx + 15) + " " + (y0 - 21.4) + 'a5 5 0 0 1 10 0z"/>';
    v += '<path class="ms-wall" d="M' + (mx - 14) + " " + (y0 - 21.4) + "V" + (y0 - 26) + "H" + (mx + 14) + "V" + (y0 - 21.4) + 'Z"/>';
    v += '<path class="ms-dome" d="M' + (mx - 15) + " " + (y0 - 26) + "C" + (mx - 16) + " " + (y0 - 36) + " " + (mx - 6) + " " + (y0 - 42) + " " + mx + " " + (y0 - 48) +
      "C" + (mx + 6) + " " + (y0 - 42) + " " + (mx + 16) + " " + (y0 - 36) + " " + (mx + 15) + " " + (y0 - 26) + 'Z"/>';
    v += '<path class="ms-hl" d="M' + (mx - 9) + " " + (y0 - 29) + "C" + (mx - 9) + " " + (y0 - 35) + " " + (mx - 5) + " " + (y0 - 39.5) + " " + (mx - 1.6) + " " + (y0 - 43) + 'C' + (mx - 4) + " " + (y0 - 38) + " " + (mx - 6) + " " + (y0 - 34) + " " + (mx - 6) + " " + (y0 - 29) + 'Z"/>';
    v += '<path class="ms-fin" d="M' + (mx - .6) + " " + (y0 - 48) + "v-5h1.2v5zM" + mx + " " + (y0 - 58.6) + "a2.6 2.6 0 1 0 2.4 3.6 2 2 0 1 1-2.4-3.6z\"/>";
    /* door, dark by day */
    v += '<path class="ms-door" d="M' + (mx - 4) + " " + (y0 + 6) + "V" + (y0 - 3) + "a4 4 0 0 1 8 0V" + (y0 + 6) + 'z"/>';
    /* minaret: shaft, balcony, upper shaft, cone, finial */
    v += '<path class="ms-wall" d="M' + (mnx - 3.4) + " " + (y0 + 6) + "V" + (y0 - 38) + "H" + (mnx + 3.4) + "V" + (y0 + 6) + 'Z"/>';
    v += '<path class="ms-trim" d="M' + (mnx - 5.6) + " " + (y0 - 38) + "h11.2v-2.6h-11.2z\"/>";
    v += '<path class="ms-wall" d="M' + (mnx - 2.4) + " " + (y0 - 40.6) + "V" + (y0 - 50) + "H" + (mnx + 2.4) + "V" + (y0 - 40.6) + 'Z"/>';
    v += '<path class="ms-dome" d="M' + (mnx - 3) + " " + (y0 - 50) + "L" + mnx + " " + (y0 - 58) + "L" + (mnx + 3) + " " + (y0 - 50) + 'Z"/>';
    v += '<path class="ms-fin" d="M' + (mnx - .5) + " " + (y0 - 58) + 'v-3.6h1v3.6z"/>';
    v += '<path class="ms-door" d="M' + (mnx - 1.1) + " " + (y0 - 30) + "v-4a1.1 1.1 0 0 1 2.2 0v4zM" + (mnx - 1.1) + " " + (y0 - 18) + 'v-4a1.1 1.1 0 0 1 2.2 0v4z"/>';
    v += "</g>";
    /* two houses beyond the minaret */
    var hx = mx - L * 46;
    v += '<rect class="ln-h2" x="' + r1(L < 0 ? hx : hx - 12) + '" y="' + (y0 - 6) + '" width="12" height="12"/><rect class="ln-h2" x="' + r1(L < 0 ? hx + 13 : hx - 24) + '" y="' + (y0 - 2) + '" width="10" height="8"/>';
    /* arched windows of the hall (lit after Maghrib and at the adhan), and the houses' windows */
    var wins = [[mx - 18.5, y0 - 13, 4, 8, 2], [mx - 10.5, y0 - 13, 4, 8, 2], [mx + 6.5, y0 - 13, 4, 8, 2], [mx + 14.5, y0 - 13, 4, 8, 2], [mx - 2, y0 - 24.6, 4, 3, 1.5],
      [L < 0 ? hx + 4.5 : hx - 7.5, y0 - 3, 3, 3.6, .5], [L < 0 ? hx + 16.5 : hx - 20.5, y0 + 0, 3, 3, .5]];
    var wv = '<g class="ln-win">' + wins.map(function (q, i) { return '<rect x="' + r1(q[0]) + '" y="' + r1(q[1]) + '" width="' + q[2] + '" height="' + q[3] + '" rx="' + q[4] + '" style="--wd:' + (i * .53).toFixed(2) + 's"/>'; }).join("") + "</g>";
    var ad = '<g class="ln-adhan"><circle cx="' + r1(mnx) + '" cy="' + (y0 - 39) + '" r="12" fill="url(#lnAdG)"/><circle class="ad-core" cx="' + r1(mnx) + '" cy="' + (y0 - 39) + '" r="1.4"/></g>';
    /* the glow the whole mosque takes on at the adhan */
    var msg = '<ellipse class="ln-msglow" cx="' + mx + '" cy="' + (y0 - 16) + '" rx="54" ry="40" fill="url(#lnAdG)"/>';
    /* the path from the foreground to the door, widening toward the viewer, with its lanterns */
    var pth = function (t) { var x0 = mx + L * 2, x1 = mx + L * 74, xa = x0 + L * 36, ya = y0 + 22; var u = 1 - t;
      return [u * u * x1 + 2 * u * t * xa + t * t * x0, u * u * (hz + (WIDE ? 16 - lift : 28)) + 2 * u * t * ya + t * t * (y0 + 6)]; };
    var pl = "", pr = "";
    for (var pi = 0; pi <= 16; pi++) { var tq = pi / 16, P = pth(tq), wdt = 11 - 8.4 * tq; pl += (pi ? "L" : "M") + r1(P[0] - wdt / 2) + " " + r1(P[1]); pr = "L" + r1(P[0] + wdt / 2) + " " + r1(P[1]) + pr; }
    var lamps = "";
    [.08, .34, .58, .8].forEach(function (tq, i) { var P = pth(tq), px = r1(P[0] - L * (10 - 5 * tq)), py = r1(P[1]), hgt = r1(12 - 5 * tq);
      lamps += '<g class="ln-lamp" data-i="' + i + '"><circle class="lp-glow" cx="' + px + '" cy="' + r1(py - hgt) + '" r="' + r1(9 - 3 * tq) + '" fill="url(#lnAdG)"/>' +
        '<path class="lp-post" d="M' + px + " " + py + "v-" + hgt + '"/><rect class="lp-lamp" x="' + r1(px - 2.2) + '" y="' + r1(py - hgt - 4.6) + '" width="4.4" height="5" rx="1.4"/></g>'; });
    var path = '<g class="ln-path"><path class="pa-way" d="' + pl + pr + 'Z"/>' + lamps + "</g>";
    /* the pool on the tree's side of the mosque, holding the sky, with the light of the sun or the moon on it */
    var pcx = mx - L * 62, pcy = hz + 21;
    /* on wide screens the time-left line sits right under the horizon, so the pool stays out and the path is shorter */
    var pool = WIDE ? "" : '<g class="ln-pool"><ellipse class="po-rim" cx="' + r1(pcx) + '" cy="' + r1(pcy + .8) + '" rx="25" ry="6.2"/><ellipse class="po-water" cx="' + r1(pcx) + '" cy="' + r1(pcy) + '" rx="23" ry="5"/>' +
      '<ellipse class="po-sun" cx="' + r1(pcx + L * 4) + '" cy="' + r1(pcy - .4) + '" rx="5" ry="1.3"/><ellipse class="po-moon" cx="' + r1(pcx - L * 3) + '" cy="' + r1(pcy - .2) + '" rx="2.6" ry=".8"/>' +
      '<path class="po-ripple" d="M' + r1(pcx - 9) + " " + r1(pcy + 1) + "h5M" + r1(pcx + 3) + " " + r1(pcy + 1.6) + 'h6"/></g>';
    /* by day: small flowers and grass on the far side from the tree, clear of the words */
    var fls = "", fx0 = EN ? 0 : w;
    [[28, 40, 0], [44, 36, 1], [62, 44, 2], [80, 39, 0], [102, 46, 1], [124, 41, 2]].forEach(function (q) { var x = r1(fx0 + L * q[0]), y = hz + 12 + q[1] * .18;
      fls += '<g class="fl-' + q[2] + '"><path class="ln-tuft" d="M' + x + " " + r1(y + 3) + "q-.6-3-2-4.4M" + x + " " + r1(y + 3) + 'q.8-3 2.4-4"/><circle class="fl-p" cx="' + x + '" cy="' + r1(y - 1.2) + '" r="1.5"/><circle class="fl-c" cx="' + x + '" cy="' + r1(y - 1.2) + '" r=".55"/></g>'; });
    var flowers = '<g class="ln-flowers">' + fls + "</g>";
    var tufts = "";
    [[w - 14, h - 10], [w - 30, h - 4], [24, h - 6], [w - 6, h - 22]].forEach(function (q) { tufts += '<path class="ln-tuft" d="M' + q[0] + " " + q[1] + "q-1-6-4-9M" + (q[0] + 2) + " " + q[1] + "q0-7 2-11M" + (q[0] + 4) + " " + q[1] + 'q2-5 6-7"/>'; });
    g.push('<defs><radialGradient id="lnMistG"><stop offset="0" stop-color="#fff4e6" stop-opacity=".55"/><stop offset="1" stop-color="#fff4e6" stop-opacity="0"/></radialGradient>' +
      '<symbol id="lnFlw" viewBox="-4 -4 8 8"><g fill="currentColor"><circle cx="0" cy="-2" r="1.6"/><circle cx="1.9" cy="-.6" r="1.6"/><circle cx="1.2" cy="1.6" r="1.6"/><circle cx="-1.2" cy="1.6" r="1.6"/><circle cx="-1.9" cy="-.6" r="1.6"/></g><circle r="1" fill="#e0a83f"/></symbol>' +
      '<radialGradient id="lnAdG"><stop offset="0" stop-color="#ffe3a3" stop-opacity=".95"/><stop offset="1" stop-color="#f6cf7e" stop-opacity="0"/></radialGradient></defs>');
    g.push('<g class="ln-far"><path class="ln-h1" d="' + far + '"/></g>');
    g.push('<g class="ln-mist"><ellipse class="ms1" cx="' + r1(w * .3) + '" cy="' + (hz + 10) + '" rx="' + r1(w * .5) + '" ry="12" fill="url(#lnMistG)"/><ellipse class="ms2" cx="' + r1(w * .78) + '" cy="' + (hz + 16) + '" rx="' + r1(w * .42) + '" ry="10" fill="url(#lnMistG)"/></g>');
    g.push('<g class="ln-mid"><path class="ln-h2" d="' + mid + '"/>' + pool + flowers + path + msg + v + wv + ad + "</g>");
    g.push('<g class="ln-near"><path class="ln-h3" d="' + near + '"/>' + tufts + "</g>");
    g.push('<g class="ln-tree"' + (EN ? ' transform="translate(' + w + ' 0) scale(-1 1)"' : "") + ">" + tree.join("") + "</g>");
    var fl = '<g class="ln-flock">'; for (var fi = 0; fi < 5; fi++) fl += '<g class="fl-b" style="--fi:' + fi + '"><g class="fl-s">' + FBIRD + '</g></g>'; fl += '</g>';
    g.push(fl);
    return g.join("");
  }
  function placeLand() {
    if (!art) return;
    var w = sc.clientWidth, h = sc.clientHeight; if (!w || !h) return;
    if (!land) {
      land = document.createElementNS(NS, "svg"); land.setAttribute("class", "sc-land"); land.setAttribute("aria-hidden", "true"); land.setAttribute("focusable", "false");
      /* row 82 (Dec 27): out of the flow from the start. Before the full stylesheet arrived on a slow phone, the drawing
         sat in the flow, made the scene taller, was redrawn taller, and the scene grew to tens of thousands of pixels */
      land.style.position = "absolute"; land.style.left = "0"; land.style.top = "0"; land.style.pointerEvents = "none";
      art.parentNode.insertBefore(land, art.nextSibling); sc.classList.add("has-land"); moonHalo();
    }
    var r = sc.getBoundingClientRect(), s = Math.max(w / 400, h / 260), oy = h - 260 * s, ox = (w - 400 * s) / 2;
    var hz = Math.round(oy + YH * s), wide = window.innerWidth > 760; WIDE = wide;
    var acts = sc.querySelector(".scene-acts"), pills = sc.querySelectorAll(".scene-acts .pill");
    var top = wide ? Math.max(84, hz - 120) : (acts ? Math.round(acts.getBoundingClientRect().bottom - r.top) : Math.round(h * .4));
    /* the nearest edge of the buttons and the words on the tree's side */
    var lb = 999, tb = 0;
    pills.forEach(function (p) { var b = p.getBoundingClientRect(), e = EN ? r.right - b.right : b.left - r.left; if (e < lb) lb = e; });
    [".scene-title", ".scene-pill"].forEach(function (q) { var n = sc.querySelector(q); if (!n) return; var b = n.getBoundingClientRect(), e = EN ? r.right - b.right : b.left - r.left; if (e < 120) tb = Math.max(tb, b.bottom - r.top); });
    if (lb < 70) { tb = Math.max(tb, top); }
    if (wide) { lb = Math.min(lb, (EN ? w - (ox + X1 * s) : ox + X1 * s) - 8); tb = 16; }
    lb = Math.round(Math.min(lb, 160)); tb = Math.round(tb);
    var mx = Math.round(ox + (X0 + X1) / 2 * s);
    var T = times(), F = T.Fajr != null ? T.Fajr : 300, I = T.Isha != null ? T.Isha : 1160, M = T.Maghrib != null ? T.Maghrib : 1080;
    var R = mins(hp && hp.dataset.rise); if (R == null || R <= F || R >= M) R = F + 80;
    var qd = read("qdays"), key = [w, h, hz, top, lb, tb, mx, F, I, M, R, X0, X1, H, Array.isArray(qd) ? qd.length + (qd[qd.length - 1] || "") : 0].join(",");
    if (key === landKey) return; landKey = key;
    /* every centre the moon and the sun take on the arc, in screen pixels, with their radius */
    var path = [], rad = 20 * SK * s + 4, tox = function (x) { var X = ox + x * s; return EN ? w - X : X; };
    for (var k = 0; k <= 60; k++) { var p = pt(k / 60, 0, true); path.push([tox(p[0]), oy + p[1] * s]); }
    for (var tt = R; tt <= M; tt += 6) { var q = pt((tt - F) / (I - F), (tt - R) / (M - R), false); path.push([tox(q[0]), oy + q[1] * s]); }
    var clear = function (x) { var y = 1e4; path.forEach(function (c) { var dx = Math.abs(c[0] - x); if (dx < rad) y = Math.min(y, c[1] - Math.sqrt(rad * rad - dx * dx)); }); return y; };
    land.setAttribute("viewBox", "0 0 " + w + " " + h); land.setAttribute("width", w); land.setAttribute("height", h);
    land.innerHTML = drawLand(w, h, hz, top, lb, tb, mx, clear);
    /* a new drawing replaces the flock mid-flight: start the flight again on the new branch */
    if (flying) { flying = false; sc.classList.remove("fl-on"); if (sc.classList.contains("tb-landing")) { sc.classList.remove("tb-landing"); homeDone = false; setTimeout(homeFlight, 60); } }
    /* Friday's incense burner stands on the hill beside the houses, clear of the tree and the times */
    sc.style.setProperty("--bkx", (EN ? w - (mx + 62) : mx + 62) + "px"); sc.style.setProperty("--bky", (hz + 12) + "px");
  }
  function life() {
    if (!art || sc.classList.contains("touring")) return;
    placeLand();
    var T = times(), n = nowMin();
    var F = T.Fajr != null ? T.Fajr : 300, I = T.Isha != null ? T.Isha : 1160, M = T.Maghrib != null ? T.Maghrib : 1080;
    var R = mins(hp && hp.dataset.rise); if (R == null || R <= F || R >= M) R = F + 80;
    var ready = !!(hp && hp.dataset.now);
    /* the birds (Dec 26, his ask): awake on the branch from Fajr, out flying by day, home before Maghrib after a
       turn in the sunset sky, sleepy until Isha, asleep after it */
    var want = n >= F && n < R + 20 ? "awake" : n >= R + 20 && n < M - 40 ? "away" : n >= M - 40 && n < M ? "awake" : n >= M && n < I ? "drowsy" : "sleep";
    if (ready && want === "awake" && n >= M - 40 && n < M && (birdState === "away" || birdState === "")) want = "home";
    /* toggle with a flag, never add/remove: those rewrite the class attribute and wake the observers again */
    sc.classList.toggle("tb-drowsy", ready && want === "drowsy"); if (ready && want === "drowsy") want = "awake";
    /* the owl: up by day, eyes heavy in the half hour before Isha, dozing until Fajr, stretching at Fajr */
    /* Dec 26 (his note): the owl is awake with its eyes open at every hour (an owl keeps the night), stretching at Fajr */
    var ow = !ready ? "day" : n >= F && n < F + 20 ? "wake" : "day";
    ["ow-wake", "ow-heavy", "ow-sleep", "ow-day"].forEach(function (c) { sc.classList.toggle(c, c === "ow-" + ow); });
    if (want === "home") { if (!still()) homeFlight(); want = "awake"; }
    if (ready && want === "away" && !still()) dayFlights(true); else dayFlights(false);
    if (ready && want !== birdState) {
      var live = birdState && !still();
      sc.classList.remove("tb-awake", "tb-away", "tb-sleep", "tb-leave", "tb-arrive");
      clearTimeout(birdT);
      if (live && want === "away") { sc.classList.add("tb-leave"); birdT = setTimeout(function () { sc.classList.remove("tb-leave"); sc.classList.add("tb-away"); }, 1900); }
      else if (live && birdState === "away") { sc.classList.add("tb-arrive"); birdT = setTimeout(function () { sc.classList.remove("tb-arrive"); sc.classList.add("tb-" + want); }, 2300); }
      else sc.classList.add("tb-" + want);
      birdState = want;
    }
    sc.classList.toggle("sc-sunup", ready && n >= R && n < M);
    sc.classList.toggle("is-night", ready && (n >= I || n < F));
    var adhan = ORDER.some(function (k) { var t = T[k]; return t != null && n >= t && n < t + 2; });
    sc.classList.toggle("adhan-now", ready && adhan);
    /* the lanterns on the path light one by one as the next adhan nears; at the adhan all of them, and the mosque, glow */
    var lit = 0;
    if (ready) { var nxt = 1e9; ORDER.forEach(function (k) { var t = T[k]; if (t == null) return; var a = t - n; if (a <= 0) a = k === "Fajr" ? a + 1440 : 1e9; if (a < nxt) nxt = a; });
      lit = adhan ? 4 : nxt <= 8 ? 4 : nxt <= 20 ? 3 : nxt <= 40 ? 2 : nxt <= 60 ? 1 : 0; }
    if (land) land.querySelectorAll(".ln-lamp").forEach(function (e) { var on = +e.dataset.i < lit; if (e.classList.contains("on") !== on) e.classList.toggle("on", on); });
    var wl = !ready ? 0 : adhan ? 1 : (n >= M + 5 || n < F) ? ((n >= 1410 || n < F) ? .4 : 1) : 0;
    if (sc.classList.contains("lit-win") !== (wl > 0)) sc.classList.toggle("lit-win", wl > 0);
    if (sc.classList.contains("lit-late") !== (wl > 0 && wl < 1)) sc.classList.toggle("lit-late", wl > 0 && wl < 1);
    var mo = !ready ? 0 : n < F - 20 || n > R + 70 ? 0 : n < F + 20 ? (n - (F - 20)) / 40 : n <= R ? 1 : 1 - (n - R) / 70;
    var ms = land && land.querySelector(".ln-mist"); if (ms) ms.style.opacity = Math.max(0, Math.min(1, mo)).toFixed(2);
    cutArc();
  }
  /* flights: a loose flock of 3 to 5 crosses the sky from the tree's side now and then by day, in the band between
     the buttons and the path of the sun and moon, never over the title or the strip */
  var flyT = 0, flying = false, homeDone = false, flyId = 0;
  function flockEls() { return land ? Array.prototype.slice.call(land.querySelectorAll(".ln-flock .fl-b")) : []; }
  function bandY(x) { if (!GEO) return 0; var c = GEO.clear(x); return Math.max(GEO.top + 22, Math.min(GEO.top + 38, c - 16)); }
  function fly(path, n, done) {
    var els = flockEls(); if (!els.length || !GEO) return;
    flying = true; sc.classList.add("fl-on"); var id = ++flyId;
    var dur = path.dur || 9000;
    els.forEach(function (e, i) {
      if (i >= n) { e.style.opacity = "0"; return; }
      var sz = i % 3 === 1 ? .72 : i % 3 === 2 ? .86 : 1, ox = (i % 2 ? -1 : 1) * (10 + i * 9), oy = (i % 2 ? 6 : -4) + i * 3;
      var kf = path.pts.map(function (p, k) { var dir = p[2] || 1; return { transform: "translate(" + (p[0] + ox).toFixed(1) + "px," + (p[1] + oy).toFixed(1) + "px) scale(" + (dir * sz).toFixed(2) + "," + sz.toFixed(2) + ")", opacity: k === 0 || k === path.pts.length - 1 ? (path.keepEnd && k ? 1 : 0) : 1 }; });
      e.style.opacity = "";
      var an = e.animate(kf, { duration: dur, delay: i * 260, easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
      if (i === n - 1) an.onfinish = function () { if (id !== flyId) return; flying = false; sc.classList.remove("fl-on"); els.forEach(function (x) { x.getAnimations().forEach(function (q) { q.cancel(); }); x.style.opacity = "0"; }); if (done) done(); };
    });
  }
  function acrossPath() {
    var w = GEO.w, from = GEO.tree, to = EN ? -40 : w + 40, dir = to > from ? 1 : -1, pts = [];
    for (var k = 0; k <= 5; k++) { var x = from + (to - from) * k / 5; pts.push([x, bandY(Math.max(0, Math.min(w, x))) + Math.sin(k * 1.3) * 6, dir]); }
    return { pts: pts, dur: 9500 };
  }
  function dayFlights(on) {
    clearInterval(flyT); flyT = 0;
    if (!on) return;
    var go = function () { if (document.hidden || flying || sc.classList.contains("sc-offscreen") || !GEO) return; fly(acrossPath(), 3 + Math.floor(Math.random() * 3)); };
    flyT = setInterval(go, 20000); setTimeout(go, 2500);
  }
  /* the prettiest moment: from the far side they turn back toward the tree, circle once or twice in the sunset sky,
     then settle on the branch one by one */
  function homeFlight() {
    if (homeDone || !GEO) return; homeDone = true;
    var w = GEO.w, start = EN ? -40 : w + 40, cx = GEO.tree + (EN ? -56 : 56), cy = bandY(cx), r = 18, dir = EN ? 1 : -1, pts = [];
    pts.push([start, bandY(Math.min(w, Math.max(0, start))) - 4, dir]);
    pts.push([start + (cx - start) * .5, bandY((start + cx) / 2) - 8, dir]);
    for (var k = 0; k <= 12; k++) { var a = k / 12 * Math.PI * 3.4; pts.push([cx + Math.cos(a) * r * (EN ? 1 : -1), cy + Math.sin(a) * r * .55, Math.cos(a + Math.PI / 2) * (EN ? 1 : -1) >= 0 ? 1 : -1]); }
    var p0 = GEO.perch[1]; pts.push([p0[0], p0[1], dir]);
    sc.classList.add("tb-landing");
    fly({ pts: pts, dur: 13000, keepEnd: false }, 3, function () { sc.classList.remove("tb-landing"); sc.classList.add("tb-landed"); setTimeout(function () { sc.classList.remove("tb-landed"); }, 2600); });
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { sc.classList.toggle("sc-offscreen", !es[0].isIntersecting); }).observe(sc);
  function cutArc() {
    var defs = art && art.querySelector("defs"); if (!defs || !arc) return;
    var hole = art.querySelector(".arc-hole");
    if (!hole) {
      var mk2 = document.createElementNS(NS, "mask"); mk2.setAttribute("id", "scArcMask"); mk2.setAttribute("maskUnits", "userSpaceOnUse");
      [["x", "-200"], ["y", "-200"], ["width", "800"], ["height", "700"]].forEach(function (a) { mk2.setAttribute(a[0], a[1]); });
      mk2.innerHTML = '<rect x="-200" y="-200" width="800" height="700" fill="#fff"/><circle class="arc-hole" cx="-99" cy="-99" r="0" fill="#000"/>';
      defs.appendChild(mk2); hole = mk2.querySelector(".arc-hole");
    }
    var moon = art.querySelector(".moon");
    if (!arc.getAttribute("mask")) arc.setAttribute("mask", "url(#scArcMask)");
    var on = moon && arc.classList.contains("night") && parseFloat(getComputedStyle(moon).opacity) > .05;
    if (!on) { hole.setAttribute("r", "0"); return; }
    var mb = moon.getBoundingClientRect(), m = arc.getScreenCTM(); if (!m || !mb.width) return;
    var inv = m.inverse(), P = function (x, y) { var q = art.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(inv); };
    var c = P(mb.left + mb.width / 2, mb.top + mb.height / 2), e = P(mb.left + mb.width / 2 + Math.max(mb.width, mb.height) / 2, mb.top + mb.height / 2);
    hole.setAttribute("cx", c.x.toFixed(1)); hole.setAttribute("cy", c.y.toFixed(1));
    hole.setAttribute("r", (Math.abs(e.x - c.x) + 3).toFixed(1));
  }
  /* pause every loop in the sky while it can't be seen */
  (function pauseOff() {
    /* Paused when the page is hidden, the scene is off screen, or the full player covers it
       (audit part 3, §35: no motion nobody sees, nothing competing with the recitation). */
    var vis = true, sh = document.getElementById("sheet"), setP = function () { sc.classList.toggle("sc-paused", document.hidden || !vis || !!(sh && !sh.hidden)); };
    if (sh && window.MutationObserver) new MutationObserver(setP).observe(sh, { attributes: true, attributeFilter: ["hidden"] });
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
  /* measured with the pull taken off, so re-fitting never moves the sky (the page sets it first at load) */
  function skyUp() {
    if (window.innerWidth > 760) { de.classList.remove("sky-up"); return; }
    /* the home view can be hidden for a moment while the page settles (fonts, hash): try again then,
       instead of dropping the sky behind the header (seen in 4 of 14 test loads, Dec 26) */
    if (!sc.offsetParent) { if ((skyUp.n = (skyUp.n || 0) + 1) < 40) setTimeout(skyUp, 250); return; }
    skyUp.n = 0;
    var was = de.classList.contains("sky-up") ? parseFloat(getComputedStyle(de).getPropertyValue("--pull")) || 0 : 0;
    var pull = Math.round(sc.getBoundingClientRect().top + window.scrollY + was);
    if (pull > 0 && pull < 280) { if (!was || Math.abs(was - pull) > 1) de.style.setProperty("--pull", pull + "px"); de.classList.add("sky-up"); }
    /* the first-paint script in index.html reads this next time, so it never has to measure the page while it loads */
    if (pull > 0 && pull < 280) { try { localStorage.setItem("sakina:pull", JSON.stringify({ w: window.innerWidth, p: pull })); } catch (e) {} }
    /* something above the sky for a moment at load (a card still settling): look again before giving up */
    else if ((skyUp.m = (skyUp.m || 0) + 1) < 20) setTimeout(skyUp, 300);
    else de.classList.remove("sky-up");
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
