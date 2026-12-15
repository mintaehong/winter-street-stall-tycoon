#!/bin/bash
set -eu
node_modules/.bin/tsc -p scripts/economy
dir=.test-build/economy/attributes
mkdir -p "$dir"
case "$1" in
 single) node .test-build/economy/scripts/economy/attribute-bench.js > "$dir/single.jsonl";;
 grace) for code in original wide; do
    node .test-build/economy/scripts/economy/attribute-bench.js "$code" > "$dir/$code.jsonl"
  done;;
 search|final)
  if [[ $1 == search ]]; then
    set -- capital35-Q0 skill4-Q0 cooking-Q0 long-Q0 skill4-Q1 normal-Q1 growth40-Q0 growth45-Q0
    start=0; end=20
  else
    shift
    start=20; end=100
  fi
  printf '%s\n' "$@" | xargs -P 6 -n 1 bash -ec '
    dest=.test-build/economy/attributes/$3-$1.jsonl
    node .test-build/economy/scripts/economy/baseline.js "${3%-*}" new stable "$2" C2S1 F2 P1A3L2 H1 "$1" "${3#*-}" > "$dest.tmp"
    mv "$dest.tmp" "$dest"
  ' _ "$start" "$end";;
esac
