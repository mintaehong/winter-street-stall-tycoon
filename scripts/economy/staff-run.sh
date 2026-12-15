#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/staff
case $1 in
single) node .test-build/economy/scripts/economy/staff-bench.js > .test-build/economy/staff/single; exit;;
search) for c in C1 C2; do for l in 3 4 5; do echo "$c normal $l B3 0 20"; done; done;;
profiles) for p in expert traffic; do echo "$2 $p 5 B3 0 20"; done;;
final) for l in 3 4 5; do echo "$2 normal $l B3 20 100"; done
  for p in expert traffic; do echo "$2 $p 5 B3 20 100"; done
  echo "$2 normal 5 B4 0 100";;
esac | xargs -P 6 -n 6 bash -ec '
  mode=target-lv$3
  if [[ $3 == 5 ]]; then mode=stable; fi
  controls=P1A3L2
  if [[ $4 == B4 ]]; then controls=P1A3L2D1; fi
  file=.test-build/economy/staff/$1-$2-$3-$4-$5.jsonl
  node .test-build/economy/scripts/economy/baseline.js "$2" new "$mode" "$6" "${1}S1" F2 "$controls" H1 "$5" > "$file.tmp"
  mv "$file.tmp" "$file"
  echo "$file"
' _
