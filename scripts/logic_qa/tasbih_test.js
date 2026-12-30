// Tasbih page: a second tab can't wipe counts; undo after a goal, across after-prayer steps,
// and on the right dhikr; a lower goal closes the round; Space on another button is not a tap.
const fs=require('fs'), path=require('path'), vm=require('vm');
const ROOT=path.join(__dirname,'../..');
const shared={};
function el(){ const h={}; return {textContent:'',innerHTML:'',style:{},dataset:{},hidden:false,offsetWidth:1,classList:{add(){},remove(){},toggle(){},contains(){return false}},
  setAttribute(){}, focus(){}, addEventListener(t,f){(h[t]=h[t]||[]).push(f)}, fire(t,e){(h[t]||[]).forEach(f=>f(e||{}))}, querySelectorAll(){return []}, querySelector(){return null}}; }
function tab(){
  const sels={}; const root=el(); const rootH={};
  root.querySelector=s=>sels[s]||(sels[s]=el()); root.querySelectorAll=()=>[];
  root.addEventListener=(t,f)=>{(rootH[t]=rootH[t]||[]).push(f)};
  const docH={}, winH={};
  const ls={getItem:k=>k in shared?shared[k]:null,setItem:(k,v)=>{shared[k]=String(v)}};
  const ctx={document:{getElementById:id=>id==='tasbihApp'?root:null,documentElement:{lang:'ar',dataset:{}},addEventListener:(t,f)=>{(docH[t]=docH[t]||[]).push(f)}},
    window:{addEventListener:(t,f)=>{(winH[t]=winH[t]||[]).push(f)}},localStorage:ls,navigator:{},location:{pathname:'/tasbih/',href:'https://x/tasbih/'},Date,Math,JSON,console,Array,String,Object};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT,'tasbih.js'),'utf8'),ctx);
  const tapBtn=sels['#tbTap'];
  const click=(attrs)=>{ const b=Object.assign({dataset:{}},attrs); rootH.click.forEach(f=>f({target:{closest:()=>b}})); };
  return {tap:()=>tapBtn.fire('click'), click, S:()=>JSON.parse(shared['sakina:tasbih']), key:(target)=>docH.keydown.forEach(f=>f({code:'Space',key:' ',target,preventDefault(){}}))};
}
let fails=0; const A=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const b=tab(); const a=tab(); for(let i=0;i<12;i++) a.tap();
b.click({id:'tbVib'}); /* b was opened before the 12 taps */
A(a.S().count===12 && a.S().total===12,'second tab changing vibration keeps the 12 taps (count '+a.S().count+')');
a.tap(); A(a.S().total===13,'first tab keeps counting from the saved total');
// undo after reaching the goal (33)
for(const k in shared) delete shared[k];
const c=tab(); for(let i=0;i<33;i++) c.tap(); A(c.S().count===0,'33 closes the round'); c.click({id:'tbUndo'}); A(c.S().count===32,'undo after the goal goes back to 32 (got '+c.S().count+')');
// after-prayer: 33 subhanallah, 6 alhamdulillah, change goal, undo -> alhamdulillah 5, subhanallah 33
for(const k in shared) delete shared[k];
const d=tab(); d.click({id:'tbSeq'}); for(let i=0;i<39;i++) d.tap();
d.click({dataset:{t:'100'}}); d.click({id:'tbUndo'});
const s=d.S(); A(s.byDhikr['سبحان الله']===33 && s.byDhikr['الحمد لله']===5,'undo takes from al-hamdu lillah, not subhan Allah ('+JSON.stringify(s.byDhikr)+')');
A(s.seq===1 && s.count===5,'undo returns to the al-hamdu lillah step at 5');
// lower goal than count
for(const k in shared) delete shared[k];
const e=tab(); e.click({dataset:{t:'100'}}); for(let i=0;i<65;i++) e.tap(); e.click({dataset:{t:'33'}}); A(e.S().count===0,'65 then goal 33 does not show 65 of 33');
// same dhikr pressed again keeps the count
for(const k in shared) delete shared[k];
const f=tab(); for(let i=0;i<5;i++) f.tap(); f.click({dataset:{p:'0'}}); A(f.S().count===5,'pressing the chosen dhikr again keeps its count');
// space on the vibration button is not a tap
const before=f.S().total; f.key({tagName:'BUTTON',closest:()=>({})}); A(f.S().total===before,'Space on another button adds nothing');
process.exit(fails?1:0);
