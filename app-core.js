"use strict";
(() => {
const { STATIONS, RUQYAH_RECITERS, RUQYAH_SURAS, RUQYAH_TEXT, ADHKAR, CITIES, PRAYERS } = window.SAKINA;
const API = "https://mp3quran.net/api/v3/";

const track = (n, p) => { if (window.sakinaTrack) window.sakinaTrack(n, p); };
const reducedMotion = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollBehavior = () => reducedMotion() ? "auto" : "smooth";
/* Zero-result searches: send area + term length only, never the raw query.
   Reciter/surah names are not personal data, but a search box can receive
   anything (a pasted phone number, a name), so the conservative choice is to
   not send text at all. Trade-off: we learn that an area fails and roughly how
   long the terms are, but not which name is missing/misspelled — fixing a
   specific gap needs on-site reproduction instead of the event payload.
   Debounced 1.2s and deduped per area+query (query kept locally only, for the
   dedupe key) so typing through a transient zero state does not fire. */
const failedSearchSeen = new Set(), failedSearchTimers = {};
function noteSearchResults(area, query, count) {
  const q = (query || "").trim();
  clearTimeout(failedSearchTimers[area]);
  if (q.length < 2 || count > 0) return;
  failedSearchTimers[area] = setTimeout(() => {
    const key = area + "|" + q.toLowerCase();
    if (failedSearchSeen.has(key)) return;
    failedSearchSeen.add(key);
    track("search_no_results", { area, term_length: q.length });
  }, 1200);
}
/* ---------- utils ---------- */
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
/* Per-surah API caches (Quran text, tafsir) are kept as a small LRU so localStorage does not grow
   without bound; if the quota is still hit, refetchable caches are dropped and the write retried so
   preferences always save. */
const LRU_PREFIXES = ["c:qread:", "c:tafsir:"], LRU_MAX = 20;
const isQuotaError = e => !!e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
function lsKeys(prefix) {
  const out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("sakina:" + prefix)) out.push(k.slice(7)); } } catch (e) {}
  return out;
}
function lruIndex(prefix) {
  const idxKey = "sakina:lru:" + prefix;
  try { const v = JSON.parse(localStorage.getItem(idxKey)); if (Array.isArray(v)) return v; } catch (e) {}
  // First run: seed the index from entries already stored, oldest first.
  return lsKeys(prefix).map(k => { let ts = 0; try { ts = JSON.parse(localStorage.getItem("sakina:" + k)).t || 0; } catch (e) {} return [k, ts]; })
    .sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
function lruTouch(k) {
  const prefix = LRU_PREFIXES.find(p => k.startsWith(p)); if (!prefix) return;
  const idx = lruIndex(prefix).filter(x => x !== k); idx.push(k);
  while (idx.length > LRU_MAX) { const old = idx.shift(); try { localStorage.removeItem("sakina:" + old); } catch (e) {} }
  try { localStorage.setItem("sakina:lru:" + prefix, JSON.stringify(idx)); } catch (e) {}
}
function evictCaches(prefixes) {
  prefixes.forEach(prefix => { lsKeys(prefix).forEach(k => { try { localStorage.removeItem("sakina:" + k); } catch (e) {} });
    try { localStorage.removeItem("sakina:lru:" + prefix); } catch (e) {} });
}
/* Dec 31 (his ask: each visitor keeps their own followed reciters, ribbons and place on their phone): everything lives
   in this browser's localStorage. The first time something of theirs is saved, ask the browser to keep the site's
   storage when space runs low (granted quietly where it can be, e.g. an installed app or a site used often). */
const KEEP_KEYS = /^(favorites|ayahMarks|lastRead|mushafPage|lastRec|lastQueue|lastItem|qdays|adhFav|readBack|history)/;
function askKeep() {
  if (askKeep.done) return; askKeep.done = 1;
  try { const s = navigator.storage; if (s && s.persisted && s.persist) s.persisted().then(p => { if (!p) s.persist().catch(() => {}); }).catch(() => {}); } catch (e) {}
}
const store = {
  get(k, d) { try { const v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) {
    let raw; try { raw = JSON.stringify(v); } catch (e) { return; }
    const put = () => { localStorage.setItem("sakina:" + k, raw); return true; };
    let ok = false;
    try { ok = put(); }
    catch (e) {
      if (!isQuotaError(e)) return;
      evictCaches(LRU_PREFIXES);
      try { ok = put(); }
      catch (e2) {
        if (!isQuotaError(e2)) return;
        evictCaches(["c:", "pt:"]); // everything else that is refetchable from the network
        try { ok = put(); } catch (e3) { return; }
      }
    }
    if (ok) { lruTouch(k); if (KEEP_KEYS.test(k)) askKeep(); }
  },
  del(k) { try { localStorage.removeItem("sakina:" + k); } catch (e) {} }
};
const AR = "٠١٢٣٤٥٦٧٨٩";
const ard = s => String(s).replace(/\d/g, d => AR[d]);
const fmt = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return ard((h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0")); };
const SPELL = { "قرءان": "قران", "قراءن": "قران", "سكنيه": "سكينه", "koran": "quran", "quraan": "quran", "azkar": "adhkar", "athkar": "adhkar", "roqya": "ruqyah", "ruqya": "ruqyah", "sakinah": "sakina" };
const norm = s => (s || "").toLowerCase().replace(/['\u2019]/g, "").replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().split(" ").map(w => SPELL[w] || w).join(" ");
const tight = s => norm(s).replace(/\s+/g, "");
/* Row 84 (review, Dec 27): names from the audio library come joined («عبدالباسط عبدالصمد»); shown with the space
   people write («عبد الباسط عبد الصمد»). Display only: matching and saved data keep the library's spelling. */
const spName = t => String(t == null ? "" : t).replace(/(^|[\s،·(])عبد(?=ال)/g, "$1عبد ");
/* search: every word must appear; spaces and leading "ال" are ignored ("عبدالباسط" = "عبد الباسط") */
function matches(q, hay) {
  if (!q) return true;
  const n = norm(hay), t = n.replace(/\s+/g, "");
  if (t.includes(q.replace(/\s+/g, ""))) return true;
  return q.split(" ").every(w => n.includes(w) || t.includes(w) || (w.startsWith("ال") && w.length > 3 && t.includes(w.slice(2))));
}
const sortKey = name => tight(name).replace(/^ال/, "");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const idle = f => ("requestIdleCallback" in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 800));
/* the day follows the prayer city's time zone when one is saved, so counters start again at the city's
   midnight (specialist review); seo-core.js uses the same rule for the adhkar pages */
const todayKey = () => { const d = new Date(); let tz = null; try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null"); } catch (e) {}
  if (tz) try { const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(d).forEach(x => { p[x.type] = x.value; }); if (p.year) return p.year + "-" + (+p.month) + "-" + (+p.day); } catch (e) {}
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
let toastT, toastQueued = null;
/* HIG Wave 1: #toast is hidden behind mushaf immersion, so a toast raised
   there was lost. Queue the latest one and show it on exit instead. */
/* row 86 (Dec 30): a toast can carry «تراجع»; it then stays a little longer and takes taps */
function toast(msg, undo) {
  if (document.body.classList.contains("mr-immersive")) { toastQueued = msg; return; }
  const t = $("#toast"); if (!t) return;
  t.textContent = msg; t.classList.toggle("has-undo", !!undo);
  if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "toast-undo"; b.textContent = "تراجع";
    b.onclick = () => { clearTimeout(toastT); t.classList.remove("show", "has-undo"); try { undo(); } catch (e) {} }; t.append(" ", b); }
  t.classList.add("show"); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show", "has-undo"), undo ? 5000 : 2400);
}
new MutationObserver(() => {
  if (toastQueued && !document.body.classList.contains("mr-immersive")) {
    const m = toastQueued; toastQueued = null; toast(m);
  }
}).observe(document.body, { attributes: true, attributeFilter: ["class"] });

const favs = store.get("favorites", {});
let radioFavOnly = false, recFavOnly = false, recFilter = "all";
function isFavorite(kind, id) { return Array.isArray(favs[kind]) && favs[kind].includes(String(id)); }
function favoriteButton(kind, id, name) {
  const on = isFavorite(kind, id);
  return `<button class="fav-btn" data-fav-kind="${kind}" data-fav-id="${esc(id)}" aria-pressed="${on}" aria-label="${on ? "إزالة" : "إضافة"} ${esc(name)} ${on ? "من" : "إلى"} المفضلة" title="${on ? "إزالة من المفضلة" : "إضافة للمفضلة"}"><svg viewBox="0 0 24 24" width="20" height="20" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg></button>`;
}
function toggleFavorite(kind, id, quiet) {
  const items = Array.isArray(favs[kind]) ? favs[kind] : [], was = items.includes(String(id));
  favs[kind] = was ? items.filter(x => x !== String(id)) : [...items, String(id)];
  store.set("favorites", favs);
  /* row 86: taking something out of the favourites can be undone for a few seconds */
  if (was && !quiet) toast("اتشالت من المفضلة", () => {
    if (!isFavorite(kind, id)) toggleFavorite(kind, id, true);
    document.querySelectorAll(`[data-fav-kind="${kind}"][data-fav-id="${String(id).replace(/"/g, "")}"]`).forEach(b => b.setAttribute("aria-pressed", "true"));
    try { refreshShelves(); renderRecs(); } catch (e) {}
    document.dispatchEvent(new CustomEvent("sakina:favchange", { detail: { kind, id } }));
  });
}
/* Cached JSON. A stale copy is returned at once and refreshed in the
   background for next time, so the reciters and radios lists open instantly
   on every visit after the first (only the very first visit waits). */
const jsonInflight = {};
function fetchJSON(url, cacheKey) {
  if (jsonInflight[url]) return jsonInflight[url];
  return jsonInflight[url] = fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => { if (cacheKey) store.set(cacheKey, { t: Date.now(), d }); return d; })
    .finally(() => { delete jsonInflight[url]; });
}
async function getJSON(url, cacheKey, maxAgeH) {
  if (cacheKey) {
    const c = store.get(cacheKey, null);
    if (c && c.d) {
      lruTouch(cacheKey);
      if (Date.now() - c.t >= maxAgeH * 3600e3) fetchJSON(url, cacheKey).catch(() => {});
      return c.d;
    }
  }
  return fetchJSON(url, cacheKey);
}
/* Warm the reciters and radios lists while the home page is idle, so the
   Quran tab and the radios list open without waiting on the network. */
(window.requestIdleCallback || (f => setTimeout(f, 2500)))(() => {
  if (!navigator.onLine || (navigator.connection && navigator.connection.saveData)) return;
  [["reciters?language=ar", "c:reciters"], ["suwar?language=ar", "c:suwar"], ["radios?language=ar", "c:radios"]].forEach(([q, k]) => {
    if (!store.get(k, null)) fetchJSON(API + q, k).catch(() => {});
  });
}, { timeout: 6000 });

const monogram = name => (name.replace(/^(ال)/, "").trim()[0] || "");
/* A real face when we have a verified photo, otherwise nothing: the single-letter circles read
   as a template (Dec 23, «مفيش فيه روح»). */
const recFace = id => (id && REC_PHOTOS[id]) ? `<span class="medal av av-photo"><img src="/reciters/photos/sm/${REC_PHOTOS[id]}.webp" alt="" loading="lazy" decoding="async" width="44" height="44"></span>` : "";
const avatarHue = id => [152, 168, 38, 196, 130, 24, 180, 46][Math.abs(+id || 0) % 8];
const CHECK_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="اكتمل"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const IC = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  load: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke-dasharray="30 60"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></circle></svg>',
  arrow: '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',
  radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="3"/><path d="m7 8 9-4.5"/><circle cx="8.5" cy="14" r="2.5"/><path d="M14 12.5h3.5M14 15.5h3.5"/></svg>'
};

/* ---------- environment ---------- */
(function () {
  let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed || !/^https?:$/.test(location.protocol)) {
    const w = $("#warn"); w.hidden = false;
    w.innerHTML = "<b>الصوت لن يعمل هنا.</b> هذه معاينة فقط. افتح الموقع من رابطه في Safari أو Chrome.";
  }
})();

/* =========================================================
   PLAYER ENGINE
   item = { kind:"live"|"file", key, title, sub, eyebrow, url }
   ========================================================= */
const audio = $("#audio");
const P = { cur: null, queue: [], qi: 0, loop: false, want: false, retries: 0, stallT: null, state: "idle", onEnd: null, sleepEnd: 0, sleepT: null, sleepAtEnd: false };
/* Repeat-one-surah: persisted preference, file playback only (never live radio).
   Shared key with the SEO page player (seo-core.js) so the choice follows the user. */

/* Gapless layer (Dec 27, his ask: no audible interruption at all, not just
   reconnect-after-silence). While a live station plays, a second muted
   connection to the same station (the qurango mirror where one exists)
   runs hot beside it; the moment the main clock stalls or waits, sound
   crossfades to the standby in ~250 ms while the main connection
   reconnects underneath, then crossfades back. Cost, honestly: live radio
   uses roughly double data while it plays (skipped on Data Saver). A total
   network loss still silences both — nothing can play what never arrives —
   but a single dropped/flaky connection no longer reaches the ear.
   For recordings the same element preloads the next surah so the queue
   advances without a loading gap. */
/* Dec 29 echo fix: iOS Safari IGNORES volume (read-only, hardware buttons only),
   so volume=0 left the standby fully audible on iPhone = echo. muted is the
   only reliable silence there. Exactly one element is ever unmuted. */
/* Dec 29 (row 107, his iPhone: echo then drop-outs): on iPhone and iPad (Safari and the installed app) the station plays
   on ONE connection. A second element started by script without his tap can be paused by iOS the moment it is unmuted,
   and two streams at once halve a weak phone connection; both showed up as drop-outs. There a stall waits longer and
   reconnects the one stream instead. Elsewhere the muted standby stays, armed only after the station has played a few
   seconds, and never on Save-Data or a slow connection. */
const IOS_AUDIO = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const slowNet = () => { try { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ""))); } catch (e) { return false; } };
const sb = new Audio(); sb.preload = "auto"; sb.playsInline = true; sb.volume = 0; sb.muted = true;
let sbAudible = false, sbArmedFor = "", sbArmT = null, sbRampT = null, sbVol = 1, sbRaceWon = false, lastConnectMs = null;
let wasPlaying = false, gapStart = 0, lastGapMs = null, sbSwitches = 0, nextPreloaded = "";
function sbUrl(u) {
  if (u.includes("backup.qurango.net")) return u.replace("backup.qurango.net", "qurango.net");
  if (u.includes("://qurango.net")) return u.replace("://qurango.net", "://backup.qurango.net");
  return u + (u.includes("?") ? "&" : "?") + "sb=1";
}
function standbyOff() {
  clearTimeout(sbArmT); clearInterval(sbRampT); sbAudible = false; sbRaceWon = false; sbArmedFor = ""; nextPreloaded = "";
  sb.muted = true; sb.volume = 0;
  try { sb.pause(); sb.removeAttribute("src"); sb.load(); } catch (e) {}
  if (audio.muted && !P.userMuted) audio.muted = false;
}
function armStandby() {
  if (!P.want || !P.cur || P.cur.kind !== "live" || IOS_AUDIO || slowNet()) return;
  const key = playbackEpoch + ":" + P.cur.url;
  if (sbArmedFor === key && !sb.paused) return;
  sbArmedFor = key; sb.muted = !sbAudible; sb.volume = sbAudible ? sbVol : 0; sb.src = sbUrl(P.cur.url);
  const pr = sb.play(); if (pr) pr.catch(() => {});
}
function rampVol(el, to, done) {
  const from = el.volume, t0 = Date.now();
  const step = () => { const k = Math.min(1, (Date.now() - t0) / 250);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) sbRampT = setTimeout(step, 25); else if (done) done(); };
  step();
}
function tryStandbyCover() {
  if (sbAudible) return true;
  if (!P.cur || P.cur.kind !== "live" || IOS_AUDIO || sb.paused || sb.readyState < 3) { armStandby(); return false; }
  if (!gapStart) gapStart = Date.now();
  sbVol = audio.volume || sbVol || 1; sbAudible = true; sbSwitches++;
  lastGapMs = Date.now() - gapStart; gapStart = 0;
  /* instant muted swap, never a crossfade: two audible copies = echo */
  audio.muted = true; sb.volume = sbVol; sb.muted = !!P.userMuted;
  paint("playing");
  return true;
}
function standbyHandBack() {
  if (!sbAudible || sbRaceWon) return;
  sbAudible = false; sb.muted = true; sb.volume = 0; audio.muted = !!P.userMuted; audio.volume = sbVol;
}
function preloadNext() {
  if (!P.cur || P.cur.kind !== "file") return;
  const nx = P.queue[P.qi + 1] || (P.loop && P.queue.length > 1 ? P.queue[0] : null) || surahNeighbour(P.cur, 1);
  if (!nx || !nx.url || nx.url === nextPreloaded || nx.url === P.cur.url) return;
  nextPreloaded = nx.url; sb.muted = true; sb.volume = 0; sb.src = nx.url; try { sb.load(); } catch (e) {}
}
function raceCheck() {
  if (!P.want || !P.cur || P.cur.kind !== "live" || sbAudible || wasPlaying) return;
  if (!sb.paused && sb.readyState >= 3 && (audio.paused || audio.readyState < 3)) {
    sbRaceWon = true; wasPlaying = true;
    lastConnectMs = Date.now() - (P.loadAt || Date.now());
    tryStandbyCover(); paint("playing");
  }
}
/* row 107: the backup no longer races the station from the first second, so it never "wins" and keeps the main one out */
let repeatOne = store.get("repeatOne", false) === true;
function paintRepeat() {
  const b = $("#shRepeat"); if (!b) return;
  b.hidden = !P.cur || P.cur.kind !== "file";
  b.setAttribute("aria-pressed", String(repeatOne));
}
/* Surah number for file items that are a single surah (quran queue, ruqyah,
   before-sleep, sadaqa Fatiha); 0 for live radio and adhkar audio. Gates the
   player-sheet «نص السورة» button (Phase D, player-text.js). */
function surahNumOf(it) {
  if (!it || it.kind !== "file") return 0;
  let n = Number(it.n) || 0;
  if (!(n >= 1 && n <= 114)) {
    const m = String(it.key || "").match(/^(?:q:[^:]+|r|sleep):(\d{1,3})$/);
    if (m) n = Number(m[1]);
    else if (it.key === "fatiha:sadaqa") n = 1;
  }
  return n >= 1 && n <= 114 ? n : 0;
}

function setMeta(it) {
  if (it.key && it.key.startsWith("rad:")) { it.title = (it.title || "").replace(/\*/g, "").replace(/\s+/g, " ").trim(); it.eyebrow = "الإذاعات والقرّاء"; }
  /* The bar shows only once something has played in this visit (his ask, Dec 24): restoring the last item at start-up keeps it hidden. */
  try { if (sessionStorage.getItem("sakina:played")) document.body.classList.remove("player-idle"); } catch (e) {}
  // Resolve artwork before the title observers run, even on a cold start.
  const portrait = trackPortrait(it);
  const photo = portrait ? "/reciters/photos/" + portrait + ".webp" : "";
  const sh = $("#sheet"); if (photo) sh.dataset.photo = photo; else delete sh.dataset.photo;
  $("#capTitle").textContent = it.title;
  $("#capSub").textContent = spName(it.sub);
  /* one live sign in the full player: the red "مباشر" badge; the eyebrow keeps the country and a sub that only says "live" is left out */
  const isLive = it.kind === "live"; sh.dataset.kind = it.kind || "";
  $("#shEyebrow").textContent = isLive ? (it.eyebrow || "").replace(/^بث مباشر\s*·\s*/, "") : (it.eyebrow || "");
  $("#shTitle").textContent = it.title;
  $("#shSub").textContent = isLive && /^\s*بث مباشر\s*$/.test(it.sub || "") ? "" : spName(it.sub);
  if (it.kind === "live") {
    $("#heroEyebrow").textContent = it.eyebrow || "بث مباشر";
    $("#heroTitle").textContent = it.title;
    $("#heroSub").textContent = it.sub;
  }
  /* Audit T-08: the page keeps its own title; the tab shows what plays only while it plays (below). */
  try { sheetDecor(it); } catch (e) {}
  if ("mediaSession" in navigator && !window.__sakinaLockArt) try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: it.title, artist: it.sub, album: "سكينة",
      artwork: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icon-512.png", sizes: "512x512", type: "image/png" }] });
  } catch (e) {}
}

/* Player sheet like a music app (Dec 24, his ask: a player like Spotify): a heart by the title,
   and the sheet takes the colour of what plays. */
const SHEET_TINT = { cairo: "#a66a1c", riyadh: "#2f7a52", abudhabi: "#3d6f8e", sharjah: "#8a4a63", makkah: "#4b5d8f", mecca: "#5b5a2e", oman: "#9a3f33", zitouna: "#3f6b67", roqiah: "#5f5486" };
function sheetFavOf(it) {
  if (!it || !it.key) return null;
  if (it.key.startsWith("st:")) return { kind: "station", id: it.key.slice(3) };
  if (it.key.startsWith("rad:")) return { kind: "radio", id: it.key.slice(4) };
  if (it.rec != null) return { kind: "reciter", id: String(it.rec) };
  /* finding 58: a surah started from a place that did not carry the reciter's id still gets its heart, found by name */
  if (it.kind === "file" && it.sub && typeof RECITERS !== "undefined" && RECITERS.length) { const r = RECITERS.find(x => x.name === it.sub); if (r) return { kind: "reciter", id: String(r.id) }; }
  return null;
}
function sheetDecor(it) {
  const sh = $("#sheet"), fav = $("#shFav"); if (!sh) return;
  let tint = "";
  if (it && it.key && it.key.startsWith("st:")) tint = SHEET_TINT[it.key.slice(3)] || "";
  if (!tint && it && it.key) { let h = 0; for (const ch of it.key) h = (h * 31 + ch.charCodeAt(0)) % 360; tint = "hsl(" + h + " 38% 34%)"; }
  sh.style.setProperty("--tint", tint || "#2f6b5a");
  const f = sheetFavOf(it);
  if (fav) {
    fav.hidden = !f;
    if (f) { const on = isFavorite(f.kind, f.id); fav.setAttribute("aria-pressed", String(on)); fav.setAttribute("aria-label", (on ? "إزالة " : "إضافة ") + (it.title || "") + (on ? " من المفضلة" : " إلى المفضلة")); }
  }
}
if ($("#shFav")) $("#shFav").addEventListener("click", () => {
  const f = sheetFavOf(P.cur); if (!f) return;
  toggleFavorite(f.kind, f.id); sheetDecor(P.cur);
  const on = isFavorite(f.kind, f.id);
  $$('[data-fav-kind="' + f.kind + '"][data-fav-id="' + f.id + '"]').forEach(b => { b.setAttribute("aria-pressed", String(on)); const sv = b.querySelector("svg"); if (sv) sv.setAttribute("fill", on ? "currentColor" : "none"); });
  try { refreshShelves(); } catch (e) {}
  toast(on ? "اتضافت للمفضلة" : "اتشالت من المفضلة");
  track("sheet_fav", { kind: f.kind, on: on });
});


/* Dec 27 (row 68): a slow start says so in steps while loading goes on behind: a quiet sign at 3 s, «بتتحمّل» at 8 s,
   and at 15 s a hint to try again or pick another reciter */
let slowT = [], slowKey = "";
function slowLoad(st) {
  const k = P.cur ? (P.cur.key || P.cur.url || "") : "";
  if (st !== "loading" || k !== slowKey) {
    slowT.forEach(clearTimeout); slowT = []; delete document.documentElement.dataset.slow;
    const cs = document.getElementById("capSub"), ss = document.getElementById("shSub");
    [cs, ss].forEach(e => { if (e && e.dataset.slowWas != null) { e.textContent = e.dataset.slowWas; delete e.dataset.slowWas; } });
    slowKey = "";
  }
  if (st !== "loading" || slowKey || !P.cur) return;
  slowKey = k;
  const live = P.cur.kind === "live" || /^(st|rad):/.test(k);
  const say = t => ["capSub", "shSub"].forEach(id => { const e = document.getElementById(id); if (!e) return; if (e.dataset.slowWas == null) e.dataset.slowWas = e.textContent; e.textContent = t; });
  slowT.push(setTimeout(() => { document.documentElement.dataset.slow = "1"; }, 3000));
  slowT.push(setTimeout(() => { document.documentElement.dataset.slow = "2"; say(live ? "البث بيتحمّل، لحظات…" : "التلاوة بتتحمّل، لحظات…"); }, 8000));
  slowT.push(setTimeout(() => { document.documentElement.dataset.slow = "3"; say(live ? "التحميل بطيء. لسه بنحاول، أو جرّب إذاعة تانية" : "التحميل بطيء. لسه بنحاول، أو جرّب قارئ تاني"); }, 15000));
}
function paint(st) {
  if (st === "loading" && sbAudible) st = "playing";
  P.state = st;
  try { if ("mediaSession" in navigator) navigator.mediaSession.playbackState = st === "playing" || st === "loading" ? "playing" : "paused"; } catch (e) {}
  slowLoad(st);
  /* review finding 1 (Dec 27): a shared link cues the item with «اضغط للتشغيل»; once it plays the line is the item's own again */
  if (st !== "idle" && P.cur) { const cs = document.getElementById("capSub"); if (cs && /^اضغط للتشغيل · /.test(cs.textContent)) cs.textContent = P.cur.sub || ""; }
  if (document.documentElement.dataset.player !== st) document.documentElement.dataset.player = st;
  const icon = st === "playing" ? IC.pause : st === "loading" ? IC.load : IC.play;
  const label = st === "playing" ? "إيقاف" : st === "error" ? "إعادة المحاولة" : "تشغيل";
  for (const id of ["#capBtn", "#shPlay"]) { $(id).innerHTML = icon; $(id).setAttribute("aria-label", label); }
  const cur = P.cur, live = cur && cur.kind === "live";
  // hero reflects live radio only
  const heroOn = live;
  $("#heroBtn").innerHTML = heroOn ? icon : IC.play;
  $("#heroBtn").setAttribute("aria-label", heroOn && st === "playing" ? "إيقاف الإذاعة" : "تشغيل الإذاعة");
  $("#heroAction").textContent = heroOn && st === "playing" ? "إيقاف الإذاعة" : heroOn && st === "loading" ? "جارٍ الاتصال…" : "تشغيل الإذاعة";
  $("#heroBtn").setAttribute("aria-busy", heroOn && st === "loading" ? "true" : "false");
  /* Dec 31 review: the radio set stays while a playing station reconnects or switches to the next one, so the
     station arrows don't vanish mid-switch and the box doesn't jump; it still leaves on stop, error or a surah */
  $("#hero").classList.toggle("playing", heroOn && (st === "playing" || (st === "loading" && $("#hero").classList.contains("playing"))));
  const hs = $("#heroStatus");
  if (heroOn) {
    hs.className = "status" + (st === "playing" ? " live" : st === "error" ? " err" : "");
    hs.textContent = { idle: "متوقف", loading: P.waitNet ? "انقطع البث مؤقتًا، نحاول إعادة الاتصال…" : P.retries ? `جارٍ إعادة الاتصال (${ard(P.retries)})…` : "جارٍ الاتصال…", playing: "على الهواء الآن", error: "تعذّر التشغيل. تحقق من الإنترنت" }[st];
    $("#retryBtn").hidden = st !== "error";
  } else { hs.className = "status"; hs.textContent = "جاهز"; $("#retryBtn").hidden = true; }
  $("#sheet").classList.toggle("playing", st === "playing");
  // highlight rows
  $$("[data-key].on").forEach(e => { e.classList.remove("on"); const i = e.querySelector(".pi"); if (i) i.innerHTML = IC.play; });
  /* Every toggle surface mirrors the player, not just its icon: pressed
     state for assistive tech and a play/pause verb in the accessible name.
     The base label is stashed once (data-play-label) so تشغيل↔إيقاف swaps
     never accumulate. Station tiles carry the verb in an .sr-only span. */
  $$("[data-key][aria-pressed]").forEach(e => {
    e.setAttribute("aria-pressed", "false");
    if (e.dataset.playLabel) e.setAttribute("aria-label", e.dataset.playLabel);
    const sr = e.querySelector(".sr-only"); if (sr && /^(تشغيل|إيقاف) /.test(sr.textContent)) sr.textContent = "تشغيل ";
  });
  if (cur) $$(`[data-key="${CSS.escape(cur.key)}"]`).forEach(e => {
    e.classList.add("on"); const i = e.querySelector(".pi"); if (i) i.innerHTML = icon;
    e.setAttribute("aria-pressed", String(st === "playing" || st === "loading"));
    const base = e.dataset.playLabel || e.getAttribute("aria-label");
    if (base) { e.dataset.playLabel = base.replace(/^إيقاف /, "تشغيل ");
      e.setAttribute("aria-label", st === "playing" ? e.dataset.playLabel.replace(/^تشغيل /, "إيقاف ") : e.dataset.playLabel); }
    const sr = e.querySelector(".sr-only");
    if (sr && /^(تشغيل|إيقاف) /.test(sr.textContent)) sr.textContent = st === "playing" ? "إيقاف " : "تشغيل ";
  });
  // sheet controls
  $("#seek").hidden = live || !cur; $("#liveBadge").hidden = !live;
  /* row 81 (Dec 28): «مباشر» only once the stream plays; while it connects the badge says so */
  { const lb = $("#liveBadge"), wait = live && st === "loading"; lb.textContent = wait ? (P.retries ? "جارٍ إعادة الاتصال…" : "جارٍ الاتصال…") : "مباشر"; lb.classList.toggle("is-wait", wait); }
  /* a main station can step to the previous or next station from the player */
  const onStation = !!(live && cur && /^st:/.test(cur.key));
  $("#shPrev").hidden = $("#shNext").hidden = (live && !onStation) || !cur;
  $("#rate").closest(".field").hidden = live || !cur;
  $("#sleepSel option[value=\"-1\"]").disabled = live || !cur;
  if (live && $("#sleepSel").value === "-1") $("#sleepSel").value = "0";
  $("#shPrev").disabled = !(P.qi > 0 && P.queue.length > 1) && !surahNeighbour(cur, -1);
  $("#shNext").disabled = !(P.qi < P.queue.length - 1 || P.loop) && !surahNeighbour(cur, 1);
  if (onStation) { $("#shPrev").disabled = $("#shNext").disabled = false; $("#shPrev").setAttribute("aria-label", "الإذاعة السابقة"); $("#shNext").setAttribute("aria-label", "الإذاعة التالية"); }
  else { $("#shPrev").setAttribute("aria-label", "السابق"); $("#shNext").setAttribute("aria-label", "التالي"); }
  $("#sheet").classList.toggle("on-station", onStation);
  $("#shBack").hidden = $("#shFwd").hidden = live || !cur;
  /* Lock screen / notification: offer previous and next only when they do something, so
     live radio shows play/pause alone and the first surah has no dead «previous». */
  if ("mediaSession" in navigator) try {
    navigator.mediaSession.setActionHandler("nexttrack", onStation ? () => stStep(1) : cur && !live && !$("#shNext").disabled ? () => next() : null);
    navigator.mediaSession.setActionHandler("previoustrack", onStation ? () => stStep(-1) : cur && !live && !$("#shPrev").disabled ? prev : null);
  } catch (e) {}
  paintRepeat();
  const textBtn = $("#shTextBtn"); if (textBtn) textBtn.hidden = !surahNumOf(cur);
  const stageBtn = $("#shStageBtn"); if (stageBtn) stageBtn.hidden = !surahNumOf(cur);
  const nextIt = P.queue[P.qi + 1] || (P.loop && P.queue.length > 1 ? P.queue[0] : null);
  $("#shQueue").textContent = P.queue.length > 1 ? `${ard(P.qi + 1)} من ${ard(P.queue.length)} في القائمة` + (nextIt && nextIt !== cur ? ` · التالي: ${nextIt.title}` : "") : "";
  /* Ruqyah status must not stay «التلاوة تعمل الآن» after switching to
     radio/another surah: it describes the ruqyah queue only. */
  if (cur && cur.key.startsWith("r:")) {
    $("#rStatus").textContent = {loading:"جارٍ تحميل التلاوة…", playing:"التلاوة تعمل الآن", idle:"التلاوة متوقفة", error:"تعذّر تشغيل التلاوة. تحقق من الإنترنت أو اختر قارئًا آخر."}[st] || "";
  } else $("#rStatus").textContent = "";
  if (!cur || !cur.ctx) $("#rProg").hidden = true;
  rLine();
  paintPlayButtons(st);
  /* Audit part 2, §27 (Dec 25): calm, specific messages with a way forward. */
  if (st === "error" && cur) toast(!navigator.onLine ? "لا يوجد اتصال بالإنترنت الآن. سنكمل التشغيل تلقائيًا عند عودته."
    : live ? "انقطع البث مؤقتًا. اضغط «إعادة المحاولة» أو اختر إذاعة أخرى." : "تعذّر تشغيل التلاوة الآن. اضغط زر التشغيل لإعادة المحاولة أو اختر قارئًا آخر.");
  paintContinue(st);
  renderQueue();
  Wave.sync();
}
/* Continue-listening card mirrors the player when it is the same item:
   pause icon + «يُشغَّل الآن» + equalizer while playing, live progress via
   timeupdate. Tapping it while playing pauses (see #recShelves handler). */
/* Named play buttons outside the dock/sheet (ruqyah, adhkar audio, sleep
   surahs, sadaqa Fatiha, Friday Kahf, play-from-first, resume-surah) used
   to keep their «تشغيل…» label while playing — and two of them restarted
   from zero on the second tap instead of pausing. They all mirror paint()
   now: pause verb + aria-pressed while their item is the player's. */
function paintPlayButtons(st) {
  const cur = P.cur, playing = st === "playing" || st === "loading";
  /* reciter cards: the voice now playing shows a pause badge */
  $$(".rec-card[data-play-rec]").forEach(c => {
    const on = !!(cur && playing && cur.rec === +c.dataset.playRec);
    if (c.classList.contains("is-playing") === on) return;
    c.classList.toggle("is-playing", on);
    const badge = c.querySelector(".rec-play-badge"); if (badge) badge.innerHTML = on ? IC.pause : IC.play;
    c.setAttribute("aria-label", (on ? "إيقاف " : "تشغيل ") + (c.querySelector("b") || {}).textContent);
  });
  const set = (sel, mine, idleLabel, playLabel) => {
    const b = $(sel); if (!b) return;
    b.setAttribute("aria-pressed", String(!!(mine && playing)));
    b.textContent = mine && playing ? playLabel : mine && st === "idle" && cur ? idleLabel.replace(/^تشغيل|^استمع/, "استكمل") : idleLabel;
  };
  set("#rPlay", !!(cur && cur.ctx), "تشغيل الرقية", "إيقاف الرقية");
  set("#sleepPlay", !!(cur && String(cur.key).startsWith("sleep:")), "تشغيل السور", "إيقاف السور");
  set("#fatihaBtn", !!(cur && cur.key === "fatiha:sadaqa"), "استمع إلى الفاتحة", "إيقاف الفاتحة");
  set("#fridayListen", !!(cur && cur.key === "friday:kahf:husary"), "استمع للكهف · الحصري", "إيقاف الكهف");
  const adh = $("#adhAudioPlay");
  if (adh) {
    const mine = !!(cur && String(cur.key).startsWith("adhkar:"));
    adh.setAttribute("aria-pressed", String(mine && playing));
    adh.innerHTML = (mine && playing ? IC.pause : IC.play) + " " +
      (mine && playing ? "إيقاف" : mine && st === "idle" ? "استكمل الاستماع" : "استمع الآن");
    const svg = adh.querySelector("svg"); if (svg) { svg.setAttribute("width", "14"); svg.setAttribute("height", "14"); }
  }
  /* play-from-first / resume-surah toggle the surah they name (playSura),
     so their label follows that surah, not just any playback. */
  const from1 = $("#playFrom1");
  if (from1 && curMoshaf) {
    const mine = !!(cur && cur.key === `q:${curMoshaf.id}:${curMoshaf.list[0]}`);
    from1.setAttribute("aria-pressed", String(mine && playing));
    if (mine && playing) from1.textContent = "إيقاف " + (SUWAR[curMoshaf.list[0]] || "");
    else if (from1.dataset.idleLabel) from1.textContent = from1.dataset.idleLabel;
  }
  const rb = $("#resumeBtn");
  if (rb && curMoshaf && rb.dataset.sura) {
    const mine = !!(cur && cur.key === `q:${curMoshaf.id}:${rb.dataset.sura}`);
    rb.setAttribute("aria-pressed", String(mine && playing));
    rb.textContent = (mine && playing ? "إيقاف سورة " : "تابع من سورة ") + (SUWAR[rb.dataset.sura] || "");
  }
}
function paintContinue(st) {
  const card = $("#continueCard"); if (!card || !card.dataset.ready) return;
  const item = store.get("lastItem", null);
  /* Compare against the item the CARD shows (dataset.key), not lastItem:
     start() overwrites lastItem before paint(), so the old comparison was
     always true and the card kept the previous surah's title while
     claiming «يُشغَّل الآن» for the new one (and its aria-label named the
     new surah). The tap handler reads lastItem fresh, so tapping the
     stale card played a different surah than the one printed on it. */
  const mine = !!(P.cur && P.cur.key && P.cur.key === card.dataset.key);
  const playing = mine && st === "playing", loading = mine && st === "loading";
  const btn = card.querySelector(".continue-btn"); if (!btn) return;
  btn.classList.toggle("playing", playing);
  btn.classList.toggle("loading", loading);
  btn.setAttribute("aria-pressed", String(playing));
  const play = card.querySelector(".continue-play");
  if (play) play.innerHTML = playing ? IC.pause : loading ? IC.load : IC.play;
  const state = card.querySelector(".continue-state");
  if (state) state.textContent = playing ? "يُشغَّل الآن" : loading ? "جارٍ التحميل…" : "استكمل الاستماع";
  if (item && item.key === card.dataset.key) btn.setAttribute("aria-label", (playing ? "إيقاف " : "استكمل الاستماع إلى ") +
    (item.title || "التلاوة الأخيرة") + " بصوت " + (item.sub || ""));
}

/* Visible queue: jump to any item, drop upcoming items, save a surah offline
   straight from the list. Re-rendered from paint() so it always mirrors P. */
let queueOpen = false;
function renderQueue() {
  const btn = $("#shQueueBtn"), list = $("#shQueueList"), shuf = $("#shShuffleBtn");
  if (shuf) shuf.hidden = !(P.queue.length > 2);
  if (!btn || !list) return;
  const show = P.queue.length > 1;
  btn.hidden = !show;
  if (!show) { list.hidden = true; queueOpen = false; btn.setAttribute("aria-expanded", "false"); return; }
  btn.textContent = "قائمة التشغيل (" + ard(P.queue.length) + ")";
  btn.setAttribute("aria-expanded", String(queueOpen));
  list.hidden = !queueOpen;
  if (!queueOpen) return;
  const tools = window.sakinaTools;
  list.innerHTML = P.queue.map((it, i) => {
    const on = i === P.qi;
    const saved = tools && tools.offlineSaved && it.kind === "file" && tools.offlineSaved(it.url);
    return `<li class="${on ? "on" : ""}"${on ? ' aria-current="true"' : ""}>` +
      `<span class="q-num">${on ? "▶" : ard(i + 1)}</span>` +
      `<button type="button" class="q-jump" data-qjump="${i}" aria-label="تشغيل ${esc(it.title || "")}"><b>${esc(it.title || "")}</b><small>${esc(it.sub || "")}</small></button>` +
      (it.kind === "file" ? `<button type="button" class="q-act${saved ? " on" : ""}" data-qsave="${i}" aria-label="${saved ? "محفوظة بدون نت، حذف" : "حفظ بدون نت"} ${esc(it.title || "")}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></button>` : "") +
      (on ? "" : `<button type="button" class="q-act" data-qdel="${i}" aria-label="إزالة ${esc(it.title || "")} من القائمة"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`) +
      "</li>";
  }).join("");
}
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest && t.closest("#shQueueBtn")) {
    queueOpen = !queueOpen; renderQueue();
    if (queueOpen) { const cur = $("#shQueueList li.on"); if (cur) cur.scrollIntoView({ block: "center" }); }
    return;
  }
  if (t.closest && t.closest("#shShuffleBtn")) {
    /* Reciter-station idea: jump to a random other item, keep the same
       voice/queue and continue in order from there. */
    if (P.queue.length > 2) { let i = P.qi; while (i === P.qi) i = Math.floor(Math.random() * P.queue.length); P.qi = i; start(P.queue[i]); }
    return;
  }
  const jump = t.closest && t.closest("[data-qjump]");
  if (jump) { const i = +jump.dataset.qjump; if (P.queue[i]) { if (i === P.qi) toggle(); else { P.qi = i; start(P.queue[i]); } } return; }
  const del = t.closest && t.closest("[data-qdel]");
  if (del) { const i = +del.dataset.qdel; if (i !== P.qi && P.queue[i]) { P.queue.splice(i, 1); if (i < P.qi) P.qi--; paint(P.state); } return; }
  const save = t.closest && t.closest("[data-qsave]");
  if (save) { const it = P.queue[+save.dataset.qsave], tools = window.sakinaTools;
    if (it && tools && tools.offlineSave) { if (tools.offlineSaved && tools.offlineSaved(it.url)) tools.offlineRemove(it.url); else tools.offlineSave(it); setTimeout(renderQueue, 600); } }
});

/* Live waveform for radio. The main <audio> is NEVER routed through WebAudio:
   createMediaElementSource would silence every later non-CORS source. Instead a
   second, muted clone of the same broadcast feeds an analyser, only while the
   sheet is open and playing; if the station sends no CORS headers the clone
   simply fails and the canvas hides — main playback is untouched either way.
   Cost: a second stream while the sheet is open, so it stops on close/pause,
   respects reduced-motion and Save-Data. */
const Wave = (() => {
  /* Dec 29 echo fix: the waveform used to open a SECOND stream clone of the
     same broadcast. On iPhone that clone could be heard delayed (echo) and it
     doubled bandwidth, starving the real stream. No second connection now:
     calm ambient bars while playing, zero extra network, zero echo risk. */
  let raf = 0;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion === "reduce" ||
    (navigator.connection && navigator.connection.saveData);
  function stop() { cancelAnimationFrame(raf); raf = 0; const c = $("#shWave"); if (c) c.hidden = true; }
  function draw(t) {
    raf = requestAnimationFrame(draw);
    const c = $("#shWave"); if (!c) return;
    const g = c.getContext("2d"), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--gold").trim() || "#c9a227";
    const bars = 36, bw = W / bars;
    for (let i = 0; i < bars; i++) {
      const v = 0.35 + 0.3 * Math.abs(Math.sin(t / 700 + i * 0.55)) + 0.2 * Math.abs(Math.sin(t / 430 + i * 1.3));
      const h = Math.max(6, Math.min(1, v) * (H - 6));
      g.globalAlpha = 0.5 + Math.min(1, v) * 0.5;
      g.beginPath(); g.roundRect(i * bw + bw * 0.22, (H - h) / 2, bw * 0.56, h, 3); g.fill();
    }
    g.globalAlpha = 1;
  }
  function sync() {
    const want = !$("#sheet").hidden && P.cur && P.cur.kind === "live" && P.state === "playing" && !reduced();
    if (!want) { if (raf) stop(); return; }
    const c = $("#shWave"); if (c) c.hidden = false;
    if (!raf) raf = requestAnimationFrame(draw);
  }
  return { sync, stop };
})();

/* Dec 24 (his ask: playback felt slow): open the connection to a station's server as soon as a
   finger touches its card or the radio button, before the tap ends, and to the last station's
   server once the page is idle, so the stream doesn't wait on a new secure connection. */
const warmed = new Set();
function warmHost(url) {
  try { const o = new URL(url, location.href).origin; if (!/^https:/.test(o) || warmed.has(o)) return; warmed.add(o);
    const l = document.createElement("link"); l.rel = "preconnect"; l.href = o; document.head.appendChild(l); } catch (e) {}
}
document.addEventListener("pointerdown", e => {
  const b = e.target.closest && e.target.closest("[data-st],[data-key^='st:'],[data-play-stream],#sceneListen,#heroBtn,#capBtn,.oa-go");
  if (!b) return;
  const id = b.dataset.st || (b.dataset.key || "").replace(/^st:/, "");
  const s = STATIONS.find(x => x.id === id) || (!id && !(P.cur && P.cur.kind === "live") && /sceneListen|heroBtn/.test(b.id) ? STATIONS.find(x => x.id === store.get("lastStation", "cairo")) : null);
  const url = s ? s.url : b.dataset.playStream || (P.cur && P.cur.url) || (store.get("lastItem", null) || {}).url;
  if (url) warmHost(url);
}, { passive: true, capture: true });
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { const li = store.get("lastItem", null); if (li && li.url) warmHost(li.url); });
function play(it, queue, qi, opts) {
  P.queue = queue || [it]; P.qi = qi || 0; P.loop = !!(opts && opts.loop); P.onEnd = opts && opts.onEnd || null;
  start(it);
}
let playbackEpoch = 0, playbackStartedEpoch = -1, retryTimer = null, retryPending = false;
function start(it) {
  { const k = it.key || "", type = k.startsWith("st:") ? "station" : k.startsWith("rad:") ? "reciter_radio" : k.startsWith("q:") ? "surah"
      : k.startsWith("r:") ? "ruqyah" : k.startsWith("sleep:") ? "sleep" : k.startsWith("fatiha") ? "sadaqa_fatiha" : (it.kind || "other");
    if (window.sakinaAudioAttempt) window.sakinaAudioAttempt(audio, { content_type: type, item_name: it.title, reciter: it.sub || "" }); }
  playbackEpoch++; clearTimeout(retryTimer); retryPending = false; standbyOff(); wasPlaying = false; gapStart = 0;
  P.cur = it; P.retries = 0; P.hostFallbackTried = false; P.altTried = false; setMeta(it); store.set("lastItem", it);
  if (typeof inited !== "undefined" && inited.quran) { renderContinueCard(); updateShelfVisibility(); }
  load(true);
  try { document.dispatchEvent(new CustomEvent("sakina:trackchange")); } catch (e) {}
  if (it.kind === "file" && P.onTrack) P.onTrack(it);
  if (P.cur.onStart) P.cur.onStart();
}
/* A few live stations (Abu Dhabi, Oman) only stream as HLS (.m3u8). Safari, iOS and
   Android Chrome play that natively; elsewhere hls.js loads on first use only. */
let hlsInst = null, hlsLib = null;
function hlsDetach() { if (hlsInst) { try { hlsInst.destroy(); } catch (e) {} hlsInst = null; } }
function hlsAttach(url, epoch) {
  const go = () => {
    if (epoch !== playbackEpoch) return;
    if (!window.Hls || !window.Hls.isSupported()) { fail(); return; }
    hlsInst = new window.Hls({ lowLatencyMode: false, maxBufferLength: 60, maxMaxBufferLength: 120, backBufferLength: 30, liveSyncDurationCount: 6, fragLoadingMaxRetry: 6, manifestLoadingMaxRetry: 6, levelLoadingMaxRetry: 6 });
    hlsInst.on(window.Hls.Events.ERROR, (_, d) => {
      if (!d || !d.fatal || epoch !== playbackEpoch) return;
      /* hls.js can heal most fatal network/media errors in place; only a
         failure it cannot heal falls through to the reconnect path. */
      try {
        if (d.type === window.Hls.ErrorTypes.NETWORK_ERROR) { hlsInst.startLoad(); return; }
        if (d.type === window.Hls.ErrorTypes.MEDIA_ERROR) { hlsInst.recoverMediaError(); return; }
      } catch (e) {}
      fail();
    });
    hlsInst.loadSource(url); hlsInst.attachMedia(audio);
    const p = audio.play(); if (p) p.catch(err => { if (epoch !== playbackEpoch) return; if (err && err.name === "NotAllowedError") { P.want = false; paint("idle"); } });
  };
  if (window.Hls) { go(); return; }
  if (!hlsLib) hlsLib = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.light.min.js"; sc.crossOrigin = "anonymous"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  hlsLib.then(go, () => { hlsLib = null; if (epoch === playbackEpoch) fail(); });
}
function load(fresh) {
  clearTimeout(P.stallT); P.want = true;
  const it = P.cur, epoch = playbackEpoch;
  /* a station whose source is known to be off: say so at once instead of three failed tries (audit A1) */
  if (it.down) { P.want = false; paint("idle"); toast("بث " + (it.title || "هذه الإذاعة") + " متوقف من مصدره حاليًا. اختر إذاعة أخرى."); return; }
  /* A surah the listener saved for offline plays from the device (sakina-tools.js). */
  const local = it.kind === "file" && window.sakinaTools && window.sakinaTools.offlineSrc ? window.sakinaTools.offlineSrc(it.url) : "";
  hlsDetach();
  if (it.kind === "live" && /\.m3u8(\?|$)/.test(it.url) && !audio.canPlayType("application/vnd.apple.mpegurl")) { hlsAttach(it.url, epoch); paint("loading"); return; }
  audio.preload = "auto";
  audio.src = it.kind === "live" ? it.url + (it.url.includes("?") ? "&" : "?") + "t=" + Date.now() : local || it.url;
  audio.playbackRate = it.kind === "live" ? 1 : +($("#rate").value || 1);
  if (fresh && it.kind === "file") {
    /* A shared ?t=<seconds> deep link (item.seekAt) wins over the saved
       resume position, and is consumed so replaying the queue item later
       does not jump back to the shared timestamp. */
    const pos = it.seekAt > 0 ? it.seekAt : store.get("pos:" + it.url, 0);
    it.seekAt = 0;
    P.pendingSeek = pos > 0 ? pos : 0;
  }
  paint("loading");
  P.loadAt = Date.now(); P.slow = false;
  const p = audio.play();
  if (p) p.catch(err => { if (epoch !== playbackEpoch) return; if (err && err.name === "NotAllowedError") { P.want = false; paint("idle"); } else fail(); });
  /* Dec 29 fast connect: race the mirror in parallel from the first moment
     (muted), instead of arming it 4 s after playback starts. Whichever
     connection produces audio first is heard; the other stays muted. */
  /* row 107: one connection while a station connects (no second stream racing it); a slow phone gets 12 s, not 6 */
  armStall(it.kind === "live" ? (slowHost(it.url) ? 20000 : 12000) : slowHost(it.url) ? 25000 : 15000);
}
/* audit A3: hosts known to answer slowly on the first request (third-party archive.org items) */
function slowHost(u) { return /archive\.org|quranicaudio\.com|radiotunisienne\.tn/.test(String(u || "")); }
function armStall(ms) {
  clearTimeout(P.stallT);
  P.stallT = setTimeout(() => {
    if (!P.want || !(audio.paused || audio.readyState < 3)) return;
    const cur = P.cur, waited = Date.now() - (P.loadAt || Date.now());
    /* still fetching and nothing failed: keep waiting (up to 60 s for a recording), tell the listener */
    if (cur && cur.kind !== "live" && !audio.error && audio.networkState === 2 && waited < 60000) {
      if (!P.slow) { P.slow = true; paint("loading"); toast("المصدر بطيء في الرد، التلاوة بتتحمّل… استنى ثواني."); }
      armStall(10000); return;
    }
    fail();
  }, ms);
}
function fail() {
  clearTimeout(P.stallT);
  if (wasPlaying) tryStandbyCover();
  if (!P.want || !P.cur || retryPending) return;
  /* No network (Wi-Fi to mobile data, tunnel, lift): keep the intent and wait for the
     connection instead of spending the retries; the "online" handler resumes. */
  if (!navigator.onLine && !String(audio.getAttribute("src") || "").startsWith("blob:")) { P.waitNet = true; if (P.cur.kind === "file") P.pendingSeek = audio.currentTime || P.pendingSeek || 0; paint("loading"); return; }
  /* A saved copy that will not play: forget it for this visit and use the network. */
  if (String(audio.getAttribute("src") || "").startsWith("blob:") && window.sakinaTools && window.sakinaTools.offlineDrop) {
    window.sakinaTools.offlineDrop(P.cur.url); if (P.cur.kind === "file") P.pendingSeek = audio.currentTime || P.pendingSeek || 0;
    paint("loading"); load(false); return;
  }
  /* The backup.qurango.net host is flaky under load (audit 2026-12-11:
     most scan failures were transient 500s): retry once on the primary
     qurango.net host before the normal retry/error path. */
  /* audit A4: a second copy of the very same recording (same reciter, same riwayah, file lengths
     matching within a second) is tried once before the normal retries */
  const altFrom = P.cur.url && Object.keys(ALT_SOURCES).find(k => P.cur.url.startsWith(k));
  if (!P.altTried && altFrom) {
    P.altTried = true; if (P.cur.kind === "file") P.pendingSeek = audio.currentTime || P.pendingSeek || 0;
    P.cur.url = ALT_SOURCES[altFrom] + P.cur.url.slice(altFrom.length);
    paint("loading"); load(false); return;
  }
  if (!P.hostFallbackTried && P.cur.url && P.cur.url.includes("backup.qurango.net")) {
    P.hostFallbackTried = true;
    P.cur.url = P.cur.url.replace("backup.qurango.net", "qurango.net");
    paint("loading"); load(false); return;
  }
  /* Dec 27 (his ask: the stream must not cut and stay cut): a live station
     reconnects for as long as the listener wants it — backoff grows to a
     30 s ceiling instead of giving up after three tries. A recording gets
     ten tries over ~2 minutes (a dead file should not loop forever), and
     the "online" handler still revives it when the network returns. The
     qurango mirror is swapped on alternate tries, since either host can be
     the flaky one on a given day. */
  const live = P.cur.kind === "live";
  if (live || P.retries < 10) {
    P.retries++;
    if (!live) P.pendingSeek = audio.currentTime || P.pendingSeek || 0;
    if (P.cur.url && P.cur.url.includes("qurango.net") && P.retries % 2 === 0)
      P.cur.url = P.cur.url.includes("backup.qurango.net")
        ? P.cur.url.replace("backup.qurango.net", "qurango.net")
        : P.cur.url.replace("://qurango.net", "://backup.qurango.net");
    paint("loading");
    retryPending = true; const epoch = playbackEpoch;
    const delay = Math.min(live ? 15000 : 30000, 300 * Math.pow(2, Math.min(P.retries - 1, 5))) + Math.random() * 200;
    retryTimer = setTimeout(() => { retryPending = false; if (P.want && epoch === playbackEpoch) load(false); }, delay);
  } else { P.want = false; paint("error"); }
}
function stop() { playbackEpoch++; clearTimeout(retryTimer); retryPending = false; P.want = false; P.waitNet = false; clearTimeout(P.stallT); standbyOff(); try { Wave.stop(); } catch (e) {} wasPlaying = false; gapStart = 0; audio.pause(); paint("idle"); }
function toggle() {
  if (!P.cur) {
    /* Dec 27 (row 71): a saved station is rebuilt from today's list, so an old line (frequencies) never comes back */
    const saved = store.get("lastItem", null), savedSt = saved && /^st:/.test(saved.key || "") ? STATIONS.find(s => "st:" + s.id === saved.key) : null,
      it = savedSt ? stationItem(savedSt) : (saved || stationItem(STATIONS[0])), lq = store.get("lastQueue", null);
    if (it.moshaf && lq && lq.moshaf === it.moshaf) {
      const q = lq.list.map(n => ({ kind: "file", key: `q:${lq.moshaf}:${n}`, title: "سورة " + (SUWAR[n] || lq.names[n] || n), sub: lq.recName, eyebrow: it.eyebrow,
        url: surahUrl(lq.server, lq.files, n), rec: lq.rec, moshaf: lq.moshaf, n, seekAt: n === it.n ? it.seekAt : 0 }));
      const i = Math.max(0, lq.list.indexOf(it.n)); play(q[i], q, i); return;
    }
    play(it); return;
  }
  if (P.want) { stop(); return; }
  P.retries = 0;
  if (P.cur.kind === "live" || !audio.getAttribute("src")) load(true);
  else { P.want = true; paint("loading"); const epoch = playbackEpoch; audio.play().catch(() => { if (epoch === playbackEpoch) fail(); }); }
}
/* finding 63 (Dec 27): a surah played on its own (from a page, a card or a shared link) still has a next and a previous
   surah by the same reciter, on the player and on the lock screen. The address keeps the reciter's folder and only the
   three-digit surah number changes, as every recitation in the library is stored (001.mp3 to 114.mp3). */
function surahNeighbour(it, d) {
  const n = surahNumOf(it), m = it && String(it.url || "").match(/^(https:\/\/[^?#]+\/)(\d{3})\.mp3$/);
  if (!n || !m || +m[2] !== n || n + d < 1 || n + d > 114 || !/^q:/.test(String(it.key || ""))) return null;
  /* only for a surah that was played on its own (or one reached this way), never past the end of a list someone chose */
  if (P.queue.length > 1 && !it.chain) return null;
  const k = n + d, pad = String(k).padStart(3, "0");
  return Object.assign({}, it, { key: String(it.key).replace(/:\d{1,3}$/, ":" + k), n: k, title: "سورة " + (SUWAR[k] || k), url: m[1] + pad + ".mp3", chain: 1, seekAt: 0 });
}
function next() {
  if (P.qi < P.queue.length - 1) { P.qi++; start(P.queue[P.qi]); return true; }
  if (P.loop && P.queue.length) { P.qi = 0; start(P.queue[0]); return true; }
  const nx = surahNeighbour(P.cur, 1);
  if (nx && P.qi === P.queue.length - 1) { P.queue.push(nx); P.qi++; start(nx); return true; }
  return false;
}
function prev() {
  if (P.cur && P.cur.kind === "file" && audio.currentTime > 5) { audio.currentTime = 0; return; }
  if (P.qi > 0) { P.qi--; start(P.queue[P.qi]); return; }
  const pv = surahNeighbour(P.cur, -1);
  if (pv) { P.queue.unshift(pv); P.qi = 0; start(pv); }
}

/* One voice at a time across tabs and installed windows (audit part 3, §33): when this tab
   starts playing it tells the others, and any other tab that is playing pauses. */
const sakinaBus = (() => { try { return new BroadcastChannel("sakina-player"); } catch (e) { return null; } })();
const tabId = Math.random().toString(36).slice(2);
if (sakinaBus) sakinaBus.onmessage = e => { const d = e.data || {}; if (d.t === "play" && d.from !== tabId && (P.want || !audio.paused)) { savePos(); stop(); } };
audio.addEventListener("playing", () => { try { sakinaBus && sakinaBus.postMessage({ t: "play", from: tabId }); } catch (e) {} });
/* (live check, Dec 27: a saved «الفاتحة» resumed near its end and moved on to «البقرة») a recitation that was
   finished or nearly finished starts again from its beginning */
audio.addEventListener("loadedmetadata", () => { const d = audio.duration; if (P.pendingSeek && d > P.pendingSeek + 20 && P.pendingSeek < d * .92) audio.currentTime = P.pendingSeek; P.pendingSeek = 0; });
audio.addEventListener("playing", () => {
  try { sessionStorage.setItem("sakina:played", "1"); } catch (e) {}
  if (document.body.classList.contains("player-idle")) { document.body.classList.remove("player-idle"); const d = $("#dock"); if (d && d.animate && !reducedMotion()) d.animate([{ transform: "translateY(24px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  clearTimeout(P.stallT); clearTimeout(retryTimer); retryPending = false; P.retries = 0; P.waitNet = false; if (!wasPlaying && P.loadAt) lastConnectMs = Date.now() - P.loadAt; wasPlaying = true; gapStart = 0; standbyHandBack(); paint("playing");
  if (P.cur && P.cur.kind === "live") { clearTimeout(sbArmT); sbArmT = setTimeout(armStandby, 4000); } else preloadNext();
  /* audio_play_success is sent by analytics.js on this same "playing" event */
});
/* a live stream that stops sending data reconnects after 8 s (a fresh connection is quicker than
   waiting); a surah file gets 15 s to refill its buffer before the retry path */
/* row 107: how long a playing station may rebuffer before it reconnects; a reconnect throws the buffer away, so on one
   connection (iPhone) or a slow one it waits longer */
const LIVE_WAIT = () => IOS_AUDIO || slowNet() ? 9000 : 6000;
audio.addEventListener("waiting", () => { if (!P.want) return; if (wasPlaying && !gapStart) gapStart = Date.now(); if (wasPlaying) tryStandbyCover(); paint("loading"); P.loadAt = Date.now(); armStall(P.cur && P.cur.kind === "live" ? LIVE_WAIT() : P.cur && slowHost(P.cur.url) ? 25000 : 7000); });
audio.addEventListener("stalled", () => { if (!P.want) return; if (wasPlaying && !gapStart) gapStart = Date.now(); if (wasPlaying) tryStandbyCover(); armStall(P.cur && P.cur.kind === "live" ? LIVE_WAIT() : 7000); });
/* Frozen-clock watchdog: some drops never fire waiting/error — the element
   just stops advancing (dead socket, iOS lock-screen stall). If the clock
   has not moved while the listener still wants playback, reconnect. The
   advanced-clock check runs first, so a throttled background timer waking
   late never mistakes healthy background playback for a freeze. */
let wdTime = 0, wdAt = Date.now();
setInterval(() => {
  if (!P.want || !P.cur || audio.ended || retryPending || (sbAudible && !sb.paused)) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
  if (Math.abs(audio.currentTime - wdTime) > 0.1) { wdTime = audio.currentTime; wdAt = Date.now(); return; }
  if (!audio.paused && wasPlaying && Date.now() - wdAt > (P.cur.kind === "live" ? LIVE_WAIT() : 8000)) { if (!gapStart) gapStart = wdAt; wdAt = Date.now(); fail(); }
}, 500);
audio.addEventListener("pause", () => {
  if (!P.want && !audio.ended && P.state !== "error") { paint("idle"); return; }
  // paused by the system (call, headphones unplugged, lock-screen control): reflect it
  setTimeout(() => { if (P.want && !P.waitNet && navigator.onLine && audio.paused && !audio.ended && audio.readyState >= 2) { P.want = false; clearTimeout(P.stallT); paint("idle"); } }, 400);
});
audio.addEventListener("error", () => { if (audio.getAttribute("src")) fail(); });
/* Audit T-08: the page's own <title> stays (search engines and shares read it); while something plays the tab
   shows it with a play mark, and the title goes back when it pauses or stops. Restoring the last item at start-up
   no longer changes the title. */
const PAGE_TITLE = document.title;
audio.addEventListener("playing", () => { if (P.cur && P.cur.title) document.title = "▶ " + P.cur.title + " | سكينة"; });
["pause", "ended", "emptied"].forEach(ev => audio.addEventListener(ev, () => { if (document.title !== PAGE_TITLE) document.title = PAGE_TITLE; }));
audio.addEventListener("ended", () => {
  /* A live stream that "ends" was dropped by its server, not finished. */
  if (P.cur && P.cur.kind === "live" && P.want) { fail(); return; }
  if (P.cur && P.cur.kind === "file") store.del("pos:" + P.cur.url);
  if (P.sleepAtEnd) { P.sleepAtEnd = false; setSleep(0); P.want = false; paint("idle"); toast("انتهى مؤقت النوم"); return; }
  /* Repeat-one: restart the same file instead of advancing the queue. start()
     keeps queue/qi untouched and the saved position was just deleted above,
     so playback restarts from 0. Live streams never reach "ended" here and
     the toggle is hidden for them. */
  if (repeatOne && P.cur && P.cur.kind === "file") { start(P.cur); return; }
  if (!next()) { P.want = false; paint("idle"); if (P.onEnd) P.onEnd(); }
});
/* Save the resume position whenever playback stops being observable (pause,
   tab hidden, page going away), not only on the 5s timeupdate tick: otherwise
   closing the app right after pausing loses the place. Any file length counts
   here; the periodic tick below keeps its long-file gate to limit writes. */
function savePos() {
  const it = P.cur;
  if (!it || it.kind !== "file") return;
  const t = audio.currentTime, d = audio.duration;
  if (t > 5 && (!isFinite(d) || !d || t < d - 5)) {
    store.set("pos:" + it.url, t);
    if (isFinite(d) && d > 0) store.set("dur:" + it.url, d); // continue card remaining time
  }
}
audio.addEventListener("pause", savePos);
audio.addEventListener("pause", () => { if (typeof inited !== "undefined" && inited.quran && P.cur && P.cur.kind === "file") setTimeout(() => { renderContinueCard(); updateShelfVisibility(); }, 60); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { savePos(); return; } if (P.want && P.cur && audio.paused && !sbAudible && navigator.onLine && !audio.ended) { const pr = audio.play(); if (pr) pr.catch(() => fail()); } });
window.addEventListener("pagehide", savePos);
/* Listening hand-off to the content pages (seo-core.js reads the same
   record): what is playing when the page goes away, kept for a minute. */
window.addEventListener("pagehide", () => {
  const it = P.cur; if (!it || audio.paused || !it.url) return;
  try { sessionStorage.setItem("sakina:handoff", JSON.stringify({ src: it.url, t: it.kind === "file" ? audio.currentTime : 0, live: it.kind === "live", title: it.title || "", sub: it.sub || "", rec: it.rec, from: location.pathname + location.hash, at: Date.now() })); } catch (e) {}
});
let lastSave = 0;
const capProg = $("#capProg"), seekBar = $("#seekBar"), tCur = $("#tCur"), tDur = $("#tDur");
let lastCurSec = -1, lastDurSec = -1, showRemaining = store.get("showRemaining", false) === true;
function paintBuffered() {
  const bar = $("#seekBuf"); if (!bar) return;
  const d = audio.duration || 0; let end = 0;
  try { if (audio.buffered.length) end = audio.buffered.end(audio.buffered.length - 1); } catch (e) {}
  bar.style.transform = "scaleX(" + (d ? Math.min(1, end / d) : 0) + ")";
}
audio.addEventListener("progress", paintBuffered);
audio.addEventListener("loadedmetadata", paintBuffered);
$("#tDur").onclick = () => { showRemaining = !showRemaining; store.set("showRemaining", showRemaining); lastDurSec = -1; audio.dispatchEvent(new Event("timeupdate")); };
audio.addEventListener("timeupdate", () => {
  const it = P.cur; if (!it || it.kind !== "file") { capProg.style.transform = "scaleX(0)"; return; }
  const d = audio.duration || 0, t = audio.currentTime;
  const cs = Math.floor(t), ds = Math.floor(d);
  if (!seeking) {
    seekBar.value = d ? t / d * 1000 : 0;
    seekBar.style.setProperty("--sk-p", (d ? Math.min(100, t / d * 100) : 0).toFixed(2) + "%");
    if (cs !== lastCurSec) { lastCurSec = cs; tCur.textContent = fmt(t); }
    if (ds !== lastDurSec || showRemaining) { lastDurSec = ds; tDur.textContent = showRemaining && d ? "-" + fmt(Math.max(0, d - t)) : fmt(d); }
  }
  capProg.style.transform = "scaleX(" + (d ? Math.min(1, t / d) : 0) + ")";
  if (d && d - t < 120) preloadNext();
  const cc = $("#continueCard");
  if (cc && cc.dataset.ready && P.cur && cc.dataset.key === P.cur.key && d) {
    const bar = cc.querySelector(".continue-bar i");
    if (bar) bar.style.width = Math.min(100, t / d * 100) + "%";
    const meta = cc.querySelector(".continue-meta");
    if (meta && cs !== lastCurSec) meta.textContent = (P.cur.sub || "") + " · تبقّى " + fmt(Math.max(0, d - t));
  }
  if (d > 240 && Date.now() - lastSave > 5000) { lastSave = Date.now(); store.set("pos:" + it.url, t); store.set("dur:" + it.url, d); }
  if (d && "mediaSession" in navigator && navigator.mediaSession.setPositionState && Date.now() - (P.posT || 0) > 2000) {
    P.posT = Date.now(); try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(t, d), playbackRate: audio.playbackRate || 1 }); } catch (e) {} }
});
let seeking = false;
seekBar.addEventListener("input", e => { seekBar.style.setProperty("--sk-p", (e.target.value / 10) + "%"); seeking = true; lastCurSec = -1; tCur.textContent = fmt(e.target.value / 1000 * (audio.duration || 0)); });
seekBar.addEventListener("change", e => { const d = audio.duration || 0; if (d) audio.currentTime = e.target.value / 1000 * d; seeking = false; });
/* a saved copy (blob:) plays without the network: losing or getting the connection back neither pauses
   it nor restarts it (specialist review) */
const playingLocal = () => String(audio.getAttribute("src") || "").startsWith("blob:");
window.addEventListener("online", () => {
  if (!P.cur) return;
  if (playingLocal() && !audio.paused && P.state !== "error") return;
  if (P.waitNet || P.state === "error" || (P.want && audio.paused)) { P.waitNet = false; P.retries = 0; if (P.cur.kind === "file") P.pendingSeek = audio.currentTime || P.pendingSeek || 0; P.want = true; load(false); }
});
window.addEventListener("offline", () => { if (P.want && P.cur && !playingLocal()) { P.waitNet = true; paint("loading"); } });

/* controls */
$("#capBtn").onclick = toggle;
$("#shPlay").onclick = toggle;
$("#heroBtn").onclick = () => { if (P.cur && P.cur.kind === "live") toggle(); else play(stationItem(STATIONS.find(s => s.id === store.get("lastStation", "cairo")) || STATIONS[0])); };
$("#retryBtn").onclick = () => { P.retries = 0; load(false); };
/* step through the main stations from the player (and the lock screen) */
function stStep(d) {
  const i = STATIONS.findIndex(s => P.cur && "st:" + s.id === P.cur.key);
  if (i < 0) return;
  const s = STATIONS[(i + d + STATIONS.length) % STATIONS.length];
  store.set("lastStation", s.id);
  track("station_step", { station: s.id });
  play(stationItem(s));
}
$("#shNext").onclick = () => { if (P.cur && P.cur.kind === "live" && /^st:/.test(P.cur.key)) stStep(1); else next(); };
const shRepeatBtn = $("#shRepeat"); if (shRepeatBtn) shRepeatBtn.onclick = () => {
  repeatOne = !repeatOne; store.set("repeatOne", repeatOne); paintRepeat();
  track("repeat_one_toggle", { enabled: repeatOne });
  toast(repeatOne ? (P.sleepAtEnd ? "سيُكرَّر ما يُشغَّل الآن، لكن مؤقت النوم سيوقفه في نهايته" : "سيُكرَّر ما يُشغَّل الآن") : "أُوقف التكرار");
};
/* Resume bridge for ux-enhancements.js (continue card + history list).
   The old flow only clicked a matching [data-key] row in the DOM, which exists
   for a surah only while that reciter's list is open — from the radio view or
   for any history item that was not the very last one it dead-ended in a toast.
   This plays the stored item directly: queue rebuilt from lastQueue when the
   moshaf matches (so next/prev keep working), position restored by load()
   from pos:<url>. Returns false only for items that cannot be played. */
window.sakinaResume = item => {
  if (!item || typeof item.url !== "string" || !/^https:\/\//.test(item.url)) return false;
  const it = { kind: item.kind === "live" ? "live" : "file", key: String(item.key || ""), title: item.title || "تلاوة",
    sub: item.sub || "", eyebrow: item.eyebrow || "", url: item.url, rec: item.rec, moshaf: item.moshaf, n: item.n, seekAt: item.seekAt || 0 };
  if (P.cur && P.cur.key && P.cur.key === it.key) {
    if (P.want) return true; // already playing this: resume is a no-op, not a pause
    toggle(); return true;   // paused in place: keep currentTime, do not reload
  }
  const lq = store.get("lastQueue", null);
  if (it.kind === "file" && it.moshaf && lq && lq.moshaf === it.moshaf && Array.isArray(lq.list) && lq.list.includes(it.n)) {
    const q = lq.list.map(n => ({ kind: "file", key: `q:${lq.moshaf}:${n}`, title: "سورة " + (SUWAR[n] || lq.names[n] || n), sub: lq.recName,
      eyebrow: it.eyebrow, url: surahUrl(lq.server, lq.files, n), rec: lq.rec, moshaf: lq.moshaf, n, seekAt: n === it.n ? it.seekAt : 0 }));
    const i = lq.list.indexOf(it.n);
    play(q[i], q, i); return true;
  }
  play(it); return true;
};
$("#shPrev").onclick = () => { if (P.cur && P.cur.kind === "live" && /^st:/.test(P.cur.key)) stStep(-1); else prev(); };
$("#shFwd").onclick = () => { audio.currentTime = Math.min((audio.duration || 0) - 1, audio.currentTime + 15); };
$("#shBack").onclick = () => { audio.currentTime = Math.max(0, audio.currentTime - 15); };
const rate = $("#rate"); rate.value = String(store.get("rate", 1));
rate.onchange = () => { store.set("rate", +rate.value); if (P.cur && P.cur.kind === "file") audio.playbackRate = +rate.value; };
const vol = $("#vol"), radioVol = $("#radioVolume"), radioVolBtn = $("#radioVolumeBtn"), radioVolPanel = $("#radioVolumePanel"), radioVolValue = $("#radioVolumeValue");
const iPhoneVolume = /iPhone|iPod|iPad/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
vol.value = store.get("vol", .9); audio.volume = +vol.value;
function showVolume(value) { const percent = Math.round(value * 100); vol.value = radioVol.value = String(value); radioVolValue.textContent = ard(percent) + "٪"; radioVolBtn.style.setProperty("--radio-angle", (value * 270 - 135) + "deg"); if (!iPhoneVolume) { radioVolBtn.setAttribute("aria-valuenow", String(percent)); radioVolBtn.setAttribute("aria-valuetext", ard(percent) + " بالمئة"); } }
function setVolume(value) { const v = Math.max(0, Math.min(1, Number(value))); sbVol = v; if (sbAudible) sb.volume = v; else audio.volume = v; store.set("vol", v); showVolume(v); }
showVolume(+vol.value);
vol.oninput = () => setVolume(vol.value);
radioVol.oninput = () => setVolume(radioVol.value);
audio.addEventListener("volumechange", () => { if (!iPhoneVolume && !sbAudible) showVolume(audio.volume); });
if (iPhoneVolume) {
  radioVol.hidden = true; radioVolValue.hidden = true; $("#radioVolumeHint").hidden = false;
  /* iOS sets the volume from the phone's own buttons only, so the player shows no volume row there */
  vol.hidden = true; { const vf = vol.closest(".vol-f"); if (vf) vf.hidden = true; }
  radioVolBtn.setAttribute("role", "button"); radioVolBtn.setAttribute("aria-label", "كيفية التحكم في الصوت على الآيفون");
  ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"].forEach(x => radioVolBtn.removeAttribute(x));
  radioVolBtn.onclick = () => { radioVolPanel.hidden = !radioVolPanel.hidden; };
} else {
  let lastAngle = null, pointerId = null, knobDown = null;
  function angle(e) {
    const r = radioVolBtn.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    return Math.atan2(dy, dx) * 180 / Math.PI;
  }
  radioVolBtn.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault(); pointerId = e.pointerId; lastAngle = angle(e);
    knobDown = { x: e.clientX, y: e.clientY, t: Date.now() };
    radioVolBtn.setPointerCapture(e.pointerId);
  });
  radioVolBtn.addEventListener("pointermove", e => {
    if (e.pointerId !== pointerId || lastAngle === null) return;
    const nextAngle = angle(e); let delta = nextAngle - lastAngle;
    if (delta > 180) delta -= 360; else if (delta < -180) delta += 360;
    lastAngle = nextAngle; setVolume(+radioVol.value + delta / 270);
  });
  function finishKnob(e) {
    if (e.pointerId !== pointerId) return;
    /* A tap (not a drag) opens the volume panel — the knob was a dead press
       on Android, where the sheet slider is hidden on touch. */
    if (knobDown && e.type === "pointerup" && Date.now() - knobDown.t < 350 &&
        Math.hypot(e.clientX - knobDown.x, e.clientY - knobDown.y) < 6)
      radioVolPanel.hidden = !radioVolPanel.hidden;
    pointerId = null; lastAngle = null; knobDown = null;
  }
  radioVolBtn.addEventListener("pointerup", finishKnob);
  radioVolBtn.addEventListener("pointercancel", finishKnob);
  radioVolBtn.addEventListener("lostpointercapture", finishKnob);
  radioVolBtn.addEventListener("keydown", e => {
    const key = e.key; let value = +radioVol.value;
    if (key === "ArrowUp" || key === "ArrowRight") value += .05;
    else if (key === "ArrowDown" || key === "ArrowLeft") value -= .05;
    else if (key === "Home") value = 0;
    else if (key === "End") value = 1;
    else return;
    e.preventDefault(); setVolume(value);
  });
}

/* Keyboard shortcuts help: "?" key or header button (adapted from reference apps' shortcuts/FAQ) */
function showShortcuts() {
  const en = document.documentElement.lang === "en";
  let d = $("#shortcutsDlg");
  if (!d) {
    d = document.createElement("dialog"); d.id = "shortcutsDlg";
    d.style.cssText = "border:1px solid var(--rule);border-radius:20px;background:var(--panel);color:var(--ink);padding:22px 24px;max-width:min(92vw,420px);box-shadow:0 24px 60px rgba(0,0,0,.45)";
    const rows = en
      ? [["Space","Play / pause"],["← → or J / L","Back / forward 15s"],["N / P","Next / previous"],["M","Mute"],["Esc","Close player sheet"],["?","This help"]]
      : [["مسافة","تشغيل / إيقاف"],["الأسهم أو J / L","رجوع / تقديم ١٥ ثانية"],["N / P","التالي / السابق"],["M","كتم الصوت"],["Esc","إغلاق شيت البلاير"],["؟","هذه المساعدة"]];
    d.innerHTML = `<h2 style="margin:0 0 14px;font-size:1.15rem">${en ? "Keyboard shortcuts" : "اختصارات لوحة المفاتيح"}</h2>` +
      rows.map(r => `<div style="display:flex;justify-content:space-between;gap:18px;padding:7px 0;border-top:1px solid var(--rule)"><kbd style="font:600 .85rem system-ui;background:var(--panel-2);border:1px solid var(--rule);border-radius:8px;padding:2px 9px">${r[0]}</kbd><span>${r[1]}</span></div>`).join("") +
      `<button type="button" style="margin-top:16px;min-height:44px;width:100%;border-radius:12px;background:var(--gold);color:var(--gold-ink);font-weight:700;border:0;cursor:pointer">${en ? "Close" : "إغلاق"}</button>`;
    d.querySelector("button").addEventListener("click", () => d.close());
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    document.body.appendChild(d);
  }
  if (!d.open) d.showModal();
}
(function addShortcutsBtn() {
  const theme = $("#themeBtn"); if (!theme || $("#shortcutsBtn")) return;
  const b = document.createElement("button");
  b.className = "icon-btn"; b.id = "shortcutsBtn"; b.type = "button";
  b.setAttribute("aria-label", document.documentElement.lang === "en" ? "Keyboard shortcuts" : "اختصارات لوحة المفاتيح");
  b.title = b.getAttribute("aria-label");
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14.5h10"/></svg>';
  b.addEventListener("click", showShortcuts);
  theme.before(b);
})();

document.addEventListener("keydown", e => {
  if (e.key === "?" && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); showShortcuts(); return; }
  if (e.code === "Space" && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) { e.preventDefault(); toggle(); return; }
  if (e.key === "Escape") { closeSheet(); return; }
  if (!P.cur || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const file = P.cur.kind === "file";
  if (file && (e.key === "ArrowRight" || e.key.toLowerCase() === "l")) { e.preventDefault(); audio.currentTime = Math.min((audio.duration || 0) - 1, audio.currentTime + 15); }
  else if (file && (e.key === "ArrowLeft" || e.key.toLowerCase() === "j")) { e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 15); }
  else if (e.key.toLowerCase() === "m") { P.userMuted = !P.userMuted; audio.muted = sbAudible ? true : P.userMuted; sb.muted = sbAudible ? P.userMuted : true; toast(P.userMuted ? "كُتم الصوت" : "عاد الصوت"); }
  else if (e.key.toLowerCase() === "n" && !$("#shNext").disabled && !$("#shNext").hidden) $("#shNext").click();
  else if (e.key.toLowerCase() === "p" && !$("#shPrev").disabled && !$("#shPrev").hidden) $("#shPrev").click();
});

/* sleep timer */
/* Sleep timer. Judged by the wall clock, not by one long setTimeout: phones pause or slow timers
   when the screen is locked, so the deadline is re-checked on every audio tick, on a short interval,
   and when the page becomes visible again. If the page is hidden it stops at once instead of fading. */
const FADE_MS = 20000;
let sleepTick = null, sleepV0 = null;
/* Single source of truth for other scripts (ui-refresh.js countdown): fired whenever the sleep
   timer is set, cleared or runs out, whichever UI set it. until = epoch ms (0 = none). */
function emitSleepChange() {
  try { document.dispatchEvent(new CustomEvent("sakina:sleepchange", { detail: { until: P.sleepEnd || 0, atEnd: !!P.sleepAtEnd } })); } catch (e) {}
}
function sleepCheck() {
  if (!P.sleepEnd) return;
  const left = P.sleepEnd - Date.now();
  if (left <= 0) {
    const v0 = sleepV0; P.sleepEnd = 0; clearInterval(sleepTick); sleepTick = null; clearTimeout(P.sleepT);
    stop(); if (v0 !== null) audio.volume = v0; sleepV0 = null;
    $("#sleepSel").value = "0"; sleepLabel(); emitSleepChange(); toast("انتهى مؤقت النوم"); return;
  }
  if (Date.now() - (P.lblT || 0) > 15000) { P.lblT = Date.now(); sleepLabel(); }
  /* the fade runs only while the page is visible; in the background it keeps full volume and stops at the
     real end time, never early (audit 215); coming back mid-fade restores the volume and fades from there */
  if (left <= FADE_MS && P.want) {
    if (document.hidden) { if (sleepV0 !== null) { audio.volume = sleepV0; sleepV0 = null; } return; }
    if (sleepV0 === null) sleepV0 = audio.volume;
    audio.volume = Math.max(0, sleepV0 * left / FADE_MS);
  }
}
function setSleep(min) {
  clearTimeout(P.sleepT); clearInterval(sleepTick); sleepTick = null;
  if (sleepV0 !== null) { audio.volume = sleepV0; sleepV0 = null; }
  P.sleepAtEnd = false; P.sleepEnd = 0;
  /* 217: the sleep stop at the end wins over repeat; say so when both are on, so nobody waits for a repeat that won't come. */
  if (min === -1) { P.sleepAtEnd = true; if (repeatOne && P.cur && P.cur.kind === "file") toast("التكرار مفعّل، لكن التشغيل سيتوقف في نهاية التلاوة الحالية بسبب مؤقت النوم"); }
  else if (min > 0) {
    P.sleepEnd = Date.now() + min * 60000;
    P.sleepT = setTimeout(sleepCheck, Math.max(0, min * 60000 - FADE_MS));
    sleepTick = setInterval(sleepCheck, 1000);
  }
  $("#sleepSel").value = String(min);
  sleepLabel();
  emitSleepChange();
}
audio.addEventListener("timeupdate", sleepCheck);
document.addEventListener("visibilitychange", sleepCheck);
function sleepLabel() {
  const b = $("#sleepBtn"), t = $("#sleepTxt");
  if (P.sleepAtEnd) { b.classList.add("on"); t.textContent = P.cur && P.cur.kind === "file" && /^سورة/.test(P.cur.title || "") ? "آخر السورة" : "آخر المقطع"; return; }
  if (!P.sleepEnd) { b.classList.remove("on"); t.textContent = ""; return; }
  b.classList.add("on"); t.textContent = ard(Math.max(0, Math.ceil((P.sleepEnd - Date.now()) / 60000))) + "د";
}
/* Dec 29 (live check): the timer buttons outside the player open the player with its timer sheet already open */
/* S8 (Dec 30): the player's timer pill is built when the player first opens, so on the first tap it may not be there
   after 80 ms; wait for it (up to about a second) instead of falling back to the plain select */
$("#sleepBtn").onclick = () => { openSheet(true); let n = 0; const go = () => { const sh = $("#sheet"), pill = sh && sh.querySelector(".sk-sleep");
  if (pill) { if (!sh.classList.contains("sk-sleep-open")) pill.click(); return; }
  if (++n < 20) return setTimeout(go, 50); const s = $("#sleepSel"); if (s) s.focus(); }; setTimeout(go, 80); };
$("#sleepSel").onchange = e => setSleep(+e.target.value);
// Label refresh is display-only; sleepCheck() (timeupdate + its own 1s tick) still enforces the timer while hidden.
setInterval(() => { if (!document.hidden) sleepLabel(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) sleepLabel(); });

/* sheet */
let sheetReturnFocus = null;
let sheetBackground = [], sheetOverflow = "";
function openSheet(allowEmpty, fromPop) { const s = $("#sheet"), c = $("#scrim"); if (!s.hidden) return; sheetReturnFocus = document.activeElement;
  sheetBackground = [...document.body.children].filter(el => el !== s && el !== c && !["SCRIPT", "AUDIO"].includes(el.tagName)).map(el => ({ el, inert: el.inert }));
  sheetBackground.forEach(x => { x.el.inert = true; }); sheetOverflow = document.body.style.overflow; document.body.style.overflow = "hidden";
  /* row 60: the player always opens at its top, and focus moves without scrolling the page under it */
  s.hidden = c.hidden = false; s.scrollTop = 0; $("#sheetClose").focus({ preventScroll: true });
  if (!fromPop) history.pushState({ sheet: 1 }, "", location.hash || "#radio"); void s.offsetHeight; s.classList.add("show"); c.classList.add("show"); paint(P.state);
  try { document.dispatchEvent(new CustomEvent("sakina:sheetopen")); } catch (e) {} }
function closeSheet(fromPop) { const s = $("#sheet"), c = $("#scrim"); if (s.hidden) return; Wave.stop();
  if (fromPop !== true && history.state && history.state.sheet) { history.back(); return; } s.classList.remove("show"); c.classList.remove("show"); setTimeout(() => { s.hidden = c.hidden = true; sheetBackground.forEach(x => { x.el.inert = x.inert; }); document.body.style.overflow = sheetOverflow; if (sheetReturnFocus && sheetReturnFocus.isConnected) sheetReturnFocus.focus({ preventScroll: true }); }, 380); }
$("#sheet").addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const controls = [...$("#sheet").querySelectorAll("button,input,select,a[href]")].filter(el => !el.disabled && el.getClientRects().length);
  if (!controls.length) return;
  const first = controls[0], last = controls[controls.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
$("#capOpen").onclick = openSheet; $("#sheetClose").onclick = () => closeSheet(); $("#scrim").onclick = () => closeSheet();
/* Surah text in the player sheet (Phase D): the module + its CSS load only on
   the first «نص السورة» tap, so the initial load carries just this stub. */
let playerTextLoading = null;
const loadPlayerText = () => {
  if (window.sakinaPlayerText) return Promise.resolve();
  if (!playerTextLoading) {
    if (!document.querySelector('link[data-sakina-player-text]')) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = "/player-text.css?v=d91190e4"; l.dataset.sakinaPlayerText = "1";
      document.head.appendChild(l);
    }
    playerTextLoading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "/player-text.js?v=644e3a12"; s.dataset.sakinaPlayerText = "1";
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    }).catch(e => { playerTextLoading = null; throw e; });
  }
  return playerTextLoading;
};
$("#shTextBtn").onclick = () => {
  if (window.sakinaPlayerText) { window.sakinaPlayerText.toggle(); return; }
  loadPlayerText().then(() => { if (window.sakinaPlayerText) window.sakinaPlayerText.toggle(); },
    () => toast("تعذّر تحميل نص السورة"));
};
/* «وضع العرض» (player-stage.js): full-screen vertical view for recording
   clips. It reuses player-text.js's text + timing api, so that loads first;
   mushaf-data.js loads only when «صفحة المصحف» is picked. */
let playerStageLoading = null;
$("#shStageBtn").onclick = () => {
  if (window.sakinaStage) { window.sakinaStage.open(); return; }
  if (!playerStageLoading) {
    if (!document.querySelector('link[data-sakina-player-stage]')) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = "/player-stage.css?v=733fc41f"; l.dataset.sakinaPlayerStage = "1";
      document.head.appendChild(l);
    }
    playerStageLoading = loadPlayerText().then(() => new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "/player-stage.js?v=a8d0dfa3"; s.dataset.sakinaPlayerStage = "1";
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    })).catch(() => { playerStageLoading = null; toast("تعذّر فتح وضع العرض"); });
  }
  playerStageLoading.then(() => { if (window.sakinaStage) window.sakinaStage.open(); });
};
/* Swipe down to close: the sheet follows the finger (with a little resistance), the scrim
   fades with it, and a quick flick closes it even when it moved less than 110px. */
(() => { let y0 = null, t0 = 0, dy = 0; const s = $("#sheet"), scrim = $("#scrim");
  const reset = () => { s.style.transition = ""; s.style.transform = ""; scrim.style.transition = ""; scrim.style.opacity = ""; };
  s.addEventListener("touchstart", e => { if (s.scrollTop <= 0 && !e.target.closest("input[type=range],select")) { y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; } }, { passive: true });
  s.addEventListener("touchmove", e => { if (y0 === null) return; dy = e.touches[0].clientY - y0;
    if (dy > 0) { const d = dy < 160 ? dy : 160 + (dy - 160) * .45; s.style.transition = "none"; s.style.transform = `translateY(${d}px)`;
      scrim.style.transition = "none"; scrim.style.opacity = String(Math.max(.15, 1 - d / 420)); } }, { passive: true });
  s.addEventListener("touchend", e => { if (y0 === null) return; dy = e.changedTouches[0].clientY - y0; const fast = dy > 40 && dy / Math.max(1, Date.now() - t0) > .55;
    y0 = null; reset(); if (dy > 110 || fast) closeSheet(); });
  s.addEventListener("touchcancel", () => { y0 = null; reset(); }, { passive: true });
  /* Mouse/pen drag from the grab handle and header art (touch keeps the
     whole-sheet gesture above). A real drag suppresses the click that
     follows it, so releasing over the handle does not also toggle close. */
  let py = null, pt = 0, pdy = 0, dragged = false;
  s.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (!e.target.closest(".grab,.sheet-art,.sheet-title,#shEyebrow")) return;
    py = e.clientY; pt = Date.now(); pdy = 0; dragged = false;
  });
  s.addEventListener("pointermove", e => {
    if (py === null) return;
    pdy = e.clientY - py;
    if (pdy > 6) dragged = true;
    if (pdy > 0) { const d = pdy < 160 ? pdy : 160 + (pdy - 160) * .45;
      s.style.transition = "none"; s.style.transform = `translateY(${d}px)`;
      scrim.style.transition = "none"; scrim.style.opacity = String(Math.max(.15, 1 - d / 420)); }
  });
  const pend = () => {
    if (py === null) return;
    const fast = pdy > 40 && pdy / Math.max(1, Date.now() - pt) > .55;
    py = null; reset();
    if (pdy > 110 || fast) closeSheet();
    pdy = 0;
  };
  s.addEventListener("pointerup", pend);
  s.addEventListener("pointercancel", () => { py = null; pdy = 0; reset(); });
  s.addEventListener("click", e => { if (dragged) { dragged = false; e.preventDefault(); e.stopPropagation(); } }, true);
})();

/* lock screen */
if ("mediaSession" in navigator) try {
  navigator.mediaSession.setActionHandler("play", () => { if (!P.want) toggle(); });
  navigator.mediaSession.setActionHandler("pause", stop);
  navigator.mediaSession.setActionHandler("nexttrack", () => next());
  navigator.mediaSession.setActionHandler("previoustrack", prev);
  navigator.mediaSession.setActionHandler("seekforward", () => { audio.currentTime += 15; });
  navigator.mediaSession.setActionHandler("seekbackward", () => { audio.currentTime -= 15; });
  try { navigator.mediaSession.setActionHandler("seekto", e => { if (P.cur && P.cur.kind === "file" && isFinite(e.seekTime)) audio.currentTime = e.seekTime; }); } catch (e) {}
} catch (e) {}

/* =========================================================
   ROUTER
   ========================================================= */
/* iPhone Safari only shows :active press styles when the page has a touch listener. */
document.addEventListener("touchstart", () => {}, { passive: true });
const VIEWS = ["radio", "quran", "ruqyah", "adhkar", "prayer"];
const inited = {};
/* row 36 (Dec 31, scroll memory): each section remembers how far down you were, so going back to a tab you already
   opened puts you where you left it, like an app's tab bar; a section opened for the first time starts at the top. */
const scrollMem = {}; let lastView = null;
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "radio";
  if (lastView && lastView !== v) scrollMem[lastView] = window.scrollY;
  const backTo = lastView && lastView !== v && inited[v] ? (scrollMem[v] || 0) : 0;
  lastView = v;
  document.body.dataset.activeView = v;
  const swap = () => {
    $$(".view").forEach(s => { s.hidden = s.dataset.view !== v; });
    $$("[data-nav]").forEach(a => a.dataset.nav === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  };
  swap();
  { const h = document.documentElement; h.style.scrollBehavior = "auto"; window.scrollTo(0, backTo); h.style.scrollBehavior = "";
    /* a section that grows as it refreshes gets the position again once it has drawn */
    if (backTo) requestAnimationFrame(() => { if (document.body.dataset.activeView === v && Math.abs(window.scrollY - backTo) > 2) { h.style.scrollBehavior = "auto"; window.scrollTo(0, backTo); h.style.scrollBehavior = ""; } }); }
  if (!inited[v]) { inited[v] = true; INIT[v](); }
  else if (v === "adhkar") applyAdhkarAuto();
  else if (v === "quran") refreshShelves();
  if (v === "prayer") tickPrayer();
  if (v === "radio" && window.sakinaToStations) { const go = window.sakinaToStations; window.sakinaToStations = null; requestAnimationFrame(go); }
  store.set("view", v);
  track("view_section", { section: v });
}
// The first view paints without the entry animation (it delayed LCP); later switches animate.
window.addEventListener("hashchange", () => { document.documentElement.classList.add("views-ready"); route(); });
/* SEO nav: header/footer links use real page URLs (/radio/, /quran/, …) so
   Google can follow them, but a plain left-click stays inside the app (no
   reload, the player keeps playing). Modifier keys, middle-click and
   right-click still open the real page; links inside .brand-intro keep
   their own handler. */
window.__sakinaRouterReady = true; /* inline guard in index.html stands down */
const SECTION_URLS = { "/": "radio", "/radio/": "radio", "/quran/": "quran", "/ruqyah/": "ruqyah", "/adhkar/": "adhkar", "/prayer-times/": "prayer" };
document.addEventListener("click", e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest("a"); if (!link) return;
  const view = SECTION_URLS[link.getAttribute("href")]; if (!view) return;
  if (link.closest(".brand-intro,.go-strip")) return;
  e.preventDefault();
  const hash = "#" + view;
  /* Dec 27 evening (his word): «الاذاعات لما ادوس عليها تفتح فوق الرئيسية مش تحت» —
     the five tabs (data-nav: bottom bar + desktop top bar) always open their
     view from the TOP of the page, Radios included. Only non-tab /radio/
     links in the page body/footer still take you down to the stations. */
  const toStations = view === "radio" && link.getAttribute("href") === "/radio/" && !link.dataset.nav;
  if (!toStations) window.sakinaToStations = null; /* a tab tap cancels any pending stations scroll */
  const goStations = () => { const t = $("#stationsHeading"); if (!t) return; const top = t.getBoundingClientRect().top + scrollY - (($("header.top") || {}).offsetHeight || 64) - 8; window.scrollTo({ top: Math.max(0, top), behavior: scrollBehavior() }); };
  if (location.hash === hash) { if (toStations) goStations(); else { if (view === "quran" && !$("#qReciter").hidden) $("#qBack").click(); window.scrollTo(0, 0); } return; }
  if (toStations) window.sakinaToStations = goStations;
  if (view === "quran" && !$("#qReciter").hidden) closeReciter(); /* row 152 */
  location.hash = hash;
});
{ const fixScroll = () => { if (location.hash === "#radio" && window.scrollY > 0 && window.scrollY < 160) requestAnimationFrame(() => window.scrollTo(0, 0)); };
  if (document.readyState === "complete") fixScroll(); else window.addEventListener("load", fixScroll, { once: true }); }
window.addEventListener("popstate", e => {
  const st = e.state || {};
  if (!st.sheet && !$("#sheet").hidden) closeSheet(true);
  if (!st.rec && !$("#qReciter").hidden) closeReciter();
  /* Forward navigation: the history entry says reciter/sheet, so reopen
     them instead of leaving the picker under a {rec} state. */
  if (st.rec && $("#qReciter").hidden && RECITERS.length) openReciter(st.rec, undefined, true);
  if (st.sheet && $("#sheet").hidden) openSheet(true, true);
});

/* =========================================================
   RADIO
   ========================================================= */
/* Station emblem: the city's first letter (without «ال») in the gold seal on each card;
   scripts/prerender_stations.py applies the same rule to the pre-rendered cards. */
const stEmblem = n => (n.startsWith("ال") && n.length > 3 ? n.slice(2) : n).slice(0, 1);
const stationItem = s => ({ kind: "live", key: "st:" + s.id, title: s.full, sub: s.note, eyebrow: "بث مباشر · " + s.tag, url: s.url, down: !!s.down });
let RADIOS = [], radShown = 6;
const INIT = {};
INIT.radio = () => {
  $("#stations").innerHTML = STATIONS.map(s => `
    <div class="station-fav"><button class="st" data-key="st:${s.id}" data-st="${s.id}">
      <span class="sr-only">تشغيل </span><span class="st-emblem" aria-hidden="true">${stEmblem(s.name)}</span><span class="flag">${s.tag}</span><h3>${s.name}</h3><small>${s.note}</small>
      <span class="mini pi">${IC.play}</span>
    </button>${favoriteButton("station", s.id, s.full)}</div>`).join("");
  $("#stations").onclick = e => { const f = e.target.closest("[data-fav-kind]"); if (f) { toggleFavorite(f.dataset.favKind, f.dataset.favId); const s = STATIONS.find(x => x.id === f.dataset.favId); if (s) f.outerHTML = favoriteButton("station", s.id, s.full); if (radioFavOnly) renderRadios(); return; } const b = e.target.closest("[data-st]"); if (!b) return;
    const s = STATIONS.find(x => x.id === b.dataset.st); store.set("lastStation", s.id);
    const was = !!(P.cur && P.cur.key === "st:" + s.id && P.want);
    if (P.cur && P.cur.key === "st:" + s.id) toggle(); else play(stationItem(s));
    /* Dec 24: the radio set now opens under the stations, so show it there instead of jumping to the top of the page. */
    if (!was) { const hero = $("#hero"); let n = 0; (function wait() { if (hero && hero.classList.contains("playing")) { const r = hero.getBoundingClientRect(); if (r.bottom > innerHeight - 90 || r.top < 0) hero.scrollIntoView({ behavior: scrollBehavior(), block: "center" }); } else if (++n < 30) setTimeout(wait, 100); })(); } };
  enhanceHub();
  loadRadios();
  paint(P.state);
};
function changeStation(step) {
  const saved = store.get("lastStation", "cairo");
  const current = P.cur && P.cur.key && P.cur.key.startsWith("st:") ? P.cur.key.slice(3) : saved;
  let index = STATIONS.findIndex(s => s.id === current);
  if (index < 0) index = 0;
  const s = STATIONS[(index + step + STATIONS.length) % STATIONS.length];
  store.set("lastStation", s.id); play(stationItem(s));
}
$("#radioPrev").onclick = () => changeStation(-1);
$("#radioNext").onclick = () => changeStation(1);
/* Radios hidden by URL slug. Dead streams: full audit 2026-12-11 rechecked
   every failure on both qurango hosts; these two 404 on both.
   Mo's product rule: ONLY riwaya Hafs (حفص عن عاصم) is offered site-wide,
   so every non-Hafs variant radio is hidden too (Warsh, Qalun, Duri,
   Khalaf, Susi, Bazi, Ibn Dhakwan, Asbahani). A reciter left with no Hafs
   radio (عبدالرشيد صوفي، محمد عبدالحكيم العبدالله، مفتاح السلطني)
   disappears from the radio list entirely. */
const HIDDEN_RADIO_SLUGS = new Set([
  "muftah_alsaltany", "nourin_siddig", /* dead on both hosts */
  "abdulbasit_abdulsamad_warsh", "mahmoud_khalil_alhussary_warsh", /* Warsh */
  "ali_alhuthaifi_qalon", /* Qalun */
  "abdulrasheed_soufi_khalaf", "abdulrasheed_soufi_assosi", /* Khalaf / Susi */
  "mohammad_abdullkarem_alasbahani", /* Asbahani; his murattal stays */
  "mohammad_alabdullah_albizi", "mohammad_alabdullah_aldorai", /* Bazi / Duri */
  "muftah_alsaltany_aldori_an_abi_amr", "muftah_alsaltany_aldorai", /* Duri */
  "muftah_alsaltany_ibn_thakwan_an_ibn_amr" /* Ibn Dhakwan */
]);
/* These two 500 on the backup host but play on the primary (audit
   2026-12-11), so their URLs are rewritten to qurango.net. */
const PRIMARY_HOST_SLUGS = new Set(["mohammad_rashad_alshareef", "saheh-muslim"]);
const radioSlug = url => (url.split("/").filter(Boolean).pop() || "").toLowerCase();
/* Duplicate-name radios differ by style, encoded in the URL slug (the
   non-Hafs riwaya variants are hidden above, per Mo's Hafs-only rule).
   Label them meaningfully instead of numbering them. */
const RADIO_VARIANTS = [
  [/_mojawwad$/, "مجود"]
];
const VARIANT_RANK = { "مرتل": 0, "مجود": 1 };
async function loadRadios() {
  try {
    const d = await getJSON(API + "radios?language=ar", "c:radios", 24);
    const featured = new Set(STATIONS.map(s => s.url));
    RADIOS = d.radios.filter(r => !featured.has(r.url) && !HIDDEN_RADIO_SLUGS.has(radioSlug(r.url)) && !["ترجمة معاني القرآن", "تكبير", "تفسير"].some(term => norm(r.name).includes(norm(term)))).map(r => ({ id: r.id, name: r.name.replace(/\*/g, "").replace(/^[\s\-–—]+|[\s\-–—]+$/g, "").replace(/^أذاعة\s+/, "").replace(/^ابراهيم(?=\s|$)/, "إبراهيم").replace(/\s+/g, " ").trim(), url: PRIMARY_HOST_SLUGS.has(radioSlug(r.url)) ? r.url.replace("backup.qurango.net", "qurango.net") : r.url, variant: (RADIO_VARIANTS.find(([re]) => re.test(radioSlug(r.url))) || [])[1] || "" }));
    const counts = new Map();
    RADIOS.forEach(r => counts.set(norm(r.name), (counts.get(norm(r.name)) || 0) + 1));
    /* A duplicate with no slug suffix is the murattal recording. */
    RADIOS.forEach(r => { if (!r.variant && counts.get(norm(r.name)) > 1) r.variant = "مرتل"; r.search = r.variant ? r.name + " " + r.variant : r.name; });
    RADIOS.sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name), "ar") || ((VARIANT_RANK[a.variant] ?? 2) - (VARIANT_RANK[b.variant] ?? 2)) || a.variant.localeCompare(b.variant, "ar"));
    $("#radCount").textContent = ard(RADIOS.length) + " إذاعة";
    buildRecRadioLinks();
    renderRadios();
    enhanceHub();
    if (!linksReady) ensureRecRadioLinks();
    if (deepLink.radio) {
      const r = RADIOS.find(x => String(x.id) === deepLink.radio);
      if (r) cueDeepLink({ kind: "live", key: "rad:" + r.id, title: "إذاعة " + r.name,
        sub: r.variant ? "إذاعة متواصلة · " + r.variant : "إذاعة متواصلة",
        eyebrow: "الإذاعات والقرّاء", url: r.url });
    }
  } catch (e) { $("#radList").innerHTML = `<div class="empty">تعذّر تحميل الإذاعات. <button class="link-btn" id="radRetry">إعادة المحاولة</button></div>`; $("#radRetry").onclick = loadRadios; }
}
/* Reciter ⇄ radio (Dec 23, Ahmed's ask): many reciters have both a full mushaf and a 24-hour
   radio on mp3quran, in two separate lists. They are linked by name so each row shows the other.
   A link is made only when exactly one reciter fits a radio's name, so a wrong pair never shows. */
const linkToks = s => norm(s).replace(/^اذاعه\s+/, "").replace(/(^|\s)(عبد|ابو)\s+(?=ال)/g, "$1$2").split(" ")
  .filter(w => w && !["الشيخ", "القارئ", "الدكتور"].includes(w));
let RAD_BY_REC = new Map(), REC_BY_RAD = new Map(), linksReady = false;
function reciterPool() {
  if (RECITERS.length) return RECITERS;
  const c = store.get("c:reciters", null);
  return c && c.d && Array.isArray(c.d.reciters) ? c.d.reciters.map(r => ({ id: r.id, name: String(r.name).trim() })) : [];
}
function buildRecRadioLinks() {
  const recs = reciterPool();
  if (!recs.length || !RADIOS.length) return false;
  const rt = recs.map(r => ({ r, t: linkToks(r.name) }));
  RAD_BY_REC = new Map(); REC_BY_RAD = new Map();
  RADIOS.forEach(ra => {
    if (radioCategory(ra.name) !== "reciters") return;
    const t = linkToks(ra.name); if (t.length < 2) return;
    let hit = rt.filter(x => x.t.join(" ") === t.join(" "));
    if (hit.length !== 1) hit = rt.filter(x => x.t[0] === t[0] && x.t[x.t.length - 1] === t[t.length - 1] && t.every(w => x.t.includes(w)));
    if (hit.length !== 1) return;
    const id = hit[0].r.id;
    REC_BY_RAD.set(String(ra.id), id);
    const cur = RAD_BY_REC.get(id);
    if (!cur || (cur.variant && !ra.variant) || (cur.variant !== "مرتل" && ra.variant === "مرتل")) RAD_BY_REC.set(id, ra);
  });
  linksReady = true;
  return true;
}
async function ensureRecRadioLinks() {
  if (linksReady) return true;
  try {
    if (!RADIOS.length) await loadRadios();
    if (!reciterPool().length) await getJSON(API + "reciters?language=ar", "c:reciters", 24);
  } catch (e) {}
  const ok = buildRecRadioLinks();
  if (ok) { if (RECITERS.length && $("#recList")) { renderShelf(); refreshShelves(); } if ($("#radList")) renderRadios(); enhanceHub(); if (curRec) syncRecRadio(curRec); }
  return ok;
}
/* the open reciter's own 24-hour radio, beside «متابعة القارئ», when mp3quran has one */
function syncRecRadio(r) {
  const fb = $("#followRec"); if (!fb || !r) return;
  let rb = document.getElementById("recRadio");
  if (!rb) { rb = document.createElement("button"); rb.type = "button"; rb.className = "chip rec-radio-chip"; rb.id = "recRadio";
    rb.onclick = () => playRadio(RADIOS.find(x => String(x.id) === rb.dataset.radio));
    /* Dec 27: follow and the reciter's radio sit together on one centred row under the name */
    let acts = fb.closest(".rec-acts"); if (!acts) { acts = document.createElement("div"); acts.className = "rec-acts"; fb.before(acts); acts.append(fb); }
    acts.append(rb); }
  const ra = RAD_BY_REC.get(r.id);
  rb.hidden = !ra;
  if (ra) { rb.dataset.radio = ra.id; rb.innerHTML = `<span class="live-dot" aria-hidden="true"></span>إذاعة القارئ متواصلة`; rb.setAttribute("aria-label", "تشغيل إذاعة " + r.name); }
}
function radioItem(r) {
  return { kind: "live", key: "rad:" + r.id, title: "إذاعة " + r.name, sub: r.variant ? "إذاعة متواصلة · " + r.variant : "إذاعة متواصلة", eyebrow: "الإذاعات والقرّاء", url: r.url };
}
function playRadio(r) { if (!r) return; if (P.cur && P.cur.key === "rad:" + r.id) { toggle(); return; } track("reciter_radio_play", { reciter: r.name }); play(radioItem(r)); }
/* from a radio row to the reciter's mushaf in the Quran tab */
async function goReciterMushaf(id) {
  track("radio_to_mushaf", { reciter_id: id });
  location.hash = "#quran";
  for (let i = 0; i < 60 && !RECITERS.length; i++) await new Promise(r => setTimeout(r, 150));
  if (RECITERS.length) openReciter(id);
}
/* Home «قرّاء مميزون»: a list one under another (his ask), each row with «المصحف» (the reciter's
   page) and «الإذاعة» (plays the reciter's radio) when one exists. Six rows, then «عرض الكل». */
function enhanceHub() {
  const rail = document.querySelector("#v-radio .hub-rail"); if (!rail) return;
  if (!rail.classList.contains("hub-list")) {
    rail.classList.add("hub-list");
    [...rail.querySelectorAll("a.hub-rec")].forEach((a, i) => {
      const row = document.createElement("div"); row.className = "hub-row"; row.setAttribute("role", "listitem"); row.style.setProperty("--i", i);
      a.removeAttribute("role"); a.parentNode.insertBefore(row, a); row.appendChild(a);
      const acts = document.createElement("span"); acts.className = "hub-acts";
      acts.innerHTML = `<a class="hub-act" href="${a.getAttribute("href")}">السور</a>`;
      row.appendChild(acts);
      if (i >= 6) row.classList.add("hub-more");
    });
    if (rail.querySelectorAll(".hub-row").length > 6) {
      const more = document.createElement("button"); more.type = "button"; more.className = "hub-showall";
      more.textContent = "عرض كل القرّاء المميزين"; more.setAttribute("aria-expanded", "false");
      more.onclick = () => { rail.classList.add("hub-open"); more.remove(); track("hub_reciters_all", {}); };
      rail.after(more);
    }
    rail.addEventListener("click", e => {
      const b = e.target.closest("[data-hub-radio]"); if (!b) return;
      e.preventDefault(); playRadio(RADIOS.find(x => String(x.id) === b.dataset.hubRadio));
    });
  }
  if (!linksReady) return;
  const recs = reciterPool().map(r => ({ r, t: linkToks(r.name) }));
  rail.querySelectorAll(".hub-row").forEach(row => {
    if (row.querySelector("[data-hub-radio]")) return;
    const name = (row.querySelector("a.hub-rec span:last-child") || {}).textContent || "";
    const t = linkToks(name); if (t.length < 2) return;
    let hit = recs.filter(x => x.t.join(" ") === t.join(" "));
    if (hit.length !== 1) hit = recs.filter(x => x.t[0] === t[0] && x.t[x.t.length - 1] === t[t.length - 1] && t.every(w => x.t.includes(w)));
    if (hit.length !== 1) hit = recs.filter(x => x.t[0] === t[0] && x.t[x.t.length - 1] === t[t.length - 1] && x.t.every(w => t.includes(w)));
    const ra = hit.length === 1 ? RAD_BY_REC.get(hit[0].r.id) : null;
    if (!ra) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "hub-act hub-act-radio"; b.dataset.hubRadio = ra.id;
    b.setAttribute("aria-label", "تشغيل إذاعة " + ra.name); b.innerHTML = `<span class="live-dot" aria-hidden="true"></span>الإذاعة`;
    row.querySelector(".hub-acts").appendChild(b);
  });
}
const RAD_KIND = { reciters: "تلاوات القارئ متواصلة", surahs: "سور وتلاوات مختارة", other: "أذكار ودروس وسيرة" };
function radioCategory(name) {
  const n = norm(name);
  if (/(اذكار|قصص|صحابه|السيره|الشمائل|صحيح|رياض الصالحين|فتاو|كتاب|رمضان)/.test(n)) return "other";
  if (/(سوره|تلاو|تراتيل|ايات|القران|الرقيه|متنوع)/.test(n)) return "surahs";
  return "reciters";
}
$("#radCategory").onchange = $("#radSort").onchange = () => { radShown = 12; renderRadios(); };
document.querySelectorAll(".rad-cats [data-cat]").forEach(b => b.addEventListener("click", () => { $("#radCategory").value = b.dataset.cat; radShown = 12; renderRadios(); }));
$("#radSortBtn").addEventListener("click", e => { const s = $("#radSort"); s.value = s.value === "za" ? "az" : "za"; e.currentTarget.setAttribute("aria-pressed", String(s.value === "za")); radShown = 12; renderRadios(); });
function renderRadios() {
  const q = norm($("#radSearch").value);
  const qt = q.replace(/\s+/g, "");
  const cat = $("#radCategory").value;
  document.querySelectorAll(".rad-cats [data-cat]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cat === cat)));
  /* Dec 24 (his ask: reciters and their radios in one place): a reciter radio that is linked to a
     reciter card plays from that card («الإذاعة»), so the plain list leaves it out; search still finds it. */
  const POOL = (q || radioFavOnly || !linksReady) ? RADIOS : RADIOS.filter(r => !REC_BY_RAD.has(String(r.id)));
  const catCounts = { all: POOL.length, reciters: 0, surahs: 0, other: 0 };
  POOL.forEach(r => catCounts[radioCategory(r.name)]++);
  document.querySelectorAll(".rad-cats [data-cat]").forEach(b => {
    let small = b.querySelector("small");
    if (!small) { small = document.createElement("small"); b.appendChild(small); }
    small.textContent = ard(catCounts[b.dataset.cat] || 0);
  });
  const favChip = $("#radFavOnly");
  let favSmall = favChip.querySelector("small");
  if (!favSmall) { favSmall = document.createElement("small"); favChip.appendChild(favSmall); }
  favSmall.textContent = ard(RADIOS.filter(r => isFavorite("radio", r.id)).length + STATIONS.filter(x => isFavorite("station", x.id)).length);
  let list = POOL.filter(r => (!radioFavOnly || isFavorite("radio", r.id)) && (cat === "all" || radioCategory(r.name) === cat) && matches(q, r.search || r.name));
  if (q) list.sort((a,b) => (tight(b.name).startsWith(qt)-tight(a.name).startsWith(qt)) || sortKey(a.name).localeCompare(sortKey(b.name),"ar"));
  else if ($("#radSort").value === "za") list.reverse();
  else if (cat === "all" && !radioFavOnly) { /* row 143: the first cards are the ones most asked for, the adhkar by the hour; the rest stays in its order */
    const hr = new Date().getHours(), first = ["ايات السكينه", hr >= 15 || hr < 3 ? "اذكار المساء" : "اذكار الصباح", "تلاوات خاشعه", "سوره الملك", "سوره البقره", "تراتيل قصيره"].map(norm), at = r => { const n = norm(r.name), i = first.findIndex(x => n.includes(x)); return i < 0 ? 99 : i; };
    list = list.map((r, i) => [at(r), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); }
  /* Favourites surface first in the plain list (stable: alphabetical inside
     each group), so a saved radio is one glance away without a filter tap. */
  const favFirst = !q && !radioFavOnly && list.some(r => isFavorite("radio", r.id));
  if (favFirst) list = [...list.filter(r => isFavorite("radio", r.id)), ...list.filter(r => !isFavorite("radio", r.id))];
  const favoriteStations = (q || radioFavOnly) ? STATIONS.filter(s => (!radioFavOnly || isFavorite("station", s.id)) && matches(q, `${s.full} ${s.name} ${s.tag} ${s.note}`) && (cat === "all" || radioCategory(s.full) === cat)) : [];
  $("#radCount").textContent = ard(list.length + favoriteStations.length) + " إذاعة";
  const shown = list.slice(0, radShown);
  const stationRows = favoriteStations.map(s => `<div class="fav-row"><button class="item" data-key="st:${esc(s.id)}" data-fav-station="${esc(s.id)}" aria-label="تشغيل ${esc(s.full)}"><span class="t"><b>${esc(s.full)}</b><small><span class="live-dot" aria-hidden="true"></span>${esc(s.tag)} · بث مباشر</small></span><span class="ic pi">${IC.play}</span></button>${favoriteButton("station", s.id, s.full)}</div>`).join("");
  const radioRow = r => `
    <div class="fav-row"><button class="item" data-key="rad:${r.id}" data-rad="${r.id}" aria-label="تشغيل إذاعة ${esc(r.search || r.name)}">
      ${recFace(REC_BY_RAD.get(String(r.id)))}
      <span class="t"><b>${esc(spName(r.name))}</b><small><span class="live-dot" aria-hidden="true"></span>${RAD_KIND[radioCategory(r.name)]}${r.variant ? ` <span class="variant">${esc(r.variant)}</span>` : ""}</small></span><span class="ic pi">${IC.play}</span>
    </button>${REC_BY_RAD.has(String(r.id)) ? `<button type="button" class="link-chip" data-rad-mushaf="${REC_BY_RAD.get(String(r.id))}" aria-label="كل سور ${esc(spName(r.name))}">السور</button>` : ""}${favoriteButton("radio", r.id, r.search || r.name)}</div>`;
  let rowsHtml = "";
  if (favFirst) {
    const favShown = shown.filter(r => isFavorite("radio", r.id));
    const restShown = shown.filter(r => !isFavorite("radio", r.id));
    if (favShown.length) rowsHtml += `<div class="group-h">المفضلة</div><div class="rows">` + favShown.map(radioRow).join("") + `</div>`;
    if (restShown.length) rowsHtml += `<div class="group-h">كل الإذاعات</div><div class="rows">` + restShown.map(radioRow).join("") + `</div>`;
  } else rowsHtml = `<div class="rows">` + stationRows + shown.map(radioRow).join("") + `</div>`;
  $("#radList").classList.toggle("no-anim", !!q); /* searching re-renders per keystroke: no entrance replay */
  $("#radList").innerHTML = (shown.length || stationRows) ? rowsHtml : (norm($("#radSearch").value) && !radioFavOnly) ? "" : `<div class="empty">${radioFavOnly ? "لا توجد إذاعات مفضلة مطابقة." : "لا توجد إذاعة بهذا الاسم"}</div>`;
  $("#radMore").hidden = list.length <= radShown;
  noteSearchResults("radio", $("#radSearch").value, list.length + favoriteStations.length);
  paint(P.state);
}
function showRadioSection(target) { const el = $(target); el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }); }
$(".discover-grid").addEventListener("click", e => {
  const b = e.target.closest("[data-discover]"); if (!b) return;
  const type = b.dataset.discover;
  if (type === "stations") { showRadioSection("#stationsHeading"); return; }
  if (type === "reciters") { openReciterList("", false); return; }
  if (type === "surahs") { location.href = "/surahs/"; return; }
  if (type === "favorites") { const panel = $("#favoriteChoices"); panel.hidden = !panel.hidden; b.setAttribute("aria-expanded", String(!panel.hidden)); return; }
  radioFavOnly = type === "favorites"; $("#radFavOnly").setAttribute("aria-pressed", String(radioFavOnly));
  $("#radCategory").value = type === "reciters" || type === "surahs" ? type : "all";
  $("#radSearch").value = ""; $("#quickRadioSearch").value = ""; radShown = 12;
  renderRadios(); showRadioSection("#radioListHeading");
});
function openReciterList(query, favoritesOnly) {
  closeReciter(); $("#qListen").click();
  recFavOnly = favoritesOnly; $("#recFavOnly").setAttribute("aria-pressed", String(recFavOnly));
  $("#recSearch").value = query; recShown = 25;
  if (RECITERS.length) { renderRecs(); }
  location.hash = "#quran";
}
$("#favoriteRadios").onclick = () => {
  radioFavOnly = true; $("#radFavOnly").setAttribute("aria-pressed", "true");
  $("#radCategory").value = "all"; $("#radSearch").value = ""; $("#quickRadioSearch").value = "";
  radShown = 12; renderRadios(); showRadioSection("#radioListHeading");
};
$("#favoriteReciters").onclick = () => openReciterList("", true);
$("#searchReciters").onclick = () => openReciterList($("#quickRadioSearch").value.trim(), false);
$("#quickRadioSearch").addEventListener("input", debounce(e => {
  radioFavOnly = false; $("#radFavOnly").setAttribute("aria-pressed", "false");
  $("#radCategory").value = "all"; $("#radSearch").value = e.target.value; radShown = 12; renderRadios();
}, 150));
$("#quickRadioSearch").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  e.preventDefault(); radioFavOnly = false; $("#radFavOnly").setAttribute("aria-pressed", "false");
  $("#radCategory").value = "all"; $("#radSearch").value = e.currentTarget.value; radShown = 12;
  renderRadios(); showRadioSection("#radioListHeading"); $("#radSearch").focus({preventScroll:true});
});
$(".brand-intro").addEventListener("click", e => {
  const link = e.target.closest("a"); if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const dest = link.getAttribute("href");
  if (dest === "/quran/") { e.preventDefault(); location.hash = "#quran"; }
  else if (dest === "/reciters/") { e.preventDefault(); openReciterList("", false); }
  else if (dest === "/radio/") { e.preventDefault(); showRadioSection("#stationsHeading"); }
  else if (dest === "/adhkar/") { e.preventDefault(); location.hash = "#adhkar"; }
});
$("#radSearch").addEventListener("input", e => { $("#quickRadioSearch").value = e.target.value; });
$("#radSearch").addEventListener("input", debounce(() => { radShown = 12; renderRadios(); }, 150));
$("#radSearch").addEventListener("input", debounce(e => { const q = e.target.value.trim(); if (q.length > 1) track("search", { area: "radio" }); }, 1500));
$("#radMore").onclick = () => { const n = $$("#radList .fav-row").length; radShown += 60; renderRadios(); riseIn($$("#radList .fav-row"), n); };
$("#radFavOnly").onclick = e => { radioFavOnly = !radioFavOnly; e.currentTarget.setAttribute("aria-pressed", radioFavOnly); radShown = 12; renderRadios(); };
$("#recFavOnly").onclick = e => { recFavOnly = !recFavOnly; e.currentTarget.setAttribute("aria-pressed", recFavOnly); recShown = 25; renderRecs(); animateRecList(); };
if ($("#recFilters")) $("#recFilters").onclick = e => { const b = e.target.closest("[data-rec-filter]"); if (!b) return;
  recFilter = b.dataset.recFilter; $$("#recFilters .chip").forEach(c => c.setAttribute("aria-pressed", String(c === b)));
  recShown = 25; renderRecs(); animateRecList(); track("reciter_filter", { filter: recFilter }); };
/* a short staggered fade so a filter change is seen to happen */
function animateRecList() {
  const el = $("#recList"); if (!el) return;
  el.classList.remove("rec-anim"); void el.offsetWidth; el.classList.add("rec-anim");
  [...el.querySelectorAll(".fav-row,.rail-item")].slice(0, 14).forEach((n, i) => n.style.setProperty("--i", i));
}
$("#radList").onclick = e => { const mu = e.target.closest("[data-rad-mushaf]"); if (mu) { goReciterMushaf(+mu.dataset.radMushaf); return; } const f = e.target.closest("[data-fav-kind]"); if (f) { toggleFavorite(f.dataset.favKind, f.dataset.favId); if (f.dataset.favKind === "station") { const tile = $("#stations").querySelector(`[data-fav-kind="station"][data-fav-id="${CSS.escape(f.dataset.favId)}"]`); const s = STATIONS.find(x => x.id === f.dataset.favId); if (tile && s) tile.outerHTML = favoriteButton("station", s.id, s.full); } renderRadios(); return; } const st = e.target.closest("[data-fav-station]"); if (st) { const s = STATIONS.find(x => x.id === st.dataset.favStation); if (s) { store.set("lastStation", s.id); if (P.cur && P.cur.key === "st:" + s.id) toggle(); else play(stationItem(s)); } return; } const b = e.target.closest("[data-rad]"); if (!b) return;
  const r = RADIOS.find(x => String(x.id) === b.dataset.rad);
  if (P.cur && P.cur.key === "rad:" + r.id) { toggle(); return; }
  play({ kind: "live", key: "rad:" + r.id, title: "إذاعة " + r.name, sub: r.variant ? "إذاعة متواصلة · " + r.variant : "إذاعة متواصلة", eyebrow: "الإذاعات والقرّاء", url: r.url }); };

/* =========================================================
   QURAN
   ========================================================= */
/* best-known reciters shown first, in this order (matched on name words).
   Same order as the /reciters/ directory page, so the site reads as one. */
const FAMOUS = [["العفاسي"], ["عبدالباسط"], ["المنشاوي"], ["الحصري"], ["السديس"], ["المعيقلي"], ["سعد", "الغامدي"], ["ياسر", "الدوسري"], ["الشريم"], ["الشاطري"], ["القطامي"],
  ["العجمي"], ["فارس", "عباد"], ["الطبلاوي"], ["مصطفي", "اسماعيل"], ["محمد", "رفعت"], ["البنا"], ["علي", "الحذيفي"], ["محمد", "ايوب"], ["علي", "جابر"], ["صلاح", "البدير"], ["ادريس", "ابكر"], ["محمد", "جبريل"], ["اسلام", "صبحي"], ["عبدالله", "الجهني"], ["رعد", "الكردي"], ["بندر", "بليله"], ["خالد", "الجليل"], ["عمر", "ضياء"], ["عبدالرحمن", "مسعد"], ["البلوشي"], ["محمد", "اللحيدان"], ["احمد", "نعينع"], ["عمر", "القزابري"], ["ياسين", "الجزائري"]]
  .map(a => a.map(w => w.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")));
/* tidy a few source names (mp3quran) for display and search */
const NAME_FIX = { "القارئ ياسين": "ياسين الجزائري", "شيخ أبو بكر الشاطري": "أبو بكر الشاطري", "بندر بليله": "بندر بليلة", "اسلام صبحي": "إسلام صبحي", "تلاوات إسلام صبحي": "إسلام صبحي", "عاصم اللحیدان": "عاصم اللحيدان", "وشيار حيدر اربيلي": "وشيار حيدر أربيلي", "معمر الأندونيسي": "معمر الإندونيسي" };
/* Mo's product rule: ONLY riwaya Hafs (حفص عن عاصم) is offered site-wide.
   A moshaf is kept only if the API marks it rewaya_id 1 (Hafs) — never by
   matching حفص in its display name, which a rename could break or a
   non-Hafs title could spoof. Every other riwaya is hidden, and a reciter
   with no Hafs moshaf disappears from the list entirely. */
const isHafsMoshaf = m => m.rewaya_id === 1;
/* Same recording on a second host (checked on CI Dec 26: all 114 lengths match within a second). */
const ALT_SOURCES = {
  "https://archive.org/download/mohammed-abada/": "https://ia801403.us.archive.org/24/items/mohammed-abada/",
  "https://download.quranicaudio.com/quran/hamad_sinan/": "https://archive.org/download/hamadsnan/",
  "https://download.quranicaudio.com/quran/abdulmun3im_abdulmubdi2/": "https://archive.org/download/abdalmonaim_abdallmobdiae/"
};
/* Reciters Mo asked for who are not in the mp3quran catalogue. Audio is hosted
   on archive.org (third-party uploads); only the surahs listed exist there, so
   each moshaf lists exactly those. Negative ids cannot collide with mp3quran. */
const CUSTOM_RECITERS = [
  { id: -101, name: "عمر بن ضياء الدين", moshaf: [{ id: -1011, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/omar-ben-diya-al-din/",
    list: [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 17, 18, 19, 20, 23, 24, 25, 29, 31, 32, 33, 34, 35, 40, 44, 47, 49, 50, 53, 55, 56, 57, 58, 59, 60, 62, 63, 64, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78] }] },
  { id: -102, name: "عبد الرحمن مسعد", moshaf: [{ id: -1021, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/010_20221110/",
    list: [10, 19, 23, 29, 32, 49, 73, 78, 87, 88, 100, 107] }] },
  /* Added 2026-12-13 after sequential verification of all 114 files each
     (range request per surah, 114/114 audio) on archive.org. Rights caveat:
     third-party uploads with no license stated by the uploader — flagged
     on /sources/; remove on any rights-holder request. */
  { id: -103, name: "الشحات محمد أنور", moshaf: [{ id: -1031, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/al-shahat-muhammad-anwar/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -104, name: "محمود الخشت", moshaf: [{ id: -1041, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/mahmoud-elkhosht/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -105, name: "حجاج الهنداوي", moshaf: [{ id: -1051, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/hajjaj-alhindawi/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  /* Added 2026-12-16 at Mo's request. The archive.org item (third-party
     upload, no license stated) holds 20 Hafs files; only the 14 complete
     surahs are listed. 009/017/019/020/034/035 are partial excerpts and are
     left out so a surah never stops midway. Flagged on /sources/. */
  { id: -106, name: "محمد أحمد حسن", moshaf: [{ id: -1061, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/muhammad-ahmad-hassan/",
    list: [1, 36, 47, 48, 49, 55, 56, 58, 67, 69, 75, 87, 89, 92] }] },
  /* Added 2026-12-16 at Mo's request (pioneers shelf). Both are third-party
     archive.org uploads with no license stated; flagged on /sources/.
     Al-Ruzaiqi: all 114 files checked against each surah's length, full mushaf.
     Hassan: the item holds 113 files; 004/006/007/083 are short excerpts and
     070 is missing, so those five are left out. Most files carry a suffix
     (002_3.mp3, 046_2.mp3), so the moshaf maps those surahs in `files`. */
  { id: -107, name: "أحمد الرزيقي", moshaf: [{ id: -1071, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/ahmed-al-ruzaiqi/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -108, name: "محمد عبد العزيز حصان", moshaf: [{ id: -1081, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/mohammad-abd-alazez-hassan-113sora-nquran.com/",
    list: Array.from({ length: 114 }, (_, i) => i + 1).filter(n => ![4, 6, 7, 70, 83].includes(n)),
    files: Object.fromEntries(Array.from({ length: 114 }, (_, i) => i + 1)
      .filter(n => n === 2 || (n >= 8 && n <= 11) || n >= 46)
      .map(n => [n, String(n).padStart(3, "0") + (n === 2 ? "_3" : "_2") + ".mp3"])) }] },
  /* Added 2026-12-17 at Mo's request, as selected clips: no complete surah
     set exists for these three, so each listed surah plays one radio
     recitation (a passage, not the whole surah), and the reciter card says
     «مختارة». Only files whose names state the surah and ayat are used.
     Al-Bahtimi and Shu'aisha: «التلاوات الإذاعية … الجزء الثالث» on
     archive.org, CC BY-NC-ND 4.0. Ghalwash: the «eza3a» radio collection,
     no license stated. All flagged on /sources/. Ghalwash plays the archive's
     _64kb.mp3 copies: two of the original 2008 uploads (Al-Baqarah, Al-Waqi'ah)
     do not decode in Chrome (audio check 2026-12-19). */
  { id: -109, name: "كامل يوسف البهتيمي", moshaf: [{ id: -1091, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/Tilawat-Sheikh-Kamel-Youssef-Al-Bahtimi-From-Egypt-Radio-Studio-Part3/",
    ...clipSet({ 2: "البقرة 142-160", 3: "آل عمران 33-54", 4: "النساء 24-41", 5: "المائدة 67-85",
      6: "الأنعام 13-36", 7: "الأعراف 65-89", 8: "الأنفال 22-44", 9: "التوبة 1-22", 13: "الرعد 19-38",
      15: "الحجر 1-48 الثالثة", 16: "النحل 75-94", 17: "الإسراء 1-24", 21: "الأنبياء 29-61",
      28: "القصص 12-28", 33: "الأحزاب 18-36", 39: "الزمر 53-75", 42: "الشورى 27-53 ",
      46: "الأحقاف 1-21", 56: "الواقعة 1-91" }) }] },
  { id: -110, name: "راغب مصطفى غلوش", moshaf: [{ id: -1101, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/GhalwashQuranEza3aCollection/",
    ...clipSet({ 2: "RaghibAlbaqarah233-249Eza3a_64kb", 4: "RaghibAlnesaa88-101Eza3a_64kb", 6: "RaghibAlan3aam95-122Eza3a_64kb",
      8: "RaghibAlanfal22-47Eza3a_64kb", 13: "RaghibAlra3dEza3a_64kb", 24: "RaghibAlnor35-57Eza3a_64kb",
      56: "RaghibAlwaqe3a1-62Eza3a_64kb" }) }] },
  { id: -111, name: "أبو العينين شعيشع", moshaf: [{ id: -1111, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/Tilawat-Sheikh-Abu-Al-Anin-Shaisha-From--Egypt-Radio-Studio-Part3/",
    ...clipSet({ 2: "البقرة 124-141", 3: "آل عمران 93-110", 4: "النساء 1-12", 5: "المائدة 109-120",
      6: "الأنعام 36-54", 10: "يونس 47-70", 12: "يوسف 53-70", 15: "الحجر 49-91", 16: "النحل 12-26",
      17: "الإسراء 23-49", 19: "مريم 1-29", 25: "الفرقان 21-43 نسخة أفضل", 26: "الشعراء 121-180",
      28: "القصص 1-22", 30: "الروم 1-27 نسخة أفضل", 33: "الأحزاب 1-19", 38: "ص 21-43",
      47: "محمد 1-24 نسخة أخرى", 54: "القمر 1-40", 60: "الممتحنة 1-12 نسخة كاملة" }) }] },
  /* Added 2026-12-21 at Mo's request. archive.org item "hamza-moaz":
     114 files 001-114.mp3, Hafs murattal, third-party upload with no
     license stated; flagged on /sources/, removed on any rights request. */
  { id: -112, name: "حمزة معاذ", moshaf: [{ id: -1121, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/hamza-moaz/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  /* Added 2026-12-21 on Mo's «ضيف المختارة»: selected surahs only, as on
     archive.org (third-party uploads). Fatih Seferagic: item marked Public
     Domain Mark by its uploader; some files are passages (002 = al-Baqarah
     94-105, 024 = short an-Nur passage), so the card says «مختارة».
     Muhammad al-Naqib (26 surahs) and Muhammad al-Ghazali (13): no license
     stated; flagged on /sources/. */
  { id: -113, name: "فاتح سفرجيك", moshaf: [{ id: -1131, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/20240427_20240427_1544/",
    list: [2, 4, 18, 19, 24, 25, 29, 30, 32, 34, 35, 36, 38],
    files: {"2": "002%20%20%D8%A7%D9%84%D8%B4%D9%8A%D8%AE%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83%20-%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D9%84%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A8%D9%82%D8%B1%D8%A9%20%2094%20-%20105.mp3", "4": "004%20%20SURAT%20NISA%2004%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%B3%D8%A7%D8%A1%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "18": "018%20%20%D9%81%D8%A7%D8%AA%D8%AC%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83%20II%20%D8%AA%D9%84%D8%A7%D9%88%D9%87%20%D9%85%D8%A4%D8%AB%D8%B1%D9%87%20%D8%AC%D8%AF%D8%A7%20II%20%D8%B3%D9%88%D8%B1%D9%87%20%D8%A7%D9%84%D9%83%D9%87%D9%81.mp3", "19": "019%20%20SURAT%20MARYAM%2019%20%D8%B3%D9%88%D8%B1%D8%A9%20%D9%85%D8%B1%D9%8A%D9%85%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "24": "024%20%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D9%88%D8%B1%20%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "25": "025%20%20SURAH%20FURQAN%2025%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A7%D9%86%20%20Fatih%20Seferagic%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "29": "029%20%20SURAT%20ANKABUT%2029%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B9%D9%86%D9%83%D8%A8%D9%88%D8%AA%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "30": "030%20%20SURAT%20RUM%2030%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B1%D9%88%D9%85%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "32": "032%20%20SURAT%20SAJDAH%2032%20%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B3%D8%AC%D8%AF%D8%A9%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "34": "034%20%20SURAT%20SABA%2034%20%20%D8%B3%D9%8F%D9%91%D9%88%D8%B1%D8%A9%20%D8%B3%D9%8E%D8%A8%D9%8E%D8%A3%20%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "35": "035%20%20SURAT%20FATIR%2035%20%20%D8%B3%D9%88%D8%B1%D8%A9%20%D9%81%D8%A7%D8%B7%D8%B1%20%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "36": "036%20%20SURAT%20YASEEN%2036%20%20%D8%B3%D9%88%D8%B1%D8%A9%20%D9%8A%D8%B3%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3", "38": "038%20%20SURAT%20SAAD%2038%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%B5%20%20%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%A6%20%D9%81%D8%A7%D8%AA%D8%AD%20%D8%B3%D9%81%D8%B1%D8%AC%D9%8A%D9%83.mp3"} }] },
  { id: -114, name: "محمد النقيب", moshaf: [{ id: -1141, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/333333333333333334444rdwsiy1433_gma3/",
    list: [1, 2, 12, 18, 31, 36, 50, 55, 56, 66, 67, 75, 76, 78, 79, 82, 85, 87, 88, 89, 91, 92, 93, 103, 108, 114] }] },
  { id: -115, name: "محمد الغزالي", moshaf: [{ id: -1151, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/4679799776469994433_gmail_115_201705/",
    list: [2, 12, 18, 23, 30, 31, 32, 46, 47, 48, 49, 50, 79],
    files: { 79: "079%20-%201435H.mp3" } }] },
  /* Added 2026-12-23 at Mo's request. Saeed al-Khatib: full mushaf, one
     archive.org item per surah (NNN_20230307, uploader album "Said Akhateeb
     Mushaf"), so the server is archive.org/download/ and each file carries its
     item (file names have two spaces after «سورة»). Mishari al-Baghli: 47 whole surahs from item
     055_20191aaaaaaaaaaaaaaaaaaaaaa125 (Tareeq al-Islam murattal). Both are
     third-party uploads with no license stated; flagged on /sources/. */
  { id: -116, name: "سعيد الخطيب", moshaf: [{ id: -1161, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/",
    list: Array.from({ length: 114 }, (_, i) => i + 1),
    files: { 1: "001_20230307/001%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D8%A7%D8%AA%D8%AD%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 2: "002_20230307/002%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A8%D9%82%D8%B1%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 3: "003_20230307/003%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A2%D9%84%20%D8%B9%D9%85%D8%B1%D8%A7%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 4: "004_20230307/004%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%B3%D8%A7%D8%A1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 5: "005_20230307/005%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%A7%D8%A6%D8%AF%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 6: "006_20230307_20230307/006%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D9%86%D8%B9%D8%A7%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 7: "007_20230307/007%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D8%B9%D8%B1%D8%A7%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 8: "008_20230307/008%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D9%86%D9%81%D8%A7%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 9: "009_20230307/009%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D9%88%D8%A8%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 10: "010_20230307/010%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%8A%D9%88%D9%86%D8%B3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 11: "011_20230307/011%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%87%D9%88%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 12: "012_20230307/012%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%8A%D9%88%D8%B3%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 13: "013_20230307/013%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B1%D8%B9%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 14: "014_20230307/014%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A5%D8%A8%D8%B1%D8%A7%D9%87%D9%8A%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 15: "015_20230307/015%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%AC%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 16: "016_20230307/016%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%AD%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 17: "017_20230307/017%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A5%D8%B3%D8%B1%D8%A7%D8%A1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 18: "018_20230307/018%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%83%D9%87%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 19: "019_20230307/019%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%85%D8%B1%D9%8A%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 20: "020_20230307/020%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%B7%D9%87%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 21: "021_20230307/021%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D9%86%D8%A8%D9%8A%D8%A7%D8%A1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 22: "022_20230307/022%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%AC%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 23: "023_20230307/023%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%A4%D9%85%D9%86%D9%88%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 24: "024_20230307/024%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D9%88%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 25: "025_20230307/025%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D8%B1%D9%82%D8%A7%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 26: "026_20230307/026%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B4%D8%B9%D8%B1%D8%A7%D8%A1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 27: "027_20230307/027%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D9%85%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 28: "028_20230307/028%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D8%B5%D8%B5%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 29: "029_20230307/029%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B9%D9%86%D9%83%D8%A8%D9%88%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 30: "030_20230307/030%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B1%D9%88%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 31: "031_20230307/031%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%84%D9%82%D9%85%D8%A7%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 32: "032_20230307/032%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B3%D8%AC%D8%AF%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 33: "033_20230307/033%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D8%AD%D8%B2%D8%A7%D8%A8%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 34: "034_20230307/034%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%B3%D8%A8%D8%A3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 35: "035_20230307/035%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%81%D8%A7%D8%B7%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 36: "036_20230307/036%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%8A%D8%B3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 37: "037_20230307/037%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B5%D8%A7%D9%81%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 38: "038_20230307/038%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%B5%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 39: "039_20230307/039%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B2%D9%85%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 40: "040_20230307/040%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%BA%D8%A7%D9%81%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 41: "041_20230307/041%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%81%D8%B5%D9%84%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 42: "042_20230307_202303/042%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B4%D9%88%D8%B1%D9%89%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 43: "043_20230307/043%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B2%D8%AE%D8%B1%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 44: "044_20230307/044%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AF%D8%AE%D8%A7%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 45: "045_20230307/045%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AC%D8%A7%D8%AB%D9%8A%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 46: "046_20230307/046%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D8%AD%D9%82%D8%A7%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 47: "047_20230307/047%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%85%D8%AD%D9%85%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 48: "048_20230307/048%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D8%AA%D8%AD%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 49: "049_20230307/049%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%AC%D8%B1%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 50: "050_20230307/050%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 51: "051_20230307/051%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B0%D8%A7%D8%B1%D9%8A%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 52: "052_20230307/052%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B7%D9%88%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 53: "053_20230307/053%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%AC%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 54: "054_20230307/054%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D9%85%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 55: "055_20230307/055%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B1%D8%AD%D9%85%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 56: "056_20230307/056%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%88%D8%A7%D9%82%D8%B9%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 57: "057_20230307/057%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%AF%D9%8A%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 58: "058_20230307/058%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%AC%D8%A7%D8%AF%D9%84%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 59: "059_20230307/059%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%B4%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 60: "060_20230307/060%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D9%85%D8%AA%D8%AD%D9%86%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 61: "061_20230307/061%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B5%D9%81%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 62: "062_20230307/062%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AC%D9%85%D8%B9%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 63: "063_20230307/063%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D9%86%D8%A7%D9%81%D9%82%D9%88%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 64: "064_20230307/064%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D8%BA%D8%A7%D8%A8%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 65: "065_20230307/065%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B7%D9%84%D8%A7%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 66: "066_20230307/066%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D8%AD%D8%B1%D9%8A%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 67: "067_20230307/067%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D9%84%D9%83%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 68: "068_20230307/068%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D9%84%D9%85%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 69: "069_20230307/069%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AD%D8%A7%D9%82%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 70: "070_20230307/070%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B1%D8%AC%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 71: "071_20230307/071%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%86%D9%88%D8%AD%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 72: "072_20230307/072%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AC%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 73: "073_20230307/073%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%B2%D9%85%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 74: "074_20230307/074%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%AF%D8%AB%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 75: "075_20230307/075%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D9%8A%D8%A7%D9%85%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 76: "076_20230307/076%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A5%D9%86%D8%B3%D8%A7%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 77: "077_20230307/077%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%B1%D8%B3%D9%84%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 78: "078_20230307/078%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%A8%D8%A3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 79: "079_20230307/079%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%A7%D8%B2%D8%B9%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 80: "080_20230307/080%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%B9%D8%A8%D8%B3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 81: "081_20230307/081%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D9%83%D9%88%D9%8A%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 82: "082_20230307/082%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A7%D9%86%D9%81%D8%B7%D8%A7%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 83: "083_20230307/083%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%B7%D9%81%D9%81%D9%8A%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 84: "084_20230307/084%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A7%D9%86%D8%B4%D9%82%D8%A7%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 85: "085_20230307/085%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A8%D8%B1%D9%88%D8%AC%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 86: "086_20230307/086%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B7%D8%A7%D8%B1%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 87: "087_20230307/087%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A3%D8%B9%D9%84%D9%89%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 88: "088_20230307/088%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%BA%D8%A7%D8%B4%D9%8A%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 89: "089_20230307/089%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D8%AC%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 90: "090_20230307/090%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 91: "091_20230307/091%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B4%D9%85%D8%B3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 92: "092_20230307/092%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%84%D9%8A%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 93: "093_20230307/093%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B6%D8%AD%D9%89%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 94: "094_20230307/094%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B4%D8%B1%D8%AD%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 95: "095_20230307/095%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D9%8A%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 96: "096_20230307/096%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B9%D9%84%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 97: "097_20230307/097%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D8%AF%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 98: "098_20230307/098%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A8%D9%8A%D9%86%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 99: "099_20230307/099%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B2%D9%84%D8%B2%D9%84%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 100: "100_20230307/100%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B9%D8%A7%D8%AF%D9%8A%D8%A7%D8%AA%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 101: "101_20230307/101%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%B9%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 102: "102_20230307/102%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%AA%D9%83%D8%A7%D8%AB%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 103: "103_20230307/103%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%B9%D8%B5%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 104: "104_20230307/104%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%87%D9%85%D8%B2%D8%A9%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 105: "105_20230307/105%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D9%8A%D9%84%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 106: "106_20230307/106%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D9%82%D8%B1%D9%8A%D8%B4%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 107: "107_20230307/107%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%A7%D8%B9%D9%88%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 108: "108_20230307/108%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%83%D9%88%D8%AB%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 109: "109_20230307/109%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%83%D8%A7%D9%81%D8%B1%D9%88%D9%86%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 110: "110_20230307/110%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%B5%D8%B1%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 111: "111_20230307/111%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%85%D8%B3%D8%AF%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 112: "112_20230307/112%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D8%A5%D8%AE%D9%84%D8%A7%D8%B5%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 113: "113_20230307/113%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%81%D9%84%D9%82%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3", 114: "114_20230307/114%20%D8%B3%D9%88%D8%B1%D8%A9%20%20%D8%A7%D9%84%D9%86%D8%A7%D8%B3%20%D8%AA%D9%84%D8%A7%D9%88%D8%A9%20%D8%B3%D8%B9%D9%8A%D8%AF%20%D8%A7%D9%84%D8%AE%D8%B7%D9%8A%D8%A8.mp3" } }] },
  { id: -117, name: "مشاري البغلي", moshaf: [{ id: -1171, rewaya_id: 1, rw: "حفص عن عاصم", type: "تلاوات مختارة",
    server: "https://archive.org/download/055_20191aaaaaaaaaaaaaaaaaaaaaa125/",
    list: [1, 51, 54, 55, 62, 63, 67, 68, 69, 70, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
    files: { 1: "001%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%81%D8%A7%D8%AA%D8%AD%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 51: "051%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B0%D8%A7%D8%B1%D9%8A%D8%A7%D8%AA%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 54: "054%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D9%85%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 55: "055%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B1%D8%AD%D9%85%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 62: "062%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%AC%D9%85%D8%B9%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 63: "063%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D9%86%D8%A7%D9%81%D9%82%D9%88%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 67: "067%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D9%84%D9%83%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 68: "068%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D9%84%D9%85%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 69: "069%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%AD%D8%A7%D9%82%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 70: "070%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B1%D8%AC%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 78: "078%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%A8%D8%A3%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 79: "079%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%A7%D8%B2%D8%B9%D8%A7%D8%AA%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 80: "080%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%B9%D8%A8%D8%B3%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 81: "081%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%AA%D9%83%D9%88%D9%8A%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 82: "082%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A7%D9%86%D9%81%D8%B7%D8%A7%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 83: "083%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D8%B7%D9%81%D9%81%D9%8A%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 84: "084%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A7%D9%86%D8%B4%D9%82%D8%A7%D9%82%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 85: "085%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A8%D8%B1%D9%88%D8%AC%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 86: "086%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B7%D8%A7%D8%B1%D9%82%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 87: "087%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A3%D8%B9%D9%84%D9%89%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 88: "088%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%BA%D8%A7%D8%B4%D9%8A%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 89: "089%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%81%D8%AC%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 90: "090%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A8%D9%84%D8%AF%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 91: "091%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B4%D9%85%D8%B3%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 92: "092%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%84%D9%8A%D9%84%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 93: "093%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B6%D8%AD%D9%89%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 94: "094%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B4%D8%B1%D8%AD%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 95: "095%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%AA%D9%8A%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 96: "096%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B9%D9%84%D9%82%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 97: "097%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D8%AF%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 98: "098%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A8%D9%8A%D9%86%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 99: "099%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B2%D9%84%D8%B2%D9%84%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 100: "100%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B9%D8%A7%D8%AF%D9%8A%D8%A7%D8%AA%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 101: "101%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D8%A7%D8%B1%D8%B9%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 102: "102%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%AA%D9%83%D8%A7%D8%AB%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 103: "103%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%B9%D8%B5%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 104: "104%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%87%D9%85%D8%B2%D8%A9%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 105: "105%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%81%D9%8A%D9%84%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 106: "106%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D9%82%D8%B1%D9%8A%D8%B4%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 107: "107%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D8%A7%D8%B9%D9%88%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 108: "108%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%83%D9%88%D8%AB%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 109: "109%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%83%D8%A7%D9%81%D8%B1%D9%88%D9%86%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 110: "110%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%B5%D8%B1%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 111: "111%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%85%D8%B3%D8%AF%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 112: "112%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A5%D8%AE%D9%84%D8%A7%D8%B5%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 113: "113%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%81%D9%84%D9%82%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3", 114: "114%20-%20%D8%B3%D9%88%D8%B1%D8%A9%20%D8%A7%D9%84%D9%86%D8%A7%D8%B3%20-%20%D9%85%D8%B4%D8%A7%D8%B1%D9%8A%20%D8%A7%D9%84%D8%A8%D8%BA%D9%84%D9%8A.mp3" } }] },
  /* Added 2026-12-26 at his request, from QuranicAudio (section "Recitations", Hafs). Checked on CI:
     all 114 files exist for each, durations match a full mushaf (no excerpts), byte ranges and CORS work.
     Not in the mp3quran catalogue or this list (by Arabic/English name and server). QuranicAudio allows
     free non-commercial use and names no license for streaming elsewhere; flagged on /sources/,
     removed on any rights-holder request. */
  { id: -118, name: "أحمد طاحون", moshaf: [{ id: -1181, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/ahmad_tahoun/mp3/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -119, name: "فرمان شواني", moshaf: [{ id: -1191, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/farman_shawani/mp3/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -120, name: "عاصم عبد العليم", moshaf: [{ id: -1201, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/asim_abdulaleem/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -121, name: "عزيز عليلي", moshaf: [{ id: -1211, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/aziz_alili/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -122, name: "حمد سنان", moshaf: [{ id: -1221, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/hamad_sinan/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -123, name: "عبد المنعم عبد المبدئ", moshaf: [{ id: -1231, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/abdulmun3im_abdulmubdi2/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  /* Added 2026-12-26 at his request. archive.org item "ahmed-kasab" (third-party upload, no license
     stated): 114 files, every length in line with a full mushaf (no excerpts). Not in the mp3quran
     catalogue or this list. The item doesn't name the riwayah; his other uploads say Hafs features
     (توسط المنفصل). Flagged on /sources/; removed on any rights-holder request. */
  { id: -124, name: "أحمد كاسب", moshaf: [{ id: -1241, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/ahmed-kasab/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  /* Full Hafs recording, 001–114 verified against the archive.org manifest. */
  { id: -125, name: "محمد عبادة", aliases: "Mohamed Obada Mohammed Abada Muhammad Obada Mohamed Ebada", moshaf: [{ id: -1251, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://archive.org/download/mohammed-abada/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  /* Full Hafs recordings from QuranicAudio, catalogue entries 61 and 90. */
  { id: -126, name: "صدقات علي", aliases: "Sadaqat Ali Sadaqat Alee", moshaf: [{ id: -1261, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/sadaqat_ali/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
  { id: -127, name: "محمد سليمان باتل", aliases: "Muhammad Sulaiman Patel Mohamed Suleiman Patel محمد سليمان باتيل", moshaf: [{ id: -1271, rewaya_id: 1, rw: "حفص عن عاصم", type: "مرتل",
    server: "https://download.quranicaudio.com/quran/muhammad_patel/",
    list: Array.from({ length: 114 }, (_, i) => i + 1) }] },
];
/* A clip moshaf from { surah: file name without .mp3 }: the sorted surah
   list plus the URL-encoded file for each surah. */
function clipSet(names) {
  const list = Object.keys(names).map(Number).sort((a, b) => a - b);
  return { list, files: Object.fromEntries(list.map(n => [n, encodeURIComponent(names[n] + ".mp3")])) };
}
/* A moshaf's audio file for surah n: NNN.mp3 under its server, unless the
   moshaf maps that surah to another file name in `files`. */
function surahUrl(server, files, n) {
  return server + ((files && files[n]) || String(n).padStart(3, "0") + ".mp3");
}
/* «أصوات هادية تستحق الاكتشاف» discovery shelf, in Mo's order. Members are
   matched against the loaded catalogue (custom reciters included) by
   normalized name; counts shown are the actual Hafs moshaf sizes. */
const CALM = ["عمر بن ضياء الدين", "حمزة معاذ", "فاتح سفرجيك", "عبد الرحمن مسعد", "منصور السالمي", "أنس العمادي", "حسن صالح",
  "عبدالله الخلف", "هيثم الجدعاني", "بدر التركي", "ماجد الزامل", "صالح الهبدان", "عمر الدريويز", "فهد الكندري",
  "عبدالرحمن الماجد", "ناصر العصفور", "عبدالله الموسى", "أحمد ديبان", "رامي الدعيس", "عبدالرحمن العوسي"];
const SURAH_NAMES_AR = ["الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس", "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه", "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم", "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر", "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق", "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة", "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج", "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس", "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد", "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات", "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر", "المسد", "الإخلاص", "الفلق", "الناس"];
window.sakinaSurahName = n => SURAH_NAMES_AR[n - 1] || "";
const SURAH_SLUGS = ["al-fatiha", "al-baqarah", "aal-e-imran", "an-nisa", "al-maidah", "al-anam", "al-araf", "al-anfal", "at-tawba", "yunus", "hud", "yusuf", "ar-rad", "ibrahim", "al-hijr", "an-nahl", "al-isra", "al-kahf", "maryam", "taha", "al-anbiya", "al-hajj", "al-muminun", "an-nur", "al-furqan", "ash-shuara", "an-naml", "al-qasas", "al-ankabut", "ar-rum", "luqman", "as-sajdah", "al-ahzab", "saba", "fatir", "ya-sin", "as-saffat", "sad", "az-zumar", "ghafir", "fussilat", "ash-shura", "az-zukhruf", "ad-dukhan", "al-jathiyah", "al-ahqaf", "muhammad", "al-fath", "al-hujurat", "qaf", "adh-dhariyat", "at-tur", "an-najm", "al-qamar", "ar-rahman", "al-waqiah", "al-hadid", "al-mujadila", "al-hashr", "al-mumtahanah", "as-saff", "al-jumuah", "al-munafiqun", "at-taghabun", "at-talaq", "at-tahrim", "al-mulk", "al-qalam", "al-haqqah", "al-maarij", "nuh", "al-jinn", "al-muzzammil", "al-muddaththir", "al-qiyamah", "al-insan", "al-mursalat", "an-naba", "an-naziat", "abasa", "at-takwir", "al-infitar", "al-mutaffifin", "al-inshiqaq", "al-buruj", "at-tariq", "al-ala", "al-ghashiyah", "al-fajr", "al-balad", "ash-shams", "al-layl", "ad-duha", "ash-sharh", "at-tin", "al-alaq", "al-qadr", "al-bayyinah", "az-zalzalah", "al-adiyat", "al-qariah", "at-takathur", "al-asr", "al-humazah", "al-fil", "quraysh", "al-maun", "al-kawthar", "al-kafirun", "an-nasr", "al-masad", "al-ikhlas", "al-falaq", "an-nas"];
/* offline save list state (row 27; used by renderSuras, declared early so a restored reciter can paint). */
var saveMode = false;

var SV_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
var SV_DONE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="var(--panel,#fff)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let calmIds = new Set();let RECITERS = [], SUWAR = Object.fromEntries(SURAH_NAMES_AR.map((n, i) => [i + 1, n])), recShown = 25, curRec = null, curMoshaf = null;
/* Phase F reciter shelves. Members are catalogue ids (mp3quran), every one
   verified to carry a Hafs moshaf, so the Hafs-only catalogue filter above
   is the gate: an id that ever loses its Hafs moshaf simply drops off its
   shelf instead of showing a dead card. No reciter appears twice in the
   default view: shelf members (curated + calm + picks) are excluded from
   the «الأشهر» rail and the alphabetical list, while search and the
   favorites filter still find them there. */
const REC_PHOTOS = {
  // Also needed before the remote catalogue has populated the folder aliases.
  5: "ahmad-al-ajmi", 9: "ahmad-naina", 30: "saad-al-ghamdi", 111: "muhammad-jibreel",
  112: "muhammad-siddiq-al-minshawi", 118: "mahmoud-khalil-al-husary", 121: "mahmoud-ali-al-banna",
  123: "mishary-rashid-alafasy", 125: "mostafa-ismail", 160: "adel-al-kalbani", 231: "hazza-al-balushi",
  55: "abdulaziz-al-ahmad",
  67: "abdulmuhsin-al-qasim",
  205: "ahmad-al-hudhaify",
  43: "salah-al-budair",
  6: "ahmad-al-hawashi",
  41: "saleh-al-talib",
  38: "sherzad-taher",
  254: "badr-al-turki",
  13: "al-zain-mohamed-ahmed",
  "-125": "mohamed-obada", 54: "abdulrahman-al-sudais", 31: "saud-al-shuraim", 102: "maher-al-muaiqly",
  92: "yasser-al-dosari", 86: "nasser-al-qatami", 74: "ali-al-hudhaifi", 62: "abdullah-al-juhani",
  217: "bandar-balila", 221: "raad-al-kurdi", 253: "islam-sobhi", 51: "abdulbasit-abdulsamad",
  /* Dec 26 (his ask: the photos that exist, free licences only): Commons, credited on /sources/#reciter-photos. */
  241: "muhammad-refaat", "-105": "hajjaj-al-hindawi", "-109": "kamel-yusuf-al-bahtimi", "-110": "ragheb-ghalwash", "-111": "abu-al-ainain-shuaisha" };
/* Photos added 2026-12-19 (same rule: Wikimedia Commons, credited on
   /sources/#reciter-photos), matched by the reciter's audio folder so no
   catalogue id has to be looked up. Filled into REC_PHOTOS when the
   catalogue loads. */
const PHOTO_BY_FOLDER = { "mahmoud-husary": "mahmoud-khalil-al-husary", "muhammad-minshawi": "muhammad-siddiq-al-minshawi",
  "mustafa-ismail": "mostafa-ismail", "mishary-alafasy": "mishary-rashid-alafasy", "ahmad-ajmi": "ahmad-al-ajmi",
  "ahmad-naina": "ahmad-naina", "hazza-balushi": "hazza-al-balushi", "saad-ghamdi": "saad-al-ghamdi",
  "adel-kalbani": "adel-al-kalbani", "bna": "mahmoud-ali-al-banna", "muhammad-jibreel": "muhammad-jibreel" };
/* Fallback by name, for a reciter whose audio sits in another folder than
   the one above (e.g. a second mp3quran id for the same voice). */
// Exact names for tracks without a catalogue ID (ruqyah, radio and saved queues).
const PHOTO_BY_NAME = new Map([
  ["محمد عبادة", -125],
  ["أبو العينين شعيشع", -111],
  ["راغب مصطفى غلوش", -110],
  ["كامل يوسف البهتيمي", -109],
  ["حجاج الهنداوي", -105],
  ["أحمد بن علي العجمي", 5],
  ["أحمد الحواشي", 6],
  ["أحمد نعينع", 9],
  ["الزين محمد أحمد", 13],
  ["سعد الغامدي", 30],
  ["سعود الشريم", 31],
  ["شيرزاد عبدالرحمن طاهر", 38],
  ["صالح آل طالب", 41],
  ["صلاح البدير", 43],
  ["عبدالباسط عبدالصمد", 51],
  ["عبدالرحمن السديس", 54],
  ["عبدالعزيز الأحمد", 55],
  ["عبدالله عواد الجهني", 62],
  ["عبدالمحسن القاسم", 67],
  ["علي بن عبدالرحمن الحذيفي", 74],
  ["ناصر القطامي", 86],
  ["ياسر الدوسري", 92],
  ["ماهر المعيقلي", 102],
  ["محمد جبريل", 111],
  ["محمد صديق المنشاوي", 112],
  ["محمود خليل الحصري", 118],
  ["محمود علي البنا", 121],
  ["مشاري العفاسي", 123],
  ["مصطفى إسماعيل", 125],
  ["عادل الكلباني", 160],
  ["أحمد الحذيفي", 205],
  ["بندر بليله", 217],
  ["رعد محمد الكردي", 221],
  ["هزاع البلوشي", 231],
  ["محمد رفعت", 241],
  ["إسلام صبحي", 253],
  ["بدر التركي", 254],
  ["أحمد العجمي", 5], ["عبد الله الجهني", 62], ["علي الحذيفي", 74], ["رعد الكردي", 221]
].map(([name, id]) => [tight(name), REC_PHOTOS[id]]));
function trackPortrait(it) {
  if (it.rec != null && Object.prototype.hasOwnProperty.call(REC_PHOTOS, it.rec)) return REC_PHOTOS[it.rec];
  const radio = it.kind === "live" && /^rad:/.test(it.key || "");
  if (it.kind === "live" && !radio) return "";
  const name = tight(radio ? String(it.title || "").replace(/^إذاعة\s+/, "") : it.sub);
  if (!name) return "";
  const rec = RECITERS.find(x => tight(x.name) === name);
  return PHOTO_BY_NAME.get(name) || (rec && REC_PHOTOS[rec.id]) || "";
}
function photoFolder(server) {
  try { const seg = new URL(server).pathname.split("/").filter(Boolean); return seg[0] === "audio" ? seg[1] : seg[0]; } catch (e) { return ""; }
}
/* Photo cards use verified photos credited in
   /sources/#reciter-photos. Everyone else gets the typographic card in the
   same frame, so the mix reads as one design, not missing images. */
const SHELVES = [
  { key: "greats", rail: "#greatsRail", shelf: "#greatsShelf",
    ids: [54, 31, 102, 123, 92, 30, 4, 86, 74, 62, 217, 43, 21, 17, 221, 253, 61, 60, 160, 108, 49, 162, 109, 76] },
  { key: "pioneers", rail: "#pioneersRail", shelf: "#pioneersShelf",
    /* Dec 26: محمد أيوب and علي جابر moved to «كبار القرّاء»; this shelf is the Egyptian radio's heritage voices. */
    ids: [241, 51, 118, 112, 125, 121, 106, 111, 37, 9, 77, 278, -103, -104, -105, -107, -108, -109, -110, -111] }
];
let shelfIds = new Set(), picksIds = new Set();
/* Typographic cover: the name people call the reciter by (last word, or the
   last two after آل / بن / عبد / ضياء / أبو), not a single letter. */
function shortName(n) {
  const w = String(n || "").trim().split(/\s+/);
  if (w.length < 2) return w[0] || "";
  return /^(آل|بن|ابن|عبد|ضياء|أبو|ابو)$/.test(w[w.length - 2]) ? w.slice(-2).join(" ") : w[w.length - 1];
}
function nameArt(name) {
  return `<span class="rec-art typo" aria-hidden="true"><span class="typo-arch"></span><span class="typo-mono is-name is-full${name.length > 12 ? " is-long" : ""}">${esc(spName(name))}</span><span class="typo-rule"></span></span>`;
}
// Image errors do not bubble. Cover both lazy and dynamically rendered portraits,
// leaving unrelated images (including mushaf pages) alone.
function portraitError(img) {
  if (!(img instanceof HTMLImageElement) || !img.isConnected || !img.complete || img.naturalWidth) return;
  const src = img.getAttribute("src");
  if (!src || !src.startsWith("/reciters/photos/")) return;
  const box = img.parentElement;
  if (img.matches("#sheet .sk-photo")) {
    // The existing artwork observers restore the mosque, mini and lock covers.
    const sheet = $("#sheet");
    if (sheet.dataset.photo === src) delete sheet.dataset.photo;
  } else if (box.matches(".rec-art")) {
    box.outerHTML = nameArt(box.parentElement.querySelector("b").textContent);
  } else if (box.matches("#recAvatar")) {
    box.classList.remove("has-photo");
    box.textContent = monogram(img.alt.replace(/^صورة القارئ /, ""));
  } else if (box.matches(".medal.av-photo")) {
    box.remove();
  } else if (box.matches(".hub-ring, .r-face, .av-photo")) {
    const label = box.nextElementSibling?.textContent || "";
    box.classList.remove("av-photo");
    box.classList.add("av-name");
    box.setAttribute("aria-hidden", "true");
    box.classList.add("portrait-fallback");
    box.textContent = monogram(label);
  }
}
document.addEventListener("error", e => portraitError(e.target), true);
document.querySelectorAll(".hub-ring img").forEach(portraitError);
function recCard(r, sub) {
  const slug = REC_PHOTOS[r.id];
  const art = slug
    ? `<span class="rec-art" data-photo="${slug}"><img src="/reciters/photos/${slug}.webp" alt="صورة القارئ ${esc(spName(r.name))}" width="320" height="400" loading="lazy" decoding="async"></span>`
    : nameArt(r.name);
  /* Mo, Dec 21: the whole card plays (bigger target than the old small
     circle); a separate arrow opens the reciter's page. */
  return `<div class="rec-cell" role="listitem" style="--h:${avatarHue(r.id)}"><button class="rec-card" data-play-rec="${r.id}" aria-label="تشغيل ${esc(spName(r.name))}">${art}<span class="rec-play-badge" aria-hidden="true">${IC.play}</span><b>${esc(spName(r.name))}</b><small>${sub}</small></button><span class="rec-acts"><button class="rec-open" data-rec="${r.id}" aria-label="صفحة القارئ ${esc(spName(r.name))} وكل السور"><span class="rec-open-ic">${IC.arrow}</span><span class="rec-open-tx">السور</span></button>${RAD_BY_REC.has(r.id) ? `<button type="button" class="link-chip rec-radio" data-rec-radio="${RAD_BY_REC.get(r.id).id}" aria-label="تشغيل إذاعة ${esc(spName(r.name))}"><span class="live-dot" aria-hidden="true"></span>الإذاعة</button>` : ""}</span></div>`;
}
/* Play a reciter straight from a card: their last surah if one was heard,
   else the first in their recording. Tapping the reciter already playing
   pauses or resumes instead. */
function quickPlayReciter(id, source) {
  const r = RECITERS.find(x => x.id === id); if (!r) return;
  if (P.cur && P.cur.rec === r.id) { toggle(); return; }
  const m = r.moshaf.slice().sort((a, b) => (b.list.length - a.list.length) || ((b.type === "مرتل") - (a.type === "مرتل")))[0];
  const last = store.get("lastQ:" + m.id, null);
  const n = last && m.list.includes(last) ? last : m.list[0];
  curRec = r; curMoshaf = m;
  track("reciter_play_card", { reciter: r.name, source: source || "card" });
  playSura(n);
}
/* row 33: Arabic counts agree with the number: سورة واحدة, سورتان, ٣ to ١٠ سور, ١١ and up سورة */
const surahCount = n => n === 1 ? "سورة واحدة" : n === 2 ? "سورتان" : n % 100 >= 3 && n % 100 <= 10 ? `${ard(n)} سور` : `${ard(n)} سورة`;
const surahSub = r => {
  const surahs = Math.max(...r.moshaf.map(m => m.list.length));
  return `${surahCount(surahs)}${r.moshaf.some(m => m.type === "تلاوات مختارة") ? " · مختارة" : ""}`;
};
/* Shelves hide while searching or filtering favorites, exactly like the
   calm-voices shelf always has: search results are the whole catalogue. */
function updateShelfVisibility() {
  /* a filter chip (full mushaf, selected recitations, pioneers) shows the
     filtered list too: before Dec 23 it filtered a list that stayed hidden
     until «كل القرّاء» was pressed, so the chips looked dead */
  const searching = !!norm($("#recSearch").value) || recFavOnly || recFilter !== "all";
  /* Lighter first screen (Mo, Dec 21): only the great reciters show until
     «كل القرّاء» is pressed; search and favorites always show the full list. */
  const qp = $("#qPick"); qp.classList.toggle("q-searching", searching);
  SHELVES.forEach(s => { $(s.shelf).hidden = searching || !$(s.rail).children.length; });
  $("#picksShelf").hidden = searching || !$("#picksRail").children.length;
  if ($("#newShelf")) $("#newShelf").hidden = searching || !$("#newRail").children.length;
  if ($("#followShelf")) $("#followShelf").hidden = searching || !$("#followRail").children.length;
  $("#calmShelf").hidden = searching || !$("#calmRail").children.length;
  if ($("#surahShelf")) $("#surahShelf").hidden = searching || !$("#surahRail").children.length;
  const cc = $("#continueCard");
  cc.hidden = searching || !cc.dataset.ready;
  $("#shelfCredits").hidden = searching || (!$("#greatsRail").children.length && !$("#pioneersRail").children.length);
}
function renderPicks() {
  /* «مختارات لك» is built only from this device: recent listening first,
     then favorite reciters. Anyone already on a curated/calm shelf is
     skipped (no duplicates), and the shelf hides when nothing is left. */
  const seen = new Set([...shelfIds, ...calmIds]), picks = [];
  const add = (id, why) => {
    id = +id; if (!id || seen.has(id)) return;
    const r = RECITERS.find(x => x.id === id); if (!r) return;
    seen.add(id); picks.push({ r, why });
  };
  (store.get("history", []) || []).forEach(it => { if (it && it.rec) add(it.rec, "من استماعك الأخير"); });
  (favs.reciter || []).forEach(id => add(id, "من قرّائك المفضلين"));
  const last = store.get("lastRec", null); if (last) add(last.rec, "آخر قارئ استمعت إليه");
  const shown = picks.slice(0, 12);
  picksIds = new Set(shown.map(({ r }) => r.id));
  $("#picksRail").innerHTML = shown.map(({ r, why }) => recCard(r, why)).join("");
  /* «أحدث الإضافات» (borrowed shelf idea): reciters added to Sakina most
     recently, matched by name; «من تتابعهم»: followed = favorite reciters,
     local only, no account. */
  const NEW_NAMES = ["الشحات محمد أنور", "محمود الخشت", "حجاج الهنداوي", "محمد أحمد حسن",
    "أحمد الرزيقي", "محمد عبد العزيز حصان", "كامل يوسف البهتيمي", "راغب مصطفى غلوش", "أبو العينين شعيشع"];
  if ($("#newRail")) $("#newRail").innerHTML = NEW_NAMES.map(name => {
    const r = RECITERS.find(x => tight(x.name) === tight(name));
    return r ? recCard(r, "أُضيف حديثًا · " + surahSub(r)) : "";
  }).join("");
  if ($("#followRail")) $("#followRail").innerHTML = (favs.reciter || []).map(id => {
    const r = RECITERS.find(x => x.id === +id);
    return r ? recCard(r, "تتابعه · " + surahSub(r)) : "";
  }).join("");
}
let continueProbeUrl = "";
function renderContinueCard() {
  const card = $("#continueCard"), item = store.get("lastItem", null);
  const pos = item && item.url ? +store.get("pos:" + item.url, 0) || 0 : 0;
  if (!item || item.kind !== "file" || !item.url || pos <= 5) {
    card.dataset.ready = ""; card.innerHTML = ""; card.hidden = true; return;
  }
  const dur = +store.get("dur:" + item.url, 0) || 0;
  const remain = dur > pos ? dur - pos : 0;
  const pct = dur ? Math.min(100, Math.round(pos / dur * 100)) : 0;
  card.dataset.ready = "1"; card.dataset.key = item.key || "";
  card.innerHTML = `<button class="continue-btn" type="button" aria-label="استكمل الاستماع إلى ${esc(item.title || "التلاوة الأخيرة")} بصوت ${esc(item.sub || "")}">
    <span class="continue-play" aria-hidden="true">${IC.play}</span>
    <span class="continue-copy"><small class="continue-state">استكمل الاستماع</small><b>${esc(item.title || "التلاوة الأخيرة")}</b><span class="continue-meta">${esc(item.sub || "")}${remain ? ` · تبقّى ${fmt(remain)}` : ` · توقفت عند ${fmt(pos)}`}</span>${dur ? `<span class="continue-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>` : ""}</span><span class="continue-eq" aria-hidden="true"><i></i><i></i><i></i></span></button>`;
  paintContinue(P.state);
  /* Duration is stored whenever a position is saved (dur:<url>); for a
     position saved before that existed, probe the file metadata once so
     the remaining time is real, never estimated. */
  if (!dur && continueProbeUrl !== item.url) {
    continueProbeUrl = item.url;
    const a = new Audio(); a.preload = "metadata";
    a.onloadedmetadata = () => {
      if (isFinite(a.duration) && a.duration > 0) {
        store.set("dur:" + item.url, a.duration);
        if ($("#continueCard").dataset.ready) { renderContinueCard(); updateShelfVisibility(); }
      }
      a.removeAttribute("src");
    };
    a.onerror = () => {};
    a.src = item.url;
  }
}
function renderShelf() {
  calmIds = new Set();
  $("#calmRail").innerHTML = CALM.map(name => {
    const r = RECITERS.find(x => tight(x.name) === tight(name));
    if (!r) { console.warn("calm shelf: reciter not in catalogue:", name); return ""; }
    calmIds.add(r.id);
    return recCard(r, surahSub(r));
  }).join("");
  shelfIds = new Set();
  SHELVES.forEach(s => {
    /* best-known first, in FAMOUS order; the rest keep the shelf's order */
    const rank = id => { const r = RECITERS.find(x => x.id === id); return r && r.fam >= 0 ? r.fam : 99; };
    const ids = s.ids.map((id, i) => [id, i]).sort((x, y) => (rank(x[0]) - rank(y[0])) || (x[1] - y[1])).map(x => x[0]);
    $(s.rail).innerHTML = ids.map(id => {
      const r = RECITERS.find(x => x.id === id);
      if (!r) { console.warn("reciter shelf: id not in Hafs catalogue:", s.key, id); return ""; }
      shelfIds.add(r.id);
      return recCard(r, surahSub(r));
    }).join("");
  });
  renderPicks();
  renderContinueCard();
  updateShelfVisibility();
}
/* Picks/continue follow local state (favorites toggled, listening done),
   so they re-render whenever the picker is shown again. */
/* «رفوف السور»: short ready-made sets that play in one voice. The voice is
   the last reciter listened to when their recording has every surah of the
   set, otherwise the first of the best-known reciters that does. */
const SURAH_SHELVES = [
  { key: "night", title: "قبل النوم", note: "السجدة والملك والإخلاص والمعوذتان", list: [32, 67, 112, 113, 114] },
  { key: "friday", title: "يوم الجمعة", note: "الكهف، وسور فجر الجمعة وصلاتها", list: [18, 32, 76, 62, 63] },
  { key: "stories", title: "قصص القرآن", note: "يوسف والكهف ومريم وطه والقصص", list: [12, 18, 19, 20, 28] },
  { key: "short", title: "قصار السور", note: "من الضحى إلى الناس", list: [93, 94, 97, 103, 108, 109, 110, 112, 113, 114] }
];
function shelfVoice(list) {
  const fits = r => { const m = r.moshaf.slice().sort((a, b) => b.list.length - a.list.length).find(m => list.every(n => m.list.includes(n))); return m ? { r, m } : null; };
  const last = store.get("lastRec", null);
  if (last) { const r = RECITERS.find(x => x.id === last.rec); const m = r && r.moshaf.find(x => x.id === last.moshaf);
    if (m && list.every(n => m.list.includes(n))) return { r, m }; }
  for (const r of RECITERS.filter(x => x.fam >= 0).sort((a, b) => a.fam - b.fam)) { const v = fits(r); if (v) return v; }
  return null;
}
function renderSurahShelf() {
  const rail = $("#surahRail"); if (!rail) return;
  const all = [...new Set(SURAH_SHELVES.flatMap(s => s.list))];
  const v = shelfVoice(all);
  if (!v) { rail.innerHTML = ""; $("#surahShelf").hidden = true; return; }
  $("#surahShelfVoice").textContent = "بصوت " + v.r.name;
  rail.innerHTML = SURAH_SHELVES.map(s => `<button class="surah-set" role="listitem" data-set="${s.key}" aria-label="تشغيل رف ${esc(s.title)}">
    <span class="surah-set-play" aria-hidden="true">${IC.play}</span><b>${esc(s.title)}</b><small>${esc(s.note)}</small><span class="surah-set-n">${ard(s.list.length)} سور</span></button>`).join("");
  rail.dataset.rec = v.r.id; rail.dataset.moshaf = v.m.id;
  updateShelfVisibility();
}
$("#surahRail").onclick = e => {
  const b = e.target.closest("[data-set]"); if (!b) return;
  const set = SURAH_SHELVES.find(s => s.key === b.dataset.set); if (!set) return;
  const r = RECITERS.find(x => x.id === +$("#surahRail").dataset.rec); const m = r && r.moshaf.find(x => x.id === +$("#surahRail").dataset.moshaf);
  if (!m) return;
  const queue = set.list.map(n => ({ ...suraItem(m, r, n), eyebrow: "رف " + set.title }));
  if (P.cur && P.queue && P.queue.length === queue.length && P.queue.every((x, i) => x.key === queue[i].key)) { toggle(); return; }
  track("surah_shelf_play", { shelf: set.title, reciter: r.name });
  play(queue[0], queue, 0);
};
function refreshShelves() {
  if (!RECITERS.length) return;
  renderPicks(); renderContinueCard(); renderSurahShelf(); renderRecs(); listifyRails();
}
/* Quran-tab shelves are lists one under another now (Dec 23): six rows, then «عرض الكل». */
function listifyRails() {
  document.querySelectorAll("#v-quran .rec-rail-cards, #v-quran .calm-rail").forEach(rail => {
    const n = rail.children.length;
    [...rail.children].forEach((c, i) => c.style.setProperty("--i", i % 6));
    let more = rail.nextElementSibling && rail.nextElementSibling.classList.contains("rail-showall") ? rail.nextElementSibling : null;
    if (n <= 6 || rail.classList.contains("rail-open")) { if (more) more.remove(); return; }
    if (!more) {
      more = document.createElement("button"); more.type = "button"; more.className = "rail-showall";
      more.onclick = () => { rail.classList.add("rail-open"); more.remove(); track("shelf_show_all", { shelf: rail.id }); };
      rail.after(more);
    }
    more.textContent = "عرض الكل (" + ard(n) + ")";
  });
}
const rwKey = name => name.split(" - ")[0].replace(/^برواية\s+/, "").replace(/\s+/g, " ").replace(/\s*-[^-]*-\s*$/, "").trim();
/* Type is everything after the first " - " (e.g. "القصر - المصحف المعلم",
   "تسجيل عام 1387 هـ - 1967م"); taking only segment [1] truncated those. */
/* design finding 47 (Dec 30): the edition name keeps one kind of digit, so «1387 هـ - 1967م» reads «١٣٨٧ هـ - ١٩٦٧م» */
const mType = name => name.split(" - ").slice(1).join(" - ").trim().replace(/\d/g, d => AR[d]);
/* Row 75 (Dec 30): in mp3quran's Minshawi 1967 edition (server r4) these surahs redirect to the
   ordinary murattal files (r1), checked by opening each address. They are left out of that edition,
   so it never plays the murattal under the 1967 name; the murattal edition still has them. */
const MOSHAF_GAPS = { "muhammad-minshawi/r4/": [16, 23, 24, 34, 35] };
const surahList = m => { const g = Object.entries(MOSHAF_GAPS).find(([k]) => String(m.server || "").endsWith(k)); const l = String(m.surah_list).split(",").map(Number); return g ? l.filter(n => !g[1].includes(n)) : l; };
INIT.quran = async (retryCatalog = false) => {
  const url = new URL(location.href);
  const openReading = url.searchParams.get("quran") === "read";
  if (openReading) {
    url.searchParams.delete("quran");
    history.replaceState(history.state, "", url);
  }
  if (openReading || store.get("quranMode", "listen") === "read") $("#qRead").click();
  try {
    // The bundled Hafs catalogue remains usable if the external directory is unavailable.
    const remote = await getJSON(API + "reciters?language=ar", "c:reciters", 24).catch(() => null);
    const rows = Array.isArray(remote?.reciters) ? remote.reciters : [];
    $("#catalogRetry")?.remove();
    if (!rows.length) {
      const retry = document.createElement("button");
      retry.id = "catalogRetry";
      retry.className = "link-btn";
      retry.type = "button";
      retry.textContent = "بعض القرّاء غير متاحين حاليًا. إعادة تحميل القائمة";
      retry.onclick = () => { retry.disabled = true; INIT.quran(true); };
      $("#qPick").prepend(retry);
    }
    RECITERS = rows.map(x => ({ id: x.id, name: x.name.trim(), n: norm(x.name),
      moshaf: x.moshaf.filter(isHafsMoshaf).map(m => ({ id: m.id, rewaya_id: m.rewaya_id, rw: rwKey(m.name), type: mType(m.name), server: m.server, list: surahList(m) })) }))
      .filter(x => x.moshaf.length).concat(CUSTOM_RECITERS.filter(x => x.moshaf.every(isHafsMoshaf)).map(x => ({ ...x, n: norm(x.name) })))
      .sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name), "ar"));
    RECITERS.forEach(r => { if (!REC_PHOTOS[r.id]) for (const m of r.moshaf) { const f = PHOTO_BY_FOLDER[photoFolder(m.server)]; if (f) { REC_PHOTOS[r.id] = f; break; } }
      r.name = (NAME_FIX[r.name.replace(/\s+/g, " ").trim()] || r.name).replace(/\s+/g, " "); const t = tight(r.name); if (!REC_PHOTOS[r.id] && PHOTO_BY_NAME.get(t)) REC_PHOTOS[r.id] = PHOTO_BY_NAME.get(t); r.fam = FAMOUS.findIndex(f => f.every(w => norm(r.name).split(" ").includes(norm(w)))); r.letter = sortKey(r.name)[0] || ""; });
    $("#recCount").textContent = ard(RECITERS.length) + " قارئ";
    /* row 67: the intro counts the library itself */
    { const qi = document.querySelector("#v-quran .q-intro"); if (qi && RECITERS.length) qi.innerHTML = qi.innerHTML.replace(/(?:أكثر من )?[٠-٩]+ قارئًا/, ard(RECITERS.length) + " قارئًا"); }
    $("#recSearch").placeholder = "ابحث عن قارئ أو سورة…";
    renderShelf(); renderSurahShelf(); renderRecs(); listifyRails();
    linksReady = false; ensureRecRadioLinks();
    if (retryCatalog) return; // Keep the current search instead of reopening a previous link.
    if (deepLink.reciter && RECITERS.some(x => x.id === deepLink.reciter)) {
      openReciter(deepLink.reciter, deepLink.moshaf || undefined);
      const set = curMoshaf ? deepLink.surahs.filter(x => curMoshaf.list.includes(x)) : [];
      if (set.length) {
        const queue = set.map(x => suraItem(curMoshaf, curRec, x));
        cueDeepLink(queue[0], queue, 0);
      } else
      if (deepLink.surah && curMoshaf && curMoshaf.list.includes(deepLink.surah)) {
        const queue = curMoshaf.list.map(x => suraItem(curMoshaf, curRec, x));
        const names = {}; curMoshaf.list.forEach(x => names[x] = SUWAR[x]);
        store.set("lastQueue", { moshaf: curMoshaf.id, rec: curRec.id, recName: curRec.name, server: curMoshaf.server, files: curMoshaf.files, list: curMoshaf.list, names });
        const it = queue[curMoshaf.list.indexOf(deepLink.surah)];
        it.seekAt = deepLink.t;
        cueDeepLink(it, queue, curMoshaf.list.indexOf(deepLink.surah));
      }
    } else if (history.state && history.state.rec) history.replaceState(null, "", location.href); /* row 152: a reload opens on all the reciters, not on the last one seen; «استكمل الاستماع» leads back to it */
    /* Dec 31 (his ask «اقرا واستمع يفتح تلقائي علي كل القراء»): a fresh visit opens on the list of all reciters, not on
       the reciter left open last time; that reciter and the followed ones stay one tap away on the list's own shelves. */
  } catch (e) { $("#recList").innerHTML = `<div class="empty">تعذّر تحميل القرّاء. <button class="link-btn" id="recRetry">إعادة المحاولة</button></div>`; $("#recRetry").onclick = () => { inited.quran = false; INIT.quran(); }; }
};
/* combined search (his review, Dec 26): «الكهف الحصري», «البقرة مشاري» = a surah and a reciter in one query */
function comboHits(q) {
  const words = (q || "").split(" ").filter(Boolean); if (words.length < 2 || !RECITERS.length) return [];
  const bare = w => w.replace(/^ال(?=..)/, "");
  const surahOf = part => { const b = bare(part.replace(/^سوره\s+/, "")); if (b.length < 2) return 0;
    let hit = 0; for (const k of Object.keys(SUWAR)) { const nm = bare(norm(SUWAR[k]).replace(/\s+/g, "")); if (nm === b.replace(/\s+/g, "")) return +k; if (!hit && b.length > 2 && nm.startsWith(b.replace(/\s+/g, ""))) hit = +k; } return hit; };
  const out = [], seen = new Set();
  for (let k = 1; k < words.length; k++) for (const [sp, rp] of [[words.slice(0, k), words.slice(k)], [words.slice(-k), words.slice(0, words.length - k)]]) {
    const n = surahOf(sp.join(" ")); if (!n) continue;
    const rq = rp.join(" ");
    RECITERS.filter(r => matches(rq, r.name + " " + (r.aliases || ""))).sort((a, b) => ((a.fam < 0 ? 99 : a.fam) - (b.fam < 0 ? 99 : b.fam))).forEach(r => {
      const m = r.moshaf.filter(x => x.list.includes(n)).sort((a, b) => b.list.length - a.list.length)[0];
      if (m && !seen.has(r.id + ":" + n) && out.length < 4) { seen.add(r.id + ":" + n); out.push({ r, m, n }); } });
  }
  return out;
}
function renderRecs() {
  const q = norm($("#recSearch").value);
  if (!RECITERS.length) {
    // API-failure state stays (retry), but surah search still works offline:
    // link straight to the surah page instead of claiming no results.
    if (!q) return;
    const hits = SURAH_NAMES_AR.map((name, i) => [i + 1, name])
      .filter(([n, name]) => norm(name).includes(q) || String(n) === q.replace(/[٠-٩]/g, d => AR.indexOf(d)))
      .slice(0, 8);
    if (hits.length) $("#recList").innerHTML = `<div class="group-h">السور</div><div class="rows">` +
      hits.map(([n, name]) => `<a class="item" href="/surahs/${SURAH_SLUGS[n - 1]}/" aria-label="فتح سورة ${esc(name)}"><span class="medal">${ard(n)}</span><span class="t"><b>سورة ${esc(name)}</b><small>اقرأ واستمع في صفحة السورة</small></span>${IC.arrow}</a>`).join("") +
      `</div><div class="empty">تعذّر تحميل القرّاء. <button class="link-btn" id="recRetry">إعادة المحاولة</button></div>`;
    const rb = $("#recRetry"); if (rb) rb.onclick = () => { inited.quran = false; INIT.quran(); };
    return;
  }
  updateShelfVisibility();
  /* rows 73 and 83 (Dec 30): a search looks through the whole library, whatever filter is on; the filter itself stays
     set and comes back when the search is cleared */
  const favOnly = recFavOnly && !q, flt = q ? "all" : recFilter, filtered = recFavOnly || recFilter !== "all";
  let list = RECITERS.filter(r => (!favOnly || isFavorite("reciter", r.id)) && matches(q, r.name + " " + (r.aliases || ""))
    && (flt === "all"
      || (flt === "full" && r.moshaf.some(m => m.list.length >= 114))
      || (flt === "clips" && r.moshaf.some(m => m.type === "تلاوات مختارة"))
      || (flt === "greats" && SHELVES[0].ids.includes(r.id))
      || (flt === "pioneers" && SHELVES[1].ids.includes(r.id))));
  /* row 161: the two chosen shelves show as equal square tiles, in the shelf's own order */
  const shelfTiles = !q && !recFavOnly && (flt === "greats" || flt === "pioneers");
  if (shelfTiles) { const ids = SHELVES[flt === "greats" ? 0 : 1].ids; list.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); }
  $("#recCount").textContent = ard(list.length) + " قارئ";
  /* row 152 (Dec 31, his ask): the section opens on all the reciters, so the list leaves no one out; it starts short, and
     the radios stay near */
  { const t = $("#recsHead .group-h"), on = recFavOnly ? null : $(`#recFilters [data-rec-filter="${recFilter}"]`); if (t) t.textContent = recFavOnly ? "القرّاء المفضلون" : recFilter === "all" || !on ? "كل القرّاء" : on.textContent.trim(); }
  const cap = !q && !filtered && recShown === 25 ? 6 : recShown;
  let fam = [];
  if (q) list.sort((a, b) => (tight(b.name).startsWith(q.replace(/\s+/g, "")) - tight(a.name).startsWith(q.replace(/\s+/g, ""))) || ((a.fam < 0 ? 99 : a.fam) - (b.fam < 0 ? 99 : b.fam)));
  else if (!shelfTiles) { fam = list.filter(r => r.fam >= 0).sort((a, b) => a.fam - b.fam).slice(0, 12); const featured = new Set(fam.map(r => r.id)); list = list.filter(r => !featured.has(r.id)); }
  const shown = shelfTiles ? [] : list.slice(0, cap);
  const row = r => {
    const ms = r.moshaf;
    const types = [...new Set(ms.map(m => m.type).filter(Boolean))];
    const surahs = Math.max(...ms.map(m => m.list.length));
    return `<div class="fav-row"><button class="item" data-rec="${r.id}" aria-label="فتح مصحف ${esc(spName(r.name))}">
      ${recFace(r.id)}
      <span class="t"><b>${esc(spName(r.name))}</b><small>حفص عن عاصم · ${ard(surahs)} سورة${types.map(t => ` <span class="variant">${esc(t)}</span>`).join("")}</small></span>${IC.arrow}</button>${RAD_BY_REC.has(r.id) ? `<button type="button" class="link-chip" data-rec-radio="${RAD_BY_REC.get(r.id).id}" aria-label="تشغيل إذاعة ${esc(spName(r.name))}"><span class="live-dot" aria-hidden="true"></span>الإذاعة</button>` : ""}${favoriteButton("reciter", r.id, r.name)}</div>`;
  };
  let html = "";
  if (q) {
    const surahHits = Object.keys(SUWAR).map(Number)
      .filter(n => norm(SUWAR[n]).includes(q) || String(n) === q.replace(/[٠-٩]/g, d => AR.indexOf(d)))
      .slice(0, 8);
    if (surahHits.length) html += `<div class="group-h">السور</div><div class="rows">` +
      surahHits.map(n => `<button class="item" data-sura-search="${n}" aria-label="تشغيل سورة ${esc(SUWAR[n])}"><span class="medal">${ard(n)}</span><span class="t"><b>سورة ${esc(SUWAR[n])}</b><small>استمع بصوت قارئك الأخير أو أشهر القراء</small></span>${IC.play}</button>`).join("") + `</div>`;
  }
  // A full reciter name such as محمد عبادة is not a request for surah Muhammad.
  const combo = q && !list.some(r => tight(r.name) === tight(q)) ? comboHits(q) : [];
  if (combo.length) html = `<div class="group-h">السورة بصوت القارئ</div><div class="rows">` + combo.map(c => `<button class="item" data-combo="${c.r.id}:${c.m.id}:${c.n}" aria-label="تشغيل سورة ${esc(SUWAR[c.n])} بصوت ${esc(c.r.name)}"><span class="medal">${ard(c.n)}</span><span class="t"><b>سورة ${esc(SUWAR[c.n])}</b><small>بصوت ${esc(c.r.name)}</small></span>${IC.arrow}</button>`).join("") + `</div>` + html;
  const tile = r => `<button class="rail-item" role="listitem" data-rec="${r.id}" style="--h:${avatarHue(r.id)}">${REC_PHOTOS[r.id] ? `<span class="av av-photo"><img src="/reciters/photos/sm/${REC_PHOTOS[r.id]}.webp" alt="" width="72" height="72" loading="lazy" decoding="async"></span>` : `<span class="av av-name${shortName(r.name).length > 6 ? " is-long" : ""}" aria-hidden="true">${esc(shortName(r.name))}</span>`}<b>${esc(spName(r.name))}</b></button>`;
  if (shelfTiles) html += `<div class="rec-tiles" role="list">${list.map(tile).join("")}</div>`;
  if (fam.length) html += `<div class="group-h">الأشهر</div><div class="rec-rail" role="list">` + fam.map(tile).join("") + `</div><div class="group-h">كل القرّاء أبجديًا</div>`;
  const groups = [];
  shown.forEach(r => { const key = q ? "" : r.letter; if (!groups.length || groups[groups.length - 1].k !== key) groups.push({ k: key, rows: [] }); groups[groups.length - 1].rows.push(r); });
  html += groups.map(g => `<section class="rgroup">${g.k ? `<div class="letter">${esc(g.k)}</div>` : ""}<div class="rows">${g.rows.map(row).join("")}</div></section>`).join("");
  /* one search box now looks for surahs, reciters and ayahs together, so a
     reciter miss stays silent: the surah or ayah results answer instead */
  if (q && shown.length) html = `<div class="group-h">القرّاء</div>` + (filtered ? `<p class="rec-filter-note">بندوّر في كل القرّاء، والتصفية ترجع لما تمسح البحث.</p>` : "") + html;
  const clearBtn = `<button type="button" class="link-btn" data-rec-clear>مسح التصفية</button>`;
  $("#recList").innerHTML = (fam.length || shown.length || combo.length || (shelfTiles && list.length)) ? html
    : !q && filtered ? `<div class="empty">${recFavOnly ? "مفيش قرّاء في المفضلة لسه" : "مفيش قرّاء في التصفية دي"}. ${clearBtn}</div>` : "";
  $("#recMore").hidden = shelfTiles || list.length <= cap;
  noteSearchResults("reciters", q, fam.length + shown.length + combo.length);
}
/* row 24 (his audit): typing in the search while a reciter is open showed nothing, because the results go to the list
   behind the open reciter; a query now brings the list back so the results show. */
$("#recSearch").addEventListener("input", debounce(() => { recShown = 25; if (norm($("#recSearch").value) && !$("#qReciter").hidden) closeReciter(); renderRecs(); }, 150));
$("#recSearch").addEventListener("input", debounce(e => { const q = e.target.value.trim(); if (q.length > 1) track("search", { area: "reciters" }); }, 1500));
$("#recMore").onclick = () => { const n = $$("#recList .fav-row").length; recShown += 60; renderRecs(); riseIn($$("#recList .fav-row"), n); };
/* what «عرض المزيد» brings comes in one after the other (row 162) */
function riseIn(rows, from) { if (reducedMotion()) return; Array.from(rows).slice(from, from + 14).forEach((e, i) => { if (e.animate) e.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: i * 38, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" }); }); }
/* the short row of pages inside each tab (row 160): a button in it goes to a part of the same tab */
document.addEventListener("click", e => { const b = e.target.closest("[data-strip-to]"); if (!b) return; const t = document.getElementById(b.dataset.stripTo); if (!t) return; track("strip_jump", { to: b.dataset.stripTo }); t.scrollIntoView({ behavior: scrollBehavior(), block: "start" }); });
/* the four doors of the listening side: each goes to its part of the page */
$("#qGo").onclick = e => { const b = e.target.closest("[data-go]"); if (!b) return; const t = document.getElementById(b.dataset.go); if (!t) return; track("listen_jump", { to: b.dataset.go }); t.scrollIntoView({ behavior: scrollBehavior(), block: "start" }); };
$("#recList").onclick = e => {
  if (e.target.closest("[data-rec-clear]")) {
    recFavOnly = false; recFilter = "all"; $("#recFavOnly").setAttribute("aria-pressed", "false");
    $$("#recFilters .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.recFilter === "all")));
    recShown = 25; renderRecs(); track("reciter_filter", { filter: "cleared" }); return;
  }
  const rr = e.target.closest("[data-rec-radio]");
  if (rr) { playRadio(RADIOS.find(x => String(x.id) === rr.dataset.recRadio)); return; }
  const cb = e.target.closest("[data-combo]");
  if (cb) { const [rid, mid, n] = cb.dataset.combo.split(":").map(Number), r = RECITERS.find(x => x.id === rid), m = r && r.moshaf.find(x => x.id === mid);
    if (r && m) { track("surah_search_play", { surah: SUWAR[n], reciter: r.name, combo: true }); const queue = m.list.map(x => suraItem(m, r, x)); play(queue[m.list.indexOf(n)], queue, m.list.indexOf(n)); }
    return; }
  const ss = e.target.closest("[data-sura-search]");
  if (ss) {
    const n = +ss.dataset.suraSearch, v = shelfVoice([n]);
    if (v) { track("surah_search_play", { surah: SUWAR[n], reciter: v.r.name });
      const queue = v.m.list.map(x => suraItem(v.m, v.r, x));
      play(queue[v.m.list.indexOf(n)], queue, v.m.list.indexOf(n)); }
    return;
  }
  const f = e.target.closest("[data-fav-kind]"); if (f) { toggleFavorite(f.dataset.favKind, f.dataset.favId); refreshShelves(); return; }
  const b = e.target.closest("[data-rec]"); if (b) { const r = RECITERS.find(x => x.id === +b.dataset.rec); if (r) track("reciter_select", { reciter: r.name, riwaya: "حفص عن عاصم" }); openReciter(+b.dataset.rec); } };
$("#calmRail").onclick = e => { const rr = e.target.closest("[data-rec-radio]"); if (rr) { playRadio(RADIOS.find(x => String(x.id) === rr.dataset.recRadio)); return; } const pb = e.target.closest("[data-play-rec]"); if (pb) { quickPlayReciter(+pb.dataset.playRec, "calm_shelf"); return; }
  const b = e.target.closest("[data-rec]"); if (!b) return;
  const r = RECITERS.find(x => x.id === +b.dataset.rec); if (r) track("reciter_select", { reciter: r.name, riwaya: "حفص عن عاصم", source: "calm_shelf" }); openReciter(+b.dataset.rec); };
$("#recShelves").onclick = $("#recShelves2").onclick = $("#continueCard").onclick = e => {
  if (e.target.closest(".continue-btn")) {
    const item = store.get("lastItem", null);
    if (item && P.cur && P.cur.key === item.key && P.want) { toggle(); return; }
    if (item && window.sakinaResume && window.sakinaResume(item)) track("resume_listening", { item_name: item.title || "", source: "continue_card" });
    return;
  }
  const rr = e.target.closest("[data-rec-radio]");
  if (rr) { playRadio(RADIOS.find(x => String(x.id) === rr.dataset.recRadio)); return; }
  const pb = e.target.closest("[data-play-rec]");
  if (pb) { quickPlayReciter(+pb.dataset.playRec, pb.closest("#greatsShelf") ? "greats_shelf" : pb.closest("#pioneersShelf") ? "pioneers_shelf" : "picks_shelf"); return; }
  const b = e.target.closest("[data-rec]"); if (!b) return;
  const r = RECITERS.find(x => x.id === +b.dataset.rec);
  const shelf = b.closest("#greatsShelf") ? "greats_shelf" : b.closest("#pioneersShelf") ? "pioneers_shelf" : "picks_shelf";
  if (r) track("reciter_select", { reciter: r.name, riwaya: "حفص عن عاصم", source: shelf });
  openReciter(+b.dataset.rec);
};
function openReciter(id, moshafId, fromPop) {
  const r = RECITERS.find(x => x.id === id); if (!r) return;
  curRec = r;
  const pool = r.moshaf.slice().sort((a, b) => (b.list.length - a.list.length) || ((b.type === "مرتل") - (a.type === "مرتل")));
  curMoshaf = pool.find(m => m.id === moshafId) || pool[0];
  /* Dec 27 (row 63): a reciter chosen from the search results opens on its surahs; the search is put away and comes back
     when you go back to the list */
  { const aq = document.getElementById("ayahQ"); if (aq && aq.value.trim()) { recFromQuery = aq.value; aq.value = ""; aq.dispatchEvent(new Event("input", { bubbles: true })); } }
  /* (live check, Dec 27) from «قراءة وتفسير» too: the reciter opens in «استماع للقرّاء», and back returns to the mode it had */
  { const qa = $("#qAudio"); recFromMode = qa && qa.hidden ? "read" : ""; if (recFromMode) $("#qListen").click(); }
  $("#qPick").hidden = true; $("#qReciter").hidden = false; store.set("quranOpen", true);
  if (!fromPop && !(history.state && history.state.rec)) history.pushState({ rec: id }, "", "#quran");
  /* Same verified photo the player uses (REC_PHOTOS); letter monogram otherwise. */
  const av = $("#recAvatar"), avSlug = REC_PHOTOS[r.id];
  av.style.setProperty("--h", avatarHue(r.id)); av.classList.toggle("has-photo", !!avSlug);
  if (avSlug) av.innerHTML = `<img src="/reciters/photos/${avSlug}.webp" alt="صورة القارئ ${esc(spName(r.name))}" width="96" height="96" decoding="async">`;
  else av.textContent = monogram(r.name);
  $("#recName").textContent = r.name;
  const fb = $("#followRec");
  if (fb) { const on = isFavorite("reciter", r.id);
    fb.setAttribute("aria-pressed", String(on));
    fb.textContent = on ? "تتابعه ✓" : "متابعة القارئ";
    syncRecRadio(r); }
  /* Identical labels (صابر عبدالحكم has two distinct حفص · مرتل recordings)
     get an ordinal so no two chips read the same. */
  const labelCounts = {};
  r.moshaf.forEach(m => { const k = m.rw + " · " + m.type; labelCounts[k] = (labelCounts[k] || 0) + 1; });
  const labelSeen = {};
  $("#moshafChips").innerHTML = r.moshaf.map(m => { const k = m.rw + " · " + m.type; labelSeen[k] = (labelSeen[k] || 0) + 1;
    const dup = labelCounts[k] > 1 ? " " + ard(labelSeen[k]) : "";
    /* design review finding 19: the riwayah is said once under the name (#recMeta), so a pill carries only
       «مرتل» / «مجود», and a count only when the recording is not the whole Quran */
    return `<button class="chip" data-ms="${m.id}" aria-pressed="${m.id === curMoshaf.id}">${esc(m.type || m.rw)}${dup}${m.list.length < 114 ? `<small>${ard(m.list.length)} سورة</small>` : ""}</button>`; }).join("");
  $("#moshafChips").hidden = r.moshaf.length < 2;
  saveMode = false;
  renderSuras();
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
}
function renderSuras() {
  const m = curMoshaf, q = norm($("#suraSearch").value);
  $("#recMeta").textContent = `${m.rw}${m.type ? " · " + m.type : ""} · ${surahCount(m.list.length)}`;
  $("#playFrom1").dataset.idleLabel = m.list[0] === 1 ? "تشغيل من الفاتحة" : "تشغيل من سورة " + (SUWAR[m.list[0]] || ard(m.list[0]));
  $("#playFrom1").textContent = $("#playFrom1").dataset.idleLabel;
  const list = m.list.filter(n => !q || norm(SUWAR[n]).includes(q) || String(n) === q.replace(/[٠-٩]/g, d => AR.indexOf(d)));
  $("#suraList").innerHTML = list.map(n => `<button class="sura" data-key="q:${m.id}:${n}" data-sura="${n}"><span class="medal">${ard(n)}</span><b>${esc(SUWAR[n] || "سورة " + n)}</b><span class="ic pi" style="width:18px;height:18px">${IC.play}</span><span class="sv-ic" aria-hidden="true"></span></button>`).join("") || `<div class="empty">لا توجد سورة بهذا الاسم عند ${esc(curRec ? curRec.name : "القارئ")}</div>`;
  /* row 24 (his audit): a search for another reciter, or a surah with another reciter («الكهف الحصري»), inside an open
     reciter used to end there; now it offers the same words across all reciters. */
  if (q && (!list.length || q.split(" ").length > 1)) $("#suraList").insertAdjacentHTML("beforeend", `<button type="button" class="link-btn sura-all" id="suraAll">ابحث في كل القرّاء عن «${esc($("#suraSearch").value.trim())}»</button>`);
  const last = store.get("lastQ:" + m.id, null);
  const rb = $("#resumeBtn");
  if (last && SUWAR[last]) { rb.hidden = false; rb.textContent = "تابع من سورة " + SUWAR[last]; rb.dataset.sura = last; } else rb.hidden = true;
  noteSearchResults("surahs", $("#suraSearch").value, list.length);
  paint(P.state);
  paintSaved();
}
/* Row 27 (his ask, Dec 26: «الحفظ بدون نت زي ساوند كلاود»): save surahs from the reciter's list. «حفظ بدون نت» turns the
   list into a save list: a tap saves that surah on this device (sakina-tools.js keeps the file), a second tap removes it.
   Saved surahs carry a small mark in the normal list too. */
function offTools() { const t = window.sakinaTools; return t && t.offlineSave && t.offlineSaved && "indexedDB" in window ? t : null; }
function paintSaved() {
  const t = offTools(), m = curMoshaf, rec = curRec, btn = $("#saveMode"), hint = $("#saveHint");
  if (!btn || !hint) return;
  btn.hidden = !t || !m;
  if (btn.hidden) saveMode = false;
  $("#qReciter").classList.toggle("save-mode", saveMode);
  btn.setAttribute("aria-pressed", String(saveMode));
  if (!t || !m) { hint.hidden = true; return; }
  let n = 0, bytes = 0;
  $$("#suraList .sura").forEach(b => {
    const it = suraItem(m, rec, +b.dataset.sura), saved = t.offlineSaved(it.url), job = t.offlineJob && t.offlineJob(it.url);
    b.classList.toggle("saved", saved); b.classList.toggle("saving", !!job);
    const ic = b.querySelector(".sv-ic");
    if (ic) ic.innerHTML = job ? `<span class="sv-pc">${job.total ? ard(Math.min(99, Math.floor(job.got * 100 / job.total))) + "٪" : "…"}</span>` : saved ? SV_DONE : SV_ICON;
    if (saveMode) b.setAttribute("aria-label", (job ? "إلغاء حفظ " : saved ? "تشغيل المحفوظة: " : "حفظ بدون نت: ") + it.title);
    else b.removeAttribute("aria-label");
  });
  const idx = store.get("offlineSaved", []);
  (Array.isArray(idx) ? idx : []).forEach(x => { if (x && x.moshaf === m.id) { n++; bytes += +x.size || 0; } });
  hint.hidden = !saveMode;
  if (saveMode) hint.textContent = "اختر السورة وانتظر علامة ✓. الضغط على سورة محفوظة يشغّلها، وحذفها من زر الحذف في «محفوظة للاستماع بدون نت»." +
    (n ? ` المحفوظ عند ${rec.name}: ${ard(n)} ${n === 1 ? "سورة" : n === 2 ? "سورتين" : n <= 10 ? "سور" : "سورة"} · ${ard(Math.max(1, Math.round(bytes / 1048576)))} م.ب` : "");
}
// A failed HEAD request does not tell us whether a particular surah can be downloaded.
if ($("#saveMode")) $("#saveMode").onclick = () => {
  saveMode = !saveMode;
  paintSaved();
  if (saveMode) track("offline_mode_open", { reciter: curRec ? curRec.name : "" });
};
document.addEventListener("sakina:offlinechange", () => { if (!$("#qReciter").hidden) paintSaved(); });
$("#suraSearch").addEventListener("input", debounce(renderSuras, 120));
$("#suraList").addEventListener("click", e => { if (!e.target.closest("#suraAll")) return; const v = $("#suraSearch").value.trim(); closeReciter(); $("#recSearch").value = v; recShown = 25; renderRecs(); $("#recSearch").scrollIntoView({ block: "start" }); track("search_all_from_reciter"); });
$("#moshafChips").onclick = e => { const b = e.target.closest("[data-ms]"); if (!b) return; curMoshaf = curRec.moshaf.find(m => m.id === +b.dataset.ms);
  if (curMoshaf) track("moshaf_select", { reciter: curRec.name, riwaya: curMoshaf.rw, moshaf_type: curMoshaf.type || "" });
  $$("#moshafChips .chip").forEach(c => c.setAttribute("aria-pressed", c === b)); saveMode = false; renderSuras(); };
var recFromQuery = "", recFromMode = "";
function closeReciter() { saveMode = false; $("#qReciter").hidden = true; $("#qPick").hidden = false; store.set("quranOpen", false); $("#suraSearch").value = ""; refreshShelves();
  if (recFromMode) { recFromMode = ""; $("#qRead").click(); }
  if (recFromQuery) { const aq = document.getElementById("ayahQ"), q = recFromQuery; recFromQuery = ""; if (aq) { aq.value = q; aq.dispatchEvent(new Event("input", { bubbles: true })); } } }
if ($("#followRec")) $("#followRec").onclick = () => { if (!curRec) return;
  toggleFavorite("reciter", curRec.id); refreshShelves();
  const on = isFavorite("reciter", curRec.id);
  $("#followRec").setAttribute("aria-pressed", String(on));
  $("#followRec").textContent = on ? "تتابعه ✓" : "متابعة القارئ";
  track("follow_reciter", { reciter: curRec.name, following: on }); };
$("#qBack").onclick = () => { if (history.state && history.state.rec) history.back(); else closeReciter(); };
function suraItem(m, rec, n) {
  return { kind: "file", key: `q:${m.id}:${n}`, title: "سورة " + (SUWAR[n] || n), sub: rec.name, eyebrow: m.rw + (m.type ? " · " + m.type : ""),
    url: surahUrl(m.server, m.files, n), rec: rec.id, moshaf: m.id, n };
}
function playSura(n) {
  const m = curMoshaf, rec = curRec;
  const key = `q:${m.id}:${n}`;
  if (P.cur && P.cur.key === key) { toggle(); return; }
  const queue = m.list.map(x => suraItem(m, rec, x));
  const names = {}; m.list.forEach(x => names[x] = SUWAR[x]);
  store.set("lastQueue", { moshaf: m.id, rec: rec.id, recName: rec.name, server: m.server, files: m.files, list: m.list, names });
  play(queue[m.list.indexOf(n)], queue, m.list.indexOf(n));
}
/* «أيامك مع القرآن» (streaks): one mark per local day when a surah plays, a
   mushaf page opens or an ayah is read; home-hub.js shows the count. */
window.sakinaMarkDay = function () {
  try {
    const d = new Date(), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const days = store.get("qdays", []);
    if (days[days.length - 1] === k) return;
    days.push(k); store.set("qdays", days.slice(-120));
  } catch (e) {}
};
P.onTrack = it => { if (it.moshaf) { store.set("lastQ:" + it.moshaf, it.n); store.set("lastRec", { rec: it.rec, moshaf: it.moshaf }); window.sakinaMarkDay(); } };
$("#suraList").onclick = e => { const b = e.target.closest("[data-sura]"); if (!b) return;
  const t = offTools();
  if (saveMode && t) { const it = suraItem(curMoshaf, curRec, +b.dataset.sura);
    /* CX audit Dec 31 (13): a saved surah tapped in save mode plays, so checking that it saved never deletes it.
       Deleting stays on the bin button in «محفوظة للاستماع بدون نت»; a tap during the download still cancels it. */
    if (t.offlineSaved(it.url)) { playSura(+b.dataset.sura); return; }
    if (t.offlineJob && t.offlineJob(it.url)) t.offlineRemove(it.url); else t.offlineSave(it);
    setTimeout(paintSaved, 50); return; }
  playSura(+b.dataset.sura); };
$("#playFrom1").onclick = () => playSura(curMoshaf.list[0]);
$("#resumeBtn").onclick = e => playSura(+e.currentTarget.dataset.sura);

/* =========================================================
   RUQYAH
   ========================================================= */
let rRec = RUQYAH_RECITERS.find(r => r.id === store.get("rRec", "husary")) || RUQYAH_RECITERS[0];
const rItem = (s, ctx) => ({ kind: "file", key: "r:" + s.n, title: s.name, sub: rRec.name, eyebrow: "الرقية الشرعية", url: rRec.base + String(s.n).padStart(3, "0") + ".mp3", ctx });
INIT.ruqyah = () => {
  $("#rRec").innerHTML = RUQYAH_RECITERS.map(r => `<option value="${r.id}"${r.id === rRec.id ? " selected" : ""}>${r.name}</option>`).join("");
  $("#rTimes").value = String(store.get("rTimes", 1));
  $("#rTriple").checked = store.get("rTriple", true);
  $("#rBaqara").checked = store.get("rBaqara", false);
  /* Written ruqyah: a jump bar, then each part under its own ornamental
     heading; the three Quls carry a ×3 badge because they are read thrice. */
  let duaN = 0;
  const rqLabel = v => v.h === "من السنة" ? "دعاء " + ard(++duaN) : v.h.replace(/^سورة /, "");
  const labels = RUQYAH_TEXT.map(rqLabel);
  $("#rReader").innerHTML = `<div class="rq-jump" role="group" aria-label="أقسام الرقية">${labels.map((l, i) => `<button type="button" class="chip" data-rq="${i}">${l}</button>`).join("")}</div>` +
    RUQYAH_TEXT.map((v, i) => `<section class="part rq-part" id="rq-${i}"><h3 class="rq-head"><span class="rq-num">${ard(i + 1)}</span><span class="rq-t">${v.h === "من السنة" ? "من الأدعية النبوية" : v.h}</span>${/ثلاث/.test(v.s) ? '<span class="rq-x" aria-label="ثلاث مرات">×٣</span>' : ""}</h3><p class="q">${v.q}</p>${/ثلاث/.test(v.s) ? "" : `<div class="rq-src"><button type="button" class="dh-srcb" data-rsrc aria-expanded="false">المصدر</button><span hidden>${v.s}</span></div>`}</section>`).join("");
  $("#rReader .rq-jump").onclick = e => { const b = e.target.closest("[data-rq]"); if (b) $("#rq-" + b.dataset.rq).scrollIntoView({ behavior: scrollBehavior(), block: "start" }); };
  $$("#rReader [data-rsrc]").forEach(b => b.onclick = () => { const s = b.nextElementSibling; s.hidden = !s.hidden; b.setAttribute("aria-expanded", String(!s.hidden)); });
  /* the chip of the part being read stays lit, and in view */
  if ("IntersectionObserver" in window) { const bar = $("#rReader .rq-jump"), io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const n = e.target.id.slice(3); bar.querySelectorAll("button").forEach(c => { const on = c.dataset.rq === n; c.classList.toggle("here", on); if (on) { c.setAttribute("aria-current", "true"); const r = c.getBoundingClientRect(), w = bar.getBoundingClientRect(); bar.scrollBy({ left: r.left + r.width / 2 - w.left - w.width / 2, behavior: scrollBehavior() }); } else c.removeAttribute("aria-current"); }); }), { rootMargin: "-32% 0px -62% 0px" }); $$("#rReader .rq-part").forEach(x => io.observe(x)); }
  renderRTracks(); rPicks(); rLine();
};
/* row 146: the reciters by their faces and the repeat at a touch; the two lists behind them stay the one record of the choice */
const R_FACE = { husary: "mahmoud-khalil-al-husary", minshawi: "muhammad-siddiq-al-minshawi", basit: "abdulbasit-abdulsamad", afasy: "mishary-rashid-alafasy", maher: "maher-al-muaiqly" };
function rPicks() {
  const f = $("#rFaces"), t = $("#rReps");
  if (!f.children.length) {
    f.innerHTML = RUQYAH_RECITERS.map(r => `<button type="button" data-rf="${r.id}"><span class="r-face"><img src="/reciters/photos/sm/${R_FACE[r.id]}.webp" alt="" loading="lazy" decoding="async" width="64" height="64"></span><b>${esc(r.name)}</b></button>`).join("");
    t.innerHTML = [...$("#rTimes").options].map(o => `<button type="button" data-rt="${o.value}">${o.textContent}</button>`).join("");
    const pick = (el, v) => { if (el.value === v) return; el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); rPicks(); };
    f.onclick = e => { const b = e.target.closest("[data-rf]"); if (b) pick($("#rRec"), b.dataset.rf); }; t.onclick = e => { const b = e.target.closest("[data-rt]"); if (b) pick($("#rTimes"), b.dataset.rt); };
  }
  f.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rf === rRec.id))); t.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rt === $("#rTimes").value)));
}
function renderRTracks() {
  /* design review finding 28: the reciter's name once above the list, not on every row */
  const thrice = $("#rTriple").checked;
  $("#rTracks").innerHTML = RUQYAH_SURAS.map((s, i) => (s.long && !$("#rBaqara").checked) ? "" : `
    <button class="item" data-key="r:${s.n}" data-r="${i}">
      <span class="medal">${ard(i + 1)}</span>
      <span class="t"><b>${s.name}</b>${s.long ? "<small>تلاوة طويلة</small>" : ""}</span>${s.triple && thrice ? '<span class="rq-x" aria-label="ثلاث مرات">×٣</span>' : ""}
      <span class="ic pi">${IC.play}</span></button>`).join("");
  paint(P.state);
}
function buildRuqyah() {
  const triple = $("#rTriple").checked, baq = $("#rBaqara").checked, times = +$("#rTimes").value;
  const one = [];
  RUQYAH_SURAS.forEach(s => {
    if (s.long && !baq) return;
    const reps = s.triple && triple ? 3 : 1;
    for (let k = 1; k <= reps; k++) one.push({ s, k, reps });
  });
  const rounds = times || 1, q = [];
  for (let r = 1; r <= rounds; r++) one.forEach(x => q.push(rItem(x.s, { round: r, rounds: times, k: x.k, reps: x.reps })));
  return { q, loop: times === 0 };
}
/* Dec 26 (spacing pass 3): the ruqyah panel keeps one line under the play button for status, progress or, when idle,
   the chosen reciter and repeat, so pressing play never opens or closes a gap. */
function rLine() {
  const s = $("#rStatus"), p = $("#rProg"), pl = $("#rPlan"); if (!s || !p || !pl) return;
  const st = s.textContent.trim(), urgent = /تحميل|تعذّر/.test(st);
  const show = urgent ? s : !p.hidden && p.textContent.trim() ? p : st ? s : pl;
  if (show === pl) { const o = $("#rTimes") && $("#rTimes").selectedOptions[0]; let nm = ""; try { nm = rRec ? "بصوت " + rRec.name : ""; } catch (e) {} pl.textContent = nm + (nm && o ? " · " : "") + (o ? o.textContent : ""); }
  [s, p, pl].forEach(el => el.classList.toggle("off", el !== show));
}
function rProgress() {
  const it = P.cur, el = $("#rProg");
  if (!it || !it.ctx) { el.hidden = true; return; }
  el.hidden = false;
  const c = it.ctx;
  el.textContent = `${c.rounds === 0 ? "تكرار مستمر" : c.rounds > 1 ? `الدورة ${ard(c.round)} من ${ard(c.rounds)}` : "الرقية كاملة"} · ${it.title}${c.reps > 1 ? ` (${ard(c.k)} من ${ard(c.reps)})` : ""}`;
  $("#shQueue").textContent = el.textContent;
  rLine();
}
audio.addEventListener("playing", rProgress);
$("#rPlay").onclick = () => {
  /* Second tap pauses/resumes the running ruqyah queue; it used to rebuild
     and restart from Al-Fatiha, losing the listener's place. */
  if (P.cur && P.cur.ctx && P.cur.sub === rRec.name) { toggle(); return; }
  const { q, loop } = buildRuqyah(); track("ruqyah_start", { reciter: rRec.name, repeat: $("#rTimes").value, items: q.length }); play(q[0], q, 0, { loop, onEnd: () => { $("#rProg").hidden = false; $("#rProg").textContent = "انتهت الرقية، تقبّل الله"; rLine(); } });
};
$("#rTracks").onclick = e => { const b = e.target.closest("[data-r]"); if (!b) return; const s = RUQYAH_SURAS[+b.dataset.r];
  if (P.cur && P.cur.key === "r:" + s.n && P.cur.sub === rRec.name && !P.cur.ctx) { toggle(); return; } play(rItem(s)); };
$("#rRec").onchange = e => { rRec = RUQYAH_RECITERS.find(r => r.id === e.target.value); track("ruqyah_reciter_select", { reciter: rRec.name }); store.set("rRec", rRec.id);
  if (P.cur && P.cur.ctx && P.cur.sub !== rRec.name) {
    const running = !audio.paused;
    const { q, loop } = buildRuqyah();
    const i = q.findIndex(x => x.key === P.cur.key && x.ctx.round === P.cur.ctx.round && x.ctx.k === P.cur.ctx.k);
    if (running) play(q[Math.max(0, i)], q, Math.max(0, i), { loop, onEnd: P.onEnd });
    else $("#rProg").hidden = true;
  }
  renderRTracks(); rLine(); };
$("#rTimes").onchange = e => { store.set("rTimes", +e.target.value); rLine(); };
$("#rTriple").onchange = e => { store.set("rTriple", e.target.checked); renderRTracks(); };
$("#rBaqara").onchange = e => { store.set("rBaqara", e.target.checked); renderRTracks(); };
$$("#v-ruqyah .seg button").forEach(tb => tb.onclick = () => {
  $$("#v-ruqyah .seg button").forEach(x => { x.setAttribute("aria-selected", x === tb); $("#" + x.getAttribute("aria-controls")).hidden = x !== tb; });
  if (tb.id === "rt-t") loadQuranFont();
});

/* quran font + size */
let qFont = false;
function loadQuranFont() { if (qFont) return; qFont = true; const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/fonts.css?v=e0ce6b97"; document.head.appendChild(l); }
let qs = store.get("qs", 1.7);
const setQs = v => { qs = Math.min(2.6, Math.max(1.2, v)); document.documentElement.style.setProperty("--qs", qs); store.set("qs", qs); };
setQs(qs);
document.addEventListener("click", e => { if (e.target.closest(".fsUp")) setQs(qs + .15); if (e.target.closest(".fsDown")) setQs(qs - .15); });

/* =========================================================
   ADHKAR
   ========================================================= */
/* Adhkar auto-open: opening the view goes straight to the current period
   instead of a chooser with nothing selected. Windows are local-clock
   approximations (no prayer-time lookup on this path): 03:00-14:59 morning
   (from around Fajr through midday/early afternoon), 15:00-02:59 evening
   (from around Asr through the night). Recomputed on every entry to the view
   so crossing a boundary while the app stays open is honoured — unless the
   user picked a category manually this session, which always wins. */
/* the hour is the prayer city's (data-now on the home prayer row, set from the city's time zone), so a
   traveller sees the period that matches the times shown (audit 209); the device clock is the fallback */
const cityHour = () => { const hp = document.getElementById("hubPrayers"), nm = hp ? parseFloat(hp.dataset.now) : NaN; return isNaN(nm) ? new Date().getHours() : Math.floor(nm / 60) % 24; };
const adhkarAutoPeriod = () => { const h = cityHour(); return h >= 3 && h < 15 ? "m" : "e"; };
/* a notification or link can ask for a period (?period=morning|evening|sleep|prayer, audit 207); it wins over the clock once */
let linkPeriod = (() => { try { return { morning: "m", evening: "e", sleep: "sleep", prayer: "prayer" }[new URLSearchParams(location.search).get("period")] || ""; } catch (e) { return ""; } })();
let period = adhkarAutoPeriod();
let adhManual = false;
function applyAdhkarAuto() {
  if (linkPeriod) { const lp = linkPeriod; linkPeriod = ""; adhManual = true; $("#adhContent").hidden = false; setPeriod(lp);
    try { const u = new URL(location.href); u.searchParams.delete("period"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {}
    return; }
  if (adhManual) return;
  $("#adhContent").hidden = false;
  setPeriod(adhkarAutoPeriod());
}
INIT.adhkar = () => { loadQuranFont(); applyAdhkarAuto(); };
const adhKey = () => "adh:" + todayKey() + ":" + period;
const EXTRA_ADHKAR = {
  sleep: [{ id: "sleep-name", c: 1, src: "صحيح البخاري", m: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا" }],
  prayer: [{ id: "prayer-istighfar", c: 3, src: "صحيح مسلم", m: "أَسْتَغْفِرُ اللَّهَ" }, { id: "prayer-salam", c: 1, src: "صحيح مسلم", m: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ" }]
};
EXTRA_ADHKAR.sleep.push({ id: "sleep-aslamtu", c: 1, src: "صحيح البخاري ٦٣١٥", m: "اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَنَبِيِّكَ الَّذِي أَرْسَلْتَ" });
EXTRA_ADHKAR.prayer.push(
 {id:"prayer-subhan",c:33,src:"صحيح مسلم ٥٩٧",m:"سُبْحَانَ اللَّهِ"},
 {id:"prayer-hamd",c:33,src:"صحيح مسلم ٥٩٧",m:"الْحَمْدُ لِلَّهِ"},
 {id:"prayer-takbir",c:33,src:"صحيح مسلم ٥٩٧",m:"اللَّهُ أَكْبَرُ"},
 {id:"prayer-tahlil",c:1,src:"صحيح مسلم ٥٩٧",m:"لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ"}
);
const sleepQuran = [
  {id:"sleep-kursi",title:"آية الكرسي",c:1,src:"البقرة ٢٥٥ · صحيح البخاري ٥٠١٠",q:true,m:RUQYAH_TEXT[1].q},
  {id:"sleep-baqara",title:"آخر آيتين من سورة البقرة",c:1,src:"البقرة ٢٨٥–٢٨٦ · صحيح مسلم ٨٠٧",q:true,m:RUQYAH_TEXT[2].q},
  ...[3,4,5].map((i) => ({id:"sleep-sura-"+i,title:RUQYAH_TEXT[i].h,c:3,src:"صحيح البخاري ٥٠١٧",q:true,m:RUQYAH_TEXT[i].q}))
];
EXTRA_ADHKAR.sleep.unshift(...sleepQuran);
const adhLabels = { m: "أذكار الصباح", e: "أذكار المساء", sleep: "أذكار النوم", prayer: "أذكار بعد الصلاة" };
function adhItems() { return EXTRA_ADHKAR[period] || ADHKAR.filter(d => !d.only || d.only === period); }
var adhMoveTimer = 0;
function setPeriod(p) {
  clearTimeout(adhMoveTimer);
  period = p;
  $$("#v-adhkar .seg button").forEach(b => b.setAttribute("aria-selected", b.dataset.period === p));
  $("#adhTitle").textContent = adhLabels[p];
  $("#sleepAudio").hidden = p !== "sleep";
  $("#adhAudio").hidden = p !== "m" && p !== "e";
  if (p === "m" || p === "e") { $("#adhAudioTitle").textContent = "استمع إلى " + adhLabels[p]; $("#adhAudioSource").href = p === "m" ? "https://islamhouse.com/ar/audios/92368/" : "https://islamhouse.com/ar/audios/327603/"; }
  renderAdhkar();
}
let adhFavOnly = false;
/* one favourites list for the app and the adhkar pages, Arabic and English (specialist review): the app keeps
   ids in sakina:adhFav, the pages keep "path#id" in sakina:adhkarFav; both are read and both are written */
const ADH_PAGE = { m: "/adhkar/morning/", e: "/adhkar/evening/", sleep: "/adhkar/sleep/", prayer: "/adhkar/after-prayer/" };
const ADH_PAGE_RE = /^\/(?:en\/)?adhkar\/(morning|evening|sleep|after-prayer)\/#(.+)$/;
const pageFavs = () => { try { const v = JSON.parse(localStorage.getItem("sakina:adhkarFav") || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const adhFavs = () => [...new Set([...store.get("adhFav", []), ...pageFavs().map(x => (x.match(ADH_PAGE_RE) || [])[2]).filter(Boolean)])];
const setAdhFav = (id, on) => {
  const own = store.get("adhFav", []).filter(x => x !== id); if (on) own.push(id); store.set("adhFav", own);
  const pf = pageFavs().filter(x => (x.match(ADH_PAGE_RE) || [])[2] !== id); if (on && ADH_PAGE[period]) pf.push(ADH_PAGE[period] + "#" + id);
  try { localStorage.setItem("sakina:adhkarFav", JSON.stringify(pf)); } catch (e) {} };
/* counts made on the adhkar page today (older pages kept their own key) join the app's, never added twice */
const mergePageCounts = () => { if (!ADH_PAGE[period]) return; const st = store.get(adhKey(), {}); let changed = false;
  [ADH_PAGE[period], "/en" + ADH_PAGE[period]].forEach(path => { try { const v = JSON.parse(localStorage.getItem("sakina:seoAdhkar:" + path) || "null");
    if (!v || !v.c) return; const d = new Date(), pad = n => String(n).padStart(2, "0");
    if (![d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + d.getDate(), d.toISOString().slice(0, 10)].includes(v.day)) return;
    Object.keys(v.c).forEach(id => { if ((v.c[id] || 0) > (st[id] || 0)) { st[id] = v.c[id]; changed = true; } }); } catch (e) {} });
  if (changed) store.set(adhKey(), st); };
/* a page left open across midnight starts the new day's counters on its own (specialist review) */
{ let adhDay = todayKey(); const roll = () => { const k = todayKey(); if (k === adhDay) return; adhDay = k; const v = $("#v-adhkar"); if (v && !v.hidden) renderAdhkar(); };
  setInterval(roll, 60000); document.addEventListener("visibilitychange", () => { if (!document.hidden) roll(); }); }
/* design review finding 27 (display only, the text is unchanged): an ayah number stays on the line of its last word */
const keepAyahNum = t => String(t).replace(/(\S+) (﴿[٠-٩]+﴾)/g, '<span class="nw">$1 $2</span>');
function renderAdhkar() {
  mergePageCounts();
  const st = store.get(adhKey(), {}), favs = adhFavs();
  /* original order always (Mo 2026-12-27: favorites jumping first read as
     broken ordering); favorites are a filter, not a re-sort */
  const items = adhItems().filter(d => !adhFavOnly || favs.includes(d.id));
  if (!items.length) { $("#adhList").innerHTML = `<div class="adh-empty">لا أذكار مفضلة في هذا الوقت بعد — اضغط النجمة على أي ذكر لحفظه هنا.</div>`; adhProgress(st); return; }
  $("#adhList").innerHTML = items.map((d, index) => {
    const n = Math.min(st[d.id] || 0, d.c), txt = period === "e" && d.e ? d.e : d.m;
    return `<div class="dhikr-cell"><button class="dhikr${n >= d.c ? " done" : ""}" data-dh="${d.id}">
      <span class="dhikr-heading"><span>الذكر ${ard(index + 1)} من ${ard(items.length)}</span><span>${d.c === 1 ? "مرة واحدة" : d.c === 2 ? "مرتان" : ard(d.c) + (d.c >= 11 ? " مرة" : " مرات")}</span></span>
      ${d.title ? `<span class="ttl">${d.title}</span>` : ""}
      <p class="${d.q ? "q" : "q naskh"}">${keepAyahNum(txt)}</p>
      <span class="dt"><span class="ring" style="--p:${n / d.c * 100}"><span>${n >= d.c ? CHECK_ICON : ard(d.c - n)}</span></span></span></button><div class="dh-acts"><button type="button" class="dh-fav" data-dfav="${d.id}" aria-pressed="${favs.includes(d.id)}" aria-label="حفظ الذكر في المفضلة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg></button><button type="button" class="dh-share" data-dshare="${d.id}" aria-label="مشاركة الذكر صورة"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg><span>مشاركة</span></button><button type="button" class="dh-srcb" data-dsrc aria-expanded="false" title="المصدر"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></svg><span class="sr-only">المصدر</span></button></div><p class="dh-src" hidden>${d.q ? "القرآن الكريم · " + d.src : d.src}</p></div>`;
  }).join("");
  adhProgress(st); adhShow(Math.max(0, [...$$("#adhList .dhikr")].findIndex(x => !x.classList.contains("done"))), 0);
}
/* row 144: one dhikr at a time, as on the adhkar pages; «اعرضهم كلهم» brings the list back, and both remember the same choice */
var adhFix = 0, adhAt = 0, adhAll = +store.get("dhikrAll", 0) === 1;
function adhShow(i, dir) {
  const list = $("#adhList"), cells = [...list.querySelectorAll(".dhikr-cell")], nav = $("#adhNav"); nav.hidden = cells.length < 2; if (!cells.length) { list.classList.remove("adh-one"); return; }
  adhAt = Math.max(0, Math.min(i, cells.length - 1)); list.classList.toggle("adh-one", !adhAll); cells.forEach((c, k) => c.classList.toggle("now", k === adhAt)); adhProgress(store.get(adhKey(), {}));
  $("#adhAt").textContent = adhAll ? "" : ard(adhAt + 1) + " من " + ard(cells.length); $("#adhAllBtn").textContent = adhAll ? "واحد واحد" : "اعرضهم كلهم"; nav.classList.toggle("is-all", adhAll);
  nav.querySelector('[data-an="-1"]').disabled = adhAt < 1; nav.querySelector('[data-an="1"]').disabled = adhAt > cells.length - 2;
  if (!dir || adhAll) return; const c = cells[adhAt], row = $("#v-adhkar .progress-row"), pin = row.classList.contains("is-stuck"), off = document.querySelector("header.top").offsetHeight + 68, y = c.getBoundingClientRect().top - (pin ? 0 : Math.max(0, row.offsetHeight - 48)); /* the counter's box folds once it is pinned */
  if (y < off - 40 || y > innerHeight * .55) scrollTo({ top: Math.max(0, y + scrollY - off), behavior: scrollBehavior() }), clearTimeout(adhFix), adhFix = setTimeout(() => { const d = c.getBoundingClientRect().top - off; if (Math.abs(d) > 24 && adhAt === i && c.isConnected) scrollBy({ top: d, behavior: scrollBehavior() }); }, 620);
  if (c.animate && !reducedMotion()) c.animate([{ transform: "translateX(" + -dir * 64 + "px)", opacity: .1 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
}
$("#adhNav").onclick = e => { const b = e.target.closest("button"); if (!b) return; clearTimeout(adhMoveTimer);
  if (b.dataset.an) { adhShow(adhAt + +b.dataset.an, +b.dataset.an); track("dhikr_step", { page_path: "/#adhkar" }); return; }
  adhAll = !adhAll; store.set("dhikrAll", adhAll ? 1 : 0); adhShow(adhAt, 0); const c = $("#adhList .dhikr-cell.now"); if (c) c.scrollIntoView({ block: "center", behavior: "auto" }); };
/* a sideways move of the finger turns to the next one, which comes from the left as in an Arabic book; up and down stays the page's */
{ let s = null; const l = $("#adhList"); l.addEventListener("touchstart", e => { s = !adhAll && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, Date.now()] : null; }, { passive: true });
  l.addEventListener("touchend", e => { if (!s) return; const t = e.changedTouches[0], x = t.clientX - s[0], y = t.clientY - s[1], quick = Math.abs(x) > 36 && Date.now() - s[2] < 260; s = null; if (Math.abs(x) < Math.abs(y) * 1.5 || !(Math.abs(x) > 70 || quick)) return;
    e.preventDefault(); const d = x > 0 ? 1 : -1, n = $$("#adhList .dhikr-cell").length; if (adhAt + d < 0 || adhAt + d >= n) return; clearTimeout(adhMoveTimer); adhShow(adhAt + d, d); }, { passive: false }); }
/* the duas (row 147): typing opens the groups that hold a match and hides the rest; emptying the field folds them again */
(() => { const q = $("#duaFind"), gr = $("#duaGroups"); if (!q || !gr) return; const all = [...gr.querySelectorAll("details")];
  q.addEventListener("input", debounce(() => { const v = norm(q.value); let n = 0; $("#duaFirst").hidden = !!v;
    all.forEach(d => { if (v) d.removeAttribute("name"); let k = 0; d.querySelectorAll("a").forEach(a => { const hit = !v || norm(a.textContent).includes(v); a.hidden = !hit; if (hit) k++; });
      d.hidden = !k; d.open = !!v && k > 0; n += k; }); if (!v) all.forEach(d => d.setAttribute("name", "dua"));
    $("#duaNone").hidden = n > 0; if (v.length > 1) track("dua_search", {}); }, 160)); })();
function adhProgress(st) {
  const items = adhItems(); let done = 0, total = 0, full = 0;
  items.forEach(d => { const n = Math.min(st[d.id] || 0, d.c); done += n; total += d.c; if (n >= d.c) full++; });
  $("#adhBar").style.transform = "scaleX(" + (total ? done / total : 0) + ")";
  /* design review finding 3: an empty counter says so in words, since the Arabic zero reads as a dot */
  $("#adhProg").textContent = full ? `${ard(full)} من ${ard(items.length)}` : `لسه ما بدأتش · ${ard(items.length)} ذكر`;
  $("#adhResume").hidden = done === 0 || full === items.length || (!adhAll && $("#adhList .dhikr-cell.now .dhikr:not(.done)") != null); $("#adhReset").hidden = done === 0;
}
$("#adhResume").onclick = () => {
  const next = $("#adhList .dhikr:not(.done)");
  if (!next) return;
  if (!adhAll) { adhShow([...$$("#adhList .dhikr")].indexOf(next), 1); next.focus({ preventScroll: true }); return; }
  next.scrollIntoView({ block: "start", behavior: "instant" });
  next.focus({ preventScroll: true });
};
/* Share one dhikr as an image (verse-card.js, loaded on first use). */
let verseCardP = null;
function verseCard() {
  if (window.sakinaVerseCard) return Promise.resolve(window.sakinaVerseCard);
  return verseCardP || (verseCardP = new Promise((res, rej) => {
    const t = document.createElement("script"); t.src = "/verse-card.js?v=9b8c2861"; t.async = true;
    t.onload = () => window.sakinaVerseCard ? res(window.sakinaVerseCard) : rej(new Error("card"));
    t.onerror = () => { verseCardP = null; rej(new Error("card")); };
    document.head.appendChild(t);
  }));
}
function shareDhikr(id) {
  const d = adhItems().find(x => x.id === id); if (!d) return;
  const txt = period === "e" && d.e ? d.e : d.m;
  if (d.q) { try { loadQuranFont(); } catch (e) {} }
  verseCard().then(card => card.open({ kind: "dhikr", lang: "ar", url: "https://sakinaquran.net/adhkar/" + ({ m: "morning", e: "evening", sleep: "sleep", prayer: "after-prayer" }[period] || "morning") + "/#" + encodeURIComponent(d.id), title: d.title || adhLabels[period], text: txt, quran: !!d.q,
    count: d.c > 1 ? (d.c >= 11 ? ard(d.c) + " مرة" : ard(d.c) + " مرات") : "", ref: (d.q ? "القرآن الكريم · " : "") + d.src + " · " + adhLabels[period],
    file: "sakina-" + d.id, track: (n, p) => track(n, Object.assign({ dhikr: d.id, period: adhLabels[period] }, p || {})) }))
    .catch(() => toast("تعذّر تجهيز الصورة الآن"));
  track("dhikr_share_open", { dhikr: d.id });
}
/* Share the full morning/evening recording as a link to its page on
   IslamHouse (Ahmed chose a link over a file on 2026-12-21). */
const ADH_REC = { m: "https://islamhouse.com/ar/audios/92368/", e: "https://islamhouse.com/ar/audios/327603/" };
async function shareAdhRecording() {
  const url = ADH_REC[period]; if (!url) return;
  const title = adhLabels[period] + " · مشاري العفاسي", text = "استمع إلى " + adhLabels[period] + " بصوت مشاري العفاسي";
  track("adhkar_recording_share", { period: adhLabels[period] });
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("نسخت رابط التسجيل"); } catch (e) { prompt("انسخ رابط التسجيل", url); }
}
if ($("#adhRecShare")) $("#adhRecShare").onclick = shareAdhRecording;
$("#adhList").onclick = e => {
  const fv = e.target.closest("[data-dfav]");
  if (fv) { const i = adhFavs().indexOf(fv.dataset.dfav);
    setAdhFav(fv.dataset.dfav, i < 0); track("adhkar_fav_toggle", { on: i < 0 });
    if (adhFavOnly) renderAdhkar(); else fv.setAttribute("aria-pressed", i < 0);
    return; }
  const sb = e.target.closest("[data-dsrc]"); if (sb) { const p = sb.closest(".dhikr-cell").querySelector(".dh-src"); p.hidden = !p.hidden; sb.setAttribute("aria-expanded", String(!p.hidden)); return; }
  const sh = e.target.closest("[data-dshare]"); if (sh) { shareDhikr(sh.dataset.dshare); return; }
  const b = e.target.closest("[data-dh]"); if (!b) return;
  const d = adhItems().find(x => x.id === b.dataset.dh), st = store.get(adhKey(), {});
  const n = (st[d.id] || 0);
  if (n >= d.c) return;
  st[d.id] = n + 1; store.set(adhKey(), st);
  if (navigator.vibrate) try { navigator.vibrate(n + 1 >= d.c ? [12, 40, 12] : 8); } catch (x) {}
  const left = d.c - n - 1, ring = b.querySelector(".ring");
  ring.style.setProperty("--p", (n + 1) / d.c * 100); ring.querySelector("span").innerHTML = left ? ard(left) : CHECK_ICON;
  b.classList.add("bump"); setTimeout(() => b.classList.remove("bump"), 120);
  if (!left) {
    b.classList.add("done");
    /* completion is counted from the whole set, not the cards on screen (audit 203); with the favourites
       filter on, finishing the shown ones says so. The move goes to the next card after this one, never back
       to the top, and stops if the person scrolls or changes section meanwhile (audit 222). */
    const all = adhItems(), undone = all.filter(x => (st[x.id] || 0) < x.c);
    const cards = [...$$("#adhList .dhikr")], here = cards.indexOf(b.closest(".dhikr"));
    const nextEl = cards.slice(here + 1).find(x => !x.classList.contains("done"));
    clearTimeout(adhMoveTimer);
    if (nextEl) {
      const cancel = () => clearTimeout(adhMoveTimer);
      ["wheel", "touchstart"].forEach(ev => addEventListener(ev, cancel, { once: true, passive: true }));
      adhMoveTimer = setTimeout(() => adhAll ? nextEl.scrollIntoView({ behavior: scrollBehavior(), block: "center" }) : adhShow(cards.indexOf(nextEl), 1), adhAll ? 280 : 700);
    } else if (!undone.length) { toast("أتممت " + adhLabels[period] + "، تقبّل الله"); track("adhkar_complete", { period: adhLabels[period] }); }
    else if (adhFavOnly && !cards.some(x => !x.classList.contains("done"))) { toast("أتممت أذكارك المفضلة، تقبّل الله"); track("adhkar_fav_complete", { period: adhLabels[period] }); }
    else toast("باقي " + ard(undone.length) + " من " + adhLabels[period] + " لم تكتمل");
  }
  adhProgress(st);
};
(() => { const b = $("#adhFavOnly"); if (!b) return;
  b.onclick = () => { adhFavOnly = !adhFavOnly; b.setAttribute("aria-pressed", adhFavOnly); renderAdhkar(); }; })();
$$("#v-adhkar .seg button").forEach(b => b.onclick = () => { adhManual = true; track("adhkar_period_select", { period: b.dataset.period }); $("#adhContent").hidden = false; setPeriod(b.dataset.period); });
$("#sleepReader").innerHTML = RUQYAH_RECITERS.map(r => `<option value="${esc(r.id)}">${esc(spName(r.name))}</option>`).join("");
$("#adhAudioPlay").onclick = () => {
  const morning = period === "m";
  if (!morning && period !== "e") return;
  const key = "adhkar:" + period;
  if (P.cur && P.cur.key === key) { toggle(); return; }
  play({kind:"file", key, title:adhLabels[period], sub:"مشاري العفاسي", eyebrow:"أذكار مسموعة · دار الإسلام", url:"https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/Mishari_Raashid/Azkar_AlSba7_w_AlMsa/" + (morning ? "ar_1419_Azkar_AlSba7.mp3" : "ar_1419_Azkar_AlMsa.mp3")});
};
/* Bedtime routine: Al-Mulk, the last two verses of Al-Baqarah, then the
   three Quls, in one voice. Whole surahs come from the reciter's mp3quran
   folder; the two verses come per-ayah from alquran.cloud (the reading view
   already uses that API). Playback starts on the tap with Al-Mulk, and the
   verses are slotted in after it once their addresses arrive; if that
   lookup fails the routine simply goes on to the Quls. */
const SLEEP_EDITION = { husary: "ar.husary", minshawi: "ar.minshawi", basit: "ar.abdulbasitmurattal", afasy: "ar.alafasy", maher: "ar.mahermuaiqly" };
const SLEEP_SURAS = [[67, "سورة الملك"], [112, "سورة الإخلاص"], [113, "سورة الفلق"], [114, "سورة الناس"]];
async function sleepVerses(r) {
  const tryEd = async ed => Promise.all([285, 286].map(v => getJSON("https://api.alquran.cloud/v1/ayah/2:" + v + "/" + ed, "c:ayah:2:" + v + ":" + ed, 720)
    .then(d => { const u = d && d.data && d.data.audio; if (!/^https:\/\//.test(u || "")) throw new Error("no audio"); return u; })));
  const own = SLEEP_EDITION[r.id] || "ar.alafasy";
  try { return { urls: await tryEd(own), sub: r.name }; }
  catch (e) { if (own === "ar.alafasy") throw e; return { urls: await tryEd("ar.alafasy"), sub: "مشاري العفاسي" }; }
}
$("#sleepPlay").onclick = () => {
  const r = RUQYAH_RECITERS.find(x => x.id === $("#sleepReader").value); if (!r) return;
  /* row 76 (Dec 30): a paused wird resumes only when it is the reciter now chosen, and resuming applies the timer now
     chosen; another reciter starts the wird again in that voice */
  if (P.cur && String(P.cur.key).startsWith("sleep:") && P.cur.wr === r.id) { const resume = !P.want; toggle(); if (resume) setSleep(+$("#sleepTimer").value); return; }
  const q = SLEEP_SURAS.map(([n, title]) => ({kind:"file", key:"sleep:"+n, title, sub:r.name, wr:r.id, eyebrow:"ورد ما قبل النوم", url:r.base + String(n).padStart(3,"0") + ".mp3"}));
  play(q[0], q, 0); const mins = +$("#sleepTimer").value; setSleep(mins);
  track("sleep_routine_start", { reciter: r.name, timer: mins });
  sleepVerses(r).then(({ urls, sub }) => {
    if (P.queue !== q) return;
    const verses = urls.map((url, i) => ({kind:"file", key:"sleep:2:" + (285 + i), title: i ? "سورة البقرة · الآية ٢٨٦" : "سورة البقرة · الآية ٢٨٥", sub, wr:r.id, eyebrow:"ورد ما قبل النوم", url}));
    q.splice(1, 0, ...verses);
    if (P.qi > 0) P.qi += verses.length;
  }).catch(() => {});
};
/* row 76: a timer chosen while the wird plays applies at once */
$("#sleepTimer").addEventListener("change", () => { if (P.cur && String(P.cur.key).startsWith("sleep:") && P.want) setSleep(+$("#sleepTimer").value); });
$("#adhReset").onclick = () => { store.del(adhKey()); renderAdhkar(); toast("تم تصفير العدّاد"); };

$("#dockToggle").onclick = () => { const compact = $("#dock").classList.toggle("compact"); $("#dockToggle").setAttribute("aria-expanded", String(!compact)); $("#dockToggle").setAttribute("aria-label", compact ? "إظهار المشغل" : "تصغير المشغل"); };

/* Quran reading: independently loaded per surah. */
let readingRequest = 0, tafsirRequest = 0, currentPage = Math.max(1, Math.min(604, +store.get("mushafPage", 1) || 1));
const readingSelect = $("#readingSurah");
const pageHost = $("#readingVerses");
const sourceBase = "https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc/";
const wideReader = matchMedia("(min-width: 1000px)");
/* Dec 26 (his note «ليه مقاطع مختارة في صفحة القراءة»): the clips are audio, so they live with «استماع للقرّاء». */
(() => { const hc = document.getElementById("hubClips"), shelves = document.getElementById("recShelves2"); if (hc && shelves && shelves.parentNode && !shelves.parentNode.contains(hc)) shelves.parentNode.insertBefore(hc, shelves.nextSibling); })();
/* the home button «تلاوة قصيرة» opens the listening tab at the clips */
if (new URLSearchParams(location.search).get("clips") === "1") setTimeout(() => { const q = document.getElementById("qListen"); if (q) q.click(); const hc = document.getElementById("hubClips"); if (hc) hc.scrollIntoView({ block: "start" }); try { history.replaceState(null, "", "/#quran"); } catch (e) {} }, 700);
$("#qListen").onclick = () => { store.set("quranMode", "listen"); track("quran_mode_select", { mode: "listen" }); $("#qAudio").hidden = false; $("#qReading").hidden = true; $("#qListen").setAttribute("aria-pressed", "true"); $("#qRead").setAttribute("aria-pressed", "false"); };
$("#qRead").onclick = async () => {
  store.set("quranMode", "read");
  track("quran_mode_select", { mode: "read" });
  $("#qAudio").hidden = true; $("#qReading").hidden = false; $("#qListen").setAttribute("aria-pressed", "false"); $("#qRead").setAttribute("aria-pressed", "true");
  /* the 114 names and first pages are the site's own, so the mushaf opens without waiting for (or failing with) a list from outside */
  if (!readingSelect.options.length) {
    readingSelect.innerHTML = SURAH_NAMES_AR.map((x, i) => '<option value="' + (i + 1) + '">' + ard(i + 1) + ' · ' + esc(x) + '</option>').join("");
    readingSelect.value = String(store.get("readingSurah", 1));
  }
  renderMushaf();
};
function loadReading() {
  { const pv = $("#readingPrev"), nx = $("#readingNext"), v0 = +readingSelect.value || 1; if (pv) pv.disabled = v0 <= 1; if (nx) nx.disabled = v0 >= 114; } /* finding 22 */
  const n = +readingSelect.value; if (!n) return;
  store.set("readingSurah", n);
  if (window.sakinaPlace) sakinaPlace.leave();
  currentPage = SURAH_START_PAGE[n - 1];
  renderMushaf();
}
function validatePage(text) {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror")) throw Error("invalid page");
  for (const el of root.querySelectorAll("*")) {
    if (!["svg", "g", "path"].includes(el.localName)) throw Error("unsupported page element");
    for (const attr of [...el.attributes]) {
      if (/^on/i.test(attr.name) || /href/i.test(attr.name) || /url\s*\(/i.test(attr.value)) el.removeAttributeNode(attr);
    }
  }
  root.removeAttribute("width"); root.removeAttribute("height"); root.classList.add("mushaf-art");
  root.querySelectorAll(".ayahPolygon").forEach(p => {
    p.setAttribute("role", "button"); p.setAttribute("tabindex", "0");
    p.setAttribute("aria-label", "تفسير السورة " + ard(p.getAttribute("surah")) + "، الآية " + ard(p.getAttribute("ayah")));
  });
  return document.importNode(root, true);
}
/* Dec 29 (row 112): a page is fetched and checked once and stays ready for a few turns, with its neighbours prepared ahead
   while you read, so turning never shows an empty sheet. The drawing itself is never changed. */
const pageArt = new Map();
/* Dec 30 (row 124): «اختبر حفظك». The ayat of the page are covered with the paper's own colour and show one by one with a tap;
   their numbers stay in sight. The covers lie over the drawing on a sheet of their own, so the drawing itself is never touched,
   and a page turned to is covered before it is ever seen. While it is on, reading does not move your place or your khatma. */
const Recall = { on: false,
  part(node, want) { if (node.matches(want)) return node.cloneNode(true); if (!/^(svg|g)$/.test(node.localName)) return null; const c = node.cloneNode(false); let any = false; for (const k of node.children) { const x = this.part(k, want); if (x) { c.append(x); any = true; } } return any ? c : null; },
  cover(host, svg) {
    host.querySelectorAll(".mx-cover,.mx-nums").forEach(e => e.remove()); const c = this.part(svg, ".ayahPolygon"), n = this.part(svg, ".ayah-mark"); if (!c) return;
    c.setAttribute("class", "mushaf-art mx-cover"); c.setAttribute("aria-hidden", "true");
    c.querySelectorAll(".ayahPolygon").forEach(p => { const k = p.getAttribute("surah") + ":" + p.getAttribute("ayah"); [...p.attributes].forEach(a => { if (!/^(d|points|transform)$/.test(a.name)) p.removeAttribute(a.name); }); p.setAttribute("class", "cv"); p.dataset.k = k; });
    host.append(c); if (n) { n.setAttribute("class", "mushaf-art mx-nums"); n.setAttribute("aria-hidden", "true"); host.append(n); }
    svg.querySelectorAll(".ayahPolygon").forEach(p => this.say(p, false));
  },
  say(p, open) { if (!p.hasAttribute("data-al")) p.setAttribute("data-al", p.getAttribute("aria-label") || ""); p.setAttribute("aria-label", "السورة " + ard(p.getAttribute("surah")) + "، الآية " + ard(p.getAttribute("ayah")) + (open ? "، ظاهرة. اضغط لإخفائها" : "، مخفية. اضغط لإظهارها")); },
  all: () => [...document.querySelectorAll("#readingVerses>.mushaf-spread:not(.mt-wait) .cv")],
  flip(k, v) { const l = this.all().filter(e => e.dataset.k === k), open = v === undefined ? !(l[0] && l[0].classList.contains("open")) : v; l.forEach(e => e.classList.toggle("open", open));
    const [s, a] = k.split(":"); document.querySelectorAll('#readingVerses .ayahPolygon[surah="' + s + '"][ayah="' + a + '"]').forEach(p => this.say(p, open)); },
  keys() { return [...new Set(this.all().map(e => e.dataset.k))]; },
  off() { document.querySelectorAll("#readingVerses .mx-cover,#readingVerses .mx-nums").forEach(e => e.remove()); pageArt.forEach(j => j.node && j.node.querySelectorAll("[data-al]").forEach(p => { p.setAttribute("aria-label", p.getAttribute("data-al")); p.removeAttribute("data-al"); })); }
};
/* Dec 30 (row 124): pages already read, or saved on purpose, open from the device (mushaf-pages.js), with or without internet */
const pagesLib = () => pagesLib.job || (pagesLib.job = new Promise(done => { if (window.sakinaPages) return done(sakinaPages); const s = document.createElement("script"); s.src = "/mushaf-pages.js?v=bebcb920"; s.async = true;
  s.onload = () => done(window.sakinaPages ? sakinaPages.use("v1.1.1/hafs-kfqc") : null); s.onerror = () => { pagesLib.job = null; done(null); }; document.head.appendChild(s); }));
const pageNet = async number => { const r = await fetch(sourceBase + String(number).padStart(3, "0") + ".svg"); if (!r.ok) throw Error("page unavailable"); return r.text(); };
const pageKept = (number, wait) => Promise.race([pagesLib().then(P => P && P.get(number).then(t => { if (t) P.touch(number); return t; })), new Promise(done => setTimeout(done, wait))]).catch(() => null);
function artOf(number) {
  let job = pageArt.get(number);
  if (job) { pageArt.delete(number); pageArt.set(number, job); return job; }
  /* from the device first; the net starts a moment later if the device has not answered (twice if it fails); and with no net,
     the device again without hurry */
  const kept = pageKept(number, 400), net = () => pageNet(number).catch(e => navigator.onLine === false ? Promise.reject(e) : new Promise(done => setTimeout(done, 500)).then(() => pageNet(number)))
    .then(text => { const art = validatePage(text); pagesLib().then(P => P && P.keep(number, text)); return art; });
  job = new Promise((ok, no) => { let sent = false; const go = () => { if (!sent) { sent = true; net().then(ok, err => pageKept(number, 4000).then(t => { if (!t) throw err; ok(validatePage(t)); }).catch(no)); } };
    kept.then(t => { if (t) ok(validatePage(t)); else go(); }).catch(go); setTimeout(() => kept.done || go(), 120); kept.then(t => { kept.done = !!t; }); }).then(art => (job.node = art));
  pageArt.set(number, job); job.catch(() => { if (pageArt.get(number) === job) pageArt.delete(number); });
  while (pageArt.size > 7) pageArt.delete(pageArt.keys().next().value);
  return job;
}
async function mountMushafPage(host, number, list) {
  try {
    const job = artOf(number), svg = job.node || await job;
    if (list.dead) return;
    svg.querySelectorAll(".ayahPolygon").forEach(p => { p.setAttribute("fill-opacity", "0"); p.classList.remove("is-stop", "is-hifz", "is-rev", "is-recited", "rib-here", "is-place"); });
    host.classList.remove("is-wait"); host.replaceChildren(svg); if (Recall.on) Recall.cover(host, svg);
    requestAnimationFrame(() => { try { window.__fitRead && window.__fitRead(); } catch (_) {} });
  } catch(e) { if (list.dead) return; host.classList.remove("is-wait"); const off = navigator.onLine === false;
    host.innerHTML = '<p>' + (off ? "الصفحة دي مش محفوظة على جهازك. افتحها مرة والنت شغال، أو احفظ الجزء من «المزيد»." : "تعذّر تحميل الصفحة. تحقق من الاتصال.") + '</p><button class="chip mushaf-retry" data-page-retry>إعادة المحاولة</button>';
    const P = await pagesLib(), st = P && await P.status().catch(() => null), near = st && [...st.pages].sort((a, b) => Math.abs(a - number) - Math.abs(b - number))[0];
    if (off && near && !list.dead && host.querySelector("[data-page-retry]")) host.insertAdjacentHTML("beforeend", ' <button class="chip" data-page-near="' + near + '">افتح أقرب صفحة محفوظة: ' + ard(near) + "</button>"); }
}
const onPage = m => !!(m && m.s && m.a && document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait) .ayahPolygon[surah="' + m.s + '"][ayah="' + m.a + '"]'));
const bestOnPage = first => { const l = store.get("ayahMarks", []), r = Array.isArray(l) ? l.find(x => x && x.k === "stop") : null, lr = store.get("lastRead", null);
  const m = onPage(lr) && lr.x ? lr : onPage(r) ? r : onPage(lr) ? lr : first; return { s: +m.s, a: +m.a }; };
/* where the reading is. A page counts after a few seconds on it (Dec 25, his question «ايه كمل الملك ٢ دي»: a glance is not
   reading), sooner when it was reached by turning from the page just read, and at once when the site is closed in the middle
   of such reading. An ayah tapped, heard or marked on the page is a better place than the page's first one, so it is kept
   (the ribbon at Al-Kahf 25 used to be answered with «من الآية ٢١», the first of its page). */
let readAt = null;
function savePlace() {
  const r = readAt; if (!r || r.number !== currentPage || $("#qReading").hidden || Recall.on) return;
  const lr = store.get("lastRead", null), m = bestOnPage(r);
  store.set("lastRead", { s: m.s, a: m.a, p: r.number, t: Date.now(), x: onPage(lr) && lr.x && lr.s === m.s && lr.a === m.a ? 1 : undefined });
  try { document.dispatchEvent(new CustomEvent("sakina:placesaved", { detail: { page: r.number, last: Math.min(604, r.number + (wideReader.matches ? 1 : 0)) } })); } catch (e) {}
}
function pageRead(number, svg) {
  clearTimeout(window.__lrT); readAt = null;
  try {
    /* the surah picked in the list wins when it is on the page (page 293 opens Al-Kahf, not the end of Al-Isra) */
    const first = {}; svg.querySelectorAll(".ayahPolygon").forEach(pg => { const sv = +pg.getAttribute("surah"), av = +pg.getAttribute("ayah"); if (sv && av && !(first[sv] <= av)) first[sv] = av; });
    const keys = Object.keys(first).map(Number).sort((x, y) => x - y), pick = +readingSelect.value, s0 = first[pick] ? pick : keys[0]; if (!s0) return;
    const lr = store.get("lastRead", null), flow = !!(lr && lr.p && Math.abs(number - lr.p) >= 1 && Math.abs(number - lr.p) <= (wideReader.matches ? 2 : 1));
    readAt = { s: s0, a: first[s0], number, t: Date.now(), flow }; window.__lrT = setTimeout(savePlace, flow ? 4000 : 12000);
  } catch (_) {}
}
document.addEventListener("visibilitychange", () => { if (document.hidden && readAt && readAt.flow && Date.now() - readAt.t > 1500) savePlace(); });
const SURAH_START_PAGE = [1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
function buildSpread(first) {
  const pages = wideReader.matches && first < 604 ? [first, first + 1] : [first];
  const list = document.createElement("div"); list.className = "mushaf-spread"; list.dataset.page = first; list.dataset.n = pages.length;
  list.ready = Promise.all(pages.map(number => {
    const page = document.createElement("div"); page.className = "mushaf-sheet";
    const body = document.createElement("div"); body.className = "mushaf-art-host is-wait"; body.innerHTML = '<span class="mh-load">جارٍ تحميل الصفحة…</span>';
    const label = document.createElement("span"); label.className = "mushaf-number"; label.textContent = ard(number);
    page.append(body, label); list.append(page); return mountMushafPage(body, number, list);
  }));
  return list;
}
/* the turn: the page in hand moves over the one beneath, leaning a little on its spine side, and the page beneath comes
   forward out of its shade. x is how far it has gone; the finger moves it, and the rest of the way it moves by itself. */
const Turn = {
  raf: 0, end: null,
  pose(top, under, x, W) {
    const p = Math.max(0, Math.min(1, x / W)), lean = Math.sin(Math.PI * p) * 13;
    top.style.setProperty("--curl", Math.sin(Math.PI * p).toFixed(3)); top.style.transform = "perspective(1500px) translate3d(" + x.toFixed(1) + "px,0,0) rotateY(" + (-lean).toFixed(2) + "deg)";
    under.style.transform = "translate3d(" + (-.22 * W * (1 - p)).toFixed(1) + "px,0,0)";
    let d = under.querySelector(":scope>.mt-dim"); if (!d) { d = document.createElement("i"); d.className = "mt-dim"; d.setAttribute("aria-hidden", "true"); under.append(d); }
    d.style.opacity = ((1 - p) * .34).toFixed(3);
  },
  roles(top, under) { top.classList.add("mt-top"); top.classList.remove("mt-under"); under.classList.add("mt-under"); under.classList.remove("mt-top"); pageHost.classList.add("mt"); },
  clean(keep) {
    cancelAnimationFrame(this.raf); this.raf = 0; this.end = null; pageHost.classList.remove("mt");
    [...pageHost.children].forEach(el => { if (el === keep) return; el.dead = true; el.remove(); });
    if (keep) { keep.classList.remove("mt-top", "mt-under", "mt-wait", "mt-fade"); keep.style.transform = ""; keep.style.removeProperty("--curl"); const d = keep.querySelector(":scope>.mt-dim"); if (d) d.remove(); }
  },
  /* finish at once whatever is moving, before anything new starts */
  settle() { if (this.end) { const f = this.end; this.end = null; f(); } },
  run(top, under, x0, x1, W, keep, done) {
    const t0 = performance.now(), ms = Math.max(180, 460 * Math.abs(x1 - x0) / W), fin = () => { this.clean(keep); done && done(); };
    this.end = fin; const tick = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); this.pose(top, under, x0 + (x1 - x0) * e, W); if (k < 1) this.raf = requestAnimationFrame(tick); else if (this.end === fin) { this.end = null; fin(); } };
    this.raf = requestAnimationFrame(tick);
  }
};
function renderMushaf(opt) {
  opt = opt || {};
  ++tafsirRequest; Turn.settle();
  /* on a wide screen the two pages face each other as they are bound: the odd one on the right, the even one on the left */
  if (wideReader.matches && currentPage % 2 === 0) currentPage--;
  /* The surah select must name the surah on the shown page: resuming at
     page 293 (Al-Kahf) used to leave the select on Al-Fatiha, and paging
     forward never updated it. */
  if (readingSelect.options.length) {
    let s = 1; SURAH_START_PAGE.forEach((p, i) => { if (currentPage >= p) s = i + 1; });
    const at = SURAH_START_PAGE[+readingSelect.value - 1]; if (at === currentPage || (wideReader.matches && at === currentPage + 1)) s = +readingSelect.value; /* the surah he picked, when it starts here */
    if (+readingSelect.value !== s) { readingSelect.value = String(s); store.set("readingSurah", s); }
  }
  const request = ++readingRequest, two = wideReader.matches && currentPage < 604;
  const old = [...pageHost.children].filter(el => el.classList.contains("mushaf-spread") && el !== opt.peek && !el.classList.contains("mt-wait"))[0] || null;
  const from = old ? +old.dataset.page : 0, diff = currentPage - from, last = two ? currentPage + 1 : currentPage;
  $("#tafsirPanel").classList.remove("tafsir-open"); $("#tafsirText").textContent = "اختر آية لعرض تفسيرها.";
  $("#pageNavigation").hidden = false;
  $("#pageLabel").textContent = two ? "الصفحتان " + ard(currentPage) + " و" + ard(last) : "صفحة " + ard(currentPage);
  $("#pagePrev").disabled = currentPage <= 1;
  $("#pageNext").disabled = last >= 604;
  if (!Recall.on) store.set("mushafPage", currentPage);
  /* row 99 (Dec 28): the ribbon and the recited ayah are drawn once the page itself is in place */
  const mark = list => { if (list.marked || !list.querySelector("svg.mushaf-art")) return; list.marked = 1; try { document.dispatchEvent(new CustomEvent("sakina:mushafready", { detail: { page: currentPage } })); } catch (e) {} };
  const arrived = list => { if (request !== readingRequest || list.dead) return; const svg = list.querySelector("svg.mushaf-art"); if (!svg) return;
    mark(list);
    pageRead(currentPage, svg);
    const c = navigator.connection; if (c && c.saveData) return;
    setTimeout(() => { if (request === readingRequest) [last + 1, currentPage - 1].forEach(n => { if (n >= 1 && n <= 604) artOf(n).catch(() => {}); }); }, 700); };
  const tell = () => { try { document.dispatchEvent(new CustomEvent("sakina:mushafpage", { detail: { page: currentPage } })); } catch (e) {} };
  if (old && !diff && !opt.peek && +old.dataset.n === (two ? 2 : 1) && !old.querySelector("[data-page-retry]")) { Turn.clean(old); tell(); old.marked = 0; old.ready.then(() => arrived(old)); return; }
  const list = opt.peek || buildSpread(currentPage), done = () => list.ready.then(() => arrived(list));
  if (!old || !old.querySelector("svg.mushaf-art")) { if (!opt.peek) list.classList.add("page-arrive"); Turn.clean(null); pageHost.replaceChildren(list); tell(); done(); return; }
  if (reducedMotion()) { const put = () => { if (request !== readingRequest || list.dead) return; Turn.clean(null); const y = pageHost.getBoundingClientRect().top; if (y < 60 && !document.documentElement.classList.contains("read-focus")) scrollBy(0, y - 76); pageHost.replaceChildren(list); tell(); done(); }; Promise.race([list.ready, new Promise(r => setTimeout(r, 900))]).then(put); return; }
  if (!document.documentElement.classList.contains("read-focus")) { const y = pageHost.getBoundingClientRect().top; if (y < 60) scrollBy({ top: y - 76, behavior: "smooth" }); } /* the new page starts from its top, not from where the button is */
  const near = Math.abs(diff) <= (two ? 2 : 1), W = pageHost.clientWidth || 1;
  const start = () => { if (request !== readingRequest || list.dead) return; list.classList.remove("mt-wait"); mark(list);
    if (!near) { pageHost.classList.add("mt"); list.classList.add("mt-fade"); const fin = () => { Turn.clean(list); done(); }; Turn.end = fin; setTimeout(() => { if (Turn.end === fin) { Turn.end = null; fin(); } }, 280); return; }
    const on = diff > 0 ? [old, list] : [list, old]; Turn.roles(on[0], on[1]);
    if (diff > 0) Turn.run(old, list, opt.x || 0, W * 1.04, W, list, done); else Turn.run(list, old, W + (opt.x || 0), 0, W, list, done); };
  [...pageHost.children].forEach(el => { if (el !== old && el !== list) { el.dead = true; el.remove(); } });
  if (!opt.peek) { list.classList.add("mt-wait"); pageHost.classList.add("mt"); pageHost.append(list); }
  tell();
  if (opt.peek) start(); else Promise.race([list.ready, new Promise(r => setTimeout(r, 700))]).then(start);
}
/* Tafsir books: the Muyassar (Al Quran Cloud, cached per surah) plus five
   classical books from the Quran.com API, fetched per ayah. The choice is
   kept (sakina:tafsirBook). Quran.com text carries a few <span> marks for
   quoted ayahs; it is parsed as inert HTML and only its text is shown. */
const TAFSIR_BOOKS = [
  { id: "muyassar", name: "الميسر", title: "التفسير الميسّر", src: "مجمع الملك فهد عبر Al Quran Cloud" },
  { id: "saadi", name: "السعدي", title: "تفسير السعدي", qc: 91 },
  { id: "ibnkathir", name: "ابن كثير", title: "تفسير ابن كثير", qc: 14 },
  { id: "tabari", name: "الطبري", title: "تفسير الطبري", qc: 15 },
  { id: "qurtubi", name: "القرطبي", title: "تفسير القرطبي", qc: 90 },
  { id: "baghawi", name: "البغوي", title: "تفسير البغوي", qc: 94 }
];
let tafsirBook = TAFSIR_BOOKS.some(b => b.id === store.get("tafsirBook", "muyassar")) ? store.get("tafsirBook", "muyassar") : "muyassar";
let tafsirAt = null;
const tafsirMem = new Map();
let tafsirBooksOpen = false;
function tafsirBooksBar() {
  const panel = $("#tafsirPanel"); let bar = panel.querySelector(".tafsir-books");
  if (!bar) {
    bar = document.createElement("div"); bar.className = "tafsir-books"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "اختيار التفسير");
    /* Dec 27 (Jimmy: tafsir options are overkill): only al-Muyassar and
       al-Saadi sit in the open; the four classical books wait behind one
       «المزيد» so the sheet stays about the ayah, not the catalogue. */
    bar.innerHTML = TAFSIR_BOOKS.map(b => `<button type="button" class="chip" data-book="${b.id}"${["muyassar", "saadi"].includes(b.id) ? "" : " data-book-more"}>${b.name}</button>`).join("")
      + `<button type="button" class="chip tafsir-more" data-tafsir-more aria-expanded="false">المزيد</button>`;
    panel.querySelector("h3").after(bar);
    bar.addEventListener("click", e => {
      if (e.target.closest("[data-tafsir-more]")) { tafsirBooksOpen = !tafsirBooksOpen; tafsirBooksBar(); return; }
      const b = e.target.closest("[data-book]"); if (!b || b.dataset.book === tafsirBook) return;
      tafsirBook = b.dataset.book; store.set("tafsirBook", tafsirBook); track("tafsir_book", { book: tafsirBook });
      if (tafsirAt) loadTafsirText(tafsirAt.surah, tafsirAt.ayah);
    });
  }
  bar.querySelectorAll("[data-book]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.book === tafsirBook));
    /* A remembered classical choice stays visible even while collapsed. */
    b.hidden = b.hasAttribute("data-book-more") && !tafsirBooksOpen && b.dataset.book !== tafsirBook;
  });
  const more = bar.querySelector("[data-tafsir-more]");
  if (more) { more.setAttribute("aria-expanded", String(tafsirBooksOpen)); more.textContent = tafsirBooksOpen ? "أقل" : "المزيد"; }
  const book = TAFSIR_BOOKS.find(b => b.id === tafsirBook);
  panel.querySelector("h3").textContent = book.title;
  const src = panel.querySelector("small");
  if (src) { src.hidden = false; src.textContent = "المصدر: " + (book.src || "Quran.com"); }
}
async function loadTafsirText(surah, ayah) {
  const request = ++tafsirRequest, out = $("#tafsirText"), book = TAFSIR_BOOKS.find(b => b.id === tafsirBook);
  tafsirBooksBar();
  out.textContent = "جارٍ تحميل " + book.title + "…";
  const head = "سورة " + ard(surah) + " · الآية " + ard(ayah) + " · ";
  try {
    let text = "";
    if (!book.qc) {
      const data = await getJSON("https://api.alquran.cloud/v1/surah/" + surah + "/ar.muyassar", "c:tafsir:" + surah, 720);
      const a = data.data.ayahs.find(x => x.numberInSurah === ayah); text = a ? a.text : "";
    } else {
      /* Long books (Ibn Kathir, Tabari) stay in memory only, so they never fill localStorage. */
      const key = book.qc + ":" + surah + ":" + ayah;
      let d = tafsirMem.get(key);
      if (!d) { const r = await fetch("https://api.quran.com/api/v4/tafsirs/" + book.qc + "/by_ayah/" + surah + ":" + ayah); if (!r.ok) throw Error("tafsir"); d = await r.json(); tafsirMem.set(key, d); if (tafsirMem.size > 40) tafsirMem.delete(tafsirMem.keys().next().value); }
      const doc = new DOMParser().parseFromString("<div>" + String(d && d.tafsir && d.tafsir.text || "") + "</div>", "text/html");
      text = (doc.body.textContent || "").replace(/\s+\n/g, "\n").trim();
    }
    if (request !== tafsirRequest) return;
    out.textContent = text ? (document.querySelector("#tafsirPanel .tp-ref") ? "" : head) + text : "هذا التفسير ليس فيه كلام عن هذه الآية بمفردها، جرّب الآية اللي قبلها أو تفسيرًا آخر.";
  } catch (_) { if (request === tafsirRequest) out.textContent = "تعذّر تحميل التفسير. تحقق من الاتصال وجرّب مرة أخرى."; }
}
async function showTafsir(surah, ayah, shape) {
  if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286)) return;
  track("tafsir_open", { surah: surah, ayah: ayah, book: tafsirBook });
  try { document.dispatchEvent(new CustomEvent("sakina:ayahselect", { detail: { surah, ayah } })); } catch (e) {}
  try { window.sakinaMarkDay && window.sakinaMarkDay(); } catch (e) {}
  $$(".ayahPolygon").forEach(p => p.setAttribute("fill-opacity", "0"));
  shape.setAttribute("fill", "#7d9768"); shape.setAttribute("fill-opacity", ".3");
  $("#tafsirPanel").classList.remove("tafsir-open");
  /* Dec 26 (his note: why are the buttons under the tafsir, and why isn't tafsir a simple button): a tap shows the
     ayah's small action bar; the tafsir opens from its own button. */
  if (window.__ayahBar) window.__ayahBar(surah, ayah, shape); else openTafsirSheet(surah, ayah, "tafsir");
}
/* The tafsir sheet: the ayah, its tafsir (book choice kept), the source line and close; or the ayah word by word. */
function openTafsirSheet(surah, ayah, mode) {
  const panel = $("#tafsirPanel");
  panel.dataset.mode = mode || "tafsir";
  let head = panel.querySelector(".tp-ref");
  if (!head) { head = document.createElement("p"); head.className = "tp-ref"; panel.querySelector("h3").before(head); }
  head.textContent = "سورة " + (SUWAR[surah] || surah) + " · الآية " + ard(ayah);
  panel.querySelectorAll(".wbw,.wmean,.tp-words-anchor").forEach(x => x.parentNode.removeChild(x));
  panel.classList.add("tafsir-open");
  tafsirBooksOpen = false;
  tafsirAt = { surah, ayah };
  if (mode === "words") { const t = window.sakinaTools; if (t && t.wordsInto) t.wordsInto(panel, surah, ayah, () => openTafsirSheet(surah, ayah, "tafsir")); panel.classList.toggle("has-mean", !!(t && t.meaningsOn)); }
  else loadTafsirText(surah, ayah);
  setTimeout(() => { const c = $("#tafsirClose"); if (c) c.focus({ preventScroll: true }); }, 60);
}
$("#pagePrev").onclick = () => { currentPage = Math.max(1, currentPage - (wideReader.matches ? 2 : 1)); renderMushaf(); };
$("#pageNext").onclick = () => { currentPage = Math.min(604, currentPage + (wideReader.matches ? 2 : 1)); renderMushaf(); };
/* Dec 26 (his screenshot, page 77 cut at both sides): the page always fits the screen width, so every line stays
   whole; in full screen the page's own blank margin is trimmed a little (its drawn content box, never less). */
(() => {
  const fit = () => {
    /* Dec 27 (Mo, page 2 cropped at ayah 5, empty below): getBBox() on
       these pages returns a partial box, so trimming viewBox to it cut
       the page in half. Never trim; always restore the original. */
    document.querySelectorAll("#qReading .mushaf-art").forEach(svg => {
      if (svg.dataset.vb0 === undefined) svg.dataset.vb0 = svg.getAttribute("viewBox") || "";
      if (svg.dataset.vb0) svg.setAttribute("viewBox", svg.dataset.vb0);
    });
  };
  window.__fitRead = fit;
})();
/* «قراءة وتفسير» normal view (Dec 26, his notes): the mushaf page comes up near the top. «مقاطع مختارة» is audio, so
   it lives with «استماع للقرّاء»; while reading, the search and the khatma card sit under the page instead of above
   it; the surah row is one compact line with equal previous/next and a clear full-screen button. Nothing removed. */
(() => {
  const v = $("#v-quran"), qr = $("#qReading"), qa = $("#qAudio"); if (!v || !qr) return;
  const hc = $("#hubClips"), shelves = $("#recShelves2");
  if (hc && shelves && shelves.parentNode) shelves.parentNode.insertBefore(hc, shelves.nextSibling);
  [["#readingPrev", "›", "السورة السابقة"], ["#readingNext", "‹", "السورة التالية"]].forEach(([id, g, t]) => { const b = $(id); if (b) { b.setAttribute("aria-label", t); b.innerHTML = '<span aria-hidden="true">' + g + '</span><span class="rc-t">' + t.replace("السورة ", "") + "</span>"; } });
  const marks = new Map();
  const place = () => {
    if (qr.parentNode !== v) return;   /* Dec 27: the reader moves to <body> while reading */
    const reading = !qr.hidden;
    v.classList.toggle("q-reading", reading);
    ["#offlineCard", "#khatmaCard", "#ayahSearch"].forEach(sel => {
      const el = $(sel); if (!el) return;
      if (!marks.has(sel)) { const m = document.createComment(sel); el.parentNode.insertBefore(m, el); marks.set(sel, m); }
      if (reading) { if (el.compareDocumentPosition(qr) & Node.DOCUMENT_POSITION_FOLLOWING) qr.parentNode.insertBefore(el, qr.nextSibling); }
      else { const m = marks.get(sel); if (m && m.parentNode && el.previousSibling !== m) m.parentNode.insertBefore(el, m.nextSibling); }
    });
  };
  new MutationObserver(place).observe(qr, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => { if (!qr.hidden) place(); }).observe(v, { childList: true });
  place();
})();
/* Mushaf full screen (Dec 26, his ask «المصحف خليه احترافي … فول أسكرين كامل والاوبشنز جواه»): the page fills the
   screen with nothing around it; one tap on an empty part shows or hides the controls. Top: way out, surah, juz and
   page. Bottom: a page slider and five tools (index, ribbon, listen, look, more). Swipe turns the page (right = next,
   as in a printed mushaf). The page always fits the width, so no line is ever cut (see the Dec 26 fix). Tapping an
   ayah opens a small action bar (tafsir, listen, repeat, ribbon, word by word, image); tafsir opens only from its
   own button. Built from what the site already has: page data from mushaf-data.js (Tanzil), playback and the
   memorise repeat and share image from sakina-tools.js, the ribbon store shared with the surah pages. */
(() => {
  const root = document.documentElement, btn = $("#readFocus"), top = $("#mxTop"), bot = $("#mxBot"), sheet = $("#mxSheet"), body = $("#mxSheetBody");
  const bar = $("#ayahBar"), range = $("#mxRange"), out = $("#mxRangeOut"), fsBtn = $("#mxFs");
  /* Dec 27 (جيمي, reader still cut at ~517px on iPhone): while reading, the
     reader hangs directly off <body>, so no clipping ancestor can bound it. */
  const qrEl = $("#qReading"), qrHome = qrEl.parentNode, qrNext = qrEl.nextSibling;
  if (!btn || !top || !bot) return;
  /* Dec 27 (Mo, index sheet ended mid-screen with empty below on iPhone):
     Safari traps position:fixed inside animated/transformed ancestors, and
     these bars live inside #qReading inside the .view section. Portal them
     to <body> so bottom:0 always means the real screen bottom. */
  [top, bot, sheet, bar].forEach(el => { if (el && el.parentNode !== document.body) document.body.appendChild(el); });
  let on = false, ui = false, uiT = 0, M = null, sel = null;
  const tools = () => window.sakinaTools || {};
  /* Row 127: this reader draws the 1441H page art, so ayah-to-page lookups use that edition's boundaries
     (mushaf-1441.js). mushaf-data.js (1405H) still gives the surah names and stays as it is for /mushaf/. */
  const load = (src, ok) => new Promise(res => { if (ok()) return res(true); const s = document.createElement("script"); s.src = src; s.async = true; s.onload = () => res(ok()); s.onerror = () => res(false); document.head.appendChild(s); });
  const data = () => M ? Promise.resolve(M) : Promise.all([load("/mushaf-data.js", () => !!window.SAKINA_MUSHAF), load("/mushaf-1441.js?v=8567fd3d", () => !!window.SAKINA_PAGES_1441)]).then(() => {
    const D = window.SAKINA_MUSHAF, P = window.SAKINA_PAGES_1441; if (!D || !P) return null; return M = M || { names: D.names, pages: P };
  });
  const pageOf = (su, ay) => { if (!M) return 0; for (let i = 0; i < M.pages.length; i++) { const p = M.pages[i]; if ((su > p[0] || (su === p[0] && ay >= p[1])) && (su < p[2] || (su === p[2] && ay <= p[3]))) return i + 1; } return 0; };
  const surahName = n => (M && M.names[n - 1]) || (SUWAR && SUWAR[n]) || "";
  /* Dec 30 (row 124, his «ضيف الستة كلهم»): three ribbons, each with its name. The one people already have is «ورد», under its
     old key, so nothing has to be moved; it alone answers «كمّل» and home's card. The other two never move the reading place. */
  const RIBS = [{ k: "stop", id: "ribbon", n: "ورد", c: "is-stop", f: "#2f6b4f" }, { k: "stop-hifz", id: "hifz", n: "حفظ", c: "is-hifz", f: "#3a6a8c" }, { k: "stop-rev", id: "rev", n: "مراجعة", c: "is-rev", f: "#a3502f" }];
  const isRib = x => !!x && RIBS.some(r => r.k === x.k), allMarks = () => { const l = store.get("ayahMarks", []); return Array.isArray(l) ? l.filter(Boolean) : []; };
  const ribMark = k => allMarks().find(x => x.k === k && x.s && x.a) || null, stopMark = () => ribMark("stop");
  const ribIcon = (r, z) => '<svg viewBox="0 0 24 24" width="' + z + '" height="' + z + '" aria-hidden="true"><path d="M8 2.5h8v19' + (r.id === "hifz" ? "l-4-0-4 0z" : r.id === "rev" ? "-3.600l-4 3.600-4-3.600z" : "l-4-3.600-4 3.600z") + '" fill="' + r.f + '"/></svg>';
  /* ribbons stay in front of the plain bookmarks, so a long list of bookmarks can never push one out */
  const setRib = (k, m) => { const l = allMarks().filter(x => x.k !== k); if (m) l.push(m); store.set("ayahMarks", l.filter(isRib).concat(l.filter(x => !isRib(x)))); };
  const go = p => { p = Math.max(1, Math.min(604, p | 0)); if (p === currentPage) return; currentPage = p; renderMushaf(); };
  /* the ruler of the thirty juz (row 161): the mark under the knob is a juz, the small sign over it names the place */
  function ruler(p) {
    if (!range || !out) return; const row = M && M.pages[p - 1], slide = range.parentNode; slide.style.setProperty("--at", ((p - 1) / 603).toFixed(4));
    out.textContent = row ? "الجزء " + ard(row[4]) + " · " + surahName(row[0]) + " · " + ard(p) : ard(p);
    range.setAttribute("aria-valuetext", (row ? "الجزء " + ard(row[4]) + "، سورة " + surahName(row[0]) + "، " : "") + "صفحة " + ard(p));
  }
  /* titles */
  function paint() {
    const p = currentPage, row = M && M.pages[p - 1];
    const opt = readingSelect.options[readingSelect.selectedIndex];
    $("#mxSurah").textContent = "سورة " + (row ? surahName(row[0]) : (opt ? opt.textContent.replace(/^[^·]*·\s*/, "") : ""));
    $("#mxMeta").textContent = (row ? "الجزء " + ard(row[4]) + " · الحزب " + ard(row[5]) + " · " : "") + "صفحة " + ard(p);
    wirdLine();
    if (range && !range.matches(":active")) range.value = String(p);
    ruler(p);
    markRibbon();
  }
  document.addEventListener("sakina:mushafpage", () => { if (on) paint(); else markRibbon(); });
  /* the ribbon shows on the page that holds it */
  function markRibbon(how, k) {
    $$("#qReading .mushaf-sheet").forEach(sh => { sh.classList.remove("has-ribbon"); $$(".rib2", sh).forEach(e => e.remove()); });
    RIBS.forEach(r => { const m = ribMark(r.k); $$("#qReading .ayahPolygon." + r.c).forEach(pg => pg.classList.remove(r.c)); if (!m) return;
      const all = $$('#qReading .ayahPolygon[surah="' + m.s + '"][ayah="' + m.a + '"]'), pg = all[0], sh = pg && pg.closest(".mushaf-sheet"); if (!pg) return;
      all.forEach(e => e.classList.add(r.c));
      if (sh) { if (r.k === "stop") sh.classList.add("has-ribbon"); else { const i = document.createElement("i"); i.className = "rib2 rib-" + r.id; i.setAttribute("aria-hidden", "true"); sh.append(i); } }
      /* row 99: the ribbon falls into place when it is put down, and the ayah glows when you come back to it
         (no movement with reduced motion: the CSS keeps both still) */
      if (how && r.k === (k || "stop")) { void pg.getBoundingClientRect(); all.forEach(e => e.classList.add("rib-here")); if (how === "drop" && sh) sh.classList.add("rib-drop", "drop-" + r.id);
        clearTimeout(markRibbon.t); markRibbon.t = setTimeout(() => { all.forEach(e => e.classList.remove("rib-here")); if (sh) sh.classList.remove("rib-drop", "drop-ribbon", "drop-hifz", "drop-rev"); }, 2200); } });
  }
  document.addEventListener("sakina:mushafready", () => markRibbon());
  /* controls: shown on entering, then step back; one tap on an empty part toggles them */
  function showUI(v) {
    /* Mo: bottom options stay visible — no auto-hide. Dec 30 (row 121, his iPhone): they still stay on entering and
       never hide by themselves, but a tap on an empty part of the page now puts them away so the page grows to the
       whole screen, and the next tap brings them back. */
    ui = v !== false; root.classList.toggle("mx-ui", ui); clearTimeout(uiT);
  }
  /* a tap on the very edge of the page turns it: left is next, right is the one before */
  pageHost.addEventListener("click", e => { if (!on || !bar.hidden || !e.detail || e.target.closest("button,a")) return; const w = innerWidth, x = e.clientX, k = Math.min(26, w * .06); if (x > k && x < w - k) return;
    e.stopPropagation(); e.preventDefault(); manualAt = Date.now(); const b = $(x <= k ? "#pageNext" : "#pagePrev"); if (b && !b.disabled) b.click(); }, true);
  $("#qReading").addEventListener("click", e => {
    if (!on || e.target.closest(".ayahPolygon, #mxTop, #mxBot, #mxSheet, #ayahBar, .tafsir-panel, button, a, input, select")) return;
    if (!bar.hidden) { closeBar(); return; }
    showUI(!ui);
  });
  /* enter / leave */
  const canFs = !!(root.requestFullscreen && document.fullscreenEnabled);
  if (fsBtn) fsBtn.hidden = !canFs;
  const set = v => {
    if (v) { if (qrEl.parentNode !== document.body) document.body.appendChild(qrEl);
      /* the bars/sheet were portalled to <body> earlier today; the flex column
         above only lays them out as children of the reader, so bring them in */
      [top, bot, sheet, bar].forEach(el => { if (el && el.parentNode !== qrEl) qrEl.appendChild(el); });
      if (!store.get("mxTapTip", false)) { store.set("mxTapTip", true); setTimeout(() => toast("المس نص الصفحة يخفي الأدوات وتكبر الصفحة، ولمسة تانية ترجّعها"), 1400); } }
    else { [top, bot, sheet, bar].forEach(el => { if (el && el.parentNode === qrEl) document.body.appendChild(el); });
      if (qrHome && qrEl.parentNode === document.body) qrHome.insertBefore(qrEl, qrNext); }
    on = v; root.classList.toggle("read-focus", v); top.hidden = bot.hidden = !v; closeSheet(); closeBar();
    root.classList.toggle("tahajjud", v && !!store.get("tahajjud", false));
    btn.setAttribute("aria-pressed", String(v));
    if (v) {
      $("#qReading").scrollIntoView({ block: "start" }); data().then(paint); paint(); showUI(true); track("reading_mode", { on: 1 });
      if (canFs && !document.fullscreenElement && matchMedia("(pointer:coarse)").matches) root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    } else { setAuto(false); setRecall(false); showUI(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    try { window.__fitRead && window.__fitRead(); } catch (_) {}
  };
  btn.onclick = () => set(!on);
  $("#readExit").onclick = () => { set(false); btn.focus({ preventScroll: true }); };
  if (fsBtn) fsBtn.onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else root.requestFullscreen({ navigationUI: "hide" }).catch(() => {}); };
  document.addEventListener("keydown", e => {
    if (!on) return;
    if (e.key === "Escape") { if (!sheet.hidden) closeSheet(); else if (Recall.on) setRecall(false); else if (A.on && !A.held) setAuto(false); else if (!bar.hidden) closeBar(); else if (A.on) setAuto(false); else set(false); }
    else if (e.key === "ArrowLeft" && !e.target.closest("input")) { manualAt = Date.now(); const b = $("#pageNext"); if (!b.disabled) b.click(); }
    else if (e.key === "ArrowRight" && !e.target.closest("input")) { manualAt = Date.now(); const b = $("#pagePrev"); if (!b.disabled) b.click(); }
  });
  addEventListener("hashchange", () => { if (on && location.hash !== "#quran") set(false); });
  $("#qListen").addEventListener("click", () => { if (on) set(false); });
  /* the finger turns the page: right = next (as a printed mushaf turns). The page follows the finger; a short quick move or
     a quarter of the way finishes the turn, anything less lays the page back. Up and down stays the page's own scroll. */
  { let t = null; const step = () => (wideReader.matches ? 2 : 1), cur = () => pageHost.querySelector(":scope>.mushaf-spread");
    const drop = () => { if (t && t.peek) { t.peek.dead = true; t.peek.remove(); t.peek = null; } };
    pageHost.addEventListener("touchstart", e => { if (e.touches.length > 1) { if (t && t.lock === 1) Turn.clean(t.old); t = null; return; } Turn.settle(); const o = cur(); t = o ? { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: 0, dx: 0, v: 0, lx: e.touches[0].clientX, lt: e.timeStamp, old: o, W: pageHost.clientWidth || 1, dir: 0, peek: null } : null; }, { passive: true });
    pageHost.addEventListener("touchmove", e => { if (!t || e.touches.length > 1) return; const f = e.touches[0], x = f.clientX - t.x, y = f.clientY - t.y;
      if (!t.lock) { if (Math.hypot(x, y) < 10) return; t.lock = Math.abs(x) > Math.abs(y) * 1.3 ? 1 : 2; if (t.lock === 1) closeBar(); }
      if (t.lock !== 1) return;
      if (e.timeStamp > t.lt) { t.v = .6 * t.v + .4 * (f.clientX - t.lx) / (e.timeStamp - t.lt); t.lx = f.clientX; t.lt = e.timeStamp; }
      t.dx = x; if (reducedMotion()) return;
      const dir = x > 0 ? 1 : -1;
      if (dir !== t.dir) { drop(); t.dir = dir; const to = currentPage + dir * step(); if (to >= 1 && to <= 604) { t.peek = buildSpread(to); pageHost.append(t.peek); } dir > 0 || !t.peek ? Turn.roles(t.old, t.peek || t.old) : Turn.roles(t.peek, t.old); }
      if (!t.peek) { t.old.style.transform = "translate3d(" + (x * .2).toFixed(1) + "px,0,0)"; return; }
      if (dir > 0) Turn.pose(t.old, t.peek, x, t.W); else Turn.pose(t.peek, t.old, t.W + x, t.W); }, { passive: true });
    const up = e => { const s = t; t = null; if (!s || s.lock !== 1) return; const dir = s.dx > 0 ? 1 : -1, to = Math.max(1, Math.min(604, currentPage + dir * step()));
      const fast = Math.abs(s.v) > .3 && Math.sign(s.v) === dir && Math.abs(s.dx) > 24, go = e.type === "touchend" && to !== currentPage && (fast || Math.abs(s.dx) > s.W * .25);
      if (go) { manualAt = Date.now(); currentPage = to; renderMushaf({ peek: s.peek, x: s.dx }); return; }
      if (!s.peek) { s.old.style.transition = "transform .24s cubic-bezier(.2,.8,.2,1)"; s.old.style.transform = ""; setTimeout(() => { s.old.style.transition = ""; Turn.clean(s.old); }, 250); return; }
      if (dir > 0) Turn.run(s.old, s.peek, s.dx, 0, s.W, s.old); else Turn.run(s.peek, s.old, s.W + s.dx, s.W * 1.04, s.W, s.old); };
    pageHost.addEventListener("touchend", up, { passive: true }); pageHost.addEventListener("touchcancel", up, { passive: true }); }
  /* page slider (right to left, like the page order) */
  if (range) {
    let tip = 0, juz = 0; const slide = range.parentNode, sign = v => { clearTimeout(tip); if (v) slide.classList.add("on"); else tip = setTimeout(() => slide.classList.remove("on"), 500); };
    range.addEventListener("input", () => { const p = +range.value, j = M && M.pages[p - 1] ? M.pages[p - 1][4] : 0; ruler(p); sign(true); showUI(true); if (juz && j && j !== juz && navigator.vibrate && !reducedMotion()) { try { navigator.vibrate(4); } catch (e) {} } juz = j; });
    range.addEventListener("change", () => { sign(false); juz = 0; leave(); go(+range.value); });
    ["pointerup", "pointercancel", "blur"].forEach(n => range.addEventListener(n, () => sign(false)));
  }
  /* sheets */
  function openSheet(title, html, onClick, compact) {
    $("#mxSheetTitle").textContent = title; body.innerHTML = html; body.onclick = onClick || null;
    sheet.classList.toggle("mx-compact", !!compact); /* Dec 27 (جيمي): short sheets hug their content, no empty half */
    sheet.hidden = false; showUI(true); clearTimeout(uiT);
    requestAnimationFrame(() => sheet.classList.add("in"));
  }
  function closeSheet() { if (!sheet || sheet.hidden) return; sheet.classList.remove("in"); sheet.hidden = true; body.innerHTML = ""; if (on) showUI(true); }
  sheet.addEventListener("click", e => { if (e.target.closest("[data-mx-close]")) closeSheet(); });
  const tabs = (active) => '<div class="mx-tabs" role="tablist">' + [["s", "السور"], ["j", "الأجزاء"], ["h", "الأحزاب"], ["p", "صفحة"]].map(([k, t]) => '<button type="button" role="tab" data-tab="' + k + '" aria-selected="' + (k === active) + '">' + t + "</button>").join("") + "</div>";
  function indexSheet(tab) {
    data().then(() => {
      let list = "";
      if (tab === "j") {
        const starts = []; if (M) M.pages.forEach((r, i) => { if (!starts[r[4]]) starts[r[4]] = i + 1; });
        list = '<div class="mx-grid">' + starts.map((p, j) => p ? '<button type="button" data-go="' + p + '"><b>الجزء ' + ard(j) + '</b><small>صفحة ' + ard(p) + "</small></button>" : "").join("") + "</div>";
      } else if (tab === "h") {
        const starts = []; if (M) M.pages.forEach((r, i) => { if (!starts[r[5]]) starts[r[5]] = i + 1; });
        list = '<div class="mx-grid">' + starts.map((p, j) => p ? '<button type="button" data-go="' + p + '"><b>الحزب ' + ard(j) + '</b><small>صفحة ' + ard(p) + "</small></button>" : "").join("") + "</div>";
      } else if (tab === "p") {
        list = '<form class="mx-pageform" data-pageform><label for="mxPageIn">رقم الصفحة (١ إلى ٦٠٤)</label><input id="mxPageIn" type="number" inputmode="numeric" min="1" max="604" value="' + currentPage + '"><button type="submit" class="chip primary">اذهب</button></form>';
      } else {
        const now = M && M.pages[currentPage - 1];
        list = '<div class="mx-list">' + SURAH_START_PAGE.map((p, i) => '<button type="button" data-go="' + p + '"' + (now && now[0] === i + 1 ? ' aria-current="true"' : "") + '><span class="mx-n">' + ard(i + 1) + "</span><b>" + esc(surahName(i + 1) || "") + '</b><small>صفحة ' + ard(p) + "</small></button>").join("") + "</div>";
      }
      openSheet("الفهرس", tabs(tab) + list, e => {
        const t = e.target.closest("[data-tab]"); if (t) { indexSheet(t.dataset.tab); return; }
        const g = e.target.closest("[data-go]"); if (g) { leave(); go(+g.dataset.go); closeSheet(); }
      });
      const f = body.querySelector("[data-pageform]");
      if (f) f.addEventListener("submit", e => { e.preventDefault(); const v = +body.querySelector("#mxPageIn").value; if (v >= 1 && v <= 604) { leave(); go(v); closeSheet(); } });
      if (tab === "s") { const c = body.querySelector('[aria-current="true"]'); if (c) c.scrollIntoView({ block: "center" }); }
    });
  }
  /* Dec 29 (row 112, his note «الوصول للايه الي وقفت عنذها»): one way back to where you stopped. Your place is the newest of
     two things: the last ayah you were reading (kept by itself) and the ribbon you put down. Home's «كمّل», the mushaf
     button and «مكاني» in the tools all come here: the right page opens and the ayah lights up for a moment. */
  const readMark = () => { const l = store.get("lastRead", null); return l && l.s && l.a ? { s: l.s, a: l.a, p: l.p || 0, t: l.t || 0, v: l.v || "" } : null; };
  const place = kind => { const r = stopMark(), l = readMark(), rib = r ? { s: r.s, a: r.a, p: 0, t: r.t || 0, rib: 1 } : null;
    const o = RIBS.find(x => x.id === kind && x.k !== "stop"); if (o) { const m = ribMark(o.k); return m ? { s: m.s, a: m.a, p: 0, t: m.t || 0, rib: o.n } : null; }
    if (kind === "ribbon") return rib; if (kind === "read") return l; if (kind === "back") return store.get("readBack", null);
    if (rib && l && !l.x && M && pageFor(rib) === pageFor(l)) return rib;
    return rib && (!l || rib.t > l.t) ? rib : l || rib; };
  const pageFor = m => (M && pageOf(m.s, m.a)) || m.p || 0, shown = p => p === currentPage || (wideReader.matches && p === currentPage + 1);
  const nameOf = m => "سورة " + surahName(m.s) + "، الآية " + ard(m.a);
  let want = null;
  /* jumping away (index, slider, page number, surah list) keeps a way back to the page you were on */
  function leave() { const l = place(), counted = readAt && readAt.number === currentPage && Date.now() - readAt.t > 4000, m = counted || (l && shown(pageFor(l))) ? Object.assign(bestOnPage(readAt || l), { p: currentPage }) : null;
    if (m) { m.t = Date.now(); store.set("readBack", m); } }
  function glow() {
    if (!want) return; const m = want, all = $$('#qReading .ayahPolygon[surah="' + m.s + '"][ayah="' + m.a + '"]'); if (!all.length) return; want = null;
    $$("#qReading .is-place").forEach(e => e.classList.remove("is-place")); void all[0].getBoundingClientRect(); all.forEach(e => e.classList.add("is-place"));
    clearTimeout(glow.t); glow.t = setTimeout(() => $$("#qReading .is-place").forEach(e => e.classList.remove("is-place")), 3400);
    if (!on) { const r = all[0].getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 170) scrollBy({ top: r.top - innerHeight * .34, behavior: reducedMotion() ? "auto" : "smooth" }); }
    toast((m.rib ? "شريطة ال" + (m.rib === 1 ? "ورد" : m.rib) + " هنا: " : "وقفت هنا: ") + nameOf(m));
  }
  document.addEventListener("sakina:mushafready", glow);
  async function openPlace(kind, full) {
    await data(); const m = place(kind); track("mushaf_place", { kind: kind || (m && m.rib ? "ribbon" : "read") });
    if (m) { const p = pageFor(m); if (p) { want = m; currentPage = p; } if (kind === "back") store.del("readBack"); }
    if ($("#qReading").hidden) await $("#qRead").onclick(); else renderMushaf();
    if (full && !on) set(true); else if (!on) $("#qReading").scrollIntoView({ block: "start" });
    backPaint(); return !!m;
  }
  /* a page by its number (the day's reading opens here), keeping the way back to where you were */
  async function openPage(n, full) {
    leave(); currentPage = Math.max(1, Math.min(604, +n || 1)); if (location.hash !== "#quran") location.hash = "#quran";
    if ($("#qReading").hidden) await $("#qRead").onclick(); else renderMushaf();
    if (full && !on) set(true); else if (!on) $("#qReading").scrollIntoView({ block: "start" });
  }
  window.sakinaPlace = { get: place, open: openPlace, leave, page: openPage };
  /* the khatma plan, in the reader: one quiet line under the surah's name, only for those who have a plan */
  const wird = document.createElement("small"); wird.className = "mx-wird"; wird.hidden = true; wird.setAttribute("role", "status"); $("#mxMeta").after(wird);
  function wirdLine(w) {
    w = w || (window.sakinaKhatma && sakinaKhatma.state()); root.classList.toggle("has-wird", !!w); wird.hidden = !w; if (!w) return;
    const left = w.target - w.done; wird.textContent = w.done >= 604 ? "أتممت الختمة، تقبّل الله منك" : left <= 0 ? "أتممت ورد اليوم، تقبّل الله منك" : left === 1 ? "باقي صفحة من ورد اليوم" : left === 2 ? "باقي صفحتين من ورد اليوم" : "باقي " + ard(left) + (left < 11 ? " صفحات" : " صفحة") + " من ورد اليوم";
  }
  document.addEventListener("sakina:placesaved", e => { const d = e.detail || {}, w = window.sakinaKhatma && sakinaKhatma.read(d.page, d.last); if (w) { wirdLine(w); if (w.finished) toast(w.done >= 604 ? "أتممت الختمة، تقبّل الله منك" : "أتممت ورد اليوم، تقبّل الله منك"); } });
  function placeTool() {
    data().then(() => { const l = readMark(), ribs = RIBS.map(r => { const m = place(r.id); return m && { r, m }; }).filter(Boolean);
      if (!l && !ribs.length) { toast("كمّل قراءة شوية، ومكانك يتحفظ لوحده"); return; }
      if (!ribs.length || (!l && ribs.length === 1) || (ribs.length === 1 && ribs[0].r.k === "stop" && pageFor(l) === pageFor(ribs[0].m))) { openPlace(ribs.length && !l ? ribs[0].r.id : undefined); return; }
      const row = (id, ic, n, m) => '<div class="mx-prow"><button type="button" data-place="' + id + '"><span class="mx-n" aria-hidden="true">' + ic + "</span><b>" + n + "<small>" + nameOf(m) + "</small></b><small>صفحة " + ard(pageFor(m)) + "</small></button>" +
        (id === "read" ? "" : '<button type="button" class="mx-lift" data-lift="' + id + '" aria-label="ارفع ' + n + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>') + "</div>";
      openSheet("مكاني", '<div class="mx-list mx-place">' + (l ? row("read", '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></svg>', "آخر ما قرأت", l) : "") +
        ribs.map(x => row(x.r.id, ribIcon(x.r, 20), "شريطة ال" + x.r.n, x.m)).join("") + "</div>", e => {
        const u = e.target.closest("[data-lift]"); if (u) { closeSheet(); lift(RIBS.find(r => r.id === u.dataset.lift)); return; }
        const b = e.target.closest("[data-place]"); if (b) { closeSheet(); openPlace(b.dataset.place); } }, true); });
  }
  /* a ribbon can be taken off, and put back for a few seconds */
  function lift(r) { const was = ribMark(r.k); if (!was) return; setRib(r.k, null); markRibbon(); backPaint(); toast("رفعت شريطة ال" + r.n, () => { setRib(r.k, was); markRibbon("drop", r.k); backPaint(); }); }
  /* the small way back, among the tools and under the page: only when you are away from your place */
  const backs = [];
  function backPaint() { const b = store.get("readBack", null), l = place(), far = m => { const p = m && pageFor(m); return p && !shown(p) && Math.abs(p - currentPage) > 2 ? p : 0; };
    const m = b && far(b) && Date.now() - b.t < 6048e5 ? b : (M && far(l) ? l : null);
    backs.forEach(x => { x.hidden = !m; if (m) { x.dataset.kind = m === b ? "back" : ""; x.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/></svg><span>' + (m === b ? "ارجع إلى " : "ارجع لمكانك · ") + surahName(m.s) + " " + ard(m.a) + "</span>"; } }); }
  { const mk = () => { const b = document.createElement("button"); b.type = "button"; b.className = "mx-pp mx-back"; b.hidden = true; b.onclick = () => openPlace(b.dataset.kind || undefined); backs.push(b); return b; };
    const pills = document.createElement("div"); pills.className = "mx-pills"; pills.append(mk()); bot.insertBefore(pills, bot.firstChild); const nav = $("#pageNavigation"); if (nav) nav.insertAdjacentElement("beforebegin", mk()); }
  document.addEventListener("sakina:mushafpage", () => { const b = store.get("readBack", null); if (b && M && shown(pageFor(b))) store.del("readBack"); if (M) backPaint(); else if (!$("#qReading").hidden) data().then(backPaint); });
  document.addEventListener("sakina:placesaved", backPaint);
  /* an ayah you hear while the page is open is your place too */
  document.addEventListener("sakina:recitedayah", e => { const d = e.detail || {}; if (!Recall.on && !$("#qReading").hidden && d.surah && d.ayah && onPage({ s: d.surah, a: d.ayah })) store.set("lastRead", { s: +d.surah, a: +d.ayah, p: currentPage, x: 1, t: Date.now() }); });
  /* home's card and ribbon line: in the app they open here without loading the page again */
  const ribKind = u => { const q = /[?&]ribbon=(1|hifz|rev)(?![\w])/.exec(u); return q ? (q[1] === "1" ? "ribbon" : q[1]) : undefined; };
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('a[href*="place=1"],a[href*="ribbon="]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !/#quran$/.test(a.href)) return;
    e.preventDefault(); const kind = ribKind(a.href); data().then(() => { const m = place(kind), p = m && pageFor(m); if (p) currentPage = p; if (location.hash !== "#quran") location.hash = "#quran"; setTimeout(() => openPlace(kind, true), 60); }); });
  { const q = ribKind(location.search) || /[?&]place=1(&|$)/.test(location.search), k0 = q === true ? undefined : q; if (q) setTimeout(() => { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {} openPlace(k0, true); }, 300); }
  function listenPage() {
    data().then(() => { const r = M && M.pages[currentPage - 1]; if (!r || !tools().ayahAction) return; tools().ayahAction("listenPage", r[0], r[1]); });
  }
  function lookSheet() {
    const th = root.classList.contains("tahajjud") ? "tahajjud" : (root.dataset.theme === "dark" ? "dark" : "light");
    const r = M && M.pages[currentPage - 1], su = r ? r[0] : +readingSelect.value, ay = r ? r[1] : 1;
    const link = "/surahs/" + SURAH_SLUGS[su - 1] + "/#ayah-" + ay;
    openSheet("المظهر", '<div class="mx-seg" role="group" aria-label="المظهر">' + [["light", "ورق"], ["dark", "ليل"], ["tahajjud", "تهجّد"]].map(([k, t]) => '<button type="button" data-th="' + k + '" aria-pressed="' + (k === th) + '">' + t + "</button>").join("") + "</div>" +
      '<p class="mx-note">صفحة المصحف على قد عرض الشاشة عشان كل سطر يفضل كامل. لو عايز خط أكبر، اقرأ نص السورة نفسه وكبّره براحتك.</p><a class="chip mx-wide" href="' + link + '">اقرأ نص السورة بخط أكبر</a>', e => {
      const b = e.target.closest("[data-th]"); if (!b) return;
      const k = b.dataset.th;
      if (k === "tahajjud") { store.set("tahajjud", true); root.classList.add("tahajjud"); }
      else { store.set("tahajjud", false); root.classList.remove("tahajjud"); store.set("themeMode", "manual"); store.set("theme", k); root.dataset.theme = k; }
      body.querySelectorAll("[data-th]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      track("mushaf_look", { theme: k });
    }, true);
  }
  let wake = null;
  /* Dec 30 (row 124): reading with no internet. A juz, a surah or the whole mushaf is kept on purpose; what was kept stays if
     the download is stopped, and goes on from there. */
  let offOpen = false;
  const offSets = () => { const row = M.pages[currentPage - 1], all = M.pages.map((r, i) => i + 1), j = row[4], su = row[0];
    return [{ id: "juz:" + j, n: "الجزء " + ard(j), p: all.filter(x => M.pages[x - 1][4] === j) }, { id: "surah:" + su, n: "سورة " + surahName(su), p: all.filter(x => M.pages[x - 1][0] <= su && M.pages[x - 1][2] >= su) }, { id: "all", n: "المصحف كله", p: all }]; };
  const offMb = b => ard(Math.max(1, Math.round(b / 1048576))) + " ميجا";
  async function offSheet() {
    const [, P] = await Promise.all([data(), pagesLib()]); if (!M || !P) { toast("الحفظ محتاج النت أول مرة"); return; }
    if (!offSheet.on) { offSheet.on = 1; P.on(job => { if (offOpen) offPaint(P); }); }
    openSheet("اقرأ من غير نت", '<div class="mx-off"></div>', async e => {
      const b = e.target.closest("[data-off]"); if (!b) return; const k = b.dataset.off, set = offSets().find(x => x.id === b.dataset.set);
      if (k === "stop") P.stop();
      else if (k === "save" && set) {
        if (P.job()) { toast("استنى التحميل الحالي يخلص، أو وقّفه"); return; }
        track("mushaf_offline_save", { set: set.id.split(":")[0] });
        P.save(set.id, set.p, async n => { const t = await pageNet(n).catch(() => new Promise(done => setTimeout(done, 700)).then(() => pageNet(n))); validatePage(t); return t; })
          .then(j => { if (!j.stop && tools().meaningsOn) { const su = new Set(); set.p.forEach(x => { for (let q = M.pages[x - 1][0]; q <= M.pages[x - 1][2]; q++) su.add(q); }); [...su].reduce((w, q) => w.then(() => tools().meanings(q).catch(() => {})), Promise.resolve()); } return j; })
          .then(j => toast(j.stop && j.done < j.total ? "وقّفت التحميل، واللي نزل محفوظ" : set.n + ": محفوظ على جهازك"), err => toast(err && err.message === "room" ? "المساحة على جهازك مش كفاية للحفظ ده" : err && err.message === "old" ? "المتصفح ده بيحفظ جزء أو سورة، مش المصحف كله" : "النت قطع، واللي نزل محفوظ. كمّل لما يرجع"));
      } else if (k === "drop" && set) { if (b.dataset.sure) { await P.drop(set.p); offPaint(P); } else { b.dataset.sure = "1"; b.textContent = "متأكد؟"; } } /* «وقّف» turns into «امسح» the moment a download ends: a late tap must not erase it */
      else if (k === "wipe") { if (b.dataset.sure) { P.stop(); await P.drop(); toast("اتمسح المحفوظ من الجهاز"); offPaint(P); } else { b.dataset.sure = "1"; b.textContent = "متأكد؟ اضغط تاني للمسح"; } }
    }, true);
    offOpen = true; offPaint(P);
  }
  async function offPaint(P) {
    const box = body.querySelector(".mx-off"); if (!box) { offOpen = false; return; }
    const st = await P.status().catch(() => null); if (!st || !box.isConnected) { if (box.isConnected) box.innerHTML = "<p>المتصفح ده مش بيسمح بالحفظ على الجهاز.</p>"; return; }
    const job = P.job();
    const html = offSets().map(x => { const have = x.p.filter(n => st.pinned.has(n)).length, full = have === x.p.length, here = job && job.id === x.id, done = here ? job.done : have;
      return '<div class="mx-oset"><span class="mx-mc"><b>' + x.n + "</b><small>" + (here ? "بينزل: " + ard(done) + " من " + ard(x.p.length) : full ? "محفوظ على جهازك" : have ? "محفوظ منه " + ard(have) + " من " + ard(x.p.length) + " صفحة" : ard(x.p.length) + " صفحة، حوالي " + offMb(x.p.length * 199000)) + "</small></span>" +
        '<button type="button" class="chip" data-set="' + x.id + '" data-off="' + (here ? "stop" : full ? "drop" : "save") + '"' + (job && !here ? " disabled" : "") + ">" + (here ? "وقّف" : full ? "امسح" : have ? "كمّل" : "احفظ") + "</button>" +
        (here || (have && !full) ? '<i class="mx-obar" style="--got:' + Math.round(done / x.p.length * 100) + '%"></i>' : "") + "</div>"; }).join("") +
      '<p class="mx-onote" role="status">' + (st.pages.size ? "على جهازك دلوقتي " + ard(st.pages.size) + " صفحة، " + offMb(st.bytes) + ". " : "") + "آخر ٤٠ صفحة تفتحها بتتحفظ لوحدها. المتصفح ممكن يمسح المحفوظ لو المساحة قلّت أو بعد غياب طويل، خصوصًا على آيفون لو الموقع مش مضاف للشاشة الرئيسية.</p>" +
      (st.pages.size ? '<button type="button" class="chip mx-owipe" data-off="wipe">امسح كل المحفوظ</button>' : "");
    /* while pages come in, only the numbers and the line change: a button is never replaced under the finger */
    const next = document.createElement("div"); next.innerHTML = html; const sig = [...next.querySelectorAll("button")].map(b => b.dataset.off + (b.dataset.set || "") + b.disabled).join() + next.querySelectorAll("i").length;
    if (box.dataset.sig === sig) { const now = box.querySelectorAll("small,i,.mx-onote"); next.querySelectorAll("small,i,.mx-onote").forEach((e, i) => { if (e.localName === "i") now[i].style.cssText = e.style.cssText; else if (now[i].textContent !== e.textContent) now[i].textContent = e.textContent; }); return; }
    box.dataset.sig = sig;
    const act = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.set : ""; box.innerHTML = html; if (act) { const f = box.querySelector('[data-set="' + act + '"]'); if (f) f.focus({ preventScroll: true }); }
  }
  /* «اختبر حفظك»: the small bar that goes with the covered page */
  const recall = document.createElement("div"); recall.className = "mx-recall"; recall.hidden = true; recall.setAttribute("role", "toolbar"); recall.setAttribute("aria-label", "اختبر حفظك");
  recall.innerHTML = '<span role="status"></span><button type="button" class="chip" data-rc="all"></button><button type="button" class="chip" data-rc="end">خلصت</button>'; $("#qReading").append(recall);
  function recallPaint() { if (!Recall.on) return; const ks = Recall.keys(), open = new Set(Recall.all().filter(e => e.classList.contains("open")).map(e => e.dataset.k)).size, whole = ks.length > 0 && open === ks.length;
    recall.firstChild.textContent = open ? "ظهر " + ard(open) + " من " + ard(ks.length) : "سمّع، والمس الآية تظهر"; const b = recall.querySelector('[data-rc="all"]'); b.textContent = whole ? "خبّي الكل" : "أظهر الكل"; b.dataset.v = whole ? "" : "1"; }
  function setRecall(v) {
    if (Recall.on === v) return; Recall.on = v; root.classList.toggle("mx-recalling", v); recall.hidden = !v; closeBar(); clearTimeout(window.__lrT);
    if (v) { track("mushaf_recall", { on: 1 }); $$("#readingVerses .mushaf-art-host").forEach(h => { const s = h.querySelector("svg.mushaf-art"); if (s) Recall.cover(h, s); }); showUI(false); recallPaint(); }
    else { Recall.off(); store.set("mushafPage", currentPage); }
  }
  recall.addEventListener("click", e => { const b = e.target.closest("[data-rc]"); if (!b) return; if (b.dataset.rc === "end") { setRecall(false); return; } Recall.keys().forEach(k => Recall.flip(k, !!b.dataset.v)); recallPaint(); });
  /* here a tap on an ayah shows or hides it: it does not play, and opens no bar. The page's edges still turn it. */
  const recallTap = e => { if (!Recall.on) return; const p = e.target.closest && e.target.closest(".ayahPolygon"); if (!p) return;
    if (e.type === "keydown") { if (e.key !== "Enter" && e.key !== " ") return; } else { const k = Math.min(26, innerWidth * .06); if (e.detail && (e.clientX <= k || e.clientX >= innerWidth - k)) return; }
    e.preventDefault(); e.stopImmediatePropagation(); Recall.flip(p.getAttribute("surah") + ":" + p.getAttribute("ayah")); recallPaint(); };
  document.addEventListener("click", recallTap, true); document.addEventListener("keydown", recallTap, true);
  document.addEventListener("sakina:mushafready", recallPaint); document.addEventListener("sakina:mushafpage", recallPaint);
  /* Dec 30 (row 124): the page moves by itself, for reading with free hands. A page that fits the screen waits the chosen time and
     turns; a taller one (phone on its side) glides down over that time and then turns. A touch, an open sheet or bar, leaving the
     tab, or a recitation playing holds it, and it goes on only when you say so. With reduced motion it steps instead of gliding. */
  const PACES = [[1, "دقيقة"], [1.5, "دقيقة ونص"], [2, "دقيقتين"], [3, "٣ دقايق"]], pace = () => { const v = +store.get("mushafPace", 2); return v > 0 && v <= 10 ? v : 2; };
  const auto = document.createElement("div"), autoLine = document.createElement("i"); auto.className = "mx-auto"; auto.hidden = true; auto.setAttribute("role", "toolbar"); auto.setAttribute("aria-label", "الصفحة تتحرك لوحدها");
  auto.innerHTML = '<button type="button" class="chip" data-au="hold"></button><button type="button" class="chip" data-au="pace"></button><button type="button" class="mx-ic" data-au="end" aria-label="وقّف الحركة"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
  autoLine.className = "mx-autoline"; autoLine.setAttribute("aria-hidden", "true"); autoLine.hidden = true; $("#qReading").append(auto, autoLine);
  const A = { on: false, held: false, wait: false, at: 0, last: 0, raf: 0, lock: null };
  const autoSpan = () => pace() * 6e4 * (document.querySelectorAll("#readingVerses>.mushaf-spread:not(.mt-wait)>.mushaf-sheet").length || 1);
  function autoPaint() { if (!A.on) return; const p = PACES.find(x => x[0] === pace()); auto.querySelector('[data-au="hold"]').textContent = A.held ? "كمّل" : "استنى"; const b = auto.querySelector('[data-au="pace"]'); b.textContent = p ? p[1] + " للصفحة" : "السرعة"; b.setAttribute("aria-label", "السرعة: " + (p ? p[1] : "") + " للصفحة. اضغط لتغييرها"); autoLine.classList.toggle("is-held", A.held); }
  function autoTick(now) {
    if (!A.on || A.held) return; const box = $("#qReading .reading-layout"), dt = A.last ? Math.min(250, now - A.last) : 0; A.last = now;
    const i = window.sakinaApp && sakinaApp.info(); if (i && i.playing) { autoHold(true); toast("التلاوة شغالة. اضغط «كمّل» لما تخلص"); return; }
    if (!A.wait) {
      A.at = Math.min(1, A.at + dt / autoSpan()); autoLine.style.transform = "scaleX(" + A.at.toFixed(4) + ")";
      const far = box.scrollHeight - box.clientHeight;
      if (far > 24) { const g = Math.max(0, Math.min(1, (A.at - .06) / .86)), view = box.clientHeight * .82, y = reducedMotion() ? Math.min(far, Math.floor(g * Math.ceil(far / view + 1)) * view) : g * far; if (Math.abs(box.scrollTop - y) >= .5) box.scrollTop = y; }
      if (A.at >= 1) { const nx = $("#pageNext"); if (currentPage >= 604 || !nx || nx.disabled) { setAuto(false); toast("وصلت لآخر المصحف"); return; } A.wait = true; A.at = 0; nx.click(); }
    }
    A.raf = requestAnimationFrame(autoTick);
  }
  function autoHold(v) { if (!A.on || A.held === v) return; A.held = v; A.last = 0; cancelAnimationFrame(A.raf); autoWake(!v); if (!v) { closeBar(); closeSheet(); showUI(false); A.raf = requestAnimationFrame(autoTick); } autoPaint(); }
  function autoWake(v) { if (A.lock) { A.lock.release().catch(() => {}); A.lock = null; } if (v && "wakeLock" in navigator) navigator.wakeLock.request("screen").then(l => { if (A.on && !A.held) A.lock = l; else l.release(); }).catch(() => {}); }
  function setAuto(v) {
    if (A.on === v) return; A.on = v; A.held = false; A.wait = false; A.at = 0; A.last = 0; auto.hidden = autoLine.hidden = !v; root.classList.toggle("mx-autoing", v); cancelAnimationFrame(A.raf); autoWake(v); autoLine.style.transform = "scaleX(0)"; if (!v) $("#qReading .reading-layout").scrollTop = 0;
    if (v) { setRecall(false); closeBar(); showUI(false); $("#qReading .reading-layout").scrollTop = 0; track("mushaf_auto", { pace: pace() }); autoPaint(); A.raf = requestAnimationFrame(autoTick); }
  }
  auto.addEventListener("click", e => { const b = e.target.closest("[data-au]"); if (!b) return; const k = b.dataset.au;
    if (k === "end") setAuto(false); else if (k === "hold") autoHold(!A.held); else { const i = PACES.findIndex(x => x[0] === pace()); store.set("mushafPace", PACES[(i + 1) % PACES.length][0]); autoPaint(); } });
  const autoTouch = e => { if (e.type === "pointerdown") A.eat = false; if (A.on && !A.held && !(e.target.closest && e.target.closest(".mx-auto"))) { autoHold(true); A.eat = e.type === "pointerdown"; } };
  addEventListener("click", e => { if (!A.eat) return; A.eat = false; if (A.on && e.detail && !e.target.closest(".mx-auto,#mxTop,#mxBot,#mxSheet,#ayahBar")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  ["pointerdown", "touchstart", "wheel", "keydown"].forEach(t => document.addEventListener(t, autoTouch, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoHold(true); });
  document.addEventListener("sakina:mushafready", () => { if (A.on && A.wait) { A.wait = false; A.last = 0; $("#qReading .reading-layout").scrollTop = 0; } });
  function moreSheet() {
    const canWake = "wakeLock" in navigator, r0 = M && M.pages[currentPage - 1], url = location.origin + (r0 ? "/mushaf/?surah=" + r0[0] + "&ayah=" + r0[1] : "/mushaf/?page=" + currentPage); /* row 130: by ayah, since the Madani pages are another edition */
    const ic = d => '<span class="mx-mi" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg></span>";
    const row = (k, icon, t, sub, extra) => '<button type="button" class="mx-row" data-more="' + k + '"' + (extra || "") + ">" + ic(icon) +
      '<span class="mx-mc"><b>' + t + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></button>";
    openSheet("المزيد", '<div class="mx-menu">' +
      (canWake ? '<div class="mx-group">' + row("wake", '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
        "الشاشة منوّرة", wake ? "هتفضل منوّرة وانت بتقرا" : "متطفاش وانت بتقرا",
        ' aria-pressed="' + !!wake + '"') .replace("</button>", '<span class="mx-switch" aria-hidden="true"></span></button>') + "</div>" : "") +
      '<div class="mx-tiles">' +
      '<button type="button" class="mx-tile" data-more="share">' + ic('<path d="M12 3v13M7.5 7.5 12 3l4.5 4.5"/><path d="M5 13v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>') + "<b>شارك الصفحة</b></button>" +
      '<button type="button" class="mx-tile" data-more="copy">' + ic('<path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1"/>') + "<b>انسخ الرابط</b></button></div>" +
      '<div class="mx-group">' +
      row("recall", '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.500"/><path d="M4 20 20 4"/>', "اختبر حفظك", "الآيات بتتغطى، والمس الآية تظهر") +
      row("auto", '<path d="M7 4v13M3.500 13.500 7 17l3.500-3.500"/><path d="M14 6h7M14 12h7M14 18h7"/>', "الصفحة تتحرك لوحدها", "بتقلب في الوقت اللي تختاره") +
      row("offline", '<path d="M12 3v11M8 10.500l4 4 4-4"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>', "اقرأ من غير نت", "احفظ جزء أو سورة أو المصحف كله") +
      row("search", '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>', "ابحث في القرآن", "عن آية أو كلمة") +
      row("exit", '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>', "اخرج من ملء الشاشة", "") +
      "</div></div>", e => {
      const b = e.target.closest("[data-more]"); if (!b) return;
      const k = b.dataset.more;
      if (k === "wake") {
        const sub = b.querySelector(".mx-mc small");
        if (wake) { wake.release().catch(() => {}); wake = null; b.setAttribute("aria-pressed", "false"); if (sub) sub.textContent = "متطفاش وانت بتقرا"; }
        else navigator.wakeLock.request("screen").then(l => { wake = l; l.addEventListener("release", () => { wake = null; }); b.setAttribute("aria-pressed", "true"); if (sub) sub.textContent = "هتفضل منوّرة وانت بتقرا"; }).catch(() => toast("المتصفح ده مش بيسمح بكده"));
      } else if (k === "recall") { closeSheet(); setAuto(false); setRecall(true); }
      else if (k === "auto") { closeSheet(); setAuto(true); }
      else if (k === "offline") offSheet();
      else if (k === "share") { if (navigator.share) navigator.share({ title: "مصحف المدينة · صفحة " + ard(currentPage), url }).catch(() => {}); else navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast("اتنسخ رابط الصفحة")); }
      else if (k === "copy") { navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast("اتنسخ رابط الصفحة")); }
      else if (k === "search") { set(false); const i = document.querySelector("#v-quran input[type=search], .hub-search input"); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } }
      else if (k === "exit") set(false);
    }, true);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && wake === null) return; });
  bot.addEventListener("click", e => {
    const b = e.target.closest("[data-mx]"); if (!b) return;
    const k = b.dataset.mx; track("mushaf_tool", { tool: k });
    if (k === "index") indexSheet("s"); else if (k === "ribbon") placeTool(); else if (k === "look") lookSheet(); else if (k === "more") moreSheet();
    else if (k === "listen") { /* one listen control: pause what plays, else listen from this page */
      const i = window.sakinaApp && sakinaApp.info(); if (i && i.item && i.playing) sakinaApp.pause(); else listenPage(); }
  });
  /* the ayah action bar (normal view and full screen) */
  function openBar(su, ay, shape) {
    sel = { s: su, a: ay, shape };
    const here = RIBS.filter(r => { const m = ribMark(r.k); return m && m.s === +su && m.a === +ay; }).map(r => r.n);
    $("#ayahBarRef").textContent = "سورة " + (surahName(su) || SUWAR[su] || "") + " · الآية " + ard(ay) + (here.length ? " · شريطة ال" + here.join(" وال") : "");
    if (tools().meaningsOn) bar.querySelector('[data-ab="words"] span').textContent = "معاني الكلمات";
    ribRow(false);
    bar.hidden = false; requestAnimationFrame(() => bar.classList.add("in"));
    if (on) showUI(false);
    /* row 98 (Dec 28, his ask «لما ادوس علي الايه الايه الي تشتغل»): the tap itself plays that ayah, and stops at its end */
    if (tools().ayahAction) { tools().ayahAction("listen", su, ay); paintListen(true); }
    liftBar(); requestAnimationFrame(liftBar); setTimeout(() => { liftBar(); clearAyah(); }, 350); setTimeout(() => { liftBar(); clearAyah(); }, 1500);
  }
  /* (coordinator's live check, Dec 28) the bar sits above the mushaf tools, the mini player and the tabs, never over them */
  function liftBar() {
    let top = innerHeight;
    [on ? bot : null, document.getElementById("dock")].forEach(el => { if (!el || el.hidden) return; const r = el.getBoundingClientRect();
      if (r.height && getComputedStyle(el).display !== "none" && r.bottom > innerHeight - 6 && r.top < top) top = r.top; });
    bar.style.bottom = top < innerHeight - 1 ? Math.round(innerHeight - top + 8) + "px" : "";
  }
  if (window.ResizeObserver && bot) new ResizeObserver(() => { if (!bar.hidden) liftBar(); }).observe(bot);
  /* (coordinator's live check, Dec 28) the mini player appears in the dock a moment after the first play: follow it, and
     keep the tapped ayah clear of the bar by scrolling the page a little (normal view only; full screen keeps the page still) */
  { const dk = document.getElementById("dock"); if (window.ResizeObserver && dk) new ResizeObserver(() => { if (!bar.hidden) { liftBar(); clearAyah(); } }).observe(dk); }
  function clearAyah() {
    if (!sel || !sel.shape || bar.hidden) return;
    /* full screen: the page itself steps up just enough for the ayah to stand clear of the bar, and comes back when it closes */
    if (on) { const y0 = +pageHost.dataset.up || 0, r = sel.shape.getBoundingClientRect(), t = bar.getBoundingClientRect().top, roof = top.getBoundingClientRect().bottom, up = Math.max(0, Math.min(r.bottom + y0 - t + 14, r.top + y0 - roof - 8));
      pageHost.dataset.up = up; pageHost.style.transform = up ? "translateY(" + -Math.round(up) + "px)" : ""; return; }
    const r = sel.shape.getBoundingClientRect(), t = bar.getBoundingClientRect().top;
    if (r.bottom > t - 8 && r.top > 80) scrollBy({ top: Math.min(r.bottom - t + 16, r.top - 80), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  const PAUSE_IC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/></svg>';
  let playIc = null;
  setTimeout(() => { if (window.sakinaApp && sakinaApp.onChange) sakinaApp.onChange(() => { if (bar && !bar.hidden) { const i = sakinaApp.info(); paintListen(!!(i && i.playing)); } }); }, 0);
  function paintListen(playing) {
    const btn = bar && bar.querySelector('[data-ab="listen"]'); if (!btn) return;
    const svg = btn.querySelector("svg"); if (playIc === null && svg) playIc = svg.outerHTML;
    if (svg && playIc) svg.outerHTML = playing ? PAUSE_IC : playIc;
    const b = btn.querySelector("span"); if (b) b.textContent = playing ? "إيقاف" : "استمع للآية";
  }
  function closeBar() {
    if (pageHost.dataset.up) { pageHost.dataset.up = ""; pageHost.style.transform = ""; }
    if (!bar || bar.hidden) return; bar.classList.remove("in"); bar.hidden = true;
    if (sel && sel.shape && !$("#tafsirPanel").classList.contains("tafsir-open")) sel.shape.setAttribute("fill-opacity", "0");
  }
  window.__ayahBar = openBar;
  /* «الشريطة» opens its three names in the same bar; one more tap puts it down, or takes it off if it is already on this ayah */
  const acts = bar.querySelector(".ab-row"), ribs = document.createElement("div"); ribs.className = "ab-row ab-ribs"; ribs.hidden = true; ribs.setAttribute("role", "group"); ribs.setAttribute("aria-label", "أنهي شريطة؟"); acts.after(ribs);
  function ribRow(open) {
    acts.hidden = !!open; ribs.hidden = !open; if (!open) return;
    ribs.innerHTML = RIBS.map(r => { const m = ribMark(r.k), here = m && m.s === +sel.s && m.a === +sel.a;
      return '<button type="button" data-ab="rib" data-rib="' + r.id + '" aria-pressed="' + !!here + '">' + ribIcon(r, 22) + "<span>" + r.n + "</span><small>" + (here ? "ارفعها من هنا" : m ? (surahName(m.s) || SUWAR[m.s]) + " " + ard(m.a) : "لسه فاضية") + "</small></button>"; }).join("");
    data().then(() => liftBar()); const f = ribs.querySelector("button"); if (f) f.focus({ preventScroll: true });
  }
  bar.addEventListener("click", e => {
    const b = e.target.closest("[data-ab]"); if (!b || !sel) return;
    const k = b.dataset.ab, su = sel.s, ay = sel.a; track("ayah_bar", { act: k });
    if (k === "listen") { const i = window.sakinaApp && sakinaApp.info();
      if (i && i.playing) { sakinaApp.pause(); paintListen(false); } else if (tools().ayahAction) { tools().ayahAction("listen", su, ay); paintListen(true); }
      return; }
    if (k === "tafsir") { openTafsirSheet(su, ay, "tafsir"); closeBar(); }
    else if (k === "words") { openTafsirSheet(su, ay, "words"); closeBar(); }
    else if (k === "ribbon") ribRow(true);
    else if (k === "rib") {
      const r = RIBS.find(x => x.id === b.dataset.rib); if (!r) return; const was = ribMark(r.k); closeBar();
      if (was && was.s === +su && was.a === +ay) { lift(r); return; }
      setRib(r.k, { k: r.k, stop: 1, s: su, a: ay, slug: SURAH_SLUGS[su - 1], name: surahName(su) || SUWAR[su], t: Date.now() });
      if (r.k === "stop") store.del("readBack"); markRibbon("drop", r.k); backPaint();
      toast("حطيت شريطة ال" + r.n + " على الآية " + ard(ay) + (r.k === "stop" ? "، و«كمّل» هيرجّعك ليها" : ""), () => { setRib(r.k, was); markRibbon(was ? "drop" : "", r.k); backPaint(); });
    } else if (tools().ayahAction) { closeBar(); tools().ayahAction(k, su, ay); }
  });
  document.addEventListener("click", e => { if (!bar.hidden && !e.target.closest("#ayahBar, .ayahPolygon")) closeBar(); }, true);
  addEventListener("storage", e => { if (e.key === "sakina:ayahMarks") markRibbon(); });
  /* listening: the recited ayah lights up and the page follows (paused for 20 s after you turn a page yourself) */
  let manualAt = 0, rec = null;
  ["#pagePrev", "#pageNext"].forEach(id => { const b = $(id); if (b) b.addEventListener("click", e => { if (e.isTrusted) manualAt = Date.now(); }); });
  if (range) range.addEventListener("change", () => { manualAt = Date.now(); });
  pageHost.addEventListener("touchend", () => { manualAt = Date.now(); }, { passive: true });
  const light = () => {
    $$("#qReading .ayahPolygon.is-recited").forEach(p => p.classList.toggle("is-recited", false));
    if (!rec) return;
    const pg = document.querySelector('#qReading .ayahPolygon[surah="' + rec.surah + '"][ayah="' + rec.ayah + '"]');
    if (pg) pg.classList.add("is-recited");
    else if (Date.now() - manualAt > 20000) data().then(() => { const p = pageOf(rec.surah, rec.ayah); if (p) go(p); });
  };
  document.addEventListener("sakina:recitedayah", e => { rec = e.detail; light(); });
  document.addEventListener("sakina:mushafready", light);
  document.addEventListener("sakina:mushafpage", () => setTimeout(light, 400));
  /* Row 130 (Dec 30): one mushaf in the app. Search results, «المصحف» on an ayah, the khatma's «اقرأ» and links to /mushaf/
     open this reader at the right page with the ayah lit, in place of the old Madani reader in a dialog. The Madani pages
     stay for search engines and links from outside. */
  let goTo = null, goToT = 0;
  document.addEventListener("sakina:mushafready", () => {
    if (!goTo) return; const m = goTo, all = $$('#qReading .ayahPolygon[surah="' + m.s + '"][ayah="' + m.a + '"]'); if (!all.length) return; goTo = null;
    $$("#qReading .is-place").forEach(e => e.classList.remove("is-place")); void all[0].getBoundingClientRect(); all.forEach(e => e.classList.add("is-place"));
    clearTimeout(goToT); goToT = setTimeout(() => $$("#qReading .is-place").forEach(e => e.classList.remove("is-place")), 3400);
    if (!on) { const r = all[0].getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 170) scrollBy({ top: r.top - innerHeight * .34, behavior: reducedMotion() ? "auto" : "smooth" }); }
    toast(nameOf(m));
  });
  async function mushafAt(s, a, p) {
    await data(); s = +s || 0; a = +a || 0; p = +p || 0;
    const m = s && a ? { s, a } : null, to = p || (m ? pageFor(m) : s ? SURAH_START_PAGE[s - 1] : 0);
    if (to && !shown(to)) leave();
    goTo = m; if (to) currentPage = Math.max(1, Math.min(604, to));
    if (location.hash !== "#quran") { location.hash = "#quran"; await new Promise(r => setTimeout(r, 60)); }
    if ($("#qReading").hidden) await $("#qRead").onclick(); else renderMushaf();
    if (!on) $("#qReading").scrollIntoView({ block: "start" });
    backPaint(); return true;
  }
  window.sakinaMushafAt = mushafAt;
  /* a slim play/pause with the controls while something plays */
  const pp = document.createElement("button"); pp.type = "button"; pp.className = "mx-pp"; pp.hidden = true;
  /* Dec 30 (row 121): the tool «استمع» is the one control; it reads «إيقاف» while something plays,
     so the slim pill above the slider stays away and the page keeps that height */
  const lt = bot.querySelector('[data-mx="listen"]'), PLAY = '<path d="M7 4.5v15l12-7.5z"/>', PAUSE = '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>';
  const ltPaint = () => { if (!lt) return; const i = window.sakinaApp && sakinaApp.info(), has = !!(i && i.item), on = has && i.playing;
    const sv = lt.querySelector("svg"), sp = lt.querySelector("span"); if (sv) sv.innerHTML = on ? PAUSE : PLAY; if (sp) sp.textContent = on ? "إيقاف" : "استمع";
    lt.setAttribute("aria-pressed", on ? "true" : "false"); lt.setAttribute("aria-label", on ? "إيقاف مؤقت: " + (i.item.title || "") + (i.recName ? " · " + i.recName : "") : "استمع لهذه الصفحة"); };
  const ppPaint = () => { ltPaint(); const i = window.sakinaApp && sakinaApp.info(); const has = !!(i && i.item); pp.hidden = true; if (!has) return;
    pp.setAttribute("aria-label", (i.playing ? "إيقاف مؤقت: " : "تشغيل: ") + (i.item.title || "") + (i.recName ? " · " + i.recName : ""));
    pp.innerHTML = (i.playing ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>' : '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>') + '<span>' + esc(i.item.title || "") + "</span>"; };
  pp.onclick = () => { const i = window.sakinaApp && sakinaApp.info(); if (!i || !i.item) return; if (i.playing) sakinaApp.pause(); else sakinaApp.resume(); setTimeout(ppPaint, 200); };
  bot.querySelector(".mx-pills").prepend(pp);
  setTimeout(() => { if (window.sakinaApp && sakinaApp.onChange) sakinaApp.onChange(ppPaint); ppPaint(); }, 0);
  audio.addEventListener("play", ppPaint); audio.addEventListener("pause", ppPaint);
})();

(() => {
  const open = $("#qOpenMushaf"); if (!open) return;
  const sub = $("#qOpenSub");
  const paint = () => {
    const last = window.sakinaPlace ? sakinaPlace.get() : store.get("lastRead", null), pg = +store.get("mushafPage", 0);
    /* row 162 (his note: «افتح المصحف» و«قراءة وتفسير» مكررين): the arch is the way into the mushaf; this card stands only when
       there is a place to go back to, and says which */
    const has = !!(last && last.s && last.a && SUWAR[last.s]); open.hidden = !has && !(pg > 1);
    if (has) sub.textContent = (last.rib ? "من الشريطة: سورة " : "سورة ") + SUWAR[last.s] + " من الآية " + ard(last.a);
    else if (pg > 1) sub.textContent = "من صفحة " + ard(pg);
  };
  paint();
  open.onclick = async () => {
    track("open_mushaf", { from: "quran_top" });
    if (window.sakinaPlace && sakinaPlace.get()) { await sakinaPlace.open(undefined, true); return; }
    await $("#qRead").onclick();
    $("#qReading").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  };
  addEventListener("hashchange", paint); document.addEventListener("sakina:mushafpage", paint);
})();
$("#tafsirClose").onclick = () => { ++tafsirRequest; $("#tafsirPanel").classList.remove("tafsir-open"); $$(".ayahPolygon").forEach(p => p.setAttribute("fill-opacity", "0")); };
readingSelect.onchange = loadReading;
$("#readingPrev").onclick = () => { if (+readingSelect.value > 1) { readingSelect.value = String(+readingSelect.value - 1); loadReading(); } };
$("#readingNext").onclick = () => { if (+readingSelect.value < 114) { readingSelect.value = String(+readingSelect.value + 1); loadReading(); } };
pageHost.onclick = e => {
  if (e.target.closest("#readingRetry")) { loadReading(); return; }
  if (e.target.closest("[data-page-retry]")) { renderMushaf(); return; }
  { const b = e.target.closest("[data-page-near]"); if (b) { currentPage = +b.dataset.pageNear; renderMushaf(); return; } }
  const p = e.target.closest(".ayahPolygon"); if (p) showTafsir(+p.getAttribute("surah"), +p.getAttribute("ayah"), p);
};
pageHost.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("ayahPolygon")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", {bubbles:true})); } };
wideReader.addEventListener("change", () => { if (!$("#qReading").hidden) renderMushaf(); });

/* «ركن الذكر»: short, well-known adhkar that keep turning on their own.
   Each visit starts at a different one, each stays long enough to say
   it slowly (time grows with its length), a thin line shows when the next
   one comes, and it waits while the card is off screen, the tab is hidden,
   or the visitor's finger/pointer/focus is on it. Arrows and a tap on the
   text move by hand and restart the wait. Reduced motion keeps the
   turning but drops the fade and the line. No notifications are sent. */
const everydayReminders = [
  "سبحان الله وبحمده، سبحان الله العظيم",
  "أستغفر الله وأتوب إليه",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
  "اللهم صلِّ وسلم على نبينا محمد",
  "لا حول ولا قوة إلا بالله",
  "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر",
  "الحمد لله على كل حال",
  "حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم",
  "رضيت بالله ربًّا، وبالإسلام دينًا، وبمحمد ﷺ نبيًّا",
  "اللهم أعني على ذكرك وشكرك وحسن عبادتك",
  "لا إله إلا أنت سبحانك إني كنت من الظالمين",
  "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار",
  "يا حي يا قيوم برحمتك أستغيث، أصلح لي شأني كله",
  "سبحان الله وبحمده، عدد خلقه ورضا نفسه وزنة عرشه ومداد كلماته",
  "اللهم إنك عفو تحب العفو فاعف عني",
  "يا مقلب القلوب ثبت قلبي على دينك",
  "أستغفر الله العظيم الذي لا إله إلا هو الحي القيوم وأتوب إليه",
  "اللهم إني أسألك الهدى والتقى والعفاف والغنى",
  "بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم",
  "رب اغفر لي وتب عليّ إنك أنت التواب الرحيم",
  /* Dec 21: a much larger pool for the floating dhikr (Mo: not the same two or three) */
  "لا إله إلا الله",
  "سبحان الله وبحمده",
  "الحمد لله رب العالمين",
  "الله أكبر كبيرًا، والحمد لله كثيرًا، وسبحان الله بكرةً وأصيلًا",
  "سبحان الله العظيم وبحمده",
  "اللهم إني أسألك علمًا نافعًا، ورزقًا طيبًا، وعملًا متقبلًا",
  "اللهم آتِ نفسي تقواها، وزكّها أنت خير من زكّاها، أنت وليّها ومولاها",
  "اللهم إني أعوذ بك من الهم والحزن، والعجز والكسل",
  "ربنا اغفر لي ولوالديّ وللمؤمنين يوم يقوم الحساب",
  "رب اشرح لي صدري ويسّر لي أمري",
  "رب زدني علمًا",
  "ربنا لا تزغ قلوبنا بعد إذ هديتنا وهب لنا من لدنك رحمة إنك أنت الوهاب",
  "رب ارحمهما كما ربياني صغيرًا",
  "حسبنا الله ونعم الوكيل",
  "لا إله إلا الله العظيم الحليم، لا إله إلا الله رب العرش العظيم",
  "اللهم رحمتك أرجو فلا تكلني إلى نفسي طرفة عين، وأصلح لي شأني كله",
  "اللهم إني أسألك العفو والعافية في الدنيا والآخرة",
  "اللهم اهدني وسدّدني",
  "اللهم إني أسألك الجنة وأعوذ بك من النار",
  "سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك",
  "اللهم صلِّ على محمد وعلى آل محمد كما صليت على إبراهيم وعلى آل إبراهيم إنك حميد مجيد",
  "ربنا تقبّل منا إنك أنت السميع العليم",
  "ربنا ظلمنا أنفسنا وإن لم تغفر لنا وترحمنا لنكونن من الخاسرين",
  "ربنا هب لنا من أزواجنا وذرياتنا قرة أعين واجعلنا للمتقين إمامًا",
  "رب اجعلني مقيم الصلاة ومن ذريتي، ربنا وتقبّل دعاء",
  "اللهم إني أعوذ بك من زوال نعمتك، وتحوّل عافيتك، وفجاءة نقمتك، وجميع سخطك",
  "اللهم أصلح لي ديني الذي هو عصمة أمري",
  "اللهم إني ظلمت نفسي ظلمًا كثيرًا ولا يغفر الذنوب إلا أنت، فاغفر لي مغفرةً من عندك وارحمني إنك أنت الغفور الرحيم",
  "اللهم اكفني بحلالك عن حرامك، وأغنني بفضلك عمّن سواك",
  "اللهم إني أعوذ بك من علم لا ينفع، ومن قلب لا يخشع",
  "رب إني لما أنزلت إليّ من خير فقير",
  "وأفوّض أمري إلى الله إن الله بصير بالعباد",
  "ربنا آتنا من لدنك رحمة وهيّئ لنا من أمرنا رشدًا",
  "اللهم إني أسألك حبك، وحب من يحبك، والعمل الذي يبلغني حبك",
  "اللهم إني أعوذ بك من البخل والجبن",
  "سبحان الله، والحمد لله، والله أكبر",
  "اللهم بارك لنا فيما رزقتنا",
  "يا ذا الجلال والإكرام"
];
const fridayReminders = ["أكثر من الصلاة والسلام على النبي ﷺ", "تذكير بقراءة سورة الكهف يوم الجمعة", "أكثر من الدعاء يوم الجمعة، وتحَرَّ ساعة الإجابة", "لمن يذهب للجمعة: الاغتسال والتبكير والإنصات"];
let reminderIndex = Math.floor(Math.random() * everydayReminders.length), reminderFriday = null;
const dhikrEl = $("#dailyDhikr"), dhikrBox = dhikrEl.closest(".daily-dhikr");
const dhikrCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
const reminderList = () => reminderFriday ? fridayReminders.concat(everydayReminders) : everydayReminders;
const dhikrLine = document.createElement("span");
dhikrLine.className = "dhikr-line";
dhikrLine.setAttribute("aria-hidden", "true");
dhikrBox.appendChild(dhikrLine);
let dhikrTimer = 0, dhikrDue = 0, dhikrLeft = 0, dhikrSeen = false, dhikrHeld = false;
const dhikrStay = text => Math.min(9000, 4500 + text.length * 45);
function dhikrPaused() { return document.hidden || !dhikrSeen || dhikrHeld; }
function dhikrSchedule(ms) {
  clearTimeout(dhikrTimer); dhikrTimer = 0;
  dhikrLeft = ms;
  dhikrLine.style.animation = "none";
  void dhikrLine.offsetWidth;
  dhikrLine.style.animation = dhikrCalm() ? "none" : `dhikr-line ${ms}ms linear forwards`;
  dhikrLine.style.animationPlayState = "paused";
  dhikrResume();
}
function dhikrResume() {
  if (dhikrTimer || dhikrPaused() || !dhikrLeft) return;
  dhikrDue = Date.now() + dhikrLeft;
  dhikrLine.style.animationPlayState = "running";
  dhikrTimer = setTimeout(() => { dhikrTimer = 0; dhikrLeft = 0; moveReminder(1, true); }, dhikrLeft);
}
function dhikrPause() {
  if (!dhikrTimer) return;
  clearTimeout(dhikrTimer); dhikrTimer = 0;
  dhikrLeft = Math.max(400, dhikrDue - Date.now());
  dhikrLine.style.animationPlayState = "paused";
}
function showReminder(text, dir) {
  const swap = () => { dhikrEl.textContent = text; };
  if (dhikrCalm() || !dhikrEl.animate || !showReminder.ready) { swap(); showReminder.ready = true; }
  else {
    const dy = dir < 0 ? 8 : -8;
    dhikrEl.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${dy}px)` }], { duration: 180, easing: "ease-in" })
      .finished.then(() => {
        swap();
        dhikrEl.animate([{ opacity: 0, transform: `translateY(${-dy}px)` }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
      }, swap);
  }
  dhikrSchedule(dhikrStay(text));
}
function updateFridayReminder() {
  /* PT and the prayer helpers are declared further down; until they exist, fall back to the device's day. */
  let jw = "", havePT = false;
  try { havePT = !!PT; jw = havePT && window.sakinaJumuah ? window.sakinaJumuah() : ""; } catch (e) { havePT = false; }
  /* before the times arrive, follow the Friday state the first-paint script set (Thursday evening counts) */
  if (!havePT) jw = document.documentElement.dataset.jumuah || "";
  const friday = havePT ? !!jw : (!!jw || new Date().getDay() === 5);
  const changed = friday !== reminderFriday;
  if (changed) { reminderFriday = friday; reminderIndex = friday ? 0 : reminderIndex % everydayReminders.length; }
  $("#fridayLabel").textContent = friday ? (jw === "eve" ? "ليلة الجمعة" : "اليوم الجمعة") : "ذكر وطمأنينة";
  $("#fridayTitle").textContent = friday ? "جمعة مباركة" : "استراحة ذكر";
  $("#fridayHint").textContent = friday ? "سورة الكهف وآداب الجمعة والدعاء" : "لحظات تذكر فيها الله";
  /* Off Fridays the card held only the rotating dhikr; that now floats in as
     a notification instead, so the card shows on Fridays alone. */
  const fc = document.querySelector(".friday-card"); if (fc) fc.hidden = !friday;
  $("#fridayActions").hidden = !friday;
  $("#fridayDetails").hidden = !friday;
  /* Kahf progress from the last reading, and the last hour of Friday's Asr for dua. */
  const kb = $("#fridayKahf");
  if (kb) {
    const lr = store.get("lastRead", null), on = friday && lr && lr.s === 18 && lr.a > 1 && Date.now() - (lr.t || 0) < 2 * 864e5;
    kb.hidden = !on;
    if (on) { const a = Math.min(110, lr.a); $("#fridayKahfTx").textContent = a >= 110 ? "ختمت سورة الكهف، تقبّل الله" : `وصلت للآية ${ard(a)} من ${ard(110)}`; $("#fridayKahfBar").style.setProperty("--k", (a / 110).toFixed(3)); $("#fridayRead").textContent = a >= 110 ? "اقرأ سورة الكهف" : "كمّل سورة الكهف"; }
  }
  const hr = $("#fridayHour");
  if (hr && havePT) {
    const n = PT ? nowIn(PT.tz) : 0, asr = PT && PT.t.Asr ? mins(PT.t.Asr) * 60 : 0, mg = PT && PT.t.Maghrib ? mins(PT.t.Maghrib) * 60 : 0;
    const inHour = jw === "day" && asr && mg && n >= asr && n < mg;
    hr.hidden = !inHour;
    if (inHour) hr.textContent = n >= mg - 3600 ? "دي آخر ساعة من يوم الجمعة، وقت دعاء" : `آخر ساعة قبل المغرب وقت دعاء، الساعة ${to12(PT.t.Maghrib)}`;
  }
  if (changed) showReminder(reminderList()[reminderIndex % reminderList().length], 1);
}
function moveReminder(step, auto) {
  const messages = reminderList();
  reminderIndex = (reminderIndex + step + messages.length) % messages.length;
  showReminder(messages[reminderIndex], step);
  if (!auto) track("dhikr_corner_move", { dir: step > 0 ? "next" : "prev" });
}
$("#dhikrPrev").onclick = () => moveReminder(-1);
$("#dhikrNext").onclick = () => moveReminder(1);
dhikrEl.addEventListener("click", () => moveReminder(1));
dhikrEl.style.cursor = "pointer";
dhikrEl.title = "اضغط للذكر التالي";
const dhikrHold = on => { dhikrHeld = on; if (on) dhikrPause(); else dhikrResume(); };
dhikrBox.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") dhikrHold(true); });
dhikrBox.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") dhikrHold(false); });
dhikrBox.addEventListener("focusin", () => dhikrHold(true));
dhikrBox.addEventListener("focusout", () => dhikrHold(false));
if ("IntersectionObserver" in window) {
  new IntersectionObserver(entries => {
    dhikrSeen = entries.some(e => e.isIntersecting);
    if (dhikrSeen) dhikrResume(); else dhikrPause();
  }, { threshold: 0.4 }).observe(dhikrBox);
} else dhikrSeen = true;
updateFridayReminder();
setInterval(() => { if (!document.hidden) updateFridayReminder(); }, 60000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) dhikrPause();
  else { updateFridayReminder(); dhikrResume(); }
});
/* Floating dhikr: a small card that slides in from the top every few
   minutes, like a notification, so the reminder reaches people on any tab
   (Ahmed asked for it on 2026-12-19; on 12-21 it replaced the fixed home
   dhikr box and comes sooner). Switched off from the card or the adhkar tab;
   it never shows over the full player, a dialog, the mushaf or while typing. */
(() => {
  /* Dec 21 (Mo): spaced out so it never feels repetitive: first after
     ~45 s, then every 4 to 9 minutes at random, and drawn from a shuffled
     bag that only repeats once every dhikr has shown (kept across visits). */
  const KEY = "dhikrFloat", FIRST = 45000, gap = () => (4 + Math.random() * 5) * 60000;
  let on = store.get(KEY, true), timer = 0, hideT = 0, el = null, txt = null, bar = null;
  let idx = 0;
  function draw() {
    const list = reminderList();
    let seen = store.get("dzSeen", []); if (!Array.isArray(seen)) seen = [];
    let pool = list.filter(t => !seen.includes(t));
    if (!pool.length) { seen = []; pool = list.slice(); }
    const last = seen[seen.length - 1];
    if (pool.length > 1) pool = pool.filter(t => t !== last);
    const t = pool[Math.floor(Math.random() * pool.length)];
    seen.push(t); store.set("dzSeen", seen.slice(-200));
    return t;
  }
  const stay = t => Math.min(12000, 6500 + t.length * 55);
  const toggle = $("#dhikrFloatToggle");
  function setOn(v) { on = v; store.set(KEY, on); if (toggle) toggle.checked = on; if (on) schedule(6000); else { clearTimeout(timer); hide(); } }
  if (toggle) {
    toggle.checked = on;
    toggle.addEventListener("change", () => { setOn(toggle.checked); track("dhikr_float", { on }); });
  }
  function build() {
    el = document.createElement("div");
    el.className = "dz"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); el.hidden = true;
    el.innerHTML = '<span class="dz-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/><circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="6.7" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><path d="M12 19v3"/><circle cx="12" cy="18" r="1.1"/></svg></span><div class="dz-body"><span class="dz-meta"><small>ذكر</small><button type="button" class="dz-off"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 9.3-5M18 8c0 7 3 9 3 9H9M13.7 21a2 2 0 0 1-3.4 0M3 3l18 18"/></svg>إيقاف التذكير</button></span><p class="dz-tx"></p></div><button type="button" class="dz-next" aria-label="الذكر التالي"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><button type="button" class="dz-x" aria-label="إخفاء الذكر"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="dz-bar" aria-hidden="true"></span>';
    document.body.appendChild(el);
    txt = el.querySelector(".dz-tx"); bar = el.querySelector(".dz-bar");
    el.querySelector(".dz-x").onclick = () => { hide(); track("dhikr_float_close"); };
    el.querySelector(".dz-off").onclick = () => { setOn(false); toast("أوقفت الذكر الطائر. ترجّعه من قسم الأذكار"); track("dhikr_float", { on: false, from: "card" }); };
    el.querySelector(".dz-next").onclick = () => { next(); track("dhikr_float_next"); };
    txt.onclick = () => { if (!el.dataset.skip) next(); };
    /* Dec 24 (his ask: a friendlier card): swipe up puts it away, swipe sideways brings the next
       dhikr, and the card follows the finger a little while it moves. */
    let y0 = null, x0 = null;
    el.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; y0 = e.clientY; x0 = e.clientX; el.classList.add("drag"); });
    el.addEventListener("pointermove", e => { if (y0 == null) return; const dx = e.clientX - x0, dy = Math.min(0, e.clientY - y0); el.style.setProperty("--dzx", Math.max(-40, Math.min(40, dx * .35)).toFixed(1) + "px"); el.style.setProperty("--dzy", Math.max(-30, dy * .5).toFixed(1) + "px"); });
    const up = e => {
      if (y0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; y0 = x0 = null;
      el.classList.remove("drag"); el.style.removeProperty("--dzx"); el.style.removeProperty("--dzy");
      if (dy < -24) hide(); else if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) { next(); el.dataset.skip = "1"; setTimeout(() => { delete el.dataset.skip; }, 350); }
    };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { clearTimeout(hideT); bar.style.animationPlayState = "paused"; el.classList.add("hold"); } });
    el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !el.hidden) { el.classList.remove("hold"); hideT = setTimeout(hide, 2500); } });
  }
  /* Dec 25 (his iPhone, Paper 23:27): it never covers the home sky and its prayer times, so it waits
     until the sky has been scrolled away, and slips out if you scroll back up to it. */
  const heroOn = () => { const hs = document.getElementById("hubScene"); if (!hs || !hs.offsetParent) return false; const r = hs.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  addEventListener("scroll", () => { if (el && !el.hidden && heroOn()) hide(); }, { passive: true });
  function busy() {
    const a = document.activeElement;
    const R = document.documentElement.classList;
    return document.hidden || heroOn() || !$("#sheet").hidden || R.contains("read-focus") || (document.body.dataset.activeView === "quran" && $("#qReading") && !$("#qReading").hidden) /* row 26: never over the mushaf lines on the reading tab */ || R.contains("surah-focus") || document.querySelector(".tafsir-open, .sf-sheet.open, .sf-sheet.on, .ayah-sheet.open, #ayahBar:not([hidden])") || document.querySelector(".st-modal.show, .vc-ov, .first-tips.in, .sakina-pwa-sheet, #sakinaUpdatePrompt") || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox");
  }
  function fill(t) {
    txt.textContent = t;
    el.style.setProperty("--dz-stay", stay(t) + "ms");
    el.classList.remove("run", "hold"); void el.offsetWidth; if (!dhikrCalm()) el.classList.add("run");
    bar.style.animation = "none"; void bar.offsetWidth;
    bar.style.animation = dhikrCalm() ? "none" : `dhikr-line ${stay(t)}ms linear forwards`;
    clearTimeout(hideT); hideT = setTimeout(hide, stay(t));
  }
  function show() {
    if (!el) build();
    fill(draw());
    el.hidden = false; void el.offsetWidth; el.classList.add("in");
  }
  function next() { fill(draw()); }
  function hide() {
    clearTimeout(hideT);
    if (!el || el.hidden) return;
    el.classList.remove("in");
    setTimeout(() => { if (!el.classList.contains("in")) el.hidden = true; }, dhikrCalm() ? 0 : 420);
  }
  function schedule(ms) { clearTimeout(timer); if (on) timer = setTimeout(tick, ms); }
  function tick() { if (busy()) return schedule(30000); show(); schedule(gap()); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); });
  schedule(FIRST);
})();
$("#fridayListen").onclick = () => {
  const item = {kind:"file", key:"friday:kahf:husary", title:"سورة الكهف", sub:"محمود خليل الحصري", eyebrow:"زاد الجمعة", url:"https://cdn.mp3quran.net/audio/mahmoud-husary/r1/018.mp3"};
  if (P.cur && P.cur.key === item.key) toggle(); else play(item);
};
$("#fridayRead").onclick = async () => {
  location.hash = "#quran";
  await $("#qRead").onclick();
  if ($("#qReading").hidden || !readingSelect.options.length) return;
  readingSelect.value = "18";
  await loadReading();
};

/* =========================================================
   PRAYER TIMES
   ========================================================= */
const tzCity = { "Asia/Dubai": "dubai", "Africa/Cairo": "cairo", "Asia/Riyadh": "riyadh" };
const deviceTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } };
/* Geolocated times: the device time zone is the country proxy we have without
   a reverse-geocode call, so it picks both the clock and the calculation
   method (Egypt 5, UAE 16, Saudi 4, Muslim World League 3 elsewhere). */
const geoMethod = tz => tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3;
const geoCity = geo => { const tz = deviceTZ(); return { id: "geo", name: "موقعك الحالي", country: "", method: geoMethod(tz), lat: geo.lat, lng: geo.lng, tz: tz || undefined }; };
/* timingsByCity meta carried placeholder coordinates (8.8888888/7.7777777)
   for every city and an older build stored them as prayerCoord, pointing the
   qibla at Nigeria. Drop that stored value wherever it is read. */
const isPlaceholderCoord = c => !!c && Math.abs(+c.lat - 8.8888888) < 0.0001 && Math.abs(+c.lng - 7.7777777) < 0.0001;
function dropPlaceholderCoord() { if (isPlaceholderCoord(store.get("prayerCoord", null))) store.del("prayerCoord"); }
// Resolved on first use: the Intl time-zone lookup is slow on low-end phones and only prayer times need it.
let city = null;
function ensureCity() {
  if (!city) { const saved = store.get("city", null), geo = store.get("geo", null);
    if (saved === "geo" && geo) city = geoCity(geo);
    else city = CITIES.find(c => c.id === (saved || tzCity[deviceTZ()] || "dubai")) || CITIES[0]; }
  return city;
}
let PT = null, ptTimer = null, prayerRequest = 0;
const cityTZ = c => c.tz || (c.country === "Egypt" ? "Africa/Cairo" : c.country === "Saudi Arabia" ? "Asia/Riyadh" : "Asia/Dubai");
/* One formatter per zone and kind, made once: the countdown ticks every second (audit 105). */
const FMT = {};
const fmtFor = (tz, kind) => FMT[kind + tz] || (FMT[kind + tz] = kind === "d"
  ? new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
  : new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }));
const cityDate = c => fmtFor(cityTZ(c), "d").format(new Date());
/* The zone's offset from UTC at a moment, in ms (wall clock read as UTC minus the moment). */
function tzOffset(tz, at) {
  const p = fmtFor(tz, "t").formatToParts(at), g = t => +p.find(x => x.type === t).value;
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second")) - Math.floor(at.getTime() / 1000) * 1000;
}
/* Seconds from now to a wall-clock time on a given city day, honest across a daylight-saving
   change (audit 104: adding 86400 assumed every day has 24 hours). */
function secondsUntil(tz, day, hm) {
  const [y, m, d] = day.split("-").map(Number), [h, mi] = hm.split(":").map(Number), wall = Date.UTC(y, m - 1, d, h, mi);
  let at = wall - tzOffset(tz, new Date());
  at = wall - tzOffset(tz, new Date(at));
  return Math.round((at - Date.now()) / 1000);
}
const addDay = (day, n = 1) => { const [y,m,d] = day.split("-").map(Number); return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10); };
const clock24 = () => store.get("clock24", false) === true;
const apiDate = day => day.split("-").reverse().join("-");
const validHM = hm => /^\d{1,2}:\d{2}/.test(String(hm || ""));
const validTimings = t => !!t && ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].every(k => validHM(t[k]));
const to12 = hm => { if (!validHM(hm)) return "—"; let [h, m] = String(hm).split(":").map(Number); if (clock24()) return ard(h + ":" + String(m).padStart(2, "0")); const s = h < 12 ? "ص" : "م"; h = h % 12 || 12; return ard(h + ":" + String(m).padStart(2, "0")) + " " + s; };
const mins = hm => { if (!validHM(hm)) return 0; const [h, m] = String(hm).split(":").map(Number); return h * 60 + m; };
function nowIn(tz) {
  const p = fmtFor(tz, "t").formatToParts(new Date());
  const g = t => +p.find(x => x.type === t).value; return (g("hour") % 24) * 3600 + g("minute") * 60 + g("second");
}
/* the place pill is as wide as the chosen name, not as the longest city in the list (his note, Dec 31) */
function fitCity() {
  const e = $("#pCity"), o = e && e.selectedOptions[0]; if (!o) return;
  try { const c = fitCity.c || (fitCity.c = document.createElement("canvas").getContext("2d")), f = getComputedStyle(e); c.font = `${f.fontWeight} ${f.fontSize} ${f.fontFamily}`; e.style.setProperty("--w", Math.ceil(c.measureText(o.textContent).width) + 4 + "px"); } catch (x) {}
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitCity).catch(() => {});
INIT.prayer = () => {
  $("#pCity").innerHTML = (ensureCity().id === "geo" ? `<option value="geo" selected>موقعك الحالي</option>` : "") + CITIES.map(c => `<option value="${c.id}"${c.id === ensureCity().id ? " selected" : ""}>${c.name}</option>`).join("");
  fitCity();
  renderPrayer();
};
$("#pGeo").onclick = () => {
  if (!navigator.geolocation) { toast("المتصفح لا يدعم تحديد الموقع"); return; }
  toast("جارٍ تحديد موقعك…");
  navigator.geolocation.getCurrentPosition(pos => {
    const geo = { lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4) };
    store.set("geo", geo); store.set("city", "geo");
    store.set("prayerCoord", { id: "geo", name: "موقعك الحالي", lat: geo.lat, lng: geo.lng });
    city = geoCity(geo);
    PT = null; INIT.prayer(); track("prayer_geolocation", {});
  }, err => toast(err && err.code === 1 ? "لم يُسمح بالوصول إلى موقعك. اختر مدينتك من القائمة." : "تعذّر تحديد موقعك الآن. اختر مدينتك من القائمة."), { timeout: 10000 });
};
$("#pCity").onchange = e => { fitCity(); city = e.target.value === "geo" ? geoCity(store.get("geo", {}) || {}) : CITIES.find(c => c.id === e.target.value); if (!city) return; track("prayer_city", { city: city.name }); store.set("city", city.id); PT = null; $("#nextChip").hidden = true; if ($("#prayerBarText")) $("#prayerBarText").textContent = "مواقيت الصلاة"; $("#pTimes").textContent = "جارٍ تحميل المواقيت…"; $("#pDate").textContent = city.name; $("#pNext").textContent = "جارٍ التحميل…"; $("#pCount").textContent = ""; $("#pAt").textContent = ""; loadPrayer(true); };
/* Coordinates endpoint for every city (data.js carries real points): the
   by-city endpoint's meta coordinates are placeholders, and its name
   geocoding has returned a wrong time zone before. */
const ptUrl = (c, date) => `https://api.aladhan.com/v1/timings/${apiDate(date)}?latitude=${c.lat}&longitude=${c.lng}&method=${c.method}&school=${c.school || 0}`;
/* Rounded point + method in the key: moving (or a method change) must not
   serve another place's cached day. */
const ptKey = (c, date) => `pt:${c.id}:${date}:${(+c.lat).toFixed(2)},${(+c.lng).toFixed(2)}:m${c.method}:s${c.school || 0}`;
async function loadPrayer(render) {
  dropPlaceholderCoord();
  const selected = ensureCity(), day = cityDate(selected), request = ++prayerRequest, tomorrow = addDay(day);
  const url = date => ptUrl(selected, date), cacheKey = date => ptKey(selected, date);
  try {
    const [today, next] = await Promise.all([getJSON(url(day), cacheKey(day), 48), getJSON(url(tomorrow), cacheKey(tomorrow), 48).catch(() => null)]);
    /* Dec 27 (his screenshot): a partial timings payload left Maghrib/Isha as
       skeleton bars while the first three showed. Never accept a day missing
       any of the five; fall through to the cached-day fallback below. */
    if (!validTimings(today && today.data && today.data.timings)) throw new Error("partial timings");
    if (request !== prayerRequest || selected.id !== city.id) return;
    if (!PT || PT.day !== day) todayAgain();
    PT = { t: today.data.timings, next: next?.data?.timings || null,
      tz: (selected.id === "geo" && selected.tz) || today.data.meta.timezone || cityTZ(selected),
      hijri: today.data.date.hijri, greg: today.data.date.readable, day };
    /* One clock for the home screen: the hero date, the Friday state and the first paint all read this city's time zone (audit Dec 25, H3/H4). */
    store.set("cityTz", PT.tz);
    try { document.dispatchEvent(new CustomEvent("sakina:ptready", { detail: { tz: PT.tz } })); } catch (e) {}
    /* The qibla point is the city/device point we asked about, never the
       response meta (placeholder coordinates on the by-city endpoint). */
    if (isFinite(+selected.lat) && isFinite(+selected.lng)) store.set("prayerCoord", { id: selected.id, name: selected.name, lat: +selected.lat, lng: +selected.lng });
    try { const tm = k => { const [h, m] = String(today.data.timings[k] || "").split(":").map(Number); return h * 60 + m; }; const a = tm("Sunrise"), b = tm("Maghrib"); if (a > 0 && b > a) { store.set("dayWindow", { a, b }); updateAutoTheme(); } } catch (e) {}
    if (render || !$("#v-prayer").hidden) renderPrayer(); else tickPrayer();
  } catch(e) {
    if (request !== prayerRequest) return;
    /* Fallback (Dec 27): the strip must always show five times. Yesterday's or
       tomorrow's cached day for this city (a minute or two off), else the last
       scene times saved by home-polish, beats skeleton bars. Retry in a minute
       so the real day replaces the fallback by itself. */
    const subDay = d => { const [y, m, x] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, x - 1)).toISOString().slice(0, 10); };
    let fb = null;
    for (const d of [subDay(day), tomorrow]) { const c = store.get(cacheKey(d), null); if (c && c.d && c.d.data && validTimings(c.d.data.timings)) { fb = c.d.data; break; } }
    if (!fb) { const sc = store.get("sceneTimes", null);
      if (sc && sc.t && ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].every(k => sc.t[k] != null)) {
        const hm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
        fb = { timings: Object.fromEntries(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map(k => [k, hm(sc.t[k])])), meta: {}, date: {} };
      } }
    clearTimeout(ptTimer); ptTimer = setTimeout(() => loadPrayer(!$("#v-prayer").hidden), 60000);
    if (fb) {
      PT = { t: fb.timings, next: null, tz: (selected.id === "geo" && selected.tz) || (fb.meta && fb.meta.timezone) || cityTZ(selected),
        hijri: (fb.date && fb.date.hijri) || null, greg: (fb.date && fb.date.readable) || "", day, fallback: true };
      if (render || !$("#v-prayer").hidden) renderPrayer(); else tickPrayer();
      return;
    }
    PT = null; $("#nextChip").hidden = true;
    if (render) { $("#pTimes").innerHTML = `<div class="empty">تعذّر تحميل المواقيت. <button class="link-btn" id="ptRetry">إعادة المحاولة</button></div>`; $("#ptRetry").onclick = () => loadPrayer(true); }
  }
}
/* Another day on the prayer tab: the list alone shows it; the picture, the countdown and the home strip stay on today. */
const dayView = { off: 0, t: null, day: "", ask: 0 }, todayAgain = () => { dayView.off = 0; dayView.t = null; dayView.day = ""; dayView.ask++; };
function paintDays() {
  const b = $("#pDay"); if (!b || !PT) return;
  const n = dayView.off, d = dayView.day || PT.day;
  let date = ""; try { date = new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")); } catch (e) {}
  b.innerHTML = `<b>${n === 0 ? "النهارده" : n === 1 ? "بكرة" : n === -1 ? "امبارح" : n > 0 ? `بعد ${ard(n)} ${n < 11 ? "أيام" : "يوم"}`.replace("بعد ٢ أيام", "بعد يومين") : `من ${ard(-n)} ${-n < 11 ? "أيام" : "يوم"}`.replace("من ٢ أيام", "من يومين")}</b><span>${date}</span>`;
  b.classList.toggle("away", n !== 0); b.setAttribute("aria-label", n ? date + "، ارجع للنهارده" : "النهارده، " + date);
  $("#pPrev").disabled = n <= -30; $("#pFwd").disabled = n >= 30;
  const c = $("#pClock"), on = clock24(); c.setAttribute("aria-pressed", String(on)); c.textContent = on ? "١٢ ساعة" : "٢٤ ساعة"; c.setAttribute("aria-label", on ? "اعرض الوقت بنظام ١٢ ساعة" : "اعرض الوقت بنظام ٢٤ ساعة");
}
async function showDay(off) {
  if (!PT || Math.abs(off) > 30) return;
  const from = dayView.off, ask = ++dayView.ask, c = ensureCity(), day = addDay(PT.day, off);
  if (off === 0) { dayView.off = 0; dayView.t = null; dayView.day = ""; }
  else {
    let t = null;
    try { const j = await getJSON(ptUrl(c, day), Math.abs(off) < 2 ? ptKey(c, day) : null, 48); t = j && j.data && j.data.timings; } catch (e) {}
    if (ask !== dayView.ask) return;
    if (!validTimings(t)) { toast("تعذّر تحميل مواقيت اليوم ده. جرّب تاني"); return; }
    dayView.off = off; dayView.t = t; dayView.day = day;
  }
  renderPrayer();
  if (!reducedMotion()) $$("#pTimes .time").forEach((e, i) => { if (e.animate) e.animate([{ opacity: 0, transform: `translateX(${off > from ? -18 : 18}px)` }, { opacity: 1, transform: "none" }], { duration: 300, delay: i * 28, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" }); });
  track("prayer_day", { off });
}
$("#pPrev").onclick = () => showDay(dayView.off - 1);
$("#pFwd").onclick = () => showDay(dayView.off + 1);
$("#pDay").onclick = () => { if (dayView.off) showDay(0); };
$("#pClock").onclick = () => { store.set("clock24", !clock24()); renderPrayer(); track("prayer_clock", { h: clock24() ? 24 : 12 }); };
function renderPrayer() {
  if (!PT) { todayAgain(); loadPrayer(true); return; }
  const list = dayView.t || PT.t;
  const h = PT.hijri;
  /* Dec 26 design round: the city lives in the selector above the card only, so the pill carries the Hijri date alone. */
  $("#pDate").textContent = h ? `${ard(h.day)} ${h.month.ar} ${ard(h.year)} هـ` : city.name;
  const rp = window.SakinaReminders && window.SakinaReminders.getPreferences ? window.SakinaReminders.getPreferences() : null;
  const bellOn = k => !!(rp && rp.enabled && rp.prayers && rp.prayers[k] && "Notification" in window && Notification.permission === "granted");
  const friNow = dayView.off ? new Date(dayView.day + "T12:00:00Z").getUTCDay() === 5 : cityWeekday(PT.tz) === "Fri" || jumuahState(nowIn(PT.tz)) === "eve";
  $("#pTimes").innerHTML = PRAYERS.map(p => `<div class="time${p.minor ? " minor" : ""}" data-p="${p.k}"><b>${pName(p, friNow)}</b><span>${to12(list[p.k])}</span>${p.minor ? `<span class="p-bell p-sunmark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 17h18M7.5 17a4.5 4.5 0 0 1 9 0M12 6.5v2.5M5.6 9.6l1.6 1.6M18.4 9.6l-1.6 1.6"/></svg></span>` : `<button type="button" class="p-bell" data-pbell="${p.k}" aria-pressed="${bellOn(p.k)}" aria-label="تنبيه صلاة ${p.n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg></button>`}</div>`).join("");
  $("#pNote").textContent = `طريقة الحساب: ${{ 16: "دبي", 5: "الهيئة المصرية العامة للمساحة", 4: "أم القرى", 3: "رابطة العالم الإسلامي", 10: "قطر", 9: "الكويت", 23: "وزارة الأوقاف الأردنية", 21: "المغرب", 19: "الجزائر", 18: "تونس", 15: "لجنة رؤية الهلال العالمية", 2: "ISNA", 12: "فرنسا", 13: "ديانت تركيا", 17: "JAKIM ماليزيا" }[city.method] || ""}${city.school === 1 ? "، وتُحسب صلاة العصر بالمذهب الحنفي" : ""}. التاريخ الهجري بتقويم أم القرى. قد تختلف المواعيد دقيقة أو دقيقتين عن التقويم الرسمي.`;
  paintDays();
  tickPrayer();
}
/* Dec 24 (his ask): Friday is different. From Thursday's Maghrib to Friday's Maghrib, in the
   prayer city's own day, the page carries html.jumuah (data-jumuah "eve" or "day"), and on Friday
   itself the noon prayer reads «الجمعة» instead of «الظهر». */
function cityWeekday(tz) { try { return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: tz || undefined }).format(new Date()); } catch (e) { return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()]; } }
function jumuahState(now) {
  if (!PT || !PT.t || !PT.t.Maghrib) return "";
  const wd = cityWeekday(PT.tz), mg = mins(PT.t.Maghrib) * 60;
  return wd === "Fri" && now < mg ? "day" : wd === "Thu" && now >= mg ? "eve" : "";
}
const pName = (p, fri) => p.k === "Dhuhr" && fri ? "الجمعة" : p.n;
window.sakinaJumuah = () => { try { return PT ? jumuahState(nowIn(PT.tz)) : ""; } catch (e) { return ""; } };
function tickPrayer() {
  if (!PT) return;
  if (PT.day !== cityDate(city)) { PT = null; $("#nextChip").hidden = true; loadPrayer(!$("#v-prayer").hidden); return; }
  const now = nowIn(PT.tz);
  const order = PRAYERS.filter(p => !p.minor);
  let nx = order.find(p => mins(PT.t[p.k]) * 60 > now), tomorrow = false;
  if (!nx) { nx = order[0]; tomorrow = true; }
  if (tomorrow && !PT.next) { $("#nextChip").hidden = true; if (!$("#v-prayer").hidden) { $("#pNext").textContent = "صلاة الفجر"; $("#pCount").textContent = "—"; $("#pAt").textContent = "تعذّر تحميل موعد الغد"; } return; }
  const jm = jumuahState(now), fri = cityWeekday(PT.tz) === "Fri" && !tomorrow || jm === "eve";
  { const de = document.documentElement; de.classList.toggle("jumuah", !!jm); if ((de.dataset.jumuah || "") !== jm || !de.dataset.jumuahSeen) { de.dataset.jumuahSeen = "1"; if (jm) de.dataset.jumuah = jm; else delete de.dataset.jumuah; try { updateFridayReminder(); } catch (e) {} } }
  nx = Object.assign({}, nx, { n: pName(nx, fri) });
  const nextTime = tomorrow ? PT.next[nx.k] : PT.t[nx.k];
  let diff = tomorrow ? Math.max(0, secondsUntil(PT.tz, addDay(PT.day), nextTime)) : mins(nextTime) * 60 - now;
  const hh = Math.floor(diff / 3600), mm = Math.floor(diff % 3600 / 60), ss = diff % 60;
  /* No leading zero on the hours: an Arabic ٠ in front reads like a dot (his screenshot, Dec 24). */
  const cd = ard(`${hh ? hh + ":" : ""}${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`);
  if (!$("#v-prayer").hidden) {
    $("#pNext").textContent = "صلاة " + nx.n;
    $("#pCount").textContent = cd;
    $("#pAt").textContent = (tomorrow ? "غدًا " : "") + "الساعة " + to12(nextTime);
    /* Dec 24: the prayer tab's sky follows the next prayer, like the home scene. */
    /* Dec 26 design round: the card's sky follows the time of day itself, on the same stops as the home scene
       (night, fajr, rise, morn, noon, asr, gold, magh, dusk), read from this city's prayer times. */
    { const ph = $("#pHero"), n = now / 60, T = k => mins(PT.t[k] || "0:0");
      const F = T("Fajr"), R = T("Sunrise") > F ? T("Sunrise") : F + 80, D = T("Dhuhr"), A = T("Asr"), M = T("Maghrib"), I = T("Isha");
      const stops = [[F - 15, "fajr"], [R, "rise"], [R + 75, "morn"], [D, "noon"], [A, "asr"], [M - 25, "gold"], [M, "magh"], [M + (I - M) / 2, "dusk"], [I, "night"]];
      let sky = "night"; if (n >= F - 15 && n < I) for (const [t, k] of stops) if (n >= t) sky = k;
      if (ph && ph.dataset.sky !== sky) ph.dataset.sky = sky; }
    if (!dayView.off) $$("#pTimes .time").forEach(el => { const k = el.dataset.p; el.classList.toggle("next", k === nx.k && !tomorrow || (tomorrow && k === "Fajr"));
      el.classList.toggle("past", !tomorrow && mins(PT.t[k]) * 60 <= now); });
  }
  const bar = $("#prayerBarText");
  if (bar) {
    const left = Math.max(1, Math.ceil(diff / 60)), lh = Math.floor(left / 60), lm = left % 60;
    const inText = lh ? (lm ? `بعد ${ard(lh)} س و${ard(lm)} د` : `بعد ${ard(lh)} س`) : `بعد ${ard(lm)} د`;
    const barHtml = `<b>${nx.n}</b> ${inText} <span class="at">· ${tomorrow ? "غدًا " : ""}${to12(nextTime)}</span>`;
    if (bar.innerHTML !== barHtml) bar.innerHTML = barHtml;
    const pbar = $("#prayerBar");
    if (!pbar.dataset.live) {
      pbar.dataset.live = "1";
      // A soft breathing dot (set from JS so it stays out of the inlined critical CSS).
      const dot = pbar.querySelector(".dot");
      if (dot && dot.animate && !reducedMotion()) {
        dot.animate([{ opacity: .9, transform: "scale(1)" }, { opacity: .35, transform: "scale(.7)" }, { opacity: .9, transform: "scale(1)" }], { duration: 2400, iterations: Infinity, easing: "ease-in-out" });
      }
    }
    pbar.removeAttribute("aria-label");
  }
  /* home: the five prayers in one row, the next one marked (Dec 23) */
  const hp = $("#hubPrayers");
  if (hp) hp.dataset.now = (now / 60).toFixed(2);
  if (hp && PT.t.Sunrise && hp.dataset.rise !== String(PT.t.Sunrise).slice(0, 5)) hp.dataset.rise = String(PT.t.Sunrise).slice(0, 5);
  if (hp) hp.querySelectorAll(".hp").forEach(el => {
    /* After Isha the row shows tomorrow's Fajr, so it matches the line above it (his iPhone, Dec 25). */
    const k = el.dataset.p, t = el.querySelector("span"), raw = tomorrow && k === "Fajr" && PT.next && PT.next.Fajr ? PT.next.Fajr : PT.t[k], v = to12(raw);
    if (validHM(PT.t[k]) && el.dataset.t !== PT.t[k]) el.dataset.t = PT.t[k];
    if (validHM(raw) && t.textContent !== v) t.textContent = v;
    const nb = el.querySelector("b"), nm = k === "Dhuhr" ? (cityWeekday(PT.tz) === "Fri" || jm === "eve" ? "الجمعة" : "الظهر") : null;
    if (nb && nm && nb.textContent !== nm) nb.textContent = nm;
    el.classList.toggle("next", tomorrow ? k === "Fajr" : k === nx.k);
    el.classList.toggle("past", tomorrow ? k !== "Fajr" : mins(PT.t[k]) * 60 <= now);
  });
  const chip = $("#nextChip"); chip.hidden = false;
  const chipHtml = `<b>${nx.n}</b> ${to12(nextTime)}`;
  if (chip.innerHTML !== chipHtml) chip.innerHTML = chipHtml;
}
$("#nextChip").onclick = () => { location.hash = "#prayer"; };
/* per-prayer bell (Dec 23) */
$("#pTimes").addEventListener("click", async e => {
  const b = e.target.closest("[data-pbell]"); if (!b) return;
  const R = window.SakinaReminders; if (!R || !R.setPrayer) { toast("ثانية واحدة وجرّب تاني"); return; }
  const want = b.getAttribute("aria-pressed") !== "true";
  const r = await R.setPrayer(b.dataset.pbell, want);
  if (r !== null && r !== undefined) b.setAttribute("aria-pressed", String(!!r));
});
// Prayer UI ticks are display-only (notifications live in reminders.js / the SW), so they pause
// while the page is hidden; the visibilitychange handler below refreshes on return.
setInterval(() => { if (!document.hidden && !$("#v-prayer").hidden) tickPrayer(); }, 1000);
setInterval(() => { if (!document.hidden) tickPrayer(); }, 30000);
/* Back from a locked phone or another app: catch up at once (a new day after midnight, a passed prayer). */
document.addEventListener("visibilitychange", () => { if (!document.hidden) try { tickPrayer(); } catch (e) {} });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (!PT || PT.day !== cityDate(ensureCity())) loadPrayer(!$("#v-prayer").hidden); else tickPrayer(); } });

/* sadaqa: play Al-Fatiha */
$("#fatihaBtn").onclick = () => {
  const it = { kind: "file", key: "fatiha:sadaqa", title: "سورة الفاتحة", sub: "على أرواح فؤاد ومحاسن ونادية وأحمد", eyebrow: "صدقة جارية",
    url: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/001.mp3" };
  if (P.cur && P.cur.key === it.key) { toggle(); return; }
  play(it); toast("رحمهم الله وجعلها في ميزان حسناتهم");
};

/* =========================================================
   APP CHROME
   ========================================================= */
const themeSchedule = $("#themeSchedule"), reduceMotion = $("#reduceMotion");
/* Auto is the default for anyone who has not picked a theme by hand. */
const themeMode = () => store.get("themeMode", store.get("theme", null) ? "manual" : "time");
function updateAutoTheme() {
  if (themeMode() !== "time") return;
  /* Dec 25 (his yes): Auto is paper from Shurooq and night after Maghrib, by the chosen city's times
     (saved when prayer times load). */
  /* row 126 (Dec 30): until the city's times are known, the same hours as the first paint (06:00 to 17:45), never the phone's setting */
  const d = new Date(), n = d.getHours() * 60 + d.getMinutes(), sw = store.get("dayWindow", null), w = sw && sw.a > 0 && sw.b > sw.a ? sw : { a: 360, b: 1065 };
  const theme = n >= w.a && n < w.b ? "light" : "dark";
  if (document.documentElement.dataset.theme !== theme) { document.documentElement.classList.add("theme-anim"); setTimeout(() => document.documentElement.classList.remove("theme-anim"), 450); }
  document.documentElement.dataset.theme = theme;
}
themeSchedule.value = themeMode() === "time" ? "time" : "manual";
reduceMotion.checked = !!store.get("reduceMotion", false);
themeSchedule.onchange = () => {
  store.set("themeMode", themeSchedule.value);
  if (themeSchedule.value === "time") { document.documentElement.classList.add("theme-anim"); setTimeout(() => document.documentElement.classList.remove("theme-anim"), 450); updateAutoTheme(); }
  else { const saved = store.get("theme", null); if (saved) document.documentElement.dataset.theme = saved; else delete document.documentElement.dataset.theme; }
};
reduceMotion.onchange = () => {
  store.set("reduceMotion", reduceMotion.checked);
  if (reduceMotion.checked) document.documentElement.dataset.motion = "reduce"; else delete document.documentElement.dataset.motion;
};
setInterval(() => { if (!document.hidden) updateAutoTheme(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) updateAutoTheme(); });
$("#themeBtn").onclick = () => { const r = document.documentElement;
  const dark = r.dataset.theme ? r.dataset.theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
  r.classList.add("theme-anim"); setTimeout(() => r.classList.remove("theme-anim"), 450);
  r.dataset.theme = dark ? "light" : "dark"; store.set("theme", r.dataset.theme);
  store.set("themeMode", "manual"); themeSchedule.value = "manual";
};

let deferred = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => { if (!deferred) return; deferred.prompt(); const choice = await deferred.userChoice; track("pwa_install", { outcome: choice && choice.outcome ? choice.outcome : "unknown" }); deferred = null; $("#installBtn").hidden = true; };
if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) { let hadController = !!navigator.serviceWorker.controller; /* the update message lives in ux-enhancements.js alone (one prompt, then «تم التحديث») */ navigator.serviceWorker.addEventListener("controllerchange", () => { hadController = true; }); const registerSw = () => navigator.serviceWorker.register("sw.js").then(reg => { if (window.sakinaWatchSw) window.sakinaWatchSw(reg); }).catch(e => { if (window.sakinaReportError) window.sakinaReportError("sw_register", e && e.message, "sw.js", 0); }); if (document.readyState === "complete") registerSw(); else addEventListener("load", registerSw, { once: true }); }

/* Keep the skip link within the current section instead of changing the route. */
$(".skip-link").addEventListener("click", e => { e.preventDefault(); const main = $("#main"); main.setAttribute("tabindex", "-1"); main.focus(); main.scrollIntoView({ block: "start" }); });

/* Phase C deep links: a shared URL restores what was shared on open.
     /?station=cairo#radio            live station (cairo/riyadh/makkah/sharjah/roqiah)
     /?radio=<id>#radio               reciter radio stream (mp3quran radios id)
     /?reciter=<id>&moshaf=<id>&surah=<1-114>&t=<seconds>#quran
   The item is cued in the player (meta + capsule + highlighted row) but not
   autoplayed — browsers block that without a gesture, and loading a long
   surah file unasked wastes data. Pressing play starts it, seeking to t.
   Unknown ids are ignored and the app boots normally. */
const deepLink = (() => {
  const q = new URLSearchParams(location.search);
  const t = Number(q.get("t"));
  const link = {
    station: q.get("station") || "",
    radio: q.get("radio") || "",
    reciter: Number(q.get("reciter")) || 0,
    moshaf: Number(q.get("moshaf")) || 0,
    surah: Number(q.get("surah")) || 0,
    /* a short set of surahs to play in order, e.g. the bedtime pair: ?reciter=123&moshaf=123&surahs=32,67 */
    surahs: (q.get("surahs") || "").split(",").map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 114).slice(0, 20),
    t: isFinite(t) && t > 0 && t <= 86400 ? Math.floor(t) : 0,
    /* Dec 27 (row 62): the sleep page's buttons open the sleep screen, with a timer already chosen when the link has one */
    sleep: q.has("sleep") ? ([15, 30, 45, 60, 90, -1].includes(Number(q.get("sleep"))) ? Number(q.get("sleep")) : 0) : null
  };
  link.view = link.reciter || link.surah || link.surahs.length ? "quran"
    : link.station || link.radio ? "radio" : "";
  if (link.view) {
    const url = new URL(location.href);
    url.hash = link.view;
    history.replaceState(history.state, "", url);
  }
  return link;
})();
/* Coming back from a content page while something was playing there: the
   same item resumes in the app player (one tap where autoplay is blocked). */
function takeHandoff() {
  let h = null;
  try { h = JSON.parse(sessionStorage.getItem("sakina:handoff")); sessionStorage.removeItem("sakina:handoff"); } catch (e) {}
  if (!h || !/^https:\/\//.test(h.src || "") || Date.now() - (+h.at || 0) > 90e3 || P.cur) return;
  if (String(h.from || "").split("#")[0] === location.pathname) return;
  const it = { kind: h.live ? "live" : "file", key: "handoff:" + h.src, title: h.title || "التلاوة", sub: h.sub || "سكينة قرآن", eyebrow: "تابع الاستماع", url: h.src, seekAt: h.live ? 0 : +h.t || 0 };
  if (Number.isFinite(+h.rec) && h.rec !== null && h.rec !== "") it.rec = +h.rec;
  play(it, [it], 0);
  setTimeout(() => { if (P.cur === it && !P.want) toast("اضغط تشغيل لتكمل «" + it.title + "»"); }, 900);
  if (window.sakinaAudioWatch) window.sakinaAudioWatch(audio, { content_type: h.live ? "radio" : "audio", item_name: it.title, handoff: true, from_page: h.from || "" });
}
function cueDeepLink(it, queue, qi) {
  // A fresh session hides the player until an explicit selection. A shared track is already selected.
  document.body.classList.remove("player-idle");
  P.cur = it; P.queue = queue || [it]; P.qi = qi || 0; P.want = false;
  try { document.dispatchEvent(new CustomEvent("sakina:trackchange")); } catch (e) {}
  store.set("lastItem", it);
  setMeta(it);
  $("#capSub").textContent = "اضغط للتشغيل · " + spName(it.sub);
  paint("idle");
  toast("تم تجهيز «" + it.title + "»" +
    (it.seekAt ? " من " + fmt(it.seekAt) : "") + " — اضغط تشغيل");
  track("deep_link_open", { item_name: it.title, has_timestamp: !!it.seekAt });
}
/* Share bridge for ux-enhancements.js: the actual current item + position,
   not whatever localStorage last held. */
window.sakinaPlayerState = () => ({
  item: P.cur || store.get("lastItem", null),
  current: !!P.cur,
  time: P.cur && P.cur.kind === "file" ? audio.currentTime : 0
});

/* Bridge for sakina-tools.js (mushaf overlay, ayah search, memorising
   repeat, daily wird, tasbih, qibla, ayah images). The tools reuse this one
   player, so whatever they start shows in the mini player and the sheet. */
const HUSARY_SERVER = "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/";
function surahQueue(n, opts) {
  opts = opts || {}; n = +n;
  if (!(n >= 1 && n <= 114)) return null;
  let q = opts.husary ? null : store.get("lastQueue", null);
  const ok = !!(q && /^https:\/\//.test(q.server || "") && Array.isArray(q.list) && q.list.includes(n));
  if (!ok) q = { moshaf: 0, rec: null, recName: "محمود خليل الحصري", server: HUSARY_SERVER, files: null, list: Array.from({ length: 114 }, (_, i) => i + 1), names: {} };
  const lastIt = store.get("lastItem", null);
  const eyebrow = ok && lastIt && lastIt.moshaf === q.moshaf ? lastIt.eyebrow || "" : "حفص عن عاصم";
  const name = x => SUWAR[x] || (q.names && q.names[x]) || (opts.names && opts.names[x - 1]) || ard(x);
  const mk = x => ({ kind: "file", key: "q:" + (q.moshaf || "husary") + ":" + x, title: "سورة " + name(x), sub: q.recName, eyebrow,
    url: surahUrl(q.server, q.files, x), rec: q.rec, moshaf: q.moshaf || undefined, n: x });
  /* Already playing this surah (from any reciter list): reuse that item. */
  if (!opts.husary && P.cur && P.cur.kind === "file" && surahNumOf(P.cur) === n && audio.getAttribute("src")) return { item: P.cur, current: true };
  const i = q.list.indexOf(n);
  return { item: mk(n), queue: q.list.map(mk), i };
}
function playSurahN(n, opts) {
  opts = opts || {};
  const s = surahQueue(n, opts); if (!s) return;
  if (s.current || (P.cur && P.cur.key === s.item.key && audio.getAttribute("src"))) {
    if (opts.atMs != null) { try { audio.currentTime = Math.max(0, opts.atMs / 1000); } catch (e) {} if (!P.want) toggle(); return; }
    toggle(); return;
  }
  if (opts.atMs != null) s.queue[s.i].seekAt = Math.max(0.01, opts.atMs / 1000);
  play(s.queue[s.i], s.queue, s.i);
}
const toolWatchers = new Set();
const notifyTools = () => toolWatchers.forEach(f => { try { f(); } catch (e) { toolWatchers.delete(f); } });
["play", "playing", "pause", "ended", "waiting", "error"].forEach(ev => audio.addEventListener(ev, notifyTools));
document.addEventListener("sakina:trackchange", notifyTools);
window.sakinaApp = {
  alternateAudio(url) {
    const prefix = Object.keys(ALT_SOURCES).find(k => url.startsWith(k));
    return prefix ? ALT_SOURCES[prefix] + url.slice(prefix.length) : "";
  },
  store, toast, ard, esc, track,
  audio,
  playSurah: playSurahN,
  playItems: (list, i) => { if (list && list[i]) play(list[i], list, i); },
  surahItem: (n, opts) => { const s = surahQueue(n, opts); return s ? s.item : null; },
  toggle,
  pause: () => { if (P.want) stop(); },
  resume: () => { if (!P.want && P.cur) toggle(); },
  info: () => { const it = P.cur; return { item: it, n: surahNumOf(it), playing: !!(it && P.want), state: P.state, retries: P.retries, recName: it ? it.sub || "" : "", gap: { lastGapMs, switches: sbSwitches, standby: !!sbArmedFor, covered: sbAudible, nextPreloaded, connectMs: lastConnectMs } }; },
  onChange: f => { toolWatchers.add(f); return () => toolWatchers.delete(f); },
  loadPlayerText, loadQuranFont,
  openSheet: () => openSheet(true),
  /* the home search (sakina-tools.js) lists the reciters and opens one in «اقرأ واستمع» */
  reciters: () => {
    if (RECITERS.length) return RECITERS;
    /* before «اقرأ واستمع» has opened: the list warmed on home (c:reciters), Hafs only, as there */
    try { const c = store.get("c:reciters", null), l = c && (c.reciters || (c.d && c.d.reciters));
      if (Array.isArray(l)) return l.filter(x => (x.moshaf || []).some(isHafsMoshaf)).map(x => ({ id: x.id, name: String(x.name).trim() })).concat(CUSTOM_RECITERS.map(x => ({ id: x.id, name: x.name, aliases: x.aliases }))); } catch (e) {}
    return CUSTOM_RECITERS.map(x => ({ id: x.id, name: x.name, aliases: x.aliases }));
  },
  openReciter: id => { if (location.hash !== "#quran") location.hash = "#quran";
    let tries = 0; const go = () => { if (RECITERS.some(x => x.id === id)) openReciter(id); else if (++tries < 80) setTimeout(go, 100); }; setTimeout(go, 60); },
  surahStartPage: SURAH_START_PAGE,
  suwar: () => SUWAR,
  /* one surah with one reciter, as the reciter cards choose the recording (living.js: «تلاوة اليوم») */
  recItem: (id, n) => { const q = recSurah(id, n); return q ? q.queue[q.i] : null; },
  playRec: (id, n) => { const q = recSurah(id, n); if (!q) return; if (P.cur && P.cur.key === q.queue[q.i].key) { toggle(); return; } play(q.queue[q.i], q.queue, q.i); },
  isFav: isFavorite,
  toggleFav: (kind, id) => { toggleFavorite(kind, id); try { refreshShelves(); renderRecs(); } catch (e) {} }
};
function recSurah(id, n) {
  const r = RECITERS.find(x => x.id === id); if (!r || !r.moshaf) return null;
  const m = r.moshaf.filter(x => x.list.includes(n)).sort((a, b) => (b.list.length - a.list.length) || ((b.type === "مرتل") - (a.type === "مرتل")))[0]; if (!m) return null;
  return { queue: m.list.map(x => suraItem(m, r, x)), i: m.list.indexOf(n) };
}
/* Release v1 (performance): on the home view the tools (search, wird, saved list) load when the
   browser is idle, not on the critical path; any other view, or leaving home, loads them at once. */
{ let toolsOn = false;
  const loadTools = () => { if (toolsOn) return; toolsOn = true;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/sakina-tools.css?v=2c116ef8"; document.head.appendChild(l);
    const t = document.createElement("script"); t.src = "/sakina-tools.js?v=af7a2dc4"; t.async = true; document.head.appendChild(t); };
  const onHome = !location.hash || location.hash === "#radio";
  if (!onHome) loadTools();
  else { (window.requestIdleCallback || (f => setTimeout(f, 2500)))(loadTools, { timeout: 4000 });
    addEventListener("hashchange", loadTools, { once: true });
    ["pointerdown", "keydown"].forEach(ev => addEventListener(ev, loadTools, { once: true, passive: true })); } }
/* Home hub: ayah of the day, short clips, listener counts (markup is in index.html). */
if (document.getElementById("hubClips")) { const h = document.createElement("script"); h.src = "/home-hub.js?v=572f15e8"; h.async = true; document.head.appendChild(h); }
/* Motion layer (Dec 24): rise-in on scroll, pointer light, player-bar life and swipe (motion.js). */
{ const m = document.createElement("script"); m.src = "/motion.js?v=cebaf6e5"; m.async = true; document.head.appendChild(m); }
/* Row 161: «تلاوة اليوم», the recited ayah in the small player (living.js), once the browser is idle. */
{ const go = () => { const m = document.createElement("script"); m.src = "/living.js?v=d03dcee2"; m.async = true; document.head.appendChild(m); }; (window.requestIdleCallback || (f => setTimeout(f, 1800)))(go, { timeout: 3500 }); }
/* Home and player polish (Dec 24): player close, install card, Friday sunnahs, folded tafsir, first-paint scene (home-polish.js). */
{ const m = document.createElement("script"); m.src = "/home-polish.js?v=99a39de1"; m.async = true; document.head.appendChild(m); }
/* Seasons: Rajab/Sha'ban/Ramadan card in the adhkar tab, home ring, Ramadan theme (season.js). */
{ const s = document.createElement("script"); s.src = "/season.js?v=88a0a12b"; s.async = true; document.head.appendChild(s); }

/* boot */
/* Don't force "#radio" into a clean URL: radio is the default view, so a
   fresh visit to https://sakinaquran.net/ stays clean. Opening the site always
   lands on home (his word, Dec 25): the last tab is no longer restored, and
   «كمّل القراءة» on home takes you back to where you stopped. */
route();
const savedLast = store.get("lastItem", null);
const lastSt = savedLast && /^st:/.test(savedLast.key || "") ? STATIONS.find(s => "st:" + s.id === savedLast.key) : null;
const last = lastSt ? stationItem(lastSt) : savedLast;
/* (row 64) a surah saved before the names were unified gets the site's own name back */
if (last && last.kind === "file" && /^q:[^:]+:(\d+)$/.test(last.key || "") && SUWAR[+RegExp.$1]) last.title = "سورة " + SUWAR[+RegExp.$1];
if (last) { P.cur = null; setMeta(last); $("#capSub").textContent = spName(last.sub); }
else document.body.classList.add("player-idle");
if (!last || last.kind !== "live") { const s = STATIONS.find(x => x.id === store.get("lastStation", "cairo")) || STATIONS[0];
  $("#heroEyebrow").textContent = "بث مباشر · " + s.tag; $("#heroTitle").textContent = s.full; $("#heroSub").textContent = s.note; }
paint("idle");
if (deepLink.station) {
  const s = STATIONS.find(x => x.id === deepLink.station);
  if (s) { store.set("lastStation", s.id); cueDeepLink(stationItem(s)); }
} else if (!deepLink.reciter) takeHandoff();
if (deepLink.sleep != null) { let tries = 0; const go = () => { if (window.sakinaSleepScreen) window.sakinaSleepScreen({ timer: deepLink.sleep || null }); else if (++tries < 60) setTimeout(go, 150); }; go(); }
idle(() => { loadPrayer(false); });
})();


/* Light haptic tick on Android for app-like taps (no-op elsewhere). */
document.addEventListener("click", e => {
  if (!navigator.vibrate || document.documentElement.dataset.motion === "reduce") return;
  if (e.target.closest(".fav-btn, .pb, #heroBtn, .tabs-bottom a, .rail-item, [data-st]")) { try { navigator.vibrate(8); } catch (err) {} }
}, { passive: true });

/* Reveal on scroll where the browser has no scroll-driven animations (iPhone Safari, Dec 23):
   cards fade up once as they come into view. Only cards below the first screen are hidden first,
   so nothing already on screen blinks, and nothing stays hidden if the observer never fires. */
(function revealOnScroll() {
  const de = document.documentElement;
  if (!("IntersectionObserver" in window)) return; /* every browser now, once per card (audit Dec 25, H2) */
  if (de.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const SEL = "#stations .station-fav, .hub-row, .hub-rail>.hub-rec, .discover-card, .dc, .friday-card, .home-section, .seo-content .box, .seo-content .grid>a, .rec-card, .season-card";
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px 320px 0px", threshold: 0.01 });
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
/* row 36 (Dec 31, one source for the bottom bar height): on the app this is the one writer of --dock-h (motion.js had a
   second one with another formula and the two overwrote each other; it now only serves article pages). Same values the
   page ended with before: the bar's height + 8 while it shows, 0 while it is hidden. Writes only on a change. */
(function dockFit() {
  var d = document.getElementById("dock"); if (!d || !window.ResizeObserver) return;
  var root = document.documentElement, last = "";
  function fit() {
    var cs = getComputedStyle(d), h = d.getBoundingClientRect().height;
    var v = cs.display !== "none" && cs.visibility !== "hidden" && h > 20 ? Math.round(h + 8) + "px" : "0px";
    if (v !== last) { last = v; root.style.setProperty("--dock-h", v); }
  }
  new ResizeObserver(fit).observe(d);
  new MutationObserver(fit).observe(d, { attributes: true, attributeFilter: ["class", "hidden", "style"] });
  addEventListener("resize", fit, { passive: true });
  fit();
})();
/* Player tools (Dec 27): the tools bar knows how many tools show, so five sit in one row and no tool is ever left alone
   on a row of its own (CSS reads data-n). */
(() => {
  const sheetEl = document.getElementById("sheet"); if (!sheetEl) return;
  let bar = null, t = 0;
  const attach = () => {
    bar = sheetEl.querySelector(".sk-actions"); if (!bar || bar.dataset.nWatch) return !!bar; bar.dataset.nWatch = "1";
    new MutationObserver(() => { if (!t) t = requestAnimationFrame(set); }).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });
    set(); return true;
  };
  const set = () => { t = 0; if (!bar && !attach()) return; const n = [...bar.children].filter(e => !e.hidden && getComputedStyle(e).display !== "none").length; if (bar.dataset.n !== String(n)) bar.dataset.n = n; };
  /* the tools bar is built later (ui-refresh.js), so watch the sheet until it appears, and its state after that */
  new MutationObserver(() => { if (!bar) attach(); if (!t) t = requestAnimationFrame(set); }).observe(sheetEl, { childList: true, subtree: !bar, attributes: true, attributeFilter: ["hidden", "data-kind", "class"] });
  attach();
})();
