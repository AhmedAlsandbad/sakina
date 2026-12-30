#!/bin/sh
# Logic checks for the weekly wird, progress, quiz and tasbih scripts (Dec 29 audit).
set -e
cd "$(dirname "$0")"
for t in *_test.js; do echo "== $t"; node "$t"; done
echo "== divisions_test.py"; python3 divisions_test.py
