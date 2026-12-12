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

The home page (`index.html`) inlines its above-the-fold CSS and loads `app.bundle.css` (styles, polish, app-feel, player-ui and ui-refresh in that order) after the first paint. After editing any of those five CSS files, or the station list in `data.js`, run these first (the `--critical` step needs `pip install playwright` and Chrome):

```sh
python3 scripts/build_css.py --critical
python3 scripts/prerender_stations.py
python3 scripts/version_assets.py
```

It rewrites every `?v=` reference to the file's content hash, updates `sw-core.js` (SHELL and the `sakina-…` cache name) and `sw.js`, and keeps icon versions stable unless the image itself changed (`scripts/asset_pins.json`). CI runs `python3 scripts/version_assets.py --check` and fails if anything is stale.

## SEO page generator

The 268 SEO pages and `sitemap.xml` are generated from structured data in
`scripts/data/` (`pages.json`, `shell.json`, `registries.json` — reciters,
surahs with empty `text`/`fadl`/`tafsir` slots, prayer cities, adhkar,
radio). Edit the data, then regenerate:

```sh
python3 scripts/generate_pages.py           # rewrite pages + sitemap
python3 scripts/generate_pages.py --check   # CI/seo_qa: generated == committed
```

The homepage app (`index.html`) is not generated. `scripts/extract_pages_data.py`
re-extracts the data from the pages after deliberate hand edits only.
