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
   can add the tafsir. Three looks and two sizes (post 4:5, story 9:16); the
   choice is remembered.

   api: window.sakinaVerseCard.open({
     kind: "ayah" | "dhikr", lang: "ar" | "en",
     title,          // cartouche: «سورة الفتح» or «أذكار الصباح»
     text,           // Arabic text (ayah without its number, or the dhikr)
     num,            // ayah number, drawn in its ornate brackets
     ref,            // line under the text: «الفتح · الآية ٤» / «صحيح مسلم»
     count,          // dhikr only: «٣ مرات»
     quran,          // true: set in the Quran font
     note,           // optional second block: English translation, or tafsir
     noteLabel,      // a chip that turns the note on and off (ar only)
     file,           // file name without extension
     track           // optional analytics hook (name, params)
   }) */
(function () {
  if (window.sakinaVerseCard) return;
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (s) { return String(s).replace(/\d/g, function (d) { return AR[d]; }); };
  var LOOKS = {
    mushaf: { ar: "مصحف", en: "Mushaf", p1: "#fbf5e4", p2: "#efe1bf", edge: "rgba(120,84,30,.18)", ink: "#1f170b", note: "#4a3b22", band: "#1d5a45", band2: "#14443a", gold: "#c39645", goldL: "#e6c987", head: "#1d5a45", headInk: "#f4e0a8", sub: "#6e5630", dots: "rgba(110,80,30,.045)", pill: "rgba(29,90,69,.1)" },
    emerald: { ar: "زمرّدي", en: "Emerald", p1: "#174a3a", p2: "#06201a", edge: "rgba(0,0,0,.32)", ink: "#faf3e2", note: "rgba(250,243,226,.82)", band: "#0b2b22", band2: "#082019", gold: "#d9ad58", goldL: "#f1d491", head: "#0b2b22", headInk: "#f1d491", sub: "rgba(241,212,145,.85)", dots: "rgba(241,212,145,.03)", pill: "rgba(241,212,145,.12)" },
    night: { ar: "ليلي", en: "Night", p1: "#1e2b4f", p2: "#0a1024", edge: "rgba(0,0,0,.38)", ink: "#f5f0e3", note: "rgba(245,240,227,.8)", band: "#111a36", band2: "#0b1229", gold: "#d6b064", goldL: "#efd59a", head: "#111a36", headInk: "#efd59a", sub: "rgba(239,213,154,.85)", dots: "rgba(239,213,154,.03)", pill: "rgba(239,213,154,.12)" }
  };
  var SIZES = { post: { ar: "منشور", en: "Post", w: 1080, h: 1350 }, story: { ar: "ستوري", en: "Story", w: 1080, h: 1920 } };
  var pref = { look: "mushaf", size: "post", note: false };
  try { var sv = JSON.parse(localStorage.getItem("sakinaVerseCard") || localStorage.getItem("sakinaAyahImg") || "{}"); if (LOOKS[sv.look]) pref.look = sv.look; if (SIZES[sv.size]) pref.size = sv.size; pref.note = !!sv.note; } catch (e) {}
  function savePref() { try { localStorage.setItem("sakinaVerseCard", JSON.stringify(pref)); } catch (e) {} }

  var T = {
    ar: { titleAyah: "صورة الآية", titleDhikr: "صورة الذكر", wait: "جارٍ تجهيز الصورة…", fail: "تعذّر تجهيز الصورة. حاول مرة أخرى.", share: "مشاركة", save: "حفظ الصورة", copy: "نسخ النص", copied: "نُسخ النص", copyFail: "تعذّر النسخ", look: "شكل الصورة", size: "مقاس الصورة", close: "إغلاق", hint: "الصورة بتتعمل على جهازك، ومفيش حاجة بتترفع." },
    en: { titleAyah: "Ayah image", titleDhikr: "Dhikr image", wait: "Preparing the image…", fail: "Couldn't prepare the image. Please try again.", share: "Share", save: "Save image", copy: "Copy text", copied: "Text copied", copyFail: "Couldn't copy", look: "Look", size: "Size", close: "Close", hint: "The image is made on your device; nothing is uploaded." }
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
  function draw(c) {
    var L = LOOKS[pref.look], S = SIZES[pref.size], en = c.lang === "en";
    var QF = '"Amiri Quran","Amiri",serif', NF = '"Amiri","Traditional Arabic",serif', EF = 'Georgia,"Times New Roman",serif';
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d"), W = S.w, H = S.h, i;
    cv.width = W; cv.height = H;
    /* paper */
    var g = ctx.createLinearGradient(0, 0, W * .3, H); g.addColorStop(0, L.p1); g.addColorStop(1, L.p2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = L.dots; for (i = 0; i < 2400; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .4, W / 2, H / 2, Math.max(W, H) * .78);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, L.edge); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    /* border band: thinner than the old card, so the text has the room */
    var o = 30, bw = 34, cc = o + bw / 2;
    ctx.fillStyle = L.band;
    ctx.fillRect(o, o, W - 2 * o, bw); ctx.fillRect(o, H - o - bw, W - 2 * o, bw); ctx.fillRect(o, o, bw, H - 2 * o); ctx.fillRect(W - o - bw, o, bw, H - 2 * o);
    ctx.strokeStyle = L.gold; ctx.lineWidth = 2.5; ctx.strokeRect(o, o, W - 2 * o, H - 2 * o); ctx.strokeRect(o + bw, o + bw, W - 2 * (o + bw), H - 2 * (o + bw));
    var sx = (W - 2 * cc) / Math.max(1, Math.round((W - 2 * cc) / 54)), sy = (H - 2 * cc) / Math.max(1, Math.round((H - 2 * cc) / 54));
    for (var x = cc + sx; x < W - cc - 1; x += sx) { star(ctx, x, cc, 8, L.gold); star(ctx, x, H - cc, 8, L.gold); }
    for (var y = cc + sy; y < H - cc - 1; y += sy) { star(ctx, cc, y, 8, L.gold); star(ctx, W - cc, y, 8, L.gold); }
    [[cc, cc], [W - cc, cc], [cc, H - cc], [W - cc, H - cc]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 28, 0, Math.PI * 2); ctx.fillStyle = L.band2; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 2.5; ctx.stroke();
      star(ctx, p[0], p[1], 20, L.gold); star(ctx, p[0], p[1], 8, L.band2);
    });
    var inX = o + bw + 18;
    ctx.globalAlpha = .5; ctx.strokeStyle = L.gold; ctx.lineWidth = 1.2; ctx.strokeRect(inX, inX, W - 2 * inX, H - 2 * inX); ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    /* title cartouche, sized to its title */
    ctx.direction = "rtl"; ctx.font = "700 46px " + NF;
    var tw = Math.min(W - 2 * inX - 180, Math.max(360, ctx.measureText(c.title).width + 120)), hy = inX + 78;
    cartouche(ctx, W / 2, hy, tw, 84); ctx.fillStyle = L.head; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 3; ctx.stroke();
    cartouche(ctx, W / 2, hy, tw - 26, 64); ctx.strokeStyle = L.goldL; ctx.lineWidth = 1.2; ctx.stroke();
    star(ctx, W / 2 - tw / 2 - 52, hy, 12, L.gold); star(ctx, W / 2 + tw / 2 + 52, hy, 12, L.gold);
    ctx.fillStyle = L.headInk; ctx.fillText(c.title, W / 2, hy + 3);
    /* the space between the cartouche and the footer holds the text blocks */
    var footH = 150, fy = H - inX - footH, top = hy + 76, bottom = fy - 26, maxW = W - 2 * (inX + 58);
    var arWords = words(c.text + (c.num ? " \uFD3F" + ard(c.num) + "\uFD3E" : ""));
    var showNote = !!(c.note && (en || pref.note));
    var noteWords = showNote ? String(c.note).trim().split(/\s+/) : [];
    var pillH = c.count ? 76 : 0, gap = showNote ? 50 : 0;
    var font = c.quran ? QF : NF, ratio = c.quran ? 2.15 : 1.95;
    var fs, lines, lh, nfs = 0, nlines = [], nlh = 0, total = 0;
    for (fs = 70; fs >= 26; fs -= 2) {
      ctx.direction = "rtl"; ctx.font = fs + "px " + font;
      lines = balanced(ctx, arWords, maxW); lh = fs * ratio;
      if (showNote) {
        nfs = Math.max(22, Math.round(fs * (en ? .5 : .54)));
        ctx.direction = en ? "ltr" : "rtl"; ctx.font = (en ? "italic " : "") + nfs + "px " + (en ? EF : NF);
        nlines = balanced(ctx, noteWords, maxW - 30); nlh = nfs * (en ? 1.45 : 1.8);
      }
      total = lines.length * lh + pillH + (showNote ? gap + nlines.length * nlh : 0);
      if (total <= bottom - top) break;
    }
    var y0 = top + Math.max(0, (bottom - top - total) / 2);
    ctx.direction = "rtl"; ctx.fillStyle = L.ink; ctx.font = fs + "px " + font;
    lines.forEach(function (l, k) { ctx.fillText(l, W / 2, y0 + lh * (k + .5)); });
    var yy = y0 + lines.length * lh;
    if (c.count) {
      ctx.font = "700 32px " + NF; var pw = ctx.measureText(c.count).width + 64, py = yy + pillH / 2;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(W / 2 - pw / 2, py - 25, pw, 50, 25); else ctx.rect(W / 2 - pw / 2, py - 25, pw, 50);
      ctx.fillStyle = L.pill; ctx.fill(); ctx.strokeStyle = L.gold; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = L.sub; ctx.fillText(c.count, W / 2, py + 2);
      yy += pillH;
    }
    if (showNote) {
      yy += gap;
      ctx.strokeStyle = L.gold; ctx.lineWidth = 1.5; ctx.globalAlpha = .7;
      ctx.beginPath(); ctx.moveTo(W / 2 - 120, yy - gap / 2); ctx.lineTo(W / 2 - 16, yy - gap / 2); ctx.moveTo(W / 2 + 16, yy - gap / 2); ctx.lineTo(W / 2 + 120, yy - gap / 2); ctx.stroke(); ctx.globalAlpha = 1;
      star(ctx, W / 2, yy - gap / 2, 7, L.gold);
      ctx.direction = en ? "ltr" : "rtl"; ctx.fillStyle = L.note; ctx.font = (en ? "italic " : "") + nfs + "px " + (en ? EF : NF);
      nlines.forEach(function (l, k) { ctx.fillText(l, W / 2, yy + nlh * (k + .5)); });
    }
    /* footer: ornament, reference, brand */
    ctx.strokeStyle = L.gold; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(W / 2 - 180, fy + 8); ctx.lineTo(W / 2 - 20, fy + 8); ctx.moveTo(W / 2 + 20, fy + 8); ctx.lineTo(W / 2 + 180, fy + 8); ctx.stroke();
    star(ctx, W / 2, fy + 8, 10, L.gold);
    ctx.fillStyle = L.sub;
    if (c.ref) { var ltr = /^[\x00-\x7f]/.test(c.ref); ctx.direction = ltr ? "ltr" : "rtl"; ctx.font = "700 36px " + (ltr ? EF : NF); ctx.fillText(c.ref, W / 2, fy + 62); }
    ctx.direction = "ltr"; ctx.globalAlpha = .85; ctx.font = "28px " + NF; ctx.fillText("sakinaquran.net · سكينة", W / 2, fy + 112); ctx.globalAlpha = 1;
    return cv;
  }

  /* ---------- the sheet ---------- */
  var css = ".vc-ov{position:fixed;inset:0;z-index:1000;background:rgba(10,14,12,.55);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}.vc-ov.show{opacity:1}" +
    ".vc-sheet{width:min(560px,100%);max-height:94vh;overflow:auto;background:var(--panel,#fbf6ea);color:var(--ink,#1f170b);border-radius:22px 22px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 40px rgba(0,0,0,.3);transform:translateY(24px);transition:transform .25s cubic-bezier(.2,.8,.2,1)}.vc-ov.show .vc-sheet{transform:none}" +
    "@media(min-width:700px){.vc-ov{align-items:center}.vc-sheet{border-radius:22px}}" +
    ".vc-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.vc-top h2{margin:0;font-size:1.05rem;color:var(--gold,#a8782c)}" +
    ".vc-x{width:44px;height:44px;border-radius:50%;border:1px solid var(--rule,#e3d6b8);background:transparent;color:inherit;font-size:1.3rem;cursor:pointer}" +
    ".vc-frame{display:grid;place-items:center;min-height:240px;border-radius:14px;background:var(--panel-2,#f3ead3);overflow:hidden}.vc-frame img{display:block;width:100%;height:auto;max-height:58vh;object-fit:contain}.vc-wait{margin:0;color:var(--dim,#7a6a4d);font-size:.9rem}" +
    ".vc-opts{display:grid;gap:8px;margin:12px 0}.vc-row{display:flex;justify-content:center;flex-wrap:wrap;gap:6px}" +
    ".vc-chip{min-height:44px;padding:6px 16px;border-radius:999px;border:1px solid var(--rule,#e3d6b8);background:var(--panel,#fbf6ea);color:inherit;font:inherit;font-size:.9rem;cursor:pointer}.vc-chip[aria-pressed=true]{border-color:var(--gold,#a8782c);color:var(--gold,#a8782c);background:var(--panel-2,#f3ead3)}" +
    ".vc-acts{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}.vc-acts .vc-main{background:var(--gold,#a8782c);border-color:var(--gold,#a8782c);color:var(--gold-ink,#fff);font-weight:600}" +
    ".vc-hint{margin:10px 0 0;text-align:center;color:var(--dim,#7a6a4d);font-size:.76rem}.vc-chip:focus-visible,.vc-x:focus-visible{outline:2px solid var(--gold,#a8782c);outline-offset:2px}" +
    "@media (prefers-reduced-motion:reduce){.vc-ov,.vc-sheet{transition:none}}";
  var ov, cur = null, blob = null, url = "", busy = 0, lastFocus = null, t = T.ar;
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }
  function chips(kind, map, lang) {
    return '<div class="vc-row" role="group" aria-label="' + T[lang][kind] + '">' + Object.keys(map).map(function (k) {
      return '<button type="button" class="vc-chip" data-' + kind + '="' + k + '" aria-pressed="' + (pref[kind] === k) + '">' + map[k][lang] + '</button>';
    }).join("") + '</div>';
  }
  function build(c) {
    var lang = c.lang === "en" ? "en" : "ar"; t = T[lang];
    if (!document.getElementById("vcCss")) { var st = el("style"); st.id = "vcCss"; st.textContent = css; document.head.appendChild(st); }
    if (ov) ov.remove();
    ov = el("div", "vc-ov"); ov.setAttribute("dir", lang === "en" ? "ltr" : "rtl"); ov.setAttribute("lang", lang);
    var noteChip = c.note && c.noteLabel && lang === "ar" ? '<div class="vc-row"><button type="button" class="vc-chip" data-note aria-pressed="' + pref.note + '">' + esc(c.noteLabel) + '</button></div>' : "";
    ov.innerHTML = '<div class="vc-sheet" role="dialog" aria-modal="true" aria-labelledby="vcTitle"><div class="vc-top"><h2 id="vcTitle">' + (c.kind === "dhikr" ? t.titleDhikr : t.titleAyah) + '</h2><button type="button" class="vc-x" aria-label="' + t.close + '">×</button></div>' +
      '<div class="vc-frame"><p class="vc-wait" role="status">' + t.wait + '</p><img alt="" hidden></div>' +
      '<div class="vc-opts">' + chips("look", LOOKS, lang) + chips("size", SIZES, lang) + noteChip + '</div>' +
      '<div class="vc-acts"><button type="button" class="vc-chip vc-main" data-share hidden>' + t.share + '</button><button type="button" class="vc-chip" data-save>' + t.save + '</button><button type="button" class="vc-chip" data-copy>' + t.copy + '</button></div>' +
      '<p class="vc-hint">' + t.hint + '</p></div>';
    ov.addEventListener("click", function (e) {
      if (e.target === ov || e.target.closest(".vc-x")) { close(); return; }
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-share")) share();
      else if (b.hasAttribute("data-save")) save();
      else if (b.hasAttribute("data-copy")) copy();
      else if (b.hasAttribute("data-note")) { pref.note = !pref.note; b.setAttribute("aria-pressed", String(pref.note)); savePref(); render(); }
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
    var cv = draw(cur);
    return new Promise(function (res, rej) { cv.toBlob(function (b) { if (b) res(b); else rej(new Error("blob")); }, "image/png"); }).then(function (b) {
      if (!ov || my !== busy) return;
      blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
      img.src = url; img.alt = cur.title + (cur.ref ? " · " + cur.ref : ""); img.hidden = false; wait.hidden = true;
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
    navigator.share({ files: [f], title: cur.title, text: "https://sakinaquran.net" }).then(function () { fire(cur.kind + "_image_share"); }).catch(function () {});
  }
  function toast(msg) {
    var tt = el("div"); tt.setAttribute("role", "status"); tt.textContent = msg;
    tt.style.cssText = "position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:1001;background:#1f2a24;color:#fff;padding:10px 16px;border-radius:12px;font-size:.9rem";
    document.body.appendChild(tt); setTimeout(function () { tt.remove(); }, 2200);
  }
  function copy() {
    if (!cur) return;
    var txt = cur.text + (cur.num ? " ﴿" + ard(cur.num) + "﴾" : "") + (cur.count ? "\n(" + cur.count + ")" : "") + (cur.lang === "en" && cur.note ? "\n\n" + cur.note : "") + "\n" + (cur.ref ? "[" + cur.ref + "]\n" : "") + "https://sakinaquran.net";
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(t.copied); }).catch(function () { toast(t.copyFail); });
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
  function open(c) {
    if (!c || !c.text) return;
    lastFocus = document.activeElement;
    cur = c; build(c);
    var fonts = sheet().then(function () { return document.fonts && document.fonts.load ? Promise.all([document.fonts.load('48px "Amiri Quran"', c.quran ? String(c.text).slice(0, 40) : "بسم"), document.fonts.load('700 40px "Amiri"', c.title), document.fonts.load('40px "Amiri"', "بسم")]) : null; });
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 3500); })]).then(render).then(function () {
      var x = ov && ov.querySelector("[data-save]"); if (x) x.focus();
      fire(c.kind + "_image", { look: pref.look, size: pref.size });
    }).catch(function () { var w = ov && ov.querySelector(".vc-wait"); if (w) w.textContent = t.fail; });
  }
  window.sakinaVerseCard = { open: open, draw: draw };
})();
