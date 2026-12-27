"use strict";
/* وضع العرض — full-screen vertical player view made for screen recording
   (TikTok / Reels / Shorts). Loaded lazily by app-core.js on the first tap of
   «وضع العرض» in the player sheet, together with player-stage.css and, when
   needed, player-text.js (whose api it reuses) and mushaf-data.js (page
   layout for «صفحة المصحف»). Nothing here is in the initial load.

   Sakina's own look: a now-playing header (the surah number in an
   eight-point star, the surah name and the reciter), the verse in a compact
   glass card over a living background, and quiet controls under it. Backgrounds (light, geometric ornament, starry sky, domes at
   dawn, plain) and colour sets are picked in the customise panel; all are
   drawn in CSS, so nothing heavy is downloaded.

   Two display modes:
   - «آية واحدة»: the recited ayah, large. «جمل» (default) shows a long ayah
     phrase by phrase, split at its waqf marks and timed in proportion to the
     phrase length inside the ayah's own start..end (mp3quran gives ayah
     timings only, so the phrase timing is an estimate); «الآية كاملة» shows
     the whole ayah and glides a long one upward.
   - «صفحة المصحف»: the Madina-mushaf page that holds the recited ayah (page
     boundaries, juz and page number from Tanzil quran-data, CC BY 3.0, as in
     /mushaf/), set as text on a paper card with the recited ayah highlighted;
     the page turns by itself when the recitation moves to the next page.

   Text and timings come from player-text.js (Tanzil Uthmani verbatim; mp3quran
   v4 ayah-timings keyed by the recitation code in the audio URL). With no
   valid timings nothing is ever guessed: «آية واحدة» folds the card away and
   says sync is unavailable, and «صفحة المصحف» turns pages by hand only.

   «إخفاء الكلمات» folds the ayah card away and keeps the player, as in the
   recitation clips people share. The card also stays folded during the
   isti'adha and basmalah. In «صفحة المصحف», «المصحف بالشاشة كلها» lays the
   page itself over the whole screen (and tries full screen + a screen wake
   lock); a swipe turns the page and a tap brings the controls back. Look settings persist in localStorage (sakina:stage). */
(function () {
  if (window.sakinaStage) return;
  var audio = document.getElementById("audio");
  var PT = window.sakinaPlayerText && window.sakinaPlayerText.api;
  if (!audio || !PT) return;

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (s) { return String(s).replace(/\d/g, function (d) { return AR[d]; }); };
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = function () { return reducedMotion.matches || document.documentElement.dataset.motion === "reduce"; };
  var MANUAL_PAGE_MS = 12000;

  var FONTS = [
    { id: "amiri-quran", label: "أميري قرآن", family: "Amiri Quran", css: '"Amiri Quran","Amiri",serif' },
    { id: "amiri", label: "أميري", family: "Amiri", css: '"Amiri","Amiri Quran",serif' },
    { id: "scheherazade", label: "شهرزاد", family: "Scheherazade New", css: '"Scheherazade New","Amiri Quran",serif', g: "Scheherazade+New:wght@400;700" },
    { id: "naskh", label: "نسخ", family: "Noto Naskh Arabic", css: '"Noto Naskh Arabic","Amiri Quran",serif', g: "Noto+Naskh+Arabic:wght@400;600" }
  ];
  var THEMES = [
    { id: "emerald", label: "زمرّدي وذهبي", sw: "linear-gradient(135deg,#0d3b2e 50%,#e2b866 50%)" },
    { id: "night", label: "كحلي وذهبي", sw: "linear-gradient(135deg,#0d1a3a 50%,#e2c27a 50%)" },
    { id: "dawn", label: "فجر", sw: "linear-gradient(135deg,#3a1c4a 50%,#f2b89a 50%)" },
    { id: "amber", label: "عنبري", sw: "linear-gradient(135deg,#3a2212 50%,#efc27a 50%)" },
    { id: "sand", label: "ورقي فاتح", sw: "linear-gradient(135deg,#f3ead6 50%,#9a6a2a 50%)" }
  ];
  var BGS = [
    { id: "noor", label: "نور" },
    { id: "zakhrafa", label: "زخرفة" },
    { id: "nujoom", label: "نجوم" },
    { id: "qibab", label: "قباب" },
    { id: "plain", label: "سادة" }
  ];
  var INKS = [
    { id: "auto", label: "لون الخلفية الافتراضي" },
    { id: "#ffffff", label: "أبيض" },
    { id: "#f4ecda", label: "عاجي" },
    { id: "#f6d896", label: "ذهبي فاتح" },
    { id: "#e0b45e", label: "ذهبي" },
    { id: "#a8e6c6", label: "أخضر فاتح" },
    { id: "#bcd4ff", label: "سماوي" }
  ];
  var HLS = [
    { id: "auto", label: "لون الخلفية الافتراضي" },
    { id: "#23704a", label: "أخضر" },
    { id: "#9a6f12", label: "ذهبي" },
    { id: "#2b5ea8", label: "أزرق" },
    { id: "#a3413a", label: "أحمر" },
    { id: "#6b4aa0", label: "بنفسجي" }
  ];
  var DEF = { mode: "verse", flow: "phrase", font: "amiri-quran", scale: 100, theme: "emerald", bg: "noor", ink: "auto", hl: "auto", bar: true, words: true };
  var KEY = "sakina:stage";
  var cfg = (function () {
    var c = {};
    try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    var out = {};
    Object.keys(DEF).forEach(function (k) { out[k] = c[k] === undefined ? DEF[k] : c[k]; });
    if (!FONTS.some(function (f) { return f.id === out.font; })) out.font = DEF.font;
    if (!THEMES.some(function (t) { return t.id === out.theme; })) out.theme = DEF.theme;
    if (!BGS.some(function (t) { return t.id === out.bg; })) out.bg = DEF.bg;
    if (!INKS.some(function (t) { return t.id === out.ink; })) out.ink = DEF.ink;
    if (!HLS.some(function (t) { return t.id === out.hl; })) out.hl = DEF.hl;
    if (out.mode !== "page") out.mode = "verse";
    if (out.flow !== "ayah") out.flow = "phrase";
    out.scale = Math.min(130, Math.max(80, Number(out.scale) || 100));
    out.bar = out.bar !== false;
    out.words = out.words !== false;
    return out;
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }
  function track(name, params) {
    try { if (window.sakinaTrack) window.sakinaTrack(name, params || {}); } catch (e) {}
  }

  /* ---------- icons ---------- */
  var SVG = {
    film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9h18M3 15h18M8 5v4M16 5v4M8 15v4M16 15v4"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/><circle cx="14.5" cy="7.5" r="1.1"/><circle cx="17" cy="11.2" r="1.1"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
    /* the bar and these controls run left to right, like the clips */
    back: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.5 6.6v10.8L3.4 12zM20.4 6.6v10.8L12.3 12z"/></svg>',
    fwd: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.5 6.6v10.8L20.6 12zM3.6 6.6v10.8L11.7 12z"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12C4 8.5 7.6 5.5 12 5.5s8 3 9.5 6.5c-1.5 3.5-5.1 6.5-9.5 6.5S4 15.5 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.3-2.3 3.5M6.4 6.5C4.4 7.9 3 10 2.5 12c1 2.5 4.5 7 9.5 7 1.7 0 3.2-.5 4.5-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7.5C10.2 5.8 7.6 5 4 5v13.5c3.6 0 6.2.8 8 2.5 1.8-1.7 4.4-2.5 8-2.5V5c-3.6 0-6.2.8-8 2.5z"/><path d="M12 7.5V21"/></svg>',
    verse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="17" height="10" rx="3"/><path d="M8 12h8"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>'
  };

  /* ---------- DOM ---------- */
  function el(tag, cls, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function iconBtn(cls, label, svg, act) {
    var b = el("button", cls, { type: "button", "aria-label": label, "data-act": act });
    b.innerHTML = svg;
    return b;
  }

  var clipBox = null, cardP = null;
  var stage, frame, surahEl, recEl, discNo, wordsBtn, vWrap, vCard, vText, vMeta, pWrap, paper, pJuz, pSurah, pBox, pText, pNo,
    pPrev, pNext, noteEl, progI, tCur, tDur, playBtn, modeBtn, cleanBtn, panel, hintEl;

  function build() {
    stage = el("div", "stg", { id: "stage", role: "dialog", "aria-modal": "true", "aria-label": "وضع العرض", dir: "rtl" });
    stage.hidden = true;
    frame = el("div", "stg-frame");

    /* living background: one layer per look, switched by data-bg */
    var bg = el("div", "stg-bg", { "aria-hidden": "true" });
    ["stg-l1", "stg-l2", "stg-l3"].forEach(function (c) { bg.appendChild(el("i", c)); });
    frame.appendChild(bg);

    var bar = el("div", "stg-bar stg-ui");
    bar.appendChild(iconBtn("stg-ic", "إغلاق وضع العرض", SVG.down, "close"));
    var barEnd = el("div", "stg-bar-end");
    modeBtn = iconBtn("stg-ic stg-mode", "", "", "mode");
    barEnd.appendChild(modeBtn);
    cleanBtn = iconBtn("stg-ic", "", "", "clean");
    barEnd.appendChild(cleanBtn);
    barEnd.appendChild(iconBtn("stg-ic", "فيديو لمجموعة آيات", SVG.film, "clip"));
    barEnd.appendChild(iconBtn("stg-ic", "تخصيص الشكل", SVG.sliders, "custom"));
    bar.appendChild(barEnd);
    frame.appendChild(bar);
    /* Dec 24 (his ask, like «مجلس القرّاء»): share a video of several ayat in a row. */
    clipBox = el("div", "stg-clip", { role: "group", "aria-label": "فيديو لمجموعة آيات" });
    clipBox.hidden = true;
    clipBox.innerHTML = '<b class="stg-clip-t">فيديو لمجموعة آيات</b><div class="stg-clip-row"><label>من الآية <select data-clip="from"></select></label><label>إلى الآية <select data-clip="to"></select></label></div>' +
      '<p class="stg-clip-note">لحد ١٠ آيات، بصوت القارئ اللي شغال، وبيتجهز على جهازك.</p><div class="stg-clip-acts"><button type="button" class="stg-clip-go" data-act="clip-go">جهّز الفيديو</button><button type="button" class="stg-clip-x" data-act="clip-close">إلغاء</button></div>';
    frame.appendChild(clipBox);
    clipBox.querySelector('[data-clip="from"]').addEventListener("change", fillClipTo);

    /* now playing: the surah number in an eight-point star, then the
       surah name and the reciter, read from the right like a page */
    var top = el("header", "stg-top");
    var disc = el("div", "stg-disc", { "aria-hidden": "true" });
    discNo = el("b");
    disc.appendChild(discNo);
    top.appendChild(disc);
    var ttl = el("div", "stg-ttl");
    surahEl = el("b", "stg-surah");
    recEl = el("span", "stg-rec");
    ttl.appendChild(surahEl);
    ttl.appendChild(recEl);
    top.appendChild(ttl);
    frame.appendChild(top);

    var body = el("main", "stg-body");
    vWrap = el("section", "stg-verse", { "aria-live": "polite" });
    /* «إخفاء الكلمات»: hides the ayah card and keeps the player */
    wordsBtn = el("button", "stg-words", { type: "button", "data-act": "words" });
    vWrap.appendChild(wordsBtn);
    vCard = el("div", "stg-vcard");
    vText = el("div", "stg-vtext", { lang: "ar" });
    vCard.appendChild(vText);
    vMeta = el("div", "stg-vmeta");
    vWrap.appendChild(vCard);
    vWrap.appendChild(vMeta);

    pWrap = el("section", "stg-page");
    paper = el("div", "stg-paper");
    var ph = el("div", "stg-phead");
    pJuz = el("span", "stg-pjuz");
    pSurah = el("span", "stg-psurah");
    ph.appendChild(pJuz);
    ph.appendChild(pSurah);
    pBox = el("div", "stg-pbox");
    pText = el("div", "stg-ptext", { lang: "ar" });
    pBox.appendChild(pText);
    var pf = el("div", "stg-pfoot");
    /* RTL book: the previous page is on the right, the next on the left. */
    pPrev = iconBtn("stg-pnav stg-ui", "الصفحة السابقة", SVG.right, "pprev");
    pNext = iconBtn("stg-pnav stg-ui", "الصفحة التالية", SVG.left, "pnext");
    pNo = el("span", "stg-pno");
    pf.appendChild(pPrev);
    pf.appendChild(pNo);
    pf.appendChild(pNext);
    paper.appendChild(ph);
    paper.appendChild(pBox);
    paper.appendChild(pf);
    pWrap.appendChild(paper);

    noteEl = el("p", "stg-note stg-ui");
    body.appendChild(vWrap);
    body.appendChild(pWrap);
    body.appendChild(noteEl);
    frame.appendChild(body);

    var foot = el("footer", "stg-foot");
    var prog = el("div", "stg-prog", { "aria-hidden": "true" });
    progI = el("i");
    prog.appendChild(progI);
    var times = el("div", "stg-times", { dir: "ltr" });
    tCur = el("span");
    tDur = el("span");
    times.appendChild(tCur);
    times.appendChild(tDur);
    var ctrl = el("div", "stg-ctrl");
    ctrl.appendChild(iconBtn("stg-ic stg-skip", "رجوع ١٥ ثانية", SVG.back, "back"));
    playBtn = iconBtn("stg-play", "تشغيل", SVG.play, "play");
    ctrl.appendChild(playBtn);
    ctrl.appendChild(iconBtn("stg-ic stg-skip", "تقديم ١٥ ثانية", SVG.fwd, "fwd"));
    /* Dec 27: a visible way out of full-screen page mode, in the bottom
       options row — tapping the paper also exits, but nobody should have
       to guess that. Shown only in clean page mode (player-stage.css). */
    ctrl.appendChild(iconBtn("stg-ic stg-cleanexit", "الخروج من ملء الشاشة", SVG.expand, "clean-exit"));
    var brand = el("div", "stg-brand");
    var logo = el("img", "", { src: "/sakina-logo.svg", alt: "", width: "22", height: "22" });
    var bt = el("span");
    bt.innerHTML = "<b>سكينة قرآن</b> · <span dir=\"ltr\">sakinaquran.net</span>";
    brand.appendChild(logo);
    brand.appendChild(bt);
    foot.appendChild(prog);
    foot.appendChild(times);
    foot.appendChild(ctrl);
    frame.appendChild(foot);
    frame.appendChild(brand);
    stage.appendChild(frame);

    hintEl = el("div", "stg-hint", { role: "status" });
    hintEl.hidden = true;
    stage.appendChild(hintEl);

    panel = buildPanel();
    stage.appendChild(panel);
    document.body.appendChild(stage);

    stage.addEventListener("click", onClick);
    stage.addEventListener("keydown", onKey);
    var x0 = null, y0 = null;
    paper.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    paper.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      flip(dx > 0 ? 1 : -1); // finger moving right reveals the next (left-hand) page
    }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(function () { if (open) refit(); }).observe(frame);
    else window.addEventListener("resize", function () { if (open) refit(); });
    /* Dec 27: iOS Safari shows/hides its bars without always resizing the
       frame, so also refit on visualViewport changes and rotation. */
    if (window.visualViewport) {
      visualViewport.addEventListener("resize", function () { if (open) refit(); });
      visualViewport.addEventListener("scroll", function () { if (open) sizeFrame(); });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (open) refit(); });
    window.addEventListener("orientationchange", function () { if (open) setTimeout(refit, 120); });
  }

  /* ---------- customise panel ---------- */
  function seg(name, items, current, onPick, swatch) {
    var row = el("div", swatch ? "stg-swatches" : "stg-chips", { role: "radiogroup", "aria-label": name });
    items.forEach(function (it) {
      var b = el("button", swatch ? "stg-sw" : "stg-chip", { type: "button", role: "radio", "data-v": it.id,
        "aria-checked": String(it.id === current), "aria-label": it.label, title: it.label });
      if (swatch) {
        if (it.id === "auto") b.classList.add("stg-sw-auto");
        else b.style.setProperty("--c", it.sw || it.id);
      } else {
        b.textContent = it.label;
        if (it.css) b.style.fontFamily = it.css;
      }
      b.addEventListener("click", function () {
        row.querySelectorAll("[role=radio]").forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
        onPick(it.id);
      });
      row.appendChild(b);
    });
    return row;
  }
  function prow(label, control) {
    var r = el("div", "stg-prow");
    var l = el("b");
    l.textContent = label;
    r.appendChild(l);
    r.appendChild(control);
    return r;
  }
  function buildPanel() {
    var p = el("div", "stg-panel", { role: "group", "aria-label": "تخصيص وضع العرض" });
    p.hidden = true;
    var inner = el("div", "stg-pinner");
    p.appendChild(inner);
    fillPanel(inner);
    return p;
  }
  function fillPanel(inner) {
    inner.textContent = "";
    var h = el("div", "stg-phd");
    var t = el("b");
    t.textContent = "تخصيص الشكل";
    var done = el("button", "stg-done", { type: "button", "data-act": "custom-done" });
    done.textContent = "تم";
    h.appendChild(t);
    h.appendChild(done);
    inner.appendChild(h);
    inner.appendChild(prow("طريقة العرض", seg("طريقة العرض",
      [{ id: "verse", label: "آية واحدة" }, { id: "page", label: "صفحة المصحف" }], cfg.mode,
      function (v) { setMode(v); })));
    inner.appendChild(prow("عرض الآية الطويلة", seg("عرض الآية الطويلة",
      [{ id: "phrase", label: "جملة جملة" }, { id: "ayah", label: "الآية كاملة" }], cfg.flow,
      function (v) { cfg.flow = v; save(); activeIdx = -2; tick(true); })));
    inner.appendChild(prow("الخط", seg("الخط", FONTS, cfg.font, function (v) { cfg.font = v; save(); applyLook(); })));
    var size = el("input", "stg-range", { type: "range", min: "80", max: "130", step: "5", value: String(cfg.scale), "aria-label": "حجم الخط" });
    size.addEventListener("input", function () { cfg.scale = Number(size.value); save(); refit(); });
    inner.appendChild(prow("حجم الخط", size));
    inner.appendChild(prow("الخلفية", seg("الخلفية", BGS, cfg.bg, function (v) { cfg.bg = v; save(); applyLook(); })));
    inner.appendChild(prow("الألوان", seg("الألوان", THEMES, cfg.theme, function (v) { cfg.theme = v; save(); applyLook(); }, true)));
    inner.appendChild(prow("لون الآية", seg("لون الآية", INKS, cfg.ink, function (v) { cfg.ink = v; save(); applyLook(); }, true)));
    inner.appendChild(prow("تظليل الآية في المصحف", seg("تظليل الآية في المصحف", HLS, cfg.hl, function (v) { cfg.hl = v; save(); applyLook(); }, true)));
    var sw = el("label", "stg-switch");
    var cb = el("input", "", { type: "checkbox" });
    cb.checked = cfg.bar;
    cb.addEventListener("change", function () { cfg.bar = cb.checked; save(); applyLook(); });
    var st = el("span");
    st.textContent = "إظهار شريط التقدّم وقت التصوير";
    sw.appendChild(cb);
    sw.appendChild(st);
    inner.appendChild(sw);
    var reset = el("button", "stg-reset", { type: "button", "data-act": "reset" });
    reset.textContent = "رجوع للشكل الافتراضي";
    inner.appendChild(reset);
  }

  /* ---------- look ---------- */
  var loadedFonts = {};
  function loadFont(f) {
    if (!f.g || loadedFonts[f.id]) return;
    loadedFonts[f.id] = true;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + f.g + "&display=swap";
    l.dataset.sakinaStageFont = f.id;
    document.head.appendChild(l);
  }
  function applyLook() {
    var f = FONTS.filter(function (x) { return x.id === cfg.font; })[0] || FONTS[0];
    loadFont(f);
    stage.dataset.theme = cfg.theme;
    stage.dataset.bg = cfg.bg;
    stage.dataset.mode = cfg.mode;
    stage.classList.toggle("stg-nobar", !cfg.bar);
    stage.style.setProperty("--stg-qf", f.css);
    if (cfg.ink === "auto") stage.style.removeProperty("--stg-vink"); else stage.style.setProperty("--stg-vink", cfg.ink);
    if (cfg.hl === "auto") stage.style.removeProperty("--stg-hl"); else stage.style.setProperty("--stg-hl", cfg.hl);
    modeBtn.innerHTML = cfg.mode === "page" ? SVG.verse : SVG.book;
    modeBtn.setAttribute("aria-label", cfg.mode === "page" ? "عرض آية واحدة" : "عرض صفحة المصحف");
    /* in page mode the same button opens the mushaf page on the whole screen */
    cleanBtn.innerHTML = cfg.mode === "page" ? SVG.expand : SVG.eye;
    cleanBtn.setAttribute("aria-label", cfg.mode === "page" ? "المصحف بالشاشة كلها" : "إخفاء الأزرار للتصوير");
    cleanBtn.hidden = cfg.mode !== "page";
    stage.classList.toggle("stg-nowords", !cfg.words);
    wordsBtn.innerHTML = (cfg.words ? SVG.eyeOff : SVG.eye) + "<span>" + (cfg.words ? "إخفاء الكلمات" : "إظهار الكلمات") + "</span>";
    wordsBtn.setAttribute("aria-pressed", cfg.words ? "false" : "true");
    if (document.fonts && document.fonts.load) {
      document.fonts.load('32px "' + f.family + '"', "بسم").then(function () { if (open) refit(); }, function () {});
    }
    refit();
  }

  /* ---------- state ---------- */
  var open = false, clean = false;
  var cur = { key: "", n: 0, data: null, entries: null, first: null };
  var reqSeq = 0;
  var activeIdx = -2, activeAyah = undefined;
  var pageCur = 0, manualUntil = 0;
  var pageTexts = {};        // surah -> text payload (for pages spanning surahs)
  var pageEls = {};          // "s:a" -> element on the rendered page
  var vScroll = null;        // {start,end} when the shown ayah overflows its card
  var raf = 0, wakeLock = null;

  function currentEntryIdx(t) {
    var e = cur.entries;
    if (!e) return -1;
    var lo = 0, hi = e.length - 1, idx = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (e[mid][1] <= t) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return idx;
  }

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    s = Math.floor(s);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    var mm = (h ? String(m).padStart(2, "0") : String(m)) + ":" + String(x).padStart(2, "0");
    return ard(h ? h + ":" + mm : mm);
  }

  function setNote(text) {
    noteEl.textContent = text || "";
    noteEl.hidden = !text;
  }

  function sync() {
    var it = PT.currentItem();
    var n = PT.surahOf(it);
    if (!n) { close(); return; }
    var code = PT.codeOf(it);
    var key = code + "|" + n + "|" + it.url;
    recEl.textContent = it.sub || "";
    if (key === cur.key && cur.data) { tick(true); return; }
    var seq = ++reqSeq;
    cur = { key: key, n: n, data: null, entries: null, first: null };
    activeIdx = -2;
    activeAyah = undefined;
    manualUntil = 0;
    pageCur = 0;
    surahEl.textContent = it.title || "";
    discNo.textContent = ard(n);
    stage.dataset.timed = "pending";
    stage.dataset.state = "loading";
    vMessage("جارٍ تحميل نص السورة…");
    setNote("");
    PT.fetchText(n).then(function (data) {
      if (seq !== reqSeq) return undefined;
      cur.data = data;
      pageTexts[n] = data;
      surahEl.textContent = "سورة " + data.name;
        return PT.fetchTimings(code, n, data.ayah_count);
    }).then(function (valid) {
      if (seq !== reqSeq || valid === undefined) return;
      cur.entries = valid;
      if (valid) {
        cur.first = new Map();
        valid.forEach(function (e) { if (!cur.first.has(e[0])) cur.first.set(e[0], e[1]); });
      }
      stage.dataset.timed = valid ? "true" : "false";
      stage.dataset.state = "ready";
      setNote(valid ? "" : "تزامن الآيات غير متاح لهذه التلاوة، لأن مصدر التوقيت لا يغطيها. تقدر تقلّب صفحات المصحف بإيدك.");
      track("player_stage_ready", { surah: n, timed: !!valid, mode: cfg.mode });
      activeIdx = -2;
      tick(true);
    }).catch(function () {
      if (seq !== reqSeq) return;
      stage.dataset.state = "error";
      vMessage("تعذّر تحميل نص السورة. تحقق من الإنترنت ثم افتح وضع العرض مرة أخرى.");
      setNote("");
    });
  }

  /* ---------- «آية واحدة» ---------- */
  function vMessage(text) {
    vScroll = null;
    vWrap.classList.remove("stg-empty");
    vText.textContent = "";
    var p = el("p", "stg-vmsg");
    p.textContent = text;
    vText.appendChild(p);
    vMeta.textContent = "";
    vText.style.fontSize = "";
    vText.style.transform = "";
  }
  function clipOpts(sel, a0, a1, pick) {
    sel.textContent = "";
    for (var a = a0; a <= a1; a++) { var o = document.createElement("option"); o.value = a; o.textContent = ard(a); if (a === pick) o.selected = true; sel.appendChild(o); }
  }
  function fillClipTo() {
    var d = cur.data; if (!d || !clipBox) return;
    var from = +clipBox.querySelector('[data-clip="from"]').value || 1, n = d.ayahs.length;
    clipOpts(clipBox.querySelector('[data-clip="to"]'), from, Math.min(n, from + 9), Math.min(n, from + 2));
  }
  function openClip() {
    var d = cur.data; if (!d || !clipBox) return;
    var from = activeAyah > 0 ? activeAyah : 1;
    clipOpts(clipBox.querySelector('[data-clip="from"]'), 1, d.ayahs.length, from);
    fillClipTo();
    clipBox.hidden = false;
  }
  function loadVerseCard() {
    if (window.sakinaVerseCard) return Promise.resolve(window.sakinaVerseCard);
    return cardP || (cardP = new Promise(function (res, rej) {
      var t = document.createElement("script"); t.src = "/verse-card.js?v=8664c954"; t.async = true;
      t.onload = function () { window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card")); };
      t.onerror = function () { cardP = null; rej(new Error("card")); };
      document.head.appendChild(t);
    }));
  }
  function goClip() {
    var d = cur.data; if (!d || !clipBox) return;
    var from = +clipBox.querySelector('[data-clip="from"]').value || 1, to = +clipBox.querySelector('[data-clip="to"]').value || from;
    var range = [];
    for (var a = from; a <= to && range.length < 10; a++) range.push({ ayah: a, text: ayahBody(d, a) });
    var name = d.name || "", go = clipBox.querySelector(".stg-clip-go");
    /* the voice that is playing: its file plus where each chosen ayah starts and ends */
    var clip = null, rec = "", it = window.sakinaPlayerText && window.sakinaPlayerText.api && window.sakinaPlayerText.api.currentItem && window.sakinaPlayerText.api.currentItem();
    if (cur.entries && audio && audio.currentSrc && isFinite(audio.duration) && audio.duration > 0) {
      var st = null, en = null, marks = [];
      cur.entries.forEach(function (e) {
        if (e[0] < from || e[0] > to) return;
        if (st === null) st = e[1];
        en = e[2];
        if (marks.length < e[0] - from + 1) marks.push(e[1]);
      });
      if (st !== null && marks.length === to - from + 1) clip = { url: audio.currentSrc, startMs: st, endMs: en, marks: marks, dur: audio.duration };
    }
    rec = (recEl && recEl.textContent) || (it && it.sub) || "";
    go.disabled = true;
    loadVerseCard().then(function (card) {
      clipBox.hidden = true;
      card.open({ kind: "ayah", lang: "ar", surah: d.surah, ayah: from, title: "سورة " + name, text: range[0].text, num: from, quran: true,
        ref: name + " · الآية " + ard(from), refBase: name, range: range,
        reciter: clip && rec ? rec : "مشاري العفاسي", clip: clip, file: "sakina-" + d.surah + "-" + from + "-" + to });
    }).catch(function () {}).then(function () { go.disabled = false; });
  }
  function ayahBody(data, a) {
    var text = data.ayahs[a - 1] || "";
    /* Tanzil prefixes the basmalah to ayah 1 (not al-Fatiha, where it IS
       ayah 1, nor at-Tawba): drop those 4 words here, as player-text does. */
    if (a === 1 && data.surah !== 1 && data.surah !== 9) {
      var toks = text.split(" ");
      if (toks.length > 4) return toks.slice(4).join(" ");
    }
    return text;
  }
  function basmalahOf(data) {
    if (data.surah === 1) return data.ayahs[0];
    var toks = String(data.ayahs[0] || "").split(" ");
    return toks.length > 4 ? toks.slice(0, 4).join(" ") : "";
  }
  function medal(n) {
    var m = el("span", "stg-num", { "aria-label": "الآية " + ard(n) });
    m.textContent = ard(n);
    return m;
  }
  /* Split an ayah into phrases for «جملة جملة»: break after a waqf mark,
     then cut any phrase still longer than MAXW words into even pieces and
     fold one-word leftovers into their neighbour. Weights are letter counts
     (diacritics stripped), used to spread the ayah's time over its phrases. */
  var WAQF = /^[\u06D6-\u06DC]$/;
  var MAXW = 7;
  var phraseCache = {};
  function letters(w) { return w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").length; }
  function tight(t) { return t.replace(/ ([\u06D6-\u06DC])(?= |$)/g, "$1"); }
  function phrasesOf(key, text) {
    if (phraseCache[key]) return phraseCache[key];
    var toks = text.split(/\s+/).filter(Boolean), out = [], curP = [];
    var words = function (arr) { return arr.filter(function (t) { return !WAQF.test(t); }).length; };
    toks.forEach(function (t) {
      curP.push(t);
      if (WAQF.test(t) && words(curP) >= 2) { out.push(curP); curP = []; }
    });
    if (curP.length) {
      if (out.length && words(curP) < 2) out[out.length - 1] = out[out.length - 1].concat(curP);
      else out.push(curP);
    }
    var split = [];
    out.forEach(function (ph) {
      var n = words(ph);
      if (n <= MAXW) { split.push(ph); return; }
      var parts = Math.ceil(n / MAXW), per = Math.ceil(n / parts), piece = [], c = 0;
      ph.forEach(function (t) {
        piece.push(t);
        if (!WAQF.test(t)) c++;
        if (c >= per && split.length < 999) { split.push(piece); piece = []; c = 0; }
      });
      if (piece.length) {
        if (words(piece) < 2 && split.length) split[split.length - 1] = split[split.length - 1].concat(piece);
        else split.push(piece);
      }
    });
    var res = split.map(function (ph) {
      var w = 0;
      ph.forEach(function (t) { if (!WAQF.test(t)) w += letters(t) + 1; });
      return { text: tight(ph.join(" ")), w: w };
    });
    var tot = res.reduce(function (a, r) { return a + r.w; }, 0) || 1, acc = 0;
    res.forEach(function (r) { r.from = acc / tot; acc += r.w; r.to = acc / tot; });
    phraseCache[key] = res;
    return res;
  }
  /* which phrase of entry idx is being recited at tMs (-1: not phrase mode) */
  function phraseAt(idx, tMs) {
    if (cfg.flow !== "phrase" || idx < 0 || !cur.entries || !cur.data) return -1;
    var e = cur.entries[idx], a = e[0];
    if (a < 1) return -1;
    var ph = phrasesOf(cur.n + ":" + a, ayahBody(cur.data, a));
    if (ph.length < 2) return -1;
    var span = e[2] - e[1];
    if (!(span > 0)) return 0;
    var f = Math.max(0, Math.min(0.9999, (tMs - e[1]) / span));
    for (var i = 0; i < ph.length; i++) if (f < ph[i].to) return i;
    return ph.length - 1;
  }
  var activePhrase = -1;
  function showVerse(ayah, idx, phrase) {
    var d = cur.data;
    if (!d) return;
    vScroll = null;
    vText.textContent = "";
    vText.style.transform = "";
    vMeta.textContent = "";
    var h0 = vCard.offsetHeight;
    if (ayah === null || ayah === undefined || ayah <= 0) {
      /* before the first ayah, and during the isti'adha and basmalah, the
         card stays folded away: the header already names the surah */
      vWrap.classList.add("stg-empty");
      fitVerse();
      return;
    }
    vWrap.classList.remove("stg-empty");
    var p = el("p", "stg-vq");
    var ph = phrase >= 0 ? phrasesOf(cur.n + ":" + ayah, ayahBody(d, ayah)) : null;
    if (ph) {
      p.appendChild(document.createTextNode(ph[phrase].text));
      /* a no-break space keeps the ayah mark on the line of its last word */
      if (phrase === ph.length - 1) { p.appendChild(document.createTextNode("\u00a0")); p.appendChild(medal(ayah)); }
    } else {
      p.appendChild(document.createTextNode(tight(ayahBody(d, ayah)) + "\u00a0"));
      p.appendChild(medal(ayah));
      if (idx >= 0 && cur.entries) vScroll = { start: cur.entries[idx][1], end: cur.entries[idx][2] };
    }
    vMeta.textContent = "الآية " + ard(ayah) + " من " + ard(d.ayah_count);
    vText.appendChild(p);
    if (!reduce()) {
      vText.classList.remove("stg-in");
      void vText.offsetWidth;
      vText.classList.add("stg-in");
    }
    fitVerse();
    glideHeight(h0);
  }
  /* the card eases from its old height to the new one instead of jumping */
  function glideHeight(h0) {
    if (reduce() || !h0 || stage.classList.contains("stg-nowords")) return;
    var h1 = vCard.offsetHeight;
    if (Math.abs(h1 - h0) < 2) return;
    vCard.style.height = h0 + "px";
    void vCard.offsetHeight;
    vCard.classList.add("stg-grow");
    vCard.style.height = h1 + "px";
    clearTimeout(glideHeight.t);
    glideHeight.t = setTimeout(function () { vCard.classList.remove("stg-grow"); vCard.style.height = ""; }, 420);
  }
  function baseVersePx() {
    var w = frame.clientWidth || 380;
    return Math.min(w * 0.082, 36) * (cfg.scale / 100);
  }
  /* the card grows with its text, up to the space the verse area leaves */
  function verseRoom() {
    var cs = getComputedStyle(vCard), pad = parseFloat(cs.paddingTop || 0) + parseFloat(cs.paddingBottom || 0);
    var gap = parseFloat(getComputedStyle(vWrap).rowGap || 0) || 0;
    return vWrap.clientHeight - wordsBtn.offsetHeight - vMeta.offsetHeight - gap * 2 - pad - 2;
  }
  function fitVerse() {
    if (cfg.mode !== "verse" || !open) return;
    var avail = verseRoom();
    if (!(avail > 40)) return;
    var max = baseVersePx(), min = Math.max(17, max * 0.5);
    var lo = min, hi = max, best = min;
    vText.style.transform = "";
    for (var i = 0; i < 9; i++) {
      var mid = (lo + hi) / 2;
      vText.style.fontSize = mid + "px";
      if (vText.scrollHeight <= avail) { best = mid; lo = mid; } else hi = mid;
    }
    vText.style.fontSize = best + "px";
    vText.dataset.over = vText.scrollHeight > avail + 2 ? "1" : "";
  }
  /* A long ayah that cannot fit even at the smallest size glides upward at
     the pace of its own timing (start..end), so the whole ayah is seen. */
  function verseGlide(tMs) {
    if (!vScroll || !vText.dataset.over) return;
    var avail = verseRoom();
    var extra = vText.scrollHeight - avail;
    if (extra <= 0) return;
    var span = vScroll.end - vScroll.start;
    if (!(span > 0)) return;
    var f = (tMs - vScroll.start) / span;
    f = Math.max(0, Math.min(1, (f - 0.12) / 0.76));
    vText.style.transform = "translateY(" + (-extra * f).toFixed(1) + "px)";
  }

  /* ---------- «صفحة المصحف» ---------- */
  var MUSHAF = null;
  function mushaf() {
    if (MUSHAF) return MUSHAF;
    var M = window.SAKINA_MUSHAF;
    if (!M || !M.pages) return null;
    MUSHAF = { names: M.names, pages: M.pages };
    return MUSHAF;
  }
  function pageOf(s, a) {
    var P = mushaf().pages, lo = 0, hi = P.length - 1, ans = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, r = P[mid];
      if (r[0] < s || (r[0] === s && r[1] <= a)) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans + 1;
  }
  function pageFor(ayah) {
    var a = ayah === null || ayah === undefined || ayah < 1 ? 1 : ayah;
    return pageOf(cur.n, a);
  }
  var pageSeq = 0;
  function renderPage(p, dir) {
    var M = mushaf();
    if (!M || !cur.data) return;
    p = Math.min(604, Math.max(1, p));
    pageCur = p;
    var r = M.pages[p - 1];
    var surahs = [];
    for (var s = r[0]; s <= r[2]; s++) surahs.push(s);
    var seq = ++pageSeq;
    Promise.all(surahs.map(function (s) {
      return pageTexts[s] ? Promise.resolve(pageTexts[s]) : PT.fetchText(s).then(function (d) { pageTexts[s] = d; return d; });
    })).then(function (texts) {
      if (seq !== pageSeq) return;
      pageEls = {};
      pText.textContent = "";
      texts.forEach(function (d) {
        var s = d.surah;
        var from = s === r[0] ? r[1] : 1, to = s === r[2] ? r[3] : d.ayah_count;
        if (from === 1) {
          var ban = el("div", "stg-sban");
          ban.textContent = "سورة " + d.name;
          pText.appendChild(ban);
          if (s !== 1 && s !== 9) {
            var bas = el("div", "stg-pbas stg-pa", { "data-k": s + ":0" });
            bas.textContent = basmalahOf(d);
            if (bas.textContent) { pText.appendChild(bas); pageEls[s + ":0"] = bas; }
          }
        }
        var flow = el("p", "stg-pflow");
        for (var a = from; a <= to; a++) {
          var span = el("span", "stg-pa", { "data-k": s + ":" + a });
          span.appendChild(document.createTextNode(tight(ayahBody(d, a)) + " "));
          span.appendChild(medal(a));
          flow.appendChild(span);
          flow.appendChild(document.createTextNode(" "));
          pageEls[s + ":" + a] = span;
        }
        pText.appendChild(flow);
      });
      pJuz.textContent = "الجزء " + ard(r[4]);
      var names = r[6].map(function (s) { return M.names[s - 1]; });
      pSurah.textContent = "سورة " + (r[6].indexOf(cur.n) >= 0 ? M.names[cur.n - 1] : names.join(" · "));
      pNo.textContent = ard(p);
      pPrev.disabled = p <= 1;
      pNext.disabled = p >= 604;
      markPage();
      fitPage();
      if (dir && !reduce()) {
        paper.classList.remove("stg-turn-l", "stg-turn-r");
        void paper.offsetWidth;
        paper.classList.add(dir > 0 ? "stg-turn-l" : "stg-turn-r");
      }
    }).catch(function () {
      if (seq !== pageSeq) return;
      pText.textContent = "";
      var m = el("p", "stg-vmsg");
      m.textContent = "تعذّر تحميل الصفحة. تحقق من الإنترنت.";
      pText.appendChild(m);
    });
  }
  function markPage() {
    Object.keys(pageEls).forEach(function (k) { pageEls[k].classList.remove("on"); });
    if (activeAyah === null || activeAyah === undefined || activeAyah < 0) return;
    var e = pageEls[cur.n + ":" + activeAyah];
    if (e) e.classList.add("on");
  }
  function fitPage() {
    if (cfg.mode !== "page" || !open) return;
    var cs = getComputedStyle(pBox);
    var avail = pBox.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (!(avail > 60)) return;
    var w = pBox.clientWidth || 340;
    var max = (clean ? Math.min(w * 0.085, 42) : Math.min(w * 0.075, 34)) * (cfg.scale / 100), min = 11;
    var lo = min, hi = max, best = min;
    for (var i = 0; i < 9; i++) {
      var mid = (lo + hi) / 2;
      pText.style.fontSize = mid + "px";
      if (pText.scrollHeight <= avail) { best = mid; lo = mid; } else hi = mid;
    }
    pText.style.fontSize = best + "px";
    /* Dec 27: never leave the last lines cropped — if the measured fit
       still overflows (late font swap, iOS bar animation), step down
       until the whole page is inside the box. */
    var guard = 0;
    while (pText.scrollHeight > avail && best > min && guard++ < 12) {
      best = Math.max(min, best - 1);
      pText.style.fontSize = best + "px";
    }
  }
  function flip(d) {
    if (cfg.mode !== "page" || !cur.data) return;
    var np = pageCur + d;
    if (np < 1 || np > 604) return;
    manualUntil = Date.now() + MANUAL_PAGE_MS;
    renderPage(np, d);
  }

  /* ---------- clock ---------- */
  function tick(force) {
    if (!open) return;
    var t = audio.currentTime * 1000, dur = audio.duration;
    var f = isFinite(dur) && dur > 0 ? Math.min(1, audio.currentTime / dur) : 0;
    progI.style.transform = "scaleX(" + f.toFixed(4) + ")";
    tCur.textContent = fmt(audio.currentTime);
    tDur.textContent = isFinite(dur) && dur > 0 ? "-" + fmt(dur - audio.currentTime) : "";
    if (!cur.data) return;
    var idx = cur.entries ? currentEntryIdx(t) : -1;
    var ayah = idx < 0 ? null : cur.entries[idx][0];
    var phrase = cfg.mode === "verse" ? phraseAt(idx, t) : -1;
    var changed = idx !== activeIdx || ayah !== activeAyah;
    if (changed || force || phrase !== activePhrase) {
      activeIdx = idx;
      activeAyah = ayah;
      activePhrase = phrase;
      stage.dataset.ayah = ayah === null ? "" : String(ayah);
      if (cfg.mode === "verse") showVerse(ayah, idx, phrase);
      else {
        var want = pageFor(ayah);
        var follow = cur.entries && Date.now() >= manualUntil;
        if (!pageCur) renderPage(want, 0);
        else if (follow && want !== pageCur) renderPage(want, want > pageCur ? 1 : -1);
        else markPage();
      }
    }
    if (cfg.mode === "verse") verseGlide(t);
  }
  function loop() {
    raf = 0;
    if (!open) return;
    tick(false);
    if (!audio.paused) raf = requestAnimationFrame(loop);
  }
  function kick() { if (open && !raf) raf = requestAnimationFrame(loop); }
  function paintPlay() {
    var playing = !audio.paused;
    playBtn.innerHTML = playing ? SVG.pause : SVG.play;
    playBtn.setAttribute("aria-label", playing ? "إيقاف مؤقت" : "تشغيل");
    stage.classList.toggle("stg-playing", playing);
    stage.classList.toggle("stg-paused", !playing);
  }

  /* Dec 27 v3 (Mo: still cropped on his iPhone): do not trust svh/dvh on
     iOS Safari — size the stage from the visual viewport itself, which is
     exactly the area between Safari's bars, and follow its offset. */
  function sizeFrame() {
    if (!open || !stage) return;
    var vv = window.visualViewport;
    if (!vv) return;
    stage.style.top = vv.offsetTop + "px";
    stage.style.bottom = "auto";
    stage.style.height = vv.height + "px";
    frame.style.height = vv.height + "px";
  }
  function refit() {
    if (!open) return;
    sizeFrame();
    if (cfg.mode === "verse") { fitVerse(); verseGlide(audio.currentTime * 1000); }
    else fitPage();
  }
  function setMode(m) {
    cfg.mode = m === "page" ? "page" : "verse";
    save();
    if (cfg.mode === "page" && !mushaf()) {
      loadMushaf().then(function () { setMode(cfg.mode); }, function () {
        cfg.mode = "verse"; applyLook(); setNote("تعذّر تحميل بيانات صفحات المصحف.");
      });
      return;
    }
    applyLook();
    pageCur = 0;
    manualUntil = 0;
    activeIdx = -2;
    tick(true);
    track("player_stage_mode", { mode: cfg.mode });
  }
  var mushafLoading = null;
  function loadMushaf() {
    if (window.SAKINA_MUSHAF) return Promise.resolve();
    if (!mushafLoading) {
      mushafLoading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = "/mushaf-data.js?v=60f2622b";
        s.onload = resolve;
        s.onerror = function () { mushafLoading = null; reject(new Error("mushaf-data")); };
        document.head.appendChild(s);
      });
    }
    return mushafLoading;
  }

  /* ---------- clean (recording) mode ---------- */
  var hintTimer = 0;
  function setClean(on) {
    clean = !!on;
    stage.classList.toggle("stg-clean", clean);
    panel.hidden = true;
    stage.classList.remove("stg-custom");
    if (clean) {
      hintEl.textContent = cfg.mode === "page" ? "اسحب لتقليب الصفحة، واضغط للرجوع" : "اضغط على الشاشة لإظهار الأزرار";
      hintEl.hidden = false;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(function () { hintEl.hidden = true; }, 1600);
      try {
        if (stage.requestFullscreen && !document.fullscreenElement) {
          var r = stage.requestFullscreen({ navigationUI: "hide" });
          if (r && r.catch) r.catch(function () {});
        }
      } catch (e) {}
      track("player_stage_clean", { mode: cfg.mode, timed: stage.dataset.timed === "true" });
    } else {
      hintEl.hidden = true;
      try { if (document.fullscreenElement === stage) document.exitFullscreen(); } catch (e) {}
    }
    setTimeout(refit, 60);
    setTimeout(refit, 320);
    setTimeout(refit, 800);
  }
  function lockScreen() {
    try {
      if (navigator.wakeLock && !wakeLock && document.visibilityState === "visible") {
        navigator.wakeLock.request("screen").then(function (l) {
          wakeLock = l;
          l.addEventListener("release", function () { wakeLock = null; });
        }, function () {});
      }
    } catch (e) {}
  }
  function unlockScreen() {
    try { if (wakeLock) wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }

  /* ---------- events ---------- */
  function clickSheet(id) {
    var b = document.getElementById(id);
    if (b && !b.hidden && !b.disabled) b.click();
  }
  function onClick(e) {
    var b = e.target.closest ? e.target.closest("[data-act]") : null;
    if (clean) {
      var keep = b && /^(play|back|fwd|clean-exit|pprev|pnext)$/.test(b.getAttribute("data-act"));
      if (!keep) {
        e.preventDefault();
        setClean(false);
        return;
      }
    }
    if (!b || !stage.contains(b)) {
      if (!panel.hidden && !panel.contains(e.target)) togglePanel(false);
      return;
    }
    var act = b.getAttribute("data-act");
    if (act === "close") close();
    else if (act === "custom") togglePanel(panel.hidden);
    else if (act === "clip") openClip();
    else if (act === "clip-go") goClip();
    else if (act === "clip-close") clipBox.hidden = true;
    else if (act === "custom-done") togglePanel(false);
    else if (act === "play") clickSheet("shPlay");
    else if (act === "back") clickSheet("shBack");
    else if (act === "fwd") clickSheet("shFwd");
    else if (act === "mode") setMode(cfg.mode === "page" ? "verse" : "page");
    else if (act === "clean") setClean(true);
    else if (act === "clean-exit") setClean(false);
    else if (act === "words") { cfg.words = !cfg.words; save(); applyLook(); }
    else if (act === "pprev") flip(-1);
    else if (act === "pnext") flip(1);
    else if (act === "reset") {
      Object.keys(DEF).forEach(function (k) { cfg[k] = DEF[k]; });
      save();
      fillPanel(panel.firstChild);
      setMode(cfg.mode);
    }
  }
  function togglePanel(show) {
    panel.hidden = !show;
    stage.classList.toggle("stg-custom", !!show);
    if (show) {
      var f = panel.querySelector("[aria-checked=true]");
      if (f) f.focus({ preventScroll: true });
    }
    setTimeout(refit, 30);
  }
  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      if (clean) setClean(false);
      else if (!panel.hidden) togglePanel(false);
      else close();
      return;
    }
    if (clean) { setClean(false); return; }
    if (e.key === "Tab") {
      var c = Array.prototype.filter.call(stage.querySelectorAll("button,input,select,a[href]"), function (x) {
        return !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== "hidden";
      });
      if (!c.length) return;
      var first = c[0], last = c[c.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  var returnFocus = null;
  function openStage() {
    if (!stage) build();
    returnFocus = document.activeElement;
    open = true;
    stage.hidden = false;
    document.documentElement.classList.add("stg-open");
    applyLook();
    paintPlay();
    lockScreen();
    var go = function () { sync(); kick(); };
    if (cfg.mode === "page") loadMushaf().then(go, function () { cfg.mode = "verse"; applyLook(); go(); });
    else go();
    track("player_stage_open", { mode: cfg.mode });
    setTimeout(function () { var b = stage.querySelector(".stg-play"); if (b) b.focus({ preventScroll: true }); }, 50);
  }
  function close() {
    if (!open) return;
    open = false;
    if (clean) setClean(false);
    togglePanel(false);
    stage.hidden = true;
    document.documentElement.classList.remove("stg-open");
    unlockScreen();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (returnFocus && returnFocus.focus) try { returnFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  ["play", "pause", "playing", "ended"].forEach(function (ev) {
    audio.addEventListener(ev, function () { if (!stage) return; paintPlay(); kick(); });
  });
  ["timeupdate", "seeked", "durationchange", "loadedmetadata"].forEach(function (ev) {
    audio.addEventListener(ev, function () {
      if (!open) return;
      if (ev === "seeked") manualUntil = 0; // a seek means "follow the recitation again"
      tick(ev === "seeked");
    });
  });
  document.addEventListener("sakina:trackchange", function () { if (open) sync(); });
  document.addEventListener("visibilitychange", function () { if (open && document.visibilityState === "visible") lockScreen(); });
  document.addEventListener("fullscreenchange", function () { setTimeout(refit, 80); });
  /* Android back / the sheet's own history entry: leave the stage first. */
  window.addEventListener("popstate", function () { if (open) close(); });

  window.sakinaStage = {
    open: openStage,
    close: close,
    isOpen: function () { return open; }
  };
})();
