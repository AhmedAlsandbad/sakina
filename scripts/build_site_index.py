#!/usr/bin/env python3
"""Small index of Sakina's own pages for the one search box (Dec 25, his audit:
internal search only found surahs, reciters and ayahs). Titles come from each
page's <h1>; a few hand keywords cover common words people type."""
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent

def h1(path):
    s = path.read_text(encoding="utf-8")
    m = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
    return re.sub(r"<[^>]+>", "", m.group(1)).strip() if m else ""

KEYWORDS = {
    "dua-surrender-overthinking": "تفويض تفكير هم حمل",
    "dua-for-pain": "الم وجع مرض شفاء",
    "clothes": "لبس ثوب ملابس جديد",
    "toilet": "خلاء حمام دخول خروج",
    "wind-thunder": "ريح رعد مطر برق",
    "new-moon": "هلال شهر جديد",
    "sneezing": "عطاس عطس يرحمك",
    "calamity": "مصيبه ابتلاء انا لله",
    "visiting-graves": "قبور مقابر زياره ميت",
    "rooster-donkey": "ديك حمار صياح نهيق",
}
out = []
for d in sorted((ROOT / "adhkar").iterdir()):
    f = d / "index.html"
    if d.is_dir() and f.exists() and 'name="robots" content="noindex' not in f.read_text(encoding="utf-8"):
        t = re.sub(r"\s*(مكتوبة كاملة|مكتوبة|كاملة)\s*$", "", h1(f)).split(":")[0].strip()
        if t: out.append({"t": t, "u": "/adhkar/%s/" % d.name, "k": "ذكر", "w": KEYWORDS.get(d.name, "")})
for d in sorted((ROOT / "prayer-times").iterdir()):
    f = d / "index.html"
    if d.is_dir() and f.exists():
        t = h1(f).replace("اليوم ", "").strip()
        if t: out.append({"t": t, "u": "/prayer-times/%s/" % d.name, "k": "مواقيت", "w": "صلاه اذان"})
# CX audit Dec 31 (09): the reciters that have their own page, so home search still finds them when the
# full reciters list (fetched from the audio source) cannot load. Shown only in that case, under «القرّاء».
for d in sorted((ROOT / "reciters").iterdir()):
    f = d / "index.html"
    if d.is_dir() and f.exists():
        m = re.search(r"<title>([^<|]+)", f.read_text(encoding="utf-8"))
        t = m.group(1).strip() if m else ""
        if t: out.append({"t": t, "u": "/reciters/%s/" % d.name, "k": "قارئ", "w": ""})
FIXED = [
    ("آيات السكينة مكتوبة بالتشكيل", "/ayat-al-sakina/", "قرآن", "السكينه سكينه سكينة تفسير العفاسي صوت"),
    ("جدول ختم القرآن", "/khatma/", "قرآن", "ختمه ختمة رمضان صفحات"),
    ("حصن المسلم", "/hisn-al-muslim/", "ذكر", "اذكار حصن المسلم"),
    ("أدعية من القرآن والسنة", "/duas/", "ذكر", "ادعيه دعاء"),
    ("أحاديث صحيحة في الذكر والدعاء", "/hadith/", "حديث", "البخاري مسلم احاديث"),
    *((f"إمساكية رمضان 2027 في {city}", f"/ramadan/{slug}/", "رمضان", "امساكية افطار سحور 1448")
      for slug, city in (("dubai", "دبي"), ("abu-dhabi", "أبوظبي"), ("cairo", "القاهرة"), ("riyadh", "الرياض"))),
    ("الأذكار اليومية", "/adhkar/", "ذكر", "اذكار ادعيه دعاء adhkar azkar athkar"),
    ("الرقية الشرعية", "/ruqyah/", "رقية", "رقيه شرعيه عين حسد سحر ruqyah roqya ruqya"),
    ("آية الكرسي", "/surahs/al-baqarah/#ayah-255", "آية", "الكرسي"),
    ("خواتيم سورة البقرة", "/surahs/al-baqarah/#ayah-285", "آية", "اواخر البقره امن الرسول"),
    ("مواقيت الصلاة", "/prayer-times/", "مواقيت", "صلاه اذان"),
    ("اتجاه القبلة", "/#prayer", "أداة", "قبله بوصله"),
    ("السبحة الإلكترونية", "/tasbih/", "أداة", "تسبيح عداد مسبحه"),
    ("الورد الأسبوعي", "/weekly-wird/", "أداة", "ختمه ورد خطه"),
    ("رمضان والإمساكية", "/ramadan/", "رمضان", "امساكيه سحور افطار صيام"),
    ("إذاعات القرآن الكريم", "/radio/", "إذاعة", "اذاعه راديو بث مباشر quran koran radio"),
    ("القرآن قبل النوم", "/quran-before-sleep/", "قرآن", "نوم الملك"),
    ("اختبار الحفظ", "/memorization-quiz/", "أداة", "حفظ تسميع اختبار"),
    ("تقدمي في القرآن", "/progress/", "أداة", "تقدم انجاز"),
    ("المصحف المدني", "/mushaf/", "مصحف", "مصحف صفحات المدينه"),
    ("ليه سكينة؟", "/why-sakina/", "سكينة", "عن الموقع sakina sakinah sakinaquran"),
]
for t, u, k, w in FIXED:
    out.append({"t": t, "u": u, "k": k, "w": w})
(ROOT / "site-index.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), "entries")
