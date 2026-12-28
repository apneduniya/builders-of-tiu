# Testing: what to run, when

Builders of TIU is a site drawn from the latest release of its data, plus a small claim API. What can go wrong: a broken build or stylesheet, a privacy leak (a request to another site, private data in the snapshot), an accessibility regression, a scoring bug, or a hole in the claim flow. Every check below guards one of those, and each runs where it costs least.

The development VPS has 4 cores and 8 GB shared with T3 and the model proxy. **CI owns the full suite. Locally, run the smallest check that proves your change.**

## Locally (agents and people)

| You changed | Run | Time |
|---|---|---|
| Docs, copy in Markdown | nothing | – |
| Pipeline or scoring logic | `cd pipeline && bun test` | seconds |
| Site logic, components, types | `cd web && bun run check:fast` (typecheck, lint, unit tests) | ~1 min |
| Styling or layout | `check:fast`, then look at the page: a screenshot from `bun run dev`, or `next dev` with the browser preview | ~1 min |
| Interactions, routing, URL state, headers, packaging | `bun run dist:fixture && bun run e2e:smoke`, plus the spec you touched with `bun run e2e -g "<title>" --project=desktop` | ~5 min |
| Claim API or the Worker (`functions/`, `server/`, `migrations/`, `worker.ts`) | `bun test server`; the full claim flow is CI's job (`bun run worker:fixture && bun run e2e:claims` runs it here) | seconds |

- `dist` and `e2e*` go through `scripts/heavy.sh`: one heavy job at a time across every worktree on the machine, at low priority. A second agent waits its turn instead of piling on, so there is no need to look for other runs first. `bunx playwright test` and `next build` on their own skip the queue: use the scripts, which take the same arguments.
- Locally Playwright uses one worker and the light headless shell. `E2E_WORKERS=2` if the machine is idle.
- `dist:fixture` builds from synthetic students (`pipeline/src/fixture.ts`, same scoring and schema code as the real data). `dist` builds from the real snapshot in `data/public/`. The fixture build has claims on, like the live site (the account button changes the header); `NEXT_PUBLIC_CLAIMS= bun run dist:fixture` turns them off, and the browser tests then need `NEXT_PUBLIC_CLAIMS=` too.
- `bun run check` still runs everything, for when you really want it.

## In CI (`.github/workflows/ci.yml`, on every PR and push to main)

All jobs start at once. Each first works out whether its tests are needed for what changed since the last commit on `main` that passed (`.github/actions/changed`).

1. **fast**: pipeline typecheck and tests, site typecheck, lint and unit tests. Runs for any code change.
2. **e2e**: builds from the synthetic snapshot and serves it as the Worker would, each page carrying its own CSS (`web/test/site/serve.ts`, ADR 0016), then every browser test on desktop and the `@phone` tests on a phone, with axe. Skipped when only unit tests or the claim API changed.
3. **claims**: builds the Worker and runs the whole claim flow against it (`wrangler dev`, with a local database, a local bucket and a mock GitHub), including that a saved change is on the public pages at once. Five machines share the tests, each with a Worker and a database of its own (`--shard`; a `describe.serial` block stays together, so keep blocks short and free of each other). Only when claim or Worker code changes.

The public repo gets free runners, so two of them share the e2e tests (`--shard`). A newer push cancels the older run. A failed browser job uploads the Playwright report.

## In production (`scripts/deploy.sh`)

A merge to `main` goes live by itself once its checks have passed. The script builds from the real data, deploys, and asks the live site for its new build, its styles, its boards, a profile and its API, for up to a minute while the deploy spreads. If that fails, the version before it comes back. How it works, and how to go back by hand: [docs/OPERATIONS.md](docs/OPERATIONS.md).

Data doesn't go through a deploy. The watcher (`pipeline/src/watch.ts`) releases it, and what stops a bad release is the pipeline's own checks: the schema, private data, and a sane number of people. People who join see their score within seconds (`pipeline/src/instant.ts`) and their full page a minute or so later.

## The files that steer agents

`AGENTS.md`, `CLAUDE.md`, `.claude/`, `web/scripts/house.ts` and `web/scripts/shot.mjs` have tests of their own: [evals/agents](evals/agents/README.md) replays mistakes agents really made here against them. Run it when you change one of those files. It uses your own Claude subscription, so CI doesn't.

## Writing tests

- Tag a test `@smoke` if it guards something that breaks often and silently (build, styles, privacy). Keep the smoke set under a minute.
- Tag it `@phone` only if phones behave differently there (menu, layout, touch). Everything else runs on desktop only.
- Logic belongs in `bun test`, not the browser. A browser test should prove what only a browser can.
- Don't wait in real time: wait for the thing itself, or move the clock (`page.clock`, a stubbed `setTimeout`). A sleep is slow when it's too long and flaky when it's too short.
- When a feature goes, its tests go too. Don't add one that checks it's still gone.
- Not worth it here: other browsers in CI, pixel snapshots, retries locally. Real phones are mostly Chrome on Android, and visual checks are done by looking.
- Look in Safari's engine by hand (Playwright's `webkit`, on a Mac) after changing the icon loops, how pages are cached or how a tab catches up. Use a persistent profile and no `page.route`: a private one keeps no copies of pages, and routing turns them off in any browser, so reloads caused by an old copy never show.
