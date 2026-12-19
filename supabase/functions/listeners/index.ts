import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import postgres from "npm:postgres@3.4.5";

/* «يستمعون الآن» on the radio cards. Each open Sakina tab that is playing a
   live station sends {sid, st} about once a minute (sid is a random id the
   browser makes; nothing personal). A row counts while its last ping is under
   150 seconds old, and rows older than 10 minutes are deleted. A tab that is
   not playing sends {sid} only, which removes its row and returns the counts.
   The table is UNLOGGED (counts are throwaway) and has RLS on with no policy,
   so it is reachable only through this function. */

const STATIONS = new Set(["cairo", "riyadh", "abudhabi", "sharjah", "mecca", "makkah", "oman", "zitouna", "roqiah"]);
const ALLOWED = new Set(["https://sakinaquran.net", "https://www.sakinaquran.net", "https://raw.githack.com"]);
const sql = postgres(Deno.env.get("SUPABASE_DB_URL") ?? "", { max: 1, prepare: false, idle_timeout: 20 });
let ready: Promise<unknown> | null = null;

function headers(origin: string | null) {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin && ALLOWED.has(origin) ? origin : "https://sakinaquran.net",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}

async function setup() {
  await sql`create unlogged table if not exists public.station_listeners (
    sid text primary key,
    station text not null,
    seen timestamptz not null default now())`;
  await sql`alter table public.station_listeners enable row level security`;
}

Deno.serve(async (req) => {
  const h = headers(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "method" }), { status: 405, headers: h });
  try {
    ready ??= setup().catch((e) => { ready = null; throw e; });
    await ready;
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const sid = typeof body.sid === "string" && /^[a-z0-9]{12,40}$/.test(body.sid) ? body.sid : null;
    const st = typeof body.st === "string" && STATIONS.has(body.st) ? body.st : null;
    if (sid && st) {
      await sql`insert into public.station_listeners (sid, station, seen) values (${sid}, ${st}, now())
        on conflict (sid) do update set station = excluded.station, seen = now()`;
    } else if (sid) {
      await sql`delete from public.station_listeners where sid = ${sid}`;
    }
    if (Math.random() < 0.1) await sql`delete from public.station_listeners where seen < now() - interval '10 minutes'`;
    const rows = await sql`select station, count(*)::int as n from public.station_listeners
      where seen > now() - interval '150 seconds' group by station`;
    const counts: Record<string, number> = {};
    let total = 0;
    for (const r of rows) { counts[r.station as string] = r.n as number; total += r.n as number; }
    return new Response(JSON.stringify({ counts, total }), { headers: h });
  } catch (_e) {
    return new Response(JSON.stringify({ error: "unavailable" }), { status: 503, headers: h });
  }
});
