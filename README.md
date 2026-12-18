# Builders of TIU

Ranks Techno India University students by their public GitHub and LeetCode work, with every rule published.

- Plan: `docs/PRD.md` · Scoring (public): `docs/SCORING.md` · Decisions: `docs/adr/` · Threat model: `docs/THREAT-MODEL.md`
- Pipeline (`pipeline/`, Bun): `bun run discover` → `bun run fetch` → `bun run build` writes `data/public/snapshot.json`.
- Private data (`data/private/`, git-ignored): candidates, cache, evidence, `seeds.yaml`, `manual.yaml` (hand confirmations), `suppress.yaml` (opt-outs).
- Site (`web/`, Next.js static export): reads `data/public/snapshot.json` at build time and writes `web/out/`.

## Run it
```sh
cd pipeline && bun install && bun run all      # discover → fetch → build snapshot (+ photos into web/public/avatars)
cd ../web && bun install && bun run check       # typecheck, lint, unit tests, build, Playwright + axe e2e
python3 -m http.server 4317 --directory out     # preview at http://127.0.0.1:4317
```
Deploy (live at https://tiu.boogles.dev, Cloudflare Pages project `builders-of-tiu`):
```sh
cd web && SITE_URL=https://tiu.boogles.dev bun run dist      # next build + package into dist/ (with _headers)
wrangler pages deploy dist --project-name builders-of-tiu --branch main
```
Daily: `bun run fetch && bun run build` in `pipeline/`, then the two deploy commands. Later, on buildersof.tech/tiu: `BASE_PATH=/tiu SITE_URL=https://buildersof.tech bun run dist`.

## Design
- Product context: `PRODUCT.md` · design system: `DESIGN.md` · component sources: `design/COMPONENTS.md`
- Blue marks only the active control, "you" and #1. Charts use GitHub greens, LeetCode's difficulty colours and greys.
