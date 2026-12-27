<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Testing

Read `../TESTING.md` before running checks. Run the smallest check that proves the change (`bun run check:fast`, `bun run e2e:smoke`); CI runs the full browser suite. Never run `bun run check` or the full `e2e` by default on the VPS. Start builds and browser tests with the scripts (`bun run dist:fixture`, `bun run e2e -g "<title>"`), never `bunx playwright test` or `next build`: the scripts wait for other agents' heavy jobs, on the VPS and on a Mac.
