(function(){"use strict";const D={times:{"Fajr": "05:40", "Sunrise": "07:03", "Dhuhr": "12:24", "Asr": "15:19", "Maghrib": "17:41", "Isha": "19:01"}};
/* Sakina scene kit. One drawing language, taken from the home scene (scene-alive.js): flat layered shapes, light by the
   hour, gold as the only accent, slow ambient motion. Every section composes its own scene from these parts.
   Rules: transform and opacity only; nothing runs off screen, in a hidden tab, or with reduced motion. */

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ard = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, R1 = v => Math.round(v * 10) / 10;
const store = { get(k, d) { try { const v = localStorage.getItem("sakinapv:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("sakinapv:" + k, JSON.stringify(v)); } catch (e) {} } };
const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
/* spring: a small critically tunable spring for everything a finger moves */
function spring(from, to, cb, o = {}) {
  const k = o.k || 170, c = o.c || 22, v0 = o.v || 0; let x = from, v = v0, last = performance.now(), id = 0, dead = false;
  if (calm()) { cb(to, true); o.end && o.end(); return () => {}; }
  const step = t => { if (dead) return; let dt = Math.min(.032, (t - last) / 1000); last = t;
    for (let i = 0; i < 2; i++) { const h = dt / 2; v += (-k * (x - to) - c * v) * h; x += v * h; }
    if (Math.abs(x - to) < (o.eps || .001) && Math.abs(v) < (o.eps || .001) * 12) { cb(to, true); o.end && o.end(); return; }
    cb(x, false); id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step); return () => { dead = true; cancelAnimationFrame(id); };
}
/* ---------- light by the hour: the home scene's own palette ---------- */
const PAL = {
  night: ["#0c1730", "#1b2c52", "#384870", "#f3e6c4", "#1c2745", "#141c34", "#0b1122", 1, .07, 0],
  fajr: ["#26345a", "#7b6f9a", "#f0b98a", "#ffd9a8", "#4a4f6e", "#343a58", "#1f2440", .35, .35, .7],
  rise: ["#3a4c7e", "#d98f86", "#ffc98f", "#ffcf8f", "#5d5a72", "#403f5a", "#26263e", .08, .5, 1],
  morn: ["#3f73a6", "#7eaacd", "#e8d9b0", "#ffd98a", "#86a98f", "#5f8a6d", "#3f6550", 0, .8, .9],
  noon: ["#356a9c", "#6f9fc6", "#d4e0df", "#ffe7a6", "#83a48c", "#5c8569", "#3d614d", 0, .9, .55],
  asr: ["#5d5486", "#c98a5e", "#f2c47c", "#ffe2a3", "#7d5d4c", "#5b4136", "#3a2a24", 0, .7, .55],
  gold: ["#4f4a80", "#d8875c", "#f7bf75", "#ffc98a", "#6e4c45", "#4e3532", "#2f2022", 0, .6, .9],
  magh: ["#352a52", "#ad5568", "#f19b5c", "#ffb877", "#4d3047", "#35223b", "#1f1527", .25, .45, .9],
  dusk: ["#1e2346", "#4a3a66", "#8a5a72", "#f3e6c4", "#2a2a48", "#1c1d36", "#10122a", .7, .2, 0]
};
const SKY_VARS = ["--s1", "--s2", "--s3", "--sun", "--h1", "--h2", "--h3", "--st", "--cl", "--bd"];
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mixC = (a, b, f) => { const x = hex(a), y = hex(b); return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(",") + ")"; };
const hm = t => { const m = /(\d+):(\d+)/.exec(t); return +m[1] * 60 + +m[2]; };
const TT = { F: hm(D.times.Fajr), R: hm(D.times.Sunrise), D: hm(D.times.Dhuhr), A: hm(D.times.Asr), M: hm(D.times.Maghrib), I: hm(D.times.Isha) };
const Clock = { over: null, now() { if (this.over != null) return this.over; const d = new Date(); return d.getHours() * 60 + d.getMinutes(); } };
function skyAt(n) {
  const { F, R, D: DH, A, M, I } = TT, keys = [[F - 15, "night"], [F + 20, "fajr"], [R, "rise"], [R + 75, "morn"], [DH, "noon"], [A, "asr"], [M - 25, "gold"], [M, "magh"], [M + (I - M) / 2, "dusk"], [I, "night"]];
  let a = "night", b = "night", f = 0;
  for (let i = 0; i < keys.length - 1; i++) if (n >= keys[i][0] && n < keys[i + 1][0]) { a = keys[i][1]; b = keys[i + 1][1]; f = (n - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); break; }
  const pa = PAL[a], pb = PAL[b], o = {};
  SKY_VARS.forEach((v, k) => { o[v] = k < 7 ? mixC(pa[k], pb[k], f) : (pa[k] + (pb[k] - pa[k]) * f).toFixed(2); });
  const night = n >= I || n < F, day = clamp((n - R) / (M - R), 0, 1), up = n >= R - 6 && n <= M + 10;
  const nn = n < F ? n + 1440 : n, nf = night ? (nn - I) / (F + 1440 - I) : 0;
  return { vars: o, night, up, day, nf, dark: n >= M || n < R };
}
/* put the light of minute n on an element; sun and moon ride that scene's own arc */
function light(el, n, arc) {
  const s = skyAt(n); for (const k in s.vars) el.style.setProperty(k, s.vars[k]);
  el.classList.toggle("is-night", s.night); el.classList.toggle("is-dark", s.dark); el.classList.toggle("is-up", s.up);
  if (arc) { /* right (east) to left (west), as on the home page */
    const f = s.night ? s.nf : s.day, x = lerp(arc.x0, arc.x1, f), y = arc.y - arc.h * Math.sin(Math.PI * f) * (s.night ? .86 : 1) + (s.night ? 0 : 4);
    el.style.setProperty("--sx", R1(x) + "px"); el.style.setProperty("--sy", R1(y) + "px");
    el.style.setProperty("--lean", (f - .5).toFixed(3));
  }
  el.style.setProperty("--warm", (s.up ? Math.max(.25, 1 - Math.sin(Math.PI * s.day) * .7) : 0).toFixed(2));
  el.style.setProperty("--dayl", s.up ? "1" : "0");
  return s;
}
/* ---------- shared drawings ---------- */
const wave = (w, f, h, st = 10) => { let d = ""; for (let x = -20; x <= w + 20; x += st) d += (d ? "L" : "M") + x + " " + R1(f(x)); return d + "L" + (w + 20) + " " + (h + 40) + "L-20 " + (h + 40) + "Z"; };
let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280, reseed = n => { seed = n; };
const Draw = {
  /* sky pieces: stars, sun, moon, clouds, birds. Placed with --sx/--sy from light() */
  stars(w, h, n = 34, s = 3) { reseed(s); let o = '<g class="k-stars">'; for (let i = 0; i < n; i++) o += '<circle cx="' + R1(rnd() * w) + '" cy="' + R1(rnd() * h) + '" r="' + R1(.6 + rnd() * .9) + '" style="--i:' + (i % 7) + '"/>'; return o + "</g>"; },
  orb(r = 17, id = "o") { return '<defs><radialGradient id="' + id + 'g"><stop offset="0" style="stop-color:var(--sun)" stop-opacity=".95"/><stop offset=".38" style="stop-color:var(--sun)" stop-opacity=".45"/><stop offset=".7" style="stop-color:var(--sun)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--sun)" stop-opacity="0"/></radialGradient></defs>' +
    '<g class="k-orb"><g class="k-sun"><circle r="' + r * 2.9 + '" fill="url(#' + id + 'g)"/><circle r="' + r + '" class="k-disc"/></g><g class="k-moon"><circle r="' + r * 2.4 + '" fill="url(#' + id + 'g)" opacity=".28"/><path transform="scale(' + r / 19 + ')" d="M-1-19a19 19 0 1 0 19 26 14.5 14.5 0 1 1-19-26z"/></g></g>'; },
  clouds(w, y, s = 1) { const c = "M0 11c-7 0-8-9-1-11 2-7 11-9 16-4 4-7 15-7 18 1 7-1 11 5 8 10 3 2 1 5-3 5-12 2-26 2-38-1z";
    return '<g class="k-clouds">' + [[.08, 0, 1.25, 0], [.52, 34, .9, 1], [.8, -16, 1.05, 2]].map(q => '<g class="k-cl c' + q[3] + '"><path transform="translate(' + R1(w * q[0]) + " " + R1(y + q[1] * s) + ") scale(" + R1(q[2] * s) + ')" d="' + c + '"/></g>').join("") + "</g>"; },
  birds(x, y, s = 1) { return '<g class="k-birds" style="--bx:' + x + "px;--by:" + y + 'px"><g transform="scale(' + s + ')">' + [[0, 0, 1], [16, -7, .8], [30, 2, .9], [44, -10, .7], [-14, 9, .75]].map((b, i) => '<path class="k-b" style="--i:' + i + '" transform="translate(' + b[0] + " " + b[1] + ") scale(" + b[2] + ')" d="M-7 0q3.5-4.4 7 0q3.5-4.4 7 0"/>').join("") + "</g></g>"; },
  /* the home scene's mosque, the same drawing at any size */
  mosque(mx, y0, s = 1, side = -1) { const mn = 34 * side; return '<g class="k-mosque" transform="translate(' + R1(mx) + " " + R1(y0) + ") scale(" + s + ')">' +
    '<path class="ms-w" d="M-27 6V-19H27V6Z"/><path class="ms-t" d="M-28-19h56v-2.4h-56z"/><path class="ms-d" d="M-25-21.4a5 5 0 0 1 10 0zM15-21.4a5 5 0 0 1 10 0z"/><path class="ms-w" d="M-14-21.4V-26H14V-21.4Z"/>' +
    '<path class="ms-d" d="M-15-26C-16-36-6-42 0-48C6-42 16-36 15-26Z"/><path class="ms-l" d="M-9-29C-9-35-5-39.500-1.600-43C-4-38-6-34-6-29Z"/><path class="ms-f" d="M-.6-48v-5h1.200v5zM0-58.600a2.600 2.600 0 1 0 2.400 3.600 2 2 0 1 1-2.400-3.600z"/><path class="ms-o" d="M-4 6V-3a4 4 0 0 1 8 0V6z"/>' +
    '<g transform="translate(' + mn + ' 0)"><path class="ms-w" d="M-3.400 6V-38H3.400V6Z"/><path class="ms-t" d="M-5.600-38h11.200v-2.600h-11.200z"/><path class="ms-w" d="M-2.400-40.600V-50H2.400V-40.600Z"/><path class="ms-d" d="M-3-50L0-58L3-50Z"/><path class="ms-f" d="M-.5-58v-3.600h1v3.600z"/></g>' +
    '<g class="ms-win">' + [[-18.5, -13], [-10.5, -13], [6.5, -13], [14.5, -13]].map((q, i) => '<rect x="' + q[0] + '" y="' + q[1] + '" width="4" height="8" rx="2" style="--i:' + i + '"/>').join("") + "</g></g>"; },
  houses(x, y, s = 1) { return '<g class="k-houses" transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="ms-w" d="M0 0h14v-11H0zM17 0h11v-8H17zM-14 0h10v-7h-10z"/><g class="ms-win"><rect x="5" y="-7.500" width="3.200" height="4" rx=".6"/><rect x="21" y="-5" width="3" height="3" rx=".5" style="--i:2"/></g></g>'; },
  palm(x, y, s = 1, i = 0) { const fr = [-155, -125, -95, -60, -30, 0]; return '<g class="k-palm" transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="pl-t" d="M-2.500 0C-1-18-3-36 1-54l3 .4C1.500-36 4-18 3 0z"/><g class="k-sway" style="--i:' + i + '" transform="translate(2.500 -54)">' + fr.map(a => '<path class="pl-f" transform="rotate(' + (a + 78) + ')" d="M0 0C8-10 22-13 34-4C24-6 12-3 0 0z"/>').join("") + "</g></g>"; },
  cypress(x, y, s = 1) { return '<path class="k-cyp" transform="translate(' + x + " " + y + ") scale(" + s + ')" d="M0 0C-9-4-9-30 0-62C9-30 9-4 0 0z"/>'; },
  arch(x0, x1, yt, ys, yb) { const cx = (x0 + x1) / 2, w = x1 - x0, h = ys - yt; return "M" + x0 + " " + yb + "V" + ys + "C" + x0 + " " + R1(ys - h * .56) + " " + R1(cx - w * .2) + " " + R1(yt + h * .2) + " " + cx + " " + yt + "C" + R1(cx + w * .2) + " " + R1(yt + h * .2) + " " + x1 + " " + R1(ys - h * .56) + " " + x1 + " " + ys + "V" + yb; },
  /* eight-pointed star lattice, the site's own ornament */
  lattice(id, s = 26, cls = "lt") { const c = s / 2, r = s * .36, p = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * .74 : r; p.push(R1(c + Math.cos(a) * q) + " " + R1(c + Math.sin(a) * q)); }
    return '<pattern id="' + id + '" width="' + s + '" height="' + s + '" patternUnits="userSpaceOnUse"><path class="' + cls + '" d="M' + p.join("L") + "ZM" + R1(c + r) + " " + c + "H" + s + "M" + R1(c - r) + " " + c + "H0M" + c + " " + R1(c + r) + "V" + s + "M" + c + " " + R1(c - r) + 'V0"/></pattern>'; },
  lamp(x, y, s = 1, len = 60) { return '<g class="k-lamp" style="transform-origin:' + x + "px " + (y - len) + 'px"><path class="lm-c" d="M' + x + " " + (y - len) + "V" + y + '"/><circle class="lm-glow" cx="' + x + '" cy="' + (y + 22 * s) + '" r="' + 62 * s + '"/><g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="lm-m" d="M-9 0H9L6 6H-6z"/><path class="lm-b" d="M-6 6C-6 12-17 15-17 25C-17 36-9 41 0 41S17 36 17 25C17 15 6 12 6 6z"/><path class="lm-m" d="M-13 17.500H13L15 21H-15z" opacity=".55"/><path class="lm-m" d="M-7 41H7L5 46H-5z"/><path class="lm-fl" d="M0 20c4 5 3.600 11 0 14c-3.600-3-4-9 0-14z"/></g></g>'; },
  plant(x, y, s = 1) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><g class="k-sway">' + [[-34, .9], [-14, 1.150], [6, 1.250], [26, 1.050], [46, .85]].map(q => '<path class="pt-l" transform="rotate(' + (q[0] - 6) + ") scale(" + q[1] + ')" d="M0-14C-7-24-6-38 0-46C6-38 7-24 0-14z"/>').join("") + '</g><path class="pt-p" d="M-13-16H13L10 0H-10z"/><path class="pt-r" d="M-14.500-19h29v4.500h-29z"/></g>'; },
  tuft(x, y, s = 1) { return '<path class="k-tuft" transform="translate(' + R1(x) + " " + R1(y) + ") scale(" + s + ')" d="M0 0q-1-6-5-10M2 0q0-8 2-13M4 0q2-6 7-9"/>'; },
  flower(x, y, c = 0) { return '<g class="k-fl f' + c + '" transform="translate(' + R1(x) + " " + R1(y) + ')"><path class="k-tuft" d="M0 7V1"/><circle r="2"/><circle class="c" r=".8"/></g>'; }
};
const svg = (w, h, body, cls = "") => '<svg class="' + cls + '" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false">' + body + "</svg>";
/* ---------- a world: the scene behind one whole page ---------- */
const Worlds = [];
class World {
  constructor(host, make) { this.host = host; this.make = make; this.key = ""; this.px = 0; this.tx = 0; Worlds.push(this); }
  build(force) { const w = this.host.clientWidth, H = this.host.clientHeight; if (!w) return; const key = w + "x" + (this.fixed ? H : Math.round(H / 8)) + (this.extra ? this.extra() : ""); if (!force && key === this.key) return; this.key = key;
    this.host.innerHTML = this.make.call(this, w, H); this.layers = $$("[data-d]", this.host).map(e => [e, +e.dataset.d, +(e.dataset.x || 0)]); this.relight(); this.move(); this.after && this.after(w, H); }
  relight() { this.sky = light(this.host, this.time ? this.time() : Clock.now(), this.arc); this.lit && this.lit(this.sky); }
  move() { if (!this.layers) return; const y = calm() ? 0 : (this.fixed ? 0 : Math.min(scrollY, 1400)); for (const [e, d, x] of this.layers) e.style.transform = "translate3d(" + R1(this.px * (x || d * 40)) + "px," + R1(y * d) + "px,0)"; }
  on() { this.live = true; this.host.classList.remove("paused"); this.build(); this.relight(); this.move(); }
  off() { this.live = false; this.host.classList.add("paused"); }
}
/* the scene answers to the finger and, where the phone allows it without asking, to tilt */
{ let raf = 0, want = 0, cur = 0;
  const tick = () => { raf = 0; cur += (want - cur) * .09; Worlds.forEach(w => { if (w.live) { w.px = cur; w.move(); } }); if (Math.abs(want - cur) > .004) raf = requestAnimationFrame(tick); };
  const aim = v => { if (calm()) return; want = clamp(v, -1, 1); if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener("pointermove", e => aim((e.clientX / innerWidth - .5) * 2), { passive: true });
  addEventListener("pointerup", e => { if (e.pointerType !== "mouse") aim(0); }, { passive: true }); addEventListener("pointercancel", () => aim(0), { passive: true });
  if ("DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") addEventListener("deviceorientation", e => { if (e.gamma != null) aim(e.gamma / 28); }, { passive: true });
  let sraf = 0; addEventListener("scroll", () => { if (!sraf) sraf = requestAnimationFrame(() => { sraf = 0; Worlds.forEach(w => w.live && w.move()); }); }, { passive: true });
  document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("tab-off", document.hidden));
}

/* The sections' scenes. Each is its own composition in the same world; the drawing covers the whole page, from under the
   header to the last line, and its ground is what the content stands on. */

const wide = w => w >= 900;
const skyLayer = (h, d = .45) => '<div class="k-sky" data-d="' + d + '" style="height:' + h + 'px"></div>';
const layer = (w, h, d, body, cls = "", x) => '<div class="k-ly ' + cls + '" data-d="' + d + '"' + (x != null ? ' data-x="' + x + '"' : "") + ">" + svg(w, h, body) + "</div>";
const Scenes = {
  /* اقرأ واستمع: a terrace at the edge of the land, where the open mushaf stands on its rehal and gives its own light */
  listen(w, H) {
    const hh = wide(w) ? 600 : 548, hz = wide(w) ? 372 : 356, c = w / 2; this.host.parentNode.style.setProperty("--hero", hh + "px");
    this.arc = { x0: w * .86, x1: w * .14, y: hz - 6, h: hz - 6 - (wide(w) ? 176 : 196) };
    const far = wave(w, x => hz + 4 - 26 * Math.exp(-(((x - w * .8) / (w * .24)) ** 2)) - 16 * Math.exp(-(((x - w * .12) / (w * .2)) ** 2)) + 3 * Math.sin(x / 47), hh), mid = wave(w, x => hz + 34 - 12 * Math.sin(x / w * 4.2 + .7), hh);
    const py = hz + 74, st = [];
    for (let i = 0, n = Math.ceil(w / 44) + 1, bw = w / (n - 1); i < n; i++) st.push('<path class="tr-b" d="' + Draw.arch(R1(i * bw - 13), R1(i * bw + 13), py + 9, py + 22, py + 40) + '"/>');
    return skyLayer(hh + 60) + layer(w, hz + 40, .42, Draw.stars(w, hz - 40, wide(w) ? 60 : 32) + Draw.orb(18, "li") + Draw.clouds(w, 120, wide(w) ? 1.5 : 1) + Draw.birds(w * .2, 210, .9), "ly-sky", 8) +
      layer(w, hh, .3, '<path class="h1" d="' + far + '"/>' + Draw.mosque(w * .83, hz - 14, .62, -1) + Draw.houses(w * .9, hz - 8, .7), "", 14) +
      layer(w, hh, .18, '<path class="h2" d="' + mid + '"/>' + Draw.palm(w * .09, hz + 40, 1.25, 0) + Draw.palm(w * .165, hz + 46, .9, 2) + Draw.cypress(w * .93, hz + 44, .9) + Draw.cypress(w * .965, hz + 46, .7), "", 22) +
      '<div class="k-halo" style="left:' + c + "px;top:" + (hz - 40) + 'px"></div>' +
      layer(w, hh + 40, 0, '<defs>' + Draw.lattice("ltA", 30) + '</defs><rect class="tr-f" y="' + (py + 6) + '" width="' + w + '" height="60"/><rect class="tr-t" y="' + (py - 4) + '" width="' + w + '" height="12"/>' + st.join("") + '<rect class="tr-t" y="' + (py + 42) + '" width="' + w + '" height="6"/>', "", 0) +
      '<div class="tr-floor" style="top:' + (py + 46) + 'px"><svg class="tr-l" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="' + [14, 34, 62, 100, 152, 224].map(y => "M0 " + y + "H400").join("") + [-900, -620, -400, -230, -100, 0, 100, 200, 300, 400, 500, 630, 800, 1020, 1300].map(x => "M" + R1(200 + (x - 200) * .32) + " 0L" + x + " 300").join("") + '"/></svg></div>' + closing.hills(w, H);
  },
  /* الأذكار: a quiet room by a window. The view outside is the hour of the chosen adhkar */
  adhkar(w, H) {
    const W = wide(w), ww = W ? 640 : Math.min(w - 76, 420), x0 = (w - ww) / 2, x1 = x0 + ww, yt = W ? 88 : 76, yb = W ? 470 : 452, ys = yt + (W ? 190 : 156), hz = yb - 84, vh = yb - yt;
    this.host.parentNode.style.setProperty("--hero", yb + "px"); this.host.parentNode.style.setProperty("--ww", ww + "px"); this.arc = { x0: ww * .84, x1: ww * .16, y: hz - yt - 4, h: (hz - yt) * .52 };
    const a = Draw.arch(x0, x1, yt, ys, yb), o = 11, ab = Draw.arch(x0 - o, x1 + o, yt - o * 1.25, ys, yb), out = Draw.arch(x0 - 24, x1 + 24, yt - 29, ys, yb);
    const hy = hz - yt, far = wave(ww, x => hy + 6 - 18 * Math.exp(-(((x - ww * .3) / (ww * .3)) ** 2)) + 2 * Math.sin(x / 31), vh), near = wave(ww, x => hy + 36 + 5 * Math.sin(x / ww * 5 + 1), vh);
    const beads = []; for (let i = 0; i < 25; i++) { const t = i / 24, bx = x1 - 66 + Math.sin(t * Math.PI) * 26 * (t < .5 ? -1 : -1) + (t - .5) * 34, by = yb + 24 + Math.sin(t * Math.PI) * 92; beads.push([bx, by]); }
    return '<div class="rm-wall"></div>' + layer(w, yb + 420, 0, "<defs>" + Draw.lattice("ltW", 34) + Draw.lattice("ltS", 13, "lt lts") + '<radialGradient id="rvG" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>' +
        '<path class="wn-sh" d="' + out + 'Z" transform="translate(0 7)"/><path class="wn-o" d="' + out + 'Z"/><path class="wn-ab" d="' + ab + '"/><path class="wn-g" d="' + out + '"/><path class="wn-r" d="' + a + 'Z"/>', "", 0) +
      '<div class="win" style="left:' + x0 + "px;top:" + yt + "px;width:" + ww + "px;height:" + vh + "px;clip-path:path('" + Draw.arch(0, ww, 0, ys - yt, vh) + "Z')\">" +
        '<div class="k-sky" style="height:' + vh + 'px"></div>' + layer(ww, vh, .1, Draw.stars(ww, hy - 20, W ? 40 : 24, 5) + Draw.orb(17, "wi") + Draw.clouds(ww, 74, .9) + Draw.birds(ww * .16, 190, .85), "ly-sky", 10) +
        layer(ww, vh, .06, '<path class="h1" d="' + far + '"/>' + Draw.mosque(ww * .3, hy - 8, W ? 1 : .86, -1) + Draw.houses(ww * .46, hy + 2, .9), "", 16) +
        layer(ww, vh, .02, '<path class="h2" d="' + near + '"/>' + Draw.palm(ww * .88, hy + 44, 1.05, 1) + Draw.palm(ww * .8, hy + 48, .75, 3) + '<path class="h3" d="' + wave(ww, x => hy + 62 + 4 * Math.sin(x / 60), vh) + '"/>', "", 26) + '<div class="win-in"></div></div>' +
      layer(w, yb + 420, 0, shutter(x0 - 24, yt + 96, yb, W ? 74 : 24, -1) + shutter(x1 + 24, yt + 96, yb, W ? 74 : 24, 1) +
        '<path class="sl-s" d="M' + (x0 - 34) + " " + (yb + 40) + "h" + (ww + 68) + "l-10 14h-" + (ww + 48) + 'z"/><rect class="sl-t" x="' + (x0 - 38) + '" y="' + yb + '" width="' + (ww + 76) + '" height="13" rx="2"/><rect class="sl-f" x="' + (x0 - 32) + '" y="' + (yb + 13) + '" width="' + (ww + 64) + '" height="27"/><rect x="' + (x0 - 32) + '" y="' + (yb + 13) + '" width="' + (ww + 64) + '" height="27" fill="url(#ltS)"/>' +
        '<g class="rm-light"><path d="M' + (x0 + 26) + " " + (yb + 70) + "H" + (x1 - 26) + "L" + (x1 + 10) + " " + (yb + 330) + "H" + (x0 - 10) + 'Z"/></g>', "", 0) +
      '<div class="k-ly" data-d="0">' + svg(w, yb + 40, Draw.plant(x0 + (W ? 40 : 26), yb + 1, W ? 1 : .86)) + "</div>" +
      '<div class="cordline" data-cord><i></i></div>' + closing.rug(w, H);
  },
  /* الدعاء: a mihrab as tall as the page, lit by one lamp; the dua is read inside it */
  dua(w, H) {
    const W = wide(w), m = W ? Math.max(40, (w - 860) / 2) : 14, x0 = m + 16, x1 = w - x0, yt = 76, ys = W ? 300 : 246, c = w / 2, yb = H - 146; this.host.parentNode.style.setProperty("--in", x0 + "px"); this.arc = { x0: w * .8, x1: w * .2, y: 300, h: 180 };
    const inn = Draw.arch(x0 + 9, x1 - 9, yt + 16, ys + 4, yb);
    const col = x => '<rect class="cl-s" x="' + (x - 8) + '" y="' + (ys + 22) + '" width="16" height="' + (yb - ys - 48) + '"/><rect class="cl-h" x="' + (x - 4) + '" y="' + (ys + 24) + '" width="3" height="' + (yb - ys - 52) + '"/><path class="cl-c" d="M' + (x - 13) + " " + (ys + 2) + "h26l-3 9c-2 5-3 7-3 12h-14c0-5-1-7-3-12z\"/><path class=\"cl-c\" d=\"M" + (x - 9) + " " + (yb - 26) + "h18l4 14v14h-26v-14z\"/>";
    return '<div class="mh-wall"></div>' + layer(w, ys + 420, 0, "<defs>" + Draw.lattice("ltM", 40) + '</defs><rect width="' + w + '" height="' + (ys + 40) + '" fill="url(#ltM)" class="mh-pat"/>', "", 4) +
      '<div class="mh-in" style="left:' + (x0 + 8) + "px;right:" + (x0 + 8) + "px;top:" + (yt + 15) + "px;height:" + (yb - yt - 15) + "px;clip-path:path('" + Draw.arch(0, x1 - x0 - 16, 0, ys - yt - 11, yb - yt - 15) + "Z')\"><div class=\"mh-shaft\"></div><div class=\"mh-shaft two\"></div></div>" +
      '<div class="k-ly" data-d="0">' + svg(w, H, '<path class="mh-o" d="' + Draw.arch(x0 - 4, x1 + 4, yt - 4, ys, ys + 26) + '"/><path class="mh-ab" d="' + Draw.arch(x0 + 3, x1 - 3, yt + 7, ys + 2, ys + 12) + '"/><path class="mh-gl" d="' + inn + '"/>' + col(x0) + col(x1) +
        '<path class="mh-base" d="M0 ' + yb + "H" + w + "V" + H + 'H0z"/><rect class="tr-t" y="' + yb + '" width="' + w + '" height="9"/>') + "</div>" +
      '<div class="k-ly lamply" data-d="-.03" data-x="6">' + svg(w, 260, Draw.lamp(c, yt + 62, W ? 1.1 : .92, 46)) + "</div>" + '<div class="motes" style="height:96px;left:' + (c - 110) + "px;top:" + (yt + 40) + 'px">' + "<i></i>".repeat(9) + "</div>";
  },
  /* الرقية: a garden with a stream that runs the whole length of the page and turns between its parts */
  ruqyah(w, H) {
    const W = wide(w), hh = W ? 560 : 520, hz = W ? 268 : 250; this.host.parentNode.style.setProperty("--hero", hh + "px"); this.arc = { x0: w * .47, x1: w * .09, y: hz - 8, h: hz - 8 - 128 };
    const far = wave(w, x => hz + 2 - 20 * Math.sin(x / w * 3 + .4), hh), mid = wave(w, x => hz + 34 - 9 * Math.sin(x / w * 5 + 2), hh), near = wave(w, x => hz + 78 + 8 * Math.sin(x / w * 4 + .6), hh);
    const bends = $$(".bend", this.host.parentNode).map(b => b.offsetTop + b.offsetHeight / 2), side = i => i % 2 ? w - 9 : 9, sw = W ? 54 : 34;
    /* the stream comes from the far hill, widens to the foreground, then follows the page */
    const sx = w * .56, y1 = hh - 16; let line = "M" + R1(sx) + " " + (hz + 40) + "C" + R1(sx + 40) + " " + (hz + 70) + " " + R1(w * .3) + " " + (hz + 92) + " " + R1(w * .42) + " " + (hz + 128) + "S" + R1(w * .86) + " " + (hz + 170) + " " + R1(w * .5) + " " + (hz + 214) + "S9 " + (y1 - 30) + " 9 " + (y1 + 60), y = y1 + 60;
    bends.forEach((b, i) => { const f = side(i), t = side(i + 1), g = W ? 60 : 44; line += "V" + R1(Math.max(y, b - g - 22)) + "C" + f + " " + R1(b - 4) + " " + R1(lerp(f, t, .16)) + " " + R1(b) + " " + R1(w / 2) + " " + R1(b) + "S" + t + " " + R1(b + 4) + " " + t + " " + R1(b + g + 22); y = b + g + 22; });
    const end = H - 128, ls = side(bends.length); line += "V" + R1(Math.max(y, end - 70)) + "C" + ls + " " + (end - 20) + " " + R1(w * .5) + " " + (end - 30) + " " + R1(w * .5) + " " + (end + 40);
    const top = [], pts = [[hz + 40, 5], [hz + 92, 13], [hz + 128, 20], [hz + 170, 27], [hz + 214, 34], [y1, 40]];
    const bank = []; reseed(21); const legs = [y1 + 40].concat(bends); legs.forEach((ly, i) => { const s = side(i), dir = i % 2 ? -1 : 1, ey = i < bends.length ? bends[i] - 70 : end - 60; for (let yy = ly + 74; yy < ey; yy += 92 + rnd() * 60) { const q = rnd(), bx = s + dir * (sw / 2 + 5); bank.push(q < .38 ? Draw.tuft(bx, yy, .9) : q < .72 ? Draw.flower(bx + dir * 2, yy, Math.floor(rnd() * 3)) : '<ellipse class="st" cx="' + R1(bx) + '" cy="' + R1(yy) + '" rx="' + R1(5 + rnd() * 5) + '" ry="' + R1(3.500 + rnd() * 2) + '"/>'); } });
    const lily = bends.map((b, i) => '<g class="lily" style="--i:' + i + '" transform="translate(' + R1(w * (i % 2 ? .3 : .68)) + " " + R1(b + 1) + ')"><ellipse class="ll" rx="12" ry="4.600"/><path class="ll-f" d="M0-1c-6-1-7-6-6-8 3 0 5 2 6 5 1-3 3-5 6-5 1 2 0 7-6 8zM0-1c-2-3-2-8 0-11 2 3 2 8 0 11z"/></g>').join("");
    const reeds = (x, y, s) => '<g class="k-sway" style="--i:2" transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="rd" d="M0 0C-2-20-1-40 3-62M6 0C6-18 9-36 16-52M-6 0C-8-16-12-30-18-42"/><path class="rd-h" d="M2-62c2-6 4-9 3-14c-4 2-6 9-3 14zM15-52c3-5 6-7 6-12c-5 1-7 7-6 12z"/></g>';
    return skyLayer(hz + 120) + layer(w, hz + 30, .4, Draw.stars(w, hz - 50, W ? 60 : 30, 11) + Draw.orb(17, "ru") + Draw.clouds(w, 104, W ? 1.4 : .95) + Draw.birds(w * .24, 170, .85), "ly-sky", 8) +
      layer(w, hh, .26, '<path class="h1" d="' + far + '"/>' + [.05, .11, .16, .87, .93, .98].map((q, i) => Draw.cypress(w * q, hz + 18, .7 + (i % 3) * .16)).join(""), "", 14) +
      layer(w, hh, .13, '<path class="h2" d="' + mid + '"/>' + bush(w * .02, hz + 52, 1.2) + bush(w * .22, hz + 50, .8) + bush(w * .8, hz + 52, 1) + bush(w * .98, hz + 56, 1.35) + Draw.palm(w * .9, hz + 62, 1.15, 1), "", 20) +
      '<div class="gd-ground" style="top:' + (hz + 98) + 'px"></div>' +
      '<div class="k-ly" data-d="0">' + svg(w, H, '<path class="gd-near" d="' + near.replace(/L[\d.-]+ [\d.-]+L-20 [\d.-]+Z$/, "L" + (w + 20) + " " + (hz + 99) + "L-20 " + (hz + 99) + "Z") + '"/>' + streamTop(w, hz, y1) + '<path class="wt-r" stroke-width="' + (sw + 8) + '" d="' + bodyOf(line, y1) + '"/><path class="wt" stroke-width="' + sw + '" d="' + bodyOf(line, y1) + '"/><path class="wt-l" d="' + bodyOf(line, y1) + '"/><path class="wt-l two" d="' + bodyOf(line, y1) + '"/>' + lily + bank.join("") + pond(w, end)) + "</div>" +
      layer(w, hh + 30, -.05, reeds(w * .07, hh - 6, 1.1) + reeds(w * .12, hh + 4, .8) + Draw.tuft(w * .9, hh - 30, 1.5) + Draw.flower(w * .84, hh - 44, 0) + Draw.flower(w * .9, hh - 60, 1) + Draw.flower(w * .95, hh - 40, 2) + Draw.flower(w * .24, hh - 78, 1), "", 34) + '<div class="ripples"></div>';
    function streamTop() { return '<path class="wt-r2" d="' + ribbon(w, hz, y1, 5) + '"/><path class="wt-s" d="' + ribbon(w, hz, y1, 0) + '"/><g class="glints">' + (W ? [[.565, 82, 20], [.505, 124, 30], [.42, 164, 44], [.3, 199, 52], [.16, 232, 60]] : [[.5, 70, 12], [.4, 104, 22], [.52, 140, 30], [.66, 168, 34], [.52, 200, 40], [.3, 232, 46]]).map((q, i) => '<path style="--i:' + i + '" d="M' + R1(w * q[0] - q[2] / 2) + " " + (hz + q[1]) + "h" + q[2] + '"/>').join("") + "</g>"; }
  },
  /* the reading room for one dhikr: a still place whose light is the time of that set */
  reader(w, H) {
    const k = this.kind || "m", W = wide(w), hz = H - (W ? 210 : 232), T = { m: TT.R + 26, e: TT.M - 6, s: TT.I + 170, p: null }[k]; this.time = () => T == null ? Clock.now() : T; this.fixed = true;
    const sky = skyLayer(H, 0) + layer(w, H, 0, Draw.stars(w, 118, W ? 44 : 18, 9) + '<g transform="translate(0 ' + (hz - 120) + ')">' + Draw.stars(w, 100, W ? 30 : 12, 4) + "</g>" + (k === "m" ? rays(w * .8, hz - 34) : "") + Draw.orb(k === "s" ? 26 : 22, "re") + Draw.clouds(w, k === "s" ? 118 : 96, W ? 1.6 : 1.1) + (k === "m" ? Draw.birds(w * .2, 150, 1) + Draw.birds(w * .5, 96, .7) : ""), "ly-sky", 10);
    if (k === "m") { this.arc = { x0: w * .8, x1: w * .8, y: hz - 34, h: 0 }; return sky + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz - 14 * Math.exp(-(((x - w * .25) / 120) ** 2)) + 4 * Math.sin(x / 50), H) + '"/>', "", 14) + layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 40 - 10 * Math.sin(x / w * 4), H) + '"/>' + Draw.palm(w * .1, hz + 46, 1.2, 0) + Draw.palm(w * .18, hz + 52, .8, 2), "", 22) + layer(w, H, 0, '<path class="h3" d="' + wave(w, x => hz + 92 + 6 * Math.sin(x / w * 5 + 1), H) + '"/>' + [.06, .2, .84, .95].map(q => Draw.tuft(w * q, hz + 100, 1.4)).join(""), "", 32); }
    if (k === "t") { this.time = null; this.arc = { x0: w * .88, x1: w * .12, y: hz, h: hz * .5 }; return sky + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 2 - 16 * Math.exp(-(((x - w * .3) / 110) ** 2)) + 3 * Math.sin(x / 44), H) + '"/>' + Draw.mosque(w * .2, hz - 6, W ? 1.3 : 1, -1) + Draw.houses(w * .84, hz + 4, 1), "", 14) + layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 46 + 8 * Math.sin(x / w * 5), H) + '"/>' + Draw.palm(w * .92, hz + 62, 1.2, 1) + Draw.palm(w * .06, hz + 62, .9, 3), "", 22) + layer(w, H, 0, '<path class="h3" d="' + wave(w, x => hz + 96 + 5 * Math.sin(x / w * 6), H) + '"/>', "", 32); }
    if (k === "e") { this.arc = { x0: w * .2, x1: w * .2, y: hz - 26, h: 0 }; return sky + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 2 - 18 * Math.exp(-(((x - w * .72) / 110) ** 2)) + 3 * Math.sin(x / 44), H) + '"/>' + Draw.mosque(w * .72, hz - 12, W ? 1.5 : 1.25, 1) + Draw.houses(w * .5, hz + 2, 1.1), "lit", 14) + layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 44 + 8 * Math.sin(x / w * 5), H) + '"/>' + Draw.cypress(w * .06, hz + 56, 1.1) + Draw.cypress(w * .12, hz + 58, .85), "", 22) + layer(w, H, 0, '<path class="h3" d="' + wave(w, x => hz + 96 + 5 * Math.sin(x / w * 6), H) + '"/>', "", 32); }
    if (k === "s") { this.arc = { x0: w * .17, x1: w * .17, y: hz - 44, h: 0 }; const roof = '<path class="h2" d="M-20 ' + (hz + 60) + "H" + w * .16 + "V" + (hz + 34) + "H" + w * .34 + "V" + (hz + 52) + "H" + w * .5 + "V" + (hz + 22) + "H" + w * .74 + "V" + (hz + 44) + "H" + (w + 20) + "V" + (H + 20) + 'H-20z"/><g class="ms-win rl"><rect x="' + w * .22 + '" y="' + (hz + 52) + '" width="13" height="18" rx="6"/><rect x="' + w * .58 + '" y="' + (hz + 42) + '" width="14" height="20" rx="7" style="--i:2"/></g><path class="ms-d" d="M' + (w * .62 - 22) + " " + (hz + 22) + 'a22 20 0 0 1 44 0z"/>';
      return sky + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 14 + 6 * Math.sin(x / 60), H) + '"/>', "", 14) + layer(w, H, 0, roof, "lit", 22) + layer(w, H, 0, '<path class="h3" d="' + wave(w, x => hz + 100 + 5 * Math.sin(x / w * 5), H) + '"/>', "", 32); }
    /* after prayer: the prayer hall, its niche and one lamp */
    this.arc = null; const c = w / 2, aw = W ? 520 : w - 72, ax = (w - aw) / 2;
    return '<div class="ph-wall"></div>' + layer(w, H, 0, "<defs>" + Draw.lattice("ltP", 40) + '</defs><rect width="' + w + '" height="' + H + '" fill="url(#ltP)" class="mh-pat"/><path class="ph-n" d="' + Draw.arch(ax, ax + aw, 74, 250, hz + 60) + 'Z"/><path class="mh-ab" d="' + Draw.arch(ax - 6, ax + aw + 6, 66, 250, hz + 60) + '"/><path class="mh-gl" d="' + Draw.arch(ax + 7, ax + aw - 7, 84, 252, hz + 60) + '"/>', "", 6) +
      layer(w, H, 0, '<path class="ph-f" d="M0 ' + (hz + 60) + "H" + w + "V" + H + 'H0z"/><path class="ph-r" d="M' + (ax + 20) + " " + (hz + 66) + "H" + (ax + aw - 20) + "L" + (ax + aw + 40) + " " + (H + 10) + "H" + (ax - 40) + 'z"/><path class="ph-rb" d="M' + (ax + 34) + " " + (hz + 74) + "H" + (ax + aw - 34) + "L" + (ax + aw + 16) + " " + (H + 10) + "H" + (ax - 16) + 'z"/>', "", 12) + '<div class="k-ly lamply" data-d="0" data-x="18">' + svg(w, 220, Draw.lamp(c, 118, .8, 44)) + "</div>";
  }
};
function shutter(x, y0, y1, w, dir) { const s = w * dir, k = 10; return '<g class="shut"><path class="sh-p" d="M' + x + " " + y0 + "L" + (x + s) + " " + (y0 + k) + "V" + (y1 - 8) + "L" + x + " " + y1 + 'Z"/><path d="M' + (x + s * .14) + " " + (y0 + 8) + "L" + (x + s * .86) + " " + (y0 + k + 6) + "V" + (y1 - 16) + "L" + (x + s * .14) + " " + (y1 - 9) + 'Z" fill="url(#ltS)"/><path class="sh-e" d="M' + (x + s) + " " + (y0 + k) + "V" + (y1 - 8) + '"/></g>'; }
function bush(x, y, s) { return '<g class="k-bush k-sway" style="--i:1" transform="translate(' + R1(x) + " " + R1(y) + ") scale(" + s + ')"><path d="M-34 4C-42-10-30-22-20-20C-18-34 2-38 8-26C20-34 36-22 30-10C40-6 38 4 32 4z"/><path class="hl" d="M-18-14C-14-24 0-26 4-18C-2-20-12-20-18-14z"/></g>'; }
function rays(x, y) { let o = '<g class="k-rays" style="transform-origin:' + x + "px " + y + 'px">'; for (let i = 0; i < 12; i++) o += '<path transform="rotate(' + i * 30 + " " + x + " " + y + ')" d="M' + (x - 5) + " " + (y - 70) + "L" + (x - 34) + " " + (y - 520) + "H" + (x + 34) + "L" + (x + 5) + " " + (y - 70) + 'Z"/>'; return o + "</g>"; }
/* the near part of the stream drawn as a shape, so it widens toward the viewer */
function ribbon(w, hz, y1, g) { const W = w > 900, p = (W ? [[.63, 40, 3], [.6, 62, 7], [.545, 92, 13], [.5, 126, 19], [.43, 160, 26], [.32, 194, 33], [.18, 226, 40], [.06, 262, 44], [.0, y1 - hz + 34, 46]] : [[.56, 40, 3], [.53, 66, 7], [.41, 100, 13], [.45, 132, 19], [.62, 162, 25], [.52, 196, 32], [.26, 230, 38], [.02, y1 - hz + 30, 34]]).map(q => [w * q[0], hz + q[1], q[2] + g]);
  const cr = (a) => { let d = ""; for (let i = 0; i < a.length - 1; i++) { const p0 = a[i - 1] || a[i], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2] || p2; d += "C" + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(R1).join(" "); } return d; };
  /* on a phone the banks step sideways; on a wide page the stream runs across, so they step along its own normal, flattened by the view */
  const off = (q, i, s) => { if (!W) return [q[0] + s * q[2], q[1] + s * q[2] * .1]; const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], n = Math.hypot(x, y); return [q[0] + s * q[2] * y / n * 1.3, q[1] - s * q[2] * x / n * .5]; };
  const L = p.map((q, i) => off(q, i, -1)), R = p.map((q, i) => off(q, i, 1)).reverse(); return "M" + R1(L[0][0]) + " " + R1(L[0][1]) + cr(L) + "L" + R1(R[0][0]) + " " + R1(R[0][1]) + cr(R) + "Z"; }
function bodyOf(line, y1) { const k = " 9 " + (y1 + 60), i = line.indexOf(k); return "M9 " + (y1 + 8) + "V" + line.slice(i + 3); }
function pond(w, y) { return '<ellipse class="wt-r2" cx="' + w * .5 + '" cy="' + (y + 62) + '" rx="' + Math.min(w * .42, 340) + '" ry="42"/><ellipse class="wt-s" cx="' + w * .5 + '" cy="' + (y + 61) + '" rx="' + (Math.min(w * .42, 340) - 7) + '" ry="37"/><g class="glints"><path d="M' + w * .4 + " " + (y + 52) + 'h40"/><path style="--i:2" d="M' + w * .52 + " " + (y + 70) + 'h56"/><path style="--i:4" d="M' + w * .34 + " " + (y + 78) + 'h34"/></g>'; }
/* every page closes with its own quiet piece of the scene, so the last line still stands inside the picture */
const closing = {
  hills(w, H) { return '<div class="k-ly end" style="top:auto;bottom:0">' + svg(w, 190, '<path class="en1" d="' + wave(w, x => 74 - 26 * Math.exp(-(((x - w * .2) / (w * .22)) ** 2)) + 5 * Math.sin(x / 40), 190) + '"/><g class="en-p">' + Draw.palm(w * .8, 120, 1.05, 1) + Draw.palm(w * .87, 126, .75, 2) + '</g><path class="en2" d="' + wave(w, x => 118 + 8 * Math.sin(x / w * 6 + 1), 190) + '"/>') + "</div>"; },
  rug(w, H) { const h = 210, m = w > 900 ? (w - 720) / 2 : 26, t = m + 22; let fr = ""; for (let x = m - 8; x <= w - m + 8; x += 7) fr += "M" + R1(x) + " " + (h - 26) + "v12";
    return '<div class="k-ly end" style="top:auto;bottom:0">' + svg(w, h, '<path class="rg-s" d="M' + (t - 6) + " 30H" + (w - t + 6) + "L" + (w - m + 16) + " " + (h - 22) + "H" + (m - 16) + 'Z"/><path class="rg-1" d="M' + t + " 24H" + (w - t) + "L" + (w - m + 10) + " " + (h - 26) + "H" + (m - 10) + 'Z"/><path class="rg-2" d="M' + (t + 12) + " 34H" + (w - t - 12) + "L" + (w - m - 8) + " " + (h - 38) + "H" + (m + 8) + 'Z"/><path class="rg-3" d="M' + (t + 26) + " 44H" + (w - t - 26) + "L" + (w - m - 28) + " " + (h - 50) + "H" + (m + 28) + 'Z"/><path class="rg-m" d="M' + (w / 2 - 74) + " " + (h - 54) + "C" + (w / 2 - 66) + " 96 " + (w / 2 - 34) + " 72 " + w / 2 + " 54C" + (w / 2 + 34) + " 72 " + (w / 2 + 66) + " 96 " + (w / 2 + 74) + " " + (h - 54) + '"/><path class="rg-f" d="' + fr + '"/>') + "</div>"; }
};



})();