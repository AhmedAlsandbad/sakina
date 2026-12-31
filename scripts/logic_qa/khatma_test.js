// Khatma plan: the day's share, missed days spread out, reading ahead, old plans, and the same answer in both readers.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'../../');
let ok=true; const A=(c,m)=>{ if(!c){ ok=false; console.log('FAIL '+m); } else console.log('PASS '+m); };
const cut=(src,from,to)=>{ const i=src.indexOf(from), j=src.indexOf(to,i); if(i<0||j<0) throw Error('not found: '+from); return src.slice(i,j); };
const tools=fs.readFileSync(root+'sakina-tools.js','utf8'), old=fs.readFileSync(root+'mushaf.js','utf8');
const a=cut(tools.slice(tools.indexOf('var Khatma = (function')),'function state() {','function range('), b=cut(old,'function wirdState() {','var wirdEl = null;');
const tk=cut(tools,'var todayKey = ','\n');
function env(plan,now){ const mem={khatma:plan&&{...plan}}; let t=new Date(now).getTime(); const RD=Date;
  const D=class extends RD{ constructor(...x){ x.length?super(...x):super(t); } }; D.UTC=RD.UTC;
  const store={get:(k,d)=>mem[k]===undefined||mem[k]===null?d:JSON.parse(JSON.stringify(mem[k])),set:(k,v)=>{mem[k]=JSON.parse(JSON.stringify(v));}};
  return {mem,go:s=>{t=new RD(s).getTime();},tools:new Function('store','Date',tk+';'+a+';return state;')(store,D),reader:new Function('store','Date',b+';return wirdState;')(store,D)}; }
const P=(o={})=>({start:1,days:30,from:'2027-01-01',done:0,...o});
{ const e=env(P(),'2027-01-01T08:00'), s=e.tools(); A(s.target===21&&s.per===21,'first day of 30: 21 pages, got '+s.target); }
{ const e=env(P({on:'2027-01-01',at:0,done:21}),'2027-01-02T08:00'), s=e.tools(); A(s.target===42&&s.per===21,'second day goes on: '+s.target); }
{ const e=env(P({on:'2027-01-01',at:0,done:0}),'2027-01-11T08:00'), s=e.tools(); A(s.per===31&&s.target===31,'ten missed days are spread: '+s.per+' a day, not '+21*11); }
{ const e=env(P({on:'2027-01-01',at:0,done:100}),'2027-01-02T08:00'), s=e.tools(); A(s.per<21&&s.target>100,'reading ahead makes the next days lighter: '+s.per); }
{ const e=env(P({done:210}),'2027-01-11T08:00'), s=e.tools(); A(Math.abs(s.target-231)<=1&&s.k.on==='2027-01-11','an older plan, on time, keeps its share: '+s.target); }
{ const e=env(P({done:231}),'2027-01-11T08:00'), s=e.tools(); A(s.done>=s.target,'an older plan, already done today, stays done'); }
{ const e=env(P({done:220}),'2027-01-11T08:00'), s=e.tools(); A(Math.abs(s.target-231)<=1,'an older plan, half way through today, ends where it would: '+s.target); }
{ const e=env(P({done:300}),'2027-03-01T08:00'), s=e.tools(); A(s.target===604,'after the last day all that is left is asked for'); }
{ const e=env(P(),'2027-01-01T08:00'); let s; for(let d=1;d<=30;d++){ const day='2027-01-'+String(d).padStart(2,'0'); e.go(day+'T21:00'); s=e.tools(); e.mem.khatma.done=s.target; } A(e.mem.khatma.done===604,'thirty days, each done: page '+e.mem.khatma.done); }
{ const e=env(P({days:30}),'2027-01-01T08:00'); let s; for(const d of [1,2,5,9,10,20,25,30]){ e.go('2027-01-'+String(d).padStart(2,'0')+'T21:00'); s=e.tools(); e.mem.khatma.done=s.target; } A(e.mem.khatma.done===604,'many missed days, still ends on time: page '+e.mem.khatma.done); }
{ const e=env(P(),'2027-01-01T23:58'); e.tools(); e.mem.khatma.done=10; const t1=e.tools().target; e.go('2027-01-02T00:03'); const s=e.tools(); A(t1===21&&s.k.at===10&&s.target===31,'midnight starts a new share from where he is: '+s.target); }
{ let bad=0,n=0; for(const start of [1,50,300,604]) for(const days of [7,10,15,30,60]) for(const day of [0,1,5,6,9,20,45,80]) for(const done of [start-1,start+3,start+40,300,604]) for(const on of [undefined,'2027-01-01']) { if(done<start-1||done>604) continue;
    const plan=P({start,days,done,...(on?{on,at:start-1}:{})}), now=new Date(2027,0,1+day,9); const x=env(plan,now),y=env(plan,now),s=x.tools(),r=y.reader(); n++; if(s.target!==r.target||JSON.stringify(x.mem)!==JSON.stringify(y.mem)||s.target>604||s.target<s.k.at) bad++; }
  A(!bad,'both readers agree in '+n+' plans'+(bad?', not in '+bad:'')); }
A(env(null,'2027-01-01T08:00').tools()===null,'no plan, nothing');
process.exit(ok?0:1);
