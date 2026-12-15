#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/expansion
caps="hold target-lv2 target-lv3 target-lv4 stable"
{
for key in C1S1 C1S2 C2S1 C2S2 C0S0 C0S1 C0S2 C1S0 C2S0; do
  for mode in $caps; do echo "$key normal $mode"; done
done
for key in C0S0 C0S1 C0S2 C1S0 C2S0; do
  for profile in expert traffic; do
    for mode in $caps; do echo "$key $profile $mode"; done
  done
done
} | xargs -P 7 -n 3 bash -ec '
  path=.test-build/economy/expansion/$1-$2-$3
  node .test-build/economy/scripts/economy/baseline.js "$2" new "$3" 100 "$1" > "$path.tmp"
  mv "$path.tmp" "$path.jsonl"
  echo "$@"
' _
