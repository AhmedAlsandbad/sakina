"""Render the player catalogue into profiles and independently checked recordings."""
import json
from html import escape
from pathlib import Path
import re

DATA = Path(__file__).parent / 'data'
SITE = 'https://sakinaquran.net'

def read(name):
    return json.loads((DATA / name).read_text(encoding='utf-8'))

def build(readers, lookup, add, link, english):
    lang, other, root = ('en', 'ar', '/en/') if english else ('ar','en','/')
    def t(ar, en):
        return en if english else ar
    reg = read('registries.json')
    en = read('en.json')
    surahs = {s['number']: s for s in reg['surahs']}
    def surah(n):
        s = surahs[n]
        return en['surahs'][s['slug']]['name'] if english else s['name']
    def profile(slug):
        return root+'reciters/'+slug+'/'
    names = {r['slug']: (en['reciters'][r['slug']] if english else r['name']) for r in reg['reciters']}
    players = {r['slug']:r for r in readers}
    assert not names.keys() & players.keys()
    names.update({s:r[lang] for s,r in players.items()})
    directory = lookup['reciters']
    order = re.findall(r'class="card directory-card" href="'+root+r'reciters/([^/]+)/"',directory['main_html'])
    assert set(order)==set(names) and len(order)==len(names)
    graph = directory['schema']['@graph']
    graph[:] = [n for n in graph if n['@type']!='ItemList']
    graph.append({'@type':'ItemList', 'numberOfItems':len(order), 'itemListElement':[
        {'@type':'ListItem','position':i,'name':names[s],'url':SITE+profile(s)} for i,s in enumerate(order,1)]})
    for i,r in enumerate(readers):
        slug, name, alt, nums = r['slug'],r[lang],r[other],r['numbers']
        assert nums and sorted(set(nums))==nums and set(nums)<=surahs.keys()
        count = len(nums)
        note = t('تلاوات مختارة، وقد يكون التسجيل جزءًا من السورة.', 'Selections may cover part of a surah.') if r['id'] in [-106,-109,-110,-111,-113,-114,-115,-117] else ''
        title = t(f'تلاوات {name} برواية حفص',f'{name} | Quran Recitations')
        if english and len(title)>45:
            title = name+' | Quran'
        sample = [surah(n) for n in sorted(nums, key=lambda n: n not in (2,12,18,36,55,67))[:3]]
        examples = t('، ', ', ').join(sample)
        desc = t(f'استمع إلى القرآن الكريم بصوت {name} برواية حفص عن عاصم. من السور المتاحة {examples}. اختر السورة للاستماع مجانًا.',
                 f'Listen to {name} reciting the Quran in Hafs. Choose a recording such as {examples}. Listen free without ads.')
        heading = t(f'فهرس التلاوات ({count})',f'Recordings ({count})')
        artist = escape(alt)
        photo = f'reciters/photos/{slug}.webp'
        portrait = (f'<img src="/{photo}" width="96" height="120" alt="{escape(name)}" decoding="async" style="object-fit:cover;border-radius:12px">'
                    if (DATA.parent.parent / photo).is_file() else '')
        buttons = ''.join(f'<li><button type="submit" name="surah" value="{n}"><span class="rec-n">{n}</span>{escape(surah(n))}</button></li>' for n in nums)
        player = (portrait + f'<p lang="{other}" dir="auto">{artist}</p><section class="box"><h2>{heading}</h2>'
                  + (f'<p>{note}</p>' if note else '') +
                  f'<form method="get" action="/#quran"><input type="hidden" name="reciter" value="{r["id"]}">'
                  f'<input type="hidden" name="moshaf" value="{r["moshaf"]}"><ol class="rec-surahs">{buttons}</ol></form></section>')
        adjacent = [readers[(i+d)%len(readers)] for d in (-1,1)]
        nav = '<section class="box"><h2>'+t('من دليل القراء','Browse more reciters')+'</h2>'+''.join(
            f'<a class="chip" href="{profile(x["slug"])}">{escape(x[lang])}</a>' for x in adjacent)+'</section>'
        page = add('reciters/'+slug,title,desc,player+nav,'reciters',t('القراء','Reciters'),attach=False)
        entity = page['schema']['@graph'][0]
        entity.update({'@type':['ProfilePage','WebPage'],'@id':page['canonical']+'#webpage',
                       'mainEntity':{'@type':'Person','name':name,'alternateName':alt,'url':page['canonical']}})
    for record in read('featured-recordings.json'):
        slug,n,url = record['slug'],record['number'],record['audio']
        if slug in players:
            assert n in players[slug]['numbers']
        else:
            base = url.rsplit('/',1)[0]+'/'
            available = read('cdn-surahs.json')['bases'][base]
            assert available=='all' or n in available
        s = surahs[n]
        key = 'reciters/'+slug
        path = key+'/'+s['slug']
        assert path not in lookup and url.endswith(f'/{n:03}.mp3')
        name, sn = names[slug], surah(n)
        title = t(f'سورة {sn} بصوت {name}', f'Surah {sn} by {name}'.replace(chr(39), '’'))
        desc = t(f'استمع إلى سورة {sn} بصوت {name} برواية حفص عن عاصم بدون إعلانات. افتح نص السورة لمتابعة الآيات أو اختر تلاوة أخرى للقارئ.',
                 f'Listen to Surah {sn} recited by {name} in Hafs without ads. Follow the Arabic text and English translation.')
        hub = root+'surahs/'+s['slug']+'/'
        facts = t(f'سورة {sn} سورة {s["revelation"]}، عدد آياتها {s["verses"]} آية، وهي السورة رقم {n} في المصحف. هذه الصفحة مخصصة لتلاوة {name} برواية حفص عن عاصم، ويمكنك متابعة النص بالتشكيل أثناء الاستماع ثم الانتقال إلى صفحة السورة لقراءة التفسير أو مقارنة تلاوات أخرى.',
                  f'Surah {sn} is surah {n} of the Quran with {s["verses"]} verses. This page is dedicated to {name}’s Hafs recitation; follow the vocalised Arabic text while listening, then open the surah page for translation and other reciters.')
        body = (f'<section class="box"><h2>{escape(title)}</h2><p>{escape(facts)}</p><audio controls preload="none" src="{escape(url)}"></audio>'
                f'<p><a href="{hub}">'+t('قراءة سورة '+sn,'Read Surah '+sn)+'</a></p></section>'
                '<section class="box" data-related="surah"><h2>'+t('المزيد من التلاوات','More recitations')+'</h2>'
                f'<a href="{profile(slug)}">{escape(name)}</a></section>')
        page = add(path,title,desc,body,key,name)
        link(lookup['surahs/'+s['slug']],root+path+'/',title)
        graph = page['schema']['@graph']
        web_id, media_id = page['canonical']+'#webpage', page['canonical']+'#audio'
        graph[0].update({'@id':web_id,'audio':{'@id':media_id}})
        graph.append({'@type':'AudioObject','@id':media_id,'name':title,'inLanguage':'ar','encodingFormat':'audio/mpeg',
                      'creator':{'@type':'Person','name':name,'url':SITE+profile(slug)},'isPartOf':{'@id':web_id},'contentUrl':url})
