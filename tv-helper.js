/* The old TV, version 2 (Jan 2, his notes on the first one: «صوت شش مزعج»، «في الدليل يحرك الشاشه وهو بيشرح الحاجه»،
   «مفيش شرح للموقع والتابات كلها كامله»، «تصميمها محتاج يتحسن»، «البحث فيها بدائي»، «مكان التلفزيون ثابت مش بينفع احركه
   من مكانه واخفيه علي جنب»، and «مغطي جزء»).
   A small wooden TV rests tucked at the edge of every tab, so it never sits on a card. Pull it out and drop it anywhere (it
   snaps to the nearest side and remembers the spot), push it back to the edge to tuck it away, or tap it to turn it on: it
   grows to fill the screen and everything shows inside its curved glass: the guide (with a real tour that moves the page
   and lights each part while the TV explains it, on every tab), the search, what suits this hour, and what Sakina is.
   The sound is a very soft short click, and a switch on the set keeps it quiet for good. Never over the player or the tab
   bar, hidden while typing, still when motion is reduced. No generated text: every line is ours, and every result comes
   from the site's own search (sakina-tools.js) and index. */
(function () {
  "use strict";
  if (window.sakinaTV) return;
  var D = document, R = D.documentElement;
  if (R.lang === "en" || !D.getElementById("v-radio")) return;
  window.sakinaTV = {};
  var app = window.sakinaApp || {}, AR = "٠١٢٣٤٥٦٧٨٩";
  function ard(n) { return String(n).replace(/\d/g, function (d) { return AR[d]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k, d) { try { var v = localStorage.getItem("sakina:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  function calm() { return R.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion:reduce)").matches; }
  function track(n, p) { try { app.track && app.track(n, p || {}); } catch (e) {} }
  function $(s, r) { return (r || D).querySelector(s); }
  function vis(e) { return !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"); }
  function dockH() { return parseFloat(getComputedStyle(R).getPropertyValue("--dock-h")) || 0; }
  function headH() { var h = $("header.top"); return h ? Math.max(0, h.getBoundingClientRect().bottom) : 64; }
  /* the words people type: no diacritics or tatweel, one alef, ه for ة, ي for ى, و for ؤ, ي for ئ */
  function nn(s) { return String(s || "").replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/\s+/g, " ").trim().toLowerCase(); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var c = [i]; for (j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  }

  var EASE = "cubic-bezier(.33,1,.68,1)";
  var CSS =
    /* the small set in the corner */
    ".tvm{position:fixed;z-index:9400;left:0;top:0;width:64px;height:62px;padding:0;border:0;background:none;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;filter:drop-shadow(0 6px 10px rgba(40,22,8,.28));transition:opacity .2s ease,transform .35s " + EASE + ",left .35s " + EASE + ",top .35s " + EASE + "}" +
    ".tvm.drag{transition:opacity .2s ease;cursor:grabbing;filter:drop-shadow(0 14px 18px rgba(40,22,8,.38))}.tvm.tuck-l{transform:translateX(-66%)}.tvm.tuck-r{transform:translateX(66%)}.tvm.tuck-l.peek{transform:translateX(-8%)}.tvm.tuck-r.peek{transform:translateX(8%)}" +
    ".tvm svg{display:block;width:64px;height:62px;overflow:visible}.tvm:active{transform:scale(.94)}.tvm:focus-visible{outline:2px solid var(--gold);outline-offset:4px;border-radius:14px}" +
    ".tvm.off{opacity:0;pointer-events:none}.tvm[hidden]{display:none}" +
    ".tvm .tvm-scan{animation:tvScan 5.5s linear infinite}@keyframes tvScan{0%{transform:translateY(0);opacity:0}8%{opacity:.5}60%{opacity:.35}100%{transform:translateY(26px);opacity:0}}" +
    ".tvm .tvm-ant{transform-origin:32px 15px;animation:tvAnt 6s ease-in-out infinite}@keyframes tvAnt{0%,100%{transform:rotate(0)}50%{transform:rotate(2.5deg)}}" +
    ".tvm-tag{position:absolute;bottom:68px;inset-inline-end:0;white-space:nowrap;padding:8px 12px;border-radius:12px;background:var(--panel);border:1px solid var(--rule);color:var(--ink);font:500 .8125rem/1.4 var(--f-body);box-shadow:0 8px 20px -12px rgba(0,0,0,.45);opacity:0;transform:translateY(6px);transition:opacity .4s " + EASE + ",transform .4s " + EASE + ";pointer-events:none}.tvm-tag.in{opacity:1;transform:none}" +
    "html.tv-open{overflow:hidden}html.tv-open body{overflow:hidden}" +
    /* the open set */
    ".tvo{position:fixed;inset:0;z-index:99985;font-family:var(--f-body)}.tvo[hidden]{display:none}" +
    ".tvo-bg{position:absolute;inset:0;background:rgba(14,10,6,.62);opacity:0;transition:opacity .4s ease}.tvo.in .tvo-bg{opacity:1}" +
    ".tvs{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 30px);bottom:calc(env(safe-area-inset-bottom,0px) + 10px);width:min(calc(100vw - 20px),720px);max-height:940px;margin-inline:auto;transform-origin:50% 50%;" +
      "translate:-50% 0;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:10px;padding:14px 14px 12px;border-radius:30px;" +
      "background:repeating-linear-gradient(92deg,rgba(255,220,170,.05) 0 2px,transparent 2px 7px,rgba(60,25,5,.06) 7px 9px,transparent 9px 15px),linear-gradient(180deg,#a06a3b,#7a4722 55%,#5e3416);box-shadow:inset 0 2px 0 rgba(255,225,170,.35),inset 0 -3px 0 rgba(0,0,0,.25),inset 0 0 0 1px rgba(255,214,150,.25),0 30px 60px -20px rgba(0,0,0,.7)}" +
    "@media(min-height:960px){.tvs{top:50%;bottom:auto;height:900px;translate:-50% -50%}}" +
    ".tvs::before{content:'';position:absolute;inset:6px;border-radius:25px;border:1px solid rgba(233,196,128,.45);pointer-events:none}" +
    ".tvs-ant{position:absolute;left:50%;top:-30px;width:120px;height:34px;margin-left:-60px;pointer-events:none;overflow:visible}" +
    ".tvs-plate{position:absolute;left:50%;top:-1px;translate:-50% -50%;padding:2px 14px;border-radius:999px;background:linear-gradient(#e9cd8d,#c79a4a);color:#4a2a10;font:700 .8125rem/1.5 var(--f-display2,var(--f-body));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 2px 4px rgba(0,0,0,.3)}" +
    /* the curved glass: Paper shows a warm lit screen, Night a deep one; the picture is always in the site's fonts */
    ".tvs-scr{--s-bg:#f2e9d3;--s-bg2:#e6d9b9;--s-ink:#2b2117;--s-dim:#6b5a45;--s-line:rgba(70,48,20,.16);--s-card:rgba(255,252,242,.72);--s-acc:#8a5c0e;" +
      "position:relative;min-height:0;border-radius:34px/40px;overflow:hidden;background:radial-gradient(120% 90% at 50% 40%,var(--s-bg),var(--s-bg2));color:var(--s-ink);" +
      "box-shadow:0 0 0 3px #c99a4e,0 0 0 4px #6b4214,0 0 0 7px #3a210d,inset 0 0 0 4px #2a170a,inset 0 0 0 6px rgba(0,0,0,.35),inset 0 0 48px rgba(40,25,8,.35)}" +
    "html[data-theme='dark'] .tvs-scr{--s-bg:#15241f;--s-bg2:#0b1512;--s-ink:#ece4cf;--s-dim:#a9b3a6;--s-line:rgba(236,228,207,.14);--s-card:rgba(255,255,255,.05);--s-acc:#e3c27c}" +
    ".tvs-scr::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(70% 38% at 30% 6%,rgba(255,255,255,.26),transparent 70%),repeating-linear-gradient(180deg,transparent 0 2px,rgba(0,0,0,.035) 2px 3px);box-shadow:inset 0 0 90px rgba(0,0,0,.28)}" +
    ".tvs-body{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:28px 22px 32px;outline:0;transition:opacity .25s ease}" +
    ".tvs-body.dark{opacity:0}" +
    ".tvs-noise{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;image-rendering:pixelated;mix-blend-mode:normal}.tvs-noise.on{opacity:1}" +
    ".tvs-on{position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#fff;box-shadow:0 0 14px 4px rgba(255,255,255,.8);opacity:0;pointer-events:none}" +
    ".tvs-on.up{animation:tvOn .5s " + EASE + " forwards}@keyframes tvOn{0%{opacity:1;transform:scaleX(0)}35%{opacity:1;transform:scaleX(1)}100%{opacity:0;transform:scaleX(1) scaleY(260)}}" +
    ".tvs-on.down{animation:tvOff .34s ease-in forwards}@keyframes tvOff{0%{opacity:0;transform:scaleX(1) scaleY(200)}40%{opacity:1;transform:scaleX(1) scaleY(1)}85%{opacity:1;transform:scaleX(.02) scaleY(1)}100%{opacity:0;transform:scaleX(0)}}" +
    /* the controls under the glass */
    ".tvs-ctl{display:grid;grid-template-columns:48px minmax(0,1fr) 56px;align-items:center;gap:10px;padding:2px 2px 0}" +
    ".tvs-knob,.tvs-dial{position:relative;width:48px;height:48px;padding:0;border:0;border-radius:50%;cursor:pointer;background:radial-gradient(circle at 35% 30%,#f4dfae,#c99a4e 60%,#8a5a22);box-shadow:0 3px 0 #3d2210,0 5px 8px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.5);-webkit-tap-highlight-color:transparent}" +
    ".tvs-dial{width:56px;height:56px}.tvs-knob:active,.tvs-dial:active{translate:0 1px;box-shadow:0 2px 0 #3d2210,0 3px 6px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.5)}" +
    ".tvs-knob svg,.tvs-dial svg{position:absolute;inset:0;width:100%;height:100%}.tvs-dial .tvs-ptr{transform-origin:28px 28px;transition:transform .35s " + EASE + "}" +
    ".tvs-knob:focus-visible,.tvs-dial:focus-visible,.tvs-key:focus-visible{outline:2px solid #f3d48f;outline-offset:3px}" +
    ".tvs-keys{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:5px;border-radius:14px;background:rgba(40,20,6,.45);box-shadow:inset 0 2px 4px rgba(0,0,0,.45)}" +
    ".tvs-key{min-width:0;min-height:44px;padding:4px 2px;border:0;border-radius:9px;cursor:pointer;background:linear-gradient(#fbf2dc,#e5d3aa);color:#4a2f14;font:600 .8125rem/1.25 var(--f-body);box-shadow:0 3px 0 #9d7a45,0 4px 5px rgba(0,0,0,.3);transition:translate .12s ease,box-shadow .12s ease;-webkit-tap-highlight-color:transparent}" +
    ".tvs-key[aria-selected='true']{translate:0 2px;background:linear-gradient(#ecd9ad,#d9bf85);color:#2f1b08;box-shadow:0 1px 0 #9d7a45,inset 0 2px 3px rgba(80,50,10,.35)}" +
    ".tvs-key .n{display:block;font-size:.75rem;color:#8a5c0e;font-weight:700}" +
    /* the picture */
    ".tv-h{margin:0 0 4px;font:400 1.75rem/1.35 var(--f-display2,var(--f-display));color:var(--s-ink)}.tv-lead{margin:0 0 24px;color:var(--s-dim);font-size:.9375rem;line-height:1.8}" +
    ".tv-k{display:flex;align-items:center;gap:8px;margin:0 0 8px;font-size:.8125rem;font-weight:600;color:var(--s-acc);letter-spacing:.01em}" +
    ".tv-k::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--s-acc);box-shadow:0 0 8px var(--s-acc)}" +
    ".tv-sec{margin:0 0 28px}.tv-sec>h3{margin:0 0 12px;font:600 1.0625rem/1.5 var(--f-body);color:var(--s-ink)}" +
    ".tv-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}" +
    ".tv-row{display:grid;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;gap:12px;min-height:60px;padding:10px 12px;border-radius:14px;background:var(--s-card);border:1px solid var(--s-line);color:inherit;text-decoration:none;text-align:start;width:100%;font:inherit;cursor:pointer}" +
    ".tv-row:active{translate:0 1px}.tv-row:focus-visible{outline:2px solid var(--s-acc);outline-offset:2px}" +
    ".tv-ic{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--s-acc) 14%,transparent);color:var(--s-acc)}.tv-ic svg{width:22px;height:22px}.tv-ic b{font:700 .8125rem/1 var(--f-body)}" +
    ".tv-row b.t{display:block;font-weight:600;font-size:1rem;line-height:1.5}.tv-row small{display:block;color:var(--s-dim);font-size:.8125rem;line-height:1.6}" +
    ".tv-go{padding:6px 12px;border-radius:999px;border:1px solid color-mix(in srgb,var(--s-acc) 45%,transparent);color:var(--s-acc);font-size:.8125rem;font-weight:600;white-space:nowrap}" +
    ".tv-hero{display:block;padding:20px 18px;border-radius:18px;background:linear-gradient(160deg,color-mix(in srgb,var(--s-acc) 20%,var(--s-card)),var(--s-card));border:1px solid color-mix(in srgb,var(--s-acc) 35%,var(--s-line));color:inherit;text-decoration:none;text-align:start;width:100%;font:inherit;cursor:pointer;margin:0 0 28px}" +
    ".tv-hero .tv-k{margin-bottom:6px}.tv-hero b{display:block;font:400 1.5rem/1.4 var(--f-display2,var(--f-display))}.tv-hero small{display:block;margin-top:4px;color:var(--s-dim);font-size:.9375rem;line-height:1.7}.tv-hero .tv-go{display:inline-block;margin-top:16px}" +
    ".tv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" +
    ".tv-tile{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-height:88px;padding:12px;border-radius:14px;background:var(--s-card);border:1px solid var(--s-line);color:inherit;text-decoration:none;font:inherit;text-align:start;cursor:pointer}" +
    ".tv-tile b{font-size:.9375rem;font-weight:600;line-height:1.45}.tv-tile:focus-visible{outline:2px solid var(--s-acc);outline-offset:2px}" +
    ".tv-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin-top:8px;border-radius:999px;border:0;background:var(--s-acc);color:var(--s-bg);font:600 .9375rem/1.4 var(--f-body);cursor:pointer}" +
    ".tv-field{display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:0 14px;min-height:52px;border-radius:16px;background:var(--s-card);border:1px solid var(--s-line)}.tv-field svg{flex:none;width:20px;height:20px;color:var(--s-dim)}" +
    ".tv-field input{flex:1;min-width:0;height:50px;border:0;background:none;color:var(--s-ink);font:400 1rem/1.4 var(--f-body);outline:0}.tv-field input::placeholder{color:var(--s-dim)}.tv-field input::-webkit-search-cancel-button{-webkit-appearance:none}" +
    ".tv-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 20px}.tv-chip{min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid var(--s-line);background:var(--s-card);color:var(--s-ink);font:500 .875rem/1.4 var(--f-body);cursor:pointer}" +
    ".tv-res{display:grid;gap:8px}.tv-res .group-h{margin:12px 2px 0;font-size:.8125rem;font-weight:600;color:var(--s-acc)}" +
    ".tv-res .hs-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:8px 14px;border-radius:14px;background:var(--s-card);border:1px solid var(--s-line);color:var(--s-ink);text-decoration:none}" +
    ".tv-res .hs-row>a{display:flex;align-items:center;gap:10px;flex:1;min-width:0;color:inherit;text-decoration:none;min-height:44px}.tv-res .hs-row b{font-weight:600;font-size:.95rem}.tv-res .hs-row small{flex:none;color:var(--s-dim);font-size:.75rem}" +
    ".tv-res .chip{flex:none;min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid color-mix(in srgb,var(--s-acc) 45%,transparent);background:none;color:var(--s-acc);font:600 .8125rem/1 var(--f-body)}" +
    ".tv-res .hs-ayah>a{flex-direction:column;align-items:flex-start;gap:4px}.tv-res .qs-text{margin:0;font-family:var(--f-quran);font-size:1.15rem;line-height:1.9}.tv-res mark{background:color-mix(in srgb,var(--s-acc) 28%,transparent);color:inherit;border-radius:4px}" +
    ".tv-res .qs-num{display:grid;place-items:center;min-width:32px;height:32px;border-radius:50%;background:color-mix(in srgb,var(--s-acc) 14%,transparent);color:var(--s-acc);font-size:.8125rem;font-weight:700}" +
    ".tv-res .hs-none{margin:8px 2px;color:var(--s-dim)}.tv-res .more{justify-self:center;min-height:44px;padding:8px 18px;border-radius:999px;border:1px solid var(--s-line);background:none;color:var(--s-ink);font:inherit}" +
    ".tv-p{margin:0 0 16px;font-size:1rem;line-height:1.85;max-width:62ch}" +
    ".tv-pick{animation:tvIn .5s " + EASE + " both}@keyframes tvIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}" +
    "@media(prefers-reduced-motion:reduce){.tvm,.tvm-tag,.tvo-bg,.tvs-body,.tvs-dial .tvs-ptr,.tvs-key{transition:none}.tvm .tvm-scan,.tvm .tvm-ant,.tv-pick{animation:none}}" +
    "html[data-motion='reduce'] :is(.tvm .tvm-scan,.tvm .tvm-ant,.tv-pick){animation:none}" +
    "html.kb-open .tvm,html.gd-open .tvm,html.tv-tour .tvm{opacity:0;pointer-events:none}" +
    /* the sound switch on the cabinet */
    ".tvs-lamp{position:absolute;top:-6px;inset-inline-end:22px;width:10px;height:10px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#ffd7a0,#e0542f 60%,#8a1f12);box-shadow:0 0 8px rgba(255,120,60,.8)}" +
    /* the tour: the TV stands small at the foot of the screen and the page moves under it, each part lit in turn */
    ".tvt{position:fixed;z-index:99986;left:50%;translate:-50% 0;bottom:calc(var(--dock-h,80px) + 12px + env(safe-area-inset-bottom,0px));width:min(calc(100vw - 20px),460px);padding:10px 10px 10px;border-radius:22px;font-family:var(--f-body);" +
      "background:repeating-linear-gradient(92deg,rgba(255,220,170,.05) 0 2px,transparent 2px 7px,rgba(60,25,5,.06) 7px 9px,transparent 9px 15px),linear-gradient(180deg,#a06a3b,#7a4722 55%,#5e3416);box-shadow:inset 0 2px 0 rgba(255,225,170,.35),inset 0 0 0 1px rgba(255,214,150,.25),0 18px 40px -12px rgba(0,0,0,.6);opacity:0;transform:translateY(16px);transition:opacity .4s " + EASE + ",transform .4s " + EASE + "}" +
    ".tvt.in{opacity:1;transform:none}.tvt .tvs-scr{border-radius:18px/22px;min-height:0}" +
    ".tvt-in{position:relative;padding:14px 16px 12px;transition:opacity .16s ease}.tvt-in.off{opacity:0}" +
    ".tvt-k{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-size:.75rem;font-weight:600;color:var(--s-acc)}.tvt-k::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--s-acc);box-shadow:0 0 8px var(--s-acc)}" +
    ".tvt-t{display:block;margin:0 0 4px;font:400 1.25rem/1.4 var(--f-display2,var(--f-display));color:var(--s-ink)}.tvt-d{margin:0;font-size:.9375rem;line-height:1.75;color:var(--s-ink)}" +
    ".tvt-b{display:flex;align-items:center;gap:8px;margin-top:10px}.tvt-n{margin-inline-end:auto;font-size:.8125rem;color:#f3e2bd;white-space:nowrap}" +
    ".tvt-b button{min-height:44px;padding:8px 16px;border-radius:999px;border:0;cursor:pointer;font:600 .9375rem/1.3 var(--f-body);background:linear-gradient(#fbf2dc,#e5d3aa);color:#4a2f14;box-shadow:0 3px 0 #9d7a45}" +
    ".tvt-b .tvt-go{background:linear-gradient(#f3d48f,#d9a94e);color:#3a230b}.tvt-b .tvt-x{padding-inline:12px;background:none;box-shadow:none;color:#f3e2bd}.tvt-b button:focus-visible{outline:2px solid #f3d48f;outline-offset:2px}.tvt-b button[disabled]{opacity:.45}" +
    ".tvr{position:fixed;z-index:99984;left:0;top:0;pointer-events:none;border:2px solid #f0cf86;border-radius:14px;box-shadow:0 0 0 200vmax rgba(8,14,12,.5),0 0 0 6px rgba(240,207,134,.28);opacity:0;transition:opacity .3s ease,transform .45s " + EASE + ",width .45s " + EASE + ",height .45s " + EASE + "}" +
    ".tvr.in{opacity:1}" +
    "@media(prefers-reduced-motion:reduce){.tvt,.tvr,.tvt-in{transition:none}.tvt{transform:none}}html[data-motion='reduce'] :is(.tvt,.tvr,.tvt-in){transition:none}" +
    /* the search: suggestions, recent searches and «did you mean» */
    ".tv-fix{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px}.tv-fix b{font-size:.8125rem;color:var(--s-acc);font-weight:600}" +
    ".tv-det{margin:0 0 10px;border-radius:14px;background:var(--s-card);border:1px solid var(--s-line)}.tv-det>summary{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 14px;cursor:pointer;list-style:none;font-weight:600}" +
    ".tv-det>summary::-webkit-details-marker{display:none}.tv-det>summary::after{content:'';margin-inline-start:auto;width:8px;height:8px;border-inline-end:2px solid var(--s-dim);border-bottom:2px solid var(--s-dim);transform:rotate(45deg);transition:transform .2s ease}.tv-det[open]>summary::after{transform:rotate(-135deg)}" +
    ".tv-det ul{margin:0;padding:0 18px 14px 14px;padding-inline-start:30px;font-size:.9375rem;line-height:1.8}.tv-det li{margin:0 0 6px}.tv-det .tv-go{display:inline-block;margin:0 14px 14px}" +
    /* ===== v2 look (his note «كبير والتصميم حاسه مش جذاب»): a real set, not a panel. It stands between the header and the tabs,
       about 88% of the width and at most 70% of the height, a walnut cabinet with a dark curved glass on the left and the classic
       column on the right: the channel dial, the power knob, the speaker grille and the brand plate; push keys under the glass, short legs. */
    ".tvo{top:var(--tv-t,0);bottom:var(--tv-b,0)}" +
    ".tvs{top:50%;bottom:auto;height:min(640px,70vh,calc(100% - 56px));width:min(88vw,560px);translate:-50% -46%;display:flex;flex-direction:column;gap:10px;padding:14px 14px 14px;border-radius:26px;max-height:none}" +
    "@media(min-height:960px){.tvs{top:50%;height:min(640px,70vh,calc(100% - 56px));translate:-50% -46%}}" +
    ".tvs::before{border-radius:21px}" +
    ".tvs-ant{top:-30px}.tvs-ant svg{display:block;transform-origin:50% 100%;animation:tvAnt 6s ease-in-out infinite}" +
    ".tvs-face{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 60px;gap:12px;direction:ltr}" +
    ".tvs-face>.tvs-scr{direction:rtl}" +
    ".tvs-scr,html[data-theme='dark'] .tvs-scr{--s-bg:#22302b;--s-bg2:#070c0a;--s-ink:#f3e7ca;--s-dim:#b9b19b;--s-line:rgba(243,231,202,.13);--s-card:rgba(255,238,196,.055);--s-acc:#e8c57e;border-radius:30px/40px;text-shadow:0 0 7px rgba(255,214,140,.14)}" +
    ".tvs-scr::after{animation:tvBreath 4.8s ease-in-out infinite alternate}@keyframes tvBreath{from{opacity:.82}to{opacity:1}}" +
    ".tvs-side{display:flex;flex-direction:column;align-items:center;gap:12px;padding:10px 0 8px;border-radius:16px;background:linear-gradient(180deg,#6b3d1b,#4a270e);box-shadow:inset 0 2px 5px rgba(0,0,0,.45),inset 0 -1px 0 rgba(255,210,150,.15)}" +
    ".tvs-side .tvs-dial{width:50px;height:50px}.tvs-side .tvs-knob{width:44px;height:44px}" +
    ".tvs-grill{flex:1;width:38px;min-height:36px;border-radius:9px;background:repeating-linear-gradient(0deg,#2c1707 0 3px,#8f6739 3px 5px);box-shadow:inset 0 1px 3px rgba(0,0,0,.6),0 1px 0 rgba(255,220,170,.15)}" +
    ".tvs-side .tvs-lamp{position:static;flex:none}" +
    ".tvs-side .tvs-plate{position:static;translate:none;padding:1px 8px;font-size:.6875rem;line-height:1.5}" +
    ".tvs-keys{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:5px;border-radius:12px;background:rgba(40,20,6,.5);box-shadow:inset 0 2px 4px rgba(0,0,0,.5)}" +
    ".tvs-key{min-height:44px;font-size:.75rem;line-height:1.2;border-radius:8px;box-shadow:0 3px 0 #9d7a45,0 4px 4px rgba(0,0,0,.3)}.tvs-key .n{font-size:.6875rem}" +
    ".tvs-key[aria-selected='true']{translate:0 2px;box-shadow:0 1px 0 #9d7a45,inset 0 2px 3px rgba(80,50,10,.35)}" +
    ".tvs-leg{position:absolute;bottom:-11px;left:16%;width:26px;height:12px;border-radius:0 0 6px 6px;background:linear-gradient(#4a2a10,#2e1808);box-shadow:0 3px 4px rgba(0,0,0,.35)}.tvs-leg2{left:auto;right:16%}" +
    /* the picture: a smaller scale for the glass, tighter steps */
    ".tvs-body{padding:20px 16px 24px}.tv-h{font-size:1.375rem;margin-bottom:2px}.tv-lead{font-size:.875rem;line-height:1.7;margin-bottom:16px}" +
    ".tv-sec{margin-bottom:20px}.tv-sec>h3{font-size:.9375rem;margin-bottom:8px;color:var(--s-acc)}" +
    ".tv-row{min-height:52px;padding:8px 10px;gap:10px;grid-template-columns:34px minmax(0,1fr) auto}.tv-ic{width:34px;height:34px;border-radius:10px}.tv-ic svg{width:19px;height:19px}" +
    ".tv-row b.t{font-size:.9375rem}.tv-row small{font-size:.75rem}.tv-go{padding:4px 10px;font-size:.75rem}" +
    ".tv-hero{padding:16px 14px;margin-bottom:20px;border-radius:16px}.tv-hero b{font-size:1.25rem}.tv-hero small{font-size:.875rem}" +
    ".tv-p{font-size:.9375rem;line-height:1.8;margin-bottom:12px}" +
    ".tv-grid{gap:8px}.tv-tile{min-height:0;flex-direction:row;align-items:center;gap:10px;padding:10px;min-height:52px}.tv-tile b{font-size:.875rem}" +
    ".tv-det>summary{min-height:52px;padding:8px 12px;font-size:.9375rem}.tv-det ul{font-size:.875rem;line-height:1.75}" +
    ".tvs-body.roll{animation:tvRoll .24s cubic-bezier(.33,1,.68,1)}@keyframes tvRoll{from{transform:translateY(-14px);opacity:.4}to{transform:none;opacity:1}}" +
    "@media(prefers-reduced-motion:reduce){.tvs-ant svg,.tvs-scr::after,.tvs-body.roll{animation:none}}html[data-motion='reduce'] :is(.tvs-ant svg,.tvs-scr::after,.tvs-body.roll){animation:none}";

  var MINI = '<svg viewBox="0 0 64 62" aria-hidden="true"><defs>' +
    '<linearGradient id="tvW" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a8703f"/><stop offset="1" stop-color="#6e3f1d"/></linearGradient>' +
    '<radialGradient id="tvG" cx=".38" cy=".3" r=".9"><stop stop-color="#4b5a55"/><stop offset=".6" stop-color="#1d2725"/><stop offset="1" stop-color="#0c1110"/></radialGradient>' +
    '<clipPath id="tvC"><rect x="9" y="21" width="34" height="27" rx="8"/></clipPath></defs>' +
    '<g class="tvm-ant"><path d="M32 16 20 3M32 16 45 2" stroke="#3b2413" stroke-width="1.8" stroke-linecap="round"/><circle cx="20" cy="3" r="2" fill="#c99a45"/><circle cx="45" cy="2" r="2" fill="#c99a45"/><path d="M26 17h12l-2-3h-8z" fill="#3b2413"/></g>' +
    '<path d="M13 56h7l-1.5 5h-4zM44 56h7l-1.5 5h-4z" fill="#3b2413"/>' +
    '<rect x="3" y="16" width="58" height="41" rx="10" fill="url(#tvW)"/><rect x="5.5" y="18.5" width="53" height="36" rx="8" fill="none" stroke="#e3b872" stroke-opacity=".55"/>' +
    '<rect x="7.5" y="19.5" width="37" height="30" rx="9" fill="#2a170a"/>' +
    '<rect x="9" y="21" width="34" height="27" rx="8" fill="url(#tvG)"/>' +
    '<g clip-path="url(#tvC)"><rect class="tvm-scan" x="9" y="21" width="34" height="2" fill="#d9e6df" opacity="0"/><path d="M26 29l1.2 3.6 3.8.1-3 2.3 1.1 3.6-3.1-2.2-3.1 2.2 1.1-3.6-3-2.3 3.8-.1z" fill="#e3c27c" opacity=".85"/></g>' +
    '<ellipse cx="18" cy="25" rx="8" ry="3.2" fill="#fff" opacity=".16"/>' +
    '<circle cx="52" cy="27" r="4.6" fill="#e9cd8d" stroke="#4a2a10" stroke-width="1"/><path d="M52 27l2.5-2.5" stroke="#4a2a10" stroke-width="1.4" stroke-linecap="round"/>' +
    '<circle cx="52" cy="39" r="4.6" fill="#e9cd8d" stroke="#4a2a10" stroke-width="1"/><path d="M52 39v-3.4" stroke="#4a2a10" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M48 47h8M48 50h8" stroke="#3b2413" stroke-width="1.2" stroke-linecap="round" opacity=".7"/></svg>';
  var ANT = '<svg viewBox="0 0 120 34" aria-hidden="true"><path d="M60 32 26 4M60 32 96 2" stroke="#3b2413" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="4" r="4" fill="#c99a45"/><circle cx="96" cy="2" r="4" fill="#c99a45"/><path d="M46 34h28l-5-7H51z" fill="#3b2413"/></svg>';
  var CH = [["guide", "الدليل"], ["search", "ابحث"], ["now", "لك الآن"], ["about", "عن سكينة"]];
  var ANG = [-54, -18, 18, 54];
  var DIAL = '<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="27" fill="none" stroke="rgba(60,30,8,.5)"/>' +
    ANG.map(function (a, k) { var r = (a - 90) * Math.PI / 180; return '<text x="' + (28 + 21 * Math.cos(r)).toFixed(1) + '" y="' + (31 + 21 * Math.sin(r)).toFixed(1) + '" text-anchor="middle" font-size="8" font-weight="700" fill="#4a2a10" font-family="Readex Pro,sans-serif">' + ard(k + 1) + "</text>"; }).join("") +
    '<circle cx="28" cy="28" r="13" fill="#f6e6bf" stroke="#8a5a22"/><g class="tvs-ptr"><path d="M28 28V16" stroke="#8a1f12" stroke-width="2.4" stroke-linecap="round"/><circle cx="28" cy="28" r="2.6" fill="#4a2a10"/></g></svg>';
  var KNOB = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="14" fill="#f6e6bf" stroke="#8a5a22"/><path d="M24 15v7" stroke="#8a1f12" stroke-width="2.4" stroke-linecap="round"/><path d="M18.5 19a8 8 0 1 0 11 0" fill="none" stroke="#4a2a10" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var SEARCH_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

  var mini, tag, ov, set, scr, body, noise, onBar, keys = [], dial, pow, ch = 0, open = false, busy = false, typing = false, last = null, mounted = null;

  /* ---------- the picture on each channel ---------- */
  function tabIcon(nav) { var s = $('.tabs-bottom a[data-nav="' + nav + '"] svg'); return s ? s.outerHTML : ""; }
  function btnIcon(id) { var b = D.getElementById(id), s = b && b.querySelector("svg"); return s ? s.outerHTML : ""; }
  /* each page its own small line icon (one stroke family, 24 grid) */
  var IC = {
    reciters: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    mushaf: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/>',
    tasbih: '<circle cx="12" cy="4.5" r="1.6"/><circle cx="17.3" cy="6.7" r="1.6"/><circle cx="19.5" cy="12" r="1.6"/><circle cx="17.3" cy="17.3" r="1.6"/><circle cx="6.7" cy="6.7" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="6.7" cy="17.3" r="1.6"/><path d="M12 19v3"/>',
    khatma: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4"/>',
    progress: '<path d="M5 20V12M10 20V8M15 20v-5M20 20V5"/>',
    quiz: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    ramadan: '<path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.2A8.5 8.5 0 0 1 15.5 4.5z"/><path d="m18 6 .5 1.5L20 8l-1.5.5L18 10l-.5-1.5L16 8l1.5-.5z"/>',
    hisn: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    hadith: '<path d="M7 4h10a2 2 0 0 1 2 2v13l-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2z"/><path d="M9 9h6M9 12.5h6"/>',
    why: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    sources: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L12 6.3"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
  };
  function ico(k) { if (!IC[k]) return tabIcon(k); return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + "</svg>"; }
  function tile(attrs, ic, t) { return '<button type="button" class="tv-tile" ' + attrs + '><span class="tv-ic">' + ic + "</span><b>" + esc(t) + "</b></button>"; }
  function row(attrs, ic, t, s, go) {
    return "<li><button type=\"button\" class=\"tv-row\" " + attrs + '><span class="tv-ic">' + ic + '</span><span><b class="t">' + esc(t) + "</b>" + (s ? "<small>" + esc(s) + "</small>" : "") + "</span>" + (go ? '<span class="tv-go">' + esc(go) + "</span>" : "") + "</button></li>";
  }
  /* what each tab holds, in full, in our own words */
  var TABS = [
    ["radio", "الإذاعات", "إذاعات القرآن الكريم مباشر، بدوسة واحدة.", [
      "تسع إذاعات: القاهرة والرياض وأبوظبي والشارقة ومكة المكرمة وتلاوات ومسقط والزيتونة والرقية.",
      "الراديو الخشب: لف القرص أو دوس على اسم الإذاعة، و«استمع مباشرًا» يشغّلها.",
      "تحت الراديو: «تثبيت» يخلي الإذاعة دي هي اللي تفتح معاك، و«مشاركة» تبعتها لحد، و«مؤقت» يقفل الصوت بعد وقت تختاره.",
      "كل إذاعة ليها كارت فيه زرار تشغيل وقلب للمفضلة، ولما يبقى فيه اتنين أو أكتر بيسمعوا بيظهر عددهم.",
      "ولإذاعة القاهرة بيظهر البرنامج اللي شغال دلوقتي حسب جدول الإذاعة."]],
    ["quran", "اقرأ واستمع", "كل السور بأصوات قرّاء كتير، والمصحف بصفحاته.", [
      "فوق فيه «استمع» و«اقرأ»: الأولى للتلاوات، والتانية للقراءة.",
      "«كمّل» بيرجعك للسورة والقارئ اللي كنت فيهم، من نفس المكان.",
      "القرّاء مرتبين على رفوف: الأشهر، والرواد، وأبجديًا، ودوس على أي قارئ تشوف سوره وتشغّل من أول سورة أو من أي سورة.",
      "«تابع» قارئ وهيظهر لك في «من تتابعهم»، وتقدر تحفظ سور على جهازك تسمعها من غير نت.",
      "في القراءة: السورة آية آية مع التفسير، وزرار المصحف بيفتح المصحف المدني بصفحاته الـ٦٠٤."]],
    ["ruqyah", "الرقية", "الرقية الشرعية بالترتيب، تسمعها وتقرأ معاها.", [
      "«استمع» بيشغّل الرقية كاملة بالترتيب، وكل جزء قدامه عدد مرات تكراره.",
      "تقدر تختار تكرار المعوذات ثلاث مرات، وتضيف سورة البقرة.",
      "«اقرأ» بيعرض نص الرقية كامل تقرأ معاه."]],
    ["adhkar", "الأذكار", "أذكار اليوم بعدّاد لكل ذكر، والأدعية.", [
      "الصباح والمساء: كل ذكر في كارت، ودوس على الكارت يعدّ لحد ما العدد يكمل ويروح للي بعده.",
      "«استمع» بيشغّل الأذكار بصوت، ونجمة على الذكر تحطه في المفضلة.",
      "«اعرضهم كلهم» يعرض الأذكار في قايمة واحدة، ورقم المصدر قدام كل ذكر.",
      "وتحت: الأدعية مقسّمة حسب الموقف، وأذكار حصن المسلم."]],
    ["prayer", "الصلاة", "مواقيت الصلاة في مدينتك والقبلة.", [
      "فوق: الصلاة الجاية والوقت الباقي على الأذان.",
      "مواعيد الخمس صلوات والشروق، والجرس قدام كل صلاة يشغّل تنبيه قبلها.",
      "الأسهم تعرض مواعيد يوم تاني، وزرار الموقع يحسبها لمكانك.",
      "القبلة بالبوصلة من مكانك، وتحت فيه مواقيت المدن وأذكار بعد الصلاة ورمضان."]]
  ];
  var PAGES = [["/mushaf/", "المصحف المدني", "mushaf"], ["/reciters/", "القرّاء", "reciters"], ["/tasbih/", "السبحة", "tasbih"], ["/khatma/", "جدول الختمة", "khatma"],
    ["/progress/", "تقدمي", "progress"], ["/memorization-quiz/", "اختبار الحفظ", "quiz"], ["/ramadan/", "رمضان", "ramadan"], ["/hisn-al-muslim/", "حصن المسلم", "hisn"],
    ["/hadith/", "أحاديث", "hadith"], ["/adhkar/", "الأذكار", "adhkar"]];
  function guide() {
    var o = '<p class="tv-k">القناة ١</p><h2 class="tv-h">دليل سكينة</h2><p class="tv-lead">جولة على الموقع كله، أو اقرأ كل قسم بيعمل إيه.</p>';
    o += '<button type="button" class="tv-hero tv-pick" data-act="tour"><span class="tv-k">جولة</span><b>خدني جولة على الموقع</b><small>الصفحة هتتحرك لكل جزء وينوّر، وأنا أشرحه. الرئيسية وكل التابات.</small><span class="tv-go">ابدأ الجولة</span></button>';
    o += '<div class="tv-sec"><h3>كل قسم بيعمل إيه</h3>' + TABS.map(function (t) {
      return '<details class="tv-det"><summary><span class="tv-ic">' + tabIcon(t[0]) + "</span><span>" + esc(t[1]) + "<small style=\"display:block;font-weight:400;color:var(--s-dim);font-size:.8125rem\">" + esc(t[2]) + "</small></span></summary><ul>" +
        t[3].map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + '</ul><button type="button" class="tv-go" data-tab="' + t[0] + '">افتح ' + esc(t[1]) + "</button></details>";
    }).join("") + "</div>";
    var top = [["themeBtn", "الوضع", "ورقي بالنهار، وليلي بالليل، أو تلقائي يمشي مع المغرب والشروق."], ["textSizeBtn", "حجم الخط", "كبّر الكلام أو صغّره على راحتك."], ["remindersBtn", "التنبيهات", "تنبيه بمواعيد الصلاة على موبايلك."], ["installBtn", "ضيفها لشاشتك", "سكينة تبقى زي التطبيق على الشاشة الرئيسية."]];
    o += '<div class="tv-sec"><h3>الأزرار اللي فوق</h3><ul class="tv-list">' + top.filter(function (t) { return D.getElementById(t[0]); }).map(function (t) { return row('data-btn="' + t[0] + '"', btnIcon(t[0]), t[1], t[2], ""); }).join("") +
      row('data-href="/en/"', "<b>EN</b>", "English", "النسخة الإنجليزية من سكينة.", "") + "</ul></div>";
    o += '<div class="tv-sec"><h3>صفحات مهمة</h3><div class="tv-grid">' + PAGES.map(function (p) { return tile('data-href="' + p[0] + '"', ico(p[2]), p[1]); }).join("") + "</div></div>";
    return o;
  }
  function search() {
    var rec = get("tv:recent", []); if (!Array.isArray(rec)) rec = [];
    return '<p class="tv-k">القناة ٢</p><h2 class="tv-h">ابحث في سكينة</h2><p class="tv-lead">سورة أو رقمها، قارئ، آية، إذاعة، ذكر، أو سورة وآية زي ٢:٢٥٥.</p>' +
      '<label class="tv-field">' + SEARCH_IC + '<input type="search" id="tvQ" autocomplete="off" enterkeyhint="search" placeholder="اكتب اللي بتدوّر عليه" aria-label="ابحث في سكينة"></label>' +
      '<div id="tvChips">' + (rec.length ? '<div class="tv-fix"><b>آخر بحث</b>' + rec.map(function (c) { return '<button type="button" class="tv-chip" data-q="' + esc(c) + '">' + esc(c) + "</button>"; }).join("") + "</div>" : "") +
      '<div class="tv-fix"><b>جرّب</b>' + ["الكهف", "يس", "٦٧", "عبد الباسط", "أذكار المساء", "آية الكرسي", "٢:٢٥٥"].map(function (c) { return '<button type="button" class="tv-chip" data-q="' + c + '">' + c + "</button>"; }).join("") + "</div></div>" +
      '<div id="tvFix"></div><div class="tv-res" id="tvRes" aria-live="polite"></div>';
  }
  /* what suits this hour, then what they were doing, then two things they have not been shown lately */
  function now() {
    var d = new Date(), h = d.getHours(), dow = d.getDay(), lead, when;
    if (h >= 4 && h < 11) { when = "الصبح"; lead = { t: "أذكار الصباح", s: "ابدأ يومك بيها، وعدّاد لكل ذكر.", a: 'data-href="/adhkar/morning/"' }; }
    else if (h >= 11 && h < 15) { when = "الضهر"; lead = { t: "أذكار بعد الصلاة", s: "تقولها بعد السلام، بالعدد.", a: 'data-href="/adhkar/after-prayer/"' }; }
    else if (h >= 15 && h < 20) { when = "العصر والمغرب"; lead = { t: "أذكار المساء", s: "وقتها دلوقتي، وعدّاد لكل ذكر.", a: 'data-href="/adhkar/evening/"' }; }
    else { when = "بالليل"; lead = { t: "أذكار النوم", s: "قبل ما تنام، وبعدها سورة الملك لو حابب.", a: 'data-href="/adhkar/sleep/"' }; }
    if (dow === 5 || (dow === 4 && h >= 18)) { when = dow === 5 ? "يوم الجمعة" : "ليلة الجمعة"; lead = { t: "سورة الكهف", s: "اسمعها أو اقرأها في المصحف.", a: 'data-listen="18"', go: "استمع" }; }
    var o = '<p class="tv-k">القناة ٣</p><h2 class="tv-h">لك الآن</h2><p class="tv-lead">حاجات تناسب الوقت ده، ومن آخر حاجة كنت فيها.</p>';
    o += '<button type="button" class="tv-hero tv-pick" ' + lead.a + '><span class="tv-k">' + esc(when) + "</span><b>" + esc(lead.t) + "</b><small>" + esc(lead.s) + '</small><span class="tv-go">' + esc(lead.go || "افتح") + "</span></button>";
    var cont = [], rr = D.getElementById("resumeRead");
    if (rr && !rr.hidden && rr.getAttribute("href")) { var rt = rr.querySelector(".rr-title"), rm = rr.querySelector(".rr-meta");
      cont.push(row('data-click="#resumeRead"', tabIcon("quran"), "كمّل " + (rt ? rt.textContent.trim() : "القراءة"), rm ? rm.textContent.trim() : "", "كمّل")); }
    var ls = get("lastStation", ""), sts = (window.SAKINA && window.SAKINA.STATIONS) || [], st = sts.filter(function (x) { return x.id === ls; })[0];
    if (st && $('#stations .st[data-st="' + st.id + '"]')) cont.push(row('data-station="' + esc(st.id) + '"', tabIcon("radio"), "إذاعة " + (st.full || st.name), "آخر إذاعة سمعتها.", "شغّل"));
    if (cont.length) o += '<div class="tv-sec"><h3>كمّل من مكانك</h3><ul class="tv-list">' + cont.join("") + "</ul></div>";
    var POOL = [
      ["ayah", "آية اليوم", "آية كل يوم مع تفسيرها.", 'data-scroll="ayahDay"', "mushaf"],
      ["tasbih", "السبحة", "عدّاد للتسبيح، ٣٣ أو ١٠٠ أو من غير حد.", 'data-href="/tasbih/"', "tasbih"],
      ["khatma", "خطة ختمة", "قسّم المصحف على الأيام اللي تختارها.", 'data-href="/khatma/"', "khatma"],
      ["ruqyah", "الرقية الشرعية", "تسمعها كاملة بالترتيب.", 'data-tab="ruqyah"', "ruqyah"],
      ["qibla", "اتجاه القبلة", "من مكانك، بالبوصلة.", 'data-qibla="1"', "prayer"],
      ["quiz", "اختبر حفظك", "أسئلة سريعة من السور اللي بتحفظها.", 'data-href="/memorization-quiz/"', "quiz"],
      ["wird", "ورد الأسبوع", "جزء صغير كل يوم.", 'data-href="/weekly-wird/"', "quran"],
      ["days", "أيامك مع القرآن", "الأيام اللي قريت أو سمعت فيها.", 'data-href="/progress/"', "progress"]
    ].filter(function (p) { return p[0] !== "ayah" || D.getElementById("ayahDay"); });
    var seen = get("tv:seen", []); if (!Array.isArray(seen)) seen = [];
    var fresh = POOL.filter(function (p) { return seen.indexOf(p[0]) < 0; }); if (fresh.length < 2) { seen = []; fresh = POOL.slice(); }
    var start = Math.floor(Math.random() * fresh.length), two = [fresh[start], fresh[(start + 1) % fresh.length]].filter(function (p, i, a) { return a.indexOf(p) === i; });
    put("tv:seen", seen.concat(two.map(function (p) { return p[0]; })).slice(-6));
    o += '<div class="tv-sec"><h3>جرّب كمان</h3><ul class="tv-list">' + two.map(function (p) { return row(p[3], ico(p[4]), p[1], p[2], "افتح"); }).join("") + "</ul></div>";
    var TILES = [["الإذاعة", 'data-act="radio"', "radio"], ["كمّل القراءة", rr && !rr.hidden ? 'data-click="#resumeRead"' : 'data-tab="quran"', "quran"], ["أذكار دلوقتي", lead.a.indexOf("adhkar") > 0 ? lead.a : 'data-tab="adhkar"', "adhkar"], ["الصلاة والقبلة", 'data-tab="prayer"', "prayer"], ["السبحة", 'data-href="/tasbih/"', "tasbih"], ["الختمة", 'data-href="/khatma/"', "khatma"]];
    o += '<div class="tv-sec"><h3>اختصارات</h3><div class="tv-grid">' + TILES.map(function (t) { return tile(t[1], ico(t[2]), t[0]); }).join("") + "</div></div>";
    o += '<button type="button" class="tv-btn" data-act="tour">جولة على الموقع</button>';
    return o;
  }
  function about() {
    var o = '<p class="tv-k">القناة ٤</p><h2 class="tv-h">عن سكينة</h2>';
    o += '<p class="tv-p">سكينة موقع للقرآن الكريم: إذاعات القرآن مباشر، والمصحف، وتلاوات القرّاء، والرقية الشرعية، والأذكار، ومواقيت الصلاة، في مكان واحد.</p>';
    o += '<p class="tv-p">من غير إعلانات ومن غير حساب. اللي بتحفظه، زي مكانك في المصحف ومفضلتك والمدن، بيفضل على جهازك بس.</p>';
    o += '<p class="tv-p">بيشتغل على الموبايل والكمبيوتر، وتقدر تضيفه لشاشتك الرئيسية زي التطبيق، وفيه نسخة إنجليزية.</p>';
    o += '<p class="tv-p">والموقع كله صدقة جارية على أرواح ناس غاليين.</p>';
    o += '<div class="tv-sec"><h3>صفحات الأقسام</h3><div class="tv-grid">' +
      [["/radio/", "radio", "الإذاعات"], ["/quran/", "mushaf", "المصحف الإلكتروني"], ["/reciters/", "reciters", "القرّاء"], ["/ruqyah/", "ruqyah", "الرقية الشرعية"], ["/adhkar/", "adhkar", "الأذكار"], ["/prayer-times/", "prayer", "مواقيت الصلاة"]]
        .map(function (p) { return tile('data-href="' + p[0] + '"', ico(p[1]), p[2]); }).join("") + "</div></div>";
    o += '<ul class="tv-list">' + row('data-href="/why-sakina/"', ico("why"), "ليه عملت سكينة", "الحكاية من الأول.", "اقرأ") + row('data-href="/sources/"', ico("sources"), "المصادر", "منين النصوص والتلاوات والمواقيت.", "اقرأ") + "</ul>";
    return o;
  }
  var PAINT = { guide: guide, search: search, now: now, about: about };

  /* ---------- the search channel: the site's own search in the TV's glass, plus «did you mean», recent searches ---------- */
  var fuzzyIdx = null;
  function fuzzyData() {
    if (fuzzyIdx) return fuzzyIdx;
    var names = (app.suwar && app.suwar()) || {}, L = [];
    for (var i = 1; i <= 114; i++) if (names[i]) L.push({ k: "s", n: i, t: "سورة " + names[i], w: nn(names[i]).replace(/^ال/, "") });
    ((app.reciters && app.reciters()) || []).forEach(function (r) { L.push({ k: "r", id: r.id, t: r.name, w: nn(r.name) }); });
    fuzzyIdx = L; return L;
  }
  function fuzzy(q) {
    var v = nn(q).replace(/^(سوره|سورة)\s+/, "").replace(/^ال/, ""); if (v.length < 3 || /[0-9٠-٩:]/.test(v)) return [];
    var out = [];
    fuzzyData().forEach(function (e) {
      var best = 9; (e.k === "r" ? e.w.split(" ").concat([e.w]) : [e.w]).forEach(function (w) { w = w.replace(/^ال/, ""); var dd = lev(v, w.slice(0, Math.max(v.length, Math.min(w.length, v.length + 1)))); if (dd < best) best = dd; });
      var lim = v.length <= 4 ? 1 : 2; if (best > 0 && best <= lim) out.push([best, e]);
    });
    return out.sort(function (a, b) { return a[0] - b[0]; }).slice(0, 4).map(function (x) { return x[1]; });
  }
  function remember(q) { q = String(q || "").trim(); if (!q || q.length > 40) return; var r = get("tv:recent", []); if (!Array.isArray(r)) r = []; r = [q].concat(r.filter(function (x) { return x !== q; })).slice(0, 6); put("tv:recent", r); }
  function wireSearch() {
    var q = D.getElementById("tvQ"), res = D.getElementById("tvRes"), chips = D.getElementById("tvChips"), fix = D.getElementById("tvFix"); if (!q) return;
    function fill(v) { q.value = v; q.dispatchEvent(new Event("input", { bubbles: true })); }
    chips.addEventListener("click", function (e) { var b = e.target.closest("[data-q]"); if (b) fill(b.dataset.q); });
    fix.addEventListener("click", function (e) { var b = e.target.closest("[data-q]"); if (b) fill(b.dataset.q); });
    q.addEventListener("input", function () { chips.hidden = !!q.value.trim(); if (!q.value.trim()) fix.innerHTML = ""; });
    /* after each paint: when nothing of the surahs or reciters matched, offer the nearest names (one or two letters off) */
    function painted(v) {
      var hasS = res.querySelector(".hs-surah,[data-h='rec'],.hs-ref"), f = hasS ? [] : fuzzy(v);
      fix.innerHTML = f.length ? '<div class="tv-fix"><b>تقصد؟</b>' + f.map(function (e) { var t = e.k === "s" ? e.t.replace(/^سورة /, "") : e.t; return '<button type="button" class="tv-chip" data-q="' + esc(t) + '">' + esc(e.t) + "</button>"; }).join("") + "</div>" : "";
    }
    var waited = 0;
    (function mount() {
      var t = window.sakinaTools;
      if (t && t.searchInto) {
        var done = function () { remember(q.value); close(true); }; done.painted = painted;
        mounted = t.searchInto(q, res, done); if (q.value.trim()) { mounted.paint(); painted(q.value.trim()); }
        try { q.focus({ preventScroll: true }); } catch (e) {}
        return;
      }
      if ((waited += 150) < 4000) { setTimeout(mount, 150); return; }
      /* the tools did not load: a plain search over the site's index, links only, with the same normalising */
      var idx = null;
      fetch("/site-index.json").then(function (r) { return r.json(); }).then(function (d) { idx = d; q.dispatchEvent(new Event("input")); }).catch(function () {});
      q.addEventListener("input", function () {
        var v = nn(q.value); if (!v || !idx) { res.innerHTML = ""; return; }
        var hit = idx.map(function (e) { var t = nn(e.t + " " + (e.w || "")), i = t.indexOf(v); return [i < 0 ? 99 : i, e]; }).filter(function (x) { return x[0] < 99; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 12);
        res.innerHTML = hit.length ? hit.map(function (x) { var e = x[1]; return '<a class="hs-row" href="' + esc(e.u) + '"><b>' + esc(e.t) + "</b><small>" + esc(e.k) + "</small></a>"; }).join("") : '<p class="hs-none">مفيش نتايج. جرّب كلمة أقصر.</p>';
      });
      res.addEventListener("click", function (e) { if (e.target.closest("a")) { remember(q.value); close(true); } });
    })();
  }

  /* Jan 2 («الغي صوت الوش خالص»): the TV makes no sound at all; the static is only seen */
  function snow(ms, done) {
    if (calm()) { if (done) done(); return; }
    var c = noise, x = c.getContext("2d"), w = c.width = 96, h = c.height = 128, img = x.createImageData(w, h), t0 = performance.now(), roll = 0;
    c.classList.add("on");
    (function f(t) {
      var p = img.data;
      for (var i = 0; i < p.length; i += 4) { var v = Math.random() * 255 | 0; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
      x.putImageData(img, 0, 0);
      roll = (roll + 9) % h; x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(0, roll, w, 10);
      if (t - t0 < ms) requestAnimationFrame(f); else { c.classList.remove("on"); if (done) done(); }
    })(t0);
  }

  /* ---------- channels ---------- */
  function tune(n, how) {
    n = (n + CH.length) % CH.length; var same = n === ch && body.innerHTML; ch = n;
    keys.forEach(function (k, i) { k.setAttribute("aria-selected", i === n ? "true" : "false"); k.tabIndex = i === n ? 0 : -1; });
    dial.querySelector(".tvs-ptr").style.transform = "rotate(" + ANG[n] + "deg)";
    dial.setAttribute("aria-label", "لف القناة. القناة دلوقتي: " + CH[n][1]);
    if (same) return;
    var paint = function () { body.innerHTML = PAINT[CH[n][0]](); body.scrollTop = 0; if (CH[n][0] === "search") wireSearch(); body.classList.remove("dark"); };
    put("tv:ch", CH[n][0]); track("tv_channel", { channel: CH[n][0], how: how || "" });
    if (how === "first") { paint(); return; }
    body.classList.add("dark"); snow(180, function () { paint(); if (!calm()) { body.classList.remove("roll"); void body.offsetWidth; body.classList.add("roll"); } }); if (calm()) paint();
  }

  /* what a tap inside the glass does */
  function act(e) {
    var b = e.target.closest("[data-tab],[data-href],[data-btn],[data-act],[data-listen],[data-click],[data-station],[data-scroll],[data-qibla]"); if (!b || !body.contains(b)) return;
    var d = b.dataset; track("tv_action", { what: d.tab || d.href || d.btn || d.act || d.listen || d.click || d.station || d.scroll || "qibla" });
    if (d.href) { close(true); location.href = d.href; return; }
    if (d.tab) { close(true); toView(d.tab, function () { scrollTo({ top: 0, behavior: "auto" }); }); return; }
    if (d.btn) { close(true); setTimeout(function () { var x = D.getElementById(d.btn); if (x) x.click(); }, 380); return; }
    if (d.click) { close(true); var y = $(d.click); if (y) y.click(); return; }
    if (d.listen) { close(true); try { app.playSurah(+d.listen); } catch (er) { location.href = "/mushaf/?surah=" + d.listen; } return; }
    if (d.station) { close(true); var s = $('#stations .st[data-st="' + d.station + '"]'); if (s) s.click(); return; }
    if (d.scroll) { close(true); toView("radio", function () { var t = D.getElementById(d.scroll); if (t) t.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }); }); return; }
    if (d.qibla) { close(true); var q = $('[data-goto="qibla"]'); if (q) q.click(); else location.href = "/#prayer"; return; }
    if (d.act === "radio") { close(true); toView("radio", function () { var l = D.getElementById("sceneListen"); if (l && !(app.info && app.info().playing)) l.click(); }); return; }
    if (d.act === "tour") { close(true); setTimeout(tourStart, calm() ? 0 : 60); return; }
  }
  function toView(v, then) {
    var el = D.getElementById("v-" + v);
    if (el && !el.hidden) { setTimeout(then, 60); return; }
    var a = $('.tabs-bottom a[data-nav="' + v + '"]') || $('[data-nav="' + v + '"]'); if (a) a.click(); else location.hash = "#" + v;
    var n = 0; (function w() { if (el && !el.hidden) { setTimeout(then, 320); return; } if (++n < 40) setTimeout(w, 100); else then(); })();
  }

  /* ---------- the tour: the page moves under the TV and each part lights up while it explains ---------- */
  var TOUR = [
    ["radio", "#hubScene", "الرئيسية", "السما اللي فوق", "المشهد ده بيتغير مع وقت الصلاة، من الفجر لحد الليل. ومنه تشغّل الإذاعة أو الرقية بدوسة."],
    ["radio", "#hubPrayers", "الرئيسية", "مواقيت النهارده", "الخمس صلوات في مدينتك، والصلاة الجاية منوّرة وفوقها الوقت الباقي. دوس على أي صلاة تشوف تفاصيلها."],
    ["radio", "#hubSearch", "الرئيسية", "البحث", "اكتب اسم سورة أو رقمها، أو قارئ، أو كلمة من آية، أو ذكر، والنتايج بتطلع وأنت بتكتب."],
    ["radio", "#hero", "الرئيسية", "الراديو", "لف القرص أو دوس اسم الإذاعة، و«استمع مباشرًا» يشغّلها. «تثبيت» يخليها تفتح معاك، و«مؤقت» يقفلها بعد وقت."],
    ["radio", "#stations", "الرئيسية", "كروت الإذاعات", "كل إذاعة بكارت، فيه تشغيل وقلب للمفضلة، وعدد اللي بيسمعوا دلوقتي لما يبقوا اتنين أو أكتر. اسحب يمين وشمال تشوف الباقي."],
    ["radio", "#resumeRead", "الرئيسية", "كمّل القراءة", "بيفتكر آخر آية أو صفحة كنت فيها، ودوسة ترجعك لها."],
    ["radio", ".discover-tools", "الرئيسية", "اختصارات", "القبلة، والختمة، والسبحة، وتقدمك، واختبار الحفظ، ورمضان."],
    ["radio", "#ayahDay", "الرئيسية", "آية اليوم", "آية كل يوم، تسمعها وتقرأ تفسيرها وتشاركها كصورة."],
    ["radio", "#hubYou", "الرئيسية", "وردك مع القرآن", "الأيام اللي قريت أو سمعت فيها، وبيتحفظوا على جهازك بس."],
    ["radio", ".dc-sadaqa", "الرئيسية", "صدقة جارية", "الموقع كله صدقة جارية، ومن هنا تدعي لهم وتشارك سكينة."],
    ["radio", "header.top .hd,#themeBtn", "الرئيسية", "الأزرار اللي فوق", "الإنجليزي، والوضع الورقي أو الليلي، وحجم الخط، وتنبيهات الصلاة، وإضافة سكينة لشاشتك."],
    ["radio", ".tabs-bottom,.tabs-top", "الأقسام", "التابات", "خمس أقسام: الإذاعات، واقرأ واستمع، والرقية، والأذكار، والصلاة. يلا نلف عليهم."],
    ["quran", "#qListen", "اقرأ واستمع", "استمع واقرأ", "«استمع» للتلاوات، و«اقرأ» للسور آية آية مع التفسير والمصحف."],
    ["quran", "#continueCard", "اقرأ واستمع", "كمّل", "السورة والقارئ اللي كنت فيهم، من نفس المكان."],
    ["quran", "#recShelves,#recFilters", "اقرأ واستمع", "القرّاء", "رفوف القرّاء: الأشهر والرواد وأبجديًا. دوس على قارئ تشوف سوره وتشغّل."],
    ["quran", "#followShelf", "اقرأ واستمع", "من تتابعهم", "القرّاء اللي دوست لهم «تابع» بيتجمعوا هنا."],
    ["quran", "#qRead", "اقرأ واستمع", "القراءة والمصحف", "من «اقرأ» تفتح أي سورة آية آية، أو المصحف المدني بصفحاته الـ٦٠٤."],
    ["ruqyah", "#rt-a", "الرقية", "استمع واقرأ", "الرقية الشرعية بالترتيب، تسمعها أو تقرأ نصها."],
    ["ruqyah", "#r-audio", "الرقية", "الرقية مسموعة", "تشغيل واحد للرقية كاملة، وكل جزء قدامه عدد مرات تكراره، وتقدر تكرر المعوذات وتضيف البقرة."],
    ["adhkar", "#ad-m", "الأذكار", "الصباح والمساء", "اختار أذكار الصباح أو المساء، والوقت اللي إحنا فيه بيبقى أول."],
    ["adhkar", "#adhContent", "الأذكار", "الذكر والعدّاد", "دوس على الكارت يعدّ، ولما العدد يكمل بيروح للذكر اللي بعده."],
    ["adhkar", "#adhAudio", "الأذكار", "استمع", "تسمع الأذكار بصوت وأنت ماشي معاها."],
    ["adhkar", "#duas", "الأذكار", "الأدعية", "أدعية مقسّمة حسب الموقف، وأذكار حصن المسلم."],
    ["prayer", "#pHero", "الصلاة", "الصلاة الجاية", "اسمها والوقت الباقي على أذانها، والمدينة من فوق."],
    ["prayer", "#pTimes", "الصلاة", "مواعيد اليوم", "الخمس صلوات والشروق، والجرس قدام كل صلاة يشغّل تنبيه قبلها."],
    ["prayer", "#pDay,#pPrev", "الصلاة", "يوم تاني", "الأسهم تعرض مواعيد بكرة أو إمبارح."],
    ["prayer", "#qiblaCard", "الصلاة", "القبلة", "اتجاه القبلة بالبوصلة من مكانك."],
    ["prayer", "#pStrip", "الصلاة", "صفحات الصلاة", "مواقيت المدن، وأذكار بعد الصلاة، ورمضان."],
    ["radio", "", "خلصنا", "كده لفّينا على سكينة كلها", "لو احتجت أي حاجة، التلفزيون على جنب الشاشة: اسحبه أو دوس عليه."]
  ];
  var tv = null, ring = null, ti = 0, tdir = 1, tframe = 0, tdone = true, ttoken = 0;
  function tEl(s) { if (!s) return null; var l = s.split(","); for (var i = 0; i < l.length; i++) { var e = $(l[i]); if (vis(e)) return e; } return null; }
  function tourStart() {
    tdone = false; ti = 0; tdir = 1; R.classList.add("tv-tour"); track("tv_tour_start");
    if (!tv) {
      tv = D.createElement("section"); tv.className = "tvt"; tv.setAttribute("role", "dialog"); tv.setAttribute("aria-label", "جولة في سكينة");
      tv.innerHTML = '<div class="tvs-scr"><div class="tvt-in" aria-live="polite"></div></div><div class="tvt-b"><span class="tvt-n"></span><button type="button" class="tvt-x">إنهاء</button><button type="button" class="tvt-back">السابق</button><button type="button" class="tvt-go">التالي</button></div>';
      ring = D.createElement("div"); ring.className = "tvr"; ring.setAttribute("aria-hidden", "true");
      D.body.appendChild(ring); D.body.appendChild(tv);
      $(".tvt-go", tv).addEventListener("click", function () { if (ti >= TOUR.length - 1) tourEnd(); else tStep(ti + 1, 1); });
      $(".tvt-back", tv).addEventListener("click", function () { if (ti > 0) tStep(ti - 1, -1); });
      $(".tvt-x", tv).addEventListener("click", tourEnd);
      addEventListener("scroll", tAsk, { passive: true }); addEventListener("resize", tAsk);
      D.addEventListener("keydown", function (e) { if (tdone) return; if (e.key === "Escape") tourEnd(); });
    }
    tv.hidden = false; ring.hidden = false;
    requestAnimationFrame(function () { tv.classList.add("in"); });
    tStep(0, 1);
  }
  function tourEnd() {
    tdone = true; R.classList.remove("tv-tour"); track("tv_tour_end", { at: ti });
    if (tv) { tv.classList.remove("in"); ring.classList.remove("in"); setTimeout(function () { if (tdone) { tv.hidden = true; ring.hidden = true; } }, 420); }
    put("tv:toured", Date.now()); setTimeout(upd, 450);
  }
  function tStep(n, dir) {
    ti = n; tdir = dir; var tok = ++ttoken, s = TOUR[n], inn = $(".tvt-in", tv);
    inn.classList.add("off"); ring.classList.remove("in");
    var fillText = function () {
      inn.innerHTML = '<p class="tvt-k">' + esc(s[2]) + '</p><b class="tvt-t">' + esc(s[3]) + '</b><p class="tvt-d">' + esc(s[4]) + "</p>";
      $(".tvt-n", tv).textContent = ard(n + 1) + " من " + ard(TOUR.length);
      $(".tvt-back", tv).disabled = n === 0; $(".tvt-go", tv).textContent = n === TOUR.length - 1 ? "إنهاء" : "التالي";
      inn.classList.remove("off");
    };
    toView(s[0], function () {
      if (tok !== ttoken || tdone) return;
      if (!s[1]) { scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); fillText(); return; }
      var tries = 0;
      (function find() {
        if (tok !== ttoken || tdone) return;
        var el = tEl(s[1]);
        if (!el) { if (++tries < 12) { setTimeout(find, 120); return; }
          /* this part is not on the page right now (like «كمّل» before anything was read): the tour steps past it */
          var nx = n + dir; if (nx >= 0 && nx < TOUR.length) { tStep(nx, dir); } else { fillText(); } return; }
        fillText();
        var fixed = getComputedStyle(el).position === "fixed" || el.closest(".tabs-bottom,header.top");
        if (!fixed) {
          var r = el.getBoundingClientRect(), top = headH() + 12, low = tv.getBoundingClientRect().top - 16, room = low - top;
          var y = scrollY + r.top - top - Math.max(0, (room - r.height) / 2);
          scrollTo({ top: Math.max(0, y), behavior: calm() ? "auto" : "smooth" });
        }
        setTimeout(function () { if (tok === ttoken) tPlace(); }, calm() ? 30 : 520);
      })();
    });
  }
  function tPlace() {
    tframe = 0; if (tdone) return; var s = TOUR[ti], el = tEl(s[1]); if (!el) { ring.classList.remove("in"); return; }
    var r = el.getBoundingClientRect(), p = 6, rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
    var top = Math.max(headH() + 2, r.top - p), low = Math.min(tv.getBoundingClientRect().top - 6, r.bottom + p), x = Math.max(4, r.left - p), w = Math.min(innerWidth - 4, r.right + p) - x, h = low - top;
    if (el.closest(".tabs-bottom,header.top")) { top = r.top - p; h = r.height + 2 * p; }
    if (h < 20) { ring.classList.remove("in"); return; }
    ring.style.width = w + "px"; ring.style.height = h + "px"; ring.style.borderRadius = Math.min(h / 2, rad + p) + "px"; ring.style.transform = "translate(" + x + "px," + top + "px)";
    ring.classList.add("in");
  }
  function tAsk() { if (!tdone && !tframe) tframe = requestAnimationFrame(tPlace); }
  window.sakinaTV.tour = function () { if (open) close(true); tourStart(); };

  /* ---------- on and off ---------- */
  function build() {
    ov = D.createElement("div"); ov.className = "tvo"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "تلفزيون سكينة");
    ov.innerHTML = '<div class="tvo-bg"></div><div class="tvs"><span class="tvs-ant">' + ANT + '</span>' +
      '<div class="tvs-face"><div class="tvs-scr"><div class="tvs-body" tabindex="-1" role="tabpanel"></div><canvas class="tvs-noise" aria-hidden="true"></canvas><i class="tvs-on" aria-hidden="true"></i></div>' +
      '<div class="tvs-side"><button type="button" class="tvs-dial">' + DIAL + '</button><button type="button" class="tvs-knob" aria-label="اقفل التلفزيون">' + KNOB + '</button><i class="tvs-grill" aria-hidden="true"></i><i class="tvs-lamp" aria-hidden="true"></i><span class="tvs-plate" aria-hidden="true">سكينة</span></div></div>' +
      '<div class="tvs-keys" role="tablist" aria-label="القنوات">' + CH.map(function (c, i) { return '<button type="button" class="tvs-key" role="tab" aria-selected="false"><span class="n">' + ard(i + 1) + "</span>" + c[1] + "</button>"; }).join("") + "</div>" +
      '<i class="tvs-leg" aria-hidden="true"></i><i class="tvs-leg tvs-leg2" aria-hidden="true"></i></div>';
    D.body.appendChild(ov);
    set = $(".tvs", ov); scr = $(".tvs-scr", ov); body = $(".tvs-body", ov); noise = $(".tvs-noise", ov); onBar = $(".tvs-on", ov);
    keys = [].slice.call(ov.querySelectorAll(".tvs-key")); dial = $(".tvs-dial", ov); pow = $(".tvs-knob", ov);
    keys.forEach(function (k, i) { k.addEventListener("click", function () { tune(i, "key"); }); });
    $(".tvs-keys", ov).addEventListener("keydown", function (e) { var dir = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!dir) return; e.preventDefault(); tune(ch + dir, "key"); keys[ch].focus(); });
    var sx = 0, moved = false, startCh = 0;
    dial.addEventListener("pointerdown", function (e) { sx = e.clientX; moved = false; startCh = ch; try { dial.setPointerCapture(e.pointerId); } catch (er) {} });
    dial.addEventListener("pointermove", function (e) { if (!e.buttons && e.pointerType === "mouse") return; var steps = Math.round((sx - e.clientX) / 28); if (steps && startCh + steps !== ch) { moved = true; tune(Math.max(0, Math.min(3, startCh + steps)), "dial"); } });
    dial.addEventListener("click", function () { if (moved) { moved = false; return; } tune(ch + 1, "dial"); });
    dial.addEventListener("keydown", function (e) { var dir = /Arrow(Up|Left)/.test(e.key) ? 1 : /Arrow(Down|Right)/.test(e.key) ? -1 : 0; if (!dir) return; e.preventDefault(); tune(ch + dir, "dial"); });
    pow.addEventListener("click", function () { close(); });
    $(".tvo-bg", ov).addEventListener("click", function () { close(); });
    body.addEventListener("click", act);
    ov.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      var f = [].filter.call(ov.querySelectorAll("button,a[href],input,summary,[tabindex]:not([tabindex='-1'])"), function (x) { return x.getClientRects().length && !x.disabled; });
      if (!f.length) return; var a0 = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a0) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a0.focus(); }
    });
  }
  function miniBox() { var r = mini.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }
  function flip(from, reverse, done) {
    var s = set.getBoundingClientRect();
    var sx = from.width / s.width, sy = from.height / s.height, dx = from.left + from.width / 2 - (s.left + s.width / 2), dy = from.top + from.height / 2 - (s.top + s.height / 2);
    var small = "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")";
    set.style.transition = "none"; set.style.transform = reverse ? "none" : small; set.style.opacity = reverse ? "1" : ".6";
    set.getBoundingClientRect();
    set.style.transition = "transform " + (reverse ? ".34s cubic-bezier(.5,0,.75,0)" : ".44s cubic-bezier(.34,1.32,.64,1)") + ",opacity .26s ease"; set.style.transform = reverse ? small : "none"; set.style.opacity = reverse ? "0" : "1";
    setTimeout(done, reverse ? 350 : 450);
  }
  function show() {
    if (open || busy || !tdone) return; busy = true; open = true; last = D.activeElement;
    if (!ov) build();
    var saved = get("tv:ch", ""), first = !get("tv:opened", 0), start = first ? 0 : Math.max(0, CH.map(function (c) { return c[0]; }).indexOf(saved || "now"));
    put("tv:opened", Date.now());
    var from = miniBox();
    ov.style.setProperty("--tv-t", Math.round(headH()) + "px"); ov.style.setProperty("--tv-b", Math.round(dockH()) + "px");
    ov.hidden = false; R.classList.add("tv-open"); mini.classList.add("off"); if (tag) tag.classList.remove("in");
    body.classList.add("dark"); body.innerHTML = ""; ch = -1;
    requestAnimationFrame(function () { ov.classList.add("in"); });
    track("tv_open", { first: first ? 1 : 0 });
    var on = function () { tune(start, "first"); body.classList.add("dark");
      if (calm()) { body.classList.remove("dark"); busy = false; body.focus({ preventScroll: true }); return; }
      onBar.className = "tvs-on up"; setTimeout(function () { snow(220, function () { body.classList.remove("dark"); busy = false; try { body.focus({ preventScroll: true }); } catch (e) { body.focus(); } }); }, 170); };
    if (calm()) { set.style.transform = "none"; set.style.opacity = "1"; on(); return; }
    flip(from, false, on);
  }
  function close(nav) {
    if (!open || (busy && !nav)) return; busy = true;
    var done = function () { ov.hidden = true; ov.classList.remove("in"); R.classList.remove("tv-open"); body.innerHTML = ""; mounted = null; open = false; busy = false; onBar.className = "tvs-on"; upd();
      if (!nav && last && last.focus && D.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) {} } else if (!nav) mini.focus({ preventScroll: true }); };
    track("tv_close", { nav: nav ? 1 : 0 });
    if (nav || calm()) { done(); return; }
    body.classList.add("dark"); onBar.className = "tvs-on down"; ov.classList.remove("in");
    var m = spot(); m = { left: m.x, top: m.y, width: 64, height: 62 };
    setTimeout(function () { flip(m, true, done); }, 300);
  }
  window.sakinaTV.open = function (c) { show(); if (c) { var k = CH.map(function (x) { return x[0]; }).indexOf(c); if (k >= 0) setTimeout(function () { tune(k, "api"); }, calm() ? 0 : 700); } };

  /* ---------- where the small set stands: tucked at an edge by default, or anywhere you drop it, never on the player or tabs ---------- */
  var pos = get("tv:pos", null); if (!pos || typeof pos !== "object") pos = { side: "l", y: .62, tuck: true };
  function bounds() { var t = headH() + 8, b = innerHeight - dockH() - 62 - 12; return { t: t, b: Math.max(t + 10, b) }; }
  function spot() { var B = bounds(), y = Math.round(Math.min(B.b, Math.max(B.t, pos.y * innerHeight))), x = pos.side === "l" ? 10 : innerWidth - 74; return { x: x, y: y }; }
  function place(anim) {
    if (!mini) return; var p = spot();
    if (!anim) mini.classList.add("drag");
    mini.style.left = p.x + "px"; mini.style.top = p.y + "px";
    mini.classList.toggle("tuck-l", !!pos.tuck && pos.side === "l"); mini.classList.toggle("tuck-r", !!pos.tuck && pos.side === "r");
    mini.setAttribute("aria-label", pos.tuck ? "تلفزيون سكينة على جنب الشاشة. دوس تفتحه، أو اسحبه لبرا" : "افتح تلفزيون سكينة: الدليل والبحث واقتراحات للوقت ده. اسحبه لأي مكان، أو للحافة يستخبى");
    if (!anim) requestAnimationFrame(function () { mini.classList.remove("drag"); });
  }
  function wireDrag() {
    var sx = 0, sy = 0, ox = 0, oy = 0, drag = false, down = false, pid = 0, lx = 0, ly = 0, lt = 0, vx = 0, vy = 0;
    mini.addEventListener("pointerdown", function (e) { if (e.button > 0) return; down = true; drag = false; pid = e.pointerId; sx = e.clientX; sy = e.clientY; var r = mini.getBoundingClientRect(); ox = sx - r.left; oy = sy - r.top; });
    mini.addEventListener("pointermove", function (e) {
      if (!down || e.pointerId !== pid) return;
      if (!drag && Math.hypot(e.clientX - sx, e.clientY - sy) < 7) return;
      if (!drag) { drag = true; try { mini.setPointerCapture(pid); } catch (er) {} mini.classList.add("drag"); mini.classList.remove("tuck-l", "tuck-r", "peek"); if (tag) tag.classList.remove("in"); }
      mini.style.left = (e.clientX - ox) + "px"; mini.style.top = (e.clientY - oy) + "px";
      var now = performance.now(), dt = Math.max(1, now - lt); if (lt) { vx = .8 * ((e.clientX - lx) / dt) + .2 * vx; vy = .8 * ((e.clientY - ly) / dt) + .2 * vy; } lx = e.clientX; ly = e.clientY; lt = now;
    });
    function up(e) {
      if (!down || e.pointerId !== pid) return; down = false;
      if (!drag) return;
      drag = false; mini.classList.remove("drag");
      /* a throw carries it on a little before it settles (momentum), then it snaps to its side */
      var cx = e.clientX + Math.max(-220, Math.min(220, vx * 140)), cy = e.clientY + Math.max(-220, Math.min(220, vy * 140)), edge = 28; lt = 0; vx = vy = 0;
      pos.side = cx < innerWidth / 2 ? "l" : "r";
      /* pushed against the edge: it tucks away; dropped anywhere else: it stays out on the nearest side */
      pos.tuck = cx < edge || cx > innerWidth - edge;
      pos.y = Math.max(0, Math.min(1, (cy - oy) / innerHeight));
      put("tv:pos", pos); place(true); track("tv_move", { side: pos.side, tuck: pos.tuck ? 1 : 0 });
      mini._justDragged = Date.now();
    }
    mini.addEventListener("pointerup", up); mini.addEventListener("pointercancel", up);
    mini.addEventListener("click", function (e) { if (mini._justDragged && Date.now() - mini._justDragged < 400) { e.preventDefault(); return; } show(); });
  }
  function home() { var v = D.getElementById("v-radio"); return v && !v.hidden; }
  function upd() {
    if (!mini || open) return;
    var hide = typing || R.classList.contains("gd-open") || R.classList.contains("kb-open") || R.classList.contains("tv-tour");
    var sh = D.getElementById("sheet"); if (sh && !sh.hidden) hide = true;
    var mo = D.getElementById("mushafOverlay"); if (mo && !mo.hidden) hide = true;
    /* any sheet or window of the site (the ayah image, share, install, reminders…) puts it away while it is open */
    if (!hide && [].some.call(D.querySelectorAll('[aria-modal="true"],[role="dialog"],.dz.in,.sakina-pwa-sheet'), function (e) { return e !== mini && !(ov && ov.contains(e)) && !(tv && tv.contains(e)) && e !== tv && vis(e) && e.getBoundingClientRect().height > 40; })) hide = true;
    /* out on the page, it waits on home until the welcome (sky, strip, search, meadow) has scrolled above it */
    if (!hide && !pos.tuck && home()) { var sc = D.getElementById("stationsHeading") || D.getElementById("hubScene"); if (sc) { var r = sc.getBoundingClientRect(), top = mini.getBoundingClientRect().top - 8; if (r.bottom > top) hide = true; } }
    mini.classList.toggle("off", hide);
    if (hide && tag) tag.classList.remove("in");
  }
  var fr = 0; function soon() { if (!fr) fr = requestAnimationFrame(function () { fr = 0; upd(); }); }
  function start() {
    var st = D.createElement("style"); st.textContent = CSS; st.id = "tvCss"; D.head.appendChild(st);
    mini = D.createElement("button"); mini.type = "button"; mini.className = "tvm off"; mini.setAttribute("aria-haspopup", "dialog");
    mini.innerHTML = MINI; D.body.appendChild(mini);
    place(false); wireDrag();
    addEventListener("scroll", soon, { passive: true }); addEventListener("resize", function () { place(false); soon(); }); addEventListener("hashchange", function () { setTimeout(upd, 120); });
    D.addEventListener("focusin", function (e) { var t = e.target; typing = !!(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !(ov && ov.contains(t)) && t.type !== "checkbox" && t.type !== "radio" && t.type !== "range"); upd(); });
    D.addEventListener("focusout", function () { setTimeout(function () { var a = D.activeElement; typing = !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(ov && ov.contains(a))); upd(); }, 60); });
    new MutationObserver(soon).observe(R, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(function () { place(false); }).observe(R, { attributes: true, attributeFilter: ["style"] });
    var sh = D.getElementById("sheet"); if (sh) new MutationObserver(soon).observe(sh, { attributes: true, attributeFilter: ["hidden"] });
    D.addEventListener("click", function () { setTimeout(function () { var mo = D.getElementById("mushafOverlay"); if (mo && !mo._tvw) { mo._tvw = 1; new MutationObserver(soon).observe(mo, { attributes: true, attributeFilter: ["hidden"] }); } soon(); }, 400); }, true);
    upd();
    /* once: it peeks out from its edge and says what it is, for a few seconds */
    if (!get("tv:hello2", 0) && get("tipsSeen", 0)) setTimeout(function () {
      if (mini.classList.contains("off") || open || !tdone) return;
      tag = D.createElement("span"); tag.className = "tvm-tag"; tag.textContent = "أنا دليلك في سكينة، دوس عليّا أو اسحبني"; tag.setAttribute("aria-hidden", "true"); mini.appendChild(tag);
      if (pos.side === "l") { tag.style.right = "auto"; tag.style.left = "0"; } else { tag.style.left = "auto"; tag.style.right = "0"; }
      mini.classList.add("peek"); requestAnimationFrame(function () { tag.classList.add("in"); }); put("tv:hello2", Date.now());
      setTimeout(function () { if (tag) tag.classList.remove("in"); mini.classList.remove("peek"); }, 6000);
    }, 3500);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
