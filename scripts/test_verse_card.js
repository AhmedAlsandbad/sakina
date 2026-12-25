// Regression test for the share card's translation loader (audit 162/163):
// a late answer for a closed card never lands on the next card, and a failed load is retried.
// Run: node scripts/test_verse_card.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "verse-card.js"), "utf8");
const a = src.indexOf("var transCache = {};"), b = src.indexOf("function build(c)");
if (a < 0 || b < 0) throw new Error("ensureTrans not found");
const body = src.slice(a, b);
const ayat = n => ({ surah: n, ayahs: Array.from({ length: 300 }, (_, i) => `S${n}:A${i + 1}`) });
function harness(fetchImpl) {
  const ctx = { cur: null, pref: { trans: true }, ov: {}, t: { transFail: "x" }, toasts: 0, calls: 0,
    syncOptChips() {}, savePref() {}, toast() { ctx.toasts++; },
    fetch: url => { ctx.calls++; return fetchImpl(url); }, Promise, setTimeout, String };
  vm.createContext(ctx);
  vm.runInContext(body + "\nthis.ensureTrans = ensureTrans;", ctx);
  return ctx;
}
const later = (ms, v) => new Promise(r => setTimeout(() => r(v), ms));
const ok = n => ({ ok: true, json: () => Promise.resolve(ayat(n)) });
(async () => {
  let fails = 0;
  // 1. stale answer: Ayat al-Kursi card asks, is replaced by Ad-Duha 5 before the answer comes
  const h = harness(url => { const n = +url.match(/(\d{3})\.json/)[1]; return later(n === 2 ? 60 : 5, ok(n)); });
  const A = { lang: "ar", surah: 2, ayah: 255 }, B = { lang: "ar", surah: 93, ayah: 5 };
  h.cur = A; const pA = h.ensureTrans();
  h.cur = B; const pB = h.ensureTrans();
  await Promise.all([pA, pB]);
  if (B._trans !== "S93:A5") { console.error("FAIL stale: B got", B._trans); fails++; }
  if (A._trans) { console.error("FAIL stale: closed card A still got", A._trans); fails++; }
  // 2. a failed load is not cached: the next try fetches again and succeeds
  let first = true;
  const h2 = harness(url => { if (first) { first = false; return Promise.reject(new Error("offline")); } return Promise.resolve(ok(1)); });
  const C = { lang: "ar", surah: 1, ayah: 2 };
  h2.cur = C; await h2.ensureTrans();
  if (h2.pref.trans !== false || h2.toasts !== 1) { console.error("FAIL failure: chip not turned off or no message"); fails++; }
  h2.pref.trans = true; await h2.ensureTrans();
  if (h2.calls !== 2 || C._trans !== "S1:A2") { console.error("FAIL retry: calls", h2.calls, "trans", C._trans); fails++; }
  console.log(fails ? `verse-card translation: ${fails} failure(s)` : "verse-card translation: all checks passed");
  process.exit(fails ? 1 : 0);
})();
