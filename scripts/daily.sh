#!/usr/bin/env bash
# The sync for Builders of TIU (buildersof.tech): fetch public data, rebuild, test, deploy. About an hour, four times a day.
# Run by the user systemd timer tiu-leaderboard-daily at 06:10, 11:10, 16:10 and 21:10 IST. Keep every run between 05:30
# and midnight IST: the history files are named by UTC day, and only then is that the same day in India.
# The site names the next update from these times: change web/src/lib/updates.ts with them.
# Deploys only when the build and the browser tests pass.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/data/private/daily.log"
mkdir -p "$(dirname "$LOG")"
exec >>"$LOG" 2>&1
exec 9>"$ROOT/data/private/daily.lock"
# another publish (the hourly claims job, a release) is waited for, not a reason to miss this sync
flock -w 2400 9 || { echo "$(date -Is) another publish held the lock for 40 minutes, skipping"; exit 0; }

# site switches (NEXT_PUBLIC_CLAIMS=1 once the GitHub OAuth app exists); private, not in git
[ -f "$ROOT/data/private/site.env" ] && set -a && . "$ROOT/data/private/site.env" && set +a

fail() { echo "$(date -Is) FAILED: $1"; notify "Builders of TIU sync failed at: $1. ${SITE:-Site left as it was.} Log: data/private/daily.log" || true; exit 1; }
echo "=== $(date -Is) start"

# newest merged code first, then start again from it (bash reads a script as it runs, so it must not change underneath).
# If the pull can't happen (GitHub down, another branch, local edits), refresh the data with the code already here.
if [ -z "${DAILY_PULLED:-}" ]; then
  if [ "$(git -C "$ROOT" branch --show-current)" = main ] && timeout 120 git -C "$ROOT" pull --ff-only origin main; then
    DAILY_PULLED=1 exec "$ROOT/scripts/daily.sh"
  fi
  echo "code: pull failed, using what is here"
  notify "Builders of TIU: the sync couldn't pull the latest code, so it is using the version already on the server. Log: data/private/daily.log" || true
fi
echo "code: $(git -C "$ROOT" log -1 --format='%h %s')"

cd "$ROOT/pipeline"
# packages a merge may have added; if the registry is down, carry on with what is installed
bun install --frozen-lockfile || echo "pipeline packages: install failed, using what is there"
# claimed profiles first, so discover and fetch see verified LeetCode accounts and join requests
bun src/claims-sync.ts || fail "read claims"
bun src/private-work.ts || echo "private work: skipped after an error"
bun src/discover.ts || fail "discover"
bun src/fetch.ts || fail "fetch"
bun src/build.ts || fail "build snapshot"
# pictures, stacks and links on project cards; yesterday's are fine if a site or GitHub misbehaves
timeout 1500 bash ../web/scripts/heavy.sh bun src/projects.ts || echo "project pictures: skipped after an error"

# dates on /hackathons; yesterday's list is fine if Devfolio doesn't answer
timeout 60 bun src/hackathons.ts || echo "hackathons: skipped after an error"
# the number on the Star button; an old one is fine
timeout 30 bun src/repo.ts || echo "stars: skipped after an error"

cd "$ROOT/web"
bun install --frozen-lockfile || echo "site packages: install failed, using what is there"
SITE_URL=https://buildersof.tech bun run dist || fail "site build"
# own port: 4318 is every session's default, and a parallel run there kills this one's static server
E2E_PORT=4391 bunx playwright test --project=desktop --reporter=line || fail "browser tests"
bunx wrangler d1 migrations apply builders-of-tiu --remote || fail "database migrations"
bunx wrangler pages deploy dist --project-name builders-of-tiu --branch main --commit-dirty=true || fail "deploy"
SITE="The new version was published, so open the site and check it."

# quick live check: the site serves this build, and a stylesheet carries the board rules. A deploy takes a while to
# reach every Cloudflare server (30 to 60 s, new pages before their stylesheets), so ask again for two minutes first.
live() {
  local site=https://buildersof.tech page css c
  [ "$(curl -fsS -m 20 "$site/version.json")" = "$(cat dist/version.json)" ] || return 1
  page=$(curl -fsS -m 20 "$site/") || return 1
  for c in $(grep -o '/_next/static/chunks/[a-z0-9_-]*\.css' <<<"$page" | sort -u); do
    css=$(curl -fsS -m 20 --compressed "$site$c") || return 1
    [[ $css == *data-you* ]] && return 0
  done
  return 1
}
tries=0
until live; do
  tries=$((tries + 1))
  [ "$tries" -lt 12 ] || fail "live check (the new build isn't being served properly two minutes after the deploy)"
  sleep 10
done
echo "=== $(date -Is) done"
