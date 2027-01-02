"""Compare editorial content, not changes to the generated layout or cache keys."""
import hashlib
import html
import json
import re

# Keep links and media in editorial sections. Ignore shared navigation and
# generated recommendations whose rotation does not change a recording or verse.
COMMON = re.compile(r'<(script|style|svg|nav|footer|header)\b[^>]*>.*?</\1>|<!--.*?-->|'
                    r'<section\b[^>]*class="[^"]*\b(?:daily-links|related-reciters)\b[^"]*"[^>]*>.*?</section>', re.I | re.S)
FIELDS = re.compile(r'\b(href|src|data-server|data-have|data-n|data-src|value|action)=(["\x27])(.*?)\2', re.S | re.I)
TAGS = re.compile(r'<[^>]*>')
SPACE = re.compile(r'\s+')
VERSION = re.compile(r'([?&])v=[0-9a-zA-Z._-]+(&?)')
LD = re.compile(r'<script\b[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', re.I | re.S)

def canonical_schema(obj):
    if isinstance(obj,list):
        return [canonical_schema(x) for x in obj]
    if isinstance(obj,dict):
        return {k:canonical_schema(v) for k,v in obj.items()
                if k not in ('dateModified','datePublished','uploadDate','copyrightYear','logo','image','thumbnailUrl')}
    return obj

def fingerprint(text):
    main = re.search(r'<main\b[^>]*>(.*?)</main>', text, re.I | re.S)
    if not main:
        main = re.search(r'<body\b[^>]*>(.*?)</body>', text, re.I | re.S)
    if not main:
        raise ValueError('Missing main and body in indexable document')
    body = COMMON.sub(' ',main[1])
    title = re.search(r'<title>(.*?)</title>',text,re.I|re.S)
    desc = re.search(r'<meta name="description" content="([^"]*)"',text,re.I)
    visible = SPACE.sub(' ',html.unescape(TAGS.sub(' ',body))).strip()
    refs = [(k.lower(),VERSION.sub(lambda m:m[1] if m[2] else '',html.unescape(v)))
            for k,_,v in FIELDS.findall(body) if v and not v.startswith(('#','data:'))]
    schema = [canonical_schema(json.loads(s)) for s in LD.findall(text)]
    values = [html.unescape(title[1]) if title else '',html.unescape(desc[1]) if desc else '',visible,refs,schema]
    return hashlib.sha256(json.dumps(values,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:24]
