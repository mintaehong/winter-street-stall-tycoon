#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
mkdir -p .test-build/economy/integration
start=$1; end=$2
shift 2
printf '%s\n' "$@" | xargs -P 6 -n 1 bash -ec '
  profile=normal; mode=stable; learn=L0; controls=P1A3L2
  case "$3" in
    LM25-*|LM50-*) profile=beginner; learn=${3%-*};;
    normal-*) ;;
    expert|traffic|cooking|long) profile=$3;;
    *) exit 1;;
  esac
  case "$3" in
    *-1) mode=hold;;
    *-[234]) mode=target-lv${3#*-};;
    *-B2) controls=A3L2;;
    *-attack) mode=aggressive;;
    *-5|expert|traffic|cooking|long) ;;
    *) exit 1;;
  esac
  file=.test-build/economy/integration/$3-$1.jsonl
  test ! -e "$file"
  node .test-build/economy/scripts/economy/baseline.js "$profile" new "$mode" "$2" C2S1 F2 "$controls" H1 "$1" Q1 "$learn" R0 > "$file.tmp"
  mv "$file.tmp" "$file"
' _ "$start" "$end"
