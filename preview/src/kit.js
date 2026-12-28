/* Sakina scene kit. One drawing language, taken from the home scene (scene-alive.js): flat layered shapes, light by the
   hour, gold as the only accent, slow ambient motion. Every section composes its own scene from these parts.
   Rules: transform and opacity only; nothing runs off screen, in a hidden tab, or with reduced motion. */
"use strict";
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
  clouds(w, y, s = 1, at) { const c = "M0 11c-7 0-8-9-1-11 2-7 11-9 16-4 4-7 15-7 18 1 7-1 11 5 8 10 3 2 1 5-3 5-12 2-26 2-38-1z";
    return '<g class="k-clouds">' + (at || [[.04, 0, 1.1, 0], [.13, 58, .7, 1], [.84, 112, .8, 2]]).map(q => '<g class="k-cl c' + q[3] + '"><path transform="translate(' + R1(w * q[0]) + " " + R1(y + q[1] * s) + ") scale(" + R1(q[2] * s) + ')" d="' + c + '"/></g>').join("") + "</g>"; },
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
