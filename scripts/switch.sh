#!/usr/bin/env bash
# For an emergency on Cloudflare's side: which of the two answers on buildersof.tech.
#   scripts/switch.sh worker   the live site (ADR 0015)
#   scripts/switch.sh pages    the old static site, as it was on 26 Dec 2026. People can still sign in and join, and see
#                              their rank; nothing else on it moves any more
#   scripts/switch.sh status
# It is one route on buildersof.tech/*, which runs in front of Pages. A deploy of the Worker brings the route back. To undo a
# bad deploy use `wrangler rollback` instead (docs/OPERATIONS.md).
set -euo pipefail
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { set -a; . "$HOME/.secrets/agent.env"; set +a; }
api() { curl -fsS -m 30 -H @<(printf 'Authorization: Bearer %s' "$CLOUDFLARE_API_TOKEN") -H 'Content-Type: application/json' "https://api.cloudflare.com/client/v4$1" "${@:2}"; }
ZONE=$(api "/zones?name=buildersof.tech" | jq -r '.result[0].id')
route() { api "/zones/$ZONE/workers/routes" | jq -r '.result[] | select(.pattern == "buildersof.tech/*") | .id'; }
id=$(route)
case "${1:-status}" in
worker) [ -n "$id" ] || api "/zones/$ZONE/workers/routes" -X POST -d '{"pattern":"buildersof.tech/*","script":"builders-of-tiu-site"}' >/dev/null ;;
pages) [ -z "$id" ] || api "/zones/$ZONE/workers/routes/$id" -X DELETE >/dev/null ;;
status) ;;
*) echo "worker, pages or status"; exit 2 ;;
esac
[ -n "$(route)" ] && echo "buildersof.tech: Worker" || echo "buildersof.tech: Pages"
