#!/usr/bin/env bash
# Visit counts for Builders of TIU: totals, the last 14 days and the most visited profiles. Read only.
set -euo pipefail
cd "$(dirname "$0")/../web"
[ "${1:-}" = "--local" ] && where=--local || where=--remote
# the Cloudflare token the timers get from systemd; run by hand it has to be read here
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { set -a; . "$HOME/.secrets/agent.env"; set +a; }
q() { bunx wrangler d1 execute builders-of-tiu "$where" --json --command "$1" | jq -r '.[0].results | if length == 0 then "nothing yet" else (.[0] | keys_unsorted | @tsv), (.[] | map(.) | @tsv) end' | column -t; }
echo "All time (visitors are counted per day, so someone back tomorrow counts again)"
q "SELECT COALESCE(SUM(views),0) AS views, COALESCE(SUM(visitors),0) AS daily_visitors FROM visits WHERE page='*'"
echo; echo "Last 14 days"
q "SELECT day, views, visitors FROM visits WHERE page='*' ORDER BY day DESC LIMIT 14"
echo; echo "Most visited profiles"
q "SELECT substr(page,3) AS profile, SUM(views) AS views, SUM(visitors) AS daily_visitors FROM visits WHERE page LIKE 'u/%' GROUP BY page ORDER BY views DESC LIMIT 20"
