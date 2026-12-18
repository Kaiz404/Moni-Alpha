#!/usr/bin/env bash
# Writes apps/web/.env and apps/mobile/.env from this repository's GitHub Actions variables: the shared
# public config, NEXT_PUBLIC_* for the web and EXPO_PUBLIC_* for the phone. Every value is one the
# apps ship to browsers and phones anyway; secrets stay in GitHub Actions secrets, which only CI reads.
# Needs `gh auth login` as a collaborator on the repository. Keeps an existing file unless --force.
set -euo pipefail

force=false
case ${1:-} in
  '') ;;
  --force) force=true ;;
  *) echo "usage: pnpm env:pull [--force]" >&2 && exit 2 ;;
esac

root=$(git rev-parse --show-toplevel)
repo=$(git -C "$root" remote get-url origin)

write() {
  local file=$1 prefix=$2
  if [[ -e $root/$file ]] && ! $force; then
    echo "kept    $file (it exists; pnpm env:pull --force replaces it)"
    return
  fi
  gh variable list --repo "$repo" --json name,value \
    --jq ".[] | select(.name | startswith(\"$prefix\")) | \"\(.name)=\(.value)\"" >"$root/$file"
  echo "wrote   $file ($(wc -l <"$root/$file") values)"
}

write apps/web/.env NEXT_PUBLIC_
write apps/mobile/.env EXPO_PUBLIC_
