"use strict";
(() => {
  if (window.__sakinaPwaReady) return;
  window.__sakinaPwaReady = true;

  const track = (name, params) => { try { if (window.sakinaTrack) window.sakinaTrack(name, params || {}); } catch (e) {} };
  const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
  let deferredPrompt = null;
  let installSheet = null;
  let notifySheet = null;
  let registrationPromise = null;
  // Pages under /en/ are English; everything else stays Arabic.
  const EN = document.documentElement.lang === "en";
  const T = (ar, en) => (EN ? en : ar);

  function addStyles() {
    if (document.getElementById("sakinaPwaStyles")) return;
    const style = document.createElement("style");
    style.id = "sakinaPwaStyles";
    style.textContent = `
      .sakina-pwa-sheet{position:fixed;z-index:100000;inset:auto 14px calc(14px + env(safe-area-inset-bottom)) 14px;max-width:520px;margin:auto;background:#0c211c;color:#fff;border:1px solid rgba(224,184,92,.34);border-radius:22px;box-shadow:0 20px 60px rgba(0,0,0,.34);padding:18px;font-family:"Readex Pro",system-ui,sans-serif}
      .sakina-pwa-head{display:flex;align-items:flex-start;gap:12px}.sakina-pwa-icon{width:52px;height:52px;border-radius:14px;flex:0 0 auto}.sakina-pwa-copy{flex:1;min-width:0}.sakina-pwa-copy h2{font-size:18px;line-height:1.4;margin:0 0 5px}.sakina-pwa-copy p{font-size:13px;line-height:1.75;margin:0;color:#d7e2de}.sakina-pwa-close{border:0;background:transparent;color:#c8d4d0;font-size:24px;cursor:pointer;width:40px;height:40px;margin:-8px -8px 0 0;border-radius:12px;flex:none}.sakina-pwa-actions{display:flex;gap:9px;margin-top:15px;flex-wrap:wrap}.sakina-pwa-btn{border:0;border-radius:12px;padding:11px 15px;font:inherit;font-size:14px;cursor:pointer}.sakina-pwa-btn.primary{background:#e2b85c;color:#12251f;font-weight:700}.sakina-pwa-btn.secondary{background:rgba(255,255,255,.09);color:#fff;border:1px solid rgba(255,255,255,.12)}.sakina-pwa-steps{margin:11px 0 0;padding:0 20px 0 0;color:#e7efec;font-size:13px;line-height:1.8}.sakina-pwa-toast{position:fixed;z-index:100004;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translate(-50%,20px);background:#10251f;color:#fff;border:1px solid rgba(224,184,92,.35);border-radius:999px;padding:10px 16px;opacity:0;pointer-events:none;transition:.22s ease;font:13px "Readex Pro",system-ui,sans-serif;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}.sakina-pwa-toast.show{opacity:1;transform:translate(-50%,0)}
      .sakina-reminder-head{flex:none}.sakina-reminder-head svg{width:18px;height:18px}
      .sakina-reminder-fab{position:fixed;z-index:99990;right:16px;top:calc(72px + env(safe-area-inset-top));bottom:auto;width:46px;height:46px;border-radius:50%;border:1px solid rgba(226,184,92,.45);background:#102a23;color:#f2d487;box-shadow:0 10px 28px rgba(0,0,0,.3);display:grid;place-items:center;cursor:pointer}.sakina-reminder-fab svg{width:20px;height:20px}.sakina-reminder-fab:hover{transform:translateY(-1px)}
    `;
    document.head.appendChild(style);
  }
  function toast(message) {
    addStyles();
    let t = document.getElementById("sakinaPwaToast");
    if (!t) { t = document.createElement("div"); t.id = "sakinaPwaToast"; t.className = "sakina-pwa-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = message; t.classList.add("show"); clearTimeout(t._hideTimer); t._hideTimer = setTimeout(() => t.classList.remove("show"), 2800);
  }
  function closeSheet(node) { if (!node) return; node.remove(); if (node === installSheet) installSheet = null; if (node === notifySheet) notifySheet = null; }
  function createSheet(kind, title, body, actions, steps) {
    addStyles();
    const old = kind === "install" ? installSheet : notifySheet; if (old) closeSheet(old);
    const el = document.createElement("section"); el.className = "sakina-pwa-sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title); el.setAttribute("dir", EN ? "ltr" : "rtl"); el.setAttribute("lang", EN ? "en" : "ar");
    el.innerHTML = `<div class="sakina-pwa-head"><img class="sakina-pwa-icon" src="https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@693dc9d2ccf5d26148d5ff8446864146eeca16e7/icon.svg" width="52" height="52" alt=""><div class="sakina-pwa-copy"><h2>${title}</h2><p>${body}</p>${steps ? `<ol class="sakina-pwa-steps">${steps.map(s => `<li>${s}</li>`).join("")}</ol>` : ""}</div><button class="sakina-pwa-close" type="button" aria-label="${T("إغلاق", "Close")}">×</button></div><div class="sakina-pwa-actions"></div>`;
    el.querySelector(".sakina-pwa-close").addEventListener("click", () => closeSheet(el));
    const box = el.querySelector(".sakina-pwa-actions");
    actions.forEach(a => { const b = document.createElement("button"); b.type = "button"; b.className = "sakina-pwa-btn " + (a.primary ? "primary" : "secondary"); b.textContent = a.label; b.addEventListener("click", a.onClick); box.appendChild(b); });
    document.body.appendChild(el); if (kind === "install") installSheet = el; else notifySheet = el; return el;
  }
  function hideInstallButton() { const btn = document.getElementById("installBtn"); if (btn) btn.hidden = true; }
  function showInstallButton() { const btn = document.getElementById("installBtn"); if (btn && !isStandalone() && isMobile) btn.hidden = false; }
  function engagedVisitor() { try { return Number(localStorage.getItem("sakina:page-views") || 0) >= 3; } catch (e) { return false; } }
  function showInstallSheet(force) {
    if (isStandalone() || !isMobile) return;
    if (!force && (document.querySelector(".sakina-home-install") || (document.getElementById("v-radio") && /^(#radio)?$/.test(location.hash)))) { showInstallButton(); return; }
    try { const last = Number(localStorage.getItem("sakina:pwa-install-at") || 0); if (!force && last && Date.now() - last < 14 * 24 * 60 * 60 * 1000) return; localStorage.setItem("sakina:pwa-install-at", String(Date.now())); } catch (e) {}
    showInstallButton();
    if (isIOS) {
      createSheet("install", T("ثبّت سكينة قرآن على الآيفون", "Install Sakina on your iPhone"), T("افتح سكينة كتطبيق مستقل لتفعيل الإشعارات والوصول السريع للقرآن والأذكار والصلاة.", "Open Sakina as its own app to get notifications and quick access to the Quran, adhkar and prayer times."), [{ label: T("فهمت", "Got it"), primary: true, onClick: () => closeSheet(installSheet) }], [T("اضغط زر المشاركة في المتصفح.", "Tap the Share button in your browser."), T("اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».", "Choose “Add to Home Screen”, then “Add”.")]);
      track("pwa_install_message", { platform: "ios" }); return;
    }
    createSheet("install", T("ثبّت سكينة قرآن", "Install Sakina"), deferredPrompt ? T("ثبّت سكينة كتطبيق على جهازك للوصول السريع والتنبيهات.", "Install Sakina as an app on your device for quick access and reminders.") : T("يمكنك إضافة سكينة إلى الشاشة الرئيسية وفتحه كتطبيق مستقل.", "You can add Sakina to your Home Screen and open it as its own app."), [
      { label: deferredPrompt ? T("تثبيت الآن", "Install now") : T("طريقة التثبيت", "How to install"), primary: true, onClick: installNow },
      { label: T("لاحقًا", "Later"), primary: false, onClick: () => closeSheet(installSheet) }
    ], deferredPrompt ? null : [T("افتح قائمة المتصفح.", "Open your browser menu."), T("اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».", "Choose “Install app” or “Add to Home Screen”.")]);
    track("pwa_install_message", { platform: isAndroid ? "android" : "mobile" });
  }
  async function installNow() {
    if (!deferredPrompt) { if (!isIOS) toast(T("افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».", "Open your browser menu and choose “Install app” or “Add to Home Screen”.")); return; }
    const ev = deferredPrompt; deferredPrompt = null;
    try { await ev.prompt(); const choice = ev.userChoice ? await ev.userChoice : null; const outcome = choice && choice.outcome ? choice.outcome : "unknown"; track("pwa_install", { outcome }); closeSheet(installSheet); if (outcome === "accepted") setTimeout(showNotificationOffer, 1200); } catch (e) { closeSheet(installSheet); }
  }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; showInstallButton(); if (isMobile && !isStandalone() && engagedVisitor()) setTimeout(() => showInstallSheet(false), 350); });
  window.addEventListener("appinstalled", () => { deferredPrompt = null; hideInstallButton(); closeSheet(installSheet); track("pwa_installed", { platform: isIOS ? "ios" : isAndroid ? "android" : "other" }); toast(T("تم تثبيت سكينة قرآن", "Sakina is installed")); setTimeout(showNotificationOffer, 1200); });
  document.addEventListener("click", e => { const btn = e.target && e.target.closest ? e.target.closest("#installBtn") : null; if (!btn) return; e.preventDefault(); e.stopImmediatePropagation(); showInstallSheet(true); }, true);

  async function getRegistration() {
    if (!("xserviceWorker" in navigator) || !(location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return null;
    if (!registrationPromise) registrationPromise = navigator.xserviceWorker.register("a/sw.js", { scope: "/" }).then(reg => { if (window.sakinaWatchSw) window.sakinaWatchSw(reg); return withTimeout(navigator.xserviceWorker.ready, 10000); }).then(reg => { readyReg = reg || null; return readyReg; }).catch(e => { pushError("no_sw", e && (e.name || e.message)); if (window.sakinaReportError) window.sakinaReportError("sw_register", e && e.message, "sw.js", 0); registrationPromise = null; return null; });
    return registrationPromise;
  }
  // iPhone and Safari only create a push subscription inside a tap. The registration is kept
  // ready from page load, so a tap can call subscribe() before anything else is awaited.
  let readyReg = null;
  function withTimeout(promise, ms) { return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]); }
  const PUSH_ERROR = "sakina:push-error";
  function pushError(stage, detail) {
    try { if (stage) localStorage.setItem(PUSH_ERROR, JSON.stringify({ stage, detail: String(detail || "").slice(0, 80), at: Date.now() })); else localStorage.removeItem(PUSH_ERROR); } catch (e) {}
  }
  function lastPushError() { try { return JSON.parse(localStorage.getItem(PUSH_ERROR) || "null"); } catch (e) { return null; } }
  // The server's VAPID public key is read at load (?config=1), so a key repaired on the server
  // reaches every device without a site release; push-config.js is only the fallback.
  const VAPID_KEY = "sakina:vapid-key";
  let serverKey = null;
  try { serverKey = JSON.parse(localStorage.getItem(VAPID_KEY) || "null"); } catch (e) {}
  function currentKey() { const cfg = window.SAKINA_PUSH_CONFIG || {}; return serverKey || cfg.vapidPublicKey || ""; }
  function sameKey(sub, key) {
    try {
      const k = sub && sub.options && sub.options.applicationServerKey;
      if (!k) return true; // the browser does not say which key: assume it matches
      const a = new Uint8Array(k), b = base64ToUint8Array(key);
      return a.length === b.length && a.every((x, i) => x === b[i]);
    } catch (e) { return true; }
  }
  async function refreshServerKey() {
    const cfg = window.SAKINA_PUSH_CONFIG || {};
    if (!cfg.subscribeEndpoint) return;
    try {
      const res = await fetch(cfg.subscribeEndpoint + "?config=1", { headers: { Accept: "application/json" } });
      const body = res.ok ? await res.json() : null;
      if (!body || typeof body.vapidPublicKey !== "string" || body.vapidPublicKey.length < 80) return;
      serverKey = body.vapidPublicKey;
      try { localStorage.setItem(VAPID_KEY, JSON.stringify(serverKey)); } catch (e) {}
      // A subscription made with an old key can never receive pushes: drop it now (no tap needed),
      // so the next «حاول تاني» tap subscribes again with the right key.
      const reg = await getRegistration();
      const sub = reg && "pushManager" in reg ? await reg.pushManager.getSubscription() : null;
      if (sub && !sameKey(sub, serverKey)) {
        try { await sub.unsubscribe(); } catch (e) {}
        try { localStorage.setItem("sakina:push-state", JSON.stringify("failed")); } catch (e) {}
        pushError("key_changed", "");
        track("push_key_changed");
      }
    } catch (e) {}
  }
  function startPushSubscribe() {
    const key = currentKey();
    if (!readyReg || !("pushManager" in readyReg) || !key || !("Notification" in window) || Notification.permission !== "granted") return null;
    let p;
    try { p = readyReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToUint8Array(key) }); } catch (e) { p = Promise.reject(e); }
    p.catch(() => {});
    return p;
  }
  function base64ToUint8Array(value) { const padding = "=".repeat((4 - value.length % 4) % 4); const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/"); const raw = atob(base64); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); }
  async function subscribeRemotePush(reg, preferences, pending, onlyExisting) {
    const cfg = window.SAKINA_PUSH_CONFIG || {};
    if (!currentKey() || !cfg.subscribeEndpoint) { pushError("config", "missing"); return false; }
    if (!("Notification" in window) || Notification.permission !== "granted") { pushError("permission", "Notification" in window ? Notification.permission : "unsupported"); return false; }
    if (!reg || !("pushManager" in reg)) { pushError("no_sw", reg ? "no_push_manager" : "no_registration"); return false; }
    const key = base64ToUint8Array(currentKey());
    let sub = null;
    try {
      sub = pending ? await pending : await reg.pushManager.getSubscription();
      // Made with an older key: drop it and make a new one (outside a tap, only drop it).
      if (sub && !sameKey(sub, currentKey())) { try { await sub.unsubscribe(); } catch (e) {} sub = null; if (onlyExisting) { pushError("key_changed", ""); return false; } }
      // Outside a tap (page load, worker message) only an existing subscription is refreshed.
      if (!sub && onlyExisting) return false;
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (e) {
      // A subscription made with an older server key blocks a new one: drop it and subscribe again.
      if (e && e.name === "InvalidStateError") {
        try { const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); } catch (e2) { e = e2; sub = null; }
      }
      if (!sub) { pushError("subscribe", e && (e.name || e.message)); track("push_subscribed", { status: "failed", stage: "subscribe", error: String(e && (e.name || e.message) || "").slice(0, 60) }); return false; }
    }
    const payload = { subscription: sub.toJSON ? sub.toJSON() : sub, preferences: preferences || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, locale: navigator.language || "ar" };
    let stage = "", detail = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise(r => setTimeout(r, 1500));
      try {
        const res = await fetch(cfg.subscribeEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (res.ok) { pushError(""); try { localStorage.setItem("sakina:push-state", JSON.stringify("ok")); } catch (e) {} track("push_subscribed", { status: "success" }); return true; }
        let body = null; try { body = await res.json(); } catch (e) {}
        stage = "server"; detail = res.status + (body && body.error ? " " + body.error : "") + (body && body.code ? " " + body.code : "");
        if (res.status < 500) break;
      } catch (e) { stage = "network"; detail = e && (e.name || e.message); }
    }
    pushError(stage, detail);
    track("push_subscribed", { status: "failed", stage, error: String(detail || "").slice(0, 60) });
    return false;
  }
  // Asks the push server to send this device one test notification, which proves the whole path
  // (server keys, the phone's push service, delivery while Sakina is closed).
  async function serverTestPush() {
    const cfg = window.SAKINA_PUSH_CONFIG || {};
    const reg = await getRegistration();
    if (!cfg.subscribeEndpoint || !reg || !("pushManager" in reg)) return { ok: false, error: "no_sw" };
    let sub = null;
    try { sub = await reg.pushManager.getSubscription(); } catch (e) {}
    if (!sub) return { ok: false, error: "not_registered" };
    try {
      const res = await fetch(cfg.subscribeEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test", endpoint: sub.endpoint }) });
      let body = null; try { body = await res.json(); } catch (e) {}
      const out = body && typeof body === "object" ? body : { ok: res.ok };
      track("push_server_test", { status: out.ok ? "sent" : String(out.error || res.status), push_status: out.push_status || 0 });
      return out;
    } catch (e) { return { ok: false, error: "network" }; }
  }
  async function enableNotifications() {
    if (!("Notification" in window)) { if (isIOS && !isStandalone()) showInstallSheet(true); else toast(T("الإشعارات غير مدعومة في هذا المتصفح", "Notifications are not supported in this browser")); return; }
    if (isIOS && !isStandalone()) { showInstallSheet(true); return; }
    try {
      const permission = await Notification.requestPermission(); track("notification_permission", { permission });
      if (permission !== "granted") { closeSheet(notifySheet); toast(T("لم يتم تفعيل الإشعارات", "Notifications were not turned on")); return; }
      const pending = startPushSubscribe();
      const reg = await getRegistration();
      if (reg) { const pushed = await subscribeRemotePush(reg, window.SakinaReminders && window.SakinaReminders.getPreferences ? window.SakinaReminders.getPreferences() : null, pending); try { localStorage.setItem("sakina:push-state", JSON.stringify(pushed ? "ok" : "failed")); } catch (e) {} await reg.showNotification(T("سكينة قرآن", "Sakina"), { body: T("الإشعارات مسموحة. اختر الآن تنبيهات الصلاة والأذكار واحفظها.", "Notifications are allowed. Now choose and save your prayer and adhkar reminders."), icon: "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@693dc9d2ccf5d26148d5ff8446864146eeca16e7/icon-192.png", badge: "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@693dc9d2ccf5d26148d5ff8446864146eeca16e7/icon-192.png", tag: "sakina-notifications-enabled", dir: EN ? "ltr" : "rtl", lang: EN ? "en" : "ar", data: { url: EN ? "https://sakinaquran.net/en/?reminders=1" : "/?reminders=1" } }); }
      closeSheet(notifySheet); setTimeout(() => { if (window.SakinaReminders) window.SakinaReminders.showSettings(); }, 500);
    } catch (e) { closeSheet(notifySheet); toast(T("تعذّر تفعيل الإشعارات الآن", "Could not turn on notifications right now")); }
  }
  function showNotificationOffer(force) {
    if (!("xserviceWorker" in navigator)) return;
    if (isIOS && !isStandalone()) return;
    if ("Notification" in window && Notification.permission !== "default") return;
    try { const last = Number(localStorage.getItem("sakina:notify-offer-at") || 0); if (!force && last && Date.now() - last < 7 * 24 * 60 * 60 * 1000) return; localStorage.setItem("sakina:notify-offer-at", String(Date.now())); } catch (e) {}
    createSheet("notify", T("فعّل تنبيهات الصلاة والأذكار", "Turn on prayer and adhkar reminders"), T("اسمح لسكينة بإرسال الإشعارات، ثم اختر الصلوات وأوقات أذكار الصباح والمساء التي تريدها.", "Allow Sakina to send notifications, then choose the prayers and the morning and evening adhkar times you want."), [
      { label: T("تفعيل الإشعارات", "Turn on notifications"), primary: true, onClick: enableNotifications },
      { label: T("ليس الآن", "Not now"), primary: false, onClick: () => closeSheet(notifySheet) }
    ]);
    track("notification_offer", { platform: isIOS ? "ios" : isAndroid ? "android" : "other" });
  }
  function ensureReminderButton() {
    addStyles();
    const ex = document.getElementById("remindersBtn");
    if ((ex && ex.dataset.wired) || document.getElementById("sakinaReminderFab")) return;
    const btn = ex || document.createElement("button");
    btn.dataset.wired = "1";
    btn.id = "remindersBtn";
    btn.type = "button";
    btn.setAttribute("aria-label", T("إعدادات تنبيهات الصلاة والأذكار", "Prayer and adhkar reminder settings"));
    btn.title = T("تنبيهات الصلاة والأذكار", "Prayer and adhkar reminders");
    if (!ex) btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>';
    btn.addEventListener("click", () => { if (window.SakinaReminders) window.SakinaReminders.showSettings(); else toast(T("جارٍ تحميل إعدادات التنبيهات…", "Loading reminder settings…")); });
    const host = document.querySelector("header .hd, .hd");
    if (ex) btn.className = "icon-btn sakina-reminder-head";
    else if (host) {
      btn.className = "icon-btn sakina-reminder-head";
      const theme = document.getElementById("themeBtn");
      if (theme && theme.parentNode === host) host.insertBefore(btn, theme); else host.appendChild(btn);
    } else {
      btn.className = "sakina-reminder-fab";
      document.body.appendChild(btn);
    }
    if (window.SakinaReminders && typeof window.SakinaReminders.refreshBell === "function") window.SakinaReminders.refreshBell();
  }
  function initPwaUi() {
    ensureReminderButton();
    showInstallButton();
    // The install sheet covers half the screen, so it never opens on its own during the first
    // two page views (a visitor arriving from Google sees the page, not a pop-up); the header
    // install button is always there.
    let views = 0;
    try { views = Number(localStorage.getItem("sakina:page-views") || 0) + 1; localStorage.setItem("sakina:page-views", String(views)); } catch (e) {}
    if (!isStandalone() && isMobile && views >= 3) setTimeout(() => showInstallSheet(false), 1500);
    if (isStandalone()) setTimeout(() => showNotificationOffer(false), 1800);
    if ("Notification" in window && Notification.permission === "granted") getRegistration().then(reg => { if (reg) subscribeRemotePush(reg, window.SakinaReminders && window.SakinaReminders.getPreferences ? window.SakinaReminders.getPreferences() : null, null, true); });
  }
  if ("xserviceWorker" in navigator) navigator.xserviceWorker.addEventListener("message", event => { if (event.data && event.data.type === "PUSH_SUBSCRIPTION_CHANGED") getRegistration().then(reg => { if (reg) subscribeRemotePush(reg, window.SakinaReminders && window.SakinaReminders.getPreferences ? window.SakinaReminders.getPreferences() : null, null, true); }); });

  window.SakinaPWA = {
    showInstallPrompt: () => showInstallSheet(true),
    showNotificationPrompt: () => showNotificationOffer(true),
    enableNotifications,
    getRegistration,
    syncPushPreferences: async (prefs, pending, onlyExisting) => subscribeRemotePush(await getRegistration(), prefs, pending, onlyExisting),
    startPushSubscribe,
    lastPushError,
    serverTestPush,
    refreshServerKey,
    isInstalled: isStandalone,
    toast
  };
  getRegistration();
  // Only devices that allowed notifications need the server key, so other visitors make no call.
  if ("Notification" in window && Notification.permission === "granted") refreshServerKey();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPwaUi, { once: true }); else initPwaUi();
})();