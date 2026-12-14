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

  function syncFriday() {
    const friday = new Date().getDay() === 5;
    document.body.classList.toggle("sakina-friday", friday);
    const card = $(".friday-card");
    if (!card || !friday) return;
    const label = $("#fridayLabel"), title = $("#fridayTitle"), hint = $("#fridayHint");
    if (label) label.textContent = "رسالة الجمعة";
    if (title) title.textContent = "جمعة مباركة";
    if (hint) hint.textContent = "لا تنسَ قراءة سورة الكهف والصلاة على النبي ﷺ";
  }

  function installCard() {
    if (!isMobile || isStandalone()) return;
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
    if (created) card.innerHTML = '<span class="sakina-home-install-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><rect x="4" y="17" width="16" height="3" rx="1.5"/></svg></span><span class="sakina-home-install-copy"><b>خلّي سكينة على شاشتك الرئيسية</b><small>افتح القرآن والإذاعات والأذكار بسرعة كأنه تطبيق على الموبايل.</small></span><button type="button">إضافة الآن</button>';
    card.querySelector("button").addEventListener("click", () => {
      if (window.sakinaTrack) window.sakinaTrack("home_install_cta", { page_path: location.pathname });
      if (window.SakinaPWA && window.SakinaPWA.showInstallPrompt) window.SakinaPWA.showInstallPrompt();
      else {
        const btn = $("#installBtn");
        if (btn) btn.click();
        else setTimeout(() => window.SakinaPWA && window.SakinaPWA.showInstallPrompt && window.SakinaPWA.showInstallPrompt(), 500);
      }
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
    const t = (title || "").trim(), e = (eyebrow || "").trim();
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
    ctx.font = '700 30px "Aref Ruqaa", "Readex Pro", Arial, sans-serif';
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

    const artistText = String(artist || "سكينة قرآن").replace(/^اضغط للمتابعة\s*·\s*/, "").trim();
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

  function syncLockscreenArtwork() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata !== "function") return;
    const titleEl = $("#capTitle"), subEl = $("#capSub");
    if (!titleEl || !subEl) return;
    const title = (titleEl.textContent || "").trim();
    if (!title || title === "لم يبدأ التشغيل") return;
    const artist = (subEl.textContent || "سكينة قرآن").trim();
    const eyebrow = ($("#shEyebrow")?.textContent || "").trim();
    const key = title + "|" + artist + "|" + eyebrow;
    if (key === lockArtKey) return;
    lockArtKey = key;
    const art = createLockArtwork(title, artist, eyebrow);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: artist.replace(/^اضغط للمتابعة\s*·\s*/, ""),
        album: "سكينة قرآن",
        artwork: [
          { src: art, sizes: "512x512", type: "image/png" },
          { src: new URL("/icon-512.png", location.origin).href, sizes: "512x512", type: "image/png" },
          { src: new URL("/icon-192.png", location.origin).href, sizes: "192x192", type: "image/png" }
        ]
      });
    } catch (_) {}
  }

  function scheduleLockscreenArtwork() {
    clearTimeout(lockArtTimer);
    lockArtTimer = setTimeout(syncLockscreenArtwork, 70);
  }

  function setupLockscreenArtwork() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata !== "function") return;
    const title = $("#capTitle"), sub = $("#capSub"), eyebrow = $("#shEyebrow"), audio = $("#audio");
    if (!title || !sub) return;
    const observer = new MutationObserver(scheduleLockscreenArtwork);
    [title, sub, eyebrow].filter(Boolean).forEach(el => observer.observe(el, { childList:true, subtree:true, characterData:true }));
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

  function setupSheetArt() {
    const sheet = $("#sheet"), art = sheet && sheet.querySelector(".sheet-art");
    if (!art) return;
    art.classList.add("has-radio");
    art.innerHTML = '<div class="art-radio" aria-hidden="true"><i class="art-light"></i><div class="art-letter"></div><div class="art-grille"></div></div>';
    const card = art.firstChild, letter = card.querySelector(".art-letter");
    const sub = $("#shSub"), ttl = $("#shTitle"), eb = $("#shEyebrow");
    let key = "";
    const paint = () => {
      const live = /بث مباشر|إذاعة/.test((eb && eb.textContent) || "");
      const who = live ? (ttl && ttl.textContent) : ((sub && sub.textContent) || (ttl && ttl.textContent));
      const name = who || "سكينة";
      if (name === key) return;
      const first = !key; key = name;
      letter.textContent = who ? nameLetter(who) : "س";
      card.style.setProperty("--h", who ? nameHue(who) : 152);
      if (!first && !calm()) { card.classList.remove("swap"); void card.offsetWidth; card.classList.add("swap"); }
    };
    [sub, ttl].filter(Boolean).forEach(el => new MutationObserver(paint).observe(el, { childList:true, characterData:true, subtree:true }));
    paint();
    const badge = $("#liveBadge");
    if (badge && !badge.querySelector(".live-wave")) badge.insertAdjacentHTML("beforeend", '<span class="live-wave" aria-hidden="true"><i></i><i></i><i></i></span>');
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
      drawRing();
      if (!sleepUntil && !sleepAtEnd) closeSleepScreen();
    });
    clearInterval(ringTimer);
    ringTimer = setInterval(() => { if (!document.hidden) drawRing(); }, 1000);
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

  function init() {
    modernizeDiscoverIcons();
    syncFriday();
    installCard();
    setupSleepCountdown();
    makePlayerFriendlier();
    setupLockscreenArtwork();
    setupLivingRadio();
    setupSheetArt();
    setupSleepExtras();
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