/* One dua or dhikr at a time on its own page. The page's sections stay in the HTML exactly as they are, with their counters,
   stars, sources and share buttons; this only shows one of them, and turns to the next by an arrow, a swipe, the keyboard, or
   when its count is done. «اعرضهم كلهم» brings the whole list back and is remembered. Styles: scenery.css. */
(function () {
  "use strict";
  var root = document.documentElement, boxes = [].slice.call(document.querySelectorAll(".seo-content>.box")).filter(function (b) { return b.querySelector(":scope>.count") && b.querySelector(":scope>.dhikr,:scope>.quran"); });
  if (!boxes.length) return;
  /* on the English pages the words are English and the next one comes from the right */
  var EN = root.lang === "en", D = EN ? -1 : 1, W = function (a, e) { return EN ? e : a; };
  var ar = function (n) { return EN ? String(n) : String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }); };
  var calm = function () { return root.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  root.classList.add("dk"); boxes.forEach(function (b) { b.classList.add("dk-b"); });
  /* reading: the words alone, lit phrase by phrase at a touch. The text is wrapped, never changed */
  function read(box) {
    var src = box.querySelector(":scope>.dhikr,:scope>.quran"); if (!src) return;
    var f = document.createElement("div"), k = -1, z = 1, last = document.activeElement; f.className = "dk-read"; f.setAttribute("role", "dialog"); f.setAttribute("aria-modal", "true"); f.setAttribute("aria-label", W("وضع القراءة", "Reading view"));
    var p = document.createElement("p"); p.className = src.className; src.textContent.replace(/([،؛.﴾])(?=\s)/g, "$1\u0001").split("\u0001").forEach(function (t) { if (!t) return; var s = document.createElement("span"); s.textContent = t; p.appendChild(s); });
    var S = [].slice.call(p.children); f.innerHTML = (S.length > 1 ? '<p class="dk-hint">' + W("المس الشاشة تقرأ جملة جملة", "Tap to read phrase by phrase") + '</p>' : "") + '<div class="dk-bar"><button type="button" data-z="-.12" aria-label="' + W("أصغر", "Smaller") + '">−</button><button type="button" data-z=".12" aria-label="' + W("أكبر", "Larger") + '">+</button><button type="button" data-x aria-label="' + W("اخرج من وضع القراءة", "Close the reading view") + '">' + svg("M6 6l12 12M18 6 6 18") + "</button></div>"; f.insertBefore(p, f.lastChild);
    var end = function () { f.remove(); root.classList.remove("dk-reading"); removeEventListener("keydown", key, true); if (last && last.focus) last.focus({ preventScroll: true }); };
    var lit = function () { if (S.length < 2) return; k = k + 1 < S.length ? k + 1 : -1; f.classList.toggle("on", k >= 0); S.forEach(function (s, i) { s.className = i === k ? "on" : ""; }); if (k >= 0) { var r = S[k].getBoundingClientRect(); if (r.top < innerHeight * .16 || r.bottom > innerHeight * .8) f.scrollBy({ top: r.top - innerHeight * .34, behavior: calm() ? "auto" : "smooth" }); } };
    var key = function (e) { if (e.key === "Escape") { e.stopPropagation(); end(); } else if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); lit(); } else if (e.key === "Tab") { var B = f.querySelectorAll("button"), i = [].indexOf.call(B, document.activeElement); e.preventDefault(); B[(i + (e.shiftKey ? B.length - 1 : 1)) % B.length].focus(); } };
    f.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) { lit(); return; } if (b.dataset.z) { z = Math.max(.8, Math.min(1.8, z + +b.dataset.z)); f.style.setProperty("--z", z); } else end(); });
    addEventListener("keydown", key, true); document.body.appendChild(f); root.classList.add("dk-reading"); f.querySelector("[data-x]").focus({ preventScroll: true });
  }
  boxes.forEach(function (b) {
    if (!b.querySelector(":scope>.dhikr,:scope>.quran")) return;
    var o = document.createElement("button"); o.type = "button"; o.className = "dk-open"; o.setAttribute("aria-label", W("وضع القراءة", "Reading view")); o.innerHTML = svg("M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 0 1-1v-3"); o.onclick = function () { read(b); };
    /* the counters arrive a moment later (seo-core.js); the button then joins their row */
    var put = function () { var t = b.querySelector(":scope>.dhikr-tap"); if (t && o.parentNode !== t) { t.appendChild(o); return true; } if (!o.parentNode) b.appendChild(o); return false; };
    if (!put()) { var m = new MutationObserver(function () { if (put()) m.disconnect(); }); m.observe(b, { childList: true }); }
  });
  if (boxes.length < 2) return;
  var KEY = "sakina:dhikrAll", all = false, at = 0, moving = null, tapped = 0, moved = false; try { all = localStorage.getItem(KEY) === "1"; } catch (e) {}
  var nav = document.createElement("div"); nav.className = "dk-nav"; nav.setAttribute("role", "group"); nav.setAttribute("aria-label", W("التنقل بين الأذكار", "Move between the adhkar"));
  nav.innerHTML = '<button type="button" class="dk-go" data-d="-1" aria-label="' + W("السابق", "Previous") + '">' + svg(EN ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6") + '</button><span class="dk-at" aria-live="polite"></span><button type="button" class="dk-go" data-d="1" aria-label="' + W("التالي", "Next") + '">' + svg(EN ? "m9 6 6 6-6 6" : "m15 6-6 6 6 6") + '</button><button type="button" class="dk-all"></button>';
  boxes[boxes.length - 1].after(nav);
  var list = function () { return boxes.filter(function (b) { return !b.hidden; }); };
  function paint() {
    var L = list(); at = Math.max(0, Math.min(at, L.length - 1)); root.classList.toggle("dk-one", !all);
    boxes.forEach(function (b) { b.classList.toggle("dk-now", b === L[at]); });
    nav.querySelector(".dk-at").textContent = all || !L.length ? "" : ar(at + 1) + W(" من ", " of ") + ar(L.length); nav.querySelector(".dk-all").textContent = all ? W("واحد واحد", "One at a time") : W("اعرضهم كلهم", "Show all");
    nav.querySelector('[data-d="-1"]').disabled = at < 1; nav.querySelector('[data-d="1"]').disabled = at > L.length - 2;
  }
  function top() { var L = list(), b = L[at]; if (!b) return; var y = b.getBoundingClientRect().top; if (y < 60 || y > innerHeight * .6) scrollTo({ top: Math.max(0, y + scrollY - 150), behavior: calm() ? "auto" : "smooth" }); }
  /* a new move first finishes the one before it, so quick taps are all counted */
  function settle() { while (moving) { var a = moving, d = a.sk; moving = null; a.cancel(); d && d(); } }
  function slide(b, from, to, ms, done) { settle(); if (!b.animate || calm()) { done && done(); return; } var a = moving = b.animate([{ transform: "translateX(" + from + "px)", opacity: from ? .15 : 1 }, { transform: "translateX(" + to + "px)", opacity: to ? 0 : 1 }], { duration: ms, easing: to ? "cubic-bezier(.4,0,1,1)" : "cubic-bezier(.2,.8,.2,1)" }); a.sk = done; var end = a.onfinish = function () { if (moving !== a) return; moving = null; done && done(); }; setTimeout(end, ms + 80); /* a busy phone can be late to say that a move has ended */ }
  /* the next one comes in from the left, as the next page of an Arabic book does */
  function step(d, x) { moved = true; settle(); var L = list(), to = at + d; if (all || to < 0 || to >= L.length) { if (x && L[at]) slide(L[at], x, 0, 260); return; } slide(L[at], x || 0, d * D * 220, 150, function () { at = to; paint(); L[at].style.transform = ""; top(); slide(L[at], -d * D * 90, 0, 320); }); if (window.sakinaTrack) window.sakinaTrack("dhikr_step", { page_path: location.pathname }); }
  nav.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.d) { step(+b.dataset.d); return; } var L = list(), cur = L[at]; all = !all; try { localStorage.setItem(KEY, all ? "1" : "0"); } catch (x) {} paint(); if (cur) cur.scrollIntoView({ block: "center", behavior: "auto" }); });
  /* fingers: only a clearly sideways move is ours, scrolling stays the browser's */
  var st = null; boxes.forEach(function (b) {
    b.addEventListener("touchstart", function (e) { if (all || e.touches.length > 1) { st = null; return; } st = { x: e.touches[0].clientX, y: e.touches[0].clientY, l: 0, t: Date.now() }; }, { passive: true });
    b.addEventListener("touchmove", function (e) { if (!st) return; var x = e.touches[0].clientX - st.x, y = e.touches[0].clientY - st.y; if (!st.l) { if (Math.hypot(x, y) < 10) return; st.l = Math.abs(x) > Math.abs(y) * 1.4 ? 1 : 2; } if (st.l === 1) { st.dx = x; var L = list(), end = x * D > 0 ? at >= L.length - 1 : at < 1; if (!calm()) b.style.transform = "translateX(" + (end ? x * .2 : x) + "px)"; } }, { passive: true });
    var up = function () { if (!st) return; var s = st, x = s.dx || 0; st = null; if (s.l !== 1) return; b.style.transform = ""; var fast = Math.abs(x) / Math.max(1, Date.now() - s.t) > .45; if (Math.abs(x) > 70 || fast && Math.abs(x) > 28) step(x * D > 0 ? 1 : -1, calm() ? 0 : x); else slide(b, x, 0, 260); };
    b.addEventListener("touchend", up); b.addEventListener("touchcancel", up);
    /* done: a short breath, then the next. Counts kept from earlier today only choose where the page opens */
    b.addEventListener("click", function (e) { if (e.target.closest(".count-btn")) { tapped = Date.now(); moved = true; } }, true);
    var was = b.classList.contains("done"); new MutationObserver(function () { var on = b.classList.contains("done"); if (on === was) return; was = on; if (!on || all) return; if (!moved) { open(); return; } if (Date.now() - tapped < 600) setTimeout(function () { if (b.classList.contains("dk-now") && b.classList.contains("done")) step(1); }, 900); }).observe(b, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(paint).observe(b, { attributes: true, attributeFilter: ["hidden"] });
  });
  addEventListener("keydown", function (e) { if (all || root.classList.contains("dk-reading") || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === "ArrowLeft") step(D); if (e.key === "ArrowRight") step(-D); });
  function toHash() { var b = location.hash && document.getElementById(location.hash.slice(1)), i = b ? list().indexOf(b) : -1; if (i >= 0) { at = i; paint(); if (!all) setTimeout(top, 60); } return i >= 0; }
  addEventListener("hashchange", toHash);
  /* it opens on the first that is not finished today */
  function open() { if (location.hash && document.getElementById(location.hash.slice(1))) return; var i = list().findIndex(function (b) { return !b.classList.contains("done"); }); at = i < 0 ? 0 : i; paint(); }
  if (!toHash()) open();
  addEventListener("beforeprint", function () { root.classList.remove("dk-one"); }); addEventListener("afterprint", paint);
})();
