// Weekly wird: second-week rollover, balanced juz split with no gaps, shared streak, undo, midnight, plan change.
const {makeEnv,run}=require('./harness.js'); const F=process.argv[2]||require('path').join(__dirname,'../../wird.js');
function smalls(h){return [...h.matchAll(/<small>([^<]*)<\/small>/g)].map(m=>m[1]);}
let ok=true; const A=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) ok=false;};
for (const kind of ['juz1','juz3','juz7','pages5']) {
  const e=makeEnv('2027-01-05T10:00:00',{'sakina:wird':JSON.stringify({kind,startPage:582,weekStart:'2026-12-29',done:{'2026-12-29':1},counter:{}})},'en');
  try{ run(F,e); }catch(x){ A(false,kind+' threw '+x.message); continue; }
  A(!/Preparing|جارٍ/.test(e.root.innerHTML) && e.root.innerHTML.includes('wirdDone'), kind+' renders in week 2');
  const w=JSON.parse(e.store['sakina:wird']); A(w.weekStart==='2027-1-5', kind+' rolled to 2027-1-5 got '+w.weekStart+' start '+w.startPage);
}
// juz 30 split
{ const e=makeEnv('2027-01-01T10:00:00',{'sakina:wird':JSON.stringify({kind:'juz1',startPage:582,weekStart:'2027-1-1',done:{},counter:{}})},'en'); run(F,e);
  const s=smalls(e.root.innerHTML); console.log(s.join(' | ')); A(s.join(',')==='582–585,586–589,590–592,593–595,596–598,599–601,602–604','juz30 balanced'); }
// all 30 juz x juz1: no gaps/overlaps
for (let j=0;j<30;j++){ const JP=[1,22,42,63,82,102,122,142,162,182,202,222,242,262,282,302,322,342,362,382,402,422,442,462,482,503,522,542,562,582];
  for (const kind of ['juz1','juz3','juz7','pages5','pages10','pages20']) {
  const e=makeEnv('2027-01-01T10:00:00',{'sakina:wird':JSON.stringify({kind,startPage:JP[j],weekStart:'2027-1-1',done:{},counter:{}})},'en'); run(F,e);
  const s=smalls(e.root.innerHTML).map(x=>x.split('–').map(Number)); if(s.length!==7||s.some(a=>a.length!==2)) continue;
  let exp=JP[j], bad=false; for(const [a,b] of s){ if(a!==exp) bad=true; exp=b%604+1; }
  if(bad) A(false,'gap/overlap '+kind+' juz'+(j+1)+' '+JSON.stringify(s)); } }
console.log('contiguity checked');
// streak: wird day 1 (unpadded) then quiz padded same day -> stays
{ const e=makeEnv('2027-01-02T10:00:00',{'sakina:quiz':JSON.stringify({streak:1,best:1,lastDay:'2027-1-1'}),'sakina:wird':JSON.stringify({kind:'juz1',startPage:1,weekStart:'2027-1-1',done:{'2027-1-1':1},counter:{}})},'en'); run(F,e);
  e.el('wirdDone').click(); let q=JSON.parse(e.store['sakina:quiz']); A(q.streak===2&&q.lastDay==='2027-01-02','tick day2 -> streak 2 padded');
  e.el('wirdDone').click(); q=JSON.parse(e.store['sakina:quiz']); A(q.streak===1&&q.lastDay==='2027-1-1','untick -> back to 1 got '+q.streak+' '+q.lastDay);
  e.el('wirdDone').click(); q=JSON.parse(e.store['sakina:quiz']); A(q.streak===2,'retick -> 2');
  // midnight: page open, click after midnight
  e.setNow('2027-01-03T00:05:00'); e.el('wirdDone').click(); const w=JSON.parse(e.store['sakina:wird']); A(!w.done['2027-1-3'] && w.done['2027-1-2'],'click after midnight redraws, no write to old day');
  e.el('wirdDone').click(); const w2=JSON.parse(e.store['sakina:wird']); A(!!w2.done['2027-1-3'],'next click records new day');
}
// plan change keeps counter
{ const e=makeEnv('2027-01-02T10:00:00',{'sakina:wird':JSON.stringify({kind:'juz1',startPage:1,weekStart:'2027-1-1',done:{'2027-1-1':1,'2027-1-2':1},counter:{'2027-1-2':1}})},'en'); run(F,e);
  e.el('wirdChange').click(); e.el('wirdJuz').value='1'; e.root.querySelector=()=>({dataset:{plan:'pages5'}}); e.el('wirdCreate').click();
  const w=JSON.parse(e.store['sakina:wird']); A(w.kind==='pages5'&&w.counter['2027-1-2']===1&&w.done['2027-1-2']===1,'plan change keeps history'); }
process.exit(ok?0:1);
