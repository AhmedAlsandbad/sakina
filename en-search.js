/* English search (Dec 25, his review: the English site had no search at all).
   One sheet for every English page, opened from the home search bar, from the
   search button in the header and from "/". It reads /en/search-index.json once
   and finds surahs by number, English name, meaning or Arabic name, reciters by
   either name, and the other sections by their headings. Same identity as the
   Arabic search: panel card, gold marks, El Messiri headings, calm motion. */
(function () {
  "use strict";
  var INDEX = "/en/search-index.json", data = null, loading = null, sheet, input, out, lastFocus, picked = 0, shownOnce = false;
  var ICON = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="currentColor"><path d="M229.66 218.34l-50.07-50.06a88.11 88.11 0 1 0-11.31 11.31l50.06 50.07a8 8 0 0 0 11.32-11.32ZM40 112a72 72 0 1 1 72 72 72.08 72.08 0 0 1-72-72Z"/></svg>';
  /* line icons drawn to match the Phosphor set the rest of the site uses */
  var MIC = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><rect x="88" y="24" width="80" height="144" rx="40"/><path d="M128 200v40M200 128a72 72 0 0 1-144 0"/></svg>';
  var SUN = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round"><circle cx="128" cy="128" r="56"/><path d="M128 36V16M128 240v-20M36 128H16M240 128h-20M63 63 49 49M193 63l14-14M63 193l-14 14M193 193l14 14"/></svg>';
  var PAGE = '<svg viewBox="0 0 256 256" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M200 224H56a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h96l56 56v128a8 8 0 0 1-8 8Z"/><path d="M152 32v56h56M96 136h64M96 168h64"/></svg>';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fold(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/['’`ʿʾ\-.,:()]/g, "").replace(/\s+/g, " ").trim()
      /* CX audit Dec 31 (07): English spellings of one Arabic word meet (Yaseen/Ya-Sin, Azkar/Adhkar, Surah/Sura) */
      .replace(/dh/g, "z").replace(/ee|ii/g, "i").replace(/oo|ou/g, "u").replace(/aa/g, "a").replace(/([a-z]{3})h\b/g, "$1");
  }
  function tight(s) { return fold(s).replace(/\s+/g, "").replace(/^(al|an|ar|as|at|ad|adh|az|ash)(?=[a-z]{3})/, ""); }
  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(INDEX).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { data = d.map(function (x) { x._f = fold([x.t, x.m, x.a].join(" ")); x._t = tight(x.t); return x; }); return data; })
      .catch(function (e) { loading = null; throw e; });
    return loading;
  }
  function score(x, q, qt) {
    if (x.k === "s" && /^\d+$/.test(q)) return +q === x.n ? 100 : 0;
    var s = 0;
    if (x._t.indexOf(qt) === 0 || tight(x.m || "").indexOf(qt) === 0) s = 60;
    else if (x._t.indexOf(qt) > -1) s = 40;
    q.split(" ").forEach(function (w) { if (w && x._f.indexOf(w) > -1) s += 10; else s -= 100; });
    return s;
  }
  /* CX audit Dec 31 (08): a verse reference like 2:255 or 2 255 opens that verse on its surah page */
  function ref(q) {
    var m = /^\s*(\d{1,3})\s*[:.\s]\s*(\d{1,3})\s*$/.exec(String(q).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }));
    if (!m) return null;
    var n = +m[1], a = +m[2], x = null;
    data.forEach(function (y) { if (y.k === "s" && y.n === n) x = y; });
    if (!x) return null;
    if (a < 1 || a > x.v) return { bad: x };
    return { k: "s", n: n, t: x.t + ", verse " + a, m: x.m, a: x.a, v: x.v, u: x.u + "#ayah-" + a, ref: 1 };
  }
  function find(q) {
    var f = fold(q), qt = tight(q), g = { s: [], r: [], o: [] }, r = ref(q);
    if (r && !r.bad) { g.s.push(r); return g; }
    if (r && r.bad) { g.bad = r.bad; return g; }
    if (!f) return g;
    data.forEach(function (x) { var s = score(x, f, qt); if (s > 0) (x.k === "s" ? g.s : x.k === "r" ? g.r : g.o).push([s, x]); });
    function top(a, n) { return a.sort(function (a, b) { return b[0] - a[0] || (a[1].n || 0) - (b[1].n || 0); }).slice(0, n).map(function (p) { return p[1]; }); }
    return { s: top(g.s, 8), r: top(g.r, 6), o: top(g.o, 6) };
  }
  function row(x) {
    var mark = x.k === "s" ? '<span class="ens-num">' + x.n + "</span>" : '<span class="ens-ic">' + (x.k === "r" ? MIC : x.k === "p" ? SUN : PAGE) + "</span>";
    var sub = x.ref ? esc(x.m) + " · open this verse" : x.k === "s" ? esc(x.m) + " · " + x.v + " verses" : x.k === "r" ? "Reciter" : x.k === "p" ? "Prayer times" : x.k === "d" ? "Adhkar and duas" : "Sakina";
    var ar = x.a ? '<span class="ens-ar" lang="ar" dir="rtl">' + esc(x.a) + "</span>" : "";
    return '<li><a class="ens-row" href="' + esc(x.u) + '">' + mark + '<span class="ens-tx"><b>' + esc(x.t) + "</b><small>" + sub + "</small></span>" + ar + "</a></li>";
  }
  function render() {
    var q = input.value;
    if (!fold(q)) { out.innerHTML = '<p class="ens-hint">Try a surah name or number, a meaning like “the cave”, a reciter, or a city for prayer times.</p>'; return; }
    if (!data) { out.innerHTML = '<p class="ens-hint">Searching…</p>'; load().then(render, function () { out.innerHTML = '<p class="ens-hint">Search could not load. Check your connection and try again.</p>'; }); return; }
    var g = find(q), html = "", i = 0;
    [["s", "Surahs"], ["r", "Reciters"], ["o", "Pages"]].forEach(function (p) {
      if (!g[p[0]].length) return;
      html += '<section class="ens-g"><h3>' + p[1] + '</h3><ol style="--i0:' + i + '">' + g[p[0]].map(function (x) { return row(x); }).join("") + "</ol></section>";
      i += g[p[0]].length;
    });
    out.innerHTML = html || (g.bad ? '<p class="ens-hint">' + esc(g.bad.t) + " has " + g.bad.v + " verses. Try a verse number from 1 to " + g.bad.v + ".</p>"
      : '<p class="ens-hint">Nothing found for “' + esc(q.trim()) + '”. Try a shorter word or a different spelling.</p>');
    /* rows rise in once per opening; while typing they just swap, so the list never flickers */
    out.classList.toggle("ens-still", !!shownOnce);
    if (html) { Array.prototype.forEach.call(out.querySelectorAll(".ens-row"), function (a, n) { a.style.setProperty("--d", Math.min(n, 8) * 45 + "ms"); }); shownOnce = true; }
    picked = 0; mark();
  }
  function rows() { return out.querySelectorAll(".ens-row"); }
  function mark() { Array.prototype.forEach.call(rows(), function (a, n) { a.classList.toggle("on", n === picked); }); }
  function build() {
    sheet = document.createElement("div");
    sheet.className = "ens"; sheet.hidden = true;
    sheet.innerHTML = '<div class="ens-veil" data-ens-close></div><div class="ens-card" role="dialog" aria-modal="true" aria-label="Search Sakina">' +
      '<div class="ens-bar"><span class="ens-glass">' + ICON + '</span><input type="search" enterkeyhint="go" autocomplete="off" spellcheck="false" placeholder="Surah, reciter or page" aria-label="Search surahs, reciters and pages">' +
      '<button type="button" class="ens-x" data-ens-close>Cancel</button></div><div class="ens-out" aria-live="polite"></div></div>';
    document.body.appendChild(sheet);
    input = sheet.querySelector("input"); out = sheet.querySelector(".ens-out");
    var t = 0;
    input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(render, 120); });
    input.addEventListener("keydown", function (e) {
      var r = rows();
      if (e.key === "ArrowDown" && r.length) { e.preventDefault(); picked = (picked + 1) % r.length; mark(); r[picked].scrollIntoView({ block: "nearest" }); }
      else if (e.key === "ArrowUp" && r.length) { e.preventDefault(); picked = (picked - 1 + r.length) % r.length; mark(); r[picked].scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter") { clearTimeout(t); render(); var f = rows()[picked]; if (f) location.href = f.getAttribute("href"); }
    });
    sheet.addEventListener("click", function (e) { if (e.target.closest("[data-ens-close]")) close(); });
    sheet.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        var f = sheet.querySelectorAll("input, button, a[href]"), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
  }
  function open(q) {
    if (!sheet) build();
    lastFocus = document.activeElement; shownOnce = false;
    sheet.hidden = false; document.documentElement.classList.add("ens-open");
    requestAnimationFrame(function () { sheet.classList.add("in"); });
    if (q != null) input.value = q;
    render(); input.focus(); load().catch(function () {});
  }
  function close() {
    sheet.classList.remove("in"); document.documentElement.classList.remove("ens-open");
    var quiet = (document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches);
    setTimeout(function () { sheet.hidden = true; }, quiet ? 0 : 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function init() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a.hub-search, [data-en-search]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); open();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || /input|textarea|select/i.test((e.target.tagName || "")) || e.target.isContentEditable) return;
      e.preventDefault(); open();
    });
    var hd = document.querySelector("header.top .hd");
    if (hd && !hd.querySelector("[data-en-search]")) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "icon-btn"; b.setAttribute("data-en-search", ""); b.setAttribute("aria-label", "Search surahs, reciters and pages"); b.title = "Search";
      b.innerHTML = ICON; hd.insertBefore(b, hd.querySelector("#remindersBtn") || hd.firstChild.nextSibling);
    }
    try { var u = new URL(location.href), q = (u.searchParams.get("q") || "").trim().slice(0, 60);
      if (q) { u.searchParams.delete("q"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); open(q); } } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
