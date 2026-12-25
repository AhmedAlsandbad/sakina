/* Sakina shared runtime loader.
   Critical PWA/UI functionality lives here so it is independent from analytics blockers. */
(function () {
  if (window.__sakinaPwaLoader) return;
  window.__sakinaPwaLoader = true;

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }

  var EN = document.documentElement.lang === "en";
  var INSTALL_LABEL = EN ? "Add Sakina to your home screen" : "إضافة سكينة إلى الشاشة الرئيسية";
  var INSTALL_TITLE = EN ? "Install Sakina" : "ثبّت سكينة";

  function ensureInstallShortcut() {
    if (isStandalone()) return;
    var ua = navigator.userAgent || "";
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!mobile) return;

    var btn = document.getElementById("installBtn");
    if (btn) {
      btn.hidden = false;
      btn.setAttribute("aria-label", INSTALL_LABEL);
      btn.title = INSTALL_TITLE;
      return;
    }

    if (document.getElementById("sakinaInstallShortcut")) return;
    var hd = document.querySelector("header.top .hd");
    if (hd) {
      var hb = document.createElement("button");
      hb.id = "sakinaInstallShortcut";
      hb.className = "icon-btn";
      hb.type = "button";
      hb.setAttribute("aria-label", INSTALL_LABEL);
      hb.title = INSTALL_TITLE;
      hb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>';
      hb.addEventListener("click", function () {
        try { if (window.sakinaTrack) window.sakinaTrack("pwa_install_shortcut_click", { page_path: location.pathname }); } catch (e) {}
        if (window.SakinaPWA && window.SakinaPWA.showInstallPrompt) window.SakinaPWA.showInstallPrompt();
      });
      hd.insertBefore(hb, hd.firstChild);
      window.addEventListener("appinstalled", function () { if (hb && hb.remove) hb.remove(); });
      return;
    }
    if (!document.getElementById("sakinaInstallShortcutStyle")) {
      var style = document.createElement("style");
      style.id = "sakinaInstallShortcutStyle";
      style.textContent = ".sakina-install-shortcut{position:fixed;z-index:99989;left:16px;top:calc(72px + env(safe-area-inset-top));display:grid;place-items:center;width:46px;height:46px;border:1px solid rgba(226,184,92,.45);background:#102a23;color:#f2d487;box-shadow:0 10px 28px rgba(0,0,0,.28);border-radius:50%;font:600 18px 'Readex Pro',system-ui,sans-serif;cursor:pointer}.sakina-install-shortcut:hover{transform:translateY(-1px)}";
      document.head.appendChild(style);
    }

    var fallback = document.createElement("button");
    fallback.id = "sakinaInstallShortcut";
    fallback.className = "sakina-install-shortcut";
    fallback.type = "button";
    fallback.setAttribute("aria-label", INSTALL_LABEL);
    fallback.title = INSTALL_TITLE;
    fallback.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>';
    fallback.addEventListener("click", function () {
      try { if (window.sakinaTrack) window.sakinaTrack("pwa_install_shortcut_click", { page_path: location.pathname }); } catch (e) {}
      if (window.SakinaPWA && window.SakinaPWA.showInstallPrompt) window.SakinaPWA.showInstallPrompt();
    });
    document.body.appendChild(fallback);
    window.addEventListener("appinstalled", function () { if (fallback && fallback.remove) fallback.remove(); });
  }

  function loadPlayerUi() {
    if (!document.getElementById("dock") || document.querySelector('link[data-sakina-player-ui]')) return;
    if (document.documentElement.hasAttribute("data-sakina-css-bundle")) return; // index.html loads app.bundle.css itself
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/player-ui.css?v=a3662be7";
    l.dataset.sakinaPlayerUi = "1";
    document.head.appendChild(l);
  }

  function loadUiRefreshCss() {
    if (document.querySelector('link[data-sakina-ui-refresh]')) return;
    if (document.documentElement.hasAttribute("data-sakina-css-bundle")) return; // included in app.bundle.css
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/ui-refresh.css?v=d18732a1";
    l.dataset.sakinaUiRefresh = "1";
    document.head.appendChild(l);
  }

  function loadMediaSession() {
    if (!document.getElementById("audio") || !("mediaSession" in navigator)) return;
    if (document.querySelector('script[data-sakina-media-session]')) return;
    var m = document.createElement("script");
    m.src = "https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/media-session.js?v=a767f0ba";
    m.defer = true;
    m.dataset.sakinaMediaSession = "1";
    document.head.appendChild(m);
  }

  // Runtime scripts are injected together with async=false: they download in
  // parallel but still execute in insertion order. A script that fails to load
  // fires onerror and does not block the ones after it (same fall-through as the
  // previous serial onload/onerror chain).
  function queueScript(src, markerKey) {
    var s = document.createElement("script");
    s.src = src;
    s.async = false;
    if (markerKey) s.dataset[markerKey] = "1";
    document.head.appendChild(s);
  }

  function loadRuntimeScripts() {
    // ui-refresh.js / ux-enhancements.js only enhance homepage DOM (#sheet player,
    // #v-radio/#hero, #v-quran reader, #capTitle/#audio) and expose no globals other
    // code depends on, so SEO pages skip both (~31KB). #sheet exists only in index.html,
    // same gating pattern as smart-audio (#audio) and media-session above.
    var isHome = !!document.getElementById("sheet");
    if (!document.querySelector('script[data-sakina-pwa]')) queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/pwa.js?v=9d835665", "sakinaPwa");
    if (isHome && !document.querySelector('script[data-sakina-ui-refresh]')) queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/ui-refresh.js?v=dd86cd42", "sakinaUiRefresh");
    // Non-critical modules (reminders, UX extras, smart audio cache) wait for
    // idle time or first interaction so they never compete with first paint
    // or with the audio stream on slow connections.
    var deferred = false;
    function loadDeferred() {
      if (deferred) return; deferred = true;
      queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/push-config.js?v=15781e39");
      if (!document.querySelector('script[data-sakina-reminders]')) queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/reminders.js?v=8640bea5", "sakinaReminders");
      if (isHome && !document.querySelector('script[data-sakina-ux]')) queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/ux-enhancements.js?v=d21f8563", "sakinaUx");
      if (document.getElementById("audio") && !document.querySelector('script[data-sakina-smart-audio]')) {
        queueScript("https://cdn.jsdelivr.net/gh/AhmedAlsandbad/sakina@57709a89dfd1cb54fd2bcf57324e6f42cddd6ccc/smart-audio-cache.js?v=4218a866", "sakinaSmartAudio");
      }
    }
    if ("requestIdleCallback" in window) requestIdleCallback(loadDeferred, { timeout: 3000 });
    else setTimeout(loadDeferred, 2500);
    ["pointerdown", "keydown"].forEach(function (ev) {
      addEventListener(ev, loadDeferred, { once: true, passive: true });
    });
  }

  function initSharedPwa() {
    loadPlayerUi();
    loadUiRefreshCss();
    loadMediaSession();
    ensureInstallShortcut();
    loadRuntimeScripts();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSharedPwa, { once: true });
  else initSharedPwa();
})();
