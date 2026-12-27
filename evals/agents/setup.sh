#!/bin/sh
# Copies what every sandbox shares into ~/.cache/tiu-agent-evals/deps: node_modules (cloned, so it takes no space on a
# Mac), the fonts and the generated files that git ignores.
set -eu
cd "$(dirname "$0")/../.."
deps="${EVAL_ROOT:-$HOME/.cache/tiu-agent-evals}/deps"
clone() { mkdir -p "$2"; cp -Rc "$1/." "$2/" 2>/dev/null || cp -R "$1/." "$2/"; }
(cd web && node scripts/fonts.mjs && node scripts/generate.mjs)
mkdir -p "$deps/web" "$deps/pipeline" "$deps/assets/web"
for p in web pipeline; do rm -rf "$deps/$p/node_modules"; clone "$p/node_modules" "$deps/$p/node_modules"; done
git ls-files -o -i --exclude-standard web | grep -E '^web/(public/|src/|app/|\.fixture/|next-env)' | grep -v node_modules | while read -r f; do
  mkdir -p "$deps/assets/$(dirname "$f")"
  cp "$f" "$deps/assets/$f"
done
mkdir -p "$deps/parser"
(cd "$deps/parser" && echo '{"private":true}' > package.json && bun add --silent --exact typescript@5.9.3)
echo "ready: $deps"
