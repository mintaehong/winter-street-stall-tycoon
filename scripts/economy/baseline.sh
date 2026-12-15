#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
out=.test-build/economy/baseline
mkdir -p "$out"
for profile in expert normal long traffic cooking beginner; do
  for mode in stable aggressive equipment hold target-lv2 target-lv3 target-lv4; do
    echo "$profile new $mode"
    if [[ $mode != target* ]]; then echo "$profile old $mode"; fi
  done
done | xargs -P 7 -n 3 bash -ec '
  node .test-build/economy/scripts/economy/baseline.js "$@" > ".test-build/economy/baseline/$1-$2-$3.jsonl"
  echo "$@"
' _
python3 scripts/economy/summarize.py
