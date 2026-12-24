# Builders of TIU

Ranks Techno India University students by their public GitHub and LeetCode work, with every rule published.

- Plan: `docs/PRD.md` · Scoring (public): `docs/SCORING.md` · Decisions: `docs/adr/` · Threat model: `docs/THREAT-MODEL.md`
- Pipeline (`pipeline/`, Bun): `bun run discover` → `bun run fetch` → `bun run build` writes `data/public/snapshot.json`.
- Private data (`data/private/`, git-ignored): candidates, cache, evidence, `seeds.yaml`, `manual.yaml` (hand confirmations), `suppress.yaml` (opt-outs).
- Site (`web/`, Next.js static export): reads `data/public/snapshot.json` at build time and writes `web/out/`.

## Run it
```sh
cd pipeline && bun install && bun run all      # discover → fetch → build snapshot (+ photos into web/public/avatars)
cd ../web && bun install && bun run check:fast  # typecheck, lint, unit tests (what to run when: TESTING.md)
python3 -m http.server 4317 --directory out     # preview at http://127.0.0.1:4317
```
Deploy (live at https://buildersof.tech, Cloudflare Pages project `builders-of-tiu`):
```sh
cd web && SITE_URL=https://buildersof.tech bun run dist      # next build + package into dist/ (with _headers)
wrangler pages deploy dist --project-name builders-of-tiu --branch main
```
Four times a day (`scripts/daily.sh`): `bun run fetch && bun run build` in `pipeline/`, then the two deploy commands. To serve it under a path when other colleges join: `BASE_PATH=/tiu`.

## Claimed profiles
Students can claim their profile by signing in with GitHub (spec: `docs/specs/claim-profile.md`). The claim API is Cloudflare Pages Functions in `web/functions/` (shared code in `web/server/`) with one D1 database (`web/migrations/`). It is switched off until the site is built with `NEXT_PUBLIC_CLAIMS=1`.
```sh
cd web
wrangler d1 migrations apply builders-of-tiu --remote                 # database schema
wrangler pages secret put GITHUB_CLIENT_ID --project-name builders-of-tiu      # from the GitHub OAuth app (no scopes)
wrangler pages secret put GITHUB_CLIENT_SECRET --project-name builders-of-tiu
wrangler pages secret put SESSION_KEY --project-name builders-of-tiu           # 32+ random characters
# phase 3 (verified private work, ADR 0008): GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY (PKCS#8 PEM) as Pages secrets,
# the same id plus ~/.secrets/tiu-github-app.pem on the VPS, and NEXT_PUBLIC_GITHUB_APP_SLUG in data/private/site.env
bun run e2e:claims      # after `NEXT_PUBLIC_CLAIMS=1 bun run dist`: the whole flow against a mock GitHub and LeetCode
```
`scripts/claims.sh` (hourly) exports the claims to `data/private/claims.json`, finishes LeetCode checks the site couldn't reach LeetCode for, and republishes only when something changed. The build treats claims like hand overrides, so they never change a score.

## Visits, PostHog and search
- **Visit counts** (whole site and each profile) are kept in D1 (`web/functions/api/visit.ts`). See them with `scripts/visits.sh`. Only the published `SITE_URL` counts, never dev, previews or tests.
- **PostHog** is off until `NEXT_PUBLIC_POSTHOG_KEY=phc_...` is in `data/private/site.env`. In the PostHog project, first turn on *Settings > Web analytics > Cookieless tracking* (without it every event is dropped) and *Discard client IP data*. For an EU project, set `POSTHOG_HOST=https://eu.i.posthog.com` as a Pages variable.
- **Search**: `/sitemap.xml`, `/robots.txt`, canonical addresses and structured data are built from the snapshot. When the domain changes, change `SITE_URL` in `scripts/` and add the new site in Search Console.

## Design
- Product context: `PRODUCT.md` · design system: `DESIGN.md` · component sources: `design/COMPONENTS.md`
- Blue marks only the active control, "you", #1 and the claimed tick. Charts use GitHub greens, LeetCode's difficulty colours and greys.
