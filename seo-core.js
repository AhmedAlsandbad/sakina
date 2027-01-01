/* Content pages: styled audio players (progressive enhancement over <audio controls>) + theme toggle */
"use strict";
(() => {
  // English pages (<html lang="en">, under /en/) use the same runtime with English labels and Latin digits.
  const EN = document.documentElement.lang === "en", L = (ar, en) => EN ? en : ar;
  /* iPhone Safari only shows :active press styles when the page has a touch listener. */
  document.addEventListener("touchstart", () => {}, { passive: true });
  const SITE_NAME = L("سكينة قرآن", "Sakina Quran");
  /* rows 118 and 119 (Dec 30): the lock screen shows the home scene for this hour, never the bare logo. Same nine
     pictures as the app (scripts/build_lock_art.py); a page with a reciter photo shows that photo in the arch. */
  // Restrict covers to verified portraits. A related card must never supply another voice's photo.
  const portraits = new Set("abdulaziz-al-ahmad abdulbasit-abdulsamad abdullah-al-juhani abdulmuhsin-al-qasim abdulrahman-al-sudais abu-al-ainain-shuaisha adel-al-kalbani ahmad-al-ajmi ahmad-al-hawashi ahmad-al-hudhaify ahmad-naina al-zain-mohamed-ahmed ali-al-hudhaifi badr-al-turki bandar-balila hajjaj-al-hindawi hazza-al-balushi islam-sobhi kamel-yusuf-al-bahtimi maher-al-muaiqly mahmoud-ali-al-banna mahmoud-khalil-al-husary mishary-rashid-alafasy mohamed-obada mostafa-ismail muhammad-jibreel muhammad-refaat muhammad-siddiq-al-minshawi nasser-al-qatami raad-al-kurdi ragheb-ghalwash saad-al-ghamdi salah-al-budair saleh-al-talib saud-al-shuraim sherzad-taher yasser-al-dosari".split(" "));
  const recPath = path => (path.match(/^\/(?:en\/)?reciters\/([a-z0-9-]+)\//) || [])[1] || "";
  const profile = recPath(location.pathname);
  window.sakinaLockArt = withPhoto => {
    let a = 400, b = 1070;
    try { const w = JSON.parse(localStorage.getItem("sakina:dayWindow")); if (w && w.a > 0 && w.b > w.a) { a = w.a; b = w.b; } } catch (e) {}
    const d = new Date(), n = d.getHours() * 60 + d.getMinutes(), F = a - 80, I = b + 80;
    const keys = [[F - 15, "night"], [F + 20, "fajr"], [a, "rise"], [a + 75, "morn"], [(a + b) / 2, "noon"], [b - 150, "asr"], [b - 25, "gold"], [b, "magh"], [b + (I - b) / 2, "dusk"], [I, "night"], [F - 15 + 1440, "night"]];
    let ph = "night", best = 1e9; keys.forEach(k => { const dd = Math.abs(n - k[0]); if (dd < best) { best = dd; ph = k[1]; } });
    const requested = withPhoto === true ? profile : withPhoto;
    const slug = portraits.has(requested) ? requested : "";
    const night = /night|dusk/.test(ph);
    return [{ src: location.origin + "/reciters/lock/" + (slug ? slug + "-" + (night ? "night" : "day") : "scene-" + ph) + ".jpg", sizes: "512x512", type: "image/jpeg" },
      { src: location.origin + "/icon-512.png", sizes: "512x512", type: "image/png" }];
  };
  const AR = "٠١٢٣٤٥٦٧٨٩", ard = s => EN ? String(s) : String(s).replace(/\d/g, d => AR[d]);
  // Same localStorage cache as app-core.js getJSON ("sakina:" + key -> {t, d}), so subpages and the app share it.
  const cachedJSON = (url, key, maxAgeH) => {
    try { const c = JSON.parse(localStorage.getItem("sakina:" + key)); if (c && Date.now() - c.t < maxAgeH * 3600e3) return Promise.resolve(c.d); } catch (e) {}
    return fetch(url).then(r => { if (!r.ok) throw Error(key); return r.json(); }).then(d => {
      try { localStorage.setItem("sakina:" + key, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
      return d;
    });
  };
  const fmt = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return ard((h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0")); };
  /* Resume where you stopped: last position per recitation file (sakina:spPos). */
  const posAll = () => { try { return JSON.parse(localStorage.getItem("sakina:spPos")) || {}; } catch (e) { return {}; } };
  const posGet = src => { const p = posAll()[src]; return p && p.t > 15 ? p.t : 0; };
  const posSet = (src, t) => {
    const all = posAll();
    if (t > 15) all[src] = { t: Math.floor(t), at: Date.now() }; else delete all[src];
    const keys = Object.keys(all).sort((x, y) => all[y].at - all[x].at); keys.slice(30).forEach(k => delete all[k]);
    try { localStorage.setItem("sakina:spPos", JSON.stringify(all)); } catch (e) {}
  };
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    load: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="30 60"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></circle></svg>'
  };
  const isLive = src => !/\.mp3(\?|$)/i.test(src);
  function mediaInfo(title, artist, slug) {
    if (!("mediaSession" in navigator)) return;
    try { navigator.mediaSession.metadata = new MediaMetadata({ title, artist: artist || SITE_NAME, album: SITE_NAME,
      artwork: window.sakinaLockArt(slug) }); } catch (_) {}
  }
  const titleFor = a => {
    const card = a.closest(".card"); if (card) { const b = card.querySelector("b") || card.querySelector("a"); if (b) return b.textContent.trim(); }
    const box = a.closest(".box"); const h = box && box.querySelector("h2, h3"); if (h) return h.textContent.trim();
    const h1 = document.querySelector("h1"); return h1 ? h1.textContent.trim() : document.title;
  };
  const SURAH_SLUGS = ["al-fatiha","al-baqarah","aal-e-imran","an-nisa","al-maidah","al-anam","al-araf","al-anfal","at-tawba","yunus","hud","yusuf","ar-rad","ibrahim","al-hijr","an-nahl","al-isra","al-kahf","maryam","taha","al-anbiya","al-hajj","al-muminun","an-nur","al-furqan","ash-shuara","an-naml","al-qasas","al-ankabut","ar-rum","luqman","as-sajdah","al-ahzab","saba","fatir","ya-sin","as-saffat","sad","az-zumar","ghafir","fussilat","ash-shura","az-zukhruf","ad-dukhan","al-jathiyah","al-ahqaf","muhammad","al-fath","al-hujurat","qaf","adh-dhariyat","at-tur","an-najm","al-qamar","ar-rahman","al-waqiah","al-hadid","al-mujadila","al-hashr","al-mumtahanah","as-saff","al-jumuah","al-munafiqun","at-taghabun","at-talaq","at-tahrim","al-mulk","al-qalam","al-haqqah","al-maarij","nuh","al-jinn","al-muzzammil","al-muddaththir","al-qiyamah","al-insan","al-mursalat","an-naba","an-naziat","abasa","at-takwir","al-infitar","al-mutaffifin","al-inshiqaq","al-buruj","at-tariq","al-ala","al-ghashiyah","al-fajr","al-balad","ash-shams","al-layl","ad-duha","ash-sharh","at-tin","al-alaq","al-qadr","al-bayyinah","az-zalzalah","al-adiyat","al-qariah","at-takathur","al-asr","al-humazah","al-fil","quraysh","al-maun","al-kawthar","al-kafirun","an-nasr","al-masad","al-ikhlas","al-falaq","an-nas"];
  let verseCardP = null;
  const loadVerseCard = () => window.sakinaVerseCard ? Promise.resolve(window.sakinaVerseCard) : verseCardP || (verseCardP = new Promise((res, rej) => {
    const t = document.createElement("script"); t.src = "/verse-card.js?v=fb911774"; t.async = true;
    t.onload = () => window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card"));
    t.onerror = () => { verseCardP = null; rej(new Error("card")); };
    document.head.appendChild(t);
  }));
  let current = null;
  /* Repeat-one-surah, shared persisted preference with the app player
     (app-core.js "sakina:repeatOne"). File playback only: live streams get
     no button. All repeat buttons on the page stay in sync. */
  const REPEAT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2.5 3.5 3.5L17 9.5"/><path d="M20.5 6H8a4 4 0 0 0-4 4v1"/><path d="m7 21.5-3.5-3.5L7 14.5"/><path d="M3.5 18H16a4 4 0 0 0 4-4v-1"/><text x="12" y="15" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">1</text></svg>';
  let repeatOne = false;
  try { repeatOne = JSON.parse(localStorage.getItem("sakina:repeatOne")) === true; } catch (e) {}
  const paintRepeatButtons = () => document.querySelectorAll(".sp-repeat").forEach(b => b.setAttribute("aria-pressed", String(repeatOne)));

  document.querySelectorAll(".seo-content audio").forEach(a => {
    let src = a.getAttribute("src") || (a.querySelector("source") || {}).src || "";
    const live = isLive(src); let title = titleFor(a);
    a.removeAttribute("controls"); a.preload = "none";
    const wrap = document.createElement("div"); wrap.className = "sp";
    wrap.innerHTML = `<button class="sp-btn" type="button" aria-label="${L("تشغيل ", "Play ")}${title}">${IC.play}</button>
      <div class="sp-body">${live ? `<div class="sp-row"><span class="sp-live">${L("بث مباشر", "Live")}</span><span class="sp-state">${L("اضغط للاستماع", "Tap to listen")}</span></div>`
        : `<div class="sp-row"><span class="t-cur">${ard("0:00")}</span><input type="range" min="0" max="1000" value="0" aria-label="${L("موضع التلاوة", "Recitation position")}"><span class="t-dur">--:--</span></div><span class="sp-state">${L("اضغط للاستماع", "Tap to listen")}</span>`}</div>`;
    a.replaceWith(wrap); wrap.appendChild(a);
    const btn = wrap.querySelector(".sp-btn"), state = wrap.querySelector(".sp-state"), bar = wrap.querySelector("input"),
      cur = wrap.querySelector(".t-cur"), dur = wrap.querySelector(".t-dur"), card = wrap.closest(".card");
    if (!live && !card) {
      const rb = document.createElement("button");
      rb.type = "button"; rb.className = "sp-repeat"; rb.innerHTML = REPEAT_ICON;
      rb.setAttribute("aria-pressed", String(repeatOne));
      rb.setAttribute("aria-label", /\/adhkar\//.test(location.pathname) ? L("تكرار الأذكار", "Repeat these adhkar") : L("تكرار السورة الحالية", "Repeat this recitation")); rb.title = rb.getAttribute("aria-label");
      rb.addEventListener("click", () => {
        repeatOne = !repeatOne;
        try { localStorage.setItem("sakina:repeatOne", JSON.stringify(repeatOne)); } catch (e) {}
        paintRepeatButtons();
        if (window.sakinaTrack) window.sakinaTrack("repeat_one_toggle", { enabled: repeatOne, page_path: location.pathname });
      });
      wrap.appendChild(rb);
    }
    const restartIfRepeat = () => {
      if (!repeatOne || live) return false;
      a.currentTime = 0; set("loading"); a.play().catch(() => retry());
      return true;
    };
    const set = st => {
      a.dataset.spTitle = title;
      btn.innerHTML = st === "playing" ? IC.pause : st === "loading" ? IC.load : IC.play;
      btn.setAttribute("aria-label", (st === "playing" ? L("إيقاف ", "Pause ") : L("تشغيل ", "Play ")) + title);
      wrap.classList.toggle("playing", st === "playing"); if (card) card.classList.toggle("on", st !== "idle");
      const resumeAt = !live && st === "idle" && !a.currentTime ? posGet(src) : 0;
      if (state && resumeAt) { state.textContent = L("كمّل من ", "Resume from ") + fmt(resumeAt); return; }
      if (state) state.textContent = st === "loading" && retries
        ? L("انقطع البث، جارٍ إعادة الاتصال (" + ard(retries) + ")… اضغط للإيقاف", "Connection lost, reconnecting (" + retries + ")… tap to stop")
        : EN ? { idle: "Tap to listen", loading: "Loading…", playing: live ? "On air now" : "Playing", error: "Couldn't play, please try again" }[st]
        : { idle: "اضغط للاستماع", loading: "جارٍ التحميل…", playing: live ? "على الهواء الآن" : "يتم التشغيل", error: "تعذّر التشغيل، حاول مرة أخرى" }[st];
    };
    /* Dec 27 (his ask: playback must not cut and stay cut): a live stream
       reconnects until the listener stops it, backoff capped at 30 s, the
       qurango mirror swapped on alternate tries; a recording gets ten
       tries and resumes at the second it dropped. A frozen-clock watchdog
       catches drops that fire no waiting/error event. */
    let want = false, retries = 0, retryT = null, stallT = null, resumePos = 0;
    const armStall = () => { clearTimeout(stallT); stallT = setTimeout(() => { if (want && (a.paused || a.readyState < 3)) retry(); }, live ? 8000 : 15000); };
    const retry = () => {
      if (!want || retryT) return;
      if (!navigator.onLine) { set("loading"); return; }
      if (!live && retries >= 10) { want = false; set("error"); return; }
      retries++;
      if (!live && a.currentTime > 0) resumePos = a.currentTime;
      if (src.includes("qurango.net") && retries % 2 === 0)
        src = src.includes("backup.qurango.net") ? src.replace("backup.qurango.net", "qurango.net") : src.replace("://qurango.net", "://backup.qurango.net");
      set("loading");
      retryT = setTimeout(() => {
        retryT = null; if (!want) return;
        a.src = live ? src + (src.includes("?") ? "&" : "?") + "t=" + Date.now() : src;
        a.load();
        if (!live && resumePos > 0) a.addEventListener("loadedmetadata", () => { if (a.duration > resumePos + 5) a.currentTime = resumePos; }, { once: true });
        armStall();
        a.play().catch(e => { if (e && e.name === "NotAllowedError") { want = false; set("idle"); } else retry(); });
      }, Math.min(30000, 900 * Math.pow(2, Math.min(retries - 1, 5))) + Math.random() * 400);
    };
    let wdTime = 0, wdAt = Date.now();
    setInterval(() => {
      if (!want || a.ended || retryT) { wdTime = a.currentTime; wdAt = Date.now(); return; }
      if (Math.abs(a.currentTime - wdTime) > 0.1) { wdTime = a.currentTime; wdAt = Date.now(); return; }
      if (!a.paused && Date.now() - wdAt > (live ? 12000 : 20000)) { wdAt = Date.now(); retry(); }
    }, 2000);
    window.addEventListener("online", () => { if (want && a.paused && !retryT) { retries = 0; retry(); } });
    window.addEventListener("offline", () => { if (want) set("loading"); });
    a.__skStop = () => { want = false; clearTimeout(retryT); retryT = null; clearTimeout(stallT); a.pause(); set("idle"); };
    btn.addEventListener("click", () => {
      if (want) { want = false; clearTimeout(retryT); retryT = null; clearTimeout(stallT); a.pause(); set("idle"); return; }
      if (current && current !== a) { if (current.__skStop) current.__skStop(); else current.pause(); }
      current = a;
      want = true; retries = 0;
      if (live) a.src = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now();
      else if (a.error || a.networkState === 3 || !a.currentTime) {
        a.src = src; a.load();
        const at = posGet(src);
        if (at) a.addEventListener("loadedmetadata", () => { if (a.duration > at + 10 && !a.currentTime) a.currentTime = at; }, { once: true });
      }
      set("loading"); a.play().catch(() => retry());
      if (window.sakinaAudioAttempt) window.sakinaAudioAttempt(a, { content_type: live ? "radio" : "reciter_surah", item_name: title });
      const link = card?.querySelector('a[href*="/reciters/"]');
      const voice = link && recPath(link.pathname);
      const crumb = document.querySelector('.crumbs [aria-current="page"]')?.textContent.trim();
      const reader = document.querySelector('.crumbs a:last-of-type')?.textContent.trim();
      if (!live && voice && document.querySelector(".surah-page"))
        mediaInfo(crumb || document.querySelector("h1")?.textContent.split(":")[0] || title, link.textContent.trim(), voice);
      else if (!live && profile && detailPage)
        mediaInfo(a.dataset.nowTitle || crumb || title, a.dataset.nowArtist || reader, profile);
      else if (!live && profile)
        mediaInfo(title.split(/ بصوت | by /i)[0], document.querySelector(".rec-all")?.dataset.reciter || crumb, profile);
      else mediaInfo(title, SITE_NAME, "");
    });

    /* On an individual reciter/surah page, use the provider's actual surah list.
       Keep the original page and reciter while advancing audio in place. */
    const match = src.match(/^(https:\/\/cdn\.mp3quran\.net\/audio\/[^/]+\/r\d+\/)(\d{3})\.mp3$/i);
    const detailPage = /^\/(en\/)?reciters\/[^/]+\/[^/]+\/$/.test(location.pathname);
    if (match && detailPage) {
      a.dataset.sequenced = "1";
      const base = match[1]; let number = +match[2], list = [], names = {}, reciterName = "", loadingList = null, listFailed = false, advancing = false;
      const seq = document.createElement("div");
      seq.className = "chips sp-sequence";
      seq.setAttribute("role", "group"); seq.setAttribute("aria-label", L("الانتقال بين السور", "Move between surahs"));
      const prev = document.createElement("button"), next = document.createElement("button"), label = document.createElement("span");
      prev.type = next.type = "button"; prev.className = next.className = "chip";
      const NEXT = L("السورة التالية", "Next surah"), SURAH = L("سورة ", "Surah "), BY = L(" بصوت ", " by ");
      prev.textContent = L("السورة السابقة", "Previous surah"); next.textContent = NEXT;
      // The mp3quran catalogues are not fetched at startup: prev/next stay enabled so a
      // click (or first play / ended, below) is what triggers prepare(). Until then the
      // label shows only the surah number already known from the audio URL.
      label.className = "dim"; label.setAttribute("aria-live", "polite"); label.textContent = SURAH + ard(number);
      seq.append(prev, next, label); wrap.after(seq);
      function update() {
        const i = list.indexOf(number);
        prev.disabled = i <= 0; next.disabled = i < 0 || i >= list.length - 1;
        label.textContent = SURAH + (names[number] || ard(number)) + (reciterName ? BY + reciterName : "");
      }
      function prepare() {
        if (loadingList) return loadingList;
        listFailed = false;
        prev.disabled = next.disabled = true; next.textContent = NEXT;
        label.textContent = L("جارٍ تجهيز قائمة السور…", "Preparing the surah list…");
        loadingList = Promise.all([
          cachedJSON("https://mp3quran.net/api/v3/reciters?language=" + L("ar", "eng"), L("c:reciters", "c:reciters:en"), 24),
          cachedJSON("https://mp3quran.net/api/v3/suwar?language=" + L("ar", "eng"), L("c:suwar", "c:suwar:en"), 240)
        ]).then(([data, surahs]) => {
          let owner, moshaf;
          for (const r of data.reciters || []) { const m = (r.moshaf || []).find(x => x.server === base); if (m) { owner = r; moshaf = m; break; } }
          if (!moshaf) throw Error("moshaf");
          list = String(moshaf.surah_list).split(",").map(Number).filter(n => n >= 1 && n <= 114);
          if (!list.includes(number)) throw Error("surah");
          (surahs.suwar || []).forEach(x => { names[x.id] = x.name; });
          reciterName = (EN && document.body.dataset.reciter) || owner.name.trim(); update(); return true;
        }).catch(() => { label.textContent = L("تعذّر تحميل قائمة السور. اضغط المحاولة مرة أخرى.", "Couldn't load the surah list. Tap try again."); next.textContent = L("إعادة المحاولة", "Try again"); next.disabled = false; loadingList = null; listFailed = true; return false; });
        return loadingList;
      }
      async function advance(delta) {
        // Guard the catalogue-fetch window: a click plus "ended" (or a double click
        // before the buttons disable) must not advance twice once prepare() resolves.
        if (advancing) return;
        advancing = true;
        try {
          if (!list.length && !(await prepare())) return;
          const i = list.indexOf(number), n = list[i + delta];
          if (!n) return;
          number = n; src = base + String(n).padStart(3, "0") + ".mp3";
          // Share must follow the surah actually playing, not the page's
          // canonical (advance swaps audio in place). Hub page always exists.
          a.dataset.sharePath = location.pathname.replace(/[^/]+\/$/, SURAH_SLUGS[n - 1] + "/"); /* keep this reciter, not the surah hub */
          title = SURAH + (names[n] || ard(n)) + (reciterName ? BY + reciterName : "");
          next.textContent = NEXT; retries = 0; want = true;
          if (current && current !== a) { if (current.__skStop) current.__skStop(); else current.pause(); } current = a;
          a.pause(); a.src = src; a.load(); update(); set("loading");
          a.dataset.nowTitle = SURAH + (names[n] || ard(n));
          a.dataset.nowArtist = reciterName || document.querySelector(".rec-all")?.dataset.reciter || "";
          mediaInfo(a.dataset.nowTitle, a.dataset.nowArtist, profile);
          a.play().catch(() => retry());
        } finally { advancing = false; }
      }
      prev.addEventListener("click", () => advance(-1));
      // After a failed load, "next" is the retry button: reload the list only, without
      // also jumping to (and playing) the next surah. Any other next click advances.
      next.addEventListener("click", () => { if (listFailed) prepare(); else advance(1); });
      a.addEventListener("ended", () => { if (!restartIfRepeat()) advance(1); });
      // First play starts the catalogue fetch in parallel with the audio, so
      // auto-advance and prev/next are ready long before the surah ends.
      a.addEventListener("play", () => { if (!list.length) prepare(); });
    }
    /* Non-detail file players have no advance handler; repeat restarts here.
       Detail players set a.dataset.sequenced below and handle ended there. */
    if (!live) a.addEventListener("ended", () => { if (!a.dataset.sequenced && repeatOne) restartIfRepeat(); });
    if (!live) {
      let lastSave = 0;
      a.addEventListener("timeupdate", () => { const now = Date.now(); if (now - lastSave > 5000 && a.currentTime > 0) { lastSave = now; posSet(src, a.currentTime); } });
      a.addEventListener("pause", () => { if (a.currentTime > 0 && !a.ended) posSet(src, a.currentTime); });
      a.addEventListener("ended", () => posSet(src, 0));
      if (posGet(src)) set("idle");
    }
    a.addEventListener("playing", () => { retries = 0; clearTimeout(stallT); set("playing"); });
    a.addEventListener("waiting", () => { if (want) { set("loading"); armStall(); } });
    a.addEventListener("stalled", () => { if (want) armStall(); });
    a.addEventListener("pause", () => { if (!want) set("idle"); });
    a.addEventListener("ended", () => { if (live && want) retry(); });
    a.addEventListener("error", () => { if (want && a.getAttribute("src")) retry(); });
    if (bar) {
      let drag = false;
      a.addEventListener("loadedmetadata", () => { dur.textContent = fmt(a.duration); });
      a.addEventListener("timeupdate", () => { if (drag) return; const d = a.duration || 0; bar.value = d ? a.currentTime / d * 1000 : 0; cur.textContent = fmt(a.currentTime); });
      bar.addEventListener("input", () => { drag = true; cur.textContent = fmt(bar.value / 1000 * (a.duration || 0)); });
      bar.addEventListener("change", () => { const d = a.duration || 0; if (d) a.currentTime = bar.value / 1000 * d; drag = false; });
    }
  });

  /* Sticky recitation player above the bottom tabs (like the app's radio bar):
     once a recitation starts, its name, play/pause and progress stay at hand
     while you scroll. Hidden while the source player itself is on screen;
     the name scrolls back to it; × pauses and hides until the next play. */
  (() => {
    const dock = document.querySelector(".seo-dock");
    if (!dock || !document.querySelector(".seo-content .sp audio")) return;
    const surahName = (document.querySelector(".surah-banner b") || {}).textContent || "";
    const mini = document.createElement("div");
    mini.className = "sp-mini"; mini.hidden = true;
    mini.setAttribute("role", "region"); mini.setAttribute("aria-label", L("مشغّل التلاوة", "Recitation player"));
    mini.innerHTML = `<button class="sp-mini-pb" type="button">${IC.play}</button>
      <button class="sp-mini-info" type="button" aria-label="${L("الرجوع لمكان المشغّل", "Back to the player")}"><b></b><small></small></button>
      <span class="sp-mini-t" aria-hidden="true"></span>
      <button class="sp-mini-x" type="button" aria-label="${L("إيقاف وإخفاء المشغّل", "Stop and hide the player")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <span class="sp-mini-prog" aria-hidden="true"><i></i></span>`;
    dock.prepend(mini);
    const pb = mini.querySelector(".sp-mini-pb"), nameEl = mini.querySelector("b"), subEl = mini.querySelector("small"),
      tEl = mini.querySelector(".sp-mini-t"), prog = mini.querySelector(".sp-mini-prog i");
    let active = null, dismissed = false, srcVisible = false;
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => { es.forEach(e => { if (active && e.target === active.closest(".sp")) { srcVisible = e.isIntersecting; paint(); } }); }, { rootMargin: "0px 0px -90px 0px" }) : null;
    function paint() {
      const show = !!active && !dismissed && !srcVisible;
      if (show === !mini.hidden) return;
      if (show) { mini.hidden = false; requestAnimationFrame(() => mini.classList.add("in")); }
      else { mini.classList.remove("in"); setTimeout(() => { if (!mini.classList.contains("in")) mini.hidden = true; }, 220); }
      document.body.classList.toggle("sp-mini-on", show);
    }
    function paintState() {
      if (!active) return;
      const playing = !active.paused;
      pb.innerHTML = playing ? IC.pause : IC.play;
      pb.setAttribute("aria-label", (playing ? L("إيقاف ", "Pause ") : L("تشغيل ", "Play ")) + (active.dataset.spTitle || ""));
      mini.classList.toggle("playing", playing);
    }
    function paintTime() {
      if (!active) return;
      const d = active.duration, live = !isFinite(d) || !d;
      prog.style.transform = "scaleX(" + (live ? 0 : Math.min(1, active.currentTime / d)) + ")";
      tEl.textContent = live ? "" : fmt(active.currentTime);
    }
    const isFile = a => !isLive(a.currentSrc || a.getAttribute("src") || "");
    document.addEventListener("play", e => {
      const a = e.target; if (!(a instanceof HTMLMediaElement) || !a.closest(".seo-content .sp")) return;
      if (active !== a) { if (io && active) io.unobserve(active.closest(".sp")); active = a; srcVisible = false; if (io) io.observe(a.closest(".sp")); }
      dismissed = false;
      const title = a.dataset.spTitle || "";
      nameEl.textContent = title;
      subEl.textContent = surahName && !title.includes(surahName) ? surahName : (isFile(a) ? SITE_NAME : L("بث مباشر", "Live"));
      paintState(); paintTime(); paint();
    }, true);
    ["pause", "playing", "waiting"].forEach(ev => document.addEventListener(ev, e => { if (e.target === active) paintState(); }, true));
    document.addEventListener("timeupdate", e => { if (e.target === active && !mini.hidden) paintTime(); }, true);
    pb.addEventListener("click", () => { if (!active) return; const b = active.closest(".sp").querySelector(".sp-btn"); if (b) b.click(); });
    mini.querySelector(".sp-mini-info").addEventListener("click", () => {
      const w = active && active.closest(".card, .sp");
      if (w) w.scrollIntoView({ behavior: (document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) ? "auto" : "smooth", block: "center" });
    });
    mini.querySelector(".sp-mini-x").addEventListener("click", () => { if (active && !active.paused) active.pause(); dismissed = true; paint(); });
  })();

  /* Text size (Ahmed, Dec 21): one header button cycles normal, large and
     larger for the whole page. Saved as sakina:textSize and applied in <head>
     before first paint; sizes live in ui-part2.css (html[data-text]). */
  (function () {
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
  })();

  if (/^\/(en\/)?prayer-times\//.test(location.pathname) && document.getElementById("status") && document.getElementById("times")) {
    const s = document.createElement("script");
    s.src = "/prayer-page.js?v=9a09036e";
    s.defer = true;
    document.head.appendChild(s);
  }

  if (/^\/ramadan\/?$/.test(location.pathname) && document.getElementById("ramadanApp")) {
    const s = document.createElement("script");
    s.src = "/ramadan.js?v=e079d766";
    s.defer = true;
    document.head.appendChild(s);
    const c = document.createElement("script");
    c.src = "/season.js?v=88a0a12b";
    c.defer = true;
    document.head.appendChild(c);
  }

  // Station cards on /radio/: one shared live-stream player, toggled per card.
  const stationBtns = document.querySelectorAll("[data-play-stream]");
  if (stationBtns.length) {
    const stream = new Audio(); stream.preload = "none";
    (window.__skAudios = window.__skAudios || []).push(stream);
    if (window.sakinaAudioWatch) window.sakinaAudioWatch(stream, { content_type: "radio" });
    const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
    const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
    let current = null, hls = null, hlsLib = null, retries = 0, retryT = null, stallT = null;
    const loadHls = () => hlsLib || (hlsLib = window.Hls ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.light.min.js"; sc.crossOrigin = "anonymous"; sc.onload = res; sc.onerror = () => { hlsLib = null; rej(); }; document.head.appendChild(sc); }));
    const reset = btn => { btn.innerHTML = PLAY; btn.setAttribute("aria-pressed", "false");
      if (btn.dataset.playLabel) btn.setAttribute("aria-label", btn.dataset.playLabel);
      btn.closest(".station-card")?.classList.remove("playing"); };
    /* A stream that fails says so under its card (it used to fall back to Play silently). */
    const note = (btn, msg) => { const card = btn.closest(".station-card") || btn.parentNode; let n = card.nextElementSibling;
      if (!n || !n.classList.contains("station-note")) { if (!msg) return; n = document.createElement("p"); n.className = "station-note"; n.setAttribute("role", "status"); card.after(n); }
      n.textContent = msg || ""; n.hidden = !msg; };
    /* Dec 27: a dropped station reconnects until the listener stops it
       (backoff to 30 s, qurango mirror swapped on alternate tries), with an
       honest note under the card instead of silently falling back to Play. */
    const fail = btn => {
      if (current !== btn || retryT) return;
      if (!navigator.onLine) { note(btn, L("انقطع الاتصال، سنعيد الاتصال بالبث عند عودته…", "Connection lost — we'll reconnect when it returns…")); return; }
      retries++;
      if (btn.dataset.playStream.includes("qurango.net") && retries % 2 === 0)
        btn.dataset.playStream = btn.dataset.playStream.includes("backup.qurango.net")
          ? btn.dataset.playStream.replace("backup.qurango.net", "qurango.net")
          : btn.dataset.playStream.replace("://qurango.net", "://backup.qurango.net");
      note(btn, L("انقطع البث، جارٍ إعادة الاتصال (" + ard(retries) + ")… اضغط للإيقاف", "Stream dropped, reconnecting (" + retries + ")… tap to stop"));
      /* Dec 30 (third audit report, P0): the reconnect calls start() itself. It used to press the card's button, which
         reads as Stop whenever the stalled stream was not paused, so a drop that the watchdog caught ended the radio */
      retryT = setTimeout(() => { retryT = null; if (current === btn) start(btn, true); }, Math.min(30000, 900 * Math.pow(2, Math.min(retries - 1, 5))) + Math.random() * 400);
    };
    stationBtns.forEach(btn => btn.addEventListener("click", () => {
      if (current === btn && (!stream.paused || retryT)) { clearTimeout(retryT); retryT = null; clearTimeout(stallT); stream.pause(); reset(btn); note(btn, ""); current = null; return; }
      start(btn, false);
    }));
    function start(btn, reconnecting) {
      if (current && current !== btn) { reset(current); note(current, ""); }
      if (!reconnecting) retries = 0;
      const m3u8 = /\.m3u8(\?|$)/.test(btn.dataset.playStream);
      if (!m3u8) stream.src = btn.dataset.playStream + (btn.dataset.playStream.includes("?") ? "&" : "?") + "t=" + Date.now();
      /* what the page hand-off and the lock screen read: the station's own address and name (an HLS stream plays from a
         blob: address under hls.js) */
      stream.__skSrc = btn.dataset.playStream;
      stream.__skTitle = (btn.closest(".station-card")?.querySelector("b,h2,h3")?.textContent || "").trim();
      current = btn;
      if (window.sakinaAudioAttempt) window.sakinaAudioAttempt(stream, { content_type: "radio", item_name: (btn.closest(".station-card")?.querySelector("b,h2,h3")?.textContent || btn.dataset.playLabel || "").trim() });
      if (!btn.dataset.playLabel) btn.dataset.playLabel = btn.getAttribute("aria-label") || "";
      btn.innerHTML = PAUSE; btn.setAttribute("aria-pressed", "true");
      if (btn.dataset.playLabel) btn.setAttribute("aria-label", btn.dataset.playLabel.replace(/^تشغيل /, "إيقاف ").replace(/^Play /, "Pause "));
      btn.closest(".station-card")?.classList.add("playing");
      if (!retries) note(btn, ""); const go = () => stream.play().catch(e => { if (e && e.name === "NotAllowedError") { reset(btn); if (current === btn) current = null; } else if (!e || e.name !== "AbortError") fail(btn); });
      /* HLS stations (Abu Dhabi, Oman): native in Safari/iOS/Android; hls.js elsewhere, loaded on first use. */
      if (/\.m3u8(\?|$)/.test(btn.dataset.playStream) && !stream.canPlayType("application/vnd.apple.mpegurl")) {
        loadHls().then(() => { if (current !== btn) return; if (hls) hls.destroy(); hls = new window.Hls(); hls.on(window.Hls.Events.ERROR, (ev, d) => { if (!d || !d.fatal || current !== btn) return;
          try { if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR) { hls.startLoad(); return; }
            if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; } } catch (e) {}
          fail(btn); }); hls.loadSource(btn.dataset.playStream); hls.attachMedia(stream); go(); }, () => fail(btn));
        return;
      }
      /* Dec 30 (third audit report, P0): Safari, iPhone and Android play HLS (Abu Dhabi, Oman) themselves, and this path
         never set the address, so the card showed playing with no sound, or the station before it kept playing */
      if (hls) { hls.destroy(); hls = null; }
      if (m3u8) stream.src = btn.dataset.playStream;
      go();
    }
    stream.addEventListener("error", () => { if (current) fail(current); });
    stream.addEventListener("ended", () => { if (current) fail(current); });
    stream.addEventListener("playing", () => { retries = 0; clearTimeout(stallT); if (current) note(current, ""); });
    const armStall = () => { clearTimeout(stallT); stallT = setTimeout(() => { if (current && (stream.paused || stream.readyState < 3)) fail(current); }, 8000); };
    stream.addEventListener("waiting", () => { if (current) armStall(); });
    stream.addEventListener("stalled", () => { if (current) armStall(); });
    let wdTime = 0, wdAt = Date.now();
    setInterval(() => {
      if (!current || retryT) { wdTime = stream.currentTime; wdAt = Date.now(); return; }
      if (Math.abs(stream.currentTime - wdTime) > 0.1) { wdTime = stream.currentTime; wdAt = Date.now(); return; }
      if (!stream.paused && Date.now() - wdAt > 12000) { wdAt = Date.now(); fail(current); }
    }, 2000);
    window.addEventListener("online", () => { if (current && stream.paused && !retryT) { retries = 0; fail(current); } });
  }

  /* Phase C share: the button row under the h1 (generator template) shares
     this page's canonical URL. On single-player pages (reciter/surah detail)
     a playback position >= 5s rides along as ?t=<seconds>, and opening such
     a link seeks the player to that point (below) without autoplaying. */
  const fileAudios = [...document.querySelectorAll(".seo-content audio")]
    .filter(a => !isLive(a.getAttribute("src") || ""));
  const shareUrl = () => {
    const canonical = document.querySelector('link[rel="canonical"]');
    const sharePath = fileAudios.length === 1 && fileAudios[0].dataset.sharePath;
    const url = new URL(sharePath || (canonical ? canonical.href : location.pathname), location.origin);
    if (fileAudios.length === 1 && fileAudios[0].currentTime >= 5) {
      url.searchParams.set("t", String(Math.floor(fileAudios[0].currentTime)));
    }
    /* Mushaf: the shared link must open the same page (canonical stays clean in <head>). */
    if (/\/(en\/)?mushaf\/$/.test(location.pathname)) {
      const pg = new URLSearchParams(location.search).get("page");
      if (pg && /^\d{1,3}$/.test(pg)) url.searchParams.set("page", pg);
    }
    if (/^#ayah-\d+$/.test(location.hash)) url.hash = location.hash;
    return url.href;
  };
  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  };
  const flashDone = (btn, label) => {
    const span = btn.querySelector("span");
    /* the small share icon beside the title has no label: a short note under it says what happened */
    if (!span) { btn.dataset.done = label; btn.classList.add("done"); setTimeout(() => btn.classList.remove("done"), 2400); return; }
    const old = span.textContent;
    span.textContent = label; btn.classList.add("done");
    setTimeout(() => { span.textContent = old; btn.classList.remove("done"); }, 2400);
  };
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

  /* Dec 27 (design review finding 25): a station page shows what is on air now from the station's own published
     schedule, the same line the app shows; with nothing on air in the list the line stays hidden */
  (function () {
    var els = document.querySelectorAll("[data-air]"); if (!els.length) return;
    var en = (document.documentElement.lang || "").indexOf("en") === 0;
    var hm = function (sec) { try { return new Date(sec * 1000).toLocaleTimeString(en ? "en-GB" : "ar-EG", { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } };
    var paint = function (all) {
      var t = Date.now() / 1000;
      els.forEach(function (el) {
        var l = all && all[el.dataset.air], now = null, next = null;
        (l || []).forEach(function (x) { if (/^(ربط|انفصال الموجات|التقاء الموجات|الموجات)/.test(x.t)) return; if (x.s <= t && t < x.e) now = x; else if (x.s > t && (!next || x.s < next.s)) next = x; });
        if (!now && !next) { el.hidden = true; return; }
        el.textContent = "";
        var b = document.createElement("b"); b.textContent = now ? (en ? "On air now: " : "على الهواء الآن: ") : (en ? "Next: " : "التالي: ");
        el.appendChild(b);
        el.appendChild(document.createTextNode(now ? now.t + (en ? ", until " : "، حتى ") + hm(now.e) : next.t + (en ? " at " : " الساعة ") + hm(next.s)));
        el.hidden = false;
      });
    };
    var load = function () { fetch("/data/schedules.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.stations) { paint(j.stations); window.__skAir = j.stations; } }).catch(function () {}); };
    load(); setInterval(function () { if (window.__skAir) paint(window.__skAir); }, 60000); setInterval(load, 30 * 60000);
  })();
  document.querySelectorAll("[data-share], [data-copy-link], [data-share-whatsapp]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const url = shareUrl();
      const title = (document.querySelector("h1") || {}).textContent?.trim() || document.title;
      const text = title + " — " + SITE_NAME;
      if (btn.hasAttribute("data-share-whatsapp")) {
        const msg = text + "\n" + url;
        window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
        if (window.sakinaTrack) window.sakinaTrack("share", { method: "whatsapp", item_name: title, page_path: location.pathname });
        return;
      }
      if (btn.hasAttribute("data-share") && navigator.share) {
        try {
          await navigator.share({ title, text, url });
          if (window.sakinaTrack) window.sakinaTrack("share", { method: "native", item_name: title, page_path: location.pathname });
          return;
        } catch (e) { if (e && e.name === "AbortError") return; }
      }
      const ok = await copyText(text + "\n" + url);
      flashDone(btn, ok ? L("تم نسخ الرابط", "Link copied") : L("تعذّر النسخ", "Couldn't copy"));
      if (ok && window.sakinaTrack) window.sakinaTrack("share", { method: "clipboard", item_name: title, page_path: location.pathname });
    });
  });
  /* ?t=<seconds> deep link: cue the single file player at that position. */
  const tParam = Number(new URLSearchParams(location.search).get("t"));
  if (fileAudios.length === 1 && isFinite(tParam) && tParam > 0 && tParam <= 86400) {
    const a = fileAudios[0];
    a.preload = "metadata";
    const applySeek = () => {
      const target = isFinite(a.duration) && a.duration > 0
        ? Math.min(tParam, Math.max(0, a.duration - 5)) : tParam;
      try { a.currentTime = target; } catch (e) {}
      const state = a.closest(".sp")?.querySelector(".sp-state");
      if (state && a.paused) state.textContent = L("يبدأ من ", "Starts at ") + fmt(target) + L(" · اضغط للاستماع", " · Tap to listen");
    };
    if (a.readyState >= 1) applySeek();
    else { a.addEventListener("loadedmetadata", applySeek, { once: true }); a.load(); }
  }

  /* Adhkar pages: count each dhikr on the page itself; progress is kept for today only. */
  /* Listening carries over when you open another page. A full page load
     stops any audio, so on the way out the playing item and its position are
     kept for a minute in sessionStorage, and the next page picks it up in a
     small bar above the tab bar: it resumes by itself where the browser
     allows it, otherwise one tap resumes from the same second. The home app
     reads and writes the same record (app-core.js). */
  (function handoff() {
    const KEY = "sakina:handoff";
    let ho = null, hoInfo = null;
    /* Dec 30 (third audit report, P0): players made with new Audio() (the station cards on /radio/) are not in the page,
       so leaving the page lost the radio; they register in window.__skAudios */
    const playing = () => [...document.querySelectorAll("audio")].concat(window.__skAudios || [], ho ? [ho] : []).find(a => !a.paused && !a.ended && (a.__skSrc || a.currentSrc || a.src));
    addEventListener("pagehide", () => {
      const a = playing(); if (!a) return;
      const src = a.__skSrc || a.currentSrc || a.src, live = a.__skSrc ? true : isLive(src);
      const info = a === ho ? hoInfo : { title: a.__skTitle || titleFor(a), sub: (document.querySelector("h1") || {}).textContent || "" };
      try { sessionStorage.setItem(KEY, JSON.stringify({ src: live ? src.replace(/([?&])t=\d+&?/, "$1").replace(/[?&]$/, "") : src, t: live ? 0 : a.currentTime, live, title: info.title, sub: (info.sub || "").trim().slice(0, 80), from: location.pathname, at: Date.now() })); } catch (e) {}
    });
    let h = null;
    try { h = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
    if (!h || !/^https:\/\//.test(h.src || "") || Date.now() - (+h.at || 0) > 90e3 || h.from === location.pathname) return;
    hoInfo = h;
    ho = new Audio(); ho.preload = "auto";
    if (window.sakinaAudioWatch) window.sakinaAudioWatch(ho, { content_type: h.live ? "radio" : "audio", item_name: h.title || "", handoff: true, from_page: h.from || "" });
    const bar = document.createElement("div");
    bar.className = "handoff"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", L("متابعة الاستماع", "Continue listening"));
    bar.innerHTML = `<button class="ho-btn" type="button">${IC.play}</button><span class="ho-copy"><small>${L("تابع الاستماع", "Continue listening")}</small><b></b></span><a class="ho-back" href="">${L("الصفحة", "Page")}</a><button class="ho-x" type="button" aria-label="${L("إغلاق", "Close")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
    const REC = L("التلاوة", "Recitation");
    bar.querySelector("b").textContent = h.title || REC;
    const back = bar.querySelector(".ho-back"); back.href = h.from || "/"; back.setAttribute("aria-label", L("العودة إلى صفحة ", "Back to the page of ") + (h.title || REC));
    const btn = bar.querySelector(".ho-btn"), small = bar.querySelector("small");
    const paint = st => { btn.innerHTML = st === "playing" ? IC.pause : st === "loading" ? IC.load : IC.play;
      btn.setAttribute("aria-label", (st === "playing" ? L("إيقاف ", "Pause ") : L("تشغيل ", "Play ")) + (h.title || REC));
      small.textContent = st === "playing" ? L("يتم التشغيل", "Playing") : st === "loading" ? L("جارٍ التحميل…", "Loading…") : (h.live || !h.t ? L("اضغط لتكمل الاستماع", "Tap to keep listening") : L("اضغط لتكمل من ", "Tap to resume from ") + fmt(h.t));
      bar.classList.toggle("playing", st === "playing"); };
    let seeked = false;
    const go = () => {
      if (!ho.src) ho.src = h.live ? h.src + (h.src.includes("?") ? "&" : "?") + "t=" + Date.now() : h.src;
      if (!h.live && !seeked && h.t > 0) { const seek = () => { if (!seeked) { seeked = true; try { ho.currentTime = h.t; } catch (e) {} } };
        if (ho.readyState >= 1) seek(); else ho.addEventListener("loadedmetadata", seek, { once: true }); }
      paint("loading");
      if (current && current !== ho) current.pause();
      current = ho;
      return ho.play();
    };
    ho.addEventListener("playing", () => paint("playing"));
    ho.addEventListener("pause", () => paint("idle"));
    ho.addEventListener("ended", () => bar.remove());
    ho.addEventListener("error", () => { small.textContent = L("تعذّر التشغيل، حاول مرة أخرى", "Couldn't play, please try again"); btn.innerHTML = IC.play; });
    btn.addEventListener("click", () => { if (!ho.paused) { ho.pause(); return; } go().catch(() => paint("idle")); });
    bar.querySelector(".ho-x").addEventListener("click", () => { ho.pause(); ho.removeAttribute("src"); bar.remove(); });
    document.addEventListener("play", e => { if (e.target !== ho && !ho.paused) ho.pause(); }, true);
    document.body.appendChild(bar);
    requestAnimationFrame(() => bar.classList.add("in"));
    paint("idle");
    if ("mediaSession" in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: h.title || SITE_NAME, artist: SITE_NAME, artwork: window.sakinaLockArt() }); } catch (e) {}
    go().catch(() => paint("idle"));
  })();

  (function adhkarCounter() {
    const boxes = [...document.querySelectorAll(".seo-content .box")].filter(b => b.querySelector(":scope > .count"));
    if (boxes.length < 1) return;
    const AR = n => ard(n);
    const toNum = t => {
      const w = String(t).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
      const m = w.match(/\d+/); if (m) return Math.max(1, +m[0]);
      return /مرتان|مرتين|twice/i.test(w) ? 2 : 1;
    };
    /* Local day, like the home adhkar (was UTC: counters reset at 04:00
       Dubai / 02:00 Cairo). Accept the old UTC key once so today's counts
       survive the switch. */
    const _d = new Date(), _pad = n => String(n).padStart(2, "0");
    const day = _d.getFullYear() + "-" + _pad(_d.getMonth() + 1) + "-" + _d.getDate();
    const utcDay = _d.toISOString().slice(0, 10);
    const key = "sakina:seoAdhkar:" + location.pathname;
    let saved = {};
    /* the old UTC-dated record counts only while the UTC date is still the
       local date: it kept yesterday's counts until 04:00 Dubai (Dec 29 audit) */
    const localIso = _d.getFullYear() + "-" + _pad(_d.getMonth() + 1) + "-" + _pad(_d.getDate());
    const isToday = v => v && (v.day === day || (v.day === utcDay && utcDay === localIso));
    try { const v = JSON.parse(localStorage.getItem(key) || "{}"); if (isToday(v)) saved = v.c || {}; } catch (e) {}
    /* morning, evening, sleep and after-prayer share one progress store with the app, in both languages
       (specialist review): the app's key for the prayer city's day; today's page counts join it once,
       taking the larger count, never the sum */
    const GROUP = { morning: "m", evening: "e", sleep: "sleep", "after-prayer": "prayer" }[(location.pathname.match(/^\/(?:en\/)?adhkar\/([a-z-]+)\/$/) || [])[1]] || "";
    const cityDay = () => { let tz = null; try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null"); } catch (e) {}
      if (tz) try { const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; }); if (p.year) return p.year + "-" + (+p.month) + "-" + (+p.day); } catch (e) {}
      const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
    const appKey = GROUP ? "sakina:adh:" + cityDay() + ":" + GROUP : "";
    if (appKey) { try { const a = JSON.parse(localStorage.getItem(appKey) || "{}") || {}; Object.keys(saved).forEach(id => { a[id] = Math.max(a[id] || 0, saved[id] || 0); }); saved = a; localStorage.setItem(appKey, JSON.stringify(saved)); localStorage.removeItem(key); } catch (e) {} }
    /* write only the dhikr that changed, on top of what is saved now, so a
       second tab's counts are never overwritten (Dec 29 audit) */
    const readNow = () => { try { if (appKey) return JSON.parse(localStorage.getItem(appKey) || "{}") || {};
      const v = JSON.parse(localStorage.getItem(key) || "{}"); return isToday(v) ? (v.c || {}) : {}; } catch (e) { return {}; } };
    const save = id => { try { const now = readNow(); if (id != null) now[id] = saved[id]; saved = Object.assign(now, id != null ? { [id]: saved[id] } : {});
      if (appKey) localStorage.setItem(appKey, JSON.stringify(saved)); else localStorage.setItem(key, JSON.stringify({ day, c: saved })); } catch (e) {} };
    /* Favourites: star any dhikr, then filter the page to favourites only.
       Stored on-device across pages (sakina:adhkarFav = ["<path>#<id>", …]). */
    let favs = [];
    try { favs = JSON.parse(localStorage.getItem("sakina:adhkarFav") || "[]"); if (!Array.isArray(favs)) favs = []; } catch (e) { favs = []; }
    /* one key for both languages (same dhikr ids), so a star removed in
       English is removed in Arabic too; old /en/ keys are folded in once */
    const favPath = location.pathname.replace(/^\/en\//, "/");
    const favKey = id => favPath + "#" + id;
    favs = favs.map(k => String(k).replace(/^\/en\//, "/")).filter((k, i, a) => a.indexOf(k) === i);
    /* the app's favourites (ids) count here too, and a star here is saved for the app as well */
    let appFavs = []; try { appFavs = GROUP ? (JSON.parse(localStorage.getItem("sakina:adhFav") || "[]") || []) : []; } catch (e) { appFavs = []; }
    if (GROUP) appFavs.forEach(id => { if (!favs.includes(favKey(id)) && document.getElementById(id)) favs.push(favKey(id)); });
    const saveFavs = () => { try { localStorage.setItem("sakina:adhkarFav", JSON.stringify(favs));
      if (GROUP) { const mine = favs.filter(k => k.startsWith(favPath + "#")).map(k => k.split("#")[1]);
        const ids = boxes.map(b => b.id); appFavs = appFavs.filter(id => !ids.includes(id)).concat(mine); localStorage.setItem("sakina:adhFav", JSON.stringify(appFavs)); } } catch (e) {} };
    let favOnly = false;
    const top = document.createElement("div");
    top.className = "adhkar-progress"; top.setAttribute("aria-live", "polite");
    top.innerHTML = '<span class="txt"></span><span class="bar"><i></i></span>' +
      '<button type="button" class="fav-filter" aria-pressed="false">' + L("المفضلة فقط", "Favourites only") + "</button>";
    boxes[0].before(top);
    /* design review finding 27 (display only, the text is unchanged): an ayah number stays on the line of its last word */
    document.querySelectorAll(".seo-content .quran").forEach(q => { if (q.children.length || !/﴿[٠-٩]+﴾/.test(q.textContent)) return;
      const parts = q.textContent.split(/(\S+ ﴿[٠-٩]+﴾)/); q.textContent = "";
      parts.forEach(t => { if (!t) return; if (/^\S+ ﴿[٠-٩]+﴾$/.test(t)) { const s = document.createElement("span"); s.className = "nw"; s.textContent = t; q.appendChild(s); } else q.appendChild(document.createTextNode(t)); }); });
    /* Dec 27 (design review finding 26): once the bar sticks under the header it shrinks to a thin line with the count */
    try { const sen = document.createElement("i"); sen.className = "stick-sen"; sen.setAttribute("aria-hidden", "true"); top.before(sen);
      const hh = () => ((document.querySelector("header.top, header") || {}).offsetHeight || 64) + 4;
      new IntersectionObserver(es => es.forEach(en => top.classList.toggle("is-stuck", !en.isIntersecting && en.boundingClientRect.top < hh())), { rootMargin: "-" + hh() + "px 0px 0px 0px" }).observe(sen);
    } catch (e) {}
    const applyFavFilter = () => {
      boxes.forEach((box, i) => {
        const id = box.id || String(i);
        box.hidden = favOnly && !favs.includes(favKey(id));
      });
    };
    top.querySelector(".fav-filter").addEventListener("click", e => {
      favOnly = !favOnly;
      e.currentTarget.setAttribute("aria-pressed", String(favOnly));
      applyFavFilter();
      if (window.sakinaTrack) window.sakinaTrack("adhkar_fav_filter", { page_path: location.pathname, on: favOnly });
    });
    const paintTop = () => {
      const done = boxes.filter(b => b.classList.contains("done")).length;
      top.querySelector(".txt").textContent = done === boxes.length ? L("أتممتها كلها، تقبّل الله", "All done. May Allah accept it") : (done ? L("أتممت ", "Done ") + AR(done) + L(" من ", " of ") + AR(boxes.length) : L("لسه ما بدأتش · ", "Not started · ") + AR(boxes.length) + L(" ذكر", " adhkar"));
      top.querySelector("i").style.width = (100 * done / boxes.length) + "%";
      /* Dec 25 (design plan): when every dhikr is done, a small gold seal «تمّت» is set on the bar, like the
         mark at the end of a manuscript section. */
      const all = done === boxes.length;
      top.classList.toggle("all-done", all);
      let seal = top.querySelector(".adh-seal");
      if (all && !seal) {
        seal = document.createElement("span");
        seal.className = "adh-seal"; seal.setAttribute("aria-hidden", "true");
        seal.innerHTML = '<svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="10" y="10" width="28" height="28"/><rect x="10" y="10" width="28" height="28" transform="rotate(45 24 24)"/></g><circle cx="24" cy="24" r="11" fill="currentColor" fill-opacity=".14"/></svg><b>' + L("تمّت", "Done") + "</b>";
        top.prepend(seal);
      } else if (!all && seal) seal.remove();
    };
    const paints = [];
    boxes.forEach((box, i) => {
      const goal = toNum(box.querySelector(":scope > .count").textContent);
      const id = box.id || String(i);
      const tap = document.createElement("div");
      tap.className = "dhikr-tap";
      tap.innerHTML = '<button type="button" class="count-btn"></button><span class="bar"><i></i></span><small></small>' +
        '<button type="button" class="fav-btn" aria-pressed="false" aria-label="' + L("أضف إلى المفضلة", "Add to favourites") + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg></button>';
      box.appendChild(tap);
      const favBtn = tap.querySelector(".fav-btn");
      const paintFav = () => {
        const on = favs.includes(favKey(id));
        favBtn.setAttribute("aria-pressed", String(on));
        favBtn.setAttribute("aria-label", on ? L("أزل من المفضلة", "Remove from favourites") : L("أضف إلى المفضلة", "Add to favourites"));
        box.classList.toggle("fav", on);
      };
      favBtn.addEventListener("click", () => {
        try { const now = JSON.parse(localStorage.getItem("sakina:adhkarFav") || "[]"); if (Array.isArray(now)) favs = now.map(k => String(k).replace(/^\/en\//, "/")).filter((k, i, a) => a.indexOf(k) === i); } catch (e) {}
        const k = favKey(id), at = favs.indexOf(k);
        if (at >= 0) favs.splice(at, 1); else favs.push(k);
        saveFavs(); paintFav(); applyFavFilter();
        if (window.sakinaTrack) window.sakinaTrack("adhkar_fav_toggle", { page_path: location.pathname, dhikr: id, on: at < 0 });
      });
      paintFav();
      const btn = tap.querySelector("button"), bar = tap.querySelector("i"), lbl = tap.querySelector("small");
      const paint = () => {
        const n = Math.min(goal, saved[id] || 0), finished = n >= goal;
        box.classList.toggle("done", finished);
        if (finished) btn.innerHTML = '<svg class="dhikr-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' + L("تمّ", "Done");
        else btn.textContent = n ? L("اضغط للعدّ", "Tap to count") : L("ابدأ العدّ", "Start counting");
        btn.setAttribute("aria-label", finished ? L("تمّ هذا الذكر، اضغط للإعادة", "This dhikr is done, tap to reset") : L("عدّ مرة، ", "Count once, ") + AR(n) + L(" من ", " of ") + AR(goal));
        lbl.textContent = AR(n) + L(" من ", " of ") + AR(goal);
        bar.style.width = (100 * n / goal) + "%";
      };
      paints.push(paint);
      btn.addEventListener("click", () => {
        saved = readNow();
        const n = saved[id] || 0;
        saved[id] = n >= goal ? 0 : n + 1; save(id); paint(); paintTop();
        const reduce = document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reduce) {
          try { if (navigator.vibrate) navigator.vibrate(saved[id] >= goal ? [10, 40, 10] : 8); } catch (e) {}
          btn.classList.remove("bump"); void btn.offsetWidth; btn.classList.add("bump");
        }
        /* the check mark draws once, at the moment the count is reached; nothing keeps moving */
        btn.classList.toggle("just-done", saved[id] >= goal);
        if (saved[id] >= goal) {
          const next = boxes.slice(boxes.indexOf(box) + 1).find(b => !b.hidden && !b.classList.contains("done"));
          if (next) setTimeout(() => next.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }), 260);
        }
      });
      paint();
    });
    paintTop();
    /* another tab counted: show it here */
    window.addEventListener("storage", e => { if (e.key !== (appKey || key)) return; saved = readNow(); paints.forEach(f => f()); paintTop(); });
  })();

  /* Adhkar pages: share each dhikr as an image (verse-card.js, loaded on
     the first tap), and on the morning/evening pages share a link to the
     full recording's page on IslamHouse (Ahmed's pick, 2026-12-21). */
  (function adhkarShare() {
    if (!/\/adhkar\/./.test(location.pathname)) return;
    const SHARE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
    const LINK_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
    const card = loadVerseCard;
    const pageTitle = ((document.querySelector("h1") || {}).textContent || "").replace(/\s+مكتوب[ةه]?(\s+كامل[ةه]?)?\s*$/, "").trim();
    const clean = el => el ? el.textContent.replace(/\s+/g, " ").trim() : "";
    document.querySelectorAll(".seo-content .box").forEach(box => {
      const tx = box.querySelector(":scope > p.dhikr, :scope > p.quran");
      if (!tx) return;
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "dhikr-share-btn";
      btn.innerHTML = SHARE_IC + "<span>" + L("مشاركة صورة", "Share as image") + "</span>";
      btn.setAttribute("aria-label", L("مشاركة الذكر صورة", "Share this dhikr as an image"));
      (box.querySelector(":scope > .dhikr-tap") || box).appendChild(btn);
      btn.addEventListener("click", () => {
        const h2 = clean(box.querySelector(":scope > h2")), count = clean(box.querySelector(":scope > .count"));
        const srcP = [...box.querySelectorAll(":scope > p.muted")].find(p => /^(المصدر|Source)/.test(clean(p)));
        const src = srcP ? clean(srcP).replace(/^(المصدر|Source)\s*:\s*/, "") : "";
        const enP = EN ? [...box.querySelectorAll(":scope > p")].find(p => !p.className && !p.querySelector("a")) : null;
        const quran = tx.classList.contains("quran");
        btn.disabled = true;
        card().then(c => c.open({ kind: "dhikr", lang: EN ? "en" : "ar", url: location.origin + location.pathname + (box.id ? "#" + box.id : ""), title: h2 || pageTitle, text: clean(tx), quran,
          count: count && !/^(مرة واحدة|Once)$/i.test(count) ? count : "", note: enP ? clean(enP) : "",
          ref: [src, pageTitle].filter(Boolean).join(" · "), file: "sakina-" + (box.id || "dhikr"),
          track: (n, p) => { if (window.sakinaTrack) window.sakinaTrack(n, Object.assign({ page_path: location.pathname, dhikr: box.id || h2 }, p || {})); } }))
          .catch(() => {}).finally(() => { btn.disabled = false; });
      });
    });
    const REC = { morning: "https://islamhouse.com/ar/audios/92368/", evening: "https://islamhouse.com/ar/audios/327603/" };
    const which = (location.pathname.match(/\/adhkar\/(morning|evening)\/?(?:index\.html)?$/) || [])[1];
    const audioBox = which && [...document.querySelectorAll(".seo-content .box")].find(b => b.querySelector("audio[src*='islamhouse']"));
    if (audioBox) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "seo-share-btn rec-share-btn";
      b.innerHTML = LINK_IC + "<span>" + L("مشاركة رابط التسجيل", "Share the recording link") + "</span>";
      audioBox.appendChild(b);
      b.addEventListener("click", async () => {
        const name = which === "morning" ? L("أذكار الصباح", "the morning adhkar") : L("أذكار المساء", "the evening adhkar");
        const title = L("", "Listen to ") + (EN ? name : "استمع إلى " + name) + L(" بصوت مشاري العفاسي", ", recited by Mishary Alafasy"), url = REC[which];
        if (window.sakinaTrack) window.sakinaTrack("adhkar_recording_share", { page_path: location.pathname });
        if (navigator.share) { try { await navigator.share({ title, text: title, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
        const ok = await copyText(title + "\n" + url);
        flashDone(b, ok ? L("تم نسخ الرابط", "Link copied") : L("تعذّر النسخ", "Couldn't copy"));
      });
    }
  })();

  /* Surah index: filter the grid by name (Arabic or English, with or without
     «سورة»/«ال», hamza and harakat ignored) or by number (Arabic or Western digits). */
  (function surahFind() {
    const input = document.getElementById("surahFind"), grid = document.getElementById("surahGrid");
    if (!input || !grid) return;
    const none = input.parentNode.querySelector(".surah-find-none");
    const norm = s => String(s).toLowerCase()
      .replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660)
      .replace(/[\u064b-\u0652\u0670\u0640]/g, "").replace(/[\u0671\u0623\u0625\u0622]/g, "\u0627")
      .replace(/\u0649/g, "\u064a").replace(/\u0629/g, "\u0647")
      .replace(/\u0633\u0648\u0631\u0647|surah|sura/g, " ").replace(/['\u2019`\-.]/g, "").replace(/\s+/g, " ").trim();
    const cards = Array.from(grid.querySelectorAll("a.card")).map(a => {
      const t = norm(a.textContent), m = t.match(/^(\d+)/);
      const slug = (a.getAttribute("href") || "").split("/").filter(Boolean).pop() || "";
      return { a, n: m ? +m[1] : 0, k: t.replace(/\s/g, "") + " " + slug.replace(/-/g, "") };
    });
    const run = () => {
      const q = norm(input.value);
      let shown = 0;
      cards.forEach(c => {
        let ok = !q;
        if (q && /^\d+$/.test(q)) ok = c.n === +q;
        else if (q) ok = q.split(" ").every(w => { w = w.replace(/^\u0627\u0644(?=..)/, "").replace(/^al(?=...)/, "");
          return c.k.includes(w); });
        c.a.hidden = !ok; if (ok) shown++;
      });
      if (none) none.hidden = shown > 0;
    };
    input.addEventListener("input", run);
    if (input.value) run();
  })();

  /* Surah index (Dec 24, his PDF): the bookmark first. «كمّل سورة X من الآية N» with the page and
     when you read it; on a first visit nothing is added and «افتح المصحف» above stays the first step. */
  (function indexMark() {
    const grid = document.getElementById("surahGrid");
    if (!grid || document.documentElement.lang === "en") return;
    let lr = null; try { lr = JSON.parse(localStorage.getItem("sakina:lastRead") || "null"); } catch (e) {}
    if (!lr || !(lr.s >= 1 && lr.s <= 114)) return;
    const card = grid.querySelectorAll("a.card")[lr.s - 1]; if (!card) return;
    const nm = (card.firstChild.textContent || "").replace(/^[\d\u0660-\u0669]+\.\s*/, "").trim();
    const ard = n => String(n).replace(/\d/g, d => "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[d]);
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); if (!(m >= 0)) return ""; if (m < 2) return "من شوية"; if (m < 60) return "من " + ard(m) + " دقيقة";
      const h = Math.round(m / 60); if (h < 24) return h === 1 ? "من ساعة" : h === 2 ? "من ساعتين" : "من " + ard(h) + " ساعات"; const d = Math.round(h / 24); return d === 1 ? "امبارح" : d === 2 ? "من يومين" : "من " + ard(d) + " أيام"; };
    const a = lr.a > 1 ? lr.a : 1;
    const m = document.createElement("a"); m.className = "ix-mark"; m.href = card.getAttribute("href") + "#ayah-" + a;
    m.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg><span><b></b><small></small></span><em>كمّل</em>';
    m.querySelector("b").textContent = "كمّل " + nm + " من الآية " + ard(a);
    m.querySelector("small").textContent = [lr.p ? "صفحة " + ard(lr.p) : "", lr.t ? ago(lr.t) : ""].filter(Boolean).join(" · ");
    const at = document.querySelector(".surah-tabs") || document.querySelector(".surah-find") || grid;
    at.before(m);
  })();

  /* Reciter pages: the whole mushaf in that reciter's voice, one shared player.
     Plays on to the next surah; a surah the server lacks is marked and skipped. */
  (function recAll() {
    const box = document.querySelector(".rec-all"); if (!box) return;
    const base = box.dataset.server || "", who = box.dataset.reciter || "";
    if (!/^https:\/\//.test(base)) return;
    const a = new Audio(); a.preload = "none";
    const now = box.querySelector(".rec-now"), btns = Array.from(box.querySelectorAll(".rec-surahs [data-n]"));
    const playAll = box.querySelector(".rec-play-all"); let cur = 0;
    const nm = n => btns[n - 1].textContent.replace(/^[\d\u0660-\u0669]+/, "");
    const mark = () => btns.forEach(b => { const on = +b.dataset.n === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on && !a.paused)); });
    const paintNow = () => { if (!cur) { now.hidden = true; return; } now.hidden = false; now.textContent = (a.paused ? L("متوقف: سورة ", "Paused: Surah ") : L("يُتلى الآن: سورة ", "Now playing: Surah ")) + nm(cur) + " · " + who; playAll.lastElementChild.textContent = a.paused ? L("متابعة", "Resume") : L("إيقاف مؤقت", "Pause"); const ic = playAll.querySelector("svg"); if (ic) ic.innerHTML = a.paused ? '<path d="M7 5v14l11.5-7z"/>' : '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>'; };
    /* row 72: only the surahs that are this reciter's own recording play; the rest are marked and skipped,
       since the audio host answers a missing surah with another reciter's recording */
    const have = box.dataset.have ? new Set(box.dataset.have.split(",").map(Number)) : null;
    if (have) btns.forEach(b => { if (!have.has(+b.dataset.n)) { b.classList.add("na"); b.disabled = true; b.title = L("غير متاحة بصوت هذا القارئ", "Not recorded by this reciter"); } });
    function resumeTrack() {
      if (current && current !== a) {
        if (current.__skStop) current.__skStop(); else current.pause();
      }
      current = a;
      if (a.error) a.load();
      a.play().catch(e => { if (e.name !== "AbortError") failure(); });
    }
    function failure() {
      if (current !== a || !cur) return;
      mark(); paintNow();
      now.textContent = L("تعذّر التشغيل. اضغط على السورة لإعادة المحاولة.", "Playback failed. Select the surah to retry.");
    }
    a.addEventListener("playing", () => {
      if (current !== a) { a.pause(); return; }
      mediaInfo(L("سورة ", "Surah ") + nm(cur), who, profile);
    });
    const start = n => {
      while (have && n <= 114 && !have.has(n)) n++;
      if (n > 114) { cur = 0; mark(); paintNow(); return; }
      cur = n; a.src = base + ("00" + n).slice(-3) + ".mp3";
      resumeTrack(); mark(); paintNow();
      btns[n - 1].scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    box.addEventListener("click", e => {
      const b = e.target.closest(".rec-surahs [data-n]");
      if (b && b.disabled) return;
      if (b) { const n = +b.dataset.n; if (n === cur) { a.paused || a.error ? resumeTrack() : a.pause(); } else start(n); return; }
      if (e.target.closest(".rec-play-all")) { if (!cur) start(1); else a.paused || a.error ? resumeTrack() : a.pause(); }
    });
    a.addEventListener("ended", () => { if (current === a && cur) start(cur + 1); });
    // Only the catalogue decides availability. A transient failure must not disable or skip a surah.
    a.addEventListener("error", failure);
    ["play", "pause"].forEach(ev => a.addEventListener(ev, () => { mark(); paintNow(); }));
  })();

  /* Surah index: order tabs (mushaf order / by juz / revelation order), like the
     big Quran sites. Revelation order: Tanzil/quran.com data; juz starts:
     Tanzil quran-data juz starts, grouped at surah level. */
  (function surahTabs() {
    const grid = document.getElementById("surahGrid"), find = document.getElementById("surahFind");
    if (!grid) return;
    const EN = document.documentElement.lang === "en";
    const REV = [5,87,89,92,112,55,39,88,113,51,52,53,96,72,54,70,50,69,44,45,73,103,74,102,42,47,48,49,85,84,57,75,90,58,43,41,56,38,59,60,61,62,63,64,65,66,95,111,106,34,67,76,23,37,97,46,94,105,101,91,109,110,104,108,99,107,77,2,78,79,71,40,3,4,31,98,33,80,81,24,7,82,86,83,27,36,8,68,10,35,26,9,11,12,28,1,25,100,93,14,30,16,13,32,19,29,17,15,18,114,6,22,20,21], PLACE = "mddddmmddmmmdmmmmmmmmdmdmmmmmmmmdmmmmmmmmmmmmmdddmmmmmdmddddddddddmmmmmmmmmdmmmmmmmmmmmmmmmmmmmmmddmmmmmmmmmmdmmmm", JUZ = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
    const num = n => EN ? String(n) : String(n).replace(/\d/g, d => "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[d]);
    const cards = Array.from(grid.querySelectorAll("a.card"));
    if (cards.length !== 114) return;
    const name = i => (cards[i].firstChild.textContent || cards[i].textContent).replace(/^[\d\u0660-\u0669]+\.\s*/, "").trim();
    const tabs = document.createElement("div");
    tabs.className = "chips surah-tabs"; tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", EN ? "Order the surahs" : "ترتيب السور");
    const L = EN ? ["Mushaf order", "By juz", "Revelation order"] : ["ترتيب المصحف", "حسب الأجزاء", "ترتيب النزول"];
    tabs.innerHTML = L.map((t, i) => `<button type="button" class="chip" data-order="${i}" aria-pressed="${i === 0}">${t}</button>`).join("");
    grid.parentNode.insertBefore(tabs, grid.previousElementSibling && grid.previousElementSibling.classList.contains("surah-find") ? grid.previousElementSibling : grid);
    const juzBox = document.createElement("div"); juzBox.className = "juz-list"; juzBox.hidden = true;
    juzBox.innerHTML = JUZ.map((j, k) => {
      const next = JUZ[k + 1], from = j[0], to = next ? (next[1] > 1 ? next[0] : next[0] - 1) : 114;
      const list = []; for (let i = from; i <= to; i++) list.push(`<a href="${cards[i - 1].getAttribute("href")}">${name(i - 1)}</a>`);
      return `<section class="juz-item"><h2>${EN ? "Juz " : "الجزء "}${num(k + 1)}</h2><p>${EN ? "Starts at " : "يبدأ من "}${name(from - 1)}${j[1] > 1 ? (EN ? ", ayah " : "، الآية ") + num(j[1]) : ""}</p><div class="links">${list.join("")}</div></section>`;
    }).join("");
    grid.after(juzBox);
    const label = (a, txt) => { let s = a.querySelector(".rev-n"); if (!txt) { if (s) s.remove(); return; } if (!s) { s = document.createElement("small"); s.className = "rev-n"; a.appendChild(s); } s.textContent = txt; };
    tabs.addEventListener("click", e => {
      const b = e.target.closest("[data-order]"); if (!b) return;
      const o = +b.dataset.order;
      tabs.querySelectorAll("[data-order]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      grid.hidden = o === 1; juzBox.hidden = o !== 1;
      if (find) { find.closest(".surah-find").hidden = o === 1; }
      const order = cards.map((a, i) => i);
      if (o === 2) order.sort((x, y) => REV[x] - REV[y]);
      order.forEach(i => grid.appendChild(cards[i]));
      cards.forEach((a, i) => label(a, o === 2 ? (EN ? `Revealed #${REV[i]} · ${PLACE[i] === "m" ? "Meccan" : "Medinan"}` : `نزلت ${num(REV[i])} · ${PLACE[i] === "m" ? "مكية" : "مدنية"}`) : ""));
    });
  })();

  /* Surah hubs: the read/listen row under the h1 (generator template).
     «اقرأ السورة» opens the collapsed text and scrolls to it; «استمع للسورة»
     scrolls to the first recitation and plays it (unless something already
     plays). A #text or #ayah-N link opens the text too. */
  (function surahCta() {
    const box = document.getElementById("text"), details = box && box.querySelector("details.surah-text-details");
    const listen = document.getElementById("listen");
    // The Quran font is only needed once the text opens, so the browser would wait
    // until then to download it. Fetch it now (after first paint) so the text shows
    // in its own font at once.
    if (details && document.fonts && document.fonts.load) {
      try { document.fonts.load('400 1em "Amiri Quran"', "\u0628\u0633\u0645").catch(() => {}); } catch (e) {}
    }
    const smooth = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const track = action => { if (window.sakinaTrack) window.sakinaTrack("surah_cta", { action, page_path: location.pathname }); };
    const openTo = (target, behavior) => {
      if (!details) return;
      details.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ behavior, block: target === box ? "start" : "center" }));
    };
    document.querySelectorAll("[data-cta-read]").forEach(a => a.addEventListener("click", e => {
      if (!details) return;
      e.preventDefault();
      openTo(document.getElementById("ayah-1") || box, smooth());
      try { history.replaceState(null, "", "#ayah-1"); } catch (err) {}
      track("read");
    }));
    document.querySelectorAll("[data-cta-listen]").forEach(a => a.addEventListener("click", e => {
      if (!listen) return;
      e.preventDefault();
      listen.scrollIntoView({ behavior: smooth(), block: "start" });
      const busy = [...document.querySelectorAll("audio")].some(x => !x.paused && !x.ended);
      const btn = listen.querySelector(".sp-btn");
      if (btn && !busy) btn.click();
      track("listen");
    }));
    /* Tap an ayah -> share bar: card image / WhatsApp / X / copy, deep link
       to this exact ayah. Text is read from the page itself (Tanzil). */
    const slug = (location.pathname.match(/\/surahs\/([^/]+)\//) || [])[1];
    const surahNum = SURAH_SLUGS.indexOf(slug) + 1;
    let shareBar = null, selected = null;
    const ayahText = el => { const c = el.cloneNode(true); c.querySelectorAll(".ayah-num,.basmala").forEach(x => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
    /* Tap an ayah -> a small sheet (Dec 23): listen, copy, image, bookmark,
       and the short tafsir (al-Muyassar) right under it. */
    const IC = {
      play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
      copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
      img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
      mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg>',
      pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
      book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5C6.5 4 9.5 4 12 5.5v14c-2.5-1.5-5.5-1.5-8 0zM20 5.5C17.5 4 14.5 4 12 5.5v14c2.5-1.5 5.5-1.5 8 0z"/></svg>'
    };
    /* row 98 (Dec 28): the tap plays the ayah; the sheet's first button stops it or plays it again */
    const listening = () => !!(window.sakinaSurahListen && window.sakinaSurahListen.playing());
    const paintPlay = on => { const b = shareBar && shareBar.querySelector('[data-as="play"]'); if (!b) return;
      b.innerHTML = (on ? IC.pause : IC.play) + "<span>" + (on ? L("إيقاف", "Stop") : L("استمع للآية", "Listen to the ayah")) + "</span>"; };
    setInterval(() => { if (shareBar && !shareBar.hidden) { const b = shareBar.querySelector('[data-as="play"] span'), on = listening();
      if (b && (b.textContent === L("إيقاف", "Stop")) !== on) paintPlay(on); } }, 800);
    const playAyah = a => { if (!window.sakinaSurahListen) return false; window.sakinaSurahListen.start(a, false, true); paintPlay(true); return true; };
    const marks = () => { try { return JSON.parse(localStorage.getItem("sakina:ayahMarks") || "[]"); } catch (e) { return []; } };
    const tafsirMem = {};
    let sheetAudio = null;
    const paintShareBar = () => {
      if (!details || !surahNum) return;
      if (!shareBar) {
        shareBar = document.createElement("div"); shareBar.className = "ayah-share-bar ayah-sheet"; shareBar.hidden = true;
        shareBar.innerHTML = '<span class="ayah-share-ref" role="status"></span><div class="as-acts">' +
          '<button type="button" data-as="play">' + IC.play + '<span>' + L("استمع للآية", "Listen to the ayah") + '</span></button>' +
          (EN ? "" : '<button type="button" data-as="tafsir" aria-expanded="false">' + IC.book + '<span>التفسير</span></button>') +
          '<button type="button" data-as="mark" aria-pressed="false">' + IC.mark + '<span>' + L("علامة", "Bookmark") + '</span></button>' +
          '<button type="button" data-as="copy">' + IC.copy + '<span>' + L("نسخ", "Copy") + '</span></button>' +
          '<button type="button" class="ayah-share-btn" data-as="share">' + IC.img + '<span>' + L("صورة", "Image") + '</span></button></div>' +
          (EN ? "" : '<p class="as-tafsir" hidden></p>');
        box.appendChild(shareBar);
        shareBar.addEventListener("click", e => {
          const b = e.target.closest("[data-as]"); if (!b || !selected) return;
          const a = +selected.id.replace("ayah-", ""), act = b.dataset.as;
          if (window.sakinaTrack) window.sakinaTrack("ayah_sheet", { action: act, surah: surahNum, ayah: a });
          if (act === "tafsir") { const tf = shareBar.querySelector(".as-tafsir"); const open = b.getAttribute("aria-expanded") !== "true";
            b.setAttribute("aria-expanded", String(open)); shareBar.classList.toggle("taf-open", open); if (open) paintTafsir(a); else if (tf) tf.hidden = true; return; }
          if (act === "play") {
            if (listening()) { window.sakinaSurahListen.stop(); paintPlay(false); return; }
            if (playAyah(a)) return;
            b.disabled = true;
            fetch("https://api.alquran.cloud/v1/ayah/" + surahNum + ":" + a + "/ar.alafasy").then(r => r.json()).then(d => {
              const url = d && d.data && d.data.audio; if (!url) throw Error("audio");
              document.querySelectorAll("audio").forEach(x => { if (!x.paused) x.pause(); });
              if (!sheetAudio) sheetAudio = new Audio();
              sheetAudio.src = url; return sheetAudio.play();
            }).catch(() => {}).finally(() => { b.disabled = false; });
          } else if (act === "copy") {
            const banner = (box.querySelector(".surah-banner b") || {}).textContent || "";
            const t = ayahText(selected) + " ﴿" + ard(a) + "﴾\n" + banner.trim() + L(" · الآية ", " · ayah ") + ard(a) + "\n" + location.origin + location.pathname + "#ayah-" + a;
            (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => {
              const sp = b.querySelector("span"), was = sp.textContent; sp.textContent = L("اتنسخت", "Copied"); setTimeout(() => { sp.textContent = was; }, 1600);
            }).catch(() => {});
          } else if (act === "mark") {
            const list = marks(), key = surahNum + ":" + a, i = list.findIndex(m => m.k === key);
            if (i >= 0) list.splice(i, 1);
            else list.unshift({ k: key, s: surahNum, a, slug, name: (box.querySelector(".surah-banner b") || {}).textContent?.trim() || "", t: Date.now() });
            try { localStorage.setItem("sakina:ayahMarks", JSON.stringify(list.filter(m => /^stop/.test((m && m.k) || "")).concat(list.filter(m => m && !/^stop/.test(m.k || "")).slice(0, 50))));
              /* Removing a bookmark must not move the continue-reading point. */
              if (i < 0) localStorage.setItem("sakina:lastRead", JSON.stringify({ s: surahNum, a, v: "text", t: Date.now() })); } catch (err) {}
            b.setAttribute("aria-pressed", String(i < 0));
          } else if (act === "share") {
            const banner = (box.querySelector(".surah-banner b") || {}).textContent || "";
            const nameAr = banner.replace(/^سورة\s*/, "").trim();
            const enNote = EN ? (() => { const t = document.getElementById("en-ayah-" + a); if (!t) return "";
              const c = t.cloneNode(true); c.querySelectorAll(".ayah-en-num").forEach(x => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); })() : "";
            b.disabled = true;
            loadVerseCard().then(card => card.open({ kind: "ayah", lang: EN ? "en" : "ar", surah: surahNum, ayah: a,
              title: EN ? ((document.querySelector("h1") || {}).textContent || "").match(/^Surah [^:(]+/)?.[0].trim() || "Surah" : "سورة " + nameAr, text: ayahText(selected), num: a, quran: true,
              ref: EN ? (((document.querySelector("h1") || {}).textContent || "").match(/^Surah [^:(]+/)?.[0].trim() || "Surah") + " · ayah " + a : nameAr + " · الآية " + ard(a),
              note: enNote, file: "sakina-" + surahNum + "-" + a,
              track: (n, p) => { if (window.sakinaTrack) window.sakinaTrack(n, Object.assign({ surah: surahNum, ayah: a, source: "surah_page" }, p || {})); } }))
              .catch(() => {}).finally(() => { b.disabled = false; });
          }
        });
      }
      shareBar.hidden = !selected;
      if (!selected) return;
      const a = +selected.id.replace("ayah-", "");
      shareBar.querySelector(".ayah-share-ref").textContent = L("الآية ", "Ayah ") + ard(a);
      const mk = shareBar.querySelector('[data-as="mark"]');
      mk.setAttribute("aria-pressed", String(marks().some(m => m.k === surahNum + ":" + a)));
      const tb = shareBar.querySelector('[data-as="tafsir"]'); if (tb) tb.setAttribute("aria-expanded", "false");
      shareBar.classList.remove("taf-open"); const tf0 = shareBar.querySelector(".as-tafsir"); if (tf0) tf0.hidden = true;
      paintPlay(listening());
    };
    const paintTafsir = a => {
      const tf = shareBar && shareBar.querySelector(".as-tafsir");
      if (tf) {
        const show = t => { if (+selected.id.replace("ayah-", "") !== a) return; tf.hidden = !t; tf.innerHTML = ""; if (!t) return;
          tf.appendChild(document.createTextNode(t)); const sm = document.createElement("small"); sm.textContent = "التفسير الميسّر · مجمع الملك فهد"; tf.appendChild(sm); };
        const key = surahNum + ":" + a;
        if (key in tafsirMem) show(tafsirMem[key]);
        else { tf.hidden = true;
          fetch("https://api.alquran.cloud/v1/ayah/" + key + "/ar.muyassar").then(r => r.json()).then(d => { tafsirMem[key] = (d && d.data && d.data.text) || ""; show(tafsirMem[key]); }).catch(() => {}); }
      }
    };
    /* Whole-surah al-Muyassar on the page itself (Dec 23): loads once when the section opens. */
    const tafBox = EN ? null : document.querySelector(".surah-tafsir-details");
    if (tafBox) {
      const list = tafBox.querySelector(".surah-tafsir-list"), st = tafBox.querySelector(".surah-tafsir-status");
      let loaded = false;
      const loadTafsir = () => {
        if (loaded || !tafBox.open) return; loaded = true;
        st.textContent = "جارٍ تحميل التفسير…";
        fetch("https://api.alquran.cloud/v1/surah/" + (+tafBox.dataset.surah) + "/ar.muyassar").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
          const ays = (d && d.data && d.data.ayahs) || []; if (!ays.length) throw new Error("empty");
          list.innerHTML = "";
          ays.forEach(x => { const li = document.createElement("li"); li.id = "tafsir-" + x.numberInSurah;
            const b = document.createElement("a"); b.className = "tafsir-ref"; b.href = "#ayah-" + x.numberInSurah; b.textContent = "الآية " + ard(x.numberInSurah);
            li.appendChild(b); li.appendChild(document.createTextNode(" " + x.text)); list.appendChild(li);
            tafsirMem[surahNum + ":" + x.numberInSurah] = x.text; });
          st.textContent = "";
          track("surah_tafsir_open");
        }).catch(() => { loaded = false; st.innerHTML = 'تعذّر تحميل التفسير الآن. <button type="button" class="link-btn" data-taf-retry>أعد المحاولة</button>';
          const rb = st.querySelector("[data-taf-retry]"); if (rb) rb.onclick = loadTafsir; });
      };
      tafBox.addEventListener("toggle", loadTafsir);
      if (location.hash === "#tafsir") { tafBox.open = true; loadTafsir(); }
    }
    const fromHash = () => {
      let id = ""; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
      const t = id && document.getElementById(id);
      if (t && details && (t === box || details.contains(t))) { openTo(t, "auto"); mark(t); selected = t.classList && t.classList.contains("ayah") ? t : null; paintShareBar(); }
    };
    // Tap a verse to mark it (gold tint) and put its link in the address bar,
    // ready to share or to come back to; tap it again to clear. A tap that ends
    // a text selection is left alone.
    const mark = el => {
      document.querySelectorAll(".surah-text .ayah.is-on").forEach(a => { if (a !== el) a.classList.remove("is-on"); });
      if (el && el.classList.contains("ayah")) el.classList.add("is-on");
    };
    if (details) details.addEventListener("click", e => {
      const a = e.target.closest && e.target.closest(".surah-text .ayah");
      const sel = getSelection && getSelection();
      if (!a || (sel && !sel.isCollapsed)) return;
      const on = !a.classList.contains("is-on");
      mark(on ? a : null); selected = on ? a : null; paintShareBar();
      if (!on) a.classList.remove("is-on");
      if (on) playAyah(+a.id.replace("ayah-", "")); else if (window.sakinaSurahListen) { window.sakinaSurahListen.stop(); }
      if (on && shareBar && !shareBar.hidden) requestAnimationFrame(() => { const r = a.getBoundingClientRect(), t = shareBar.getBoundingClientRect().top;
        if (r.bottom > t - 8) scrollBy({ top: Math.min(r.top - 96, r.bottom - t + 24), behavior: smooth() }); });
      try { history.replaceState(null, "", on ? "#" + a.id : "#text"); } catch (err) {}
    });
    /* keyboard (Dec 29 audit): one ayah is in the Tab order at a time; arrows
       move between ayat (left = next in Arabic, right = next in English),
       Home/End jump, Enter or Space does what a tap does */
    if (details) {
      const ays = [...details.querySelectorAll(".surah-text .ayah[id^='ayah-']")];
      ays.forEach((a, i) => a.setAttribute("tabindex", i ? "-1" : "0"));
      const go = (from, to) => { if (!ays[to]) return; from.setAttribute("tabindex", "-1"); ays[to].setAttribute("tabindex", "0"); ays[to].focus(); };
      details.addEventListener("keydown", e => {
        const a = e.target.closest && e.target.closest(".surah-text .ayah[id^='ayah-']"); if (!a) return;
        const i = ays.indexOf(a); if (i < 0) return;
        const next = EN ? "ArrowRight" : "ArrowLeft", prev = EN ? "ArrowLeft" : "ArrowRight";
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); a.click(); }
        else if (e.key === next || e.key === "ArrowDown") { e.preventDefault(); go(a, i + 1); }
        else if (e.key === prev || e.key === "ArrowUp") { e.preventDefault(); go(a, i - 1); }
        else if (e.key === "Home") { e.preventDefault(); go(a, 0); }
        else if (e.key === "End") { e.preventDefault(); go(a, ays.length - 1); }
      });
      details.addEventListener("focusin", e => { const a = e.target.closest && e.target.closest(".surah-text .ayah[id^='ayah-']");
        if (a && ays.includes(a)) ays.forEach(x => x.setAttribute("tabindex", x === a ? "0" : "-1")); });
    }
    fromHash();
    addEventListener("hashchange", fromHash);
  })();

  /* Listening inside the text + reading mode (Dec 24, his PDF). */
  if (document.querySelector(".surah-page")) { const t = document.createElement("script"); t.src = "/surah-listen.js?v=6bb3cce1"; t.async = true; document.head.appendChild(t); }

  /* Font size for the surah text: A− / A+ in five steps, remembered on the
     device (sakina:surahScale) for every surah page. */
  (function surahSize() {
    const page = document.querySelector(".surah-page");
    if (!page) return;
    const STEPS = [0.9, 1, 1.15, 1.3, 1.5];
    let i = 1;
    try { const v = +JSON.parse(localStorage.getItem("sakina:surahScale") || "1"); const k = STEPS.indexOf(v); if (k >= 0) i = k; } catch (e) {}
    const bar = document.createElement("div");
    bar.className = "surah-size"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", L("حجم خط الآيات", "Verse text size"));
    bar.innerHTML = '<span>' + L("حجم الخط", "Text size") + '</span><button type="button" data-size="-1" aria-label="' + L("تصغير الخط", "Smaller text") + '"><span aria-hidden="true">' + L("أ−", "A−") + '</span></button><button type="button" data-size="1" aria-label="' + L("تكبير الخط", "Larger text") + '"><span aria-hidden="true">' + L("أ+", "A+") + '</span></button>';
    page.before(bar);
    const paint = () => {
      page.style.setProperty("--surah-scale", STEPS[i]);
      bar.querySelector('[data-size="-1"]').disabled = i === 0;
      bar.querySelector('[data-size="1"]').disabled = i === STEPS.length - 1;
    };
    bar.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("button[data-size]");
      if (!b) return;
      i = Math.max(0, Math.min(STEPS.length - 1, i + +b.dataset.size));
      try { localStorage.setItem("sakina:surahScale", JSON.stringify(STEPS[i])); } catch (err) {}
      paint();
      if (window.sakinaTrack) window.sakinaTrack("surah_text_size", { scale: STEPS[i] });
    });
    paint();
  })();

  /* Faint sky tint by time of day, the same rule as the home page. */
  (function daypart() {
    const set = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
      document.documentElement.dataset.daypart = h >= 4 && h < 6.5 ? "fajr" : h < 16.5 && h >= 6.5 ? "morning" : h >= 16.5 && h < 19 ? "maghrib" : "night"; };
    set(); setInterval(() => { if (!document.hidden) set(); }, 300000);
  })();

  /* Light touch feedback on play buttons. */
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".sp-btn,.station-play");
    if (!b || document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); setTimeout(() => b.classList.remove("pop"), 360);
  }, { passive: true });

  const tb = document.getElementById("themeBtn");
  if (tb) tb.onclick = () => { const r = document.documentElement;
    const dark = r.dataset.theme ? r.dataset.theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
    r.classList.add("theme-anim"); setTimeout(() => r.classList.remove("theme-anim"), 450);
    r.dataset.theme = dark ? "light" : "dark"; try { localStorage.setItem("sakina:theme", JSON.stringify(r.dataset.theme)); localStorage.setItem("sakina:themeMode", "\"manual\""); } catch (e) {} };

/* Reveal on scroll where the browser has no scroll-driven animations (iPhone Safari, Dec 23):
   cards fade up once as they come into view. Only cards below the first screen are hidden first,
   so nothing already on screen blinks, and nothing stays hidden if the observer never fires. */
  (function revealOnScroll() {
  const de = document.documentElement;
  if (!("IntersectionObserver" in window)) return; /* every browser now, once per card (audit Dec 25, H2) */
  if (de.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const SEL = "#stations .station-fav, .hub-row, .hub-rail>.hub-rec, .discover-card, .sadaqa, .friday-card, .home-section, .seo-content .box, .seo-content .grid>a, .rec-card, .ayah-day, .season-card";
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px 320px 0px", threshold: 0.08 });
  const seen = new WeakSet();
  const scan = () => {
    const vh = innerHeight;
    document.querySelectorAll(SEL).forEach(el => {
      if (seen.has(el)) return; seen.add(el);
      if (el.matches(".seo-content .box") && el.querySelector(".surah-text,.surah-text-details,.quran")) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) return; // already on screen
      const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty("--i", String(Math.max(0, sib % 6)));
      el.classList.add("rv"); io.observe(el);
    });
  };
  scan();
  new MutationObserver(() => { clearTimeout(scan.t); scan.t = setTimeout(scan, 120); }).observe(document.body, { childList: true, subtree: true });
  setTimeout(() => document.querySelectorAll(".rv:not(.rv-in)").forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) el.classList.add("rv-in"); }), 4000);
})();

})();
/* Status bar follows the theme the person picked, not only the device setting (iPhone and Android,
   also when Sakina is added to the home screen): one theme-color for both media queries. */
(function syncThemeColor() {
  const de = document.documentElement;
  const metas = () => document.querySelectorAll('meta[name="theme-color"]');
  const apply = () => {
    const t = de.dataset.theme;
    metas().forEach(m => {
      if (!m.dataset.orig) m.dataset.orig = m.getAttribute("content") || "";
      m.setAttribute("content", t === "dark" ? "#071512" : t === "light" ? "#f5efe0" : m.dataset.orig);
    });
  };
  apply();
  new MutationObserver(apply).observe(de, { attributes: true, attributeFilter: ["data-theme"] });
})();

/* Header icons in the same Phosphor duotone family as the tab bar (Dec 24, his pick). The buttons
   are made by several scripts, so the icon is swapped in when each one appears. */
(function phosphorHeader() {
  const P = {"keyboard": "<path d=\"M232,64V192a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8H224A8,8,0,0,1,232,64Z\" opacity=\"0.2\"/><path d=\"M224,48H32A16,16,0,0,0,16,64V192a16,16,0,0,0,16,16H224a16,16,0,0,0,16-16V64A16,16,0,0,0,224,48Zm0,144H32V64H224V192Zm-16-64a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16H200A8,8,0,0,1,208,128Zm0-32a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16H200A8,8,0,0,1,208,96ZM72,160a8,8,0,0,1-8,8H56a8,8,0,0,1,0-16h8A8,8,0,0,1,72,160Zm96,0a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,160Zm40,0a8,8,0,0,1-8,8h-8a8,8,0,0,1,0-16h8A8,8,0,0,1,208,160Z\"/>", "text-aa": "<path d=\"M232,164c0,15.46-14.33,28-32,28s-32-12.54-32-28,14.33-28,32-28S232,148.54,232,164ZM34.82,152h90.36L80,56Z\" opacity=\"0.2\"/><path d=\"M87.24,52.59a8,8,0,0,0-14.48,0l-64,136a8,8,0,1,0,14.48,6.81L39.9,160h80.2l16.66,35.4a8,8,0,1,0,14.48-6.81ZM47.43,144,80,74.79,112.57,144ZM200,96c-12.76,0-22.73,3.47-29.63,10.32a8,8,0,0,0,11.26,11.36c3.8-3.77,10-5.68,18.37-5.68,13.23,0,24,9,24,20v3.22A42.76,42.76,0,0,0,200,128c-22.06,0-40,16.15-40,36s17.94,36,40,36a42.73,42.73,0,0,0,24-7.25,8,8,0,0,0,16-.75V132C240,112.15,222.06,96,200,96Zm0,88c-13.23,0-24-9-24-20s10.77-20,24-20,24,9,24,20S213.23,184,200,184Z\"/>", "bell": "<path d=\"M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,139.81,56,104a72,72,0,0,1,144,0c0,35.82,8.3,64.6,14.9,76A8,8,0,0,1,208,192Z\" opacity=\"0.2\"/><path d=\"M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a64,64,0,1,1,128,0c0,36.05,8.28,66.73,16,80Z\"/>", "moon": "<path d=\"M227.89,147.89A96,96,0,1,1,108.11,28.11,96.09,96.09,0,0,0,227.89,147.89Z\" opacity=\"0.2\"/><path d=\"M233.54,142.23a8,8,0,0,0-8-2,88.08,88.08,0,0,1-109.8-109.8,8,8,0,0,0-10-10,104.84,104.84,0,0,0-52.91,37A104,104,0,0,0,136,224a103.09,103.09,0,0,0,62.52-20.88,104.84,104.84,0,0,0,37-52.91A8,8,0,0,0,233.54,142.23ZM188.9,190.34A88,88,0,0,1,65.66,67.11a89,89,0,0,1,31.4-26A106,106,0,0,0,96,56,104.11,104.11,0,0,0,200,160a106,106,0,0,0,14.92-1.06A89,89,0,0,1,188.9,190.34Z\"/>", "sun": "<path d=\"M184,128a56,56,0,1,1-56-56A56,56,0,0,1,184,128Z\" opacity=\"0.2\"/><path d=\"M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z\"/>"};
  const svg = (n, c) => '<svg class="ph' + (c ? " " + c : "") + '" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor">' + P[n] + "</svg>";
  const MAP = { shortcutsBtn: "keyboard", textSizeBtn: "text-aa", remindersBtn: "bell" };
  const swap = () => {
    for (const id in MAP) {
      const b = document.getElementById(id); if (!b) continue;
      const old = b.querySelector(":scope > svg"); if (!old || old.classList.contains("ph")) continue;
      old.insertAdjacentHTML("beforebegin", svg(MAP[id])); old.remove();
    }
    const t = document.getElementById("themeBtn");
    if (t && !t.querySelector("svg.ph")) { const o = t.querySelector(":scope > svg"); if (o) o.remove(); t.insertAdjacentHTML("afterbegin", svg("moon", "ph-moon") + svg("sun", "ph-sun")); }
  };
  swap();
  const hd = document.querySelector("header.top") || document.body;
  const mo = new MutationObserver(swap); mo.observe(hd, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 8000);
})();

// Ambient loops (sky, smoke, dial, live badges) pause when their section is off-screen or the tab is hidden.
(function () {
  var d = document, h = d.documentElement;
  function vis() { h.classList.toggle("sk-bg", d.hidden); }
  d.addEventListener("visibilitychange", vis); vis();
  if (!("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("sk-off", !e.isIntersecting); }); }, { rootMargin: "64px 0px" });
  function watch() { d.querySelectorAll(".scene,#hero,#tuner,#stations,.on-air,.sakina-lantern,.stg,.ramadan-hero").forEach(function (el) { if (!el.__skw) { el.__skw = 1; io.observe(el); } }); }
  watch(); setTimeout(watch, 1500); setTimeout(watch, 5000);
})();

// One header order on every page (audit M8): reminders, text size, theme, language.
(function () {
  var ids = ["shortcutsBtn", "remindersBtn", "textSizeBtn", "themeBtn"];
  function order() {
    var theme = document.getElementById("themeBtn"); if (!theme) return;
    var host = theme.parentNode, lang = host.querySelector(".lang-switch");
    ids.forEach(function (id) { var el = document.getElementById(id); if (el && el.parentNode === host) host.insertBefore(el, lang || null); });
  }
  order();
  var hd = document.querySelector("header.top"); if (!hd) return;
  var busy = false, mo = new MutationObserver(function () { if (busy) return; busy = true; order(); setTimeout(function () { busy = false; }, 0); });
  mo.observe(hd, { childList: true, subtree: true });
  setTimeout(function () { mo.disconnect(); }, 10000);
})();

/* Dec 25 (his note: the bottom player must never cover the last lines). --dock-h was a fixed
   guess per page, so when the mini player, the tabs or the reading bar made the dock taller,
   the end of a surah or a list sat under it. The real dock height is measured instead (its
   safe-area padding left out, since the page rules add that themselves) and kept current as
   the dock changes; slide-away transforms don't change it, so scrolling never shifts the page. */
(function dockFit() {
  var d = document.getElementById("dock") || document.querySelector(".dock");
  if (!d || !window.ResizeObserver) return;
  var root = document.documentElement, last = -1;
  function fit() {
    var cs = getComputedStyle(d), h = 0;
    if (cs.display !== "none" && cs.visibility !== "hidden") h = Math.max(0, Math.round(d.offsetHeight - (parseFloat(cs.paddingBottom) || 0)));
    if (h !== last) { last = h; root.style.setProperty("--dock-h", h + "px"); }
  }
  new ResizeObserver(fit).observe(d);
  new MutationObserver(fit).observe(d, { attributes: true, attributeFilter: ["class", "hidden", "style"] });
  addEventListener("resize", fit, { passive: true });
  fit();
})();
/* «أبلغ عن خطأ» (audit part 3, §34): a quiet link at the end of each content page.
   It opens the contact page with this page's address ready to copy; no form, no server. */
(function reportMistake() {
  var EN = document.documentElement.lang === "en", path = location.pathname;
  var isContact = /^\/(en\/)?contact\/?$/.test(path);
  if (!isContact) {
    var foot = document.querySelector("body > footer, footer"); if (!foot || document.getElementById("reportMistake")) return;
    /* row 88: its own small landmark, so screen readers reach it like the page's other parts */
    var p = document.createElement("aside"); p.id = "reportMistake"; p.className = "report-mistake"; p.setAttribute("aria-label", EN ? "Report a mistake" : "الإبلاغ عن خطأ");
    var a = document.createElement("a"); a.href = (EN ? "/en/contact/" : "/contact/") + "?page=" + encodeURIComponent(path + location.search + location.hash);
    a.textContent = EN ? "Report a mistake on this page" : "أبلغ عن خطأ في هذه الصفحة";
    p.appendChild(a); foot.parentNode.insertBefore(p, foot); return;
  }
  var page = new URLSearchParams(location.search).get("page");
  if (!page || !/^\/[^\s<>"']*$/.test(page) || page.indexOf("//") === 0) return;
  var main = document.querySelector("main h1"); if (!main) return;
  var url = "https://sakinaquran.net" + page;
  /* Context derived from the address itself (mushaf page, surah, ayah, reciter, station):
     nothing is sent anywhere until the visitor copies and sends the text themselves. */
  var ctx = [], pm = page.match(/^\/(?:en\/)?mushaf\/?(?:\?page=(\d{1,3}))?/), sm = page.match(/^\/(?:en\/)?surahs\/([a-z-]+)\//),
      rm = page.match(/^\/(?:en\/)?reciters\/([a-z0-9-]+)\/([a-z-]+)\//), stm = page.match(/^\/(?:en\/)?radio\/([a-z-]+)\//),
      am = page.match(/#ayah-(\d+)$/);
  if (pm && pm[1]) ctx.push((EN ? "Mushaf page: " : "صفحة المصحف: ") + pm[1]);
  if (rm) { ctx.push((EN ? "Reciter: " : "القارئ: ") + rm[1]); ctx.push((EN ? "Surah: " : "السورة: ") + rm[2]); }
  else if (sm) ctx.push((EN ? "Surah: " : "السورة: ") + sm[1]);
  if (stm) ctx.push((EN ? "Station: " : "الإذاعة: ") + stm[1]);
  if (am) ctx.push((EN ? "Ayah: " : "الآية: ") + am[1]);
  /* row 35 (Dec 31): what kind of note it is, so it reaches the right fix faster; picked from the page when it can be */
  var TYPES = EN ? ["Quran text or ayah", "Recitation missing or not playing", "Radio station", "Prayer times", "Technical problem", "Suggestion"]
                 : ["نص أو آية", "تلاوة ناقصة أو لا تعمل", "بث إذاعة", "مواقيت الصلاة", "مشكلة تقنية", "اقتراح"];
  var kind = rm ? 1 : stm ? 2 : /^\/(en\/)?prayer-times\//.test(page) ? 3 : (pm || sm || am) ? 0 : -1;
  var msg = "";
  var build = function () {
    msg = (EN ? "Note about Sakina Quran\nPage: " : "ملاحظة على سكينة قرآن\nالصفحة: ") + url +
      (kind >= 0 ? (EN ? "\nType: " : "\nنوع الملاحظة: ") + TYPES[kind] : "") +
      (ctx.length ? "\n" + ctx.join("\n") : "") + (EN ? "\nWhat is wrong: " : "\nالخطأ: ");
  };
  build();
  var box = document.createElement("div"); box.className = "report-box"; box.setAttribute("role", "region");
  box.setAttribute("aria-label", EN ? "Your report" : "بلاغك");
  var t = document.createElement("p"); t.textContent = EN ? "Copy this text, add what you noticed, and send it through any account below." : "انسخ هذا النص وأضف ما لاحظته، ثم أرسله عبر أي حساب من الحسابات بالأسفل.";
  var pre = document.createElement("pre"); pre.textContent = msg; pre.dir = "auto";
  var b = document.createElement("button"); b.type = "button"; b.className = "report-copy"; b.textContent = EN ? "Copy the report" : "نسخ نص البلاغ";
  b.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(msg) : Promise.reject()).then(function () { b.textContent = EN ? "Copied" : "تم النسخ"; }, function () {
    var r = document.createRange(); r.selectNodeContents(pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }); };
  var types = document.createElement("p"); types.className = "report-types"; types.setAttribute("role", "group"); types.setAttribute("aria-label", EN ? "Type of note" : "نوع الملاحظة");
  TYPES.forEach(function (name, i) {
    var c = document.createElement("button"); c.type = "button"; c.className = "chip"; c.textContent = name; c.setAttribute("aria-pressed", String(i === kind));
    c.onclick = function () { kind = i; build(); pre.textContent = msg; b.textContent = EN ? "Copy the report" : "نسخ نص البلاغ";
      Array.prototype.forEach.call(types.children, function (x, j) { x.setAttribute("aria-pressed", String(j === i)); }); };
    types.appendChild(c); types.appendChild(document.createTextNode(" "));
  });
  box.appendChild(t); box.appendChild(types); box.appendChild(pre); box.appendChild(b);
  main.parentNode.insertBefore(box, main.nextSibling);
})();
