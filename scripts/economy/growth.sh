#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/growth
{
for key in "$@"; do
  for profile in normal expert traffic cooking long beginner; do
    if [[ $key == C2S1F0Q && $profile != normal && $profile != cooking ]]; then continue; fi
    for mode in stable hold target-lv2 target-lv3 target-lv4; do
      if [[ $key == C2S1F0Q && $mode == target* ]]; then continue; fi
      if [[ $mode == target-lv[34] && $profile != normal && $profile != expert && $profile != traffic ]]; then continue; fi
      echo "$key $profile $mode"
    done
  done
done
} | xargs -P 7 -n 3 bash -ec '
  path=.test-build/economy/growth/$1-$2-$3
  node .test-build/economy/scripts/economy/baseline.js "$2" new "$3" 100 "${1:0:4}" "${1:4}" > "$path.tmp"
  mv "$path.tmp" "$path.jsonl"
  echo "$@"
' _
