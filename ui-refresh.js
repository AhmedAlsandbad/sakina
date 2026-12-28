"use strict";
(() => {
  if (window.__sakinaUiRefresh) return;
  window.__sakinaUiRefresh = true;

  const $ = s => document.querySelector(s);
  const ua = navigator.userAgent || "";
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ICONS = {
    stations:'<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="3"/><path d="M8 9l8-5"/><circle cx="9" cy="14" r="2"/><path d="M14 13h3M14 16h3"/></svg>',
    favorites:'<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M20.8 5.8a5.4 5.4 0 0 0-7.6 0L12 7l-1.2-1.2a5.4 5.4 0 1 0-7.6 7.6L12 22l8.8-8.6a5.4 5.4 0 0 0 0-7.6Z"/></svg>',
    reciters:'<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/></svg>',
    surahs:'<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6Z"/><path d="M12 6v14.5"/></svg>'
  };

  function modernizeDiscoverIcons() {
    document.querySelectorAll(".discover-card[data-discover]").forEach(card => {
      const host = card.querySelector(":scope > span");
      const svg = ICONS[card.dataset.discover];
      if (host && svg && !host.querySelector("svg")) host.innerHTML = svg;
    });
  }

  /* Friday state comes from one place: the Islamic Friday that app-core.js and the first-paint
     script work out from the city's prayer times (Thursday Maghrib to Friday Maghrib). This only
     mirrors it as a body class; the card's words are app-core.js's (audit Dec 25, H3). */
  function syncFriday() {
    document.body.classList.toggle("sakina-friday", !!document.documentElement.dataset.jumuah);
  }

  /* Install card: only after a first recitation has played (a new visitor
     sees the radio first), and not for 30 days after it was closed. */
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  function installCard() {
    if (!isMobile || isStandalone()) return;
    if (!lsGet("sakina:firstPlay") || Date.now() - Number(lsGet("sakina:installClosed") || 0) < 30 * 864e5) return;
    /* Dec 24: never once it ran as an app here, and at most once a week (home-polish.js keeps the count). */
    let inSess = false; try { inSess = !!sessionStorage.getItem("sakina:instSess"); } catch (e) {}
    if (lsGet("sakina:ranAsApp") || (!inSess && Date.now() - Number(lsGet("sakina:installShown") || 0) < 7 * 864e5)) return;
    const home = $("#v-radio");
    const hero = $("#hero");
    if (!home || !hero) return;
    // index.html ships the card (shown pre-paint by an inline script); only create it if missing.
    let card = $("#sakinaHomeInstall");
    if (card && card.dataset.wired) return;
    const created = !card;
    if (created) card = document.createElement("section");
    card.id = "sakinaHomeInstall";
    card.className = "sakina-home-install";
    card.setAttribute("aria-label", "إضافة سكينة إلى الشاشة الرئيسية");
    if (created) card.innerHTML = '<span class="sakina-home-install-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg></span><span class="sakina-home-install-copy"><b>خلّي سكينة على شاشتك الرئيسية</b><small>افتح القرآن والإذاعات والأذكار بسرعة كأنه تطبيق على الموبايل.</small></span><button type="button">إضافة الآن</button>';
    card.querySelector("button").addEventListener("click", () => {
      if (window.sakinaTrack) window.sakinaTrack("home_install_cta", { page_path: location.pathname });
      if (window.SakinaPWA && window.SakinaPWA.showInstallPrompt) window.SakinaPWA.showInstallPrompt();
      else {
        const btn = $("#installBtn");
        if (btn) btn.click();
        else setTimeout(() => window.SakinaPWA && window.SakinaPWA.showInstallPrompt && window.SakinaPWA.showInstallPrompt(), 500);
      }
    });
    let close = card.querySelector(".sakina-home-install-close");
    if (!close) {
      close = document.createElement("button"); close.type = "button"; close.className = "sakina-home-install-close";
      close.setAttribute("aria-label", "إخفاء اقتراح الإضافة للشاشة الرئيسية");
      close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      card.appendChild(close);
    }
    close.addEventListener("click", () => {
      lsSet("sakina:installClosed", String(Date.now())); card.hidden = true;
      if (window.sakinaTrack) window.sakinaTrack("home_install_close", { page_path: location.pathname });
    });
    if (created) hero.insertAdjacentElement("afterend", card);
    card.hidden = false;
    card.dataset.wired = "1";
    addEventListener("appinstalled", () => card.remove(), { once:true });
  }

  let sleepDeadline = 0;
  let sleepMode = "off";
  let ticker = 0;

  function formatLeft(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const t = h ? `${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}` : `${m}:${String(s).padStart(2,"0")}`;
    return t.replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function ensureSleepCountdown() {
    const row = $(".sheet-row");
    if (!row) return null;
    let box = $("#sakinaSleepCountdown");
    if (!box) {
      box = document.createElement("div");
      box.id = "sakinaSleepCountdown";
      box.className = "sakina-sleep-countdown";
      box.hidden = true;
      box.innerHTML = '<span class="sakina-sleep-countdown-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/><path d="M12 8v4l2.5 1.5"/></svg><span>مؤقت النوم</span></span><time aria-live="polite">—</time>';
      row.insertAdjacentElement("beforebegin", box);
    }
    return box;
  }

  function renderSleepCountdown() {
    const box = ensureSleepCountdown();
    const mini = $("#sleepTxt");
    if (!box) return;
    const time = box.querySelector("time");
    if (sleepMode === "end") {
      box.hidden = false;
      time.textContent = "نهاية السورة";
      if (mini) mini.textContent = "نهاية السورة";
      return;
    }
    if (!sleepDeadline) {
      box.hidden = true;
      if (mini && sleepMode === "off") mini.textContent = "";
      stopSleepTicker();
      return;
    }
    const left = sleepDeadline - Date.now();
    if (left <= 0) {
      sleepDeadline = 0; sleepMode = "off"; box.hidden = true;
      if (mini) mini.textContent = "";
      stopSleepTicker();
      return;
    }
    const txt = formatLeft(left);
    box.hidden = false;
    time.textContent = txt;
    if (mini) mini.textContent = txt;
  }

  // app-core.js fires "sakina:sleepchange" from setSleep() (player sheet select, reader/ruqyah
  // sleep option) and when the timer runs out, with the real deadline it enforces.
  function onSleepChange(e) {
    const d = (e && e.detail) || {};
    if (d.atEnd) { sleepMode = "end"; sleepDeadline = 0; }
    else if (d.until > Date.now()) { sleepMode = "timer"; sleepDeadline = d.until; }
    else { sleepMode = "off"; sleepDeadline = 0; }
    renderSleepCountdown();
    startSleepTicker();
  }

  // The 1s countdown is display-only (app-core.js owns the actual sleep stop), so it
  // only ticks while a timed sleep is active and the page is visible.
  function stopSleepTicker() { if (ticker) { clearInterval(ticker); ticker = 0; } }
  function startSleepTicker() {
    if (ticker || document.hidden || sleepMode !== "timer" || !sleepDeadline) return;
    ticker = setInterval(renderSleepCountdown, 1000);
  }

  function setupSleepCountdown() {
    const sel = $("#sleepSel"), btn = $("#sleepBtn");
    if (!sel || !btn) return;
    ensureSleepCountdown();
    document.addEventListener("sakina:sleepchange", onSleepChange);
    stopSleepTicker();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { stopSleepTicker(); return; }
      renderSleepCountdown();
      startSleepTicker();
    });
  }

  function makePlayerFriendlier() {
    const sheet = $("#sheet");
    if (!sheet) return;
    sheet.setAttribute("aria-label", "مشغل سكينة");
    const cap = $("#capsule"); if (cap) cap.setAttribute("aria-label", "المشغل المصغر");
  }

  /* Dynamic Media Session artwork for Android/iOS lock screens. The browser still owns
     the lock-screen layout; Sakina supplies the cover, title, reciter and playback state. */
  let lockArtKey = "";
  let lockArtTimer = 0;

  function lockContentType(title, eyebrow) {
    const t = (title || "").trim(), e = (eyebrow || "").trim(), shk = document.getElementById("sheet");
    if (shk && shk.dataset.kind === "live") return { label:"مباشر", live:true };
    if (/^إذاعة\s|إذاعات|بث مباشر/.test(t + " " + e)) return { label:"مباشر", live:true };
    if (/الرقية/.test(t + " " + e)) return { label:"الرقية الشرعية", live:false };
    if (/قبل النوم|النوم/.test(e)) return { label:"قبل النوم", live:false };
    if (/صدقة جارية/.test(e)) return { label:"صدقة جارية", live:false };
    return { label:"تلاوة قرآنية", live:false };
  }

  function roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fitFont(ctx, text, maxWidth, start, min) {
    let size = start;
    while (size > min) {
      ctx.font = `700 ${size}px "Readex Pro", Arial, sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let line = "";
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (!line || ctx.measureText(test).width <= maxWidth) line = test;
      else { lines.push(line); line = words[i]; }
      if (lines.length === maxLines - 1) {
        const rest = [line].concat(words.slice(i + 1)).join(" ");
        let clipped = rest;
        while (clipped.length > 3 && ctx.measureText(clipped + "…").width > maxWidth) clipped = clipped.slice(0, -1);
        lines.push(clipped === rest ? rest : clipped.trim() + "…");
        return lines;
      }
    }
    if (line) lines.push(line);
    return lines.slice(0, maxLines);
  }

  function archPath(ctx, x, y, w, h, r) {
    const rr = w / 2, br = Math.min(r || 18, w / 4);
    ctx.beginPath();
    ctx.moveTo(x, y + rr);
    ctx.arc(x + rr, y + rr, rr, Math.PI, 0);
    ctx.lineTo(x + w, y + h - br);
    ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
    ctx.lineTo(x + br, y + h);
    ctx.arcTo(x, y + h, x, y + h - br, br);
    ctx.closePath();
  }

  const lockImgs = new Map();
  function loadLockImage(src) {
    if (!src) return Promise.resolve(null);
    if (lockImgs.has(src)) return lockImgs.get(src);
    const p = new Promise(res => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = src;
    });
    lockImgs.set(src, p);
    return p;
  }

  /* Dec 27 (rows 60 and 61, his ask «حاجات في الموقع شبه اللوحه»): the full player and the lock-screen picture share the
     home scene's sky and hills for the hour of the day. The colours are the home scene's own (scene-alive.js); on the home
     page they are read from the live scene, elsewhere from this city's sunrise and Maghrib (saved by the prayer times). */
  const SKY = {
    night: ["#0c1730", "#1b2c52", "#384870", "#f3e6c4", "#1c2745", "#141c34", "#0b1122", 1],
    fajr: ["#26345a", "#7b6f9a", "#f0b98a", "#ffd9a8", "#4a4f6e", "#343a58", "#1f2440", .35],
    rise: ["#3a4c7e", "#d98f86", "#ffc98f", "#ffcf8f", "#5d5a72", "#403f5a", "#26263e", .08],
    morn: ["#3f73a6", "#7eaacd", "#e8d9b0", "#ffd98a", "#86a98f", "#5f8a6d", "#3f6550", 0],
    noon: ["#356a9c", "#6f9fc6", "#d4e0df", "#ffe7a6", "#83a48c", "#5c8569", "#3d614d", 0],
    asr: ["#5d5486", "#c98a5e", "#f2c47c", "#ffe2a3", "#7d5d4c", "#5b4136", "#3a2a24", 0],
    gold: ["#4f4a80", "#d8875c", "#f7bf75", "#ffc98a", "#6e4c45", "#4e3532", "#2f2022", 0],
    magh: ["#352a52", "#ad5568", "#f19b5c", "#ffb877", "#4d3047", "#35223b", "#1f1527", .25],
    dusk: ["#1e2346", "#4a3a66", "#8a5a72", "#f3e6c4", "#2a2a48", "#1c1d36", "#10122a", .7]
  };
  const hexRgb = c => { const m = String(c).match(/\d+(\.\d+)?/g); if (/^rgb/.test(c) && m) return m.slice(0, 3).map(Number);
    return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
  const mixRgb = (a, b, f) => { const x = hexRgb(a), y = hexRgb(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(",") + ")"; };
  function skyNow() {
    /* home page: the scene is already tinted by the real prayer times */
    const hs = document.getElementById("hubScene");
    if (hs && hs.style.getPropertyValue("--s1")) {
      const v = k => hs.style.getPropertyValue(k).trim();
      const c = ["--s1", "--s2", "--s3", "--sun", "--h1", "--h2", "--h3"].map(v);
      if (c.every(Boolean)) return { c, st: +v("--st") || 0 };
    }
    let a = 6 * 60 + 40, b = 17 * 60 + 50, tz = "";
    try { const w = JSON.parse(localStorage.getItem("sakina:dayWindow")); if (w && w.a > 0 && w.b > w.a) { a = w.a; b = w.b; } } catch (_) {}
    try { tz = JSON.parse(localStorage.getItem("sakina:cityTz")) || ""; } catch (_) {}
    let n;
    try { const p = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz || undefined }).format(new Date()).split(":"); n = +p[0] * 60 + +p[1]; }
    catch (_) { const d = new Date(); n = d.getHours() * 60 + d.getMinutes(); }
    const F = a - 80, D = (a + b) / 2, A = b - 150, I = b + 80;
    const keys = [[F - 15, "night"], [F + 20, "fajr"], [a, "rise"], [a + 75, "morn"], [D, "noon"], [A, "asr"], [b - 25, "gold"], [b, "magh"], [b + (I - b) / 2, "dusk"], [I, "night"]];
    for (let j = 1; j < keys.length; j++) if (keys[j][0] <= keys[j - 1][0]) keys[j][0] = keys[j - 1][0] + 1;
    let p0 = ["", "night"], p1 = p0, f = 0;
    if (n >= keys[0][0] && n < keys[keys.length - 1][0]) for (let i = 0; i < keys.length - 1; i++) if (n >= keys[i][0] && n < keys[i + 1][0]) { p0 = keys[i]; p1 = keys[i + 1]; f = (n - p0[0]) / (p1[0] - p0[0]); break; }
    const A0 = SKY[p0[1]], B0 = SKY[p1[1]];
    return { c: A0.slice(0, 7).map((x, i) => mixRgb(x, B0[i], f)), st: A0[7] + (B0[7] - A0[7]) * f };
  }
  /* one drawing for both: hills as wave paths, a small mosque on the middle hill, stars and the moon at night, the sun by day */
  function sceneParts(W, H, o2) {
    const wave = (y0, amp, k, ph, bump) => { let d = "M0 " + H + " L0 " + (y0 + amp * Math.sin(ph)).toFixed(1);
      for (let i = 1; i <= 32; i++) { const x = W * i / 32, u = x / W; d += " L" + x.toFixed(1) + " " + (y0 + amp * Math.sin(u * k + ph) - (bump ? bump(u) : 0)).toFixed(1); }
      return d + " L" + W + " " + H + " Z"; };
    const hz = H * .72, mx = W * .74, s = W / 400;
    const hill = u => { const d = (u - .74) / .16; return H * .05 * Math.exp(-d * d); };
    const far = wave(hz - H * .05, H * .02, 7.2, .4), mid = wave(hz + H * .03, H * .018, 5.1, 2, hill), near = wave(hz + H * .14, H * .012, 4.3, 1.1);
    const gy = hz + H * .03 - H * .05 + 1;
    /* the home scene's mosque (live check: the flat silhouette did not match it): light walls and dome, a gold crescent
       on the finial, a dark door and arched windows, dark by day and lit after dark */
    const f = n => (n * s).toFixed(1), X = o => (mx + o * s).toFixed(1), Y = o => (gy - o * s).toFixed(1);
    const arch = (x0, w, y0, h) => "M" + X(x0) + " " + Y(y0) + " v" + f(-h + w / 2) + " a" + f(w / 2) + " " + f(w / 2) + " 0 0 1 " + f(w) + " 0 v" + f(h - w / 2) + " Z";
    /* Row 60 (live check Dec 27: the player's mosque read flatter than home's): the same drawing as the home scene, a hall
       with a trim, two small side domes, a drum, the onion dome with its highlight, the crescent finial, arched windows and
       the minaret with its balcony on the same side as at home */
    const R2 = (x0, x1, y0, y1) => "M" + X(x0) + " " + Y(y0) + " V" + Y(y1) + " H" + X(x1) + " V" + Y(y0) + " Z";
    const mn = 34;
    const walls = R2(-27, 27, 0, 25) + R2(-14, 14, 27.4, 32) + R2(mn - 3.4, mn + 3.4, 0, 44) + R2(mn - 2.4, mn + 2.4, 46.6, 56);
    const trim = R2(-28, 28, 25, 27.4) + R2(mn - 5.6, mn + 5.6, 44, 46.6);
    const dome = "M" + X(-25) + " " + Y(27.4) + " a" + f(5) + " " + f(5) + " 0 0 1 " + f(10) + " 0 Z"
      + "M" + X(15) + " " + Y(27.4) + " a" + f(5) + " " + f(5) + " 0 0 1 " + f(10) + " 0 Z"
      + "M" + X(-15) + " " + Y(32) + " C" + X(-16) + " " + Y(42) + " " + X(-6) + " " + Y(48) + " " + X(0) + " " + Y(54)
      + " C" + X(6) + " " + Y(48) + " " + X(16) + " " + Y(42) + " " + X(15) + " " + Y(32) + " Z"
      + "M" + X(mn - 3) + " " + Y(56) + " L" + X(mn) + " " + Y(64) + " L" + X(mn + 3) + " " + Y(56) + " Z";
    const hl = "M" + X(-9) + " " + Y(35) + " C" + X(-9) + " " + Y(41) + " " + X(-5) + " " + Y(45.5) + " " + X(-1.6) + " " + Y(49)
      + " C" + X(-4) + " " + Y(44) + " " + X(-6) + " " + Y(40) + " " + X(-6) + " " + Y(35) + " Z";
    const fin = "M" + X(-.6) + " " + Y(54) + " h" + f(1.2) + " v" + f(-5) + " h" + f(-1.2) + " Z"
      + "M" + X(mn - .5) + " " + Y(64) + " h" + f(1) + " v" + f(-3.6) + " h" + f(-1) + " Z";
    const moonF = [mx, gy - 62 * s, 2.6 * s];
    const door = "M" + X(-4) + " " + Y(0) + " V" + Y(9) + " a" + f(4) + " " + f(4) + " 0 0 1 " + f(8) + " 0 V" + Y(0) + " Z"
      + arch(mn - 1.1, 2.2, 36, 4) + arch(mn - 1.1, 2.2, 24, 4);
    const winP = [-18.5, -10.5, 6.5, 14.5].map(o => arch(o, 4, 11, 8)).join("");
    const stars = []; let seed = 5; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) stars.push([r() * W, r() * hz * .78, .6 + r() * 1.1, .4 + r() * .6]);
    return { far, mid, near, walls, trim, hl, dome, fin, moonF, door, winP, stars, sun: (o2 && o2.sun) || [W * .16, H * .4], R: (o2 && o2.R) || Math.max(W, H) * .05, hz };
  }
  /* row 62: on the sleep screen the home tree's owl and two birds sleep on a branch by the hill (eyes closed, heads tucked) */
  const SLEEPERS = '<g class="ss-tree" aria-hidden="true">'
    + '<path d="M18 700 C24 650 30 625 34 598 L42 598 C44 630 46 660 52 700 Z" fill="#2a1d14"/>'
    + '<path d="M36 604 C70 596 104 594 146 600 L146 604 C104 600 70 602 38 610 Z" fill="#2a1d14"/>'
    + '<path d="M-24 590 C-30 548 2 520 34 530 C46 500 92 506 96 540 C120 546 118 586 90 590 C70 606 6 606 -24 590 Z" fill="#17263c"/>'
    + '<path d="M120 598 c4-5 11-5 15 0 c-4 5-11 5-15 0z M100 597 c3-5 9-6 13-1 c-4 4-10 5-13 1z" fill="#1f3350"/>'
    + '<g transform="translate(70 598)"><ellipse cx="0" cy="-15" rx="11" ry="14" fill="#6e4a2e"/><ellipse cx="0" cy="-11" rx="6.6" ry="8.6" fill="#a37b55"/>'
    + '<path d="M-10-26 l3 6 l3-5 z M10-26 l-3 6 l-3-5 z" fill="#6e4a2e"/><path d="M-7-20 q2.6 2.4 5.2 0 M1.8-20 q2.6 2.4 5.2 0" stroke="#24160c" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
    + '<path d="M-1.4-16.4 l1.4 2.2 l1.4-2.2 z" fill="#d9a441"/></g>'
    + '<g transform="translate(103 598)"><ellipse cx="0" cy="-6" rx="8" ry="6.2" fill="#e9dcc0"/><circle cx="5" cy="-10" r="3.8" fill="#e9dcc0"/><path d="M3.6-10.4 q1.4 1.2 2.8 0" stroke="#3a2c1c" stroke-width="1" fill="none" stroke-linecap="round"/></g>'
    + '<g transform="translate(124 599) scale(-1 1)"><ellipse cx="0" cy="-6" rx="8" ry="6.2" fill="#e2d3b4"/><circle cx="5" cy="-10" r="3.8" fill="#e2d3b4"/><path d="M3.6-10.4 q1.4 1.2 2.8 0" stroke="#3a2c1c" stroke-width="1" fill="none" stroke-linecap="round"/></g>'
    + '</g>';
  /* the home scene's mosque colours: its walls and dome are the middle hill's colour lifted toward cream (ui-part2.css),
     a little darker after dark */
  function mosqueInk(c, st) {
    const dim = x => st > .5 ? mixRgb(x, "#000000", .18) : x;
    return { wall: dim(mixRgb(c[5], "#f3e3c0", .42)), trim: dim(mixRgb(c[5], "#f3e3c0", .3)), dome: dim(mixRgb(c[5], "#f6e0a8", .52)), fin: "#e6c37a", door: mixRgb(c[6], "#000000", .2),
      win: st > .4 ? "#f2c46a" : mixRgb(c[6], "#000000", .2) };
  }
  function sceneSVG(W, H, sky, nearCls, o2) {
    const P = sceneParts(W, H, o2), c = sky.c, st = sky.st, id = (o2 && o2.id) || "sk";
    let o = '<defs><linearGradient id="' + id + 'SkyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient>'
      + '<radialGradient id="' + id + 'SunG"><stop offset="0" stop-color="' + c[3] + '" stop-opacity=".42"/><stop offset="1" stop-color="' + c[3] + '" stop-opacity="0"/></radialGradient></defs>'
      + '<rect width="' + W + '" height="' + H + '" fill="url(#' + id + 'SkyG)"/>';
    if (st > .05) o += '<g class="sk-stars" opacity="' + st.toFixed(2) + '">' + P.stars.map(q => '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + q[2].toFixed(2) + '" fill="#fff" opacity="' + q[3].toFixed(2) + '"/>').join("") + "</g>";
    const [sx, sy] = P.sun, R = P.R;
    o += '<circle cx="' + sx + '" cy="' + sy + '" r="' + (R * 2.6).toFixed(1) + '" fill="url(#' + id + 'SunG)"/>';
    if (st > .5) o += '<mask id="' + id + 'MoonM"><rect width="' + W + '" height="' + H + '" fill="#fff"/><circle cx="' + (sx + R * .45).toFixed(1) + '" cy="' + (sy - R * .25).toFixed(1) + '" r="' + (R * .85).toFixed(1) + '" fill="#000"/></mask>'
      + '<circle cx="' + sx + '" cy="' + sy + '" r="' + R.toFixed(1) + '" fill="' + c[3] + '" mask="url(#' + id + 'MoonM)"/>';
    else o += '<circle cx="' + sx + '" cy="' + sy + '" r="' + R.toFixed(1) + '" fill="' + c[3] + '"/>';
    const M = mosqueInk(c, st), mf = P.moonF;
    o += '<path d="' + P.far + '" fill="' + c[4] + '"/><path d="' + P.mid + '" fill="' + c[5] + '"/>'
      + '<path d="' + P.walls + '" fill="' + M.wall + '"/><path d="' + P.trim + '" fill="' + M.trim + '"/><path d="' + P.dome + '" fill="' + M.dome + '"/>'
      + '<path d="' + P.hl + '" fill="#fff6e0" opacity=".32"/><path d="' + P.fin + '" fill="' + M.fin + '"/>'
      + '<mask id="' + id + 'FinM"><rect width="' + W + '" height="' + H + '" fill="#fff"/><circle cx="' + (mf[0] + mf[2] * .45).toFixed(1) + '" cy="' + (mf[1] - mf[2] * .2).toFixed(1) + '" r="' + (mf[2] * .82).toFixed(1) + '" fill="#000"/></mask>'
      + '<circle cx="' + mf[0].toFixed(1) + '" cy="' + mf[1].toFixed(1) + '" r="' + mf[2].toFixed(1) + '" fill="' + M.fin + '" mask="url(#' + id + 'FinM)"/>'
      + '<path d="' + P.door + '" fill="' + M.door + '"/><path d="' + P.winP + '" fill="' + M.win + '"/>';
    if (o2 && o2.sleepers) o += SLEEPERS;
    o += '<path class="' + nearCls + '" d="' + P.near + '" fill="' + c[6] + '"/>';
    return o;
  }
  function drawSceneCanvas(ctx, W, H, sky, dark) {
    const P = sceneParts(W, H), c = sky.c, st = sky.st;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(.55, c[1]); g.addColorStop(1, c[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (st > .05) { ctx.save(); ctx.globalAlpha = st; ctx.fillStyle = "#fff"; P.stars.forEach(q => { ctx.globalAlpha = st * q[3]; ctx.beginPath(); ctx.arc(q[0], q[1], q[2] * 1.3, 0, Math.PI * 2); ctx.fill(); }); ctx.restore(); }
    const [sx, sy] = P.sun, R = P.R;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 3.2); sg.addColorStop(0, "rgba(" + hexRgb(c[3]).join(",") + ",.75)"); sg.addColorStop(1, "rgba(" + hexRgb(c[3]).join(",") + ",0)");
    ctx.fillStyle = sg; ctx.fillRect(sx - R * 3.2, sy - R * 3.2, R * 6.4, R * 6.4);
    ctx.fillStyle = c[3];
    if (st > .5) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(sx + R * .45, sy - R * .25, R * .85, 0, Math.PI * 2); ctx.clip("evenodd"); ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill(); }
    try {
      const M = mosqueInk(c, st), mf = P.moonF;
      ctx.fillStyle = c[4]; ctx.fill(new Path2D(P.far)); ctx.fillStyle = c[5]; ctx.fill(new Path2D(P.mid));
      ctx.fillStyle = M.wall; ctx.fill(new Path2D(P.walls)); ctx.fillStyle = M.dome; ctx.fill(new Path2D(P.dome)); ctx.fillStyle = M.fin; ctx.fill(new Path2D(P.fin));
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(mf[0] + mf[2] * .45, mf[1] - mf[2] * .2, mf[2] * .82, 0, Math.PI * 2); ctx.clip("evenodd"); ctx.beginPath(); ctx.arc(mf[0], mf[1], mf[2], 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = M.door; ctx.fill(new Path2D(P.door)); ctx.fillStyle = M.win; ctx.fill(new Path2D(P.winP));
      ctx.fillStyle = dark || c[6]; ctx.fill(new Path2D(P.near));
    } catch (_) {}
  }

  /* Reciter photo cover: the photo sits in Sakina's arch (the mihrab of the logo) over the
     night-green background, with the surah and reciter under it, so a lock screen or a
     notification shows who is reciting and not only the app icon. */
  function createPhotoArtwork(title, artist, img) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.direction = "rtl";
    /* row 61: the home scene for this hour behind the arch, the names on the near hill */
    const sky = skyNow();
    drawSceneCanvas(ctx, 512, 512, sky, "#0d1a16");
    const veil = ctx.createLinearGradient(0, 250, 0, 512); veil.addColorStop(0, "rgba(9,18,15,0)"); veil.addColorStop(.45, "rgba(9,18,15,.7)"); veil.addColorStop(1, "rgba(9,18,15,.92)");
    ctx.fillStyle = veil; ctx.fillRect(0, 250, 512, 262);

    const x = 156, y = 40, w = 200, h = 256;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12;
    archPath(ctx, x, y, w, h, 22); ctx.fillStyle = "#15362e"; ctx.fill(); ctx.restore();
    ctx.save();
    archPath(ctx, x, y, w, h, 22); ctx.clip();
    const s = Math.max(w / img.width, h / img.height);
    const iw = img.width * s, ih = img.height * s;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2.6, iw, ih);
    const shade = ctx.createLinearGradient(0, y + h * .6, 0, y + h);
    shade.addColorStop(0, "rgba(6,18,15,0)"); shade.addColorStop(1, "rgba(6,18,15,.45)");
    ctx.fillStyle = shade; ctx.fillRect(x, y, w, h);
    ctx.restore();
    archPath(ctx, x, y, w, h, 22);
    ctx.strokeStyle = "#e0b45e"; ctx.lineWidth = 3; ctx.stroke();

    ctx.textAlign = "center";
    const titleText = String(title || "سكينة قرآن").trim();
    const size = fitFont(ctx, titleText, 440, 46, 28);
    ctx.font = `700 ${size}px "Readex Pro", Arial, sans-serif`;
    ctx.fillStyle = "#fff8e8";
    ctx.fillText(titleText, 256, 372);
    const artistText = String(artist || "").replace(/^اضغط لل(?:متابعة|تشغيل)\s*·\s*/, "").trim();
    ctx.font = '500 26px "Readex Pro", Arial, sans-serif';
    let line = artistText;
    while (line.length > 3 && ctx.measureText(line).width > 420) line = line.slice(0, -1);
    if (line !== artistText) line = line.trim() + "…";
    ctx.fillStyle = "#c9d8cf";
    ctx.fillText(line, 256, 420);
    ctx.fillStyle = "#e0b45e";
    ctx.font = '600 24px "El Messiri", "Readex Pro", Arial, sans-serif';
    ctx.fillText("سكينة قرآن", 256, 478);
    try { return canvas.toDataURL("image/png"); } catch (_) { return ""; }
  }

  function createLockArtwork(title, artist, eyebrow) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "/icon-512.png";
    ctx.direction = "rtl";

    /* row 61: the home scene for this hour, softened under the words so they read on any sky */
    drawSceneCanvas(ctx, 512, 512, skyNow(), "#0d1a16");
    const veil = ctx.createLinearGradient(0, 0, 0, 512); veil.addColorStop(0, "rgba(9,18,15,.18)"); veil.addColorStop(.3, "rgba(9,18,15,.5)"); veil.addColorStop(1, "rgba(9,18,15,.82)");
    ctx.fillStyle = veil; ctx.fillRect(0, 0, 512, 512);


    ctx.textAlign = "center";
    ctx.fillStyle = "#f2d487";
    ctx.font = '600 30px "El Messiri", "Readex Pro", Arial, sans-serif';
    ctx.fillText("سكينة قرآن", 256, 72);

    const type = lockContentType(title, eyebrow);
    ctx.font = '600 17px "Readex Pro", Arial, sans-serif';
    const badgeW = Math.max(96, ctx.measureText(type.label).width + 44);
    roundedRect(ctx, (512 - badgeW) / 2, 98, badgeW, 38, 19);
    ctx.fillStyle = type.live ? "rgba(255,107,87,.16)" : "rgba(224,180,94,.12)"; ctx.fill();
    ctx.strokeStyle = type.live ? "rgba(255,107,87,.55)" : "rgba(224,180,94,.34)"; ctx.lineWidth = 1; ctx.stroke();
    if (type.live) { ctx.fillStyle = "#ff7967"; ctx.beginPath(); ctx.arc(256 + badgeW / 2 - 24, 117, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = type.live ? "#ff9b8f" : "#e8c77f";
    ctx.fillText(type.label, 256 - (type.live ? 5 : 0), 123);

    const titleText = String(title || "سكينة قرآن").replace(/^إذاعة\s+/, "إذاعة ").trim();
    let titleSize = fitFont(ctx, titleText, 410, 52, 34);
    ctx.font = `700 ${titleSize}px "Readex Pro", Arial, sans-serif`;
    const lines = wrapLines(ctx, titleText, 410, 2);
    ctx.fillStyle = "#fff8e8";
    const baseY = lines.length > 1 ? 222 : 250;
    lines.forEach((line, i) => ctx.fillText(line, 256, baseY + i * (titleSize + 15)));

    const artistText = String(artist || "سكينة قرآن").replace(/^اضغط لل(?:متابعة|تشغيل)\s*·\s*/, "").trim();
    ctx.font = '500 25px "Readex Pro", Arial, sans-serif';
    let artistLine = artistText;
    while (artistLine.length > 3 && ctx.measureText(artistLine).width > 390) artistLine = artistLine.slice(0, -1);
    if (artistLine !== artistText) artistLine = artistLine.trim() + "…";
    ctx.fillStyle = "#b8c9c0";
    ctx.fillText(artistLine || "سكينة قرآن", 256, 365);

    ctx.strokeStyle = "rgba(224,180,94,.26)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(116, 404); ctx.lineTo(396, 404); ctx.stroke();

    ctx.fillStyle = "#e0b45e";
    ctx.beginPath(); ctx.arc(256, 431, 5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '500 16px "Readex Pro", Arial, sans-serif';
    ctx.fillStyle = "#8fa69b";
    ctx.fillText("استمع بهدوء", 256, 462);

    try { return canvas.toDataURL("image/png"); }
    catch (_) { return "/icon-512.png"; }
  }

  function lockAlbum(title, eyebrow) {
    const type = lockContentType(title, eyebrow);
    return type.live ? "بث مباشر · سكينة قرآن" : type.label + " · سكينة قرآن";
  }

  function syncLockscreenArtwork() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata !== "function") return;
    const titleEl = $("#capTitle"), subEl = $("#capSub");
    if (!titleEl || !subEl) return;
    const title = (titleEl.textContent || "").trim();
    if (!title || title === "لم يبدأ التشغيل") return;
    const artist = (subEl.textContent || "سكينة قرآن").trim().replace(/^اضغط لل(?:متابعة|تشغيل)\s*·\s*/, "");
    const eyebrow = ($("#shEyebrow")?.textContent || "").trim();
    const photo = ($("#sheet") && $("#sheet").dataset.photo) || "";
    const key = title + "|" + artist + "|" + eyebrow + "|" + photo + "|" + skyNow().c[0];
    if (key === lockArtKey) return;
    lockArtKey = key;
    const icons = [
      { src: new URL("/icon-512.png", location.origin).href, sizes: "512x512", type: "image/png" },
      { src: new URL("/icon-192.png", location.origin).href, sizes: "192x192", type: "image/png" }
    ];
    const write = art => {
      if (key !== lockArtKey) return; /* a newer track won the race */
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title, artist, album: lockAlbum(title, eyebrow),
          artwork: [{ src: art, sizes: "512x512", type: "image/png" }].concat(icons)
        });
      } catch (_) {}
    };
    write(createLockArtwork(title, artist, eyebrow));
    if (photo) loadLockImage(new URL(photo, location.origin).href).then(img => {
      const art = img && createPhotoArtwork(title, artist, img);
      if (art) write(art);
    });
  }

  function scheduleLockscreenArtwork() {
    clearTimeout(lockArtTimer);
    lockArtTimer = setTimeout(syncLockscreenArtwork, 70);
  }

  function setupLockscreenArtwork() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata !== "function") return;
    const title = $("#capTitle"), sub = $("#capSub"), eyebrow = $("#shEyebrow"), audio = $("#audio");
    if (!title || !sub) return;
    /* This is the one writer of the lock-screen metadata; app-core.js and media-session.js
       only write their plain fallback when this flag is missing. */
    window.__sakinaLockArt = true;
    const observer = new MutationObserver(scheduleLockscreenArtwork);
    [title, sub, eyebrow].filter(Boolean).forEach(el => observer.observe(el, { childList:true, subtree:true, characterData:true }));
    const sheet = $("#sheet");
    if (sheet) observer.observe(sheet, { attributes:true, attributeFilter:["data-photo"] });
    if (audio) {
      audio.addEventListener("playing", () => {
        try { navigator.mediaSession.playbackState = "playing"; } catch (_) {}
        scheduleLockscreenArtwork();
      });
      audio.addEventListener("pause", () => { try { navigator.mediaSession.playbackState = "paused"; } catch (_) {} });
      audio.addEventListener("ended", () => { try { navigator.mediaSession.playbackState = "none"; } catch (_) {} });
      audio.addEventListener("loadedmetadata", scheduleLockscreenArtwork);
      /* the sky in the picture follows the hour while it plays */
      setInterval(() => { if (!audio.paused) scheduleLockscreenArtwork(); }, 300000);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleLockscreenArtwork).catch(() => {});
    scheduleLockscreenArtwork();
  }

  /* ---- Living radio, vintage player card, sleep chips/ring/screen, light touch feedback ---- */
  const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const AR = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);

  function setupLivingRadio() {
    const hero = $("#hero"), title = $("#heroTitle");
    if (!hero || !title) return;
    let last = title.textContent, t = 0;
    new MutationObserver(() => {
      const now = title.textContent;
      if (now === last) return;
      last = now;
      if (calm()) return;
      hero.classList.remove("tuning"); void hero.offsetWidth; hero.classList.add("tuning");
      clearTimeout(t); t = setTimeout(() => hero.classList.remove("tuning"), 720);
    }).observe(title, { childList:true, characterData:true, subtree:true });
  }

  function nameLetter(name) {
    const clean = String(name || "").replace(/^(الشيخ|القارئ|الإمام|إذاعة|اذاعة|سورة)\s+/, "").trim();
    const m = clean.match(/[ء-ي]/);
    return m ? m[0].replace(/[أإآ]/, "ا") : "س";
  }
  function nameHue(name) {
    let h = 0; for (const c of String(name || "")) h = (h * 31 + c.charCodeAt(0)) % 360;
    return 120 + (h % 110); /* greens, teals and blues that sit well with the gold frame */
  }

  /* Full player art: Sakina's arch (the mihrab of the logo). It shows the reciter's photo
     when we have a credited one (app-core.js sets #sheet[data-photo]) and otherwise a
     calligraphic letter on a colour taken from the name, so every voice gets its own cover. */
  function setupSheetArt() {
    const sheet = $("#sheet"), art = sheet && sheet.querySelector(".sheet-art");
    if (!art) return;
    const LIVE_GLYPH = '<svg class="sk-live-ic" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="24" cy="24" r="4.2" fill="currentColor" stroke="none"/><path d="M16.2 16.2a11 11 0 0 0 0 15.6M31.8 16.2a11 11 0 0 1 0 15.6"/><path d="M10.5 10.5a19 19 0 0 0 0 27M37.5 10.5a19 19 0 0 1 0 27" opacity=".55"/></svg>';
    art.className = "sheet-art sk-art";
    art.innerHTML = '<div class="sk-arch" aria-hidden="true"><span class="sk-mono"></span><img class="sk-photo" alt="" width="320" height="400" decoding="async" hidden><i class="sk-shine"></i></div>';
    const card = art.firstChild, mono = card.querySelector(".sk-mono"), img = card.querySelector(".sk-photo");
    img.addEventListener("load", () => { card.classList.add("has-photo"); });
    img.addEventListener("error", () => { img.hidden = true; card.classList.remove("has-photo"); });
    const sub = $("#shSub"), ttl = $("#shTitle"), eb = $("#shEyebrow");
    let key = "";
    const paint = () => {
      const live = sheet.dataset.kind ? sheet.dataset.kind === "live" : /بث مباشر|إذاعة/.test(((eb && eb.textContent) || "") + " " + ((ttl && ttl.textContent) || ""));
      const who = live ? (ttl && ttl.textContent) : ((sub && sub.textContent) || (ttl && ttl.textContent));
      const photo = sheet.dataset.photo || "";
      const name = (who || "سكينة") + "|" + photo;
      if (name === key) return;
      const first = !key; key = name;
      /* a live station has no reciter, so it gets a broadcast mark instead of a stray letter */
      if (live) {
        /* the station's city, set large in the arch, so each station has its own cover */
        const t = (ttl && ttl.textContent || "").trim(), m = t.match(/ من (.+)$/);
        const city = (m ? m[1] : t.replace(/^(إذاعة|اذاعة)\s+/, "")).trim();
        mono.innerHTML = LIVE_GLYPH + (city && city.length <= 22 ? '<span class="sk-city"></span>' : "");
        const c = mono.querySelector(".sk-city"); if (c) { c.textContent = city; c.classList.toggle("long", city.length > 9); }
      }
      else {
        /* no photo: the reciter's short name in the arch (no single letter), and adhkar / ruqyah get their own
           word, so each kind has its own cover (specialist review) */
        const ti = (ttl && ttl.textContent || "").trim();
        const short = n => { const w = String(n || "").replace(/\s*\(.*?\)\s*/g, " ").trim().split(/\s+/); if (!w[0]) return "";
          const last = w[w.length - 1]; return /^ال/.test(last) || w.length < 2 ? last : w.slice(-2).join(" "); };
        const label = /رقية|الرقية/.test(ti) ? "الرقية" : /أذكار|ذكر/.test(ti) ? "أذكار" : short(who) || "سكينة";
        mono.innerHTML = '<span class="sk-city sk-name"></span>';
        const c = mono.querySelector(".sk-city"); c.textContent = label; c.classList.toggle("long", label.length > 9);
      }
      card.style.setProperty("--h", who ? nameHue(who) : 152);
      sheet.style.setProperty("--sk-h", who ? nameHue(who) : 152);
      sheet.style.setProperty("--sk-bg", photo ? 'url("' + photo.replace(/["\\\n]/g, "") + '")' : "none");
      sheet.classList.toggle("sk-has-bg", !!photo);
      card.classList.toggle("is-live", live);
      if (photo) {
        if (img.getAttribute("src") !== photo) { card.classList.remove("has-photo"); img.src = photo; }
        img.hidden = false;
        if (img.complete && img.naturalWidth) card.classList.add("has-photo");
      } else { img.hidden = true; card.classList.remove("has-photo"); img.removeAttribute("src"); }
      if (!first && !calm()) { card.classList.remove("swap"); void card.offsetWidth; card.classList.add("swap"); }
    };
    const mo = new MutationObserver(paint);
    [sub, ttl].filter(Boolean).forEach(el => mo.observe(el, { childList:true, characterData:true, subtree:true }));
    mo.observe(sheet, { attributes:true, attributeFilter:["data-photo"] });

    /* the mini player gets the same cover, small */
    const cap = $("#capOpen");
    let mini = null;
    if (cap && !$("#capArt")) {
      mini = document.createElement("span");
      mini.id = "capArt"; mini.className = "cap-art"; mini.setAttribute("aria-hidden", "true");
      mini.innerHTML = '<b></b><img alt="" width="64" height="80" decoding="async" hidden>';
      cap.insertAdjacentElement("beforebegin", mini);
      /* a photo that fails to load leaves the name card, never a broken-image icon */
      const mim = mini.querySelector("img"); mim.addEventListener("error", () => { mim.hidden = true; });
    }
    const paintMini = () => {
      if (!mini) return;
      mini.style.setProperty("--h", card.style.getPropertyValue("--h") || 152);
      mini.firstChild.innerHTML = mono.innerHTML;
      const im = mini.querySelector("img"), photo = sheet.dataset.photo || "";
      if (photo) { if (im.getAttribute("src") !== photo) { im.hidden = true; im.onload = () => { im.hidden = false; }; im.src = photo; } else if (im.complete && im.naturalWidth) im.hidden = false; }
      else { im.hidden = true; im.removeAttribute("src"); }
    };
    const moMini = new MutationObserver(paintMini);
    moMini.observe(mono, { childList:true, characterData:true, subtree:true });
    moMini.observe(card, { attributes:true, attributeFilter:["style"] });
    moMini.observe(sheet, { attributes:true, attributeFilter:["data-photo"] });
    paint(); paintMini();
    const badge = $("#liveBadge");
    if (badge && !badge.querySelector(".live-wave")) badge.insertAdjacentHTML("beforeend", '<span class="live-wave" aria-hidden="true"><i></i><i></i><i></i></span>');
  }

  /* One set of line icons for the player, drawn on the same 24px grid and stroke. */
  const SK_IC = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 6.2v11.6a.8.8 0 0 1-1.25.66L8.6 13.1a1.3 1.3 0 0 1 0-2.2l7.65-5.36a.8.8 0 0 1 1.25.66z" fill="currentColor"/><rect x="5.5" y="5.5" width="2.2" height="13" rx="1.1" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.2v11.6a.8.8 0 0 0 1.25.66l7.65-5.36a1.3 1.3 0 0 0 0-2.2L7.75 5.54a.8.8 0 0 0-1.25.66z" fill="currentColor"/><rect x="16.3" y="5.5" width="2.2" height="13" rx="1.1" fill="currentColor"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.2 3.8v3.4h3.4"/><text x="12.2" y="15.4" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Readex Pro,Arial,sans-serif">١٥</text></svg>',
    fwd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 3.8v3.4h-3.4"/><text x="11.8" y="15.4" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="Readex Pro,Arial,sans-serif">١٥</text></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11"/><path d="m7.5 7.5 4.5-4 4.5 4"/><path d="M5.5 12.5v5.2a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-5.2"/></svg>',
    speed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16a7.5 7.5 0 1 1 15 0"/><path d="m12 16 3.5-4.5"/><path d="M4.5 19.5h15"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z"/></svg>'
  };

  /* Calmer full-player layout: a close chevron and a share icon at the top, one row of
     transport buttons, and the extras (repeat, surah text, display mode, speed, sleep)
     as one row of small pills. The sleep choices open under their pill; the old speed and
     sleep selects stay in the page (hidden) because app-core.js still reads them. */
  /* Full-player look: the night sky with hills and gold controls (Ahmed's
     pick, Dec 21). Styled in ui-part2.css under html[data-pv="b"]. */
  document.documentElement.dataset.pv = "b";
  try { localStorage.removeItem("sakina:pv"); } catch (e) {}
  function setupPlayerLayout() {
    const sheet = $("#sheet"), ctrl = sheet && sheet.querySelector(".ctrl"), row = sheet && sheet.querySelector(".sheet-row");
    if (!sheet || !ctrl || !row || sheet.classList.contains("sk2")) return;
    sheet.classList.add("sk2");
    const backdrop = document.createElement("div");
    backdrop.className = "sk-backdrop"; backdrop.setAttribute("aria-hidden", "true");
    sheet.insertBefore(backdrop, sheet.firstChild);
    /* row 60: the home scene for this hour (sky, stars or sun, hills and a small mosque) behind the photo */
    backdrop.innerHTML = '<svg class="sk-scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"></svg>';
    const scn = backdrop.firstChild; let skyKey = "";
    const paintSky = () => { const sky = skyNow(), k = sky.c.join(); if (k === skyKey) return; skyKey = k; scn.innerHTML = sceneSVG(400, 300, sky, "sk-near"); };
    paintSky();
    new MutationObserver(() => { if (!sheet.hidden) paintSky(); }).observe(sheet, { attributes:true, attributeFilter:["hidden"] });
    document.addEventListener("sakina:sheetopen", paintSky);
    setInterval(() => { if (!document.hidden && !sheet.hidden) paintSky(); }, 120000);

    const close = $("#sheetClose");
    if (close) close.innerHTML = '<span aria-hidden="true"></span>' + SK_IC.close;
    const share = document.createElement("button");
    share.type = "button"; share.className = "sk-share"; share.setAttribute("aria-label", "مشاركة ما يُشغَّل الآن");
    share.innerHTML = SK_IC.share;
    share.addEventListener("click", () => {
      const b = $("#sakinaPlayerTools button");
      if (b) { b.click(); return; }
      const title = ($("#shTitle") && $("#shTitle").textContent) || "سكينة قرآن";
      if (navigator.share) navigator.share({ title, url: location.href }).catch(() => {});
    });
    if (close) close.insertAdjacentElement("afterend", share);
    /* finding 58: one centred axis; the heart moves up beside share, an outline when off and gold when on */
    const favB = $("#shFav"); if (favB) { share.insertAdjacentElement("afterend", favB); favB.classList.add("sk-top-fav"); }
    /* (live check) a new item chosen from inside the player («الاستماع الأخير», the queue) brings the photo back into view */
    const ttlW = $("#shTitle");
    if (ttlW) { let lastT = ttlW.textContent; new MutationObserver(() => { const t = ttlW.textContent; if (t === lastT) return; lastT = t;
      if (!sheet.hidden && sheet.scrollTop > 0) try { sheet.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); } catch (_) { sheet.scrollTop = 0; } }).observe(ttlW, { childList:true, characterData:true, subtree:true }); }

    /* In Arabic the seek bar runs right to left, so "earlier" points right and "later" points
       left. The arrows follow the same direction so the row reads as one timeline. */
    const rtl = (document.documentElement.getAttribute("dir") || "rtl") !== "ltr";
    const glyph = rtl ? { prev: "next", next: "prev", back: "fwd", fwd: "back" } : { prev: "prev", next: "next", back: "back", fwd: "fwd" };
    [["#shPrev", "prev"], ["#shNext", "next"], ["#shBack", "back"], ["#shFwd", "fwd"]].forEach(([id, k]) => { const b = $(id); if (b) b.innerHTML = SK_IC[glyph[k]]; });

    const bar = document.createElement("div");
    bar.className = "sk-actions"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "خيارات التشغيل");
    const pill = (cls, icon, label) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "sk-pill " + cls;
      b.innerHTML = icon + '<span class="sk-pill-t"></span>';
      b.querySelector(".sk-pill-t").textContent = label;
      return b;
    };

    const rep = $("#shRepeat");
    if (rep) { rep.classList.add("sk-pill"); if (!rep.querySelector(".sk-pill-t")) rep.insertAdjacentHTML("beforeend", '<span class="sk-pill-t">تكرار</span>'); bar.appendChild(rep); }
    ["#shTextBtn", "#shStageBtn"].forEach(id => {
      const b = $(id); if (!b) return;
      b.removeAttribute("style"); b.classList.remove("chip"); b.classList.add("sk-pill");
      /* one short word under each tool so nothing is cut at 84px; the full name stays as the button's name */
      const svg = b.querySelector("svg"), full = b.textContent.trim(), label = id === "#shTextBtn" ? "نص السورة" : "وضع العرض";
      if (!b.getAttribute("aria-label")) b.setAttribute("aria-label", full);
      b.textContent = ""; if (svg) b.appendChild(svg);
      b.insertAdjacentHTML("beforeend", '<span class="sk-pill-t"></span>'); b.querySelector(".sk-pill-t").textContent = label;
      bar.appendChild(b);
    });

    const rate = $("#rate"), rateField = rate && rate.closest(".field");
    if (rate) {
      const sp = pill("sk-speed", SK_IC.speed, "");
      const paintRate = () => {
        const o = rate.options[rate.selectedIndex];
        /* finding 57: «×١» alone said nothing; the tool reads «السرعة» until a speed is chosen */
        sp.querySelector(".sk-pill-t").textContent = o && rate.value !== "1" ? "السرعة " + o.textContent.trim() : "السرعة";
        sp.setAttribute("aria-label", "سرعة التلاوة " + (o ? o.textContent.trim() : "") + "، اضغط للتغيير");
        sp.classList.toggle("on", rate.value !== "1");
        sp.hidden = !!(rateField && rateField.hidden);
      };
      sp.addEventListener("click", () => {
        rate.selectedIndex = (rate.selectedIndex + 1) % rate.options.length;
        rate.dispatchEvent(new Event("change", { bubbles:true }));
        paintRate();
        if (!calm()) { sp.classList.remove("bump"); void sp.offsetWidth; sp.classList.add("bump"); }
      });
      rate.addEventListener("change", paintRate);
      if (rateField) new MutationObserver(paintRate).observe(rateField, { attributes:true, attributeFilter:["hidden"] });
      paintRate();
      bar.appendChild(sp);
    }

    const sel = $("#sleepSel");
    if (sel) {
      const sl = pill("sk-sleep", SK_IC.moon, "المؤقت");
      /* row 88: the spoken name starts with the visible word, so voice control and screen readers agree */
      sl.setAttribute("aria-label", "المؤقت، مؤقت النوم");
      sl.setAttribute("aria-expanded", "false");
      const paintSleep = () => {
        const left = leftText();
        sl.classList.toggle("on", !!left);
        sl.querySelector(".sk-pill-t").textContent = left || "المؤقت";
        sl.setAttribute("aria-label", left ? left + "، مؤقت النوم" : "المؤقت، مؤقت النوم");
      };
      sl.addEventListener("click", () => {
        const open = !sheet.classList.contains("sk-sleep-open");
        if (open && sheet.classList.contains("sk-more-open") && typeof setMore === "function") setMore(false);
        sheet.classList.toggle("sk-sleep-open", open);
        sl.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("sakina:sleepchange", () => setTimeout(paintSleep, 0));
      setInterval(() => { if (!document.hidden && !sheet.hidden) paintSleep(); }, 1000);
      paintSleep();
      /* row 88: first in the keyboard order too, as it is first on screen */
      bar.insertBefore(sl, bar.firstChild);
      /* choosing a duration closes the panel again */
      sheet.addEventListener("click", e => {
        if (e.target.closest(".sleep-quick [data-sleep]")) setTimeout(() => { sheet.classList.remove("sk-sleep-open"); sl.setAttribute("aria-expanded", "false"); paintSleep(); }, 220);
      });
    }

    /* findings 56 and 57: three tools in use order (timer, repeat, speed) and «المزيد» for the rest (surah text, memorise,
       save offline, display), so photo, names, progress, controls and the timer fit one screen */
    const more = pill("sk-more", SK_IC.more, "المزيد");
    more.setAttribute("aria-expanded", "false");
    /* row 81 (Dec 28, review on a 390x669 phone): «المزيد» opened a second row under the tools, off the bottom of a short
       screen. Its tools now open in their own small sheet over the bottom of the player; photo and controls stay put. */
    const morePanel = document.createElement("div");
    morePanel.className = "sk-panel sk-more-panel"; morePanel.id = "skMorePanel"; morePanel.setAttribute("role", "group"); morePanel.setAttribute("aria-label", "المزيد");
    morePanel.innerHTML = '<div class="sk-panel-h"><b>المزيد</b><button type="button" class="sk-panel-x" aria-label="إغلاق">' + SK_IC.close + '</button></div><div class="sk-panel-b"></div>';
    more.setAttribute("aria-controls", morePanel.id);
    const setMore = open => {
      const box = morePanel.querySelector(".sk-panel-b");
      if (open) [...bar.querySelectorAll(SECOND)].forEach(e => box.appendChild(e));
      else [...box.children].forEach(e => bar.insertBefore(e, more));
      sheet.classList.toggle("sk-more-open", open); more.setAttribute("aria-expanded", String(open));
      more.querySelector(".sk-pill-t").textContent = "المزيد";
      if (open) { sheet.classList.remove("sk-sleep-open"); const sl = bar.querySelector(".sk-sleep"); if (sl) sl.setAttribute("aria-expanded", "false"); }
    };
    more.addEventListener("click", () => setMore(!sheet.classList.contains("sk-more-open")));
    morePanel.querySelector(".sk-panel-x").addEventListener("click", () => { setMore(false); more.focus(); });
    /* a tool chosen from the small sheet closes it */
    morePanel.addEventListener("click", e => { if (e.target.closest(".sk-panel-b button")) setTimeout(() => setMore(false), 200); });
    const brk = document.createElement("i"); brk.className = "sk-brk"; brk.setAttribute("aria-hidden", "true");
    bar.appendChild(more); bar.appendChild(brk);
    const SECOND = "#shTextBtn,.sh-memo,.sh-off,#shStageBtn";
    const syncMore = () => {
      const n = [...bar.querySelectorAll(SECOND), ...morePanel.querySelectorAll(SECOND)].filter(e => !e.hidden).length;
      if (more.hidden !== !n) more.hidden = !n;
      if (!n && sheet.classList.contains("sk-more-open")) setMore(false);
    };
    new MutationObserver(syncMore).observe(bar, { childList:true, subtree:true, attributes:true, attributeFilter:["hidden"] });
    new MutationObserver(syncMore).observe(morePanel, { childList:true, subtree:true, attributes:true, attributeFilter:["hidden"] });
    syncMore();
    sheet.appendChild(morePanel);

    ctrl.insertAdjacentElement("afterend", bar);
    const quick = sheet.querySelector(".sleep-quick");
    if (quick) {
      bar.insertAdjacentElement("afterend", quick);
      if (!quick.id) quick.id = "skSleepPanel";
      /* row 81: the timer opens in the same kind of small sheet as «المزيد», over the bottom of the player */
      quick.classList.add("sk-panel");
      if (!quick.querySelector(".sk-panel-h")) {
        quick.insertAdjacentHTML("afterbegin", '<div class="sk-panel-h"><b>مؤقت النوم</b><button type="button" class="sk-panel-x" aria-label="إغلاق">' + SK_IC.close + '</button></div>');
        quick.querySelector(".sk-panel-x").addEventListener("click", e => { e.stopPropagation(); sheet.classList.remove("sk-sleep-open"); const s2 = bar.querySelector(".sk-sleep"); if (s2) { s2.setAttribute("aria-expanded", "false"); s2.focus(); } });
      }
      sheet.addEventListener("click", e => {
        if (!sheet.classList.contains("sk-sleep-open") && !sheet.classList.contains("sk-more-open")) return;
        if (e.target.closest(".sk-panel, .sk-sleep, .sk-more")) return;
        if (sheet.classList.contains("sk-more-open")) setMore(false);
        if (sheet.classList.contains("sk-sleep-open")) { sheet.classList.remove("sk-sleep-open"); const s2 = bar.querySelector(".sk-sleep"); if (s2) s2.setAttribute("aria-expanded", "false"); }
      });
      const sl = bar.querySelector(".sk-sleep");
      if (sl) {
        sl.setAttribute("aria-controls", quick.id);
        /* Escape closes the sleep choices first, before it closes the whole player */
        sheet.addEventListener("keydown", e => {
          if (e.key === "Escape" && sheet.classList.contains("sk-sleep-open")) {
            e.stopPropagation(); e.preventDefault();
            sheet.classList.remove("sk-sleep-open"); sl.setAttribute("aria-expanded", "false"); sl.focus();
          }
        }, true);
      }
    }

    /* Seek bar: a filled gold track drawn from --p, kept in step with the audio */
    const seek = $("#seekBar"), audio = $("#audio");
    if (seek) {
      const fill = () => seek.style.setProperty("--p", (Math.max(0, Math.min(1000, +seek.value || 0)) / 10) + "%");
      seek.addEventListener("input", fill);
      /* Row 84: while the bar is dragged, the time it will jump to shows over the thumb */
      const wrap = seek.closest(".seek-wrap"), cur = $("#tCur");
      if (wrap && cur) {
        const tip = document.createElement("span"); tip.className = "sk-seektip"; tip.setAttribute("aria-hidden", "true"); wrap.appendChild(tip);
        const show = () => { const f = Math.max(0, Math.min(1, (+seek.value || 0) / 1000)), rtl = getComputedStyle(seek).direction === "rtl";
          tip.textContent = cur.textContent; tip.style.left = ((rtl ? 1 - f : f) * 100) + "%"; wrap.classList.add("is-drag"); };
        const hide = () => wrap.classList.remove("is-drag");
        seek.addEventListener("input", () => requestAnimationFrame(show));
        ["change", "pointerup", "pointercancel", "touchend", "blur"].forEach(ev => seek.addEventListener(ev, () => setTimeout(hide, 250)));
      }
      if (audio) ["timeupdate", "loadedmetadata", "emptied", "seeked"].forEach(ev => audio.addEventListener(ev, () => requestAnimationFrame(fill)));
      fill();
    }
  }

  let sleepUntil = 0, sleepTotal = 0, sleepAtEnd = false, ringTimer = 0;

  function setupSleepExtras() {
    const sel = $("#sleepSel"), row = $("#sheet .sheet-row"), play = $("#shPlay");
    if (!sel || !row || !play) return;
    /* finding 61: whole words, a way to turn the timer off, and the sleep screen on its own line under the times */
    const opts = [["15","١٥ دقيقة"],["30","٣٠ دقيقة"],["45","٤٥ دقيقة"],["60","ساعة"],["-1","آخر السورة"],["0","من غير مؤقت"]];
    const box = document.createElement("div");
    box.className = "sleep-quick"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "مؤقت النوم السريع");
    box.innerHTML = opts.map(([v, l]) => `<button type="button" class="chip" data-sleep="${v}" aria-pressed="false">${l}</button>`).join("")
      + '<button type="button" class="sleep-screen-btn" data-sleep-screen>' + SK_IC.moon + '<span>شاشة النوم</span></button>';
    row.parentNode.insertBefore(box, row);
    /* what the timer applies to, and an end option named for what is playing (audit 216, specialist review) */
    const forEl = document.createElement("p"); forEl.className = "sleep-for"; forEl.setAttribute("aria-live", "polite");
    box.parentNode.insertBefore(forEl, box);
    const endBtn = box.querySelector('[data-sleep="-1"]');
    const labelSleep = () => {
      const sh = $("#sheet"), kind = sh && sh.dataset.kind, t = (($("#shTitle") || {}).textContent || "").trim();
      /* Dec 27: the line shows only while a timer is set, with what it does (time left, or the end of the recording) */
      const on = t && t !== "لم يبدأ التشغيل" && (sleepUntil || sleepAtEnd);
      forEl.textContent = on ? "مؤقت النوم: " + (sleepAtEnd ? "يوقف التشغيل في آخر " + t : "يوقف التشغيل بعد " + leftText()) : "";
      if (!endBtn) return;
      endBtn.hidden = kind === "live";
      endBtn.textContent = /^آية|آية اليوم/.test(t) ? "آخر الآية" : /^سورة/.test(t) ? "آخر السورة" : /أذكار|ذكر|رقية/.test(t) ? "آخر التسجيل" : "آخر المقطع";
    };
    const tt = $("#shTitle"); if (tt) new MutationObserver(labelSleep).observe(tt, { childList: true, characterData: true, subtree: true });
    const shk = $("#sheet"); if (shk) new MutationObserver(labelSleep).observe(shk, { attributes: true, attributeFilter: ["data-kind"] });
    labelSleep();
    box.querySelectorAll("[data-sleep]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sleep === (sel.value || "0"))));
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-sleep-screen")) { openSleepScreen(); return; }
      const v = b.dataset.sleep === "0" || b.getAttribute("aria-pressed") === "true" ? "0" : b.dataset.sleep;
      sel.value = v; sel.dispatchEvent(new Event("change", { bubbles:true }));
    });
    /* The ring is drawn by CSS on the button itself: app-core rewrites the button's icon on every play/pause. */
    document.addEventListener("sakina:sleepchange", e => {
      const d = (e && e.detail) || {};
      sleepUntil = d.until || 0; sleepAtEnd = !!d.atEnd;
      sleepTotal = sleepUntil ? Math.max(1, sleepUntil - Date.now()) : 0;
      document.querySelectorAll(".sleep-quick [data-sleep]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sleep === sel.value)));
      drawRing(); labelSleep();
      ssPaint();
    });
    clearInterval(ringTimer);
    ringTimer = setInterval(() => { if (!document.hidden) { drawRing(); if (sleepUntil) labelSleep(); } }, 1000);
  }

  function leftText() {
    if (sleepAtEnd) return "حتى آخر السورة";
    if (!sleepUntil) return "";
    const s = Math.max(0, Math.round((sleepUntil - Date.now()) / 1000));
    return AR(Math.floor(s / 60)) + ":" + AR(String(s % 60).padStart(2, "0"));
  }

  function drawRing() {
    const btn = $("#shPlay");
    if (btn) {
      btn.classList.toggle("sleeping", !!sleepUntil);
      if (sleepUntil) btn.style.setProperty("--sleep-p", (Math.max(0, sleepUntil - Date.now()) / sleepTotal).toFixed(4));
    }
    ssPaint();
  }

  /* Dec 27 (row 62 with review finding 62, his ask «قران اثناء النوم كتصميم وشكل البلاير»): the sleep screen is a night
     view of the home scene (stars, the moon, the hills and the mosque) with the time left, the timer chosen on the screen
     itself, a quiet play and stop, and a way back. After a few seconds without a touch it dims to the sky; a touch only
     wakes it. It opens from the timer in the player, from the sleep page's buttons and from the night button at home. With
     nothing playing, play starts the in-app bedtime wird (Al-Mulk, the last two verses of Al-Baqarah, then the three Quls). */
  let ssDimT = 0, ssPending = null, ssSwallow = 0;
  const SS_TIMES = [["15","١٥ دقيقة"],["30","٣٠ دقيقة"],["45","٤٥ دقيقة"],["60","ساعة"],["-1","آخر السورة"],["0","من غير مؤقت"]];
  const SS_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.9.9 0 0 0 1.37.77l10.2-6.4a.9.9 0 0 0 0-1.54L9.37 4.83A.9.9 0 0 0 8 5.6z" fill="currentColor"/></svg>';
  const SS_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor"/></svg>';
  /* opened from the night button, the screen offers the bedtime wird even when another surah is waiting in the player */
  const ssHasItem = () => { const ss = $("#sleepScreen"), t = (($("#shTitle") || {}).textContent || "").trim();
    if (ss && ss.dataset.wird === "1" && !ssPlaying()) return false; return !!t && t !== "لم يبدأ التشغيل"; };
  const ssPlaying = () => { const a = $("#audio"), sh = $("#sheet"); return !!(sh && sh.classList.contains("playing")) || !!(a && !a.paused); };
  function ssPaint() {
    const ss = $("#sleepScreen"); if (!ss || ss.hidden) return;
    const has = ssHasItem(), on = ssPlaying();
    ss.querySelector(".ss-title").textContent = has ? $("#shTitle").textContent.trim() : "ورد ما قبل النوم";
    ss.querySelector(".ss-sub").textContent = has ? (($("#shSub") || {}).textContent || "").trim() : "سورة الملك، ثم آخر آيتين من سورة البقرة، ثم الإخلاص والفلق والناس";
    const left = leftText(), pend = ssPending;
    const lf = ss.querySelector(".ss-left");
    lf.textContent = left || (pend && pend !== "0" ? (SS_TIMES.find(x => x[0] === pend) || [, ""])[1] : "من غير مؤقت");
    lf.classList.toggle("ss-none", !left && !(pend && pend !== "0"));
    ss.querySelector(".ss-note").textContent = left ? "ويتوقف التشغيل بعدها" : pend && pend !== "0" ? "يبدأ المؤقت مع التشغيل" : "اختر مدة يتوقف بعدها التشغيل";
    const sel = $("#sleepSel"), cur = pend != null && !on ? pend : (sel ? sel.value : "0");
    ss.querySelectorAll("[data-ss]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ss === cur)));
    const end = ss.querySelector('[data-ss="-1"]'), t = ss.querySelector(".ss-title").textContent;
    /* with nothing playing, «من غير مؤقت» already plays the wird to its end, so «آخر السورة» waits for an item */
    if (end) { end.textContent = /آية/.test(t) ? "آخر الآية" : /^سورة/.test(t) ? "آخر السورة" : "آخر التسجيل"; end.hidden = !has || $("#sheet").dataset.kind === "live"; }
    const pb = ss.querySelector(".ss-play");
    if (pb.dataset.on !== String(on)) { pb.dataset.on = String(on); pb.innerHTML = on ? SS_PAUSE : SS_PLAY; }
    pb.setAttribute("aria-label", on ? "إيقاف التلاوة" : has ? "تشغيل" : "ابدأ ورد النوم");
  }
  function ssWake() {
    const ss = $("#sleepScreen"); if (!ss) return;
    ss.classList.remove("ss-dim"); clearTimeout(ssDimT);
    ssDimT = setTimeout(() => { if (!ss.hidden) ss.classList.add("ss-dim"); }, 8000);
  }
  function openSleepScreen(opts) {
    opts = opts || {};
    let ss = $("#sleepScreen");
    if (!ss) {
      ss = document.createElement("div");
      ss.id = "sleepScreen"; ss.className = "sleep-screen ss2"; ss.hidden = true;
      ss.setAttribute("role", "dialog"); ss.setAttribute("aria-modal", "true"); ss.setAttribute("aria-label", "شاشة النوم");
      ss.innerHTML = '<svg class="ss-scene" viewBox="0 0 400 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"></svg>'
        + '<div class="ss-ui"><button type="button" class="ss-back" aria-label="رجوع">' + SK_IC.close + '</button>'
        + '<div class="ss-mid"><p class="ss-title"></p><p class="ss-sub"></p><p class="ss-left" aria-live="polite"></p><p class="ss-note"></p></div>'
        + '<div class="ss-times" role="group" aria-label="مؤقت النوم">' + SS_TIMES.map(([v, l]) => '<button type="button" class="ss-t" data-ss="' + v + '" aria-pressed="false">' + l + '</button>').join("") + '</div>'
        + '<button type="button" class="ss-play"></button><p class="ss-hint">تخفت الشاشة وحدها، والمس أي مكان لإظهار الأزرار</p></div>';
      document.body.appendChild(ss);
      ss.querySelector(".ss-scene").innerHTML = sceneSVG(400, 760, { c: SKY.night.slice(0, 7), st: 1 }, "ss-near", { id: "ss", sun: [76, 150], R: 20, sleepers: true });
      /* a touch on the dimmed screen only wakes it */
      ss.addEventListener("pointerdown", () => { if (ss.classList.contains("ss-dim")) ssSwallow = Date.now(); ssWake(); }, true);
      ss.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); closeSleepScreen(); return; } ssWake(); }, true);
      ss.addEventListener("click", e => {
        if (Date.now() - ssSwallow < 600) { e.preventDefault(); e.stopPropagation(); return; }
        if (e.target.closest(".ss-back")) { closeSleepScreen(); return; }
        const t = e.target.closest("[data-ss]");
        if (t) {
          const v = t.dataset.ss, sel = $("#sleepSel");
          if (ssPlaying() && sel) { ssPending = null; sel.value = v; sel.dispatchEvent(new Event("change", { bubbles:true })); }
          else ssPending = v;
          ssPaint(); return;
        }
        if (e.target.closest(".ss-play")) {
          const on = ssPlaying();
          if (on) { const p = $("#shPlay"); if (p) p.click(); }
          else if (ssHasItem()) { const p = $("#shPlay"); if (p) p.click(); }
          else { delete ss.dataset.wird; const st = $("#sleepTimer"); if (st) st.value = "0"; const w = $("#sleepPlay"); if (w) w.click(); }
          if (!on && ssPending != null) {
            const v = ssPending; ssPending = null;
            const apply = () => { const sel = $("#sleepSel"); if (sel) { sel.value = v; sel.dispatchEvent(new Event("change", { bubbles:true })); } ssPaint(); };
            const a = $("#audio"); if (a && !a.paused) apply(); else if (a) a.addEventListener("playing", apply, { once:true });
          }
          setTimeout(ssPaint, 60);
        }
      });
      const a = $("#audio"); if (a) ["play", "playing", "pause", "ended"].forEach(ev => a.addEventListener(ev, ssPaint));
      const tt = $("#shTitle"); if (tt) new MutationObserver(ssPaint).observe(tt, { childList:true, characterData:true, subtree:true });
    }
    if (opts.timer != null && !ssPlaying()) ssPending = String(opts.timer);
    if (opts.wird && !ssPlaying()) ss.dataset.wird = "1"; else delete ss.dataset.wird;
    ss.hidden = false; document.documentElement.classList.add("ss-open");
    ssPaint(); ssWake();
    /* focus for keyboards and screen readers, without a bright ring in a dark room */
    try { ss.querySelector(".ss-play").focus({ preventScroll:true, focusVisible:false }); } catch (_) {}
  }
  function closeSleepScreen() {
    const ss = $("#sleepScreen");
    if (!ss || ss.hidden) return;
    ss.hidden = true; clearTimeout(ssDimT); ss.classList.remove("ss-dim");
    document.documentElement.classList.remove("ss-open");
    const p = $("#shPlay"), sh = $("#sheet");
    if (p && sh && !sh.hidden) try { p.focus({ preventScroll:true }); } catch (_) {}
  }
  window.sakinaSleepScreen = openSleepScreen;
  /* the night button at home («قرآن قبل النوم») opens the sleep screen here instead of leaving the page */
  document.addEventListener("click", e => {
    const l = e.target.closest && e.target.closest('#hubScene a[href="/quran-before-sleep/"]');
    if (!l || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); openSleepScreen({ wird: true });
  });

  /* Dec 27 (design review finding 26): the adhkar progress card shrinks to a thin line with «٣ من ١٦» once it sticks
     under the header, so header, card and tab bar no longer take a third of the screen */
  function setupStickyProgress() {
    const row = document.querySelector("#v-adhkar .progress-row"); if (!row || !("IntersectionObserver" in window)) return;
    const sen = document.createElement("i"); sen.className = "stick-sen"; sen.setAttribute("aria-hidden", "true"); row.before(sen);
    const hh = () => ((document.querySelector("header.top") || {}).offsetHeight || 64) + 4;
    new IntersectionObserver(es => es.forEach(en => row.classList.toggle("is-stuck", !en.isIntersecting && en.boundingClientRect.top < hh())), { rootMargin: "-" + hh() + "px 0px 0px 0px" }).observe(sen);
  }

  /* Dec 27 (design review finding 15): a scrolling row fades an edge only where there is more to see, so the first
     chip («الكل», "Alafasy") never looks switched off at rest */
  (function () {
    const SEL = ".chips,.rec-rail-cards,.calm-rail,.rec-rail,#recFilters";
    const fade = el => {
      const sw = el.scrollWidth, cw = el.clientWidth, pos = Math.abs(el.scrollLeft);
      const more = sw > cw + 2, s = more && pos > 2, e = more && pos < sw - cw - 2;
      if (el.classList.contains("fx-s") !== s) el.classList.toggle("fx-s", s);
      if (el.classList.contains("fx-e") !== e) el.classList.toggle("fx-e", e);
    };
    const all = () => document.querySelectorAll(SEL).forEach(fade);
    document.addEventListener("scroll", ev => { const t = ev.target; if (t && t.matches && t.matches(SEL)) fade(t); }, true);
    addEventListener("resize", all, { passive: true });
    [0, 600, 1800, 4000].forEach(ms => setTimeout(all, ms));
    if ("MutationObserver" in window) { let q = 0; new MutationObserver(() => { if (q) return; q = setTimeout(() => { q = 0; all(); }, 250); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "data-active-view"] }); }
  })();

  /* Dec 27 (design review finding 16): the reciter search and filters stop following the page when the reciters end,
     so they never sit on top of «إذاعات متواصلة» and its own filter */
  function setupRecToolsEnd() {
    const qp = $("#qPick"), lt = qp && qp.querySelector(".list-tools"), end = $("#radioListHeading");
    if (!lt || !end || !("IntersectionObserver" in window)) return;
    const sen = document.createElement("i"); sen.className = "stick-sen"; sen.setAttribute("aria-hidden", "true"); end.before(sen);
    const top = () => ((document.querySelector("header.top") || {}).offsetHeight || 64) + lt.offsetHeight + 8;
    new IntersectionObserver(es => es.forEach(en => lt.classList.toggle("lt-gone", !en.isIntersecting && en.boundingClientRect.top < top())), { rootMargin: "-" + top() + "px 0px 0px 0px" }).observe(sen);
  }

  function setupTouchFeedback() {
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("#heroBtn,#shPlay,#capBtn,.station-play,.sleep-quick .chip");
      if (!b || calm()) return;
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
      b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
      setTimeout(() => b.classList.remove("pop"), 360);
    }, { passive:true });
  }

  function setDaypart() {
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    document.documentElement.dataset.daypart = h >= 4 && h < 6.5 ? "fajr" : h < 16.5 && h >= 6.5 ? "morning" : h >= 16.5 && h < 19 ? "maghrib" : "night";
  }

  function setupTextSize() {
  /* Text size (Ahmed, Dec 21): one header button cycles normal, large and
     larger for the whole page. Saved as sakina:textSize and applied in <head>
     before first paint; sizes live in ui-part2.css (html[data-text]). */
    const theme = document.getElementById("themeBtn");
    const ex = document.getElementById("textSizeBtn");
    if (!theme || (ex && ex.dataset.wired)) return;
    const en = document.documentElement.lang === "en";
    const SIZES = ["", "lg", "xl"], NAMES = en ? ["normal", "large", "larger"] : ["عادي", "كبير", "أكبر"];
    const b = ex || document.createElement("button");
    b.dataset.wired = "1";
    b.type = "button"; b.className = "icon-btn ts-btn"; b.id = "textSizeBtn";
    if (!ex) b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3.5 6.5h10M8.5 6.5v12M14 11.5h7M17.5 11.5v7"/></svg>';
    const paint = () => {
      const i = Math.max(0, SIZES.indexOf(document.documentElement.dataset.text || ""));
      b.setAttribute("aria-label", (en ? "Text size: " : "حجم النص: ") + NAMES[i] + (en ? ". Tap to change" : ". اضغط للتغيير"));
      b.title = b.getAttribute("aria-label");
      b.dataset.size = SIZES[i];
    };
    b.addEventListener("click", () => {
      const r = document.documentElement, i = (Math.max(0, SIZES.indexOf(r.dataset.text || "")) + 1) % SIZES.length;
      if (SIZES[i]) r.dataset.text = SIZES[i]; else delete r.dataset.text;
      try { localStorage.setItem("sakina:textSize", JSON.stringify(SIZES[i] || null)); } catch (e) {}
      paint();
    });
    if (!ex) theme.parentNode.insertBefore(b, theme);
    paint();
  }

  /* First visit only: three short tips above the bottom bar, shown once. */
  function setupFirstTips() {
    if (lsGet("sakina:tipsSeen") || !document.querySelector(".tabs-bottom")) return;
    const en = document.documentElement.lang === "en";
    /* Never cover a task the visitor has already started (searching, typing,
       navigating): wait for a genuinely idle moment, and give up quietly
       after a minute rather than interrupting later. */
    let lastTouch = Date.now(), attempts = 0;
    const touched = () => { lastTouch = Date.now(); };
    ["pointerdown", "keydown", "input", "focusin"].forEach(ev => document.addEventListener(ev, touched, true));
    const attempt = () => {
      const a = document.activeElement;
      const busy = document.hidden || document.querySelector("#sheet.show, .dz.in, .sakina-pwa-sheet, #sakinaUpdatePrompt")
        || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
      if (lsGet("sakina:tipsSeen")) return;
      if ((busy || Date.now() - lastTouch < 8000) && ++attempts < 15) { setTimeout(attempt, 4000); return; }
      if (busy) return;
      ["pointerdown", "keydown", "input", "focusin"].forEach(ev => document.removeEventListener(ev, touched, true));
      const t = document.createElement("div");
      t.className = "first-tips"; t.setAttribute("role", "dialog"); t.setAttribute("aria-label", en ? "Quick tips" : "نصايح سريعة");
      const items = en
        ? ["Press play for live Quran radio, any time.", "The bottom bar has the Quran, ruqyah, adhkar and prayer times.", "The text-size button at the top makes everything bigger."]
        : ["اضغط تشغيل وتسمع إذاعة القرآن في أي وقت.", "الشريط اللي تحت فيه القرآن والرقية والأذكار ومواقيت الصلاة.", "زر حجم النص فوق بيكبّر الكلام كله."];
      t.innerHTML = `<button type="button" class="ft-close" aria-label="${en ? "Close tips" : "إغلاق النصايح"}">✕</button><b>${en ? "Welcome to Sakina" : "أهلًا بيك في سكينة"}</b><ul>${items.map(x => `<li>${x}</li>`).join("")}</ul><button type="button">${en ? "Got it" : "تمام"}</button>`;
      /* Seen is recorded on close, not on show, and navigating with the dock
         dismisses it — it used to sit over the adhkar counter/search results
         with no way out except the one button. */
      const close = () => { lsSet("sakina:tipsSeen", String(Date.now())); t.classList.remove("in"); setTimeout(() => t.remove(), 260); document.removeEventListener("playing", close, true); document.removeEventListener("click", navClose, true); document.removeEventListener("focusin", navClose, true); document.removeEventListener("input", navClose, true); };
      const navClose = e => { if (!t.contains(e.target) && (e.type !== "click" || e.target.closest(".tabs-bottom,.dock,header.top a,#hubSearch"))) close(); };
      t.querySelectorAll("button").forEach(b => b.addEventListener("click", close));
      document.addEventListener("playing", close, true);
      document.addEventListener("click", navClose, true);
      document.addEventListener("focusin", navClose, true);
      document.addEventListener("input", navClose, true);
      document.body.appendChild(t);
      requestAnimationFrame(() => t.classList.add("in"));
    };
    setTimeout(attempt, 8500);
  }

  function init() {
    modernizeDiscoverIcons();
    setupTextSize();
    setupFirstTips();
    syncFriday();
    installCard();
    if (!lsGet("sakina:firstPlay")) {
      const first = () => { document.removeEventListener("playing", first, true); lsSet("sakina:firstPlay", String(Date.now())); installCard(); };
      document.addEventListener("playing", first, true);
    }
    setupSleepCountdown();
    makePlayerFriendlier();
    setupLockscreenArtwork();
    setupLivingRadio();
    setupSheetArt();
    setupSleepExtras();
    setupStickyProgress();
    setupRecToolsEnd();
    setupPlayerLayout();
    setupTouchFeedback();
    setDaypart();
    setInterval(() => { if (!document.hidden) setDaypart(); }, 300000);
    setInterval(() => { if (!document.hidden) syncFriday(); }, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) syncFriday(); });
    setTimeout(installCard, 900);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once:true });
  else init();
})();