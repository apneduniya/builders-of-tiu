#!/usr/bin/env bash
# Puts main live on buildersof.tech. The user timer tiu-leaderboard-deploy runs it every two minutes, and it does nothing
# until main has something new that passed its checks on GitHub.
#   scripts/deploy.sh          that
#   scripts/deploy.sh --now    main as it is, without waiting for the checks; also tries again after a failure
#
# It builds in a checkout of its own, so the site and the code under the running services change only when all is ready. If
# the new site doesn't answer properly, the version before it comes back, and nothing is tried again until main changes.
# Everything is in main(), so bash has read it all before a pull can change this file.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd -P)" # the watcher and the instant-join service run from here; it stays on main
BUILD="${BUILD_DIR:-$HOME/projects/tiu-leaderboard-live}"
REPO=apneduniya/builders-of-tiu
export SITE=https://buildersof.tech SITE_URL=https://buildersof.tech CONFIG=wrangler.site.jsonc
export WRANGLER_HIDE_BANNER=true WRANGLER_SEND_METRICS=false NEXT_TELEMETRY_DISABLED=1
STATE="$ROOT/data/cache/deploy" # .live: the commit that is live; .failed: one not to try again

say() { echo "$(date -Is) $*"; }
fail() {
  say "FAILED: $1"
  echo "$want" > "$STATE.failed"
  notify "Builders of TIU: publishing main failed at: $1. ${after:-The site is as it was.} Log: journalctl --user -u tiu-leaderboard-deploy" || true
  exit 1
}

# What GitHub's checks say about exactly this code. A merge that brought nothing else has the same files as its pull
# request, which passed already, so it doesn't wait for them to run a second time.
verdict() {
  local sha pr result shas="$1"
  if pr=$(git -C "$ROOT" rev-parse -q --verify "$1^2") && git -C "$ROOT" diff --quiet "$pr" "$1"; then shas="$pr $1"; fi
  for sha in $shas; do
    result=$(gh run list -R "$REPO" --workflow CI --commit "$sha" --limit 1 --json status,conclusion --jq '.[0] | if . == null then "waiting" elif .status == "completed" then .conclusion else "waiting" end') || result=waiting
    [ "$result" != success ] || break
  done
  echo "$result"
}

# The new build is the one that answers, with its styles, its data and its API.
live() {
  local id page css c path asked=()
  id=$(cat "$BUILD/web/.next/BUILD_ID")
  curl -fsS -m 20 -o /dev/null "$SITE/_next/static/$id/_buildManifest.js" || return 1
  page=$(curl -fsS -m 20 "$SITE/") || return 1
  [[ $page == *'data-rank="1"'* && $page == *"$id"* ]] || return 1
  for path in /leetcode/ /activity/ /students/ /me/ /rows/github /claim-index.json /u/apneduniya/ /u/apneduniya/badge.png; do
    asked+=(-o /dev/null "$SITE$path")
  done
  # all at once, over one connection; any that fails makes curl fail
  curl -fsS -m 20 --parallel --fail-early "${asked[@]}" || return 1
  [ "$(curl -sS -m 20 -o /dev/null -w '%{http_code}' "$SITE/api/me")" = 401 ] || return 1
  for c in $(grep -o '/_next/static/chunks/[a-z0-9_-]*\.css' <<<"$page" | sort -u); do
    css=$(curl -fsS -m 20 --compressed "$SITE$c") || return 1
    [[ $css == *data-you* ]] && return 0
  done
  return 1
}

wrangler() { (cd "$BUILD/web" && node node_modules/wrangler/bin/wrangler.js "$@" -c "$CONFIG"); }
version() { wrangler deployments list --json | jq -er '.[-1].versions[0].version_id'; }
packages() { (cd "$1/pipeline" && bun install --frozen-lockfile) && (cd "$1/web" && bun install --frozen-lockfile); }

publish() {
  local before tries
  git -C "$BUILD" diff --quiet HEAD || fail "the build folder has edits in it ($BUILD)"
  git -C "$BUILD" checkout -q --detach "$want" || fail "checkout"
  packages "$BUILD" || fail "packages"
  # site switches (NEXT_PUBLIC_*); private, not in git
  (set -a; . "$ROOT/data/private/site.env"; bash "$BUILD/web/scripts/worker-build.sh") || fail "site build"
  before=$(version) || fail "asking which version is live"
  local was; was=$(curl -fsS -m 20 "$SITE/") || true # names the build that is live now, for the last line
  # new columns first: the new code may ask for them. The old code has to work with them too, so only ever add
  wrangler d1 migrations apply builders-of-tiu --remote || fail "database migrations"
  after="It may be half way: check it."
  # the key that signs a release: the pages that came with the build are drawn again from the live data
  (set -a; . "${LIVE_ENV:-$HOME/.secrets/tiu-live-watch.env}"; bash "$BUILD/web/scripts/worker-deploy.sh") || { back "$before"; fail "deploy"; }
  # a deploy takes a moment to reach every Cloudflare server
  tries=0
  until live; do
    tries=$((tries + 1))
    [ "$tries" -lt 10 ] || { back "$before"; fail "live check"; }
    sleep 6
  done
  timeout 120 bun "$BUILD/web/scripts/old-builds.ts" --bucket builders-of-tiu-cache --site "$SITE" --delete <<<"$was" || say "old builds stay for now: the next deploy tries again"
}
back() {
  if wrangler rollback "$1" -y -m "the new version failed its live check"; then after="The version before it is back."; else after="Going back failed too: look at the site now."; return; fi
  # it comes back with the pages Cloudflare kept of it, from before (web/server/edge-cache.ts): have them thrown away, once it is
  # back everywhere
  grep -q '"EDGE_CACHE"' "$BUILD/web/$CONFIG" || return 0
  sleep 30
  (set -a; . "${LIVE_ENV:-$HOME/.secrets/tiu-live-watch.env}"
  curl -fsS -m 60 --retry 3 --retry-all-errors --retry-delay 5 -o /dev/null -X POST "$SITE/internal/release" -H 'Content-Type: application/json' -d '{}' \
    -H @<(printf 'Authorization: Bearer %s' "$RELEASE_KEY")) || after="$after Old pages may show for up to an hour: redraw by hand (docs/OPERATIONS.md)."
}

main() {
  local have changed
  exec 9>"$STATE.lock"
  flock -n 9 || exit 0 # one is running
  git -C "$ROOT" fetch -q origin main || { say "GitHub didn't answer"; exit 0; }
  want=$(git -C "$ROOT" rev-parse origin/main)
  have=$(cat "$STATE.live" 2>/dev/null || true)
  if [ "${1:-}" != --now ]; then
    if [ "$want" = "$have" ] || [ "$want" = "$(cat "$STATE.failed" 2>/dev/null || true)" ]; then exit 0; fi
    case "$(verdict "$want")" in
    success) ;;
    waiting | cancelled) exit 0 ;;
    *) fail "its checks on GitHub" ;;
    esac
  fi
  say "main is $(git -C "$ROOT" log -1 --format='%h %s' "$want")"
  # docs alone change nothing on the site, except the scoring rules, which /method shows
  changed=yes
  if [ -n "$have" ] && git -C "$ROOT" diff --quiet "$have" "$want" -- web pipeline docs/SCORING.md; then changed=; fi
  [ -z "$changed" ] || publish

  # the site has it: now the code under the services
  after="The new site is live, but the watcher still runs the old code."
  [ "$(git -C "$ROOT" branch --show-current)" = main ] || fail "$ROOT isn't on main"
  [ -z "$changed" ] || systemctl --user stop tiu-leaderboard-{watch,instant}.service
  if ! git -C "$ROOT" merge -q --ff-only "$want" || ! { [ -z "$changed" ] || packages "$ROOT"; }; then
    systemctl --user start tiu-leaderboard-{watch,instant}.service
    fail "bringing $ROOT up to date"
  fi
  [ -z "$changed" ] || systemctl --user start tiu-leaderboard-{watch,instant}.service
  echo "$want" > "$STATE.live"
  rm -f "$STATE.failed"
  say "live: $(git -C "$ROOT" log -1 --format=%h "$want")${changed:+, site and services}"
}
main "$@"
exit
