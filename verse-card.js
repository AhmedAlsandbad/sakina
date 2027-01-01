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
   name when the caller knows it. Nine looks (the home tree by night and by day, scenery dawn/night/dusk, the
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
      return "https://sakinaquran.net" + (c.lang === "en" ? "/en" : "") + "/surahs/" + SLUGS[c.surah - 1] + "/#ayah-" + c.ayah;
    return "https://sakinaquran.net";
  }
  function shareText(c) {
    return c.text + (c.num ? " ﴿" + ard(c.num) + "﴾" : "") + (c.count ? "\n(" + c.count + ")" : "") +
      (c.lang === "en" && c.note ? "\n\n" + c.note : "") + "\n" + (c.ref ? "[" + c.ref + "]\n" : "") + deepUrl(c);
  }
  var LOOKS = {
    /* row 140 (Dec 30, «هل في تصميمات وخطوط شكلها احلي ؟»): two looks drawn from Sakina's own home scene, the tree with
       its owl and sleeping birds by night, and the same tree in a green garden by day */
    tree: { sw: "linear-gradient(135deg,#120c2a,#4a3463 60%,#2e4c3b)", ar: "الشجرة", en: "Tree", scene: true, tree: true, moon: true, sky: [[0, "#100b26"], [.5, "#251b45"], [.86, "#46315f"], [1, "#5b406e"]], stars: 240, haze: "rgba(210,160,200,.2)", hills: ["#2c2245", "#201936", "#151024"], accent: "#f0c878", ink: "#fff8ec", leaf: ["#2e4c3b", "#43684f"], bark: "#3a2a20" },
    garden: { sw: "linear-gradient(135deg,#cfe6ee,#f3ecd6 55%,#4f8147)", ar: "الحديقة", en: "Garden", scene: true, tree: true, day: true, sky: [[0, "#b9dbe8"], [.55, "#e4efe6"], [.9, "#f5ecd5"], [1, "#f7e8c8"]], stars: 0, haze: "rgba(255,248,230,.55)", hills: ["#a9c795", "#86ad74", "#5e8a50"], accent: "#8a5a1c", ink: "#1e2a1b", leaf: ["#4f8147", "#6fa25d"], bark: "#6b4a33" },
    dawn: { sw: "linear-gradient(135deg,#16244a,#f2bf8c)", ar: "فجر", en: "Dawn", scene: true, sky: [[0, "#16244a"], [.42, "#40558f"], [.7, "#c98d8e"], [.86, "#f2bf8c"], [1, "#f8dcac"]], stars: 40, sunX: .62, sun: "rgba(255,236,190,.95)", sunMid: "rgba(255,200,150,.45)", sunR: 58, disc: "#fff1cf", haze: "rgba(255,226,196,.45)", hills: ["#7b6f97", "#4f4a77", "#26284a"], ink: "#fffdf6", accent: "#ffe3ae" },
    night: { sw: "linear-gradient(135deg,#040816,#2c4678)", ar: "ليل", en: "Night", scene: true, moon: true, sky: [[0, "#040816"], [.45, "#0c1838"], [.8, "#1d3264"], [1, "#2c4678"]], stars: 320, haze: "rgba(120,150,210,.28)", hills: ["#1c2c55", "#121f42", "#080f26"], ink: "#fffdf6", accent: "#f2d595" },
    dusk: { sw: "linear-gradient(135deg,#24183f,#ec8d56)", ar: "غروب", en: "Dusk", scene: true, sky: [[0, "#24183f"], [.38, "#5e3468"], [.64, "#bb5a5c"], [.8, "#ec8d56"], [1, "#f6bd73"]], stars: 25, sunX: .38, sun: "rgba(255,220,160,.95)", sunMid: "rgba(255,150,100,.45)", sunR: 80, disc: "#ffd89a", haze: "rgba(255,180,140,.4)", hills: ["#80425f", "#532a4b", "#2a1530"], ink: "#fffdf6", accent: "#ffd79c" },
    emerald: { ar: "زمردي", en: "Emerald", flat: true, sw: "linear-gradient(135deg,#0a2e22,#14532d 55%,#e0b45e)", bg: ["#071f17", "#0d3b2a", "#082419"], ink: "#f7efdb", accent: "#e0b45e", sub: "rgba(247,239,219,.78)", noteInk: "rgba(247,239,219,.92)", noteBg: "rgba(255,255,255,.07)", frame: "rgba(224,180,94,.55)" },
    dawnlight: { ar: "فجر فاتح", en: "Dawn light", flat: true, sw: "linear-gradient(135deg,#fdf3e0,#f6cf9e 60%,#e8a87c)", bg: ["#fdf6e7", "#f9e3c2", "#f3cfa4"], ink: "#3a2a16", accent: "#a8782c", sub: "rgba(58,42,22,.72)", noteInk: "rgba(58,42,22,.9)", noteBg: "rgba(255,255,255,.45)", frame: "rgba(168,120,44,.5)" },
    minimal: { ar: "بسيط", en: "Minimal", flat: true, minimal: true, sw: "linear-gradient(135deg,#ffffff,#efe9dc)", bg: ["#fffdf8", "#f7f2e7", "#f1ead9"], ink: "#22201b", accent: "#8a7a55", sub: "rgba(34,32,27,.62)", noteInk: "rgba(34,32,27,.85)", noteBg: "rgba(34,32,27,.05)", frame: "rgba(34,32,27,.16)" },
    mushaf: { ar: "مصحف", en: "Mushaf", sw: "linear-gradient(135deg,#fbf5e4,#1d5a45)", p1: "#fbf5e4", p2: "#efe1bf", edge: "rgba(120,84,30,.18)", ink: "#1f170b", note: "#4a3b22", band: "#1d5a45", band2: "#14443a", gold: "#c39645", goldL: "#e6c987", head: "#1d5a45", headInk: "#f4e0a8", sub: "#6e5630", dots: "rgba(110,80,30,.045)", pill: "rgba(29,90,69,.08)", medal: "#fbf5e4", glow: "rgba(255,252,240,.7)", lattice: "rgba(160,120,50,.09)", cart: "#174a3a" },
  };
  var SIZES = { square: { ar: "مربع", en: "Square", w: 1080, h: 1080 }, post: { ar: "منشور", en: "Post", w: 1080, h: 1350 }, story: { ar: "ستوري", en: "Story", w: 1080, h: 1920 } };
  var pref = { look: "dawn", size: "post", note: false, trans: false, reciter: true, hd: false };
  try { var sv = JSON.parse(localStorage.getItem("sakinaVerseCard2") || "{}"); if (LOOKS[sv.look]) pref.look = sv.look; if (SIZES[sv.size]) pref.size = sv.size; pref.note = !!sv.note; pref.trans = !!sv.trans; pref.reciter = sv.reciter !== false; pref.hd = !!sv.hd; } catch (e) {}
  function savePref() { try { localStorage.setItem("sakinaVerseCard2", JSON.stringify(pref)); } catch (e) {} }

  var T = {
    ar: { hd: "فيديو بدقة 1080p (ملف أكبر)", transFail: "تعذّر تحميل الترجمة الآن، حاول مرة أخرى", video: "فيديو بالصوت", videoWait: "جارٍ تجهيز الفيديو… ", videoReady: "شارك الفيديو", videoSave: "حفظ الفيديو", videoFail: "تعذّر تجهيز الفيديو الآن، الصورة متاحة", titleAyah: "صورة الآية", titleDhikr: "صورة الذكر", wait: "جارٍ تجهيز الصورة…", fail: "تعذّر تجهيز الصورة. حاول مرة أخرى.", share: "مشاركة", whatsapp: "واتساب", x: "X", save: "حفظ الصورة", copy: "نسخ النص", copied: "نُسخ النص", copyFail: "تعذّر النسخ", look: "شكل الصورة", size: "مقاس الصورة", trans: "مع الترجمة الإنجليزية", reciter: "اسم القارئ", close: "إغلاق", hint: "الصورة على جهازك ومفيش حاجة بتترفع. واتساب وX بيشاركوا النص والرابط، والصورة من «مشاركة» أو «حفظ»." },
    en: { hd: "1080p video (bigger file)", transFail: "Couldn't load the translation now, try again", video: "Video with audio", videoWait: "Preparing the video… ", videoReady: "Share video", videoSave: "Save video", videoFail: "Couldn't prepare the video now, the image is ready", titleAyah: "Ayah image", titleDhikr: "Dhikr image", wait: "Preparing the image…", fail: "Couldn't prepare the image. Please try again.", share: "Share", whatsapp: "WhatsApp", x: "X", save: "Save image", copy: "Copy text", copied: "Text copied", copyFail: "Couldn't copy", look: "Look", size: "Size", trans: "English translation", reciter: "Reciter name", close: "Close", hint: "Made on your device; nothing is uploaded. WhatsApp/X share text + link; use Share/Save for the image." }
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
  /* SAKINA-MARK:START (generated by scripts/build_logo.py) */var SAKINA_MARK={"vb":[-60,-1025,1600,1280],"pages":"M-49 -188L-27 -183L-6 -178L16 -173L37 -169L59 -164L80 -159L102 -154L124 -149L145 -145L167 -140L188 -135L210 -131L231 -126L253 -121L275 -117L296 -112L318 -108L339 -103L361 -99L382 -94L404 -90L426 -85L447 -81L469 -77L490 -72L512 -68L534 -64L555 -60L577 -56L598 -52L620 -48L641 -44L663 -40L685 -36L706 -32L728 -29L749 -25L771 -22L792 -19L814 -16L814 185L792 183L771 182L749 180L728 178L706 176L685 174L663 172L641 170L620 168L598 165L577 163L555 161L534 159L512 156L490 154L469 152L447 149L426 147L404 144L382 142L361 140L339 137L318 135L296 132L275 130L253 127L231 124L210 122L188 119L167 117L145 114L124 112L102 109L80 106L59 104L37 101L16 98L-6 96L-27 93L-49 90ZM846 -16L863 -19L880 -23L897 -26L914 -29L932 -33L949 -37L966 -41L983 -45L1000 -49L1017 -53L1034 -57L1052 -61L1069 -65L1086 -69L1103 -74L1120 -78L1137 -82L1154 -87L1171 -91L1188 -96L1206 -100L1223 -105L1240 -109L1257 -114L1274 -118L1291 -123L1308 -128L1326 -132L1343 -137L1360 -142L1377 -147L1394 -151L1411 -156L1428 -161L1445 -166L1462 -171L1480 -176L1497 -181L1514 -186L1531 -189L1531 90L1514 92L1497 94L1480 97L1462 100L1445 102L1428 105L1411 108L1394 110L1377 113L1360 116L1343 118L1326 121L1308 123L1291 126L1274 129L1257 131L1240 134L1223 136L1206 139L1188 141L1171 144L1154 146L1137 148L1120 151L1103 153L1086 156L1069 158L1052 160L1034 162L1017 165L1000 167L983 169L966 171L949 173L932 175L914 177L897 179L880 181L863 183L846 185ZM612 121 669 18Q674 11 669 5Q664 -2 657 -1Q612 0 566 0Q521 0 474 -2Q472 -1 469 0Q466 1 465 3L409 105Q405 112 410 118Q414 124 421 125Q467 126 512 126Q558 126 604 126Q610 125 612 121Z","letters":"M261 -705 318 -806Q323 -812 318 -819Q313 -826 306 -825Q261 -826 216 -827Q170 -828 123 -831Q121 -830 118 -829Q115 -828 114 -827L58 -725Q54 -719 58 -712Q63 -706 70 -705Q116 -703 162 -702Q207 -701 253 -699Q259 -701 261 -705ZM78 -275Q107 -269 130 -276Q154 -283 170 -293L181 -134Q182 -126 190 -122Q199 -118 203 -124L277 -244L259 -506Q257 -577 215 -603Q206 -609 193 -612Q158 -620 120 -591V-592Q117 -590 112 -586Q108 -583 103 -577Q70 -541 40 -497Q11 -452 -5 -396Q-9 -385 -9 -369Q-9 -346 5 -326Q19 -307 40 -293Q60 -279 78 -275ZM156 -418Q156 -417 156 -416Q156 -415 156 -413Q156 -412 156 -411Q155 -410 155 -408Q150 -409 145 -409Q140 -410 135 -411Q121 -414 110 -419Q89 -431 79 -449Q76 -455 76 -458Q76 -460 79 -463Q84 -469 91 -474Q98 -478 106 -483Q116 -489 125 -487Q129 -486 131 -485Q133 -483 137 -481Q149 -475 152 -456Q156 -436 156 -418ZM491 -464 425 -540Q421 -545 416 -545Q410 -545 407 -542Q388 -521 368 -501Q349 -481 329 -460Q323 -453 330 -445L397 -368Q401 -363 406 -363Q411 -362 414 -366Q424 -376 428 -381Q433 -387 438 -392Q443 -397 453 -407Q463 -417 473 -427Q483 -437 493 -448Q498 -456 491 -464ZM394 -101 395 -101Q399 -100 403 -103Q430 -126 449 -158Q468 -190 483 -227Q488 -240 493 -250Q498 -261 498 -277Q498 -294 485 -296Q475 -298 470 -290Q457 -265 434 -256Q424 -253 404 -251Q385 -249 358 -249Q304 -250 215 -261Q206 -261 204 -254L184 -136Q183 -130 186 -125Q190 -120 196 -120Q243 -114 292 -113Q341 -111 379 -116Q382 -103 394 -101ZM592 -84 593 -84Q597 -83 601 -86Q628 -110 647 -142Q666 -174 681 -212Q686 -225 691 -235Q696 -246 696 -262Q696 -279 683 -281Q673 -283 668 -275Q655 -249 632 -239Q622 -236 602 -234Q583 -231 556 -232Q502 -232 413 -242Q404 -242 402 -234L382 -116Q381 -110 384 -105Q388 -100 394 -100Q441 -95 490 -94Q539 -93 577 -99Q580 -86 592 -84ZM789 -547 819 -235Q806 -232 788 -228Q770 -225 744 -224Q692 -222 614 -226Q605 -225 604 -219L583 -98Q582 -92 586 -87Q590 -82 597 -82Q633 -83 666 -85Q700 -87 732 -90Q780 -94 826 -144L833 -55Q834 -46 842 -46Q851 -46 855 -54L925 -181L889 -614Q960 -670 1030 -727Q1100 -783 1171 -842L1204 -968Q1205 -969 1205 -972Q1205 -973 1205 -974Q1205 -975 1205 -976Q1205 -992 1189 -988Q1186 -987 1183 -985Q1180 -983 1176 -980Q1102 -917 1028 -859Q955 -801 880 -741Q877 -738 875 -734L853 -651ZM1491 -511V-512Q1493 -520 1482 -523Q1471 -526 1465 -519Q1455 -502 1439 -487Q1423 -473 1406 -461Q1328 -409 1234 -365Q1139 -321 1050 -280L968 -244Q944 -235 919 -225Q894 -214 867 -204Q860 -201 858 -193L838 -59Q837 -53 841 -49Q845 -45 852 -47L1076 -146Q1147 -185 1224 -223Q1301 -261 1367 -305Q1364 -296 1358 -281Q1353 -266 1352 -252Q1351 -238 1360 -234Q1374 -228 1384 -235Q1394 -241 1400 -256Q1425 -316 1448 -382Q1472 -448 1491 -511Z","cover":"M-19 148L16 152L52 156L87 160L122 164L158 168L193 172L229 176L264 180L299 183L335 187L370 191L406 194L441 198L476 201L512 205L547 208L582 212L618 215L653 218L688 221L724 224L759 227L795 230L830 232L858 230L886 227L914 224L942 221L970 218L998 215L1026 212L1054 208L1082 205L1110 201L1138 198L1166 194L1193 191L1221 187L1249 183L1277 179L1305 176L1333 172L1361 168L1389 164L1417 160L1445 156L1473 152L1501 148","coverWidth":22,"star":"M830.0 -1010l26 66 66 26 -66 26 -26 66 -26 -66 -66 -26 66 -26z"};/* SAKINA-MARK:END */
  /* Sakina's wordmark: the word itself drawn as an open mushaf. h = height in px. */
  function markW(h) { return SAKINA_MARK ? h * SAKINA_MARK.vb[2] / SAKINA_MARK.vb[3] : 0; }
  function mark(ctx, right, cy, h, col) {
    var M = SAKINA_MARK; if (!M || typeof Path2D === "undefined") return 0;
    var s = h / M.vb[3], w = M.vb[2] * s;
    ctx.save(); ctx.translate(right - w - M.vb[0] * s, cy - h / 2 - M.vb[1] * s); ctx.scale(s, s);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    ctx.fill(new Path2D(M.pages), "evenodd"); ctx.fill(new Path2D(M.letters)); ctx.fill(new Path2D(M.star));
    ctx.lineWidth = M.coverWidth; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke(new Path2D(M.cover));
    ctx.restore(); return w;
  }
  /* old mark, kept as a fallback when Path2D is missing: the mihrab arch with its lamp */
  function arch(ctx, x, y, h, col) {
    var w = h * .75; ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2, h * .09); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - w / 2, y + h / 2); ctx.lineTo(x - w / 2, y);
    ctx.bezierCurveTo(x - w / 2, y - h * .3, x - w * .2, y - h * .38, x, y - h / 2);
    ctx.bezierCurveTo(x + w * .2, y - h * .38, x + w / 2, y - h * .3, x + w / 2, y); ctx.lineTo(x + w / 2, y + h / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, h * .09, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }


  /* row 140: the ayah number in an eight-point star, as the mushaf marks the end of an ayah: a light fill, a fine gold
     outline, an inner ring and the number in the middle */
  function ayahMark(ctx, cx, cy, mr, accent, ink, num, NF) {
    var r = mr * .98, k, ang, rr;
    ctx.save(); ctx.beginPath();
    for (k = 0; k < 16; k++) { ang = Math.PI / 8 * k - Math.PI / 2; rr = k % 2 ? r * .8 : r; ctx[k ? "lineTo" : "moveTo"](cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr); }
    ctx.closePath(); ctx.globalAlpha = .16; ctx.fillStyle = accent; ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineJoin = "round"; ctx.lineWidth = Math.max(2, mr * .075); ctx.strokeStyle = accent; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * .6, 0, Math.PI * 2); ctx.lineWidth = Math.max(1.2, mr * .045); ctx.globalAlpha = .75; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.shadowColor = "transparent"; ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = ink;
    ctx.font = "700 " + Math.round(mr * (num.length > 2 ? .56 : .72)) + "px " + NF; ctx.fillText(num, cx, cy + mr * .07);
    ctx.restore();
  }
  /* the owl and the birds of the home scene (the same drawings as scene-alive.js), drawn on the canvas from their
     small SVG: paths, ellipses and circles, each part with its own colour */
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
  var BIRD = '<g class="b-sleep"><path class="bd" d="M-6.4-4.6-14.6-1.4l1.4-1.6-2.2-.2L-6-2.4z"/><ellipse class="bd" cx="0" cy="-6.4" rx="7.6" ry="6.2"/>' +
    '<path class="bl" d="M-5.6-7.6C-2.6-4.4 2.2-3.6 5.6-5.6"/><circle class="bd" cx="4.8" cy="-11" r="4"/><path class="bl" d="M4.2-11.6q1.3 1 2.6 0"/>' +
    '<path class="bk" d="M8.4-10.6l2 .6-2 .7z"/><path class="bf" d="M-1.6-.4v-1.6M1.8-.4v-1.6M-3 0h2.6M.4 0h2.8"/></g>' +
    '<g class="b-awake"><g class="b-hop"><path class="bd" d="M-6-5.4-14.4-8.2l1-1.4-2.4.6L-5.6-3z"/><ellipse class="bd" cx="-.4" cy="-6.2" rx="7" ry="5.4" transform="rotate(-14 -.4 -6.2)"/>' +
    '<path class="bl" d="M-5.4-7.8C-2.4-5 1.6-4.4 4.6-6.4"/><g class="b-head"><circle class="bd" cx="5.4" cy="-12.6" r="3.7"/><circle class="be" cx="6.5" cy="-13.3" r=".8"/>' +
    '<path class="bk" d="M8.8-13.4l3 .8-3 .9z"/></g><path class="bf" d="M-1.4-.4v-2M1.8-.4v-2M-2.8 0h2.6M.4 0h2.8"/></g></g>' +
    '<g class="b-fly"><path class="bw" d="M-10-7q5-6 10 0q5-6 10 0"/><ellipse class="bd" cx="0" cy="-6.4" rx="4" ry="2.6"/><circle class="bd" cx="3.8" cy="-7.6" r="1.9"/></g>';
  var PART = { "ow-wing": ["#7a5236", "#2c1d12"], "ow-body": ["#7a5236", "#2c1d12"], "ow-skull": ["#7a5236", "#2c1d12"], "ow-tuft": ["#6a4630"], "ow-belly": ["#c49a68"],
    "ow-mark": [null, "#5a3a22"], "ow-face": ["#ecd5a8", "#a77d50"], "ow-iris": ["#f2bf4a"], "ow-pup": ["#24170c"], "ow-hl": ["#fffaf0"], "ow-beak": ["#d79a42"],
    "ow-feet": [null, "#d79a42"], bd: ["#f3e4c0", "rgba(58,45,32,.6)"], bl: [null, "rgba(58,45,32,.55)"], bk: ["#e2a649"], be: ["#241a10"], bf: [null, "#c19055"] };
  function sprite(ctx, svg, x, y, sc, flip, only) {
    if (typeof Path2D === "undefined") return;
    if (only) { var a = svg.indexOf('<g class="' + only + '">'), b = svg.indexOf('<g class="b-', a + 12); while (b > 0 && /^<g class="b-(hop|head)"/.test(svg.slice(b, b + 20))) b = svg.indexOf('<g class="b-', b + 12); if (a >= 0) svg = svg.slice(a, b > 0 ? b : undefined); }
    ctx.save(); ctx.translate(x, y); ctx.scale(sc * (flip ? -1 : 1), sc); ctx.lineCap = "round"; ctx.lineJoin = "round";
    svg.replace(/<(path|ellipse|circle)\b([^>]*)\/>/g, function (m, tag, at) {
      var g = function (n) { var q = at.match(new RegExp(" " + n + '="([^"]*)"')); return q ? q[1] : null; };
      var cls = (g("class") || "").split(" "), col = null;
      for (var i = 0; i < cls.length && !col; i++) col = PART[cls[i]];
      if (!col || /ow-lid/.test(at)) return m;
      var pth;
      if (tag === "path") pth = new Path2D(g("d"));
      else { pth = new Path2D(); var cx = +g("cx"), cy = +g("cy"), rx = +(g("rx") || g("r")), ry = +(g("ry") || g("r")), rot = (g("transform") || "").match(/rotate\((-?[\d.]+)/); pth.ellipse(cx, cy, rx, ry, rot ? rot[1] * Math.PI / 180 : 0, 0, Math.PI * 2); }
      if (col[0]) { ctx.fillStyle = col[0]; ctx.fill(pth); }
      if (col[1]) { ctx.strokeStyle = col[1]; ctx.lineWidth = col[0] ? .6 : .8; ctx.stroke(pth); }
      return m;
    });
    ctx.restore();
  }
  /* the tree of the home scene on the card's left edge: a tapering trunk on its roots, a full crown of scalloped lobes lit
     from the sky side, one branch with the owl near the trunk and two birds further out (asleep by night). Returns the top
     of the crown, so the words stay above it. */
  function treeArt(ctx, W, hz, ground, L, H) {
    var s = Math.min(W, H * .8) / 1080, /* smaller on the square card, so the words keep their room */ seed = 23, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var blob = function (cx, cy, rx, ry, n) {
      var p = [], k, d = new Path2D();
      for (k = 0; k <= n; k++) { var a = -Math.PI / 2 + k / n * Math.PI * 2, j = k === n ? p[0][2] : 1 + (rnd() - .5) * .14; p.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j, j]); }
      d.moveTo(p[0][0], p[0][1]);
      for (k = 1; k <= n; k++) { var am = -Math.PI / 2 + (k - .5) / n * Math.PI * 2, jm = (p[k - 1][2] + p[k][2]) / 2 * 1.2; d.quadraticCurveTo(cx + Math.cos(am) * rx * jm, cy + Math.sin(am) * ry * jm, p[k][0], p[k][1]); }
      d.closePath(); return d;
    };
    var tx = 118 * s, ty = hz - 30 * s, bx = 96 * s;
    /* trunk and roots */
    ctx.beginPath(); ctx.moveTo(bx - 34 * s, ground);
    ctx.bezierCurveTo(bx - 26 * s, ground - (ground - ty) * .3, tx - 30 * s, ty + (ground - ty) * .5, tx - 15 * s, ty);
    ctx.lineTo(tx + 15 * s, ty); ctx.bezierCurveTo(tx + 9 * s, ty + (ground - ty) * .45, bx + 32 * s, ground - (ground - ty) * .35, bx + 36 * s, ground);
    ctx.closePath(); ctx.fillStyle = L.bark; ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx, ground + 4 * s, 78 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
    /* crown */
    var cx = 96 * s, cy = hz - 96 * s, RX = 206 * s, RY = 110 * s, top = 1e9;
    var lobes = [[-.5, .2, .5, .5], [-.05, -.18, .56, .6], [.42, .16, .42, .46], [-.22, -.6, .44, .4], [.24, -.5, .4, .38], [.1, .52, .44, .34]];
    lobes.forEach(function (q, i) {
      var ex = cx + RX * q[0], ey = cy + RY * q[1], rx = RX * q[2], ry = RY * q[3];
      top = Math.min(top, ey - ry * 1.1);
      ctx.fillStyle = i > 2 ? L.leaf[0] : L.leaf[0]; ctx.globalAlpha = 1; ctx.fill(blob(ex, ey, rx, ry, 9 + i));
    });
    lobes.forEach(function (q) {
      var ex = cx + RX * q[0], ey = cy + RY * q[1], rx = RX * q[2], ry = RY * q[3];
      ctx.globalAlpha = L.day ? .75 : .6; ctx.fillStyle = L.leaf[1]; ctx.fill(blob(ex + rx * .2, ey - ry * .3, rx * .5, ry * .38, 7));
    });
    ctx.globalAlpha = 1;
    /* the branch, under the crown, reaching right; the owl near the trunk, two birds toward the tip */
    var by = cy + RY * .82, bx2 = 400 * s, bend = by + 10 * s;
    ctx.beginPath(); ctx.moveTo(tx, by - 8 * s);
    ctx.bezierCurveTo(tx + (bx2 - tx) * .35, by - 8 * s, tx + (bx2 - tx) * .7, by - 2 * s, bx2, bend);
    ctx.bezierCurveTo(tx + (bx2 - tx) * .7, by + 4 * s, tx + (bx2 - tx) * .35, by + 8 * s, tx, by + 10 * s);
    ctx.closePath(); ctx.fillStyle = L.bark; ctx.fill();
    ctx.fillStyle = L.leaf[0];
    [[bx2 - 4 * s, bend - 16 * s, -24], [bx2 + 2 * s, bend - 2 * s, 18], [bx2 - 40 * s, by - 16 * s, -50]].forEach(function (q) {
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(q[2] * Math.PI / 180); ctx.scale(2.6 * s, 2.6 * s);
      ctx.fill(new Path2D("M0 0c3.4-3.6 9-3.6 12.4 0c-3.4 3.6-9 3.6-12.4 0z")); ctx.restore();
    });
    var on = function (x) { return by + (bend - by) * (x - tx) / (bx2 - tx) - 6 * s; };
    var birdPart = L.day ? "b-awake" : "b-sleep";
    sprite(ctx, BIRD, 345 * s, on(345 * s), 3.1 * s, true, birdPart);
    sprite(ctx, BIRD, 292 * s, on(292 * s), 2.9 * s, false, birdPart);
    sprite(ctx, OWL, 196 * s, on(196 * s) + 2 * s, 3.6 * s, false);
    return top;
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
    var QF = '"Scheherazade New","Amiri Quran","Amiri",serif', RF = '"Aref Ruqaa","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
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
    ctx.font = ctx.direction === "ltr" ? "700 42px " + EF : "700 58px " + RF; ctx.fillStyle = L.accent; /* row 140: larger, in Ruqaa */
    ctx.fillText(c.title, W / 2, sz.top + 6);
    var tw = meas(c.title).width;
    if (!L.minimal) {
      ctx.strokeStyle = L.accent; ctx.globalAlpha = .65; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2 - 28, sz.top + 6); ctx.lineTo(W / 2 - tw / 2 - 104, sz.top + 6);
      ctx.moveTo(W / 2 + tw / 2 + 28, sz.top + 6); ctx.lineTo(W / 2 + tw / 2 + 104, sz.top + 6); ctx.stroke(); ctx.globalAlpha = 1;
    }
    /* text + note auto-fit: shrink font, then line-height, until it fits */
    var top = sz.top + 80, bottom = sz.bottom - 118, maxW = W - 2 * sz.side;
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
      mr = Math.max(17, fs * .46);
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
    /* final guard (item 9): nothing may run past the card. At the smallest size the note (tafsir or
       translation) goes first; if the ayah still doesn't fit, its lines sit closer, never outside. */
    if (fs < 18) {
      fs = 18; ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total > bottom - top && showNote) { showNote = false; nlines = []; total = lines.length * lh + pillH; }
      if (total > bottom - top) { lh = Math.max(fs * 1.25, (bottom - top - pillH) / lines.length); total = lines.length * lh + pillH; }
    }
    ctx.measureText = meas;
    var y0 = top + Math.max(0, (bottom - top - total) * .5);
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) {
      var ly = y0 + lh * (k + .5);
      if (l.indexOf(NUM) < 0) { ctx.fillText(l, W / 2, ly); return; }
      var t = l.replace(/\u00A0?\u2063#/, ""), lw = meas(t).width, full = lw + mr * 2.4, cx = W / 2 - full / 2 + mr;
      ctx.textAlign = "right"; ctx.fillText(t, W / 2 + full / 2, ly); ctx.textAlign = "center";
      ayahMark(ctx, cx, ly, mr, L.accent, L.ink, num, NF);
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
      ctx.fillStyle = ink; ctx.fillText(c.ref, W / 2, y); y += 54; /* row 140: a little more air between the footer's lines */
    }
    if (c.reciter && pref.reciter) {
      var rt = (en ? "Recited by " : "بصوت ") + c.reciter;
      ctx.direction = en ? "ltr" : "rtl"; ctx.font = "30px " + (en ? EF : NF); ctx.fillStyle = sub;
      ctx.fillText(rt, W / 2, y); y += 50;
    }
    ctx.font = "26px " + EF; var ut = "sakinaquran.net", uw = meas(ut).width, gp = 18;
    if (markW(50) && typeof Path2D !== "undefined") {
      var mw = markW(50), bx = W / 2 + (mw + gp + uw) / 2;
      mark(ctx, bx, y - 6, 50, ink);
      ctx.textAlign = "right"; ctx.direction = "ltr"; ctx.fillStyle = ink; ctx.fillText(ut, bx - mw - gp, y);
    } else {
      ctx.direction = "rtl"; ctx.font = "700 30px " + NF; var bt = "سكينة", bww = meas(bt).width;
      ctx.font = "26px " + EF; var rowW = 30 + gp + bww + gp + uw, bx2 = W / 2 + rowW / 2;
      arch(ctx, bx2 - 15, y - 2, 32, accent);
      ctx.textAlign = "right"; ctx.direction = "rtl"; ctx.font = "700 30px " + NF; ctx.fillStyle = ink; ctx.fillText(bt, bx2 - 30 - gp, y);
      ctx.direction = "ltr"; ctx.font = "26px " + EF; ctx.fillText(ut, bx2 - 30 - gp - bww - gp, y);
    }
    ctx.textAlign = "center"; ctx.direction = en ? "ltr" : "rtl";
    ctx.font = "700 24px " + NF; ctx.fillStyle = accent; ctx.globalAlpha = .9;
    ctx.fillText(en ? "Sadaqah jariyah · share it" : "صدقة جارية · شاركها", W / 2, y + 50); ctx.globalAlpha = 1;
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
    var QF = '"Scheherazade New","Amiri Quran","Amiri",serif', RF = '"Aref Ruqaa","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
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
    if (L.day) {
      /* a high sun in a clear day sky (the garden) */
      var dx = W * .8, dy = H * (story ? .11 : .13), dg = ctx.createRadialGradient(dx, dy, 20, dx, dy, W * .5);
      dg.addColorStop(0, "rgba(255,246,214,.95)"); dg.addColorStop(.12, "rgba(255,240,200,.55)"); dg.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = dg; ctx.fillRect(0, 0, W, hz);
      ctx.beginPath(); ctx.arc(dx, dy, 40, 0, Math.PI * 2); ctx.fillStyle = "#fff7df"; ctx.fill();
    } else if (L.moon) {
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
    mosque(ctx, W * (L.tree ? .78 : .24), near + 6, story ? 1.05 : .9, L.hills[2]);
    hillPath(ctx, W, H, near, 18, 1.2, 2.9, 4.2); ctx.fillStyle = L.hills[2]; ctx.fill();
    var crownTop = L.tree ? treeArt(ctx, W, hz, near + 14, L, H) : 1e9;
    /* grain and a gentle vignette */
    ctx.fillStyle = L.day ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.025)"; for (i = 0; i < 2200; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
    var vg = ctx.createRadialGradient(W / 2, H * .42, Math.min(W, H) * .35, W / 2, H * .45, Math.max(W, H) * .85);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, L.day ? "rgba(60,50,20,.12)" : "rgba(0,0,0,.35)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    /* a fine frame */
    rrect(ctx, 30, 30, W - 60, H - 60, 34); ctx.strokeStyle = L.day ? "rgba(60,50,30,.22)" : "rgba(255,255,255,.28)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    /* title, small and spaced, between two short rules */
    var ty = story ? 250 : 120; /* story safe zone: clear of platform UI */
    ctx.direction = en && /^[\x00-\x7f]/.test(c.title) ? "ltr" : "rtl";
    /* row 140: the surah's name larger, in the site's Ruqaa (the headline's lettering), so it leads the card */
    ctx.font = ctx.direction === "ltr" ? "700 42px " + EF : "700 60px " + RF; ctx.fillStyle = L.accent;
    var tw = meas(c.title).width;
    ctx.fillText(c.title, W / 2, ty);
    ctx.strokeStyle = L.accent; ctx.globalAlpha = .7; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2 - 30, ty); ctx.lineTo(W / 2 - tw / 2 - 110, ty); ctx.moveTo(W / 2 + tw / 2 + 30, ty); ctx.lineTo(W / 2 + tw / 2 + 110, ty); ctx.stroke(); ctx.globalAlpha = 1;
    star(ctx, W / 2 - tw / 2 - 120, ty, 7, L.accent); star(ctx, W / 2 + tw / 2 + 120, ty, 7, L.accent);
    /* the text block, above the hills */
    var top = ty + 84, bottom = Math.min(hz - 36, crownTop - 16), maxW = W - 2 * 96;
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
      mr = Math.max(17, fs * .46);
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
    /* final guard (item 9): nothing may run past the card. At the smallest size the note (tafsir or
       translation) goes first; if the ayah still doesn't fit, its lines sit closer, never outside. */
    if (fs < 18) {
      fs = 18; ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total > bottom - top && showNote) { showNote = false; nlines = []; total = lines.length * lh + pillH; }
      if (total > bottom - top) { lh = Math.max(fs * 1.25, (bottom - top - pillH) / lines.length); total = lines.length * lh + pillH; }
    }
    ctx.measureText = meas;
    var y0 = top + Math.max(0, (bottom - top - total) * .5);
    ctx.save(); ctx.shadowColor = L.day ? "rgba(255,252,240,.85)" : "rgba(0,0,0,.45)"; ctx.shadowBlur = L.day ? 18 : 22; ctx.shadowOffsetY = L.day ? 0 : 3;
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) {
      var ly = y0 + lh * (k + .5);
      if (l.indexOf(NUM) < 0) { ctx.fillText(l, W / 2, ly); return; }
      var t = l.replace(/\u00A0?\u2063#/, ""), lw = meas(t).width, full = lw + mr * 2.4, cx = W / 2 - full / 2 + mr;
      ctx.textAlign = "right"; ctx.fillText(t, W / 2 + full / 2, ly); ctx.textAlign = "center";
      ayahMark(ctx, cx, ly, mr, L.accent, L.ink, num, NF);
      ctx.font = fs + "px " + font;
    });
    ctx.restore();
    var yy = y0 + lines.length * lh;
    if (c.count) {
      ctx.direction = "rtl"; ctx.font = "700 34px " + NF; var cw = meas(c.count).width + 80, cy = yy + pillH / 2 + 4;
      rrect(ctx, W / 2 - cw / 2, cy - 28, cw, 56, 28); ctx.fillStyle = L.day ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.14)"; ctx.fill(); ctx.strokeStyle = L.day ? "rgba(60,50,30,.3)" : "rgba(255,255,255,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = L.ink; ctx.fillText(c.count, W / 2, cy + 2);
      yy += pillH;
    }
    if (showNote) {
      yy += gap;
      var nh = nlines.length * nlh + 2 * pad;
      rrect(ctx, 96 - 8, yy, W - 2 * 88, nh, 26); ctx.fillStyle = L.day ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.24)"; ctx.fill(); ctx.strokeStyle = L.day ? "rgba(60,50,30,.18)" : "rgba(255,255,255,.18)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.direction = noteEn ? "ltr" : "rtl"; ctx.fillStyle = L.day ? "rgba(30,40,25,.9)" : "rgba(255,255,255,.9)"; ctx.font = (noteEn ? "italic " : "") + nfs + "px " + (noteEn ? EF : NF);
      nlines.forEach(function (l, k) { ctx.fillText(l, W / 2, yy + pad + nlh * (k + .5)); });
    }
    /* footer on the dark ridge, inside the safe zone */
    footer(ctx, c, L.day ? { ink: "rgba(255,255,255,.97)", sub: "rgba(255,255,255,.86)", accent: "#fbe3a6" } : { ink: "rgba(255,255,255,.94)", sub: "rgba(255,255,255,.8)", accent: L.accent }, W, H - (story ? 166 : 102), meas, NF, EF);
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
    var QF = '"Scheherazade New","Amiri Quran","Amiri",serif', RF = '"Aref Ruqaa","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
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
      mr = Math.max(17, fs * .5);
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
    /* final guard (item 9): nothing may run past the card. At the smallest size the note (tafsir or
       translation) goes first; if the ayah still doesn't fit, its lines sit closer, never outside. */
    if (fs < 18) {
      fs = 18; ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh + 2 * pad : 0);
      if (total > bottom - top && showNote) { showNote = false; nlines = []; total = lines.length * lh + pillH; }
      if (total > bottom - top) { lh = Math.max(fs * 1.25, (bottom - top - pillH) / lines.length); total = lines.length * lh + pillH; }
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
    ctx.globalAlpha = .9; ctx.font = "26px " + EF; var ut = "sakinaquran.net", uw = meas(ut).width, gapB = 18, by = fy + 122;
    if (markW(50) && typeof Path2D !== "undefined") {
      var mw = markW(50), bx = W / 2 + (mw + gapB + uw) / 2;
      mark(ctx, bx, by - 6, 50, L.sub);
      ctx.textAlign = "right"; ctx.direction = "ltr"; ctx.fillStyle = L.sub; ctx.fillText(ut, bx - mw - gapB, by);
    } else {
      ctx.direction = "rtl"; ctx.font = "700 30px " + NF; var bt = "سكينة", bww = meas(bt).width;
      ctx.font = "26px " + EF; var rowW = 30 + gapB + bww + gapB + uw, bx2 = W / 2 + rowW / 2;
      arch(ctx, bx2 - 15, by - 2, 34, L.gold);
      ctx.textAlign = "right"; ctx.direction = "rtl"; ctx.font = "700 30px " + NF; ctx.fillStyle = L.sub; ctx.fillText(bt, bx2 - 30 - gapB, by);
      ctx.direction = "ltr"; ctx.font = "26px " + EF; ctx.fillText(ut, bx2 - 30 - gapB - bww - gapB, by);
    }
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
    ".vc-sheet{width:min(560px,100%);max-height:94dvh;overflow:auto;background:var(--panel,#fbf6ea);color:var(--ink,#1f170b);border-radius:22px 22px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 40px rgba(0,0,0,.3);transform:translateY(24px);transition:transform .25s cubic-bezier(.2,.8,.2,1)}.vc-ov.show .vc-sheet{transform:none}" +
    "@media(min-width:700px){.vc-ov{align-items:center}.vc-sheet{border-radius:22px}}" +
    ".vc-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.vc-top h2{margin:0;font-size:1.05rem;color:var(--gold,#a8782c)}" +
    ".vc-x{width:44px;height:44px;border-radius:50%;border:1px solid var(--rule,#e3d6b8);background:transparent;color:inherit;font-size:1.3rem;cursor:pointer}" +
    ".vc-sw{display:inline-block;width:16px;height:16px;border-radius:50%;margin-inline-end:7px;vertical-align:-3px;border:1px solid rgba(0,0,0,.18)}" +
    ".vc-frame img{transition:opacity .28s ease,transform .34s cubic-bezier(.16,1,.3,1)}.vc-frame img.vc-swap{opacity:0;transform:scale(.985)}" +
    ".vc-chip{transition:border-color .18s,color .18s,background .18s,transform .12s}.vc-chip:active{transform:scale(.97)}" +
    ".vc-frame{display:grid;place-items:center;min-height:240px;border-radius:14px;background:var(--panel-2,#f3ead3);overflow:hidden}.vc-frame img{display:block;width:100%;height:auto;max-height:58dvh;object-fit:contain}.vc-wait{margin:0;color:var(--dim,#7a6a4d);font-size:.9rem}" +
    ".vc-opts{display:grid;gap:8px;margin:12px 0}.vc-row{display:flex;justify-content:center;flex-wrap:wrap;gap:6px}" +
    ".vc-chip{min-height:44px;padding:6px 16px;border-radius:999px;border:1px solid var(--rule,#e3d6b8);background:var(--panel,#fbf6ea);color:inherit;font:inherit;font-size:.9rem;cursor:pointer}.vc-chip[aria-pressed=true]{border-color:var(--gold,#a8782c);color:var(--gold,#a8782c);background:var(--panel-2,#f3ead3)}" +
    ".vc-acts{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}.vc-acts .vc-main{background:var(--gold,#a8782c);border-color:var(--gold,#a8782c);color:var(--gold-ink,#fff);font-weight:600}" +
    ".vc-hint{margin:10px 0 0;text-align:center;color:var(--dim,#7a6a4d);font-size:.76rem}.vc-chip:focus-visible,.vc-x:focus-visible{outline:2px solid var(--gold,#a8782c);outline-offset:2px}" +
    "@media (prefers-reduced-motion:reduce){.vc-ov,.vc-sheet,.vc-frame img,.vc-chip{transition:none}} html[data-motion=reduce] .vc-frame img{transition:none}" +
    /* Dec 24 (his ask): a calmer, app-like panel instead of rows of pills */
    ".vc-sheet{padding-top:8px}.vc-sheet::before{content:'';display:block;width:40px;height:5px;border-radius:9px;background:var(--rule,#e3d6b8);margin:0 auto 8px}" +
    ".vc-top h2{font-size:1rem}.vc-x{width:38px;height:38px;font-size:1.1rem;background:var(--panel-2,#f3ead3);border:0}" +
    ".vc-frame{border-radius:18px;box-shadow:0 14px 34px -18px rgba(0,0,0,.45)}" +
    ".vc-opts{gap:14px;margin:16px 0 14px}.vc-sec{display:grid;gap:8px}.vc-lbl{font-size:.74rem;color:var(--dim,#7a6a4d);padding-inline:2px}" +
    ".vc-looks{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;gap:12px;padding:2px 2px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.vc-looks::-webkit-scrollbar{display:none}" +
    ".vc-looks .vc-chip{flex:0 0 auto;display:grid;justify-items:center;gap:6px;min-height:0;padding:0;border:0;background:none;font-size:.74rem;color:var(--dim,#7a6a4d)}" +
    ".vc-looks .vc-sw{width:46px;height:46px;margin:0;border:2px solid var(--panel,#fbf6ea);box-shadow:0 0 0 1px var(--rule,#e3d6b8);transition:box-shadow .18s,transform .18s}" +
    ".vc-looks .vc-chip[aria-pressed=true]{background:none;color:var(--ink,#1f170b);font-weight:600}.vc-looks .vc-chip[aria-pressed=true] .vc-sw{box-shadow:0 0 0 2px var(--gold,#a8782c);transform:scale(1.06)}" +
    ".vc-sizes{flex-wrap:nowrap;gap:0;padding:4px;border-radius:14px;background:var(--panel-2,#f3ead3)}" +
    ".vc-sizes .vc-chip{flex:1;min-height:40px;border:0;border-radius:11px;background:none;font-size:.85rem;color:var(--dim,#7a6a4d)}" +
    ".vc-sizes .vc-chip[aria-pressed=true]{background:var(--panel,#fbf6ea);color:var(--ink,#1f170b);font-weight:600;box-shadow:0 2px 8px -3px rgba(0,0,0,.25)}" +
    ".vc-toggles{flex-direction:column;flex-wrap:nowrap;gap:0;border-radius:14px;background:var(--panel-2,#f3ead3);overflow:hidden}" +
    ".vc-toggles .vc-chip{display:flex;align-items:center;justify-content:space-between;min-height:48px;padding:0 14px;border:0;border-radius:0;background:none;text-align:start;font-size:.88rem}" +
    ".vc-toggles .vc-chip+.vc-chip{border-top:1px solid var(--rule,#e3d6b8)}" +
    ".vc-toggles .vc-chip::after{content:'';flex:0 0 auto;width:38px;height:22px;border-radius:99px;background:var(--rule,#e3d6b8) radial-gradient(circle at 11px 50%,#fff 8px,transparent 8.5px);transition:background .2s}" +
    ".vc-toggles .vc-chip[aria-pressed=true]{color:inherit;background:none}.vc-toggles .vc-chip[aria-pressed=true]::after{background:var(--gold,#a8782c) radial-gradient(circle at 27px 50%,#fff 8px,transparent 8.5px)}" +
    "[dir=rtl] .vc-toggles .vc-chip::after{background:var(--rule,#e3d6b8) radial-gradient(circle at 27px 50%,#fff 8px,transparent 8.5px)}[dir=rtl] .vc-toggles .vc-chip[aria-pressed=true]::after{background:var(--gold,#a8782c) radial-gradient(circle at 11px 50%,#fff 8px,transparent 8.5px)}" +
    ".vc-acts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}" +
    ".vc-acts .vc-chip{display:grid;justify-items:center;align-content:center;gap:6px;min-height:72px;padding:8px 4px;border-radius:16px;border:0;background:var(--panel-2,#f3ead3);font-size:.76rem}" +
    ".vc-acts .vc-chip::before{content:'';width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}" +
    ".vc-acts [data-whatsapp]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.2.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z'/%3E%3C/svg%3E\")}" +
    ".vc-acts [data-x]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z'/%3E%3C/svg%3E\")}" +
    ".vc-acts [data-save]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'/%3E%3C/svg%3E\")}" +
    ".vc-acts [data-copy]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Crect x='8' y='8' width='12' height='12' rx='2.5'/%3E%3Cpath d='M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2'/%3E%3C/svg%3E\")}" +
    ".vc-acts [data-share],.vc-acts [data-video],.vc-acts [data-vsave]{grid-column:1/-1;grid-auto-flow:column;justify-content:center;min-height:52px;border-radius:999px;font-size:.95rem}" +
    ".vc-acts [data-share]{order:-3}.vc-acts [data-video]{order:-2}.vc-acts [data-vsave]{order:-1}" +
    ".vc-acts [data-share]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'/%3E%3C/svg%3E\")}" +
    ".vc-acts [data-video],.vc-acts [data-vsave]{--ic:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Crect x='3' y='6' width='13' height='12' rx='2.5'/%3E%3Cpath d='m16 10 5-3v10l-5-3z'/%3E%3C/svg%3E\");background:none;box-shadow:inset 0 0 0 1px var(--gold,#a8782c);color:var(--gold,#a8782c)}" +
    ".vc-acts .vc-main{background:var(--gold,#a8782c);box-shadow:none;color:var(--gold-ink,#fff)}" +
    ".vc-acts .vc-chip[hidden]{display:none}.vc-hint{font-size:.72rem;opacity:.85}" +
    "html.vc-lock,html.vc-lock body{overflow:hidden}.vc-ov{overscroll-behavior:contain}.vc-sheet{max-height:calc(100dvh - 16px);overscroll-behavior:contain}" +
    ".vc-top{position:sticky;top:-8px;z-index:2;margin:-8px -16px 10px;padding:8px 16px;background:var(--panel,#fbf6ea)}" +
    /* desktop editor (item 10): the preview and the choices sit side by side, so nothing needs scrolling */
    "@media (min-width:900px) and (min-height:560px){.vc-sheet{width:min(1040px,96vw);max-height:92dvh;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,1fr);grid-template-areas:'top top' 'frame opts' 'frame acts' 'frame hint';column-gap:28px;align-content:start}" +
    ".vc-top{grid-area:top}.vc-frame{grid-area:frame;align-self:start;position:sticky;top:56px;max-height:calc(92dvh - 90px)}.vc-frame img{max-height:calc(92dvh - 110px);width:auto;max-width:100%;object-fit:contain}" +
    ".vc-opts{grid-area:opts;margin-top:0}.vc-acts{grid-area:acts}.vc-hint{grid-area:hint}.vc-sheet::before{display:none}}" +
    /* while a new design is drawn, the actions wait (item 7) */
    ".vc-ov.vc-busy .vc-acts button[disabled]{opacity:.5;cursor:progress}";
  var ov, cur = null, blob = null, url = "", busy = 0, lastFocus = null, t = T.ar;
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }
  function chips(kind, map, lang) {
    return '<div class="vc-sec"><span class="vc-lbl">' + T[lang][kind] + '</span><div class="vc-row vc-' + kind + 's" role="group" aria-label="' + T[lang][kind] + '">' + Object.keys(map).map(function (k) {
      var sw = map[k].sw ? '<span class="vc-sw" style="background:' + map[k].sw + '" aria-hidden="true"></span>' : "";
      return '<button type="button" class="vc-chip" data-' + kind + '="' + k + '" aria-pressed="' + (pref[kind] === k) + '">' + sw + '<span class="vc-cl">' + map[k][lang] + '</span></button>';
    }).join("") + '</div></div>';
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
  /* Each answer is tied to the card, surah and ayah that asked for it: a late answer for a card
     that was closed or replaced is dropped, so a card never gets another ayah's translation
     (audit 162). A failed load is not kept, so the next tap tries again (audit 163). */
  function ensureTrans() {
    var c = cur;
    if (!c || c.lang === "en" || !(c.surah >= 1 && c.ayah >= 1) || c._trans) return Promise.resolve();
    var n = c.surah, a = c.ayah;
    if (!transCache[n]) transCache[n] = fetch("/quran-text-en/" + String(n).padStart(3, "0") + ".json")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { delete transCache[n]; return null; });
    return transCache[n].then(function (d) {
      if (c !== cur || c.surah !== n || c.ayah !== a) return;
      if (d && (d.surah == null || +d.surah === n) && d.ayahs && d.ayahs[a - 1]) { c._trans = d.ayahs[a - 1]; return; }
      /* no translation: the chip goes back off and says so, instead of looking on with none drawn */
      pref.trans = false; syncOptChips(); savePref(); if (ov) toast(t.transFail);
    });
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
    if (canVideo(c)) optChips.push('<button type="button" class="vc-chip" data-hd aria-pressed="' + pref.hd + '">' + t.hd + '</button>');
    var noteChip = optChips.length ? '<div class="vc-row vc-toggles">' + optChips.join("") + '</div>' : "";
    ov.innerHTML = '<div class="vc-sheet" role="dialog" aria-modal="true" aria-labelledby="vcTitle"><div class="vc-top"><h2 id="vcTitle">' + (c.kind === "dhikr" ? t.titleDhikr : t.titleAyah) + '</h2><button type="button" class="vc-x" aria-label="' + t.close + '">×</button></div>' +
      '<div class="vc-frame"><p class="vc-wait" role="status">' + t.wait + '</p><img alt="" hidden></div>' +
      '<div class="vc-opts">' + chips("look", LOOKS, lang) + chips("size", SIZES, lang) + noteChip + '</div>' +
      '<div class="vc-acts"><button type="button" class="vc-chip vc-main" data-share hidden>' + t.share + '</button><button type="button" class="vc-chip" data-whatsapp>' + t.whatsapp + '</button><button type="button" class="vc-chip" data-x>' + t.x + '</button><button type="button" class="vc-chip" data-save>' + t.save + '</button><button type="button" class="vc-chip" data-copy>' + t.copy + '</button>' + (canVideo(c) ? '<button type="button" class="vc-chip vc-video" data-video>' + videoLabel(c, t) + '</button><button type="button" class="vc-chip" data-vsave hidden>' + t.videoSave + '</button>' : "") + '</div>' +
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
      else if (b.hasAttribute("data-hd")) { pref.hd = !pref.hd; b.setAttribute("aria-pressed", String(pref.hd)); savePref(); resetVideo(); }
      else if (b.hasAttribute("data-reciter")) { pref.reciter = !pref.reciter; b.setAttribute("aria-pressed", String(pref.reciter)); savePref(); render(); }
      else {
        var kind = b.hasAttribute("data-look") ? "look" : b.hasAttribute("data-size") ? "size" : ""; if (!kind) return;
        pref[kind] = b.getAttribute("data-" + kind); savePref();
        ov.querySelectorAll("[data-" + kind + "]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      }
    });
    /* swipe the sheet down from its top to close it */
    (function () {
      var sh = ov.querySelector(".vc-sheet"), y0 = null, dy = 0;
      sh.addEventListener("touchstart", function (e) { if (sh.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
      sh.addEventListener("touchmove", function (e) { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { sh.style.transition = "none"; sh.style.transform = "translateY(" + dy + "px)"; } else y0 = null; }, { passive: true });
      sh.addEventListener("touchend", function () { if (y0 === null) return; y0 = null; sh.style.transition = ""; sh.style.transform = ""; if (dy > 110) close(); });
    })();
    ov.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      var f = [].filter.call(ov.querySelectorAll("button"), function (x) { return !x.hidden; }), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.body.appendChild(ov);
    /* Dec 24 (his ask): keep the page where it was. The page behind no longer scrolls while the
       sheet is open, and closing puts you back at the same spot. */
    scrollKeep = window.scrollY; document.documentElement.classList.add("vc-lock");
    /* the phone's back button closes the sheet instead of leaving the page */
    try { if (!(history.state && history.state.vc)) history.pushState(Object.assign({}, history.state || {}, { vc: 1 }), ""); } catch (e) {}
    requestAnimationFrame(function () { if (ov) ov.classList.add("show"); });
  }
  function close(fromPop) {
    if (!ov) return;
    fromPop = fromPop === true;
    ov.classList.remove("show");
    var o = ov; ov = null; setTimeout(function () { o.remove(); }, 220);
    stopVideo();
    if (url) URL.revokeObjectURL(url); url = ""; blob = null;
    document.documentElement.classList.remove("vc-lock");
    if (!fromPop) { try { if (history.state && history.state.vc) history.back(); } catch (e) {} }
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    if (scrollKeep != null) { var y = scrollKeep; scrollKeep = null; window.scrollTo(0, y); }
  }
  var scrollKeep = null;
  window.addEventListener("popstate", function () { if (ov) close(true); });
  function render() {
    if (!ov || !cur) return Promise.resolve();
    var my = ++busy, img = ov.querySelector(".vc-frame img"), wait = ov.querySelector(".vc-wait");
    resetVideo();
    /* the old picture can't be saved or shared while the new one is drawn (audit item 7) */
    drawing = my; blob = null; setActs(false);
    var cv = draw(cur);
    return new Promise(function (res, rej) { cv.toBlob(function (b) { if (b) res(b); else rej(new Error("blob")); }, "image/png"); }).then(function (b) {
      if (!ov || my !== busy) return;
      blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
      var swap = !img.hidden && img.src;
      if (swap) img.classList.add("vc-swap");
      img.src = url; img.alt = cur.title + (cur.ref ? " · " + cur.ref : ""); img.hidden = false; wait.hidden = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () { img.classList.remove("vc-swap"); }); });
      var f = file(); ov.querySelector("[data-share]").hidden = !(f && navigator.canShare && navigator.canShare({ files: [f] }));
      drawing = 0; setActs(fontsOk);
    });
  }
  var drawing = 0, fontsOk = true;
  function setActs(on) {
    if (!ov) return;
    ov.querySelectorAll("[data-save],[data-share],[data-whatsapp],[data-video]").forEach(function (b) { b.disabled = !on; b.setAttribute("aria-disabled", String(!on)); });
    ov.classList.toggle("vc-busy", !on);
  }
  function file() { try { return blob ? new File([blob], (cur.file || "sakina") + ".png", { type: "image/png" }) : null; } catch (e) { return null; } }
  function fire(name, p) { try { if (cur && cur.track) cur.track(name, p); else if (window.sakinaTrack) window.sakinaTrack(name, p); } catch (e) {} }
  function save() {
    if (!url || drawing || !blob || !fontsOk) return;
    var a = document.createElement("a"); a.href = url; a.download = (cur.file || "sakina") + ".png";
    document.body.appendChild(a); a.click(); a.remove();
    fire(cur.kind + "_image_save");
  }
  function share() {
    if (drawing || !fontsOk) return;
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
      l.href = "/fonts.css?v=e0ce6b97";
      l.onload = res; l.onerror = res; document.head.appendChild(l);
    });
    return sheetP;
  }
  /* Ayah video (Mo, Dec 21 «اعملهم كلهم»): the card as it is now, with the
     ayah recited by Mishary Alafasy (per-ayah audio via api.alquran.cloud),
     recorded in the browser with MediaRecorder. The first tap prepares the
     video in real time; sharing waits for a second tap because share sheets
     need a fresh tap. Nothing is uploaded. */
  /* One id per export: a recording that finishes after its card was closed or replaced is thrown
     away, never shown or shared under another ayah (audit 169). */
  var vBlob = null, vBusy = false, vJob = 0, vLive = null;
  function stopVideo() {
    vJob++; vBusy = false; vBlob = null;
    var l = vLive; vLive = null;
    if (l) { try { l.rec && l.rec.state !== "inactive" && l.rec.stop(); } catch (e) {}
      try { l.stream && l.stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
      try { cancelAnimationFrame(l.raf()); } catch (e) {} try { l.actx && l.actx.close(); } catch (e) {} }
  }
  /* video size (item 11): 720p by default, 1080p on the user's choice */
  function vMax() { return pref.hd ? 1080 : 720; }
  function vBits() { return pref.hd ? 6000000 : 2500000; }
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
  function videoLabel(c, t) {
    return (c.range && c.range.length > 1 ? (c.lang === "en" ? "Video of ayat " + c.range[0].ayah + "–" + c.range[c.range.length - 1].ayah : "فيديو الآيات " + ard(c.range[0].ayah) + "–" + ard(c.range[c.range.length - 1].ayah)) : t.video);
  }
  function resetVideo() {
    if (vBusy || !ov) return; vBlob = null;
    var vb = ov.querySelector("[data-video]"), sv = ov.querySelector("[data-vsave]");
    if (vb) { vb.textContent = videoLabel(cur || {}, T[cur && cur.lang === "en" ? "en" : "ar"]); vb.classList.remove("vc-main"); }
    if (sv) sv.hidden = true;
  }
  function ayahBytes(surah, ayah) {
    return fetch("https://api.alquran.cloud/v1/ayah/" + surah + ":" + ayah + "/ar.alafasy")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return null; })
      .then(function (d) {
        var p3 = function (n) { return String(n).padStart(3, "0"); }, id = p3(surah) + p3(ayah);
        var list = [].concat(d && d.data ? [d.data.audio].concat(d.data.audioSecondary || []) : [],
          ["https://everyayah.com/data/Alafasy_128kbps/" + id + ".mp3", "https://verses.quran.com/Alafasy/mp3/" + id + ".mp3"]).filter(Boolean);
        var tryAt = function (i) {
          if (i >= list.length) return Promise.reject(new Error("no audio"));
          return fetch(list[i], { mode: "cors", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .catch(function () { return tryAt(i + 1); });
        };
        return tryAt(0);
      });
  }
  /* Dec 24 (his ask): the range video uses the voice that is playing. The surah file is
     read with byte ranges around the chosen ayat (CBR mp3, so bytes map to time), decoded, and
     cut at the ayah timings. Any failure falls back to Alafasy per ayah. */
  function clipAudio(clip, actx) {
    var url = clip.url, ac = window.AbortController ? new AbortController() : null;
    var get = function (opt) { return fetch(url, Object.assign({ mode: "cors", credentials: "omit" }, opt)); };
    return Promise.all([
      get({ method: "HEAD" }).then(function (r) { var n = +r.headers.get("content-length"); if (!r.ok || !n) throw new Error("len"); return n; }),
      get({ headers: { Range: "bytes=0-9" } }).then(function (r) { if (r.status !== 206) throw new Error("range"); return r.arrayBuffer(); })
    ]).then(function (res) {
      var total = res[0], h = new Uint8Array(res[1]), tag = 0;
      if (h[0] === 73 && h[1] === 68 && h[2] === 51) tag = 10 + ((h[6] & 127) << 21 | (h[7] & 127) << 14 | (h[8] & 127) << 7 | (h[9] & 127));
      var bps = (total - tag) / clip.dur, pad = 0.8;
      var t0 = Math.max(0, clip.startMs / 1000 - pad), t1 = Math.min(clip.dur, clip.endMs / 1000 + pad);
      var b0 = Math.floor(tag + t0 * bps), b1 = Math.min(total - 1, Math.ceil(tag + t1 * bps));
      if (b1 - b0 > 24e6) throw new Error("too long");
      return get({ headers: { Range: "bytes=" + b0 + "-" + b1 }, signal: ac ? ac.signal : undefined }).then(function (r) {
        if (r.status !== 206) { if (ac) ac.abort(); throw new Error("range"); }
        return r.arrayBuffer();
      }).then(function (buf) {
        return new Promise(function (ok, no) { var p = actx.decodeAudioData(buf, ok, no); if (p && p.then) p.then(ok, no); });
      }).then(function (ab) {
        var lead = clip.startMs / 1000 - (b0 - tag) / bps, len = (clip.endMs - clip.startMs) / 1000;
        var s0 = Math.max(0, Math.round(lead * ab.sampleRate)), n = Math.min(ab.length - s0, Math.round(len * ab.sampleRate));
        if (n < ab.sampleRate) throw new Error("short");
        var out = actx.createBuffer(ab.numberOfChannels, n, ab.sampleRate), fade = Math.min(n, Math.round(ab.sampleRate * 0.25));
        for (var c = 0; c < ab.numberOfChannels; c++) {
          var d = out.getChannelData(c); d.set(ab.getChannelData(c).subarray(s0, s0 + n));
          for (var i = 0; i < fade; i++) { d[i] *= i / fade; d[n - 1 - i] *= i / fade; }
        }
        return { buf: out, marks: clip.marks.map(function (m) { return Math.max(0, (m - clip.startMs) / 1000); }) };
      });
    });
  }
  /* Dec 24 (his ask, like «مجلس القرّاء»): a video of several ayat in a row, picked in the
     full-screen view. Each ayah's recitation is fetched and joined with a short pause, and the
     card shows each ayah while it is recited. */
  function rangeVideo(btn, card, lang, t, actx, fail, job, mine) {
    var list = card.range.slice(0, 10), gap = 0.35;
    var dec = function (buf) { return new Promise(function (res, rej) { var p = actx.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); };
    var got = 0;
    var alafasy = function () {
      return Promise.all(list.map(function (r) {
        return ayahBytes(card.surah, r.ayah).then(dec).then(function (b) { got++; btn.textContent = t.videoWait + (lang === "en" ? got + "/" + list.length : ard(got) + "/" + ard(list.length)); return b; });
      })).then(function (bufs) {
        var rate = bufs[0].sampleRate, ch = Math.max.apply(null, bufs.map(function (b) { return b.numberOfChannels; }));
        var gapN = Math.round(gap * rate), total = bufs.reduce(function (n, b) { return n + Math.round(b.duration * rate) + gapN; }, 0);
        var out = actx.createBuffer(ch, total, rate), at = 0, marks = [];
        bufs.forEach(function (b) {
          marks.push(at / rate);
          for (var c = 0; c < ch; c++) out.getChannelData(c).set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)).subarray(0, Math.min(b.length, total - at)), at);
          at += Math.round(b.duration * rate) + gapN;
        });
        card.voiceUsed = "alafasy";
        return { buf: out, marks: marks };
      });
    };
    (card.clip ? clipAudio(card.clip, actx).then(function (r) { card.voiceUsed = "reciter"; return r; }, alafasy) : alafasy()).then(function (got2) {
      if (!mine()) { fail(); return; }
      var out = got2.buf, marks = got2.marks;
      var srcs = list.map(function (r) {
        return draw(Object.assign({}, card, { reciter: card.voiceUsed === "alafasy" && card.reciter ? (lang === "en" ? "Mishary Alafasy" : "مشاري العفاسي") : card.reciter, ayah: r.ayah, num: r.ayah, text: r.text, ref: card.refBase ? card.refBase + " · الآية " + ard(r.ayah) : card.ref }));
      });
      var sc = Math.min(1, vMax() / srcs[0].width), W = Math.round(srcs[0].width * sc / 2) * 2, H = Math.round(srcs[0].height * sc / 2) * 2;
      var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      var ctx = cv.getContext("2d"), dur = out.duration + 0.4, t0 = 0, raf = 0;
      var frame = function () {
        var el = t0 ? (actx.currentTime - t0) : 0, k = Math.max(0, Math.min(1, el / dur)), i = 0;
        while (i < marks.length - 1 && el >= marks[i + 1]) i++;
        var since = el - marks[i];
        ctx.globalAlpha = 1; ctx.drawImage(srcs[i], 0, 0, W, H);
        if (i > 0 && since < 0.35) { ctx.globalAlpha = 1 - since / 0.35; ctx.drawImage(srcs[i - 1], 0, 0, W, H); ctx.globalAlpha = 1; }
        var bw = W * 0.5, bx = (W - bw) / 2, by = H - Math.max(14, H * 0.018);
        ctx.fillStyle = "rgba(201,154,69,.25)"; ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = "#c99a45"; ctx.fillRect(bx + bw * (1 - k), by, bw * k, 4);
        btn.textContent = t.videoWait + (lang === "en" ? Math.round(k * 100) + "%" : ard(Math.round(k * 100)) + "٪");
        raf = requestAnimationFrame(frame);
      };
      frame();
      var dest = actx.createMediaStreamDestination(), node = actx.createBufferSource();
      node.buffer = out; node.connect(dest);
      var stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
      var type = vType(), chunks = [], rec;
      try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: vBits() } : undefined); } catch (e) { cancelAnimationFrame(raf); fail(); return; }
      vLive = { rec: rec, stream: stream, actx: actx, raf: function () { return raf; } };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        cancelAnimationFrame(raf); try { actx.close(); } catch (e) {}
        try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
        if (job !== vJob) return;
        vBusy = false; vLive = null;
        if (!chunks.length || !mine()) { fail(); return; }
        vBlob = new Blob(chunks, { type: rec.mimeType || type || "video/webm" });
        btn.disabled = false; btn.textContent = t.videoReady; btn.classList.add("vc-main");
        var sv = ov.querySelector("[data-vsave]"); if (sv) sv.hidden = false;
        fire("ayah_video", { seconds: Math.round(out.duration), ayat: list.length });
      };
      (actx.resume ? actx.resume() : Promise.resolve()).then(function () {
        rec.start(250); t0 = actx.currentTime; node.start();
        setTimeout(function () { try { rec.state !== "inactive" && rec.stop(); } catch (e) {} }, dur * 1000);
      });
    }).catch(fail);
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
    var card = cur, job = ++vJob, AC = window.AudioContext || window.webkitAudioContext, actx = new AC();
    var mine = function () { return job === vJob && ov && cur === card; };
    var fail = function () { try { actx.close(); } catch (e) {} if (job !== vJob) return; vBusy = false; vLive = null; btn.disabled = false; btn.textContent = videoLabel(card, t); if (ov) toast(t.videoFail); fire("ayah_video_fail"); };
    if (card.range && card.range.length > 1) { rangeVideo(btn, card, lang, t, actx, fail, job, mine); return; }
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
        if (!mine()) { fail(); return; }
        /* this audio is always Mishary Alafasy, so the name on the video says so (audit 170) */
        var src = draw(Object.assign({}, card, { reciter: card.reciter ? (lang === "en" ? "Mishary Alafasy" : "مشاري العفاسي") : card.reciter })), sc = Math.min(1, vMax() / src.width), W = Math.round(src.width * sc / 2) * 2, H = Math.round(src.height * sc / 2) * 2;
        var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        var ctx = cv.getContext("2d"), dur = audio.duration + 0.6, t0 = 0, raf = 0;
        var frame = function () {
          var el = t0 ? (actx.currentTime - t0) : 0, k = Math.max(0, Math.min(1, el / dur));
          ctx.globalAlpha = 1; ctx.drawImage(src, 0, 0, W, H);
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
        try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: vBits() } : undefined); } catch (e) { cancelAnimationFrame(raf); fail(); return; }
        vLive = { rec: rec, stream: stream, actx: actx, raf: function () { return raf; } };
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          cancelAnimationFrame(raf); try { actx.close(); } catch (e) {}
          try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
          if (job !== vJob) return;
          vBusy = false; vLive = null;
          if (!chunks.length || !mine()) { fail(); return; }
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
    stopVideo();
    cur = c; build(c);
    var fonts = sheet().then(function () { return document.fonts && document.fonts.load ? Promise.all([document.fonts.load('48px "Amiri Quran"', c.quran ? String(c.text).slice(0, 40) : "بسم"), document.fonts.load('500 48px "Scheherazade New"', c.quran ? String(c.text).slice(0, 40) : "بسم"), document.fonts.load('700 40px "Aref Ruqaa"', c.title || "سورة"), document.fonts.load('700 40px "Amiri"', c.title), document.fonts.load('40px "Amiri"', "بسم")]) : null; });
    var faceOk = function () { try { return !document.fonts || (document.fonts.check('48px "Amiri Quran"', "بسم") && document.fonts.check('500 48px "Scheherazade New"', "بسم") && document.fonts.check('40px "Amiri"', "بسم")); } catch (e) { return true; } };
    fontsOk = false;
    fonts.then(function () { if (!fontsOk) { fontsOk = true; if (ov && cur === c) render(); } }, function () {});
    setTimeout(function () { if (!fontsOk && ov && cur === c) { fontsOk = true; if (!drawing) setActs(true); } }, 12000);
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 3500); })]).then(function () { if (faceOk()) fontsOk = true; return pref.trans ? ensureTrans() : null; }).then(render).then(function () {
      var x = ov && ov.querySelector("[data-save]"); if (x) try { x.focus({ preventScroll: true }); } catch (e) { x.focus(); }
      fire(c.kind + "_image", { look: pref.look, size: pref.size });
    }).catch(function () { var w = ov && ov.querySelector(".vc-wait"); if (w) w.textContent = t.fail; });
  }
  window.sakinaVerseCard = { open: open, draw: draw };
})();
