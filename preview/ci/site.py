"""The real site on a release branch: pictures at phone size, what must still work, and speed next to main.
   python site.py NEW_DIR MAIN_DIR OUT PART"""
import sys, json, threading, functools, gzip, io, pathlib, http.server, statistics as st
from playwright.sync_api import sync_playwright
NEW, OLD, O, PART = sys.argv[1:5]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        p = self.translate_path(self.path.split("?")[0]); p = p + "/index.html" if pathlib.Path(p).is_dir() else p; t = self.guess_type(p)
        if "gzip" in self.headers.get("Accept-Encoding", "") and pathlib.Path(p).is_file() and any(x in t for x in ("text", "javascript", "json", "svg")):
            d = gzip.compress(pathlib.Path(p).read_bytes(), 6); self.send_response(200); self.send_header("Content-Type", t); self.send_header("Content-Encoding", "gzip"); self.send_header("Content-Length", str(len(d))); self.end_headers(); return io.BytesIO(d)
        return super().send_head()
def serve(d):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=d)); threading.Thread(target=s.serve_forever, daemon=True).start(); return f"http://127.0.0.1:{s.server_port}"
A = serve(NEW); PV = pathlib.Path(__file__).parent
def init(theme, mins): return "try{localStorage.setItem('sakina:theme',JSON.stringify('%s'));localStorage.setItem('sakina:themeMode','\"manual\"');localStorage.setItem('sakina:tipsSeen','1');localStorage.setItem('sakina:cityTz','\"Asia/Dubai\"');localStorage.setItem('sakina:city','\"dubai\"')}catch(e){}" % theme + (";(()=>{const D=Date,n=new D(),off=(%d-((n.getUTCHours()+4)%%24*60+n.getUTCMinutes()))*6e4;function F(...a){return a.length?new D(...a):new D(D.now()+off)}F.prototype=D.prototype;F.now=()=>D.now()+off;F.UTC=D.UTC;F.parse=D.parse;window.Date=F})()" % mins if mins else "")
exec((PV / "site_parts.py").read_text())
with sync_playwright() as pw: globals()["part_" + PART.split(":")[0]](pw, *PART.split(":")[1:])
