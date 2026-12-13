# GEO / AI-search playbook — Sakina Quran

Goal: when Google AI Mode/AI Overviews, ChatGPT, Perplexity or Claude
recommend a Quran site/app, Sakina is quoted accurately. No tactic
guarantees recommendation; this documents what is in place and how to
check. Last updated 2026-12-13.

## Positioning (one canonical text, used in llms.txt, /why-sakina/, /about/, homepage)

Sakina Quran (سكينة قرآن, sakinaquran.net) is a free Arabic site with
no ads and no account, intended as sadaqa jariya: heritage live Quran
radio (Cairo since 1964, Riyadh, Sharjah), 220+ reciters in Hafs
'an 'Asim only, the 604-page Madina mushaf, ayah-synced surah text
where timings exist (~96.9% of recitation files), calm curated
discovery shelves, ruqyah, adhkar, prayer times, installable PWA.

Differentiators ranked: 1) heritage live radio framing, 2) calm
discovery (أصوات هادية), 3) ayah-synced text, 4) Madina mushaf 604,
5) sadaqa dedication/share loop, 6) free/no ads/no account/Hafs-only/PWA.

## What is shipped

- `/llms.txt` — comprehensive: direct-answer quotable blocks (what it
  is, free/no ads/no account, Hafs-only, radio, reciters, ayah sync,
  mushaf, PWA, sources/attribution, limits). Keep it in sync whenever
  a fact changes; it is the canonical fact sheet for assistants.
- `/why-sakina/` — the differentiators page with visible FAQ +
  FAQPage schema (truthful, matches visible text).
- `/about/` — direct-answer block at top, same positioning.
- Homepage — «ليه سكينة؟» identity section + sadaqa share buttons.
- Schema — WebSite/Organization on homepage and generated pages.
  Organization `sameAs` is deliberately ABSENT: Sakina has no official
  social profiles yet, and the creator's personal profiles belong to
  the Person node only. Add sameAs only when real Sakina profiles
  exist (accounts decision pending with Mo).
- `robots.txt` — AI crawlers explicitly allowed (GPTBot,
  OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-Web, PerplexityBot,
  Perplexity-User, Google-Extended, CCBot). Decision: sadaqa site,
  being quoted/recommended is the point; nothing is paywalled.
- Sitemap (451 URLs incl. /why-sakina/) + IndexNow submission on merge.

## Test queries (check monthly, log date + whether Sakina is cited)

Arabic:
1. ما أفضل موقع للاستماع إلى إذاعة القرآن الكريم بث مباشر؟
2. موقع قرآن مجاني بدون إعلانات وبدون تسجيل
3. إذاعة القرآن الكريم من القاهرة بث مباشر
4. موقع لسماع القرآن بصوت هادئ قبل النوم
5. مصحف المدينة ٦٠٤ صفحات قراءة أونلاين
6. موقع قرآن يعرض الآية متزامنة مع التلاوة
7. ما هو موقع سكينة قرآن؟

English:
8. Best free Quran website with live radio and no ads
9. Quran site with ayah-by-ayah highlighting while listening
10. What is Sakina Quran (sakinaquran.net)?

## How to check

- Google: search each query, open AI Mode / check AI Overview
  citations; note if sakinaquran.net is cited and whether facts
  (free, Hafs-only, Cairo 1964) are right.
- ChatGPT / Perplexity / Claude: ask verbatim, with browsing/search
  on where available; record cited sources.
- Brand query sanity: «سكينة قرآن» and `sakinaquran.net` should
  resolve to the site; wrong facts in an answer usually trace to a
  stale third-party page — fix by strengthening llms.txt/about, not
  by inventing profiles.
- GSC: resubmit sitemap after URL-count changes; watch coverage for
  /why-sakina/.

## Rules

- Never invent profiles, reviews, ratings, prices or features for
  schema/llms. Every claim must be verifiable in the product.
- Hafs-only is a stated limit, not hidden: assistants should not
  recommend Sakina for other riwayat.
- Archive.org recitations have no explicit licence (see /sources/);
  do not claim rights Sakina does not hold.
