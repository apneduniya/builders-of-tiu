#!/usr/bin/env bash
# Runs a heavy local step (site build, browser tests) one at a time across every worktree and agent on this
# machine, at low CPU and disk priority, so T3 and the model proxy stay responsive. CI runs the command as is.
set -euo pipefail
if [ -n "${CI:-}" ]; then exec "$@"; fi
# Macs have no flock or ionice: nothing to share the machine with there, so just run it
if ! command -v flock >/dev/null || ! command -v ionice >/dev/null; then exec "$@"; fi
lock=/tmp/tiu-heavy.lock
if ! flock -n "$lock" true; then echo "heavy.sh: another build or browser run holds the lock; waiting…" >&2; fi
exec flock "$lock" nice -n 10 ionice -c3 "$@"
