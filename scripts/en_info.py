"""English twins of Sakina's information pages (/en/why-sakina/, /en/sources/,
/en/editorial-policy/, /en/privacy/, /en/terms/, /en/contact/, /en/mushaf/)
and the English site guide (/en/sitemap/).

Imported by en_pages.build(). The texts follow the Arabic pages in meaning,
written as natural English rather than word for word. Facts (licences,
sources, page numbers, dates) are the same as on the Arabic pages; when an
Arabic page changes, change its twin here too.
"""
from __future__ import annotations

import json

from en_pages import CTA, HOME_TRAIL, Ctx, ar_sitemap, esc, make_page, wave_sitemap

EXT = 'target="_blank" rel="noopener noreferrer"'


def a(href: str, text: str) -> str:
    return f'<a href="{href}" {EXT}>{text}</a>'


def box(title: str, inner: str, extra: str = "") -> str:
    return f'<section class="box"{extra}><h2>{title}</h2>{inner}</section>'


NOT_FATWA = ('<p class="muted">Sakina Quran is not a fatwa authority or a medical service. General religious '
             'content is no substitute for asking a qualified scholar or doctor when you need one.</p>')


# --------------------------------------------------------------------------
# Why Sakina
# --------------------------------------------------------------------------
WHY_FAQ = [
    ("Is Sakina Quran free?",
     "Yes. Sakina Quran is completely free: no ads, no subscriptions and no account or sign-up."),
    ("Which narration does Sakina use?",
     "Only Hafs from Asim, in the recitations, the radio stations and the Madinah Mushaf pages. Sakina does not "
     "offer other narrations."),
    ("Does the surah text follow the recitation?",
     "Yes. The player shows the surah text, highlights the verse being recited and scrolls with it, and tapping a "
     "verse jumps the audio there. This works wherever verse timings exist for that exact recording (about 96.9% "
     "of recordings). The timings come automatically from MP3Quran and may not be perfectly precise; where there "
     "are none, the text is shown without highlighting."),
    ("Does Sakina have the Madinah Mushaf?",
     "Yes. All 604 pages of the Madinah Mushaf, exactly as in the printed copy, with a surah and juz index, "
     "bookmarks, resume from your last page and full screen."),
    ("Is Sakina an app?",
     "Sakina is a website you can install on your home screen (a PWA), where it works like an app on your phone, "
     "with background playback and a sleep timer. There is no version in the app stores."),
    ("Who is behind Sakina?",
     "Sakina Quran is an ongoing charity project built and maintained by Ahmed Gamal. Its content sources and "
     "licences are documented on the sources page."),
]


def why(ctx: Ctx) -> dict:
    faq_html = "".join(f"<h3>{esc(q)}</h3><p>{esc(ans)}</p>" for q, ans in WHY_FAQ)
    body = (
        box("Heritage radio, not a list of streams",
            '<p>Sakina starts with a classic wooden radio: <a href="/en/radio/cairo/">Holy Quran Radio from Cairo, '
            'on air since 1964</a>, <a href="/en/radio/riyadh/">the official Riyadh station</a> and '
            '<a href="/en/radio/sharjah/">Sharjah on 102.7 FM</a>. They broadcast live around the clock and start '
            'with a single tap, the way families used to hear them at home.</p>')
        + box("Calm discovery instead of an endless catalogue",
              '<p>There are more than 240 reciters, but you reach them through hand-picked shelves: the great '
              'reciters, the early generation of reciters, picks for you, and "Calm voices worth discovering" for '
              'when you want peace before sleep or on the road. You never get lost in a list that goes on '
              'forever.</p>')
        + box("The text follows the reciter",
              '<p>Open the surah text in the player and the current verse is highlighted as the text moves along '
              'with it. Tap any verse and playback jumps there. This works wherever verse timings exist for that '
              'exact recording, which is about 96.9% of recordings. Where they do not, the text is shown on its own, '
              'with no made-up highlighting.</p>')
        + box("The Madinah Mushaf, as if in your hands",
              '<p><a href="/en/mushaf/">All 604 pages</a> of the printed Madinah Mushaf, with a surah and juz '
              'index, bookmarks that keep your place, resume from the last page you read, a button to listen to the '
              'current surah, and full screen for focused reading.</p>')
        + box("An ongoing charity, and sharing is part of it",
              '<p>This website is a sadaqah jariyah, an ongoing charity for the souls of people we love; their names '
              'and a dua for them are on <a href="/en/">the home page</a>. Whenever someone reaches a recitation or '
              'a dhikr because you shared it, you share in its reward, God willing. Share Sakina with the people you '
              'love.</p>')
        + box("Free, no ads, no account, Hafs only",
              '<p>No ads interrupt the recitation, there is nothing to sign up or subscribe to, and everything is in '
              'the Hafs narration from Asim. You can install it on your home screen as an app (a PWA), with '
              'background playback and a sleep timer.</p>')
        + f'<section class="box"><h2>Common questions about Sakina</h2>{faq_html}</section>'
        + '<p><a href="/en/about/">About Sakina Quran</a> · <a href="/en/sources/">Sources and methodology</a> · '
          '<a href="/en/terms/">Terms of use</a></p>')
    faq = {"@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": ans}} for q, ans in WHY_FAQ]}
    return make_page(
        ctx, path="en/why-sakina", alt="why-sakina", page_type="AboutPage",
        title="Why Sakina? What Makes Sakina Quran Different",
        description="Why Sakina Quran: heritage live Quran radio, calm voices, text that follows the verse and the "
                    "604-page Madinah Mushaf. Free, no ads, no account, Hafs only.",
        h1="Why Sakina?",
        intro=("<p>Sakina Quran is a free website with no ads and no account, made as an ongoing charity. It brings "
               "together the heritage live Quran radio stations of Cairo (on air since 1964), Riyadh and Sharjah; "
               "recitations by more than 240 reciters in the Hafs narration from Asim only; all 604 pages of the "
               "Madinah Mushaf; the surah text in sync with the verse being recited wherever timings exist; calm "
               "discovery shelves such as \"Calm voices worth discovering\"; and the ruqyah, adhkar and prayer "
               "times. You can install it on your home screen as an app (a PWA).</p>"),
        body=body, trail=[HOME_TRAIL, (None, "Why Sakina?")], schema_extra=[faq],
        cta=CTA.format(text="Live Cairo radio, or a calm recitation before sleep", href="/#radio"),
        links=[("/en/", "Sakina Quran"), ("/en/quran/", "The Holy Quran"), ("/en/mushaf/", "Madinah Mushaf"),
               ("/en/radio/", "Live Quran radio"), ("/en/adhkar/", "Adhkar")],
        sitemap=ar_sitemap(ctx, "why-sakina"))


# --------------------------------------------------------------------------
# Contact
# --------------------------------------------------------------------------
SOCIAL = [("https://www.facebook.com/Ahmed.Alsandbad7", "Facebook"),
          ("https://www.instagram.com/ahmedalsandbad", "Instagram"),
          ("https://www.linkedin.com/in/ahmeddakhly/", "LinkedIn"),
          ("https://twitter.com/AhmedAlsandbad", "X"),
          ("https://www.tiktok.com/@ahmed.alsandbad7", "TikTok")]


def contact(ctx: Ctx) -> dict:
    links = "".join(f'<a href="{h}" target="_blank" rel="noopener">{t}</a>' for h, t in SOCIAL)
    body = (
        box("How to reach us", f'<p>You can message the site owner on any of these accounts:</p>'
                               f'<div class="links">{links}</div>')
        + box("What helps us reply quickly",
              "<ul><li>The link to the page where you noticed the problem.</li><li>The name of the surah, reciter "
              "or station, if it is about a recitation or a broadcast.</li><li>A short description of what happened, "
              "and your device and browser if it is a technical problem.</li><li>A screenshot, if you can.</li></ul>")
        + box("Rights and removal requests",
              '<p>If you hold the rights to a recitation or other content on Sakina and want it changed or removed, '
              'message us through the accounts above with the link to the page on Sakina, how you are connected to '
              'the content, and where it was originally published. We will review the request and act to protect '
              'the rights of their owners. See also the <a href="/en/terms/">terms of use</a> and '
              '<a href="/en/sources/">sources and methodology</a>.</p>')
        + box("Useful links",
              '<p><a href="/en/about/">About Sakina Quran</a> · <a href="/en/sources/">Sources and methodology</a> · '
              '<a href="/en/privacy/">Privacy policy</a> · <a href="/en/terms/">Terms of use</a></p>'
              + NOT_FATWA))
    return make_page(
        ctx, path="en/contact", alt="contact", page_type="ContactPage",
        title="Contact Us | Sakina Quran",
        description="Contact Sakina Quran through the site owner's accounts to report a broken link or a missing "
                    "recitation, or to send a rights or removal request.",
        h1="Contact us",
        intro=("<p>We are glad to hear your feedback on Sakina Quran: a link that does not work, a missing "
               "recitation or an idea to make the site better. There is no contact form on the site; you can reach "
               "the site owner through the accounts listed below.</p>"),
        body=body, trail=[HOME_TRAIL, (None, "Contact us")],
        links=[("/en/", "Sakina Quran"), ("/en/about/", "About Sakina"), ("/en/sources/", "Sources and methodology"),
               ("/en/terms/", "Terms of use"), ("/en/sitemap/", "Site guide")],
        sitemap=ar_sitemap(ctx, "contact"))


# --------------------------------------------------------------------------
# Editorial policy
# --------------------------------------------------------------------------
def editorial(ctx: Ctx) -> dict:
    body = (
        box("Accuracy and updates",
            "<ul><li>Page titles and descriptions say what the page actually contains.</li><li>Information that "
            "changes daily, such as radio schedules, is not shown as fixed times unless recent data that can be "
            "kept up to date is available.</li><li>Links, streams and Quran pages are checked regularly whenever "
            "the site is updated.</li></ul>")
        + box("The Quran, adhkar and ruqyah",
              "<p>The texts and recitations are offered as general religious content to read, listen to and use, "
              "with care to keep the names of surahs and reciters, and the number of repetitions in the tools, "
              "clear. The English translation on the surah pages is Pickthall's published translation, shown "
              "unchanged with its source; Sakina does not machine-translate religious texts, and no translation "
              "replaces the Arabic Quran.</p>")
        + box("Specialist medical and religious questions",
              "<p>The ruqyah is not offered as a substitute for medical treatment, and Sakina is not a fatwa "
              "authority. If you need a medical diagnosis or a personal religious ruling, please ask a qualified "
              "doctor or scholar.</p>")
        + box("Experience and performance",
              "<p>Audio files are not preloaded where it can be avoided. Recitations and streams start only after "
              "you press play, to keep the site fast and save your data.</p>")
        + '<p class="muted">Last updated: October 2026.</p>')
    return make_page(
        ctx, path="en/editorial-policy", alt="editorial-policy",
        title="Content and Editorial Policy | Sakina Quran",
        description="Sakina Quran content and editorial policy: accuracy, keeping changing information current, "
                    "clear content, and when to ask a specialist.",
        h1="Content and editorial policy",
        intro=("<p>Sakina aims to offer clear, accurate and easy-to-reach content, to review information that "
               "changes, and never to show old data as if it were current.</p>"),
        body=body, trail=[HOME_TRAIL, (None, "Editorial policy")],
        links=[("/en/", "Sakina Quran"), ("/en/about/", "About Sakina"), ("/en/sitemap/", "Site guide")],
        sitemap=wave_sitemap(ctx, "editorial-policy"))


# --------------------------------------------------------------------------
# Privacy
# --------------------------------------------------------------------------
def privacy(ctx: Ctx) -> dict:
    body = (
        box("Analytics",
            "<p>We use Google Analytics to understand visits and how the site is used. The service may use cookies "
            "or similar identifiers, and collects information about your device, browser, the pages you visit and "
            "interactions such as playing content, searching and using sections of the site. Google may process "
            "connection information such as your IP address according to the service's settings and policies.</p>"
            "<p>Interaction data may include the names of the surahs, reciters or stations you choose. The site "
            "records that a search happened and which section it was in, but does not send what you typed in the "
            "search box to Analytics.</p>"
            f'<p>{a("https://policies.google.com/privacy?hl=en", "Google privacy policy")} · '
            f'{a("https://tools.google.com/dlpage/gaoptout?hl=en", "Google Analytics opt-out")}</p>')
        + box("Settings on your device",
              "<p>The site uses your browser's storage to keep settings such as the theme and your last reading or "
              "listening position. You can clear the site's data in your browser settings, though that may remove "
              "your saved settings.</p>")
        + box("Your location",
              "<p>Sakina does not ask for or store your location unless you yourself choose “My current location” "
              "for prayer times or reminders. Then your coordinates are stored on your device, sent to the reminder "
              "server so prayer times for where you are can be calculated and sent on time, and used in the prayer-times "
              "request to the AlAdhan service. Choosing a city from the list sends no location, and you can delete the "
              "stored coordinates by choosing a city instead of “My current location” or by clearing the site's data "
              "in your browser.</p>")
        + box("Third-party services",
              "<p>Some recitations, radio streams, Mushaf pages, prayer times and fonts load from outside services. "
              "When you use them, your browser may connect to those providers' servers, and how they handle data is "
              "governed by their own policies.</p>")
        + box("Contact and updates",
              "<p>For privacy questions, contact the site owner through one of the account links on the "
              "<a href=\"/en/contact/\">contact page</a>. This page may be updated when the services or the way they are used change.</p>"
              "<p>Last updated: 22 December 2026.</p>"))
    return make_page(
        ctx, path="en/privacy", alt="privacy",
        title="Privacy Policy | Sakina Quran",
        description="How Sakina Quran uses analytics, storage on your device and third-party services.",
        h1="Privacy policy",
        intro="<p>This page explains how Sakina Quran uses storage on your device, analytics and outside content.</p>",
        body=body, trail=[HOME_TRAIL, (None, "Privacy policy")],
        links=[("/en/", "Sakina Quran"), ("/en/terms/", "Terms of use"), ("/en/contact/", "Contact us")],
        sitemap=ar_sitemap(ctx, "privacy"))


# --------------------------------------------------------------------------
# Terms
# --------------------------------------------------------------------------
def terms(ctx: Ctx) -> dict:
    mp3 = a("https://mp3quran.net/", "MP3Quran")
    body = (
        box("What the service is",
            "<ul><li>The site is completely free. It does not ask you to create an account and collects no sign-up "
            "data.</li><li>The content is for personal reading and listening, and to make recitations and adhkar "
            "easy to reach.</li><li>Sections of the site may change, and some outside links may stop working "
            "without notice, because streams and audio files are served by their own sources.</li></ul>")
        + box("Content, sources and rights",
              f'<p>Most recitations and reciter radios come from the {mp3} catalogue, and a few selected recitations, '
              f'such as those by Omar bin Diaaeddin and Abdulrahman Mosad, come from '
              f'{a("https://archive.org/", "Archive.org")}. The rights to the recitations and audio belong to their '
              'reciters and sources. Sakina does not claim to own them; it gathers the links and makes them easy to '
              'reach, credited to their sources. More detail in <a href="/en/sources/">sources and '
              'methodology</a>.</p>')
        + box("Text sources and licences",
              f'<ul><li>The Quran text on the surah pages: the {a("https://tanzil.net/", "Tanzil Project")}, '
              'Uthmani text version 1.1 in the Hafs narration, under the Creative Commons CC BY 3.0 licence, '
              'published exactly as it is, with no changes and with credit to the source.</li>'
              f'<li>The English translation on the surah pages: Mohammed Marmaduke William Pickthall (died 1936), '
              f'public domain, via the {a("https://tanzil.net/trans/en.pickthall", "Tanzil Project")}, shown '
              'verse by verse with no change to the wording. It is a translation of the meaning, not a '
              'replacement for the Arabic Quran.</li>'
              '<li>Hisn al-Muslim adhkar and duas: from the book "Hisn al-Muslim min Adhkar al-Kitab wa al-Sunnah" '
              '(Fortress of the Muslim) by Dr Said bin Ali bin Wahf Al-Qahtani, in the digital edition of the '
              'HisnElMuslim project under the MIT licence, with each text\'s references kept as they appear in the '
              'book. English translation and transliteration on the adhkar pages: OpenDua dataset v0.0.5 '
              '(opendua.org) by Ihsan Labs at the Human Development Fund, CC BY 4.0.</li>'
              f'<li>Audio recitations: links from the {mp3} catalogue and other sources listed on the '
              '<a href="/en/sources/">sources page</a>; their rights belong to their owners.</li>'
              '<li>The <a href="/en/mushaf/">Madinah Mushaf</a> pages: from the King Fahd Complex for the Printing of '
              'the Holy Quran, shown with no change to the text under the free-use permission the Complex publishes '
              'on its website for websites and software, with all rights remaining with the Complex. The page and '
              'juz data are from the Tanzil Project under CC BY 3.0.</li>'
              '<li>Prayer times: the AlAdhan service, using city coordinates (OpenStreetMap coordinates under the '
              'ODbL licence).</li></ul>')
        + box("Narration",
              "<p>Sakina uses only the Hafs narration from Asim in the recitations and radio stations it offers, and "
              "does not offer other narrations.</p>")
        + box("Analytics and privacy",
              '<p>The site uses Google Analytics only to understand visits and improve the experience, as explained '
              'in the <a href="/en/privacy/">privacy policy</a>. There are no user accounts, and your settings, such '
              'as the theme and your last listening position, are kept in your own browser.</p>')
        + box("Accuracy and limits",
              "<p>Prayer times are requested from the AlAdhan service when the page opens, using the calculation "
              "method shown for each city, and may differ by a few minutes from your local calendar or the adhan of "
              "your nearby mosque. Sakina Quran is not a fatwa authority or a medical service, and general religious "
              "content is no substitute for asking a qualified scholar or doctor when you need one.</p>")
        + box("Removal requests and changes to these terms",
              '<p>For any request about rights or removing content, contact us through the '
              '<a href="/en/contact/">contact page</a>. These terms may be updated when the service or its sources '
              'change, and the date of the last update is shown here.</p>'
              '<p class="muted">Last updated: 13 December 2026.</p>'))
    return make_page(
        ctx, path="en/terms", alt="terms",
        title="Terms of Use | Sakina Quran",
        description="Sakina Quran terms of use: a free site run as an ongoing charity, recitation sources and "
                    "rights, the Hafs narration only, and removal requests.",
        h1="Terms of use",
        intro=("<p>Sakina Quran is a free website made as an ongoing charity. It makes it easy to listen to the Holy "
               "Quran and its radio stations, the adhkar, the ruqyah and prayer times, with no accounts or "
               "subscriptions. By using the site, you accept these simple terms.</p>"),
        body=body, trail=[HOME_TRAIL, (None, "Terms of use")],
        links=[("/en/", "Sakina Quran"), ("/en/about/", "About Sakina"), ("/en/privacy/", "Privacy policy"),
               ("/en/contact/", "Contact us"), ("/en/sitemap/", "Site guide")],
        sitemap=wave_sitemap(ctx, "terms"))


# --------------------------------------------------------------------------
# Sources
# --------------------------------------------------------------------------
PHOTOS = [  # (reciter, photographer, licence label, licence url, file)
    ('Abdulaziz Al-Ahmad', 'Ayman dhū alghiná', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', '%D8%B5%D9%88%D8%B1%D8%A9_%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9_%D8%B9%D8%A8%D8%AF_%D8%A7%D9%84%D8%B9%D8%B2%D9%8A%D8%B2_%D8%A7%D9%84%D8%A3%D8%AD%D9%85%D8%AF.jpg'),
    ('Abdul Muhsin Al-Qasim', 'IbrahimRuzi', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', '%D8%A7%D9%84%D8%B4%D9%8A%D8%AE_%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D9%85%D8%AD%D8%B3%D9%86_%D8%A7%D9%84%D9%82%D8%A7%D8%B3%D9%85.jpg'),
    ('Ahmad Al-Hudhaify', 'Lectures from Al-Masjid Al-Haram', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0', 'Ahmad_Ali_al-Hudhaify_2.png'),
    ('Salah Al-Budair', 'Salah Al Budair', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'Salah_Ibn_Mohammed_Al_Budair.jpg'),
    ('Ahmad Al-Hawashi', 'aiman_titi', 'CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0', 'Alhawashi.jpg'),
    ('Saleh Al-Talib', 'Ayman dhū alghiná', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', '%D8%B5%D9%88%D8%B1%D8%A9_%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9_%D8%B5%D8%A7%D9%84%D8%AD_%D8%A2%D9%84_%D8%B7%D8%A7%D9%84%D8%A8.jpg'),
    ('Sherzad Abdurrahman Taher', 'Sherzaad1', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', '%D8%A7%D9%84%D8%B4%D9%8A%D8%AE_%D8%A7%D9%84%D9%85%D9%82%D8%B1%D8%A6_%D8%B4%D9%8A%D8%B1%D8%B2%D8%A7%D8%AF_%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D8%B1%D8%AD%D9%85%D9%86_%D8%B7%D8%A7%D9%87%D8%B1_%D8%A7%D9%84%D8%A3%D9%85%D9%8A%D9%86_%D8%A7%D9%84%D8%B9%D8%A7%D9%85_%D9%84%D9%85%D8%AC%D9%85%D8%B9_%D8%A7%D9%84%D9%82%D8%B1%D8%A7%D9%86_%D8%A7%D9%84%D9%83%D8%B1%D9%8A%D9%85_%D8%A8%D8%A7%D9%84%D8%B4%D8%A7%D8%B1%D9%82%D8%A9.jpg'),
    ('Badr Al-Turki', 'Abo.ibrahim0', 'CC0', 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', 'Photo_of_badr_al-turki_in_2023.jpg'),
    ('Al-Zain Mohamed Ahmed', 'Hammam haom', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', '%D8%A7%D9%84%D8%B2%D9%8A%D9%86_%D9%85%D8%AD%D9%85%D8%AF_%D8%A3%D8%AD%D9%85%D8%AF.png'),
    ("Maher Al-Muaiqly", "Waleed Ayoub", "CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/",
     "Maher_Al_Mueaqly.png"),
    ("Abdul Rahman Al-Sudais", "Prime Minister's Office (Government of India)", "GODL-India",
     "https://data.gov.in/government-open-data-license-india", "Abdul-Rahman_Al-Sudais_(Cropped,_2011).jpg"),
    ("Saud Al-Shuraim", "Sobi2203", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
     "Saud_Shuraim_doing_the_Khutbah.png"),
    ("Abdul Basit Abdul Samad", "unknown photographer (Muslim News, 1966)", "public domain", "",
     "Abdul_Basit_Abd_us-Samad_in_South_Africa_in_1966_(3)_(cropped).jpg"),
    ("Yasser Al-Dosari", "MAL MALDIVE", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
     "Yasser_Al-Dosari.jpg"),
    ("Nasser Al-Qatami", "Ayman dhū alghiná", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
     "%D8%B5%D9%88%D8%B1%D8%A9_%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9_%D8%A7%D9%84%D8%B4%D9%8A%D8%AE_%D9%86%D8%A7%D8%B5%D8%B1"
     "_%D8%A7%D9%84%D9%82%D8%B7%D8%A7%D9%85%D9%8A.jpg"),
    ("Abdullah Awad Al-Juhany", "Sheikh Haitham Al-Dukhain", "CC BY-SA 4.0",
     "https://creativecommons.org/licenses/by-sa/4.0/", "Abdullah_Al_Juhany_(Cropped).png"),
    ("Bandar Baleela", "Muhibbin Yahya Al-Zoubi", "CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/",
     "Bandar_Baleela.jpg"),
    ("Raad Muhammad Al-Kurdi", "David Crétois", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/",
     "Raad_al_Kourdi.png"),
    ("Islam Sobhi", "Moaz600", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", "Islam_Sobhi.jpg"),
    ("Ali bin Abdul Rahman Al-Hudhaifi", "Ayat", "CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/",
     "Ali_al-Hudhayfi.jpg"),
    ('Mahmoud Khalil Al-Husary', 'the Egyptian government (identity card photo, 1973)', 'public domain in Egypt (PD-Egypt)', '',
     '%D8%A8%D8%B7%D8%A7%D9%82%D8%A9_%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9_%D9%84%D9%85%D8%AD%D9%85%D9%88%D8%AF_%D8%AE%D9%84%D9%8A%D9%84_%D8%A7%D9%84%D8%AD%D8%B5%D8%B1%D9%8A_%28cropped%29.png'),
    ('Muhammad Siddiq Al-Minshawi', 'unknown photographer (before 1969)', 'public domain', '',
     'Elminshwey.jpg'),
    ('Mostafa Ismail', 'Riad Shehata (Bibliotheca Alexandrina, Memory of Modern Egypt archive)', 'public domain', '',
     'Mostafa_Ismaeel.jpg'),
    ('Mishary Rashid Alafasy', 'quranic.ru', 'copyrighted free use', '',
     '%D0%9C%D0%B8%D1%88%D0%B0%D1%80%D0%B8_%D0%A0%D0%B0%D1%88%D0%B8%D0%B4.jpg'),
    ('Ahmad Al-Ajmi', 'Ahmad Zain', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/',
     'Ahmad_bin_Ali_Al-Ajmi.png'),
    ('Ahmad Naina', 'NeinaaQari', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/',
     'DrAhmedNeinaa.jpg'),
    ('Hazza Al-Balushi', 'Hazza Al Balushi official team', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/',
     'Hazza_Al_Balushi_portrait.jpg'),
    ('Saad Al-Ghamdi', 'Sheikh Haitham Al-Dukhain', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/',
     'Saad_al_Ghamdi.jpg'),
    ('Adel Al-Kalbani', 'I3bdulghani', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/',
     'Kalbani.jpg'),
    ('Mahmoud Ali Al-Banna', 'unknown photographer (1979)', 'public domain', '',
     'President_Sadat_welcomes_Sheikh_Mahmoud_Ali_al-Banna_at_a_religious_celebration_%28cropped%29.jpg'),
    ('Muhammad Jibreel', 'Alhidaya Croydon (from a YouTube video)', 'CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/',
     'Qari_Muhammad_Jebril%2C_Ramadan_2019.png'),
    # Dec 26: five more from Commons (free licences only).
    ('Muhammad Rifat', 'unknown photographer (Egyptian Radio, 1930s)', 'public domain in Egypt (PD-Egypt)', '', 'Muhammad_Rif%27at.jpg'),
    ('Hajjaj Al-Hindawi', 'Samir Al-Barri (from a YouTube video, 2022)', 'CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/',
     'Hajjaj_Al-Hindawi%2C_2022%2C_Gharbia.png'),
    ('Kamil Yusuf Al-Bahtimi', 'unknown photographer (1959)', 'public domain in Egypt (PD-Egypt)', '', 'Kamil_Yusuf_Al-Bahtimi.jpg'),
    ('Ragheb Mustafa Ghalwash', 'IRIB (Iranian broadcasting, 1990)', 'public domain (PD-Iran)', '', 'Ragheb_Mustafa_Ghalwash.png'),
    ('Abul Ainain Shuaisha', 'Radio Magazine (5 June 1955)', 'public domain in Egypt (PD-Egypt)', '',
     'Abul_Ainain_Shuaisha_%E2%80%93_Radio_Magazine_1955.png'),
]


def sources(ctx: Ctx) -> dict:
    mp3 = a("https://mp3quran.net/", "MP3Quran")
    photos = "".join(
        f'<li>{esc(r)}: photo by {esc(by)}, '
        + (f'licensed {a(lu, esc(lic))}' if lu else f'{esc(lic)}')
        + f', via {a("https://commons.wikimedia.org/wiki/File:" + f, "Wikimedia Commons")}.</li>'
        for r, by, lic, lu, f in PHOTOS)
    body = (
        box("Recitations and reciters",
            f'<p>Many of the recitations and much of the reciter data on Sakina Quran come from {mp3}. We never make '
            'up audio links that have not been checked: we only use links whose structure has been verified or that '
            'the service provides directly.</p>'
            '<p>Audio on the listening pages uses <code>preload="none"</code>, so no audio downloads until you ask '
            'to play it.</p>'
            '<p>The recitations by Omar bin Diaaeddin, Abdulrahman Mosad, Al-Shahat Muhammad Anwar, Mahmoud '
            f'Al-Khasht, Hajjaj Al-Hindawi, Mohamed Ahmed Hassan, Ahmed Al-Ruzaiqi, Mohamed Abdel Aziz Hassan, Ahmed Kasab and Mohammed Abada are served from {a("https://archive.org/", "the Internet Archive")}, '
            'uploaded by third parties. The uploaders did not state an explicit licence for these files, so they '
            'are shown as they are from the source, without any claim of ownership, and we remove any file at once '
            'if its rights holder asks.</p>'
            '<p>The recitations by Kamel Yusuf Al-Bahtimi and Abu Al-Aynayn Shuaisha come from the "Radio '
            f'recitations" collections on the Internet Archive, under {a("https://creativecommons.org/licenses/by-nc-nd/4.0/", "CC BY-NC-ND 4.0")}. '
            'The recitations by Ragheb Mustafa Ghalwash come from a collection of radio recordings on the Internet '
            'Archive whose uploader stated no licence. All three are selected clips: each file is a passage of the '
            'surah, not the whole surah. They are shown unchanged and credited to their source, and we remove any '
            'file at once if its rights holder asks.</p>'
            '<p>The full Hafs recitations by Ahmad Tahoun, Farman Shawani, Asim Abdul Aleem, Aziz Alili, Sadaqat Ali, Muhammad Sulaiman Patel, Hamad Sinan '
            f'and Abdul-Mun\'im Abdul-Mubdi\' are served from {a("https://quranicaudio.com/", "QuranicAudio")}, which allows '
            'free non-commercial use and states no licence for playing its files on other sites. Sakina sells nothing; '
            'the files are shown as they are from the source, and we remove any file at once if its rights holder asks.</p>'
            '<p>Verse tracking in the player (highlighting the current verse during the recitation) relies on verse '
            'timings from the MP3Quran API. These timings are generated automatically and may not be perfectly '
            'precise, and tracking is only shown for recordings that have timings from the same source as the '
            'audio file.</p>')
        + box("The Quran text and the adhkar",
              f'<p>The surah text is taken word for word from the {a("https://tanzil.net/", "Tanzil Project")}: the '
              'Uthmani text, version 1.1, in the Hafs narration from Asim, under CC BY 3.0 with Tanzil\'s conditions: '
              'verbatim copies only, with no changes, crediting the source with a link to tanzil.net. The basmala at '
              'the start of each surah (except Al-Fatiha and At-Tawbah) is part of the source text as it '
              'appears.</p>'
              '<p>The English translation on the surah pages is by Mohammed Marmaduke William Pickthall '
              '(1875–1936), first published in 1930 and now in the public domain, taken verse by verse from the '
              f'{a("https://tanzil.net/trans/en.pickthall", "Tanzil Project")} with no change to the wording. '
              'Tanzil provides its translations for non-commercial use, and Sakina is free with no ads. A '
              'translation gives the meaning in English; no translation replaces the Arabic Quran, and Sakina '
              'shows the Arabic text first on every surah page.</p>'
              '<p>The adhkar pages come from the book "Hisn al-Muslim" by Dr Said bin Ali bin Wahf Al-Qahtani, '
              'through the HisnElMuslim digital edition under the MIT licence, and each dhikr shows its references as '
              'in the book. The English translation and transliteration shown with the adhkar are from the '
              'OpenDua dataset v0.0.5 (opendua.org) by Ihsan Labs at the Human Development Fund, licensed '
              'CC BY 4.0, matched text by text to the Arabic; Quranic surahs use Pickthall\'s translation. '
              'The dua-for-parents and dua-for-rizq pages are complete verses of the Quran itself (Tanzil text, '
              'Pickthall translation), each with its surah and verse number. The virtues of a surah are only published where an authentic (sahih) or good (hasan) '
              'hadith supports them, with its source and grading; where no specific virtue is established, we '
              'publish no virtues section.</p>')
        + box("Prayer times",
              '<p>The prayer times pages request the day\'s times from the '
              f'{a("https://aladhan.com/prayer-times-api", "AlAdhan Prayer Times API")} when the page opens, rather '
              'than relying on a fixed table that would go out of date.</p>'
              '<ul><li>Makkah, Madinah and Riyadh: the Umm al-Qura method.</li><li>Cairo: the Egyptian General '
              'Authority of Survey method.</li><li>Dubai, Sharjah and Al Ain: the Dubai calculation method used in '
              'Sakina.</li><li>London: the Moonsighting Committee method with Hanafi Asr; Istanbul: the Turkish '
              'Diyanet method with Hanafi Asr; New York and Toronto: ISNA; Paris: the Union of Islamic '
              'Organizations of France; Kuala Lumpur: JAKIM; Rabat, Oran, Khartoum, Gaza and Tanta use the '
              'methods named on their pages.</li></ul>'
              '<p>There may be a small difference from your local calendar or the adhan of your nearby mosque, which '
              'is why each city page shows its calculation method.</p>')
        + box("Information that changes over time",
              "<p>Sakina Quran does not present changing schedules, such as prayer times or radio programmes, as "
              "fixed facts unless recent data that can be kept up to date is available. When there is no reliable, "
              "current source, we would rather show nothing than publish outdated information.</p>")
        + box("Sources for the Friday reminders",
              f'<p>{a("https://dorar.net/h/Z3G0JpMU", "The virtue of reading Surah Al-Kahf on Friday")} · '
              f'{a("https://sunnah.com/abudawud:1047", "Sending blessings upon the Prophet ﷺ")} · '
              f'{a("https://sunnah.com/bukhari:883", "Friday etiquette")} · '
              f'{a("https://sunnah.com/bukhari:935", "The hour when prayers are answered")}.</p>')
        + box("Source of the Madinah Mushaf pages",
              '<p>The page images of the <a href="/en/mushaf/">Madinah Mushaf</a> (604 pages, the Hafs narration '
              'from Asim, the older Madinah page numbering) come from the '
              f'{a("https://qurancomplex.gov.sa/mushaf-printing", "King Fahd Complex for the Printing of the Holy Quran")}. '
              'The Complex states on its website that the digital edition may be used free of charge on websites and '
              'in software, inside Saudi Arabia and abroad; the only restriction is on printing Mushafs commercially '
              'inside the Kingdom and importing them for sale. We show the pages as they are with no change to the '
              'text (only resized and converted to another format), and we credit the Complex in the reader, on '
              'this page and in the terms of use.</p>'
              '<p>The first and last verse of each page and the juz and hizb numbers come from '
              f'{a("https://tanzil.net/docs/quran_metadata", "the Tanzil Project metadata")} under CC BY 3.0, and '
              'they match these pages\' numbering (we checked pages including 1, 121, 293 and 604).</p>')
        + box("Reciter photos on the Mushaf shelves",
              '<p>Mohamed Obada’s photo comes from <a href="https://www.youtube.com/channel/UCIjFCjIAimrtdHLQsPCI6Dg" rel="noopener noreferrer">his YouTube channel</a>. No free licence is stated. We remove it on request from the rights holder.</p><p>The photos listed below come from '
              f'{a("https://commons.wikimedia.org/", "Wikimedia Commons")} under documented free licences; we never '
              'use photos from competing sites or search engines. Each photo was cropped, resized and converted to '
              'WebP to fit the card (that is the only change), and the cropped versions of CC BY-SA photos are '
              'available under the same licence. The photo of Abdul Rahman Al-Sudais is published under the '
              'Government Open Data License India (GODL-India), credited above, and its use does not imply any '
              'official endorsement. Reciters without a photo with a documented licence get a decorative line '
              'design instead.</p>'
              f'<ul>{photos}</ul>', ' id="reciter-photos"')
        + box("Review and transparency",
              '<p>Sakina\'s pages are reviewed to make sure the title, description, structured data and links match '
              'what you see on the page. For more, see the <a href="/en/editorial-policy/">content and editorial '
              'policy</a> and <a href="/en/about/">About Sakina Quran</a>.</p>')
        + NOT_FATWA)
    return make_page(
        ctx, path="en/sources", alt="sources",
        title="Sakina Quran Sources and Data Methodology",
        description="Where Sakina Quran recitations, Quran text, English translation, adhkar, Mushaf pages and "
                    "prayer times come from, and how the data is kept current.",
        h1="Sakina Quran sources and data methodology",
        intro=("<p>This page lists the main sources Sakina Quran relies on for its recitations and time-based data, "
               "and explains how we handle information that changes over time.</p>"),
        body=body, trail=[HOME_TRAIL, (None, "Sources and methodology")],
        links=[("/en/quran/", "The Holy Quran"), ("/en/reciters/", "Reciters"), ("/en/prayer-times/", "Prayer times"),
               ("/en/sitemap/", "Site guide")],
        sitemap=wave_sitemap(ctx, "sources"))


# --------------------------------------------------------------------------
# Madinah Mushaf (same reader as /mushaf/, English labels from mushaf.js)
# --------------------------------------------------------------------------
JUZ_START = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582]
POPULAR = [(1, 1), (2, 2), (18, 293), (36, 440), (55, 531), (56, 534), (67, 562), (78, 582), (112, 604),
           (113, 604), (114, 604)]


def mushaf(ctx: Ctx) -> dict:
    names = [ctx.en["surahs"][ctx.by_number[n]["slug"]]["name"] for n in range(1, 115)]
    first = names[0]
    svg = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
           'stroke-linejoin="round" aria-hidden="true">')
    reader = (
        '<section class="mr" id="mushafReader" aria-label="Madinah Mushaf reader">\n'
        f'<script type="application/json" id="mrNamesEn">{json.dumps(names, ensure_ascii=False)}</script>\n'
        '<p class="mr-resume" id="mrResume" hidden></p>\n'
        '<div class="mr-bar" role="group" aria-label="Mushaf tools">\n'
        f'<button type="button" id="mrIndexBtn" aria-expanded="false">{svg}<path d="M5 6h14M5 12h14M5 18h9"/></svg>'
        'Surah index</button>\n'
        f'<button type="button" id="mrMarksBtn" aria-expanded="false">{svg}<path d="M7 4h10v16l-5-4-5 4z"/></svg>'
        'Bookmarks<span class="mr-count" id="mrMarksCount" hidden></span></button>\n'
        f'<button type="button" id="mrBookmark" aria-pressed="false">{svg}<path d="M12 5v14M5 12h14"/></svg>'
        '<span id="mrBookmarkLabel">Add bookmark</span></button>\n'
        '<button type="button" id="mrListen"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
        '<path d="M7 5v14l11.5-7z"/></svg><span id="mrListenLabel">Listen to the surah</span></button>\n'
        f'<button type="button" id="mrZoom" aria-pressed="false">{svg}<circle cx="11" cy="11" r="7"/>'
        '<path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg><span>Zoom in</span></button>\n'
        f'<button type="button" id="mrFull" aria-pressed="false">{svg}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
        '</svg><span id="mrFullLabel">Full screen</span></button>\n'
        '</div>\n'
        '<p class="mr-listen-state" id="mrListenState" aria-live="polite"></p>\n'
        '<div class="mr-panel" id="mrIndexPanel" hidden><h2>Surah index</h2><div class="mr-index-search">'
        '<input type="search" id="mrIndexSearch" placeholder="Search for a surah" aria-label="Search the surah index" '
        'autocomplete="off"></div><div class="mr-index" id="mrIndex"></div><p class="mr-empty" id="mrIndexEmpty" '
        'hidden>No surah matches that name.</p></div>\n'
        '<div class="mr-panel" id="mrMarksPanel" hidden><h2>Reading bookmarks</h2><p class="mr-empty" '
        'id="mrMarksEmpty">No bookmarks yet. Open a page and press "Add bookmark" to keep your place.</p>'
        '<ul class="mr-marks" id="mrMarks"></ul></div>\n'
        '<div class="mr-frame" id="mrFrame">\n<div class="mr-ribbon" aria-hidden="true"></div>\n'
        f'<div class="mr-head"><b id="mrSurah">Surah {esc(first)}</b><span id="mrJuz">Juz 1 · Hizb 1</span>'
        '<span class="mr-pageno" id="mrPageNo">1</span><span class="mr-of">of 604</span></div>\n'
        '<div class="mr-stage" id="mrStage">\n'
        f'<img id="mrImg" width="900" height="1456" alt="Page 1 of the Madinah Mushaf: {esc(first)} 1–7" '
        'fetchpriority="high"><noscript><img src="/mushaf/pages/p001.webp" width="900" height="1456" '
        f'alt="Page 1 of the Madinah Mushaf: {esc(first)} 1–7"></noscript>\n'
        '<script>(function(){try{var q=new URLSearchParams(location.search),n=+q.get("page"),m=location.hash.match(/^#mushaf\\/(\\d{1,3})$/);if(!(n>=1&&n<=604))n=m?+m[1]:0;if(!(n>=1&&n<=604)&&!q.get("surah")){var s=JSON.parse(localStorage.getItem("sakina:mushafPage")||"0");n=+s||0}if(n>1&&n<=604){var i=document.getElementById("mrImg"),f=document.getElementById("mrFrame");i.src=location.origin+"/mushaf/pages/p"+String(n).padStart(3,"0")+".webp";f&&f.classList.add("mr-pending")}else if(q.get("surah")){var f2=document.getElementById("mrFrame");f2&&f2.classList.add("mr-pending")}setTimeout(function(){var g=document.getElementById("mrFrame");g&&g.classList.remove("mr-pending")},8000)}catch(e){}})()</script>'
        '<div class="mr-loading" id="mrLoading">Loading the page…</div>\n</div>\n'
        f'<div class="mr-foot" id="mrRange">{esc(first)} 1–7</div>\n</div>\n'
        '<div class="mr-nav"><button type="button" id="mrNext">‹ Next page</button>'
        '<button type="button" id="mrPrev">Previous page ›</button></div>\n'
        '<div class="mr-juz"><span class="mr-juz-end" aria-hidden="true">Juz 1</span><input type="range" '
        'id="mrJuzSlider" min="1" max="30" step="1" value="1" aria-label="Go to a juz"><span class="mr-juz-end" '
        'aria-hidden="true">Juz 30</span><label for="mrJuzSlider" id="mrJuzLabel">Juz 1</label></div>'
        '<div class="mr-pagejump"><label for="mrPageInput">Go to page</label><input type="number" id="mrPageInput" '
        'min="1" max="604" inputmode="numeric" placeholder="1–604"><button type="button" id="mrPageGo">Go</button>'
        '</div>\n'
        '<p class="mr-credit">Mushaf pages from the '
        f'{a("https://qurancomplex.gov.sa/mushaf-printing", "King Fahd Complex for the Printing of the Holy Quran")}, '
        'shown under its published permission for free use on websites and in software. Page and juz data from the '
        f'{a("https://tanzil.net/docs/quran_metadata", "Tanzil Project")} under CC BY 3.0. Details in '
        '<a href="/en/sources/">sources</a> and the <a href="/en/terms/">terms of use</a>.</p>\n'
        '</section>\n')
    juz = "".join(f'<a href="/en/mushaf/?page={p}">Juz {i}</a>' for i, p in enumerate(JUZ_START, 1))
    pop = "".join(f'<a href="/en/mushaf/?page={p}">Surah {esc(names[n - 1])}, page {p}</a>' for n, p in POPULAR)
    body = (
        reader
        + box("How to read the Madinah Mushaf",
              "<p>The Mushaf opens like a printed Arabic copy, from right to left: swipe right for the next page and "
              "left to go back, tap the edges of the page, or use the buttons below it. The surah index lists all "
              "114 surahs with the page where each one starts, and the juz slider takes you to the start of any of "
              "the 30 juz. Add a bookmark to any page to come back to it later, and your browser remembers the last "
              "page you reached and opens it when you return. The listen button plays the current surah in the "
              "voice of the reciter you chose in Sakina; full screen shows the page on its own for focused reading, "
              "and zoom enlarges it for reading up close. Hide-ayah review blurs the page and lists its ayahs "
              "hidden, so you can recite each one from memory and tap it to reveal and check.</p>")
        + f'<section><h2>The 30 juz of the Mushaf</h2><div class="links">{juz}</div></section>'
        + f'<section><h2>Surahs people read often</h2><div class="links">{pop}</div>'
          '<p><a href="/en/surahs/">All surah pages →</a> · <a href="/en/quran/">Listen to the Quran</a></p></section>')
    return make_page(
        ctx, path="en/mushaf", alt="mushaf", page_type="CollectionPage",
        title="Madinah Mushaf Online: Read All 604 Pages | Sakina",
        description="Read the complete Madinah Mushaf online, all 604 pages as printed, with surah and juz index, "
                    "bookmarks and hide-ayah review.",
        h1="The complete Madinah Mushaf: read all 604 pages",
        intro=("<p>Read the Holy Quran on the pages of the Madinah Mushaf, exactly as in the printed copy: 604 pages "
               "in the Hafs narration from Asim, with a surah and juz index, bookmarks to keep your place, and an "
               "automatic return to the last page you read.</p>"),
        body=body, trail=[HOME_TRAIL, ("/en/quran/", "The Holy Quran"), (None, "Madinah Mushaf")],
        links=[("/en/surahs/", "Surahs"), ("/en/quran/", "The Holy Quran"),
               ("/en/memorization-quiz/", "Memorization quiz"), ("/en/weekly-wird/", "Weekly wird")],
        head_extra=['<link rel="stylesheet" href="/mushaf.css?v={{v:/mushaf.css}}">',
                    '<script src="/mushaf-data.js?v={{v:/mushaf-data.js}}" defer></script>',
                    '<script src="/mushaf.js?v={{v:/mushaf.js}}" defer></script>'],
        sitemap=wave_sitemap(ctx, "mushaf"))


def build_info(ctx: Ctx) -> list[dict]:
    return [why(ctx), sources(ctx), editorial(ctx), privacy(ctx), terms(ctx), contact(ctx), mushaf(ctx)]


# --------------------------------------------------------------------------
# Site guide: every English page, grouped like the Arabic /sitemap/
# --------------------------------------------------------------------------
GROUP_NAMES = ["The Holy Quran", "Quran reciters", "Surahs to listen to", "Quran radio stations",
               "Ruqyah and adhkar", "Prayer times", "About Sakina", "More pages"]
ABOUT = {"en/about", "en/why-sakina", "en/sources", "en/editorial-policy", "en/privacy", "en/terms", "en/contact"}


def group_of(path: str) -> int:
    under = lambda root: path == root or path.startswith(root + "/")
    if path in ("en/quran", "en/mushaf", "en/reciters", "en/surahs", "en/quran-before-sleep"):
        return 0
    if path.startswith("en/reciters/"):
        return 1
    if path.startswith("en/surahs/"):
        return 2
    if under("en/radio"):
        return 3
    if under("en/ruqyah") or under("en/adhkar"):
        return 4
    if under("en/prayer-times"):
        return 5
    if path in ABOUT:
        return 6
    return 7


def sitemap_page(ctx: Ctx, pages: list[dict]) -> dict:
    groups: list[list[dict]] = [[] for _ in GROUP_NAMES]
    for p in pages:
        if p["path"] != "en":
            groups[group_of(p["path"])].append(p)
    sections = [f'<section><h2>{esc(name)}</h2><div class="links">'
                + "".join(f'<a href="/{p["path"]}/">{esc(p["og"]["title"])}</a>' for p in items)
                + "</div></section>" for name, items in zip(GROUP_NAMES, groups) if items]
    return make_page(
        ctx, path="en/sitemap", alt="sitemap", page_type="CollectionPage",
        title="Sakina Quran Site Guide: Quran, Reciters, Surahs and Radio",
        description="The Sakina Quran site guide: every English page for the Holy Quran, reciters, surahs, live "
                    "Quran radio, ruqyah, adhkar and prayer times.",
        h1="Sakina Quran site guide",
        intro=("<p>Direct links to every English page on Sakina: the Quran, reciters, surahs, radio stations, "
               "adhkar and prayer times.</p>"),
        body="".join(sections), trail=[HOME_TRAIL, (None, "Site guide")],
        sitemap=ar_sitemap(ctx, "sitemap"))
