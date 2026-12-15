#!/usr/bin/env bash
# The static gate every change to this repo passes before it lands: types, lint and tests for every
# workspace (the backend's lint is Go vet), the mobile custom lints, the web copy lint, the MoniCat rename
# check (scripts/codemods/rebrand-monicat.mjs --check), and a production web build. Prints one PASS or FAIL
# line per check and exits non-zero if any failed. --fast skips the web build and the test suites.
set -uo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
cd "$root"
[[ -d $HOME/.nvm/versions/node/v22.23.3/bin ]] && export PATH="$HOME/.nvm/versions/node/v22.23.3/bin:$PATH"
fast=false
[[ ${1:-} == --fast ]] && fast=true
logs=$(mktemp -d)

run() {
  local name=$1
  shift
  local start=$SECONDS
  "$@" >"$logs/$name.log" 2>&1
  echo $? >"$logs/$name.rc"
  echo $((SECONDS - start)) >"$logs/$name.secs"
}

moni_lints=(lint:tokens lint:copy lint:taste lint:test-ids lint:flow-ids lint:unreferenced)
checks=(no-conflict-markers check-types lint "${moni_lints[@]/#/moni-}" web-lint:copy rebrand-monicat)
$fast || checks+=(test verify-scripts web-build)

# The checks run at once and report in the fixed order above. Everything but the tests runs niced, so on a
# small CI runner the test suites, the longest check, keep their cores.
$fast || run test pnpm turbo test --output-logs=errors-only --summarize &
# A resolved conflict that left its markers behind type-checks fine in docs and YAML.
run no-conflict-markers nice bash -c '! git grep -nE "^(<<<<<<<|>>>>>>>)( |$)|^=======$" -- . ":!*.lock"' &
# next build rewrites .next/types, which the web check-types reads, so the build waits for it.
{
  run check-types nice pnpm turbo check-types --output-logs=errors-only
  $fast || run web-build nice pnpm --filter web build
} &
run lint nice pnpm turbo lint --output-logs=errors-only &
{
  for l in "${moni_lints[@]}"; do
    run "moni-$l" nice pnpm --filter moni "$l"
  done
  run web-lint:copy nice pnpm --filter web lint:copy
  run rebrand-monicat nice node scripts/codemods/rebrand-monicat.mjs --check
  $fast || run verify-scripts nice node --test 'scripts/verify/**/*.test.mjs' 'scripts/release/*.test.mjs'
} &
wait

failed=()
for name in "${checks[@]}"; do
  if [[ $(cat "$logs/$name.rc" 2>/dev/null) == 0 ]]; then
    echo "PASS $name ($(cat "$logs/$name.secs")s)"
  else
    echo "FAIL $name ($(cat "$logs/$name.secs" 2>/dev/null)s, log: $logs/$name.log)"
    tail -n 30 "$logs/$name.log" | sed 's/^/    /'
    failed+=("$name")
  fi
done

if ((${#failed[@]})); then
  echo "gate FAILED: ${failed[*]}"
  exit 1
fi
echo "gate passed"
