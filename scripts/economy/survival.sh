#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/survival
start=$1
end=$2
shift 2
printf '%s\n' "$@" | xargs -P 5 -n 1 bash -ec '
  profile=beginner; controls=P1A3L2; aid=R0; learn=L0; mode=stable
  case "$3" in
    A) mode=hold;;
    B) ;;
    C) learn=L1; mode=hold;;
    D) learn=L1;;
    rescue) aid=R1;;
    careful) mode=demand;;
    delay) learn=L1; controls=P1A3L2D1;;
    growth) profile=beginner40;;
    *) exit 1;;
  esac
  file=.test-build/economy/survival/$3-$1.jsonl
  node .test-build/economy/scripts/economy/baseline.js "$profile" new "$mode" "$2" C2S1 F2 "$controls" H1 "$1" Q1 "$learn" "$aid" > "$file.tmp"
  mv "$file.tmp" "$file"
' _ "$start" "$end"
