"use strict";
(function () {
  if (window.__sakinaMediaSessionEnhancer) return;
  window.__sakinaMediaSessionEnhancer = true;
  if (!("mediaSession" in navigator) || !("MediaMetadata" in window)) return;

  var audio = document.getElementById("audio");
  if (!audio) return;
  var ms = navigator.mediaSession;
  var lastMeta = "";
  var lastPositionAt = 0;

  function text(id) {
    var el = document.getElementById(id);
    return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function isLive() {
    var badge = document.getElementById("liveBadge");
    return !!(badge && !badge.hidden);
  }

  function classify() {
    var title = text("shTitle");
    var artist = text("shSub");
    var eyebrow = text("shEyebrow");
    var joined = title + " " + artist + " " + eyebrow;
    if (isLive()) return { title: title || "إذاعة القرآن الكريم", artist: artist || "بث مباشر", album: "بث مباشر • سكينة قرآن" };
    if (/رقية|الرقيه/.test(joined)) return { title: title || "الرقية الشرعية", artist: artist || "سكينة قرآن", album: "الرقية الشرعية • سكينة قرآن" };
    return { title: title || "القرآن الكريم", artist: artist || "سكينة قرآن", album: "القرآن الكريم • سكينة قرآن" };
  }

  function action(name, handler) {
    try { ms.setActionHandler(name, handler); } catch (e) {}
  }

  function syncPlaybackState(state) {
    try {
      if (state) ms.playbackState = state;
      else ms.playbackState = audio.ended ? "none" : (audio.paused ? "paused" : "playing");
    } catch (e) {}
  }

  function syncPosition(force) {
    if (!ms.setPositionState || isLive()) return;
    var duration = audio.duration;
    var position = audio.currentTime;
    if (!isFinite(duration) || duration <= 0 || !isFinite(position)) return;
    var now = Date.now();
    if (!force && now - lastPositionAt < 1800) return;
    lastPositionAt = now;
    try {
      ms.setPositionState({
        duration: duration,
        position: Math.max(0, Math.min(position, duration)),
        playbackRate: audio.playbackRate || 1
      });
    } catch (e) {}
  }

  function safeSeek(delta) {
    if (isLive()) return;
    var duration = audio.duration;
    if (!isFinite(duration) || duration <= 0) return;
    audio.currentTime = Math.max(0, Math.min((audio.currentTime || 0) + delta, duration));
    syncPosition(true);
  }

  function seekForward(event) {
    safeSeek(event && isFinite(event.seekOffset) ? event.seekOffset : 15);
  }

  function seekBackward(event) {
    safeSeek(-(event && isFinite(event.seekOffset) ? event.seekOffset : 15));
  }

  function seekTo(event) {
    if (isLive() || !event || !isFinite(event.seekTime) || !isFinite(audio.duration) || audio.duration <= 0) return;
    audio.currentTime = Math.max(0, Math.min(event.seekTime, audio.duration));
    syncPosition(true);
  }

  function configureSeekActions() {
    if (isLive()) {
      action("seekforward", null);
      action("seekbackward", null);
      action("seekto", null);
      /* Dec 31 (his lock screen showed an empty --:-- bar for a station): an endless duration tells the system the
         stream is live; where that is not taken, the bar is cleared as before */
      if (ms.setPositionState) {
        try { ms.setPositionState({ duration: Infinity, position: 0, playbackRate: 1 }); }
        catch (e) { try { ms.setPositionState(); } catch (e2) {} }
      }
      return;
    }
    action("seekforward", seekForward);
    action("seekbackward", seekBackward);
    action("seekto", seekTo);
  }

  function refreshMetadata() {
    try {
      configureSeekActions();
      /* ui-refresh.js draws the cover (reciter photo or Sakina artwork) and writes the
         metadata itself; this plain version is only the fallback when it is not there. */
      if (window.__sakinaLockArt) return;
      var info = classify();
      var signature = [info.title, info.artist, info.album, isLive() ? "live" : "file"].join("|");
      if (signature === lastMeta) return;
      lastMeta = signature;
      ms.metadata = new MediaMetadata({
        title: info.title,
        artist: info.artist,
        album: info.album,
        artwork: [
          { src: location.origin + "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: location.origin + "/icon-512.png", sizes: "512x512", type: "image/png" }
        ]
      });
    } catch (e) {}
  }

  /*
   * Do not override play/pause/next/previous here. app-core.js owns those
   * actions because it must update P.want, queue state and Sakina's UI too.
   * This enhancer only owns seek actions, hiding them entirely for live radio,
   * and synchronizes metadata/playback state with the operating system.
   */
  configureSeekActions();

  audio.addEventListener("play", function () { refreshMetadata(); syncPlaybackState("playing"); syncPosition(true); });
  audio.addEventListener("playing", function () { refreshMetadata(); syncPlaybackState("playing"); });
  /* row 108: a reconnect pauses the element for a moment while the listener still wants the station; keep «playing» */
  audio.addEventListener("pause", function () { var i = null; try { i = window.sakinaApp && window.sakinaApp.info && window.sakinaApp.info(); } catch (e) {}
    syncPlaybackState(audio.ended ? "none" : (i && i.playing ? "playing" : "paused")); syncPosition(true); });
  audio.addEventListener("ended", function () { syncPlaybackState("none"); });
  audio.addEventListener("loadedmetadata", function () { refreshMetadata(); syncPosition(true); });
  audio.addEventListener("durationchange", function () { refreshMetadata(); syncPosition(true); });
  audio.addEventListener("ratechange", function () { syncPosition(true); });
  audio.addEventListener("timeupdate", function () { syncPosition(false); });

  var watched = ["shTitle", "shSub", "shEyebrow", "liveBadge"].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if (watched.length && "MutationObserver" in window) {
    var observer = new MutationObserver(function () {
      lastMeta = "";
      refreshMetadata();
    });
    watched.forEach(function (el) {
      observer.observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    });
  }

  refreshMetadata();
  syncPlaybackState();
})();
