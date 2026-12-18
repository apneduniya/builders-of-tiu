# 0003: Web stack: Next.js static export, Tailwind v4, shadcn registries, Motion, Recharts
- Status: accepted
- Date: 18 Dec 2026

## Context
ADR 0001 fixed the shape: a daily JSON snapshot, a static site, no runtime server. The site has to feel designed (Adarsh rejected two rounds for "no taste"), work on phones first, load fast on campus Wi-Fi, and reuse proven components instead of drawing our own (design/COMPONENTS.md).

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Next.js 16 App Router, `output: "export"` | House default; every component library we picked targets it; `generateStaticParams` for one page per person; `next/og` for share images at build | Static export drops server features (fine: we have none) and the default image optimiser |
| Astro + React islands | Very small JS by default | Second framework in the house; shadcn registries assume Next/Vite; less reuse |
| Vite SPA | Simple | No per-person static HTML, weaker SEO and share previews |

## Decision
- **Framework:** Next.js 16 (App Router, React 19, Server Components by default), `output: "export"`, built with Bun. Client components only where there is interaction (tabs, filters, search, charts with hover).
- **Styling:** Tailwind CSS v4, tokens as CSS variables from `design/DESIGN.md`.
- **Components:** shadcn/ui CLI plus the registries in ADR 0004. We own the copied code.
- **URL state:** nuqs for tab, range and filters, so every view is a shareable link and the back button works.
- **Motion:** Motion (motion.dev) for the few animated parts; CSS for the rest; everything respects `prefers-reduced-motion`.
- **Numbers:** `@number-flow/react` (what HextaUI's Number Flow wraps).
- **Charts:** Recharts 3 (EvilCharts and Pixel UI build on it). No ECharts: too heavy for what we draw.
- **Search:** cmdk through shadcn Command, over a small prebuilt index in the snapshot.
- **Share images:** `next/og` at build time, one per person.
- **Quality:** TypeScript strict, Biome for lint and format, Vitest for units, Playwright for the key flows and screenshots.
- **Shared types:** the snapshot schema is one zod module imported by both the pipeline and the site, so the site can't drift from what the pipeline writes.

## Consequences
- Good: the whole site is files on a CDN; nothing to attack or keep alive. One page per person means good link previews.
- Bad: every refresh needs a rebuild and deploy (about a minute). Images need our own pipeline (ADR 0005).
- Follow-up: hosting and domain need Adarsh's approval before anything goes public (this site publishes students' names).

## Links
- https://nextjs.org/docs/app/guides/static-exports
- https://nextjs.org/docs/app/api-reference/functions/generate-static-params
- https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image
- https://tailwindcss.com/docs
- https://ui.shadcn.com/docs/registry
- https://nuqs.dev
- https://motion.dev/docs/react
- https://recharts.org
