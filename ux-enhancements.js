"use strict";
(() => {
  if (window.__sakinaUxEnhancements) return;
  window.__sakinaUxEnhancements = true;

  const $ = s => document.querySelector(s);
  const track = (name, params) => { try { if (window.sakinaTrack) window.sakinaTrack(name, params || {}); } catch (e) {} };
  const read = (key, fallback) => { try { const v = localStorage.getItem("sakina:" + key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem("sakina:" + key, JSON.stringify(value)); } catch (e) {} };
  let wakeLock = null;
  let wakeWanted = false;
  let reloadOnControllerChange = false;

  function addStyles() {
    if ($("#sakinaUxStyles")) return;
    const s = document.createElement("style");
    s.id = "sakinaUxStyles";
    s.textContent = `
      .sakina-ux-toast{position:fixed;z-index:100006;left:50%;bottom:calc(var(--dock-h,76px) + 16px + env(safe-area-inset-bottom));transform:translate(-50%,18px);opacity:0;pointer-events:none;background:#10251f;color:#fff;border:1px solid rgba(226,184,92,.38);border-radius:999px;padding:10px 16px;font:13px "Readex Pro",system-ui,sans-serif;transition:.2s ease;max-width:92vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl}.sakina-ux-toast.show{opacity:1;transform:translate(-50%,0)}
      .sakina-ux-update{position:fixed;z-index:100007;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));width:calc(100% - 28px);max-width:520px;margin:0;box-sizing:border-box;background:#0c211c;color:#fff;border:1px solid rgba(226,184,92,.38);border-radius:18px;padding:14px 15px;box-shadow:0 18px 48px rgba(0,0,0,.34);font:13px "Readex Pro",system-ui,sans-serif;direction:rtl}.sakina-ux-update b{display:block;font-size:15px;margin-bottom:4px}.sakina-ux-update p{margin:0;color:#cfdbd7;line-height:1.65}.sakina-ux-update-actions{display:flex;gap:8px;margin-top:11px}.sakina-ux-update button,.sakina-ux-action{border:0;border-radius:11px;padding:9px 12px;min-height:44px;font:inherit;cursor:pointer}.sakina-ux-update .primary,.sakina-ux-action.primary{background:#e2b85c;color:#12251f;font-weight:700}.sakina-ux-update .secondary,.sakina-ux-action.secondary{background:rgba(255,255,255,.09);color:#fff;border:1px solid rgba(255,255,255,.12)}
      .sakina-continue{margin:10px 0 18px;border:1px solid rgba(226,184,92,.2);background:rgba(226,184,92,.06);border-radius:16px;padding:13px 14px;display:flex;align-items:center;gap:12px;direction:rtl}.sakina-continue-copy{flex:1;min-width:0}.sakina-continue small{display:block;opacity:.7;margin-bottom:3px}.sakina-continue b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sakina-continue span{display:block;font-size:12px;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sakina-continue button{flex:0 0 auto}
      .sakina-player-tools{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:12px 0}.sakina-player-tools button,.sakina-reader-tools button{border:1px solid rgba(226,184,92,.25);background:rgba(255,255,255,.05);color:inherit;border-radius:11px;padding:9px 12px;min-height:44px;font:inherit;cursor:pointer}.sakina-reader-tools{display:flex;justify-content:flex-start;gap:8px;flex-wrap:wrap;margin:10px 0 16px}.sakina-reader-tools button.on{background:#e2b85c;color:#12251f;border-color:#e2b85c}
      body[data-active-view="quran"] #sakinaContinue{display:none!important}
      .sakina-continue.playing{border-color:rgba(226,184,92,.55);background:rgba(226,184,92,.12)}
      .sakina-continue.playing small{color:#7fc8a0;opacity:1;font-weight:700}
      .sakina-history-item[aria-pressed="true"]{border-color:rgba(226,184,92,.55);background:rgba(226,184,92,.1)}
      .sakina-history{margin-top:14px;border-top:1px solid rgba(255,255,255,.08);padding-top:12px}.sakina-history summary{cursor:pointer;font-size:13px;opacity:.85;min-height:44px;display:flex;align-items:center}.sakina-history-list{display:grid;gap:7px;margin-top:9px}.sakina-history-item{width:100%;text-align:right;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035);color:inherit;border-radius:10px;padding:8px 10px;font:inherit;cursor:pointer}.sakina-history-item b,.sakina-history-item small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sakina-history-item small{opacity:.65;margin-top:2px}
    `;
    document.head.appendChild(s);
  }

  function toast(message) {
    addStyles();
    let t = $("#sakinaUxToast");
    if (!t) { t = document.createElement("div"); t.id = "sakinaUxToast"; t.className = "sakina-ux-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = message; t.classList.add("show"); clearTimeout(t._timer); t._timer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function currentItem() {
    const stored = read("lastItem", null) || {};
    const title = ($("#shTitle") && $("#shTitle").textContent.trim()) || stored.title || document.title.replace(/\s*\|.*$/, "");
    const sub = ($("#shSub") && $("#shSub").textContent.trim()) || stored.sub || "سكينة قرآن";
    const audio = $("#audio");
    return { ...stored, title, sub, url: stored.url || (audio && audio.currentSrc) || "", at: Date.now() };
  }

  function addHistory() {
    const audio = $("#audio");
    if (!audio || audio.paused) return;
    const item = currentItem();
    if (!item.key && !item.url) return;
    const list = read("history", []);
    const id = item.key || item.url;
    const next = [item, ...list.filter(x => (x.key || x.url) !== id)].slice(0, 8);
    write("history", next);
    renderHistory();
    renderContinue();
  }

  function findPlayable(item) {
    if (!item) return null;
    if (item.key) {
      try { const el = document.querySelector(`[data-key="${CSS.escape(String(item.key))}"]`); if (el) return el; } catch (e) {}
    }
    return null;
  }

  function resumeItem(item, source) {
    /* Preferred path: app-core plays the stored item directly (queue + saved
       position restored). The old DOM-click path dead-ended whenever the
       surah row was not rendered (reciter list closed) and the item was not
       the most recent one. */
    if (window.sakinaResume && window.sakinaResume(item)) {
      track("resume_listening", { item_name: item.title || "", source: source || "history" });
      return true;
    }
    const el = findPlayable(item);
    if (el) { el.click(); track("resume_listening", { item_name: item.title || "", source: source || "history" }); return true; }
    const last = read("lastItem", null);
    if (last && item && (last.key || last.url) === (item.key || item.url)) {
      const cap = $("#capBtn");
      if (cap) { cap.click(); return true; }
    }
    toast("تعذّر استكمال هذه التلاوة الآن");
    return false;
  }

  function playerNow() {
    const audio = $("#audio");
    const state = window.sakinaPlayerState ? window.sakinaPlayerState() : null;
    return { audio, item: state && state.current ? state.item : null,
      playing: !!(audio && !audio.paused), time: audio ? audio.currentTime : 0 };
  }
  function renderContinue() {
    const main = $("#main");
    if (!main) return;
    const item = read("lastItem", null);
    const now = playerNow();
    const mine = !!(item && now.item && item.key && now.item.key === item.key);
    const pos = mine && now.time > 5 ? now.time
      : item && item.url ? Number(read("pos:" + item.url, 0) || 0) : 0;
    /* Re-render in place instead of bailing when a card exists: the old card
       kept pointing at whatever was last when it first appeared, so after
       playing something else "متابعة" resumed (or paused) the wrong item. */
    let card = $("#sakinaContinue");
    if (!item || item.kind !== "file" || !item.url || pos <= 5) { if (card) card.remove(); return; }
    addStyles();
    if (!card) {
      card = document.createElement("div");
      card.id = "sakinaContinue"; card.className = "sakina-continue";
      card.innerHTML = `<span class="kc-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.6"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.6"/></svg></span><div class="sakina-continue-copy"><small></small><b></b><span></span></div><button class="sakina-ux-action primary kc-go" type="button">متابعة</button>`;
      /* Read lastItem fresh on tap, never the render-time closure. While
         this item is playing the tap pauses it — sakinaResume() alone is
         a deliberate no-op for the playing item, which made this card
         look dead («متابعة» that does nothing) in every view. */
      card.querySelector("button").addEventListener("click", () => {
        const fresh = read("lastItem", null), n = playerNow();
        if (fresh && n.playing && n.item && n.item.key === fresh.key) {
          const cap = $("#capBtn"); if (cap) cap.click(); return;
        }
        resumeItem(fresh, "continue_card");
      });
      /* Dec 24 (his ask): only on the home, right under the scene, not on every page. */
      const home = $("#v-radio"), hub = home && home.querySelector(".hub"); if (hub) hub.insertAdjacentElement("afterend", card); else { card = null; return; }
    }
    /* Dec 24 (his words): «كمّل الاستماع» with the same reciter, from the same second. */
    const AR = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
    const mins = Math.floor(pos / 60), secs = Math.floor(pos % 60), at = AR(mins) + ":" + AR(String(secs).padStart(2, "0"));
    const playing = mine && now.playing;
    card.querySelector("b").textContent = item.title || "التلاوة الأخيرة";
    card.classList.toggle("playing", playing);
    card.querySelector("small").textContent = playing ? "يُشغَّل الآن" : "استماع";
    card.querySelector(".sakina-continue-copy span").textContent = (item.sub ? item.sub + " · " : "") +
      at;
    const btn = card.querySelector("button");
    btn.textContent = playing ? "إيقاف" : "متابعة";
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", (playing ? "إيقاف " : "كمّل الاستماع إلى ") + (item.title || "التلاوة الأخيرة") + (item.sub ? " بصوت " + item.sub : "") + (playing ? "" : " من " + at));
  }

  function renderHistory() {
    const sheet = $("#sheet");
    if (!sheet) return;
    let box = $("#sakinaHistory");
    if (!box) {
      box = document.createElement("details"); box.id = "sakinaHistory"; box.className = "sakina-history";
      box.innerHTML = `<summary>الاستماع الأخير</summary><div class="sakina-history-list"></div>`;
      /* open by default: the last three listens are in view under the controls, not behind a closed title */
      box.open = true;
      sheet.appendChild(box);
    }
    const now = playerNow();
    /* what is playing now is already on screen above, so the list shows the ones before it */
    /* matched by key, else by address, else by title and line, so an older saved entry of the same station or surah is left out too */
    const same = (a, b) => !!(a && b) && ((a.key && b.key) ? a.key === b.key : (a.url && b.url) ? a.url.split("?")[0] === b.url.split("?")[0] : (a.title === b.title && (a.sub || "") === (b.sub || "")));
    const seen = new Set();
    const list = read("history", []).filter(item => {
      if (now.item && (same(item, now.item) || (item.title && item.title === now.item.title && (item.sub || "") === (now.item.sub || "")))) return false;
      const id = (item.title || "") + "|" + (item.sub || ""); if (seen.has(id)) return false; seen.add(id); return true; });
    const body = box.querySelector(".sakina-history-list"); body.textContent = "";
    list.slice(0, 3).forEach(item => {
      const b = document.createElement("button"); b.type = "button"; b.className = "sakina-history-item";
      const mine = !!(now.item && item.key && now.item.key === item.key);
      const playing = mine && now.playing;
      b.setAttribute("aria-pressed", String(playing));
      const title = document.createElement("b"); title.textContent = item.title || "تلاوة";
      const sub = document.createElement("small");
      const nm = String(item.sub || "").replace(/(^|[\s،·(])عبد(?=ال)/g, "$1عبد "); /* row 84: «عبد الباسط» with its space */
      sub.textContent = playing ? "يُشغَّل الآن · " + nm : nm;
      b.append(title, sub);
      b.addEventListener("click", () => {
        const n = playerNow();
        if (n.playing && n.item && item.key && n.item.key === item.key) {
          const cap = $("#capBtn"); if (cap) cap.click(); return;
        }
        resumeItem(item);
      });
      body.appendChild(b);
    });
    box.hidden = list.length === 0;
  }

  /* Phase C deep-link share: share what is actually playing, not the
     homepage. Stations and reciter/surah pairs with an SEO page share that
     page's URL; everything else shares an app deep link that app-core.js
     restores on open (?station= / ?radio= / ?reciter=&moshaf=&surah=).
     A file position >= 5s rides along as ?t=<seconds> and seeks on load. */
  const STATION_PAGES = { cairo: "cairo", riyadh: "riyadh", makkah: "makkah", sharjah: "sharjah", roqiah: "ruqyah" };
  function shareBaseKey(url) {
    const m = String(url || "").match(/^https:\/\/cdn\.mp3quran\.net\/audio\/([^/]+)\//);
    if (m) return "cdn:" + m[1];
    const i = String(url || "").lastIndexOf("/");
    return i >= 0 ? String(url).slice(0, i + 1) : "";
  }
  function shareData(source) {
    const origin = location.origin;
    if (source === "reader") {
      return { title: "سكينة قرآن", text: "سكينة قرآن — المصحف الإلكتروني", url: origin + "/" + (location.hash || "#quran") };
    }
    const state = window.sakinaPlayerState ? window.sakinaPlayerState() : { item: currentItem(), time: 0 };
    const item = state.item || {};
    const t = item.kind === "file" && state.time >= 5 ? Math.floor(state.time) : 0;
    const key = String(item.key || "");
    let url = origin + "/" + (location.hash || "");
    if (key.startsWith("st:") && STATION_PAGES[key.slice(3)]) {
      url = `${origin}/radio/${STATION_PAGES[key.slice(3)]}/`;
    } else if (key.startsWith("rad:")) {
      url = `${origin}/?radio=${encodeURIComponent(key.slice(4))}#radio`;
    } else if (key.startsWith("q:") && item.n) {
      const detail = SHARE_DETAIL[shareBaseKey(item.url)];
      if (detail && detail[1].includes(item.n)) {
        url = `${origin}/reciters/${detail[0]}/${SHARE_SURAH_SLUGS[item.n - 1]}/` + (t ? `?t=${t}` : "");
      } else if (item.rec && item.moshaf) {
        url = `${origin}/?reciter=${item.rec}&moshaf=${item.moshaf}&surah=${item.n}` + (t ? `&t=${t}` : "") + "#quran";
      }
    } else if (key.startsWith("r:")) {
      url = origin + "/ruqyah/";
    } else if (key.startsWith("fatiha")) {
      url = origin + "/";
    }
    const title = item.title || "سكينة قرآن";
    return { title, text: `${title}${item.sub ? " — " + item.sub : ""} · سكينة قرآن`, url };
  }
  async function copyShareText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  /* sakina-share-map:start — generated by scripts/build_share_map.py, do not edit */
  const SHARE_DETAIL = {"cdn:abdulbari-thubaiti":["abdulbari-al-thubaiti",[2,18,36,67]],"cdn:abdulbasit-abdulsamad":["abdulbasit-abdulsamad",[2,12,36,55]],"cdn:abdullah-basfar":["abdullah-basfar",[2,18,36,67]],"cdn:abdullah-juhani":["abdullah-al-juhani",[2,18,36,67]],"cdn:abdullah-kamel":["abdullah-kamel",[2,18,36,67]],"cdn:abdullah-khayyat":["abdullah-khayyat",[2,18,36,67]],"cdn:abubakr-shatri":["abu-bakr-al-shatri",[2,18,36,67]],"cdn:adel-kalbani":["adel-al-kalbani",[2,18,36,67]],"cdn:ahmad-ajmi":["ahmad-al-ajmi",[2,18,36,67]],"cdn:ahmad-masarawi":["ahmad-al-masarawi",[2,18,36,67]],"cdn:ahmad-naina":["ahmad-naina",[2,18,36,67]],"cdn:ahmad-nufais":["ahmad-al-nufais",[2,18,36,67]],"cdn:ali-hudhaifi":["ali-al-hudhaifi",[2,18,36,67]],"cdn:ali-jaber":["ali-jaber",[2,18,36,67]],"cdn:ali-souissi":["ali-hajjaj-al-souissi",[2,18,36,67]],"cdn:bandar-baleela":["bandar-balila",[2,18,36,55]],"cdn:fares-abbad":["fares-abbad",[12,19,55,67]],"cdn:hazza-balushi":["hazza-al-balushi",[18,36,67]],"cdn:hussain-sheikh":["hussain-al-sheikh",[2,19,36,67]],"cdn:idrees-abkar":["idrees-abkar",[2,18,36,67]],"cdn:islam-sobhi":["islam-sobhi",[2,18,36,55]],"cdn:khalid-jalil":["khalid-al-jalil",[2,18,36,67,93,94,97,112,113,114]],"cdn:khalid-qahtani":["khalid-al-qahtani",[2,18,36,67]],"cdn:maher-muaiqly":["maher-al-muaiqly",[2,18,20,36,55,67,93,94,97,112,113,114]],"cdn:mahmoud-husary":["mahmoud-khalil-al-husary",[1,2]],"cdn:mishary-alafasy":["mishary-rashid-alafasy",[2,18,36,55,67,93,94,97,112,113,114]],"cdn:muhammad-ayyub":["muhammad-ayyub",[12,19,20,55]],"cdn:muhammad-jibreel":["muhammad-jibreel",[2,18,36,67]],"cdn:muhammad-luhaidan":["muhammad-al-luhaidan",[2,18,36,67]],"cdn:muhammad-minshawi":["muhammad-siddiq-al-minshawi",[2,19,36]],"cdn:muhammad-muhaisni":["muhammad-al-muhaisni",[2,18,36,67]],"cdn:muhammad-refaat":["muhammad-refaat",[18,19,20,55]],"cdn:mustafa-ismail":["mostafa-ismail",[2,18,36,55]],"cdn:raad-kurdi":["raad-al-kurdi",[2,18,36,67]],"cdn:saad-ghamdi":["saad-al-ghamdi",[2,18,36,55,67,93,94,97,112,113,114]],"cdn:salah-budair":["salah-al-budair",[2,18,36,56]],"cdn:shaban-sayyad":["shaban-al-sayyad",[2,19,67]],"cdn:tawfeeq-sayegh":["tawfeeq-al-sayegh",[2,18,36,67]],"cdn:yasser-dosari":["yasser-al-dosari",[18,19,36,67,93,94,97,112,113,114]],"https://archive.org/download/010_20221110/":["abdulrahman-mossad",[78,87]],"https://archive.org/download/al-shahat-muhammad-anwar/":["al-shahat-muhammad-anwar",[2,18,36,67]],"https://archive.org/download/hajjaj-alhindawi/":["hajjaj-al-hindawi",[2,18,36,67]],"https://archive.org/download/mahmoud-elkhosht/":["mahmoud-al-khesht",[2,18,36,67]],"https://archive.org/download/omar-ben-diya-al-din/":["omar-bin-diaa-al-din",[2,18,67]],"https://server11.mp3quran.net/sds/":["abdulrahman-al-sudais",[2,18,36,55]],"https://server12.mp3quran.net/tblawi/":["mohamed-mahmoud-al-tablawi",[36]],"https://server6.mp3quran.net/qtm/":["nasser-al-qatami",[2,18,36,67]],"https://server7.mp3quran.net/shur/":["saud-al-shuraim",[2,18,36,67]],"https://server8.mp3quran.net/bna/":["mahmoud-ali-al-banna",[55]]};
  const SHARE_SURAH_SLUGS = ["al-fatiha","al-baqarah","aal-e-imran","an-nisa","al-maidah","al-anam","al-araf","al-anfal","at-tawba","yunus","hud","yusuf","ar-rad","ibrahim","al-hijr","an-nahl","al-isra","al-kahf","maryam","taha","al-anbiya","al-hajj","al-muminun","an-nur","al-furqan","ash-shuara","an-naml","al-qasas","al-ankabut","ar-rum","luqman","as-sajdah","al-ahzab","saba","fatir","ya-sin","as-saffat","sad","az-zumar","ghafir","fussilat","ash-shura","az-zukhruf","ad-dukhan","al-jathiyah","al-ahqaf","muhammad","al-fath","al-hujurat","qaf","adh-dhariyat","at-tur","an-najm","al-qamar","ar-rahman","al-waqiah","al-hadid","al-mujadila","al-hashr","al-mumtahanah","as-saff","al-jumuah","al-munafiqun","at-taghabun","at-talaq","at-tahrim","al-mulk","al-qalam","al-haqqah","al-maarij","nuh","al-jinn","al-muzzammil","al-muddaththir","al-qiyamah","al-insan","al-mursalat","an-naba","an-naziat","abasa","at-takwir","al-infitar","al-mutaffifin","al-inshiqaq","al-buruj","at-tariq","al-ala","al-ghashiyah","al-fajr","al-balad","ash-shams","al-layl","ad-duha","ash-sharh","at-tin","al-alaq","al-qadr","al-bayyinah","az-zalzalah","al-adiyat","al-qariah","at-takathur","al-asr","al-humazah","al-fil","quraysh","al-maun","al-kawthar","al-kafirun","an-nasr","al-masad","al-ikhlas","al-falaq","an-nas"];
  /* sakina-share-map:end */

  async function shareCurrent(source, forceCopy) {
    const data = shareData(source);
    try {
      if (!forceCopy && navigator.share) { await navigator.share(data); track("share", { method: "native", item_name: data.title }); return; }
      const ok = await copyShareText(`${data.text}\n${data.url}`);
      toast(ok ? "تم نسخ الرابط" : "تعذرت المشاركة الآن");
      if (ok) track("share", { method: "clipboard", item_name: data.title });
    } catch (e) { if (e && e.name !== "AbortError") toast("تعذرت المشاركة الآن"); }
  }

  function injectPlayerTools() {
    const sheet = $("#sheet"); if (!sheet || $("#sakinaPlayerTools")) return;
    addStyles();
    const tools = document.createElement("div"); tools.id = "sakinaPlayerTools"; tools.className = "sakina-player-tools";
    const share = document.createElement("button"); share.type = "button"; share.textContent = "مشاركة"; share.addEventListener("click", () => shareCurrent("player"));
    const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "نسخ الرابط"; copy.addEventListener("click", () => shareCurrent("player", true));
    tools.append(share, copy);
    const sub = $("#shSub"); if (sub) sub.insertAdjacentElement("afterend", tools); else sheet.prepend(tools);
    renderHistory();
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator)) { toast("إبقاء الشاشة مفتوحة غير مدعوم على هذا الجهاز"); return false; }
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
      track("wake_lock", { enabled: true }); return true;
    } catch (e) { toast("تعذر إبقاء الشاشة مفتوحة"); return false; }
  }

  async function setWakeWanted(on) {
    wakeWanted = !!on; write("wakeLock", wakeWanted);
    const btn = $("#sakinaWakeBtn");
    if (wakeWanted) { const ok = await requestWakeLock(); if (!ok) wakeWanted = false; }
    else if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; track("wake_lock", { enabled: false }); }
    if (btn) { btn.classList.toggle("on", wakeWanted); btn.textContent = wakeWanted ? "الشاشة تبقى مفتوحة" : "إبقاء الشاشة مفتوحة"; }
  }

  function injectReaderTools() {
    const view = $("#v-quran"); if (!view || $("#sakinaReaderTools")) return;
    addStyles();
    const box = document.createElement("details"); box.id = "sakinaReaderTools"; box.className = "sakina-reader-tools reader-more";
    box.innerHTML = '<summary aria-label="خيارات القراءة" title="خيارات القراءة">⋯</summary>';
    const menu = document.createElement("div"); menu.className = "reader-more-menu"; menu.setAttribute("role", "menu");
    const wake = document.createElement("button"); wake.id = "sakinaWakeBtn"; wake.type = "button"; wake.textContent = "إبقاء الشاشة مفتوحة"; wake.addEventListener("click", () => setWakeWanted(!wakeWanted));
    const share = document.createElement("button"); share.type = "button"; share.textContent = "مشاركة الصفحة"; share.addEventListener("click", () => shareCurrent("reader"));
    const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "نسخ رابط الصفحة"; copy.addEventListener("click", () => shareCurrent("reader", true));
    [wake, share, copy].forEach(b => { b.setAttribute("role", "menuitem"); b.addEventListener("click", () => { box.open = false; }); });
    menu.append(wake, share, copy); box.append(menu);
    document.addEventListener("click", e => { if (box.open && !box.contains(e.target)) box.open = false; });
    const head = view.querySelector(".sh"); if (head) head.appendChild(box); else view.prepend(box);
    wakeWanted = !!read("wakeLock", false); if (wakeWanted) setWakeWanted(true);
  }

  function updateMediaPosition() {
    if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState) return;
    const audio = $("#audio"); if (!audio || !isFinite(audio.duration) || audio.duration <= 0 || !isFinite(audio.currentTime)) return;
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate || 1, position: Math.min(audio.currentTime, audio.duration) }); } catch (e) {}
  }

  function setupMediaSession() {
    const audio = $("#audio"); if (!audio) return;
    audio.addEventListener("play", () => { try { if (navigator.mediaSession) navigator.mediaSession.playbackState = "playing"; } catch (e) {} addHistory(); renderContinue(); updateMediaPosition(); });
    audio.addEventListener("pause", () => { try { if (navigator.mediaSession) navigator.mediaSession.playbackState = "paused"; } catch (e) {} setTimeout(() => { renderContinue(); renderHistory(); }, 80); });
    audio.addEventListener("ended", () => setTimeout(() => { renderContinue(); renderHistory(); }, 80));
    document.addEventListener("sakina:trackchange", () => setTimeout(() => { renderContinue(); renderHistory(); }, 30));
    audio.addEventListener("timeupdate", updateMediaPosition);
    audio.addEventListener("durationchange", updateMediaPosition);
    audio.addEventListener("ratechange", updateMediaPosition);
  }

  function showUpdate(reg) {
    if ($("#sakinaUpdatePrompt")) return;
    /* HIG Wave 1: never lose the update prompt behind mushaf immersion —
       defer it until the reader exits (persistent exit already exists). */
    if (document.body.classList.contains("mr-immersive")) {
      const mo = new MutationObserver(() => {
        if (!document.body.classList.contains("mr-immersive")) { mo.disconnect(); showUpdate(reg); }
      });
      mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
      return;
    }
    addStyles();
    const box = document.createElement("div"); box.id = "sakinaUpdatePrompt"; box.className = "sakina-ux-update";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "تحديث سكينة");
    box.innerHTML = `<b>نسخة جديدة جاهزة</b><div class="sakina-ux-update-actions"><button class="primary" type="button">حدِّث الآن</button><button class="secondary" type="button">لاحقًا</button></div>`;
    const [yes, no] = box.querySelectorAll("button");
    yes.addEventListener("click", () => { reloadOnControllerChange = true; markUpdated(); if (reg && reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" }); else location.reload(); });
    no.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }

  /* One message per state (Dec 23): «تحديث جاهز» with «حدّث دلوقتي» while the new version waits
     for a reload, then «تم التحديث» once after it, which fades like any toast. Before, a second
     listener in app-core.js and this one both spoke on the same update. */
  const UPDATED_KEY = "sakina:just-updated";
  function markUpdated() { try { sessionStorage.setItem(UPDATED_KEY, "1"); } catch (e) {} }
  function announceUpdated() {
    let was = false;
    try { was = sessionStorage.getItem(UPDATED_KEY) === "1"; sessionStorage.removeItem(UPDATED_KEY); } catch (e) {}
    if (was) setTimeout(() => toast("تم التحديث"), 400);
  }
  async function setupUpdates() {
    if (!("serviceWorker" in navigator)) return;
    announceUpdated();
    const hadController = !!navigator.serviceWorker.controller;
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg.waiting) showUpdate(reg);
      reg.addEventListener("updatefound", () => {
        const worker = reg.installing; if (!worker) return;
        worker.addEventListener("statechange", () => { if (worker.state === "installed" && navigator.serviceWorker.controller) showUpdate(reg); });
      });
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloadOnControllerChange) { location.reload(); return; }
        if (!hadController) return;
        /* Dec 27: the prompt sat in page flow, invisible behind the
           full-screen stage, so fixes looked like they never landed on
           Mo's iPhone. Apply the update by itself when nothing is playing
           and the stage is closed (once per 10 min, no reload loop);
           otherwise show the prompt fixed above everything. */
        const audio = $("#audio");
        const busy = (audio && !audio.paused) || document.documentElement.classList.contains("stg-open");
        let lastAuto = 0;
        try { lastAuto = Number(sessionStorage.getItem("sakina:auto-reloaded-at") || 0); } catch (e) {}
        if (!busy && Date.now() - lastAuto > 10 * 60 * 1000) {
          try { sessionStorage.setItem("sakina:auto-reloaded-at", String(Date.now())); } catch (e) {}
          markUpdated();
          location.reload();
          return;
        }
        showUpdate(reg);
      });
      setTimeout(() => reg.update().catch(() => {}), 5000);
      /* Dec 27: a page left open across a deploy never re-checks, so fixes
         look like they never landed (Mo's mushaf fullscreen). Re-check when
         the tab comes back to the foreground, throttled to 10 minutes. */
      let lastUpdateCheck = Date.now();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible") return;
        if (Date.now() - lastUpdateCheck < 10 * 60 * 1000) return;
        lastUpdateCheck = Date.now();
        reg.update().catch(() => {});
      });
    } catch (e) {}
  }

  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wakeWanted && !wakeLock) requestWakeLock(); });

  function init() {
    addStyles();
    injectPlayerTools();
    injectReaderTools();
    setupMediaSession();
    renderContinue();
    renderHistory();
    setupUpdates();
    setTimeout(() => { renderContinue(); renderHistory(); }, 2500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})();