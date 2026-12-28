"""A slow phone (6x slower, slow 4G): the site's own page with the scenery and without it. Three runs each, the middle one is told."""
import sys, json, statistics as st; from playwright.sync_api import sync_playwright
B, O, WHO = sys.argv[1:4]; OBS = "window.M={cls:0,lcp:0,long:0};new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){M.cls+=e.value;(M.s=M.s||[]).push([+e.value.toFixed(4),...Math.round(e.startTime),e.sources.map(q=>(q.node&&(q.node.id||q.node.className||q.node.nodeName)||'')+' '+Math.round(q.previousRect.top)+'>'+Math.round(q.currentRect.top)+' h'+Math.round(q.previousRect.height)+'>'+Math.round(q.currentRect.height)).join(' | ')])}})).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>M.lcp=e.startTime)).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>M.long+=Math.max(0,e.duration-50))).observe({type:'longtask',buffered:true});"
FR = "async()=>{const f=[];let t=performance.now(),run=true;const tick=n=>{f.push(n-t);t=n;run&&requestAnimationFrame(tick)};requestAnimationFrame(tick);const H=document.documentElement.scrollHeight;for(let y=0;y<Math.min(H,4200);y+=28){scrollTo({top:y,behavior:'instant'});await new Promise(r=>requestAnimationFrame(r))}run=false;f.sort((a,b)=>a-b);return[f[f.length>>1],f[Math.floor(f.length*.95)]]}"
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for page in WHO.split(","):
        for w in ("with", "without"):
            runs = []
            for _ in range(3):
                c = b.new_context(viewport={"width": 412, "height": 823}, device_scale_factor=1.75, is_mobile=True, has_touch=True, locale="ar"); c.add_init_script(OBS); p = c.new_page(); s = c.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 6}); s.send("Network.enable"); s.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200000, "uploadThroughput": 90000})
                if w == "without": p.route("**/world.*", lambda r: r.abort())
                p.goto(f"{B}/preview/site/{page}.html?t=570&theme=light", wait_until="load"); p.wait_for_timeout(3500); m = p.evaluate("M"); s.send("Emulation.setCPUThrottlingRate", {"rate": 4}); f = p.evaluate(FR); m["cls2"] = p.evaluate("M.cls"); runs.append([round(m["lcp"]), round(m["cls"], 4), round(m["long"]), round(f[0], 1), round(f[1], 1), round(m["cls2"], 4), sorted(m.get("s", []), key=lambda q: -q[0])[:7]]); c.close()
            runs.sort(key=lambda r: r[0]); res[page + " " + w] = dict(zip(["lcp", "cls", "blocking", "frame", "frame95", "cls_after_scroll", "shifts"], runs[1]))
    b.close()
print(json.dumps(res, ensure_ascii=False, indent=1))
