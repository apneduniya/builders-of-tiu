---
version: 1
slug: "web-src-app-page-tsx"
primary_target: "web/src/app/page.tsx"
related_targets: ["web/src/app/u","web/src/app/wrapped"]
---

# Surface: Board (home), with profile, search and Wrapped sharing its world

Mode: Operate. Audience: TIU students on phones, finding themselves and friends; club leads scanning for builders. Task: read rank, see why, see how to move up, share.
Constraints: static export; data from snapshot v2; blue only for active control, "you" and #1; GitHub greens and LeetCode easy/medium/hard colours for their data; greys elsewhere. Credit Adarsh, no club branding. Name "Builders of TIU".

## Direction contract
THESIS: A leaderboard where every rank explains itself. Refuses the category default of a raw-count table with a podium banner: the score is always shown as its parts.
OWN-WORLD: White ground, ink #0A0A0A, greys from #FAFAFA to #A1A1A1, hairline #EBEBEB; Geist for UI, Geist Mono for every number; blue #2F5BEA only on the active tab/range, the "you" row and #1; GitHub greens for GitHub activity; LeetCode teal/amber/red for difficulty; Reicon line icons, filled when active. Cards 14–18px radius, hairline borders, no shadows except the floating "you" bar.
STORY: Visitors see who leads, find themselves in one tap, understand exactly which parts made their score, see the cheapest way up, and share their card.
FIRST VIEWPORT: Top bar (wordmark left, Find yourself search right). Headline "Who's building at TIU" with one-line explainer and updated time. Three stat tiles in a row. Below, the board panel starts: icon tabs GitHub/LeetCode/Graduates left, range toggle right, filter chips, then the first ranked rows. Podium of three sits between tiles and board. Phone: tabs, mini podium, rows, pinned You bar.
FORM: Pinned by the user across five rounds (A–E, 17–18 Dec 2026): clean product UI after Kaggle Rankings + checkgithub.fun rows, components from design/COMPONENTS.md. Signature move: the score strip, each row's score bar split into its scoring parts (greys, capped parts full), expanding on the profile into the full breakdown with "fastest way up". seed:44b6dbdc2ad063db (roll overridden by pinned direction).
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
