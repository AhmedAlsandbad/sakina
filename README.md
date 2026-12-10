# سكينة قرآن

**سكينة قرآن** موقع عربي مجاني للاستماع إلى القرآن الكريم وإذاعات القرآن المباشرة، وتصفح السور والقراء، والرقية الشرعية، والأذكار، ومواقيت الصلاة.

الموقع الرسمي: **https://sakinaquran.net/**

## الأقسام الرئيسية

- القرآن الكريم: https://sakinaquran.net/quran/
- قراء القرآن: https://sakinaquran.net/reciters/
- سور القرآن: https://sakinaquran.net/surahs/
- إذاعات القرآن الكريم: https://sakinaquran.net/radio/
- الرقية الشرعية: https://sakinaquran.net/ruqyah/
- الأذكار: https://sakinaquran.net/adhkar/
- مواقيت الصلاة: https://sakinaquran.net/prayer-times/

المشروع Static/PWA خفيف ومصمم للعمل بسرعة على الهاتف، مع عدم تحميل ملفات الصوت إلا عند بدء التشغيل.

## Asset versions (cache busting)

After editing any JS or CSS file (or an icon), run:

```sh
python3 scripts/version_assets.py
```

It rewrites every `?v=` reference to the file's content hash, updates `sw-core.js` (SHELL and the `sakina-…` cache name) and `sw.js`, and keeps icon versions stable unless the image itself changed (`scripts/asset_pins.json`). CI runs `python3 scripts/version_assets.py --check` and fails if anything is stale.
