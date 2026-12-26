# Testing: what to run, when

Builders of TIU is a static site rebuilt four times a day, plus a small claim API. What can go wrong: a broken build or stylesheet, a privacy leak (a request to another site, private data in the snapshot), an accessibility regression, a scoring bug, or a hole in the claim flow. Every check below guards one of those, and each runs where it costs least.

The development VPS has 4 cores and 8 GB shared with T3 and the model proxy. **CI owns the full suite. Locally, run the smallest check that proves your change.**

## Locally (agents and people)

| You changed | Run | Time |
|---|---|---|
| Docs, copy in Markdown | nothing | – |
| Pipeline or scoring logic | `cd pipeline && bun test` | seconds |
| Site logic, components, types | `cd web && bun run check:fast` (typecheck, lint, unit tests) | ~1 min |
| Styling or layout | `check:fast`, then look at the page: a screenshot from `bun run dev`, or `next dev` with the browser preview | ~1 min |
| Interactions, routing, URL state, headers, packaging | `bun run dist:fixture && bun run e2e:smoke`, plus the spec you touched with `bunx playwright test -g "<title>" --project=desktop` | ~5 min |
| Claim API or the Worker (`functions/`, `server/`, `migrations/`, `worker.ts`) | `bun test server`; the full claim flow is CI's job (`bun run worker:fixture && bun run e2e:claims` runs it here) | seconds |

- `dist` and `e2e*` go through `scripts/heavy.sh`: one heavy job at a time across every worktree on the machine, at low priority. A second agent waits its turn instead of piling on.
- Locally Playwright uses one worker and the light headless shell. `E2E_WORKERS=2` if the machine is idle.
- `dist:fixture` builds from synthetic students (`pipeline/src/fixture.ts`, same scoring and schema code as the real data). `dist` builds from the real snapshot in `data/public/`. The fixture build has claims on, like the live site (the account button changes the header); `NEXT_PUBLIC_CLAIMS= bun run dist:fixture` turns them off.
- `bun run check` still runs everything, for when you really want it.

## In CI (`.github/workflows/ci.yml`, on every PR and push to main)

1. **changes**: works out which jobs the diff needs.
2. **fast**: pipeline typecheck and tests, site typecheck, lint and unit tests. Runs for any code change.
3. **e2e**: builds from the synthetic snapshot, then every browser test on desktop and the `@phone` tests on a phone, with axe. Skipped when only unit tests or the claim API changed.
4. **claims**: builds the Worker and runs the whole claim flow against it (`wrangler dev`, with a local database, a local bucket and a mock GitHub), including that a saved change is on the public pages at once. Only when claim or Worker code changes.

The public repo gets free runners. A newer push cancels the older run. A failed browser job uploads the Playwright report.

## In production (`scripts/daily.sh`)

The scheduled sync (`daily.sh full`, four times a day) fetches everyone again; after a merge, `daily.sh` publishes the new code with the data already there. Both work the same way from here. The script first pulls `main` (if it can't, it says so on WhatsApp and uses the code already there). It builds from the real data and runs the desktop browser tests before it deploys, then checks that the live site serves the new build and its stylesheet, asking for up to two minutes while the deploy spreads. That covers what synthetic data can't: real names, real sizes, real edge cases.

People who join don't wait for any of this: `pipeline/src/instant.ts` (the user service `tiu-leaderboard-instant`, always on) works out their score within seconds and starts a publish. Its log: `journalctl --user -u tiu-leaderboard-instant`.

## Writing tests

- Tag a test `@smoke` if it guards something that breaks often and silently (build, styles, privacy). Keep the smoke set under a minute.
- Tag it `@phone` only if phones behave differently there (menu, layout, touch). Everything else runs on desktop only.
- Logic belongs in `bun test`, not the browser. A browser test should prove what only a browser can.
- Not worth it here: other browsers, pixel snapshots, retries locally. Real phones are mostly Chrome on Android, and visual checks are done by looking.
