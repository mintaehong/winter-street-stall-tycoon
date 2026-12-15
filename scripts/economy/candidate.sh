#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
out=.test-build/economy/expansion
mkdir -p "$out"
node .test-build/economy/scripts/economy/controlled.js C2S1 > "$out/controlled.jsonl"
{
  for profile in expert long cooking traffic beginner normal; do
    if [[ "$profile" != normal ]]; then
      for mode in hold target-lv2 target-lv3 target-lv4 stable; do echo "$profile $mode"; done
    fi
    for mode in aggressive equipment demand; do echo "$profile $mode"; done
    if [[ "$profile" == normal || "$profile" == expert ]]; then
      for mode in one needed; do echo "$profile $mode"; done
    fi
  done
} | xargs -P 7 -n 2 bash -ec '
  path=.test-build/economy/expansion/C2S1-$1-$2
  node .test-build/economy/scripts/economy/baseline.js "$1" new "$2" 100 C2S1 > "$path.tmp"
  mv "$path.tmp" "$path.jsonl"
  echo "$@"
' _
