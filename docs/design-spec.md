# Sakina design spec (Dec 24, 2026)

One direction for every page, so new work doesn't drift. Chosen with Ahmed from his references:
Apple HIG is the primary guide (most visitors are on iPhone); spacing follows one 8px scale with
4px half steps; breakpoints follow Material 3. Fluent, Carbon and Ant Design are not used
(enterprise/dashboard systems with conflicting scales).

## Colours and type
Keep Sakina's own tokens (Paper/Night themes, gold, deep green). Arabic body: the current body font;
headings: Reem Kufi; Hijri date and Quran text: Amiri / the Mushaf font. No new fonts.

## Spacing (8px scale, 4px half steps)
`--sp-1:4px --sp-2:8px --sp-3:12px --sp-4:16px --sp-5:24px --sp-6:32px --sp-7:48px --sp-8:64px`
Card padding 16 on phones, 24 from 600px. Gaps between cards 12, between sections 32.

## Touch and type (Apple HIG)
- Every tap target is at least 44×44px. If the drawing must stay small, an invisible pad takes the touch.
- Body text at least 16px; small labels at least 12px. Line height 1.6 for Arabic text.
- One primary action per card; the rest are quiet (outline or text).

## Breakpoints (Material 3)
Compact < 600px (one column), medium 600–839px (two columns), expanded ≥ 840px (centered, max 760px for reading).

## Motion (showcase-motion guide)
- Presses 90–140ms, UI movement 260–440ms, scene changes 480–750ms.
- Related items stagger by 45–85ms. Arrivals ease out `1-(1-u)^3`; scroll-linked values use smootherstep.
- A small overshoot only on carriers (cards, the dial needle), never on text.
- Reveals play once; they don't replay on small scroll reversals. Decoration ignores the pointer and pauses off screen.
- Reduced motion: everything readable and still.
- Never break the home sky and its motion.
