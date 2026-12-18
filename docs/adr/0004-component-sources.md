# 0004: Where components come from
- Status: accepted
- Date: 18 Dec 2026

## Context
Adarsh asked us to survey every component library he has saved (23 sites) and use real components instead of hand-drawn ones. Survey, screenshots and per-element picks: `design/COMPONENTS.md`, `design/refs/components/`.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Stock shadcn/ui only | One source, MIT | Looks like every other shadcn site, which is the "no taste" complaint |
| One premium kit | Consistent | Paid; none covers charts, data parts and base parts together |
| Curated registries, restyled to our tokens | Best piece per job, all copy-in code we own | Several licences to track; must restyle to one system |

## Decision
Curated registries, installed with the shadcn CLI where offered, then restyled to `design/DESIGN.md` tokens:
- Base parts: shadcn/ui, HextaUI (toggle group, command, number flow). MIT.
- Charts and narrative: Detent UI free tier (baseline chart, metric explainer, goal numerals), EvilCharts (contribution heatmap, small rings, bar charts). MIT.
- Data parts: Pixel UI (stat tile, avatar, compact heatmap, segmented bar, radial progress). MIT + Commons Clause + attribution.
- Small motion: React Bits (animated list, counter), Luxe (animated tabs). React Bits is MIT + Commons Clause.
- Icons: Reicon (`reicon-react`), outline by default, filled for active. LeetCode logo from Simple Icons (CC0).
- Motion references: 60fps.design (no code).
- Not used: paid tiers (Detent Pro, Efferd Pro, Bencho), WebGL/three.js pieces, ECharts.

A component is restyled before it ships: our tokens, our type, and blue only for the active or "you" state.

## Consequences
- Good: every part is code we own and can fix; nothing runtime-linked to a vendor.
- Bad: Commons Clause libraries need a credit line (footer, and the methodology page lists every source).
- Follow-up: keep `design/COMPONENTS.md` as the record of where each component came from.

## Links
- https://ui.shadcn.com/docs/registry
- https://detentui.com · https://evilcharts.com · https://pixelui.dev · https://hextaui.com · https://reactbits.dev · https://www.luxeui.com · https://reicon.dev

## Update (18 Dec 2026)
Measured on the build: client libraries cost more than they gave on a list page. Rule added: a component that only draws (charts, tiles, grids) is adapted into a server component; client components are reserved for real interaction, and anything heavy loads on first use. What shipped is listed at the end of design/COMPONENTS.md.
