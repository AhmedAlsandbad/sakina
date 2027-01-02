"""Editor-written summaries. The page templates retain the unmodified Tanzil verses."""
import json
import re
from pathlib import Path
from html import escape

VERSES = [
    (2,248,'The return of the Ark',
     'The return of the lost Ark was a visible sign of Talut’s kingship. The angels carried it back with relics of the families of Moses and Aaron, reassuring the people.'),
    (9,26,'At Hunayn',
     'The preceding verse describes how the Muslims felt overwhelmed at Hunayn despite their numbers. Here God steadies His Messenger and the believers after that moment of fear.'),
    (9,40,'In the cave during the Hijrah',
     'As the pursuers drew close to the cave, the Prophet reassured his companion that God was with them. The passage connects calm in danger with trust in God’s help.'),
    (48,4,'Steadfastness and faith',
     'The verse names both the place of tranquillity and its effect. God steadies the believers’ hearts in difficulty, and their faith grows as they respond to His command.'),
    (48,18,'The pledge under the tree',
     'At Hudaybiyyah the believers pledged allegiance to the Prophet under a tree. God knew their sincerity, sent them tranquillity and rewarded them with a victory close at hand.'),
    (48,26,'Restraint at Hudaybiyyah',
     'The verse contrasts heated pride with tranquillity. The believers resisted the urge to respond in anger and remained faithful to the word of piety.'),
]

def enrich(page, en):
    surahs = json.loads((Path(__file__).parent/'data/quran-text-uthmani.json').read_text())['surahs']
    title = ('Ayat al-Sakina | Six Verses with Audio and Tafsir' if en else
             'آيات السكينة مكتوبة بالتشكيل مع التفسير والصوت | سكينة قرآن')
    desc = ('Read the six verses of tranquillity in Arabic with Pickthall’s translation, listen to Mishary Alafasy and explore a brief explanation of each verse.' if en else
            'اقرأ آيات السكينة الست مكتوبة بالتشكيل من البقرة والتوبة والفتح، واستمع لكل آية بصوت محمود خليل الحصري مع شرح كل آية من التفسير الميسر.')
    for obj in (page,page['og'],page['twitter']):
        obj.update(title=title,description=desc)
    graph = page['schema']['@graph']
    web = next(n for n in graph if 'WebPage' in n['@type'])
    web.setdefault('@id',page['canonical']+'#webpage')
    web.update(description=desc,audio=[])
    body = page['main_html']
    if not en:
        web['name']='آيات السكينة الست مكتوبة بالتشكيل'
        body=body.replace('<h1>آيات السكينة في القرآن الكريم</h1>',f'<h1>{web["name"]}</h1>')
        body=re.sub(r'<p>آيات السكينة هي المواضع الستة.*?</p>', '<p>اقرأ الآيات الست بالرسم العثماني، أو استمع إلى كل آية على حدة بصوت محمود خليل الحصري. مع كل آية شرحها من التفسير الميسر.</p>',body,count=1)
        body=re.sub(r'<p>آيات السكينة ست آيات:.*?</p>', '<p>هي الآيات التي وردت فيها كلمة سكينة أو سكينته أو السكينة. وردت مرة في البقرة، ومرتين في التوبة، وثلاث مرات في الفتح. ومن معانيها طمأنينة القلب والثبات وقت الشدة.</p>',body,count=1)
    for s,a,enhead,eng in VERSES:
        verse = escape(surahs[s-1]['ayahs'][a-1]['text'])
        if body.count(verse)!=1:
            raise ValueError(f'Expected one original verse at {s}:{a}')
        reader = 'Alafasy' if en else 'Husary'
        src = f'https://everyayah.com/data/{reader}_128kbps/{s:03d}{a:03d}.mp3'
        ref = f'https://quran.ksu.edu.sa/tafseer/saadi/sura{s}-aya{a}.html'
        ident = f'verse-{s}-{a}'
        label = (f'Quran {s}:{a} recited by Mishary Alafasy' if en else
                 f'سورة {surahs[s-1]["name_ar"]} الآية {a} بصوت محمود خليل الحصري')
        credit = 'Summary of al-Sa‘di’s tafsir · Arabic source' if en else 'خلاصة من تفسير السعدي · اقرأ التفسير كاملًا'
        extra = (f'<p class="muted">{label}</p><audio controls preload="none" aria-label="{label}" src="{src}"></audio>'
                 f'<h3>{enhead}</h3><p>{eng}</p>'
                 f'<p class="muted"><a href="{ref}">{credit}</a></p>')
        start=body.rindex('<section class="box">',0,body.index(verse))
        body=body[:start]+body[start:].replace('<section class="box">',f'<section class="box" id="{ident}">',1)
        pos=body.index('<p><a href=',body.index(verse))
        assert pos<body.index('</section>',body.index(verse))
        if en:
            body=body[:pos]+extra+body[pos:]
        section = body[start:body.index('</section>',start)]
        if section.count('<audio ') != 1 or f'src="{src}"' not in section or section.count('<h3>') != 1:
            raise ValueError(f'Check tafsir and recording for {s}:{a}')
        mid = page['canonical']+'#audio-'+ident
        web['audio'].append({'@id':mid})
        graph.append({'@type':'AudioObject','@id':mid,'name':label,'contentUrl':src,
                      'encodingFormat':'audio/mpeg','inLanguage':'ar','isPartOf':{'@id':web['@id']},
                      'creator':{'@type':'Person','name':'Mishary Rashid Alafasy' if en else 'محمود خليل الحصري'}})
    page['main_html']=body

REPORTS=[
 ('muslim:2699a','صحيح مسلم ٢٦٩٩','Sahih Muslim 2699a','السكينة عند تلاوة القرآن وتدارسه','Tranquillity when studying the Quran',
 'يذكر أبو هريرة رضي الله عنه أن النبي ﷺ أخبر بفضل اجتماع قوم في بيت من بيوت الله يتلون القرآن ويتدارسونه. ومن فضل هذا المجلس نزول السكينة وغشيان الرحمة وإحاطة الملائكة وذِكر الله لهم فيمن عنده.',
 'يجمع الحديث بين التلاوة والمدارسة. فمن صور ذلك أن يقرأ أحد الحاضرين آية، ثم يرجع المجتمعون إلى تفسيرها ويتناقشوا في معناها. وهذا جزء من حديث أطول في تفريج الكرب وطلب العلم.',
 'Abu Hurayrah reports that when people gather in a house of God to recite and study the Quran, tranquillity descends, mercy surrounds them, angels gather around them and God mentions them.',
 'The report pairs recitation with study. A group could read a verse together and consult a commentary to understand its context. This passage belongs to a longer hadith on helping others and seeking knowledge.'),
 ('bukhari:6407','صحيح البخاري ٦٤٠٧','Sahih al-Bukhari 6407','ذكر الله وحياة القلب','Remembrance and the life of the heart',
 'روى أبو موسى الأشعري رضي الله عنه أن النبي ﷺ شبّه الفرق بين من يذكر ربّه ومن يغفل عن ذكره بالفرق بين الحي والميت.',
 'يقرّب هذا المثل معنى حياة القلب بالذكر. ويمكن أن تبدأ بأذكار مرتبطة بأوقات تعرفها من يومك، مثل الاستيقاظ والنوم. لا يحدّد هذا الحديث عددًا أو وقتًا بعينه.',
 'Abu Musa al-Ash‘ari relates that the Prophet compared a person who remembers God and one who does not to the living and the dead.',
 'The comparison illustrates how remembrance gives life to the heart. Remembrances on waking and before sleep are practical starting points. This particular report sets no time or count.'),
 ('bukhari:6406','صحيح البخاري ٦٤٠٦','Sahih al-Bukhari 6406','كلمتان خفيفتان على اللسان','Two short phrases of praise',
 'روى أبو هريرة رضي الله عنه أن النبي ﷺ بيّن فضل قول «سبحان الله العظيم» و«سبحان الله وبحمده». يسهل النطق بهاتين الكلمتين، وهما ثقيلتان في الميزان وحبيبتان إلى الرحمن.',
 'في التسبيح تنزيه الله، وفي الحمد الثناء عليه. يلفت الحديث إلى عِظَم أجر هذا الذكر مع قِصَر عبارته، دون أن يشترط تكراره عددًا محددًا.',
 'Abu Hurayrah reports that the Prophet described two phrases as effortless to say, weighty in the balance and beloved to the Most Merciful.',
 'The phrases are Subhan Allah al-‘Azim and Subhan Allahi wa bihamdih. They express God’s greatness and praise. The report describes their merit without prescribing a number of repetitions.'),
]

def hadith_body(en):
    note = ('Each entry summarises the meaning in our own words. Follow the reference for the complete narration and chain of transmission.' if en else
            'نعرض معنى كل حديث باختصار، ثم نوضح ما يستفاد منه. اضغط على اسم الكتاب ورقم الحديث للرجوع إلى نص الرواية كاملًا وسندها.')
    body=f'<p>{note}</p>'
    for ref,arbook,enbook,arhead,enhead,ar,arn,enmeaning,ennote in REPORTS:
        body+=(f'<section class="box"><h2>{enhead if en else arhead}</h2>'
               f'<p>{enmeaning if en else ar}</p><p>{ennote if en else arn}</p>'
               f'<a href="https://sunnah.com/{ref}">{enbook if en else arbook}</a></section>')
    return body
