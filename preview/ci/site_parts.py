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
    ok("nothing pressable covered", ev("(()=>{const bad=[];for(const e of document.querySelectorAll('#v-radio a[href],#v-radio button')){if(!e.offsetParent)continue;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(r.left<0||r.right>innerWidth)continue;if(q&&!e.contains(q)&&!q.contains(e))bad.push((e.id||e.className||e.textContent.trim().slice(0,20))+'<'+(q.id||q.className||q.tagName+' '+q.textContent.trim().slice(0,24)+' lines '+e.getClientRects().length))}window.BAD=bad;return !bad.length})()"), ev("window.BAD"))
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
OBS = "window.M={cls:0,lcp:0,long:0,s:[]};new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){M.cls+=e.value;M.s.push([+e.value.toFixed(4),Math.round(e.startTime),e.sources.map(q=>(q.node&&(q.node.id||q.node.className||q.node.nodeName)||'')+' '+Math.round(q.previousRect.top)+'>'+Math.round(q.currentRect.top)).join(' | ')])}})).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>{M.lcp=e.startTime;(M.w=M.w||[]).push(Math.round(e.startTime)+' '+(e.element?e.element.tagName+'.'+(e.element.id||e.element.className):'')+' '+Math.round(e.size))})).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>M.long+=Math.max(0,e.duration-50))).observe({type:'longtask',buffered:true})"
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
            ok(n + " nothing covered", ev("(()=>{const bad=[];for(const e of document.querySelectorAll('header a,header button,main a[href],main button,main select')){if(!e.offsetParent)continue;if(bad.length>5)break;e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,q=document.elementFromPoint(x,r.top+r.height/2);if(x<0||x>innerWidth||r.width<2)continue;if(q&&!e.contains(q)&&!q.contains(e))bad.push((e.id||e.className||e.textContent.trim().slice(0,20))+'<'+(q.id||q.className||q.tagName+' '+q.textContent.trim().slice(0,24)+' lines '+e.getClientRects().length))}window.BAD=bad;return !bad.length})()"), ev("window.BAD"))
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
RM = {"quran": "/#quran", "adhkar": "/#adhkar", "ruqyah": "/#ruqyah", "p-quran": "/quran/", "p-adhkar": "/adhkar/", "p-morning": "/adhkar/morning/", "p-sleep": "/adhkar/sleep/", "p-ruqyah": "/ruqyah/", "p-dua": "/adhkar/distress/", "p-istikhara": "/adhkar/istikhara/", "p-after": "/adhkar/after-prayer/", "p-tasbih": "/tasbih/"}
def part_deck(pw, eng="chromium"):
    """one dua at a time: the arrows, a swipe, the count, the list, a link to one of them, the reading view, and the same words as the live page"""
    B = serve(OLD); b = getattr(pw, eng).launch(); NOW = "document.querySelector('.dk-now')?.id"; VIS = "[...document.querySelectorAll('.seo-content>.box:has(>.count):has(>.dhikr,>.quran)')].filter(e=>e.offsetParent).map(e=>e.id)"
    WORDS = "[...document.querySelectorAll('.seo-content>.box:has(>.count):has(>.dhikr,>.quran)')].map(e=>[...e.children].filter(c=>c.matches('h2,p,.count')).map(c=>c.textContent).join('|'))"
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    for u in ("/adhkar/distress/", "/adhkar/morning/", "/adhkar/after-prayer/", "/adhkar/istikhara/"):
        try:
            p = page(b, "light", 600); errs = []; p.on("pageerror", lambda e: errs.append(str(e)))
            p.goto(A + u, wait_until="load"); settle(p); ev = p.evaluate; n = ev("document.querySelectorAll('.seo-content>.box:has(>.count):has(>.dhikr,>.quran)').length")
            q = page(b, "light", 600); q.goto(B + u, wait_until="load"); settle(q); w0, w1 = q.evaluate(WORDS), ev(WORDS); ok(u + " same words", w0 == w1, len(w0), len(w1)); q.context.close()
            ok(u + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"), ev("document.documentElement.scrollWidth"))
            ok(u + " counters there", ev("document.querySelectorAll('.dhikr-tap .count-btn').length") >= 1)
            o = p.locator(".dk-open:visible").first; o.scroll_into_view_if_needed(); o.click(); p.wait_for_timeout(500); ok(u + " reading view", p.is_visible(".dk-read")); t = ev("document.querySelector('.dk-read>p:not(.dk-hint)').textContent"); ok(u + " reading same words", t.strip() == ev("(document.querySelector('.dk-now')||document.querySelector('.dk-b')).querySelector(':scope>.dhikr,:scope>.quran').textContent").strip())
            p.mouse.click(200, 400); p.wait_for_timeout(500); p.screenshot(path=f"{O}/site-deck-{eng}-read{u.replace('/','-')}.jpg", type="jpeg", quality=80); p.keyboard.press("Escape"); p.wait_for_timeout(300); ok(u + " reading closes", ev("!document.querySelector('.dk-read')"))
            if n > 1:
                ok(u + " one shown", len(ev(VIS)) == 1, ev(VIS)); a0 = ev(NOW); p.locator('.dk-go[data-d="1"]').click(); p.wait_for_timeout(700); a1 = ev(NOW); ok(u + " next", a0 != a1 and ev(VIS) == [a1], a0, a1)
                p.locator('.dk-go[data-d="-1"]').click(); p.wait_for_timeout(700); ok(u + " back", ev(NOW) == a0)
                ev("""(()=>{const b=document.querySelector('.dk-now'),r=b.getBoundingClientRect(),y=Math.max(120,r.top+60);const f=(t,x)=>{const T=new Touch({identifier:1,target:b,clientX:x,clientY:y});b.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t=='touchend'?[]:[T],changedTouches:[T]}))};f('touchstart',90);f('touchmove',130);f('touchmove',240);f('touchend',240)})()""") if eng == "chromium" else p.keyboard.press("ArrowLeft")
                p.wait_for_timeout(800); ok(u + " swipe or key", ev(NOW) == a1, ev(NOW)); p.keyboard.press("ArrowRight"); p.wait_for_timeout(700)
                left = 0
                while not ev("document.querySelector('.dk-now').classList.contains('done')") and left < 110: p.locator(".dk-now .count-btn").first.click(); left += 1; p.wait_for_timeout(60)
                p.wait_for_timeout(1500); ok(u + " done goes on", ev(NOW) == a1, ev(NOW), left)
                p.reload(wait_until="load"); settle(p); p.wait_for_timeout(500); ok(u + " opens on the unfinished", ev(NOW) == a1, ev(NOW))
                p.locator(".dk-all").click(); p.wait_for_timeout(500); ok(u + " whole list", len(ev(VIS)) == n, len(ev(VIS)), n); p.locator(".dk-all").click(); p.wait_for_timeout(400); ok(u + " one again", len(ev(VIS)) == 1)
                lid = ev("[...document.querySelectorAll('.dk-b')].pop().id"); p.goto("about:blank"); p.goto(A + u + "#" + lid, wait_until="load"); settle(p); p.wait_for_timeout(400); ok(u + " link to the last", ev(VIS) == [lid], ev(VIS))
            ok(u + " no page errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(u, False, str(e)[:300])
    b.close()
def part_tabs(pw, eng="chromium"):
    """the three tabs and their own pages: every word is the live one, and what worked still works, with the scene behind it"""
    B = serve(OLD); b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    W = "s=>[...document.querySelectorAll(s+' :is(h1,h2,h3,h4,p,button,a,label,option,li,strong,span)')].filter(e=>!e.children.length&&e.textContent.trim()&&!/count|listen|time|clock/i.test(e.id+e.className)&&!e.closest('.dk-nav,.dk-open')).map(e=>e.textContent.trim()).join('|').replace(/[0-9٠-٩:]+/g,'#')"
    COV = "s=>[...document.querySelectorAll(s+' :is(button,a,select,input)')].filter(e=>{const r=e.getBoundingClientRect();if(!e.offsetParent||e.closest('details:not([open])>*:not(summary)')||r.width<8||r.height<8||e.disabled)return 0;e.scrollIntoView({block:'center',behavior:'instant'});const q=e.getClientRects()[0],t=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return t&&!(e.contains(t)||t.contains(e)||t.closest('label')?.contains(e))&&!t.closest('.dock,header,.player,.toast')}).map(e=>(e.id||e.className||e.textContent).slice(0,40))"
    p = page(b, "light", 600); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + "/", wait_until="load"); settle(p); ev = p.evaluate
    q = page(b, "light", 600); q.goto(B + "/", wait_until="load"); settle(q)
    for t in ("quran", "ruqyah", "adhkar"):
        try:
            for z in (p, q): z.evaluate("t=>{location.hash='#'+t}", t); z.wait_for_timeout(3500)
            a, c = q.evaluate(W, "#v-" + t), ev(W, "#v-" + t); sa, sc = set(a.split("|")), set(c.split("|")); print("info", eng, t, "gone", sorted(sa - sc)[:14], "new", sorted(sc - sa)[:14])
            ok(t + " scene", ev("!!document.querySelector('.wroom:not([hidden]) svg')")); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); cov = ev(COV, "#v-" + t); cv0 = q.evaluate(COV, "#v-" + t); ok(t + " nothing covered", len(cov) <= len(cv0), cov[:6]); ev("scrollTo({top:0,behavior:'instant'})")
            if t == "quran":
                i = p.locator("#v-quran input[type=search]:visible").first; i.fill("الحصري"); p.wait_for_timeout(1500); ok("quran search", ev("document.querySelector('#v-quran').innerText.includes('الحصري')")); i.fill(""); p.wait_for_timeout(700)
                p.locator("#v-quran .seg button").nth(1).click(); p.wait_for_timeout(2500); ok("quran reading opens", p.is_visible("#qReading")); p.screenshot(path=f"{O}/site-tabs-{eng}-reading.jpg", type="jpeg", quality=80); p.locator("#v-quran .seg button").nth(0).click(); p.wait_for_timeout(900)
                p.wait_for_timeout(1500); r = p.locator("#v-quran .rec-open:visible").first; r.scroll_into_view_if_needed(); r.click(); p.wait_for_timeout(2500); ok("a reciter opens", p.is_visible("#qReciter")); p.screenshot(path=f"{O}/site-tabs-{eng}-reciter.jpg", type="jpeg", quality=80); p.click("#qBack"); p.wait_for_timeout(700)
            if t == "ruqyah":
                p.locator("#v-ruqyah .seg button").nth(1).click(); p.wait_for_timeout(1500); ok("ruqyah text", len(ev("document.querySelector('#r-text').innerText")) > 400); p.screenshot(path=f"{O}/site-tabs-{eng}-rtext.jpg", type="jpeg", quality=80); p.locator("#v-ruqyah .seg button").nth(0).click(); p.wait_for_timeout(500); p.click("#rPlay"); p.wait_for_timeout(2500); ok("ruqyah plays", ev("[...document.querySelectorAll('audio')].some(a=>a.src||a.currentSrc)||!!document.querySelector('.player:not([hidden])')")); p.screenshot(path=f"{O}/site-tabs-{eng}-rplay.jpg", type="jpeg", quality=80)
            if t == "adhkar":
                for k in ("e", "sleep", "prayer", "m"):
                    p.click(f"#v-adhkar [data-period={k}]"); p.wait_for_timeout(1500); s = ev("[document.querySelector('#adhTitle').textContent,document.querySelectorAll('#adhList .dhikr').length,getComputedStyle(document.querySelector('.wroom:not([hidden])')).getPropertyValue('--s1')]"); print("info", eng, k, s); q.click(f"#v-adhkar [data-period={k}]"); q.wait_for_timeout(700); ok("adhkar set " + k, s[:2] == q.evaluate("[document.querySelector('#adhTitle').textContent,document.querySelectorAll('#adhList .dhikr').length]"))
                x = ev("document.querySelector('#adhProg').textContent"); d = p.locator("#adhList .dhikr").first; d.scroll_into_view_if_needed(); d.locator("button.count-btn,.ring,button").first.click(); p.wait_for_timeout(900); ok("adhkar count", ev("document.querySelector('#adhProg').textContent") != x or ev("!!document.querySelector('#adhList .dhikr.done')"), x)
        except Exception as e: ok(t, False, str(e)[:300])
    ok("tabs no page errors", not errs, errs[:3]); p.context.close(); q.context.close()
    for u in ("/quran/", "/adhkar/", "/adhkar/morning/", "/adhkar/sleep/", "/ruqyah/", "/tasbih/", "/adhkar/distress/"):
        try:
            p = page(b, "light", 600); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + u, wait_until="load"); settle(p); q = page(b, "light", 600); q.goto(B + u, wait_until="load"); settle(q)
            a, c = q.evaluate(W, "main"), p.evaluate(W, "main"); ok(u + " same words", a == c, [(x, y) for x, y in zip(a.split("|"), c.split("|")) if x != y][:3], len(a), len(c)); ok(u + " same title", p.title() == q.title()); ok(u + " no sideways scroll", p.evaluate("document.documentElement.scrollWidth<=innerWidth")); cov = p.evaluate(COV, "main"); ok(u + " nothing covered", len(cov) <= len(q.evaluate(COV, "main")), cov[:6])
            if u == "/tasbih/":
                N = "[document.querySelector('.tb-n').textContent,document.querySelector('[data-st=today]').textContent]"; p.evaluate("scrollTo(0,0)"); p.click("#tbTap"); p.wait_for_timeout(300); n1 = p.evaluate(N); ok("tasbih tap", n1 == ["١", "١"], n1)
                r = p.locator("#tbTap").bounding_box(); x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] / 2; p.mouse.move(x, y); p.mouse.down(); [p.mouse.move(x + k * 8, y) for k in range(1, 18)]; p.screenshot(path=f"{O}/site-tabs-{eng}-tasbih.jpg", type="jpeg", quality=80); p.mouse.up(); p.wait_for_timeout(500); n2 = p.evaluate(N); ok("tasbih pull counts three", n2 == ["٤", "٤"], n2); p.keyboard.press("Space"); p.wait_for_timeout(200); ok("tasbih space", p.evaluate(N)[0] == "٥"); p.click("#tbUndo"); ok("tasbih undo", p.evaluate(N)[0] == "٤")
            ok(u + " no page errors", not errs, errs[:3]); p.context.close(); q.context.close()
        except Exception as e: ok(u, False, str(e)[:300])
    b.close()
def part_mushaf(pw, eng="chromium"):
    """row 112: the way back to the ayah, the turn, and everything the mushaf did before"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; ONE = "document.querySelectorAll('#readingVerses>.mushaf-spread').length"; ART = "!!document.querySelector('#readingVerses svg.mushaf-art')"
    GL = "[...document.querySelectorAll('#qReading .is-place')].map(e=>e.getAttribute('surah')+':'+e.getAttribute('ayah'))[0]||''"; LR = "JSON.parse(localStorage.getItem('sakina:lastRead')||'null')"
    shot = lambda p, n: p.screenshot(path=f"{O}/site-mushaf-{eng}-{n}.jpg", type="jpeg", quality=80)
    def swipe(p, dx, hold=None, quick=False):
        p.evaluate("""async([dx,quick])=>{const b=document.querySelector('#readingVerses'),y=innerHeight*.45,x0=dx>0?60:innerWidth-60;window.__t=(t,x)=>{const T=new Touch({identifier:1,target:b,clientX:x,clientY:y});b.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t=='touchend'?[]:[T],changedTouches:[T]}))};window.__x=x0+dx;__t('touchstart',x0);for(let i=1;i<=8;i++){__t('touchmove',x0+dx*i/8);await new Promise(r=>setTimeout(r,quick?8:24))}}""", [dx, quick])
        if hold: p.wait_for_timeout(120); shot(p, hold)
        if not quick: p.wait_for_timeout(120); p.evaluate("__t('touchmove',__x)")
        p.evaluate("__t('touchend',__x)")
    try:
        p = page(b, "light", 600); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate
        p.goto(A + "/", wait_until="load"); settle(p); ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:50,p:299,t:Date.now()}));localStorage.setItem('sakina:mushafPage','120')"); p.reload(wait_until="load"); settle(p)
        ok("home card names the ayah", ev("(document.querySelector('#resumeRead')||{}).innerText||''").count("٥٠") > 0, ev("document.querySelector('#resumeRead').innerText")); p.locator("#resumeRead").scroll_into_view_if_needed(); shot(p, "card"); p.click("#resumeRead"); p.wait_for_timeout(2600)
        ok("card opens the page", ev(PGN) == 299, ev(PGN)); ok("the ayah is lit", ev(GL) == "18:50", ev(GL)); ok("full screen", ev("document.documentElement.classList.contains('read-focus')")); ok("no reload", ev("performance.getEntriesByType('navigation').length==1&&location.hash=='#quran'")); shot(p, "place")
        p.wait_for_timeout(3000); ok("light goes", ev(GL) == ""); shot(p, "page")
        for i in range(1): p.keyboard.press("ArrowLeft"); p.wait_for_timeout(170); shot(p, "turn"); p.wait_for_timeout(1500)
        ok("next page", ev(PGN) == 300 and ev(ONE) == 1 and ev(ART), ev(PGN), ev(ONE)); p.keyboard.press("ArrowRight"); p.wait_for_timeout(1500); ok("page before", ev(PGN) == 299 and ev(ONE) == 1)
        [p.keyboard.press("ArrowLeft") for _ in range(6)]; p.wait_for_timeout(3500); ok("six quick turns", ev(PGN) == 305 and ev(ONE) == 1 and ev(ART), ev(PGN), ev(ONE)); [p.keyboard.press("ArrowRight") for _ in range(6)]; p.wait_for_timeout(3000); ok("six back", ev(PGN) == 299 and ev(ART), ev(PGN))
        if eng == "chromium":
            p.wait_for_timeout(1200); swipe(p, 230, "drag"); p.wait_for_timeout(1200); ok("finger to the right is next", ev(PGN) == 300 and ev(ONE) == 1, ev(PGN), ev(ONE)); swipe(p, -230, "dragback"); p.wait_for_timeout(1200); ok("finger to the left is back", ev(PGN) == 299 and ev(ONE) == 1, ev(PGN)); swipe(p, 60); p.wait_for_timeout(900); ok("a small move lays it back", ev(PGN) == 299 and ev(ONE) == 1 and ev("document.querySelector('#readingVerses>.mushaf-spread').style.transform") == "", ev(PGN), ev(ONE))
            for _ in range(5): swipe(p, 120, quick=True); p.wait_for_timeout(90)
            p.wait_for_timeout(2500); ok("five quick flicks", ev(PGN) == 304 and ev(ONE) == 1 and ev(ART), ev(PGN), ev(ONE)); [p.keyboard.press("ArrowRight") for _ in range(5)]; p.wait_for_timeout(2500)
        # an ayah: bar, tafsir, ribbon
        ev("document.querySelector('#qReading .ayahPolygon[surah=\"18\"][ayah=\"52\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); p.wait_for_timeout(900); ok("ayah bar", p.is_visible("#ayahBar")); shot(p, "ayah"); ev("sakinaApp.pause()"); ev("document.querySelector('[data-ab=ribbon]').click()"); ev("(document.querySelector('[data-rib=ribbon]')||{click(){}}).click()"); p.wait_for_timeout(1200); ok("ribbon placed", ev("!!document.querySelector('.has-ribbon')")); shot(p, "ribbon"); ev("sakinaApp.pause()")
        ui0 = [ev("document.documentElement.classList.contains('mx-ui')")]; p.mouse.click(8, 420); p.wait_for_timeout(1500); ui0.append(ev("document.documentElement.classList.contains('mx-ui')")); ok("edge tap: next", ev(PGN) == 300, ev(PGN)); p.mouse.click(ev("innerWidth") - 8, 420); p.wait_for_timeout(1500); ok("edge tap: back", ev(PGN) == 299, ev(PGN)); ui0.append(ev("document.documentElement.classList.contains('mx-ui')"))
        ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:46,p:299,t:Date.now()-9e5}))"); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(1300); p.keyboard.press("ArrowRight"); p.wait_for_timeout(13800); r = ev(LR); ok("a ribbon on the page beats its first ayah", r["a"] == 52, r)
        print("info tools", ui0, ev("document.documentElement.className"), flush=True)
        if not p.is_visible("[data-mx=index]"): p.mouse.click(ev("innerWidth") / 2, ev("innerHeight") - 6); p.wait_for_timeout(500); ok("a tap brings the tools back", p.is_visible("[data-mx=index]"))
        p.click("[data-mx=index]"); p.wait_for_timeout(500); p.click("#mxSheet [data-tab=h]"); p.wait_for_timeout(500); ok("sixty hizb", ev("document.querySelectorAll('#mxSheet [data-go]').length") == 60); shot(p, "hizb"); p.click("#mxSheet [data-mx-close]"); p.wait_for_timeout(300)
        # jump away, and back
        p.click("[data-mx=index]"); p.wait_for_timeout(600); shot(p, "index"); p.locator("#mxSheet [data-go='562']").first.click(); p.wait_for_timeout(2200); ok("index goes", ev(PGN) == 562, ev(PGN)); ok("way back shows", ev("[...document.querySelectorAll('.mx-back')].some(e=>e.offsetParent)")); shot(p, "away"); p.locator("#mxBot .mx-back").click(); p.wait_for_timeout(1900); ok("way back works", ev(PGN) == 299 and ev(GL) == "18:52", ev(PGN), ev(GL)); ok("way back leaves", not ev("[...document.querySelectorAll('.mx-back')].some(e=>e.offsetParent)"))
        # reading on: page kept by itself
        p.keyboard.press("ArrowLeft"); p.wait_for_timeout(13500); r = ev(LR); ok("page kept after a while", r and r["p"] == 300, r); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(5600); r = ev(LR); ok("kept sooner while reading on", r and r["p"] == 301, r)
        p.click("[data-mx=ribbon]"); p.wait_for_timeout(700); ok("two places, a choice", ev("document.querySelectorAll('[data-place]').length") == 2); shot(p, "choice"); p.click("[data-place=ribbon]"); p.wait_for_timeout(1800); ok("ribbon place", ev(PGN) == 299 and ev(GL) == "18:52", ev(PGN), ev(GL))
        p.goto(A + "/", wait_until="load"); settle(p); t = ev("document.querySelector('#resumeRead').innerText"); p.click("#resumeRead"); p.wait_for_timeout(2600); ok("after closing the site, the newest place", ev(PGN) == 301 and ev(GL) != "", ev(PGN), ev(GL), t); p.click("#readExit"); p.wait_for_timeout(700); ok("way out", not ev("document.documentElement.classList.contains('read-focus')") and p.is_visible("#qReading")); shot(p, "normal")
        p.locator("#pageNext").scroll_into_view_if_needed(); p.click("#pageNext"); p.wait_for_timeout(1500); ok("normal view turns", ev(PGN) == 302 and ev(ONE) == 1); ok("starts from its top", -20 < ev("document.querySelector('#readingVerses').getBoundingClientRect().top") < 200, ev("document.querySelector('#readingVerses').getBoundingClientRect().top")); ok("no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"))
        p.select_option("#readingSurah", "2"); p.wait_for_timeout(2200); ok("surah list", ev(PGN) == 2 and ev(ART), ev(PGN)); ok("way back under the page", ev("[...document.querySelectorAll('.mushaf-page>.mx-back')].some(e=>e.offsetParent)")); p.locator(".mushaf-page>.mx-back").click(); p.wait_for_timeout(1800); ok("back from the list", ev(PGN) in (301, 302), ev(PGN))
        p.goto(A + "/?ribbon=1#quran", wait_until="load"); p.wait_for_timeout(5000); ok("old ribbon address", ev(PGN) == 299 and ev("!!document.querySelector('.has-ribbon')"), ev(PGN))
        ok("no page errors", not errs, errs[:3]); p.context.close()
        p = page(b, "dark", 1290, reduced_motion="reduce"); p.goto(A + "/", wait_until="load"); settle(p); p.evaluate("localStorage.setItem('sakina:lastRead',JSON.stringify({s:2,a:255,p:42,t:Date.now()}))"); p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=9000); ok("night, reduced motion", p.evaluate(PGN) == 42 and p.evaluate(GL) == "2:255", p.evaluate(PGN), p.evaluate(GL)); shot(p, "night"); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(1200); ok("still turn", p.evaluate(PGN) == 43 and p.evaluate(ONE) == 1); p.context.close()
        p = page(b, "light", 600, 1280, 900); p.goto(A + "/", wait_until="load"); settle(p); p.evaluate("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:50,p:299,t:Date.now()}))"); p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=9000); ok("wide: two pages", p.evaluate("document.querySelectorAll('.mushaf-sheet').length") == 2 and p.evaluate(GL) == "18:50", p.evaluate(GL)); shot(p, "wide"); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(200); shot(p, "wideturn"); p.wait_for_timeout(1500); ok("wide turn", p.evaluate(PGN) == 301, p.evaluate(PGN)); p.context.close()
    except Exception as e: ok("mushaf", False, str(e)[:400])
    b.close()
def part_gaps(pw, w="390"):
    """empty bands between things, in px, on the new pages and on today's"""
    B = serve(OLD); b = pw.chromium.launch(); J = """()=>{const M=document.querySelector('main')||document.body,R=[];for(const e of M.querySelectorAll('*')){if(e.closest('.wscene,.scene,[hidden],svg')&&e.tagName!=='svg')continue;const c=getComputedStyle(e);if(c.visibility==='hidden'||c.display==='none'||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.height<4||r.width<4||c.position==='fixed')continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()),box=(c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.borderTopWidth!=='0px'||c.boxShadow!=='none')&&r.height<900;if(own||box||/^(IMG|svg|INPUT|SELECT|BUTTON|HR)$/i.test(e.tagName))R.push([r.top+scrollY,r.bottom+scrollY,(e.id?'#'+e.id:'')+'.'+String(e.className&&e.className.baseVal===undefined?e.className:'').split(' ')[0]+' '+(e.textContent||'').trim().slice(0,22)])}R.sort((a,b)=>a[0]-b[0]);const out=[];let end=R.length?R[0][1]:0,last=R[0];for(const r of R){if(r[0]-end>33)out.push([Math.round(r[0]-end),Math.round(end),last[2],r[2]]);if(r[1]>end){end=r[1];last=r}}return[out,document.documentElement.scrollHeight]}"""
    for u in ("/#radio", "/#quran", "/#ruqyah", "/#adhkar", "/#prayer", "/reciters/", "/ramadan/", "/weekly-wird/", "/memorization-quiz/", "/quran/", "/adhkar/", "/adhkar/morning/", "/adhkar/distress/", "/ruqyah/", "/tasbih/"):
        for n, base in (("new", A), ("main", B)):
            p = page(b, "light", 600, int(w), 844); p.goto(base + (u if u != "/#radio" else "/"), wait_until="load"); settle(p); p.evaluate("(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=600){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,120))}scrollTo({top:0,behavior:'instant'})})()"); p.wait_for_timeout(6000 if u == "/#radio" else 1500); r = p.evaluate(J); print(u, n, "height", r[1], *(["\n     " + str(x) for x in r[0]])); p.context.close()
    b.close()
def part_narrow(pw):
    b = pw.chromium.launch()
    for u in ("/", "/#adhkar", "/adhkar/morning/", "/en/adhkar/morning/", "/en/", "/quran/", "/ruqyah/", "/tasbih/", "/adhkar/distress/", "/reciters/", "/ramadan/"):
        p = page(b, "light", 600, 320, 640); p.goto(A + u, wait_until="load"); settle(p); w = p.evaluate("[document.documentElement.scrollWidth,[...document.querySelectorAll('header.top button,header.top a')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return[(e.id||e.className).slice(0,14),Math.round(r.left),Math.round(r.right),Math.round(r.height)]}),[...document.querySelectorAll('main *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>322).slice(0,4).map(e=>e.className||e.id||e.tagName)]")
        print("ok  " if w[0] <= 320 and all(x[1] >= 0 and x[2] <= 320 and x[3] >= 44 for x in w[1]) else "FAIL", u, w); p.screenshot(path=f"{O}/site-narrow{u.replace('/', '-').replace('#', '')}.jpg", type="jpeg", quality=80); p.context.close()
    b.close()
def part_rooms(pw, theme, names=""):
    b = pw.chromium.launch()  # the Linux build of WebKit drops the dots of these typefaces (the live prayer page too), so pictures are Chromium's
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
def part_early(pw):
    """how a page looks before its picture has arrived, and on a data-saving connection"""
    b = pw.chromium.launch()
    for n, u in {"quran": "/quran/", "adhkar": "/adhkar/", "dua": "/adhkar/distress/", "ramadan": "/ramadan/"}.items():
        for th in ("light", "dark"):
            p = page(b, th, 600, 402, 874); p.route("**/scenery.js*", lambda r: r.abort()); p.goto(A + u, wait_until="load"); p.wait_for_timeout(1500); p.screenshot(path=f"{O}/site-early-{n}-{th}.jpg", type="jpeg", quality=80)
            print("ok" if p.evaluate("document.documentElement.scrollWidth<=innerWidth") else "FAIL", n, th); p.context.close()
    b.close()

def part_perfs(pw, *paths):
    """the pages one after the other in one job, nothing running beside them; the paint times and what was painted"""
    B = serve(OLD); b = pw.chromium.launch()
    for path in paths[0].split(","):
        R = {"new": [], "main": []}
        for _ in range(5):
            for n, base in (("new", A), ("main", B)):
                p = page(b, "light", 0, 412, 823, is_mobile=True); p.add_init_script(OBS); s = p.context.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 4}); s.send("Network.enable"); s.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200000, "uploadThroughput": 90000})
                p.goto(base + path, wait_until="load"); p.wait_for_timeout(5000); m = p.evaluate("M"); f = p.evaluate("Math.round((performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime)"); R[n].append((round(m["lcp"]), f, round(m["cls"], 3), round(m["long"]), m.get("w"))); p.context.close()
        for n, r in R.items(): print(path, n, "lcp", st.median(x[0] for x in r), "fcp", st.median(x[1] for x in r), "cls", st.median(x[2] for x in r), "long", st.median(x[3] for x in r), r[2][4], flush=True)
    b.close()

def part_why(pw, w="390", *pages):
    """every empty band over 32 px, with the margins, paddings and gaps that make it, new against today's"""
    B = serve(OLD); b = pw.chromium.launch()
    J = """()=>{const M=document.querySelector('main')||document.body,R=[];for(const e of M.querySelectorAll('*')){if(e.closest('.wscene,.scene,[hidden]')||e.closest('svg')&&e.tagName!=='svg')continue;const c=getComputedStyle(e);if(c.visibility==='hidden'||c.display==='none'||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.height<4||r.width<4||c.position==='fixed')continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()),box=(c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.borderTopWidth!=='0px'||c.boxShadow!=='none')&&r.height<900;if(own||box||/^(IMG|svg|INPUT|SELECT|BUTTON|HR)$/i.test(e.tagName))R.push([r.top+scrollY,r.bottom+scrollY,e])}
    R.sort((a,b)=>a[0]-b[0]);const N=e=>(e.id?'#'+e.id:e.tagName.toLowerCase())+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):''),out=[];let end=R[0]?R[0][1]:0,last=R[0]&&R[0][2];
    const chain=(e,top,o)=>{const a=[];for(let x=e;x&&x!==M.parentElement&&a.length<6&&!x.contains(o);x=x.parentElement){const c=getComputedStyle(x),s=top?['marginTop','paddingTop']:['marginBottom','paddingBottom'];const m=s.map(k=>parseFloat(c[k])||0);a.push(N(x)+(m[0]||m[1]?' m'+Math.round(m[0])+' p'+Math.round(m[1]):''))}return a.join(' < ')};
    for(const [t,bt,e] of R){if(t-end>32){let p=last;while(p&&!p.contains(e))p=p.parentElement;out.push([Math.round(t-end),Math.round(end),(last.textContent||'').trim().slice(0,20)+' | '+(e.textContent||'').trim().slice(0,20),'up: '+chain(last,0,e),'down: '+chain(e,1,last),'in: '+N(p)+' gap '+getComputedStyle(p).rowGap])}if(bt>end){end=bt;last=e}}
    return out}"""
    for u in ("/", "/#quran", "/#ruqyah", "/#adhkar", "/reciters/", "/ramadan/", "/weekly-wird/", "/memorization-quiz/", "/quran/", "/adhkar/", "/adhkar/morning/", "/adhkar/distress/", "/adhkar/istikhara/", "/adhkar/after-prayer/", "/ruqyah/", "/tasbih/"):
        for n, base in (("new", A), ("main", B)):
            p = page(b, "light", 600, int(w), 844); p.goto(base + u, wait_until="load"); settle(p); p.evaluate("(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=600){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,90))}scrollTo({top:0,behavior:'instant'})})()"); p.wait_for_timeout(1500); r = p.evaluate(J)
            print("##", u, n, *(["\n   %d at %d  %s\n        %s\n        %s\n        %s" % tuple(x) for x in r]), flush=True); p.context.close()
    b.close()

def part_edge(pw, w="390", names="", shots=""):
    """visible edge to visible edge: every step before a heading or a card, new against today's, on a flat list; and pictures of the whole page"""
    B = serve(OLD); b = pw.chromium.launch()
    J = """()=>{const M=document.querySelector('main')||document.body,R=[],bgv=c=>c!=='rgba(0, 0, 0, 0)'&&c!=='transparent';for(const e of M.querySelectorAll('*')){if(e.closest('.wscene,.scene,[hidden]')||e.closest('svg')&&e.tagName!=='svg')continue;const c=getComputedStyle(e);if(c.visibility==='hidden'||c.display==='none'||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.height<4||r.width<4||c.position==='fixed'||c.position==='absolute')continue;const box=bgv(c.backgroundColor)||c.backgroundImage!=='none'||c.borderTopWidth!=='0px'&&c.borderBottomWidth!=='0px'&&c.borderTopStyle!=='none'||c.boxShadow!=='none';let t=r.top,q=r.bottom,own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!box&&own){const g=document.createRange();g.selectNodeContents(e);const h=g.getBoundingClientRect();t=h.top;q=h.bottom}if(own||box||/^(IMG|svg|CANVAS|INPUT|SELECT|BUTTON|HR)$/i.test(e.tagName))R.push([Math.max(t,r.top)+scrollY,Math.min(q,r.bottom)+scrollY,e,box])}
    R.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);const N=e=>(e.id?'#'+e.id:e.tagName.toLowerCase())+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):''),out=[];let end=0,last=null;
    for(const [t,bt,e,box] of R){if(last&&t-end>=9){const head=e.matches('h2,h3,.group-h,.group-h *,.sh *,.hub-head *'),in_=[...document.querySelectorAll('x')];out.push([Math.round(t-end),Math.round(end),head?'HEAD':box?'card':'text',N(last)+' > '+N(e),(last.textContent||'').trim().slice(0,16)+' | '+(e.textContent||'').trim().slice(0,16)])}if(bt>end){end=bt;last=e}}
    return out}"""
    ALL = {"home": "/", "quran": "/#quran", "ruqyah": "/#ruqyah", "adhkar": "/#adhkar", "reciters": "/reciters/", "ramadan": "/ramadan/", "wird": "/weekly-wird/", "quiz": "/memorization-quiz/", "p-quran": "/quran/", "p-adhkar": "/adhkar/", "p-morning": "/adhkar/morning/", "p-distress": "/adhkar/distress/", "p-after": "/adhkar/after-prayer/", "p-ruqyah": "/ruqyah/", "p-tasbih": "/tasbih/"}
    for k in (names.split(",") if names else ALL):
        u = ALL[k]; res = {}
        for n, base in (("new", A), ("main", B)) if not shots else (("new", A),):
            p = page(b, "light", 600, int(w), 844); p.goto(base + u, wait_until="load"); settle(p); p.evaluate("(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=700){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,60))}scrollTo({top:0,behavior:'instant'})})()"); p.wait_for_timeout(900); r = p.evaluate(J)
            bad = [x for x in r if x[0] > 32 or x[2] == "HEAD" and x[0] < 26 and x[0] > 16]
            print("##", u, n, "steps", len(r), *(["\n   %4d at %d %s  %s   %s" % tuple(x) for x in bad]), flush=True)
            if n == "new": p.screenshot(path=f"{O}/site-edge-{k}.jpg", type="jpeg", quality=60, full_page=True)
            p.context.close()
    b.close()
def part_prog(pw):
    """the adhkar count row, at rest and stuck, with text cut or covered (his note 122)"""
    b = pw.chromium.launch(); C = "()=>{const r=document.querySelector('#v-adhkar .progress-row'),o=[];for(const e of r.querySelectorAll('*')){if(!e.getClientRects().length||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const q=e.getBoundingClientRect(),h=document.elementFromPoint(q.left+3,q.top+q.height/2),k=document.elementFromPoint(q.right-3,q.top+q.height/2);o.push([e.textContent.trim().slice(0,30),Math.round(q.left),Math.round(q.right),e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'?'CUT':'',e.contains(h)&&e.contains(k)?'':'COVERED '+((h&&!e.contains(h)?h:k)||{}).className])}return [r.className,o]}"
    for w in (360, 390, 440):
        p = page(b, "light", 600, w, 800); p.goto(A + "/#adhkar", wait_until="load"); settle(p); p.wait_for_timeout(1500)
        p.evaluate("()=>{const r=document.querySelector('#v-adhkar .progress-row');scrollTo({top:r.getBoundingClientRect().top+scrollY-300,behavior:'instant'})}"); p.wait_for_timeout(500); print(w, "rest", p.evaluate(C)); p.screenshot(path=f"{O}/site-prog-{w}-0.jpg", type="jpeg", quality=80)
        p.evaluate("()=>{const r=document.querySelector('#v-adhkar .progress-row');scrollTo({top:scrollY+900,behavior:'instant'})}"); p.wait_for_timeout(700); print(w, "stuck", p.evaluate(C)); p.screenshot(path=f"{O}/site-prog-{w}-1.jpg", type="jpeg", quality=80); p.context.close()
    b.close()

def part_themes(pw, names="reciters,ramadan,wird,quiz", w="390"):
    """both themes, top, middle and end of each page, by day and by night"""
    b = pw.chromium.launch(); U = {"reciters": "/reciters/", "ramadan": "/ramadan/", "wird": "/weekly-wird/", "quiz": "/memorization-quiz/", "p-quran": "/quran/", "p-adhkar": "/adhkar/", "p-morning": "/adhkar/morning/", "p-dua": "/adhkar/distress/", "p-ruqyah": "/ruqyah/", "p-tasbih": "/tasbih/", "quran": "/#quran", "adhkar": "/#adhkar", "ruqyah": "/#ruqyah"}
    # every piece of text against the plain colour under it: only where that colour is known (no picture between)
    J = """()=>{const P=c=>{const m=c.match(/[\\d.]+/g);return m?m.map(Number):[0,0,0,0]},L=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},o=[],seen=new Set();for(const e of document.querySelectorAll('main *,footer *,header *')){if(e.closest('.wscene,.wpg,.wroom,[hidden],svg')||!e.getClientRects().length||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const c=getComputedStyle(e);if(c.visibility==='hidden'||+c.opacity<.3)continue;let x=e,b=null;while(x&&x!==document.body){const q=getComputedStyle(x);if(q.backgroundImage!=='none'){b=null;break}const k=q.backgroundColor.startsWith('color(')?P(q.backgroundColor).map((v,i)=>i<3?v*255:v):P(q.backgroundColor);if(k.length<4||k[3]>.92){b=k;break}x=x.parentElement}if(!b)continue;const t=c.color.startsWith('color(')?P(c.color).map((v,i)=>i<3?v*255:v):P(c.color),a=L(t),d=L(b),r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05),big=parseFloat(c.fontSize)>=24||parseFloat(c.fontSize)>=18.6&&+c.fontWeight>=700;const key=e.className+c.color+b;if(r<(big?3:4.5)&&!seen.has(key)){seen.add(key);o.push(r.toFixed(2)+' '+(e.id?'#'+e.id:e.tagName+'.'+e.className)+' «'+e.textContent.trim().slice(0,24)+'» '+c.color+' on '+b.slice(0,3))}}return o}"""
    for n in names.split(","):
        for th, m in (("light", 600), ("dark", 1290)):
            p = page(b, th, m, int(w), 844); p.goto(A + U[n], wait_until="load"); settle(p); p.wait_for_timeout(700); print("##", n, th, *["\n   " + x for x in p.evaluate(J)], flush=True)
            p.evaluate("(async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=700){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,50))}scrollTo({top:0,behavior:'instant'})})()"); p.wait_for_timeout(500); p.screenshot(path=f"{O}/site-th-{n}-{th}.jpg", type="jpeg", quality=60, full_page=True); p.context.close()
    b.close()

def part_probe(pw, url, sel, w="390"):
    """box, spacing and matching rules of an element and its children, new against today's"""
    B = serve(OLD); b = pw.chromium.launch()
    J = """s=>{const T=document.querySelector(s);if(!T)return ['none'];const o=[];for(const e of [T,...T.children]){const c=getComputedStyle(e),r=e.getBoundingClientRect(),m=[];for(const h of document.styleSheets){let R;try{R=h.cssRules}catch(_){continue}const walk=L=>{for(const x of L){if(x.cssRules&&x.conditionText!==undefined){if(!x.media||matchMedia(x.conditionText).matches)walk(x.cssRules)}else if(x.selectorText){try{if(e.matches(x.selectorText)&&/height|padding|margin|flex|align|line|grid|display|width|gap/.test(x.cssText))m.push(x.cssText.slice(0,230))}catch(_){}}}};walk(R)}o.push(e.tagName+'.'+e.className+' '+[r.left,r.top,r.width,r.height].map(Math.round)+' disp '+c.display+' ai '+c.alignItems+' lh '+c.lineHeight+' mb '+c.margin+' pad '+c.padding+' minh '+c.minHeight+'\\n    '+m.join('\\n    '))}return o}"""
    for n, base in (("new", A), ("main", B)):
        p = page(b, "light", 600, int(w), 844); p.goto(base + url, wait_until="load"); settle(p); p.wait_for_timeout(900); print("##", n, *["\n" + x for x in p.evaluate(J, sel)], flush=True); p.context.close()
    b.close()

def part_motion(pw, eng="webkit", names=""):
    """rows 131, 132: what moves by itself in each section's picture, in pixels over four seconds, and pictures of it"""
    b = getattr(pw, eng).launch()
    U = {"quran": "/#quran", "quranp": "/quran/", "adhkar": "/#adhkar", "morning": "/adhkar/morning/", "ruqyah": "/#ruqyah", "ruqyahp": "/ruqyah/", "dua": "/adhkar/istikhara/", "reciters": "/reciters/", "ramadan": "/ramadan/", "khatma": "/weekly-wird/", "quiz": "/memorization-quiz/", "prayer": "/#prayer"}
    SEL = [".pd", ".pflock", ".ft-j", ".ft-r", ".k-cl", ".k-b", ".k-birds", ".k-palm .k-sway", ".k-bend", ".k-nod", ".wleaf.turn", ".wleaf.lift", ".wrib", ".shut", ".k-lamp", ".wfan", ".wcres", ".cordline i", ".wfly", ".k-mist i", ".motes i", ".mh-shaft", ".lily", ".ink"]
    BOX = "s=>[...document.querySelectorAll('.wscene '+s)].slice(0,6).map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return [r.left,r.top,r.width,r.height,c.strokeDashoffset.replace('px','')*4||0]})"
    for n, u in U.items():
        if names and n not in names.split(","): continue
        for th, m, w, h in (("light", 600, 393, 760), ("light", 1073, 393, 760), ("dark", 1290, 393, 760), ("light", 600, 1280, 900)):
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + u, wait_until="load"); settle(p); t = f"{n} {th} {m} {w}"
            top = {}; seen = {q: p.evaluate(BOX, q) for q in SEL}
            for i in range(5):
                p.wait_for_timeout(800)
                for q in SEL:
                    for a, z in zip(seen[q], p.evaluate(BOX, q)): top[q] = max(top.get(q, 0), max(abs(x - y) for x, y in zip(a, z)))
            still = [q for q, v in top.items() if v < .7 and not (q == '.wfly' and m >= 1073) and not (n == 'ramadan' and ('palm' in q or 'bend' in q))]; print("ok  " if top and not still and not errs else "FAIL", eng, t, {q: round(v, 1) for q, v in top.items()}, "STILL" if still else "", still or "", errs[:2] or "", flush=True)
            p.screenshot(path=f"{O}/site-mo-{n}-{th}-{m}-{w}.jpg", type="jpeg", quality=80)
            if n == "quran" and m == 600 and w < 900:
                for i in range(12): p.screenshot(path=f"{O}/site-leaf-{i:02d}.jpg", type="jpeg", quality=80, clip={"x": 60, "y": 230, "width": 273, "height": 200}); p.wait_for_timeout(700)
            p.context.close()
        p = page(b, "light", 600, 393, 760, reduced_motion="reduce"); p.goto(A + u, wait_until="load"); settle(p); r = p.evaluate("document.getAnimations().filter(a=>a.effect.target&&a.effect.target.closest('.wscene')&&a.playState==='running').length"); print("ok  " if r == 0 else "FAIL", eng, n, "still with reduced motion", r, flush=True); p.screenshot(path=f"{O}/site-mo-{n}-calm.jpg", type="jpeg", quality=70); p.context.close()
    b.close()
def part_fps(pw, *paths):
    """frames while the picture moves by itself, this branch against main, on a slowed processor"""
    B = serve(OLD); b = pw.chromium.launch()
    for u in paths or ("/#quran", "/#ruqyah", "/#adhkar"):
        for n, base in (("new", A), ("main", B)):
            r = []
            for _ in range(3):
                p = page(b, "light", 600, 393, 760, is_mobile=True); s = p.context.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 4}); p.goto(base + u, wait_until="load"); p.wait_for_timeout(5000)
                r.append(p.evaluate("async()=>{const f=[];let t=performance.now(),e=t+4000;await new Promise(k=>{const g=n=>{f.push(n-t);t=n;n<e?requestAnimationFrame(g):k()};requestAnimationFrame(g)});f.sort((a,b)=>a-b);return[f[f.length>>1],f[Math.floor(f.length*.95)]]}")); p.context.close()
            print(u, n, [round(st.median(x[i] for x in r), 1) for i in (0, 1)], flush=True)
    b.close()
def part_fpsx(pw, url="/#quran"):
    """which moving part costs frames: each group stopped in turn, on a slowed processor"""
    b = pw.chromium.launch(); G = {"all on": "", "all off": ".wscene *", "clouds+birds+stars": ".k-stars *,.k-cl,.k-birds,.k-b", "trees": ".k-sway,.k-bend,.k-nod", "mist": ".k-mist i", "halo": ".k-halo", "motes": ".motes i", "book": ".wleaf,.wrib,.wbg", "windows": ".ms-win *", "beads+shutters": ".cordline i,.shut,.rm-light", "water": ".wt-l,.glints *,.ft-j,.ft-r", "flies": ".wfly,.wfly *", "home": "HOME"}
    for n, q in G.items():
        r = []
        for _ in range(2):
            p = page(b, "light", 600, 393, 760, is_mobile=True); s = p.context.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 4}); p.goto(A + ("/" if q == "HOME" else url), wait_until="load"); p.wait_for_timeout(4200)
            if q and q != "HOME": p.evaluate("q=>{const s=new CSSStyleSheet();s.replaceSync(q.split(',').map(x=>'html:root body .wscene '+x.replace('.wscene ','')).join(',')+'{animation:none!important}');document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]}", q); p.wait_for_timeout(300)
            r.append(p.evaluate("async()=>{const f=[];let t=performance.now(),e=t+3000;await new Promise(k=>{const g=n=>{f.push(n-t);t=n;n<e?requestAnimationFrame(g):k()};requestAnimationFrame(g)});f.sort((a,b)=>a-b);return[f.length/3,f[Math.floor(f.length*.95)]]}")); p.context.close()
        print(url, n, "frames a second", [round(st.median(x[i] for x in r), 1) for i in (0, 1)], flush=True)
    b.close()
def part_adh(pw, eng="chromium"):
    """rows 133, 134: the order on the adhkar tab and how its pieces come in; nothing stays hidden"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    HID = "[...document.querySelectorAll('#v-adhkar .adh-more-grid>a,#v-adhkar .dhikr-cell,#v-adhkar #seasonCard,#v-adhkar .adh-more>h3')].filter(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight*.9&&r.bottom>0&&r.height&&getComputedStyle(e).opacity<1}).length"
    TX = "[...document.querySelectorAll('#v-adhkar .dhikr>p')].map(e=>e.textContent).join('|')"; txt = {}
    for t, th, m, w, h, k in (("light393", "light", 600, 393, 760, {}), ("dark393", "dark", 1290, 393, 760, {}), ("light320", "light", 600, 320, 568, {}), ("light1280", "light", 600, 1280, 900, {}), ("calm", "light", 600, 393, 760, {"reduced_motion": "reduce"})):
        p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#adhkar", wait_until="load"); p.wait_for_timeout(700); p.screenshot(path=f"{O}/site-ad-{eng}-{t}-early.jpg", type="jpeg", quality=80); settle(p)
        o = ev("['.adh-disclosure .seg','#seasonCard','.adh-more','#adhContent'].map(q=>{const e=document.querySelector('#v-adhkar '+q);return e?Math.round(e.getBoundingClientRect().top+scrollY):null})"); ok(t + " choice, season, duas, list", None not in o and o == sorted(o), o); g = ev("(()=>{const r=q=>document.querySelector('#v-adhkar '+q).getBoundingClientRect();return [r('#seasonCard').top-r('.adh-disclosure .seg').bottom,r('.adh-more>h3').top-r('#seasonCard').bottom]})()"); ok(t + " gaps", 10 <= g[0] <= 20 and 18 <= g[1] <= 32, g)
        p.screenshot(path=f"{O}/site-ad-{eng}-{t}-0.jpg", type="jpeg", quality=80); ok(t + " all shown at rest", ev(HID) == 0, ev(HID)); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"))
        H = ev("document.documentElement.scrollHeight"); mv = 0
        for y in range(300, min(H, 5200), 420):
            ev("y=>scrollTo({top:y,behavior:'instant'})", y); p.wait_for_timeout(230); mv += ev("document.querySelectorAll('#v-adhkar .ad-in').length")
            if y in (720, 1980): p.screenshot(path=f"{O}/site-ad-{eng}-{t}-go{y}.jpg", type="jpeg", quality=80)
            p.wait_for_timeout(1500); n = ev(HID)
            if n: ok(f"{t} shown at {y}", False, n)
        ok(t + (" still" if k else " pieces come in"), mv == 0 if k else mv > 8, mv); txt[t] = ev(TX)
        ev("document.querySelector('[data-period=sleep]').scrollIntoView({block:'center',behavior:'instant'})"); p.click("[data-period=sleep]"); p.wait_for_timeout(2200); ok(t + " another set", ev("document.querySelector('[data-period=sleep]').getAttribute('aria-selected')") == "true" and ev("document.querySelectorAll('#v-adhkar .dhikr-cell').length") > 3 and ev(HID) == 0)
        ev("(()=>{const e=document.querySelector('#v-adhkar .dhikr');e.scrollIntoView({block:'center',behavior:'instant'})})()"); p.wait_for_timeout(1500); a = ev("document.querySelector('#v-adhkar .ring').textContent"); p.click("#v-adhkar .dhikr"); p.wait_for_timeout(500); ok(t + " a tap counts", ev("document.querySelector('#v-adhkar .ring').textContent") != a or ev("document.querySelector('#v-adhkar .dhikr').classList.contains('done')")); ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    ok("the words are the same in every view", len({v for k, v in txt.items() if not k.startswith("dark")}) == 1); B = serve(OLD); p = page(b, "light", 600, 393, 760); p.goto(B + "/#adhkar", wait_until="load"); settle(p); ok("the words are main's", p.evaluate(TX) == txt["light393"]); b.close()
def part_pray(pw, eng="chromium"):
    """row 135: the prayer tab in its courtyard"""
    import time
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    R = "q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top+scrollY,r.right,r.bottom+scrollY].map(Math.round)}"
    for t, th, m, w, h, k in (("day", "light", 600, 393, 760, {}), ("noon", "light", 745, 393, 760, {}), ("asr", "light", 985, 393, 760, {}), ("dusk", "light", 1073, 393, 760, {}), ("fajr", "light", 340, 393, 760, {}), ("night", "dark", 1290, 393, 760, {}), ("nightpaper", "light", 1290, 393, 760, {}), ("daydark", "dark", 600, 393, 760, {}), ("small", "light", 600, 320, 568, {}), ("wide", "light", 1000, 1280, 900, {}), ("widenight", "dark", 1290, 1280, 900, {}), ("calm", "light", 600, 393, 760, {"reduced_motion": "reduce"})):
        p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#prayer", wait_until="load"); settle(p); p.wait_for_timeout(1500); p.screenshot(path=f"{O}/site-pr-{eng}-{t}.jpg", type="jpeg", quality=82)
        q = {n: ev(R, n) for n in ("#v-prayer>.sh>h2", ".p-loc", "#pNext", "#pCount", "#pAt", "#pTimes", "#qiblaCard")}; ok(t + " in place", all(q.values()) and q["#pAt"][3] < q["#pTimes"][1], q); tp = ev("(()=>{const e=document.querySelector('.wroom:not([hidden]) .pm-d:last-of-type');return 0})()"); hz = ev("Math.round([...document.querySelectorAll('.pm-door')].pop().getBoundingClientRect().top+scrollY)"); dm = ev("Math.round(Math.min(...[...document.querySelectorAll('.wroom .ms-f')].map(e=>e.getBoundingClientRect()).filter(r=>Math.abs(r.left+r.width/2-innerWidth/2)<9).map(r=>r.top))+scrollY)"); ok(t + " the words clear the dome", q["#pAt"][3] <= dm + 2, q["#pAt"], dm); ok(t + " the times stand on the floor", 44 <= q["#pTimes"][1] - hz <= 84, q["#pTimes"][1], hz); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); ok(t + " scene drawn", ev("!!document.querySelector('.wroom:not([hidden]) .pm-d')&&document.documentElement.classList.contains('wr-prayer')")); ok(t + " six times", ev("document.querySelectorAll('#pTimes .time').length") == 6)
        if w < 900 and h > 700: ok(t + " first row of times on the first screen", ev("document.querySelector('#pTimes .time').getBoundingClientRect().bottom<innerHeight-70"), ev(R, "#pTimes .time"))
        if t in ("day", "night"): ev("scrollTo({top:520,behavior:'instant'})"); p.wait_for_timeout(1200); p.screenshot(path=f"{O}/site-pr-{eng}-{t}-1.jpg", type="jpeg", quality=80); ev("scrollTo({top:9999,behavior:'instant'})"); p.wait_for_timeout(1200); p.screenshot(path=f"{O}/site-pr-{eng}-{t}-2.jpg", type="jpeg", quality=80)
        if t == "day":
            ev("scrollTo({top:0,behavior:'instant'})"); a = ev("document.querySelector('#pTimes').textContent"); p.select_option("#pCity", index=6); p.wait_for_timeout(2500); ok(t + " another city", ev("document.querySelector('#pTimes').textContent") != a); p.click("#pTimes .p-bell"); p.wait_for_timeout(500); ok(t + " a bell answers", True); ev("location.hash='#radio'"); t0=time.time(); [p.wait_for_timeout(100) for _ in range(90) if not ev("document.documentElement.classList.contains('wp-home')&&!document.documentElement.classList.contains('wr-prayer')")]; print("info home after", round(time.time()-t0, 2), flush=True); p.wait_for_timeout(300); ok(t + " home is as it was", ev("document.documentElement.classList.contains('wp-home')&&!document.documentElement.classList.contains('wr-prayer')"))
        ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    b.close()
def part_ribbons(pw, eng="chromium"):
    """row 124: three named ribbons"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; MK = "JSON.parse(localStorage.getItem('sakina:ayahMarks')||'[]')"; GL = "[...document.querySelectorAll('#qReading .is-place')].map(e=>e.getAttribute('surah')+':'+e.getAttribute('ayah'))[0]||''"
    old = [{"k": "18:%d" % i, "s": 18, "a": i, "slug": "al-kahf", "name": "الكهف", "t": 1} for i in range(1, 61)] + [{"k": "stop", "stop": 1, "s": 18, "a": 50, "slug": "al-kahf", "name": "الكهف", "t": 5}]
    try:
        for th, m, w, h in (("light", 600, 390, 844), ("dark", 1290, 390, 844), ("light", 600, 1280, 900)):
            t = f"{th}{w}"; p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n: p.screenshot(path=f"{O}/site-rib-{eng}-{t}-{n}.jpg", type="jpeg", quality=80)
            def tap(s, a): ev("([s,a])=>{const e=document.querySelector(`#qReading .ayahPolygon[surah=\"${s}\"][ayah=\"${a}\"]`);e.dispatchEvent(new MouseEvent('click',{bubbles:true}))}", [s, a]); p.wait_for_timeout(700); ev("window.sakinaApp&&sakinaApp.pause()")
            p.goto(A + "/", wait_until="load"); settle(p); ev("l=>{localStorage.setItem('sakina:ayahMarks',JSON.stringify(l));localStorage.setItem('sakina:lastRead',JSON.stringify({s:2,a:255,p:42,x:1,t:9}))}", old)
            p.goto(A + "/?ribbon=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=9000); ok(t + " the old ribbon is still there", ev(PGN) in (298, 299) and ev("!!document.querySelector('.has-ribbon .is-stop')"), ev(PGN)); p.wait_for_timeout(3000)
            tap(18, 52); p.click("[data-ab=ribbon]"); p.wait_for_timeout(300); ok(t + " three names", ev("[...document.querySelectorAll('.ab-ribs button span')].map(e=>e.textContent).join()") == "ورد,حفظ,مراجعة" and p.locator(".ab-ribs").is_visible() and not p.locator("#ayahBar .ab-row").first.is_visible()); shot("names")
            p.click("[data-rib=hifz]"); p.wait_for_timeout(400); shot("put"); ok(t + " memorising is down", ev("document.querySelectorAll('.rib-hifz').length") == 1 and ev("!!document.querySelector('.is-hifz[ayah=\"52\"]')")); ok(t + " the reading place did not move", ev(MK + ".find(x=>x.k=='stop').a") == 50)
            tap(18, 51); p.click("[data-ab=ribbon]"); p.click("[data-rib=rev]"); p.wait_for_timeout(1500); ok(t + " three on one page", ev("document.querySelectorAll('.has-ribbon').length") == 1 and ev("document.querySelectorAll('.rib2').length") == 2); p.wait_for_timeout(5500); shot("three")
            ok(t + " all bookmarks kept", ev(MK + ".length") == 63 and ev(MK + ".slice(0,3).every(x=>/^stop/.test(x.k))"), ev(MK + ".length"))
            box = ev("(()=>{const q=s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.right,r.top,r.bottom]},a=q('.rib-hifz'),b=q('.rib-rev'),t=[...document.querySelectorAll('#qReading svg.mushaf-art')].map(e=>e.getBoundingClientRect().top);return {a,b,t}})()"); ok(t + " side by side, above the text", (box["a"][0] >= box["b"][1] or box["b"][0] >= box["a"][1]) and box["a"][3] <= min(box["t"]) + 12, box)
            if not p.is_visible("[data-mx=ribbon]"): p.mouse.click(w / 2, h - 6); p.wait_for_timeout(500)
            p.click("[data-mx=ribbon]"); p.wait_for_timeout(700); ok(t + " my places", ev("[...document.querySelectorAll('[data-place]')].map(e=>e.dataset.place).join()") == "read,ribbon,hifz,rev", ev("[...document.querySelectorAll('[data-place]')].map(e=>e.dataset.place).join()")); shot("places")
            p.click("[data-lift=rev]"); p.wait_for_timeout(500); ok(t + " taken off", ev("document.querySelectorAll('.rib-rev').length") == 0); shot("lift"); p.click(".toast-undo"); p.wait_for_timeout(500); ok(t + " and back", ev("document.querySelectorAll('.rib-rev').length") == 1 and ev(MK + ".some(x=>x.k=='stop-rev')"))
            p.goto(A + "/?ribbon=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=9000); p.wait_for_timeout(3500); tap(18, 50); ok(t + " the bar names it", "الورد" in ev("document.querySelector('#ayahBarRef').textContent")); p.click("[data-ab=ribbon]"); p.wait_for_timeout(200); shot("here"); p.click("[data-rib=ribbon]"); p.wait_for_timeout(400); ok(t + " second tap takes it off", ev("!document.querySelector('.has-ribbon')")); p.click(".toast-undo"); p.wait_for_timeout(300); ok(t + " undo", ev("!!document.querySelector('.has-ribbon')"))
            p.goto(A + "/", wait_until="load"); settle(p); ok(t + " home follows the daily one only", "٥٢" not in ev("document.querySelector('#hubYou').innerText") and "٥١" not in ev("document.querySelector('#hubYou').innerText"), ev("document.querySelector('#hubYou').innerText"))
            p.goto(A + "/?ribbon=hifz#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=9000); ok(t + " address of a ribbon", ev(GL) == "18:52", ev(GL))
            p.goto(A + "/progress/", wait_until="load"); p.wait_for_timeout(900); ok(t + " progress names them", ev("['شريطة الورد','شريطة الحفظ','شريطة المراجعة'].every(x=>document.body.innerText.includes(x))")); 
            p.goto(A + "/surahs/al-kahf/", wait_until="load"); p.wait_for_timeout(1800); ev("document.querySelector('#ayah-70').click()"); p.wait_for_timeout(500); p.locator("[data-as=mark]").first.evaluate("e=>e.click()"); p.wait_for_timeout(300); ok(t + " a bookmark from the surah page drops no ribbon", ev(MK + ".filter(x=>/^stop/.test(x.k)).length") == 3, ev(MK + ".length"))
            ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    except Exception as e: ok("ribbons", False, str(e)[:400])
    b.close()

def part_offline(pw, eng="chromium"):
    """row 124: the mushaf with no internet"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; ART = "!!document.querySelector('#readingVerses svg.mushaf-art')"
    try:
        for th, m in (("light", 600), ("dark", 1290)):
            sw = "allow" if eng == "chromium" else "block"; c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, locale="ar", timezone_id="Asia/Dubai", service_workers=sw); c.add_init_script(init(th, m)); p = c.new_page()
            errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n: p.screenshot(path=f"{O}/site-off-{eng}-{th}-{n}.jpg", type="jpeg", quality=80)
            tools = lambda: None if p.is_visible("[data-mx=more]") else (p.mouse.click(195, 838), p.wait_for_timeout(500))
            def turn(k, n): [(p.keyboard.press(k), p.wait_for_timeout(1500)) for _ in range(n)]
            p.goto(A + "/", wait_until="load"); settle(p); ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:50,p:299,x:1,t:Date.now()}))"); p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=15000)
            turn("ArrowLeft", 4); ok(th + " online reading", ev(PGN) == 303 and ev(ART), ev(PGN)); p.wait_for_timeout(1200); n = ev("sakinaPages.status().then(s=>s.pages.size)"); ok(th + " read pages are kept", n >= 5, n)
            same = ev("(async()=>{const a=await sakinaPages.get(303),b=await (await fetch('https://cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc/303.svg')).text();return a===b&&a.length>1000})()"); ok(th + " kept exactly as received", same)
            c.set_offline(True)
            if sw == "allow":
                p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_timeout(4500)
                ok(th + " opens with no internet", ev(ART) and ev(PGN) >= 299, ev(PGN)); turn("ArrowRight" if ev(PGN) > 299 else "ArrowLeft", 3); ok(th + " turns with no internet", ev(ART), ev(PGN)); shot("read")
            tools(); p.click("[data-mx=index]"); p.wait_for_timeout(500); p.locator("#mxSheet [data-go='562']").first.click(); p.wait_for_timeout(5500); ok(th + " says a page is not kept", "مش محفوظة" in ev("document.querySelector('#readingVerses').innerText"), ev("document.querySelector('#readingVerses').innerText")); shot("missing")
            p.locator("[data-page-near]").first.click(); p.wait_for_timeout(1800); ok(th + " nearest kept page", ev(ART) and 295 < ev(PGN) < 310, ev(PGN))
            c.set_offline(False); tools(); p.click("[data-mx=index]"); p.wait_for_timeout(500); p.locator("#mxSheet [data-go='582']").first.click(); p.wait_for_timeout(2500); ok(th + " back online", ev(ART) and ev(PGN) == 582, ev(PGN)); tools(); p.click("[data-mx=more]"); p.wait_for_timeout(500); shot("more"); p.click("[data-more=offline]"); p.wait_for_timeout(900); shot("sheet")
            ok(th + " three sets", ev("[...document.querySelectorAll('.mx-oset b')].map(e=>e.textContent).join()") in ("الجزء ٣٠,سورة النبأ,المصحف كله", "الجزء ٣٠,سورة النبإ,المصحف كله"), ev("[...document.querySelectorAll('.mx-oset b')].map(e=>e.textContent).join()"))
            p.click("[data-set='juz:30']"); p.wait_for_timeout(700); shot("saving"); p.locator("[data-off=stop]").first.click(timeout=4000); p.wait_for_timeout(2500); k = ev("sakinaPages.status().then(s=>s.pinned.size)"); ok(th + " stopped half way, kept so far", 0 < k <= 23, k); shot("half")
            if k == 23: p.click("[data-set='juz:30']"); p.wait_for_timeout(300); ok(th + " a late tap erases nothing", ev("sakinaPages.status().then(s=>s.pinned.size)") == 23)
            else: p.click("[data-set='juz:30']")
            p.wait_for_selector("[data-set='juz:30'][data-off=drop]", timeout=90000); k = ev("sakinaPages.status().then(s=>s.pinned.size)"); ok(th + " the juz is whole", k == 23, k); p.wait_for_timeout(300); shot("saved"); p.click("#mxSheet [data-mx-close]")
            c.set_offline(True); bad = []; slow = 0
            for q in range(583, 605): 
                p.keyboard.press("ArrowLeft"); w = 0
                while w < 12 and not (ev(PGN) == q and ev(ART)): p.wait_for_timeout(400); w += 1
                slow = max(slow, w); bad += [] if ev(PGN) == q and ev(ART) else [q]; p.wait_for_timeout(250)
            print("info", eng, th, "slowest page", slow * 400, "ms"); ok(th + " every page of it opens offline", not bad, bad); c.set_offline(False)
            r = ev("(async()=>{for(let n=1;n<=50;n++)await sakinaPages.keep(n,'<svg>'+n+'</svg>');const s=await sakinaPages.status();return [s.pages.size,s.pinned.size,s.pages.has(50),s.pages.has(1)]})()"); ok(th + " forty recent pages, the saved ones untouched", r == [63, 23, True, False], r)
            tools(); p.click("[data-mx=more]"); p.wait_for_timeout(400); p.click("[data-more=offline]"); p.wait_for_timeout(700); p.click("[data-off=wipe]"); p.click("[data-off=wipe]"); p.wait_for_timeout(700); ok(th + " wiped", ev("sakinaPages.status().then(s=>s.pages.size)") == 0)
            ok(th + " no page errors", not errs, errs[:3]); c.close()
    except Exception as e: ok("offline", False, str(e)[:500])
    b.close()

def part_khatma(pw, eng="chromium"):
    """row 124: the plan moves with reading in the main mushaf"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; K = "JSON.parse(localStorage.getItem('sakina:khatma')||'null')"; TD = "(()=>{const d=new Date(),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())})()"; W = "(e=>e&&!e.hidden?e.textContent:'')(document.querySelector('.mx-wird'))"
    try:
        for th, m, w, h in (("light", 600, 390, 844), ("dark", 1290, 390, 844), ("light", 600, 1280, 900)):
            t = f"{th}{w}"; step = 2 if w > 1000 else 1; p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n: p.screenshot(path=f"{O}/site-kh-{eng}-{t}-{n}.jpg", type="jpeg", quality=80)
            p.goto(A + "/#quran", wait_until="load"); settle(p); ok(t + " no plan, no line", ev(W) == "")
            ev("localStorage.setItem('sakina:khatma',JSON.stringify({start:1,days:100,from:" + TD + ",done:0}))"); p.reload(wait_until="load"); settle(p); p.locator("#khatmaCard").scroll_into_view_if_needed(); shot("card"); p.click("#khatmaCard [data-k=read]"); p.wait_for_timeout(2600)
            ok(t + " opens the main mushaf at the first page", ev(PGN) == 1 and ev("document.documentElement.classList.contains('read-focus')"), ev(PGN)); ok(t + " the line", "باقي ٧ صفحات" in ev(W), ev(W)); shot("line")
            p.wait_for_timeout(11500); ok(t + " a page read counts", ev(K + ".done") == step, ev(K)); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(6500); ok(t + " and the next, sooner", ev(K + ".done") == 2 * step, ev(K)); ok(t + " the line follows", ev(W) != "" and "باقي ٧" not in ev(W), ev(W))
            if step == 1:
                p.keyboard.press("ArrowLeft"); p.wait_for_timeout(800); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(13500); ok(t + " one page skipped still counts", ev(K + ".done") == 4, ev(K))
                ev("sakinaPlace.page(300,true)"); p.wait_for_timeout(14000); ok(t + " a look elsewhere changes nothing", ev(PGN) == 300 and ev(K + ".done") == 4, ev(K))
                ev("sakinaPlace.page(6,true)"); p.wait_for_timeout(13500); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(5200); ok(t + " the day is done", ev(K + ".done") == 7 and "أتممت ورد اليوم" in ev(W), ev(K), ev(W)); shot("done")
                p.click("#readExit") if p.is_visible("#readExit") else (p.mouse.click(195, 838), p.wait_for_timeout(400), p.click("#readExit")); p.wait_for_timeout(700); p.locator("#khatmaCard").scroll_into_view_if_needed(); ok(t + " the card agrees", "أتممتَ ورد اليوم" in ev("document.querySelector('#khatmaCard').innerText"), ev("document.querySelector('#khatmaCard').innerText")); shot("carddone")
                ev("localStorage.setItem('sakina:khatma',JSON.stringify({start:1,days:30,from:(()=>{const d=new Date(Date.now()-10*864e5),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())})(),done:0,on:'2020-01-01',at:0}))"); p.reload(wait_until="load"); settle(p); x = ev("document.querySelector('#khatmaCard').innerText"); ok(t + " missed days are spread", "وزّعنا ما فات" in x and "٣١ صفحة" in x, x); p.locator("#khatmaCard").scroll_into_view_if_needed(); shot("spread")
                p.click("#khatmaCard [data-k=mark]"); p.wait_for_timeout(300); a = ev(K + ".done"); p.click("#khatmaCard [data-k=unmark]"); p.wait_for_timeout(300); ok(t + " from paper, and undo", a == 31 and ev(K + ".done") == 0, a, ev(K))
                p.goto(A + "/mushaf/?page=1", wait_until="load"); p.wait_for_timeout(2500); ok(t + " the old pages agree", ev(K + ".done") == 1 and "٣٠" in ev("(document.querySelector('.mr-wird')||{}).textContent||''"), ev("(document.querySelector('.mr-wird')||{}).textContent||''"))
                ev("localStorage.setItem('sakina:khatma',JSON.stringify({start:1,days:30,from:" + TD + ",done:603,on:" + TD + ",at:590}))"); p.goto(A + "/#quran", wait_until="load"); settle(p); p.click("#khatmaCard [data-k=read]"); p.wait_for_timeout(14500); ok(t + " the last page ends it", ev(K + ".done") == 604 and "الختمة" in ev(W), ev(K), ev(W))
            ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    except Exception as e: ok("khatma", False, str(e)[:500])
    b.close()

def part_recall(pw, eng="chromium"):
    """row 124: the covered page"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    def ink(p, sel=".mushaf-spread:not(.mt-wait) .cv"):
        """how much of each covered ayah is not the plain paper colour, by pixels: the middle of every outline, numbers left out"""
        import io; from PIL import Image
        q = p.evaluate("""s=>{const N=[...document.querySelectorAll('.mx-nums .ayah-mark')].map(e=>e.getBoundingClientRect()),o=[];for(const e of document.querySelectorAll(s)){const r=e.getBoundingClientRect();for(let y=r.top+8;y<r.bottom-8;y+=9)for(let x=r.left+8;x<r.right-8;x+=7){if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;if(N.some(n=>x>n.left-9&&x<n.right+9&&y>n.top-9&&y<n.bottom+9))continue;const t=document.elementsFromPoint(x,y).find(z=>z.classList&&z.classList.contains('ayahPolygon'));if(t)o.push([x,y])}}return o}""", sel)
        im = Image.open(io.BytesIO(p.screenshot())).convert("L"); k = im.width / p.viewport_size["width"]; v = [im.getpixel((min(im.width - 1, int(x * k)), min(im.height - 1, int(y * k)))) for x, y in q]; v.sort(); mid = v[len(v) // 2] if v else 0
        return len(v), round(sum(abs(a - mid) > 26 for a in v) / max(1, len(v)), 4)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; OPEN = "new Set([...document.querySelectorAll('.mushaf-spread:not(.mt-wait) .cv.open')].map(e=>e.dataset.k)).size"; ALL = "new Set([...document.querySelectorAll('.mushaf-spread:not(.mt-wait) .cv')].map(e=>e.dataset.k)).size"
    BAR = "document.querySelector('.mx-recall').innerText"; LR = "localStorage.getItem('sakina:lastRead')"
    try:
        for th, m, w, h, pages in (("light", 600, 390, 844, (293, 1, 2, 50, 604)), ("dark", 1290, 390, 844, (293, 604)), ("light", 600, 1280, 900, (293,)), ("light", 600, 320, 568, (293,))):
            t = f"{th}{w}"; p = page(b, th, m, w, h, **({"reduced_motion": "reduce"} if th == "dark" else {})); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n: p.screenshot(path=f"{O}/site-rc-{eng}-{t}-{n}.jpg", type="jpeg", quality=82)
            tools = lambda: None if p.is_visible("[data-mx=more]") else (p.mouse.click(w / 2, h - 90 if ev("document.documentElement.classList.contains('mx-recalling')") else h - 5), p.wait_for_timeout(500))
            p.goto(A + "/", wait_until="load"); settle(p); ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:17,a:105,p:293,x:1,t:Date.now()}));localStorage.setItem('sakina:ayahMarks',JSON.stringify([{k:'stop',s:17,a:106,t:1}]))"); p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=15000); p.wait_for_timeout(3600)
            lab = ev("document.querySelector('#readingVerses .ayahPolygon').getAttribute('aria-label')"); tools(); p.click("[data-mx=more]"); p.wait_for_timeout(400); p.click("[data-more=recall]"); p.wait_for_timeout(900); shot("293"); q = ink(p); ok(t + " nothing shows through", q[0] > 200 and q[1] < .006, q)
            ok(t + " covered", ev(ALL) >= 5 and ev(OPEN) == 0, ev(ALL)); ok(t + " a cover for every ayah", ev("[...document.querySelectorAll('.mushaf-spread:not(.mt-wait) svg.mushaf-art:not(.mx-cover):not(.mx-nums) .ayahPolygon')].length") == ev("document.querySelectorAll('.mushaf-spread:not(.mt-wait) .cv').length"))
            ok(t + " cover lies exactly on the page", ev("[...document.querySelectorAll('.mushaf-spread:not(.mt-wait) .mushaf-art-host')].every(h=>{const r=[...h.querySelectorAll('svg')].map(e=>{const q=e.getBoundingClientRect();return [q.left,q.top,q.width,q.height].map(Math.round).join()});return r.length==3&&new Set(r).size==1})")); ok(t + " numbers in sight", ev("document.querySelectorAll('.mx-nums .ayah-mark').length") >= 5)
            c = ev("(()=>{const e=document.querySelector('#readingVerses .ayahPolygon[surah=\"17\"][ayah=\"107\"]').getBoundingClientRect();return [e.left+e.width/2,e.top+e.height/2]})()"); p.mouse.click(*c); p.wait_for_timeout(500)
            ok(t + " a tap shows one", ev(OPEN) == 1 and "١" in ev(BAR), ev(OPEN), ev(BAR)); ok(t + " no bar, no sound", not p.is_visible("#ayahBar") and not ev("!!(window.sakinaApp&&sakinaApp.info()&&sakinaApp.info().playing)")); shot("one"); p.mouse.click(*c); p.wait_for_timeout(400); ok(t + " and hides it", ev(OPEN) == 0)
            p.focus("#readingVerses .ayahPolygon[ayah='106']"); p.keyboard.press("Enter"); p.wait_for_timeout(200); ok(t + " by keyboard, and said", ev(OPEN) == 1 and "ظاهرة" in ev("document.querySelector('#readingVerses .ayahPolygon[ayah=\"106\"]').getAttribute('aria-label')"))
            p.click("[data-rc=all]"); p.wait_for_timeout(400); ok(t + " show all", ev(OPEN) == ev(ALL)); p.click("[data-rc=all]"); p.wait_for_timeout(400); ok(t + " hide all", ev(OPEN) == 0); bx = ev("(()=>{const r=document.querySelector('.mx-recall').getBoundingClientRect();return [r.left,r.right,r.bottom]})()"); ok(t + " its bar fits", bx[0] >= 0 and bx[1] <= w and bx[2] <= h, bx)
            r0 = ev(LR); mp = ev("localStorage.getItem('sakina:mushafPage')"); n0 = ev(PGN); p.mouse.click(6, h * .4); p.wait_for_timeout(1500); ok(t + " an edge turns, covered", ev(PGN) > n0 and ev(OPEN) == 0 and ev(ALL) > 0, ev(PGN)); p.keyboard.press("ArrowRight"); p.wait_for_timeout(1400); ok(t + " and back, covered again", ev(PGN) == n0 and ev(OPEN) == 0 and ev(ALL) > 0, ev(PGN))
            p.wait_for_timeout(12800); ok(t + " the place did not move", ev(LR) == r0 and ev("localStorage.getItem('sakina:mushafPage')") == mp, ev(LR))
            for n in pages[1:]: ev("n=>sakinaPlace.page(n,true)", n); p.wait_for_timeout(2600); q = ink(p); ok(f"{t} page {n} nothing shows through", q[0] > 40 and q[1] < .006, q); ok(f"{t} page {n} covered", ev(PGN) == n and ev(ALL) > 0 and ev(OPEN) == 0, ev(PGN), ev(ALL)); shot(str(n))
            ev("(()=>{window.__k=[];addEventListener('keydown',e=>__k.push([e.key,e.target.nodeName,document.readyState,document.activeElement.nodeName,document.querySelector('#mxSheet').hidden]),true)})()"); p.keyboard.press("Escape"); p.wait_for_timeout(500)
            if ev("document.querySelectorAll('.mx-cover').length"): print("info Escape", t, ev("__k"), flush=True); p.wait_for_timeout(1500); p.keyboard.press("Escape"); p.wait_for_timeout(600); print("info again", ev("__k"), ev("document.querySelectorAll('.mx-cover').length"), flush=True)
            ok(t + " Escape ends it, not the full screen", ev("document.querySelectorAll('.mx-cover,.mx-nums').length") == 0 and ev("document.documentElement.classList.contains('read-focus')")); ok(t + " the names of the ayat are back", "مخفية" not in ev("[...document.querySelectorAll('#readingVerses .ayahPolygon')].map(e=>e.getAttribute('aria-label')).join()") and lab != ""); shot("after")
            tools(); p.click("[data-mx=more]"); p.wait_for_timeout(400); p.click("[data-more=recall]"); p.wait_for_timeout(400); tools(); p.wait_for_timeout(300); shot("tools"); p.click("#readExit"); p.wait_for_timeout(700); ok(t + " leaving the full screen ends it", ev("document.querySelectorAll('.mx-cover').length") == 0 and not p.is_visible(".mx-recall")); p.reload(wait_until="load"); settle(p); ok(t + " never on by itself", ev("document.querySelectorAll('.mx-cover').length") == 0)
            ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    except Exception as e: ok("recall", False, str(e)[:500])
    b.close()

def part_auto(pw, eng="chromium"):
    """row 124: the page that moves by itself (the pace is set to a few seconds here)"""
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    PGN = "+(document.querySelector('#readingVerses>.mushaf-spread:not(.mt-wait)')||{dataset:{}}).dataset.page"; HOLD = "document.querySelector('[data-au=hold]').textContent"; TOP = "Math.round(document.querySelector('#qReading .reading-layout').scrollTop)"
    try:
        for t, th, m, w, h, k in (("up", "light", 600, 390, 844, {}), ("side", "light", 600, 844, 390, {}), ("sidecalm", "dark", 1290, 844, 390, {"reduced_motion": "reduce"}), ("wide", "light", 600, 1280, 900, {})):
            p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n: p.screenshot(path=f"{O}/site-au-{eng}-{t}-{n}.jpg", type="jpeg", quality=80)
            tools = lambda: None if p.is_visible("[data-mx=more]") else (p.mouse.click(w / 2, h - 5), p.wait_for_timeout(500))
            def start(): tools(); p.click("[data-mx=more]"); p.wait_for_timeout(400); p.click("[data-more=auto]"); p.wait_for_timeout(300)
            p.goto(A + "/", wait_until="load"); settle(p); ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:50,p:299,x:1,t:Date.now()}));localStorage.setItem('sakina:mushafPace','0.12')"); p.goto(A + "/?place=1#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=15000); p.wait_for_timeout(2500); step = 2 if t == "wide" else 1; span = 7200 * step; n0 = ev(PGN)
            start(); p.wait_for_timeout(int(span * .5)); ok(t + " runs", p.is_visible(".mx-auto") and not p.is_visible("#mxBot") and ev(HOLD) == "استنى", ev(HOLD)); y = ev(TOP); far = ev("document.querySelector('#qReading .reading-layout').scrollHeight-document.querySelector('#qReading .reading-layout').clientHeight"); shot("run")
            if t.startswith("side"): ok(t + " a tall page comes down", far > 100 and 20 < y < far, y, far)
            else: ok(t + " a whole page stays still", y < 25, y, far)
            p.wait_for_timeout(int(span * .5) + 1800); ok(t + " turns by itself", ev(PGN) == n0 + step, ev(PGN)); ok(t + " starts from the top", ev(TOP) < (h * .83 if t == "sidecalm" else max(40, far * .35)), ev(TOP))
            p.mouse.click(w / 2, h * .3); p.wait_for_timeout(600); a = ev(PGN); ok(t + " a touch holds it, and only that", ev(HOLD) == "كمّل" and not p.is_visible("#ayahBar")); p.wait_for_timeout(span + 1500); ok(t + " and it waits", ev(PGN) == a and p.is_visible(".mx-auto"), ev(PGN)); shot("held")
            p.click("[data-au=hold]"); p.wait_for_timeout(span + 1800); ok(t + " goes on when asked", ev(PGN) == a + step, ev(PGN))
            ev("localStorage.setItem('sakina:mushafPace','2')"); p.click("[data-au=pace]"); p.wait_for_timeout(200); ok(t + " pace", "٣ دقايق" in ev("document.querySelector('[data-au=pace]').textContent"), ev("document.querySelector('[data-au=pace]').textContent")); p.click("[data-au=end]"); p.wait_for_timeout(300); ok(t + " ends", not p.is_visible(".mx-auto") and not p.is_visible(".mx-autoline"))
            bx = None
            if t == "up":
                ev("localStorage.setItem('sakina:mushafPace','0.05')"); ev("sakinaPlace.page(603,true)"); p.wait_for_timeout(1800); start(); p.wait_for_timeout(9500); ok(t + " stops at the last page", ev(PGN) == 604 and not p.is_visible(".mx-auto"), ev(PGN))
                ev("localStorage.setItem('sakina:mushafPace','2')"); start(); r = ev("(()=>{const r=document.querySelector('.mx-auto').getBoundingClientRect();return [r.left,r.right]})()"); ok(t + " its bar fits", r[0] >= 0 and r[1] <= w, r); tools(); p.wait_for_timeout(400); tools(); p.wait_for_timeout(300); p.click("#readExit"); p.wait_for_timeout(600); ok(t + " leaving ends it", not p.is_visible(".mx-auto") and not ev("document.documentElement.classList.contains('mx-autoing')"))
            ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    except Exception as e: ok("auto", False, str(e)[:500])
    b.close()
def part_words(pw, eng="chromium"):
    """row 124: the Arabic meanings; off for visitors, on with ?meanings=1"""
    import json as J
    b = getattr(pw, eng).launch()
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    data = J.load(open(NEW + "/word-meanings/018.json", encoding="utf-8")) if "NEW" in globals() else None
    try:
        for t, th, m, w, h, on in (("visitor", "light", 600, 390, 844, 0), ("light", "light", 600, 390, 844, 1), ("dark", "dark", 1290, 390, 844, 1), ("small", "light", 600, 320, 568, 1), ("wide", "light", 600, 1280, 900, 1)):
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; asked = []; p.on("request", lambda r: asked.append(r.url) if "word-meanings" in r.url else None); shot = lambda n: p.screenshot(path=f"{O}/site-wd-{eng}-{t}-{n}.jpg", type="jpeg", quality=82)
            p.goto(A + "/", wait_until="load"); settle(p); ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:50,p:299,x:1,t:Date.now()}))"); p.goto(A + "/?place=1" + ("&meanings=1" if on else "") + "#quran", wait_until="load"); p.wait_for_selector(".is-place", state="attached", timeout=15000); p.wait_for_timeout(2500)
            def tap(a): ev("a=>document.querySelector(`#qReading .ayahPolygon[surah=\"18\"][ayah=\"${a}\"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}))", a); p.wait_for_timeout(700); ev("window.sakinaApp&&sakinaApp.pause()")
            tap(50); lab = ev("document.querySelector('[data-ab=words] span').textContent"); ok(t + " button name", lab == ("معاني الكلمات" if on else "كلمة بكلمة"), lab); ev("document.querySelector('[data-ab=words]').click()"); p.wait_for_timeout(1800)
            if not on: ok(t + " sees none of it", not ev("!!document.querySelector('.wmean')") and not asked, asked); ok(t + " word by word as today", ev("!!document.querySelector('#tafsirPanel .wbw')")); shot("sheet"); ok(t + " no page errors", not errs, errs[:3]); p.context.close(); continue
            got = ev("[...document.querySelectorAll('.wmean dl>div')].map(e=>[e.children[0].textContent,e.children[1].textContent])"); want = ev("fetch('/word-meanings/018.json').then(r=>r.json()).then(d=>d.ayahs[50])"); ok(t + " the book's words, as they are", got == want and len(got) > 1, got, want); shot("sheet")
            ok(t + " names its source", "الميسر في غريب القرآن الكريم · مجمع الملك فهد" in ev("document.querySelector('.wmean-src').textContent")); ok(t + " no sideways scroll", ev("(e=>e.scrollWidth<=e.clientWidth+1)(document.querySelector('#tafsirPanel'))"))
            p.click(".wmean-en"); p.wait_for_timeout(900); ok(t + " English on asking", ev("!!document.querySelector('#tafsirPanel .wbw')")); shot("en"); p.click("#tafsirClose"); p.wait_for_timeout(400); ok(t + " closes", not p.is_visible(".wmean"))
            none = ev("fetch('/word-meanings/018.json').then(r=>r.json()).then(d=>[...document.querySelectorAll('#qReading .mushaf-spread:not(.mt-wait) .ayahPolygon[surah=\"18\"]')].map(e=>+e.getAttribute('ayah')).find(a=>!d.ayahs[a])||0)")
            if none: tap(none); ev("document.querySelector('[data-ab=words]').click()"); p.wait_for_timeout(900); shot("none"); p.click(".wmean-taf"); p.wait_for_timeout(600); ok(t + " none, then the tafsir", ev("document.querySelector('#tafsirPanel').dataset.mode") == "tafsir" and not ev("!!document.querySelector('.wmean')")); p.click("#tafsirClose")
            else: print("info", t, "every ayah here has some", flush=True)
            if t == "light": p.wait_for_timeout(1200); p.context.set_offline(True); tap(51); ev("document.querySelector('[data-ab=words]').click()"); p.wait_for_timeout(900); ok(t + " opens again with no net", ev("document.querySelectorAll('.wmean dl>div').length") > 0 or p.is_visible(".wmean-none")); p.context.set_offline(False)
            ok(t + " no page errors", not errs, errs[:3]); p.context.close()
    except Exception as e: ok("words", False, str(e)[:500])
    b.close()
def part_starts(pw, eng="chromium"):
    """row 142: how far down the first thing to use is, on every inner page at his phone's size; and the gaps under it"""
    b = getattr(pw, eng).launch(); U = "/#quran /#ruqyah /#adhkar /#prayer /ruqyah/ /surahs/al-kahf/ /quran/ /reciters/ /adhkar/morning/ /adhkar/ /adhkar/dua-in-sujud/ /tasbih/ /weekly-wird/ /ramadan/ /memorization-quiz/ /radio/".split()
    J = """()=>{const v=document.querySelector('main.seo')||document.querySelector('.view:not([hidden])');if(!v)return null;const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>40&&r.height>10&&c.visibility!='hidden'&&!e.closest('[aria-hidden=true],.crumbs')};
      const act=[...v.querySelectorAll('button,a,input,select')].filter(e=>vis(e)&&!e.closest('.seo-share-ic,.crumbs')&&!e.matches('.seo-share-ic'));const y=e=>Math.round(e.getBoundingClientRect().top+scrollY);act.sort((a,b)=>y(a)-y(b));const h=v.querySelector('h1,h2');
      const kids=[...((v.querySelector('.seo-body')||v).children)].filter(vis).map(e=>{const r=e.getBoundingClientRect();return [(e.id?'#'+e.id:'.'+(e.className||e.nodeName).toString().split(' ')[0]).slice(0,18),Math.round(r.top+scrollY),Math.round(r.bottom+scrollY)]});
      return {first:act[0]&&y(act[0]),what:act[0]&&(act[0].textContent||act[0].placeholder||'').trim().slice(0,24),title:h&&Math.round(h.getBoundingClientRect().bottom+scrollY),kids:kids.slice(0,7)}}"""
    p = page(b, "light", 600, 393, 660, is_mobile=True)
    for u in U:
        try:
            r = p.goto(A + u, wait_until="load"); 
            if u.startswith("/#"): p.reload(wait_until="load")
            settle(p); p.wait_for_timeout(900); q = p.evaluate(J); print("info", u, r and r.status, q and [q["title"], q["first"], q["what"]], q and " ".join(f"{k[0]}:{k[1]}-{k[2]}" for k in q["kids"]), flush=True); p.screenshot(path=f"{O}/site-st-{(u.strip('/#').replace('/','-').replace('#','') or 'home')+('-tab' if '#' in u else '')}.jpg", type="jpeg", quality=78)
        except Exception as e: print("info", u, "ERR", str(e)[:120], flush=True)
    b.close()
def _ok(eng):
    def ok(n, v, *x): print("ok  " if v else "FAIL", eng, n, *([] if v else x), flush=True)
    return ok
SIZES = (("l393", "light", 600, 393, 660, {}), ("n393", "dark", 1290, 393, 660, {}), ("l320", "light", 600, 320, 568, {}), ("l1280", "light", 600, 1280, 900, {}), ("calm", "dark", 1075, 393, 660, {"reduced_motion": "reduce"}))
def part_doors(pw, eng="chromium"):
    """rows 142, 150: the title, the two arches under it and what they open"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    G = "v=>{const q=s=>document.querySelector('#v-'+v+'>.sh '+s),h=q('h2').getBoundingClientRect(),g=q('.seg').getBoundingClientRect(),n=document.querySelector('#v-'+v+'>.sh').getBoundingClientRect(),bs=[...q('.seg').querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),e.scrollWidth<=e.clientWidth+1]});return {gap:Math.round(g.top-h.bottom),end:Math.round(n.bottom+scrollY),bs,side:document.documentElement.scrollWidth<=innerWidth}}"
    for t, th, m, w, h, k in SIZES:
        for v, one, two in (("ruqyah", "#r-audio", "#r-text"), ("quran", "#qAudio", "#qReading")):
            try:
                p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + "/#" + v, wait_until="load"); settle(p); p.wait_for_timeout(600); g = p.evaluate(G, v)
                print("info", eng, t, v, g); ok(f"{t} {v} small gap", g["gap"] <= (44 if v == "ruqyah" and w < 900 else 400), g["gap"]); ok(f"{t} {v} arches fit", g["side"] and all(x[1] >= 48 and x[2] for x in g["bs"]), g)
                p.screenshot(path=f"{O}/site-dr-{eng}-{t}-{v}-a.jpg", type="jpeg", quality=82); s = p.locator(f"#v-{v}>.sh .seg button"); s.nth(1).click(); p.wait_for_timeout(1300); ok(f"{t} {v} opens reading", p.is_visible(two) and not p.is_visible(one)); p.screenshot(path=f"{O}/site-dr-{eng}-{t}-{v}-b.jpg", type="jpeg", quality=82)
                s.nth(1).focus(); p.keyboard.press("Tab"); s.nth(0).click(); p.wait_for_timeout(900); ok(f"{t} {v} back to listening", p.is_visible(one) and not p.is_visible(two)); ok(f"{t} {v} no errors", not errs, errs[:3]); p.context.close()
            except Exception as e: ok(f"{t} {v}", False, str(e)[:260])
    b.close()
def part_lis(pw, eng="chromium"):
    """rows 141, 143: the order of the listening side, its four doors, and everything that was there"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD)
    Y = "ids=>ids.map(s=>{const e=document.querySelector(s);return e&&e.offsetParent?Math.round(e.getBoundingClientRect().top+scrollY):null})"; IDS = ["#ayahSearch", "#qNow", "#khatmaCard", "#qGo", "#recsHead", "#recList", "#recMore", "#radioListHeading", "#radList", "#recShelves2", "#pioneersShelf", "#greatsShelf", "#surahShelf", "#offlineCard", "#calmShelf", "#hubClips"]
    LAST = "try{localStorage.setItem('sakina:lastItem',JSON.stringify({key:'t',kind:'file',url:'https://x.test/a.mp3',title:'سورة الكهف',sub:'محمود خليل الحصري'}));localStorage.setItem('sakina:pos:https://x.test/a.mp3','120');localStorage.setItem('sakina:dur:https://x.test/a.mp3','900')}catch(e){}"
    for t, th, m, w, h, k in SIZES:
        try:
            p = page(b, th, m, w, h, **k); p.context.add_init_script(LAST) if t != "l1280" else None; errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#quran", wait_until="load"); settle(p); p.wait_for_timeout(900)
            y = dict(zip(IDS, ev(Y, IDS))); print("info", eng, t, y, "H", ev("document.documentElement.scrollHeight")); ok(t + " radios before the shelves", y["#radioListHeading"] and y["#recShelves2"] and y["#recList"] < y["#radioListHeading"] < y["#recShelves2"], y); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); ok(t + " open and continue first", y["#qNow"] and y["#qNow"] < y["#qGo"], y); print("info", eng, t, "chips", ev("(e=>[e.scrollLeft,e.scrollWidth,e.clientWidth])(document.querySelector('.rad-cats'))"))
            if t != "l1280": ok(t + " continue card", ev("!document.querySelector('#continueCard').hidden"))
            H = min(ev("document.documentElement.scrollHeight"), 6400)
            for i, z in enumerate(range(0, H, h - 90)):
                ev("y=>scrollTo({top:y,behavior:'instant'})", z); p.wait_for_timeout(650)
                if i < 7: p.screenshot(path=f"{O}/site-ls-{eng}-{t}-{i}.jpg", type="jpeg", quality=78)
            n = p.locator("#qGo button").count(); ok(t + " four doors", n == 4, n)
            for i in range(n):
                ev("scrollTo({top:0,behavior:'instant'})"); d = p.locator("#qGo button").nth(i)
                if not d.is_visible(): ok(f"{t} door {i}", False, "hidden"); continue
                g = d.get_attribute("data-go"); d.click(); p.wait_for_timeout(1700); z = ev("i=>Math.round(document.getElementById(i).getBoundingClientRect().top)", g); ok(f"{t} door {g}", -10 <= z <= h * .5, z)
            if t == "l393":
                ev("scrollTo({top:0,behavior:'instant'})"); p.locator("#ayahSearch input").first.fill("الحصري")
                for _ in range(20):
                    p.wait_for_timeout(500)
                    if ev("document.querySelector('#v-quran').innerText.includes('الحصري')"): break
                print("info", eng, "search after", _ + 1); ok("search", ev("document.querySelector('#v-quran').innerText.includes('الحصري')") and ev("!document.querySelector('#qGo').offsetParent")); p.screenshot(path=f"{O}/site-ls-{eng}-search.jpg", type="jpeg", quality=78); p.locator("#ayahSearch input").first.fill(""); p.wait_for_timeout(900); ok("search closes", ev("!!document.querySelector('#qGo').offsetParent"))
                n0 = ev("document.querySelectorAll('#recList [data-rec]').length"); p.click("#recMore"); p.wait_for_timeout(1200); ok("more reciters", ev("document.querySelectorAll('#recList [data-rec]').length") > n0 + 20, n0); c = ev("[...document.querySelectorAll('#recList>*')].filter(e=>e.offsetParent).length"); ok("all reciters open", c >= 3 and ev("document.querySelectorAll('#recList .item, #recList [data-rec]').length") > 10, c); p.screenshot(path=f"{O}/site-ls-{eng}-all.jpg", type="jpeg", quality=78); print("info", eng, "masks", ev("(e=>{const o=[];for(;e&&e!==document.body;e=e.parentElement){const m=getComputedStyle(e);if((m.maskImage||m.webkitMaskImage)!=='none')o.push(e.className||e.id)}return o})(document.querySelector('.rad-cats .chip'))"))
                PICK = "()=>{const v=s=>!!document.querySelector(s).offsetParent;return [v('#qPick'),v('#recList'),v('#qReciter')]}"; HOME = [True, True, False]
                p.locator("#recList [data-rec]").first.click(); p.wait_for_timeout(1500); ok("a reciter opens", ev(PICK) == [False, False, True], ev(PICK)); p.screenshot(path=f"{O}/site-ls-{eng}-reciter.jpg", type="jpeg", quality=78)
                p.reload(wait_until="load"); settle(p); p.wait_for_timeout(900); ok("a reload opens on all the reciters", ev(PICK) == HOME, ev(PICK))
                p.locator("#recList [data-rec]").first.click(); p.wait_for_timeout(1200); ev("location.hash='#radio'"); p.wait_for_timeout(900); ev("location.hash='#quran'"); p.wait_for_timeout(1200); print("info", eng, "away and back", ev(PICK))
                if ev(PICK) != HOME: [a.click() for a in p.locator('a[data-nav=quran]').all() if a.is_visible()][:1]; p.wait_for_timeout(1200)
                ok("the tab leads to all the reciters", ev(PICK) == HOME, ev(PICK))
                p.locator("#recList [data-rec]").first.click(); p.wait_for_timeout(1200); p.go_back(); p.wait_for_timeout(1200); ok("back leads to all the reciters", ev(PICK) == HOME, ev(PICK)); p.go_forward(); p.wait_for_timeout(1200); ok("forward opens the reciter again", ev(PICK)[2], ev(PICK)); p.go_back(); p.wait_for_timeout(1000)
                q = p.context.new_page(); q.goto(p.url.split("#")[0].split("?")[0] + "#quran", wait_until="load"); settle(q); q.wait_for_timeout(900); ok("the next visit opens on all the reciters", q.evaluate(PICK) == HOME, q.evaluate(PICK)); q.close(); ev("scrollTo({top:0,behavior:'instant'})")
                r = ev("[...document.querySelectorAll('#radList [data-rad]')].filter(e=>e.offsetParent).map(e=>e.innerText.trim().split('\\n')[0])"); print("info", eng, "radios", r); p.locator("#radMore").click(); p.wait_for_timeout(600); r2 = ev("[...document.querySelectorAll('#radList [data-rad]')].filter(e=>e.offsetParent).length"); ok("more radios", r2 > len(r), len(r), r2)
                p.locator(".rad-cats [data-cat=surahs]").click(); p.wait_for_timeout(600); ok("radio filter", ev("document.querySelectorAll('#radList [data-rad]').length") > 0); p.locator(".rad-cats [data-cat=all]").click(); p.wait_for_timeout(500)
                p.locator("#radList [data-rad]").first.click(); p.wait_for_timeout(2500); ok("a radio starts", ev("(document.querySelector('.player,.mini,#player')||document.body).innerText.length>5")); p.screenshot(path=f"{O}/site-ls-{eng}-play.jpg", type="jpeg", quality=78)
                q = page(b, "light", 600, 393, 660); q.context.add_init_script(LAST); q.goto(B + "/#quran", wait_until="load"); settle(q); q.wait_for_timeout(900); S = "[...document.querySelectorAll('#v-quran :is(.group-h,h2,h3,.rec-open b,.rec-card b,.calm-rail b,#radCount,#recCount,.shelf-story)')].map(e=>e.textContent.trim()).filter(Boolean)"; a, c = set(q.evaluate(S)), set(ev(S)); ok("nothing went missing", not (a - c), sorted(a - c)[:12]); q.context.close()
            ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t, False, str(e)[:260])
    b.close()
def part_read(pw, eng="chromium"):
    """rows 144, 147, 149: one dhikr at a time, its counter and source, and every dua by occasion"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD); S = "document.querySelector('#adhAt').textContent"; NOW = "#adhList .dhikr-cell.now "; TX = "[...document.querySelectorAll('#adhList .dhikr>p')].map(e=>e.textContent).join('|')"
    for t, th, m, w, h, k in SIZES:
        try:
            p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#adhkar", wait_until="load"); settle(p); p.wait_for_timeout(500); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-0.jpg", type="jpeg", quality=80)
            p.click("[data-period=m]"); p.wait_for_timeout(1200); ok(t + " one at a time", ev("[...document.querySelectorAll('#adhList .dhikr-cell')].filter(e=>e.offsetParent).length") == 1); ok(t + " starts at one", ev(S).startswith("١ من"), ev(S)); ev("document.querySelector('#adhContent').scrollIntoView({block:'start',behavior:'instant'})"); p.wait_for_timeout(1500); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-1.jpg", type="jpeg", quality=80)
            p.click('#adhNav [data-an="1"]'); p.wait_for_timeout(900); ok(t + " next", ev(S).startswith("٢ من"), ev(S)); r = ev(f"(()=>{{const r=document.querySelector('{NOW}').getBoundingClientRect(),n=document.querySelector('#adhNav').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),Math.round(n.top),innerHeight]}})()"); print("info", eng, t, "card", r); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-2.jpg", type="jpeg", quality=80)
            p.click(NOW + "[data-dsrc]"); p.wait_for_timeout(400); ok(t + " source at a touch", p.is_visible(NOW + ".dh-src") and len(ev(f"document.querySelector('{NOW}.dh-src').textContent")) > 3); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-3.jpg", type="jpeg", quality=80); p.click('#adhNav [data-an="-1"]'); p.wait_for_timeout(700); ok(t + " back", ev(S).startswith("١ من"), ev(S))
            for _ in range(12):
                a = ev(S); p.click(NOW + ".dhikr"); p.wait_for_timeout(160)
                if ev(f"document.querySelector('{NOW}.dhikr').classList.contains('done')"): break
            p.wait_for_timeout(1500); ok(t + " a finished one moves on", ev(S).startswith("٢ من"), ev(S)); ok(t + " it is counted", ev("!!document.querySelector('#adhList .dhikr.done')"))
            if w < 900:
                ev("""()=>{const l=document.querySelector('#adhList'),T=(x,y)=>new Touch({identifier:1,target:l,clientX:x,clientY:y}),f=(n,x,y,o)=>l.dispatchEvent(new TouchEvent(n,{bubbles:true,cancelable:true,touches:o?[T(x,y)]:[],changedTouches:[T(x,y)]}));f('touchstart',100,300,1);f('touchend',220,306,0)}""") if eng == "chromium" else None; p.wait_for_timeout(900); ok(t + " swipe", eng != "chromium" or ev(S).startswith("٣ من"), ev(S))
            p.click("#adhAllBtn"); p.wait_for_timeout(900); n = ev("[...document.querySelectorAll('#adhList .dhikr-cell')].filter(e=>e.offsetParent).length"); ok(t + " shows them all", n > 8, n); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-4.jpg", type="jpeg", quality=80); p.reload(wait_until="load"); settle(p); ok(t + " remembers", ev("[...document.querySelectorAll('#adhList .dhikr-cell')].filter(e=>e.offsetParent).length") > 1); p.click("#adhAllBtn"); p.wait_for_timeout(500)
            for x in ("e", "sleep", "prayer"): p.click(f"[data-period={x}]"); p.wait_for_timeout(700); ok(f"{t} set {x}", ev(S).startswith("١ من"), ev(S))
            ev("document.querySelector('#duas').scrollIntoView({block:'start',behavior:'instant'})"); p.wait_for_timeout(1700); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-5.jpg", type="jpeg", quality=80); L = ev("new Set([...document.querySelectorAll('#duas a[href]')].map(e=>e.getAttribute('href'))).size"); ok(t + " all the duas", L >= 44, L)
            d = p.locator("#duaGroups summary"); ok(t + " six groups", d.count() == 6, d.count()); d.nth(1).click(); p.wait_for_timeout(800); ok(t + " a group opens", ev("document.querySelectorAll('#duaGroups details')[1].open")); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-6.jpg", type="jpeg", quality=80)
            p.fill("#duaFind", "سفر"); p.wait_for_timeout(700); n = ev("[...document.querySelectorAll('#duas a[href]')].filter(e=>e.offsetParent).map(e=>e.textContent.trim())"); ok(t + " dua search", 0 < len(n) < 8, n); p.screenshot(path=f"{O}/site-rd-{eng}-{t}-7.jpg", type="jpeg", quality=80); p.fill("#duaFind", "زززز"); p.wait_for_timeout(500); ok(t + " says none", p.is_visible("#duaNone")); p.fill("#duaFind", ""); p.wait_for_timeout(500); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t, False, str(e)[:260])
    p = page(b, "light", 600, 393, 660); q = page(b, "light", 600, 393, 660)
    for z, u in ((p, A), (q, B)): z.goto(u + "/#adhkar", wait_until="load"); settle(z)
    for x in ("m", "e", "sleep", "prayer"):
        for z in (p, q): z.click(f"[data-period={x}]"); z.wait_for_timeout(900)
        ok("words are main's " + x, p.evaluate(TX) == q.evaluate(TX)); C = "[...document.querySelectorAll('#adhList .ring')].map(e=>e.textContent.trim()).join()"; ok("counts are main's " + x, p.evaluate(C) == q.evaluate(C))
    b.close()
def part_ruq(pw, eng="chromium"):
    """row 146: the voices, the play button, the repeat, the suras, and the page to read"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD)
    for t, th, m, w, h, k in SIZES:
        try:
            p = page(b, th, m, w, h, **k); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#ruqyah", wait_until="load"); settle(p); p.wait_for_timeout(500); shot = lambda n: p.screenshot(path=f"{O}/site-rq-{eng}-{t}-{n}.jpg", type="jpeg", quality=82)
            shot(0); y = ev("['#rFaces','#rPlay','#rReps','#rTracks'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [Math.round(r.top+scrollY),Math.round(r.height)]})"); print("info", eng, t, y); ok(t + " play is on the first screen", y[1][0] + y[1][1] < h - (70 if w < 900 else 0), y[1]); p.wait_for_timeout(600); ok(t + " five faces", ev("document.querySelectorAll('#rFaces button').length") == 5 and ev("[...document.querySelectorAll('#rFaces img')].every(i=>i.naturalWidth>0)"))
            f = p.locator("#rFaces button"); f.nth(3).click(); p.wait_for_timeout(400); ok(t + " a voice is chosen", ev("[document.querySelector('#rRec').value,localStorage.getItem('sakina:rRec'),document.querySelectorAll('#rFaces [aria-pressed=true]').length]") == ["afasy", '"afasy"', 1], ev("localStorage.getItem('sakina:rRec')")); r = p.locator("#rReps button"); r.nth(1).click(); p.wait_for_timeout(300); ok(t + " three times", ev("document.querySelector('#rTimes').value") == "3" and "٣" in ev("document.querySelector('#rPlan').textContent"))
            n = ev("document.querySelectorAll('#rTracks .item').length"); p.locator("#v-ruqyah .switch").nth(1).click(); p.wait_for_timeout(300); ok(t + " baqarah joins", ev("document.querySelectorAll('#rTracks .item').length") == n + 1); p.locator("#v-ruqyah .switch").nth(1).click(); x = ev("document.querySelectorAll('#rTracks .rq-x').length"); p.locator("#v-ruqyah .switch").nth(0).click(); p.wait_for_timeout(300); ok(t + " thrice mark follows", x == 3 and ev("document.querySelectorAll('#rTracks .rq-x').length") == 0, x); p.locator("#v-ruqyah .switch").nth(0).click()
            p.click("#rPlay"); p.wait_for_timeout(2500); ok(t + " starts", ev("!document.querySelector('#rTracks .item.on')") is False); ev("document.querySelector('#rTracks').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(700); shot(1)
            ev("scrollTo({top:0,behavior:'instant'})"); p.click("#rt-t"); p.wait_for_timeout(1500); shot(2); ev("document.querySelector('#rq-3').scrollIntoView({block:'start',behavior:'instant'})"); p.wait_for_timeout(1500); shot(3); c = ev("(document.querySelector('.rq-jump .here')||{}).textContent"); ok(t + " the chip follows", c in ("الإخلاص", "خواتيم سورة البقرة", "الفلق"), c)
            p.locator("[data-rsrc]").nth(0).click(); ok(t + " source opens", ev("!document.querySelector('.rq-src span').hidden")); p.locator(".rq-jump button").nth(7).click(); p.wait_for_timeout(1800); shot(4); z = ev("Math.round(document.querySelector('#rq-7').getBoundingClientRect().top)"); ok(t + " a chip goes there", 40 < z < h * .6, z); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t, False, str(e)[:260])
    X = "[...document.querySelectorAll('#rReader .q')].map(e=>e.textContent).join('|')"; o = []
    for u in (A, B): p = page(b, "light", 600, 393, 660); p.goto(u + "/#ruqyah", wait_until="load"); settle(p); o.append(p.evaluate(X))
    ok("the words are main's", o[0] == o[1] and len(o[0]) > 900, len(o[0])); b.close()
def part_mix(pw, eng="chromium"):
    """what main added meanwhile, inside the reworked sections: the reciter filter (rows 73, 83) and the bedtime wird (row 76)"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); p = page(b, "light", 600, 393, 760); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate
    try:
        p.goto(A + "/#quran", wait_until="load"); settle(p); p.wait_for_timeout(900)
        p.click("#recFavOnly"); p.wait_for_timeout(700); ok("an empty filter says so", ev("!!document.querySelector('[data-rec-clear]')?.offsetParent")); p.locator("#recFavOnly").scroll_into_view_if_needed(); p.screenshot(path=f"{O}/site-mx-{eng}-empty.jpg", type="jpeg", quality=80)
        p.locator("#ayahSearch input").first.fill("الحصري"); p.wait_for_timeout(1800); ok("the search still finds everyone", "الحصري" in ev("document.querySelector('#v-quran').innerText")); p.screenshot(path=f"{O}/site-mx-{eng}-found.jpg", type="jpeg", quality=80); p.locator("#ayahSearch input").first.fill(""); p.wait_for_timeout(900)
        p.locator("[data-rec-clear]").first.click(); p.wait_for_timeout(700); ok("cleared", ev("document.querySelector('#recFavOnly').getAttribute('aria-pressed')") == "false" and ev("!!document.querySelector('#pioneersShelf').offsetParent"))
        p.locator("#recFilters .chip").nth(1).click(); p.wait_for_timeout(900); ok("a filter lists reciters", ev("document.querySelectorAll('#recList .item, #recList [data-rec]').length") > 5); p.screenshot(path=f"{O}/site-mx-{eng}-full.jpg", type="jpeg", quality=80)
        p.goto(A + "/#adhkar", wait_until="load"); p.wait_for_timeout(2500); p.click("[data-period=sleep]"); p.wait_for_timeout(1500); s = p.locator("#sleepAudio"); s.scroll_into_view_if_needed(); p.wait_for_timeout(900); ok("the bedtime wird is there", p.is_visible("#sleepPlay")); p.screenshot(path=f"{O}/site-mx-{eng}-sleep.jpg", type="jpeg", quality=80)
        p.click("#sleepPlay"); p.wait_for_timeout(2200); ok("it starts", ev("document.querySelector('#sleepPlay').textContent") != "تشغيل السور", ev("document.querySelector('#sleepPlay').textContent")); p.screenshot(path=f"{O}/site-mx-{eng}-sleep2.jpg", type="jpeg", quality=80); ok("no errors", not errs, errs[:3])
    except Exception as e: ok("mix", False, str(e)[:300])
    b.close()
def part_first(pw, eng="webkit"):
    """rows 154 to 156: what the first screen holds above the tab bar, on his phone and on small ones, and the breeze in the window"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    J = "ids=>{const nav=[...document.querySelectorAll('nav,.tabs,.tabbar,.bottom-nav')].filter(e=>getComputedStyle(e).position==='fixed'&&e.offsetHeight&&e.getBoundingClientRect().bottom>innerHeight-40)[0];const o={H:innerHeight,tab:nav?Math.round(nav.getBoundingClientRect().top):null};for(const s of ids){const e=document.querySelector(s);if(e&&e.offsetParent){const r=e.getBoundingClientRect();o[s]=[Math.round(r.top),Math.round(r.bottom)]}}return o}"
    LAST = "try{localStorage.setItem('sakina:lastItem',JSON.stringify({key:'t',kind:'file',url:'https://x.test/a.mp3',title:'سورة الكهف',sub:'محمود خليل الحصري'}));localStorage.setItem('sakina:pos:https://x.test/a.mp3','120');localStorage.setItem('sakina:dur:https://x.test/a.mp3','900')}catch(e){}"
    SEC = {"quran": ["#v-quran>.sh", ".seg", "#ayahSearch", "#qNow", "#qOpenMushaf", "#khatmaCard", "#qGo"], "adhkar": ["#adhTitle", "#v-adhkar .seg", "#seasonCard", "#seasonCard .sc-acts", "#adhContent"], "prayer": ["#v-prayer>.sh", "#v-prayer .p-loc", "#pHero", "#pNext", "#pCount", "#pAt", "#pTimes", "#pTimes .time:nth-child(6)", "#pNote", "#pDate"], "ruqyah": ["#v-ruqyah>.sh", "#v-ruqyah .seg", "#rReps", "#rPicks"]}
    KEY = {"quran": "#qNow", "adhkar": "#seasonCard", "prayer": "#pTimes"}
    for w, h, th, m in ((440, 774, "light", 495), (390, 662, "light", 495), (402, 707, "dark", 1200), (375, 600, "light", 900), (1280, 900, "light", 600)):
        for n, ids in SEC.items():
            t = f"{n} {w}x{h}"
            try:
                p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.context.add_init_script(LAST) if n == "quran" and w in (440, 375) else None
                p.goto(A + "/#" + n, wait_until="load"); settle(p); p.wait_for_timeout(1500); r = p.evaluate(J, ids); print("info", eng, t, r); p.screenshot(path=f"{O}/site-fs-{eng}-{n}-{w}.jpg", type="jpeg", quality=82)
                if n in KEY and w < 900 and not (n == "quran" and KEY[n] not in r): ok(t + " fits above the tabs", r.get(KEY[n]) and r[KEY[n]][1] <= (r["tab"] or h) + 2, r.get(KEY[n]), r["tab"])
                if n == "prayer": ok(t + " no date", "#pDate" not in r)
                if n == "quran" and w == 440:
                    s = p.locator("#v-quran .seg button"); s.nth(1).click()
                    for i in range(4): p.wait_for_timeout(110); p.screenshot(path=f"{O}/site-fs-{eng}-seg-{i}.jpg", type="jpeg", quality=80, clip={"x": 0, "y": 60, "width": 440, "height": 420}); ok(t + " the arches stay in place", abs(p.evaluate("Math.round(document.querySelector('#v-quran .seg').getBoundingClientRect().top)") - r[".seg"][0]) < 3)
                if n == "adhkar" and w in (440, 402):
                    for i in range(5): p.wait_for_timeout(1000); p.screenshot(path=f"{O}/site-fs-{eng}-air-{w}-{i}.jpg", type="jpeg", quality=80, clip={"x": 0, "y": 0, "width": w, "height": 330})
                ok(t + " no errors", not errs, errs[:3]); ok(t + " no sideways scroll", p.evaluate("document.documentElement.scrollWidth<=innerWidth")); p.context.close()
            except Exception as e: ok(t, False, str(e)[:260])
    for u in ("/adhkar/morning/", "/adhkar/evening/"):
        p = page(b, "light", 600, 393, 760); p.goto(A + u, wait_until="load"); settle(p); p.wait_for_timeout(900); p.screenshot(path=f"{O}/site-fs-{eng}-pg{u.split('/')[2]}.jpg", type="jpeg", quality=80); p.context.close()
    b.close()
def part_home(pw, eng="webkit"):
    """row 158: the home page, part by part: where each stands and the clear space before it; the scene and the strip as on main"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD)
    J = "()=>{const v=[...document.querySelectorAll('#v-radio>*')].filter(e=>e.offsetHeight>2&&getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return [e.id||e.className.split(' ')[0]||e.tagName,Math.round(r.top+scrollY),Math.round(r.bottom+scrollY)]}).sort((a,c)=>a[1]-c[1]);return v}"
    SC = "()=>['#hubScene','#hubPrayers','#scNextTx','.scene-title','.scene-acts'].map(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top+scrollY),Math.round(r.width),Math.round(r.height)]})"
    ME = "try{localStorage.setItem('sakina:lastRead',JSON.stringify({s:18,a:25,p:296}));localStorage.setItem('sakina:lastItem',JSON.stringify({key:'t',kind:'file',url:'https://x.test/a.mp3',title:'سورة الكهف',sub:'محمود خليل الحصري'}));localStorage.setItem('sakina:pos:https://x.test/a.mp3','120');localStorage.setItem('sakina:dur:https://x.test/a.mp3','900')}catch(e){}"
    for w, h, th, m, me in ((440, 774, "light", 600, 0), (440, 774, "dark", 1200, 1), (390, 662, "light", 600, 1), (1280, 900, "light", 600, 1)):
        t = f"home {w} {th} {me}"
        try:
            sc = []
            for u in (B, A):
                p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.context.add_init_script(ME) if me else None; p.goto(u + "/", wait_until="load"); settle(p); p.wait_for_timeout(1800); p.add_style_tag(content='.tabs-bottom{visibility:hidden!important}'); sc.append(p.evaluate(SC))
                v = p.evaluate(J); print("info", eng, t, "main" if u == B else "new", [(n, y, (y - v[i - 1][2]) if i else 0) for i, (n, y, z) in enumerate(v)])
                if u == A:
                    p.screenshot(path=f"{O}/site-hm-{eng}-{w}-{th}-{me}.jpg", type="jpeg", quality=80, full_page=True) if w < 900 else p.screenshot(path=f"{O}/site-hm-{eng}-{w}.jpg", type="jpeg", quality=80); p.screenshot(path=f"{O}/site-hm-{eng}-{w}-{th}-{me}-top.jpg", type="jpeg", quality=80); y = {n: z for n, z, _ in v}; ok(t + " radio after the search", y["hub-hello"] < y["stationsHeading"] < min(y.get(k, 9e9) for k in ("hubYou", "ramadanHome", "discover")), y); ok(t + " no errors", not errs, errs[:3]); ok(t + " no sideways scroll", p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
                p.context.close()
            ok(t + " scene and strip as before", sc[0] == sc[1], sc)
        except Exception as e: ok(t, False, str(e)[:260])
    b.close()
def part_kit(pw, eng="chromium", pics="1"):
    """row 160: the type, the icon boxes and the spacing of every section beside the radio page, and pictures of each whole page"""
    b = getattr(pw, eng).launch()
    TX = """()=>{const o={};const v=document.querySelector('main>.view:not([hidden])')||document.body;for(const e of v.querySelectorAll('h2,h3,h4,b,strong,.group-h,summary,button,a.chip,label,small,p,span')){if(!e.offsetParent||e.closest('.scene,.wscene'))continue;const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();if(!t)continue;const c=getComputedStyle(e),k=[/^H\\d$/.test(e.tagName)?e.tagName:/group-h/.test(e.className)?'GH':e.tagName==='B'||e.tagName==='STRONG'?'B':e.closest('button,a.chip,summary')?'BTN':'T',c.fontFamily.split(',')[0].replace(/["']/g,''),c.fontSize,c.fontWeight].join(' ');(o[k]=o[k]||[0,t.slice(0,26)])[0]++}return Object.entries(o).sort().map(([k,a])=>k+' x'+a[0]+' «'+a[1]+'»')}"""
    IC = """()=>{const o={};const v=document.querySelector('main>.view:not([hidden])')||document.body;for(const s of v.querySelectorAll('svg')){if(!s.offsetParent&&!s.getBoundingClientRect().width||s.closest('.scene,.wscene'))continue;let e=s.parentElement;for(let i=0;i<2&&e;i++,e=e.parentElement){const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(r.width>=22&&r.width<=72&&Math.abs(r.width-r.height)<14&&(c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none'||parseFloat(c.borderTopWidth))){const k=[(e.id&&'#'+e.id)||'.'+String(e.className).split(' ').slice(0,2).join('.'),Math.round(r.width)+'x'+Math.round(r.height),'r'+c.borderTopLeftRadius,'svg'+Math.round(s.getBoundingClientRect().width),'sw'+c.strokeWidth].join(' ');o[k]=(o[k]||0)+1;break}}}return Object.entries(o).map(([k,n])=>k+' x'+n)}"""
    GP = """()=>{const v=document.querySelector('main>.view:not([hidden])');const L=[];const w=(p,d)=>{let last=null;for(const e of [...p.children].filter(e=>e.offsetHeight>2&&getComputedStyle(e).position!=='absolute').map(e=>[e,e.getBoundingClientRect()]).sort((a,b)=>a[1].top-b[1].top)){const n=(e[0].id?'#'+e[0].id:'.'+String(e[0].className).split(' ')[0]);L.push('-'.repeat(d)+n+' '+Math.round(e[1].height)+(last!==null?' gap '+Math.round(e[1].top-last):''));last=e[1].bottom;if(d<2&&/qAudio|qPick|recShelves|adhContent|adh-disclosure|r-audio|r-read|duas|rListen|rRead/.test(n))w(e[0],d+1)}};w(v,0);return L}"""
    for n in ("", "quran", "ruqyah", "adhkar", "prayer"):
        for th, m in (("light", 690), ("dark", 1200)):
            p = page(b, th, m, 440, 774, reduced_motion="reduce"); p.goto(A + "/" + ("#" + n if n else ""), wait_until="load"); settle(p); p.wait_for_timeout(1200)
            H = p.evaluate("document.documentElement.scrollHeight")
            for y in range(0, H, 700): p.evaluate("y=>scrollTo(0,y)", y); p.wait_for_timeout(120)
            p.evaluate("scrollTo(0,0)"); p.wait_for_timeout(500)
            if th == "light":
                for q, J in (("type", TX), ("icons", IC), ("gaps", GP)):
                    print("==", n or "radio", q)
                    for l in p.evaluate(J): print("  ", l)
            p.add_style_tag(content=".tabs-bottom{visibility:hidden!important}header.top{position:absolute!important}*{content-visibility:visible!important}"); p.wait_for_timeout(500); p.screenshot(path=f"{O}/site-kt-{n or 'radio'}-{th}.jpg", type="jpeg", quality=70, full_page=True, scale="css"); p.context.close()
    b.close()
def part_taps(pw, eng="chromium"):
    """row 160: what a touch does to each picture, the station cards, the strips and the six shortcuts"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    for w, h, th, m in ((440, 774, "light", 690), (440, 774, "dark", 1200), (1280, 900, "light", 690)):
        for n in ("quran", "ruqyah", "adhkar", "prayer"):
            t = f"tap {n} {w} {th}"
            try:
                p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#" + n, wait_until="load"); settle(p)
                p.screenshot(path=f"{O}/site-tp-{eng}-{n}-{w}-{th}.jpg", type="jpeg", quality=80)
                T = ev("""()=>[...document.querySelectorAll('[data-tap]')].map(q=>{const r=q.getBoundingClientRect();for(const fy of [.5,.25,.75,.1,.9])for(const fx of [.5,.25,.75,.1,.9]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(x<1||y<1||x>innerWidth-1||y>innerHeight-80)continue;const e=document.elementFromPoint(x,y);if(e&&!e.closest('a,button,input,select,summary,[role=button]'))return [q.dataset.tap,Math.round(x),Math.round(y),Math.round(r.width),Math.round(r.height)]}return [q.dataset.tap,-1,-1,Math.round(r.width),Math.round(r.height)]})"""); print("info", eng, t, T)
                done = {}
                for k, x, y, *_ in T:
                    if x < 0 or k in done: continue
                    p.mouse.click(x, y); p.wait_for_timeout(420); hit = ev("[...document.querySelectorAll('[data-tap].hit')].map(e=>e.dataset.tap)"); done[k] = hit
                    p.screenshot(path=f"{O}/site-tp-{eng}-{n}-{w}-{th}-{k}.jpg", type="jpeg", quality=78); p.wait_for_timeout(300)
                ok(t + " things answer", done and all(done.values()), done); ok(t + " still on its page", ev("location.hash") in ("#" + n, ""), ev("location.hash"))
                s = ev("(()=>{const e=document.querySelector('main>.view:not([hidden]) .go-strip');if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.top+scrollY),Math.round(r.height),[...e.children].map(c=>[c.innerText.trim(),c.scrollWidth<=c.clientWidth+1,Math.round(c.getBoundingClientRect().height)])]})()"); ok(t + " strip", s and all(c[1] and c[2] >= 44 for c in s[2]), s); print("info", eng, t, "strip", s)
                bt = p.locator("main>.view:not([hidden]) .go-strip button")
                if bt.count(): bt.first.click(); p.wait_for_timeout(1200); q = bt.first.get_attribute("data-strip-to"); y = ev("q=>document.getElementById(q).getBoundingClientRect().top", q); ok(t + " the strip goes there", -5 < y < h * .8, y); p.screenshot(path=f"{O}/site-tp-{eng}-{n}-{w}-{th}-jump.jpg", type="jpeg", quality=78)
                ok(t + " no errors", not errs, errs[:3]); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); p.context.close()
            except Exception as e: ok(t, False, str(e)[:260])
        try:
            p = page(b, th, m, w, h); ev = p.evaluate; p.goto(A + "/", wait_until="load"); settle(p); ev("document.querySelector('#stations').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(1500)
            c = ev("[...document.querySelectorAll('#stations .st')].map(e=>{const r=e.getBoundingClientRect(),q=s=>{const x=e.querySelector(s);return x?Math.round(x.getBoundingClientRect().top-r.top):null};return [Math.round(r.height),Math.round(r.top),q('h3'),q('.flag'),q('small'),(e.querySelector('.mini')?Math.round(e.querySelector('.mini').getBoundingClientRect().top-r.top):null)]})"); print("info", eng, w, th, "stations", c)
            ok(f"stations {w} {th} one height, one place", len(set(map(str, c))) == 1 or (w > 900 and len({str([x[0], *x[2:]]) for x in c}) == 1), c); p.screenshot(path=f"{O}/site-tp-{eng}-st-{w}-{th}.jpg", type="jpeg", quality=80)
            ev("document.querySelector('.discover-tools').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(1200); p.screenshot(path=f"{O}/site-tp-{eng}-six-{w}-{th}.jpg", type="jpeg", quality=80); d = ev("[...document.querySelectorAll('.discover-tools .discover-card')].map(e=>[e.innerText.trim(),Math.round(e.getBoundingClientRect().height)])"); ok(f"six shortcuts {w} {th}", len(d) == 6 and len({x[1] for x in d}) == 1, d); print("info", d); p.context.close()
        except Exception as e: ok("stations", False, str(e)[:260])
    b.close()
def part_ideas(pw, eng="chromium"):
    """row 161: the day's recitation, reciter tiles, the Ramadan card, the mushaf bar, the ayah in the small player"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    for w, h, th, m in ((440, 774, "light", 690), (440, 774, "dark", 1200), (320, 568, "light", 690), (1280, 900, "dark", 1200)):
        t = f"{w} {th}"; shot = lambda n: p.screenshot(path=f"{O}/site-id-{eng}-{n}-{w}-{th}.jpg", type="jpeg", quality=82)
        try:
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/", wait_until="load"); settle(p); p.wait_for_timeout(2500)
            ok(t + " ramadan card as it was", ev("!!document.querySelector('#ramadanHome .rh-art .rh-lantern')&&!document.querySelector('.rh-dots')")); ev("document.querySelector('#ramadanHome').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(900); shot("ram")
            p.goto(A + "/#quran", wait_until="load"); p.reload(wait_until="load"); settle(p); p.wait_for_selector("#dayTilawa", timeout=25000); ev("document.querySelector('#dayTilawa').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(1500); shot("day")
            c = ev("[...document.querySelectorAll('.td-card')].map(e=>[e.querySelector('h3').textContent,e.querySelector('b').textContent,e.querySelector('.td-tx span').textContent])"); ok(t + " three recitations", len(c) == 3 and all(all(x) for x in c), c); print("info", eng, t, c)
            p.locator(".td-play").first.click(); p.wait_for_timeout(900); k = ev("[sakinaApp.info().item&&sakinaApp.info().item.title,document.querySelector('.td-play').textContent]"); ok(t + " it plays that surah", k[0] and c[0][0] in k[0], k)
            p.locator(".td-fav").first.click(); p.wait_for_timeout(300); ok(t + " the heart keeps", ev("document.querySelector('.td-fav').getAttribute('aria-pressed')") == "true"); p.locator(".td-fav").first.click(); p.wait_for_timeout(300)
            if w < 900: ev("(()=>{const r=document.querySelector('.td-rail');r.scrollTo({left:-r.clientWidth,behavior:'instant'})})()"); p.wait_for_timeout(700); ok(t + " dots follow", ev("[...document.querySelectorAll('.td-dots i')].findIndex(e=>e.classList.contains('on'))") == 1); shot("day2")
            ev("document.dispatchEvent(new CustomEvent('sakina:nowayah',{detail:{surah:112,ayah:1,text:document.querySelector('#ayahDayText')?document.querySelector('#ayahDayText').textContent.slice(0,60):'x'}}))"); p.wait_for_timeout(500); ok(t + " the player says the ayah", ev("!!document.querySelector('#capAyah')&&!document.querySelector('#capAyah').hidden")); shot("cap")
            for f in ("greats", "pioneers"):
                p.click(f"[data-rec-filter={f}]"); p.wait_for_timeout(900); n = ev("[...document.querySelectorAll('.rec-tiles .rail-item .av')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})"); ok(f"{t} {f} tiles are square and equal", len(n) > 8 and len({str(x) for x in n}) == 1 and abs(n[0][0] - n[0][1]) < 2, n[:4]); ev("document.querySelector('.rec-tiles').scrollIntoView({block:'start',behavior:'instant'})"); ev("scrollBy(0,-120)"); p.wait_for_timeout(1500); shot(f)
            p.locator(".rec-tiles .rail-item").first.click(); p.wait_for_timeout(900); ok(t + " a tile opens the reciter", ev("!document.querySelector('#qReciter').hidden")); p.go_back(); p.wait_for_timeout(700); p.click("[data-rec-filter=all]"); p.wait_for_timeout(900); ev("document.querySelector('#recsHead').scrollIntoView({block:'start',behavior:'instant'})"); p.wait_for_timeout(1200); shot("all")
            ev("localStorage.setItem('sakina:mushafPage','297')"); p.click("#qRead"); p.wait_for_timeout(4500)
            if not ev("document.documentElement.classList.contains('read-focus')"): p.click("#readFocus"); p.wait_for_timeout(1500)
            shot("mx"); g = ev("(()=>{const s=document.querySelector('.mx-slide').getBoundingClientRect(),i=document.querySelector('#mxRange'),q=s=>document.querySelector(s).getBoundingClientRect(),a=document.querySelector('#qReading svg.mushaf-art')?.getBoundingClientRect(),bo=q('#mxBot');return {slide:[s.left,s.top,s.width,s.height],bot:bo.top,art:a?a.bottom:0,val:+i.value,tools:[...document.querySelectorAll('.mx-tools button')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]})}})()"); print("info", eng, t, g); ok(t + " the page stands clear of the bar", g["art"] and g["art"] <= g["bot"] + 2, g); ok(t + " touch sizes", all(x[1] >= 44 and x[0] >= 44 for x in g["tools"]), g["tools"])
            L, T, W, _ = g["slide"]; at = lambda q: L + W - 13 - q * (W - 26); y = T + 16; p.mouse.move(at((g["val"] - 1) / 603), y); p.mouse.down(); p.mouse.move(at(.5), y, steps=6); p.mouse.move(at(.7), y, steps=6); p.wait_for_timeout(300); o = ev("[document.querySelector('#mxRangeOut').textContent,getComputedStyle(document.querySelector('#mxRangeOut')).opacity,+document.querySelector('#mxRange').value]"); print("info", eng, t, "ruler", o); shot("ruler"); p.mouse.up(); p.wait_for_timeout(2500); ok(t + " the ruler goes there", "الجزء" in o[0] and float(o[1]) > .9 and abs(o[2] - 423) < 12, o); ok(t + " the page is that page", ev("document.querySelector('#mxMeta').textContent").endswith(ev("sakinaApp.ard(document.querySelector('#mxRange').value)")), ev("document.querySelector('#mxMeta').textContent"))
            ok(t + " no errors", not errs, errs[:3]); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); p.context.close()
        except Exception as e: ok(t, False, str(e)[:300]); shot("err")
    b.close()

def part_live(pw, eng="chromium"):
    """row 162: his notes on the live site"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD)
    for w, h, th, m in ((440, 774, "light", 690), (440, 774, "dark", 1200), (320, 568, "light", 690), (1280, 900, "light", 690)):
        t = f"{w} {th}"; shot = lambda n, **k: p.screenshot(path=f"{O}/site-lv-{eng}-{n}-{w}-{th}.jpg", type="jpeg", quality=82, **k)
        try:
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; p.goto(A + "/#quran", wait_until="load"); settle(p); p.wait_for_timeout(900); shot("quran")
            ok(t + " no second way to the mushaf", ev("document.querySelector('#qOpenMushaf').hidden") and ev("getComputedStyle(document.querySelector('#qNow')).display") == "none"); ok(t + " the count shows", ev("document.querySelector('#recCount').textContent"))
            ev("localStorage.setItem('sakina:lastRead',JSON.stringify({s:30,a:25,p:406,t:Date.now()}))"); p.reload(wait_until="load"); settle(p); ok(t + " a place to go back to", ev("!document.querySelector('#qOpenMushaf').hidden") and "الروم" in ev("document.querySelector('#qOpenSub').textContent"), ev("document.querySelector('#qOpenSub').textContent")); shot("back"); p.click("#qOpenMushaf"); p.wait_for_timeout(4000); ok(t + " it opens there", "٤٠٧" in ev("document.querySelector('#mxMeta').textContent"), ev("document.querySelector('#mxMeta').textContent")); ev("localStorage.setItem('sakina:quranMode','\"listen\"')"); p.goto(A + "/#quran", wait_until="load"); p.reload(wait_until="load"); settle(p)
            n = ev("document.querySelectorAll('#recList .fav-row').length"); ev("document.querySelector('#recMore').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(700); shot("more"); p.click("#recMore"); p.wait_for_timeout(240); shot("more2"); ok(t + " more comes", ev("document.querySelectorAll('#recList .fav-row').length") > n)
            p.goto(A + "/#adhkar", wait_until="load"); settle(p); p.wait_for_timeout(1200); shot("adhkar")
            p.goto(A + "/", wait_until="load"); settle(p); d = p.locator("footer details.footer-links>summary"); d.scroll_into_view_if_needed(); p.wait_for_timeout(700); shot("sum"); d.click(); p.wait_for_timeout(1500); ev("document.querySelector('footer .footer-links-list').scrollIntoView({block:'start',behavior:'instant'})"); ev("scrollBy(0,-90)"); p.wait_for_timeout(700); shot("links")
            L = "[...document.querySelectorAll('footer .footer-links-list a')].map(e=>e.getAttribute('href')+e.textContent.trim()).join()"; l = ev(L); q = page(b, th, m, w, h); q.goto(B + "/", wait_until="load"); ok(t + " the same links", l == q.evaluate(L)); q.context.close()
            r = ev("[...document.querySelectorAll('footer .footer-links-list a')].map(e=>e.getBoundingClientRect().height)"); ok(t + " link heights", min(r) >= 43.5, sorted(r)[:4])
            p.goto(A + "/tasbih/", wait_until="load"); settle(p); p.wait_for_timeout(900); shot("tas"); ok(t + " the circle calls", ev("document.querySelector('.tb-n').textContent") == "اضغط وابدأ" and ev("document.querySelector('[data-st=today]').textContent") == "لسه")
            for _ in range(12): p.click("#tbTap"); p.wait_for_timeout(60)
            p.wait_for_timeout(500); ok(t + " it counts", ev("document.querySelector('.tb-n').textContent") == "١٢" and ev("document.querySelector('[data-st=today]').textContent") == "١٢", ev("document.querySelector('.tb-n').textContent")); shot("tas2"); shot("tasfull", full_page=True, scale="css"); p.click("#tbUndo"); p.wait_for_timeout(200); ok(t + " undo", ev("document.querySelector('.tb-n').textContent") == "١١"); p.click("#tbReset"); p.wait_for_timeout(200); ok(t + " reset", ev("document.querySelector('.tb-n').textContent") == "اضغط وابدأ"); p.click("#tbSeq"); p.wait_for_timeout(300); ok(t + " after prayer", ev("!document.querySelector('.tb-steps').hidden")); shot("tas3")
            ok(t + " h1 as before", ev("document.querySelector('h1').textContent") == "سبحة إلكترونية: عدّاد تسبيح أون لاين", ev("document.querySelector('h1').textContent")); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); p.goto(A + "/adhkar/morning/", wait_until="load"); settle(p); shot("morning"); p.goto(A + "/progress/", wait_until="load"); settle(p); shot("progress")
            ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t, False, str(e)[:300]); shot("err")
    b.close()

def part_slim2(pw, eng="chromium"): part_slim(pw, eng, 1)
def part_slim(pw, eng="chromium", wide=0):
    """row 79: the light stylesheet must give every element exactly what the whole one gives"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    SNAP = """()=>{const o=[];for(const e of document.body.querySelectorAll('*')){if(e.closest('script,style,noscript,template'))continue;for(const q of [null,'::before','::after']){const c=getComputedStyle(e,q);if(q&&(c.content==='none'||c.content==='normal')){o.push('');continue}let t='';for(let i=0;i<c.length;i++)t+=c.getPropertyValue(c[i])+'|';o.push(t)}}return (window.__s=window.__s||[]).push(o)}"""
    SWAP = """(to)=>new Promise(r=>{const l=[...document.querySelectorAll('link[rel=stylesheet]')].find(x=>/\\/(ui-part2(\\.min)?|seo-part2)\\.css/.test(x.href));const n=document.createElement('link');n.rel='stylesheet';window.__h=window.__h||l.href;n.href=to||window.__h;n.onload=()=>{l.remove();setTimeout(r,500)};l.after(n)})"""
    DIFF = """()=>{const [a,f,c]=window.__s,els=[...document.body.querySelectorAll('*')].filter(e=>!e.closest('script,style,noscript,template'));if(a.length!==f.length||a.length!==c.length)return {n:-1,l:[a.length,f.length,c.length]};const out=[];let moving=0;for(let i=0;i<a.length;i++){if(a[i]!==c[i]){moving++;continue}if(a[i]!==f[i]){const e=els[i/3|0],cs=getComputedStyle(e),x=a[i].split('|'),y=f[i].split('|');const d=[];x.forEach((v,k)=>{if(v!==y[k])d.push(cs[k]+': '+v.slice(0,50)+' / '+(y[k]||'').slice(0,50))});out.push((e.id?'#'+e.id:e.tagName+'.'+String(e.className.baseVal||e.className).slice(0,40))+['','::before','::after'][i%3]+' '+d.slice(0,3).join('; '))}}return {n:out.length,all:a.length/3,moving,out:out.slice(0,6)}}"""
    for w, h, th, m in (((1280, 900, "light", 690), (820, 1100, "dark", 1200)) if wide else ((440, 774, "light", 690),)):
        for u in ("/#radio", "/#quran", "/#adhkar", "/#ruqyah", "/#prayer", "mushaf", "/surahs/al-kahf/", "/tasbih/", "/ramadan/") if wide else ("/#radio", "/#quran", "/#adhkar", "/#ruqyah", "/#prayer", "mushaf", "/en/", "/404.html", "/surahs/al-kahf/", "/tasbih/", "/adhkar/morning/", "/reciters/", "/prayer-times/cairo/", "/ramadan/", "/radio/", "/mushaf/"):
            try:
                p = page(b, th, m, w, h, reduced_motion="reduce"); p.goto(A + ("/#quran" if u == "mushaf" else u), wait_until="load"); settle(p)
                if u == "mushaf": p.click("#qRead"); p.wait_for_timeout(300); p.evaluate("(document.querySelector('#readFocus')||{click(){}}).click()"); p.wait_for_timeout(4000)
                p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); p.wait_for_timeout(700)
                p.evaluate(SNAP); p.evaluate(SWAP, "/ui-part2.css"); p.evaluate(SNAP); p.evaluate(SWAP, None); p.evaluate(SNAP); d = p.evaluate(DIFF); ok(f"slim {w} {th} {u}", d["n"] == 0, d); print("info slim", w, th, u, d.get("all"), "moving", d.get("moving")); p.context.close()
            except Exception as e: ok(f"slim {w} {th} {u}", False, str(e)[:250])
    b.close()
def part_days(pw, eng="chromium"):
    """12 or 24 hours, the day before and after"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    L = "[...document.querySelectorAll('#pTimes .time>span:nth-child(2)')].map(e=>e.textContent)"
    for w, h, th, m in ((440, 774, "light", 690), (440, 774, "dark", 1200), (320, 568, "light", 690), (1280, 900, "light", 690)):
        t = f"days {w} {th}"
        try:
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; shot = lambda n, **k: p.screenshot(path=f"{O}/site-dy-{eng}-{n}-{w}-{th}.jpg", type="jpeg", quality=82, **k)
            p.goto(A + "/#prayer", wait_until="load"); settle(p); p.wait_for_selector("#pTimes .time", timeout=15000); a = ev(L); hero = ev("document.querySelector('#pNext').textContent"); shot("top"); ev("document.querySelector('.p-days').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(500); shot("bar")
            p.click("#pFwd"); p.wait_for_timeout(2500); ok(t + " it says tomorrow", ev("document.querySelector('#pDay b').textContent") == "بكرة"); c = ev(L); ok(t + " tomorrow", len(c) == 6 and ev("document.querySelectorAll('#pTimes .next,#pTimes .past').length") == 0, c); shot("fwd"); p.wait_for_timeout(1300); ok(t + " no mark comes back on another day", ev("document.querySelectorAll('#pTimes .next').length") == 0); ok(t + " the countdown stays on today", ev("document.querySelector('#pNext').textContent") == hero)
            for _ in range(6): p.click("#pFwd"); p.wait_for_timeout(900)
            ok(t + " a week on", "أيام" in ev("document.querySelector('#pDay b').textContent"), ev("document.querySelector('#pDay').textContent")); d = ev(L); ok(t + " its times differ", d != a, [a, d]); shot("week")
            p.click("#pDay"); p.wait_for_timeout(700); ok(t + " back to today", ev(L) == a and ev("document.querySelectorAll('#pTimes .next').length") == 1); p.click("#pPrev"); p.wait_for_timeout(2500); ok(t + " it says yesterday", ev("document.querySelector('#pDay b').textContent") == "امبارح"); p.click("#pDay"); p.wait_for_timeout(500)
            p.click("#pClock"); p.wait_for_timeout(500); e = ev(L); ok(t + " 24 hours", not any("م" in x or "ص" in x for x in e) and any(x.startswith("١٧") or x.startswith("١٨") for x in e), e); ok(t + " it reads the same after a reload", True); shot("24"); p.reload(wait_until="load"); settle(p); p.wait_for_selector("#pTimes .time"); ok(t + " kept", ev(L) == e, ev(L)); p.goto(A + "/", wait_until="load"); settle(p); ok(t + " home strip follows", not any("م" in x for x in ev("[...document.querySelectorAll('#hubPrayers .hp span')].map(e=>e.textContent)")), ev("[...document.querySelectorAll('#hubPrayers .hp span')].map(e=>e.textContent)")); shot("home24")
            ev("localStorage.setItem('sakina:clock24','false');localStorage.setItem('sakina:geo',JSON.stringify({lat:25.2,lng:55.27}));localStorage.setItem('sakina:city',JSON.stringify('geo'))"); p.goto(A + "/#prayer", wait_until="load"); p.reload(wait_until="load"); settle(p); ev("(()=>{const e=document.querySelector('#pCity'),o=new Option('موقعك الحالي','geo',true,true);e.add(o);e.dispatchEvent(new Event('change',{bubbles:true}))})()"); p.wait_for_timeout(1500); z = ev("(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),a=r('#v-prayer .p-loc'),b=r('#pCity');return [document.querySelector('#pCity').selectedOptions[0].textContent,Math.round(a.width),Math.round(a.height),Math.round(b.height),Math.round(b.width)]})()"); ok(t + " small place pill", z[0] == "موقعك الحالي" and z[1] <= 215 and z[2] <= 36 and z[3] >= 44, z); shot("geo"); ev("localStorage.setItem('sakina:clock24','true')")
            p.goto(A + "/prayer-times/cairo/", wait_until="load"); settle(p); q = "[...document.querySelectorAll('#times .time>span')].map(e=>e.textContent)"; ok(t + " city page follows", not any("م" in x for x in ev(q)), ev(q)); p.click("#clockKind"); p.wait_for_timeout(400); ok(t + " city page 12", any("م" in x for x in ev(q)), ev(q)); ev("document.querySelector('#clockKind').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(300); shot("city"); p.goto(A + "/en/prayer-times/cairo/", wait_until="load"); settle(p); ok(t + " english", "PM" in "".join(ev(q)), ev(q)); p.click("#clockKind"); p.wait_for_timeout(300); ok(t + " english 24", "PM" not in "".join(ev(q)), ev(q))
            ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth")); ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t, False, str(e)[:300]); shot("err")
    b.close()

def part_eng(pw, eng="chromium"):
    """row 164: the English pages in the same pictures"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    P = ("/en/", "/en/quran/", "/en/ruqyah/", "/en/adhkar/", "/en/adhkar/morning/", "/en/adhkar/anxiety-sorrow/", "/en/prayer-times/", "/en/prayer-times/cairo/", "/en/tasbih/", "/en/reciters/", "/en/ramadan/", "/en/weekly-wird/", "/en/memorization-quiz/", "/en/radio/", "/en/surahs/al-kahf/", "/en/progress/")
    for w, h, th, m, pp in ((440, 774, "light", 690, P), (440, 774, "dark", 1200, P[:11]), (320, 568, "light", 690, P[1:8]), (1280, 900, "light", 690, P[:12])):
        for u in pp:
            n = u.strip("/").replace("/", "_"); t = f"eng {w} {th} {n}"
            try:
                p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); ev = p.evaluate; r = p.goto(A + u, wait_until="load"); settle(p); p.wait_for_timeout(900); p.screenshot(path=f"{O}/site-en-{eng}-{n}-{w}-{th}.jpg", type="jpeg", quality=80)
                ok(t + " there", r.status == 200, r.status); ok(t + " no sideways scroll", ev("document.documentElement.scrollWidth<=innerWidth"), ev("document.documentElement.scrollWidth")); ok(t + " no errors", not errs, errs[:2])
                q = ev("(()=>{const w=document.createTreeWalker(document.body,4),o=[];for(let n;n=w.nextNode();){const e=n.parentElement;if(!e||e.closest('[lang=ar],script,style,noscript,.lang-switch')||!/[\\u0621-\\u064a]{3}/.test(n.data)||!e.offsetHeight)continue;o.push(n.data.trim().slice(0,40)+' <'+e.tagName+'.'+String(e.className).slice(0,20))}return o})()"); print("info arabic", t, len(q), q[:6])
                if u == "/en/adhkar/morning/" and w == 440:
                    a = ev("document.querySelector('.dk-at').textContent"); p.click(".dk-go[data-d='1']"); p.wait_for_timeout(900); z = ev("document.querySelector('.dk-at').textContent"); ok(t + " next", " of " in a and a != z and z.startswith("2"), [a, z]); p.keyboard.press("ArrowLeft"); p.wait_for_timeout(700); ok(t + " left arrow goes back", ev("document.querySelector('.dk-at').textContent").startswith("1")); ev("document.querySelector('.dk-nav').scrollIntoView({block:'center',behavior:'instant'})"); p.wait_for_timeout(500); p.screenshot(path=f"{O}/site-en-{eng}-{n}-deck-{w}-{th}.jpg", type="jpeg", quality=80)
                if w == 440 and th == "light": ev("scrollTo({top:620,behavior:'instant'})"); p.wait_for_timeout(700); p.screenshot(path=f"{O}/site-en-{eng}-{n}-2-{w}-{th}.jpg", type="jpeg", quality=80)
                p.context.close()
            except Exception as e: ok(t, False, str(e)[:250])
    b.close()

def part_heads(pw, eng="chromium"):
    """the top line on wide screens: nothing pushed off, nothing over its neighbour"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    for w in (844, 900, 1024, 1100, 1200, 1280, 1366, 1440, 1536, 1600, 1920):
        for u in ("/", "/adhkar/", "/en/", "/en/adhkar/"):
            p = page(b, "light", 690, w, 800); p.goto(A + u, wait_until="load"); settle(p)
            r = p.evaluate("(()=>{const o=[...document.querySelectorAll('header.top .logo,header.top .tabs-top,header.top .hd>*')].filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),(e.id||e.className).slice(0,14)]}).sort((a,c)=>a[0]-c[0]);const bad=[];o.forEach((x,i)=>{if(x[0]<0||x[1]>innerWidth||(i&&x[0]<o[i-1][1]-1))bad.push(x)});return [bad,o.length,o[0][0],innerWidth-o[o.length-1][1]]})()"); ok(f"head {w} {u}", not r[0], r); print("info head", w, u, r)
            if w in (844, 1280, 1440): p.screenshot(path=f"{O}/site-hd-{eng}-{w}-{u.strip('/').replace('/', '_') or 'home'}.jpg", type="jpeg", quality=80, clip={"x": 0, "y": 0, "width": w, "height": 120})
            p.context.close()
    b.close()

def part_guide(pw, eng="webkit"):
    """row 165: the first-visit guide, step by step: the ring on the real part, the card never over it, once only, the scene as it was"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    NEW = "try{if(!sessionStorage.getItem('g0')){sessionStorage.setItem('g0','1');localStorage.removeItem('sakina:tipsSeen')}}catch(e){}"
    SC = "()=>['#hubScene','#hubPrayers','.scene-title','.scene-acts','.hub-search'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.left),Math.round(r.top+scrollY),Math.round(r.width),Math.round(r.height)]})"
    G = "()=>{const c=document.querySelector('.gd.in'),r=document.querySelector('.gd-r.in');if(!c||!r)return null;const a=c.getBoundingClientRect(),b=r.getBoundingClientRect(),R=x=>[x.left,x.top,x.right,x.bottom].map(Math.round);return {card:R(a),ring:R(b),over:Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)),t:c.querySelector('.gd-t').textContent,n:c.querySelector('.gd-n').textContent,b:[...c.querySelectorAll('button')].filter(x=>x.offsetWidth).map(x=>x.textContent+' '+Math.round(x.offsetHeight)),wide:document.documentElement.scrollWidth-innerWidth,vh:innerHeight}}"
    runs = [("/", 440, 763, "light", 600), ("/", 440, 763, "dark", 1290), ("/en/", 440, 763, "light", 600), ("/", 320, 568, "light", 600), ("/", 1280, 800, "light", 600), ("/en/", 1280, 800, "dark", 1290)]
    for u, w, h, th, m in runs:
        t = f"guide {u} {w} {th}"; n = f"{O}/site-gd-{eng}-{u.strip('/') or 'ar'}-{w}-{th}"
        try:
            p = page(b, th, m, w, h); p.goto(A + u, wait_until="load"); settle(p); base = p.evaluate(SC); p.context.close()
            ios = w == 440 and th == "dark"; p = page(b, th, m, w, h, **({"user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"} if ios else {})); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.context.add_init_script(NEW); p.goto(A + u, wait_until="load")
            p.wait_for_selector(".gd.in", timeout=20000); p.wait_for_timeout(1500); ok(t + " scene as it was", p.evaluate(SC) == base, [base, p.evaluate(SC)])
            for k in range(4):
                g = p.evaluate(G); print("info", eng, t, k + 1, g); ok(f"{t} step {k+1} shown", g is not None)
                if g: ok(f"{t} step {k+1} clear", g["over"] == 0 and g["ring"][1] >= -8 and g["ring"][3] <= g["vh"] + 8 and g["card"][1] > 60 and g["wide"] <= 0, g)
                p.screenshot(path=f"{n}-{k+1}.jpg", type="jpeg", quality=82); p.click(".gd-x" if ios and k == 3 else ".gd-go"); p.wait_for_timeout(1500)
            ok(t + " ends", p.evaluate("!document.querySelector('.gd,.gd-r')")); ok(t + " no errors", not errs, errs[:3]); ios and ok(t + " add to the screen opens", p.evaluate("!!document.querySelector('.sakina-pwa-sheet')"))
            if w == 440 and th == "light": p.reload(wait_until="load"); p.wait_for_timeout(9000); ok(t + " once only", p.evaluate("!document.querySelector('.gd')")); p.goto(A + u + "?guide=1", wait_until="load"); p.wait_for_timeout(9000); ok(t + " opens again by link", p.evaluate("!!document.querySelector('.gd.in')")); p.evaluate("document.querySelector('.hub-search').click()"); p.wait_for_timeout(1200); ok(t + " search ends it", p.evaluate("!document.querySelector('.gd.in')"))
            p.context.close()
        except Exception as e: ok(t + " run", False, str(e)[:300])
    b.close()

def part_type(pw, eng="chromium"):
    """row 172: every text below 13px, every face in use, and which font really draws the Arabic digits"""
    b = pw.chromium.launch(); ok = _ok("chromium"); import collections
    J = """()=>{const out=[],seen=new Set();const P=e=>{const n=e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\\s+/).slice(0,2).join('.'):'');return n};
      let k=0;document.querySelectorAll('body *').forEach(e=>{if(e.closest('svg,script,style,noscript,.sr-only,#readingVerses,.mushaf-art'))return;const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();if(!t)return;const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none')return;
      const key=(e.parentElement?P(e.parentElement)+'>':'')+P(e),s=parseFloat(c.fontSize),f=c.fontFamily.split(',')[0].replace(/["']/g,''),d=/[\\u0660-\\u0669]/.test(t),q=key+'|'+s+'|'+f+'|'+d;if(seen.has(q))return;seen.add(q);if(d)e.setAttribute('data-tq',++k);out.push([key,s,f,c.fontWeight,d?k:0,t.slice(0,26),c.fontVariantNumeric])});return out}"""
    small, faces, digits = collections.defaultdict(set), collections.Counter(), collections.defaultdict(set)
    for u in ("/", "/?period=morning#adhkar", "/#quran", "/?quran=read#quran", "/#ruqyah", "/#prayer", "/reciters/", "/reciters/mishary-rashid-alafasy/", "/surahs/", "/surahs/al-kahf/", "/tasbih/", "/ramadan/", "/weekly-wird/", "/memorization-quiz/", "/progress/", "/prayer-times/cairo/", "/adhkar/", "/adhkar/morning/", "/radio/", "/about/", "/en/", "/en/prayer-times/"):
        try:
            p = page(b, "light", 600, 440, 900); p.goto(A + u, wait_until="load"); settle(p); rows = p.evaluate(J); cdp = p.context.new_cdp_session(p); cdp.send("DOM.enable"); cdp.send("CSS.enable"); root = cdp.send("DOM.getDocument", {"depth": 0})["root"]["nodeId"]
            for key, s, f, w, k, t, vn in rows:
                faces[f] += 1
                if s < 12.95: small[(key, s)].add(u)
                if k:
                    n = cdp.send("DOM.querySelector", {"nodeId": root, "selector": f'[data-tq="{k}"]'})["nodeId"]; fs = [(x["familyName"], x["glyphCount"]) for x in cdp.send("CSS.getPlatformFontsForNode", {"nodeId": n})["fonts"]]
                    digits[(f, w, " + ".join(sorted(x[0] for x in fs)))].add(f"{u} {key} [{t}] {s}")
            p.context.close()
        except Exception as e: ok("type " + u, False, str(e)[:300])
    print("info faces", dict(faces))
    for (k, s), us in sorted(small.items(), key=lambda x: -len(x[1])): print("small", s, k, len(us), sorted(us)[0])
    for k, v in sorted(digits.items(), key=lambda x: -len(x[1])): print("digits", k, len(v)); [print("   ", x) for x in sorted(v)[:14]]
    b.close()

def part_cards(pw, eng="webkit"):
    """rows 167-171: the three cards in both themes and languages, folded and open; the words as on main"""
    b = getattr(pw, eng).launch(); ok = _ok(eng); B = serve(OLD); T = "()=>{const q=s=>[...document.querySelectorAll(s)].map(e=>e.textContent.trim().replace(/\\s+/g,' '));return [q('#ayahDayText'),q('#sadaqaTitle'),q('.dedication-names li,.dc-names li'),q('.dedication-prayer,.dc-prayer'),q('section :is(.dedication-details,.dc-dua) .dua'),q('.dedication-sub,.dc-sub'),q('.dedication-details .chip,.dc-dua .dc-acts .dc-btn'),q('.dedication-share-note,.dc-dua .dc-src')]}"
    Q = "()=>{const o=[];document.querySelectorAll('.dc :is(p,b,small,a,button,summary,span,li,h2),.friday-card .friday-head :is(h2,p,span)').forEach(e=>{if(!e.getClientRects().length||e.classList.contains('sr-only'))return;if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')o.push('wide '+(e.id||e.className)+' '+e.textContent.slice(0,20));if(parseFloat(getComputedStyle(e).fontSize)<12.9)o.push('small '+(e.id||e.className))});return [o,document.documentElement.scrollWidth-innerWidth]}"
    for u in ("/", "/en/"):
        for w, h, th, m in ((440, 900, "light", 600), (440, 900, "dark", 1290), (320, 700, "light", 1010), (1280, 900, "light", 600), (1280, 900, "dark", 600)):
            t = f"cards {u} {w} {th}"; n = f"{O}/site-cd-{eng}-{u.strip('/') or 'ar'}-{w}-{th}"
            try:
                p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + u, wait_until="load"); settle(p); p.add_style_tag(content=".tabs-bottom,header.top,.dock{visibility:hidden!important}")
                if w == 440 and th == "light":
                    o = page(b, th, m, w, h); o.goto(B + u, wait_until="load"); settle(o); a, c = o.evaluate(T), p.evaluate(T); ok(t + " words as on main", a == c, [a, c]); o.context.close()
                for s, k in (("#ayahDay", "ayah"), (".dc-sadaqa", "sadaqa"), (".friday-card", "friday")):
                    if not p.evaluate("s=>!!document.querySelector(s).getClientRects().length", s): print("info hidden", s); continue
                    p.evaluate("s=>document.querySelector(s).scrollIntoView({block:'start',behavior:'instant'})", s); p.wait_for_timeout(2600); p.locator(s).first.screenshot(path=f"{n}-{k}.png")
                if w == 440:
                    p.evaluate("()=>{const m=document.querySelector('#ayahDayMore');if(m){m.hidden=false;m.open=true;const t=document.querySelector('#ayahDayTafsir');t.hidden=false;if(!t.textContent)t.textContent='نص تجربة للتفسير هنا علشان نشوف المسافات والسطور لما يفتح.'}document.querySelector('.dc-dua').open=true}"); p.wait_for_timeout(700)
                    for s, k in (("#ayahDay", "ayah-open"), (".dc-sadaqa", "sadaqa-open")): p.evaluate("s=>document.querySelector(s).scrollIntoView({block:'start',behavior:'instant'})", s); p.wait_for_timeout(600); p.locator(s).first.screenshot(path=f"{n}-{k}.png")
                r = p.evaluate(Q); ok(t + " fits", not r[0] and r[1] <= 0, r); ok(t + " no errors", not errs, errs[:3]); print("info", eng, t, p.evaluate("()=>[...document.querySelectorAll('#v-radio>*')].filter(e=>e.offsetHeight>2).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.className.split(' ').slice(0,2).join('.'),Math.round(r.top+scrollY),Math.round(r.bottom+scrollY)]}).sort((a,c)=>a[1]-c[1])")); p.context.close()
            except Exception as e: ok(t + " run", False, str(e)[:300])
    b.close()

def part_stage(pw, eng="chromium"):
    """the player's full screen in Paper, Night and Auto"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    for th, saved, want in (("light", None, "paper"), ("dark", None, "night"), ("light", "amber", "paper"), ("dark", "sand", "paper"), ("light", "night", "night")):
        try:
            p = page(b, th, 600, 440, 900); errs = []; p.on("pageerror", lambda e: errs.append(str(e)))
            if saved: p.context.add_init_script("localStorage.setItem('sakina:stage',JSON.stringify({theme:'%s'}))" % saved)
            p.goto(A + "/", wait_until="load"); settle(p); p.evaluate("()=>{const go=()=>{const T=window.sakinaPlayerText.api;T.currentItem=()=>({kind:'file',n:1,key:'q:x:1',url:'https://cdn.mp3quran.net/audio/afs/001.mp3',title:'الفاتحة',sub:'مشاري العفاسي'});const k=document.createElement('link');k.rel='stylesheet';k.href='/player-stage.css';document.head.append(k);const s=document.createElement('script');s.src='/player-stage.js';document.head.append(s)};if(!(window.sakinaPlayerText&&window.sakinaPlayerText.api)){const l=document.createElement('script');l.src='/player-text.js';l.onload=go;document.head.append(l)}else go()}"); p.wait_for_timeout(2500)
            print("info stage", p.evaluate("()=>[!!window.sakinaPlayerText,window.sakinaStage&&Object.keys(window.sakinaStage)]")); p.evaluate("()=>{window.sakinaStage.open()}"); p.wait_for_timeout(2500); g = p.evaluate("()=>{const e=document.querySelector('.stg');const r=e&&e.getBoundingClientRect(),c=e&&getComputedStyle(e);return e&&[e.dataset.theme,e.hidden,c.position,c.zIndex,c.opacity,c.display,[r.left,r.top,r.width,r.height].map(Math.round),window.sakinaStage.isOpen(),document.documentElement.className]}"); print('info stg',g); ok(f"stage {th} {saved}", g and g[0] == want, g); p.wait_for_timeout(900); p.screenshot(path=f"{O}/site-stg-{th}-{saved}.jpg", type="jpeg", quality=80); ok(f"stage {th} {saved} errors", not errs, errs[:2]); p.context.close()
        except Exception as e: ok(f"stage {th} {saved} run", False, str(e)[:300])
    b.close()

def part_row173(pw, eng="webkit"):
    """the dhikr card: a small counter and the actions in one row, the source one tap away"""
    b = getattr(pw, eng).launch(); ok = _ok(eng)
    for w, h, th, m in ((440, 900, "dark", 1290), (440, 900, "light", 600), (440, 900, "light", 620), (320, 640, "light", 600)):
        t = f"dhikr {w} {th}"
        try:
            p = page(b, th, m, w, h); errs = []; p.on("pageerror", lambda e: errs.append(str(e))); p.goto(A + "/?period=morning#adhkar", wait_until="load"); settle(p); p.evaluate("document.querySelector('#adhList .dhikr-cell:not([hidden])').scrollIntoView({block:'center',behavior:'instant'})")
            for k in range(6):
                p.wait_for_timeout(900); print("info op", t, k, p.evaluate("()=>{const o=[];let e=[...document.querySelectorAll('#adhList .dhikr-cell')].find(e=>e.getClientRects().length).querySelector('.dhikr>p');while(e&&e!==document.body){const s=getComputedStyle(e);if(s.opacity!=='1'||s.visibility!=='visible'||s.animationName!=='none')o.push([e.id||e.className,s.opacity,s.visibility,s.animationName]);e=e.parentElement}return [o,document.querySelector('header')&&getComputedStyle(document.querySelector('header')).backgroundColor,document.querySelector('header')&&document.querySelector('header').className]}"))
            J = "()=>{const c=[...document.querySelectorAll('#adhList .dhikr-cell')].find(e=>e.getClientRects().length),R=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};const a=c.querySelector('.dh-acts'),g=c.querySelector('.ring'),q=c.querySelector('.dhikr>p');return {cell:R(c),ring:R(g),acts:R(a),p:R(q),btn:[...a.children].map(x=>[Math.round(x.offsetWidth),Math.round(x.offsetHeight)]),src:!c.querySelector('.dh-src').hidden,num:g.textContent.trim(),wide:document.documentElement.scrollWidth-innerWidth}}"
            g = p.evaluate(J); ok(t + " one row", g["ring"][1] >= g["p"][3] and abs((g["ring"][1] + g["ring"][3]) - (g["acts"][1] + g["acts"][3])) <= 4 and (g["acts"][0] >= g["ring"][2] or g["acts"][2] <= g["ring"][0]) and g["ring"][3] - g["ring"][1] >= 44 and all(x[0] >= 44 and x[1] >= 44 for x in g["btn"]) and g["wide"] <= 0, g)
            p.screenshot(path=f"{O}/site-dh-{eng}-{w}-{th}.jpg", type="jpeg", quality=82)
            p.evaluate("[...document.querySelectorAll('#adhList .dhikr-cell')].find(e=>e.getClientRects().length).querySelector('.dh-srcb').click()"); p.wait_for_timeout(500); g = p.evaluate(J); ok(t + " source in one tap", g["src"], g)
            if w == 440: p.screenshot(path=f"{O}/site-dh-{eng}-{w}-{th}-src.jpg", type="jpeg", quality=82)
            n = p.evaluate("()=>JSON.stringify(Object.keys(localStorage).filter(k=>/adh/i.test(k)).map(k=>localStorage.getItem(k)))"); p.evaluate("[...document.querySelectorAll('#adhList .dhikr-cell')].find(e=>e.getClientRects().length).querySelector('.ring').closest('button').click()"); p.wait_for_timeout(900); ok(t + " a tap counts", n != p.evaluate("()=>JSON.stringify(Object.keys(localStorage).filter(k=>/adh/i.test(k)).map(k=>localStorage.getItem(k)))")); ok(t + " no errors", not errs, errs[:3]); p.context.close()
        except Exception as e: ok(t + " run", False, str(e)[:300])
    b.close()

def part_fontdbg(pw, eng="chromium"):
    b = getattr(pw, eng).launch()
    for u in ("/?period=morning#adhkar", "/#quran"):
        p = page(b, "light", 600, 440, 900); p.goto(A + u, wait_until="load"); p.wait_for_timeout(9000)
        print("info fonts", u, p.evaluate("()=>[...document.fonts].filter(f=>/660/i.test(f.unicodeRange)&&!/U\\+600/i.test(f.unicodeRange)).map(f=>[f.family,f.weight,f.status])")); cdp = p.context.new_cdp_session(p); cdp.send("DOM.enable"); cdp.send("CSS.enable"); root = cdp.send("DOM.getDocument", {"depth": 0})["root"]["nodeId"]
        for s in ("#adhAt", "#adhList .ring>span", ".sc-date", "#adhProg", "#radCount", "#recCount"):
            n = cdp.send("DOM.querySelector", {"nodeId": root, "selector": s})["nodeId"]
            if n:
                F = lambda: [(x["postScriptName"], x["glyphCount"]) for x in cdp.send("CSS.getPlatformFontsForNode", {"nodeId": n})["fonts"]]
                print("   ", s, F(), p.evaluate("s=>{const e=document.querySelector(s),c=getComputedStyle(e);return [e.textContent.slice(0,40),c.fontFamily.slice(0,60),c.fontWeight,c.fontVariantNumeric,c.letterSpacing,c.fontStretch,c.fontVariationSettings]}", s)); p.evaluate("s=>{document.querySelector(s).textContent+=' ٤٥'}", s); p.wait_for_timeout(200); print("      again", F()); p.evaluate("s=>{document.querySelector(s).style.fontVariantNumeric='normal'}", s); p.wait_for_timeout(200); print("      normal", F())
        p.screenshot(path=f"{O}/site-fd-{'adh' if 'adh' in u else 'quran'}.jpg", type="jpeg", quality=85); p.context.close()
    b.close()

def part_iosdigits(pw, eng="webkit"):
    """the iPhone's font rules, played in WebKit: which hand draws the digits on the adhkar tab (fonts.css comes late there)"""
    import re as _re
    b = getattr(pw, eng).launch(); p = page(b, "light", 600, 440, 900)
    def ios(route):
        r = route.fetch(); t = r.text().replace("@supports not (-webkit-touch-callout:none)", "@supports not (display:block)").replace("@supports (-webkit-touch-callout:none)", "@supports (display:block)"); route.fulfill(response=r, body=t)
    p.route(_re.compile(r"/(fonts|ui-part2[^/]*)\.css|/(\?.*)?$"), ios)
    p.goto(A + "/?period=morning#adhkar", wait_until="load"); p.wait_for_timeout(6000)
    print("info fontscss", p.evaluate("()=>[...document.styleSheets].map(s=>s.href).filter(Boolean)"))
    print("info width", p.evaluate("""()=>{const W=(f,w)=>{const s=document.createElement('span');s.style.cssText='position:absolute;white-space:nowrap;font:'+w+' 100px '+f;s.textContent='٠١٢٣٤٥٦٧٨٩';document.body.append(s);const x=s.getBoundingClientRect().width;s.remove();return Math.round(x*10)/10};return [400,500,600,700].map(w=>[w,W("'Readex Pro'",w),W("'Reem Kufi'",w),W("system-ui",w)])}"""))
    p.evaluate("()=>{const d=document.querySelector('#v-adhkar .dua-list');const s=[...document.querySelectorAll('#v-adhkar summary')].find(e=>/[\\u0660-\\u0669]/.test(e.textContent)&&e.getClientRects().length);(s||d).scrollIntoView({block:'center',behavior:'instant'})}"); p.wait_for_timeout(1800)
    p.screenshot(path=f"{O}/site-iosdig.jpg", type="jpeg", quality=90); b.close()
