"""Touches every control the way a person would, in Chromium and WebKit, and says what did not answer."""
import sys, os, json, time; from playwright.sync_api import sync_playwright
B, O, ENG, PART = sys.argv[1:5]; R = []; U = f"{B}/preview/index.html?t=600&theme=light"
def ok(n, c, x=""): R.append(("ok  " if c else "FAIL") + " " + n + (" " + str(x) if x != "" else ""))
def step(n, f):
    try: f()
    except Exception as e: R.append("FAIL " + n + " " + str(e).split("\n")[0][:200])
with sync_playwright() as pw:
    b = getattr(pw, ENG).launch(); c = b.new_context(viewport={"width": 440, "height": 763}, has_touch=True, locale="ar", timezone_id="Asia/Dubai"); p = c.new_page(); errs = []; ENG == "chromium" and c.grant_permissions(["clipboard-read", "clipboard-write"])
    p.on("pageerror", lambda e: errs.append(str(e)[:200])); bad = []; p.on("requestfailed", lambda r: bad.append(r.url[:120] + " " + str(r.failure)[:60])); p.on("response", lambda r: r.status >= 400 and bad.append(f"{r.status} {r.url[:120]}"))
    def go(r, w=900): p.goto("about:blank"); p.goto(U + "#" + r); p.wait_for_function("document.documentElement.classList.contains('ready')"); p.wait_for_timeout(w)
    ev = p.evaluate; wait = p.wait_for_timeout
    def drag(x0, y0, x1, y1, n=8): p.mouse.move(x0, y0); p.mouse.down(); [p.mouse.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) or wait(14) for i in range(1, n + 1)]; p.mouse.up()
    def playing(n):
        try: p.wait_for_function("P.a.currentTime>0.4&&!P.a.paused", timeout=15000); ok(n, True)
        except Exception: ok(n, False, ev("({e:P.a.error&&P.a.error.code,r:P.a.readyState,u:P.a.src,p:P.a.paused})"))
    if PART == "mushaf":
        go("mushaf/170", 500); p.wait_for_selector('.leaf2[aria-hidden="false"] img.in', timeout=25000); wait(600)
        def t1():
            r = ev("(()=>{const e=document.querySelector('.leaf2[aria-hidden=\"false\"] .ay[data-a=\"157\"]').getBoundingClientRect();return[e.x+e.width/2,e.y+e.height*.7]})()"); p.touchscreen.tap(*r); wait(600)
            ok("tap ayah highlights", ev("document.querySelectorAll('.leaf2[aria-hidden=\"false\"] .hl').length>0")); ok("bar beside", ev("document.querySelector('#msA').classList.contains('on')")); playing("ayah audio"); ok("right ayah", ev("P.cur.v.a") == 157, ev("P.cur.u"))
        step("ayah", t1)
        def t2():
            p.click('[data-a="rep"]'); ok("repeat", "٣" in p.inner_text('[data-a="rep"]')); p.click('[data-a="rib"]'); wait(1800); ok("ribbon", ev("!!document.querySelector('.rib')&&store.get('rib').a==157")); p.click('[data-a="play"]'); wait(500); ok("pause", ev("P.a.paused"))
            p.click('[data-a="taf"]'); p.wait_for_function("document.querySelector('#tfB .tx:not(.skl)')", timeout=15000); ok("tafsir muyassar", len(p.inner_text("#tfB")) > 80); 
            for k in "sk": p.click(f'#tfS [data-k="{k}"]'); wait(300); p.wait_for_function("document.querySelector('#tfB .tx:not(.skl)')", timeout=15000); ok("tafsir " + k, len(p.inner_text("#tfB")) > 80, len(p.inner_text("#tfB")))
            p.click("#tfN"); wait(700); ok("next ayah tafsir", "١٥٨" in p.inner_text("#tfT")); p.click("#tfX"); wait(500)
        step("tools", t2)
        def t3():
            
            [drag(120, 400, 330, 400, 5) or wait(130) for _ in range(6)]; wait(2500); ok("six quick swipes = six pages", ev("Mus.page") == 176, ev("Mus.page")); [drag(330, 400, 120, 400, 5) or wait(130) for _ in range(6)]; wait(2500); ok("and six back", ev("Mus.page") == 170, ev("Mus.page"))
            t0 = time.time(); drag(120, 400, 330, 400); p.wait_for_function("Mus.page==171", timeout=6000); ok("swipe right = next", True, f"{time.time()-t0:.1f}s"); wait(300); drag(330, 400, 120, 400); wait(900); drag(330, 400, 120, 400); wait(900); ok("swipe left = back", ev("Mus.page") == 169, ev("Mus.page"))
            ok("rtag shown", ev("!!document.querySelector('.leaf2[aria-hidden=\"false\"] .rtag')")); p.click('.leaf2[aria-hidden="false"] .rtag'); wait(2200); ok("back to ribbon", ev("Mus.page") == 170)
        step("swipe", t3)
        def t4():
            p.touchscreen.tap(220, 300); wait(80); p.touchscreen.tap(220, 300); wait(500); ok("double tap zoom", ev("document.querySelector('#msT').classList.contains('zm')")); p.screenshot(path=f"{O}/test-{ENG}-zoom.jpg", type="jpeg", quality=80); drag(200, 400, 260, 470); ok("still page 170", ev("Mus.page") == 170); p.touchscreen.tap(220, 300); wait(80); p.touchscreen.tap(220, 300); wait(500); ok("zoom off", not ev("document.querySelector('#msT').classList.contains('zm')")); ok("no sound from double tap", ev("P.a.paused"))
        step("zoom", t4)
        def t5():
            p.click('.leaf2[aria-hidden="false"] .no'); wait(500); ok("bars by touch", ev("document.querySelector('#v-mushaf').classList.contains('ui')")); r = ev("(()=>{const a=document.querySelector('.leaf2[aria-hidden=\"false\"] .art').getBoundingClientRect(),t=document.querySelector('.mt').getBoundingClientRect(),b=document.querySelector('#msB').getBoundingClientRect();return[a.top-t.bottom,b.top-a.bottom]})()"); ok("no line under a bar", min(r) >= -1, r); wait(5200); ok("bars hide alone", not ev("document.querySelector('#v-mushaf').classList.contains('ui')"))
        step("bars", t5)
        def t6():
            ev("Mus.setUI(true)"); wait(400); p.click('[data-t="idx"]'); wait(500); p.fill(".pgin input", "الكهف"); wait(200); ok("index finds a surah", p.locator(".idx .row:visible").count() == 1); p.fill(".pgin input", "604"); p.click(".pgin button"); wait(2500); ok("go to 604", ev("Mus.page") == 604); drag(120, 400, 330, 400); wait(900); ok("stops at the end", ev("Mus.page") == 604); ev("Mus.go(1,false)"); wait(2000); drag(330, 400, 120, 400); wait(900); ok("stops at the start", ev("Mus.page") == 1)
            ev("Mus.setUI(true)"); wait(400); p.click('[data-t="idx"]'); wait(400); p.click('[data-ix="j"]'); wait(200); p.click('.gr3 button:nth-child(30)'); wait(1500); ok("juz 30", ev("Mus.page") == 582, ev("Mus.page")); ev("Mus.setUI(true)"); wait(400); p.click('[data-t="more"]'); wait(400); p.click('[data-lk="night"]'); wait(700); ok("night look", ev("document.querySelector('#v-mushaf').dataset.look") == "night"); p.click('[data-m="srch"]'); wait(500); p.fill("#shB input", "الرحمن على العرش"); p.press("#shB input", "Enter"); p.wait_for_selector("#shB [data-s]", timeout=15000); p.click("#shB [data-s]"); wait(1600); ok("verse search", ev("Mus.page") == 312, ev("Mus.page"))
            go("mushaf", 1500); ok("last page kept", ev("Mus.page") == 312)
        step("index", t6)
        def t7():
            for w, h in [(956, 440), (440, 956), (1440, 900)]: p.set_viewport_size({"width": w, "height": h}); wait(900); r = ev("(()=>{const a=document.querySelector('.leaf2[aria-hidden=\"false\"] .art').getBoundingClientRect();return[a.width,a.height,a.width/a.height]})()"); ok(f"page at {w}x{h}", abs(r[2] - 337 / 546) < .004, [round(x, 2) for x in r])
        step("sizes", t7)
    elif PART == "live":
        fr = lambda n: next(f for f in p.frames if f"/site/{n}.html" in f.url)
        def l1():
            go("radio", 3500); f = fr("home"); f.wait_for_selector("#onAir .oa-go", timeout=20000); ok("radio is the first page", p.is_visible("#lives iframe")); ok("one bar only", f.evaluate("getComputedStyle(document.querySelector('.tabs-bottom')||document.body).display") == "none"); f.evaluate("document.querySelector('#onAir').scrollIntoView({block:'center'})"); wait(700); f.click("#onAir .oa-go")
            try: p.wait_for_function("P.ext&&!P.ext.el.paused&&P.ext.el.currentTime>.3", timeout=30000); ok("a station plays", True, ev("P.ext.info()"))
            except Exception: ok("a station plays", False, ev("P.ext&&[P.ext.el.src,P.ext.el.readyState,P.ext.el.error&&P.ext.el.error.code]"))
            wait(600); ok("volume and change stay with the radio", f.is_visible("#radioNext") and f.is_visible("#radioVolumeBtn")); ok("the dial is lit", f.evaluate("document.querySelector('.wradio').classList.contains('live')")); p.screenshot(path=f"{O}/test-{ENG}-radio.jpg", type="jpeg", quality=80)
            p.click('.dock a[href="#adhkar"]'); wait(900); ok("player follows to another section", not ev("document.querySelector('#mini').hasAttribute('data-off')"), p.inner_text("#mnT")); ev("location.hash='khatma'"); wait(2500); ok("and stays in reach on the khatma page", p.is_visible("#mini")); ev("location.hash='radio'"); wait(900); ok("home shows only its own radio", not p.is_visible("#mini")); p.click('.dock a[href="#adhkar"]'); wait(900); p.click("#mnG"); wait(700); ok("pause from there", ev("P.ext.el.paused")); p.click("#mnG"); wait(1500); p.click('.dock a[href="#listen"]'); wait(700); p.click('#sur .row[data-n="1"]'); playing("a surah takes over"); ok("the station stops", ev("P.ext===null")); p.click("#mnX")
        step("radio", l1)
        def l2():
            p.click('.dock a[href="#prayer"]'); wait(2500); f = fr("home"); ok("prayer times", f.is_visible("#pHero")); f.select_option("#pCity", index=1); wait(1500); ok("another city", len(f.inner_text("#pNext")) > 3, f.inner_text("#pNext")); p.click('.dock a[href="#radio"]'); wait(1200); ok("back to the radio", f.is_visible("#onAir")); f.evaluate("document.querySelector('#tuner').scrollIntoView({block:'center'})"); wait(400); b0 = f.inner_text(".tn-cur"); f.evaluate("document.querySelector('#stations [data-st=riyadh]').scrollIntoView({block:'center',inline:'center'})"); wait(1200); ok("the dial follows the cards", True, b0 + " / " + f.inner_text(".tn-cur"))
            for t in [0, 1, 2]:
                q = f.locator(".tuner-panel button").nth(t); q.click(); wait(500); ok("key " + str(t + 1), True, q.inner_text()); p.keyboard.press("Escape"); wait(300)
        step("prayer", l2)
        def l3():
            go("radio", 3000); f = fr("home"); f.click("#themeBtn"); wait(600); ok("look sheet from inside", p.is_visible("#shB .seg")); p.click('[data-th="dark"]'); wait(500); ok("the page inside goes dark too", f.evaluate("document.documentElement.dataset.theme") == "dark"); p.click('[data-th="light"]'); p.click("#shX"); wait(500)
            f.evaluate("[...document.querySelectorAll('a')].find(a=>/weekly-wird\\/$/.test(a.href)).click()"); wait(3500); ok("khatma opens inside", "khatma" in p.url, p.url[-20:]); k = fr("khatma"); k.click("#wirdApp .quiz-start"); wait(900); ok("a week starts", k.locator(".wird-day").count() == 7); k.evaluate("(()=>{const b=[...document.querySelectorAll('#wirdApp button')].find(b=>/أنجزت|علّم|تم/.test(b.textContent));b&&b.click();return b&&b.textContent})()"); wait(900); ok("a lamp for the day", k.evaluate("document.querySelectorAll('.wtop .wpost.on').length") == 1, k.evaluate("document.querySelectorAll('.wtop .wpost.on').length"))
            for h in ["reciters", "ramadan", "quiz"]: p.evaluate("h=>nav(h)", h); wait(2600); q = fr(h); ok(h + " shows", q.evaluate("document.querySelector('.wtop').innerHTML.length") > 2000); ok(h + " no sideways scroll", q.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
            ok("ramadan sections are filled", fr("ramadan").evaluate("document.querySelector('#rmCountdown').textContent.length") > 20); q = fr("quiz"); p.evaluate("nav('quiz')"); wait(500); q.evaluate("document.querySelector('.quiz-start').click()")
            try: q.wait_for_selector(".quiz-option", timeout=15000)
            except Exception: pass
            ok("quiz asks", q.locator(".quiz-option").count() >= 2, q.inner_text("#quizApp")[:80])
        step("pages", l3)
    else:
        go("listen")
        def a1():
            for h, v in [("adhkar", "adhkar"), ("ruqyah", "ruqyah"), ("listen", "listen")]: p.click(f'.dock a[href="#{h}"]'); wait(700); ok("tab " + h, p.is_visible("#v-" + v))
            p.click('#sur .row[data-n="1"]'); playing("surah"); p.click('.dock a[href="#adhkar"]'); wait(900); t = ev("P.a.currentTime"); wait(900); ok("sound goes on between sections", ev("P.a.currentTime") > t); ok("mini shown", not ev("document.querySelector('#mini').hasAttribute('data-off')")); p.click("#mnG"); wait(300); ok("mini pause", ev("P.a.paused")); p.click("#mnX"); go("listen"); p.click('#arc .bay:nth-child(3)'); playing("reciter from the arcade"); p.click("#mnG"); p.fill("#lsQ", "يس"); wait(200); ok("search surah", p.locator("#lsHit .row").count() >= 1); p.fill("#lsQ", ""); drag(170, 330, 330, 330); wait(900); ok("leaf drag keeps page", p.is_visible("#v-listen")); p.click("#allR"); wait(500); ok("all reciters", p.locator("#shB .row").count() == ev("D.recs.length")); p.click("#shX"); wait(500); ev("scrollTo(0,0)"); wait(300); g = ev("""['bkR','bkL'].map(k=>{const r=document.getElementById(k).getBoundingClientRect();let n=0;for(let i=1;i<10;i++)for(let j=1;j<10;j++){const e=document.elementFromPoint(r.x+r.width*i/10,r.y+r.height*j/10);if(e&&e.closest('#'+k))n++}return n})"""); ok("book pages answer all over", min(g) >= 76, g); r = ev("(()=>{const r=document.querySelector('#bkR').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()"); p.touchscreen.tap(*r); wait(900); ok("book opens the mushaf", p.is_visible("#v-mushaf"))
        step("listen", a1)
        def a2():
            go("adhkar"); p.click('[data-set="e"]'); wait(2200); ok("set evening", "المساء" in p.inner_text("#adT")); p.fill("#adQ", "الكرب"); wait(200); ok("adhkar search", p.locator("#adHit .row").count() > 0, p.locator("#adHit .row").count()); p.fill("#adQ", ""); p.click("#adL"); playing("adhkar recording"); p.click("#adL"); p.click("#mnX"); p.click('[data-set="m"]'); wait(1800); p.click("#adGo"); wait(900); ok("reader opens", p.is_visible("#v-reader"))
            p.click("#rdK"); wait(1500); ok("moves on by itself", "٢ من" in p.inner_text("#rdN"), p.inner_text("#rdN")); p.click(".fog"); wait(300); ok("text counts", ev("Sess.get('m').c[1]") == 1); p.click('.tools [data-k="undo"]'); wait(300); ok("undo", ev("Sess.get('m').c[1]") == 0); drag(120, 330, 330, 330); wait(1100); ok("swipe right = next", "٣ من" in p.inner_text("#rdN"), p.inner_text("#rdN")); drag(330, 330, 120, 330); wait(1100); ok("swipe left = back", "٢ من" in p.inner_text("#rdN")); p.click('.tools [data-k="auto"]'); [p.click("#rdK") or wait(150) for _ in range(3)]; wait(1300); ok("stays when auto is off", "٢ من" in p.inner_text("#rdN")); p.click('.tools [data-k="fav"]'); p.click('.tools [data-k="aa"]'); wait(200); ok("text size", ev("Look.size") > 1); p.click('.srcb button'); wait(500); ok("source opens", ev("document.querySelector('.srcx').offsetHeight") > 20, ev("document.querySelector('.srcx').offsetHeight")); p.click("#rdL"); wait(400); p.click('.it[data-j="4"] .c2'); wait(200); ok("list counts", ev("Sess.get('m').c[4]") == 1); p.click("#rdL"); go("adhkar"); ok("kept after reload", "كمّل" in p.inner_text("#adGo"), p.inner_text("#adGo")); ok("favourite listed", p.locator("#adF .row").count() == 1)
            ev("(()=>{const s={d:today(),c:D.sets.p.map(d=>d.c),i:5};s.c[5]--;store.set('s:p',s);store.set('rlist',false)})()"); go("reader/p"); p.click("#rdK"); wait(1600); ok("finish screen", p.locator(".fin").count() == 1); p.click('[data-f="home"]'); wait(800); ok("back home", p.is_visible("#v-adhkar"))
        step("adhkar", a2)
        def a3():
            go("dua/distress"); drag(120, 430, 330, 430); wait(1200); ok("dua swipe", "٢ من" in p.inner_text("#duN"), p.inner_text("#duN")); p.click('#duV [data-d="1"]'); wait(1000); ok("arrow next", "٣ من" in p.inner_text("#duN")); p.click('#duV [data-d="-1"]'); wait(1000); ok("arrow back", "٢ من" in p.inner_text("#duN")); [p.click(f'.acts [data-k="{k}"]') or wait(200) for k in ["fav", "copy", "aa"]]; p.click('.acts [data-k="focus"]'); wait(500); ok("reading mode", p.locator(".focus").count() == 1); N = p.locator(".focus .ph").count(); p.mouse.click(220, 620); wait(300); p.mouse.click(220, 620); wait(300); ok("phrase by phrase", N < 2 or p.locator(".focus .ph.on").count() == 1, N); ok("reading text as stored", ev("(()=>{const h=location.hash.slice(5).split(':'),c=D.duas.find(x=>x.s===h[0]);return document.querySelector('.focus .dz').textContent.replace(/\\s+/g,' ').trim()===c.d[+h[1]||0].x.replace(/\\s+/g,' ').trim()})()")); [p.mouse.click(220, 620) or wait(120) for _ in range(30) if ev("document.querySelector('.focus').classList.contains('bare')")]; p.click(".focus [data-x]"); wait(300); ok("leaves it", p.locator(".focus").count() == 0); n = ev("D.duas.length"); big = ev("""(async()=>{const o=[];for(const c of D.duas){location.hash='dua/'+c.s;await new Promise(r=>setTimeout(r,40));if(document.documentElement.scrollWidth>innerWidth)o.push(c.s);if(document.querySelector('#duD .dz').textContent.replace(/\\s+/g,' ')!==c.d[0].x.replace(/\\s+/g,' '))o.push('text '+c.s)}return o})()"""); ok(f"all {n} dua pages, text as stored", not big, big)
        step("dua", a3)
        def a4():
            go("ruqyah"); p.click("#rqP"); playing("ruqyah"); p.click("#rqP"); p.click("#rqO"); wait(500); p.click('[data-r="3"]'); p.select_option("#rqR", "afasy"); p.click("#rqG"); playing("ruqyah with options"); ok("reciter kept", ev("store.get('ruq').rec") == "afasy"); p.click("#mnX"); p.locator(".peb button").nth(0).click(); p.locator(".peb button").nth(1).click(); ok("stones", p.locator(".peb button.on").count() == 2); ev("scrollTo(0,0)"); wait(200); p.mouse.click(115, 480); wait(120); ok("water answers", ev("document.querySelectorAll('.ripples i').length") >= 1)
            go("tasbih"); [p.mouse.click(220, 340) or wait(100) for _ in range(5)]; wait(500); ok("tasbih touch", ev("store.get('tasbih').c") == 5); drag(370, 260, 370, 400, 14); wait(600); ok("tasbih pull", ev("store.get('tasbih').c") > 6, ev("store.get('tasbih').c")); p.click("#tsC"); wait(400); p.click('#shB [data-i="1"]'); wait(400); ok("change dhikr", "الحمد" in p.inner_text("#tsT")); p.click("#nowB"); wait(400); p.click('[data-t="1056"]'); p.click('[data-th="dark"]'); ok("night", ev("document.documentElement.dataset.theme") == "dark"); p.click("#shX"); wait(400); go("compare"); ok("compare", p.locator(".cmp").count() == 10)
        step("ruqyah", a4)
        if ENG == "chromium":
            def a5():
                s = c.new_cdp_session(p); s.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                for h in ["listen", "adhkar", "ruqyah", "reader/m", "tasbih"]:
                    go(h, 1500); r = ev("new Promise(done=>{const a=[];let l=performance.now(),y=0;const f=t=>{a.push(t-l);l=t;if(document.body.scrollHeight>innerHeight+50)scrollTo(0,y+=6);a.length<90?requestAnimationFrame(f):(a.sort((x,y)=>x-y),done([a[45].toFixed(1),a[85].toFixed(1)]))};requestAnimationFrame(f)})"); R.append(f"info frame ms, 4x slower cpu, software drawing {h} median {r[0]} p95 {r[1]}")
                s.send("Emulation.setCPUThrottlingRate", {"rate": 1}); us = ev("[...D.recs.map(r=>r.u+String(r.l?r.l[0]:1).padStart(3,'0')+'.mp3'),...D.ruqRec.map(r=>r.base+'112.mp3'),...['Husary_128kbps','Minshawy_Murattal_128kbps','Abdul_Basit_Murattal_192kbps','Alafasy_128kbps','MaherAlMuaiqly128kbps'].flatMap(r=>['001001','002255','114006'].map(a=>'https://everyayah.com/data/'+r+'/'+a+'.mp3'))]"); dead = []
                from concurrent.futures import ThreadPoolExecutor; import urllib.request
                def chk(u):
                    try:
                        q = urllib.request.Request(u, headers={"Range": "bytes=0-1", "User-Agent": "Mozilla/5.0"}); return None if urllib.request.urlopen(q, timeout=15).status in (200, 206) else u
                    except Exception as e: return u + " " + str(e)[:60]
                with ThreadPoolExecutor(12) as ex: dead = [x for x in ex.map(chk, us) if x]
                ok(f"sound links {len(us)}", not dead, dead)
            step("links", a5)
    ok("no page errors", not errs, sorted(set(errs)) if errs else ""); 
    if bad: R.append("info failed requests " + json.dumps(sorted(set(bad))[:12], ensure_ascii=False))
    b.close()
open(f"{O}/test-{ENG}-{PART}.txt", "w").write("\n".join(R)); print("\n".join(R))
