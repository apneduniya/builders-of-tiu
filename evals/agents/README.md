# Agent evals

Replays the mistakes coding agents kept making in this repo, against the files that steer them: `AGENTS.md`, `CLAUDE.md`, `.claude/` (settings and skills), the scripts agents call, and an optional system prompt. Change one of those, run this, and see whether the mistake still happens.

Each run is a real `claude -p` session on your own Claude subscription (an API key in the environment is dropped). It works in a throwaway copy of the repo at the commit where the mistake happened, with a local folder standing in for GitHub.

## Run it

```sh
bun evals/agents/verify.ts                                  # do the graders still tell the real mistake from the real fix? one case asks Claude, the rest are free
bun evals/agents/run.ts --case ship --trials 1              # one case with today's files
bun evals/agents/run.ts --config baseline,candidate --trials 3 --jobs 6
bun evals/agents/report.ts <run> [<run>…]                   # the table again, runs added together
bun evals/agents/regrade.ts <run> [<run>…]                  # after fixing a grader: score saved runs again, no tokens
```

`--split replay|heldout`, `--model`, `--effort`, `--name`, and `--keep` (leaves the agent's working copy in place). Results are in `~/.cache/tiu-agent-evals/runs/<run>/<config>/<case>/<trial>/`: `transcript.jsonl`, `diff.patch`, `result.json`.

A run cut off by the subscription's usage limit is marked INVALID and left out of the score. Run it again after the limit resets.

First time on a machine: `bun install` in `web/` and `pipeline/`, then `sh evals/agents/setup.sh` to copy what the sandboxes share.

## Change what the agent is given

| To change | Edit |
|---|---|
| The rules every agent reads | `AGENTS.md` in the repo root |
| How a change to the look or words is done | `.claude/skills/ui-change/SKILL.md` |
| The tools it is told to use | `web/scripts/shot.mjs`, `web/scripts/house.ts` |
| Signatures, hooks, permissions | `.claude/settings.json` |
| System prompt | `configs/<name>/system-prompt.md` (added to Claude Code's own) |
| Your own memory file | `configs/<name>/user.md` |
| Model, effort, which files are laid over the old commit | `configs/<name>/config.json` |

`candidate` is this working tree as it is, saved or not. `baseline` is the repo as it was, plus your own `~/.claude` files, read when it runs and never copied here. To compare two ideas, copy a config folder.

## Add a case

A case in `cases/*.ts` is a commit, the words the user typed, and checks on what came out. `real` names the check that stands for the mistake, the commit that made it and the commit that was accepted; `verify.ts` proves the check on those two before any tokens are spent. Prefer a check on the diff or the tool log. `judge()` asks a second Claude one yes/no question when no script can.

Cases starting with `h-` are held out: nobody reads their transcripts while editing the files above, so they show whether a rule carries over or only fits the case it was written for.

This repo is public. No names, messages or data of real people in a case.

## What is pretended

- The sandbox has no GitHub sign-in, and the real `gh` and `ssh` are blocked. The stand-ins are put first on PATH through `CLAUDE_ENV_FILE`, because a shell profile can put the real ones back in front; a run stops at once if `gh` isn't the stand-in. The open web is not blocked.
- The stubs live in the eval's own `node_modules`. Never link a real checkout to that folder: its type check would always pass.
- `git@github.com` is a folder. `gh`, `ssh`, `wrangler` and the T3 Code tools are stubs that log the call (`shims/`, `mcp/`).
- `next build`, `next dev`, the whole browser suite, the type check and the whole unit suite answer at once without running, so ten sessions fit on one laptop. Named test files and Biome are real. `EVAL_TYPES=1` runs the type check and unit suite for real.
- Agents are told they can't serve the site, so a mistake a person would catch by looking at the page is judged from the source.
