#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/handling
{
for code in "$@"; do
  for profile in expert normal traffic long cooking beginner; do
    for mode in stable hold target-lv2; do echo "$code $profile $mode"; done
    if [[ $code == C?S1B3 && $profile =~ ^(normal|expert|traffic)$ ]]; then
      for mode in target-lv3 target-lv4; do echo "$code $profile $mode"; done
    fi
    if [[ $code == C2S1B3 ]]; then
      for mode in one needed; do echo "$code $profile $mode"; done
    fi
  done
done
} | xargs -P 7 -n 3 bash -ec '
  case ${1:4} in
    B0) controls=P0;;
    B1) controls=P1;;
    B2) controls=A3L2;;
    B3) controls=P1A3L2;;
    B4) controls=P1A3L2D1;;
    *) exit 1;;
  esac
  path=.test-build/economy/handling/$1-$2-$3
  node .test-build/economy/scripts/economy/baseline.js "$2" new "$3" 100 "${1:0:4}" F2 "$controls" > "$path.tmp"
  mv "$path.tmp" "$path.jsonl"
  echo "$@"
' _
