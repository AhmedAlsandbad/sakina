/* Sakina: the full station list on the English pages (#enAllStations).
   Same source and Hafs-only filter as the Arabic list (app-core.js
   loadRadios), with the English names MP3Quran gives. One <audio> plays a
   station at a time and pauses any other player on the page. */
(() => {
  const box = document.getElementById("enAllStations");
  if (!box) return;
  const list = box.querySelector(".enx-list"), q = box.querySelector(".enx-q");
  const more = box.querySelector(".enx-more"), count = box.querySelector(".enx-count"), note = box.querySelector(".enx-note");
  const HIDDEN = new Set(["muftah_alsaltany", "nourin_siddig", "abdulbasit_abdulsamad_warsh", "mahmoud_khalil_alhussary_warsh",
    "ali_alhuthaifi_qalon", "abdulrasheed_soufi_khalaf", "abdulrasheed_soufi_assosi", "mohammad_abdullkarem_alasbahani",
    "mohammad_alabdullah_albizi", "mohammad_alabdullah_aldorai", "muftah_alsaltany_aldori_an_abi_amr",
    "muftah_alsaltany_aldorai", "muftah_alsaltany_ibn_thakwan_an_ibn_amr", "roqiah"]);
  const PRIMARY = new Set(["mohammad_rashad_alshareef", "saheh-muslim"]);
  /* Translations into other languages, takbeer and talks stay out, as on the Arabic list. */
  const SKIP = /translation into (?!english)|urdu|takbeer|fatwa|tafseer|tafsir|interpret|jurisprud|hausa|filipino/i;
  const featured = new Set(Array.from(document.querySelectorAll("[data-stream],audio[src],audio source[src]")).map(e => e.dataset.stream || e.getAttribute("src")));
  const slug = u => (u.split("/").filter(Boolean).pop() || "").toLowerCase();
  const clean = n => n.replace(/^[\s\-–—]+|[\s\-–—]+$/g, "").replace(/^Radio\s+/i, "").replace(/\s*-\s*Radio$/i, "")
    .replace(/^Shaik\s+/i, "").replace(/\s+/g, " ").trim();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l11.5-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
  };
  let all = [], shown = 24, current = null;
  const audio = document.createElement("audio");
  audio.preload = "none"; audio.hidden = true; document.body.appendChild(audio);
  /* Any other player on the page pauses this one, and this one pauses them. */
  document.addEventListener("play", e => {
    if (e.target === audio) document.querySelectorAll("audio,video").forEach(a => { if (a !== audio && !a.paused) a.pause(); });
    else if (!audio.paused) audio.pause();
  }, true);
  ["playing", "pause", "error", "waiting"].forEach(ev => audio.addEventListener(ev, paint));

  function paint() {
    list.querySelectorAll(".enx-row").forEach(row => {
      const on = current && row.dataset.url === current.url;
      const btn = row.querySelector(".enx-play");
      const live = on && !audio.paused;
      row.classList.toggle("is-on", !!on);
      btn.innerHTML = live ? IC.pause : IC.play;
      btn.setAttribute("aria-label", (live ? "Pause " : "Play ") + row.dataset.name);
      row.querySelector(".enx-state").textContent = !on ? kindOf(row.dataset.name) : audio.error ? "Could not connect, try again" : audio.paused ? "Paused" : audio.readyState < 3 ? "Connecting…" : "Live now";
    });
  }
  /* audit A9: not every station is a reciter radio; each row says what it plays */
  function kindOf(n) {
    return /bukhari|muslim|hadith|sunnah|riyad|nawawi/i.test(n) ? "Hadith"
      : /adhkar|athkar|azkar|dhikr|dua|supplicat|morning|evening|ruqy/i.test(n) ? "Adhkar and duas"
      : /seerah|sira|stories|lesson|lecture|talk|biograph/i.test(n) ? "Talks"
      : /translation/i.test(n) ? "Quran with translation"
      : "Reciter radio · Hafs";
  }
  function render() {
    const term = (q.value || "").trim().toLowerCase();
    const hits = term ? all.filter(r => r.name.toLowerCase().includes(term)) : all;
    const page = term ? hits : hits.slice(0, shown);
    list.innerHTML = page.map(r => `<li class="enx-row" data-url="${esc(r.url)}" data-name="${esc(r.name)}">` +
      `<button type="button" class="enx-play">${IC.play}</button><span class="enx-txt"><b>${esc(r.name)}</b>` +
      `<small class="enx-state" aria-live="polite"></small></span></li>`).join("") ||
      `<li class="enx-empty">No station matches “${esc(term)}”.</li>`;
    more.hidden = !!term || shown >= hits.length;
    count.textContent = all.length + " stations";
    paint();
  }
  list.addEventListener("click", e => {
    const row = e.target.closest(".enx-row");
    if (!row) return;
    const r = all.find(x => x.url === row.dataset.url);
    if (!r) return;
    if (current && current.url === r.url && !audio.paused) { audio.pause(); return; }
    if (!current || current.url !== r.url) { current = r; audio.src = r.url; }
    audio.play().catch(() => paint());
    paint();
  });
  q.addEventListener("input", render);
  more.addEventListener("click", () => { shown += 36; render(); });

  fetch("https://mp3quran.net/api/v3/radios?language=eng").then(r => r.json()).then(d => {
    const seen = new Map();
    all = (d.radios || []).filter(r => r.url && !featured.has(r.url) && !HIDDEN.has(slug(r.url)) && /[a-z]/i.test(r.name) && !SKIP.test(r.name))
      .map(r => {
        const s = slug(r.url);
        let url = r.url;
        if (PRIMARY.has(s)) url = url.replace("backup.qurango.net", "qurango.net");
        let name = clean(r.name);
        if (/_mojawwad$/.test(s)) name += " (Mujawwad)";
        return { name, url };
      })
      .filter(r => { const k = r.name.toLowerCase(); if (seen.has(k)) return false; seen.set(k, 1); return true; })
      .sort((a, b) => a.name.localeCompare(b.name, "en"));
    note.hidden = true; list.removeAttribute("aria-busy");
    render();
  }).catch(() => { list.innerHTML = ""; list.removeAttribute("aria-busy"); note.textContent = "The station list could not load. Check your connection and refresh the page."; });
})();
