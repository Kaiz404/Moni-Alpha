#!/usr/bin/env bash
# Prints the EAS Update runtime (the native fingerprint) that a build of <mobile dir> for <channel> has:
# the env build-apk.sh gives that build changes the resolved app config, which the fingerprint covers,
# so the same env is loaded here. e2e is Moni E2E; production and preview are com.monicat.android.
set -euo pipefail
(($# == 2)) || {
  echo "usage: runtime.sh <apps/mobile dir> <production|preview|e2e>" >&2
  exit 2
}
mobile=$(cd "$1" && pwd)
main_checkout=$(git -C "$mobile" worktree list --porcelain | sed -n '1s/^worktree //p')
case $2 in
  production | preview)
    # shellcheck disable=SC1091
    source "$mobile/scripts/device/app-env.sh" "$mobile" "$main_checkout" --preview 2>/dev/null
    export MONI_UPDATE_CHANNEL=$2
    ;;
  e2e)
    # shellcheck disable=SC1091
    source "$mobile/scripts/device/app-env.sh" "$mobile" "$main_checkout" 2>/dev/null
    unset MONI_UPDATE_CHANNEL
    ;;
  *) echo "runtime.sh: unknown channel $2" >&2 && exit 2 ;;
esac
cd "$mobile"
npx expo-updates runtimeversion:resolve --platform android |
  node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => console.log(JSON.parse(s).runtimeVersion))'
