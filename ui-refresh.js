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

  /* Reciter photo cover: the photo sits in Sakina's arch (the mihrab of the logo) over the
     night-green background, with the surah and reciter under it, so a lock screen or a
     notification shows who is reciting and not only the app icon. */
  function createPhotoArtwork(title, artist, img) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.direction = "rtl";
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, "#15362e"); bg.addColorStop(1, "#06120f");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);
    const glow = ctx.createRadialGradient(256, 150, 30, 256, 150, 260);
    glow.addColorStop(0, "rgba(224,180,94,.26)"); glow.addColorStop(1, "rgba(224,180,94,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 512, 512);

    const x = 151, y = 34, w = 210, h = 268;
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
    archPath(ctx, x - 10, y - 10, w + 20, h + 20, 28);
    ctx.strokeStyle = "rgba(224,180,94,.28)"; ctx.lineWidth = 1.5; ctx.stroke();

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

    const bg = ctx.createLinearGradient(0, 0, 512, 512);
    bg.addColorStop(0, "#15362e");
    bg.addColorStop(.55, "#0b211c");
    bg.addColorStop(1, "#06120f");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);

    const glow = ctx.createRadialGradient(370, 80, 20, 370, 80, 330);
    glow.addColorStop(0, "rgba(224,180,94,.22)");
    glow.addColorStop(1, "rgba(224,180,94,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 512, 512);

    ctx.save();
    ctx.globalAlpha = .08;
    ctx.strokeStyle = "#e0b45e";
    ctx.lineWidth = 1;
    for (let x = -70; x < 590; x += 74) {
      for (let y = -70; y < 590; y += 74) {
        ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x, y - 20); ctx.lineTo(x + 20, y); ctx.lineTo(x, y + 20); ctx.closePath(); ctx.stroke();
      }
    }
    ctx.restore();

    roundedRect(ctx, 26, 26, 460, 460, 36);
    ctx.strokeStyle = "rgba(224,180,94,.28)"; ctx.lineWidth = 2; ctx.stroke();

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
    const key = title + "|" + artist + "|" + eyebrow + "|" + photo;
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
      const svg = b.querySelector("svg"), full = b.textContent.trim(), label = id === "#shTextBtn" ? "النص" : "العرض";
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
        sp.querySelector(".sk-pill-t").textContent = o ? o.textContent.trim() : "١×";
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
      sl.setAttribute("aria-label", "مؤقت النوم");
      sl.setAttribute("aria-expanded", "false");
      const paintSleep = () => {
        const left = leftText();
        sl.classList.toggle("on", !!left);
        sl.querySelector(".sk-pill-t").textContent = left || "المؤقت";
      };
      sl.addEventListener("click", () => {
        const open = !sheet.classList.contains("sk-sleep-open");
        sheet.classList.toggle("sk-sleep-open", open);
        sl.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("sakina:sleepchange", () => setTimeout(paintSleep, 0));
      setInterval(() => { if (!document.hidden && !sheet.hidden) paintSleep(); }, 1000);
      paintSleep();
      bar.appendChild(sl);
      /* choosing a duration closes the panel again */
      sheet.addEventListener("click", e => {
        if (e.target.closest(".sleep-quick [data-sleep]")) setTimeout(() => { sheet.classList.remove("sk-sleep-open"); sl.setAttribute("aria-expanded", "false"); paintSleep(); }, 220);
      });
    }

    ctrl.insertAdjacentElement("afterend", bar);
    const quick = sheet.querySelector(".sleep-quick");
    if (quick) {
      bar.insertAdjacentElement("afterend", quick);
      if (!quick.id) quick.id = "skSleepPanel";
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
      if (audio) ["timeupdate", "loadedmetadata", "emptied", "seeked"].forEach(ev => audio.addEventListener(ev, () => requestAnimationFrame(fill)));
      fill();
    }
  }

  let sleepUntil = 0, sleepTotal = 0, sleepAtEnd = false, ringTimer = 0;

  function setupSleepExtras() {
    const sel = $("#sleepSel"), row = $("#sheet .sheet-row"), play = $("#shPlay");
    if (!sel || !row || !play) return;
    const opts = [["15","١٥ د"],["30","٣٠ د"],["45","٤٥ د"],["60","ساعة"],["-1","آخر السورة"]];
    const box = document.createElement("div");
    box.className = "sleep-quick"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "مؤقت النوم السريع");
    box.innerHTML = opts.map(([v, l]) => `<button type="button" class="chip" data-sleep="${v}" aria-pressed="false">${l}</button>`).join("")
      + '<button type="button" class="chip sleep-screen-btn" data-sleep-screen>شاشة النوم</button>';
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
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-sleep-screen")) { openSleepScreen(); return; }
      const v = b.getAttribute("aria-pressed") === "true" ? "0" : b.dataset.sleep;
      sel.value = v; sel.dispatchEvent(new Event("change", { bubbles:true }));
    });
    /* The ring is drawn by CSS on the button itself: app-core rewrites the button's icon on every play/pause. */
    document.addEventListener("sakina:sleepchange", e => {
      const d = (e && e.detail) || {};
      sleepUntil = d.until || 0; sleepAtEnd = !!d.atEnd;
      sleepTotal = sleepUntil ? Math.max(1, sleepUntil - Date.now()) : 0;
      document.querySelectorAll(".sleep-quick [data-sleep]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sleep === sel.value && sel.value !== "0")));
      drawRing(); labelSleep();
      if (!sleepUntil && !sleepAtEnd) closeSleepScreen();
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
    const ss = $("#sleepScreen");
    if (ss && !ss.hidden) ss.querySelector(".ss-left").textContent = leftText() || "بدون مؤقت";
  }

  function openSleepScreen() {
    let ss = $("#sleepScreen");
    if (!ss) {
      ss = document.createElement("div");
      ss.id = "sleepScreen"; ss.className = "sleep-screen"; ss.hidden = true;
      ss.setAttribute("role", "dialog"); ss.setAttribute("aria-modal", "true"); ss.setAttribute("aria-label", "شاشة النوم");
      ss.innerHTML = '<div class="ss-stars"></div><div><div class="ss-moon"></div><p class="ss-title"></p><p class="ss-sub"></p><p class="ss-left"></p>'
        + '<div class="ss-actions"><button type="button" class="ss-stop">إيقاف التلاوة</button><button type="button" class="ss-back">رجوع</button></div>'
        + '<p class="ss-hint">اضغط في أي مكان للرجوع</p></div>';
      document.body.appendChild(ss);
      ss.addEventListener("click", e => {
        if (e.target.closest(".ss-stop")) {
          const sh = $("#sheet"); if (sh && sh.classList.contains("playing")) $("#shPlay").click();
          const sel = $("#sleepSel"); if (sel && sel.value !== "0") { sel.value = "0"; sel.dispatchEvent(new Event("change", { bubbles:true })); }
        }
        closeSleepScreen();
      });
      document.addEventListener("keydown", e => { if (e.key === "Escape") closeSleepScreen(); });
    }
    ss.querySelector(".ss-title").textContent = ($("#shTitle") && $("#shTitle").textContent) || "سكينة";
    ss.querySelector(".ss-sub").textContent = ($("#shSub") && $("#shSub").textContent) || "";
    ss.hidden = false; drawRing();
    try { ss.querySelector(".ss-back").focus({ preventScroll:true }); } catch (_) {}
  }
  function closeSleepScreen() {
    const ss = $("#sleepScreen");
    if (!ss || ss.hidden) return;
    ss.hidden = true;
    const p = $("#shPlay"), sh = $("#sheet");
    if (p && sh && !sh.hidden) try { p.focus({ preventScroll:true }); } catch (_) {}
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