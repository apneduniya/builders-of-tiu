#!/usr/bin/env bash
# Builds the site as a Cloudflare Worker into .open-next/. The project's root is the repo, not web/, because the site shares
# code with pipeline/; OPEN_NEXT_ROOT tells the adapter so (patches/@opennextjs%2Faws*).
# CONFIG picks the Worker: wrangler.live.jsonc is the preview (the default), wrangler.site.jsonc is buildersof.tech.
set -euo pipefail
cd "$(dirname "$0")/.."
NEXT_PUBLIC_LIVE=1 NEXT_PUBLIC_CODE="$(date +%s)" OPEN_NEXT_ROOT="$(cd .. && pwd -P)" exec bash scripts/heavy.sh node node_modules/@opennextjs/cloudflare/dist/cli/index.js build -c "${CONFIG:-wrangler.live.jsonc}" "$@"
