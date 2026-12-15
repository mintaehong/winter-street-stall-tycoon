#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/handling
for p in normal expert traffic beginner; do
  node .test-build/economy/scripts/economy/bench.js "$p" "$1" "${2:-}" > ".test-build/economy/handling/$1-$p.bench" &
  ids="$! ${ids:-}"
done
for pid in $ids; do wait "$pid"; done
