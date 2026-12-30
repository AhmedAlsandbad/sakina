"""Juz and hizb starts of the Madina mushaf, each from its first ayah (Dec 30).

The page table (scripts/data/mushaf-pages.json, Tanzil quran-data.js, CC BY 3.0) gives every page the juz and hizb of
its first ayah, so "the first page whose juz is k" lands one page late whenever a juz starts mid-page (juz 26 starts at
al-Ahqaf 46:1 on page 502, but page 503 is the first page whose first ayah is in juz 26). Here each start ayah is found
from Tanzil's own marks: the rub el hizb sign ۞ that Tanzil's Uthmani text (scripts/data/quran-text-uthmani.json) puts
before every quarter that does not begin a surah, or else the surah start; then the page that holds that ayah.
The result is checked against quiz.js JUZ_START (the 30 juz start ayahs) by scripts/logic_qa/divisions_test.py.
"""
import json
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"


@lru_cache(maxsize=1)
def _load():
    S = json.loads((DATA / "quran-text-uthmani.json").read_text(encoding="utf-8"))["surahs"]
    P = json.loads((DATA / "mushaf-pages.json").read_text(encoding="utf-8"))["pages"]
    order = [(s["number"], i + 1) for s in S for i in range(len(s["ayahs"]))]
    idx = {a: i for i, a in enumerate(order)}
    marked = {(s["number"], i + 1) for s in S for i, t in enumerate(s["ayahs"]) if "۞" in t["text"]}
    return S, P, order, idx, marked


def page_of(s, a):
    _, P, _, idx, _ = _load(); i = idx[(s, a)]
    for p in P:
        if idx[tuple(p["first"])] <= i <= idx[tuple(p["last"])]:
            return p["p"]
    raise ValueError((s, a))


@lru_cache(maxsize=2)
def starts(field):
    """{k: ((surah, ayah), page)} for field "juz" (1..30) or "hizb" (1..60)."""
    _, P, order, idx, marked = _load(); n = 30 if field == "juz" else 60; out = {}
    for k in range(1, n + 1):
        first = next(p for p in P if p[field] == k)
        prev = P[first["p"] - 2] if first["p"] > 1 else None
        lo = idx[tuple(prev["first"])] + 1 if prev else 0
        rng = order[lo: idx[tuple(first["first"])] + 1]
        m = [a for a in rng if a in marked]; s1 = [a for a in rng if a[1] == 1]
        st = (1, 1) if k == 1 else m[0] if len(m) == 1 else s1[0] if not m and len(s1) == 1 else None
        if st is None:
            raise ValueError(f"{field} {k}: start not settled ({m}, {s1})")
        out[k] = (st, page_of(*st))
    return out


def juz_pages():
    return [starts("juz")[k][1] for k in range(1, 31)]


def hizb_pages():
    return [starts("hizb")[k][1] for k in range(1, 61)]


def _of(field, s, a):
    _, _, _, idx, _ = _load(); i = idx[(s, a)]; best = 1
    for k, (st, _) in starts(field).items():
        if idx[st] <= i:
            best = k
    return best


def juz_of(s, a):
    return _of("juz", s, a)


def hizb_of(s, a):
    return _of("hizb", s, a)


def page_shows(p):
    """(juz, hizb) a page shows in its header: the one that starts on it, else the one it is in (= its last ayah's)."""
    _, P, _, _, _ = _load(); last = P[p - 1]["last"]
    return juz_of(*last), hizb_of(*last)


if __name__ == "__main__":
    print("juz", juz_pages()); print("hizb", hizb_pages())
