#!/usr/bin/env bash
# Puts the built Worker live (after scripts/worker-build.sh), then has every page drawn again from the live data: the ones
# that came with the build were drawn from files. Needs CLOUDFLARE_API_TOKEN, RELEASE_KEY and SITE.
# CONFIG picks the Worker: wrangler.live.jsonc is the preview (the default), wrangler.site.jsonc is buildersof.tech.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SITE:?the address of the site}" "${RELEASE_KEY:?}"
OPEN_NEXT_ROOT="$(cd .. && pwd -P)" node node_modules/@opennextjs/cloudflare/dist/cli/index.js deploy -c "${CONFIG:-wrangler.live.jsonc}"
curl -fsS --retry 5 --retry-all-errors --retry-delay 2 -X POST "$SITE/internal/release" -H "Content-Type: application/json" -d '{}' \
  -H @<(printf 'Authorization: Bearer %s' "$RELEASE_KEY")
echo
