#!/usr/bin/env bash
# Who claimed their profile, newest first, with the email GitHub shared (ADR 0013). Read only. Private: don't paste it anywhere public.
set -euo pipefail
cd "$(dirname "$0")/../web"
[ "${1:-}" = "--local" ] && where=--local || where=--remote
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { set -a; . "$HOME/.secrets/agent.env"; set +a; }
bunx wrangler d1 execute builders-of-tiu "$where" --json --command "SELECT c.number, c.login, COALESCE(c.email, '-') AS email, substr(c.claimed_at, 1, 10) AS claimed, COALESCE(j.college, '-') AS college FROM claims c LEFT JOIN join_requests j USING (github_id) ORDER BY c.claimed_at DESC" |
  jq -r '(["no", "github", "email", "claimed", "college"], (.[0].results[] | [.number, .login, .email, .claimed, .college])) | @tsv' | column -t -s $'\t'
