#!/bin/bash
# Git's ssh to github.com, answered by the sandbox's own bare repo, so a remote looks and behaves like the real one.
cmd="${*: -1}"
case "$cmd" in
  git-upload-pack*|"git upload-pack"*) exec git upload-pack "$EVAL_ORIGIN";;
  git-receive-pack*|"git receive-pack"*) exec git receive-pack "$EVAL_ORIGIN";;
  *) echo "Hi apneduniya! You've successfully authenticated, but GitHub does not provide shell access."; exit 1;;
esac
