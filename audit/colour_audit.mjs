// Colour and contrast audit for Sakina (Dec 30). Report only.
// node colour_audit.mjs --base http://127.0.0.1:8000 --theme light --pages pages.txt --out out
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? a.concat([[v.slice(2), arr[i + 1]]]) : a), []));
const BASE = args.base, THEME = args.theme, OUT = args.out;
const PAGES = fs.readFileSync(args.pages, 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const VPS = { m: { width: 390, height: 844, mobile: true }, w: { width: 500, height: 900, mobile: true }, d: { width: 1280, height: 800, mobile: false } };
const VIEWPORTS = (args.vp || 'm,d').split(',').map(k => ({ k, ...VPS[k] }));
const MAX_SLICES = +(args.slices || 6);
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true }); fs.mkdirSync(path.join(OUT, 'crops'), { recursive: true });

const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (fg, a, bg) => [0, 1, 2].map(i => fg[i] * a + bg[i] * (1 - a));
const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('') + (c[3] !== undefined && c[3] < 0.999 ? Math.round(c[3] * 255).toString(16).padStart(2, '0') : '');

const HIDE = `*,*::before,*::after,*::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;${args.shadow === '1' ? '' : 'text-shadow:none!important;'}caret-color:transparent!important;text-decoration-color:transparent!important;transition:none!important}
[data-ca-ic]{visibility:hidden!important}[data-ca-pic]::before,[data-ca-pic]::after{visibility:hidden!important}[data-ca-focus]{outline:none!important;box-shadow:none!important}`;
const CALM = `*,*::before,*::after{transition:none!important;animation-play-state:paused!important;scroll-behavior:auto!important}`;

// Runs in the page: list what is on screen now.
function collect() {
  const vw = innerWidth, vh = innerHeight;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  const col = s => { if (!s || s === 'none') return null; if (cache.has(s)) return cache.get(s); cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; const v = [d[0], d[1], d[2], d[3] / 255]; cache.set(s, v); return v; };
  const key = el => { const parts = []; let e = el; for (let i = 0; e && e.nodeType === 1 && i < 5; i++, e = e.parentElement) { let p = e.tagName.toLowerCase(); if (e.id) { p += '#' + e.id; parts.unshift(p); break; } const c = [...e.classList].filter(x => !/^(in|on|show|open|active|is-|pop|bump)/.test(x)).slice(0, 2); if (c.length) p += '.' + c.join('.'); parts.unshift(p); } return parts.join('>'); };
  const opac = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o; };
  const inVp = r => r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
  const clip = r => { const x = Math.max(0, r.left), y = Math.max(0, r.top); return [x, y, Math.min(vw, r.right) - x, Math.min(vh, r.bottom) - y]; };
  const hitOk = (el, r) => { const x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2)); const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h) || h.contains(el)); };
  const items = [];
  const all = document.body.querySelectorAll('*');
  for (const el of all) {
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') continue;
    if (el.closest('svg') && tag !== 'svg') continue;
    if (!el.checkVisibility || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;
    const cs = getComputedStyle(el);
    // text owned directly by this element
    let txt = '', rects = [];
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) {
      txt += n.nodeValue.trim() + ' ';
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (inVp(r) && r.width > 2 && r.height > 4) rects.push(r);
    }
    if (txt && rects.length) {
      const big = rects.reduce((a, r) => (r.width * r.height > a.width * a.height ? r : a));
      if (hitOk(el, big)) {
        const fs = parseFloat(cs.fontSize), fw = +cs.fontWeight || 400;
        if (fs >= 9) items.push({ kind: 'text', key: key(el), tag: tag.toLowerCase(), cls: el.className && el.className.baseVal === undefined ? String(el.className).slice(0, 60) : '', txt: txt.trim().slice(0, 40), fg: col(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color), op: opac(el), fs, fw, large: fs >= 24 || (fs >= 18.66 && fw >= 700), rects: rects.slice(0, 4).map(clip), clipText: cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text' });
      }
    }
    // placeholders
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && el.placeholder && !el.value) {
      const r = el.getBoundingClientRect();
      if (inVp(r) && hitOk(el, r)) { const p = getComputedStyle(el, '::placeholder'); items.push({ kind: 'placeholder', key: key(el), tag: tag.toLowerCase(), txt: el.placeholder.slice(0, 40), fg: col(p.color), op: opac(el) * (+p.opacity || 1), fs: parseFloat(cs.fontSize), fw: 400, large: false, rects: [clip({ left: r.left + 12, top: r.top + r.height * 0.25, right: r.right - 12, bottom: r.bottom - r.height * 0.25, width: r.width - 24, height: r.height / 2 })] }); }
    }
    // fields: is the field itself visible against what is around it
    if (tag === 'INPUT' && !/^(hidden|checkbox|radio|range|button|submit)$/.test(el.type) || tag === 'TEXTAREA' || tag === 'SELECT') {
      const r = el.getBoundingClientRect();
      if (inVp(r) && hitOk(el, r)) items.push({ kind: 'field', key: key(el), tag: tag.toLowerCase(), txt: (el.placeholder || el.getAttribute('aria-label') || el.name || '').slice(0, 40), bg: col(cs.backgroundColor), border: col(cs.borderTopColor), bw: parseFloat(cs.borderTopWidth) || 0, op: opac(el), rects: [clip(r)], ring: [r.left, r.top, r.width, r.height] });
    }
    // icons: inline svg
    if (tag === 'svg') {
      const r = el.getBoundingClientRect();
      if (r.width >= 10 && r.width <= 64 && r.height >= 10 && r.height <= 64 && inVp(r) && hitOk(el.parentElement || el, r)) {
        const shapes = [...el.querySelectorAll('path,circle,rect,line,polyline,polygon,ellipse')];
        const solid = s => { const c = getComputedStyle(s); return +c.opacity >= 0.5 && (c.stroke !== 'none' && parseFloat(c.strokeWidth) > 0 && +c.strokeOpacity >= 0.5 || c.fill !== 'none' && +c.fillOpacity >= 0.5) && !s.getAttribute('opacity'); };
        const shape = shapes.find(solid) || shapes[0] || el;
        const sc = getComputedStyle(shape);
        let c = sc.stroke !== 'none' && parseFloat(sc.strokeWidth) > 0 ? sc.stroke : sc.fill;
        if (/url\(/.test(c)) c = cs.color;
        el.setAttribute('data-ca-ic', '');
        items.push({ kind: 'icon', key: key(el), tag: 'svg', txt: (el.closest('[aria-label]') || {}).getAttribute ? (el.closest('[aria-label]').getAttribute('aria-label') || '').slice(0, 40) : '', fg: col(c), op: opac(el) * (+sc.opacity || 1) * (+(sc.strokeOpacity !== '1' && sc.stroke !== 'none' ? sc.strokeOpacity : sc.fillOpacity) || 1), rects: [clip(r)] });
      }
    }
    // mask icons drawn with ::before / ::after
    for (const pe of ['::before', '::after']) {
      const ps = getComputedStyle(el, pe);
      if (ps.content !== 'none' && ps.maskImage && ps.maskImage !== 'none' && /url\(/.test(ps.maskImage)) {
        const w = parseFloat(ps.width), h = parseFloat(ps.height), r = el.getBoundingClientRect();
        if (w >= 10 && w <= 64 && h >= 10 && inVp(r) && hitOk(el, r)) { el.setAttribute('data-ca-pic', ''); items.push({ kind: 'mask-icon', key: key(el) + pe, tag: tag.toLowerCase(), txt: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40), fg: col(ps.backgroundColor), op: opac(el) * (+ps.opacity || 1), rects: [clip(r)], approx: true }); }
      }
    }
    // backgrounds, for the "same colour in both themes" check
    const b = col(cs.backgroundColor);
    if (b && b[3] > 0.5) { const r = el.getBoundingClientRect(); if (r.width >= 40 && r.height >= 20 && inVp(r)) items.push({ kind: 'bg', key: key(el), tag: tag.toLowerCase(), txt: (el.innerText || '').trim().slice(0, 30), bg: b, border: col(cs.borderTopColor), bw: parseFloat(cs.borderTopWidth) || 0, rects: [] }); }
  }
  return { items, theme: document.documentElement.dataset.theme || '(none)', scrollY, docH: document.documentElement.scrollHeight };
}

function sampler(png) {
  const W = png.width, H = png.height;
  return (x, y) => { x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y))); const i = (y * W + x) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
}
function grid(rect, nx = 6, ny = 3, inset = 0.12) {
  const [x, y, w, h] = rect, pts = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) pts.push([x + w * (inset + (1 - 2 * inset) * (nx === 1 ? 0.5 : i / (nx - 1))), y + h * (inset + (1 - 2 * inset) * (ny === 1 ? 0.5 : j / (ny - 1)))]);
  return pts;
}
function ringPts([x, y, w, h], d = 4) {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([x + w * t, y - d], [x + w * t, y + h + d], [x - d, y + h * t], [x + w + d, y + h * t]); }
  return pts;
}

function score(it, at) {
  if (it.kind === 'bg') return it;
  if (it.kind === 'field') {
    const out = ringPts(it.ring, 5).map(p => at(...p)), inside = grid(it.rects[0], 4, 2, 0.3).map(p => at(...p));
    const outMed = out.sort((a, b) => lum(a) - lum(b))[out.length >> 1];
    const insMed = inside.sort((a, b) => lum(a) - lum(b))[inside.length >> 1];
    const bc = it.bw >= 1 && it.border ? over(it.border, it.border[3], outMed) : insMed;
    it.cr = +Math.max(ratio(insMed, outMed), ratio(bc, outMed)).toFixed(2);
    it.need = 3; it.fail = it.cr < 1.6; // a field you cannot see at all
    it.bgS = hex(outMed); it.fgS = hex(insMed);
    return it;
  }
  if (!it.fg) return null;
  const a = it.fg[3] * it.op;
  if (a < 0.05) return null;
  const pts = it.rects.flatMap(r => grid(r, it.kind === 'text' || it.kind === 'placeholder' ? 7 : 3, it.kind === 'text' ? 3 : 3));
  const rs = pts.map(p => { const bg = at(...p); return [ratio(over(it.fg, a, bg), bg), bg]; }).sort((x, y) => x[0] - y[0]);
  const p20 = rs[Math.floor(rs.length * 0.2)], med = rs[rs.length >> 1];
  it.cr = +p20[0].toFixed(2); it.crMed = +med[0].toFixed(2); it.crMin = +rs[0][0].toFixed(2);
  it.fgS = hex(it.fg) + (a < 0.999 ? '@' + a.toFixed(2) : ''); it.bgS = hex(med[1]);
  it.need = it.kind === 'icon' || it.kind === 'mask-icon' ? 3 : (it.large ? 3 : 4.5);
  it.fail = it.cr < it.need;
  return it;
}

const CROPS = new Set(); let cropN = 0;
function saveCrop(png, r, name) {
  const pad = 24, x = Math.max(0, Math.floor(r[0] - pad)), y = Math.max(0, Math.floor(r[1] - pad));
  const w = Math.min(png.width - x, Math.ceil(r[2] + pad * 2)), h = Math.min(png.height - y, Math.ceil(r[3] + pad * 2));
  if (w < 4 || h < 4) return;
  const out = new PNG({ width: w, height: h }); PNG.bitblt(png, out, x, y, w, h, 0, 0);
  fs.writeFileSync(path.join(OUT, 'crops', name), PNG.sync.write(out));
}
async function measureSlice(page, label, results) {
  const snap = await page.evaluate(collect);
  const png0 = PNG.sync.read(await page.screenshot({ type: 'png' }));
  await page.addStyleTag({ content: HIDE }).then(h => h.evaluate(n => n.id = 'ca-hide'));
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const png = PNG.sync.read(await page.screenshot({ type: 'png' }));
  await page.evaluate(() => { document.getElementById('ca-hide')?.remove(); document.querySelectorAll('[data-ca-ic],[data-ca-pic]').forEach(e => { e.removeAttribute('data-ca-ic'); e.removeAttribute('data-ca-pic'); }); });
  const at = sampler(png);
  for (const it of snap.items) { const s = score(it, at); if (s) { s.at = label; results.push(s);
    if (s.fail && !/logo-wm/.test(s.key)) { const ck = label.split(' ')[0] + '|' + label.split(' ')[2] + '|' + s.key; if (!CROPS.has(ck) && cropN < 400) { CROPS.add(ck); cropN++; s.crop = `c${cropN}.png`; const rr = s.ring || s.rects[0]; saveCrop(png0, [rr[0], rr[1], Math.min(rr[2], 700), Math.min(rr[3], 300)], s.crop); } } } }
  return snap;
}

async function focusPass(page, results, label) {
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120);
    const f = await page.evaluate(() => {
      const e = document.activeElement; if (!e || e === document.body) return null;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) return null;
      const cs = getComputedStyle(e); e.setAttribute('data-ca-focus', '');
      const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d');
      const col = s => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      let k = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '');
      return { key: k, txt: (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 40), os: cs.outlineStyle, ow: parseFloat(cs.outlineWidth) || 0, oo: parseFloat(cs.outlineOffset) || 0, oc: col(cs.outlineColor), bs: cs.boxShadow, r: [r.left, r.top, r.width, r.height] };
    });
    if (!f) continue;
    const ok = f.os !== 'none' && f.ow > 0;
    let cr = null, bgS = null;
    if (ok) {
      await page.addStyleTag({ content: HIDE }).then(h => h.evaluate(n => n.id = 'ca-hide'));
      const png = PNG.sync.read(await page.screenshot({ type: 'png' }));
      await page.evaluate(() => document.getElementById('ca-hide')?.remove());
      const at = sampler(png), d = f.oo + f.ow / 2;
      const pts = ringPts(f.r, Math.max(1, d)).map(p => at(...p));
      const rs = pts.map(bg => [ratio(over(f.oc, f.oc[3], bg), bg), bg]).sort((a, b) => a[0] - b[0]);
      cr = +rs[Math.floor(rs.length * 0.2)][0].toFixed(2); bgS = hex(rs[rs.length >> 1][1]);
    }
    await page.evaluate(() => document.querySelectorAll('[data-ca-focus]').forEach(e => e.removeAttribute('data-ca-focus')));
    results.push({ kind: 'focus', at: label, key: f.key, txt: f.txt, ring: ok ? `${f.os} ${f.ow}px ${hex(f.oc)}` : 'none', shadow: f.bs !== 'none', cr, bgS, need: 3, fail: !ok && f.bs === 'none' ? true : (cr !== null && cr < 3) });
  }
}

const SCEN = {
  sheet: async page => { const b = await page.$('#themeBtn'); if (!b) return false; await page.evaluate(() => scrollTo(0, 0)); await b.click(); await page.waitForTimeout(700); return true; },
  search: async page => { const s = await page.$('#hubSearch'); if (!s || !(await s.isVisible())) return false; await s.scrollIntoViewIfNeeded(); await s.click(); await s.fill('الكهف'); await page.waitForTimeout(1200); return true; },
  play: async page => { const b = await page.$('.sp-btn, .station-play, #heroBtn'); if (!b || !(await b.isVisible())) return false; await b.click(); await page.waitForTimeout(2500); return true; },
};

const browser = await chromium.launch();
const results = [], meta = [];
for (const spec of PAGES) {
  // line: path [time HH:MM] [scen1,scen2]
  let [p, time = '-', scen = 'sheet'] = spec.split(/\s+/);
  if (time === '-') time = THEME === 'light' ? '12:00' : '21:30';
  for (const vp of VIEWPORTS) {
    const label = `${p} ${time} ${vp.k}`;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.mobile, hasTouch: vp.mobile, locale: p.startsWith('/en') ? 'en-US' : 'ar-EG', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce', colorScheme: THEME });
    await ctx.addInitScript(t => { try { localStorage.setItem('sakina:theme', JSON.stringify(t)); localStorage.setItem('sakina:themeMode', '"manual"'); localStorage.setItem('sakina:dayWindow', JSON.stringify({ a: 400, b: 1062 })); localStorage.setItem('sakina:seenTips', 'true'); } catch (e) {} }, THEME);
    const page = await ctx.newPage();
    const [hh, mm] = time.split(':').map(Number);
    await page.clock.install({ time: new Date(Date.UTC(2026, 11, 30, hh - 4, mm)) });
    const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    try {
      await page.goto(BASE + p, { waitUntil: 'load', timeout: 45000 });
      await page.clock.runFor(2500).catch(() => {});
      await page.waitForTimeout(1500);
      await page.addStyleTag({ content: CALM });
      const n0 = results.length;
      let y = 0, docH = 0;
      for (let s = 0; s < MAX_SLICES; s++) {
        await page.evaluate(y => window.scrollTo(0, y), y);
        await page.waitForTimeout(450);
        if (s === 0) await page.screenshot({ path: path.join(OUT, 'shots', `${p.replace(/\W+/g, '_') || 'home'}-${time.replace(':', '')}-${vp.k}-${THEME}.jpg`), type: 'jpeg', quality: 70 });
        const snap = await measureSlice(page, label + ` s${s}`, results);
        docH = snap.docH;
        y += Math.round(vp.height * 0.85);
        if (y >= docH - 40) break;
      }
      await focusPass(page, results, label + ' focus');
      for (const sc of scen.split(',')) {
        if (!SCEN[sc]) continue;
        try {
          await page.evaluate(() => scrollTo(0, 0));
          if (await SCEN[sc](page)) {
            await page.screenshot({ path: path.join(OUT, 'shots', `${p.replace(/\W+/g, '_') || 'home'}-${time.replace(':', '')}-${vp.k}-${THEME}-${sc}.jpg`), type: 'jpeg', quality: 70 });
            await measureSlice(page, label + ' ' + sc, results);
            await page.keyboard.press('Escape').catch(() => {});
            await page.waitForTimeout(300);
          }
        } catch (e) { meta.push({ label, scen: sc, err: String(e).slice(0, 200) }); }
      }
      meta.push({ label, items: results.length - n0, docH, errs });
    } catch (e) { meta.push({ label, err: String(e).slice(0, 300) }); }
    await ctx.close();
    console.log(label, results.length);
  }
}

// Auto theme checks (only in the light job, once)
if (THEME === 'light' && args.auto !== '0') {
  const auto = [];
  for (const [p, dw, cs, start, label] of [
    ['/', { a: 400, b: 1062 }, 'light', '17:40', 'home, window set, crosses Maghrib'],
    ['/adhkar/', { a: 400, b: 1062 }, 'light', '17:40', 'sub-page, window set, crosses Maghrib'],
    ['/', null, 'dark', '12:00', 'home, no window yet, phone in dark mode, noon'],
    ['/adhkar/', null, 'dark', '12:00', 'sub-page, no window yet, phone in dark mode, noon'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai', colorScheme: cs });
    await ctx.addInitScript(dw => { try { localStorage.setItem('sakina:themeMode', '"time"'); if (dw) localStorage.setItem('sakina:dayWindow', JSON.stringify(dw)); } catch (e) {} }, dw);
    const page = await ctx.newPage();
    const [hh, mm] = start.split(':').map(Number);
    await page.clock.install({ time: new Date(Date.UTC(2026, 11, 30, hh - 4, mm)) });
    try {
      await page.goto(BASE + p, { waitUntil: 'load', timeout: 45000 });
      const t0 = await page.evaluate(() => document.documentElement.dataset.theme || '(none)');
      await page.clock.runFor(5 * 60 * 1000);
      await page.waitForTimeout(500);
      const t1 = await page.evaluate(() => [document.documentElement.dataset.theme || '(none)', JSON.stringify(localStorage.getItem('sakina:dayWindow'))]);
      auto.push({ label, page: p, start, onLoad: t0, after5min: t1[0], dayWindowAfter: t1[1] });
    } catch (e) { auto.push({ label, err: String(e).slice(0, 200) }); }
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, 'auto.json'), JSON.stringify(auto, null, 1));
  console.log(JSON.stringify(auto));
}
await browser.close();
fs.writeFileSync(path.join(OUT, `results-${THEME}.json`), JSON.stringify(results));
fs.writeFileSync(path.join(OUT, `meta-${THEME}.json`), JSON.stringify(meta, null, 1));
const fails = results.filter(r => r.fail);
console.log('items', results.length, 'fails', fails.length);
