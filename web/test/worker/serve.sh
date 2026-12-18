#!/usr/bin/env bash
# Serves dist/ with the claim API on 127.0.0.1:4410 against a fresh local D1 and the mock upstream.
set -euo pipefail
cd "$(dirname "$0")/../.."
STATE=".wrangler/e2e-claims"
rm -rf "$STATE"
bunx wrangler d1 migrations apply builders-of-tiu --local --persist-to "$STATE" >/dev/null
exec bunx wrangler pages dev dist --port 4410 --ip 127.0.0.1 --persist-to "$STATE" --inspector-port 4412 --log-level warn \
  --binding GITHUB_CLIENT_ID=test-client --binding GITHUB_CLIENT_SECRET=test-secret \
  --binding SESSION_KEY=e2e-session-key-that-is-long-enough-000000 \
  --binding GITHUB_WEB=http://127.0.0.1:4411 --binding GITHUB_API=http://127.0.0.1:4411 \
  --binding LEETCODE_API=http://127.0.0.1:4411/graphql
