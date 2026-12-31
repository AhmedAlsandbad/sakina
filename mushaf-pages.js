/* Sakina: the mushaf's pages kept on the device (row 124, «ضيف الستة كلهم»: reading with no internet).
   The page art is the King Fahd Complex's (1441H, Hafs), drawn as SVG by quran-svg; its notice allows use in websites and
   software. Every page is kept exactly as it was received, packed with gzip, and unpacked when it is opened. Loaded only
   when the mushaf opens. Two kinds: the last forty pages opened (oldest out first), and sets kept on purpose. */
(function () {
  "use strict";
  var DB = "sakina-pages-v1", RECENT = 40, AT_ONCE = 4, PER_PAGE = 195 * 1024, dbp = null, job = null, subs = [];
  var packs = typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!("indexedDB" in window)) return rej(new Error("no_idb"));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("art", { keyPath: "id" }); r.result.createObjectStore("list", { keyPath: "id" }); };
      r.onsuccess = function () { var d = r.result; d.onversionchange = function () { d.close(); dbp = null; }; d.onclose = function () { dbp = null; }; res(d); };
      r.onerror = function () { rej(r.error); }; r.onblocked = function () { rej(new Error("blocked")); };
    });
    dbp.catch(function () { dbp = null; });
    return dbp;
  }
  function run(mode, fn) {
    return db().then(function (d) { return new Promise(function (res, rej) {
      var t = d.transaction(["art", "list"], mode), out; out = fn(t.objectStore("art"), t.objectStore("list"));
      t.oncomplete = function () { res(out && "result" in out ? out.result : undefined); }; t.onabort = t.onerror = function () { rej(t.error || new Error("idb")); };
    }); });
  }
  var pack = function (text) { return packs ? new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer() : Promise.resolve(text); };
  var unpack = function (d) { return typeof d === "string" ? Promise.resolve(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); };
  var list = function () { return run("readonly", function (a, l) { return l.getAll(); }).then(function (r) { return r || []; }); };
  var ed = "", key = function (n) { return ed + n; };
  /* what is kept: { pages: Set, pinned: Set, bytes } */
  function status() { return list().then(function (r) { var o = { pages: new Set(), pinned: new Set(), bytes: 0, packs: packs }; r.forEach(function (x) { if (x.ed !== ed) return; o.pages.add(x.n); if (x.pin) o.pinned.add(x.n); o.bytes += x.size || 0; }); return o; }); }
  function get(n) { return run("readonly", function (a) { return a.get(key(n)); }).then(function (r) { return r ? unpack(r.d) : null; }); }
  function put(n, text, pin) {
    return pack(text).then(function (d) {
      return run("readwrite", function (a, l) {
        var q = l.get(key(n)); q.onsuccess = function () { var was = q.result; a.put({ id: key(n), d: d }); l.put({ id: key(n), ed: ed, n: n, at: Date.now(), pin: !!(pin || (was && was.pin)), size: d.byteLength || d.length * 2 }); };
      });
    });
  }
  /* a page seen again is a recent page again */
  function touch(n) { return run("readwrite", function (a, l) { var q = l.get(key(n)); q.onsuccess = function () { if (q.result) { q.result.at = Date.now(); l.put(q.result); } }; }); }
  function trim() {
    return list().then(function (r) {
      var old = r.filter(function (x) { return !x.pin && x.ed === ed; }).sort(function (a, b) { return b.at - a.at; }).slice(RECENT).concat(r.filter(function (x) { return x.ed !== ed && !x.pin; }));
      if (old.length) return run("readwrite", function (a, l) { old.forEach(function (x) { a.delete(x.id); l.delete(x.id); }); });
    });
  }
  function drop(pages) { return run("readwrite", function (a, l) { if (!pages) { a.clear(); l.clear(); } else pages.forEach(function (n) { a.delete(key(n)); l.delete(key(n)); }); }); }
  /* pages already kept are only marked as kept on purpose, so a stopped download goes on from where it was */
  function pin(pages) { return run("readwrite", function (a, l) { pages.forEach(function (n) { var q = l.get(key(n)); q.onsuccess = function () { if (q.result && !q.result.pin) { q.result.pin = true; l.put(q.result); } }; }); }); }
  var tell = function () { subs.forEach(function (f) { try { f(job); } catch (e) {} }); };
  function save(id, pages, fetchPage) {
    if (job) return Promise.reject(new Error("busy"));
    if (!packs && pages.length > 40) return Promise.reject(new Error("old"));
    var me = job = { id: id, total: pages.length, done: 0, stop: false };
    var end = function (err) { if (job === me) job = null; tell(); if (err) throw err; return me; };
    tell();
    return status().then(function (s) {
      var have = pages.filter(function (n) { return s.pages.has(n); }), left = pages.filter(function (n) { return !s.pages.has(n); });
      me.done = have.length; tell();
      var room = navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().then(function (e) { if (e.quota && e.quota - (e.usage || 0) < left.length * PER_PAGE * 1.1) throw new Error("room"); }, function () {}) : Promise.resolve();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      return room.then(function () { return pin(have); }).then(function () {
        var fail = null, next = function () {
          if (me.stop || fail || !left.length) return Promise.resolve();
          var n = left.shift();
          return fetchPage(n).then(function (t) { return put(n, t, true); }).then(function () { me.done++; tell(); return next(); }, function (e) { fail = fail || e || new Error("net"); });
        };
        return Promise.all(Array.from({ length: AT_ONCE }, next)).then(function () { if (fail) throw fail; });
      });
    }).then(function () { return end(); }, function (e) { return end(e); });
  }
  window.sakinaPages = {
    use: function (name) { ed = name + "/"; return this; },
    get: get, touch: function (n) { touch(n).catch(function () {}); },
    keep: function (n, text) { return put(n, text).then(trim).catch(function () {}); },
    status: status, save: save, drop: drop, packs: packs,
    job: function () { return job; }, stop: function () { if (job) { job.stop = true; } }, on: function (f) { subs.push(f); }
  };
})();
