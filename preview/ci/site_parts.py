def page(b, theme="light", mins=600, w=402, h=874, **k):
    c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 900 else 1, has_touch=w < 900, locale="ar", timezone_id="Asia/Dubai", service_workers="block", **k); c.add_init_script(init(theme, mins)); return c.new_page()
def settle(p, y=None):
    p.wait_for_timeout(3200)
    if y is not None: p.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); p.wait_for_timeout(1500)
def part_shots(pw, theme):
    b = pw.webkit.launch()
    for m in ((330, 600, 1010) if theme == "light" else (1075, 1290)):
        p = page(b, theme, m); p.goto(A + "/", wait_until="load"); settle(p)
        H = p.evaluate("document.documentElement.scrollHeight")
        for i, y in enumerate(range(0, min(H, 4400), 790)): p.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); p.wait_for_timeout(900 if i else 200); p.screenshot(path=f"{O}/site-home-{theme}-{m}-{i}.jpg", type="jpeg", quality=80)
        p.context.close()
    for w, h in ((320, 640), (1280, 900)):
        p = page(b, theme, 600 if theme == "light" else 1290, w, h); p.goto(A + "/", wait_until="load"); settle(p)
        y = p.evaluate("document.querySelector('#stationsHeading').getBoundingClientRect().top+scrollY-120"); p.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); p.wait_for_timeout(900); p.screenshot(path=f"{O}/site-home-{theme}-w{w}.jpg", type="jpeg", quality=80); p.context.close()
    b.close()
def part_test(pw, eng):
    out = open(f"{O}/site-test-{eng}.txt", "w"); errs = []
    def ok(n, v, x=""): out.write(("ok   " if v else "FAIL ") + n + (" " + str(x) if x != "" and not v else "") + "\n"); out.flush()
    b = getattr(pw, eng).launch(); p = page(b, "light", 0); p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto(A + "/", wait_until="load"); settle(p); ev = p.evaluate
    ok("scenery on the radio tab", ev("!!document.querySelector('.wpg:not([hidden]) .wtop svg')&&document.documentElement.classList.contains('wp-home')"))
    ok("no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"))
    ok("ayah text as served", ev("document.querySelector('#ayahDayText').textContent.trim().length>10"))
    ok("dial + tools inside the radio", ev("(()=>{const c=document.querySelector('.wradio .wbody').getBoundingClientRect();return['#onAir','#tuner','.tuner-panel'].every(q=>{const r=document.querySelector(q).getBoundingClientRect();return r.top>=c.top-1&&r.bottom<=c.bottom+1&&r.left>=c.left&&r.right<=c.right})})()"))
    ok("nothing pressable covered", ev("(()=>{const bad=[];for(const e of document.querySelectorAll('#v-radio a[href],#v-radio button')){if(!e.offsetParent)continue;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(r.left<0||r.right>innerWidth)continue;if(q&&!e.contains(q)&&!q.contains(e))bad.push((e.id||e.className||e.textContent.trim().slice(0,20))+'<'+(q.id||q.className))}window.BAD=bad;return !bad.length})()"), ev("window.BAD"))
    if eng == "webkit":
        ev("document.querySelector('.oa-go').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(500); p.click(".oa-go")
        try: p.wait_for_selector("#onAir[data-state=live]", timeout=20000); ok("a station plays", True)
        except Exception: ok("a station plays", False, ev("document.querySelector('#onAir').outerHTML.slice(0,200)"))
        p.wait_for_timeout(900); ok("one radio, with change and volume", p.is_visible("#radioNext") and p.is_visible("#radioVolumeBtn") and not p.is_visible("#heroTitle")); ok("dial lit", ev("document.querySelector('.wradio').classList.contains('live')")); p.screenshot(path=f"{O}/site-play.jpg", type="jpeg", quality=80)
        t = ev("document.querySelector('#heroTitle').textContent"); p.click("#radioNext"); p.wait_for_timeout(2500); ok("change station", ev("document.querySelector('#heroTitle').textContent") != t)
        for s in ("[role=group] button", ): pass
        p.wait_for_timeout(3000); ev("(document.querySelector('.oa-go')).click()"); p.wait_for_timeout(900); ok("stop", ev("[...document.querySelectorAll('audio')].every(a=>a.paused||a.muted)"))
    for t in ("quran", "ruqyah", "adhkar", "prayer"):
        ev("t=>{location.hash='#'+t}", t); p.wait_for_timeout(1300); ok(t + " as it was", ev("document.querySelector('.wpg').hidden&&!document.documentElement.classList.contains('wp-home')")); p.screenshot(path=f"{O}/site-{eng}-tab-{t}.jpg", type="jpeg", quality=70)
    ev("location.hash='#radio'"); p.wait_for_timeout(1300); ok("back on the radio tab", ev("!document.querySelector('.wpg').hidden&&document.querySelector('.wpg .wtop svg')!==null"))
    p2 = page(b, "dark", 1290, reduced_motion="reduce"); p2.goto(A + "/", wait_until="load"); settle(p2); ok("still with reduced motion", p2.evaluate("document.getAnimations().filter(a=>a.effect.target&&a.effect.target.closest('.wscene')&&a.playState==='running').length===0"))
    ok("no page errors", not errs, errs[:4]); b.close(); out.close()
OBS = "window.M={cls:0,lcp:0,long:0,s:[]};new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){M.cls+=e.value;M.s.push([+e.value.toFixed(4),Math.round(e.startTime),e.sources.map(q=>(q.node&&(q.node.id||q.node.className||q.node.nodeName)||'')+' '+Math.round(q.previousRect.top)+'>'+Math.round(q.currentRect.top)).join(' | ')])}})).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>M.lcp=e.startTime)).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>M.long+=Math.max(0,e.duration-50))).observe({type:'longtask',buffered:true})"
FR = "async()=>{const f=[];let t=performance.now(),run=true;const tick=n=>{f.push(n-t);t=n;run&&requestAnimationFrame(tick)};requestAnimationFrame(tick);const H=document.documentElement.scrollHeight;for(let y=0;y<Math.min(H,4200);y+=28){scrollTo({top:y,behavior:'instant'});await new Promise(r=>requestAnimationFrame(r))}run=false;f.sort((a,b)=>a-b);return[f[f.length>>1],f[Math.floor(f.length*.95)]]}"
def part_perf(pw, path="/"):
    B = serve(OLD); b = pw.chromium.launch(); res = {}; runs = {"new": [], "main": []}
    for _ in range(4):
        for n, base in (("new", A), ("main", B)):
            p = page(b, "light", 0, 412, 823, is_mobile=True); p.add_init_script(OBS); s = p.context.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 4}); s.send("Network.enable"); s.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200000, "uploadThroughput": 90000})
            p.goto(base + path, wait_until="load"); p.wait_for_timeout(6000); m = p.evaluate("M"); f = p.evaluate(FR); runs[n].append([round(m["lcp"]), round(m["cls"], 4), round(m["long"]), round(f[0], 1), round(f[1], 1), sorted(m["s"], key=lambda q: -q[0])[:4]]); p.context.close()
    for n, r in runs.items(): res[n] = dict(lcp=st.median(x[0] for x in r), cls=st.median(x[1] for x in r), blocking=st.median(x[2] for x in r), frame=st.median(x[3] for x in r), frame95=st.median(x[4] for x in r), shifts=r[0][5])
    b.close(); print(json.dumps(res, ensure_ascii=False, indent=1))
