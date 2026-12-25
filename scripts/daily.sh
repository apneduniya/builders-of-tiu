#!/usr/bin/env bash
# Publishes Builders of TIU (buildersof.tech): newest code, build, test, deploy. Two ways to run it:
#
#   daily.sh full   the scheduled sync: fetches everyone again first. About 50 minutes. The user systemd service
#                   tiu-leaderboard-sync, started by the timer tiu-leaderboard-daily at 06:10, 11:10, 16:10 and 21:10 IST.
#   daily.sh        after a merge: the data already here, plus new claims. About 20 minutes. The user systemd service
#                   tiu-leaderboard-daily. It is a service of its own because systemd ignores a start while the same
#                   service runs, and a publish must never swallow a sync.
#
# Keep every sync between 05:30 and midnight IST: the history files are named by UTC day, and only then is that the same
# day in India. The site names the next update from these times: change web/src/lib/updates.ts with them.
# Deploys only when the build and the browser tests pass.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/data/private/daily.log"
mkdir -p "$(dirname "$LOG")"
exec >>"$LOG" 2>&1
MODE="${1:-publish}"
case "$MODE" in full | publish) ;; *) echo "$(date -Is) unknown mode: $MODE"; exit 2 ;; esac
# after the pull below this script starts again with the lock still held (fd 9), so nobody gets in between
if [ -z "${DAILY_PULLED:-}" ]; then
  exec 9>"$ROOT/data/private/daily.lock"
  # another publish is waited for, not a reason to miss this one
  flock -w 5400 9 || {
    echo "$(date -Is) $MODE: another publish held the lock for 90 minutes, skipping"
    [ "$MODE" = publish ] || notify "Builders of TIU: a scheduled sync was skipped, because other publishes ran for 90 minutes. Log: data/private/daily.log" || true
    exit 0
  }
fi

# site switches (NEXT_PUBLIC_CLAIMS=1 once the GitHub OAuth app exists); private, not in git
[ -f "$ROOT/data/private/site.env" ] && set -a && . "$ROOT/data/private/site.env" && set +a

fail() { echo "$(date -Is) FAILED: $1"; notify "Builders of TIU sync failed at: $1. ${SITE:-Site left as it was.} Log: data/private/daily.log" || true; exit 1; }
echo "=== $(date -Is) start ($MODE)"

# newest merged code first, then start again from it (bash reads a script as it runs, so it must not change underneath).
# If the pull can't happen (GitHub down, another branch, local edits), refresh the data with the code already here.
if [ -z "${DAILY_PULLED:-}" ]; then
  if [ "$(git -C "$ROOT" branch --show-current)" = main ] && timeout 120 git -C "$ROOT" pull --ff-only origin main; then
    DAILY_PULLED=1 exec "$ROOT/scripts/daily.sh" "$MODE"
  fi
  echo "code: pull failed, using what is here"
  notify "Builders of TIU: the sync couldn't pull the latest code, so it is using the version already on the server. Log: data/private/daily.log" || true
fi
echo "code: $(git -C "$ROOT" log -1 --format='%h %s')"

cd "$ROOT/pipeline"
# packages a merge may have added; if the registry is down, carry on with what is installed
bun install --frozen-lockfile || echo "pipeline packages: install failed, using what is there"
# new columns first: reading the claims below may ask for them
(cd "$ROOT/web" && bunx wrangler d1 migrations apply builders-of-tiu --remote) || fail "database migrations"
# claimed profiles first, so discover and fetch see verified LeetCode accounts and join requests
out=$(bun src/claims-sync.ts) || fail "read claims"
echo "$out"
bun src/private-work.ts || echo "private work: skipped after an error"
if [ "$MODE" = full ]; then
  bun src/discover.ts || fail "discover"
  AT_ONCE=2 FETCH_ALL=1 bun src/fetch.ts || fail "fetch"
  # that took half an hour: whoever joined meanwhile goes up with this sync too, not the next one
  out=$(bun src/claims-sync.ts) || fail "read claims"
  echo "$out"
fi
# just the people who joined or linked LeetCode since the last run, as the hourly job does (claims.sh)
only=$(sed -n 's/^only=//p' <<<"$out")
if [ -n "$only" ]; then ONLY="$only" bun src/fetch.ts || fail "fetch new people"; fi
bun src/build.ts || fail "build snapshot"
# pictures, stacks and links on project cards; yesterday's are fine if a site or GitHub misbehaves
if [ "$MODE" = full ]; then
  timeout 1500 bash ../web/scripts/heavy.sh bun src/projects.ts || echo "project pictures: skipped after an error"
else
  timeout 300 bash ../web/scripts/heavy.sh bun src/projects.ts --new || echo "project pictures: skipped after an error"
fi

# dates on /hackathons; yesterday's list is fine if Devfolio doesn't answer
timeout 60 bun src/hackathons.ts || echo "hackathons: skipped after an error"
# the number on the Star button; an old one is fine
timeout 30 bun src/repo.ts || echo "stars: skipped after an error"

cd "$ROOT/web"
bun install --frozen-lockfile || echo "site packages: install failed, using what is there"
SITE_URL=https://buildersof.tech bun run dist || fail "site build"
# own port: 4318 is every session's default, and a parallel run there kills this one's static server
E2E_PORT=4391 bunx playwright test --project=desktop --reporter=line || fail "browser tests"
bunx wrangler pages deploy dist --project-name builders-of-tiu --branch main --commit-dirty=true || fail "deploy"
rm -f "$ROOT/data/private/claims-pending.json" # what claims-sync.ts found is live now; until then every run tries again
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
# the instant-join service runs from this checkout: give it the code that is live now (it picks up where it was)
systemctl --user try-restart tiu-leaderboard-instant.service || true
echo "=== $(date -Is) done"
