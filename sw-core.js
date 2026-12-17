// Sakina Quran service worker: app shell, Web Push and reminder checks.
const V = "sakina-ea35641f";
// Runtime and font caches keep their names across releases so a deploy does not wipe them.
const RT = "sakina-rt";
const RT_MAX = 150;
const FONTS = "sakina-fonts";
const FONTS_MAX = 40;
// Mushaf page images: never precached (604 pages); runtime cache-first, capped.
const MUSHAF = "sakina-mushaf";
const MUSHAF_MAX = 60;
const PREF_CACHE = "sakina-reminders-v1";
const PREF_URL = "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/__sakina/reminder-settings";
const STATE_URL = "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/__sakina/reminder-state";
const SHELL = [
  "/",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/offline.html",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app.bundle.css?v=37dcc7d2",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo.bundle.css?v=01c2da18",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/ui-part2.css?v=b33783bc",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/data.js?v=35634c43",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app.js?v=23c1c603",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app-core.js?v=e3439a1b",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app-loader.js?v=dfd9ceb0",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo.js?v=045387a5",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo-core.js?v=60a6ea23",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/analytics.js?v=11a73d1b",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/pwa.js?v=fb9f218c",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/reminders.js?v=f6d5c147",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/ux-enhancements.js?v=e813db0b",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/ui-refresh.js?v=38e2f4f1",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/smart-audio-cache.js?v=4218a866",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/push-config.js?v=15781e39",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/fonts.css?v=dbe1abb8",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/fonts/readex-pro-400-arabic.woff2?v=60d93182",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/fonts/aref-ruqaa-700-arabic-subset.woff2?v=c608881c",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/manifest.webmanifest",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon.svg?v=4",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/favicon.svg?v=2",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/badge-96.png",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-192.png?v=4"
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
  "/", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/offline.html",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app.bundle.css", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo.bundle.css",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/data.js", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app.js", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app-core.js", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/app-loader.js",
  "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo.js", "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/seo-core.js"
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
          const cached = await caches.match(request)
            || (url.pathname === "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/index.html" ? await caches.match("/") : undefined);
          return cached || caches.match("https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/offline.html");
        })
    );
    return;
  }

  const isMushafPage = url.pathname.startsWith("https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/mushaf/pages/");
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
    icon: data.icon || "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-192.png",
    badge: data.badge || "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/badge-96.png",
    image: data.image || undefined,
    tag: data.tag || "sakina-quran",
    renotify: !!data.renotify,
    dir: "rtl",
    lang: "ar",
    timestamp: data.timestamp || Date.now(),
    data: { url: data.url || "/", ...(data.data || {}) },
    actions: Array.isArray(data.actions) ? data.actions.slice(0, 2) : []
  };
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
  if (open.length) {
    state.replacedAt = now;
    await putJson(STATE_URL, state);
    open.forEach(n => n.close());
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
      body: JSON.stringify({ subscription: sub.toJSON(), preferences: { ...preferences, kahfLaterAt: at }, timezone: (REMINDER_CITIES.find(c => c.id === prefs.city) || REMINDER_CITIES[0]).tz, locale: "ar" })
    });
  } catch (e) {}
}
const isFriday = day => new Date(`${day}T00:00:00Z`).getUTCDay() === 5;
const KAHF_ACTIONS = [{ action: "open", title: "افتحها الآن" }, { action: "later", title: "اقرأها بعدين" }];
function kahfEvents(prefs, day, tz, maghribAt, state) {
  const out = [];
  if (!isFriday(day)) return out;
  const kahf = prefs.kahf || { enabled: true, time: "09:00" };
  if (kahf.enabled !== false) {
    out.push({ id: `kahf:${day}`, kind: "soft", at: zonedEpoch(day, cleanTime(kahf.time) || "09:00", tz), title: "سكينة قرآن · سورة الكهف", body: "جمعة مباركة. افتح سورة الكهف واقرأها أو استمع لها.", url: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/surahs/al-kahf/", tag: `sakina-kahf-${day}`, actions: KAHF_ACTIONS, data: { kind: "kahf", day } });
  }
  const later = state && state.kahfLater;
  if (later && later.day === day && (!maghribAt || later.at < maghribAt)) {
    out.push({ id: `kahf-later:${day}:${later.at}`, kind: "soft", at: later.at, title: "سكينة قرآن · تذكير بسورة الكهف", body: "ما زال هناك وقت لقراءة سورة الكهف قبل المغرب.", url: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/surahs/al-kahf/", tag: `sakina-kahf-${day}`, actions: KAHF_ACTIONS.slice(0, 1), data: { kind: "kahf", day } });
  }
  return out;
}

const REMINDER_CITIES = [
  { id: "dubai", city: "Dubai", name: "دبي", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai" },
  { id: "abudhabi", city: "Abu Dhabi", name: "أبوظبي", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai" },
  { id: "sharjah", city: "Sharjah", name: "الشارقة", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai" },
  { id: "alain", city: "Al Ain", name: "العين", country: "United Arab Emirates", method: 16, tz: "Asia/Dubai" },
  { id: "cairo", city: "Cairo", name: "القاهرة", country: "Egypt", method: 5, tz: "Africa/Cairo" },
  { id: "alex", city: "Alexandria", name: "الإسكندرية", country: "Egypt", method: 5, tz: "Africa/Cairo" },
  { id: "makkah", city: "Makkah", name: "مكة المكرمة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh" },
  { id: "madinah", city: "Medina", name: "المدينة المنورة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh" },
  { id: "riyadh", city: "Riyadh", name: "الرياض", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh" },
  { id: "jeddah", city: "Jeddah", name: "جدة", country: "Saudi Arabia", method: 4, tz: "Asia/Riyadh" }
];
const REMINDER_PRAYERS = [
  { k: "Fajr", n: "الفجر" }, { k: "Dhuhr", n: "الظهر" }, { k: "Asr", n: "العصر" }, { k: "Maghrib", n: "المغرب" }, { k: "Isha", n: "العشاء" }
];
const AR = "٠١٢٣٤٥٦٧٨٩";
const ard = value => String(value).replace(/\d/g, d => AR[d]);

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
  const url = `https://api.aladhan.com/v1/timingsByCity/${apiDate(day)}?city=${encodeURIComponent(city.city)}&country=${encodeURIComponent(city.country)}&method=${city.method}`;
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
  if (state.fired[event.id]) return { shown: false };
  const result = await calmShow(event.title, {
    body: event.body,
    icon: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-192.png",
    badge: "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/badge-96.png",
    tag: event.tag,
    renotify: false,
    dir: "rtl",
    lang: "ar",
    timestamp: event.at,
    data: { url: event.url, ...(event.data || {}) },
    actions: Array.isArray(event.actions) ? event.actions.slice(0, 2) : []
  }, event.kind || "soft");
  // A held-back reminder is not marked as fired, so the next check can still show it.
  if (result.shown) await markReminderFired(event.id, await reminderState());
  return result;
}
async function checkRemindersNow() {
  const prefs = await getJson(PREF_URL, null);
  if (!prefs || !prefs.enabled) return;
  const city = REMINDER_CITIES.find(c => c.id === prefs.city) || REMINDER_CITIES[0];
  const day = dateKey(new Date(), city.tz);
  const timings = await fetchTimings(city, day);
  if (!timings) return;
  const now = Date.now();
  // Wide enough that a soft reminder held back by the 15-minute quiet period is still due.
  const grace = 40 * 60 * 1000;
  const state = await reminderState();
  const events = [];
  REMINDER_PRAYERS.forEach(prayer => {
    if (!prefs.prayers || !prefs.prayers[prayer.k]) return;
    const hhmm = cleanTime(timings[prayer.k]);
    if (!hhmm) return;
    const lead = Number(prefs.leadMinutes || 0);
    const at = zonedEpoch(day, hhmm, city.tz) - lead * 60000;
    events.push({ kind: "urgent", id: `prayer:${prayer.k}:${day}:${lead}`, at, title: `سكينة قرآن · صلاة ${prayer.n}`, body: lead ? `متبقي ${ard(lead)} دقائق على صلاة ${prayer.n} في ${city.name}.` : `حان الآن وقت صلاة ${prayer.n} في ${city.name}.`, url: "/#prayer", tag: `sakina-prayer-${prayer.k}-${day}` });
  });
  const adhkar = prefs.adhkar || {};
  if (adhkar.morning && adhkar.morning.enabled) events.push({ id: `adhkar:morning:${day}`, at: zonedEpoch(day, adhkar.morning.time || "07:00", city.tz), title: "سكينة قرآن · أذكار الصباح", body: "حان وقت أذكار الصباح. ابدأ يومك بذكر الله.", url: "/#adhkar", tag: `sakina-adhkar-morning-${day}` });
  if (adhkar.evening && adhkar.evening.enabled) events.push({ id: `adhkar:evening:${day}`, at: zonedEpoch(day, adhkar.evening.time || "18:00", city.tz), title: "سكينة قرآن · أذكار المساء", body: "حان وقت أذكار المساء. افتح سكينة وأكمل أذكارك.", url: "/#adhkar", tag: `sakina-adhkar-evening-${day}` });
  const maghrib = cleanTime(timings.Maghrib);
  events.push(...kahfEvents(prefs, day, city.tz, maghrib ? zonedEpoch(day, maghrib, city.tz) : 0, state));
  for (const reminder of events) {
    if (now >= reminder.at && now - reminder.at <= grace) await showReminder(reminder);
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
      body: p.body || "", icon: p.icon || "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/icon-192.png", badge: p.badge || "https://raw.githack.com/AhmedAlsandbad/sakina/preview-fs-dhikr-5/badge-96.png", tag: p.tag || "sakina-local", dir: "rtl", lang: "ar", data: { url: p.url || "/" }
    }));
  }
});

self.addEventListener("pushsubscriptionchange", event => {
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    list.forEach(client => client.postMessage({ type: "PUSH_SUBSCRIPTION_CHANGED" }));
  }));
});