// A week that has ended shows as a new week (0 of 7), not the old 7 of 7.
const {makeEnv,run}=require('./harness.js'); process.env.ROOT='progressApp';
const e=makeEnv('2027-01-05T10:00:00',{'sakina:wird':JSON.stringify({kind:'juz1',startPage:1,weekStart:'2026-12-29',done:{'2026-12-29':1,'2026-12-30':1,'2026-12-31':1,'2027-1-1':1,'2027-1-2':1,'2027-1-3':1,'2027-1-4':1},counter:{}})},'ar');
run(require('path').join(__dirname,'../../progress.js'),e);
const m=e.root.innerHTML.match(/prog-big">([^<]*)/); const ok=m&&m[1].indexOf('٠ ')===0;
console.log((ok?'PASS':'FAIL')+' ended week shows 0: '+(m&&m[1])); process.exit(ok?0:1);
