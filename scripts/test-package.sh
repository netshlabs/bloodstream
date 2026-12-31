#!/bin/sh
set -eu

# Resolve imports outside the checkout so package self-references can't mask missing files.
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
npm pack --pack-destination "$consumer"
cp -R test type-tests "$consumer/"
tsc="$PWD/node_modules/.bin/tsc"
(
  cd "$consumer"
  printf '%s\n' '{"private":true,"type":"module"}' > package.json
  npm install --offline --cache .cache --ignore-scripts --no-audit --no-fund ./*.tgz
  node --test
  "$tsc" --project type-tests/tsconfig.json
)
cp "$consumer"/*.tgz .
