"use strict";
/* Verse cards: an ayah or a dhikr drawn as an image to share, on the app and
   on the static Arabic and English pages. Loaded on demand by whoever offers a
   share button (sakina-tools.js for ayat in the app, app-core.js for the adhkar
   list, seo-core.js for the adhkar pages, en-radio.js for the English home).
   (share-card.js is a different card, for quiz results and the weekly wird.)

   The card is drawn like a page of the mushaf: paper, a thin ornamental band
   with eight-point stars, corner rosettes, a title cartouche, the text set in
   balanced lines with room for its marks, then the reference and the brand.
   An English card adds the translation under the Arabic; an Arabic ayah card
   can add the tafsir or the Pickthall English translation (fetched per surah
   from /quran-text-en/, only when the chip is turned on), and the reciter's
   name when the caller knows it. Seven looks (scenery dawn/night/dusk, the
   mushaf page, emerald green-and-gold, dawn light, minimal) and three sizes
   (square, post 4:5, story 9:16 with platform safe zones); the choice is
   remembered and previewed live in the sheet before sharing.

   api: window.sakinaVerseCard.open({
     kind: "ayah" | "dhikr", lang: "ar" | "en", surah, ayah, url,
     title,          // cartouche: «سورة الفتح» or «أذكار الصباح»
     text,           // Arabic text (ayah without its number, or the dhikr)
     num,            // ayah number, drawn in its ornate brackets
     ref,            // line under the text: «الفتح · الآية ٤» / «صحيح مسلم»
     count,          // dhikr only: «٣ مرات»
     quran,          // true: set in the Quran font
     note,           // optional second block: English translation, or tafsir
     noteLabel,      // a chip that turns the note on and off (ar only)
     reciter,        // optional reciter name, drawn when its chip is on
     file,           // file name without extension
     track           // optional analytics hook (name, params)
   }) */
(function () {
  if (window.sakinaVerseCard) return;
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (s) { return String(s).replace(/\d/g, function (d) { return AR[d]; }); };
  var SLUGS = ["al-fatiha","al-baqarah","aal-e-imran","an-nisa","al-maidah","al-anam","al-araf","al-anfal","at-tawba","yunus","hud","yusuf","ar-rad","ibrahim","al-hijr","an-nahl","al-isra","al-kahf","maryam","taha","al-anbiya","al-hajj","al-muminun","an-nur","al-furqan","ash-shuara","an-naml","al-qasas","al-ankabut","ar-rum","luqman","as-sajdah","al-ahzab","saba","fatir","ya-sin","as-saffat","sad","az-zumar","ghafir","fussilat","ash-shura","az-zukhruf","ad-dukhan","al-jathiyah","al-ahqaf","muhammad","al-fath","al-hujurat","qaf","adh-dhariyat","at-tur","an-najm","al-qamar","ar-rahman","al-waqiah","al-hadid","al-mujadila","al-hashr","al-mumtahanah","as-saff","al-jumuah","al-munafiqun","at-taghabun","at-talaq","at-tahrim","al-mulk","al-qalam","al-haqqah","al-maarij","nuh","al-jinn","al-muzzammil","al-muddaththir","al-qiyamah","al-insan","al-mursalat","an-naba","an-naziat","abasa","at-takwir","al-infitar","al-mutaffifin","al-inshiqaq","al-buruj","at-tariq","al-ala","al-ghashiyah","al-fajr","al-balad","ash-shams","al-layl","ad-duha","ash-sharh","at-tin","al-alaq","al-qadr","al-bayyinah","az-zalzalah","al-adiyat","al-qariah","at-takathur","al-asr","al-humazah","al-fil","quraysh","al-maun","al-kawthar","al-kafirun","an-nasr","al-masad","al-ikhlas","al-falaq","an-nas"];
  function deepUrl(c) {
    if (c.url) return c.url;
    if (c.surah >= 1 && c.surah <= 114 && c.ayah >= 1)
      return "https://sakinaquran.net" + (c.lang === "en" ? "/AhmedAlsandbad/sakina/preview-compete-8/en" : "") + "/AhmedAlsandbad/sakina/preview-compete-8/surahs/" + SLUGS[c.surah - 1] + "/#ayah-" + c.ayah;
    return "https://sakinaquran.net";
  }
  function shareText(c) {
    return c.text + (c.num ? " ﴿" + ard(c.num) + "﴾" : "") + (c.count ? "\n(" + c.count + ")" : "") +
      (c.lang === "en" && c.note ? "\n\n" + c.note : "") + "\n" + (c.ref ? "[" + c.ref + "]\n" : "") + deepUrl(c);
  }
  var LOOKS = {
    dawn: { sw: "linear-gradient(135deg,#16244a,#f2bf8c)", ar: "فجر", en: "Dawn", scene: true, sky: [[0, "#16244a"], [.42, "#40558f"], [.7, "#c98d8e"], [.86, "#f2bf8c"], [1, "#f8dcac"]], stars: 40, sunX: .62, sun: "rgba(255,236,190,.95)", sunMid: "rgba(255,200,150,.45)", sunR: 58, disc: "#fff1cf", haze: "rgba(255,226,196,.45)", hills: ["#7b6f97", "#4f4a77", "#26284a"], ink: "#fffdf6", accent: "#ffe3ae" },
    night: { sw: "linear-gradient(135deg,#040816,#2c4678)", ar: "ليل", en: "Night", scene: true, moon: true, sky: [[0, "#040816"], [.45, "#0c1838"], [.8, "#1d3264"], [1, "#2c4678"]], stars: 320, haze: "rgba(120,150,210,.28)", hills: ["#1c2c55", "#121f42", "#080f26"], ink: "#fffdf6", accent: "#f2d595" },
    dusk: { sw: "linear-gradient(135deg,#24183f,#ec8d56)", ar: "غروب", en: "Dusk", scene: true, sky: [[0, "#24183f"], [.38, "#5e3468"], [.64, "#bb5a5c"], [.8, "#ec8d56"], [1, "#f6bd73"]], stars: 25, sunX: .38, sun: "rgba(255,220,160,.95)", sunMid: "rgba(255,150,100,.45)", sunR: 80, disc: "#ffd89a", haze: "rgba(255,180,140,.4)", hills: ["#80425f", "#532a4b", "#2a1530"], ink: "#fffdf6", accent: "#ffd79c" },
    emerald: { ar: "زمردي", en: "Emerald", flat: true, sw: "linear-gradient(135deg,#0a2e22,#14532d 55%,#e0b45e)", bg: ["#071f17", "#0d3b2a", "#082419"], ink: "#f7efdb", accent: "#e0b45e", sub: "rgba(247,239,219,.78)", noteInk: "rgba(247,239,219,.92)", noteBg: "rgba(255,255,255,.07)", frame: "rgba(224,180,94,.55)" },
    dawnlight: { ar: "فجر فاتح", en: "Dawn light", flat: true, sw: "linear-gradient(135deg,#fdf3e0,#f6cf9e 60%,#e8a87c)", bg: ["#fdf6e7", "#f9e3c2", "#f3cfa4"], ink: "#3a2a16", accent: "#a8782c", sub: "rgba(58,42,22,.72)", noteInk: "rgba(58,42,22,.9)", noteBg: "rgba(255,255,255,.45)", frame: "rgba(168,120,44,.5)" },
    minimal: { ar: "بسيط", en: "Minimal", flat: true, minimal: true, sw: "linear-gradient(135deg,#ffffff,#efe9dc)", bg: ["#fffdf8", "#f7f2e7", "#f1ead9"], ink: "#22201b", accent: "#8a7a55", sub: "rgba(34,32,27,.62)", noteInk: "rgba(34,32,27,.85)", noteBg: "rgba(34,32,27,.05)", frame: "rgba(34,32,27,.16)" },
    mushaf: { ar: "مصحف", en: "Mushaf", sw: "linear-gradient(135deg,#fbf5e4,#1d5a45)", p1: "#fbf5e4", p2: "#efe1bf", edge: "rgba(120,84,30,.18)", ink: "#1f170b", note: "#4a3b22", band: "#1d5a45", band2: "#14443a", gold: "#c39645", goldL: "#e6c987", head: "#1d5a45", headInk: "#f4e0a8", sub: "#6e5630", dots: "rgba(110,80,30,.045)", pill: "rgba(29,90,69,.08)", medal: "#fbf5e4", glow: "rgba(255,252,240,.7)", lattice: "rgba(160,120,50,.09)", cart: "#174a3a" },
  };
  var SIZES = { square: { ar: "مربع", en: "Square", w: 1080, h: 1080 }, post: { ar: "منشور", en: "Post", w: 1080, h: 1350 }, story: { ar: "ستوري", en: "Story", w: 1080, h: 1920 } };
  var pref = { look: "dawn", size: "post", note: false, trans: false, reciter: true };
  try { var sv = JSON.parse(localStorage.getItem("sakinaVerseCard2") || "{}"); if (LOOKS[sv.look]) pref.look = sv.look; if (SIZES[sv.size]) pref.size = sv.size; pref.note = !!sv.note; pref.trans = !!sv.trans; pref.reciter = sv.reciter !== false; } catch (e) {}
  function savePref() { try { localStorage.setItem("sakinaVerseCard2", JSON.stringify(pref)); } catch (e) {} }

  var T = {
    ar: { video: "فيديو بالصوت", videoWait: "جارٍ تجهيز الفيديو… ", videoReady: "شارك الفيديو", videoSave: "حفظ الفيديو", videoFail: "تعذّر تجهيز الفيديو الآن، الصورة متاحة", titleAyah: "صورة الآية", titleDhikr: "صورة الذكر", wait: "جارٍ تجهيز الصورة…", fail: "تعذّر تجهيز الصورة. حاول مرة أخرى.", share: "مشاركة", whatsapp: "واتساب", x: "X", save: "حفظ الصورة", copy: "نسخ النص", copied: "نُسخ النص", copyFail: "تعذّر النسخ", look: "شكل الصورة", size: "مقاس الصورة", trans: "مع الترجمة الإنجليزية", reciter: "اسم القارئ", close: "إغلاق", hint: "الصورة على جهازك ومفيش حاجة بتترفع. واتساب وX بيشاركوا النص والرابط، والصورة من «مشاركة» أو «حفظ»." },
    en: { video: "Video with audio", videoWait: "Preparing the video… ", videoReady: "Share video", videoSave: "Save video", videoFail: "Couldn't prepare the video now, the image is ready", titleAyah: "Ayah image", titleDhikr: "Dhikr image", wait: "Preparing the image…", fail: "Couldn't prepare the image. Please try again.", share: "Share", whatsapp: "WhatsApp", x: "X", save: "Save image", copy: "Copy text", copied: "Text copied", copyFail: "Couldn't copy", look: "Look", size: "Size", trans: "English translation", reciter: "Reciter name", close: "Close", hint: "Made on your device; nothing is uploaded. WhatsApp/X share text + link; use Share/Save for the image." }
  };

  /* ---------- drawing ---------- */
  function star(ctx, x, y, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var ang = Math.PI / 8 * i - Math.PI / 2, rr = i % 2 ? r * .62 : r;
      ctx[i ? "lineTo" : "moveTo"](x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function cartouche(ctx, cx, cy, w, h) {
    var x0 = cx - w / 2, x1 = cx + w / 2, r = h / 2, tip = h * .55;
    ctx.beginPath();
    ctx.moveTo(x0 + r, cy - r); ctx.lineTo(x1 - r, cy - r);
    ctx.quadraticCurveTo(x1 - r + tip, cy - r, x1 + tip * .35, cy);
    ctx.quadraticCurveTo(x1 - r + tip, cy + r, x1 - r, cy + r);
    ctx.lineTo(x0 + r, cy + r);
    ctx.quadraticCurveTo(x0 + r - tip, cy + r, x0 - tip * .35, cy);
    ctx.quadraticCurveTo(x0 + r - tip, cy - r, x0 + r, cy - r);
    ctx.closePath();
  }
  /* Keep a waqf mark, the basmalah sign or the ayah number with the word before
     it, so no line ever starts with a lone mark. */
  function words(text) {
    return String(text).replace(/\s+([\u06D6-\u06DE\u06E9\uFD3E\uFD3F])/g, "\u00A0$1").replace(/(\uFD3F)\s+/g, "$1").trim().split(/ +/);
  }
  function wrap(ctx, list, maxW) {
    var lines = [], line = "";
    for (var i = 0; i < list.length; i++) {
      var tt = line ? line + " " + list[i] : list[i];
      if (line && ctx.measureText(tt).width > maxW) { lines.push(line); line = list[i]; } else line = tt;
    }
    if (line) lines.push(line);
    return lines;
  }
  /* Same number of lines, but as even as they can be: no lonely last word. */
  function balanced(ctx, list, maxW) {
    var lines = wrap(ctx, list, maxW), n = lines.length;
    if (n < 2) return lines;
    var lo = maxW * .45, hi = maxW;
    for (var k = 0; k < 14; k++) { var mid = (lo + hi) / 2; if (wrap(ctx, list, mid).length > n) lo = mid; else hi = mid; }
    return wrap(ctx, list, hi);
  }
  /* An ayah-number rosette, as in the printed mushaf: a gold sixteen-point
     star behind a paper disc ringed in gold, the number set inside. */
  function medallion(ctx, x, y, r, L, n, NF) {
    star(ctx, x, y, r * 1.18, L.gold);
    ctx.beginPath(); ctx.arc(x, y, r * .86, 0, Math.PI * 2); ctx.fillStyle = L.medal; ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * .07); ctx.strokeStyle = L.gold; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * .7, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.globalAlpha = .6; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.save(); ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.fillStyle = L.ink;
    ctx.font = "700 " + Math.round(r * (n.length > 2 ? .7 : .9)) + "px " + NF; ctx.fillText(n, x, y + r * .08); ctx.restore();
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function lozenge(ctx, x, y, a, b) { ctx.beginPath(); ctx.moveTo(x, y - b); ctx.lineTo(x + a, y); ctx.lineTo(x, y + b); ctx.lineTo(x - a, y); ctx.closePath(); }
  /* the illuminated band of a mushaf page: lozenges and dots in gold */
  function bandRun(ctx, x0, y0, x1, y1, L) {
    var len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 46)), dx = (x1 - x0) / n, dy = (y1 - y0) / n, vert = Math.abs(dy) > Math.abs(dx);
    for (var k = 0; k < n; k++) {
      var cx = x0 + dx * (k + .5), cy = y0 + dy * (k + .5);
      lozenge(ctx, cx, cy, vert ? 9 : 13, vert ? 13 : 9); ctx.fillStyle = L.gold; ctx.fill();
      lozenge(ctx, cx, cy, vert ? 4 : 6, vert ? 6 : 4); ctx.fillStyle = L.band2; ctx.fill();
      if (k) { ctx.beginPath(); ctx.arc(x0 + dx * k, y0 + dy * k, 3.2, 0, Math.PI * 2); ctx.fillStyle = L.goldL; ctx.fill(); }
    }
  }
  /* a faint lattice of eight-point stars behind the text, so the page is
     never a flat fill with words on it */
  function lattice(ctx, x, y, w, h, L) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = L.lattice; ctx.lineWidth = 1.4; var s = 96;
    for (var yy = y - s / 2; yy < y + h + s; yy += s) for (var xx = x - s / 2 + ((Math.round((yy - y) / s) % 2) ? s / 2 : 0); xx < x + w + s; xx += s) {
      ctx.beginPath();
      for (var i = 0; i < 16; i++) { var ang = Math.PI / 8 * i, rr = i % 2 ? 15 : 30; ctx[i ? "lineTo" : "moveTo"](xx + Math.cos(ang) * rr, yy + Math.sin(ang) * rr); }
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }
  /* Sakina's own mark: the mihrab arch with its lamp */
  function arch(ctx, x, y, h, col) {
    var w = h * .75; ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2, h * .09); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - w / 2, y + h / 2); ctx.lineTo(x - w / 2, y);
    ctx.bezierCurveTo(x - w / 2, y - h * .3, x - w * .2, y - h * .38, x, y - h / 2);
    ctx.bezierCurveTo(x + w * .2, y - h * .38, x + w / 2, y - h * .3, x + w / 2, y); ctx.lineTo(x + w / 2, y + h / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, h * .09, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  /* ---------- flat elegant looks (emerald / dawn light / minimal) ----------
     One calm composition, no scenery: an arch outline, the title, the text
     auto-fit to the safe zone, an optional note block, then reference,
     reciter and brand inside the platform safe area. */
  function safeZone(S) {
    var story = S.h > S.w * 1.5;
    return { top: story ? 250 : 120, bottom: S.h - (story ? 230 : 150), side: 96 };
  }
  function drawFlat(c, L, S) {
    var en = c.lang === "en", W = S.w, H = S.h, sz = safeZone(S);
    var QF = '"Amiri Quran","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), i;
    cv.width = W; cv.height = H;
    var g = ctx.createLinearGradient(0, 0, W * .3, H);
    g.addColorStop(0, L.bg[0]); g.addColorStop(.55, L.bg[1]); g.addColorStop(1, L.bg[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!L.minimal) {
      var glow = ctx.createRadialGradient(W / 2, H * .38, 40, W / 2, H * .38, Math.max(W, H) * .6);
      glow.addColorStop(0, "rgba(255,240,200,.14)"); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      var seed = 5, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      ctx.fillStyle = "rgba(255,255,255,.03)"; for (i = 0; i < 1600; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
      /* mihrab arch outline framing the text */
      var ax = 64, atop = sz.top - 56, abot = sz.bottom + 66;
      ctx.strokeStyle = L.frame; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(ax, abot); ctx.lineTo(ax, atop + 190);
      ctx.bezierCurveTo(ax, atop + 60, W / 2 - 150, atop - 6, W / 2, atop - 46);
      ctx.bezierCurveTo(W / 2 + 150, atop - 6, W - ax, atop + 60, W - ax, atop + 190);
      ctx.lineTo(W - ax, abot); ctx.stroke();
      ctx.globalAlpha = .5; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(ax + 14, abot); ctx.lineTo(ax + 14, atop + 196);
      ctx.bezierCurveTo(ax + 14, atop + 74, W / 2 - 140, atop + 8, W / 2, atop - 30);
      ctx.bezierCurveTo(W / 2 + 140, atop + 8, W - ax - 14, atop + 74, W - ax - 14, atop + 196);
      ctx.lineTo(W - ax - 14, abot); ctx.stroke(); ctx.globalAlpha = 1;
      star(ctx, W / 2, atop - 46, 13, L.accent);
    } else {
      ctx.strokeStyle = L.frame; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sz.side, sz.top - 44); ctx.lineTo(W - sz.side, sz.top - 44); ctx.stroke();
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var meas = ctx.measureText.bind(ctx);
    /* title */
    ctx.direction = en && /^[\x00-\x7f]/.test(c.title) ? "ltr" : "rtl";
    ctx.font = "700 42px " + (ctx.direction === "ltr" ? EF : NF); ctx.fillStyle = L.accent;
    ctx.fillText(c.title, W / 2, sz.top + 6);
    var tw = meas(c.title).width;
    if (!L.minimal) {
      ctx.strokeStyle = L.accent; ctx.globalAlpha = .65; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2 - 28, sz.top + 6); ctx.lineTo(W / 2 - tw / 2 - 104, sz.top + 6);
      ctx.moveTo(W / 2 + tw / 2 + 28, sz.top + 6); ctx.lineTo(W / 2 + tw / 2 + 104, sz.top + 6); ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* text + note auto-fit: shrink font, then line-height, until it fits */
    var top = sz.top + 64, bottom = sz.bottom - 118, maxW = W - 2 * sz.side;
    var NUM = "\u2063#", num = c.num ? ard(c.num) : "";
    var arWords = words(c.text); if (num) arWords[arWords.length - 1] += "\u00A0" + NUM;
    var showNote = !!c._showNote, noteEn = !!c._noteEn;
    var noteWords = showNote ? String(c.note).trim().split(/\s+/) : [];
    var pillH = c.count ? 86 : 0, gap = showNote ? 36 : 0, pad = 26;
    var font = c.quran ? QF : NF;
    var fs, lines, lh, mr = 0, nfs = 0, nlines = [], nlh = 0, total = 0, ratio;
    ctx.measureText = function (t) { if (t.indexOf(NUM) < 0) return meas(t); var m = meas(t.replace(NUM, "")); return { width: m.width + mr * 2.4 }; };
    for (fs = 118; fs >= 18; fs -= 2) {
      ratio = (c.quran ? 2.05 : 1.85) * (fs < 44 ? .82 : fs < 64 ? .92 : 1);
      mr = fs * .46;
      ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      if (showNote) {
        nfs = Math.max(20, Math.min(36, Math.round(fs * .48)));
        ctx.direction = noteEn ? "ltr" : "rtl"; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
        nlines = balanced(ctx, noteWords, maxW - 2 * pad); nlh = nfs * (noteEn ? 1.45 : 1.75);
      }
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total <= bottom - top) break;
    }
    ctx.measureText = meas;
    var y0 = top + Math.max(0, (bottom - top - total) * .5);
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) {
      var ly = y0 + lh * (k + .5);
      if (l.indexOf(NUM) < 0) { ctx.fillText(l, W / 2, ly); return; }
      var t = l.replace(/\u00A0?\u2063#/, ""), lw = meas(t).width, full = lw + mr * 2.4, cx = W / 2 - full / 2 + mr;
      ctx.textAlign = "right"; ctx.fillText(t, W / 2 + full / 2, ly); ctx.textAlign = "center";
      ctx.beginPath(); ctx.arc(cx, ly, mr * .8, 0, Math.PI * 2); ctx.strokeStyle = L.accent; ctx.lineWidth = Math.max(2, mr * .07); ctx.stroke();
      for (var q = 0; q < 8; q++) { var a = Math.PI / 4 * q; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * mr * .98, ly + Math.sin(a) * mr * .98, mr * .07, 0, Math.PI * 2); ctx.fillStyle = L.accent; ctx.fill(); }
      ctx.fillStyle = L.ink; ctx.font = "700 " + Math.round(mr * (num.length > 2 ? .62 : .8)) + "px " + NF; ctx.fillText(num, cx, ly + mr * .06);
      ctx.font = fs + "px " + font;
    });
    var yy = y0 + lines.length * lh;
    if (c.count) {
      ctx.direction = "rtl"; ctx.font = "700 34px " + NF; var cw = meas(c.count).width + 80, cy = yy + pillH / 2 + 4;
      rrect(ctx, W / 2 - cw / 2, cy - 28, cw, 56, 28); ctx.fillStyle = L.noteBg; ctx.fill(); ctx.strokeStyle = L.frame; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = L.ink; ctx.fillText(c.count, W / 2, cy + 2);
      yy += pillH;
    }
    if (showNote) {
      yy += gap;
      var nh = nlines.length * nlh + 2 * pad;
      rrect(ctx, sz.side - 8, yy, W - 2 * (sz.side - 8), nh, 26); ctx.fillStyle = L.noteBg; ctx.fill();
      ctx.strokeStyle = L.frame; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.direction = noteEn ? "ltr" : "rtl"; ctx.fillStyle = L.noteInk;
      ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
      nlines.forEach(function (l, k) { ctx.fillText(l, W / 2, yy + pad + nlh * (k + .5)); });
    }
    footer(ctx, c, L, W, sz.bottom, meas, NF, EF);
    return cv;
  }
  /* reference, optional reciter, brand, sadaqah line — inside the safe zone */
  function footer(ctx, c, L, W, fy, meas, NF, EF) {
    var en = c.lang === "en", ink = L.ink || "#fff", sub = L.sub || ink, accent = L.accent || L.gold;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var y = fy - 64;
    if (c.ref) {
      var ltr = /^[\x00-\x7f]/.test(c.ref), rs = 34; ctx.direction = ltr ? "ltr" : "rtl";
      do { ctx.font = "700 " + rs + "px " + (ltr ? EF : NF); rs -= 2; } while (meas(c.ref).width > W - 192 && rs > 22);
      ctx.fillStyle = ink; ctx.fillText(c.ref, W / 2, y); y += 46;
    }
    if (c.reciter && pref.reciter) {
      var rt = (en ? "Recited by " : "بصوت ") + c.reciter;
      ctx.direction = en ? "ltr" : "rtl"; ctx.font = "30px " + (en ? EF : NF); ctx.fillStyle = sub;
      ctx.fillText(rt, W / 2, y); y += 44;
    }
    ctx.direction = "rtl"; ctx.font = "700 30px " + NF; var bt = "سكينة", bww = meas(bt).width;
    ctx.font = "26px " + EF; var ut = "sakinaquran.net", uw = meas(ut).width, gp = 16, rowW = 30 + gp + bww + gp + uw, bx = W / 2 + rowW / 2;
    arch(ctx, bx - 15, y - 2, 32, accent);
    ctx.textAlign = "right"; ctx.direction = "rtl"; ctx.font = "700 30px " + NF; ctx.fillStyle = ink; ctx.fillText(bt, bx - 30 - gp, y);
    ctx.direction = "ltr"; ctx.font = "26px " + EF; ctx.fillText(ut, bx - 30 - gp - bww - gp, y);
    ctx.textAlign = "center"; ctx.direction = en ? "ltr" : "rtl";
    ctx.font = "700 24px " + NF; ctx.fillStyle = accent;
    ctx.fillText(en ? "Sadaqah jariyah · share it" : "صدقة جارية · شاركها", W / 2, y + 42);
  }
  /* ---------- calm scenery (Ahmed's pick, 2026-12-21) ----------
     A sky drawn in code (dawn, night or dusk), soft hills and a small mosque
     on the horizon, the text large and white above it. Nothing is fetched:
     every shape is drawn here, so the card works offline and owes no one a
     licence. */
  function hillPath(ctx, W, H, base, amp, f1, f2, ph) {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += 12) ctx.lineTo(x, base - amp * (Math.sin(x / W * Math.PI * f1 + ph) * .6 + Math.sin(x / W * Math.PI * f2 + ph * 1.7) * .4));
    ctx.lineTo(W, H); ctx.closePath();
  }
  function mosque(ctx, x, base, s, col) {
    ctx.save(); ctx.fillStyle = col;
    var dw = 120 * s, dh = 70 * s;
    ctx.fillRect(x - dw / 2, base - dh, dw, dh + 4);
    ctx.beginPath(); ctx.moveTo(x - dw * .42, base - dh);
    ctx.bezierCurveTo(x - dw * .42, base - dh - 62 * s, x - 8 * s, base - dh - 74 * s, x, base - dh - 96 * s);
    ctx.bezierCurveTo(x + 8 * s, base - dh - 74 * s, x + dw * .42, base - dh - 62 * s, x + dw * .42, base - dh); ctx.fill();
    ctx.fillRect(x - 1.5 * s, base - dh - 122 * s, 3 * s, 28 * s);
    ctx.beginPath(); ctx.arc(x, base - dh - 126 * s, 6 * s, Math.PI * .25, Math.PI * 1.75, false); ctx.lineWidth = 2.4 * s; ctx.strokeStyle = col; ctx.stroke();
    [-1, 1].forEach(function (side) {
      var mx = x + side * (dw / 2 + 34 * s), mh = 190 * s, mw = 15 * s;
      ctx.fillRect(mx - mw / 2, base - mh, mw, mh + 4);
      ctx.fillRect(mx - mw * .85, base - mh * .72, mw * 1.7, 6 * s);
      ctx.fillRect(mx - mw * .75, base - mh * .98, mw * 1.5, 5 * s);
      ctx.beginPath(); ctx.moveTo(mx - mw / 2, base - mh); ctx.lineTo(mx, base - mh - 34 * s); ctx.lineTo(mx + mw / 2, base - mh); ctx.fill();
    });
    ctx.restore();
  }
  function drawScene(c, L, S) {
    var en = c.lang === "en", W = S.w, H = S.h, story = H > W * 1.5;
    var QF = '"Amiri Quran","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), i;
    cv.width = W; cv.height = H;
    var meas = ctx.measureText.bind(ctx);
    var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var hz = Math.round(H * (story ? .76 : .72));
    /* sky */
    var g = ctx.createLinearGradient(0, 0, 0, hz + 40);
    L.sky.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* stars */
    for (i = 0; i < L.stars; i++) {
      var sx = rnd() * W, sy = rnd() * hz * (L.stars > 100 ? .9 : .45), r = rnd() * 1.6 + .5;
      ctx.globalAlpha = (rnd() * .6 + .3) * (1 - sy / hz);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      if (r > 1.9) { ctx.globalAlpha *= .5; ctx.fillRect(sx - r * 4, sy - .5, r * 8, 1); ctx.fillRect(sx - .5, sy - r * 4, 1, r * 8); }
    }
    ctx.globalAlpha = 1;
    /* the light: a crescent by night, the sun at the horizon by dawn or dusk */
    if (L.moon) {
      var mx = W * .78, my = H * (story ? .1 : .12), mr = 44;
      var mg = ctx.createRadialGradient(mx, my, mr * .5, mx, my, mr * 5); mg.addColorStop(0, "rgba(255,240,200,.28)"); mg.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = mg; ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      var mc = document.createElement("canvas"), m2 = mc.getContext("2d"); mc.width = mc.height = mr * 2 + 4;
      m2.fillStyle = "#fff4d6"; m2.beginPath(); m2.arc(mr + 2, mr + 2, mr, 0, Math.PI * 2); m2.fill();
      m2.globalCompositeOperation = "destination-out"; m2.beginPath(); m2.arc(mr + 2 + mr * .45, mr + 2 - mr * .2, mr * .86, 0, Math.PI * 2); m2.fill();
      ctx.drawImage(mc, mx - mr - 2, my - mr - 2);
    } else {
      var sun = ctx.createRadialGradient(W * L.sunX, hz, 10, W * L.sunX, hz, W * .75);
      sun.addColorStop(0, L.sun); sun.addColorStop(.18, L.sunMid); sun.addColorStop(1, "rgba(255,200,150,0)");
      ctx.fillStyle = sun; ctx.fillRect(0, 0, W, hz + 60);
      ctx.beginPath(); ctx.arc(W * L.sunX, hz + 6, L.sunR, Math.PI, 0); ctx.fillStyle = L.disc; ctx.fill();
    }
    /* haze over the horizon, then three ridges and the mosque on the nearest */
    var hzG = ctx.createLinearGradient(0, hz - 140, 0, hz + 20); hzG.addColorStop(0, "rgba(255,255,255,0)"); hzG.addColorStop(1, L.haze);
    ctx.fillStyle = hzG; ctx.fillRect(0, hz - 140, W, 160);
    hillPath(ctx, W, H, hz + 10, 34, 2.2, 5.1, .4); ctx.fillStyle = L.hills[0]; ctx.fill();
    hillPath(ctx, W, H, hz + 58, 26, 1.6, 3.7, 2.1); ctx.fillStyle = L.hills[1]; ctx.fill();
    var near = hz + 118;
    mosque(ctx, W * .24, near + 6, story ? 1.05 : .9, L.hills[2]);
    hillPath(ctx, W, H, near, 18, 1.2, 2.9, 4.2); ctx.fillStyle = L.hills[2]; ctx.fill();
    /* grain and a gentle vignette */
    ctx.fillStyle = "rgba(255,255,255,.025)"; for (i = 0; i < 2200; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
    var vg = ctx.createRadialGradient(W / 2, H * .42, Math.min(W, H) * .35, W / 2, H * .45, Math.max(W, H) * .85);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.35)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    /* a fine frame */
    rrect(ctx, 30, 30, W - 60, H - 60, 34); ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    /* title, small and spaced, between two short rules */
    var ty = story ? 250 : 120; /* story safe zone: clear of platform UI */
    ctx.direction = en && /^[\x00-\x7f]/.test(c.title) ? "ltr" : "rtl";
    ctx.font = "700 40px " + (ctx.direction === "ltr" ? EF : NF); ctx.fillStyle = L.accent;
    var tw = meas(c.title).width;
    ctx.fillText(c.title, W / 2, ty);
    ctx.strokeStyle = L.accent; ctx.globalAlpha = .7; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2 - 30, ty); ctx.lineTo(W / 2 - tw / 2 - 110, ty); ctx.moveTo(W / 2 + tw / 2 + 30, ty); ctx.lineTo(W / 2 + tw / 2 + 110, ty); ctx.stroke(); ctx.globalAlpha = 1;
    star(ctx, W / 2 - tw / 2 - 120, ty, 7, L.accent); star(ctx, W / 2 + tw / 2 + 120, ty, 7, L.accent);
    /* the text block, above the hills */
    var top = ty + 70, bottom = hz - 36, maxW = W - 2 * 96;
    var NUM = "\u2063#", num = c.num ? ard(c.num) : "";
    var arWords = words(c.text); if (num) arWords[arWords.length - 1] += "\u00A0" + NUM;
    var showNote = !!c._showNote, noteEn = !!c._noteEn;
    var noteWords = showNote ? String(c.note).trim().split(/\s+/) : [];
    var pillH = c.count ? 86 : 0, gap = showNote ? 34 : 0, pad = 24;
    var font = c.quran ? QF : NF, ratio;
    var fs, lines, lh, mr = 0, nfs = 0, nlines = [], nlh = 0, total = 0;
    ctx.measureText = function (t) { if (t.indexOf(NUM) < 0) return meas(t); var m = meas(t.replace(NUM, "")); return { width: m.width + mr * 2.4 }; };
    for (fs = 124; fs >= 18; fs -= 2) {
      ratio = (c.quran ? 2.05 : 1.85) * (fs < 44 ? .82 : fs < 64 ? .92 : 1);
      mr = fs * .46;
      ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      if (showNote) {
        nfs = Math.max(20, Math.min(36, Math.round(fs * .48)));
        ctx.direction = noteEn ? "ltr" : "rtl"; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
        nlines = balanced(ctx, noteWords, maxW - 2 * pad); nlh = nfs * (noteEn ? 1.45 : 1.75);
      }
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total <= bottom - top) break;
    }
    ctx.measureText = meas;
    var y0 = top + Math.max(0, (bottom - top - total) * .5);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 3;
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) {
      var ly = y0 + lh * (k + .5);
      if (l.indexOf(NUM) < 0) { ctx.fillText(l, W / 2, ly); return; }
      var t = l.replace(/\u00A0?\u2063#/, ""), lw = meas(t).width, full = lw + mr * 2.4, cx = W / 2 - full / 2 + mr;
      ctx.textAlign = "right"; ctx.fillText(t, W / 2 + full / 2, ly); ctx.textAlign = "center";
      ctx.beginPath(); ctx.arc(cx, ly, mr * .8, 0, Math.PI * 2); ctx.strokeStyle = L.accent; ctx.lineWidth = Math.max(2, mr * .07); ctx.stroke();
      for (var p = 0; p < 8; p++) { var a = Math.PI / 4 * p; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * mr * .98, ly + Math.sin(a) * mr * .98, mr * .07, 0, Math.PI * 2); ctx.fillStyle = L.accent; ctx.fill(); }
      ctx.fillStyle = L.ink; ctx.font = "700 " + Math.round(mr * (num.length > 2 ? .62 : .8)) + "px " + NF; ctx.fillText(num, cx, ly + mr * .06);
      ctx.font = fs + "px " + font;
    });
    ctx.restore();
    var yy = y0 + lines.length * lh;
    if (c.count) {
      ctx.direction = "rtl"; ctx.font = "700 34px " + NF; var cw = meas(c.count).width + 80, cy = yy + pillH / 2 + 4;
      rrect(ctx, W / 2 - cw / 2, cy - 28, cw, 56, 28); ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = L.ink; ctx.fillText(c.count, W / 2, cy + 2);
      yy += pillH;
    }
    if (showNote) {
      yy += gap;
      var nh = nlines.length * nlh + 2 * pad;
      rrect(ctx, 96 - 8, yy, W - 2 * 88, nh, 26); ctx.fillStyle = "rgba(0,0,0,.24)"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.direction = noteEn ? "ltr" : "rtl"; ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
      nlines.forEach(function (l, k) { ctx.fillText(l, W / 2, yy + pad + nlh * (k + .5)); });
    }
    /* footer on the dark ridge, inside the safe zone */
    footer(ctx, c, { ink: "rgba(255,255,255,.94)", sub: "rgba(255,255,255,.8)", accent: L.accent }, W, H - (story ? 150 : 84), meas, NF, EF);
    return cv;
  }
  function draw(c0) {
    var L = LOOKS[pref.look], S = SIZES[pref.size], en = c0.lang === "en";
    /* one note block: English card = its translation; Arabic card = the
       Pickthall translation if that chip is on and loaded, else the tafsir
       note if its chip is on. */
    var c = Object.assign({}, c0);
    if (en) { c._showNote = !!c.note; c._noteEn = true; }
    else if (pref.trans && c._trans) { c.note = c._trans; c._showNote = true; c._noteEn = true; }
    else { c._showNote = !!(c.note && pref.note); c._noteEn = false; }
    if (L.flat) return drawFlat(c, L, S);
    if (L.scene) return drawScene(c, L, S);
    var QF = '"Amiri Quran","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), W = S.w, H = S.h, i;
    cv.width = W; cv.height = H;
    /* paper, with a lighter heart where the text sits */
    var g = ctx.createLinearGradient(0, 0, W * .35, H); g.addColorStop(0, L.p1); g.addColorStop(1, L.p2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = L.dots; for (i = 0; i < 2600; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
    var o = 34, bw = 42, inX = o + bw + 14;
    lattice(ctx, inX, inX, W - 2 * inX, H - 2 * inX, L);
    var glow = ctx.createRadialGradient(W / 2, H * .5, 40, W / 2, H * .5, Math.max(W, H) * .55);
    glow.addColorStop(0, L.glow); glow.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.max(W, H) * .8);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, L.edge); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    /* the illuminated frame */
    ctx.fillStyle = L.band;
    ctx.fillRect(o, o, W - 2 * o, bw); ctx.fillRect(o, H - o - bw, W - 2 * o, bw); ctx.fillRect(o, o, bw, H - 2 * o); ctx.fillRect(W - o - bw, o, bw, H - 2 * o);
    var cc = o + bw / 2;
    bandRun(ctx, o + bw, cc, W - o - bw, cc, L); bandRun(ctx, o + bw, H - cc, W - o - bw, H - cc, L);
    bandRun(ctx, cc, o + bw, cc, H - o - bw, L); bandRun(ctx, W - cc, o + bw, W - cc, H - o - bw, L);
    ctx.strokeStyle = L.gold; ctx.lineWidth = 3; ctx.strokeRect(o, o, W - 2 * o, H - 2 * o);
    ctx.lineWidth = 2; ctx.strokeRect(o + bw, o + bw, W - 2 * (o + bw), H - 2 * (o + bw));
    ctx.globalAlpha = .55; ctx.lineWidth = 1.2; ctx.strokeRect(o - 9, o - 9, W - 2 * (o - 9), H - 2 * (o - 9)); ctx.strokeRect(inX, inX, W - 2 * inX, H - 2 * inX); ctx.globalAlpha = 1;
    [[cc, cc], [W - cc, cc], [cc, H - cc], [W - cc, H - cc]].forEach(function (p) {
      ctx.fillStyle = L.band2; ctx.fillRect(p[0] - bw / 2, p[1] - bw / 2, bw, bw);
      ctx.strokeStyle = L.gold; ctx.lineWidth = 2; ctx.strokeRect(p[0] - bw / 2, p[1] - bw / 2, bw, bw);
      star(ctx, p[0], p[1], 17, L.gold); star(ctx, p[0], p[1], 7, L.band2);
    });
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    /* the heading panel, as a surah opens in the mushaf */
    var px = inX + 26, pw = W - 2 * px, ph = 104, py = inX + 26, hy = py + ph / 2;
    rrect(ctx, px, py, pw, ph, 18); ctx.fillStyle = L.head; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 3; ctx.stroke();
    rrect(ctx, px + 9, py + 9, pw - 18, ph - 18, 12); ctx.strokeStyle = L.goldL; ctx.lineWidth = 1.2; ctx.globalAlpha = .7; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.direction = "rtl"; ctx.font = "700 46px " + NF;
    var tw = Math.min(pw - 200, Math.max(300, ctx.measureText(c.title).width + 110));
    ctx.save(); ctx.globalAlpha = .75;
    for (var side = -1; side <= 1; side += 2) {
      var a0 = W / 2 + side * (tw / 2 + 40), a1 = W / 2 + side * (pw / 2 - 34);
      for (var xx = a0; side > 0 ? xx < a1 : xx > a1; xx += side * 34) { lozenge(ctx, xx, hy, 10, 14); ctx.fillStyle = L.gold; ctx.fill(); lozenge(ctx, xx, hy, 4, 6); ctx.fillStyle = L.head; ctx.fill(); }
    }
    ctx.restore();
    cartouche(ctx, W / 2, hy, tw, 72); ctx.fillStyle = L.cart; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = L.headInk; ctx.direction = "rtl"; ctx.font = "700 44px " + NF; ctx.fillText(c.title, W / 2, hy + 4);
    /* the text, then its count or note, between the heading and the footer */
    var footH = (c.reciter && pref.reciter) ? 212 : 168, fy = H - inX - footH, top = py + ph + 34, bottom = fy - 20, maxW = W - 2 * (inX + 64);
    var NUM = "\u2063#", num = c.num ? ard(c.num) : "";
    var arWords = words(c.text); if (num) arWords[arWords.length - 1] += "\u00A0" + NUM;
    var showNote = !!c._showNote, noteEn = !!c._noteEn;
    var noteWords = showNote ? String(c.note).trim().split(/\s+/) : [];
    var pillH = c.count ? 84 : 0, gap = showNote ? 46 : 0, pad = 26;
    var font = c.quran ? QF : NF, ratio = c.quran ? 2.1 : 1.9;
    var fs, lines, lh, mr = 0, nfs = 0, nlines = [], nlh = 0, total = 0;
    var meas = ctx.measureText.bind(ctx);
    ctx.measureText = function (t) { if (t.indexOf(NUM) < 0) return meas(t); var m = meas(t.replace(NUM, "")); return { width: m.width + mr * 2.4 }; };
    for (fs = 92; fs >= 18; fs -= 2) {
      mr = fs * .5;
      ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      if (showNote) {
        nfs = Math.max(20, Math.round(fs * .5));
        ctx.direction = noteEn ? "ltr" : "rtl"; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
        nlines = balanced(ctx, noteWords, maxW - 2 * pad - 10); nlh = nfs * (noteEn ? 1.45 : 1.8);
      }
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total <= bottom - top) break;
    }
    ctx.measureText = meas;
    var y0 = top + Math.max(0, (bottom - top - total) / 2);
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) {
      var ly = y0 + lh * (k + .5);
      if (l.indexOf(NUM) < 0) { ctx.fillText(l, W / 2, ly); return; }
      var t = l.replace(/\u00A0?\u2063#/, ""), lw = meas(t).width, full = lw + mr * 2.4;
      ctx.textAlign = "right"; ctx.fillText(t, W / 2 + full / 2, ly); ctx.textAlign = "center";
      medallion(ctx, W / 2 - full / 2 + mr, ly + fs * .02, mr, L, num, NF);
      ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    });
    var yy = y0 + lines.length * lh;
    if (c.count) {
      ctx.font = "700 34px " + NF; var cw = meas(c.count).width + 92, cy = yy + pillH / 2 + 6;
      rrect(ctx, W / 2 - cw / 2, cy - 28, cw, 56, 28); ctx.fillStyle = L.pill; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 2; ctx.stroke();
      star(ctx, W / 2 + cw / 2 - 26, cy, 8, L.gold); star(ctx, W / 2 - cw / 2 + 26, cy, 8, L.gold);
      ctx.fillStyle = L.sub; ctx.fillText(c.count, W / 2, cy + 2);
      yy += pillH;
    }
    if (showNote) {
      yy += gap;
      var nh = nlines.length * nlh + 2 * pad, nw = maxW;
      rrect(ctx, W / 2 - nw / 2, yy, nw, nh, 22); ctx.fillStyle = L.pill; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 1.2; ctx.globalAlpha = .6; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = L.band; ctx.beginPath(); ctx.arc(W / 2, yy, 15, 0, Math.PI * 2); ctx.fill(); star(ctx, W / 2, yy, 11, L.gold);
      ctx.direction = noteEn ? "ltr" : "rtl"; ctx.fillStyle = L.note; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
      nlines.forEach(function (l, k) { ctx.fillText(l, W / 2, yy + pad + nlh * (k + .5)); });
    }
    /* footer: ornament, reference, Sakina's mark */
    ctx.strokeStyle = L.gold; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(W / 2 - 200, fy + 10); ctx.lineTo(W / 2 - 24, fy + 10); ctx.moveTo(W / 2 + 24, fy + 10); ctx.lineTo(W / 2 + 200, fy + 10); ctx.stroke();
    lozenge(ctx, W / 2, fy + 10, 12, 16); ctx.fillStyle = L.gold; ctx.fill(); lozenge(ctx, W / 2, fy + 10, 5, 7); ctx.fillStyle = L.medal; ctx.fill();
    ctx.fillStyle = L.sub;
    if (c.ref) {
      var ltr = /^[\x00-\x7f]/.test(c.ref), rs = 36; ctx.direction = ltr ? "ltr" : "rtl";
      do { ctx.font = "700 " + rs + "px " + (ltr ? EF : NF); rs -= 2; } while (meas(c.ref).width > maxW && rs > 22);
      ctx.fillText(c.ref, W / 2, fy + 66);
    }
    ctx.direction = "rtl"; ctx.font = "700 30px " + NF; var bt = "سكينة", bww = meas(bt).width;
    ctx.globalAlpha = .9; ctx.font = "26px " + EF; var ut = "sakinaquran.net", uw = meas(ut).width, gapB = 18, rowW = 30 + gapB + bww + gapB + uw, bx = W / 2 + rowW / 2, by = fy + 122;
    arch(ctx, bx - 15, by - 2, 34, L.gold);
    ctx.textAlign = "right"; ctx.direction = "rtl"; ctx.font = "700 30px " + NF; ctx.fillStyle = L.sub; ctx.fillText(bt, bx - 30 - gapB, by);
    ctx.direction = "ltr"; ctx.font = "26px " + EF; ctx.fillText(ut, bx - 30 - gapB - bww - gapB, by);
    if (c.reciter && pref.reciter) {
      ctx.textAlign = "center"; ctx.direction = en ? "ltr" : "rtl"; ctx.font = "28px " + (en ? EF : NF); ctx.fillStyle = L.sub;
      ctx.fillText((en ? "Recited by " : "بصوت ") + c.reciter, W / 2, by + 38);
    }
    ctx.textAlign = "center"; ctx.globalAlpha = .9; ctx.direction = en ? "ltr" : "rtl";
    ctx.font = "700 23px " + NF; ctx.fillStyle = L.sub;
    ctx.fillText(en ? "Sadaqah jariyah · share it" : "صدقة جارية · شاركها", W / 2, by + ((c.reciter && pref.reciter) ? 74 : 38));
    ctx.globalAlpha = 1;
    return cv;
  }

  /* ---------- the sheet ---------- */
  var css = ".vc-ov{position:fixed;inset:0;z-index:1000;background:rgba(10,14,12,.55);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}.vc-ov.show{opacity:1}" +
    ".vc-sheet{width:min(560px,100%);max-height:94vh;overflow:auto;background:var(--panel,#fbf6ea);color:var(--ink,#1f170b);border-radius:22px 22px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 40px rgba(0,0,0,.3);transform:translateY(24px);transition:transform .25s cubic-bezier(.2,.8,.2,1)}.vc-ov.show .vc-sheet{transform:none}" +
    "@media(min-width:700px){.vc-ov{align-items:center}.vc-sheet{border-radius:22px}}" +
    ".vc-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.vc-top h2{margin:0;font-size:1.05rem;color:var(--gold,#a8782c)}" +
    ".vc-x{width:44px;height:44px;border-radius:50%;border:1px solid var(--rule,#e3d6b8);background:transparent;color:inherit;font-size:1.3rem;cursor:pointer}" +
    ".vc-sw{display:inline-block;width:16px;height:16px;border-radius:50%;margin-inline-end:7px;vertical-align:-3px;border:1px solid rgba(0,0,0,.18)}" +
    ".vc-frame img{transition:opacity .28s ease,transform .34s cubic-bezier(.16,1,.3,1)}.vc-frame img.vc-swap{opacity:0;transform:scale(.985)}" +
    ".vc-chip{transition:border-color .18s,color .18s,background .18s,transform .12s}.vc-chip:active{transform:scale(.97)}" +
    ".vc-frame{display:grid;place-items:center;min-height:240px;border-radius:14px;background:var(--panel-2,#f3ead3);overflow:hidden}.vc-frame img{display:block;width:100%;height:auto;max-height:58vh;object-fit:contain}.vc-wait{margin:0;color:var(--dim,#7a6a4d);font-size:.9rem}" +
    ".vc-opts{display:grid;gap:8px;margin:12px 0}.vc-row{display:flex;justify-content:center;flex-wrap:wrap;gap:6px}" +
    ".vc-chip{min-height:44px;padding:6px 16px;border-radius:999px;border:1px solid var(--rule,#e3d6b8);background:var(--panel,#fbf6ea);color:inherit;font:inherit;font-size:.9rem;cursor:pointer}.vc-chip[aria-pressed=true]{border-color:var(--gold,#a8782c);color:var(--gold,#a8782c);background:var(--panel-2,#f3ead3)}" +
    ".vc-acts{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}.vc-acts .vc-main{background:var(--gold,#a8782c);border-color:var(--gold,#a8782c);color:var(--gold-ink,#fff);font-weight:600}" +
    ".vc-hint{margin:10px 0 0;text-align:center;color:var(--dim,#7a6a4d);font-size:.76rem}.vc-chip:focus-visible,.vc-x:focus-visible{outline:2px solid var(--gold,#a8782c);outline-offset:2px}" +
    "@media (prefers-reduced-motion:reduce){.vc-ov,.vc-sheet,.vc-frame img,.vc-chip{transition:none}} html[data-motion=reduce] .vc-frame img{transition:none}";
  var ov, cur = null, blob = null, url = "", busy = 0, lastFocus = null, t = T.ar;
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }
  function chips(kind, map, lang) {
    return '<div class="vc-row" role="group" aria-label="' + T[lang][kind] + '">' + Object.keys(map).map(function (k) {
      var sw = map[k].sw ? '<span class="vc-sw" style="background:' + map[k].sw + '" aria-hidden="true"></span>' : "";
      return '<button type="button" class="vc-chip" data-' + kind + '="' + k + '" aria-pressed="' + (pref[kind] === k) + '">' + sw + map[k][lang] + '</button>';
    }).join("") + '</div>';
  }
  function syncOptChips() {
    if (!ov) return;
    var n = ov.querySelector("[data-note]"), tr = ov.querySelector("[data-trans]");
    if (n) n.setAttribute("aria-pressed", String(pref.note));
    if (tr) tr.setAttribute("aria-pressed", String(pref.trans));
  }
  /* Pickthall translation, one small JSON per surah, fetched only when the
     chip is on (public domain via Tanzil; see /sources/). */
  var transCache = {};
  function ensureTrans() {
    if (!cur || cur.lang === "en" || !(cur.surah >= 1 && cur.ayah >= 1) || cur._trans) return Promise.resolve();
    var n = cur.surah;
    if (!transCache[n]) transCache[n] = fetch("/AhmedAlsandbad/sakina/preview-compete-8/quran-text-en/" + String(n).padStart(3, "0") + ".json")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; });
    return transCache[n].then(function (d) { if (d && d.ayahs && d.ayahs[cur.ayah - 1]) cur._trans = d.ayahs[cur.ayah - 1]; });
  }
  function build(c) {
    var lang = c.lang === "en" ? "en" : "ar"; t = T[lang];
    if (!document.getElementById("vcCss")) { var st = el("style"); st.id = "vcCss"; st.textContent = css; document.head.appendChild(st); }
    if (ov) ov.remove();
    ov = el("div", "vc-ov"); ov.setAttribute("dir", lang === "en" ? "ltr" : "rtl"); ov.setAttribute("lang", lang);
    var optChips = [];
    if (c.note && c.noteLabel && lang === "ar") optChips.push('<button type="button" class="vc-chip" data-note aria-pressed="' + pref.note + '">' + esc(c.noteLabel) + '</button>');
    if (c.kind === "ayah" && lang === "ar" && c.surah >= 1 && c.ayah >= 1) optChips.push('<button type="button" class="vc-chip" data-trans aria-pressed="' + pref.trans + '">' + t.trans + '</button>');
    if (c.reciter) optChips.push('<button type="button" class="vc-chip" data-reciter aria-pressed="' + pref.reciter + '">' + t.reciter + '</button>');
    var noteChip = optChips.length ? '<div class="vc-row">' + optChips.join("") + '</div>' : "";
    ov.innerHTML = '<div class="vc-sheet" role="dialog" aria-modal="true" aria-labelledby="vcTitle"><div class="vc-top"><h2 id="vcTitle">' + (c.kind === "dhikr" ? t.titleDhikr : t.titleAyah) + '</h2><button type="button" class="vc-x" aria-label="' + t.close + '">×</button></div>' +
      '<div class="vc-frame"><p class="vc-wait" role="status">' + t.wait + '</p><img alt="" hidden></div>' +
      '<div class="vc-opts">' + chips("look", LOOKS, lang) + chips("size", SIZES, lang) + noteChip + '</div>' +
      '<div class="vc-acts"><button type="button" class="vc-chip vc-main" data-share hidden>' + t.share + '</button><button type="button" class="vc-chip" data-whatsapp>' + t.whatsapp + '</button><button type="button" class="vc-chip" data-x>' + t.x + '</button><button type="button" class="vc-chip" data-save>' + t.save + '</button><button type="button" class="vc-chip" data-copy>' + t.copy + '</button>' + (canVideo(c) ? '<button type="button" class="vc-chip vc-video" data-video>' + t.video + '</button><button type="button" class="vc-chip" data-vsave hidden>' + t.videoSave + '</button>' : "") + '</div>' +
      '<p class="vc-hint">' + t.hint + '</p></div>';
    ov.addEventListener("click", function (e) {
      if (e.target === ov || e.target.closest(".vc-x")) { close(); return; }
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-share")) share();
      else if (b.hasAttribute("data-whatsapp")) social("whatsapp");
      else if (b.hasAttribute("data-x")) social("x");
      else if (b.hasAttribute("data-save")) save();
      else if (b.hasAttribute("data-copy")) copy();
      else if (b.hasAttribute("data-video")) video(b);
      else if (b.hasAttribute("data-vsave")) saveVideo();
      else if (b.hasAttribute("data-note")) { pref.note = !pref.note; if (pref.note) pref.trans = false; syncOptChips(); savePref(); render(); }
      else if (b.hasAttribute("data-trans")) { pref.trans = !pref.trans; if (pref.trans) pref.note = false; syncOptChips(); savePref(); ensureTrans().then(render); }
      else if (b.hasAttribute("data-reciter")) { pref.reciter = !pref.reciter; b.setAttribute("aria-pressed", String(pref.reciter)); savePref(); render(); }
      else {
        var kind = b.hasAttribute("data-look") ? "look" : b.hasAttribute("data-size") ? "size" : ""; if (!kind) return;
        pref[kind] = b.getAttribute("data-" + kind); savePref();
        ov.querySelectorAll("[data-" + kind + "]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      }
    });
    ov.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      var f = [].filter.call(ov.querySelectorAll("button"), function (x) { return !x.hidden; }), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.body.appendChild(ov);
    requestAnimationFrame(function () { if (ov) ov.classList.add("show"); });
  }
  function close() {
    if (!ov) return;
    ov.classList.remove("show");
    var o = ov; ov = null; setTimeout(function () { o.remove(); }, 220);
    if (url) URL.revokeObjectURL(url); url = ""; blob = null;
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  function render() {
    if (!ov || !cur) return Promise.resolve();
    var my = ++busy, img = ov.querySelector(".vc-frame img"), wait = ov.querySelector(".vc-wait");
    resetVideo();
    var cv = draw(cur);
    return new Promise(function (res, rej) { cv.toBlob(function (b) { if (b) res(b); else rej(new Error("blob")); }, "image/png"); }).then(function (b) {
      if (!ov || my !== busy) return;
      blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
      var swap = !img.hidden && img.src;
      if (swap) img.classList.add("vc-swap");
      img.src = url; img.alt = cur.title + (cur.ref ? " · " + cur.ref : ""); img.hidden = false; wait.hidden = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () { img.classList.remove("vc-swap"); }); });
      var f = file(); ov.querySelector("[data-share]").hidden = !(f && navigator.canShare && navigator.canShare({ files: [f] }));
    });
  }
  function file() { try { return blob ? new File([blob], (cur.file || "sakina") + ".png", { type: "image/png" }) : null; } catch (e) { return null; } }
  function fire(name, p) { try { if (cur && cur.track) cur.track(name, p); else if (window.sakinaTrack) window.sakinaTrack(name, p); } catch (e) {} }
  function save() {
    if (!url) return;
    var a = document.createElement("a"); a.href = url; a.download = (cur.file || "sakina") + ".png";
    document.body.appendChild(a); a.click(); a.remove();
    fire(cur.kind + "_image_save");
  }
  function share() {
    var f = file(); if (!f) return;
    navigator.share({ files: [f], title: cur.title, text: shareText(cur), url: deepUrl(cur) }).then(function () { fire(cur.kind + "_image_share", { method: "native" }); }).catch(function () {});
  }
  function social(method) {
    if (!cur) return;
    var txt = shareText(cur);
    var href = method === "whatsapp" ? "https://wa.me/?text=" + encodeURIComponent(txt)
      : "https://twitter.com/intent/tweet?text=" + encodeURIComponent(txt);
    window.open(href, "_blank", "noopener,noreferrer");
    fire(cur.kind + "_share", { method: method });
  }
  function toast(msg) {
    var tt = el("div"); tt.setAttribute("role", "status"); tt.textContent = msg;
    tt.style.cssText = "position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:1001;background:#1f2a24;color:#fff;padding:10px 16px;border-radius:12px;font-size:.9rem";
    document.body.appendChild(tt); setTimeout(function () { tt.remove(); }, 2200);
  }
  function copy() {
    if (!cur) return;
    var txt = shareText(cur);
    var done = function () { toast(t.copied); fire(cur.kind + "_share", { method: "copy" }); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(function () { toast(t.copyFail); });
    else {
      var ta = el("textarea"); ta.value = txt; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy") ? done() : toast(t.copyFail); } catch (e) { toast(t.copyFail); } ta.remove();
    }
  }
  /* The card is set in Amiri / Amiri Quran. The app loads only Amiri Quran
     and the article pages load neither, so fetch both once here and wait
     for the stylesheet before asking the browser for the faces. */
  var sheetP = null;
  function sheet() {
    if (sheetP) return sheetP;
    sheetP = new Promise(function (res) {
      var l = document.createElement("link"); l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:wght@400;700&display=swap";
      l.onload = res; l.onerror = res; document.head.appendChild(l);
    });
    return sheetP;
  }
  /* Ayah video (Mo, Dec 21 «اعملهم كلهم»): the card as it is now, with the
     ayah recited by Mishary Alafasy (per-ayah audio via api.alquran.cloud),
     recorded in the browser with MediaRecorder. The first tap prepares the
     video in real time; sharing waits for a second tap because share sheets
     need a fresh tap. Nothing is uploaded. */
  var vBlob = null, vBusy = false;
  function canVideo(c) {
    return c && c.kind === "ayah" && c.surah >= 1 && c.ayah >= 1 && typeof MediaRecorder !== "undefined" &&
      !!HTMLCanvasElement.prototype.captureStream && !!(window.AudioContext || window.webkitAudioContext);
  }
  function vType() {
    var list = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(list[i])) return list[i];
    return "";
  }
  function vFile() {
    if (!vBlob) return null;
    var ext = /mp4/.test(vBlob.type) ? "mp4" : "webm";
    try { return new File([vBlob], (cur.file || "sakina") + "." + ext, { type: vBlob.type.split(";")[0] }); } catch (e) { return null; }
  }
  function saveVideo() {
    var f = vFile(); if (!f) return;
    var u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    fire("ayah_video_save");
  }
  function resetVideo() {
    if (vBusy || !ov) return; vBlob = null;
    var vb = ov.querySelector("[data-video]"), sv = ov.querySelector("[data-vsave]");
    if (vb) { vb.textContent = T[cur && cur.lang === "en" ? "en" : "ar"].video; vb.classList.remove("vc-main"); }
    if (sv) sv.hidden = true;
  }
  function video(btn) {
    if (!cur || vBusy) return;
    var lang = cur.lang === "en" ? "en" : "ar", t = T[lang];
    if (vBlob) {
      var f = vFile();
      if (f && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) {
        navigator.share({ files: [f], title: cur.title, text: shareText(cur) }).then(function () { fire("ayah_video_share", { method: "native" }); }).catch(function () {});
      } else saveVideo();
      return;
    }
    vBusy = true; btn.disabled = true; btn.textContent = t.videoWait;
    var card = cur, AC = window.AudioContext || window.webkitAudioContext, actx = new AC();
    var fail = function () { vBusy = false; btn.disabled = false; btn.textContent = t.video; if (ov) toast(t.videoFail); try { actx.close(); } catch (e) {} fire("ayah_video_fail"); };
    fetch("https://api.alquran.cloud/v1/ayah/" + card.surah + ":" + card.ayah + "/ar.alafasy")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return null; })
      .then(function (d) {
        /* the first source that allows reading its bytes (CORS) wins */
        var p3 = function (n) { return String(n).padStart(3, "0"); }, id = p3(card.surah) + p3(card.ayah);
        var list = [].concat(d && d.data ? [d.data.audio].concat(d.data.audioSecondary || []) : [],
          ["https://everyayah.com/data/Alafasy_128kbps/" + id + ".mp3", "https://verses.quran.com/Alafasy/mp3/" + id + ".mp3"]).filter(Boolean);
        var tryAt = function (i) {
          if (i >= list.length) return Promise.reject(new Error("no audio"));
          return fetch(list[i], { mode: "cors", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .catch(function () { return tryAt(i + 1); });
        };
        return tryAt(0);
      })
      .then(function (buf) { return new Promise(function (res, rej) { var p = actx.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); })
      .then(function (audio) {
        if (!ov || cur !== card) { fail(); return; }
        var src = draw(card), sc = Math.min(1, 720 / src.width), W = Math.round(src.width * sc / 2) * 2, H = Math.round(src.height * sc / 2) * 2;
        var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        var ctx = cv.getContext("2d"), dur = audio.duration + 0.6, t0 = 0, raf = 0;
        var frame = function () {
          var el = t0 ? (actx.currentTime - t0) : 0, k = Math.max(0, Math.min(1, el / dur));
          ctx.globalAlpha = 1; ctx.drawImage(src, 0, 0, W, H);
          if (el < 0.5) { ctx.globalAlpha = 1 - el / 0.5; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
          var bw = W * 0.5, bx = (W - bw) / 2, by = H - Math.max(14, H * 0.018);
          ctx.fillStyle = "rgba(201,154,69,.25)"; ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = "#c99a45"; ctx.fillRect(bx + bw * (1 - k), by, bw * k, 4); /* fills right to left */
          btn.textContent = t.videoWait + (lang === "en" ? Math.round(k * 100) + "%" : ard(Math.round(k * 100)) + "٪");
          raf = requestAnimationFrame(frame);
        };
        frame();
        var dest = actx.createMediaStreamDestination(), node = actx.createBufferSource();
        node.buffer = audio; node.connect(dest);
        var stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
        var type = vType(), chunks = [], rec;
        try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 2500000 } : undefined); } catch (e) { cancelAnimationFrame(raf); fail(); return; }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          cancelAnimationFrame(raf); try { actx.close(); } catch (e) {}
          vBusy = false;
          if (!chunks.length || !ov) { fail(); return; }
          vBlob = new Blob(chunks, { type: rec.mimeType || type || "video/webm" });
          btn.disabled = false; btn.textContent = t.videoReady; btn.classList.add("vc-main");
          var sv = ov.querySelector("[data-vsave]"); if (sv) sv.hidden = false;
          fire("ayah_video", { seconds: Math.round(audio.duration) });
        };
        (actx.resume ? actx.resume() : Promise.resolve()).then(function () {
          rec.start(250); t0 = actx.currentTime; node.start();
          setTimeout(function () { try { rec.state !== "inactive" && rec.stop(); } catch (e) {} }, dur * 1000);
        });
      })
      .catch(fail);
  }
  function open(c) {
    if (!c || !c.text) return;
    lastFocus = document.activeElement;
    cur = c; build(c);
    var fonts = sheet().then(function () { return document.fonts && document.fonts.load ? Promise.all([document.fonts.load('48px "Amiri Quran"', c.quran ? String(c.text).slice(0, 40) : "بسم"), document.fonts.load('700 40px "Amiri"', c.title), document.fonts.load('40px "Amiri"', "بسم")]) : null; });
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 3500); })]).then(function () { return pref.trans ? ensureTrans() : null; }).then(render).then(function () {
      var x = ov && ov.querySelector("[data-save]"); if (x) x.focus();
      fire(c.kind + "_image", { look: pref.look, size: pref.size });
    }).catch(function () { var w = ov && ov.querySelector(".vc-wait"); if (w) w.textContent = t.fail; });
  }
  window.sakinaVerseCard = { open: open, draw: draw };
})();
