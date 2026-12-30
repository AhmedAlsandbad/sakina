// Ramadan page: a slow answer for an earlier city never replaces the city picked after it,
// and the chosen city goes into the address. Standalone (no harness needed).
const fs=require('fs'), path=require('path'), vm=require('vm');
const ROOT=path.join(__dirname,'../..');
function mk(id){ const h={}; return {id,textContent:'',innerHTML:'',value:'',hidden:false,dataset:{},classList:{add(){},remove(){},toggle(){}},
  addEventListener(t,f){(h[t]=h[t]||[]).push(f)}, fire(t){(h[t]||[]).forEach(f=>f({target:this}))}, querySelectorAll(){return []}, querySelector(){return null},
  closest(){return null}, setAttribute(){}, insertAdjacentHTML(){}, appendChild(){}, remove(){}}; }
function env(search){
  const els={}; const g=id=>els[id]||(els[id]=mk(id));
  ['ramadanApp','rmStatus','rmTimes','rmCity','rmCityLink','rmJuz','rmBar','rmSum','rmToday','rmReset'].forEach(g);
  const replaced=[];
  const fetch=url=>{ const lat=+(/latitude=([\d.]+)/.exec(url)||[])[1]; const doha=Math.abs(lat-25.31)<0.01;
    const body={code:200,data:{timings:{Fajr:'05:00',Sunrise:'06:20',Dhuhr:'12:00',Asr:'15:00',Maghrib:'17:30',Isha:'19:00',Imsak:'04:50'},date:{hijri:{day:'21',year:'1448',month:{number:7,ar:'رجب',en:'Rajab'}}}}};
    return new Promise(r=>setTimeout(()=>r({ok:true,status:200,json:()=>Promise.resolve(body)}),doha?60:5)); };
  const ctx={document:{getElementById:id=>els[id]||null,documentElement:{lang:'ar'},addEventListener(){},hidden:false},window:{},
    localStorage:{getItem:()=>null,setItem(){}},location:{search,href:'https://sakinaquran.net/ramadan/'+search,pathname:'/ramadan/',hash:''},
    history:{state:null,replaceState:(s,t,u)=>replaced.push(u)},URL,URLSearchParams,Intl,Date,Math,JSON,Promise,setTimeout,clearTimeout,fetch,console};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT,'ramadan.js'),'utf8'),ctx);
  return {els,replaced};
}
let fails=0; const A=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
(async()=>{
  const e=env('?city=doha');
  e.els.rmCity.value='makkah'; e.els.rmCity.fire('change');
  await new Promise(r=>setTimeout(r,150));
  A(/مكة/.test(e.els.rmStatus.textContent) && !/الدوحة/.test(e.els.rmStatus.textContent),'slow Doha answer does not replace Makkah ('+e.els.rmStatus.textContent+')');
  A(e.replaced.some(u=>/city=makkah/.test(u)),'address follows the picked city');
  process.exit(fails?1:0);
})();
