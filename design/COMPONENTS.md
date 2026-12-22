# Component plan (18 Dec 2026)

Surveyed every library in Adarsh's Notion "design components" bookmarks and X bookmarks: Detent UI, Pixel UI, Rare UI, UI Layouts, HextaUI, React Bits, Luxe, Efferd, EvilCharts, Akira, Patterncraft, img-fx, Its Hover, Reicon, glimm, Libraries.dev, sensory-ui, sonance, Cuelume, Bencho, WebHaptics, ThreeUI, 60fps.design. Screenshots: `refs/components/<library>/`.

## Colour rule (Adarsh)
Blue (#2F5BEA) only marks one thing: the active tab or switch, "you", #1. Charts never use it by default:
- GitHub activity: GitHub greens (people already read them).
- LeetCode: its own easy / medium / hard colours.
- Up / down: green / red, small text only.
- Bars, rings, distributions: ink and greys; the highlighted bar is ink.

## Picks, by element

| Element | Component | Library | Why |
|---|---|---|---|
| Tabs GitHub / LeetCode / Graduates | Animated Tabs (sliding pill) | Luxe | Pill slides between tabs; recolour to ink |
| 7D / 30D / 2026 / All | Toggle group | HextaUI | Quiet, light, standard |
| Changing numbers (score, rank, stats) | Number Flow | HextaUI | Only changed digits roll |
| Stat cards | Stat tile (number, delta chip, sparkline) | Pixel UI | Best stat card seen |
| Stat-card chart | Monospace bar chart | EvilCharts | Mono header + hairline bars, matches Geist Mono |
| Avatars | Avatar + avatar group | Pixel UI | Photos, "+4" groups |
| Mini activity grid in rows | Calendar heatmap (compact) | Pixel UI | Same component as profile, small |
| Profile contribution grid | Contributions heatmap | EvilCharts | "N contributions / longest streak" header built in |
| Profile score | Radial progress | Pixel UI | Single ring, value in centre |
| Score parts (capped) | Goal numerals | Detent | Bars that show the cap being hit |
| Score explanation | Metric explainer | Detent | Big number, one sentence, table of what drove it |
| LeetCode easy / medium / hard | Ride radial (three small rings) | EvilCharts | Uses LeetCode's own colours |
| Rank over time | Baseline chart | Detent | Leads with a sentence, the rank first: "#7 now, up 3 places since 21 Nov." (`rank-headline.ts`, through a `say` prop we added) |
| Monthly activity | Hover trace bar | EvilCharts | Ink highlight bar, grey rest |
| Level distribution | Segmented bar | Pixel UI | Pill segments + legend |
| Biggest climbers / search results | Animated list | React Bits | Rows spring in, keyboard nav (re-theme light) |
| Find yourself | Command (cmdk) | HextaUI | Add avatar rows |
| Icons everywhere | Reicon (outline, filled for active) | Reicon | Has Trophy, Medal, Ranking, Crown, Flame, Trend, GitHub, LinkedIn; LeetCode logo separate |
| One playful icon | Trophy (hover lift) | Its Hover | #1 podium only |
| Wrapped motion | Duolingo / Strava year in review | 60fps (reference) | One stat per card, hero object |
| Feedback | Cuelume success + WebHaptics selection | Cuelume, WebHaptics | Off by default; Wrapped share, rank-up, phone tab switch only |

## Skip
UI Layouts, Rare UI (reference only), glimm, Libraries.dev effects, Akira, Bencho (paid), ThreeUI (dark, paywalled), React Bits WebGL backgrounds, HoloCard everywhere.

## Licences
- MIT: Detent free tier, HextaUI, EvilCharts, Luxe, Reicon, Its Hover (Apache-2.0), Cuelume, WebHaptics.
- MIT + Commons Clause + attribution: Pixel UI, React Bits, Rare UI. Fine to use, credit them in the footer or about page.
- Paid, not used: Detent Pro (dot histogram, matchup), Efferd Pro dashboards, Bencho.

## Stack this implies
Next.js + Tailwind v4 + shadcn registries + motion. Recharts for most charts. ECharts only if a chart needs it; avoid by default, it is heavy.

## What shipped (18 Dec 2026, after the build, design review and performance pass)
Some picks were adapted or replaced once real measurements and the design review came in:
- **Kept as installed:** shadcn Button, Dialog and Command (cmdk) for search, loaded only when search opens; Detent Baseline chart for rank over time, loaded only on profiles with 3+ weeks of history; Reicon icons; Simple Icons LeetCode mark.
- **Adapted (same anatomy, server-rendered, no animation library):** Pixel UI stat tile; the GitHub-style calendar and row activity grid are drawn as one SVG path per colour instead of Pixel's per-cell heatmap (the page was 4,500+ DOM nodes and pulled in Motion for one draw-in).
- **Adapted later (22 Dec 2026):** HextaUI Timeline (MIT, `ui-sdk-timeline`) for "Recently" on the profile: same parts, drawn on the server in our styles, without its beta client package.
- **Replaced by native HTML:** HextaUI/shadcn toggle group and dropdown filter became a native popover with checkboxes and a radio group (no Radix on the board pages).
- **Dropped:** Luxe animated tabs (each board is its own page, so a sliding pill never animates), React Bits animated list, Pixel avatar/sparkline/segmented bar/radial progress, EvilCharts heatmap, HextaUI number flow. Nothing on the page needed them.
- **Still to try when history exists:** Detent metric explainer (needs score history to say what changed).
