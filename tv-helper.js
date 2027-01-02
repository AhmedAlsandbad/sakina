/* The old TV (Jan 2, his words: «يغني منعملوش تلفزيون والتلفزيون يكبر علي الشاشه والمحتوى يظهر جواه»,
   «دقق واتاكد انك تعملها صح وافاعليه شبه التلفزيون القديم وكل حاجه مظبوطه والالوان والخطوط لايقه مع الثيمات»).
   A small wooden TV waits in the corner of every tab. A tap turns it on: it grows to fill the screen, the picture comes
   up from a white line through a moment of black-and-white static, and everything shows inside its curved glass:
   the guide to the tabs, a search over the whole site, what suits this hour, and what Sakina is. The dial and the
   preset keys change the channel; the power knob turns it off and it shrinks back to its corner.
   No generated text: every line here is ours, and every result comes from the site's own index (sakina-tools.js).
   Never over the home scene, the player or the tab bar; hidden while typing; still when motion is reduced. */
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

  var EASE = "cubic-bezier(.33,1,.68,1)";
  var CSS =
    /* the small set in the corner */
    ".tvm{position:fixed;z-index:9400;inset-inline-end:12px;bottom:calc(var(--dock-h,96px) + 12px + env(safe-area-inset-bottom,0px));width:64px;height:62px;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;filter:drop-shadow(0 6px 10px rgba(40,22,8,.28));transition:opacity .2s ease,transform .25s " + EASE + "}" +
    ".tvm svg{display:block;width:64px;height:62px;overflow:visible}.tvm:active{transform:scale(.94)}.tvm:focus-visible{outline:2px solid var(--gold);outline-offset:4px;border-radius:14px}" +
    ".tvm.off{opacity:0;transform:scale(.8) translateY(8px);pointer-events:none}.tvm[hidden]{display:none}" +
    ".tvm .tvm-scan{animation:tvScan 5.5s linear infinite}@keyframes tvScan{0%{transform:translateY(0);opacity:0}8%{opacity:.5}60%{opacity:.35}100%{transform:translateY(26px);opacity:0}}" +
    ".tvm .tvm-ant{transform-origin:32px 15px;animation:tvAnt 6s ease-in-out infinite}@keyframes tvAnt{0%,100%{transform:rotate(0)}50%{transform:rotate(2.5deg)}}" +
    ".tvm-tag{position:absolute;bottom:68px;inset-inline-end:0;white-space:nowrap;padding:8px 12px;border-radius:12px;background:var(--panel);border:1px solid var(--rule);color:var(--ink);font:500 .8125rem/1.4 var(--f-body);box-shadow:0 8px 20px -12px rgba(0,0,0,.45);opacity:0;transform:translateY(6px);transition:opacity .4s " + EASE + ",transform .4s " + EASE + ";pointer-events:none}.tvm-tag.in{opacity:1;transform:none}" +
    "html.tv-open{overflow:hidden}html.tv-open body{overflow:hidden}" +
    /* the open set */
    ".tvo{position:fixed;inset:0;z-index:99985;font-family:var(--f-body)}.tvo[hidden]{display:none}" +
    ".tvo-bg{position:absolute;inset:0;background:rgba(14,10,6,.62);opacity:0;transition:opacity .4s ease}.tvo.in .tvo-bg{opacity:1}" +
    ".tvs{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 30px);bottom:calc(env(safe-area-inset-bottom,0px) + 10px);width:min(calc(100vw - 20px),720px);max-height:940px;margin-inline:auto;transform-origin:50% 50%;" +
      "translate:-50% 0;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:10px;padding:14px 14px 12px;border-radius:30px;" +
      "background:linear-gradient(180deg,#a06a3b,#7a4722 55%,#5e3416);box-shadow:inset 0 2px 0 rgba(255,225,170,.35),inset 0 -3px 0 rgba(0,0,0,.25),inset 0 0 0 1px rgba(255,214,150,.25),0 30px 60px -20px rgba(0,0,0,.7)}" +
    "@media(min-height:960px){.tvs{top:50%;bottom:auto;height:900px;translate:-50% -50%}}" +
    ".tvs::before{content:'';position:absolute;inset:6px;border-radius:25px;border:1px solid rgba(233,196,128,.45);pointer-events:none}" +
    ".tvs-ant{position:absolute;left:50%;top:-30px;width:120px;height:34px;margin-left:-60px;pointer-events:none;overflow:visible}" +
    ".tvs-plate{position:absolute;left:50%;top:-1px;translate:-50% -50%;padding:2px 14px;border-radius:999px;background:linear-gradient(#e9cd8d,#c79a4a);color:#4a2a10;font:700 .8125rem/1.5 var(--f-display2,var(--f-body));box-shadow:0 1px 0 rgba(255,255,255,.4) inset,0 2px 4px rgba(0,0,0,.3)}" +
    /* the curved glass: Paper shows a warm lit screen, Night a deep one; the picture is always in the site's fonts */
    ".tvs-scr{--s-bg:#f2e9d3;--s-bg2:#e6d9b9;--s-ink:#2b2117;--s-dim:#6b5a45;--s-line:rgba(70,48,20,.16);--s-card:rgba(255,252,242,.72);--s-acc:#8a5c0e;" +
      "position:relative;min-height:0;border-radius:34px/40px;overflow:hidden;background:radial-gradient(120% 90% at 50% 40%,var(--s-bg),var(--s-bg2));color:var(--s-ink);" +
      "box-shadow:inset 0 0 0 4px #2a170a,inset 0 0 0 6px rgba(0,0,0,.35),inset 0 0 48px rgba(40,25,8,.35)}" +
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
    "html.kb-open .tvm,html.gd-open .tvm{opacity:0;pointer-events:none}";

  /* the small set: walnut cabinet, curved glass, two knobs, rabbit ears */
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
  var TABS = [
    ["radio", "الإذاعات", "إذاعات القرآن الكريم مباشر من القاهرة ومكة والرياض وغيرها، ودوسة واحدة وتسمع."],
    ["quran", "اقرأ واستمع", "المصحف بصفحاته، وكل السور بأصوات قرّاء كتير، وتكمّل من المكان اللي وقفت عنده."],
    ["ruqyah", "الرقية", "الرقية الشرعية بالترتيب، تسمعها وتقرأ معاها."],
    ["adhkar", "الأذكار", "أذكار الصباح والمساء والنوم وبعد الصلاة بعدّاد لكل ذكر، وأدعية حصن المسلم."],
    ["prayer", "الصلاة", "مواقيت الصلاة في مدينتك، والقبلة، وتنبيه قبل كل صلاة."]
  ];
  function row(attrs, ic, t, s, go) {
    return "<li><button type=\"button\" class=\"tv-row\" " + attrs + '><span class="tv-ic">' + ic + '</span><span><b class="t">' + esc(t) + "</b>" + (s ? "<small>" + esc(s) + "</small>" : "") + "</span>" + (go ? '<span class="tv-go">' + esc(go) + "</span>" : "") + "</button></li>";
  }
  function guide() {
    var o = '<p class="tv-k">القناة ١</p><h2 class="tv-h">دليل سكينة</h2><p class="tv-lead">كل قسم بيعمل إيه. دوس على أي قسم ويفتح لك على طول.</p>';
    o += '<div class="tv-sec"><h3>الأقسام</h3><ul class="tv-list">' + TABS.map(function (t) { return row('data-tab="' + t[0] + '"', tabIcon(t[0]), t[1], t[2], "افتح"); }).join("") + "</ul></div>";
    var top = [["themeBtn", "الوضع", "ورقي بالنهار، وليلي بالليل، أو تلقائي يمشي مع المغرب والشروق."], ["textSizeBtn", "حجم الخط", "كبّر الكلام أو صغّره على راحتك."], ["remindersBtn", "التنبيهات", "تنبيه بمواعيد الصلاة على موبايلك."], ["installBtn", "ضيفها لشاشتك", "سكينة تبقى زي التطبيق على الشاشة الرئيسية."]];
    o += '<div class="tv-sec"><h3>الأزرار اللي فوق</h3><ul class="tv-list">' + top.filter(function (t) { return D.getElementById(t[0]); }).map(function (t) { return row('data-btn="' + t[0] + '"', btnIcon(t[0]), t[1], t[2], ""); }).join("") +
      row('data-href="/en/"', "<b>EN</b>", "English", "النسخة الإنجليزية من سكينة.", "") + "</ul></div>";
    o += '<button type="button" class="tv-btn" data-act="tour">خدني جولة على الصفحة</button>';
    return o;
  }
  function search() {
    return '<p class="tv-k">القناة ٢</p><h2 class="tv-h">ابحث في سكينة</h2><p class="tv-lead">سورة، قارئ، آية، إذاعة، ذكر، أو رقم سورة وآية زي ٢:٢٥٥.</p>' +
      '<label class="tv-field">' + SEARCH_IC + '<input type="search" id="tvQ" autocomplete="off" enterkeyhint="search" placeholder="اكتب اللي بتدوّر عليه" aria-label="ابحث في سكينة"></label>' +
      '<div class="tv-chips" id="tvChips">' + ["الكهف", "يس", "الملك", "عبد الباسط", "أذكار المساء", "٢:٢٥٥"].map(function (c) { return '<button type="button" class="tv-chip" data-q="' + c + '">' + c + "</button>"; }).join("") + "</div>" +
      '<div class="tv-res" id="tvRes" aria-live="polite"></div>';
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
      ["ayah", "آية اليوم", "آية كل يوم مع تفسيرها.", 'data-scroll="ayahDay"', "quran"],
      ["tasbih", "السبحة", "عدّاد للتسبيح، ٣٣ أو ١٠٠ أو من غير حد.", 'data-href="/tasbih/"', "adhkar"],
      ["khatma", "خطة ختمة", "قسّم المصحف على الأيام اللي تختارها.", 'data-href="/khatma/"', "quran"],
      ["ruqyah", "الرقية الشرعية", "تسمعها كاملة بالترتيب.", 'data-tab="ruqyah"', "ruqyah"],
      ["qibla", "اتجاه القبلة", "من مكانك، بالبوصلة.", 'data-qibla="1"', "prayer"],
      ["quiz", "اختبر حفظك", "أسئلة سريعة من السور اللي بتحفظها.", 'data-href="/memorization-quiz/"', "quran"],
      ["wird", "ورد الأسبوع", "جزء صغير كل يوم.", 'data-href="/weekly-wird/"', "quran"],
      ["days", "أيامك مع القرآن", "الأيام اللي قريت أو سمعت فيها.", 'data-href="/progress/"', "quran"]
    ].filter(function (p) { return p[0] !== "ayah" || D.getElementById("ayahDay"); });
    var seen = get("tv:seen", []); if (!Array.isArray(seen)) seen = [];
    var fresh = POOL.filter(function (p) { return seen.indexOf(p[0]) < 0; }); if (fresh.length < 2) { seen = []; fresh = POOL.slice(); }
    var start = Math.floor(Math.random() * fresh.length), two = [fresh[start], fresh[(start + 1) % fresh.length]].filter(function (p, i, a) { return a.indexOf(p) === i; });
    put("tv:seen", seen.concat(two.map(function (p) { return p[0]; })).slice(-6));
    o += '<div class="tv-sec"><h3>جرّب كمان</h3><ul class="tv-list">' + two.map(function (p) { return row(p[3], tabIcon(p[4]), p[1], p[2], "افتح"); }).join("") + "</ul></div>";
    var TILES = [["الإذاعة", 'data-act="radio"', "radio"], ["كمّل القراءة", rr && !rr.hidden ? 'data-click="#resumeRead"' : 'data-tab="quran"', "quran"], ["أذكار دلوقتي", lead.a.indexOf("adhkar") > 0 ? lead.a : 'data-tab="adhkar"', "adhkar"], ["الصلاة والقبلة", 'data-tab="prayer"', "prayer"], ["السبحة", 'data-href="/tasbih/"', "adhkar"], ["الختمة", 'data-href="/khatma/"', "quran"]];
    o += '<div class="tv-sec"><h3>اختصارات</h3><div class="tv-grid">' + TILES.map(function (t) { return '<button type="button" class="tv-tile" ' + t[1] + '><span class="tv-ic">' + tabIcon(t[2]) + "</span><b>" + t[0] + "</b></button>"; }).join("") + "</div></div>";
    o += '<button type="button" class="tv-btn" data-act="tour">جولة على الصفحة</button>';
    return o;
  }
  function about() {
    var o = '<p class="tv-k">القناة ٤</p><h2 class="tv-h">عن سكينة</h2>';
    o += '<p class="tv-p">سكينة موقع للقرآن الكريم: إذاعات القرآن مباشر، والمصحف، وتلاوات القرّاء، والرقية الشرعية، والأذكار، ومواقيت الصلاة، في مكان واحد.</p>';
    o += '<p class="tv-p">من غير إعلانات ومن غير حساب. اللي بتحفظه، زي مكانك في المصحف ومفضلتك، بيفضل على جهازك بس.</p>';
    o += '<p class="tv-p">والموقع كله صدقة جارية على أرواح ناس غاليين.</p>';
    o += '<div class="tv-sec"><h3>صفحات الأقسام</h3><ul class="tv-list">' +
      [["/radio/", "radio", "الإذاعات"], ["/quran/", "quran", "المصحف الإلكتروني"], ["/reciters/", "quran", "القرّاء"], ["/ruqyah/", "ruqyah", "الرقية الشرعية"], ["/adhkar/", "adhkar", "الأذكار"], ["/prayer-times/", "prayer", "مواقيت الصلاة"]]
        .map(function (p) { return row('data-href="' + p[0] + '"', tabIcon(p[1]), p[2], "", "افتح"); }).join("") + "</ul></div>";
    o += '<ul class="tv-list">' + row('data-href="/why-sakina/"', tabIcon("quran"), "ليه عملت سكينة", "الحكاية من الأول.", "اقرأ") + "</ul>";
    return o;
  }
  var PAINT = { guide: guide, search: search, now: now, about: about };

  /* ---------- the search channel: the site's own search (sakina-tools.js) in the TV's glass ---------- */
  function wireSearch() {
    var q = D.getElementById("tvQ"), res = D.getElementById("tvRes"), chips = D.getElementById("tvChips"); if (!q) return;
    chips.addEventListener("click", function (e) { var b = e.target.closest("[data-q]"); if (!b) return; q.value = b.dataset.q; q.dispatchEvent(new Event("input", { bubbles: true })); });
    q.addEventListener("input", function () { chips.hidden = !!q.value.trim(); });
    var waited = 0;
    (function mount() {
      var t = window.sakinaTools;
      if (t && t.searchInto) { mounted = t.searchInto(q, res, function () { close(true); }); if (q.value.trim()) mounted.paint(); return; }
      if ((waited += 150) < 4000) { setTimeout(mount, 150); return; }
      /* the tools did not load: a plain search over the site's index, links only */
      var idx = null;
      fetch("/site-index.json").then(function (r) { return r.json(); }).then(function (d) { idx = d; q.dispatchEvent(new Event("input")); }).catch(function () {});
      function nn(s) { return String(s).replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim(); }
      q.addEventListener("input", function () {
        var v = nn(q.value); if (!v || !idx) { res.innerHTML = ""; return; }
        var hit = idx.filter(function (e) { return nn(e.t + " " + (e.w || "")).indexOf(v) >= 0; }).slice(0, 12);
        res.innerHTML = hit.length ? hit.map(function (e) { return '<a class="hs-row" href="' + esc(e.u) + '"><b>' + esc(e.t) + "</b><small>" + esc(e.k) + "</small></a>"; }).join("") : '<p class="hs-none">مفيش نتايج. جرّب كلمة أقصر.</p>';
      });
      res.addEventListener("click", function (e) { if (e.target.closest("a")) close(true); });
    })();
  }

  /* ---------- sound and static ---------- */
  var ac = null;
  function quiet() { try { var i = app.info && app.info(); if (i && i.playing) return true; } catch (e) {} return [].some.call(D.querySelectorAll("audio,video"), function (m) { return !m.paused && !m.muted; }); }
  function hiss(ms) {
    if (quiet()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      var n = Math.floor(ac.sampleRate * ms / 1000), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
      f.type = "bandpass"; f.frequency.value = 2600; f.Q.value = .6;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .02); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
      src.buffer = buf; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t); src.stop(t + ms / 1000 + .02);
    } catch (e) {}
  }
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
    body.classList.add("dark"); hiss(220); snow(240, paint); if (calm()) paint();
  }

  /* what a tap inside the glass does */
  function act(e) {
    var b = e.target.closest("[data-tab],[data-href],[data-btn],[data-act],[data-listen],[data-click],[data-station],[data-scroll],[data-qibla]"); if (!b || !body.contains(b)) return;
    var d = b.dataset; track("tv_action", { what: d.tab || d.href || d.btn || d.act || d.listen || d.click || d.station || d.scroll || "qibla" });
    if (d.href) { close(true); location.href = d.href; return; }
    if (d.tab) { close(true); var a = $('.tabs-bottom a[data-nav="' + d.tab + '"]'); if (a) a.click(); else location.hash = "#" + d.tab; return; }
    if (d.btn) { close(true); setTimeout(function () { var x = D.getElementById(d.btn); if (x) x.click(); }, 380); return; }
    if (d.click) { close(true); var y = $(d.click); if (y) y.click(); return; }
    if (d.listen) { close(true); try { app.playSurah(+d.listen); } catch (er) { location.href = "/mushaf/?surah=" + d.listen; } return; }
    if (d.station) { close(true); var s = $('#stations .st[data-st="' + d.station + '"]'); if (s) s.click(); return; }
    if (d.scroll) { close(true); toHome(function () { var t = D.getElementById(d.scroll); if (t) t.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }); }); return; }
    if (d.qibla) { close(true); var q = $('[data-goto="qibla"]'); if (q) q.click(); else location.href = "/#prayer"; return; }
    if (d.act === "radio") { close(true); toHome(function () { var l = D.getElementById("sceneListen"); if (l && !(app.info && app.info().playing)) l.click(); }); return; }
    if (d.act === "tour") { close(true); toHome(tour); return; }
  }
  function toHome(then) {
    var v = D.getElementById("v-radio");
    if (v && !v.hidden) { setTimeout(then, 60); return; }
    var a = $('.tabs-bottom a[data-nav="radio"]'); if (a) a.click(); else location.hash = "#radio";
    var n = 0; (function w() { if (v && !v.hidden) { setTimeout(then, 250); return; } if (++n < 40) setTimeout(w, 100); })();
  }
  /* the pointing tour of the home page (guide.js) plays again on demand */
  function tour() {
    window.sakinaGuideAgain = true; scrollTo({ top: 0, behavior: "auto" });
    if (window.sakinaGuideReplay) { window.sakinaGuideReplay(); return; }
    var g = D.createElement("script"); g.src = "/guide.js?v=144d065c"; g.async = true; D.head.appendChild(g);
  }

  /* ---------- on and off ---------- */
  function build() {
    var st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st);
    ov = D.createElement("div"); ov.className = "tvo"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "تلفزيون سكينة");
    ov.innerHTML = '<div class="tvo-bg"></div><div class="tvs"><span class="tvs-ant">' + ANT + '</span><span class="tvs-plate" aria-hidden="true">سكينة</span>' +
      '<div class="tvs-scr"><div class="tvs-body" tabindex="-1" role="tabpanel"></div><canvas class="tvs-noise" aria-hidden="true"></canvas><i class="tvs-on" aria-hidden="true"></i></div>' +
      '<div class="tvs-ctl"><button type="button" class="tvs-knob" aria-label="اقفل التلفزيون">' + KNOB + '</button>' +
      '<div class="tvs-keys" role="tablist" aria-label="القنوات">' + CH.map(function (c, i) { return '<button type="button" class="tvs-key" role="tab" aria-selected="false"><span class="n">' + ard(i + 1) + "</span>" + c[1] + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="tvs-dial">' + DIAL + "</button></div></div>";
    D.body.appendChild(ov);
    set = $(".tvs", ov); scr = $(".tvs-scr", ov); body = $(".tvs-body", ov); noise = $(".tvs-noise", ov); onBar = $(".tvs-on", ov);
    keys = [].slice.call(ov.querySelectorAll(".tvs-key")); dial = $(".tvs-dial", ov); pow = $(".tvs-knob", ov);
    keys.forEach(function (k, i) { k.addEventListener("click", function () { tune(i, "key"); }); });
    $(".tvs-keys", ov).addEventListener("keydown", function (e) { var dir = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!dir) return; e.preventDefault(); tune(ch + dir, "key"); keys[ch].focus(); });
    /* the dial: a tap turns it one click on; a drag around it turns it by as many as you like */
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
      var f = [].filter.call(ov.querySelectorAll("button,a[href],input,[tabindex]:not([tabindex='-1'])"), function (x) { return x.getClientRects().length && !x.disabled; });
      if (!f.length) return; var a0 = f[0], z = f[f.length - 1];
      if (e.shiftKey && D.activeElement === a0) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a0.focus(); }
    });
  }
  function miniBox() { return { left: mini.offsetLeft, top: mini.offsetTop, width: mini.offsetWidth, height: mini.offsetHeight }; }
  function flip(from, reverse, done) {
    var s = set.getBoundingClientRect();
    var sx = from.width / s.width, sy = from.height / s.height, dx = from.left + from.width / 2 - (s.left + s.width / 2), dy = from.top + from.height / 2 - (s.top + s.height / 2);
    var small = "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")";
    set.style.transition = "none"; set.style.transform = reverse ? "none" : small; set.style.opacity = reverse ? "1" : ".6";
    set.getBoundingClientRect();
    set.style.transition = "transform .46s " + EASE + ",opacity .3s ease"; set.style.transform = reverse ? small : "none"; set.style.opacity = reverse ? "0" : "1";
    setTimeout(done, 470);
  }
  function show() {
    if (open || busy) return; busy = true; open = true; last = D.activeElement;
    if (!ov) build();
    var saved = get("tv:ch", ""), first = !get("tv:opened", 0), start = first ? 0 : Math.max(0, CH.map(function (c) { return c[0]; }).indexOf(saved || "now"));
    put("tv:opened", Date.now());
    ov.hidden = false; R.classList.add("tv-open"); mini.classList.add("off"); tag && tag.classList.remove("in");
    body.classList.add("dark"); body.innerHTML = ""; ch = -1;
    requestAnimationFrame(function () { ov.classList.add("in"); });
    track("tv_open", { first: first ? 1 : 0 });
    var on = function () { tune(start, "first"); body.classList.add("dark"); hiss(320);
      if (calm()) { body.classList.remove("dark"); busy = false; body.focus({ preventScroll: true }); return; }
      onBar.className = "tvs-on up"; setTimeout(function () { snow(260, function () { body.classList.remove("dark"); busy = false; try { body.focus({ preventScroll: true }); } catch (e) { body.focus(); } }); }, 170); };
    if (calm()) { set.style.transform = "none"; set.style.opacity = "1"; on(); return; }
    flip(miniBox(), false, on);
  }
  function close(nav) {
    if (!open || (busy && !nav)) return; busy = true;
    var done = function () { ov.hidden = true; ov.classList.remove("in"); R.classList.remove("tv-open"); body.innerHTML = ""; mounted = null; open = false; busy = false; onBar.className = "tvs-on"; upd();
      if (!nav && last && last.focus && D.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) {} } else if (!nav) mini.focus({ preventScroll: true }); };
    track("tv_close", { nav: nav ? 1 : 0 });
    if (nav || calm()) { done(); return; }
    body.classList.add("dark"); onBar.className = "tvs-on down"; ov.classList.remove("in");
    var m = miniBox();
    setTimeout(function () { flip(m, true, done); }, 300);
  }
  window.sakinaTV.open = function (c) { show(); if (c) { var k = CH.map(function (x) { return x[0]; }).indexOf(c); if (k >= 0) setTimeout(function () { tune(k, "api"); }, calm() ? 0 : 700); } };

  /* ---------- where the small set may stand ---------- */
  function home() { var v = D.getElementById("v-radio"); return v && !v.hidden; }
  function upd() {
    if (!mini || open) return;
    var hide = typing || R.classList.contains("gd-open") || R.classList.contains("kb-open");
    var sh = D.getElementById("sheet"); if (sh && !sh.hidden) hide = true;
    var mo = D.getElementById("mushafOverlay"); if (mo && !mo.hidden) hide = true;
    /* on home it waits until the whole welcome (sky, prayer strip, search and the grass under them) has scrolled above it */
    if (!hide && home()) { var sc = D.getElementById("stationsHeading") || D.getElementById("hubScene"); if (sc) { var r = sc.getBoundingClientRect(), top = mini.getBoundingClientRect().top - 8; if (r.bottom > top) hide = true; } }
    mini.classList.toggle("off", hide);
    if (hide && tag) tag.classList.remove("in");
  }
  var fr = 0; function soon() { if (!fr) fr = requestAnimationFrame(function () { fr = 0; upd(); }); }
  function start() {
    if (!ov) { var st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st); st.id = "tvCss"; }
    mini = D.createElement("button"); mini.type = "button"; mini.className = "tvm off"; mini.setAttribute("aria-label", "افتح تلفزيون سكينة: الدليل والبحث واقتراحات للوقت ده"); mini.setAttribute("aria-haspopup", "dialog");
    mini.innerHTML = MINI; D.body.appendChild(mini);
    mini.addEventListener("click", function () { show(); });
    addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon); addEventListener("hashchange", function () { setTimeout(upd, 120); });
    D.addEventListener("focusin", function (e) { var t = e.target; typing = !!(t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !(ov && ov.contains(t)) && t.type !== "checkbox" && t.type !== "radio" && t.type !== "range"); upd(); });
    D.addEventListener("focusout", function () { setTimeout(function () { var a = D.activeElement; typing = !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(ov && ov.contains(a))); upd(); }, 60); });
    new MutationObserver(soon).observe(R, { attributes: true, attributeFilter: ["class"] });
    var sh = D.getElementById("sheet"); if (sh) new MutationObserver(soon).observe(sh, { attributes: true, attributeFilter: ["hidden"] });
    D.addEventListener("click", function () { setTimeout(function () { var mo = D.getElementById("mushafOverlay"); if (mo && !mo._tvw) { mo._tvw = 1; new MutationObserver(soon).observe(mo, { attributes: true, attributeFilter: ["hidden"] }); } soon(); }, 400); }, true);
    upd();
    /* once, on a later visit than the first: the set says what it is, for a few seconds */
    if (!get("tv:hello", 0) && get("tipsSeen", 0) && !get("tv:opened", 0)) setTimeout(function () {
      if (mini.classList.contains("off") || open) return;
      tag = D.createElement("span"); tag.className = "tvm-tag"; tag.textContent = "أنا دليلك في سكينة، دوس عليّا"; tag.setAttribute("aria-hidden", "true"); mini.appendChild(tag);
      requestAnimationFrame(function () { tag.classList.add("in"); }); put("tv:hello", Date.now());
      setTimeout(function () { tag && tag.classList.remove("in"); }, 6000);
    }, 3500);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
