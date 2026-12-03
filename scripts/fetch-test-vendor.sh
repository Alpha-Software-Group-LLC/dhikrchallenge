#!/usr/bin/env bash
# Test-only: fetch the exact library builds production loads from cdnjs/jsdelivr,
# from the npm registry, so browser tests can intercept the CDN URLs offline.
# Production is unchanged; tests/.vendor is gitignored.
set -euo pipefail
cd "$(dirname "$0")/../tests"
mkdir -p .vendor && cd .vendor
[ -f react.production.min.js ] && [ -f supabase.js ] && [ -f axe.min.js ] && exit 0
tmp=$(mktemp -d)
( cd "$tmp" && npm pack --silent react@18.2.0 react-dom@18.2.0 @babel/standalone@7.23.9 @supabase/supabase-js@2 axe-core@4 >/dev/null )
for t in "$tmp"/*.tgz; do mkdir -p "$tmp/x" && tar -xzf "$t" -C "$tmp/x" && mv "$tmp/x/package" "$tmp/$(basename "$t" .tgz)" && rm -rf "$tmp/x"; done
cp "$tmp"/react-18.2.0/umd/react.production.min.js .
cp "$tmp"/react-dom-18.2.0/umd/react-dom.production.min.js .
cp "$tmp"/babel-standalone-7.23.9/babel.min.js .
cp "$tmp"/supabase-supabase-js-*/dist/umd/supabase.js supabase.js
cp "$tmp"/axe-core-*/axe.min.js axe.min.js
ls "$tmp" | grep -E "supabase-js|axe-core" | grep -v tgz > versions.txt
rm -rf "$tmp"
