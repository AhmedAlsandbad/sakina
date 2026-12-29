import sys, json; from playwright.sync_api import sync_playwright
B, O = sys.argv[1:3]
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={"width": 440, "height": 763}, has_touch=True, locale="ar"); p = c.new_page(); p.goto(f"{B}/preview/index.html?t=600&theme=light#mushaf/170"); p.wait_for_selector('.leaf2[aria-hidden="false"] img.in', timeout=25000); p.wait_for_timeout(2500)
    r = p.evaluate("(()=>{const e=document.querySelector('.leaf2[aria-hidden=\"false\"] .ay[data-a=\"157\"]').getBoundingClientRect();return[e.x+e.width/2,e.y+e.height*.7]})()"); p.touchscreen.tap(*r); p.wait_for_timeout(1500); p.click('[data-a="rib"]'); p.wait_for_timeout(1800); p.click('[data-a="play"]'); p.wait_for_timeout(400); p.click('[data-a="taf"]'); p.wait_for_timeout(2500); p.click("#tfN"); p.wait_for_timeout(700); p.click("#tfX"); p.wait_for_timeout(500)
    p.evaluate("window.L=[];for(const t of ['pointerdown','pointerup','pointercancel','dragstart','click','hashchange'])addEventListener(t,e=>L.push(t+' '+(e.target.className&&e.target.className.baseVal||e.target.className||e.target.nodeName)+' '+Mus.page+' '+Math.round(e.clientX||0)),true)")
    p.click('[data-a="taf"]'); p.wait_for_function("document.querySelector('#tfB .tx:not(.skl)')", timeout=15000); p.click("#tfN"); p.wait_for_timeout(700); p.click("#tfX"); p.wait_for_timeout(500)
    print("start", p.evaluate("[Mus.page,document.elementFromPoint(120,400).outerHTML.slice(0,160),document.querySelector('#msF').className,document.querySelector('#msS').style.transform]"))
    def drag(x0, x1, n=5): p.mouse.move(x0, 400); p.mouse.down(); [p.mouse.move(x0 + (x1 - x0) * i / n, 400) or p.wait_for_timeout(14) for i in range(1, n + 1)]; p.mouse.up()
    for _ in range(6): drag(120, 330); p.wait_for_timeout(130); print(p.evaluate("[Mus.page,document.elementFromPoint(120,400).className]"), p.evaluate("L.splice(0)"))
    p.wait_for_timeout(2500); print("after six", p.evaluate("Mus.page"))
    for x0, x1 in [(120, 330), (330, 120)]:
        drag(x0, x1); T = []
        for _ in range(8): T.append(p.evaluate("[Mus.page,document.querySelector('.leaf2[aria-hidden=\"false\"]').style.transform]")); p.wait_for_timeout(180)
        print(json.dumps(T)); print(p.evaluate("L.splice(0)"))
    b.close()
