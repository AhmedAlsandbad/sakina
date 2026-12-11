#!/usr/bin/env node
// Mock test for the sw-core.js install handler (copy-forward precache).
// Loads the real sw-core.js in a vm with fake CacheStorage/fetch and proves:
//   1. unchanged ?v= entries are copied from the old cache, not fetched;
//      unversioned entries (incl. /) are always refetched with cache:"reload";
//   2. a non-critical 404 does not fail install;
//   3. a critical 404 fails install and skipWaiting is never called;
//   4. skipWaiting happens only after precaching completes.
// Run: node scripts/sw_install_qa.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://sakinaquran.net";
const source = readFileSync(join(ROOT, "sw-core.js"), "utf8");
const shellBlock = source.match(/const SHELL = \[(.*?)\];/s)[1];
const SHELL = [...shellBlock.matchAll(/"([^"]+)"/g)].map(m => m[1]);
const V = source.match(/const V = "(sakina-[^"]+)";/)[1];
const abs = url => new URL(url, ORIGIN).href;

let failures = 0;
const check = (label, cond) => {
  console.log(`${cond ? "ok" : "FAIL"} - ${label}`);
  if (!cond) failures++;
};

function makeResponse(url, status = 200) {
  return {
    url: abs(url), ok: status >= 200 && status < 300, status, type: "basic",
    clone() { return makeResponse(url, status); },
    async text() { return `body:${url}`; },
    async json() { return {}; }
  };
}

// Build a fresh worker environment. `seed` maps cache name -> [urls] already cached;
// `notFound` is a set of SHELL urls whose fetch returns 404.
function loadWorker({ seed = {}, notFound = new Set() } = {}) {
  const order = [];       // event log: put:<url>, fetch:<url>, skipWaiting
  const fetches = [];     // {url, cache}
  const stores = new Map(); // cache name -> Map(absUrl -> response)
  for (const [name, urls] of Object.entries(seed)) {
    stores.set(name, new Map(urls.map(u => [abs(u), makeResponse(u)])));
  }
  const openCache = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async put(url, response) { order.push(`put:${url}`); store.set(abs(url), response); },
      async match(url) { return store.get(abs(url)); },
      async keys() { return [...store.keys()].map(url => ({ url })); },
      async delete(url) { return store.delete(abs(url)); },
      async addAll() { throw new Error("cache.addAll must not be used"); }
    };
  };
  const caches = {
    async open(name) { return openCache(name); },
    async match(url) {
      for (const store of stores.values()) {
        const hit = store.get(abs(url));
        if (hit) return hit.clone();
      }
      return undefined;
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  const listeners = {};
  const self = {
    addEventListener(type, fn) { listeners[type] = fn; },
    skipWaiting() { order.push("skipWaiting"); return Promise.resolve(); },
    location: { origin: ORIGIN },
    registration: { showNotification: async () => {} },
    clients: { claim: async () => {}, matchAll: async () => [] }
  };
  const fetchMock = async (url, init = {}) => {
    fetches.push({ url, cache: init.cache });
    await new Promise(r => setTimeout(r, 5)); // make ordering observable
    order.push(`fetch:${url}`);
    return makeResponse(url, notFound.has(url) ? 404 : 200);
  };
  const sandbox = {
    self, caches, fetch: fetchMock, console, URL, setTimeout, clearTimeout,
    Response, Intl, clients: self.clients
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: "sw-core.js" });
  return { listeners, order, fetches, stores };
}

async function runInstall(worker) {
  let waited;
  worker.listeners.install({ waitUntil(p) { waited = p; } });
  return waited;
}

// --- Scenario 1: copy-forward -------------------------------------------------
{
  const versioned = SHELL.filter(u => u.includes("?v="));
  const unversioned = SHELL.filter(u => !u.includes("?v="));
  const seeded = versioned.slice(0, Math.ceil(versioned.length / 2));
  // Seed the old cache with half the versioned entries plus the old homepage.
  const w = loadWorker({ seed: { "sakina-old": [...seeded, "/"] } });
  await runInstall(w);
  const fetchedUrls = w.fetches.map(f => f.url);
  check("seeded ?v= entries copied, not fetched", seeded.every(u => !fetchedUrls.includes(u)));
  check("unseeded ?v= entries fetched", versioned.filter(u => !seeded.includes(u)).every(u => fetchedUrls.includes(u)));
  check("unversioned entries always refetched (incl. /, no stale homepage pin)",
    unversioned.every(u => fetchedUrls.includes(u)));
  check("every fetch uses cache:\"reload\"", w.fetches.every(f => f.cache === "reload"));
  const newCache = w.stores.get(V);
  check("new cache holds every SHELL entry", SHELL.every(u => newCache.has(abs(u))));
  const skipAt = w.order.indexOf("skipWaiting");
  const lastPutAt = w.order.map((e, i) => [e, i]).filter(([e]) => e.startsWith("put:")).at(-1)[1];
  check("skipWaiting after precache completes", skipAt > lastPutAt);
}

// --- Scenario 2: non-critical 404 does not fail install -----------------------
{
  const nonCritical = SHELL.find(u => u.startsWith("/analytics.js"));
  const w = loadWorker({ notFound: new Set([nonCritical]) });
  let rejected = false;
  await runInstall(w).catch(() => { rejected = true; });
  check("non-critical 404: install still succeeds", !rejected);
  check("non-critical 404: skipWaiting still called", w.order.includes("skipWaiting"));
  check("non-critical 404: failed entry absent, rest precached",
    !w.stores.get(V).has(abs(nonCritical)) && w.stores.get(V).size === SHELL.length - 1);
}

// --- Scenario 3: critical 404 fails install -----------------------------------
{
  const critical = SHELL.find(u => u.startsWith("/app-core.js"));
  const w = loadWorker({ notFound: new Set([critical]) });
  let rejected = false;
  await runInstall(w).catch(() => { rejected = true; });
  check("critical 404: install fails (old worker keeps serving)", rejected);
  check("critical 404: skipWaiting never called", !w.order.includes("skipWaiting"));
}

console.log(failures ? `\nSW install QA FAILED: ${failures} check(s)` : "\nSW install QA passed");
process.exit(failures ? 1 : 0);
