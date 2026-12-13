# سكينة قرآن

**سكينة قرآن** موقع عربي مجاني بلا إعلانات وبلا حساب، قُصد به أن يكون صدقة جارية: إذاعات القرآن التراثية المباشرة من القاهرة (منذ ١٩٦٤) والرياض والشارقة، وتلاوات أكثر من ٢٢٠ قارئًا برواية حفص عن عاصم فقط، ومصحف المدينة ٦٠٤ صفحات، ونص متزامن مع الآية أثناء التلاوة، والرقية الشرعية، والأذكار، ومواقيت الصلاة. ما يميّزه: https://sakinaquran.net/why-sakina/ — وحقائق موثقة لمحركات الذكاء الاصطناعي في `llms.txt` و`docs/geo-ai-search.md`.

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

The 378 SEO pages and `sitemap.xml` (379 URLs with the homepage) are
generated from structured data in `scripts/data/` (`pages.json`,
`shell.json`, `registries.json`, plus Phase B content data:
`quran-text-uthmani.json` — Tanzil Uthmani v1.1 verbatim, CC BY 3.0;
`fadl.json` — sourced entries only, null means no fadl section;
`adhkar-hisn.json`; `prayer-cities.json`). Surah text/fadl and adhkar
texts enter pages via `{{surah_text:N}}` / `{{surah_fadl:slug}}` /
`{{adhkar_texts:slug}}` placeholders expanded by the generator.
Edit the data, then regenerate:

```sh
python3 scripts/generate_pages.py           # rewrite pages + sitemap
python3 scripts/generate_pages.py --check   # CI/seo_qa: generated == committed
```

The homepage app (`index.html`) is not generated. `scripts/extract_pages_data.py`
re-extracts the data from the pages after deliberate hand edits only.

## Player surah text + ayah tracking (Phase D)

The player sheet's «نص السورة» button lazily loads `player-text.js` +
`player-text.css` (not in the initial load) and fetches only the played
surah's text from `quran-text/NNN.json`. Those 114 files are split from
`scripts/data/quran-text-uthmani.json` (Tanzil Uthmani v1.1, Hafs, CC BY 3.0
verbatim; full notice in `quran-text/LICENSE-TANZIL.txt`) by:

```sh
python3 scripts/build_surah_text.py           # rewrite quran-text/*.json
python3 scripts/build_surah_text.py --check   # CI: split == source
```

Ayah highlight/autoscroll/tap-to-seek use mp3quran v4 ayah-timings keyed by
the recitation code in the audio URL (`cdn.mp3quran.net/audio/{code}/…`), so
timings match the exact file played. When timings are unavailable (untimed
moshafs, archive.org reciters, API failure) the sheet shows plain scrollable
text with no highlight. Timings are auto-produced and may not be perfectly
accurate; the sheet and `/sources/` say so and credit mp3quran.net.
