// Builds preview data from the site's own files. Religious text is copied as it is, never edited.
import fs from "fs"; import vm from "vm"; import path from "path";
const R = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), rd = f => fs.readFileSync(path.join(R, f), "utf8");
const w = {}; const ctx = vm.createContext({ window: w }); vm.runInContext(rd("data.js").replace("window.SAKINA = {};", "window.SAKINA = {}; var SAKINA = window.SAKINA;"), ctx);
const S = w.SAKINA, core = rd("app-core.js");
const a = core.indexOf("const EXTRA_ADHKAR = {"), b = core.indexOf("const adhLabels"); // the sleep and after-prayer sets live in app-core.js
vm.runInContext("var RUQYAH_TEXT = window.SAKINA.RUQYAH_TEXT;" + core.slice(a, b).replace("const EXTRA_ADHKAR", "var EXTRA_ADHKAR").replace("const sleepQuran", "var sleepQuran") + ";window.EX = EXTRA_ADHKAR;", ctx);
const sets = { m: S.ADHKAR.filter(d => !d.only || d.only === "m").map(d => ({ id: d.id, c: d.c, src: d.src, q: !!d.q, t: d.title || "", x: d.m })),
  e: S.ADHKAR.filter(d => !d.only || d.only === "e").map(d => ({ id: d.id, c: d.c, src: d.src, q: !!d.q, t: d.title || "", x: d.e || d.m })),
  s: w.EX.sleep.map(d => ({ id: d.id, c: d.c, src: d.src, q: !!d.q, t: d.title || "", x: d.m })), p: w.EX.prayer.map(d => ({ id: d.id, c: d.c, src: d.src, q: !!d.q, t: d.title || "", x: d.m })) };
const h = JSON.parse(rd("scripts/data/adhkar-hisn.json")).categories;
const duas = h.map(c => ({ s: c.slug, n: c.name_ar, q: /from_quran|quran/.test(c.source_kind || "") || ["dua-for-parents", "dua-for-rizq"].includes(c.slug), r: ["dua-for-pain", "rooster-donkey"].includes(c.slug) ? 1 : 0, d: c.texts.map(t => ({ t: t.title_ar || "", x: t.text_ar, c: t.count, src: t.reference_ar })) }));
vm.runInContext(rd("mushaf-data.js"), ctx); const M = w.SAKINA_MUSHAF;
const cdn = JSON.parse(rd("scripts/data/cdn-surahs.json")).bases;
const photos = new Set(fs.readdirSync(path.join(R, "reciters/photos")).map(f => f.replace(".webp", "")));
const FIRST = ["mahmoud-khalil-al-husary", "muhammad-siddiq-al-minshawi", "abdulbasit-abdulsamad", "mostafa-ismail", "mahmoud-ali-al-banna", "mishary-rashid-alafasy", "maher-al-muaiqly", "yasser-al-dosari", "abdulrahman-al-sudais", "saud-al-shuraim", "muhammad-refaat", "ahmad-naina"];
const recs = fs.readdirSync(path.join(R, "reciters"), { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== "photos").map(d => { const t = rd("reciters/" + d.name + "/index.html");
  const m = t.match(/(https:\/\/[^"' <>]*?\/)\d{3}\.mp3/), n = t.match(/<h1.*?>(.*?)<\/h1>/s)[1].replace(/<.*?>/g, "").replace("القرآن الكريم بصوت ", "").replace("تلاوات ", ""); if (!m) return null;
  const only = cdn[m[1]]; const list = !only || only === "all" ? 0 : Array.isArray(only) ? only : (only.list || only.surahs || 0);
  return { s: d.name, n, u: m[1], p: photos.has(d.name) ? 1 : 0, l: list }; }).filter(r => r && !/archive\.org/.test(r.u)).sort((x, y) => ((FIRST.indexOf(x.s) + 1) || 99) - ((FIRST.indexOf(y.s) + 1) || 99) || y.p - x.p);
const pt = JSON.parse(rd("scripts/data/prayer-times.json")).cities.dubai.days.find(d => d.date === "2026-12-28");
const out = { sets, duas, names: M.names, pages: M.pages, recs, ruq: S.RUQYAH_TEXT, ruqRec: S.RUQYAH_RECITERS, ruqS: S.RUQYAH_SURAS, times: pt.timings, city: "دبي" };
fs.writeFileSync(path.join(R, "preview/src/data.js"), "window.D=" + JSON.stringify(out) + ";\n");
console.log(Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v.length])), duas.length, recs.length, recs.filter(r => r.l).map(r => r.s + ":" + r.l.length).slice(0, 20), pt.timings, JSON.stringify(out).length);
