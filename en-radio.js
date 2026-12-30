/* Sakina: the vintage radio on the English home (en/index.html #v-radio).
   Same device and motion as the Arabic home (app-core.js paint() and the
   volume knob, ui-refresh.js "tuning"), driven by the station cards' data. */
(() => {
  const $ = s => document.querySelector(s);
  const hero = $("#hero");
  const cards = Array.from(document.querySelectorAll("#stations .st[data-stream]"));
  if (!hero || !cards.length) return;
  const btn = $("#heroBtn"), status = $("#heroStatus"), action = $("#heroAction"), retry = $("#retryBtn");
  const title = $("#heroTitle"), eyebrow = $("#heroEyebrow"), sub = $("#heroSub");
  const knob = $("#radioVolumeBtn"), panel = $("#radioVolumePanel");
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    load: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="30 60"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></circle></svg>'
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;

  // One <audio> in the DOM, so other players on the page hear its "play" event.
  const audio = document.createElement("audio");
  audio.preload = "none"; audio.hidden = true;
  document.body.appendChild(audio);

  /* /AhmedAlsandbad/sakina/preview-dec29-adhkar/en/?station=abudhabi (from the English radio page) picks that station. */
  const asked = new URLSearchParams(location.search).get("station");
  let idx = Math.max(0, cards.findIndex(c => c.dataset.st === (asked && cards.some(k => k.dataset.st === asked) ? asked : store.get("enRadio", "cairo"))));
  let state = "idle", started = false, retries = 0, retryTimer = 0, stallTimer = 0, tuneTimer = 0, wanted = false;

  function tune() {
    if (calm()) return;
    hero.classList.remove("tuning"); void hero.offsetWidth; hero.classList.add("tuning");
    clearTimeout(tuneTimer); tuneTimer = setTimeout(() => hero.classList.remove("tuning"), 720);
  }

  function show(i, animate) {
    idx = (i + cards.length) % cards.length;
    const d = cards[idx].dataset;
    eyebrow.textContent = d.eyebrow; title.textContent = d.title; sub.textContent = d.sub;
    store.set("enRadio", d.st);
    if (animate) tune();
  }

  function paint(st) {
    state = st;
    const on = st === "playing";
    btn.innerHTML = on ? IC.pause : st === "loading" ? IC.load : IC.play;
    btn.setAttribute("aria-label", on ? "Pause the radio" : "Play the radio");
    btn.setAttribute("aria-busy", st === "loading" ? "true" : "false");
    action.textContent = on ? "Pause the radio" : st === "loading" ? "Connecting…" : "Play the radio";
    hero.classList.toggle("playing", on);
    status.className = "status" + (on ? " live" : st === "error" ? " err" : "");
    status.textContent = {
      idle: started ? "Paused" : "Ready",
      loading: retries ? `Connection lost, reconnecting (${retries})… tap to stop` : "Connecting…",
      playing: "On air now",
      error: "Couldn't play. Check your connection."
    }[st];
    retry.hidden = st !== "error";
    cards.forEach((c, i) => {
      const cur = i === idx && (on || st === "loading");
      c.classList.toggle("on", cur);
      c.setAttribute("aria-pressed", cur && on ? "true" : "false");
      const pi = c.querySelector(".pi"); if (pi) pi.innerHTML = cur && on ? IC.pause : IC.play;
      const sr = c.querySelector(".sr-only"); if (sr) sr.textContent = cur && on ? "Pause " : "Play ";
    });
    if ("mediaSession" in navigator) try { navigator.mediaSession.playbackState = on ? "playing" : "paused"; } catch (e) {}
  }

  function meta() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: cards[idx].dataset.title, artist: "Sakina Quran",
        artwork: [{ src: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-512.png", sizes: "512x512", type: "image/png" }] });
    } catch (e) {}
  }

  function play() {
    clearTimeout(retryTimer); retryTimer = 0;
    wanted = true; started = true;
    // Live streams: always reconnect to the live edge instead of resuming old buffer.
    const url = cards[idx].dataset.stream;
    hlsDetach();
    paint("loading"); meta();
    document.querySelectorAll("audio,video").forEach(m => { if (m !== audio && !m.paused) m.pause(); });
    if (/\.m3u8(\?|$)/.test(url) && !audio.canPlayType("application/vnd.apple.mpegurl")) { hlsAttach(url); return; }
    audio.src = url + (url.includes("?") ? "&" : "?") + "t=" + Date.now();
    const p = audio.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === "NotAllowedError") { wanted = false; paint("idle"); } });
  }

  // Abu Dhabi and Muscat only stream as HLS (.m3u8). Safari, iOS and Android play it natively;
  // elsewhere hls.js (light build) loads on first use only, as on the Arabic home.
  let hls = null, hlsLib = null, hlsTry = 0;
  function hlsDetach() { hlsTry++; if (hls) { try { hls.destroy(); } catch (e) {} hls = null; } }
  function hlsAttach(url) {
    const t = hlsTry;
    const go = () => {
      if (t !== hlsTry || !wanted) return;
      if (!window.Hls || !window.Hls.isSupported()) { wanted = false; paint("error"); return; }
      hls = new window.Hls({ lowLatencyMode: false });
      hls.on(window.Hls.Events.ERROR, (_, d) => {
        if (!d || !d.fatal || t !== hlsTry) return;
        try {
          if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR) { hls.startLoad(); return; }
          if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; }
        } catch (e) {}
        fail();
      });
      hls.loadSource(url); hls.attachMedia(audio);
      const p = audio.play();
      if (p && p.catch) p.catch(e => { if (e && e.name === "NotAllowedError") { wanted = false; paint("idle"); } });
    };
    if (window.Hls) { go(); return; }
    if (!hlsLib) hlsLib = new Promise((res, rej) => {
      const sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.light.min.js";
      sc.crossOrigin = "anonymous"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc);
    });
    hlsLib.then(go, () => { hlsLib = null; if (t === hlsTry) fail(); });
  }

  /* Dec 27: a dropped station reconnects until the listener stops it. */
  function fail() {
    if (!wanted || retryTimer) return;
    if (!navigator.onLine) { paint("loading"); return; }
    retries++;
    const card = cards[idx];
    if (card.dataset.stream.includes("qurango.net") && retries % 2 === 0)
      card.dataset.stream = card.dataset.stream.includes("backup.qurango.net")
        ? card.dataset.stream.replace("backup.qurango.net", "qurango.net")
        : card.dataset.stream.replace("://qurango.net", "://backup.qurango.net");
    paint("loading");
    retryTimer = setTimeout(() => { retryTimer = 0; if (wanted) play(); },
      Math.min(30000, 900 * Math.pow(2, Math.min(retries - 1, 5))) + Math.random() * 400);
  }
  function stop() {
    wanted = false; clearTimeout(retryTimer); retryTimer = 0; clearTimeout(stallTimer); retries = 0;
    hlsDetach();
    audio.pause(); audio.removeAttribute("src"); audio.load();
    paint("idle");
  }

  const busy = () => state === "playing" || state === "loading";
  btn.addEventListener("click", () => { busy() ? stop() : (retries = 0, play()); });
  retry.addEventListener("click", () => { retries = 0; play(); });
  $("#radioPrev").addEventListener("click", () => { show(idx - 1, true); if (busy()) { retries = 0; play(); } });
  $("#radioNext").addEventListener("click", () => { show(idx + 1, true); if (busy()) { retries = 0; play(); } });
  cards.forEach((c, i) => c.addEventListener("click", () => {
    if (i === idx && busy()) { stop(); return; }
    if (i !== idx) show(i, true);
    retries = 0; play();
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) hero.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
  }));

  audio.addEventListener("playing", () => { retries = 0; clearTimeout(stallTimer); paint("playing"); });
  const armStall = () => { clearTimeout(stallTimer); stallTimer = setTimeout(() => { if (wanted && (audio.paused || audio.readyState < 3)) fail(); }, 8000); };
  audio.addEventListener("waiting", () => { if (wanted) { paint("loading"); armStall(); } });
  audio.addEventListener("stalled", () => { if (wanted) armStall(); });
  audio.addEventListener("ended", () => { if (wanted) fail(); });
  audio.addEventListener("error", () => { if (wanted && audio.getAttribute("src")) fail(); });
  let wdTime = 0, wdAt = Date.now();
  setInterval(() => {
    if (!wanted || retryTimer) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (Math.abs(audio.currentTime - wdTime) > 0.1) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
    if (!audio.paused && Date.now() - wdAt > 12000) { wdAt = Date.now(); fail(); }
  }, 2000);
  window.addEventListener("online", () => { if (wanted && audio.paused && !retryTimer) { retries = 0; fail(); } });
  window.addEventListener("offline", () => { if (wanted) paint("loading"); });
  // Another player on the page started: the radio steps back.
  document.addEventListener("play", e => { if (e.target !== audio && busy()) stop(); }, true);

  if ("mediaSession" in navigator) try {
    navigator.mediaSession.setActionHandler("play", () => play());
    navigator.mediaSession.setActionHandler("pause", () => stop());
    navigator.mediaSession.setActionHandler("nexttrack", () => { show(idx + 1, true); play(); });
    navigator.mediaSession.setActionHandler("previoustrack", () => { show(idx - 1, true); play(); });
  } catch (e) {}

  // Volume knob: turn it like the Arabic home's (shared "vol" setting).
  const iPhone = /iPhone|iPod/i.test(navigator.userAgent);
  let volume = Math.max(0, Math.min(1, +store.get("vol", 0.9) || 0));
  function showVolume(v) {
    const p = Math.round(v * 100);
    knob.style.setProperty("--radio-angle", (v * 270 - 135) + "deg");
    if (!iPhone) { knob.setAttribute("aria-valuenow", String(p)); knob.setAttribute("aria-valuetext", p + " percent"); }
  }
  function setVolume(v) { volume = Math.max(0, Math.min(1, Number(v))); audio.volume = volume; store.set("vol", volume); showVolume(volume); }
  audio.volume = volume; showVolume(volume);
  if (iPhone) {
    knob.setAttribute("role", "button");
    knob.setAttribute("aria-label", "How to change the volume on iPhone");
    ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"].forEach(a => knob.removeAttribute(a));
    knob.addEventListener("click", () => { panel.hidden = !panel.hidden; });
  } else {
    let last = null, pid = null;
    const angle = e => { const r = knob.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
    knob.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault(); pid = e.pointerId; last = angle(e); knob.setPointerCapture(e.pointerId);
    });
    knob.addEventListener("pointermove", e => {
      if (e.pointerId !== pid || last === null) return;
      const a = angle(e); let d = a - last;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      last = a; setVolume(volume + d / 270);
    });
    const end = e => { if (e.pointerId === pid) { pid = null; last = null; } };
    knob.addEventListener("pointerup", end); knob.addEventListener("pointercancel", end);
    knob.addEventListener("keydown", e => {
      let v = volume;
      if (e.key === "ArrowUp" || e.key === "ArrowRight") v += .05;
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") v -= .05;
      else if (e.key === "PageUp") v += .1;
      else if (e.key === "PageDown") v -= .1;
      else if (e.key === "Home") v = 0;
      else if (e.key === "End") v = 1;
      else return;
      e.preventDefault(); setVolume(v);
    });
  }

  show(idx, false);
  paint("idle");
  window.sakinaEnRadio = { station: () => (state === "playing" ? cards[idx].dataset.st : "") };
  audio.addEventListener("playing", () => document.dispatchEvent(new CustomEvent("sakina:enradio")));
  audio.addEventListener("pause", () => document.dispatchEvent(new CustomEvent("sakina:enradio")));

  // Dhikr break (same rotation as the Arabic home): Arabic words with their meaning; on Friday, Friday reminders.
  const everyday = [
    ["أستغفر الله وأتوب إليه", "I ask Allah for forgiveness and turn to Him in repentance."],
    ["اللهم صلِّ وسلم على نبينا محمد", "O Allah, send blessings and peace upon our Prophet Muhammad."],
    ["سبحان الله وبحمده، سبحان الله العظيم", "Glory and praise be to Allah; glory be to Allah, the Magnificent."],
    ["لا إله إلا الله وحده لا شريك له", "There is no god but Allah alone; He has no partner."],
    ["الحمد لله على كل حال", "Praise be to Allah in all circumstances."]
  ];
  const friday = [
    ["", "Send plenty of blessings and peace upon the Prophet ﷺ."],
    ["", "Don't forget to read Surah Al-Kahf today."],
    ["", "Make plenty of dua today, and look for the hour when prayers are answered."],
    ["", "If you're going to Jumuah, bathe, go early and listen quietly to the khutbah."]
  ];
  const dAr = $("#dailyDhikr"), dEn = $("#dailyDhikrEn");
  if (dAr && dEn) {
    let di = 0, isFri = null;
    const list = () => isFri ? friday : everyday;
    const put = () => { const [ar, en] = list()[di % list().length]; dAr.textContent = ar; dAr.hidden = !ar; dEn.textContent = en; };
    const refresh = () => {
      const f = new Date().getDay() === 5;
      if (f !== isFri) { isFri = f; di = 0; }
      $("#fridayLabel").textContent = f ? "Today is Friday" : "Remembrance and calm";
      $("#fridayTitle").textContent = f ? "Jumuah Mubarak" : "A dhikr break";
      $("#fridayHint").textContent = f ? "Surah Al-Kahf, Friday etiquette and dua" : "Moments to remember Allah";
      $("#fridayActions").hidden = !f; $("#fridayDetails").hidden = !f;
      /* off Fridays the card held only the rotating dhikr, which now floats in instead */
      const card = document.querySelector(".friday-card"); if (card) card.hidden = !f;
      put();
    };
    const move = step => { di = (di + step + list().length) % list().length; put(); };
    $("#dhikrPrev").addEventListener("click", () => move(-1));
    $("#dhikrNext").addEventListener("click", () => move(1));
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    setInterval(() => { if (!document.hidden && !calm()) move(1); }, 15000);

    /* Floating dhikr, as on the Arabic home: a small card slides in every few
       minutes like a notification, with the meaning under the Arabic. */
    (() => {
      const KEY = "dhikrFloatEn", FIRST = 10000, EVERY = 3 * 60000;
      let on = store.get(KEY, true), timer = 0, hideT = 0, el = null, k = Math.floor(Math.random() * 99);
      if (!on) return;
      const X = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      const NEXT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
      const BEADS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/><circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="6.7" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><path d="M12 19v3"/><circle cx="12" cy="18" r="1.1"/></svg>';
      const stay = () => 11000;
      const build = () => {
        el = document.createElement("div"); el.className = "dz dz-en"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); el.hidden = true;
        el.innerHTML = '<span class="dz-ic" aria-hidden="true">' + BEADS + '</span><div class="dz-body"><span class="dz-meta"><small>Dhikr</small><button type="button" class="dz-off">Stop these reminders</button></span><p class="dz-tx" lang="ar" dir="rtl"></p><p class="dz-mean"></p></div><button type="button" class="dz-next" aria-label="Next dhikr">' + NEXT + '</button><button type="button" class="dz-x" aria-label="Hide the dhikr">' + X + '</button><span class="dz-bar" aria-hidden="true"></span>';
        document.body.appendChild(el);
        el.querySelector(".dz-x").onclick = hide;
        el.querySelector(".dz-next").onclick = () => fill();
        el.querySelector(".dz-off").onclick = () => { on = false; store.set(KEY, false); clearTimeout(timer); hide(); };
      };
      const busy = () => { const a = document.activeElement; return document.hidden || document.querySelector(".vc-ov, .first-tips.in, .sakina-pwa-sheet, #sakinaUpdatePrompt") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
      function fill() {
        const [ar, en] = everyday[k++ % everyday.length];
        el.querySelector(".dz-tx").textContent = ar; el.querySelector(".dz-mean").textContent = en;
        const bar = el.querySelector(".dz-bar"); bar.style.animation = "none"; void bar.offsetWidth;
        bar.style.animation = calm() ? "none" : "dhikr-line " + stay() + "ms linear forwards";
        clearTimeout(hideT); hideT = setTimeout(hide, stay());
      }
      function show() { if (!el) build(); fill(); el.hidden = false; void el.offsetWidth; el.classList.add("in"); }
      function hide() { clearTimeout(hideT); if (!el || el.hidden) return; el.classList.remove("in"); setTimeout(() => { if (!el.classList.contains("in")) el.hidden = true; }, calm() ? 0 : 420); }
      const tick = () => { if (!on) return; if (busy()) { timer = setTimeout(tick, 30000); return; } show(); timer = setTimeout(tick, EVERY); };
      document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); });
      timer = setTimeout(tick, FIRST);
    })();
  }

  // "Share Sakina as a charity for them"
  document.querySelectorAll("[data-share-sadaqa]").forEach(b => b.addEventListener("click", () => {
    const data = { title: "Sakina Quran", text: "Sakina Quran: live Quran radio, beautiful recitations and the daily adhkar, free with no ads and no account. Share it as sadaqah jariyah, an ongoing charity.", url: "https://sakinaquran.net/en/" };
    if (navigator.share) { navigator.share(data).catch(() => {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(data.text + " " + data.url).then(() => {
      const label = b.textContent; b.textContent = "Link copied. Share it as sadaqah";
      setTimeout(() => { b.textContent = label; }, 2600);
    }).catch(() => {});
  }));
})();

/* English home hub (same blocks as the Arabic home, home-hub.js): the Hijri date,
   ayah of the day with Pickthall's translation, short clips and the "listening now"
   counts on the stations. Data for the ayat and clips is in #hubData, built by
   scripts/en_pages.py; clip audio comes from alquran.cloud per ayah. */
(() => {
  const $ = s => document.querySelector(s);
  let data = null;
  try { data = JSON.parse(($("#hubData") || {}).textContent || "null"); } catch (e) {}
  const store = {
    get(k, d) { try { const v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

  // 1. Date: Hijri (Umm al-Qura) and Gregorian.
  const dateEl = $("#hubDate");
  if (dateEl) try {
    const now = new Date();
    const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(now);
    const greg = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(now);
    dateEl.textContent = "";
    [[hijri.replace(/\s*AH$/, "") + " AH", "hd-h"], ["·", "hd-sep"], [greg, "hd-g"]].forEach(([t, c]) => { const s = document.createElement("span"); s.className = c; s.textContent = t; dateEl.appendChild(s); });
  } catch (e) { dateEl.textContent = ""; }

  // One player for the ayah and the clips; the radio steps back when it starts (en-radio's "play" listener).
  const audio = document.createElement("audio");
  audio.preload = "none"; audio.hidden = true; document.body.appendChild(audio);
  let queue = [], qi = 0, owner = null, onState = null;
  const setState = st => { if (onState) onState(st); };
  function playList(urls, who, cb) {
    if (onState && owner !== who) onState("idle");
    queue = urls; qi = 0; owner = who; onState = cb;
    audio.src = queue[0]; setState("playing");
    audio.play().catch(() => setState("idle"));
  }
  audio.addEventListener("ended", () => { if (++qi < queue.length) { audio.src = queue[qi]; audio.play().catch(() => {}); } else { setState("idle"); owner = null; } });
  audio.addEventListener("pause", () => { if (!audio.ended) setState("paused"); });
  audio.addEventListener("play", () => setState("playing"));
  document.addEventListener("play", e => { if (e.target !== audio && !audio.paused) audio.pause(); }, true);
  const toggleOwn = who => { if (owner !== who) return false; audio.paused ? audio.play().catch(() => {}) : audio.pause(); return true; };
  const getJSON = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

  // 2. Ayah of the day: the same fixed list as the Arabic home, one per day.
  if (data && $("#ayahDay")) {
    const day = (function () { var tz = null; try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null"); } catch (e) {} try { var p = new Intl.DateTimeFormat("en-CA", { timeZone: tz || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-"); var d = Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); if (d > 0) return d; } catch (e) {} return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60e3) / 864e5); })();
    const ay = data.ayat[day % data.ayat.length];
    $("#ayahDayRef").textContent = "Surah " + ay.name + " · ayah " + ay.a;
    $("#ayahDayText").textContent = ay.ar + " ﴿" + String(ay.a).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]) + "﴾";
    $("#ayahDayTafsir").textContent = ay.en;
    $("#ayahDayRead").href = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/surahs/" + ay.slug + "/#ayah-" + ay.a;
    const img = $("#ayahDayImg");
    if (img) {
      img.disabled = false;
      img.addEventListener("click", () => {
        img.disabled = true;
        const go = () => window.sakinaVerseCard.open({ kind: "ayah", lang: "en", surah: ay.s, ayah: ay.a, title: "Surah " + ay.name, text: ay.ar, num: ay.a, quran: true,
          ref: "Surah " + ay.name + " · ayah " + ay.a, note: String(ay.en).replace(/[\s,;:-]+$/, ""), file: "sakina-" + ay.s + "-" + ay.a,
          track: (n, p) => { if (window.sakinaTrack) window.sakinaTrack(n, Object.assign({ surah: ay.s, ayah: ay.a, lang: "en" }, p || {})); } });
        const done = () => { img.disabled = false; };
        if (window.sakinaVerseCard) { go(); done(); return; }
        const t = document.createElement("script"); t.src = "/AhmedAlsandbad/sakina/preview-dec29-adhkar/verse-card.js?v=a1940818"; t.async = true;
        t.onload = () => { done(); if (window.sakinaVerseCard) go(); };
        t.onerror = () => { done(); img.textContent = "Couldn't load it, try again"; };
        document.head.appendChild(t);
      });
    }
    const btn = $("#ayahDayPlay"); btn.disabled = false;
    const label = st => { btn.textContent = st === "playing" ? "Pause" : "Listen to the ayah"; btn.setAttribute("aria-pressed", String(st === "playing")); };
    btn.addEventListener("click", () => {
      if (toggleOwn("ayah")) return;
      btn.disabled = true;
      getJSON("https://api.alquran.cloud/v1/ayah/" + ay.s + ":" + ay.a + "/ar.alafasy")
        .then(d => { btn.disabled = false; playList([d.data.audio], "ayah", label); })
        .catch(() => { btn.disabled = false; btn.textContent = "Couldn't load it, try again"; });
    });
  }

  // 3. Short clips with a choice of four voices.
  const vbox = $("#clipVoices"), list = $("#clipList");
  if (data && vbox && list) {
    let voice = store.get("clipVoice", "ar.alafasy");
    if (!data.voices.some(v => v[0] === voice)) voice = "ar.alafasy";
    const paintVoices = () => { vbox.innerHTML = data.voices.map(v => `<button type="button" class="chip" data-voice="${v[0]}" aria-pressed="${v[0] === voice}">${v[2]}</button>`).join(""); };
    const count = c => { const n = c[4] - c[3] + 1; return n === 1 ? "1 ayah" : n + " ayat"; };
    list.innerHTML = data.clips.map(c => `<button type="button" class="hub-clip" role="listitem" data-clip="${c[0]}"><span class="hub-clip-play">${PLAY}</span><span class="hub-clip-tx"><b>${c[1]}</b><small>Surah ${c[5]} · ${count(c)}</small></span></button>`).join("");
    paintVoices();
    const mark = (id, st) => list.querySelectorAll(".hub-clip").forEach(b => {
      const on = b.dataset.clip === id && st === "playing";
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
      b.querySelector(".hub-clip-play").innerHTML = on ? PAUSE : PLAY;
    });
    vbox.addEventListener("click", e => {
      const b = e.target.closest("[data-voice]"); if (!b) return;
      voice = b.dataset.voice; store.set("clipVoice", voice); paintVoices();
    });
    list.addEventListener("click", e => {
      const b = e.target.closest("[data-clip]"); if (!b) return;
      const id = b.dataset.clip, key = "clip:" + id + ":" + voice;
      if (toggleOwn(key)) return;
      const c = data.clips.find(x => x[0] === id);
      b.disabled = true;
      getJSON("https://api.alquran.cloud/v1/surah/" + c[2] + "/" + voice + "?offset=" + (c[3] - 1) + "&limit=" + (c[4] - c[3] + 1))
        .then(d => { b.disabled = false; playList(d.data.ayahs.map(x => x.audio), key, st => mark(id, st)); })
        .catch(() => { b.disabled = false; });
    });
  }

  // 4. "Listening now" on the stations, about once a minute while the page is visible.
  const cards = document.querySelectorAll("#stations [data-st]");
  if (cards.length) {
    const FN = "https://jwkqgjhvblgocgqisdsi.supabase.co/functions/v1/listeners";
    let sid = store.get("listenSid", "");
    if (!/^[a-z0-9]{12,40}$/.test(sid)) { sid = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, "").slice(0, 20); store.set("listenSid", sid); }
    let timer = 0, fails = 0, last = "";
    const cur = () => (window.sakinaEnRadio ? window.sakinaEnRadio.station() : "");
    const word = n => n + " listening now";
    function paint(counts, total) {
      cards.forEach(b => {
        let sp = b.querySelector(".st-count");
        if (!sp) { sp = document.createElement("span"); sp.className = "st-count"; const sm = b.querySelector("small"); if (sm) sm.after(sp); else b.appendChild(sp); }
        const n = counts && counts[b.dataset.st] || 0;
        sp.hidden = n < 2; sp.textContent = n >= 2 ? word(n) : "";
      });
      const t = $("#stTotal"); if (t) { t.hidden = total < 2; t.textContent = total >= 2 ? word(total) : ""; }
    }
    function ping() {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const st = cur(); last = st;
      fetch(FN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(st ? { sid, st } : { sid }), keepalive: true })
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(d => { fails = 0; paint(d.counts || {}, d.total || 0); })
        .catch(() => { fails++; paint(null, 0); })
        .then(() => { timer = setTimeout(ping, fails ? Math.min(600e3, 60e3 * Math.pow(2, fails)) : 60e3); });
    }
    document.addEventListener("sakina:enradio", () => { if (cur() !== last) ping(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") ping(); });
    setTimeout(ping, 1500);
  }
})();
