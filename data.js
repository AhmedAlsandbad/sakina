/* Static content: live stations, ruqyah reciters, ruqyah texts, adhkar, prayer cities */
"use strict";
window.SAKINA = {};

SAKINA.STATIONS = [
  { id: "cairo",    name: "القاهرة",  full: "إذاعة القرآن الكريم من القاهرة", tag: "مصر",      note: "منذ ١٩٦٤",       url: "https://stream.radiojar.com/8s5u5tpdtwzuv" },
  { id: "riyadh",   name: "الرياض",   full: "إذاعة القرآن الكريم من الرياض",  tag: "السعودية", note: "الإذاعة الرسمية", url: "https://stream.radiojar.com/0tpy1h0kxtzuv" },
  { id: "abudhabi", name: "أبوظبي",   full: "إذاعة القرآن الكريم من أبوظبي",  tag: "الإمارات", note: "98.1 FM · دبي 88.2", url: "https://admn-radio-cdn-lb.starzplayarabia.com/out/v1/admn_radio_enc/quran/quran_hls_nd/index.m3u8" },
  { id: "sharjah",  name: "الشارقة",  full: "إذاعة القرآن الكريم من الشارقة", tag: "الإمارات", note: "102.7 FM",       url: "https://l3.itworkscdn.net/smcquranlive/quranradiolive/icecast.audio" },
  { id: "mecca",    name: "مكة المكرمة", full: "إذاعة القرآن الكريم من مكة المكرمة", tag: "السعودية", note: "بث مباشر", url: "https://stream.radiojar.com/4wqre23fytzuv" },
  { id: "makkah",   name: "تلاوات",   full: "تلاوات القرآن الكريم المتواصلة", tag: "متواصلة", note: "تلاوات على مدار الساعة", url: "https://edge.mixlr.com/channel/rwumx" },
  { id: "oman",     name: "مسقط",     full: "إذاعة القرآن الكريم من سلطنة عُمان", tag: "عُمان", note: "بث مباشر", url: "https://partwota.cdn.mgmlcdn.com/quranrdoorg/quranrdo.stream_aac/chunklist.m3u8" },
  /* audit A1 (Dec 26): this stream answered 404 to some checks and real audio to others (slow first byte, ~10 s);
     no official alternate found. Set down: true here if it goes off for good: the player then says so at once. */
  { id: "zitouna",  name: "الزيتونة", full: "إذاعة الزيتونة للقرآن الكريم",    tag: "تونس",    note: "من تونس",        url: "https://radio.radiotunisienne.tn/radiozaitouna" },
  { id: "roqiah",   name: "الرقية",   full: "إذاعة الرقية الشرعية",           tag: "متواصلة",  note: "رقية شرعية على مدار الساعة", url: "https://backup.qurango.net/radio/roqiah" }
];

SAKINA.RUQYAH_RECITERS = [
  { id: "husary",   name: "محمود خليل الحصري",   base: "https://cdn.mp3quran.net/audio/mahmoud-husary/r1/" },
  { id: "minshawi", name: "محمد صديق المنشاوي",  base: "https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/" },
  { id: "basit",    name: "عبدالباسط عبدالصمد",  base: "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/" },
  { id: "afasy",    name: "مشاري العفاسي",       base: "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/" },
  { id: "maher",    name: "ماهر المعيقلي",       base: "https://cdn.mp3quran.net/audio/maher-muaiqly/r1/" }
];

SAKINA.RUQYAH_SURAS = [
  { n: 1,   name: "سورة الفاتحة" },
  { n: 112, name: "سورة الإخلاص", triple: true },
  { n: 113, name: "سورة الفلق",   triple: true },
  { n: 114, name: "سورة الناس",   triple: true },
  { n: 2,   name: "سورة البقرة كاملة", long: true }
];

const T = {
  fatiha: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿١﴾ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ﴿٢﴾ الرَّحْمَٰنِ الرَّحِيمِ ﴿٣﴾ مَالِكِ يَوْمِ الدِّينِ ﴿٤﴾ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ﴿٥﴾ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴿٦﴾ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ ﴿٧﴾",
  kursi: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ ﴿٢٥٥﴾",
  baqaraEnd: "آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِّن رُّسُلِهِ ۚ وَقَالُوا سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ ﴿٢٨٥﴾ لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَا إِن نَّسِينَا أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِن قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ ۖ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا ۚ أَنتَ مَوْلَانَا فَانصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ ﴿٢٨٦﴾",
  ikhlas: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ﴿١﴾ اللَّهُ الصَّمَدُ ﴿٢﴾ لَمْ يَلِدْ وَلَمْ يُولَدْ ﴿٣﴾ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ ﴿٤﴾",
  falaq: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ﴿١﴾ مِن شَرِّ مَا خَلَقَ ﴿٢﴾ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ﴿٣﴾ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ﴿٤﴾ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ ﴿٥﴾",
  nas: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ ﴿١﴾ مَلِكِ النَّاسِ ﴿٢﴾ إِلَٰهِ النَّاسِ ﴿٣﴾ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ﴿٤﴾ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ﴿٥﴾ مِنَ الْجِنَّةِ وَالنَّاسِ ﴿٦﴾"
};

SAKINA.RUQYAH_TEXT = [
  { h: "سورة الفاتحة", s: "الفاتحة ١–٧", q: T.fatiha },
  { h: "آية الكرسي", s: "البقرة ٢٥٥", q: T.kursi },
  { h: "خواتيم سورة البقرة", s: "البقرة ٢٨٥–٢٨٦", q: T.baqaraEnd },
  { h: "سورة الإخلاص", s: "تُقرأ ثلاث مرات", q: T.ikhlas },
  { h: "سورة الفلق", s: "تُقرأ ثلاث مرات", q: T.falaq },
  { h: "سورة الناس", s: "تُقرأ ثلاث مرات", q: T.nas },
  { h: "من السنة", s: "صحيح البخاري", q: "اللَّهُمَّ رَبَّ النَّاسِ، أَذْهِبِ الْبَأْسَ، اشْفِ أَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا" },
  { h: "من السنة", s: "صحيح مسلم", q: "بِسْمِ اللَّهِ أَرْقِيكَ، مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ، مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ، اللَّهُ يَشْفِيكَ، بِسْمِ اللَّهِ أَرْقِيكَ" },
  { h: "من السنة", s: "صحيح البخاري", q: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّةِ، مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ، وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ" }
];

/* m = morning text, e = evening text (when they differ); only = "m" | "e" for one period */
SAKINA.ADHKAR = [
  { id: "kursi", c: 1, src: "النسائي في الكبرى", q: true, m: T.kursi },
  { id: "ikhlas", c: 3, src: "أبو داود والترمذي", q: true, m: T.ikhlas },
  { id: "falaq", c: 3, src: "أبو داود والترمذي", q: true, m: T.falaq },
  { id: "nas", c: 3, src: "أبو داود والترمذي", q: true, m: T.nas },
  { id: "mulk", c: 1, src: "صحيح مسلم",
    m: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
    e: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ" },
  { id: "bika", c: 1, src: "الترمذي",
    m: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
    e: "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ" },
  { id: "sayyid", c: 1, src: "صحيح البخاري", title: "سيد الاستغفار",
    m: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ" },
  { id: "afini", c: 3, src: "أبو داود",
    m: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ" },
  { id: "afw", c: 1, src: "أبو داود وابن ماجه",
    m: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي" },
  { id: "bismillah", c: 3, src: "أبو داود والترمذي",
    m: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ" },
  { id: "radeet", c: 3, src: "أبو داود والترمذي",
    m: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا" },
  { id: "hayy", c: 1, src: "الحاكم",
    m: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ" },
  { id: "kalimat", c: 3, src: "صحيح مسلم", only: "e",
    m: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ" },
  { id: "adad", c: 3, src: "صحيح مسلم", only: "m",
    m: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ" },
  { id: "subhan", c: 100, src: "صحيح مسلم",
    m: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ" },
  { id: "tahlil", c: 100, src: "البخاري ومسلم", only: "m",
    m: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ" },
  { id: "istighfar", c: 100, src: "البخاري ومسلم", only: "m",
    m: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ" }
];

/* All 36 prayer cities (same set as the prayer-times pages). The first ten
   ids are the long-standing saved-preference ids (alex/abudhabi/alain);
   the rest use their page slugs. school: 1 = Hanafi Asr (London, Istanbul).
   aladhan.com method ids: 16 Dubai, 5 Egyptian authority, 4 Umm al-Qura.
   City points from scripts/data/prayer-cities.json (OpenStreetMap Nominatim,
   ODbL; Sharjah corrected to the city centre). Times are fetched by these
   coordinates, never by city name: timingsByCity returns placeholder
   meta coordinates (8.8888888/7.7777777), which poisoned the qibla bearing. */
SAKINA.CITIES = [
  { id: "dubai", name: "دبي", city: "Dubai", country: "United Arab Emirates", method: 16, lat: 25.0742823, lng: 55.1885624, tz: "Asia/Dubai" },
  { id: "abudhabi", name: "أبوظبي", city: "Abu Dhabi", country: "United Arab Emirates", method: 16, lat: 24.4538352, lng: 54.3774014, tz: "Asia/Dubai" },
  { id: "sharjah", name: "الشارقة", city: "Sharjah", country: "United Arab Emirates", method: 16, lat: 25.3463, lng: 55.4209, tz: "Asia/Dubai" },
  { id: "alain", name: "العين", city: "Al Ain", country: "United Arab Emirates", method: 16, lat: 24.2248697, lng: 55.7452211, tz: "Asia/Dubai" },
  { id: "cairo", name: "القاهرة", city: "Cairo", country: "Egypt", method: 5, lat: 30.0443879, lng: 31.2357257, tz: "Africa/Cairo" },
  { id: "alex", name: "الإسكندرية", city: "Alexandria", country: "Egypt", method: 5, lat: 31.1991806, lng: 29.8951716, tz: "Africa/Cairo" },
  { id: "makkah", name: "مكة المكرمة", city: "Makkah", country: "Saudi Arabia", method: 4, lat: 21.420847, lng: 39.826869, tz: "Asia/Riyadh" },
  { id: "madinah", name: "المدينة المنورة", city: "Medina", country: "Saudi Arabia", method: 4, lat: 24.471153, lng: 39.6111216, tz: "Asia/Riyadh" },
  { id: "riyadh", name: "الرياض", city: "Riyadh", country: "Saudi Arabia", method: 4, lat: 24.638916, lng: 46.7160104, tz: "Asia/Riyadh" },
  { id: "jeddah", name: "جدة", city: "Jeddah", country: "Saudi Arabia", method: 4, lat: 21.5504432, lng: 39.1742363, tz: "Asia/Riyadh" },
  { id: "doha", name: "الدوحة", city: "Doha", country: "Qatar", method: 10, lat: 25.3108807, lng: 51.5081812, tz: "Asia/Qatar" },
  { id: "kuwait-city", name: "مدينة الكويت", city: "Kuwait City", country: "Kuwait", method: 9, lat: 29.3796532, lng: 47.9734174, tz: "Asia/Kuwait" },
  { id: "amman", name: "عمّان", city: "Amman", country: "Jordan", method: 23, lat: 31.9515694, lng: 35.9239625, tz: "Asia/Amman" },
  { id: "giza", name: "الجيزة", city: "Giza", country: "Egypt", method: 5, lat: 29.9870753, lng: 31.2118063, tz: "Africa/Cairo" },
  { id: "mansoura", name: "المنصورة", city: "Mansoura", country: "Egypt", method: 5, lat: 31.0407773, lng: 31.3581295, tz: "Africa/Cairo" },
  { id: "dammam", name: "الدمام", city: "Dammam", country: "Saudi Arabia", method: 4, lat: 26.4367824, lng: 50.1039991, tz: "Asia/Riyadh" },
  { id: "muscat", name: "مسقط", city: "Muscat", country: "Oman", method: 3, lat: 23.6123628, lng: 58.5938134, tz: "Asia/Muscat" },
  { id: "manama", name: "المنامة", city: "Manama", country: "Bahrain", method: 3, lat: 26.2235041, lng: 50.5822436, tz: "Asia/Bahrain" },
  { id: "beirut", name: "بيروت", city: "Beirut", country: "Lebanon", method: 5, lat: 33.8892265, lng: 35.5025585, tz: "Asia/Beirut" },
  { id: "damascus", name: "دمشق", city: "Damascus", country: "Syria", method: 5, lat: 33.5130695, lng: 36.3095814, tz: "Asia/Damascus" },
  { id: "baghdad", name: "بغداد", city: "Baghdad", country: "Iraq", method: 5, lat: 33.3061701, lng: 44.3872213, tz: "Asia/Baghdad" },
  { id: "jerusalem", name: "القدس", city: "Jerusalem", country: "Palestine", method: 5, lat: 31.7788472, lng: 35.2257856, tz: "Asia/Jerusalem" },
  { id: "casablanca", name: "الدار البيضاء", city: "Casablanca", country: "Morocco", method: 21, lat: 33.5945144, lng: -7.6200284, tz: "Africa/Casablanca" },
  { id: "algiers", name: "الجزائر", city: "Algiers", country: "Algeria", method: 19, lat: 36.7729333, lng: 3.0588445, tz: "Africa/Algiers" },
  { id: "tunis", name: "تونس", city: "Tunis", country: "Tunisia", method: 18, lat: 36.8002068, lng: 10.1857757, tz: "Africa/Tunis" },
  { id: "london", name: "لندن", city: "London", country: "United Kingdom", method: 15, lat: 51.5074456, lng: -0.1277653, tz: "Europe/London", school: 1 },
  { id: "new-york", name: "نيويورك", city: "New York", country: "United States", method: 2, lat: 40.7127281, lng: -74.0060152, tz: "America/New_York" },
  { id: "toronto", name: "تورونتو", city: "Toronto", country: "Canada", method: 2, lat: 43.6534817, lng: -79.3839347, tz: "America/Toronto" },
  { id: "paris", name: "باريس", city: "Paris", country: "France", method: 12, lat: 48.8534951, lng: 2.3483915, tz: "Europe/Paris" },
  { id: "istanbul", name: "إسطنبول", city: "Istanbul", country: "Türkiye", method: 13, lat: 41.006381, lng: 28.9758715, tz: "Europe/Istanbul", school: 1 },
  { id: "kuala-lumpur", name: "كوالالمبور", city: "Kuala Lumpur", country: "Malaysia", method: 17, lat: 3.1516964, lng: 101.6942371, tz: "Asia/Kuala_Lumpur" },
  { id: "rabat", name: "الرباط", city: "Rabat", country: "Morocco", method: 21, lat: 34.0218454, lng: -6.8408929, tz: "Africa/Casablanca" },
  { id: "oran", name: "وهران", city: "Oran", country: "Algeria", method: 19, lat: 35.7044415, lng: -0.6502981, tz: "Africa/Algiers" },
  { id: "khartoum", name: "الخرطوم", city: "Khartoum", country: "Sudan", method: 5, lat: 15.5635972, lng: 32.5349123, tz: "Africa/Khartoum" },
  { id: "gaza", name: "غزة", city: "Gaza", country: "Palestine", method: 5, lat: 31.5220547, lng: 34.451318, tz: "Asia/Gaza" },
  { id: "tanta", name: "طنطا", city: "Tanta", country: "Egypt", method: 5, lat: 30.7833666, lng: 30.9982536, tz: "Africa/Cairo" }
];
SAKINA.PRAYERS = [
  { k: "Fajr", n: "الفجر" }, { k: "Sunrise", n: "الشروق", minor: true }, { k: "Dhuhr", n: "الظهر" },
  { k: "Asr", n: "العصر" }, { k: "Maghrib", n: "المغرب" }, { k: "Isha", n: "العشاء" }
];