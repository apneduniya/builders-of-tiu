#!/usr/bin/env bash
# Runs a heavy local step (site build, browser tests) one at a time across every worktree and agent on this
# machine, at low CPU and disk priority, so T3 and the model proxy stay responsive. CI runs the command as is.
set -euo pipefail
# TIU_HEAVY: this already runs inside a heavy step, which holds the lock; waiting for it would never end
if [ -n "${CI:-}" ] || [ -n "${TIU_HEAVY:-}" ]; then exec "$@"; fi
export TIU_HEAVY=1
lock=/tmp/tiu-heavy.lock
waiting() { echo "heavy.sh: another build or browser run holds the lock; waiting…" >&2; }
if command -v flock >/dev/null && command -v ionice >/dev/null; then
  flock -n "$lock" true || waiting
  exec flock "$lock" nice -n 10 ionice -c3 "$@"
fi
# Macs come with lockf instead. The lock is on a file this script opened, so the command itself holds it, and a run that is
# stopped lets go of it. An old lockf that can't do that runs the command as it is
if command -v lockf >/dev/null; then
  exec 9>>"$lock"
  lockf -s -t 0 9 2>/dev/null || { waiting; lockf -s 9 || true; }
  exec nice -n 10 "$@"
fi
exec "$@"
