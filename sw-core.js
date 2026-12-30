// Sakina Quran service worker: app shell, Web Push and reminder checks.
const V = "sakina-fece4ae0";
// Runtime and font caches keep their names across releases so a deploy does not wipe them.
const RT = "sakina-rt";
const RT_MAX = 150;
const FONTS = "sakina-fonts";
const FONTS_MAX = 40;
// Mushaf page images: never precached (604 pages); runtime cache-first, capped.
const MUSHAF = "sakina-mushaf";
const MUSHAF_MAX = 60;
const PREF_CACHE = "sakina-reminders-v1";
const PREF_URL = "/__sakina/reminder-settings";
const STATE_URL = "/__sakina/reminder-state";
const SHELL = [
  "/",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/offline.html",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app.bundle.css?v=573d2cde",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo.bundle.css?v=3ee9f74a",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/ui-part2.css?v=32155344",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/data.js?v=bab79372",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app.js?v=c0fceba0",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app-core.js?v=8a5e97c4",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app-loader.js?v=8613db5f",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo.js?v=43dbe0e5",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo-core.js?v=9af6d1fe",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/analytics.js?v=88539d42", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/appearance.js?v=96486945",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/pwa.js?v=9d835665",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/reminders.js?v=e054a26b",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/push-config.js?v=15781e39",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/fonts/readex-pro-400-arabic.woff2?v=60d93182",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/fonts/aref-ruqaa-700-arabic-subset.woff2?v=e5b682b4",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/manifest.webmanifest",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon.svg?v=7",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/favicon.svg?v=5",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png?v=7"
];

// Install-time icons (icon-512, maskable, apple-touch) are deliberately not precached:
// the browser fetches them from the manifest / link tags when installing, so precaching
// them only taxed every deploy. icon-192 stays for push notifications, at the same
// versioned URL the manifest uses so both share one cache entry.

// Entries without which the offline shell is incoherent (documents, the CSS every page
// needs, and the boot-chain JS). If one of these cannot be precached, install fails and
// the previous worker keeps serving its coherent shell. Everything else in SHELL
// (fonts, icons, analytics, reminders, enhancements) degrades gracefully: a failure is
// logged, install still succeeds, and the runtime cache fills the gap on next use.
const CRITICAL_PATHS = new Set([
  "/", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/offline.html",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app.bundle.css", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/ui-part2.css", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo.bundle.css",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/data.js", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app.js", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app-core.js", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/app-loader.js",
  "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo.js", "/AhmedAlsandbad/sakina/preview-dec29-adhkar/seo-core.js"
]);

async function precacheShell() {
  const cache = await caches.open(V);
  const results = await Promise.allSettled(SHELL.map(async url => {
    // Copy-forward: a ?v= URL is content-addressed (JS/CSS hashes, pinned images), so an
    // exact-URL hit in any existing cache is byte-identical and needs no network. This is
    // what makes a typical deploy download only the entries that actually changed.
    // Unversioned URLs (/, offline.html, manifest, fonts, badge) can change under the
    // same URL, so they are always refetched — copying / forward would pin the old
    // homepage. cache:"reload" bypasses GitHub Pages' 600s HTTP cache for fetched
    // entries so a deploy cannot precache stale bytes.
    if (url.includes("?v=")) {
      const cached = await caches.match(url);
      if (cached && cached.ok) return cache.put(url, cached);
    }
    const response = await fetch(url, { cache: "reload" });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return cache.put(url, response);
  }));
  const failedCritical = [];
  results.forEach((result, i) => {
    if (result.status !== "rejected") return;
    const url = SHELL[i];
    if (CRITICAL_PATHS.has(url.split("?")[0])) failedCritical.push(url);
    else console.warn(`[sw] precache skipped ${url}:`, result.reason);
  });
  if (failedCritical.length) throw new Error(`precache failed for critical shell entries: ${failedCritical.join(", ")}`);
}

self.addEventListener("install", event => {
  // skipWaiting only after precaching settles, inside waitUntil: activating earlier let
  // the activate handler delete the old cache while the new one was still filling.
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => ![V, PREF_CACHE, RT, FONTS, MUSHAF].includes(key)).map(key => caches.delete(key))))
      .then(dropStalePages)
      .then(() => self.clients.claim())
  );
});

// Cached page documents point at the previous release's ?v= assets, so they are dropped on activate.
const isPageUrl = url => url.pathname.endsWith("/") || url.pathname.endsWith(".html");
async function dropStalePages() {
  const cache = await caches.open(RT);
  const keys = await cache.keys();
  await Promise.all(keys.filter(req => isPageUrl(new URL(req.url))).map(req => cache.delete(req)));
}

// Cache.keys() is in insertion order and put() re-appends, so trimming from the front drops the oldest.
const trimQueue = {};
function putCapped(name, max, request, response) {
  trimQueue[name] = (trimQueue[name] || Promise.resolve())
    .then(() => caches.open(name))
    .then(async cache => {
      await cache.put(request, response);
      const keys = await cache.keys();
      if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map(k => cache.delete(k)));
    })
    .catch(() => {});
  return trimQueue[name];
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const keepAlive = promise => { try { event.waitUntil(promise); } catch (e) {} };
  const url = new URL(request.url);
  if (request.method !== "GET") return;

  // Never intercept media range requests or cache external audio streams.
  if (request.headers.has("range")) return;

  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== self.location.origin && !isFont) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            // The app shell "/" stays in the versioned shell cache; other pages go to the capped runtime cache.
            if (url.pathname === "/" && !url.search) caches.open(V).then(cache => cache.put(request, copy));
            else keepAlive(putCapped(RT, RT_MAX, request, copy));
          }
          return response;
        })
        .catch(async () => {
          /* The app itself with extra parameters (/?station=…, /#…, /AhmedAlsandbad/sakina/preview-dec29-adhkar/index.html) opens from the
             cached app shell when offline; the page keeps its own URL, so the parameters still
             apply, and the app shows that live radio needs a connection. */
          const cached = await caches.match(request)
            || ((url.pathname === "/" || url.pathname === "/AhmedAlsandbad/sakina/preview-dec29-adhkar/index.html") ? await caches.match("/") : undefined);
          return cached || caches.match("/AhmedAlsandbad/sakina/preview-dec29-adhkar/offline.html");
        })
    );
    return;
  }

  // The stations' programme lists change through the day: always from the network, never kept.
  if (url.pathname === "/AhmedAlsandbad/sakina/preview-dec29-adhkar/data/schedules.json") return;

  const isMushafPage = url.pathname.startsWith("/AhmedAlsandbad/sakina/preview-dec29-adhkar/mushaf/pages/");
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (isMushafPage && response.ok && response.type === "basic") {
        keepAlive(putCapped(MUSHAF, MUSHAF_MAX, request, response.clone()));
        return response;
      }
      if (isFont) {
        // Google Fonts CSS/woff2 are stable per URL; opaque responses are allowed only here.
        if (response.ok || response.type === "opaque") keepAlive(putCapped(FONTS, FONTS_MAX, request, response.clone()));
      } else if (response.ok && response.type === "basic") {
        keepAlive(putCapped(RT, RT_MAX, request, response.clone()));
      }
      return response;
    }))
  );
});

function notificationPayload(event) {
  if (!event.data) return {};
  try { return event.data.json(); }
  catch (e) {
    try { return { body: event.data.text() }; }
    catch (x) { return {}; }
  }
}

self.addEventListener("push", event => {
  const data = notificationPayload(event);
  const title = data.title || "سكينة قرآن";
  const options = {
    body: data.body || "لديك تذكير جديد من سكينة قرآن.",
    icon: data.icon || "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png",
    badge: data.badge || "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png",
    image: data.image || undefined,
    tag: data.tag || "sakina-quran",
    renotify: !!data.renotify,
    dir: data.lang === "en" ? "ltr" : "rtl",
    lang: data.lang === "en" ? "en" : "ar",
    timestamp: data.timestamp || Date.now(),
    data: { url: data.url || "/", rank: data.rank || 5, ...(data.data || {}) },
    actions: Array.isArray(data.actions) ? data.actions.slice(0, 2) : []
  };
  /* a prayer push is re-worded when it arrives (audit 202): a late delivery never says "minutes left" after the time began */
  if (data.prayer && data.prayer.at) {
    const pr = data.prayer, en = data.lang === "en", now = Date.now();
    const ev = { at: data.timestamp || now, prayerAt: pr.at, lead: Number(pr.lead || 0), pn: pr.n, cityName: pr.city, body: options.body };
    const r = prayerTextNow(ev, now, en);
    if (r) options.body = r.body;
    else { const ago = Math.max(0, Math.floor((now - pr.at) / 60000));
      options.body = en ? `${pr.n} prayer time began${ago > 1 ? " " + ago + " minutes ago" : ""} in ${pr.city}.` : `دخل وقت صلاة ${pr.n} في ${pr.city}${ago > 1 ? " منذ " + ard(ago) + (ago <= 10 ? " دقائق" : " دقيقة") : ""}.`; }
  }
  // A push must always show something, so it is never held back; during the quiet
  // period it shows silently instead.
  event.waitUntil(calmShow(title, options, "push"));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  if (event.action === "dismiss") return;
  if (event.action === "later") {
    event.waitUntil(snoozeKahf(event.notification.data || {}));
    return;
  }
  const raw = event.notification && event.notification.data && event.notification.data.url || "/";
  const target = new URL(raw, self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if (client.url === target && "focus" in client) return client.focus();
      }
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin && "navigate" in client && "focus" in client) {
          return client.navigate(target).then(() => client.focus());
        }
      }
      return clients.openWindow ? clients.openWindow(target) : undefined;
    })
  );
});

async function putJson(path, value) {
  const cache = await caches.open(PREF_CACHE);
  await cache.put(path, new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" } }));
}
async function getJson(path, fallback) {
  try {
    const cache = await caches.open(PREF_CACHE);
    const response = await cache.match(path);
    return response ? await response.json() : fallback;
  } catch (e) { return fallback; }
}

// Calm notifications: only one Sakina notification on screen at a time, and after the
// person dismisses one, soft reminders (adhkar, Surat Al-Kahf) wait 15 minutes. Prayer
// alerts are never delayed; inside the quiet period they show without sound.
const CALM_GAP = 15 * 60 * 1000;
const KAHF_LATER_MS = 3 * 60 * 60 * 1000;
async function calmShow(title, options, kind) {
  const state = await reminderState();
  const now = Date.now();
  const quietUntil = Number(state.dismissedAt || 0) + CALM_GAP;
  const quiet = now < quietUntil;
  if (quiet && kind === "soft") return { deferredUntil: quietUntil };
  let open = [];
  try { open = await self.registration.getNotifications(); } catch (e) {}
  /* priority (audit 208): 1 prayer time, 2 before the prayer, 3 morning/evening adhkar, 4 wird and Kahf,
     5 anything else. A new notification closes only open ones of the same or a lower priority. */
  const rank = (options.data && options.data.rank) || 5;
  const toClose = open.filter(n => ((n.data && n.data.rank) || 5) >= rank);
  if (toClose.length) {
    state.replacedAt = now;
    await putJson(STATE_URL, state);
    toClose.forEach(n => n.close());
  }
  await self.registration.showNotification(title, { ...options, silent: quiet || !!options.silent });
  return { shown: true };
}

self.addEventListener("notificationclose", event => {
  event.waitUntil((async () => {
    const state = await reminderState();
    // Closing an old notification to make room for a new one is not a dismissal.
    if (Date.now() - Number(state.replacedAt || 0) < 3000) return;
    state.dismissedAt = Date.now();
    await putJson(STATE_URL, state);
  })());
});

async function snoozeKahf(data) {
  const state = await reminderState();
  const at = Date.now() + KAHF_LATER_MS;
  state.kahfLater = { day: String(data.day || ""), at };
  await putJson(STATE_URL, state);
  const list = await clients.matchAll({ type: "window", includeUncontrolled: true });
  list.forEach(client => client.postMessage({ type: "REMINDERS_CHANGED" }));
  // Tell the push server too, so the later reminder arrives even when the app is closed.
  try {
    const prefs = await getJson(PREF_URL, null);
    const endpoint = prefs && prefs._subscribeEndpoint;
    const sub = await self.registration.pushManager.getSubscription();
    if (!endpoint || !sub || !prefs.enabled) return;
    const { _subscribeEndpoint, ...preferences } = prefs;
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON(), preferences: { ...preferences, kahfLaterAt: at }, timezone: resolveReminderCity(prefs).tz, locale: prefs.lang === "en" ? "en" : "ar" })
    });
  } catch (e) {}
}
const isFriday = day => new Date(`${day}T00:00:00Z`).getUTCDay() === 5;
const KAHF_ACTIONS = [{ action: "open", title: "افتحها الآن" }, { action: "later", title: "اقرأها بعدين" }];
const KAHF_ACTIONS_EN = [{ action: "open", title: "Open now" }, { action: "later", title: "Read later" }];
function kahfEvents(prefs, day, tz, maghribAt, state) {
  const out = [];
  if (!isFriday(day)) return out;
  const en = prefs.lang === "en";
  const actions = en ? KAHF_ACTIONS_EN : KAHF_ACTIONS;
  const kahf = prefs.kahf || { enabled: true, time: "09:00" };
  if (kahf.enabled !== false) {
    out.push({ id: `kahf:${day}`, kind: "soft", at: zonedEpoch(day, cleanTime(kahf.time) || "09:00", tz),
      title: en ? "Sakina · Surah Al-Kahf" : "سكينة قرآن · سورة الكهف",
      body: en ? "Jumu'ah Mubarak. Open Surah Al-Kahf to read it or listen to it." : "جمعة مباركة. افتح سورة الكهف واقرأها أو استمع لها.",
      url: en ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/surahs/al-kahf/" : "/AhmedAlsandbad/sakina/preview-dec29-adhkar/surahs/al-kahf/", tag: `sakina-kahf-${day}`, actions, data: { kind: "kahf", day }, lang: en ? "en" : "ar" });
  }
  const later = state && state.kahfLater;
  if (later && later.day === day && (!maghribAt || later.at < maghribAt)) {
    out.push({ id: `kahf-later:${day}:${later.at}`, kind: "soft", at: later.at,
      title: en ? "Sakina · Surah Al-Kahf reminder" : "سكينة قرآن · تذكير بسورة الكهف",
      body: en ? "There is still time to read Surah Al-Kahf before Maghrib." : "ما زال هناك وقت لقراءة سورة الكهف قبل المغرب.",
      url: en ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/surahs/al-kahf/" : "/AhmedAlsandbad/sakina/preview-dec29-adhkar/surahs/al-kahf/", tag: `sakina-kahf-${day}`, actions: actions.slice(0, 1), data: { kind: "kahf", day }, lang: en ? "en" : "ar" });
  }
  return out;
}

/* All 36 city points mirror data.js (scripts/data/prayer-cities.json). */
const REMINDER_CITIES = [
  { id: "dubai", city: "Dubai", name: "دبي", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 25.0742823, lng: 55.1885624 },
  { id: "abudhabi", city: "Abu Dhabi", name: "أبوظبي", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 24.4538352, lng: 54.3774014 },
  { id: "sharjah", city: "Sharjah", name: "الشارقة", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 25.3463, lng: 55.4209 },
  { id: "alain", city: "Al Ain", name: "العين", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai", lat: 24.2248697, lng: 55.7452211 },
  { id: "cairo", city: "Cairo", name: "القاهرة", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 30.0443879, lng: 31.2357257 },
  { id: "alex", city: "Alexandria", name: "الإسكندرية", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 31.1991806, lng: 29.8951716 },
  { id: "makkah", city: "Makkah", name: "مكة المكرمة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 21.420847, lng: 39.826869 },
  { id: "madinah", city: "Medina", name: "المدينة المنورة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 24.471153, lng: 39.6111216 },
  { id: "riyadh", city: "Riyadh", name: "الرياض", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 24.638916, lng: 46.7160104 },
  { id: "jeddah", city: "Jeddah", name: "جدة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 21.5504432, lng: 39.1742363 },
  { id: "doha", city: "Doha", name: "الدوحة", country: "Qatar", method: 10, tz: "Asia/Qatar", lat: 25.3108807, lng: 51.5081812 },
  { id: "kuwait-city", city: "Kuwait City", name: "مدينة الكويت", country: "Kuwait", method: 9, tz: "Asia/Kuwait", lat: 29.3796532, lng: 47.9734174 },
  { id: "amman", city: "Amman", name: "عمّان", country: "Jordan", method: 23, tz: "Asia/Amman", lat: 31.9515694, lng: 35.9239625 },
  { id: "giza", city: "Giza", name: "الجيزة", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 29.9870753, lng: 31.2118063 },
  { id: "mansoura", city: "Mansoura", name: "المنصورة", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 31.0407773, lng: 31.3581295 },
  { id: "dammam", city: "Dammam", name: "الدمام", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh", lat: 26.4367824, lng: 50.1039991 },
  { id: "muscat", city: "Muscat", name: "مسقط", country: "Oman", method: 3, tz: "Asia/Muscat", lat: 23.6123628, lng: 58.5938134 },
  { id: "manama", city: "Manama", name: "المنامة", country: "Bahrain", method: 3, tz: "Asia/Bahrain", lat: 26.2235041, lng: 50.5822436 },
  { id: "beirut", city: "Beirut", name: "بيروت", country: "Lebanon", method: 5, tz: "Asia/Beirut", lat: 33.8892265, lng: 35.5025585 },
  { id: "damascus", city: "Damascus", name: "دمشق", country: "Syria", method: 5, tz: "Asia/Damascus", lat: 33.5130695, lng: 36.3095814 },
  { id: "baghdad", city: "Baghdad", name: "بغداد", country: "Iraq", method: 5, tz: "Asia/Baghdad", lat: 33.3061701, lng: 44.3872213 },
  { id: "jerusalem", city: "Jerusalem", name: "القدس", country: "Palestine", method: 5, tz: "Asia/Jerusalem", lat: 31.7788472, lng: 35.2257856 },
  { id: "casablanca", city: "Casablanca", name: "الدار البيضاء", country: "Morocco", method: 21, tz: "Africa/Casablanca", lat: 33.5945144, lng: -7.6200284 },
  { id: "algiers", city: "Algiers", name: "الجزائر", country: "Algeria", method: 19, tz: "Africa/Algiers", lat: 36.7729333, lng: 3.0588445 },
  { id: "tunis", city: "Tunis", name: "تونس", country: "Tunisia", method: 18, tz: "Africa/Tunis", lat: 36.8002068, lng: 10.1857757 },
  { id: "london", city: "London", name: "لندن", country: "United Kingdom", method: 15, tz: "Europe/London", lat: 51.5074456, lng: -0.1277653, school: 1 },
  { id: "new-york", city: "New York", name: "نيويورك", country: "United States", method: 2, tz: "America/New_York", lat: 40.7127281, lng: -74.0060152 },
  { id: "toronto", city: "Toronto", name: "تورونتو", country: "Canada", method: 2, tz: "America/Toronto", lat: 43.6534817, lng: -79.3839347 },
  { id: "paris", city: "Paris", name: "باريس", country: "France", method: 12, tz: "Europe/Paris", lat: 48.8534951, lng: 2.3483915 },
  { id: "istanbul", city: "Istanbul", name: "إسطنبول", country: "Türkiye", method: 13, tz: "Europe/Istanbul", lat: 41.006381, lng: 28.9758715, school: 1 },
  { id: "kuala-lumpur", city: "Kuala Lumpur", name: "كوالالمبور", country: "Malaysia", method: 17, tz: "Asia/Kuala_Lumpur", lat: 3.1516964, lng: 101.6942371 },
  { id: "rabat", city: "Rabat", name: "الرباط", country: "Morocco", method: 21, tz: "Africa/Casablanca", lat: 34.0218454, lng: -6.8408929 },
  { id: "oran", city: "Oran", name: "وهران", country: "Algeria", method: 19, tz: "Africa/Algiers", lat: 35.7044415, lng: -0.6502981 },
  { id: "khartoum", city: "Khartoum", name: "الخرطوم", country: "Sudan", method: 5, tz: "Africa/Khartoum", lat: 15.5635972, lng: 32.5349123 },
  { id: "gaza", city: "Gaza", name: "غزة", country: "Palestine", method: 5, tz: "Asia/Gaza", lat: 31.5220547, lng: 34.451318 },
  { id: "tanta", city: "Tanta", name: "طنطا", country: "Egypt", method: 5, tz: "Africa/Cairo", lat: 30.7833666, lng: 30.9982536 }
];
const REMINDER_PRAYERS = [
  { k: "Fajr", n: "الفجر" }, { k: "Dhuhr", n: "الظهر" }, { k: "Asr", n: "العصر" }, { k: "Maghrib", n: "المغرب" }, { k: "Isha", n: "العشاء" }
];
const AR = "٠١٢٣٤٥٦٧٨٩";
const ard = value => String(value).replace(/\d/g, d => AR[d]);

/* «موقعي الحالي» prefs carry coordinates only because the person chose that
   option in the reminders modal; validate them here too and fall back to
   the first city rather than trusting stored values blindly. */
function resolveReminderCity(prefs) {
  const g = prefs && prefs.city === "geo" ? prefs.geo : null;
  if (g && Number.isFinite(+g.lat) && Number.isFinite(+g.lng)
      && +g.lat >= -90 && +g.lat <= 90 && +g.lng >= -180 && +g.lng <= 180) {
    let tz = typeof g.tz === "string" && g.tz ? g.tz : "UTC";
    try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); } catch (e) { tz = "UTC"; }
    const method = [2, 3, 4, 5, 9, 10, 12, 13, 15, 16, 17, 18, 19, 21, 23].includes(Number(g.method))
      ? Number(g.method)
      : (tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3);
    return { id: "geo", city: "your location", name: "موقعك الحالي", country: "",
             method, tz, lat: +g.lat, lng: +g.lng, school: 0 };
  }
  return REMINDER_CITIES.find(c => c.id === (prefs && prefs.city)) || REMINDER_CITIES[0];
}

function zoneParts(date, timeZone) {
  const out = {};
  new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date).forEach(p => { if (p.type !== "literal") out[p.type] = Number(p.value); });
  return out;
}
function dateKey(date, timeZone) {
  const p = zoneParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}
function apiDate(day) { return day.split("-").reverse().join("-"); }
function cleanTime(value) {
  const m = String(value || "").match(/(\d{1,2}):(\d{2})/);
  return m ? `${String(m[1]).padStart(2, "0")}:${m[2]}` : null;
}
function zonedEpoch(day, hhmm, timeZone) {
  const [y, mo, d] = day.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, 0);
  let guess = wall;
  for (let i = 0; i < 4; i++) {
    const p = zoneParts(new Date(guess), timeZone);
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0);
    const delta = wall - seen;
    guess += delta;
    if (Math.abs(delta) < 1000) break;
  }
  return guess;
}
async function fetchTimings(city, day) {
  /* Coordinates endpoint, not timingsByCity (placeholder meta coords). */
  const url = `https://api.aladhan.com/v1/timings/${apiDate(day)}?latitude=${city.lat}&longitude=${city.lng}&method=${city.method}&school=${city.school || 0}`;
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  const json = await response.json();
  return json && json.data && json.data.timings ? json.data.timings : null;
}
async function reminderState() { return getJson(STATE_URL, { fired: {} }); }
async function markReminderFired(id, state) {
  state.fired[id] = Date.now();
  const cutoff = Date.now() - 3 * 86400000;
  Object.keys(state.fired).forEach(key => { if (state.fired[key] < cutoff) delete state.fired[key]; });
  await putJson(STATE_URL, state);
}
async function showReminder(event) {
  const state = await reminderState();
  if (state.fired[event.id]) return { shown: false, skipped: true };
  if (event.prayerAt) { const r = prayerTextNow(event, Date.now(), event.lang === "en"); if (!r) return { shown: false, skipped: true }; event = r; }
  const result = await calmShow(event.title, {
    body: event.body,
    icon: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png",
    badge: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png",
    tag: event.tag,
    renotify: false,
    dir: event.lang === "en" ? "ltr" : "rtl",
    lang: event.lang === "en" ? "en" : "ar",
    timestamp: event.at,
    data: { url: event.url, rank: event.rank || 5, ...(event.data || {}) },
    actions: Array.isArray(event.actions) ? event.actions.slice(0, 2) : []
  }, event.kind || "soft");
  // A held-back reminder is not marked as fired, so the next check can still show it.
  if (result.shown) await markReminderFired(event.id, await reminderState());
  return result;
}
/* Prayer alerts are worded when they are shown, not when they were planned (audit 202): a wake-up that
   comes late never says "10 minutes left" after the prayer began. Before-prayer alerts are dropped once
   the prayer time has come; the prayer-time alert is shown for 15 minutes, and after 2 minutes it says
   how long ago the time began instead of "now". */
const PRAYER_LATE_MS = 15 * 60 * 1000;
function prayerTextNow(ev, now, en) {
  if (now < ev.at) return null;
  const sinceStart = now - ev.prayerAt;
  if (ev.lead) {
    if (sinceStart >= 0) return null;
    const left = Math.max(1, Math.ceil(-sinceStart / 60000));
    return { ...ev, body: en ? `${left} minute${left === 1 ? "" : "s"} left until ${ev.pn} in ${ev.cityName}.`
      : (left === 1 ? `متبقي دقيقة واحدة على صلاة ${ev.pn} في ${ev.cityName}.` : left === 2 ? `متبقي دقيقتان على صلاة ${ev.pn} في ${ev.cityName}.`
        : `متبقي ${ard(left)} ${left <= 10 ? "دقائق" : "دقيقة"} على صلاة ${ev.pn} في ${ev.cityName}.`) };
  }
  if (sinceStart > PRAYER_LATE_MS) return null;
  if (sinceStart > 2 * 60000) {
    const ago = Math.floor(sinceStart / 60000);
    return { ...ev, body: en ? `${ev.pn} prayer time began ${ago} minutes ago in ${ev.cityName}.`
      : `دخل وقت صلاة ${ev.pn} في ${ev.cityName} منذ ${ard(ago)} ${ago <= 10 ? "دقائق" : "دقيقة"}.` };
  }
  return ev;
}
async function checkRemindersNow() {
  const prefs = await getJson(PREF_URL, null);
  if (!prefs || !prefs.enabled) return;
  const city = resolveReminderCity(prefs);
  const day = dateKey(new Date(), city.tz);
  let timings = null;
  try { timings = await fetchTimings(city, day); } catch (e) { /* wird/adhkar/Kahf still due below */ }
  const now = Date.now();
  // Wide enough that a soft reminder held back by the 15-minute quiet period is still due.
  const grace = 40 * 60 * 1000;
  const state = await reminderState();
  const events = [];
  const en = prefs.lang === "en";
  REMINDER_PRAYERS.forEach(prayer => {
    if (!prefs.prayers || !prefs.prayers[prayer.k]) return;
    const hhmm = cleanTime(timings && timings[prayer.k]);
    if (!hhmm) return;
    const lead = Number(prefs.leadMinutes || 0);
    const at = zonedEpoch(day, hhmm, city.tz) - lead * 60000;
    const prayerAt = zonedEpoch(day, hhmm, city.tz);
    events.push(en
      ? { kind: "urgent", id: `prayer:${prayer.k}:${day}:${lead}`, at, prayerAt, lead, pk: prayer.k, pn: prayer.k, cityName: city.city, rank: lead ? 2 : 1, title: `Sakina · ${prayer.k} prayer`,
          body: lead ? `${lead} minutes left until ${prayer.k} in ${city.city}.` : `It's time for ${prayer.k} prayer in ${city.city}.`,
          url: "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/prayer-times/", tag: `sakina-prayer-${prayer.k}-${day}`, lang: "en" }
      : { kind: "urgent", id: `prayer:${prayer.k}:${day}:${lead}`, at, prayerAt, lead, pk: prayer.k, pn: prayer.n, cityName: city.name, rank: lead ? 2 : 1, title: `سكينة قرآن · صلاة ${prayer.n}`,
          body: lead ? `متبقي ${ard(lead)} دقائق على صلاة ${prayer.n} في ${city.name}.` : `حان الآن وقت صلاة ${prayer.n} في ${city.name}.`,
          url: "/#prayer", tag: `sakina-prayer-${prayer.k}-${day}`, lang: "ar" });
  });
  const adhkar = prefs.adhkar || {};
  if (adhkar.morning && adhkar.morning.enabled) events.push({ id: `adhkar:morning:${day}`, at: zonedEpoch(day, adhkar.morning.time || "07:00", city.tz),
    title: en ? "Sakina · Morning adhkar" : "سكينة قرآن · أذكار الصباح",
    body: en ? "It's time for the morning adhkar. Start your day remembering Allah." : "حان وقت أذكار الصباح. ابدأ يومك بذكر الله.",
    url: en ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/morning/" : "/?period=morning#adhkar", tag: `sakina-adhkar-morning-${day}`, rank: 3, lang: en ? "en" : "ar" });
  if (adhkar.evening && adhkar.evening.enabled) events.push({ id: `adhkar:evening:${day}`, at: zonedEpoch(day, adhkar.evening.time || "18:00", city.tz),
    title: en ? "Sakina · Evening adhkar" : "سكينة قرآن · أذكار المساء",
    body: en ? "It's time for the evening adhkar. Open Sakina and finish your adhkar." : "حان وقت أذكار المساء. افتح سكينة وأكمل أذكارك.",
    url: en ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/adhkar/evening/" : "/?period=evening#adhkar", tag: `sakina-adhkar-evening-${day}`, rank: 3, lang: en ? "en" : "ar" });
  const maghrib = cleanTime(timings && timings.Maghrib);
  events.push(...kahfEvents(prefs, day, city.tz, maghrib ? zonedEpoch(day, maghrib, city.tz) : 0, state));
  if (prefs.wird && prefs.wird.enabled) {
    events.push({ kind: "soft", id: `wird:${day}`, at: zonedEpoch(day, cleanTime(prefs.wird.time) || "08:00", city.tz),
      title: en ? "Sakina · Your daily wird" : "سكينة قرآن · وردك اليومي",
      body: en ? "It's time for today's Quran wird. Open your weekly plan and read today's portion."
               : "حان وقت وردك اليومي من القرآن. افتح خطتك الأسبوعية واقرأ ورد اليوم.",
      url: en ? "/AhmedAlsandbad/sakina/preview-dec29-adhkar/en/weekly-wird/" : "/AhmedAlsandbad/sakina/preview-dec29-adhkar/weekly-wird/", tag: `sakina-wird-${day}`, rank: 4, lang: en ? "en" : "ar" });
  }
  for (const reminder of events) {
    try { if (reminder.prayerAt) { if (now >= reminder.at) await showReminder(reminder); continue; }
    if (now >= reminder.at && now - reminder.at <= grace) await showReminder(reminder); } catch (e) { /* one failed show never stops the others; it is not marked as sent */ }
  }
}

self.addEventListener("periodicsync", event => {
  if (event.tag === "sakina-reminders") event.waitUntil(checkRemindersNow());
});
self.addEventListener("sync", event => {
  if (event.tag === "sakina-reminders") event.waitUntil(checkRemindersNow());
});

self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
  if (data.type === "REMINDER_PREFS") event.waitUntil(putJson(PREF_URL, { ...(data.prefs || {}), _subscribeEndpoint: typeof data.subscribeEndpoint === "string" ? data.subscribeEndpoint : "" }));
  if (data.type === "SHOW_REMINDER" && data.event) {
    const port = event.ports && event.ports[0];
    event.waitUntil(showReminder(data.event).then(
      result => { if (port) port.postMessage(result); },
      () => { if (port) port.postMessage({ shown: false, error: true }); }
    ));
  }
  if (data.type === "CHECK_REMINDERS_NOW") event.waitUntil(checkRemindersNow());
  if (data.type === "SHOW_NOTIFICATION") {
    const p = data.payload || {};
    event.waitUntil(self.registration.showNotification(p.title || "سكينة قرآن", {
      body: p.body || "", icon: p.icon || "/AhmedAlsandbad/sakina/preview-dec29-adhkar/icon-192.png", badge: p.badge || "/AhmedAlsandbad/sakina/preview-dec29-adhkar/badge-96.png", tag: p.tag || "sakina-local", dir: "rtl", lang: "ar", data: { url: p.url || "/" }
    }));
  }
});

self.addEventListener("pushsubscriptionchange", event => {
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    list.forEach(client => client.postMessage({ type: "PUSH_SUBSCRIPTION_CHANGED" }));
  }));
});