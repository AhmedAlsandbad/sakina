"""Builds the stand-alone preview: one page, everything inline but the fonts, photos and sound."""
import re, urllib.parse, pathlib
R = pathlib.Path(__file__).resolve().parent; S = R / "src"; ROOT = R.parent
SHA = "5cdb080"
import subprocess; SHA = subprocess.run(["git", "rev-parse", "origin/main"], cwd=ROOT, capture_output=True, text=True).stdout.strip() or SHA
CDN = f"https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@{SHA}/"
home = (ROOT / "index.html").read_text(); nav = home[home.index('<nav class="tabs-bottom"'):]; nav = nav[:nav.index("</nav>")]
icon = {m[0]: m[1] for m in re.findall(r'data-nav="(\w+)">(<svg.*?</svg>)', nav, re.S)}
dock = "".join(f'<a href="{h}" data-v="{v}"{x}>{re.sub(chr(32)+"data-ph=.*? ", " ", icon[k])}<span>{t}</span></a>' for k, v, h, t, x in [
    ("radio", "radio", "#radio", "الإذاعات", ""), ("quran", "listen", "#listen", "اقرأ واستمع", ""), ("ruqyah", "ruqyah", "#ruqyah", "الرقية", ""), ("adhkar", "adhkar", "#adhkar", "الأذكار", ""), ("prayer", "prayer", "#prayer", "الصلاة", "")])
wm = (ROOT / "logo-wordmark.svg").read_text(); sym = re.search(r'<symbol id="wm".*?</symbol>', wm, re.S)[0]
u = lambda s: 'url("data:image/svg+xml,' + urllib.parse.quote(s, safe=" ='/:;,()") + '")'
N = "xmlns='http://www.w3.org/2000/svg'"
swash = f"<svg {N} viewBox='0 0 120 22' preserveAspectRatio='none'><path d='M118 5c-6 9-22 14-46 14C46 19 22 16 4 11c14 2 34 3 52 2 26-1 46-4 62-8z'/><path d='M10 12c-5-1-9 1-9 4s4 4 6 2c-3 0-4-2-2-3 2-1 4 0 5-3z'/><circle cx='60' cy='4' r='2.2'/></svg>"
star = lambda st, fl: f"<svg {N} viewBox='0 0 40 40'><path d='M20 3l5 5h7v7l5 5-5 5v7h-7l-5 5-5-5H8v-7l-5-5 5-5V8h7z' fill='{fl}' stroke='{st}' stroke-width='1.4'/></svg>"
chev = lambda c: f"<svg {N} viewBox='0 0 24 24'><path d='m6 9 6 6 6-6' fill='none' stroke='{c}' stroke-width='2.2' stroke-linecap='round'/></svg>"
bead = f"<svg {N} viewBox='0 0 14 20'><defs><radialGradient id='b' cx='.35' cy='.3' r='.75'><stop offset='0' stop-color='#fff0c8'/><stop offset='.45' stop-color='#dba94f'/><stop offset='1' stop-color='#7a4f16'/></radialGradient></defs><circle cx='7' cy='10' r='5.6' fill='url(#b)'/></svg>"
faces = [("Aref Ruqaa", 700, "aref-ruqaa-700-arabic-subset", ""), ("El Messiri", 600, "elmessiri-600-arabic", ""), ("Readex Pro", 400, "readex-pro-400-arabic", "U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F"), ("Readex Pro", 400, "readex-pro-400-latin", "U+0000-00FF,U+2000-206F"), ("Amiri", 400, "amiri-400-arabic", ""), ("Amiri", 700, "amiri-700-arabic", ""), ("Amiri Quran", 400, "amiri-quran-400-arabic", "")]
ff = "".join(f'@font-face{{font-family:"{n}";font-weight:{w};font-display:swap;src:url({CDN}fonts/{f}.woff2) format("woff2"){";unicode-range:" + r if r else ""}}}' for n, w, f, r in faces)
vars_ = f':root{{--swash:{u(swash)};--star:{u(star("#dfb463", "none"))};--star-f:{u(star("#dfb463", "#dfb463"))};--chev:{u(chev("#dfb463"))};--bead:{u(bead)}}}:root[data-theme="light"]{{--star:{u(star("#a9762a", "none"))};--star-f:{u(star("#8a5f12", "#8a5f12"))};--chev:{u(chev("#8a5f12"))}}}'
defs = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="lampG"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".75"/><stop offset=".4" stop-color="#ffd27a" stop-opacity=".25"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><radialGradient id="rayG" gradientUnits="objectBoundingBox" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient><radialGradient id="lampW" cx=".5" cy=".2" r=".8"><stop offset="0" stop-color="#4c5a3e"/><stop offset=".45" stop-color="#24443a"/><stop offset="1" stop-color="#132a23"/></radialGradient></defs>' + sym + "</svg>"
views = "".join(f'<main class="view" id="v-{v}" hidden></main>' for v in ["listen", "adhkar", "reader", "dua", "ruqyah", "mushaf", "tasbih", "compare", "radio", "prayer", "reciters", "ramadan", "khatma", "quiz"]) + '<div class="lives" id="lives" hidden></div>'
body = f'''{defs}<header class="hd" id="hd"><a class="logo" href="#radio" aria-label="سكينة"><svg viewBox="0 0 1600 1280" aria-hidden="true"><use href="#wm"/></svg></a><a class="hb now" href="#compare">قبل وبعد</a><button class="hb" id="nowB" aria-label="ضوء المشهد والمظهر"></button></header>
{views}
<i class="fadeb" aria-hidden="true"></i><div class="mini" id="mini" data-off><span class="ph" id="mnP"></span><span class="tx"><b id="mnT"></b><small id="mnS"></small></span><button id="mnX" aria-label="أغلق المشغّل"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button class="pp" id="mnG"></button><span class="bar"><i id="mnBar"></i></span></div>
<nav class="dock" aria-label="الأقسام">{dock}</nav>
<div class="scrim" id="scrim"></div><div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="shT"><div class="grab"><i></i></div><div class="sh"><b id="shT"></b><button class="x" id="shX" aria-label="إغلاق"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="sb" id="shB"></div></div>
<div class="toast" id="toast" role="status"></div><label class="sr" aria-hidden="true"><input type="checkbox" switch tabindex="-1" id="hapI"><span id="hap"></span></label>'''
js = "\n".join((S / f).read_text() for f in ["data.js", "kit.js", "scenes.js", "ui.js", "listen.js", "mushaf.js", "adhkar.js", "dua.js", "tasbih.js", "live.js", "ruqyah.js"])
js = js.replace("window.D=", f'const CDN="{CDN}";window.D=', 1)
html = f'''<!doctype html><html lang="ar" dir="rtl" data-theme="light"><head><meta charset="utf-8"><title>معاينة أقسام سكينة</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0c1730"><link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin><link rel="preload" as="font" type="font/woff2" crossorigin href="{CDN}fonts/aref-ruqaa-700-arabic-subset.woff2"><style>{ff}{vars_}{(S / "app.css").read_text()}</style></head><body>{body}<script>{js.replace("</script", "<\\/script")}</script></body></html>'''
(R / "index.html").write_text(html); print(len(html) // 1024, "KB", CDN)
