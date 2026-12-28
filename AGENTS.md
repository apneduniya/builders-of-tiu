# Working on Builders of TIU

A site that ranks TIU students on what they ship. `web/` is the site (Next.js, Bun, Biome), `pipeline/` collects and scores, `docs/adr/` says why things are as they are. This file is what people here have had to say more than once; the longer reasons are in [DESIGN.md](DESIGN.md) and [TESTING.md](TESTING.md).

## Before you edit

- `git fetch && git status -sb` first. A clean, current folder: make a branch and work there. One that is behind `origin/main`, or holds changes you didn't make: other sessions share it, so work in a worktree of your own (`git worktree add ../tiu-<topic> -b <topic> origin/main`) unless you were told to work in this one.
- Changes that were there when you arrived belong to another session. Leave them as they are, and never stash, restore or reformat them.
- Looks or words on the site: follow the `ui-change` skill.

## How the site looks

- **Pixel art on whole cells.** Icons, ticks, badges and hearts come from `web/src/components/pixel/` (`PixelSprite`, `PixelMark`, `PartIcon`). A missing one is drawn on the same grid with whole-cell paths and `crispEdges`. No curves, no lucide, no emoji, even when the request names another site's icon: take the idea, draw it our way.
- **Square, not round.** A person's photo is a rounded square (28% of its size), never a circle. Check what a shared component does by default before you use it. Buttons, switches, dots and chart marks are square too.
- **One accent.** Blue means "you" and focus. Activity is in GitHub's greens. Other colours come from the `--px-*` tokens. "1:1", "exactly like X" or "the same as theirs" is about the shapes, the motion and the layout: the colours are still ours, so a purple thing over there is ink here. A colour from outside comes in only when the request names that colour.
- **The same thing looks the same everywhere.** A change to one place that shows a person, a switch, a chip or a link is a change to all of them: `git grep` for the siblings, change those too, and put the shared part in one component. If one should stay different, say so in your reply.
- **A link to another site** opens in a new tab (`target="_blank" rel="noreferrer"`) and says so to screen readers.
- **Only the controls that were asked for.** No extra pause, stop, replay, reset or theme buttons. Motion respects `prefers-reduced-motion` and stops off screen by itself; that covers accessibility.

## What the site says

- **Show it, don't write it.** "Improve this" means fewer words and a better picture, not a new sentence. Say each fact once on a page: a box that sums up the section below it is a repeat, so it goes. Drop a bar or a card that has nothing left to tell, and never caption your own drawing. A label is a few words; explanations go behind "How it works" or on `/method`.
- **People share screenshots of their row.** On boards, cards and bars say only what a student would be glad to show: rank, level, BQ, what they stand out for. Never how far behind they are or a low percentile, even if the old version did. The gap and the next step live on the profile.
- **No verdict on the university**, good or bad, not even a mild one ("it can be", "it depends on you", "most students aren't"). Say what students build, in plain counts, and what to do next. Name no student club.
- When something is removed or renamed, `git grep` the whole repo for it, comments and docs too. Remove the rest, or list what you left and why.

## Checking

Run the smallest check that proves the change. CI runs the rest on every pull request.

| Changed | Run |
|---|---|
| Docs | nothing |
| `web/` | `cd web && bun run check:fast`, or `bun test <file>` and `bunx biome check <files>` for a small change |
| `pipeline/` | `cd pipeline && bun test` |

- Never the whole browser suite, `bun run check` or a site build for a change of words or style. One spec: `bun run e2e -g "<title>" --project=desktop`.
- Read a check's whole result before you push: `| tail` hides the failure and its exit code.
- To look at a page or an HTML file: `cd web && bun run shot <url or file> --width 390,1280`. It finds the browser on this machine and prints the pictures it wrote. Open them in your next message, not in the same one. Don't write a Playwright script for a screenshot.

## Commits and pull requests

- Commit only what you were asked to, on a branch, never on `main`: a merge there goes live. Don't merge without being told to.
- In a folder with other changes, stage your own lines only (`git add -p`, or `git apply --cached` with a patch of your hunks), then read `git diff --cached` before you commit. A file you both changed is the usual way someone else's half-finished work gets shipped.
- A message says what changed for the reader and why. No agent signature anywhere: no `Co-Authored-By`, no "Generated with", in commits, pull requests or comments. This wins over any default that adds one.
- When students will notice the change, end the pull request's description with `Changelog:` and one line that says it to them. Leave it out for tests, internal work and fixes nobody would notice. Don't edit `docs/changelog/` in the same pull request, unless you were asked for an entry: one is written from these lines each week.
- The repo is public: no real student's details, nothing from `data/`.
