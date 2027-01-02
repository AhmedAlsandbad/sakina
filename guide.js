/* First-visit guide (row 165, Jan 1, his words: «زي الراديو اللي بيرشد الناس أول مرة»). A small wooden radio, from the
   family of the radio on the home page, stands above the bottom bar and points at four real parts of the page: play,
   search, the sections, the top buttons. Shown once; the file is fetched only then (ui-refresh.js in Arabic, en-home.js
   in English). It replaced the three written tips. Nothing under it changes: every button keeps working while it is open.
   /?guide=1 opens it again. */
(function () {
  "use strict";
  if (window.sakinaGuide) return;
  window.sakinaGuide = true;
  var EN = document.documentElement.lang === "en", KEY = "sakina:tipsSeen", again = /[?&]guide=1\b/.test(location.search) || !!window.sakinaGuideAgain;
  var calm = window.matchMedia("(prefers-reduced-motion:reduce)").matches || document.documentElement.dataset.motion === "reduce";
  function seen() { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }
  function shown(s) { var e = [].slice.call(document.querySelectorAll(s)).filter(function (x) { return x.getClientRects().length; }); return e; }
  var STEPS = EN ? [
    ["#sceneListen", "Play the radio", "Press here for live Quran radio, any time."],
    [".hub-search", "Find what you want", "A surah, a reciter, a dhikr: search for it here."],
    [".tabs-bottom,.tabs-top", "Every section is here", "The Quran, ruqyah, adhkar and prayer times."],
    ["#remindersBtn,#textSizeBtn,#themeBtn", "Set it your way", "Prayer reminders, text size and night mode."]
  ] : [
    ["#sceneListen", "شغّل الإذاعة", "دوس هنا وتسمع إذاعة القرآن الكريم مباشر في أي وقت."],
    ["#hubSearch", "دوّر على اللي عايزه", "سورة أو قارئ أو آية أو ذكر، كله من هنا."],
    [".tabs-bottom,.tabs-top", "كل الأقسام هنا", "المصحف والرقية والأذكار ومواقيت الصلاة."],
    ["#remindersBtn,#textSizeBtn,#themeBtn", "ظبّطها على راحتك", "تنبيهات الصلاة، وحجم الخط، والوضع الليلي."]
  ];
  var CSS = "html.gd-open :is(.sakina-pwa-sheet,#sakinaUpdatePrompt){display:none!important}.gd{position:fixed;z-index:99980;inset-inline:16px;bottom:calc(var(--dock-h,96px) + 16px + env(safe-area-inset-bottom,0px));max-width:420px;margin:0 auto;padding:16px;border-radius:14px;background:var(--panel);border:1px solid var(--rule);color:var(--ink);font-family:var(--f-body);opacity:0;transform:translateY(16px);transition:opacity .6s cubic-bezier(.33,1,.68,1),transform .6s cubic-bezier(.33,1,.68,1)}" +
    ".gd.in{opacity:1;transform:none}.gd-top{display:grid;grid-template-columns:72px minmax(0,1fr);gap:16px;align-items:center}" +
    ".gd svg{display:block;width:72px;height:60px;overflow:visible;margin-top:-4px}.gd-tx{transition:opacity .16s ease}.gd-tx.off{opacity:0}.gd .gd-t{display:block;margin:0 0 4px;font:700 1.0625rem/1.5 var(--f-body);color:var(--ink)}.gd p{margin:0;font-size:.9375rem;line-height:1.7;color:var(--dim)}" +
    ".gd-b{display:flex;align-items:center;gap:8px;margin-top:16px}.gd-n{margin-inline-end:auto;font-size:.8125rem;color:var(--dim);white-space:nowrap}" +
    ".gd button{min-height:44px;padding:8px 20px;border-radius:999px;border:0;background:none;color:var(--gold);font:600 .9375rem/1.4 var(--f-body);cursor:pointer;transition:transform .18s ease}.gd button:active{transform:scale(.96)}.gd button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}.gd .gd-go{background:var(--gold);color:var(--gold-ink)}.gd .gd-x{padding-inline:12px}" +
    ".gd-c{position:absolute;width:16px;height:16px;margin-left:-8px;background:inherit;border:inherit;transform:rotate(45deg);transition:left .4s cubic-bezier(.33,1,.68,1)}.gd-c.up{top:-9px;border-right-color:transparent;border-bottom-color:transparent;border-radius:4px 0 0}.gd-c.dn{bottom:-9px;border-left-color:transparent;border-top-color:transparent;border-radius:0 0 4px}" +
    ".gd-r{position:fixed;z-index:99970;left:0;top:0;pointer-events:none;border:2px solid #f0cf86;box-shadow:0 0 0 200vmax rgba(8,18,26,.34),0 0 0 6px rgba(240,207,134,.28);opacity:0;transition:opacity .28s ease}.gd-r.in{opacity:1}.gd-r.go{transition:opacity .28s ease,transform .42s cubic-bezier(.33,1,.68,1),width .42s cubic-bezier(.33,1,.68,1),height .42s cubic-bezier(.33,1,.68,1),border-radius .42s ease}" +
    ".gd-r::after{content:'';position:absolute;inset:-2px;border-radius:inherit;border:2px solid #f0cf86;animation:gdR 2s ease-out infinite}@keyframes gdR{from{opacity:.8;transform:none}70%,to{opacity:0;transform:scale(1.06,1.22)}}" +
    ".gd-an,.gd-nd{transition:transform .5s cubic-bezier(.33,1,.68,1)}.gd-an{transform-origin:52px 16px}.gd-w{animation:gdW 2s ease-in-out infinite}.gd-w+.gd-w{animation-delay:.25s}@keyframes gdW{0%,100%{opacity:.15}50%{opacity:1}}.gd-l{animation:gdW 1.6s ease-in-out infinite}" +
    "@media(prefers-reduced-motion:reduce){.gd,.gd-r,.gd-r.go,.gd-an,.gd-nd,.gd-c,.gd-tx,.gd button{transition:none}.gd{transform:none}.gd-r::after,.gd-w,.gd-l{animation:none}.gd-r::after{display:none}}html[data-motion='reduce'] :is(.gd,.gd-r,.gd-an,.gd-nd,.gd-c,.gd-tx){transition:none}html[data-motion='reduce'] :is(.gd-w,.gd-l){animation:none}html[data-motion='reduce'] .gd-r::after{display:none}";
  /* the radio: wood, cream cloth, a dial of four marks whose needle stands on the step, and an antenna that leans to the part it shows */
  var ART = '<svg viewBox="0 0 72 60" aria-hidden="true"><defs><linearGradient id="gdA" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a8703f"/><stop offset="1" stop-color="#744320"/></linearGradient><linearGradient id="gdB" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fbf1d8"/><stop offset="1" stop-color="#ecdcb6"/></linearGradient></defs>' +
    '<g class="gd-an"><path d="M52 16V-3" stroke="#c99a45" stroke-width="2" stroke-linecap="round"/><circle cx="52" cy="-4" r="2.6" fill="#e6b95c"/><path class="gd-w" d="M46.5-7.5a6.5 6.5 0 0 1 11 0" fill="none" stroke="#c98a2b" stroke-width="1.8" stroke-linecap="round"/><path class="gd-w" d="M42.5-10.5a11.5 11.5 0 0 1 19 0" fill="none" stroke="#c98a2b" stroke-width="1.8" stroke-linecap="round"/></g>' +
    '<path d="M12 55h9v4h-9zM51 55h9v4h-9z" fill="#4e2c13"/><rect x="2" y="15" width="68" height="42" rx="11" fill="url(#gdA)"/><rect x="4.5" y="17.5" width="63" height="37" rx="9" fill="none" stroke="#d9b06a" stroke-opacity=".7"/>' +
    '<rect x="9" y="22" width="54" height="13" rx="4.5" fill="url(#gdB)"/><path d="M16.5 25v4M29.5 25v4M42.5 25v4M55.5 25v4" stroke="#8a5c0e" stroke-width="1.4" stroke-linecap="round"/><path d="M23 25v2M36 25v2M49 25v2" stroke="#8a5c0e" stroke-opacity=".5" stroke-linecap="round"/><path class="gd-nd" d="M16.5 23.5v10" stroke="#b3261e" stroke-width="2" stroke-linecap="round"/>' +
    '<rect x="9" y="39" width="32" height="12" rx="4.5" fill="url(#gdB)"/><path d="M14 42v6M18 42v6M22 42v6M26 42v6M30 42v6M34 42v6" stroke="#b98d4f" stroke-width="1.5" stroke-linecap="round"/><circle cx="56" cy="45" r="6.5" fill="#e9cd8d" stroke="#5b3416"/><path d="M56 45v-4" stroke="#5b3416" stroke-width="1.6" stroke-linecap="round"/><circle class="gd-l" cx="45.5" cy="45" r="1.8" fill="#d8452f"/></svg>';
  var card, ring, tx, i = 0, done = false, frame = 0;
  function num(n) { return EN ? String(n) : "٠١٢٣٤"[n]; }
  function box() {
    var r = shown(STEPS[i][0]).map(function (e) { return e.getBoundingClientRect(); }); if (!r.length) return null;
    var l = Math.min.apply(0, r.map(function (x) { return x.left; })), t = Math.min.apply(0, r.map(function (x) { return x.top; }));
    return { l: l, t: t, w: Math.max.apply(0, r.map(function (x) { return x.right; })) - l, h: Math.max.apply(0, r.map(function (x) { return x.bottom; })) - t };
  }
  function place() {
    frame = 0; if (done) return;
    var b = box(); if (!b) { ring.classList.remove("in"); return; }
    var p = [6, 6, 0, 3][i], e = shown(STEPS[i][0])[0], rad = parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0;
    var x = Math.max(2, b.l - p), y = b.t - p, w = Math.min(innerWidth - 2, b.l + b.w + p) - x, h = b.h + 2 * p;
    ring.style.cssText = "width:" + w + "px;height:" + h + "px;border-radius:" + Math.min(h / 2, rad + p) + "px;transform:translate(" + x + "px," + y + "px)";
    ring.classList.add("in");
    var c = card.getBoundingClientRect(), mid = b.l + b.w / 2, under = b.t > c.top, ca = card.querySelector(".gd-c");
    ca.className = "gd-c " + (under ? "dn" : "up");
    ca.style.left = Math.max(28, Math.min(c.width - 28, mid - c.left)) + "px";
    var s = card.querySelector("svg").getBoundingClientRect(), a = under ? 0 : Math.atan2(mid - (s.left + s.width * .72), Math.max(40, s.top - b.t)) * 180 / Math.PI;
    card.querySelector(".gd-an").style.transform = "rotate(" + Math.max(-52, Math.min(40, a)).toFixed(1) + "deg)";
  }
  function ask(e) { if (e) ring.classList.remove("go"); if (!frame) frame = requestAnimationFrame(place); }
  /* bring the part into the clear space between the top line and the card */
  function clear() {
    var b = box(); if (!b) return;
    var e = shown(STEPS[i][0])[0], top = 84, low = card.offsetTop - 24, to = null;
    if (e.closest(".tabs-bottom")) return;
    if (e.closest("header")) { if (b.t < 0) to = 0; }
    else if (b.t < top || b.t + b.h > low) to = Math.max(0, scrollY + b.t - Math.max(top, (top + low - b.h) / 2));
    if (to !== null) { ring.classList.remove("go"); scrollTo({ top: to, behavior: calm ? "instant" : "smooth" }); }
  }
  function fill() {
    var s = STEPS[i], last = i === STEPS.length - 1;
    tx.innerHTML = '<b class="gd-t">' + s[1] + "</b><p>" + s[2] + "</p>";
    card.querySelector(".gd-n").textContent = EN ? "Step " + (i + 1) + " of 4" : num(i + 1) + " من ٤";
    card.querySelector(".gd-go").textContent = last ? (EN ? "Done" : "إنهاء") : (EN ? "Next" : "التالي");
    var x = card.querySelector(".gd-x"), add = last && canAdd();
    x.hidden = last && !add; x.textContent = add ? (EN ? "Add to Home Screen" : "ضيفها لشاشتك") : (EN ? "End" : "إنهاء"); x.dataset.add = add ? "1" : "";
    var d = (EN ? i : 3 - i) * 13; card.querySelector(".gd-nd").style.transform = "translateX(" + d + "px)";
  }
  function canAdd() {
    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && !(window.matchMedia("(display-mode:standalone)").matches || navigator.standalone) && !!(window.SakinaPWA && window.SakinaPWA.showInstallPrompt);
  }
  function go(n) {
    i = n; ring.classList.add("go"); tx.classList.add("off");
    setTimeout(function () { if (done) return; fill(); tx.classList.remove("off"); clear(); place(); }, calm ? 0 : 160);
  }
  function end() {
    if (done) return; done = true; document.documentElement.classList.remove("gd-open");
    card.classList.remove("in", "first-tips"); ring.classList.remove("in");
    removeEventListener("scroll", ask); removeEventListener("resize", ask);
    ["click", "input", "focusin"].forEach(function (ev) { document.removeEventListener(ev, away, true); });
    document.removeEventListener("playing", played, true); document.removeEventListener("keydown", key, true);
    setTimeout(function () { card.remove(); ring.remove(); }, 340);
  }
  /* the page stays live: starting the radio moves the guide on, opening anything else ends it */
  function played() { if (i === 0) go(1); }
  function away(e) {
    if (card.contains(e.target) || !e.target.closest) return;
    if (e.type !== "click" ? /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) : e.target.closest("a,.hub-search,#remindersBtn,#installBtn")) end();
  }
  function key(e) { if (e.key === "Escape") end(); }
  function open() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    document.documentElement.classList.add("gd-open");
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    ring = document.createElement("div"); ring.className = "gd-r"; ring.setAttribute("aria-hidden", "true");
    card = document.createElement("section"); card.className = "gd first-tips"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", EN ? "A quick guide to Sakina" : "دليل سريع لسكينة");
    card.innerHTML = '<i class="gd-c" aria-hidden="true"></i><div class="gd-top">' + ART + '<div class="gd-tx" aria-live="polite"></div></div><div class="gd-b"><span class="gd-n"></span><button type="button" class="gd-x"></button><button type="button" class="gd-go"></button></div>';
    tx = card.querySelector(".gd-tx"); fill();
    document.body.appendChild(ring); document.body.appendChild(card);
    card.querySelector(".gd-go").addEventListener("click", function () { if (i < STEPS.length - 1) go(i + 1); else end(); });
    card.querySelector(".gd-x").addEventListener("click", function () { var add = this.dataset.add; end(); if (add) window.SakinaPWA.showInstallPrompt(); });
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    ["click", "input", "focusin"].forEach(function (ev) { document.addEventListener(ev, away, true); });
    document.addEventListener("playing", played, true); document.addEventListener("keydown", key, true);
    clear(); place(); requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.add("in"); }); });
    setTimeout(function () { if (!done) ask(); }, 480);
  }
  /* never over something already started: wait for a quiet moment on the home view, and give up after a minute */
  var last = 0, tries = 0, EV = ["pointerdown", "keydown", "input", "wheel", "touchmove"];
  function touched() { last = Date.now(); }
  function wait() {
    var a = document.activeElement, home = document.getElementById("sceneListen");
    if (seen() && !again) return;
    /* Jan 2 (his iPhone): asked for by /?guide=1, it no longer waits for a quiet minute or for the install, alert or
       update cards (a returning visitor on a phone gets one of those within two seconds, so it used to give up); those
       cards step aside while it shows and come back when it ends. A first visit still waits for a quiet moment. */
    if (document.hidden || !home || !home.getClientRects().length || (!again && (Date.now() - last < 4000 ||
      document.querySelector("#sheet.show,.dz.in,.sakina-pwa-sheet,#sakinaUpdatePrompt,.vc-ov"))) || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { if (++tries < 30) setTimeout(wait, 2000); return; }
    EV.forEach(function (ev) { document.removeEventListener(ev, touched, true); });
    open();
  }
  /* Jan 2: the TV's «جولة على الصفحة» plays the tour again, as often as asked */
  window.sakinaGuideReplay = function () { if (card && !done) return; done = false; i = 0; open(); };
  EV.forEach(function (ev) { document.addEventListener(ev, touched, { capture: true, passive: true }); });
  setTimeout(wait, 2500);
})();
