#!/usr/bin/env bash
# Serves dist/ with the claim API on 127.0.0.1:4410 against a fresh local D1 and the mock upstream (4411).
set -euo pipefail
cd "$(dirname "$0")/../.."
STATE=".wrangler/e2e-claims"
rm -rf "$STATE"
mkdir -p "$STATE"
bunx wrangler d1 migrations apply builders-of-tiu --local --persist-to "$STATE" >/dev/null
# test-only secrets in .dev.vars (git-ignored); the app key is a throwaway made for this run
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$STATE/app.pem" 2>/dev/null
{
  echo 'GITHUB_CLIENT_ID="test-client"'
  echo 'GITHUB_CLIENT_SECRET="test-secret"'
  echo 'SESSION_KEY="e2e-session-key-that-is-long-enough-000000"'
  echo 'GITHUB_WEB="http://127.0.0.1:4411"'
  echo 'GITHUB_API="http://127.0.0.1:4411"'
  echo 'LEETCODE_API="http://127.0.0.1:4411/graphql"'
  echo 'GITHUB_APP_ID="1"'
  printf 'GITHUB_APP_PRIVATE_KEY="%s"\n' "$(cat "$STATE/app.pem")"
} > .dev.vars
exec bunx wrangler pages dev dist --port 4410 --ip 127.0.0.1 --persist-to "$STATE" --inspector-port 4412 --log-level warn
