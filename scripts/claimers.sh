#!/usr/bin/env bash
# Who claimed their profile, newest first, with the email GitHub shared (ADR 0013). Read only. Private: don't paste it anywhere public.
set -euo pipefail
cd "$(dirname "$0")/../web"
[ "${1:-}" = "--local" ] && where=--local || where=--remote
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { set -a; . "$HOME/.secrets/agent.env"; set +a; }
bunx wrangler d1 execute builders-of-tiu "$where" --json --command "SELECT number, login, COALESCE(email, '-') AS email, substr(claimed_at, 1, 10) AS claimed FROM claims ORDER BY claimed_at DESC" |
  jq -r '(["no", "github", "email", "claimed"], (.[0].results[] | [.number, .login, .email, .claimed])) | @tsv' | column -t
