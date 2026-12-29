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
    import time; t0 = time.time()
    try: p.wait_for_selector(".wpg:not([hidden]) .wtop svg", state="attached", timeout=6000)
    except Exception: pass
    out.write("info drawn after settle +%.1fs %s\n" % (time.time() - t0, ev("[performance.getEntriesByType('resource').filter(r=>/scenery/.test(r.name)).map(r=>r.name.slice(-22)+' '+Math.round(r.responseEnd)),Math.round(performance.now()),document.querySelector('.wtop')&&document.querySelector('.wtop').getBoundingClientRect().top]")))
    ok("scenery on the radio tab", ev("!!document.querySelector('.wpg:not([hidden]) .wtop svg')&&document.documentElement.classList.contains('wp-home')"))
    ok("no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"))
    ok("ayah text as served", ev("document.querySelector('#ayahDayText').textContent.trim().length>10"))
    ok("dial + tools inside the radio", ev("(()=>{const c=document.querySelector('.wradio .wbody').getBoundingClientRect();return['#onAir','#tuner','.tuner-panel'].every(q=>{const r=document.querySelector(q).getBoundingClientRect();return r.top>=c.top-1&&r.bottom<=c.bottom+1&&r.left>=c.left&&r.right<=c.right})})()"))
    ok("nothing pressable covered", ev("(()=>{const bad=[];for(const e of document.querySelectorAll('#v-radio a[href],#v-radio button')){if(!e.offsetParent)continue;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(r.left<0||r.right>innerWidth)continue;if(q&&!e.contains(q)&&!q.contains(e))bad.push((e.id||e.className||e.textContent.trim().slice(0,20))+'<'+(q.id||q.className))}window.BAD=bad;return !bad.length})()"), ev("window.BAD"))
    if eng == "webkit":
        ev("document.querySelector('.oa-go').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(500); p.click(".oa-go")
        try: p.wait_for_selector("#onAir[data-state=live]", timeout=20000); ok("a station plays", True)
        except Exception: ok("a station plays", False, ev("document.querySelector('#onAir').outerHTML.slice(0,200)"))
        p.wait_for_timeout(900); ok("one radio, with change and volume", p.is_visible("#radioNext") and p.is_visible("#radioVolumeBtn") and not p.is_visible("#heroTitle")); out.write("info "+str(ev("['.wbody','#onAir','#hero','#tuner','.tuner-panel'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return q+' '+Math.round(r.top)+'-'+Math.round(r.bottom)})"))+"\n"); p.wait_for_timeout(700); ok("all still inside the radio", ev("(()=>{const c=document.querySelector('.wradio .wbody').getBoundingClientRect();return['#onAir','#tuner','.tuner-panel'].every(q=>{const r=document.querySelector(q).getBoundingClientRect();return r.top>=c.top-1&&r.bottom<=c.bottom+1&&r.left>=c.left&&r.right<=c.right})})()")); ok("dial lit", ev("document.querySelector('.wradio').classList.contains('live')")); p.screenshot(path=f"{O}/site-play.jpg", type="jpeg", quality=80)
        t = ev("document.querySelector('#heroTitle').textContent"); p.click("#radioNext"); p.wait_for_timeout(2500); ok("change station", ev("document.querySelector('#heroTitle').textContent") != t)
        for s in ("[role=group] button", ): pass
        p.wait_for_timeout(3000); ev("(document.querySelector('.oa-go')).click()"); p.wait_for_timeout(900); ok("inside after stopping", ev("(()=>{const c=document.querySelector('.wradio .wbody').getBoundingClientRect();return['#onAir','#tuner','.tuner-panel'].every(q=>{const r=document.querySelector(q).getBoundingClientRect();return r.top>=c.top-1&&r.bottom<=c.bottom+1&&r.left>=c.left&&r.right<=c.right})})()")); ok("stop", ev("[...document.querySelectorAll('audio')].every(a=>a.paused||a.muted)"))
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
def part_gap(pw):
    B = serve(OLD); b = pw.webkit.launch()
    for n, base in (("new", A), ("main", B)):
        p = page(b, "light", 600); p.goto(base + "/", wait_until="load"); settle(p)
        for y in (1200, 1580, 1580): p.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); p.wait_for_timeout(1200)
        p.screenshot(path=f"{O}/site-gap-{n}.jpg", type="jpeg", quality=80)
        print(n, p.evaluate("(()=>{const e=document.querySelector('#ayahDay'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return[r.top,r.height,c.opacity,c.filter,c.visibility,c.contentVisibility,e.className,e.hidden,document.querySelector('#ayahDayText').textContent.slice(0,60),getComputedStyle(document.querySelector('#ayahDayText')).webkitMaskImage]})()"))
        p.wait_for_timeout(2500); p.screenshot(path=f"{O}/site-gap-{n}-late.jpg", type="jpeg", quality=80); print(p.evaluate("getComputedStyle(document.querySelector('#ayahDay')).opacity"))
    b.close()

PG = {"reciters": "/reciters/", "ramadan": "/ramadan/", "khatma": "/weekly-wird/", "quiz": "/memorization-quiz/"}
def part_pages(pw, theme):
    b = pw.webkit.launch()
    for n, u in PG.items():
        for w, h, m in ((402, 874, 600 if theme == "light" else 1290), (402, 874, 1005 if theme == "light" else 1080), (1280, 900, 600 if theme == "light" else 1290)):
            p = page(b, theme, m, w, h); p.goto(A + u, wait_until="load"); settle(p); p.screenshot(path=f"{O}/site-{n}-{theme}-{w}-{m}-0.jpg", type="jpeg", quality=80)
            if w < 900 and m in (600, 1290):
                p.evaluate("scrollTo({top:780,behavior:'instant'})"); p.wait_for_timeout(1300); p.screenshot(path=f"{O}/site-{n}-{theme}-{w}-{m}-1.jpg", type="jpeg", quality=80)
                p.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})"); p.wait_for_timeout(1300); p.screenshot(path=f"{O}/site-{n}-{theme}-{w}-{m}-2.jpg", type="jpeg", quality=80)
            p.context.close()
    b.close()
def part_ptest(pw, eng):
    B = serve(OLD); out = open(f"{O}/site-ptest-{eng}.txt", "w"); b = getattr(pw, eng).launch()
    def ok(n, v, x=""): out.write(("ok   " if v else "FAIL ") + n + (" " + str(x) if x != "" and not v else "") + "\n"); out.flush()
    for n, u in PG.items():
        try:
            errs = []; p = page(b, "light", 600); p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + u, wait_until="load"); settle(p); ev = p.evaluate
            q = page(b, "light", 600); q.goto(B + u, wait_until="load"); settle(q); T = "document.querySelector('main').innerText.replace(/[\\s\\d٠-٩:]+/g,' ')"
            ok(n + " picture drawn", ev("!!document.querySelector('.wtop svg')")); ok(n + " same words as main", ev(T) == q.evaluate(T), (len(ev(T)), len(q.evaluate(T)))); ok(n + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"))
            ok(n + " nothing covered", ev("(()=>{const bad=[];for(const e of document.querySelectorAll('header a,header button,main a[href],main button,main select')){if(!e.offsetParent)continue;if(bad.length>5)break;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,q=document.elementFromPoint(x,r.top+r.height/2);if(x<0||x>innerWidth||r.width<2)continue;if(q&&!e.contains(q)&&!q.contains(e))bad.push((e.id||e.className||e.textContent.trim().slice(0,20))+'<'+(q.id||q.className))}window.BAD=bad;return !bad.length})()"), ev("window.BAD"))
            if n == "khatma":
                ev("scrollTo(0,0)"); p.click("text=ابدأ هذا الأسبوع"); p.wait_for_timeout(800); p.click("text=أنجزت ورد اليوم"); p.wait_for_timeout(1200); ok("khatma day done", p.is_visible("text=إلغاء الإنجاز"))
            if n == "quiz":
                p.click("#quizStart"); p.wait_for_selector(".quiz-option", timeout=15000); ok("quiz asks", p.locator(".quiz-option").count() >= 2); p.locator(".quiz-option").first.click(); p.wait_for_timeout(700); ok("quiz answers", p.is_visible("#quizNext"))
            if n == "reciters":
                p.fill("main input", "الحصري"); p.wait_for_timeout(900); ok("reciter search", ev("[...document.querySelectorAll('.directory-card')].filter(e=>e.offsetParent).every(e=>/الحصري/.test(e.textContent))"))
            ok(n + " no page errors", not errs, errs[:3]); p.context.close(); q.context.close()
        except Exception as e: ok(n, False, str(e)[:300])
    b.close(); out.close()
def part_head(pw):
    B = serve(OLD); b = pw.webkit.launch()
    for n, base in (("new", A), ("main", B)):
        for u in ("/reciters/", "/ramadan/"):
            p = page(b, "light", 600); p.goto(base + u, wait_until="load"); settle(p, 800)
            print(n, u, p.evaluate("(()=>{const h=document.querySelector('header.top'),c=getComputedStyle(h);return[document.documentElement.className,scrollY,c.position,c.backgroundColor,c.backdropFilter,c.webkitBackdropFilter,c.zIndex,h.getBoundingClientRect().top]})()")); p.screenshot(path=f"{O}/site-head-{n}{u.replace('/','-')}.jpg", type="jpeg", quality=70)
    b.close()
RM = {"quran": "/#quran", "adhkar": "/#adhkar", "ruqyah": "/#ruqyah", "p-quran": "/quran/", "p-adhkar": "/adhkar/", "p-morning": "/adhkar/morning/", "p-sleep": "/adhkar/sleep/", "p-ruqyah": "/ruqyah/", "p-dua": "/adhkar/distress/"}
def part_rooms(pw, theme, names=""):
    b = pw.webkit.launch()
    for n, u in RM.items():
        if names and n not in names.split(","): continue
        for w, h, m in ((402, 874, 600 if theme == "light" else 1290), (1280, 900, 600 if theme == "light" else 1290)):
            p = page(b, theme, m, w, h); p.goto(A + u, wait_until="load"); settle(p)
            try: p.wait_for_selector(".wroom:not([hidden]) svg", state="attached", timeout=8000)
            except Exception: print("no room", n)
            p.wait_for_timeout(600); p.screenshot(path=f"{O}/site-r-{n}-{theme}-{w}-0.jpg", type="jpeg", quality=80)
            if w < 900:
                p.evaluate("scrollTo({top:760,behavior:'instant'})"); p.wait_for_timeout(1300); p.screenshot(path=f"{O}/site-r-{n}-{theme}-{w}-1.jpg", type="jpeg", quality=80)
                p.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})"); p.wait_for_timeout(1300); p.screenshot(path=f"{O}/site-r-{n}-{theme}-{w}-2.jpg", type="jpeg", quality=80)
            p.context.close()
    b.close()
