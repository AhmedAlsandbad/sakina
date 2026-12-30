// Memorization quiz: one right answer per question (repeated ayahs) and no question twice in a session.
const fs=require('fs'), path=require('path'), vm=require('vm');
const {makeEnv}=require('./harness.js');
const ROOT=path.join(__dirname,'../..');
process.env.ROOT='quizApp';
const e=makeEnv('2027-01-02T10:00:00',{},'ar');
e.ctx.fetch=u=>{const f=path.join(ROOT,u.replace(/^\//,'')); const ok=fs.existsSync(f); return Promise.resolve({ok,status:ok?200:404,json:()=>Promise.resolve(JSON.parse(fs.readFileSync(f,'utf8')))});};
let src=fs.readFileSync(path.join(ROOT,'quiz.js'),'utf8');
const end=src.lastIndexOf('})();');
src=src.replace('function renderQuestion(q) {','function renderQuestion(q) { window.__last=q;');
src=src.slice(0,end+40)+'';
src=src.slice(0,src.lastIndexOf('})();'))+'window.__q={makeQuestion:makeQuestion,boundsFor:boundsFor,norm2:typeof norm2==="function"?norm2:norm,start:start,answer:answer};\n})();\n';
vm.runInNewContext(src,e.ctx);
const Q=e.ctx.window.__q; let fails=0; const A=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
const N=s=>Q.norm2(s).replace(/[ٱإأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
const surah=n=>{const a=JSON.parse(fs.readFileSync(path.join(ROOT,'quran-text/'+String(n).padStart(3,'0')+'.json'),'utf8')).ayahs; if(n!==1&&n!==9) a[0]=a[0].replace(/^بِسْمِ [^ ]+ [^ ]+ [^ ]+\s*/,''); return a;};
(async()=>{
  const k=surah(109); let hit=0, lastQ='';
  for(let t=0;t<20;t++){ const q=await Q.makeQuestion('surah','next',{s:109,a:2,mode:'next'},Q.boundsFor('surah',{surah:109})); lastQ=q.q;
    if(q.options.some(o=>N(o)===N(k[5]))) hit++; }
  A(hit===0,'al-Kafirun ayah 3: ayah 6 never offered as an option (20 draws)');
  A(/٣/.test(lastQ),'al-Kafirun ayah 3: question names the ayah ('+lastQ+')');
  let bad=0; for(let t=0;t<30;t++){ const q=await Q.makeQuestion('all','which',{s:77,a:14,mode:'which'},Q.boundsFor('all',{})); if(q.options.some(o=>/المطففين/.test(o))) bad++; }
  A(bad===0,'which surah, 77:15: al-Mutaffifin (83:10, same ayah) never offered');
  bad=0; for(let t=0;t<30;t++){ const q=await Q.makeQuestion('all','which',{s:26,a:203,mode:'which'},Q.boundsFor('all',{})); if(q.options.some(o=>/الصافات/.test(o))) bad++; }
  A(bad===0,'which surah, 26:204: as-Saffat (37:176, same ayah) never offered');
  const rep=JSON.parse(fs.readFileSync(path.join(ROOT,'quiz-repeats.json'),'utf8')).groups;
  const idx={}; rep.forEach(g=>g.forEach(o=>idx[o[0]+':'+o[1]]=g));
  let checked=0, amb=0;
  for(let s=1;s<=114;s++){ const ay=surah(s); for(let a=1;a<ay.length-1;a++){ const g=idx[s+':'+(a+1)]; if(!g) continue;
    const q=await Q.makeQuestion('surah','next',{s,a,mode:'next'},Q.boundsFor('surah',{surah:s})); checked++;
    const alts=g.filter(o=>!(o[0]===s&&o[1]===a+1)).map(o=>surah(o[0])[o[1]]).filter(Boolean).filter(t=>N(t)!==N(q.answer));
    if(q.options.some(o=>alts.some(t=>N(t)===N(o)))) { amb++; console.log('  second right answer at',s+':'+(a+1)); } } }
  A(amb===0,'every repeated ayah in the Quran ('+checked+' next-ayah questions): no second right answer');
  // complete the ayah: an ayah starting with the same words never lends its ending as an option
  let camb=0, cn=0; const surs=[26,37,55,56,77].concat(Array.from({length:37},(_,i)=>78+i));
  for(const s2 of surs){ const ay=surah(s2); for(let a=1;a<ay.length;a++){ const w=ay[a].split(/\s+/); if(w.length<4) continue;
    const q=await Q.makeQuestion('surah','complete',{s:s2,a,mode:'complete'},Q.boundsFor('surah',{surah:s2})); cn++;
    const keep=q.prompt.replace(/ …$/,'').split(/\s+/).length, head=N(w.slice(0,keep).join(' '));
    const alts=[]; ay.forEach((t,i)=>{ if(i===a) return; const tw=t.split(/\s+/); if(tw.length>keep && N(tw.slice(0,keep).join(' '))===head) alts.push(N(tw.slice(keep).join(' '))); });
    if(q.options.some(o=>N(o)!==N(q.answer) && alts.indexOf(N(o))>=0)) { camb++; console.log('  second ending at',s2+':'+(a+1)); } } }
  A(camb===0,'complete the ayah ('+cn+' questions in juz 30 and surahs 26, 37, 55, 56, 77): no second right ending');
  // al-Kawthar, 5 next-ayah questions: never the same question twice
  e.root.querySelector=sel=>sel==='.quiz-feedback'?{set innerHTML(v){e.root.innerHTML=e.root.innerHTML+v;}}:null;
  const seen=[]; e.ctx.window.__last=null; Q.start({scope:'surah',surah:108,mode:'next',count:5,juz:30});
  for(let i=0;i<6;i++){ await new Promise(r=>setTimeout(r,30)); const q=e.ctx.window.__last; if(!q) break; e.ctx.window.__last=null;
    seen.push(q.meta.a); Q.answer(q,{textContent:q.answer}); const nx=e.ctx.document.getElementById('quizNext'); if(!nx) break; nx.click(); }
  A(seen.length>=1 && new Set(seen).size===seen.length,'al-Kawthar: no question twice in a session (asked '+seen.length+': '+seen.join(',')+')');
  A(/quiz-score/.test(e.root.innerHTML),'al-Kawthar: session ends with the result once different questions run out');
  process.exit(fails?1:0);
})().catch(x=>{console.log('FAIL threw',x&&x.stack);process.exit(1);});
