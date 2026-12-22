# Ramadan test — 14-day measurement plan

Free test, no ads, nothing published externally by this change. Goal: learn,
before Ramadan 1448 (expected Monday 8 February 2027 by the Umm al-Qura
calendar, subject to moon sighting), which channel brings people to Sakina and
which makes them come back.

## What shipped

- `/ramadan/` and `/en/ramadan/` carry today's Dubai, Cairo and Riyadh
  imsak/fajr/iftar/isha cards in the HTML itself (from
  `scripts/data/prayer-times.json`, refreshed daily by the Prayer times
  workflow), each with method and timezone. The city picker still loads any
  other city live, and `?city=<slug>` preselects the shared city.
- Each card has a light WhatsApp share link (text card via wa.me) tagged:

  `?city=<slug>&utm_source=whatsapp&utm_medium=share&utm_campaign=ramadan_test&utm_content=<slug>`

- Social posts (when Mo chooses to publish) must use the distinct tags
  `utm_source=facebook|instagram|tiktok|x&utm_medium=social&utm_campaign=ramadan_test&utm_content=<slug>`
  so WhatsApp (`medium=share`) never mixes with social (`medium=social`).
- Analytics is the existing GA4 (`analytics.js`) only — no new tracker.
  Events already sent: `ramadan_city`, `ramadan_juz`, `ramadan_plan`, and now
  `ramadan_share_whatsapp` (with `city`).

## Window

- Day 0: the day this change goes live. Measure days 1–14 after it, and the
  14 days before it as the baseline, same weekdays where possible.
- Do not change the Ramadan pages' titles or card layout during the window;
  the daily times refresh is expected and is not a change.

## Compare after 14 days

1. **Google clicks (Search Console)** — Performance, pages `/ramadan/` and
   `/en/ramadan/`: clicks, impressions, CTR, average position, and the queries
   (expect suhoor/iftar + city intent). Baseline period vs test period.
2. **Engaged visits per channel (GA4)** — Acquisition → Traffic acquisition,
   filter `Session campaign = ramadan_test`, break down by
   `Session source / medium`: sessions, engaged sessions (GA4 definition:
   >10 s, a conversion, or ≥2 pageviews), engagement rate, average engagement
   time. WhatsApp (`whatsapp / share`) vs each social source vs
   `google / organic` landing on the Ramadan pages.
3. **Returning visitors (GA4)** — Retention / new-vs-returning for users whose
   first session campaign was `ramadan_test`: returning users in the window,
   and whether they returned to `/ramadan/`, prayer times, adhkar or the
   khatma (events `ramadan_juz` / `ramadan_plan` mark real use, not a bounce).
   Note: GA4 returning is cookie/device based, so it undercounts people who
   switch devices — compare channels relatively, not as an absolute census.
4. **Share loop** — `ramadan_share_whatsapp` events per city vs WhatsApp
   sessions per `utm_content`: shares that actually brought someone back.

## Decision rules

- A channel with engaged sessions **and** returning users above the organic
  baseline earns the pre-Ramadan push (daily cards/clips); a channel with
  clicks but no engagement or returns does not get ad spend later.
- If GSC impressions grow but CTR stays flat at similar position, fix the
  title/snippet next; if impressions stay flat, it is a distribution problem,
  not a page problem.
- Report the numbers as-is after day 14, including zeros; no ranking or
  traffic guarantee is implied by this test.
