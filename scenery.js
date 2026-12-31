/* Sakina scenery: the home scene's world, carried behind the rest of the page. Flat layered shapes, light by the hour, slow
   motion that rests off screen, in a hidden tab and with reduced motion. Nothing of a page's content, order or controls is
   changed here: a host is laid behind the page and its pieces are placed against the page's own blocks. Styles: scenery.css. */
(function () {
"use strict";
const root = document.documentElement, PG = document.currentScript.dataset.page;
if (root.dataset.scenery) return; root.dataset.scenery = PG;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, R1 = v => Math.round(v * 10) / 10;
const calm = () => document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
/* the city's own times and clock, as the app keeps them on the device; plain hours stand in until it has run once */
const kept = k => { try { return JSON.parse(localStorage.getItem("sakina:" + k) || "null"); } catch (e) { return null; } };
const hours = () => { const s = (kept("sceneTimes") || {}).t || {}, d = kept("dayWindow") || {}, F = s.Fajr || 300, M = s.Maghrib || d.b || 1080; return { F, R: d.a > F ? d.a : F + 80, D: s.Dhuhr || 735, A: s.Asr || 930, M, I: s.Isha || M + 80 }; };
const Clock = { now() { const d = new Date(), tz = kept("cityTz"); if (tz) try { const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", minute: "numeric", hourCycle: "h23" }).format(d).split(":"); return +p[0] * 60 + +p[1]; } catch (e) {} return d.getHours() * 60 + d.getMinutes(); } };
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
function skyAt(n) {
  const { F, R, D: DH, A, M, I } = hours(), keys = [[F - 15, "night"], [F + 20, "fajr"], [R, "rise"], [R + 75, "morn"], [DH, "noon"], [A, "asr"], [M - 25, "gold"], [M, "magh"], [M + (I - M) / 2, "dusk"], [I, "night"]];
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
    if (s.night && arc.n) arc = arc.n; /* a scene can give the moon a sky of its own */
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
  stars(w, h, n = 34, s = 3) { reseed(s); let o = '<g class="k-stars">'; for (let i = 0; i < n; i++) o += '<circle cx="' + R1(rnd() * w) + '" cy="' + R1(rnd() * h) + '" r="' + R1(.6 + rnd() * .9) + '" style="--i:' + (i % 7) + '"/>'; return o + '<path class="k-met" d="M' + R1(w * .74) + " " + R1(h * .1) + 'l44-15"/><path class="k-met two" d="M' + R1(w * .38) + " " + R1(h * .3) + 'l34-12"/></g>'; },
  orb(r = 17, id = "o") { return '<defs><radialGradient id="' + id + 'g"><stop offset="0" style="stop-color:var(--sun)" stop-opacity=".95"/><stop offset=".38" style="stop-color:var(--sun)" stop-opacity=".45"/><stop offset=".7" style="stop-color:var(--sun)" stop-opacity=".14"/><stop offset="1" style="stop-color:var(--sun)" stop-opacity="0"/></radialGradient></defs>' +
    '<g class="k-orb"><g class="k-sun"><circle r="' + r * 2.9 + '" fill="url(#' + id + 'g)"/><circle r="' + r + '" class="k-disc"/></g><g class="k-moon"><circle r="' + r * 2.4 + '" fill="url(#' + id + 'g)" opacity=".28"/><path transform="scale(' + r / 19 + ')" d="M-1-19a19 19 0 1 0 19 26 14.5 14.5 0 1 1-19-26z"/></g></g>'; },
  clouds(w, y, s = 1, at) { const c = "M0 11c-7 0-8-9-1-11 2-7 11-9 16-4 4-7 15-7 18 1 7-1 11 5 8 10 3 2 1 5-3 5-12 2-26 2-38-1z";
    return '<g class="k-clouds">' + (at || [[.04, 0, 1.1, 0], [.4, 58, .7, 1], [.84, 112, .8, 2]]).map(q => { /* each cloud crosses the whole sky, starting from its own place */ const a = -(w * q[0]) - 80 * s, b = w * (1 - q[0]) + 60 * s, t = R1((b - a) / (5.2 + 3.4 * q[2])); return '<g class="k-cl c' + q[3] + '" style="--a:' + R1(a) + "px;--b:" + R1(b) + "px;--t:" + t + "s;--o:" + R1(a / (b - a) * t) + 's"><path transform="translate(' + R1(w * q[0]) + " " + R1(y + q[1] * s) + ") scale(" + R1(q[2] * s) + ')" d="' + c + '"/></g>'; }).join("") + "</g>"; },
  birds(x, y, s = 1) { return '<g class="k-birds" style="--bx:' + x + "px;--by:" + y + 'px"><g transform="scale(' + s + ')">' + [[0, 0, 1], [16, -7, .8], [30, 2, .9], [44, -10, .7], [-14, 9, .75]].map((b, i) => '<path class="k-b" style="--i:' + i + '" transform="translate(' + b[0] + " " + b[1] + ") scale(" + b[2] + ')" d="M-7 0q3.5-4.4 7 0q3.5-4.4 7 0"/>').join("") + "</g></g>"; },
  /* the home scene's mosque, the same drawing at any size */
  mosque(mx, y0, s = 1, side = -1) { const mn = 34 * side; return '<g class="k-mosque" transform="translate(' + R1(mx) + " " + R1(y0) + ") scale(" + s + ')">' +
    '<path class="ms-w" d="M-27 6V-19H27V6Z"/><path class="ms-t" d="M-28-19h56v-2.4h-56z"/><path class="ms-d" d="M-25-21.4a5 5 0 0 1 10 0zM15-21.4a5 5 0 0 1 10 0z"/><path class="ms-w" d="M-14-21.4V-26H14V-21.4Z"/>' +
    '<path class="ms-d" d="M-15-26C-16-36-6-42 0-48C6-42 16-36 15-26Z"/><path class="ms-l" d="M-9-29C-9-35-5-39.500-1.600-43C-4-38-6-34-6-29Z"/><path class="ms-f" d="M-.6-48v-5h1.200v5zM0-58.600a2.600 2.600 0 1 0 2.400 3.600 2 2 0 1 1-2.400-3.600z"/><path class="ms-o" d="M-4 6V-3a4 4 0 0 1 8 0V6z"/>' +
    '<g transform="translate(' + mn + ' 0)"><path class="ms-w" d="M-3.400 6V-38H3.400V6Z"/><path class="ms-t" d="M-5.600-38h11.200v-2.600h-11.200z"/><path class="ms-w" d="M-2.400-40.600V-50H2.400V-40.600Z"/><path class="ms-d" d="M-3-50L0-58L3-50Z"/><path class="ms-f" d="M-.5-58v-3.600h1v3.600z"/></g>' +
    '<g class="ms-win">' + [[-18.5, -13], [-10.5, -13], [6.5, -13], [14.5, -13]].map((q, i) => '<rect x="' + q[0] + '" y="' + q[1] + '" width="4" height="8" rx="2" style="--i:' + i + '"/>').join("") + "</g></g>"; },
  houses(x, y, s = 1) { return '<g class="k-houses" transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="ms-w" d="M0 0h14v-11H0zM17 0h11v-8H17zM-14 0h10v-7h-10z"/><g class="ms-win"><rect x="5" y="-7.500" width="3.200" height="4" rx=".6"/><rect x="21" y="-5" width="3" height="3" rx=".5" style="--i:2"/></g></g>'; },
  palm(x, y, s = 1, i = 0) { const fr = [-155, -125, -95, -60, -30, 0]; return '<g class="k-palm" transform="translate(' + x + " " + y + ") scale(" + s + ')"><g class="k-bend" style="--i:' + i + '"><path class="pl-t" d="M-2.500 0C-1-18-3-36 1-54l3 .4C1.500-36 4-18 3 0z"/><g transform="translate(2.500 -54)"><g class="k-sway" style="--i:' + i + '">' + fr.map(a => '<path class="pl-f" transform="rotate(' + (a + 78) + ')" d="M0 0C8-10 22-13 34-4C24-6 12-3 0 0z"/>').join("") + "</g></g></g></g>"; },
  cypress(x, y, s = 1) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="k-cyp k-bend" style="--i:' + R1(x / 97 % 4) + '" d="M0 0C-9-4-9-30 0-62C9-30 9-4 0 0z"/></g>'; },
  arch(x0, x1, yt, ys, yb) { const cx = (x0 + x1) / 2, w = x1 - x0, h = ys - yt; return "M" + x0 + " " + yb + "V" + ys + "C" + x0 + " " + R1(ys - h * .56) + " " + R1(cx - w * .2) + " " + R1(yt + h * .2) + " " + cx + " " + yt + "C" + R1(cx + w * .2) + " " + R1(yt + h * .2) + " " + x1 + " " + R1(ys - h * .56) + " " + x1 + " " + ys + "V" + yb; },
  /* eight-pointed star lattice, the site's own ornament */
  lattice(id, s = 26, cls = "lt") { const c = s / 2, r = s * .36, p = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * .74 : r; p.push(R1(c + Math.cos(a) * q) + " " + R1(c + Math.sin(a) * q)); }
    return '<pattern id="' + id + '" width="' + s + '" height="' + s + '" patternUnits="userSpaceOnUse"><path class="' + cls + '" d="M' + p.join("L") + "ZM" + R1(c + r) + " " + c + "H" + s + "M" + R1(c - r) + " " + c + "H0M" + c + " " + R1(c + r) + "V" + s + "M" + c + " " + R1(c - r) + 'V0"/></pattern>'; },
  lamp(x, y, s = 1, len = 60) { return '<g class="k-lamp" style="transform-origin:' + x + "px " + (y - len) + 'px"><path class="lm-c" d="M' + x + " " + (y - len) + "V" + y + '"/><circle class="lm-glow" cx="' + x + '" cy="' + (y + 22 * s) + '" r="' + 62 * s + '"/><g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="lm-m" d="M-9 0H9L6 6H-6z"/><path class="lm-b" d="M-6 6C-6 12-17 15-17 25C-17 36-9 41 0 41S17 36 17 25C17 15 6 12 6 6z"/><path class="lm-m" d="M-13 17.500H13L15 21H-15z" opacity=".55"/><path class="lm-m" d="M-7 41H7L5 46H-5z"/><path class="lm-fl" d="M0 20c4 5 3.600 11 0 14c-3.600-3-4-9 0-14z"/></g></g>'; },
  plant(x, y, s = 1) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><g class="k-sway">' + [[-34, .9], [-14, 1.150], [6, 1.250], [26, 1.050], [46, .85]].map(q => '<path class="pt-l" transform="rotate(' + (q[0] - 6) + ") scale(" + q[1] + ')" d="M0-14C-7-24-6-38 0-46C6-38 7-24 0-14z"/>').join("") + '</g><path class="pt-p" d="M-13-16H13L10 0H-10z"/><path class="pt-r" d="M-14.500-19h29v4.500h-29z"/></g>'; },
  tuft(x, y, s = 1) { return '<path class="k-tuft" transform="translate(' + R1(x) + " " + R1(y) + ") scale(" + s + ')" d="M0 0q-1-6-5-10M2 0q0-8 2-13M4 0q2-6 7-9"/>'; },
  flower(x, y, c = 0) { return '<g class="k-fl f' + c + '" transform="translate(' + R1(x) + " " + R1(y) + ')"><g class="k-nod" style="--i:' + R1(x / 53 % 5) + '"><path class="k-tuft" d="M0 7V1"/><circle r="2"/><circle class="c" r=".8"/></g></g>'; }
};
const svg = (w, h, body, cls = "") => '<svg class="' + cls + '" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" aria-hidden="true" focusable="false">' + body + "</svg>";
/* ---------- a world: the scene behind one whole page ---------- */
const Worlds = [];
class World {
  constructor(host, make) { this.host = host; this.make = make; this.key = ""; this.px = 0; this.tx = 0; Worlds.push(this); }
  build(force) { const w = this.host.clientWidth, H = this.host.clientHeight; if (!w) return; const key = w + "x" + (this.fixed ? H : Math.round(H / 8)) + (this.extra ? this.extra() : ""); if (!force && key === this.key) return; this.key = key;
    this.host.innerHTML = this.make.call(this, w, H); this.layers = $$("[data-d]", this.host).map(e => [e, +e.dataset.d, +(e.dataset.x || 0)]); this.relight(); this.move(); this.after && this.after(w, H); }
  relight() { const k = this.sky = light(this.host, this.time ? this.time() : Clock.now(), this.arc), b = this.host.closest(".wroom"); if (b) { b.classList.toggle("is-night", k.night); b.classList.toggle("is-dark", k.dark); b.classList.toggle("is-up", k.up); } this.lit && this.lit(k); }
  move() { if (!this.layers) return; const y = calm() ? 0 : (this.fixed ? 0 : Math.min(scrollY, 1400)); for (const [e, d, x] of this.layers) e.style.transform = "translate3d(" + R1(this.px * (x || d * 40)) + "px," + R1(y * d) + "px,0)"; }
  on() { this.live = true; this.host.classList.remove("paused"); this.build(); this.relight(); this.move(); }
  off() { this.live = false; this.host.classList.add("paused"); }
}
/* the scene answers to the finger and, where the phone allows it without asking, to tilt */
{ let raf = 0, want = 0, cur = 0;
  const tick = () => { raf = 0; cur += (want - cur) * .09; Worlds.forEach(w => { if (w.live) { w.px = cur; w.move(); } }); if (Math.abs(want - cur) > .004) raf = requestAnimationFrame(tick); };
  const aim = v => { if (PG === "home" || calm()) return; want = clamp(v, -1, 1); if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener("pointermove", e => aim((e.clientX / innerWidth - .5) * 2), { passive: true });
  addEventListener("pointerup", e => { if (e.pointerType !== "mouse") aim(0); }, { passive: true }); addEventListener("pointercancel", () => aim(0), { passive: true });
  if ("DeviceOrientationEvent" in window && typeof DeviceOrientationEvent.requestPermission !== "function") addEventListener("deviceorientation", e => { if (e.gamma != null) aim(e.gamma / 28); }, { passive: true });
  let sraf = 0; addEventListener("scroll", () => { if (!sraf) sraf = requestAnimationFrame(() => { sraf = 0; Worlds.forEach(w => w.live && w.move()); /* far down the page the picture is out of sight: it rests */ if (here === "listen") rooms.listen.box.classList.toggle("rest", scrollY > 1100); }); }, { passive: true });
  document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("tab-off", document.hidden));
}
const skyLayer = (h, d = .45) => '<div class="k-sky" data-d="' + d + '" style="height:' + h + 'px"></div>';
const layer = (w, h, d, body, cls = "", x) => '<div class="k-ly ' + cls + '" data-d="' + d + '"' + (x != null ? ' data-x="' + x + '"' : "") + ">" + svg(w, h, body) + "</div>";
function bush(x, y, s) { return '<g class="k-bush" transform="translate(' + R1(x) + " " + R1(y) + ") scale(" + s + ')"><g class="k-bend" style="--i:' + R1(x / 71 % 4) + '"><path d="M-34 4C-42-10-30-22-20-20C-18-34 2-38 8-26C20-34 36-22 30-10C40-6 38 4 32 4z"/><path class="hl" d="M-18-14C-14-24 0-26 4-18C-2-20-12-20-18-14z"/></g></g>'; }
const wide = w => w >= 900;
/* every page closes with its own quiet piece of the scene, so the last line still stands inside the picture */
const closing = {
  hills(w, H) { return '<div class="k-ly end" style="top:auto;bottom:0">' + svg(w, 190, '<path class="en1" d="' + wave(w, x => 74 - 26 * Math.exp(-(((x - w * .2) / (w * .22)) ** 2)) + 5 * Math.sin(x / 40), 190) + '"/><g class="en-p">' + Draw.palm(w * .8, 120, 1.05, 1) + Draw.palm(w * .87, 126, .75, 2) + '</g><path class="en2" d="' + wave(w, x => 118 + 8 * Math.sin(x / w * 6 + 1), 190) + '"/>') + "</div>"; }
};
const css = () => getComputedStyle(root);
const host = document.createElement("div"); host.className = "wscene wpg"; host.setAttribute("aria-hidden", "true");
host.innerHTML = '<svg width="0" height="0" style="position:absolute"><defs><radialGradient id="lampG"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".75"/><stop offset=".45" stop-color="#ffd488" stop-opacity=".22"/><stop offset="1" stop-color="#ffd488" stop-opacity="0"/></radialGradient><linearGradient id="wrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="wr0"/><stop offset="1" class="wr1"/></linearGradient><linearGradient id="wsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--s1)"/><stop offset=".62" style="stop-color:var(--s2)"/><stop offset="1" style="stop-color:var(--s3)"/></linearGradient></defs></svg><div class="wtop"></div><div class="wmid"></div><div class="wend"></div>';
document.body.prepend(host); if (PG !== "home") root.classList.add("wp-" + PG);
const topEl = $(".wtop", host), mid = $(".wmid", host), endEl = $(".wend", host), hub = $("#hubScene"), W2 = () => innerWidth >= 900;
/* row 156: where the words of the prayer tab end and where its six times begin; the courtyard is drawn between the two */
const court = () => { const t = $("#pTimes"), b = $("#pAt"), y = e => e.getBoundingClientRect(); if (PG !== "home" || !t || !b) return null; const a = Math.round(y(t).top + scrollY), z = Math.round(y(b).bottom + scrollY); return a > 200 && z > 100 && a > z ? { t: a, b: z } : null; };
/* row 155: the window ends where the panel of the adhkar begins, so a small phone gets a smaller window */
const sill = () => { const e = $("#v-adhkar .adh-disclosure"), t = e ? Math.round(e.getBoundingClientRect().top + scrollY) - 47 : 0; return t > 200 && t < 400 ? t : 0; };
/* whole-page scenes for a section: each is one place in the same world */
const Scenes = {
  /* اقرأ واستمع: a terrace at the edge of the land, where the open mushaf stands on its rehal and gives its own light */
  listen(w, H) {
    /* on a phone the tab keeps the picture short, so what there is to do starts high (his note, Dec 30) */
    const S = PG === "home" && !wide(w), dn = PG === "home" || wide(w) ? 0 : 202, hh = S ? 356 : (wide(w) ? 560 : 488) + dn, hz = S ? 170 : (wide(w) ? 332 : 296) + dn, c = w / 2; 
    this.arc = S ? { x0: w * .97, x1: w * .74, y: hz - 4, h: 46 } : { x0: w * .86, x1: w * .14, y: hz - 6, h: hz - 6 - (wide(w) ? 156 : 150) };
    const far = wave(w, x => hz + 4 - 26 * Math.exp(-(((x - w * .8) / (w * .24)) ** 2)) - 16 * Math.exp(-(((x - w * .12) / (w * .2)) ** 2)) + 3 * Math.sin(x / 47), hh), mid = wave(w, x => hz + 34 - 12 * Math.sin(x / w * 4.2 + .7), hh);
    const py = hz + 74, st = [];
    for (let i = 0, n = Math.ceil(w / 44) + 1, bw = w / (n - 1); i < n; i++) st.push('<path class="tr-b" d="' + Draw.arch(R1(i * bw - 13), R1(i * bw + 13), py + 9, py + 22, py + 40) + '"/>');
    return skyLayer(hh + 60) + layer(w, hz + 40, .42, Draw.stars(w, hz - 40, wide(w) ? 60 : 32) + Draw.orb(18, "li") + Draw.clouds(w, 120, wide(w) ? 1.5 : 1, /* above or below the words, never behind them */ S ? [[.04, 52, .8, 0], [.42, 60, .55, 1], [.84, 50, .65, 2]] : [[.04, 88, 1.1, 0], [.42, 146, .7, 1], [.84, 112, .8, 2]]) + (S ? Draw.birds(w * .27, hz - 2, .7) : Draw.birds(w * .2, 210, .9)), "ly-sky", 8) +
      layer(w, hh, .3, '<path class="h1" d="' + far + '"/>' + Draw.mosque(w * .83, hz - 14, .62, -1) + Draw.houses(w * .9, hz - 8, .7), "", 14) +
      layer(w, hh, .18, '<path class="h2" d="' + mid + '"/>' + Draw.palm(w * .09, hz + 40, 1.25, 0) + Draw.palm(w * .165, hz + 46, .9, 2) + Draw.cypress(w * .93, hz + 44, .9) + Draw.cypress(w * .965, hz + 46, .7), "", 22) + mist(hz + 6) +
      '<div class="k-halo" style="left:' + c + "px;top:" + (hz - 40) + 'px"></div>' +
      layer(w, hh + 40, 0, '<defs>' + Draw.lattice("ltA", 30) + '</defs><rect class="tr-f" y="' + (py + 6) + '" width="' + w + '" height="60"/><rect class="tr-t" y="' + (py - 4) + '" width="' + w + '" height="12"/>' + st.join("") + '<rect class="tr-t" y="' + (py + 42) + '" width="' + w + '" height="6"/>', "", 0) +
      '<div class="tr-floor" style="top:' + (py + 46) + 'px"><svg class="tr-l" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="' + [14, 34, 62, 100, 152, 224].map(y => "M0 " + y + "H400").join("") + [-900, -620, -400, -230, -100, 0, 100, 200, 300, 400, 500, 630, 800, 1020, 1300].map(x => "M" + R1(200 + (x - 200) * .32) + " 0L" + x + " 300").join("") + '"/></svg></div>' + layer(w, hh, 0, '<ellipse class="wsh" cx="' + c + '" cy="' + (hh - 64) + '" rx="' + (wide(w) ? 150 : S ? 98 : 116) + '" ry="11"/>' + rehal(c, hh - 68, wide(w) ? 1.7 : S ? 1.12 : 1.34, .4), "", 30) + rising(c, hh - (S ? 128 : 150), wide(w) ? 260 : S ? 170 : 200, wide(w) ? 190 : S ? 110 : 150) + closing.hills(w, H);
  },
  /* الأذكار: a quiet room by a window. The view outside is the hour of the chosen adhkar */
  adhkar(w, H) {
    const W = wide(w), ww = W ? 640 : Math.min(w - 76, 420), x0 = (w - ww) / 2, x1 = x0 + ww, dn = PG === "home" ? (W ? 0 : 12) : 60 /* row 126: on phones the arch tip clears the header buttons */, S = !W, yt = (W ? 88 : 76) + dn, yb = !W && PG === "home" && sill() || (W ? 420 : S ? 268 : 352) + dn, ys = yt + (W ? 170 : S ? 96 : 128), hz = yb - (S ? 66 : 84), vh = yb - yt;
      this.arc = { x0: ww * .84, x1: ww * .16, y: hz - yt - 4, h: (hz - yt) * .2 };
    const a = Draw.arch(x0, x1, yt, ys, yb), o = 11, ab = Draw.arch(x0 - o, x1 + o, yt - o * 1.25, ys, yb), out = Draw.arch(x0 - 24, x1 + 24, yt - 29, ys, yb);
    const hy = hz - yt, far = wave(ww, x => hy + 6 - 18 * Math.exp(-(((x - ww * .3) / (ww * .3)) ** 2)) + 2 * Math.sin(x / 31), vh), near = wave(ww, x => hy + 36 + 5 * Math.sin(x / ww * 5 + 1), vh);
    const beads = []; for (let i = 0; i < 25; i++) { const t = i / 24, bx = x1 - 66 + Math.sin(t * Math.PI) * 26 * (t < .5 ? -1 : -1) + (t - .5) * 34, by = yb + 24 + Math.sin(t * Math.PI) * 92; beads.push([bx, by]); }
    return '<div class="rm-wall"></div>' + layer(w, yb + 420, 0, "<defs>" + Draw.lattice("ltW", 34) + Draw.lattice("ltS", 13, "lt lts") + '<radialGradient id="rvG" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="rmG"><stop offset="0" class="rm0"/><stop offset=".26" class="rm1"/><stop offset=".74" class="rm1"/><stop offset="1" class="rm0"/></linearGradient></defs>' +
        '<path class="wn-sh" d="' + out + 'Z" transform="translate(0 7)"/><path class="wn-o" d="' + out + 'Z"/><path class="wn-ab" d="' + ab + '"/><path class="wn-g" d="' + out + '"/><path class="wn-r" d="' + a + 'Z"/>', "", 0) +
      '<div class="win" style="left:' + x0 + "px;top:" + yt + "px;width:" + ww + "px;height:" + vh + "px;clip-path:path('" + Draw.arch(0, ww, 0, ys - yt, vh) + "Z')\">" +
        '<div class="k-sky" style="height:' + vh + 'px"></div>' + layer(ww, vh, .1, Draw.stars(ww, hy - 20, W ? 40 : 24, 5) + Draw.orb(17, "wi") + Draw.clouds(ww, 74, .9, [[.0, 120, .8, 0], [.82, 104, .7, 1], [.7, 142, .5, 2]]) + Draw.birds(ww * .16, S ? hy - 34 : 142, 1.05) + Draw.birds(ww * .1, S ? hy - 62 : 104, .8).replace("k-birds", "k-birds two"), "ly-sky", 10) +
        layer(ww, vh, .06, '<path class="h1" d="' + far + '"/>' + Draw.mosque(ww * .3, hy - 8, W ? 1 : .86, -1) + Draw.houses(ww * .46, hy + 2, .9), "", 16) +
        layer(ww, vh, .02, '<path class="h2" d="' + near + '"/>' + Draw.palm(ww * .88, hy + 44, 1.05, 1) + Draw.palm(ww * .8, hy + 48, .75, 3) + '<path class="h3" d="' + wave(ww, x => hy + 62 + 4 * Math.sin(x / 60), vh) + '"/>', "", 26) + '<div class="petals">' + [0, 1, 2, 3, 4, 5].map(i => '<i style="--i:' + i + '"></i>').join("") + "</div>" + curtain(ww, vh, 1) + curtain(ww, vh, -1) + '<div class="win-in"></div></div>' +
      layer(w, yb + 420, 0, shutter(x0 - 24, yt + 96, yb, W ? 74 : 24, -1) + shutter(x1 + 24, yt + 96, yb, W ? 74 : 24, 1) +
        '<path class="sl-s" d="M' + (x0 - 34) + " " + (yb + 40) + "h" + (ww + 68) + "l-10 14h-" + (ww + 48) + 'z"/><rect class="sl-t" x="' + (x0 - 38) + '" y="' + yb + '" width="' + (ww + 76) + '" height="13" rx="2"/><rect class="sl-f" x="' + (x0 - 32) + '" y="' + (yb + 13) + '" width="' + (ww + 64) + '" height="27"/><rect x="' + (x0 - 32) + '" y="' + (yb + 13) + '" width="' + (ww + 64) + '" height="27" fill="url(#ltS)"/>' +
        '<g class="rm-light"><path d="M' + (x0 + 26) + " " + (yb + 70) + "H" + (x1 - 26) + "L" + (x1 + 10) + " " + (yb + 330) + "H" + (x0 - 10) + 'Z"/></g>', "", 0) +
      '<div class="k-ly" data-d="0">' + svg(w, yb + 40, Draw.plant(x0 + (W ? 40 : 26), yb + 1, W ? 1 : .86)) + "</div>" + rising(w / 2, yb + 250, Math.min(ww, 420), 190) +
      '<div class="cordline"><i></i></div>';
  },
  /* الصلاة: the courtyard of a mosque at the hour it is in the city: the hall and its dome, two minarets, a fountain for wudu
     and the doves around it. The words and the times are the page's own; they stand on this sky and on this floor. */
  prayer(w, H) {
    const W = wide(w), c = w / 2, q = W ? null : court(), k = q ? clamp((q.t - q.b) / 238, .72, 1) : 1, hz = W ? 656 : q ? Math.round(q.t - 70 * k) : 506, dy = hz - 506,
      s = W ? 1.28 : Math.min(.96, w / 400, q ? Math.max(.4, (hz - q.b - 4) / 164) : 1), mx = W ? 226 : Math.min(Math.max(152 * s, 126), c - 34), hh = hz + 90;
    this.arc = { x0: w * .88, x1: w * .12, y: hz - 44, h: W ? 96 : q ? clamp((hz - q.b) * .4, 8, 66) : 66, n: W ? { x0: w * .84, x1: w * .72, y: 330, h: 130 } : { x0: w * .9, x1: w * .8, y: 286 + dy, h: 54 } };
    const far = wave(w, x => hz - 26 - 22 * Math.exp(-(((x - w * .16) / (w * .22)) ** 2)) - 14 * Math.exp(-(((x - w * .86) / (w * .2)) ** 2)) + 3 * Math.sin(x / 43), hh);
    const bay = W ? 40 : 27, rq = []; for (let x = c + 104 * s + bay / 2; x < w + bay; x += bay) for (const q of [x, w - x]) rq.push('<path class="pm-o" d="' + Draw.arch(R1(q - bay * .33), R1(q + bay * .33), hz - bay * 1.02, hz - bay * .62, hz) + 'Z"/>');
    const win = (x, y, a, b, i) => '<path class="pm-l" style="--i:' + i + '" d="' + Draw.arch(x - a, x + a, y - b, y - b * .52, y) + 'Z"/>';
    const hall = '<g transform="translate(' + c + " " + hz + ") scale(" + R1(s * 100) / 100 + ')"><path class="pm-w" d="M-104 0V-50H104V0z"/><path class="pm-t" d="M-107-50H107v-4H-107z"/><path class="pm-t" d="M' + Array.from({ length: 24 }, (_, i) => (i * 9 - 105) + "-54l3-5 3 5z").join("M") + '"/>' +
      [-68, 68].map(x => '<g transform="translate(' + x + ' -56)"><path class="pm-w" d="M-15 2V-5H15V2z"/><path class="pm-d" d="M-15-5C-17-16-7-23 0-29C7-23 17-16 15-5z"/><path class="pm-r" d="M-6-6C-7-15-3-22 0-28M6-6C7-15 3-22 0-28"/><path class="ms-f" d="M-.7-28v-7h1.400v7z"/></g>').join("") +
      '<path class="pm-w2" d="M-31 0V-70H31V0z"/><path class="pm-t" d="M-34-70h68v-4h-68z"/><path class="pm-w" d="M-28-74V-88H28V-74z"/>' + [-19, -9.5, 0, 9.5, 19].map((x, i) => '<rect class="pm-l" style="--i:' + i + '" x="' + (x - 2) + '" y="-85" width="4" height="8" rx="2"/>').join("") + '<path class="pm-t" d="M-31-88h62v-3h-62z"/>' +
      '<path class="pm-d" d="M-31-91C-37-116-16-131 0-146C16-131 37-116 31-91z"/><path class="pm-r" d="M-20-92C-24-114-10-130 0-144M-8-92C-10-114-4-130 0-144M8-92C10-114 4-130 0-144M20-92C24-114 10-130 0-144"/><path class="pm-h" d="M-24-95C-27-112-17-124-7-134C-14-120-18-110-17-95z"/><path class="ms-f" d="M-.9-145v-9h1.800v9zM0-162.500a4 4 0 1 0 3.700 5.600 3.100 3.100 0 1 1-3.700-5.600z"/>' +
      '<path class="pm-a" d="' + Draw.arch(-21, 21, -62, -34, 0) + '"/>' + win(0, 0, 17, 55, 0) + [-88, -66, -44, 44, 66, 88].map((x, i) => win(x, 0, 7.5, 34, i + 1)).join("") + "</g>";
    const tower = (x, i) => '<g transform="translate(' + R1(x) + " " + hz + ") scale(" + R1(s * 100) / 100 + ')"><path class="pm-w" d="M-10 0V-30H10V0zM-7.500-30H7.500V-104H-7.500z"/><path class="pm-sd" d="M1 0V-104H7.500V-30H10V0z"/><path class="pm-t" d="M-11-30h22v-3h-22zM-12-104h24v-4h-24zM-9.500-108h19v-5h-19z"/><path class="pm-w" d="M-5.500-113H5.500V-150H-5.500z"/><path class="pm-t" d="M-9-150h18v-3.500h-18zM-7-153.500h14v-4h-14z"/><path class="pm-w" d="M-4-157.500H4V-172H-4z"/><path class="pm-d" d="M-5-172C-6-179-2-183 0-189C2-183 6-179 5-172z"/><path class="ms-f" d="M-.6-188v-6h1.200v6zM0-200a2.900 2.900 0 1 0 2.700 4 2.200 2.200 0 1 1-2.700-4z"/>' + win(0, -48, 2.500, 14, i) + win(0, -78, 2.500, 14, i + 1) + win(0, -124, 2.200, 13, i + 2) + '<circle class="pm-g" cy="-164" r="17" style="--i:' + i + '"/><rect class="pm-l" x="-2" y="-169" width="4" height="8" rx="2" style="--i:' + i + '"/></g>';
    const fy = hz + (W ? 46 : 33 * k), fs = W ? 1.35 : k, jet = (d, i) => '<path class="ft-s" d="' + d + '"/><path class="ft-j" style="--i:' + i + '" d="' + d + '"/>';
    const foun = '<g transform="translate(' + c + " " + fy + ") scale(" + fs + ')"><ellipse class="wsh" cy="13" rx="76" ry="11"/><path class="pm-t" d="M-68 0C-68 14-40 19 0 19S68 14 68 0z"/><ellipse class="pm-w" rx="68" ry="11"/><ellipse class="ft-w" rx="60" ry="8.400"/>' + [0, 1, 2].map(i => '<ellipse class="ft-r" style="--i:' + i + '" cy=".6" rx="56" ry="7.600"/>').join("") + '<path class="pm-w" d="M-5 3C-3-6-3-12-5-20H5C3-12 3-6 5 3z"/><path class="pm-t" d="M-19-24C-17-17-8-15 0-15S17-17 19-24z"/><ellipse class="ft-w" cy="-24" rx="19" ry="2.800"/>' +
      jet("M0-25V-42", 0) + jet("M0-41C-5-46-12-38-13-25", 1) + jet("M0-41C5-46 12-38 13-25", 2) + jet("M-18-23C-24-22-29-14-31-1", 3) + jet("M18-23C24-22 29-14 31-1", 4) + "</g>";
    const dove = (x, y, k, i) => '<g transform="translate(' + R1(x) + " " + y + ") scale(" + k + ' 1)"><g class="pd" style="--i:' + i + '"><path d="M-9-3C-6-9 1-10 5-7L8-10C10-12 14-11 14-8L17-7L13-6C12-2 7 0 2 0C-3 0-6-1-15-1z"/><path class="pd-w" d="M-9-3C-4-7 2-8 5-5C1-2-4-1.500-12-1z"/></g><path class="pd-l" d="M2 0v4M5 0v4"/></g>';
    return skyLayer(hz + 30, 0) + layer(w, hz, .1, Draw.stars(w, hz - 200, W ? 60 : 30, 17) + Draw.orb(W ? 22 : 18, "pr") + Draw.clouds(w, W ? 190 : 96, W ? 1.4 : 1, [[.06, 226, .9, 0], [.5, 262, .6, 1], [.8, 206, .7, 2]].map(z => [z[0], z[1] + (W ? 0 : dy), z[2], z[3]])) + Draw.birds(w * .2, W ? 330 : 316 + dy, .85), "ly-sky", 8) +
      layer(w, hh, .06, '<path class="h1" d="' + far + '"/>' + Draw.palm(w * .16, hz - 8, W ? 1.7 : 1.05, 0) + Draw.palm(w * .235, hz - 4, W ? 1.3 : .8, 2) + Draw.palm(w * .8, hz - 6, W ? 1.5 : .95, 1), "", 12) +
      '<div class="tr-floor" style="top:' + (hz - 1) + 'px"><svg class="tr-l" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="' + [14, 34, 62, 100, 152, 224].map(y => "M0 " + y + "H400").join("") + [-900, -620, -400, -230, -100, 0, 100, 200, 300, 400, 500, 630, 800, 1020, 1300].map(x => "M" + R1(200 + (x - 200) * .32) + " 0L" + x + " 300").join("") + '"/></svg></div>' +
      layer(w, hh, 0, '<rect class="pm-q" y="' + (hz - bay * 1.32) + '" width="' + w + '" height="' + bay * 1.32 + '"/><rect class="pm-t" y="' + (hz - bay * 1.32 - 4) + '" width="' + w + '" height="4"/>' + rq.join("") + tower(c - mx, 1) + tower(c + mx, 3) + hall + '<path class="pm-door" d="M' + (c - 17 * s) + " " + hz + "H" + (c + 17 * s) + "L" + (c + 92 * s) + " " + (hz + 88) + "H" + (c - 92 * s) + 'z"/>', "", 0) +
      layer(w, hh, 0, foun + dove(c - (W ? 190 : 104), hz + (W ? 74 : 40 * k), 1, 0) + dove(c - (W ? 236 : 138), hz + (W ? 62 : 32 * k), 1, 2) + dove(c + (W ? 176 : 112), hz + (W ? 78 : 44 * k), -1, 1) + (W ? dove(c + 250, hz + 66, -1, 3) : ""), "", 0) + '<div class="pflock" style="left:' + R1(c + mx) + "px;top:" + R1(hz - 150 * s) + 'px"><svg width="70" height="40" viewBox="0 0 70 40" aria-hidden="true">' + [[14, 14], [30, 8], [44, 18], [26, 24], [56, 10]].map((q, i) => '<g transform="translate(' + q[0] + " " + q[1] + ')"><path class="k-b" style="--i:' + i + '" d="M-6 0q3-3.800 6 0q3-3.800 6 0"/></g>').join("") + "</svg></div>" + closing.hills(w, H);
  },
  /* الدعاء: a mihrab as tall as the page, lit by one lamp; the dua is read inside it */
  dua(w, H) {
    const W = wide(w), m = W ? Math.max(40, (w - 860) / 2) : 14, x0 = m + 16, x1 = w - x0, yt = 140, ys = W ? 364 : 304, c = w / 2, yb = H - 146;  this.arc = { x0: w * .8, x1: w * .2, y: 300, h: 180 };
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
    const W = wide(w), S = !W && PG === "home", hh = W ? 560 : S ? 424 : 520, hz = W ? 268 : S ? 150 : 250; this.arc = S ? { x0: w * .97, x1: w * .78, y: hz, h: 46 } : { x0: w * .47, x1: w * .09, y: hz - 6, h: 62 };
    const far = wave(w, x => hz + 2 - 20 * Math.sin(x / w * 3 + .4), hh), mid = wave(w, x => hz + 34 - 9 * Math.sin(x / w * 5 + 2), hh), near = wave(w, x => hz + 78 + 8 * Math.sin(x / w * 4 + .6), hh);
    const bends = $$(".bend", this.host.parentNode).map(b => b.offsetTop + b.offsetHeight / 2), side = i => i % 2 ? w - 9 : 9, sw = W ? 54 : 34;
    /* the stream comes from the far hill, widens to the foreground, then follows the page */
    const sx = w * .56, y1 = hh - 16; let line = "M" + R1(sx) + " " + (hz + 40) + "C" + R1(sx + 40) + " " + (hz + 70) + " " + R1(w * .3) + " " + (hz + 92) + " " + R1(w * .42) + " " + (hz + 128) + "S" + R1(w * .86) + " " + (hz + 170) + " " + R1(w * .5) + " " + (hz + 214) + "S9 " + (y1 - 30) + " 9 " + (y1 + 60), y = y1 + 60;
    bends.forEach((b, i) => { const f = side(i), t = side(i + 1), g = W ? 60 : 44; line += "V" + R1(Math.max(y, b - g - 22)) + "C" + f + " " + R1(b - 4) + " " + R1(lerp(f, t, .16)) + " " + R1(b) + " " + R1(w / 2) + " " + R1(b) + "S" + t + " " + R1(b + 4) + " " + t + " " + R1(b + g + 22); y = b + g + 22; });
    const end = H - 128, ls = side(bends.length); line += "V" + R1(Math.max(y, end - 70)) + "C" + ls + " " + (end - 20) + " " + R1(w * .5) + " " + (end - 30) + " " + R1(w * .5) + " " + (end + 40);
    const top = [], pts = [[hz + 40, 5], [hz + 92, 13], [hz + 128, 20], [hz + 170, 27], [hz + 214, 34], [y1, 40]];
    const bank = []; reseed(21); const legs = [y1 + 40].concat(bends); legs.forEach((ly, i) => { const s = side(i), dir = i % 2 ? -1 : 1, ey = i < bends.length ? bends[i] - 70 : end - 60; for (let yy = ly + 74; yy < ey; yy += 92 + rnd() * 60) { const q = rnd(), bx = s + dir * (sw / 2 + 5); bank.push(q < .38 ? Draw.tuft(bx, yy, .9) : q < .72 ? Draw.flower(bx + dir * 2, yy, Math.floor(rnd() * 3)) : '<ellipse class="st" cx="' + R1(bx) + '" cy="' + R1(yy) + '" rx="' + R1(5 + rnd() * 5) + '" ry="' + R1(3.500 + rnd() * 2) + '"/>'); } });
    const lily = bends.map((b, i) => '<g class="lily" style="--i:' + i + '" transform="translate(' + R1(w * (i % 2 ? .3 : .68)) + " " + R1(b + 1) + ')"><ellipse class="ll" rx="12" ry="4.600"/><path class="ll-f" d="M0-1c-6-1-7-6-6-8 3 0 5 2 6 5 1-3 3-5 6-5 1 2 0 7-6 8zM0-1c-2-3-2-8 0-11 2 3 2 8 0 11z"/></g>').join("");
    const reeds = (x, y, s) => '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><g class="k-sway" style="--i:2"><path class="rd" d="M0 0C-2-20-1-40 3-62M6 0C6-18 9-36 16-52M-6 0C-8-16-12-30-18-42"/><path class="rd-h" d="M2-62c2-6 4-9 3-14c-4 2-6 9-3 14zM15-52c3-5 6-7 6-12c-5 1-7 7-6 12z"/></g></g>';
    return skyLayer(hz + 120) + layer(w, hz + 30, .4, Draw.stars(w, hz - 50, W ? 60 : 30, 11) + Draw.orb(17, "ru") + Draw.clouds(w, 104, W ? 1.4 : .95, S ? [[.04, 52, .8, 0], [.42, 60, .55, 1], [.84, 50, .65, 2]] : [[.04, 74, 1.1, 0], [.42, 116, .7, 1], [.84, 92, .8, 2]]) + (S ? Draw.birds(w * .1, hz - 18, .7) : Draw.birds(w * .24, 170, .85)), "ly-sky", 8) +
      layer(w, hh, .26, '<path class="h1" d="' + far + '"/>' + [.05, .11, .16, .87, .93, .98].map((q, i) => Draw.cypress(w * q, hz + 18, .7 + (i % 3) * .16)).join(""), "", 14) +
      layer(w, hh, .13, '<path class="h2" d="' + mid + '"/>' + bush(w * .02, hz + 52, 1.2) + bush(w * .22, hz + 50, .8) + bush(w * .8, hz + 52, 1) + bush(w * .98, hz + 56, 1.35) + Draw.palm(w * .9, hz + 62, 1.15, 1), "", 20) +
      '<div class="gd-ground" style="top:' + (hz + 98) + 'px"></div>' +
      '<div class="k-ly" data-d="0">' + svg(w, H, '<path class="gd-near" d="' + near.replace(/L[\d.-]+ [\d.-]+L-20 [\d.-]+Z$/, "L" + (w + 20) + " " + (hz + 99) + "L-20 " + (hz + 99) + "Z") + '"/>' + streamTop(w, hz, y1) + '<path class="wt-r" stroke-width="' + (sw + 8) + '" d="' + bodyOf(line, y1) + '"/><path class="wt" stroke-width="' + sw + '" d="' + bodyOf(line, y1) + '"/><path class="wt-l" d="' + bodyOf(line, y1) + '"/><path class="wt-l two" d="' + bodyOf(line, y1) + '"/>' + lily + bank.join("") + pond(w, end)) + "</div>" +
      layer(w, hh + 30, -.05, reeds(w * .07, hh - 6, 1.1) + reeds(w * .12, hh + 4, .8) + Draw.tuft(w * .9, hh - 30, 1.5) + Draw.flower(w * .84, hh - 44, 0) + Draw.flower(w * .9, hh - 60, 1) + Draw.flower(w * .95, hh - 40, 2) + Draw.flower(w * .24, hh - 78, 1), "", 34) + mist(hz + 14) + '<div class="wfly" style="left:' + R1(w * .74) + "px;top:" + (hh - 96) + 'px"><b><i></i><i></i></b></div><div class="wfly two" style="left:' + R1(w * .2) + "px;top:" + (hh - 128) + 'px"><b><i></i><i></i></b></div><div class="ripples"></div>';
    function streamTop() { return '<path class="wt-r2" d="' + ribbon(w, hz, y1, 5) + '"/><path class="wt-s" d="' + ribbon(w, hz, y1, 0) + '"/><g class="glints">' + (W ? [[.565, 82, 20], [.505, 124, 30], [.42, 164, 44], [.3, 199, 52], [.16, 232, 60]] : [[.5, 70, 12], [.4, 104, 22], [.52, 140, 30], [.66, 168, 34], [.52, 200, 40], [.3, 232, 46]]).map((q, i) => '<path style="--i:' + i + '" d="M' + R1(w * q[0] - q[2] / 2) + " " + (hz + q[1]) + "h" + q[2] + '"/>').join("") + "</g>"; }
  }
};
/* a light curtain on each side of the window: the breeze fills it and lets it fall */
function curtain(ww, vh, d) { const a = Math.round(ww * (PG === "home" ? .19 : .11)), l = d > 0, f = x => l ? x : a - x, e = i => f(a * i); return '<div class="curt ' + (l ? "l" : "r") + '" style="width:' + a + "px;height:" + vh + 'px"><svg width="' + a + '" height="' + vh + '" viewBox="0 0 ' + a + " " + vh + '" aria-hidden="true"><path class="cu-a" d="M' + e(0) + " 0H" + e(.7) + "C" + e(.98) + " " + R1(vh * .3) + " " + e(.62) + " " + R1(vh * .56) + " " + e(.94) + " " + (vh - 5) + "Q" + e(.5) + " " + (vh + 5) + " " + e(0) + " " + (vh - 3) + 'z"/><path class="cu-f" d="' + [.2, .42, .62].map((q, i) => "M" + e(q * .8) + " 0C" + e(q + .14) + " " + R1(vh * .34) + " " + e(q - .1) + " " + R1(vh * .6) + " " + e(q + .12) + " " + vh).join("") + '"/></svg></div>'; }
function shutter(x, y0, y1, w, dir) { const s = w * dir, k = 10; return '<g class="shut ' + (dir < 0 ? "l" : "r") + '"><path class="sh-p" d="M' + x + " " + y0 + "L" + (x + s) + " " + (y0 + k) + "V" + (y1 - 8) + "L" + x + " " + y1 + 'Z"/><path d="M' + (x + s * .14) + " " + (y0 + 8) + "L" + (x + s * .86) + " " + (y0 + k + 6) + "V" + (y1 - 16) + "L" + (x + s * .14) + " " + (y1 - 9) + 'Z" fill="url(#ltS)"/><path class="sh-e" d="M' + (x + s) + " " + (y0 + k) + "V" + (y1 - 8) + '"/></g>'; }
function rays(x, y) { let o = '<g class="k-rays" style="transform-origin:' + x + "px " + y + 'px">'; for (let i = 0; i < 12; i++) o += '<path transform="rotate(' + i * 30 + " " + x + " " + y + ')" d="M' + (x - 5) + " " + (y - 70) + "L" + (x - 34) + " " + (y - 520) + "H" + (x + 34) + "L" + (x + 5) + " " + (y - 70) + 'Z"/>'; return o + "</g>"; }
/* the near part of the stream drawn as a shape, so it widens toward the viewer */
function ribbon(w, hz, y1, g) { const W = w > 900, p = (W ? [[.63, 40, 3], [.6, 62, 7], [.545, 92, 13], [.5, 126, 19], [.43, 160, 26], [.32, 194, 33], [.18, 226, 40], [.06, 262, 44], [.0, y1 - hz + 34, 46]] : [[.56, 40, 3], [.53, 66, 7], [.41, 100, 13], [.45, 132, 19], [.62, 162, 25], [.52, 196, 32], [.26, 230, 38], [.02, y1 - hz + 30, 34]]).map(q => [w * q[0], hz + q[1], q[2] + g]);
  const cr = (a) => { let d = ""; for (let i = 0; i < a.length - 1; i++) { const p0 = a[i - 1] || a[i], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2] || p2; d += "C" + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(R1).join(" "); } return d; };
  /* on a phone the banks step sideways; on a wide page the stream runs across, so they step along its own normal, flattened by the view */
  const off = (q, i, s) => { if (!W) return [q[0] + s * q[2], q[1] + s * q[2] * .1]; const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], n = Math.hypot(x, y); return [q[0] + s * q[2] * y / n * 1.3, q[1] - s * q[2] * x / n * .5]; };
  const L = p.map((q, i) => off(q, i, -1)), R = p.map((q, i) => off(q, i, 1)).reverse(); return "M" + R1(L[0][0]) + " " + R1(L[0][1]) + cr(L) + "L" + R1(R[0][0]) + " " + R1(R[0][1]) + cr(R) + "Z"; }
function bodyOf(line, y1) { const k = " 9 " + (y1 + 60), i = line.indexOf(k); return "M9 " + (y1 + 8) + "V" + line.slice(i + 3); }
function pond(w, y) { return '<ellipse class="wt-r2" cx="' + w * .5 + '" cy="' + (y + 62) + '" rx="' + Math.min(w * .42, 340) + '" ry="42"/><ellipse class="wt-s" cx="' + w * .5 + '" cy="' + (y + 61) + '" rx="' + (Math.min(w * .42, 340) - 7) + '" ry="37"/><g class="glints"><path d="M' + w * .4 + " " + (y + 52) + 'h40"/><path style="--i:2" d="M' + w * .52 + " " + (y + 70) + 'h56"/><path style="--i:4" d="M' + w * .34 + " " + (y + 78) + 'h34"/></g>'; }
/* small drawings used only here */
const post = (x, y, s = 1, i = 0, on = 1) => '<g class="wpost' + (on ? " on" : "") + '" style="--i:' + i + '" transform="translate(' + R1(x) + " " + R1(y) + ") scale(" + s + ')"><circle class="wg" cy="-46" r="26"/><path class="wk" d="M-1.500 0V-38h3V0zM-5-38h10l-1.500-3h-7z"/><path class="wl" d="M-4.500-41h9l1.500-9h-12z"/><path class="wk" d="M-7-50h14l-7-7z"/></g>';
const fan = (x, y, s = 1, i = 0, len = 20) => '<g class="wfan" style="--i:' + i + ";transform-origin:" + R1(x) + "px " + R1(y) + 'px"><path class="wc" d="M' + R1(x) + " " + R1(y) + "v" + len + '"/><g transform="translate(' + R1(x) + " " + R1(y + len) + ") scale(" + s + ')"><circle class="wg" cy="22" r="40"/><path class="wk" d="M-9 8C-8 0-3-2 0-8C3-2 8 0 9 8zM-10 8h20v3h-20zM-8 36h16l3 5h-22z"/><path class="wl" d="M-9 11h18l3 12-4 13H-8l-4-13z"/><path class="wk2" d="M0 11v25M-9 11l5 25M9 11l-5 25M-12 23h24"/></g></g>';
const fire = (n, w, h) => { let o = '<span class="wfire" style="width:' + w + "px;height:" + h + 'px">'; for (let i = 0; i < n; i++) o += '<i style="left:' + R1(rnd() * 96) + "%;top:" + R1(rnd() * 92) + "%;--i:" + i + '"></i>'; return o + "</span>"; };
const V = { /* the little places beside a heading, on its free side */
  palms: (w, b) => Draw.palm(w * .1, b(w * .1) + 4, 1.45, 0) + Draw.palm(w * .2, b(w * .2) + 4, 1, 2) + Draw.tuft(w * .145, b(w * .145) + 3, 1.1) + Draw.tuft(w * .26, b(w * .26) + 3, .9) + Draw.flower(w * .3, b(w * .3) - 3, 1),
  town: (w, b) => Draw.mosque(w * .2, b(w * .2) - 1, .74, 1) + Draw.houses(w * .06, b(w * .06) + 2, 1) + Draw.cypress(w * .335, b(w * .335) + 3, .74) + Draw.cypress(w * .375, b(w * .375) + 3, .54),
  grove: (w, b) => Draw.cypress(w * .06, b(w * .06) + 4, 1.05) + Draw.cypress(w * .11, b(w * .11) + 4, .8) + bush(w * .2, b(w * .2), .9) + Draw.flower(w * .29, b(w * .29) - 3, 0) + Draw.flower(w * .32, b(w * .32) - 3, 2) + Draw.tuft(w * .345, b(w * .345) + 2, 1),
  lamps: (w, b) => post(w * .07, b(w * .07) + 2, 1.1, 0) + post(w * .16, b(w * .16) + 2, .86, 1) + (w > 560 ? post(w * .23, b(w * .23) + 2, .68, 2) : "") /* on a phone the title needs that room */ + Draw.tuft(w * .11, b(w * .11) + 3, 1),
  none: () => ""
};
const Tops = {
  /* home: the hero's own land comes down behind the page and opens into a meadow; the sky above it is not touched */
  home(w, H) { const a = x => 74 + 9 * Math.sin(x / w * 5 + .6) + 4 * Math.sin(x / 38), b = x => 158 + 12 * Math.sin(x / w * 4 + 2.4), c = x => 236 + 10 * Math.sin(x / w * 4.600 + .4); reseed(5); let t = ""; for (let i = 0; i < w / 58; i++) { const x = rnd() * w; t += Draw.tuft(x, a(x) + 2, .8 + rnd() * .5); } for (let i = 0; i < w / 90; i++) { const x = rnd() * w; t += Draw.flower(x, b(x) - 4, i % 3) + Draw.tuft(x + 14, b(x + 14) + 2, .8); }
    return '<div class="k-ly">' + svg(w, H, (W2() ? '<path class="wm0" d="' + wave(w, x => 26 + 12 * Math.sin(x / w * 7 + 1) + 5 * Math.sin(x / 90), H - 70) + '"/>' : '<rect class="wm0" width="' + w + '" height="' + (H - 70) + '"/>') + '<path class="wm1" d="' + wave(w, a, H) + '"/><path class="wm2" d="' + wave(w, b, H) + '"/><path class="wm3" d="' + wave(w, c, H) + '"/>' + t) + "</div>"; },
  /* the arcade of a mosque: the wall carries the title, the arches open on the courtyard and its hour */
  reciters(w, H) { const n = W2() ? 5 : 3, bw = Math.min(w, 1180) / n, x0 = (w - bw * n) / 2, k = W2() ? 1 : .7, yt = H - 34 - 212 * k, ys = H - 34 - 116 * k, yb = H - 34, hz = H - 34 - 58 * k, g = W2() ? 22 : 13; this.arc = { x0: w * .8, x1: w * .2, y: hz - 8, h: 92 * k }; let cl = "", fr = "", co = "", la = "";
    for (let i = 0; i < n; i++) { const a = x0 + i * bw + g, b = a + bw - 2 * g; cl += Draw.arch(a, b, yt, ys, yb) + "Z"; fr += '<path class="mh-ab" d="' + Draw.arch(a - 5, b + 5, yt - 8, ys, ys + 4) + '"/><path class="mh-gl" d="' + Draw.arch(a, b, yt, ys, yb) + '"/>'; la += Draw.lamp((a + b) / 2, yt + 34 * k, W2() ? .8 : .46, 34 * k); }
    for (let i = 0; i <= n; i++) { const x = x0 + i * bw; co += '<rect class="cl-s" x="' + (x - 7) + '" y="' + (ys + 12) + '" width="14" height="' + (yb - ys - 22) + '"/><rect class="cl-h" x="' + (x - 3) + '" y="' + (ys + 14) + '" width="3" height="' + (yb - ys - 28) + '"/><path class="cl-c" d="M' + (x - 13) + " " + (ys - 4) + "h26l-4 16h-18zM" + (x - 11) + " " + (yb - 12) + 'h22l3 14h-28z"/>'; }
    return '<div class="wwall"></div>' + layer(w, H, 0, "<defs>" + Draw.lattice("ltR", 40) + '</defs><rect class="mh-pat" width="' + w + '" height="' + H + '" fill="url(#ltR)"/>', "", 0) + '<div class="k-ly" style="clip-path:path(\'' + cl + "')\">" + svg(w, H, '<rect width="' + w + '" height="' + H + '" fill="url(#wsky)"/>') + layer(w, H, 0, Draw.stars(w, hz - 20, 40, 8) + Draw.orb(15, "rc") + Draw.clouds(w, yt + 40, .8) + Draw.birds(w * .3, hz - 60, .8), "", 10) + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 8 - 10 * Math.sin(x / w * 3), H) + '"/>' + Draw.mosque(w / 2, hz + 8, W2() ? 1.3 : 1, 1) + Draw.palm(w * .16, hz + 30, 1, 0) + Draw.palm(w * .86, hz + 30, 1.1, 2) + '<rect class="tr-f" y="' + (hz + 26) + '" width="' + w + '" height="80"/>', "", 18) + "</div>" +
      layer(w, H, 0, fr + co + la + '<rect class="tr-t" y="' + yb + '" width="' + w + '" height="8"/>', "", 0) + floor(yb + 8); },
  /* a street in Ramadan: lanterns over the way to the mosque, and the crescent among them */
  ramadan(w, H) { const hz = H - (W2() ? 104 : 92), c = w / 2, M = W2() ? 1.5 : .8, y0 = H - (W2() ? 226 : 176); this.arc = { x0: w * .8, x1: w * .2, y: hz, h: 34 }; const L = [.12, .3, .7, .88], hang = (q, d) => y0 + Math.sin(q * Math.PI) * d * .7, wall = (x, ww, h, i) => '<path class="ms-w" d="M' + x + " " + (hz + 40) + "v-" + h + "h" + ww + "v" + h + 'z"/><path class="ms-t" d="M' + (x - 3) + " " + (hz + 40 - h) + "h" + (ww + 6) + 'v-5h-' + (ww + 6) + 'z"/><g class="ms-win"><rect x="' + (x + ww * .3) + '" y="' + (hz + 58 - h) + '" width="10" height="17" rx="5" style="--i:' + i + '"/><rect x="' + (x + ww * .62) + '" y="' + (hz + 58 - h) + '" width="10" height="17" rx="5" style="--i:' + (i + 2) + '"/></g>';
    return skyLayer(H, 0) + shade + layer(w, H, 0, sparse(w, 0) + Draw.clouds(w, hz - 96, 1), "", 8) + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 6 - 8 * Math.sin(x / w * 4), H) + '"/>' + Draw.mosque(c, hz + 10, .98 * M, 1), "lit", 12) +
      layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 38 + 3 * Math.sin(x / 50), H) + '"/>' + wall(-10, w * .2, 74, 0) + wall(w * .19, w * .13, 48, 1) + wall(w * .68, w * .14, 54, 2) + wall(w * .81, w * .2 + 10, 84, 3) + '<path class="wway" d="M' + (c - 14) + " " + (hz + 40) + "h28L" + (c + 90 * M) + " " + H + "H" + (c - 90 * M) + 'z"/>', "lit", 20) +
      layer(w, H, 0, '<path class="wrope" d="M-10 ' + y0 + "Q" + c + " " + (y0 + 52) + " " + (w + 10) + " " + y0 + '"/>' + L.map((q, i) => fan(w * q, hang(q, 36), (i % 3 ? .72 : .9), i, 8 + i % 2 * 8)).join("") + '<g transform="translate(' + c + " " + (y0 + 56) + ')"><path class="wcres" d="M-1-19a19 19 0 1 0 19 26 14.500 14.500 0 1 1-19-26z"/></g><path class="wc" d="M' + c + " " + (y0 + 26) + 'v12"/>', "", 30) + edge(w, H); },
  /* the khatma: an open mushaf on its stand; its ribbon grows, and a lamp is lit on the road, for each day done */
  khatma(w, H) { const hz = H - (W2() ? 170 : 150), c = w / 2, d = done(); this.arc = { x0: w * .86, x1: w * .14, y: hz, h: W2() ? 92 : 34 }; const P = W2() ? [[.62, 12], [.67, 24], [.71, 38], [.745, 54], [.77, 72], [.785, 92], [.79, 114]] : [[.66, 8], [.735, 18], [.79, 32], [.83, 48], [.86, 66], [.885, 88], [.9, 112]], s = W2() ? 1.25 : .9;
    return skyLayer(H, 0) + shade + layer(w, H, 0, sparse(w, hz) + Draw.orb(16, "kh") + Draw.clouds(w, hz - 66, 1) + Draw.birds(w * .14, hz - 74, .85), "", 8) + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 4 - 20 * Math.exp(-(((x - w * .6) / (w * .3)) ** 2)), H) + '"/>' + Draw.mosque(w * .6, hz - 14, .6, -1), "", 12) +
      layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 24 + 6 * Math.sin(x / w * 4 + 1), H) + '"/><path class="wroad" d="M' + w * P[0][0] + " " + (hz + 4) + P.map(p => "L" + R1(w * p[0]) + " " + (hz + p[1] + 6)).join("") + '"/>' + P.map((p, i) => post(w * p[0] + (W2() ? 14 : 8), hz + p[1] + 10, .42 + i * .1, i, i < d)).join("") + Draw.palm(w * .08, hz + 60, 1.2, 1) + Draw.palm(w * .17, hz + 66, .85, 3), "", 20) +
      layer(w, H, 0, '<path class="h3" d="' + wave(w, x => H - 62 - 16 * Math.exp(-(((x - c) / (w * .3)) ** 2)), H) + '"/><ellipse class="wsh" cx="' + (c - w * .02) + '" cy="' + (H - 70) + '" rx="' + 92 * s + '" ry="9"/>' + rehal(c - w * .02, H - 74, s, d / 7) + Draw.tuft(w * .2, H - 62, 1.3) + Draw.tuft(w * .74, H - 60, 1.1) + Draw.flower(w * .27, H - 70, 1), "", 30) + rising(c - w * .02, H - 130, 190, 130) + edge(w, H); },
  /* the kuttab: a courtyard, a palm's shade, and the wooden tablet one memorises from */
  quiz(w, H) { const hz = H - (W2() ? 150 : 138), c = w / 2, s = W2() ? 1.2 : .9; this.arc = { x0: w * .5, x1: w * .1, y: hz, h: W2() ? 96 : 40 };
    const ar = [0, 1, 2].map(i => { const a = w - (W2() ? 420 : 178) + i * (W2() ? 136 : 60), b = a + (W2() ? 110 : 46); return Draw.arch(a, b, hz - 34, hz + 4, hz + 56) + "Z"; }).join("");
    return skyLayer(H, 0) + shade + layer(w, H, 0, sparse(w, hz) + Draw.orb(16, "qz") + Draw.clouds(w, hz - 60, .9), "", 8) + layer(w, H, 0, '<path class="h1" d="' + wave(w, x => hz + 14 - 10 * Math.sin(x / w * 3 + 1), H) + '"/>' + Draw.houses(w * .3, hz + 10, 1) + Draw.cypress(w * .22, hz + 22, .7), "", 12) +
      layer(w, H, 0, '<path class="h2" d="' + wave(w, x => hz + 52, H) + '"/><path class="ms-w" d="M' + (w - (W2() ? 440 : 188)) + " " + (hz + 56) + "v-104H" + (w + 20) + 'v104z"/><path class="ms-t" d="M' + (w - (W2() ? 446 : 193)) + " " + (hz - 48) + "H" + (w + 20) + "v-6H" + (w - (W2() ? 446 : 193)) + 'z"/><path class="warch" d="' + ar + '"/>' + Draw.lamp(w - (W2() ? 230 : 95), hz - 24, .42, 14), "lit", 18) +
      layer(w, H, 0, '<path class="h3" d="' + wave(w, x => H - 66 + 3 * Math.sin(x / 60), H) + '"/>' + Draw.palm(w * .1, H - 62, W2() ? 2.4 : 1.6, 0) + '<ellipse class="wsh" cx="' + w * .4 + '" cy="' + (H - 58) + '" rx="' + 62 * s + '" ry="7"/>' + lawh(w * .4, H - 58, s) + Draw.tuft(w * .2, H - 60, 1.2) + Draw.flower(w * .62, H - 66, 0) + Draw.flower(w * .66, H - 62, 1), "", 28) + edge(w, H); }
};
/* no star stands behind a word, where it could be read as a dot */
const sparse = (w, hz) => Draw.stars(w, 84, W2() ? 34 : 13, 12) + (hz ? '<g transform="translate(0 ' + (hz - 72) + ')">' + Draw.stars(w, 62, W2() ? 26 : 10, 15) + "</g>" : "");
const shade = '<div class="wshade"></div>';
const floor = y => '<div class="tr-floor" style="top:' + y + 'px"><svg class="tr-l" viewBox="0 0 400 300" preserveAspectRatio="none"><path d="' + [14, 34, 62, 100, 152, 224].map(q => "M0 " + q + "H400").join("") + [-900, -620, -400, -230, -100, 0, 100, 200, 300, 400, 500, 630, 800, 1020, 1300].map(x => "M" + R1(200 + (x - 200) * .32) + " 0L" + x + " 300").join("") + '"/></svg></div>';
const edge = (w, H) => layer(w, H, 0, '<path class="wm3" d="' + wave(w, x => H - 26 + 5 * Math.sin(x / w * 7), H) + '"/>', "", 0);
/* one leaf of the open mushaf, hinged on its spine; the lines on it are only strokes, as on the pages under it */
const leaf = k => '<g class="wleaf ' + k + '"><path class="wp" d="M0-44C16-64 46-74 70-70l3 8C46-66 18-58 0-42z"/><path class="wln" d="M60-66c-20-1-36 4-50 13M58-62c-18-1-34 4-46 11"/></g>';
const rising = (x, y, w, h) => '<div class="motes" style="left:' + R1(x - w / 2) + "px;top:" + R1(y - h) + "px;width:" + w + "px;height:" + h + 'px">' + "<i></i>".repeat(9) + "</div>";
const mist = (y, k = "") => '<div class="k-mist ' + k + '" style="top:' + R1(y) + 'px"><i></i><i></i></div>';
function rehal(x, y, s, f) { const L = 10 + 34 * f; return '<g transform="translate(' + R1(x) + " " + y + ") scale(" + s + ')"><circle class="wg wbg" cy="-62" r="96"/><path class="wd2" d="M-58 0l72-54 8 8L-44 4zM58 0l-72-54-8 8L44 4z"/><path class="wd" d="M-52 2l66-52 5 5-60 50zM52 2l-66-52-5 5 60 50z"/><path class="wbk" d="M-74-58L0-40 74-58l2 7L0-32-76-51z"/><path class="wp" d="M0-42C-18-58-46-66-73-62l1 6c26-3 54 4 72 18zM0-42C18-58 46-66 73-62l-1 6C46-59 18-52 0-38z"/><path class="wp" d="M0-44C-16-64-46-74-70-70l-3 8c27-4 55 4 73 20zM0-44C16-64 46-74 70-70l3 8C46-66 18-58 0-42z"/>' + leaf("turn") + leaf("lift") + '<path class="wln" d="M-60-66c20-1 36 4 50 13M-58-62c18-1 34 4 46 11M60-66c-20-1-36 4-50 13M58-62c-18-1-34 4-46 11"/><g class="wrib"><path d="M-3-42h6v' + R1(L + 10) + "l-3-4-3 4z" + '"/></g></g>'; }
function lawh(x, y, s) { return '<g transform="translate(' + R1(x) + " " + y + ") scale(" + s + ')"><path class="wd2" d="M-34 2l18-60 6 2-16 58zM34 2L16-58l-6 2L26 2z"/><path class="wd" d="M-30-8V-78C-30-88-22-92-10-92C-8-100 8-100 10-92C22-92 30-88 30-78V-8z"/><path class="wp" d="M-24-14V-76C-24-83-18-86 0-86S24-83 24-76V-14z"/>'  + [34, 34, 34, 34, 34, 20].map((n, i) => '<path class="wln ink" style="--i:' + i + '" d="M17 ' + (i * 10 - 74) + "h-" + n + '"/>').join("") + '<path class="wd2" d="M-40-8h80v5h-80z"/><path class="wd2" d="M44 2h16l-2-13h-12z"/><path class="wd" d="M51-11l9-30 2 1-8 30z"/></g>'; }
function done() { try { const w = JSON.parse(localStorage.getItem("sakina:wird") || "null"); return w && w.done ? Math.min(7, Object.values(w.done).filter(Boolean).length) : 0; } catch (e) { return 0; } }
const T = new World(topEl, function (w, H) { return (Tops[PG] || (() => "")).call(this, w, H); });
T.fixed = PG !== "home"; T.extra = () => PG === "khatma" ? "d" + done() : "";
/* where the page's blocks are now */
const at = e => { const r = e.getBoundingClientRect(); return { t: r.top + scrollY, b: r.bottom + scrollY, h: r.height }; }, seen = e => e && !e.hidden && e.offsetParent;
const cap = e => e.closest(".sh") || e;
let mk = "";
function anchors() { const a = []; const add = (s, v) => { const e = $(s); if (seen(e)) a.push([at(cap(e)).b, v]); };
  if (PG === "home") { add("#stationsHeading", "palms"); add(".why-sakina .sh", "town"); add("#v-radio .why-grid~.sh", "grove"); $$("main .sh").filter(e => seen(e) && !e.closest("#v-radio .hub") && !/stationsHeading|whyTitle/.test(e.innerHTML + e.id)).slice(-1).forEach(e => { const h = $("h2", e) || e; if (!e.closest(".why-sakina")) a.push([at(h).b + 8, "grove"]); }); }
  if (PG === "reciters") $$(".seo-content>h2,.seo-content>section>h2").slice(1).filter(seen).forEach((e, i) => a.push([at(e).b, "lamps"]));
  return a; }
/* on the home page the scenery belongs to the radio tab; the other tabs stay as they are */
const tab = $("#v-radio"), away = () => PG === "home" && (!tab || tab.hidden);
if (PG === "home") $$("main>.view").forEach(v => new MutationObserver(() => { mk = ""; again(); }).observe(v, { attributes: true, attributeFilter: ["hidden"] }));
function place() {
  if (room() && PG !== "home") { host.hidden = true; return; }
  if (PG === "home") { const off = away(); root.classList.toggle("wp-home", !off); if (host.hidden !== off) host.hidden = off; if (cab) cab.hidden = off; if (off) { T.off(); return; } }
  const w = root.clientWidth, H = Math.max(document.body.scrollHeight, innerHeight); host.style.height = document.body.offsetHeight + "px";
  let y0 = 0, hh = 340; if (PG === "home") { if (seen(hub)) { y0 = at(hub).b - (W2() ? 96 : 29); } else hh = 0; } else { const sh = $(".seo-head"); hh = at(sh).b + 34; }
  topEl.style.top = R1(y0) + "px"; topEl.style.height = R1(hh) + "px"; T.host.hidden = !hh; if (hh) T.live && T.build();
  const A = anchors(), key = w + A.map(a => a[1]).join(); if (key !== mk) { mk = key; reseed(9); mid.innerHTML = A.map((a, i) => { const b = x => 92 + 7 * Math.sin(x / w * 5 + i * 1.7) + 3 * Math.sin(x / 41); return '<div class="wr k-ly">' + svg(w, 330, (V[a[1]] ? "" : "") + (W2() && (w - 960) / 2 < 130 && a[1] !== "palms" ? "" : V[a[1]](W2() ? Math.max(340, (w - 960) / 2 / .4) : w, b)) + '<path fill="url(#wrg)" d="' + wave(w, b, 292) + '"/>') + (a[1] === "none" ? "" : fire(6, W2() ? 200 : w * .36, 110)) + "</div>"; }).join("");
    endEl.innerHTML = closing.hills(w, 0) + '<span class="wendl">' + svg(w, 190, post(w * .1, 122, 1.1, 0) + post(w * .16, 124, .8, 1)) + "</span>"; $$(".wr", mid).forEach(e => eye.observe(e)); }
  $$(".wr", mid).forEach((e, i) => e.style.transform = "translateY(" + R1(A[i][0] - 92) + "px)");
  radio(); frame();
}
/* the heritage radio the home page's own dial and buttons sit in */
let cab;
function radio() { const v = $("#v-radio"), a = $("#onAir"), t = $("#tuner"), p = $(".tuner-panel"); if (!seen(v) || !a || !t || !p) return;
  if (!cab) { cab = document.createElement("div"); cab.className = "wradio wscene"; cab.setAttribute("aria-hidden", "true"); cab.innerHTML = '<span class="want"><i></i><i></i><i></i></span><span class="wft"></span><span class="wbody"></span>'; v.append(cab); const ro = new ResizeObserver(() => { again(); clearTimeout(cab.t); cab.t = setTimeout(again, 420); }); [a, t, p, $("#hero")].forEach(e => e && ro.observe(e)); /* in the same frame as the change itself, so the wood never lags behind its parts */ const mo = new MutationObserver(() => radio()); $("#hero") && mo.observe($("#hero"), { attributes: true, attributeFilter: ["class"] }); mo.observe(a, { attributes: true, childList: true, subtree: true, characterData: true });  const st = () => cab.classList.toggle("live", a.dataset.state === "live"); new MutationObserver(st).observe(a, { attributes: true, attributeFilter: ["data-state"] }); st(); }
  const o = at(v).t, y0 = at(a).t - o - 20, y1 = at(p).b - o + 18; cab.style.top = R1(y0) + "px"; cab.style.height = R1(y1 - y0) + "px"; }
/* the ayah of the day in its arch; the text itself is the page's own and is never touched */
let fr, fk = "";
function frame() { const s = $("#ayahDay"); if (!s || !seen(s) || PG !== "home") return; if (!fr) { fr = document.createElement("span"); fr.className = "wframe wscene"; fr.setAttribute("aria-hidden", "true"); s.prepend(fr); new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { s.classList.add("seen"); o.disconnect(); } }, { threshold: .25 }).observe($("#ayahDayText")); }
  const w = s.clientWidth, h = s.clientHeight, k = w + "x" + h; if (k === fk) return; fk = k; const m = 11, ys = Math.min(170, w * .36);
  fr.innerHTML = svg(w, h, "<defs>" + Draw.lattice("ltF", 30) + '</defs><path class="wfsh" transform="translate(0 9)" d="' + Draw.arch(1, w - 1, 3, ys, h - 4) + 'Z"/><path class="wfs" d="' + Draw.arch(1, w - 1, 3, ys, h - 4) + 'Z"/><path fill="url(#ltF)" class="mh-pat" d="' + Draw.arch(1, w - 1, 3, ys, h - 4) + 'Z"/><path class="wfi" d="' + Draw.arch(m + 5, w - m - 5, 22, ys + 5, h - 16) + 'Z"/><path class="wfa" d="' + Draw.arch(m, w - m, 14, ys + 2, ys + 12) + '"/><path class="mh-gl" d="' + Draw.arch(m + 5, w - m - 5, 22, ys + 5, h - 16) + 'Z"/>') + '<svg width="120" height="130" style="left:' + R1(w / 2 - 60) + 'px" aria-hidden="true">' + Draw.lamp(60, 62, .62, 38) + "</svg>"; eye.observe(fr); }
/* a section that stands in one whole-page scene. On the home page it follows the open tab; on a page of its own it is the page's */
const ROOM = { prayer: "prayer", listen: "listen", adhkar: "adhkar", morning: "adhkar", evening: "adhkar", sleep: "adhkar", dua: "dua", ruqyah: "ruqyah" };
const TABS = { prayer: "prayer", quran: "listen", ruqyah: "ruqyah", adhkar: "adhkar" }, rooms = {}; let here = null;
const roomNow = () => { if (PG !== "home") return ROOM[PG] ? PG : null; const v = $("main>.view:not([hidden])"); return v && TABS[v.dataset.view] || null; };
/* the window of the adhkar shows the hour of the set that is chosen */
const setHour = () => { const t = $('#v-adhkar [data-period][aria-selected="true"]'), h = hours(); return { m: h.R + 26, morning: h.R + 26, e: h.M - 6, evening: h.M - 6, sleep: (h.I + 170) % 1440 }[t ? t.dataset.period : PG]; };
function room() {
  const n = roomNow();
  if (n !== here) { if (here) { rooms[here].off(); rooms[here].box.hidden = true; root.classList.remove("wr-" + here); } here = n; root.classList.toggle("wroom-on", !!n); if (n) root.classList.add("wr-" + n); }
  if (!n) return false;
  let r = rooms[n];
  if (!r) {
    const box = document.createElement("div"); box.className = "wscene wroom"; box.setAttribute("aria-hidden", "true"); box.innerHTML = "<div></div>"; document.body.prepend(box);
    r = rooms[n] = new World(box.firstChild, Scenes[ROOM[n]]); r.box = box;
    if (ROOM[n] === "prayer") r.extra = () => { const q = wide(innerWidth) ? null : court(); return q ? "|" + q.t + "|" + q.b : ""; };
    if (ROOM[n] === "adhkar") r.extra = () => wide(innerWidth) || PG !== "home" ? "" : "|" + sill();
    if (ROOM[n] === "adhkar") r.time = () => { const t = setHour(); return t == null ? Clock.now() : t; };
  }
  r.box.hidden = false;
  { const H = Math.max(document.body.offsetHeight, innerHeight); if (Math.abs((r.hh || 0) - H) > 7) { r.hh = H; r.box.style.height = H + "px"; } }
  if (r.live) r.build(); else r.on();
  return true;
}
if ($("#v-adhkar")) new MutationObserver(() => here === "adhkar" && rooms.adhkar.relight()).observe($("#v-adhkar"), { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
/* light, life and rest */
function sky() { light(host, Clock.now()); if (hub && PG === "home") { const c = getComputedStyle(hub); for (const v of ["--h1", "--h2", "--h3"]) { const q = c.getPropertyValue(v).trim(); if (q) host.style.setProperty(v, q); } } [cab, fr].forEach(e => { if (e) { for (const v of SKY_VARS) e.style.setProperty(v, host.style.getPropertyValue(v)); e.classList.toggle("is-dark", host.classList.contains("is-dark")); } }); T.relight(); if (here) rooms[here].relight(); }
const eye = new IntersectionObserver(es => es.forEach(e => { if (e.target === topEl) e.isIntersecting ? T.on() : T.off(); else e.target.classList.toggle("paused", !e.isIntersecting); }), { rootMargin: "320px" });
let pr = 0; const again = () => { if (!pr) pr = requestAnimationFrame(() => { pr = 0; place(); }); };
place(); sky(); /* on a page of its own the picture fades in over the plain sky that held its place */ if (PG === "home") root.classList.add("wdone"); else setTimeout(() => root.classList.add("wdone"), 700); { const r = topEl.getBoundingClientRect(); if (r.height && r.top < innerHeight + 320) T.on(); } /* on a slow phone the observer below can be seconds late */ eye.observe(topEl); eye.observe(endEl); cab && eye.observe(cab); again();
new ResizeObserver(() => { again(); if (cab && !cab.dataset.o) { cab.dataset.o = 1; eye.observe(cab); sky(); } }).observe($("main")); $("#hero") && new ResizeObserver(again).observe($("#hero")); hub && new ResizeObserver(again).observe(hub); $(".seo-head") && new ResizeObserver(again).observe($(".seo-head")); document.fonts && document.fonts.ready.then(again); [400, 1200, 2600].forEach(t => setTimeout(again, t)); addEventListener("resize", again); addEventListener("hashchange", () => setTimeout(again, 60)); addEventListener("load", again);
hub && new MutationObserver(sky).observe(hub, { attributes: true, attributeFilter: ["style", "data-sky"] }); setInterval(() => { if (!document.hidden) sky(); }, 60000);
new MutationObserver(() => { again(); sky(); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-text"] });
if (PG === "khatma") { const a = $("#wirdApp"); a && new MutationObserver(() => T.live && T.build()).observe(a, { childList: true, subtree: true }); }
$("#pAt") && new MutationObserver(() => { if (here === "prayer") again(); }).observe($("#pAt"), { childList: true, characterData: true, subtree: true });
const scr = () => root.classList.toggle("wscr", scrollY > 24); addEventListener("scroll", scr, { passive: true }); scr();
})();
