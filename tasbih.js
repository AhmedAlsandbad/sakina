"use strict";
/* Sakina tasbih page (/tasbih/ + /en/tasbih/).
   Shares the app modal's on-device state (sakina:tasbih) so today's total
   matches the progress page and the in-app counter. Extra fields added
   here (lifetime, streak days, per-dhikr totals, custom dhikr, vibration
   preference) are additive: the modal ignores them. No account, nothing
   is sent anywhere. */
(() => {
  const root = document.getElementById("tasbihApp");
  if (!root) return;
  const EN = document.documentElement.lang === "en";
  const L = (ar, en) => (EN ? en : ar);
  const ARD = "٠١٢٣٤٥٦٧٨٩";
  const num = n => (EN ? String(n) : String(n).replace(/\d/g, d => ARD[d]));

  const PRESETS = [
    ["سبحان الله", "Subhan Allah", 33],
    ["الحمد لله", "Alhamdu lillah", 33],
    ["الله أكبر", "Allahu Akbar", 33],
    ["لا إله إلا الله", "La ilaha illa Allah", 100],
    ["أستغفر الله", "Astaghfirullah", 100],
    ["سبحان الله وبحمده", "Subhan Allahi wa bihamdih", 100],
    ["اللهم صلِّ وسلّم على نبينا محمد", "Allahumma salli wa sallim ala nabiyyina Muhammad", 100],
    ["لا حول ولا قوة إلا بالله", "La hawla wa la quwwata illa billah", 100],
    ["سبحان الله وبحمده، سبحان الله العظيم", "Subhan Allahi wa bihamdih, Subhan Allahil-Azim", 100],
  ];
  const SEQ = [
    ["سبحان الله", "Subhan Allah", 33],
    ["الحمد لله", "Alhamdu lillah", 33],
    ["الله أكبر", "Allahu Akbar", 33],
    ["لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
     "La ilaha illa Allahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa huwa ala kulli shay'in qadir", 1],
  ];
  const TARGETS = [33, 99, 100, 1000, 0];

  const todayKey = () => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const yesterdayKey = () => {
    const d = new Date(); d.setDate(d.getDate() - 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };

  /* Dec 29 audit: every change starts from what is saved now, so a second tab
     (or the counter inside «الأذكار») can't wipe counts this tab didn't see;
     each tap is kept in a short undo list (dhikr, step, count before it), so
     undo works after a goal is reached, across the after-prayer steps, and
     never takes the count from another dhikr. */
  let S = {};
  function load() {
    try { S = JSON.parse(localStorage.getItem("sakina:tasbih") || "{}") || {}; } catch (e) { S = {}; }
    if (S.date !== todayKey()) { S.date = todayKey(); S.total = 0; S.count = 0; S.seq = null; S.undo = []; }
    if (!S.dhikr) S.dhikr = PRESETS[0][0];
    if (S.target == null) S.target = 33;
    if (!S.byDhikr || typeof S.byDhikr !== "object") S.byDhikr = {};
    if (S.lifetime == null) S.lifetime = S.total || 0;
    if (S.vibrate == null) S.vibrate = true;
    if (!Array.isArray(S.undo)) S.undo = [];
  }
  load();
  const save = () => { try { localStorage.setItem("sakina:tasbih", JSON.stringify(S)); } catch (e) {} };
  const track = (n, p) => { if (window.sakinaTrack) window.sakinaTrack(n, Object.assign({ page_path: location.pathname }, p || {})); };

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const labelOf = ar => {
    const p = PRESETS.find(x => x[0] === ar) || SEQ.find(x => x[0] === ar);
    return EN && p ? p[1] : ar;
  };
  const cur = () => (S.seq != null && SEQ[S.seq])
    ? { d: SEQ[S.seq][0], t: SEQ[S.seq][2] }
    : { d: S.dhikr, t: S.target };

  root.innerHTML =
    '<section class="tb-card">' +
      '<div class="tb-stats" aria-live="polite">' +
        "<div><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800\"/></svg><strong data-st=\"today\">٠</strong><span>" + L("اليوم", "Today") + "</span></div>" +
        "<div><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"5\" r=\"2\"/><circle cx=\"17.500\" cy=\"9\" r=\"2\"/><circle cx=\"16\" cy=\"15.500\" r=\"2\"/><circle cx=\"8\" cy=\"15.500\" r=\"2\"/><circle cx=\"6.500\" cy=\"9\" r=\"2\"/><path d=\"M12 17v4\"/></svg><strong data-st=\"life\">٠</strong><span>" + L("المجموع الكلي", "All time") + "</span></div>" +
        "<div><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21c-3.900 0-6.500-2.600-6.500-6 0-4 3.500-5.500 4-10 3 1.500 4.500 4 4.500 6.500 1-.5 1.500-1.500 1.500-2.500 2 1.500 3 3.700 3 6 0 3.400-2.600 6-6.500 6z\"/></svg><strong data-st=\"streak\">٠</strong><span>" + L("أيام متتالية", "Day streak") + "</span></div>" +
      "</div>" +
      '<p class="tb-label" id="tbDhikrLabel">' + L("اختر الذكر", "Choose the dhikr") + "</p>" +
      '<div class="tb-chips" role="group" aria-labelledby="tbDhikrLabel">' +
        PRESETS.map((p, i) => '<button type="button" class="tb-chip" data-p="' + i + '">' + esc(EN ? p[1] : p[0]) + "</button>").join("") +
      "</div>" +
      '<form class="tb-custom" id="tbCustom"><label class="tb-sr" for="tbCustomText">' + L("ذكر خاص بك", "Your own dhikr") + "</label>" +
        '<input id="tbCustomText" type="text" maxlength="120" placeholder="' + L("أو اكتب ذكرك الخاص…", "Or write your own dhikr…") + '">' +
        '<button type="submit" class="tb-chip">' + L("استخدمه", "Use it") + "</button></form>" +
      '<ol class="tb-steps" aria-label="' + L("تسبيح ما بعد الصلاة", "Tasbih after prayer") + '" hidden>' +
        SEQ.map((x, i) => '<li data-s="' + i + '"><span>' + esc(i < 3 ? labelOf(x[0]) : L("تمام المئة", "Completing the hundred")) + "</span><small>" + num(x[2]) + "</small></li>").join("") +
      "</ol>" +
      '<button type="button" class="tb-big" id="tbTap" aria-label="">' +
        '<svg class="tb-ring" viewBox="0 0 200 200" aria-hidden="true"><circle class="tb-track" cx="100" cy="100" r="88"/><circle class="tb-prog" cx="100" cy="100" r="88"/><g class="tb-beads">' + Array.from({ length: 33 }, (_, i) => { const a = i * 2 * Math.PI / 33; /* the ring svg is turned -90deg in tasbih.css, so 0 is the top */ return '<circle class="tb-bead" cx="' + (100 + 88 * Math.cos(a)).toFixed(2) + '" cy="' + (100 + 88 * Math.sin(a)).toFixed(2) + '" r="4.2"/>'; }).join("") + '</g></svg>' +
        '<span class="tb-core"><span class="tb-dhikr"></span><b class="tb-n">٠</b><small class="tb-goal"></small></span>' +
      "</button>" +
      '<p class="tb-hint">' + L("اضغط الدائرة أو مسافة لوحة المفاتيح مع كل ذكر", "Tap the circle, or press Space, with every dhikr") + "</p>" +
      '<p class="tb-done" id="tbDone" aria-live="polite"></p>' +
      '<p class="tb-label" id="tbTargetLabel">' + L("الهدف", "Target") + "</p>" +
      '<div class="tb-chips" role="group" aria-labelledby="tbTargetLabel">' +
        TARGETS.map(t => '<button type="button" class="tb-chip" data-t="' + t + '">' + (t ? num(t) : L("بلا حد", "Open")) + "</button>").join("") +
      "</div>" +
      '<div class="tb-row">' +
        '<button type="button" class="tb-chip" id="tbSeq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11.500C7 8 10 6.600 12 4.200c2 2.400 5 3.800 5 7.300M5 11.500h14V20H5zM10 20v-3a2 2 0 0 1 4 0v3"/></svg><span>' + L("تسبيح ما بعد الصلاة ٣٣ ثم ٣٣ ثم ٣٣", "After-prayer tasbih 33·33·33") + "</span></button>" +
        '<button type="button" class="tb-chip" id="tbUndo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 8H4V3"/><path d="M4.500 8A8 8 0 1 1 4 13"/></svg><span>' + L("تراجع", "Undo") + "</span></button>" +
        '<button type="button" class="tb-chip" id="tbReset"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.200-5.100M5 4v4h4"/><path d="M12 9v3.500l2 1.500"/></svg><span>' + L("تصفير", "Reset") + "</span></button>" +
        '<button type="button" class="tb-chip" id="tbVib" aria-pressed="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.500 9v6M19.500 9v6"/></svg><span>' + L("الاهتزاز", "Vibration") + "</span></button>" +
      "</div>" +
      '<div class="tb-row tb-share">' +
        '<button type="button" class="tb-chip" id="tbShare"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.500 12 4l4 3.500M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg><span>' + L("شارك السبحة صدقة جارية", "Share the tasbih as sadaqa") + "</span></button>" +
        '<a class="tb-chip tb-wa" id="tbWa" target="_blank" rel="noopener noreferrer" href="#">' + L("مشاركة واتساب", "Share on WhatsApp") + "</a>" +
      "</div>" +
    "</section>";

  const $ = s => root.querySelector(s);
  const tapBtn = $("#tbTap"), doneEl = $("#tbDone");
  const CIRC = 2 * Math.PI * 88;
  const prog = root.querySelector(".tb-prog");
  prog.style.strokeDasharray = CIRC.toFixed(1);
  const beads = [...root.querySelectorAll(".tb-bead")];

  function buzz(pattern) {
    if (!S.vibrate) return;
    if (document.documentElement.dataset.motion === "reduce") return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  const stat = (e, v) => { const z = v === num(0); e.textContent = z ? L("لسه", "None yet") : v; e.classList.toggle("zero", z); };
  function paint() {
    const c = cur();
    $(".tb-dhikr").textContent = labelOf(c.d);
    $(".tb-dhikr").classList.toggle("long", labelOf(c.d).length > 34);
    /* an Arabic zero is only a dot: before the first tap the circle says what to do instead (row 162) */
    { const n = $(".tb-n"), z = !(S.count || 0); n.textContent = z ? L("اضغط وابدأ", "Tap to start") : num(S.count || 0); n.classList.toggle("zero", z); }
    $(".tb-goal").textContent = c.t ? L("من ", "of ") + num(c.t) : L("بلا حد", "open count");
    tapBtn.setAttribute("aria-label", labelOf(c.d) + L("، العدد ", ", count ") + (S.count || 0) + (c.t ? L(" من ", " of ") + c.t : ""));
    const frac = c.t ? Math.min(1, (S.count || 0) / c.t) : ((S.count || 0) % 33) / 33;
    prog.style.strokeDashoffset = (CIRC * (1 - frac)).toFixed(1);
    /* Dec 25 (design plan: tasbih beads): 33 beads around the ring light up one by one; the newest one pops once. */
    const lit = c.t ? Math.round(frac * 33) : (S.count || 0) % 33;
    beads.forEach((b, i) => { const on = i < lit; if (on !== b.classList.contains("on")) { b.classList.toggle("on", on); b.classList.remove("pop"); if (on && i === lit - 1) { b.classList.add("pop"); } } });
    root.querySelectorAll("[data-p]").forEach(x =>
      x.setAttribute("aria-pressed", String(S.seq == null && PRESETS[+x.dataset.p][0] === S.dhikr)));
    root.querySelectorAll("[data-t]").forEach(x =>
      x.setAttribute("aria-pressed", String(S.seq == null && +x.dataset.t === S.target)));
    $("#tbSeq").setAttribute("aria-pressed", String(S.seq != null));
    $("#tbVib").setAttribute("aria-pressed", String(!!S.vibrate));
    const steps = root.querySelector(".tb-steps");
    steps.hidden = S.seq == null;
    steps.querySelectorAll("li").forEach(li => {
      const k = +li.dataset.s;
      li.className = S.seq == null ? "" : k < S.seq ? "done" : k === S.seq ? "cur" : "";
    });
    stat(root.querySelector('[data-st="today"]'), num(S.total || 0));
    stat(root.querySelector('[data-st="life"]'), num(S.lifetime || 0));
    stat(root.querySelector('[data-st="streak"]'), num(S.streak || 0));
    if (typeof paintShare === "function") paintShare();
  }

  function markDay() {
    if (S.lastDay === todayKey()) return;
    S.streak = S.lastDay === yesterdayKey() ? (S.streak || 0) + 1 : 1;
    S.lastDay = todayKey();
  }

  function tap() {
    load();
    const c = cur();
    S.undo.push({ d: c.d, s: S.seq, c: S.count || 0, k: S.dhikr });
    if (S.undo.length > 60) S.undo = S.undo.slice(-60);
    S.count = (S.count || 0) + 1;
    S.total = (S.total || 0) + 1;
    S.lifetime = (S.lifetime || 0) + 1;
    S.byDhikr[c.d] = (S.byDhikr[c.d] || 0) + 1;
    markDay();
    doneEl.textContent = "";
    if (c.t && S.count >= c.t) {
      buzz([40, 60, 120]);
      if (S.seq != null) {
        if (S.seq < SEQ.length - 1) { S.seq++; S.count = 0; }
        else {
          S.seq = null; S.count = 0;
          doneEl.textContent = L("أتممتَ تسبيح ما بعد الصلاة، تقبّل الله", "After-prayer tasbih complete. May Allah accept it");
          track("tasbih_seq_done");
        }
      } else {
        doneEl.textContent = L("أتممتَ ", "Completed ") + num(c.t) + L("، بارك الله فيك", ". Barakallahu feek");
        S.count = 0;
        track("tasbih_target_done", { target: c.t });
      }
      tapBtn.classList.remove("tb-done-flash"); void tapBtn.offsetWidth; tapBtn.classList.add("tb-done-flash");
    } else if (!c.t && S.count % 33 === 0) buzz([20, 40, 20]);
    else buzz(10);
    save(); paint();
    const n = $(".tb-n");
    n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop");
  }

  /* a bead can also be pulled along its thread: every bead's width of a sideways pull is one count. Up and down stays the page's scroll */
  const string = root.querySelector(".tb-beads"), calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let from = null, pulled = false;
  const turn = (deg, ease) => { if (calm()) return; string.style.transition = ease ? "transform .26s cubic-bezier(.2,.9,.3,1.2)" : "none"; string.style.transform = deg ? "rotate(" + deg.toFixed(2) + "deg)" : ""; };
  tapBtn.addEventListener("pointerdown", e => { if (e.button) return; from = e.clientX; pulled = false; });
  document.addEventListener("pointermove", e => {
    if (from == null) return;
    let d = e.clientX - from;
    if (!pulled && Math.abs(d) < 12) return;
    if (!pulled) { pulled = true; from += d; d = 0; }
    while (Math.abs(d) >= 40) { tap(); from += Math.sign(d) * 40; d = e.clientX - from; }
    turn(d / 40 * 360 / 33);
  }, { passive: true });
  const letGo = () => { if (from == null) return; from = null; if (pulled) turn(0, true); };
  document.addEventListener("pointerup", letGo); document.addEventListener("pointercancel", letGo);
  tapBtn.addEventListener("click", e => { if (pulled && e.detail) { pulled = false; return; } pulled = false; tap(); });
  document.addEventListener("keydown", e => {
    if (e.code !== "Space" && e.key !== " ") return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (t === tapBtn) return; // native button activation already taps
    /* Space on another focused button (vibration, a chip) is that button's, not a tap */
    if (t && t.closest && t.closest("button, a[href], summary, [role=button], [role=radio]")) return;
    e.preventDefault();
    tap();
  });

  root.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b === tapBtn) return;
    load();
    if (b.dataset.p != null) {
      const p = PRESETS[+b.dataset.p];
      /* the dhikr already chosen keeps its count */
      if (S.seq != null || S.dhikr !== p[0]) { S.dhikr = p[0]; S.target = p[2]; S.count = 0; S.seq = null; }
      doneEl.textContent = "";
    } else if (b.dataset.t != null) {
      S.target = +b.dataset.t; S.seq = null; doneEl.textContent = "";
      /* a lower goal than the count so far (65, then 33) closes that round */
      if (S.target && (S.count || 0) >= S.target) S.count = 0;
    }
    else if (b.id === "tbSeq") { S.seq = 0; S.count = 0; doneEl.textContent = ""; track("tasbih_seq_start"); }
    else if (b.id === "tbUndo") {
      const h = S.undo.pop();
      if (h) {
        S.seq = h.s; S.count = h.c;
        if (h.s == null && h.k) S.dhikr = h.k;
        S.total = Math.max(0, (S.total || 0) - 1);
        S.lifetime = Math.max(0, (S.lifetime || 0) - 1);
        S.byDhikr[h.d] = Math.max(0, (S.byDhikr[h.d] || 0) - 1);
        doneEl.textContent = "";
      }
    } else if (b.id === "tbReset") { S.count = 0; if (S.seq != null) S.seq = 0; doneEl.textContent = ""; }
    else if (b.id === "tbVib") { S.vibrate = !S.vibrate; if (S.vibrate) buzz(15); }
    else return;
    save(); paint();
  });

  const shareText = () => L(
    "سبحة إلكترونية مجانية بلا إعلانات من سكينة قرآن: عدّاد تسبيح واستغفار وتسبيح ما بعد الصلاة. مجموعي اليوم " + num(S.total || 0) + " ذكرًا، تقبّل الله منا ومنكم.",
    "Free digital tasbih counter with no ads from Sakina Quran: dhikr counter with the after-prayer sequence. My total today is " + (S.total || 0) + ". May Allah accept it from us and you.");
  const paintShare = () => {
    const url = location.href.split("?")[0];
    $("#tbWa").href = "https://wa.me/?text=" + encodeURIComponent(shareText() + "\n" + url);
  };
  $("#tbShare").addEventListener("click", async () => {
    const url = location.href.split("?")[0];
    try {
      if (navigator.share) await navigator.share({ title: document.title, text: shareText(), url });
      else {
        await navigator.clipboard.writeText(shareText() + "\n" + url);
        doneEl.textContent = L("تم نسخ رابط السبحة", "Tasbih link copied");
      }
    } catch (e) {
      /* share sheet dismissed, or copying not allowed: show the link so it can still be shared */
      if (!(e && e.name === "AbortError")) doneEl.textContent = L("انسخ الرابط وشاركه: ", "Copy and share the link: ") + url;
    }
    track("tasbih_share");
  });
  $("#tbWa").addEventListener("click", () => track("tasbih_share_whatsapp"));

  $("#tbCustom").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("#tbCustomText").value.trim().slice(0, 120);
    /* an empty «استخدمه» used to do nothing: point to the box instead */
    if (!v) { const inp = $("#tbCustomText"); inp.focus(); inp.placeholder = L("اكتب الذكر هنا الأول", "Write the dhikr here first"); inp.classList.remove("tb-nudge"); void inp.offsetWidth; inp.classList.add("tb-nudge"); return; }
    load();
    S.dhikr = v; S.count = 0; S.seq = null; doneEl.textContent = "";
    $("#tbCustomText").value = "";
    save(); paint(); tapBtn.focus();
    track("tasbih_custom");
  });

  /* another tab or the «الأذكار» counter saved: show it here */
  window.addEventListener("storage", e => { if (e.key === "sakina:tasbih") { load(); paint(); } });
  save(); paint();
  track("tasbih_page_open");
})();
