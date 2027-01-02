"""Bilingual search landing pages using the same data as the primary tools."""
import json
from copy import deepcopy
from html import escape
import ramadan_render as rm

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

        def add(path, title, desc, body, parent, label):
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
            link(lookup[parent], root + path + '/', title)
            return page

        hub = lookup['ramadan']
        if not english:
            desc = 'إمساكية رمضان 2027 في دبي وأبوظبي والقاهرة والرياض بالتوقيت المحلي لكل مدينة، مع مواعيد الفجر والإفطار والعشاء وأذكار رمضان وخطة ختم القرآن.'
            for obj in (hub, hub['og'], hub['twitter'], hub['schema']['@graph'][0]):
                obj['description'] = desc
            hub['main_html'] = hub['main_html'].replace('دبي والقاهرة والرياض', 'دبي وأبوظبي والقاهرة والرياض')
            for node in hub['schema']['@graph']:
                if node.get('@type') == 'FAQPage':
                    for q in node['mainEntity']:
                        a = q['acceptedAnswer']
                        a['text'] = a['text'].replace('دبي والقاهرة والرياض', 'دبي وأبوظبي والقاهرة والرياض')

        for slug in rm.CITIES:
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
        body = ''
        for slug, ref, en_ref, ar_ref, title, ar_title, desc, meaning in entries:
            url = 'https://sunnah.com/' + ref
            citation = f'<a href="{url}">{en_ref if english else ar_ref}</a>'
            source = texts[slug]
            arabic = ''.join('<p lang="ar" dir="rtl">'+escape(t['text_ar'])+'</p>' for t in source['texts'])
            if english:
                detail = add('adhkar/'+slug, title, desc, f'<section class="box">{arabic}<h2>Meaning and context</h2><p>{meaning}</p>{citation}</section>', 'adhkar', 'Adhkar')
                link(detail, '/en/hadith/', 'Hadith on daily remembrance')
            body += (f'<section class="box"><h2><a href="/{prefix}adhkar/{slug}/">{title if english else ar_title}</a></h2>'
                     f'<p>{desc if english else escape(source["name_ar"])}</p>{citation}</section>')
        title = 'Hadith on Daily Remembrance and Dua' if english else 'أحاديث صحيحة في الذكر والدعاء'
        desc = ('Explore two reports from Sahih al-Bukhari and Sahih Muslim with Arabic text, English summaries and links to the original sources.'
                if english else 'حديثان من صحيح البخاري وصحيح مسلم في الذكر والدعاء، مع رابط النص العربي ورقم كل حديث ومصدره.')
        add('hadith', title, desc, body, 'adhkar', 'Adhkar' if english else 'الأذكار')
        link(lookup['sources'], '/'+prefix+'hadith/', title)
