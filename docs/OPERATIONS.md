# Running the live site

> Since 26 Dec 2026 buildersof.tech is a Cloudflare Worker (ADR 0015): config `web/wrangler.site.jsonc`, kept fresh by the watcher below. The Pages project and its scheduled publishes are switched off but still there. `scripts/switch.sh status` says which one answers, `scripts/switch.sh pages` goes back, `scripts/switch.sh worker` returns (so does deploying the Worker: it brings its route). New code goes live with `CONFIG=wrangler.site.jsonc scripts/worker-build.sh`, then `worker-deploy.sh` (both in `web/`); merging to `main` publishes nothing by itself. What *Deploy* and *Real data* say below is about Pages.

For whoever runs buildersof.tech. To work on the code you need none of this: see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Real data
```sh
cd pipeline && bun install && bun run all   # discover → fetch → build: writes data/public/ and the photos in web/public/avatars
```
It needs a GitHub token (`GITHUB_TOKEN`, or a signed-in `gh`). `data/` is git-ignored: `data/public/` is what the site is built from, `data/private/` holds candidates, evidence and hand confirmations, and never leaves the machine.

## Deploy
The site is live at https://buildersof.tech (Cloudflare Pages project `builders-of-tiu`):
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
`scripts/claims.sh` (hourly) exports the claims to `data/private/claims.json`, finishes LeetCode checks the site couldn't reach LeetCode for, and republishes only when something changed. It waits for a publish that is already running, and an update that fails is tried again the next hour (`data/private/claims-pending.json` stays until a deploy). The build treats claims like hand overrides, so they never change a score.

## The watcher (ADR 0015)
Keeps the Worker version of the site minutes behind GitHub and LeetCode (`pipeline/src/watch.ts`). It is the user service `tiu-leaderboard-watch`: it starts with the server and starts again if it stops.
```sh
systemctl --user status tiu-leaderboard-watch
journalctl --user -u tiu-leaderboard-watch -f      # each line: who changed, whether it went live, how long it took
```
Which site it feeds is in the file its `EnvironmentFile` names: `RELEASE_SITE`, `RELEASE_BUCKET`, `SITE_DB_ID`, `RELEASE_KEY` (the Worker's secret of the same name) and `PICTURES_DIR`. `WATCH_YIELD_LOCK` makes it wait while the old scheduled sync runs, because both use the same GitHub allowance. `QUIET=1` stops its WhatsApp messages: right for the preview, to be left out for the live site.

## Visits, PostHog and search
- **Visit counts** (whole site and each profile) are kept in D1 (`web/functions/api/visit.ts`). See them with `scripts/visits.sh`. Only the published `SITE_URL` counts, never dev, previews or tests.
- **PostHog** is off until `NEXT_PUBLIC_POSTHOG_KEY=phc_...` is in `data/private/site.env`. It records every visit: pages, clicks, scroll depth, heatmaps and a replay (ADR 0013). In the PostHog project, turn on *Session replay* (nothing is recorded without it) and *Discard client IP data*. For an EU project, set `POSTHOG_HOST=https://eu.i.posthog.com` as a Pages variable.
- **Who claimed**, with the email GitHub shared: `scripts/claimers.sh`. The addresses are only in D1, never in PostHog.
- **Search**: `/sitemap.xml`, `/robots.txt`, canonical addresses and structured data are built from the snapshot. When the domain changes, change `SITE_URL` in `scripts/` and add the new site in Search Console.
