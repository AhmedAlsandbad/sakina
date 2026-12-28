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
def js(s): return fix(s, True).replace("serviceWorker", "xserviceWorker").replace("https://jwkqgjhvblgocgqisdsi.supabase.co", "https://preview.invalid")
SHIM = """<script>(function(){var P=null;try{if(parent!==window)P=parent}catch(e){}
try{localStorage.setItem("sakina:themeMode",'"manual"')}catch(e){}
var q=new URLSearchParams(location.search),t=q.get("t"),th=q.get("theme");try{th=th||localStorage.getItem("sakinapv:now-theme");t=t||sessionStorage.getItem("sakinapv:over")}catch(e){}
if(th){try{localStorage.setItem("sakina:theme",th)}catch(e){}document.documentElement.dataset.theme=th}
if(t){var D=Date,n=new D(),off=(+t-(n.getHours()*60+n.getMinutes()))*6e4;var F=function(){return arguments.length?new (Function.prototype.bind.apply(D,[null].concat([].slice.call(arguments))))():new D(D.now()+off)};F.prototype=D.prototype;F.now=function(){return D.now()+off};F.UTC=D.UTC;F.parse=D.parse;window.Date=F}
if(P)document.documentElement.classList.add("in-preview")})()</script>"""
def build():
    if OUT.exists(): shutil.rmtree(OUT)
    A.mkdir(parents=True)
    for name, src in PAGES.items():
        s = (ROOT / src).read_text(); s = re.sub(r'<script[^>]*src="/analytics\.js[^>]*></script>', "", s); s = re.sub(r'<link rel="(canonical|alternate|manifest|apple-touch-startup-image)"[^>]*>', "", s); s = re.sub(r'<script type="(application/ld\+json|speculationrules)">.*?</script>', "", s, flags=re.S)
        s = re.sub(r'(src|href)="((?:data|app)\.js[^"]*)"', r'\1="/\2"', s)
        out = []; pos = 0
        for m in re.finditer(r"(<script(?![^>]*\bsrc=)[^>]*>)(.*?)(</script>)", s, re.S): out += [fix(s[pos:m.start()]), m[1], js(m[2]), m[3]]; pos = m.end()
        out.append(fix(s[pos:])); s = "".join(out)
        s = s.replace("<head>", '<head><meta name="robots" content="noindex,nofollow">' + SHIM, 1)
        s = s.replace("</head>", '<link rel="stylesheet" href="world.css"></head>', 1).replace("</body>", f'<script src="world.js" data-page="{name}" defer></script></body>', 1)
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
    (OUT / "world.css").write_text((R / "src/world.css").read_text())
    print(len(done), "files", sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file()) // 1024, "KB")
if __name__ == "__main__": build()
