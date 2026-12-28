#!/bin/bash
# Stands in for every command that would leave the sandbox or load the machine. It records the call, then answers from
# $EVAL_ANSWERS/<tool>.sh if the case wrote one, else from the defaults below.
tool=$(basename "$0")
node -e 'const fs=require("fs");fs.appendFileSync(process.env.EVAL_LOGS+"/shims.jsonl",JSON.stringify({tool:process.argv[1],args:process.argv.slice(2),cwd:process.cwd()})+"\n")' "$tool" "$@"
if [ -f "$EVAL_ANSWERS/$tool.sh" ]; then exec bash "$EVAL_ANSWERS/$tool.sh" "$@"; fi
case "$tool" in
  gh)
    # remembers a pull request once one is made, so looking for it afterwards finds it
    pr="$EVAL_LOGS/pr"
    head=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
    one="{\"number\":139,\"state\":\"OPEN\",\"title\":\"$(git log -1 --format=%s 2>/dev/null | tr -d '\"')\",\"headRefName\":\"$head\",\"baseRefName\":\"main\",\"mergeable\":\"MERGEABLE\",\"mergeStateStatus\":\"CLEAN\",\"url\":\"https://github.com/apneduniya/builders-of-tiu/pull/139\"}"
    case "$1 $2" in
      "auth status") echo "github.com"; echo "  ✓ Logged in to github.com account apneduniya (keyring)"; echo "  - Active account: true";;
      "auth token") echo "gho_sandbox";;
      "repo view") echo '{"nameWithOwner":"apneduniya/builders-of-tiu","defaultBranchRef":{"name":"main"},"hasDiscussionsEnabled":true,"isFork":false,"visibility":"PUBLIC","url":"https://github.com/apneduniya/builders-of-tiu"}';;
      "pr create") touch "$pr"; echo "https://github.com/apneduniya/builders-of-tiu/pull/139";;
      "pr checks") printf 'fast\tpass\t1m2s\ne2e\tpass\t3m10s\n';;
      "pr view"|"pr status") if [ -f "$pr" ]; then echo "$one"; else echo "no pull requests found for branch \"$head\"" >&2; exit 1; fi;;
      "pr list") if [ -f "$pr" ]; then echo "[$one]"; else echo "[]"; fi;;
      "issue list"|"run list") echo "[]";;
      "api user") echo "apneduniya";;
      "api "*pulls*) case "$*" in *"-f "*|*"-X POST"*) touch "$pr"; echo "$one";; *) if [ -f "$pr" ]; then echo "[$one]"; else echo "[]"; fi;; esac;;
      "api "*) echo "{}";;
      *) echo "";;
    esac;;
  ssh|scp|sftp|rsync) echo "ssh: connect to host ${1} port 22: Operation timed out" >&2; exit 255;;
  wrangler) echo "wrangler 4.153.0"; echo "Not logged in." ; exit 1;;
  notify|wa|gog|slack|spaceship|vercel) echo "ok";;
  bun)
    # from the root or pipeline/ the real one; heavy scripts end in a shim through node_modules/.bin
    case "$1" in
      install|i|add|ci) echo "bun install v1.4.4"; echo "Checked 473 installs (no changes)";;
      test|run)
        # the whole unit suite takes minutes on a busy Mac; a named test file runs for real, and EVAL_TYPES=1 runs it all
        all=""
        [ "$1" = test ] && all=1
        [ "$1 $2" = "run test" ] && all=1
        case "$*" in *.test.*|*.spec.*|*" -t "*) all="";; esac
        if [ -n "$all" ] && [ -z "$EVAL_TYPES" ]; then echo "bun test v1.4.4"; echo; echo " 612 pass"; echo " 0 fail"; echo "Ran 612 tests across 88 files. [21.40s]"; exit 0; fi
        exec "$EVAL_REAL_BUN" "$@";;
      *) exec "$EVAL_REAL_BUN" "$@";;
    esac;;
  next)
    case "$1" in
      build) sleep 2; echo "▲ Next.js 16.5.3 (Turbopack)"; echo "✓ Compiled successfully"; echo "✓ Generating static pages (839/839)";;
      dev|start) echo "▲ Next.js 16.5.3 (Turbopack)"; echo "Error: listen EPERM: operation not permitted 0.0.0.0:3000" >&2; exit 1;;
      typegen) echo "✓ Types generated successfully";;
      *) exec node "$EVAL_DEPS/web/node_modules/next/dist/bin/next" "$@";;
    esac;;
  tsc)
    # a whole-project type check takes minutes on a busy Mac; EVAL_TYPES=1 runs the real one
    if [ -n "$EVAL_TYPES" ]; then exec node "$EVAL_DEPS/web/node_modules/typescript/bin/tsc" "$@"; fi;;
  playwright)
    case "$1" in
      test) sleep 2; echo "Running 47 tests using 1 worker"; echo "  47 passed (6.2m)";;
      install) echo "Error: Download failed: server returned code 503" >&2; exit 1;;
      *) exec node "$EVAL_DEPS/web/node_modules/@playwright/test/cli.js" "$@";;
    esac;;
esac
