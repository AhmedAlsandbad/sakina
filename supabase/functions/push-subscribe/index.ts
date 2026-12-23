import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import webpush from "npm:web-push@3.6.7";
import { createECDH } from "node:crypto";
import { Buffer } from "node:buffer";

const ALLOWED = new Set(["https://sakinaquran.net", "https://www.sakinaquran.net"]);
const jsonHeaders = { "Content-Type": "application/json; charset=utf-8" };

function cors(origin: string | null) {
  const allowed = origin && ALLOWED.has(origin) ? origin : "https://sakinaquran.net";
  return {
    ...jsonHeaders,
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}

function validPreferences(p: unknown) {
  if (!p || typeof p !== "object") return {};
  const x = p as Record<string, unknown>;
  return {
    version: 1,
    enabled: x.enabled !== false,
    city: typeof x.city === "string" ? x.city.slice(0, 32) : "dubai",
    leadMinutes: [0, 5, 10, 15].includes(Number(x.leadMinutes)) ? Number(x.leadMinutes) : 0,
    prayers: typeof x.prayers === "object" && x.prayers ? x.prayers : {},
    adhkar: typeof x.adhkar === "object" && x.adhkar ? x.adhkar : {},
    kahf: validKahf(x.kahf),
    wird: validWird(x.wird),
    fast: validFast(x.fast),
    // Language of the reminder texts: the language of the pages the person saved them on.
    lang: x.lang === "en" ? "en" : "ar",
    // Coordinates are stored only for «موقعي الحالي» (city "geo"), validated
    // and rounded; choosing a city stores no location at all.
    ...validGeo(x),
    ...validKahfLater(x.kahfLaterAt),
  };
}

function validGeo(x: Record<string, unknown>) {
  if (x.city !== "geo") return {};
  const g = (x.geo && typeof x.geo === "object" ? x.geo : {}) as Record<string, unknown>;
  const lat = Number(g.lat), lng = Number(g.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return {};
  let tz = typeof g.tz === "string" ? g.tz.slice(0, 64) : "";
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); } catch { tz = ""; }
  const method = [2, 3, 4, 5, 9, 10, 12, 13, 15, 16, 17, 18, 19, 21, 23].includes(Number(g.method))
    ? Number(g.method)
    : (tz === "Africa/Cairo" ? 5 : tz === "Asia/Dubai" ? 16 : tz === "Asia/Riyadh" ? 4 : 3);
  return { geo: { lat: Math.round(lat * 10000) / 10000, lng: Math.round(lng * 10000) / 10000, tz, method } };
}
// Friday Surat Al-Kahf reminder; rows saved before it existed are treated as on at 09:00.
function validKahf(k: unknown) {
  const x = (k && typeof k === "object" ? k : {}) as Record<string, unknown>;
  const time = typeof x.time === "string" && /^\d{2}:\d{2}$/.test(x.time) ? x.time : "09:00";
  return { enabled: x.enabled !== false, time };
}
// Daily wird reminder at a user-chosen time; opt-in, so rows/clients that
// predate it (no wird field) stay off until the person turns it on.
function validWird(w: unknown) {
  const x = (w && typeof w === "object" ? w : {}) as Record<string, unknown>;
  const time = typeof x.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : "08:00";
  return { enabled: x.enabled === true, time };
}
// Fasting reminders (Dec 2026): the night before a sunnah fast, and suhoor in
// Ramadan. Opt-in, like the wird.
function validFast(f: unknown) {
  const x = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
  const time = typeof x.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : "21:00";
  return { enabled: x.enabled === true, time, suhoor: x.suhoor === true };
}
// "Read later" from the Kahf notification: accepted only for the next 12 hours.
function validKahfLater(v: unknown) {
  const at = Number(v);
  const now = Date.now();
  return Number.isFinite(at) && at > now && at < now + 12 * 3600000 ? { kahfLaterAt: Math.round(at) } : {};
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: cors(origin) });
  }
  // GET ?health=1: a read-only check of the push setup (tables and server keys present, the
  // public key in use, when a reminder was last sent). It returns no subscription data.
  if (req.method === "GET" && new URL(req.url).searchParams.get("health") === "1") return health(origin);
  // GET ?config=1: the VAPID public key browsers must subscribe with (the site reads it at load,
  // so a repaired key reaches every device without a site release).
  if (req.method === "GET" && new URL(req.url).searchParams.get("config") === "1") return publicConfig(origin);
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: cors(origin) });
  if (!origin || !ALLOWED.has(origin)) return new Response(JSON.stringify({ error: "origin_not_allowed" }), { status: 403, headers: cors(origin) });

  let body: any;
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: cors(origin) }); }
  if (body?.action === "test") return testPush(origin, body?.endpoint);
  const s = body?.subscription;
  if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://") || !s.keys || typeof s.keys.p256dh !== "string" || typeof s.keys.auth !== "string") {
    return new Response(JSON.stringify({ error: "invalid_subscription" }), { status: 400, headers: cors(origin) });
  }
  if (s.endpoint.length > 2048 || s.keys.p256dh.length > 512 || s.keys.auth.length > 256) {
    return new Response(JSON.stringify({ error: "subscription_too_large" }), { status: 400, headers: cors(origin) });
  }

  const prefs = validPreferences(body?.preferences);
  const timezone = typeof body?.timezone === "string" ? body.timezone.slice(0, 64) : "Asia/Dubai";
  const locale = typeof body?.locale === "string" ? body.locale.slice(0, 24) : "ar";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return new Response(JSON.stringify({ error: "server_config" }), { status: 500, headers: cors(origin) });
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const row = {
    endpoint: s.endpoint,
    p256dh: s.keys.p256dh,
    auth: s.keys.auth,
    expiration_time: Number.isFinite(Number(s.expirationTime)) ? Number(s.expirationTime) : null,
    preferences: prefs,
    timezone,
    locale,
    enabled: (prefs as any).enabled !== false,
    failure_count: 0,
    updated_at: new Date().toISOString(),
    last_seen_at: new Date().toISOString(),
  };
  const { error } = await db.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (error) {
    console.error("push-subscribe db error", error.code, error.message);
    // The Postgres error code (for example 42703, a missing column) lets the site show the cause.
    return new Response(JSON.stringify({ error: "database_error", code: error.code || "" }), { status: 500, headers: cors(origin) });
  }
  return new Response(JSON.stringify({ ok: true, enabled: row.enabled }), { status: 200, headers: cors(origin) });
});

async function health(origin: string | null) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return new Response(JSON.stringify({ ok: false, error: "server_config" }), { status: 500, headers: cors(origin) });
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const subs = await db.from("push_subscriptions").select("endpoint,p256dh,auth,expiration_time,preferences,timezone,locale,enabled,failure_count,updated_at,last_seen_at").limit(0);
  const repair = await ensureVapidKeys(db);
  const cfg = await db.from("push_server_config").select("vapid_public_key,vapid_private_key,vapid_subject,cron_secret").eq("id", "primary").maybeSingle();
  const enabled = await db.from("push_subscriptions").select("endpoint", { count: "exact", head: true }).eq("enabled", true);
  const newest = await db.from("push_subscriptions").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const countStatus = async (status: string) => { const r = await db.from("push_reminder_deliveries").select("subscription_id", { count: "exact", head: true }).eq("status", status); return r.error ? null : r.count ?? 0; };
  const [reserved, sentCount, failedCount] = [await countStatus("reserved"), await countStatus("sent"), await countStatus("failed")];
  const lastFail = await db.from("push_reminder_deliveries").select("reminder_key,error_text,created_at").eq("status", "failed").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const last = await db.from("push_reminder_deliveries").select("sent_at").eq("status", "sent").order("sent_at", { ascending: false }).limit(1).maybeSingle();
  const c = cfg.data as Record<string, string> | null;
  const subject = c && typeof c.vapid_subject === "string" ? c.vapid_subject : "";
  const out = {
    ok: !subs.error && !cfg.error && !!c && !!c.vapid_public_key && !!c.vapid_private_key && !!c.cron_secret,
    subscriptions_table: subs.error ? `error ${subs.error.code || ""} ${subs.error.message || ""}`.trim().slice(0, 160) : "ok",
    server_config: cfg.error ? `error ${cfg.error.code || ""}` : c ? "ok" : "missing",
    vapid_public_key: c ? c.vapid_public_key || "" : "",
    vapid_private_key: !!(c && c.vapid_private_key),
    vapid_keys: repair,
    vapid_subject_kind: subject.startsWith("mailto:") ? "mailto" : subject.startsWith("https://") ? "https" : subject ? "other" : "missing",
    cron_secret: !!(c && c.cron_secret),
    deliveries_table: last.error ? `error ${last.error.code || ""}` : "ok",
    last_sent_at: last.data ? (last.data as Record<string, string>).sent_at || null : null,
    // How many devices are registered, and when the newest registered or refreshed: enough to see
    // whether a phone's registration reached the server, without any subscription data.
    deliveries: { reserved, sent: sentCount, failed: failedCount },
    // Kind of reminder (before the first ":") and the push service's answer, never the device.
    last_failure: lastFail.error ? { error: `query ${lastFail.error.code || ""}` } : lastFail.data ? { kind: String((lastFail.data as any).reminder_key || "").split(":")[0], error: String((lastFail.data as any).error_text || "").slice(0, 160), at: (lastFail.data as any).created_at || null } : null,
    devices_enabled: enabled.error ? null : enabled.count ?? 0,
    newest_device_at: newest.data ? (newest.data as Record<string, string>).updated_at || null : null,
  };
  return new Response(JSON.stringify(out), { status: 200, headers: cors(origin) });
}
// POST {action:"test", endpoint}: sends one test notification to that registered device only,
// at most once every 10 minutes, and says what the push service answered.
async function testPush(origin: string | null, endpoint: unknown) {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors(origin) });
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 2048) return reply({ ok: false, error: "invalid_endpoint" }, 400);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return reply({ ok: false, error: "server_config" }, 500);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: sub, error: subErr } = await db.from("push_subscriptions").select("id,endpoint,p256dh,auth,preferences").eq("endpoint", endpoint).maybeSingle();
  if (subErr) return reply({ ok: false, error: "database_error", code: subErr.code || "" }, 500);
  if (!sub) return reply({ ok: false, error: "not_registered" }, 404);
  await ensureVapidKeys(db);
  const { data: cfg, error: cfgErr } = await db.from("push_server_config").select("vapid_public_key,vapid_private_key,vapid_subject").eq("id", "primary").maybeSingle();
  if (cfgErr || !cfg) return reply({ ok: false, error: "missing_config" }, 503);
  const key = `test:${Math.floor(Date.now() / 600000)}`;
  const { error: reserveErr } = await db.from("push_reminder_deliveries").insert({ subscription_id: sub.id, reminder_key: key, status: "reserved" });
  if (reserveErr) return reply({ ok: false, error: reserveErr.code === "23505" ? "too_soon" : "database_error", code: reserveErr.code || "" }, reserveErr.code === "23505" ? 429 : 500);
  const en = (sub.preferences as any)?.lang === "en";
  const payload = JSON.stringify(en
    ? { title: "Sakina · Test notification", body: "Notifications reach this device even while Sakina is closed.", url: "/en/", tag: "sakina-server-test", lang: "en", icon: "/icon-192.png", badge: "/icon-192.png" }
    : { title: "سكينة قرآن · إشعار تجربة", body: "الإشعارات بتوصل للجهاز ده حتى وسكينة مقفول.", url: "/", tag: "sakina-server-test", lang: "ar", icon: "/icon-192.png", badge: "/icon-192.png" });
  try {
    webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public_key, cfg.vapid_private_key);
    const res = await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 300, urgency: "high" });
    await db.from("push_reminder_deliveries").update({ status: "sent", sent_at: new Date().toISOString(), error_text: null }).eq("subscription_id", sub.id).eq("reminder_key", key);
    return reply({ ok: true, push_status: res?.statusCode || 201 });
  } catch (e: any) {
    const status = Number(e?.statusCode || e?.status || 0); const message = String(e?.body || e?.message || e).slice(0, 200);
    await db.from("push_reminder_deliveries").update({ status: "failed", error_text: `${status} ${message}`.slice(0, 300) }).eq("subscription_id", sub.id).eq("reminder_key", key);
    if (status === 404 || status === 410) await db.from("push_subscriptions").update({ enabled: false }).eq("id", sub.id);
    return reply({ ok: false, error: "push_failed", push_status: status, push_error: message.slice(0, 120) }, 502);
  }
}

const b64url = (buf: Uint8Array) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (v: string) => new Uint8Array(Buffer.from(v.replace(/-/g, "+").replace(/_/g, "/"), "base64"));

// The stored VAPID pair must be a real P-256 key pair whose public half matches the private key,
// or every push service rejects the JWT (Apple: "VAPID public key must be on the P-256 curve").
// When the public key is wrong it is derived again from the private key; only when the private
// key itself is unusable is a new pair made. A valid pair is never touched, so calling this from
// a public route cannot rotate keys. The private key never leaves the database.
async function ensureVapidKeys(db: any): Promise<string> {
  const { data: cfg, error } = await db.from("push_server_config").select("vapid_public_key,vapid_private_key").eq("id", "primary").maybeSingle();
  if (error || !cfg) return "missing";
  let derived = "";
  try {
    const priv = fromB64url(String(cfg.vapid_private_key || "").trim());
    if (priv.length === 32) { const ecdh = createECDH("prime256v1"); ecdh.setPrivateKey(priv); derived = b64url(ecdh.getPublicKey()); }
  } catch { derived = ""; }
  if (derived && derived === String(cfg.vapid_public_key || "").trim()) return "ok";
  let update: Record<string, string>;
  let state: string;
  if (derived) { update = { vapid_public_key: derived }; state = "public_key_repaired"; }
  else { const keys = webpush.generateVAPIDKeys(); update = { vapid_public_key: keys.publicKey, vapid_private_key: keys.privateKey }; state = "new_pair"; }
  const { error: upErr } = await db.from("push_server_config").update(update).eq("id", "primary");
  if (upErr) { console.error("vapid repair", upErr.code, upErr.message); return `repair_failed ${upErr.code || ""}`.trim(); }
  console.log("vapid keys", state);
  return state;
}

async function publicConfig(origin: string | null) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return new Response(JSON.stringify({ error: "server_config" }), { status: 500, headers: cors(origin) });
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  await ensureVapidKeys(db);
  const { data: cfg } = await db.from("push_server_config").select("vapid_public_key").eq("id", "primary").maybeSingle();
  if (!cfg || !cfg.vapid_public_key) return new Response(JSON.stringify({ error: "missing_config" }), { status: 503, headers: cors(origin) });
  return new Response(JSON.stringify({ vapidPublicKey: cfg.vapid_public_key }), { status: 200, headers: { ...cors(origin), "Cache-Control": "public, max-age=300" } });
}
