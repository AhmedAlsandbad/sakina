"""Guard (Jan 2 2027): every script the site runs must parse.

On Jan 2 the home page's inline stylesheet loader had unescaped quotes inside a JS string (#366). The whole inline
script failed to parse, so the full stylesheets never loaded and the live home page lost its design. Nothing failed:
the file checks only compared generated output, and the click test logs page errors without failing on them.

This runs `node --check` on every inline <script> in every HTML page (same bodies checked once) and on every .js file
the site serves. Any syntax error fails the check."""
import hashlib, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules", "scripts", ".github", "qa-out", "out"}
NON_JS = re.compile(r'type\s*=\s*["\']?(application/(ld\+)?json|speculationrules|importmap|text/template|text/html)', re.I)
TAG = re.compile(r"<script(?![^>]*\bsrc\s*=)([^>]*)>(.*?)</script>", re.S | re.I)

def files(ext):
    for p in ROOT.rglob("*" + ext):
        if not SKIP_DIRS.intersection(p.relative_to(ROOT).parts):
            yield p

def check(code, label, tmp):
    tmp.write_text(code, encoding="utf-8")
    r = subprocess.run(["node", "--check", str(tmp)], capture_output=True, text=True)
    if r.returncode:
        err = [l for l in r.stderr.splitlines() if "Error" in l][:1]
        return f"{label}: {err[0] if err else r.stderr.strip()[:200]}"

def main():
    bad, seen, pages = [], {}, 0
    with tempfile.TemporaryDirectory() as d:
        tmp = pathlib.Path(d) / "s.js"
        for p in files(".html"):
            pages += 1
            for m in TAG.finditer(p.read_text(encoding="utf-8", errors="replace")):
                if NON_JS.search(m.group(1)) or not m.group(2).strip():
                    continue
                h = hashlib.sha1(m.group(2).encode()).hexdigest()
                if h in seen:
                    continue
                seen[h] = p
                e = check(m.group(2), f"{p.relative_to(ROOT)} (inline script)", tmp)
                if e: bad.append(e)
        js = [p for p in files(".js") if not p.name.endswith(".min.js")]
        for p in js:
            e = check(p.read_text(encoding="utf-8", errors="replace"), str(p.relative_to(ROOT)), tmp)
            if e: bad.append(e)
    print(f"inline_js_qa: {pages} pages, {len(seen)} distinct inline scripts, {len(js)} js files")
    for b in bad: print("ERROR:", b)
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main())
