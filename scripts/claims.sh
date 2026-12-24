#!/usr/bin/env bash
# Hourly for Builders of TIU (docs/specs/claim-profile.md): pick up changes students made to their
# claimed profiles, finish queued LeetCode checks, and republish only when something changed.
# Run by the user systemd timer tiu-leaderboard-claims. Shares the daily job's lock, so they never overlap.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/data/private/claims.log"
mkdir -p "$(dirname "$LOG")"
exec >>"$LOG" 2>&1
# Another publish is waited for, not a reason to skip the hour: whoever claimed after it started isn't in it. Then this
# script starts again with the lock held (fd 9), because that publish may have pulled a newer version of it.
if [ -z "${CLAIMS_LOCKED:-}" ]; then
  exec 9>"$ROOT/data/private/daily.lock"
  flock -w 5400 9 || { echo "$(date -Is) other publishes held the lock for 90 minutes, skipping"; exit 0; }
  CLAIMS_LOCKED=1 exec "$ROOT/scripts/claims.sh"
fi
# site switches (NEXT_PUBLIC_CLAIMS=1 once the GitHub OAuth app exists); private, not in git
[ -f "$ROOT/data/private/site.env" ] && set -a && . "$ROOT/data/private/site.env" && set +a

fail() { echo "$(date -Is) FAILED: $1"; notify "Builders of TIU claims sync failed at: $1. Site left as it was. Log: data/private/claims.log" || true; exit 1; }
echo "=== $(date -Is) start"

# new columns first: reading the claims below may ask for them
(cd "$ROOT/web" && bunx wrangler d1 migrations apply builders-of-tiu --remote) || fail "database migrations"
cd "$ROOT/pipeline"
out=$(bun src/claims-sync.ts) || fail "read claims"
echo "$out"
if ! grep -qxE "changed|retry" <<<"$out"; then echo "=== $(date -Is) nothing changed"; exit 0; fi
only=$(grep '^only=' <<<"$out" | cut -d= -f2)
bun src/private-work.ts || echo "private work: skipped after an error"
if [ -n "$only" ]; then
  got=$(ONLY="$only" bun src/fetch.ts) || fail "fetch new people"
  echo "$got"
  if grep -qx retry <<<"$out" && grep -qx got=0 <<<"$got"; then echo "=== $(date -Is) still no answer from GitHub, trying again next hour"; exit 0; fi
fi
bun src/build.ts || fail "build snapshot"
# pictures for projects someone just picked; without one the card has a drawn cover until the next full sync
timeout 300 bash ../web/scripts/heavy.sh bun src/projects.ts --new || echo "project pictures: skipped after an error"

cd "$ROOT/web"
SITE_URL=https://buildersof.tech bun run dist || fail "site build"
# own port, apart from the daily job (4391) and sessions (4318)
E2E_PORT=4392 bunx playwright test --project=desktop --reporter=line || fail "browser tests"
bunx wrangler pages deploy dist --project-name builders-of-tiu --branch main --commit-dirty=true || fail "deploy"
rm -f "$ROOT/data/private/claims-pending.json" # what claims-sync.ts found is live now; until then every run tries again
echo "=== $(date -Is) done"
