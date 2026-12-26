"""Phone home LCP probe (release QA): logs every LCP entry, headline/scene mutations
and the headline's opacity chain over time, under Lighthouse-like phone throttling."""
import json, sys
from playwright.sync_api import sync_playwright
url = sys.argv[1]; out = sys.argv[2]
JS = r"""
window.__log=[];const L=(k,v)=>__log.push([Math.round(performance.now()),k,v]);
new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.nodeType===1&&(n.id==='hubScene'||(n.classList&&n.classList.contains('scene-title'))||n.id==='main'||n.tagName==='SCRIPT'))L('parsed',(n.id||n.className||n.tagName)+' '+(n.tagName==='SCRIPT'?(n.src||n.textContent.slice(0,40)):''));}))).observe(document,{childList:true,subtree:true});
try{new PerformanceObserver(l=>l.getEntries().forEach(e=>L('long',{t:Math.round(e.startTime),d:Math.round(e.duration),a:(e.attribution||[]).map(x=>x.containerSrc||x.name).join(',')}))).observe({type:'longtask',buffered:true});}catch(e){}

new PerformanceObserver(l=>l.getEntries().forEach(e=>L('lcp',{t:Math.round(e.startTime),size:e.size,el:e.element?(e.element.tagName+'.'+e.element.className+' '+(e.element.textContent||'').slice(0,40)):'',url:e.url}))).observe({type:'largest-contentful-paint',buffered:true});
new PerformanceObserver(l=>l.getEntries().forEach(e=>L('paint',e.name+' '+Math.round(e.startTime)))).observe({type:'paint',buffered:true});
document.addEventListener('DOMContentLoaded',()=>{
  const sc=document.getElementById('hubScene'),t=sc&&sc.querySelector('.scene-title');
  if(t)new MutationObserver(m=>L('title',t.textContent.slice(0,40)+' |'+t.className)).observe(t,{childList:true,subtree:true,characterData:true,attributes:true});
  if(sc)new MutationObserver(m=>m.forEach(x=>L('scene',x.attributeName+'='+sc.getAttribute(x.attributeName)))).observe(sc,{attributes:true});
  new MutationObserver(m=>m.forEach(x=>L('html',x.attributeName+'='+document.documentElement.getAttribute(x.attributeName)))).observe(document.documentElement,{attributes:true});
  const chk=()=>{if(!t)return;let e=t,o=[];while(e&&e!==document.body){const c=getComputedStyle(e);if(c.opacity!=='1'||c.visibility!=='visible'||c.display==='none'||c.contentVisibility==='hidden')o.push(e.tagName+'.'+(e.className||'').toString().slice(0,30)+' op='+c.opacity+' vis='+c.visibility+' d='+c.display);e=e.parentElement}
    const r=t.getBoundingClientRect();L('chk',{op:o.join(' / '),font:getComputedStyle(t).fontFamily.slice(0,30),fs:getComputedStyle(t).fontSize,rect:[Math.round(r.top),Math.round(r.height)],fonts:document.fonts.status,sheets:document.styleSheets.length});};
  chk();[300,800,1500,2500,3500,4500,5500,6500,7500].forEach(d=>setTimeout(chk,d));
  document.fonts.addEventListener('loadingdone',e=>L('fonts',e.fontfaces.map(f=>f.family+' '+f.weight).join(',')));
});
"""
with sync_playwright() as p:
    b = p.chromium.launch()
    res = []
    for run in range(2):
        ctx = b.new_context(viewport={"width":412,"height":823}, device_scale_factor=1.75, is_mobile=True, has_touch=True, locale="ar", timezone_id="UTC")
        pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
        cdp.send("Network.enable"); cdp.send("Network.emulateNetworkConditions", {"offline":False,"latency":150,"downloadThroughput":1.6*1024*1024/8,"uploadThroughput":750*1024/8})
        cdp.send("Emulation.setCPUThrottlingRate", {"rate":4})
        pg.add_init_script(JS)
        reqs = []
        pg.on("requestfinished", lambda r: reqs.append([r.url[-60:], round(r.timing.get("responseEnd", 0))]))
        pg.goto(url, wait_until="load"); pg.wait_for_timeout(9000)
        res.append({"log": pg.evaluate("window.__log"), "reqs": reqs[:60]})
        ctx.close()
    b.close()
json.dump(res, open(out, "w"), indent=1, ensure_ascii=False)
for r in res:
    for row in r["log"]:
        if row[1] in ("lcp","paint","title","fonts","parsed","long") or (row[1]=="chk"): print(row)
    print("----")
