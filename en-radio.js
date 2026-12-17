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

  let idx = Math.max(0, cards.findIndex(c => c.dataset.st === store.get("enRadio", "cairo")));
  let state = "idle", started = false, retries = 0, retryTimer = 0, tuneTimer = 0, wanted = false;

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
      loading: retries ? `Reconnecting (${retries})…` : "Connecting…",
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
        artwork: [{ src: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-512.png", sizes: "512x512", type: "image/png" }] });
    } catch (e) {}
  }

  function play() {
    clearTimeout(retryTimer);
    wanted = true; started = true;
    // Live streams: always reconnect to the live edge instead of resuming old buffer.
    audio.src = cards[idx].dataset.stream;
    paint("loading"); meta();
    document.querySelectorAll("audio,video").forEach(m => { if (m !== audio && !m.paused) m.pause(); });
    const p = audio.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === "NotAllowedError") { wanted = false; paint("idle"); } });
  }

  function stop() {
    wanted = false; clearTimeout(retryTimer); retries = 0;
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

  audio.addEventListener("playing", () => { retries = 0; paint("playing"); });
  audio.addEventListener("waiting", () => { if (wanted) paint("loading"); });
  audio.addEventListener("pause", () => { if (state === "playing" && !audio.ended) { wanted = false; paint("idle"); } });
  audio.addEventListener("error", () => {
    if (!wanted || !audio.getAttribute("src")) return;
    if (retries < 3) {
      retries++; paint("loading");
      retryTimer = setTimeout(() => { if (wanted) { audio.src = cards[idx].dataset.stream; audio.play().catch(() => {}); } }, 1500 * retries);
    } else { wanted = false; paint("error"); }
  });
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
      put();
    };
    const move = step => { di = (di + step + list().length) % list().length; put(); };
    $("#dhikrPrev").addEventListener("click", () => move(-1));
    $("#dhikrNext").addEventListener("click", () => move(1));
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 60000);
    setInterval(() => { if (!document.hidden && !calm()) move(1); }, 15000);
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
