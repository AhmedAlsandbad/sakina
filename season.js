"use strict";
/* Seasons (Mo, Dec 23 «اعملهم كلهم»): Rajab, Sha'ban, Ramadan and the rest of
   the Hijri year by the Umm al-Qura calendar (same as the Ramadan card).
   - window.SakinaSeason: Hijri date, next sunnah fasting day, Ramadan start.
   - Adhkar tab (#v-adhkar): a season card with an authentic text and its
     source, «صيام الأيام دي», the Ramadan countdown and the theme switch.
   - Home (#ramadanHome): tonight's moon and the next fasting day.
   - /ramadan/ (#ramadanApp): a large countdown with a crescent and a
     «استعد لرمضان» checklist kept on this device.
   - The Ramadan theme (html.sakina-ramadan-theme) from 15 Sha'ban to 3
     Shawwal, unless switched off (sakina:ramadanTheme = "off").
   Only sahih or hasan hadith, each with its source. Preview: ?today=YYYY-MM-DD
   moves «today» for this tab; ?theme=ramadan|off forces the theme. */
(function () {
  if (window.SakinaSeason) return;
  var EN = document.documentElement.lang === "en";
  var T = function (a, e) { return EN ? e : a; };
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ard = function (s) { return EN ? String(s) : String(s).replace(/\d/g, function (d) { return AR[d]; }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("sakina:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("sakina:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var track = function (n, p) { try { if (window.gtag) window.gtag("event", n, p || {}); } catch (e) {} };

  /* ---------- dates ---------- */
  var qs = new URLSearchParams(location.search);
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(qs.get("today") || "")) sessionStorage.setItem("sakina:today", qs.get("today"));
    if (qs.get("theme")) sessionStorage.setItem("sakina:themeForce", qs.get("theme"));
  } catch (e) {}
  function now() {
    var o = null; try { o = sessionStorage.getItem("sakina:today"); } catch (e) {}
    if (!o) return new Date();
    var d = new Date(), p = o.split("-");
    d.setFullYear(+p[0], +p[1] - 1, +p[2]); return d;
  }
  var HF = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric", month: "numeric", day: "numeric" });
  function hijri(date) {
    var o = {}; HF.formatToParts(date).forEach(function (x) { if (x.type !== "literal") o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day };
  }
  var noon = function (d) { var x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
  var addDays = function (d, n) { var x = noon(d); x.setDate(x.getDate() + n); return x; };
  var MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"];
  var MONTHS_EN = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Akhir", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  var DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var hijriText = function (h) { return EN ? h.d + " " + MONTHS_EN[h.m - 1] + " " + h.y + " AH" : ard(h.d) + " " + MONTHS[h.m - 1] + " " + ard(h.y) + " هـ"; };
  var gregText = function (d) { return d.toLocaleDateString(EN ? "en-GB" : "ar-EG-u-nu-arab", { weekday: "long", day: "numeric", month: "long" }); };

  /* ---------- fasting ---------- */
  var REASONS = {
    white: T("من الأيام البيض", "one of the White Days"),
    mon: T("يوم اثنين", "a Monday"), thu: T("يوم خميس", "a Thursday"),
    arafah: T("يوم عرفة", "the Day of Arafah"), tasua: T("يوم تاسوعاء", "the 9th of Muharram"), ashura: T("يوم عاشوراء", "the Day of Ashura")
  };
  var FAST_TEXT = {
    white: ["«إذا صمتَ من الشهر ثلاثة أيام فصم ثلاث عشرة، وأربع عشرة، وخمس عشرة»", "سنن الترمذي ٧٦١ وحسّنه، وسنن النسائي ٢٤٢٤"],
    mon: ["«تُعرض الأعمال يوم الاثنين والخميس، فأحب أن يُعرض عملي وأنا صائم»", "سنن الترمذي ٧٤٧"],
    arafah: ["«صيام يوم عرفة أحتسب على الله أن يكفّر السنة التي قبله والسنة التي بعده»", "صحيح مسلم ١١٦٢"],
    ashura: ["«صيام يوم عاشوراء أحتسب على الله أن يكفّر السنة التي قبله»", "صحيح مسلم ١١٦٢"]
  };
  FAST_TEXT.thu = FAST_TEXT.mon; FAST_TEXT.tasua = ["«لئن بقيتُ إلى قابل لأصومنّ التاسع»", "صحيح مسلم ١١٣٤"];
  /* Days on which no voluntary fast is suggested: the two Eids, the days of
     Tashreeq, and the last two days of Sha'ban (Bukhari 1914 / Muslim 1082:
     do not precede Ramadan by a day or two). Ramadan itself is obligatory. */
  function fastReasons(date) {
    var h = hijri(date), wd = date.getDay(), r = [];
    if (h.m === 9) return null;
    if ((h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13) || (h.m === 8 && h.d >= 29)) return [];
    if (h.m === 12 && h.d === 9) r.push("arafah");
    if (h.m === 1 && h.d === 9) r.push("tasua");
    if (h.m === 1 && h.d === 10) r.push("ashura");
    if (h.d >= 13 && h.d <= 15) r.push("white");
    if (wd === 1) r.push("mon");
    if (wd === 4) r.push("thu");
    return r;
  }
  function nextFast(from, shift) {
    /* offset counts days from today: shift is how far `from` is past today */
    shift = shift || 0;
    for (var i = 0; i < 12; i++) {
      var d = addDays(from, i), r = fastReasons(d);
      if (r === null) return { ramadan: true, offset: i + shift, date: d };
      if (r.length) return { offset: i + shift, date: d, h: hijri(d), reasons: r };
    }
    return null;
  }
  function dayWord(f) {
    if (f.offset === 0) return T("النهارده", "Today");
    if (f.offset === 1) return T("بكرة", "Tomorrow");
    return EN ? DAYS_EN[f.date.getDay()] : "يوم " + DAYS[f.date.getDay()];
  }
  function fastLine(f) {
    var parts = f.reasons.map(function (k) { return REASONS[k]; });
    var when = dayWord(f) + (f.offset <= 1 ? " " + (EN ? DAYS_EN[f.date.getDay()] : DAYS[f.date.getDay()]) : "") + " " + (EN ? f.h.d + " " + MONTHS_EN[f.h.m - 1] : ard(f.h.d) + " " + MONTHS[f.h.m - 1]);
    return when + T(": ", ": ") + parts.join(T("، و", ", and "));
  }

  /* ---------- Ramadan ---------- */
  function ramadanInfo(at) {
    var t = at || now(), h = hijri(t);
    if (h.m === 9) return { inRamadan: true, day: h.d, h: h };
    for (var i = 1; i < 400; i++) {
      var d = addDays(t, i);
      if (hijri(d).m === 9) { var start = new Date(d); start.setHours(0, 0, 0, 0); return { start: start, days: i, h: h }; }
    }
    return null;
  }
  /* Dec 25 (design plan): tonight's moon, drawn from the Hijri day. Before Ramadan it is the real moon of
     this month; in Ramadan it is the crescent that grows night by night. Lit side right while waxing. */
  function moon(day, size) {
    var p = Math.max(0.06, Math.min(0.94, day / 29.53)) * 2 * Math.PI, k = Math.cos(p), rx = (Math.abs(k) * 20).toFixed(2), wax = p < Math.PI;
    var d = "M24 4A20 20 0 0 " + (wax ? 1 : 0) + " 24 44A" + rx + " 20 0 0 " + (wax ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)) + " 24 4Z";
    return '<svg class="sakina-moon" viewBox="0 0 48 48" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<circle class="sakina-moon-dark" cx="24" cy="24" r="20"/><path class="sakina-moon-lit" d="' + d + '"/>' +
      '<circle class="sakina-moon-rim" cx="24" cy="24" r="20"/></svg>';
  }
  function countdownParts(info) {
    var ms = Math.max(0, info.start.getTime() - now().getTime());
    var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
    return { d: d, h: h, m: m };
  }

  /* ---------- theme ---------- */
  function themeWindow(h) { return (h.m === 8 && h.d >= 15) || h.m === 9 || (h.m === 10 && h.d <= 3); }
  function applyTheme() {
    var f = ""; try { f = sessionStorage.getItem("sakina:themeForce") || ""; } catch (e) {}
    var on = f === "ramadan" || (f !== "off" && themeWindow(hijri(now())) && store.get("ramadanTheme", "on") !== "off");
    document.documentElement.classList.toggle("sakina-ramadan-theme", on);
    if (on && !document.querySelector(".sakina-lantern")) {
      var hd = document.querySelector("header.top .brand, header.top a[href='/'], header.top a[href='/en/']");
      if (hd) {
        var l = document.createElement("span");
        l.className = "sakina-lantern"; l.setAttribute("aria-hidden", "true");
        l.innerHTML = '<svg viewBox="0 0 24 40" width="14" height="24"><path d="M12 0v6" stroke="currentColor" stroke-width="1.2"/><path d="M8 8h8l2 4v14l-2 4H8l-2-4V12z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 13c2 2.5 2 5.5 0 8-2-2.5-2-5.5 0-8z" fill="currentColor"/><path d="M9 32h6l-1 4h-4z" fill="currentColor" fill-opacity=".5"/></svg>';
        hd.appendChild(l);
      }
    }
    return on;
  }
  function themeAvailable() { return themeWindow(hijri(now())); }
  function setTheme(on) { store.set("ramadanTheme", on ? "on" : "off"); try { sessionStorage.removeItem("sakina:themeForce"); } catch (e) {} applyTheme(); track("ramadan_theme", { on: on }); }

  /* ---------- season texts (Arabic) ---------- */
  function season(h) {
    var m = h.m, d = h.d;
    if (m === 7) return { title: "شهر رجب من الأشهر الحُرُم", q: "﴿إِنَّ عِدَّةَ الشُّهُورِ عِندَ اللَّهِ اثْنَا عَشَرَ شَهْرًا فِي كِتَابِ اللَّهِ يَوْمَ خَلَقَ السَّمَاوَاتِ وَالْأَرْضَ مِنْهَا أَرْبَعَةٌ حُرُمٌ ۚ ... فَلَا تَظْلِمُوا فِيهِنَّ أَنفُسَكُمْ﴾", src: "التوبة ٣٦، والأربعة: ذو القعدة وذو الحجة والمحرم ورجب (البخاري ٤٦٦٢ ومسلم ١٦٧٩)", tip: "وقت مناسب تبدأ فيه صيام الاثنين والخميس والأيام البيض، فتدخل رمضان متعوّدًا." };
    if (m === 8 && d >= 29) return { title: "آخر أيام شعبان", q: "«لا يتقدّمنّ أحدكم رمضان بصوم يوم أو يومين، إلا أن يكون رجل كان يصوم صومه فليصم ذلك اليوم»", src: "صحيح البخاري ١٩١٤ وصحيح مسلم ١٠٨٢", tip: "تابع إعلان رؤية الهلال في بلدك، وجهّز خطة ختمتك." };
    if (m === 8 && d >= 15) return { title: "النصف الثاني من شعبان: استعد لرمضان", q: "قالت عائشة رضي الله عنها: «كان يكون عليّ الصوم من رمضان، فما أستطيع أن أقضي إلا في شعبان»", src: "صحيح البخاري ١٩٥٠ وصحيح مسلم ١١٤٦", tip: "لو عليك أيام من رمضان اللي فات، ده وقت قضائها." };
    if (m === 8) return { title: "شهر شعبان", q: "«ذلك شهر يغفل الناس عنه بين رجب ورمضان، وهو شهر تُرفع فيه الأعمال إلى رب العالمين، فأحب أن يُرفع عملي وأنا صائم»", src: "سنن النسائي ٢٣٥٧ وحسّنه الألباني، وعن عائشة: ما رأيته أكثر صيامًا منه في شعبان (البخاري ١٩٦٩ ومسلم ١١٥٦)", tip: "أكثِر من الصيام فيه قدر ما تستطيع، وابدأ وِردك من القرآن من الآن." };
    if (m === 9 && d >= 20) return { title: "العشر الأواخر من رمضان", q: "«كان رسول الله ﷺ إذا دخل العشر شدّ مئزره، وأحيا ليله، وأيقظ أهله»", src: "صحيح البخاري ٢٠٢٤ وصحيح مسلم ١١٧٤", tip: "ومن دعاء ليلة القدر: «اللهم إنك عفوّ تحب العفو فاعفُ عني» (الترمذي ٣٥١٣ وصححه)." };
    if (m === 9) return { title: "رمضان كريم", q: "«من صام رمضان إيمانًا واحتسابًا غُفر له ما تقدّم من ذنبه»", src: "صحيح البخاري ٣٨ وصحيح مسلم ٧٦٠", tip: "وِرد اليوم في خطة الختمة، ومواعيد السحور والإفطار في صفحة رمضان." };
    if (m === 10 && d <= 3) return { title: "عيد مبارك، تقبّل الله منا ومنكم", q: "«من صام رمضان ثم أتبعه ستًّا من شوال كان كصيام الدهر»", src: "صحيح مسلم ١١٦٤", tip: "صيام يوم العيد لا يجوز، وتبدأ الست من بعده." };
    if (m === 10) return { title: "ست من شوال", q: "«من صام رمضان ثم أتبعه ستًّا من شوال كان كصيام الدهر»", src: "صحيح مسلم ١١٦٤", tip: "" };
    if (m === 11) return { title: "ذو القعدة من الأشهر الحُرُم", q: "﴿فَلَا تَظْلِمُوا فِيهِنَّ أَنفُسَكُمْ﴾", src: "التوبة ٣٦، والأربعة: ذو القعدة وذو الحجة والمحرم ورجب (البخاري ٤٦٦٢ ومسلم ١٦٧٩)", tip: "" };
    if (m === 12 && d <= 9) return { title: "العشر الأوائل من ذي الحجة", q: "«ما من أيام العمل الصالح فيهن أحب إلى الله من هذه الأيام العشر»", src: "سنن الترمذي ٧٥٧ وصححه، وأصله في البخاري ٩٦٩", tip: "ويوم عرفة صيامه يكفّر سنتين (مسلم ١١٦٢)." };
    if (m === 12 && d <= 13) return { title: "أيام العيد والتشريق", q: "«أيام التشريق أيام أكل وشرب وذكر لله»", src: "صحيح مسلم ١١٤١", tip: "" };
    if (m === 1) return { title: "شهر الله المحرم", q: "«أفضل الصيام بعد رمضان شهر الله المحرم»", src: "صحيح مسلم ١١٦٣", tip: "ويوم عاشوراء صيامه يكفّر السنة التي قبله (مسلم ١١٦٢)." };
    return null;
  }

  var CD_ART = '<svg class="cd-art" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="M33 5a8 8 0 1 0 6 13a6.4 6.4 0 1 1-6-13z" fill="currentColor" opacity=".9"/><path d="M15 2v6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M11 11h8l1.6 3H9.4z" fill="currentColor"/><path d="M10 14h10l-.8 14H10.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.4 17.5h5.2M12.6 21h4.8M12.8 24.5h4.4" stroke="currentColor" stroke-width=".9" opacity=".55"/><ellipse class="cd-flame" cx="15" cy="21" rx="2.2" ry="3.2" fill="#ffcf7a" opacity=".85"/><path d="M10.6 28h8.8l-1.4 3h-6z" fill="currentColor"/><circle cx="15" cy="33" r="1.1" fill="currentColor"/><circle cx="27" cy="27" r=".9" fill="currentColor" opacity=".6"/><circle cx="37" cy="31" r=".7" fill="currentColor" opacity=".45"/></svg>';

  /* ---------- adhkar tab card (Arabic app) ---------- */
  function seasonCard() {
    var host = document.getElementById("v-adhkar");
    if (!host || EN) return;
    /* row 77: drawn again (a new day, the theme button), the card keeps any «اقرأ المزيد» that was open */
    var old = document.getElementById("seasonCard"), wasOpen = old ? [].map.call(old.querySelectorAll("details"), function (d) { return d.open; }) : [];
    if (old) old.remove();
    var t = now(), h = hijri(t), s = season(h), today = fastReasons(noon(t)), next = nextFast(addDays(t, 1), 1), info = ramadanInfo(t);
    var html = '<div class="sc-top"><span class="sc-chip">' + (s ? "موسم" : "اليوم") + '</span><span class="sc-date">' + hijriText(h) + '</span></div>';
    /* Dec 27 (row 50): the card is compact so the adhkar come first. The title and the Ramadan countdown stay in view;
       the ayah or hadith, its source, the tip and the fasting days open under «اقرأ المزيد», unchanged. */
    if (s) html += '<h3 class="sc-title">' + esc(s.title) + '</h3>';
    var more = s ? '<p class="sc-q">' + esc(s.q) + '</p><p class="sc-src">' + esc(s.src) + '</p>' + (s.tip ? '<p class="sc-tip">' + esc(s.tip) + '</p>' : "") : "";
    var lines = [];
    if (today === null) lines.push("<b>النهارده " + ard(h.d) + " رمضان</b>: صيام الفريضة، تقبّل الله.");
    else {
      if (today.length) lines.push("<b>" + esc(fastLine({ offset: 0, date: noon(t), h: h, reasons: today })) + "</b>");
      if (next && !next.ramadan) lines.push((today.length ? "واللي بعده " : "") + esc(fastLine(next)));
      else if (next && next.ramadan) lines.push("رمضان يبدأ " + esc(dayWord(next)) + " بإذن الله.");
    }
    var key = today && today.length ? today[0] : next && next.reasons ? next.reasons[0] : "";
    if (lines.length) {
      html += (s ? '<details class="sc-more"><summary><span>اقرأ المزيد</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16"><path d="m6 9 6 6 6-6"/></svg></summary>' + more : "") + '<details class="sc-fast"><summary><h4>صيام الأيام دي</h4><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16"><path d="m6 9 6 6 6-6"/></svg></summary>' + lines.map(function (l) { return "<p>" + l + "</p>"; }).join("");
      if (key && FAST_TEXT[key]) html += '<p class="sc-q sm">' + esc(FAST_TEXT[key][0]) + '</p><p class="sc-src">' + esc(FAST_TEXT[key][1]) + "</p>";
      html += "</details>" + (s ? "</details>" : "");
    } else if (s) html += '<details class="sc-more"><summary><span>اقرأ المزيد</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16"><path d="m6 9 6 6 6-6"/></svg></summary>' + more + "</details>";
    var acts = [];
    /* Dec 27 (row 51): the countdown looks like Ramadan: a small lantern and crescent, and the number in large gold */
    if (info && info.days) acts.push('<a class="sc-act sc-cd" href="/ramadan/">' + CD_ART + '<span class="cd-tx"><small>رمضان بعد</small><b><span class="cd-n">' + ard(info.days) + "</span> " + (info.days <= 10 ? "أيام" : "يومًا") + '</b></span><span class="cd-go" aria-hidden="true">‹</span></a>');
    else if (info && info.inRamadan) acts.push('<a class="sc-act" href="/ramadan/">صفحة رمضان: الإمساكية والختمة</a>');
    if (window.SakinaReminders && window.SakinaReminders.showSettings) acts.push('<button type="button" class="sc-act" data-sc-remind>تذكير بالصيام</button>');
    if (themeAvailable()) acts.push('<button type="button" class="sc-act" data-sc-theme>' + (document.documentElement.classList.contains("sakina-ramadan-theme") ? "إيقاف ثيم رمضان" : "تشغيل ثيم رمضان") + "</button>");
    if (acts.length) html += '<div class="sc-acts">' + acts.join("") + "</div>";
    var el = document.createElement("section");
    el.id = "seasonCard"; el.className = "season-card"; el.setAttribute("aria-label", s ? s.title : "صيام الأيام دي");
    el.innerHTML = html;
    [].forEach.call(el.querySelectorAll("details"), function (d, i) { if (wasOpen[i]) d.open = true; });
    /* Dec 30 (row 133) and Dec 31 (row 155, his notes): the choice of the set, then the season whole on the first screen, then the adhkar */
    var more = host.querySelector(".adh-disclosure>#aStrip") || host.querySelector(".adh-disclosure>#adhContent") || host.querySelector(".adh-disclosure>.adh-more");
    if (more) more.parentNode.insertBefore(el, more); else host.insertBefore(el, host.firstElementChild);
    el.addEventListener("click", function (e) {
      if (e.target.closest("[data-sc-remind]")) { track("season_remind_open"); window.SakinaReminders.showSettings(); }
      else if (e.target.closest("[data-sc-theme]")) { setTheme(!document.documentElement.classList.contains("sakina-ramadan-theme")); seasonCard(); }
    });
  }

  /* ---------- home card ---------- */
  function homeCard() {
    var el = document.getElementById("ramadanHome"); if (!el || el.hidden || EN) return;
    var t = now(), info = ramadanInfo(t), moonEl = el.querySelector(".rh-moon"), small = el.querySelector(".rh-tx small");
    if (!el.dataset.rio && "IntersectionObserver" in window) { el.dataset.rio = "1"; new IntersectionObserver(function (es) { el.classList.toggle("rh-off", !es[0].isIntersecting); if (es[0].isIntersecting) el.classList.add("rh-in"); }).observe(el); }
    if (info && info.days && moonEl && !moonEl.querySelector(".sakina-moon")) moonEl.innerHTML = moon(info.h.d, 30);
    if (!small) return;
    var today = fastReasons(noon(t)), next = nextFast(t);
    /* Ramadan (Dec 25): the card's small line counts down to iftar, then to suhoor's end, from the
       day's prayer times on the home sky (tabular figures, so it doesn't shift as it ticks). */
    if (info && info.inRamadan) {
      var line2 = function () {
        var hp = document.getElementById("hubPrayers"); if (!hp) return;
        var cell = function (k) { var e = hp.querySelector('.hp[data-p="' + k + '"]'); return e && e.dataset.t ? { t: e.dataset.t, at: (e.querySelector("span") || {}).textContent || "" } : null; };
        var mins = function (x) { var m = /^(\d{1,2}):(\d{2})/.exec(x || ""); return m ? +m[1] * 60 + +m[2] : null; };
        var mg = cell("Maghrib"), fj = cell("Fajr"); if (!mg || !fj) return;
        var n = parseFloat(hp.dataset.now); if (isNaN(n)) { var d0 = new Date(); n = d0.getHours() * 60 + d0.getMinutes(); }
        var M = mins(mg.t), F = mins(fj.t), left = function (m) { m = Math.max(0, Math.round(m)); var hh = Math.floor(m / 60), mm = m % 60; return (hh ? ard(hh) + " س " : "") + ard(mm) + " د"; };
        var txt = n < F ? "الإمساك " + fj.at + " · باقي " + left(F - n) : n < M ? "الإفطار " + mg.at + " · باقي " + left(M - n) : "السحور حتى " + fj.at + " · تقبّل الله صيامك";
        if (small.textContent !== txt) small.textContent = txt;
      };
      line2();
      if (!el.dataset.rtick) { el.dataset.rtick = "1"; setInterval(function () { if (!document.hidden) line2(); }, 30000);
        var hp0 = document.getElementById("hubPrayers"); if (hp0) new MutationObserver(line2).observe(hp0, { subtree: true, attributes: true, attributeFilter: ["data-t"] }); }
      return;
    }
    if (info && info.days) {
      var line = "متوقع " + gregText(info.start);
      if (today && today.length) line += " · النهارده صيام سنة";
      else if (next && next.offset === 1 && next.reasons) line += " · بكرة صيام سنة";
      small.textContent = line;
    }
  }

  /* ---------- /ramadan/ page ---------- */
  var PREP = [
    ["qada", T("قضاء الأيام اللي عليّ من رمضان اللي فات", "Make up any fasts I owe from last Ramadan")],
    ["habit", T("صيام الاثنين والخميس للتعوّد", "Fast Mondays and Thursdays to get used to it")],
    ["wird", T("ورد يومي من القرآن من الآن", "A daily Quran portion from now"), "/weekly-wird/"],
    ["plan", T("اختيار خطة ختمة رمضان", "Choose a Ramadan khatma plan"), "#rmPlan"],
    ["remind", T("تشغيل تنبيهات الصيام والسحور", "Turn on fasting and suhoor reminders")]
  ];
  function ramadanPage() {
    var root = document.getElementById("ramadanApp"), box = document.getElementById("rmCountdown");
    if (!root || (box && box.dataset.on)) return;
    var info = ramadanInfo(), head = root.querySelector("h1") ? root.querySelector("h1").closest("div") || root.firstElementChild : root.firstElementChild;
    /* row 87 (Dec 27): the page now carries both sections empty, with their room kept, so filling them moves nothing */
    if (!box) {
      box = document.createElement("section");
      box.id = "rmCountdown"; box.className = "sakina-cd";
      var anchor = head && head.parentNode === root ? head.nextSibling : root.firstElementChild;
      root.insertBefore(box, anchor);
    }
    box.dataset.on = "1";
    /* Row 22 (his notes, Dec 26): the page wears Ramadan from top to bottom (ui-part2.css, html.rm-page). The hero is
       the home card's own scene (one string, one crescent, one lantern) instead of the moon disc, and the count is the
       same single number the home card shows (calendar days to 1 Ramadan, Umm al-Qura). */
    document.documentElement.classList.add("rm-page");
    var ART = '<div class="sakina-cd-art rh-art" aria-hidden="true"><svg viewBox="0 0 80 84" width="80" height="84"><defs><radialGradient id="cdGlow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><radialGradient id="cdMoonGlow"><stop offset="0" stop-color="#ffe7b0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe7b0" stop-opacity="0"/></radialGradient></defs><g class="rh-moonset"><path class="rh-str" d="M22 0V11"/><circle class="rh-mglow" cx="22" cy="24" r="16" fill="url(#cdMoonGlow)"/><path class="rh-hilal" d="M24.5 12.5a11.5 11.5 0 1 0 8.6 18.6A9.6 9.6 0 1 1 24.5 12.5z"/></g><path class="rh-star s1" d="M38 9l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/><path class="rh-star s2" d="M12 48l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><g class="rh-lantern"><path class="rh-str" d="M54 0V15"/><circle class="rh-glow" cx="54" cy="36" r="21" fill="url(#cdGlow)"/><circle class="rh-metal-l" cx="54" cy="16.5" r="2"/><path class="rh-metal" d="M47 23h14l-2.8-4.6h-8.4z"/><path class="rh-glass" d="M46.5 24.5h15l2.4 11-2.4 12h-15l-2.4-12z"/><path class="rh-flame" d="M54 31.5c2.2 2.6 2.6 5 1.1 6.6-.6.6-1.4.9-2.2.9s-1.6-.3-2.2-.9c-1.5-1.6-1.1-4 1.1-6.6l1.1-1.3z"/><path class="rh-frame" d="M46.5 24.5h15l2.4 11-2.4 12h-15l-2.4-12zM50.6 24.5v23M57.4 24.5v23M44.1 35.5h19.8"/><path class="rh-metal" d="M47 49h14l-3 4.4h-8zM54 53.4v4.6"/><circle class="rh-metal-l" cx="54" cy="59.4" r="1.4"/></g></svg></div>';
    function paint() {
      info = ramadanInfo();
      if (!info) { box.hidden = true; return; }
      var h = info.h, key = (info.inRamadan ? "r" : "c") + h.m + "-" + h.d;
      document.documentElement.classList.toggle("rm-now", !!info.inRamadan);
      if (box.dataset.key === key) return;
      var tx;
      if (info.inRamadan) {
        tx = '<b class="sakina-cd-big">' + T("اليوم <span class=\"rh-n\">" + ard(info.day) + "</span> من رمضان", "Day <span class=\"rh-n\">" + info.day + "</span> of Ramadan") + "</b><span>" + T("رمضان كريم، تقبّل الله منا ومنكم", "Ramadan Kareem, may Allah accept from us and you") + "</span>";
      } else {
        var n = info.days;
        tx = '<span class="sakina-cd-k">' + T("العد التنازلي لرمضان ١٤٤٨", "Countdown to Ramadan 1448") + '</span><b class="sakina-cd-big">' +
          (n === 1 ? T("رمضان يبدأ غدًا بإذن الله", "Ramadan starts tomorrow, God willing") :
            T("رمضان بعد <span class=\"rh-n\">" + ard(n) + "</span>" + (n <= 10 ? " أيام" : " يومًا") + " بإذن الله", "Ramadan in <span class=\"rh-n\">" + n + "</span> days, God willing")) + "</b><span>" +
          T("متوقع " + gregText(info.start) + " بحسب تقويم أم القرى، والبداية المؤكدة بثبوت الرؤية", "Expected " + gregText(info.start) + " by the Umm al-Qura calendar; the start is confirmed by the moon sighting") + "</span>";
      }
      box.innerHTML = ART + '<div class="sakina-cd-tx">' + tx + "</div>";
      box.dataset.key = key;
    }
    paint(); setInterval(paint, 30000);

    var plan = root.querySelector("[aria-label='عدد الختمات'], [role='group']");
    var planSec = plan && plan.closest("section, div"); if (planSec && !planSec.id) planSec.id = "rmPlan";
    var done = store.get("ramadanPrep", {});
    var prep = document.getElementById("rmPrep"), made = !prep;
    if (made) { prep = document.createElement("section"); prep.className = "sakina-prep"; prep.id = "rmPrep"; }
    prep.innerHTML = "<h2>" + T("استعد لرمضان", "Get ready for Ramadan") + '</h2><p class="sakina-prep-sub">' + T("علّم على اللي خلصته، ويتحفظ على جهازك بس.", "Tick what you have done; it stays on this device only.") + "</p><ul>" +
      PREP.map(function (x) {
        return '<li><button type="button" class="sakina-prep-item" data-prep="' + x[0] + '" aria-pressed="' + (!!done[x[0]]) + '"><span class="sakina-prep-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>' + esc(x[1]) + "</span></button>" +
          (x[2] ? '<a class="sakina-prep-go" href="' + x[2] + '">' + T("افتح", "Open") + "</a>" : x[0] === "remind" ? '<button type="button" class="sakina-prep-go" data-prep-remind>' + T("التنبيهات", "Reminders") + "</button>" : "") + "</li>";
      }).join("") + "</ul>" + (themeAvailable() ? '<button type="button" class="sakina-prep-theme" data-prep-theme>' + (document.documentElement.classList.contains("sakina-ramadan-theme") ? T("إيقاف ثيم رمضان", "Turn off the Ramadan theme") : T("تشغيل ثيم رمضان", "Turn on the Ramadan theme")) + "</button>" : "");
    if (made) box.insertAdjacentElement("afterend", prep);
    box.classList.remove("rm-ph"); prep.classList.remove("rm-ph");
    prep.addEventListener("click", function (e) {
      var b = e.target.closest("[data-prep]");
      if (b) { var k = b.dataset.prep; done[k] = !done[k]; store.set("ramadanPrep", done); b.setAttribute("aria-pressed", String(!!done[k])); track("ramadan_prep", { item: k, done: !!done[k] }); return; }
      if (e.target.closest("[data-prep-remind]")) { if (window.SakinaReminders && window.SakinaReminders.showSettings) window.SakinaReminders.showSettings(); else { var bell = document.querySelector("[aria-label*='تنبيهات'], [aria-label*='eminders']"); if (bell) bell.click(); } return; }
      var th = e.target.closest("[data-prep-theme]");
      if (th) { setTheme(!document.documentElement.classList.contains("sakina-ramadan-theme")); th.textContent = document.documentElement.classList.contains("sakina-ramadan-theme") ? T("إيقاف ثيم رمضان", "Turn off the Ramadan theme") : T("تشغيل ثيم رمضان", "Turn on the Ramadan theme"); }
    });
  }

  window.SakinaSeason = { hijri: hijri, now: now, fastReasons: fastReasons, nextFast: nextFast, ramadanInfo: ramadanInfo, season: season, applyTheme: applyTheme, setTheme: setTheme };

  /* Row 77 (Dec 30): a page left open across midnight, or brought back from the background on a new day,
     refreshes the Hijri date, the Ramadan countdown and the fasting line. An open «اقرأ المزيد» stays open. */
  /* the days on the «رمضان» shortcut, in Rajab and Sha'ban only (row 160) */
  function ramadanTile() {
    var tile = document.getElementById("rmTile"); if (!tile) return;
    var h = hijri(now()), info = ramadanInfo(now()), n = (h.m === 7 || h.m === 8) && info ? info.days : 0;
    tile.hidden = !n; tile.textContent = n ? (n === 1 ? "غدًا" : n === 2 ? "يومان" : ard(n) + (n <= 10 ? " أيام" : " يومًا")) : "";
  }
  try { ramadanTile(); } catch (e) {}
  function homeTitle() {
    var el = document.getElementById("ramadanHome"), t = document.getElementById("ramadanHomeTitle"); if (!el || !t || EN) return;
    var h = hijri(now()), info = ramadanInfo(now());
    if (h.m === 9) { t.textContent = "رمضان كريم · اليوم " + ard(h.d) + " من رمضان"; el.classList.remove("rh-count"); el.hidden = false; return; }
    if (h.m === 10 && h.d <= 3) { t.textContent = "عيد مبارك، تقبّل الله منا ومنكم"; el.classList.remove("rh-count"); el.hidden = false; return; }
    if ((h.m !== 7 && h.m !== 8) || !info || !info.days) { el.hidden = true; return; }
    if (info.days === 1) t.textContent = "رمضان يبدأ غدًا بإذن الله";
    else { t.textContent = ""; var nb = document.createElement("span"); nb.className = "rh-n"; nb.textContent = ard(info.days); t.append("رمضان بعد ", nb, (info.days <= 10 ? " أيام" : " يومًا") + " بإذن الله"); }
    el.classList.add("rh-count"); el.hidden = false;
  }
  var dayKey = function () { var d = now(), k = d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(), tz;
    /* the home date follows the chosen city's clock, so its midnight counts too */
    try { tz = JSON.parse(localStorage.getItem("sakina:cityTz") || "null") || undefined; if (tz) k += "|" + new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d); } catch (e) {}
    return k; }, lastDay = dayKey();
  function newDay() {
    var k = dayKey(); if (k === lastDay) return; lastDay = k;
    try { ramadanTile(); homeTitle(); homeCard(); } catch (e) {}
    if (document.getElementById("seasonCard")) seasonCard();
    try { document.dispatchEvent(new CustomEvent("sakina:newday")); } catch (e) {}
  }
  setInterval(function () { if (!document.hidden) newDay(); }, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) newDay(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) newDay(); });

  function init() {
    applyTheme();
    homeCard();
    seasonCard();
    ramadanPage();
    // reminders.js can arrive after this file: add the button once it is there
    if (document.getElementById("v-adhkar") && !(window.SakinaReminders && window.SakinaReminders.showSettings)) {
      var tries = 0, iv = setInterval(function () { tries++; if (window.SakinaReminders && window.SakinaReminders.showSettings) { clearInterval(iv); seasonCard(); } else if (tries > 20) clearInterval(iv); }, 1000);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})();
