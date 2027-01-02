"use strict";
(() => {
  const input = document.getElementById("directoryQuery");
  const status = document.getElementById("directoryStatus");
  const cards = [...document.querySelectorAll("#directoryCards .directory-card")];
  const en = document.documentElement.lang === "en";
  const number = new Intl.NumberFormat(en ? "en" : "ar-EG");
  const normalize = value => value.normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\sـ]/g, "").toLowerCase();
  /* The directory lists the reciters with their own pages; the player has the
     full list (200+), so every search also offers to continue there. */
  const more = document.createElement("a");
  more.className = "directory-more";
  more.hidden = true;
  status.after(more);
  const entries = cards.map(card => ({ card, name: normalize(card.textContent + (card.dataset.name || "") + (card.pathname.endsWith("/mohamed-obada/") ? " Mohammed Abada Muhammad Obada Mohamed Ebada" : "")) }));
  function filter() {
    const query = normalize(input.value);
    let visible = 0;
    for (const { card, name } of entries) {
      card.hidden = !name.includes(query);
      if (!card.hidden) visible++;
    }
    status.hidden = !query;
    status.textContent = en ? (visible ? number.format(visible) + " matches" : "No reciter found. Try a different spelling.") : visible ? `${number.format(visible)} نتيجة` : "القارئ ده مش في الدليل، بس ممكن يكون في المشغّل.";
    const raw = input.value.trim().slice(0, 60);
    more.hidden = en || !query;
    if (query) {
      more.href = "/?find=" + encodeURIComponent(raw) + "#quran";
      more.textContent = `ابحث عن «${raw}» في كل القرّاء داخل المشغّل`;
      more.classList.toggle("is-main", !visible);
    }
  }
  input.closest(".directory-search").hidden = false;
  /* Dec 30: the home search sends a name it did not find here, as ?q= */
  const q0 = new URLSearchParams(location.search).get("q"); if (q0) input.value = q0.slice(0, 60);
  input.addEventListener("input", filter);
  filter();
})();
