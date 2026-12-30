/* Row 127: the main reader's page table (mushaf-1441.js) is complete, in order, and puts the cases seen live on
   the page whose art holds them; mushaf-data.js (1405H, /mushaf/) keeps its own boundaries. */
global.window = {};
require("../../mushaf-1441.js"); require("../../mushaf-data.js");
const P = window.SAKINA_PAGES_1441, O = window.SAKINA_MUSHAF.pages;
const of = (T, s, a) => { for (let i = 0; i < T.length; i++) { const p = T[i]; if ((s > p[0] || (s === p[0] && a >= p[1])) && (s < p[2] || (s === p[2] && a <= p[3]))) return i + 1; } return 0; };
let fail = 0; const eq = (got, want, what) => { if (got !== want) { fail++; console.log("FAIL", what, got, "!=", want); } };
eq(P.length, 604, "pages");
[[87, 14, 592], [96, 13, 598], [94, 3, 597], [5, 77, 120], [6, 131, 145], [55, 17, 531], [100, 9, 600], [114, 6, 604], [1, 1, 1], [18, 1, 293]].forEach(([s, a, p]) => eq(of(P, s, a), p, s + ":" + a));
eq(of(O, 87, 14), 591, "1405H 87:14 stays");
for (let i = 1; i < 30; i++) { const j = P.findIndex(r => r[4] === i + 1) + 1, k = O.findIndex(r => r[4] === i + 1) + 1; eq(j, k, "juz " + (i + 1) + " start"); }
console.log(fail ? fail + " fail" : "pages1441 ok");
process.exit(fail ? 1 : 0);
