import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const ALLOWED = new Set(["https://sakinaquran.net", "https://www.sakinaquran.net"]);
const jsonHeaders = { "Content-Type": "application/json; charset=utf-8" };

function cors(origin: string | null) {
  const allowed = origin && ALLOWED.has(origin) ? origin : "https://sakinaquran.net";
  return {
    ...jsonHeaders,
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: cors(origin) });
  if (!origin || !ALLOWED.has(origin)) return new Response(JSON.stringify({ error: "origin_not_allowed" }), { status: 403, headers: cors(origin) });

  let body: any;
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: cors(origin) }); }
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
  const cfg = await db.from("push_server_config").select("vapid_public_key,vapid_private_key,vapid_subject,cron_secret").eq("id", "primary").maybeSingle();
  const enabled = await db.from("push_subscriptions").select("endpoint", { count: "exact", head: true }).eq("enabled", true);
  const newest = await db.from("push_subscriptions").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const last = await db.from("push_reminder_deliveries").select("sent_at").eq("status", "sent").order("sent_at", { ascending: false }).limit(1).maybeSingle();
  const c = cfg.data as Record<string, string> | null;
  const subject = c && typeof c.vapid_subject === "string" ? c.vapid_subject : "";
  const out = {
    ok: !subs.error && !cfg.error && !!c && !!c.vapid_public_key && !!c.vapid_private_key && !!c.cron_secret,
    subscriptions_table: subs.error ? `error ${subs.error.code || ""} ${subs.error.message || ""}`.trim().slice(0, 160) : "ok",
    server_config: cfg.error ? `error ${cfg.error.code || ""}` : c ? "ok" : "missing",
    vapid_public_key: c ? c.vapid_public_key || "" : "",
    vapid_private_key: !!(c && c.vapid_private_key),
    vapid_subject_kind: subject.startsWith("mailto:") ? "mailto" : subject.startsWith("https://") ? "https" : subject ? "other" : "missing",
    cron_secret: !!(c && c.cron_secret),
    deliveries_table: last.error ? `error ${last.error.code || ""}` : "ok",
    last_sent_at: last.data ? (last.data as Record<string, string>).sent_at || null : null,
    // How many devices are registered, and when the newest registered or refreshed: enough to see
    // whether a phone's registration reached the server, without any subscription data.
    devices_enabled: enabled.error ? null : enabled.count ?? 0,
    newest_device_at: newest.data ? (newest.data as Record<string, string>).updated_at || null : null,
  };
  return new Response(JSON.stringify(out), { status: 200, headers: cors(origin) });
}