"""Stand-alone copies of the site's own pages for the preview, with the shared scenery added behind them.
Nothing in a page is rewritten but its addresses: files come from the CDN, page links go to the live site or to the
preview's own sections. The visitor counter, analytics and service worker are left out of a preview."""
import re, json, pathlib, shutil, subprocess
R = pathlib.Path(__file__).resolve().parent; ROOT = R.parent; OUT = R / "site"; A = OUT / "a"
SHA = subprocess.run(["git", "rev-parse", "origin/main"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
CDN = f"https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@{SHA}"; LIVE = "https://sakinaquran.net"
PAGES = {"home": "index.html", "reciters": "reciters/index.html", "ramadan": "ramadan/index.html", "khatma": "weekly-wird/index.html", "quiz": "memorization-quiz/index.html"}
DATA = ("quran-text", "quran-text-en", "data", "fonts", "assets", "og", "splash", "reciters/photos")
used = set()
def one(path):
    """where a root address goes"""
    p, tail = re.match(r"([^?#]*)(.*)", path, re.S).groups(); f = ROOT / p.strip("/")
    if p.endswith((".js", ".css")) and f.is_file(): used.add(p.strip("/")); return "a/" + p.strip("/").replace("/", "_")
    if f.is_file() or any(p.strip("/") == d or p.startswith("/" + d + "/") for d in DATA): return CDN + p + (tail if tail.startswith("#") else "")
    if re.match(r"/[a-z0-9-]+(/|$)", p) and (ROOT / p.strip("/").split("/")[0]).exists() or p == "/": return LIVE + p + tail
    return None
def fix(s, js=False):
    def r(m):
        q, path = m[1], m[2]; n = one(path); return q + n if n else m[0]
    s = re.sub(r"""(["'`(]|=)(/(?!/)[A-Za-z0-9_][^"'`)<>\s]*)""", r, s) if not js else re.sub(r"""(["'`])(/(?!/)[A-Za-z0-9_][^"'`<>\s$]*)(?=["'`$])""", r, s)
    return s
def js(s): return re.sub(r"(?<![\w.])(window\.)?location\.pathname", "(window.__path||location.pathname)", fix(s, True)).replace("serviceWorker", "xserviceWorker").replace("https://jwkqgjhvblgocgqisdsi.supabase.co", "https://preview.invalid")
SHIM = r"""<script>window.__path="@PATH@";(function(){var P=null;try{if(parent!==window)P=parent}catch(e){}
try{localStorage.setItem("sakina:themeMode",'"manual"')}catch(e){}
var q=new URLSearchParams(location.search),t=q.get("t"),th=q.get("theme");try{th=th||localStorage.getItem("sakinapv:now-theme");t=t||sessionStorage.getItem("sakinapv:over")}catch(e){}
if(th){try{localStorage.setItem("sakina:theme",th)}catch(e){}document.documentElement.dataset.theme=th}
if(t){var D=Date,n=new D(),off=(+t-(n.getHours()*60+n.getMinutes()))*6e4;var F=function(){return arguments.length?new (Function.prototype.bind.apply(D,[null].concat([].slice.call(arguments))))():new D(D.now()+off)};F.prototype=D.prototype;F.now=function(){return D.now()+off};F.UTC=D.UTC;F.parse=D.parse;window.Date=F}
if(!P||!P.sakinaPreview)return;document.documentElement.classList.add("in-preview");try{localStorage.setItem("sakina:tipsSeen","1")}catch(e){}
var A=P.sakinaPreview,go={quran:"listen",mushaf:"mushaf",ruqyah:"ruqyah",adhkar:"adhkar",tasbih:"tasbih",reciters:"reciters",ramadan:"ramadan","weekly-wird":"khatma","memorization-quiz":"quiz",prayer:"prayer","prayer-times":"prayer",radio:"radio",duas:"dua","":"radio"};
addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#themeBtn")){e.preventDefault();e.stopImmediatePropagation();A.time();return}
var a=e.target.closest&&e.target.closest("a[href]");if(!a||a.hasAttribute("download"))return;var h=a.getAttribute("href"),u;try{u=new URL(h,"https://sakinaquran.net/")}catch(x){return}
if(h[0]==="#"){var k=h.slice(1);if(go[k]&&k&&k!=="radio"&&k!=="prayer"){e.preventDefault();e.stopImmediatePropagation();A.nav(go[k])}else if(k==="prayer"){e.preventDefault();e.stopImmediatePropagation();A.nav("prayer")}return}
if(!/^https?:/.test(u.protocol))return;if(u.host==="sakinaquran.net"){var p=u.pathname.replace(/^\/|\/$/g,""),q=u.searchParams.get("page");if(!p&&u.hash)p=u.hash.slice(1);if(go[p]!==undefined){e.preventDefault();e.stopImmediatePropagation();A.nav(go[p]+(p==="mushaf"&&q?"/"+q:""));return}}
a.target="_blank";a.rel="noopener"},true);
addEventListener("hashchange",function(){var k=location.hash.slice(1);if(go[k]&&k&&k!=="radio"&&k!=="prayer")A.nav(go[k])});
var M=HTMLMediaElement.prototype,pl=M.play;M.play=function(){var el=this;if(!el.__pv){el.__pv=1;["play","pause","playing"].forEach(function(v){el.addEventListener(v,function(){if(!el.muted)A.sound(window,el,v!=="pause",info)})})}return pl.apply(el,arguments)};
function info(){var m=navigator.mediaSession&&navigator.mediaSession.metadata,t=document.querySelector("#onAir .oa-title");return{t:m&&m.title||t&&t.textContent||"إذاعة القرآن الكريم",s:m&&m.artist||"بث مباشر"}}})()</script>"""
# home opens on its own sky, so the scenery further down waits for the page and its fonts to settle
LATE = '<script>addEventListener("load",()=>{const f=document.fonts?document.fonts.ready:Promise.resolve();Promise.race([f,new Promise(r=>setTimeout(r,2500))]).then(()=>{const s=document.createElement("script");s.src="world.js";s.dataset.page="home";document.body.append(s)})})</script></body>'
KEEP = re.compile(r"^(\.world|\.h[123]\b|\.k-|\.is-(dark|night|up)|\.lit\b|\.ms-|\.pl-|\.en[12p-]|\.end\b|\.lm-|\.tr-|\.mh-(ab|gl|pat|o)\b|\.cl-|\.sh-|\.lts?\b)")
def shared_css():
    """the drawings' own colours and motion, taken from the preview's sheet and kept inside .wscene"""
    s = re.sub(r"/\*.*?\*/", "", (R / "src/app.css").read_text(), flags=re.S); out = []
    pal = [m for m in re.findall(r"--wall:[^}]*?--rim:[^;]*;", s)][:2]; out.append(".wscene{--gold-hi:#f3d79b;" + pal[0] + '}:root[data-theme="light"] .wscene{--gold-hi:#c79a47;' + pal[1] + "}")
    kf = set(); i = 0; depth0 = []
    for m in re.finditer(r"([^{}@]+)\{([^{}]*)\}", s):
        sel = [x.strip() for x in m[1].split(",")]
        if not all(KEEP.match(x) for x in sel): continue
        body = m[2]; body = re.sub(r"(animation:)([a-z]+)", lambda a: (kf.add(a[2]), a[1] + "w-" + a[2])[1], body) if "animation:none" not in body else body
        out.append(",".join(x.replace(".world", ".wscene") if x.startswith(".world") else (".wscene" + x if x.startswith(".is-") else ".wscene " + x) for x in sel) + "{" + body + "}")
    kf |= {"glow", "swing"}
    for k in sorted(kf):
        a = s.index("@keyframes " + k + "{"); d = 0
        for j in range(a, len(s)):
            d += (s[j] == "{") - (s[j] == "}")
            if s[j] == "}" and d == 0: break
        out.append(s[a:j + 1].replace("@keyframes ", "@keyframes w-"))
    return "\n".join(out) + "\n"
def build():
    if OUT.exists(): shutil.rmtree(OUT)
    A.mkdir(parents=True)
    for name, src in PAGES.items():
        s = (ROOT / src).read_text(); s = re.sub(r'<script[^>]*src="/analytics\.js[^>]*></script>', "", s); s = re.sub(r'<link rel="(canonical|alternate|manifest|apple-touch-startup-image)"[^>]*>', "", s); s = re.sub(r'<script type="(application/ld\+json|speculationrules)">.*?</script>', "", s, flags=re.S)
        s = re.sub(r'(src|href)="((?:data|app)\.js[^"]*)"', r'\1="/\2"', s)
        out = []; pos = 0
        for m in re.finditer(r"(<script(?![^>]*\bsrc=)[^>]*>)(.*?)(</script>)", s, re.S): out += [fix(s[pos:m.start()]), m[1], js(m[2]), m[3]]; pos = m.end()
        out.append(fix(s[pos:])); s = "".join(out)
        s = re.sub(r"<html([^>]*?)>", lambda m: "<html" + (re.sub(r'class="', 'class="wp-' + name + " ", m[1]) if 'class="' in m[1] else m[1] + ' class="wp-' + name + '"') + ">", s, count=1)
        s = s.replace("<head>", '<head><meta name="robots" content="noindex,nofollow">' + SHIM.replace("@PATH@", "/" + src.replace("index.html", "")), 1)
        s = s.replace("</head>", '<link rel="stylesheet" href="world.css"></head>', 1).replace("</body>", (f'<script src="world.js" data-page="{name}" defer></script></body>' if name != "home" else LATE), 1)
        (OUT / f"{name}.html").write_text(s)
    done = set()
    while used - done:
        for f in sorted(used - done):
            done.add(f); t = (ROOT / f).read_text()
            if f.endswith(".js"): t = js(t)
            else: t = re.sub(r"""url\((["']?)(/(?!/)[^"')]+)""", lambda m: "url(" + m[1] + (CDN + m[2].split("?")[0]), t)
            (A / f.replace("/", "_")).write_text(t)
    pt = json.loads((ROOT / "scripts/data/prayer-times.json").read_text())["cities"]["dubai"]["days"]; d = next(x for x in pt if x["date"] == "2026-12-28")
    parts = "\n".join((R / "src" / f).read_text().replace('"use strict";', "") for f in ["kit.js", "scenes.js", "world.js"])
    (OUT / "world.js").write_text('(function(){"use strict";const D={times:' + json.dumps(d["timings"]) + "};\n" + parts + "\n})();")
    (OUT / "world.css").write_text(shared_css() + (R / "src/world.css").read_text())
    print(len(done), "files", sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file()) // 1024, "KB")
if __name__ == "__main__": build()
