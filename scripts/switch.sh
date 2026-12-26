#!/usr/bin/env bash
# Moves buildersof.tech between the Worker (ADR 0015) and the old Pages project, and the background jobs with it.
#   scripts/switch.sh worker   the Worker answers; the watcher and the instant-join service here keep it fresh
#   scripts/switch.sh pages    back to the static site and its scheduled publishes
#   scripts/switch.sh status
# The site moves with one route on buildersof.tech/*, which runs in front of Pages. Nothing is deleted either way.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd -P)"
OLD="$HOME/projects/tiu-leaderboard"
UNITS="$HOME/.config/systemd/user"
ENV="$HOME/.secrets/tiu-live-watch.env"
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { set -a; . "$HOME/.secrets/agent.env"; set +a; }
api() { curl -fsS -m 30 -H @<(printf 'Authorization: Bearer %s' "$CLOUDFLARE_API_TOKEN") -H 'Content-Type: application/json' "https://api.cloudflare.com/client/v4$1" "${@:2}"; }
ZONE=$(api "/zones?name=buildersof.tech" | jq -r '.result[0].id')
route() { api "/zones/$ZONE/workers/routes" | jq -r '.result[] | select(.pattern == "buildersof.tech/*") | .id'; }
sc() { systemctl --user "$@"; }

case "${1:-status}" in
worker)
  # the old publishes first, so nothing else writes data/ (a change they hadn't published yet is picked up by the watcher)
  sc disable --now tiu-leaderboard-claims.timer tiu-leaderboard-daily.timer
  sc stop tiu-leaderboard-{claims,sync,daily}.service tiu-leaderboard-{watch,instant}.service
  # one copy of the data for both, so going back loses nothing; the preview's is kept beside it
  if [ ! -L "$HERE/data" ]; then mv "$HERE/data" "$HERE/data-preview"; ln -s "$OLD/data" "$HERE/data"; fi
  [ -f "$OLD/data/cache/watch.json" ] || echo "{\"at\":{\"day\":$(date +%s)000}}" > "$OLD/data/cache/watch.json"
  sed -i 's#^RELEASE_SITE=.*#RELEASE_SITE=https://buildersof.tech#' "$ENV"
  mkdir -p "$UNITS"/tiu-leaderboard-{watch,instant,claims,sync,daily}.service.d
  printf '[Service]\nEnvironmentFile=\nEnvironmentFile=%%h/.secrets/agent.env\nEnvironmentFile=%s\n' "$ENV" > "$UNITS/tiu-leaderboard-watch.service.d/live.conf"
  printf '[Service]\nWorkingDirectory=%s/pipeline\n' "$HERE" > "$UNITS/tiu-leaderboard-instant.service.d/live.conf"
  # the admin panel starts these when someone is taken off: now that asks the watcher for a round
  for u in claims sync daily; do
    printf '[Service]\nExecStart=\nExecStart=/usr/bin/systemctl --user kill --kill-whom=main -s SIGUSR1 tiu-leaderboard-watch.service\n' > "$UNITS/tiu-leaderboard-$u.service.d/live.conf"
  done
  sc daemon-reload
  [ -n "$(route)" ] || api "/zones/$ZONE/workers/routes" -X POST -d '{"pattern":"buildersof.tech/*","script":"builders-of-tiu-site"}' | jq -c '{route: .success}'
  sc start tiu-leaderboard-instant.service tiu-leaderboard-watch.service
  ;;
pages)
  id=$(route)
  [ -z "$id" ] || api "/zones/$ZONE/workers/routes/$id" -X DELETE | jq -c '{"route removed": .success}'
  sc stop tiu-leaderboard-{watch,instant}.service
  rm -f "$UNITS"/tiu-leaderboard-{watch,instant,claims,sync,daily}.service.d/live.conf
  if [ -L "$HERE/data" ]; then rm "$HERE/data"; mv "$HERE/data-preview" "$HERE/data"; fi
  sc daemon-reload
  sc enable --now tiu-leaderboard-claims.timer tiu-leaderboard-daily.timer
  sc start tiu-leaderboard-instant.service
  sc start --no-block tiu-leaderboard-daily.service # Pages has the data of the day it was left
  ;;
status) ;;
*) echo "worker, pages or status"; exit 2 ;;
esac
[ -n "$(route)" ] && echo "buildersof.tech: Worker" || echo "buildersof.tech: Pages"
sc is-active tiu-leaderboard-{watch,instant}.service tiu-leaderboard-{claims,daily}.timer | paste -sd' ' | sed 's/^/watch, instant, claims timer, daily timer: /' || true
