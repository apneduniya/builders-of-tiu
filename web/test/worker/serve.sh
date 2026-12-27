#!/usr/bin/env bash
# Runs the built Worker (`bun run worker:fixture`) on 127.0.0.1:4410: the same code as the live site, with a fresh local
# database, a local bucket holding one made-up release, and the mock GitHub and LeetCode (4411). Nothing here reaches Cloudflare.
set -euo pipefail
cd "$(dirname "$0")/../.."
STATE=".wrangler/e2e-claims"
rm -rf "$STATE"
mkdir -p "$STATE"
wrangler() { node node_modules/wrangler/bin/wrangler.js "$@"; }
here=(-c wrangler.live.jsonc --local --persist-to "$STATE")
wrangler d1 migrations apply DB "${here[@]}" >/dev/null
bun test/worker/seed.ts "$STATE/seed"
# all files in one go: each start of wrangler takes a second or more. Not beside the line above: they share a SQLite file
wrangler r2 bulk put builders-of-tiu-preview-data --filename "$STATE/seed/files.json" "${here[@]}" >/dev/null
# test-only secrets; the app key is a throwaway made for this run
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$STATE/app.pem" 2>/dev/null
{
  echo 'GITHUB_CLIENT_ID="test-client"'
  echo 'GITHUB_CLIENT_SECRET="test-secret"'
  echo 'SESSION_KEY="e2e-session-key-that-is-long-enough-000000"'
  echo 'RELEASE_KEY="e2e-release-key-that-is-long-enough-000000"'
  echo 'GITHUB_WEB="http://127.0.0.1:4411"'
  echo 'GITHUB_API="http://127.0.0.1:4411"'
  echo 'LEETCODE_API="http://127.0.0.1:4411/graphql"'
  echo 'LINKS="http://127.0.0.1:4411"'
  echo 'GITHUB_APP_ID="1"'
  echo 'PREVIEW=""'
  printf 'GITHUB_APP_PRIVATE_KEY="%s"\n' "$(cat "$STATE/app.pem")"
} > "$STATE/vars.env"
exec node node_modules/wrangler/bin/wrangler.js dev "${here[@]}" --env-file "$STATE/vars.env" --port 4410 --ip 127.0.0.1 \
  --inspector-port 4412 --log-level warn --show-interactive-dev-session=false
