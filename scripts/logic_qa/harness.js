// Minimal DOM + fixed-clock harness for logic checks of the page scripts (no browser needed).
const fs=require('fs'), vm=require('vm');
function makeEnv(nowIso, ls, lang){
  const RealDate=Date; let now=new RealDate(nowIso).getTime();
  class FDate extends RealDate{constructor(...a){ if(a.length) super(...a); else super(now);} static now(){return now;}}
  const store=Object.assign({},ls||{});
  const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]},key:i=>Object.keys(store)[i],get length(){return Object.keys(store).length}};
  const els={}; const docL={};
  function el(id){ if(!els[id]) els[id]={id,innerHTML:'',textContent:'',value:'',dataset:{},hidden:false,h:{},
    addEventListener(t,f){(this.h[t]=this.h[t]||[]).push(f)}, click(){(this.h.click||[]).forEach(f=>f({currentTarget:this}))},
    querySelectorAll(){return []}, querySelector(){return null}, focus(){}, scrollIntoView(){}, setAttribute(){}, getAttribute(){return null}, classList:{add(){},remove(){},toggle(){}} }; return els[id]; }
  const root=el(process.env.ROOT||'wirdApp'); let _ih='';
  Object.defineProperty(root,'innerHTML',{get(){return _ih},set(v){_ih=v; for(const k in els) if(k!==root.id) delete els[k];}});
  const document={getElementById:id=>{ if(id===root.id) return root; return root.innerHTML.includes('id="'+id+'"')?el(id):null;},
    documentElement:{lang:lang||'ar',dataset:{}}, visibilityState:'visible',
    addEventListener(t,f){(docL[t]=docL[t]||[]).push(f)}, querySelector(){return null}, querySelectorAll(){return []}, createElement(){return el('x'+Math.random())}};
  const winL={};
  const window={addEventListener(t,f){(winL[t]=winL[t]||[]).push(f)}, matchMedia:()=>({matches:false})};
  const ctx={window,document,localStorage,Date:FDate,navigator:{},matchMedia:()=>({matches:false}),console,Math,JSON,Promise,setTimeout,location:{pathname:'/',search:'',hash:''},history:{replaceState(){}}};
  ctx.self=ctx; window.localStorage=localStorage; window.document=document;
  return {ctx,store,root,el,setNow:i=>{now=new RealDate(i).getTime()},fire:t=>{(docL[t]||[]).forEach(f=>f());(winL[t]||[]).forEach(f=>f())}};
}
module.exports={makeEnv,run(file,env){vm.runInNewContext(fs.readFileSync(file,'utf8'),env.ctx,{filename:file});}};
