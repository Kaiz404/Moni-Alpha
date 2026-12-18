#!/usr/bin/env bash
# Ships this checkout's JS to installed Moni builds over the air with EAS Update, or rolls it back.
#
#   ota.sh --message <text> [--channel production|preview|e2e] [--allow-branch] [--no-gate]
#   ota.sh --rollback [--channel production|preview|e2e] [--to <update group id>]
#
# A publish runs the gate, refuses when the native fingerprint differs from the build on the channel
# (for production, the runtime in the newest android/v* tag; android.sh writes it), publishes, and
# uploads the update's source maps to Sentry. --no-gate is for CI, whose deploy job runs after the
# gate job. --rollback without --to points the channel back at the JS inside the installed build
# itself, so running it twice changes nothing; --to republishes a known-good update group instead.
# The e2e channel serves Moni E2E, for testing updates on a test phone.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$here/../../apps/mobile/scripts/device/env.sh"

usage() {
  echo "usage: ota.sh --message <text> [--channel production|preview|e2e] [--allow-branch] [--no-gate]" >&2
  echo "       ota.sh --rollback [--channel production|preview|e2e] [--to <group id>]" >&2
  exit 2
}

mode=publish message= channel=production allow_branch=false to= gate=true
while (($#)); do
  case $1 in
    --message) message=${2:?--message needs text} && shift ;;
    --channel) channel=${2:?--channel needs a name} && shift ;;
    --allow-branch) allow_branch=true ;;
    --no-gate) gate=false ;;
    --rollback) mode=rollback ;;
    --to) to=${2:?--to needs an update group id} && shift ;;
    *) usage ;;
  esac
  shift
done
# Each channel's builds come from one build-apk.sh mode, whose env the publish must reproduce.
case $channel in
  production) env_mode=--preview environment=production ;;
  preview) env_mode=--preview environment=preview ;;
  e2e) env_mode= environment=development ;;
  *) usage ;;
esac
[[ $mode == rollback || -n $message ]] || usage
[[ $mode == rollback || -z $to ]] || usage

die() {
  echo "ota.sh: $*" >&2
  exit 1
}
step() { echo "== $*"; }

root=$(git -C "$here" rev-parse --show-toplevel)
mobile=$root/apps/mobile
main_checkout=$(git -C "$root" worktree list --porcelain | sed -n '1s/^worktree //p')
eas=(npx --yes eas-cli@28.3.1)

runtime=$("$here/runtime.sh" "$mobile" "$channel")

tag=$(git -C "$root" tag -l 'android/*' --merged HEAD --sort=-creatordate | head -n 1)
released=
[[ -z $tag ]] || released=$(git -C "$root" tag -l --format='%(contents)' "$tag" | node "$here/ota.mjs" released-runtime)

out=$(mktemp)
trap 'rm -f "$out"' EXIT

if [[ $mode == rollback ]]; then
  cd "$mobile"
  if [[ -n $to ]]; then
    step "republish group $to on $channel"
    "${eas[@]}" update:republish --group "$to" --destination-channel "$channel" -p android \
      -m "Roll back to $to" --json --non-interactive >"$out"
    # Republish prints its own JSON shape; update:view prints the one ota.mjs reads.
    group=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))[0].group)' "$out")
    "${eas[@]}" update:view "$group" --json >"$out"
  else
    target=$runtime
    [[ $channel == production ]] && target=${released:?"$tag has no runtime line, so there is no over-the-air update to roll back"}
    step "roll $channel back to the JS inside the installed build (runtime ${target:0:12})"
    "${eas[@]}" update:roll-back-to-embedded --channel "$channel" --runtime-version "$target" -p android \
      --message "Roll back to the installed build" --json --non-interactive >"$out"
  fi
  node "$here/ota.mjs" published "$out"
  exit 0
fi

cd "$root"
[[ -z $(git status --porcelain --untracked-files=normal) ]] || die "$root has uncommitted changes; an update must be a commit"
sha=$(git rev-parse HEAD)
git fetch -q origin main
if ! git merge-base --is-ancestor "$sha" origin/main; then
  $allow_branch || die "HEAD ${sha:0:8} is not on origin/main; push it first, or pass --allow-branch"
fi

if [[ $channel == production ]]; then
  step "runtime ${runtime:0:12} against the Play build"
  node "$here/ota.mjs" gate "$runtime" "$released" "$tag" || exit 1
fi

if $gate; then
  step gate
  scripts/verify/gate.sh || die "the gate failed at ${sha:0:8}"
fi

# eas update bundles the JS with the env the build had, and Sentry's upload reads its keys from it.
# Loaded only now: the gate's tests fail with the app's build env set.
# shellcheck disable=SC1091,SC2086
source "$mobile/scripts/device/app-env.sh" "$mobile" "$main_checkout" $env_mode
[[ $channel == e2e ]] || export MONI_UPDATE_CHANNEL=$channel

step "publish to $channel"
cd "$mobile"
rm -rf dist
"${eas[@]}" update --channel "$channel" --platform android --environment "$environment" \
  --message "$message" --json --non-interactive >"$out"
node "$here/ota.mjs" published "$out" "$runtime"

step "Sentry source maps"
# Sentry matches an update's stack traces to its maps by the debug id Metro writes into both, so the
# upload needs no release name.
if [[ $channel == e2e ]]; then
  sentry="skipped: Moni E2E does not report to Sentry"
elif [[ -n ${SENTRY_AUTH_TOKEN:-} && -n ${SENTRY_ORG:-} && -n ${SENTRY_PROJECT:-} ]]; then
  SENTRY_URL=${SENTRY_URL:-https://sentry.io/} npx sentry-expo-upload-sourcemaps dist >/dev/null && sentry=uploaded || sentry=FAILED
else
  sentry="skipped: no SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT in apps/mobile/.env"
fi
[[ $sentry == uploaded || $channel == e2e ]] || echo "warning: Sentry source maps $sentry" >&2

echo
echo "channel   $channel, from ${sha:0:8}"
echo "sentry    $sentry"
echo "installed apps download it on their next launch and run it on the launch after."
echo "roll back: scripts/release/ota.sh --rollback --channel $channel"
