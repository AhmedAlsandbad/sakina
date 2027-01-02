"""Bilingual search landing pages using the same data as the primary tools."""
import json
from copy import deepcopy
from html import escape
import ramadan_render as rm
import reader_pages
import sakina_content

SITE = "https://sakinaquran.net"


def link(page, href, name):
    anchor = f'<a class="chip" href="{href}">{escape(name)}</a>'
    assert '</article>' in page['main_html'], page['path']
    body, tail = page['main_html'].rsplit('</article>', 1)
    page['main_html'] = body + anchor + '</article>' + tail


def apply(ar_pages, en_pages):
    cities = rm.city_meta()
    month = json.loads((rm.DATA / 'ramadan-1448.json').read_text())
    texts = {c['slug']: c for c in json.loads((rm.DATA / 'adhkar-hisn.json').read_text())['categories']}
    for english, pages in enumerate((ar_pages, en_pages)):
        prefix = 'en/' if english else ''
        lang = 'en' if english else 'ar'
        brand = 'Sakina Quran' if english else 'سكينة قرآن'
        lookup = {p['path'].removeprefix(prefix): p for p in pages}

        def add(path, title, desc, body, parent, label, attach=True):
            url = SITE + '/' + prefix + path + '/'
            root = '/' + prefix
            page = deepcopy(lookup['about'])
            full = title + ' | ' + brand
            page.update(path=prefix + path, title=full, description=desc, canonical=url,
                        head_extra=[], styles_extra=[], body_attrs='', preconnect=[],
                        sitemap=dict(order=2000 + len(pages), lastmod='2027-01-02', priority='0.7'))
            if english:
                page['alt'] = path
            for key in ('og', 'twitter'):
                page[key].update(title=full, description=desc, image=SITE + '/og-image.jpg')
            page['og'].update(url=url, type='website')
            crumbs = [(root, brand), (root + parent + '/', label), (root + path + '/', title)]
            page['schema'] = {'@context': 'https://schema.org', '@graph': [
                dict({'@type': 'WebPage'}, name=title, description=desc, url=url, inLanguage=lang,
                     isPartOf={'@type': 'WebSite', '@id': SITE + '/#website', 'url': SITE + '/'}),
                {'@type': 'BreadcrumbList', 'itemListElement': [
                    {'@type': 'ListItem', 'position': i, 'name': n, 'item': SITE + href}
                    for i, (href, n) in enumerate(crumbs, 1)]}]}
            page['main_html'] = (
                f'<main class="wrap seo" id="main"><nav class="crumbs"><a href="{root}">{brand}</a> / '
                f'<a href="{root}{parent}/">{label}</a></nav><article class="seo-content">'
                f'<div class="seo-head"><h1>{escape(title)}</h1><p>{escape(desc)}</p></div>'
                f'{body}</article></main>')
            pages.append(page)
            lookup[path] = page
            if attach:
                link(lookup[parent], root + path + '/', title)
            return page

        hub = lookup['ramadan']
        if not english:
            desc = 'إمساكية رمضان 2027 في 36 مدينة بالتوقيت المحلي لكل مدينة، مع مواعيد الإمساك والفجر والإفطار والعشاء وأذكار رمضان وخطة ختم القرآن.'
            for obj in (hub, hub['og'], hub['twitter'], hub['schema']['@graph'][0]):
                obj['description'] = desc
            hub['main_html'] = hub['main_html'].replace('دبي والقاهرة والرياض', 'دبي وأبوظبي والقاهرة والرياض')
            for node in hub['schema']['@graph']:
                if node.get('@type') == 'FAQPage':
                    for q in node['mainEntity']:
                        a = q['acceptedAnswer']
                        a['text'] = a['text'].replace('دبي والقاهرة والرياض', 'دبي وأبوظبي والقاهرة والرياض')

        for slug in sorted(month):
            meta = cities[slug]
            name = meta['city_en' if english else 'name_ar']
            days = month[slug]
            assert len(days) in (29, 30) and [d[0] for d in days] == list(range(1, len(days)+1))
            zone = meta['timezone']
            method = meta['aladhan_method']['id']
            if english:
                title = f'{name} Ramadan 2027 Timetable (1448 AH)'
                desc = f'Check daily imsak, Fajr, iftar and Isha times in {name} for Ramadan 2027. All times are local to {name}.'
                note = f'Calculated via AlAdhan (method {method}, {zone}). Imsak is a reminder ten minutes before Fajr. Confirm dates and times with local authorities after moon sighting.'
                prayer = f"Today’s prayer times in {name}"
                label = 'Ramadan'
            else:
                title = f'إمساكية رمضان 2027 في {name} (١٤٤٨ هـ)'
                desc = f'اعرف موعد الإمساك وأذان الفجر وإفطار المغرب والعشاء يومًا بيوم في رمضان 2027 بتوقيت {name} المحلي.'
                note = f'المصدر AlAdhan (طريقة الحساب {method}، {zone}). الإمساك تنبيه قبل الفجر بعشر دقائق. التواريخ تقديرية لحين ثبوت الهلال، ومرجع المواقيت الجهة المحلية المختصة.'
                prayer = f'مواقيت الصلاة اليوم في {name}'
                label = 'رمضان'
            table = rm.imk_block(slug, name, days, bool(english), False)
            table = table.replace('<h3>', '<h2>').replace('</h3>', '</h2>')
            body = f'<section class="box rm-imsak" style="overflow-x:auto"><p>{note}</p>{table}</section>'
            page = add('ramadan/'+slug, title, desc, body, 'ramadan', label)
            link(page, '/'+prefix+'prayer-times/'+slug+'/', prayer)
            link(lookup['prayer-times/'+slug], '/'+prefix+'ramadan/'+slug+'/', title)

        # Original summaries of meaning, with the Arabic from the site's registry.
        entries = [
            ('rooster-donkey', 'bukhari:3303', 'Sahih al-Bukhari 3303', 'صحيح البخاري ٣٣٠٣',
             'When a rooster crows or a donkey brays', 'سماع صياح الديك ونهيق الحمار',
             'When you hear a rooster, ask Allah for His bounty. When you hear a donkey bray, seek refuge in Allah from Satan.',
             'The hadith mentions an angel in the first case and a devil in the second. It specifies no fixed wording or count.'),
            ('dua-for-pain', 'muslim:2202', 'Sahih Muslim 2202', 'صحيح مسلم ٢٢٠٢',
             'Dua for pain in the body', 'الدعاء عند الشعور بالألم',
             'A supplication reported in Sahih Muslim. Place your hand where you feel pain and say the two phrases in order.',
             'Say “In the name of Allah” three times. Then seek refuge in Allah and His power from the harm of what you feel and fear seven times.')]
        body = sakina_content.hadith_body(english)
        for slug, ref, en_ref, ar_ref, title, ar_title, desc, meaning in entries:
            url = 'https://sunnah.com/' + ref
            citation = f'<a href="{url}">{en_ref if english else ar_ref}</a>'
            source = texts[slug]
            arabic = ''.join('<p lang="ar" dir="rtl">'+escape(t['text_ar'])+'</p>' for t in source['texts'])
            if english:
                detail = add('adhkar/'+slug, title, desc, f'<section class="box">{arabic}<h2>Meaning and context</h2><p>{meaning}</p>{citation}</section>', 'adhkar', 'Adhkar')
                link(detail, '/en/hadith/', 'Hadith on daily remembrance')
            ar_meaning = ('عن أبي هريرة أن النبي ﷺ أرشد إلى سؤال الله من فضله عند سماع صياح الديكة لأنها رأت ملكًا، والاستعاذة بالله من الشيطان عند سماع نهيق الحمار لأنه رأى شيطانًا. ولم يحدد الحديث عددًا للتكرار.'
                          if ref.startswith('bukhari') else 'شكا عثمان بن أبي العاص إلى النبي ﷺ ألمًا يجده في جسده، فأرشده إلى وضع يده على موضع الألم، ثم التسمية ثلاث مرات والاستعاذة سبع مرات. وفي الرواية بيان ما يقال وعدد مرات قوله.')
            body += (f'<section class="box"><h2><a href="/{prefix}adhkar/{slug}/">{title if english else ar_title}</a></h2>'
                     f'{arabic}<p>{meaning if english else ar_meaning}</p>{citation}</section>')
        title = 'Hadith on Daily Remembrance and Dua' if english else 'أحاديث صحيحة في الذكر والدعاء'
        desc = ('Explore twelve hadiths on Quran study, remembrance and supplication from Sahih al-Bukhari and Sahih Muslim with explanations and sources.'
                if english else 'اثنا عشر حديثًا من صحيح البخاري وصحيح مسلم عن السكينة عند تلاوة القرآن وفضل الذكر والتسبيح والدعاء عند الألم، مع شرح كل حديث ورقمه ومصدره.')
        extra = ('<section class="box"><h2>How these reports were chosen</h2><p>Each report here is from Sahih al-Bukhari or Sahih Muslim, shown with its number and a link to the original source on Sunnah.com. Two entries include Arabic text from the site\'s Hisn al-Muslim registry; the English is a summary of the meaning, not a word-for-word translation. No wording, count or virtue is added beyond what the report itself states.</p><p>Continue with <a href="/en/adhkar/morning/">morning adhkar</a>, <a href="/en/adhkar/evening/">evening adhkar</a> and <a href="/en/ayat-al-sakina/">the verses of sakinah</a>.</p></section>'
                 if english else
                 '<section class="box"><h2>منهج اختيار الأحاديث هنا</h2><p>كل حديث في هذه الصفحة من صحيح البخاري أو صحيح مسلم، مذكور برقمه مع رابط مصدره الأصلي على موقع Sunnah.com، وأوردنا النص العربي في مدخلين من سجل حصن المسلم في الموقع. لا نضيف لفظًا ولا عددًا ولا فضلًا لم يرد في الحديث نفسه، فما ورد فيه من ذكر أو دعاء يُقال كما ورد.</p><p>أكمل وردك مع <a href="/adhkar/morning/">أذكار الصباح مكتوبة</a> و<a href="/adhkar/evening/">أذكار المساء</a> و<a href="/ayat-al-sakina/">آيات السكينة مكتوبة مع التفسير والصوت</a> و<a href="/ramadan/">إمساكية رمضان ومواقيت الإفطار</a>.</p></section>')
        add('hadith', title, desc, body + extra, 'adhkar', 'Adhkar' if english else 'الأذكار')
        link(lookup['sources'], '/'+prefix+'hadith/', title)

        sakina_content.enrich(lookup['ayat-al-sakina'], english)
        target = '/' + prefix + 'ayat-al-sakina/'
        label = 'Ayat al-Sakina with audio and tafsir' if english else 'آيات السكينة مكتوبة مع التفسير والصوت'
        for slug in ('adhkar', 'ramadan', 'hadith'):
            page = lookup[slug]
            if f'href="{target}"' not in page['main_html']:
                link(page, target, label)
            else:
                page['main_html'] = page['main_html'].replace('>آيات السكينة الست في القرآن الكريم</a>', '>'+label+'</a>')

        def tr(ar, en):
            return en if english else ar

        def related(source, target, ar, en):
            assert target in lookup
            link(lookup[source], '/'+prefix+target+'/', tr(ar, en))

        def metadata(key, title, desc):
            p = lookup[key]
            for obj in (p, p['og'], p['twitter']):
                obj.update(title=title, description=desc)
            for node in p['schema']['@graph']:
                if 'WebPage' in node.get('@type', ''):
                    node['description'] = desc

        # The app merges MP3Quran rewaya_id=1 with local CUSTOM_RECITERS.
        # These are the remaining player IDs after matching the dedicated profiles.
        directory = lookup['reciters']
        readers = json.loads((rm.DATA / 'player-recitation-names.json').read_text())
        assert len({r['id'] for r in readers}) == len(readers)
        if english:
            readers.sort(key=lambda r: r['en'].casefold())
            directory['head_extra'] = list(next(p['head_extra'] for p in ar_pages if p['path']=='reciters'))
            directory['main_html'] = directory['main_html'].replace('<div class="grid">',
                '<div class="directory-search" hidden><label for="directoryQuery">Search by Arabic or English name</label>'
                '<input type="search" id="directoryQuery" aria-controls="directoryCards" autocomplete="off"></div>'
                '<p id="directoryStatus" role="status" hidden></p><div class="grid" id="directoryCards">', 1)
            import re
            names = {r['slug']: r['name'] for r in json.loads((rm.DATA/'registries.json').read_text())['reciters']}
            directory['main_html'] = re.sub(r'<a class="card" href="/en/reciters/([^/]+)/">',
                lambda m: f'<a class="card directory-card" href="/en/reciters/{m[1]}/" data-name="{escape(names[m[1]])}">', directory['main_html'])
        grid_start = directory['main_html'].index('id="directoryCards"')
        end = directory['main_html'].index('</div>', grid_start)
        cards = []
        for r in readers:
            name = escape(r[lang])
            other = escape(r[tr('en','ar')])
            cards.append(f'<a class="card directory-card" href="/{prefix}reciters/{r["slug"]}/">'
                         f'<b>{name}</b><small dir="auto">{other}</small></a>')
        directory['main_html'] = directory['main_html'][:end] + ''.join(cards) + directory['main_html'][end:]
        metadata('reciters', tr('قراء القرآن الكريم | ابحث بالاسم واستمع للتلاوات | سكينة', 'Quran Reciters by Name | Listen Online | Sakina Quran'),
                 tr('ابحث عن القارئ بالعربية أو الإنجليزية واستمع إلى تلاوات حفص عن عاصم بلا إعلانات. اختر من تلاوات المنشاوي والعفاسي والمعيقلي وغيرهم.',
                    'Search Quran reciters by Arabic or English name. Listen to Hafs recitations by Al-Minshawi, Mishary Alafasy, Maher Al-Muaiqly and others without ads.'))

        def selections(groups):
            result = ''
            for heading, keys in groups:
                result += f'<section class="box"><h2>{heading}</h2><div class="grid">'
                for key in keys.split():
                    item = lookup['adhkar/'+key]
                    title = escape(item['title'].split('|')[0].strip())
                    result += f'<a class="card" href="/{prefix}adhkar/{key}/"><b>{title}</b></a>'
                result += '</div></section>'
            return result

        adh = tr('الأذكار','Adhkar')
        add('hisn-al-muslim', tr('حصن المسلم | أذكار مختارة حسب الموقف','Hisn al-Muslim | Selected Daily Adhkar'),
            tr('مختارات من حصن المسلم لسعيد بن علي بن وهف القحطاني، مرتبة حسب وقت الذكر ومناسبته. افتح كل باب لقراءة النص والعدد والمصدر.',
               'Selected chapters from Fortress of the Muslim by Sa’id ibn Ali al-Qahtani. Choose an occasion to see the Arabic text, repetitions and sources.'),
            selections([(tr('من الاستيقاظ إلى الخروج','Starting the day'),'waking-up clothes wudu home'),
                        (tr('الأذان والصلاة','At prayer time'),'adhan mosque opening-dua dua-in-ruku dua-in-sujud after-prayer-more'),
                        (tr('خلال اليوم','During the day'),'food travel rain entering-market visiting-sick'),
                        (tr('المزيد من أذكار اليوم والليلة','Additional morning, evening and sleep adhkar'),'morning-more evening-more sleep-more')]),
            'adhkar', adh)
        add('duas', tr('أدعية من القرآن والسنة حسب المناسبة','Duas from the Quran and Sunnah'),
            tr('اختر الدعاء المناسب واقرأه مع مصدره. تضم القائمة أدعية قرآنية للوالدين والرزق وأدعية مأثورة للاستخارة والسفر والإفطار والكرب.',
               'Find a dua by occasion, with references. Browse Quranic prayers for parents and provision or find supplications for travel, iftar and times of distress.'),
            selections([(tr('أدعية قرآنية','From the Quran'),'dua-for-parents dua-for-rizq'),
                        (tr('عند الحيرة والشدة','Decisions and hardship'),'istikhara distress anxiety-sorrow debt dua-when-difficult'),
                        (tr('في الصلاة والصيام','Prayer and fasting'),'dua-after-tashahhud dua-in-sujud qunut-witr dua-breaking-fast'),
                        (tr('في السفر والمناسبات','Travel and family occasions'),'travel dua-for-marriage dua-for-newborn-children')]), 'adhkar', adh)
        plans = ''
        for days in (30, 20, 15, 10):
            title = tr(f'ختم القرآن في {days} يومًا',f'Complete the Quran in {days} days')
            plans += f'<details class="box"{" open" if days==30 else ""}><summary>{title}</summary><ol>'
            for day in range(days):
                lo, hi = day*604//days+1, (day+1)*604//days
                plans += f'<li><a href="/{prefix}mushaf/?page={lo}">{tr("الصفحات","Pages")} <bdi>{lo}–{hi}</bdi></a></li>'
            plans += '</ol></details>'
        add('khatma', tr('جدول ختم القرآن في 10 أو 15 أو 20 أو 30 يومًا','Quran Khatma Planner | 10, 15, 20 or 30 Days'),
            tr('اختر مدة الختمة لعرض صفحات كل يوم حسب مصحف المدينة ذي 604 صفحات. اضغط على صفحات اليوم لبدء القراءة. في خطة الشهر اقرأ نحو أربع صفحات بعد كل صلاة.',
               'Choose a reading schedule for the 604-page Madinah Mushaf. Select a day to open its first page. Split the daily portion across prayers.'),
            plans, 'quran', tr('القرآن الكريم','Quran'))
        for src in ('weekly-wird','ramadan','memorization-quiz'):
            related(src,'khatma','جدول ختم القرآن بالصفحات','Daily khatma page schedule')
        for dst, a, e in [('ramadan','إمساكية رمضان ومتابعة أجزاء الختمة','Ramadan timetable and juz tracker'),
                          ('weekly-wird','تنظيم الورد الأسبوعي','Weekly Quran reading plan'),
                          ('memorization-quiz','اختبر حفظك وأكمل الآية','Test your memorization')]:
            related('khatma',dst,a,e)
        related('khatma','mushaf','افتح مصحف المدينة','Open the Madinah Mushaf')
        related('duas','hisn-al-muslim','أبواب حصن المسلم','Fortress of the Muslim')
        related('hisn-al-muslim','duas','أدعية حسب المناسبة','Duas by occasion')
        related('hadith','hisn-al-muslim','مختارات من حصن المسلم','Selected Hisn al-Muslim chapters')
        related('ruqyah','duas','دعاء الهم والكرب وأدعية أخرى','Duas for worry and distress')
        related('ramadan','adhkar/dua-breaking-fast','دعاء الإفطار','Dua for breaking the fast')
        related('radio','radio/ruqyah','إذاعة الرقية الشرعية','Live ruqyah radio')
        related('ruqyah','radio/ruqyah','استمع إلى إذاعة الرقية','Listen to live ruqyah radio')
        related('prayer-times','ramadan','إمساكية رمضان ومواعيد الإفطار','Ramadan and iftar timetables')
        related('reciters','memorization-quiz','اختبار الحفظ بعد التلاوة','Test your memory after listening')
        related('adhkar','ramadan','أذكار رمضان وخطة الختمة','Ramadan adhkar and reading plan')
        if not english:
            metadata('reciters/maher-al-muaiqly/al-mulk','سورة الملك بصوت ماهر المعيقلي كاملة بدون إعلانات | سكينة',
                     'استمع إلى سورة الملك كاملة بصوت ماهر المعيقلي برواية حفص عن عاصم. شغّل التلاوة مباشرة بلا إعلانات وافتح نص السورة لمتابعة الآيات الثلاثين.')
            metadata('adhkar/morning','أذكار الصباح مكتوبة وبصوت العفاسي مع عدّاد | سكينة قرآن',
                     'اقرأ أذكار الصباح بالتشكيل مع عدّاد لكل ذكر أو استمع إلى التسجيل بصوت مشاري راشد العفاسي مجانًا وبدون إعلانات.')


        # Qibla / Hijri / Ramadan-season landing pages (Jimmy SEO list 2027-01-02)
        import math
        def bearing(lat, lon):
            la1, lo1, la2, lo2 = map(math.radians, [lat, lon, 21.4225, 39.8262])
            x = math.sin(lo2-lo1)*math.cos(la2)
            y = math.cos(la1)*math.sin(la2)-math.sin(la1)*math.cos(la2)*math.cos(lo2-lo1)
            return round((math.degrees(math.atan2(x, y))+360) % 360)
        rows = ''.join(f'<tr><td><a href="/{prefix}prayer-times/{c["slug"]}/">{escape(c["city_en" if english else "name_ar"])}</a></td><td>{bearing(c["latitude"], c["longitude"])}°</td></tr>' for c in sorted(cities.values(), key=lambda c: c['city_en']))
        add('qibla', tr('اتجاه القبلة بالدرجات في 36 مدينة','Qibla Direction by City | Bearing in Degrees'),
            tr('اعرف اتجاه القبلة بالدرجات من الشمال في مدينتك، مع مواقيت الصلاة اليومية لكل مدينة.','Find the qibla bearing in degrees from north for your city, with daily prayer times for each city.'),
            f'<section class="box"><h2>{tr("القبلة بالدرجات","Qibla bearing")}</h2><p>{tr("الدرجة مقاسة باتجاه عقارب الساعة من الشمال الجغرافي نحو الكعبة في مكة المكرمة. استخدم بوصلة هاتفك بعيدًا عن المعادن، وتحقق من مسجد منطقتك عند الشك.","Degrees are measured clockwise from true north toward the Kaaba in Makkah. Use your phone compass away from metal and check with your local mosque if unsure.")}</p><table><thead><tr><th>{tr("المدينة","City")}</th><th>{tr("اتجاه القبلة","Qibla")}</th></tr></thead><tbody>{rows}</tbody></table></section>',
            'prayer-times', tr('مواقيت الصلاة','Prayer times'))
        months_ar = 'المحرم، صفر، ربيع الأول، ربيع الآخر، جمادى الأولى، جمادى الآخرة، رجب، شعبان، رمضان، شوال، ذو القعدة، ذو الحجة'
        months_en = 'Muharram, Safar, Rabi al-Awwal, Rabi al-Thani, Jumada al-Ula, Jumada al-Akhirah, Rajab, Shaaban, Ramadan, Shawwal, Dhu al-Qadah, Dhu al-Hijjah'
        add('hijri', tr('التاريخ الهجري اليوم وتحويل التاريخ','Hijri Date Today and Calendar'),
            tr('اعرف التاريخ الهجري اليوم بتقويم أم القرى من صفحة مواقيت مدينتك، وتعرّف على شهور السنة الهجرية ومواعيد رمضان.','See today’s Hijri date by the Umm al-Qura calendar on your city prayer page, plus the Hijri months and Ramadan dates.'),
            f'<section class="box"><h2>{tr("شهور السنة الهجرية","Hijri months")}</h2><p>{months_en if english else months_ar}</p><p>{tr("التاريخ الهجري المعروض في صفحات المواقيت محسوب بتقويم أم القرى، وقد يختلف يومًا عن الرؤية المحلية للهلال. رمضان 1448 متوقع الاثنين 8 فبراير 2027 بحسب أم القرى، والبداية المؤكدة بثبوت الهلال.","Hijri dates on the prayer pages use the Umm al-Qura calendar and may differ by a day from local moon sighting. Ramadan 1448 is expected Monday 8 February 2027 by Umm al-Qura, subject to sighting.")}</p></section>',
            'prayer-times', tr('مواقيت الصلاة','Prayer times'))
        add('laylat-al-qadr', tr('ليلة القدر: متى تكون ودعاؤها','Laylat al-Qadr: When It Is and Its Dua'),
            tr('ليلة القدر خير من ألف شهر، تُتحرى في الليالي الوتر من العشر الأواخر من رمضان. اقرأ سورة القدر والدعاء المأثور ومواعيد الإفطار.','Laylat al-Qadr is better than a thousand months and is sought in the odd nights of Ramadan’s last ten. Read Surah Al-Qadr and the reported dua.'),
            f'<section class="box"><h2>{tr("متى ليلة القدر؟","When is Laylat al-Qadr?")}</h2><p>{tr("قال الله تعالى في سورة القدر إنها خير من ألف شهر، وأرشد النبي ﷺ إلى تحريها في الليالي الوتر من العشر الأواخر من رمضان (صحيح البخاري 2017). لذلك لا يُجزم بليلة بعينها، ويُحيي المسلم العشر كلها بالصلاة والقرآن والدعاء.","Surah Al-Qadr calls it better than a thousand months, and the Prophet directed seeking it in the odd nights of the last ten of Ramadan (Sahih al-Bukhari 2017), so no single night is certain.")}</p><p>{tr("من الدعاء المأثور فيها: اللهم إنك عفو تحب العفو فاعف عني (الترمذي 3513).","A reported dua for it: O Allah, You are Pardoning and love pardon, so pardon me (Al-Tirmidhi 3513).")}</p></section>',
            'ramadan', tr('رمضان','Ramadan'))
        add('last-ten-nights', tr('العشر الأواخر من رمضان: خطة عبادة','Last Ten Nights of Ramadan: Worship Plan'),
            tr('خطة عملية للعشر الأواخر: صلاة الليل وقراءة القرآن والدعاء وصدقة الفطر، مع إمساكية مدينتك ومواعيد الإفطار والسحور.','A practical plan for the last ten nights: night prayer, Quran, dua and zakat al-fitr, with your city timetable.'),
            f'<section class="box"><h2>{tr("خطة كل ليلة","A nightly plan")}</h2><p>{tr("قسّم الليل بين صلاة وتلاوة ودعاء، واختم وردك من المصحف، وتحقق من زكاة الفطر قبل صلاة العيد. الليالي الوتر آكد في التحري، لكن إحياء العشر كلها هو الأكمل.","Split the night between prayer, recitation and dua, finish your Quran portion, and arrange zakat al-fitr before Eid prayer. Odd nights are emphasised, but reviving all ten is most complete.")}</p></section>',
            'ramadan', tr('رمضان','Ramadan'))
        add('zakat-al-fitr', tr('زكاة الفطر: مقدارها ووقت إخراجها','Zakat al-Fitr: Amount and Timing'),
            tr('زكاة الفطر صاع من طعام عن كل مسلم، تُخرج قبل صلاة عيد الفطر. تعرّف على مقدارها بالكيلو تقريبًا ووقتها ومن تجب عليه.','Zakat al-fitr is one sa of food per Muslim, given before Eid prayer. Learn its approximate weight, timing and who must give it.'),
            f'<section class="box"><h2>{tr("المقدار والوقت","Amount and timing")}</h2><p>{tr("فرض النبي ﷺ زكاة الفطر صاعًا من تمر أو شعير عن كل مسلم، وأمر أن تؤدى قبل خروج الناس إلى صلاة العيد (صحيح البخاري 1503). الصاع يقارب 2.5 إلى 3 كيلوجرامات من غالب قوت البلد بحسب تقدير الجهات المحلية، والقيمة النقدية مسألة خلافية فارجع لجهة الإفتاء في بلدك.","The Prophet prescribed one sa of dates or barley per Muslim, to be given before people go out to Eid prayer (Sahih al-Bukhari 1503). A sa is roughly 2.5–3 kg of the local staple food; cash payment is disputed, so follow your local authority.")}</p></section>',
            'ramadan', tr('رمضان','Ramadan'))
        for dst in ('laylat-al-qadr','last-ten-nights','zakat-al-fitr'):
            related('ramadan', dst, lookup[dst]['title'].split('|')[0].strip(), lookup[dst]['title'].split('|')[0].strip())
        related('prayer-times','qibla','اتجاه القبلة بالدرجات','Qibla direction in degrees')
        related('prayer-times','hijri','التاريخ الهجري اليوم','Hijri date today')
        for src in ('adhkar','about'):
            for dst in ('qibla','hijri','laylat-al-qadr','last-ten-nights','zakat-al-fitr'):
                related(src,dst,lookup[dst]['title'].split('|')[0].strip(),lookup[dst]['title'].split('|')[0].strip())
        if english:
            deep = {
             'ramadan': ('Ramadan in 36 cities','Every city page lists imsak, Fajr, iftar and Isha for each day of Ramadan 1448 in local time, calculated with the same method as that city’s prayer page. Imsak here is a reminder ten minutes before Fajr, not a separate prayer. Dates follow the Umm al-Qura calendar and the confirmed start depends on moon sighting, so check your local authority before fasting. Pair the timetable with the khatma planner to finish the Quran during the month, and use the last-ten-nights plan as Eid approaches.'),
             'adhkar': ('How to use these adhkar','Each chapter gives the Arabic text with diacritics, the repetition count and its source, so you can read with understanding rather than by habit alone. Morning and evening adhkar anchor the day; Hisn al-Muslim chapters cover occasions from waking to travel. Where a virtue is stated, it is quoted from its narration with the reference; nothing is added beyond the source.'),
             'ruqyah': ('About ruqyah on Sakina','Ruqyah here means reciting Quran and authentic supplications seeking Allah’s protection and healing, without amulets or claims beyond the texts. Listen to the ruqyah radio or read the verses yourself; reciting with presence of heart is the practice reported from the Prophet. This page makes no medical promise and does not replace treatment.'),
             'prayer-times': ('Prayer times and methods','Times are calculated per city with the method used locally, such as the Egyptian General Authority in Egypt or Umm al-Qura in Saudi Arabia, and shown in local time with the Hijri date. Each city page includes sunrise, the qibla bearing and a monthly table. Confirm with your mosque where local practice differs.'),
             'reciters': ('Choosing a reciter','All recitations here follow Hafs from Asim. Search by Arabic or English name, open a reciter to see every available surah, or start from a surah page to compare voices. Featured recordings have their own pages with the audio and links to the surah text and translation.'),
            }
            for key,(h,txt) in deep.items():
                if key in lookup:
                    pg=lookup[key]; body,tail=pg['main_html'].rsplit('</article>',1)
                    pg['main_html']=body+f'<section class="box"><h2>{h}</h2><p>{txt}</p></section></article>'+tail

        reader_pages.build(readers, lookup, add, link, english)
