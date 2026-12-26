"""Religious content registry (audit 205 / 227).

Builds data/religious-content-registry.json from what the site already publishes: every dhikr box on the
adhkar pages, the ruqyah passages, and the surah virtues in scripts/data/fadl.json. It copies the text,
count and source exactly as published. It never writes or changes religious text, grades or counts.

Fields that need a person (repetition-count source, grade and who graded it, reviewer, review date) are
left empty and the entry is marked "needs_review" unless the published source already names them.
A second file, /mnt/project-files/sakina-scholar-review.md (if that folder exists), lists what a
qualified scholar has to confirm.

    python3 scripts/build_religious_registry.py          # write
    python3 scripts/build_religious_registry.py --check  # CI: the registry matches the published pages
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "religious-content-registry.json"
REVIEW = Path("/mnt/project-files/sakina-scholar-review.md")
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
TAG = re.compile(r"<[^>]+>")
BOX = re.compile(r'<section class="box" id="([^"]+)">(.*?)</section>', re.S)


def text(s: str) -> str:
    return html.unescape(TAG.sub("", s)).strip()


def ref_number(src: str) -> str:
    m = re.search(r"[0-9٠-٩][0-9٠-٩/ ]*", src or "")
    return m.group(0).strip().translate(AR) if m else ""


def adhkar_entries() -> list:
    out = []
    for page in sorted((ROOT / "adhkar").glob("*/index.html")):
        group = page.parent.name
        h = page.read_text(encoding="utf-8")
        for bid, body in BOX.findall(h):
            title = re.search(r"<h2>(.*?)</h2>", body, re.S)
            count = re.search(r'<p class="count">(.*?)</p>', body, re.S)
            quran = re.search(r'<p class="quran">(.*?)</p>', body, re.S)
            src = re.search(r'<p class="muted">\s*المصدر:\s*(.*?)</p>', body, re.S)
            body_txt = quran or re.search(r'<p(?: class="(?:dhikr|t)")?>(.*?)</p>', re.sub(r'<p class="(count|muted)">.*?</p>', "", body, flags=re.S), re.S)
            source = text(src.group(1)) if src else ""
            out.append({
                "id": f"adhkar/{group}/{bid}",
                "type": "quran" if quran else "dhikr",
                "group": group,
                "title": text(title.group(1)) if title else "",
                "text": text(body_txt.group(1)) if body_txt else "",
                "repetitions": text(count.group(1)) if count else "",
                "source": source,
                "reference_number": ref_number(source),
                "repetition_source": "",
                "time": group if group in ("morning", "evening", "sleep", "after-prayer") else "",
                "authenticity": "",
                "graded_by": "",
                "reviewed_by": "",
                "review_date": "",
                "status": "needs_review",
                "page": f"/adhkar/{group}/#{bid}",
            })
    return out


def ruqyah_entries() -> list:
    js = (ROOT / "data.js").read_text(encoding="utf-8")
    node = ("const vm=require('vm');const c={window:{}};c.SAKINA={};c.window.SAKINA=c.SAKINA;vm.createContext(c);"
            "vm.runInContext(require('fs').readFileSync(process.argv[1],'utf8'),c);"
            "process.stdout.write(JSON.stringify(c.SAKINA.RUQYAH_TEXT||[]))")
    try:
        rows = json.loads(subprocess.run(["node", "-e", node, str(ROOT / "data.js")], capture_output=True, text=True, check=True).stdout)
    except Exception:
        rows = []
    out = []
    for i, r in enumerate(rows):
        out.append({
            "id": f"ruqyah/{i + 1}", "type": "quran" if r.get("q") else "dua", "group": "ruqyah",
            "title": r.get("h", ""), "text": r.get("q") or r.get("t") or "", "repetitions": r.get("c", "") or "",
            "source": r.get("s", ""), "reference_number": ref_number(r.get("s", "")), "repetition_source": "",
            "time": "", "authenticity": "", "graded_by": "", "reviewed_by": "", "review_date": "",
            "status": "needs_review", "page": "/ruqyah/",
        })
    return out


def fadl_entries() -> list:
    d = json.loads((ROOT / "scripts" / "data" / "fadl.json").read_text(encoding="utf-8"))
    out = []
    for v in d.get("entries", []):
        src = v.get("source") or {}
        source = " ".join(x for x in (src.get("collection"), src.get("number")) if x) if isinstance(src, dict) else str(src)
        out.append({
            "id": f"fadl/{v.get('slug')}", "type": "surah_virtue", "group": "fadl",
            "title": "سورة " + (v.get("name_ar") or v.get("slug") or ""), "text": v.get("hadith_text_ar") or "",
            "summary": v.get("fadl_ar") or "", "repetitions": "",
            "source": source, "reference_number": str(src.get("number") or "") if isinstance(src, dict) else "",
            "repetition_source": "", "time": "",
            "authenticity": (src.get("grading") or "") if isinstance(src, dict) else "", "graded_by": "",
            "reviewed_by": "", "review_date": "", "status": "needs_review" if v.get("fadl_ar") else "no_specific_virtue",
            "page": f"/surahs/{v.get('slug')}/",
        })
    return out


def build() -> dict:
    items = adhkar_entries() + ruqyah_entries() + fadl_entries()
    return {
        "_meta": {
            "purpose": "One record for every ayah, hadith, dhikr and surah virtue the site publishes (audit 205/227).",
            "rules": [
                "Texts, sources, counts and grades are copied from the published pages; this file never changes them.",
                "No ayah or hadith is generated by AI; new content is reviewed by a person before it is published.",
                "No surah virtue is published without a source; no count or time is added without evidence.",
                "status stays needs_review until a qualified reviewer fills reviewed_by and review_date.",
            ],
            "counts": {"total": len(items), "needs_review": sum(1 for x in items if x["status"] == "needs_review")},
        },
        "items": items,
    }


def review_md(reg: dict) -> str:
    items = reg["items"]
    no_ref = [x for x in items if x["type"] != "surah_virtue" and x["type"] != "quran" and not x["reference_number"]]
    multi = [x for x in items if x["repetitions"] and x["repetitions"] not in ("مرة واحدة", "")]
    lines = ["# Sakina: what a scholar needs to confirm", "",
             f"Registry: data/religious-content-registry.json ({len(items)} records). Nothing in it was changed or written by AI; it copies the published text.", "",
             "## 1. Every record", "- Confirm text, source, grade (and who graded it), then fill reviewed_by and review_date.", "",
             f"## 2. Hadith/dhikr with no reference number in the source line ({len(no_ref)})"]
    lines += [f"- {x['title'] or x['id']} — {x['source'] or 'no source'} ({x['page']})" for x in no_ref[:200]]
    lines += ["", f"## 3. Repetition counts above one, with no cited evidence for the count yet ({len(multi)})"]
    lines += [f"- {x['title'] or x['id']}: {x['repetitions']} — source of the text: {x['source'] or '—'} ({x['page']})" for x in multi[:200]]
    lines += ["", "## 4. Quran passages inside adhkar and ruqyah", "- Compared with the Uthmani text by scripts/check_quran_refs.py; any mismatch is listed there for a person to decide. No text was edited automatically."]
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    reg = build()
    data = json.dumps(reg, ensure_ascii=False, indent=1) + "\n"
    if "--check" in sys.argv:
        ok = OUT.exists() and OUT.read_text(encoding="utf-8") == data
        print("registry up to date" if ok else "registry out of date: run python3 scripts/build_religious_registry.py")
        sys.exit(0 if ok else 1)
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(data, encoding="utf-8")
    if REVIEW.parent.exists():
        REVIEW.write_text(review_md(reg), encoding="utf-8")
    print(reg["_meta"]["counts"])
