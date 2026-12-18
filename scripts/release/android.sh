#!/usr/bin/env bash
# Releases this checkout's HEAD to Google Play's internal track: gate, a fresh signed AAB built in the
# build worktree, signature and manifest checks, upload with release notes, the AAB's embedded JS
# bundle to EAS Update (so updates reach fresh installs as small patches), an annotated
# android/v<versionName>+<versionCode> tag that records the build's EAS Update runtime for ota.sh,
# and the Sentry release check. --dry-run stops before the uploads, the tag and the push. --no-gate is
# for CI, whose deploy job runs after the gate job.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$here/../../apps/mobile/scripts/device/env.sh"

usage() {
  echo "usage: android.sh [--dry-run] [--allow-branch] [--no-gate] [--track <id>] [--notes <text>]" >&2
  exit 2
}

dry_run=false allow_branch=false gate=true track=internal notes=
while (($#)); do
  case $1 in
    --dry-run) dry_run=true ;;
    --allow-branch) allow_branch=true ;;
    --no-gate) gate=false ;;
    --track) track=${2:?--track needs a track id} && shift ;;
    --notes) notes=${2:?--notes needs text} && shift ;;
    *) usage ;;
  esac
  shift
done

die() {
  echo "android.sh: $*" >&2
  exit 1
}
step() { echo "== $*"; }

root=$(git -C "$here" rev-parse --show-toplevel)
cd "$root"
[[ -z $(git status --porcelain --untracked-files=normal) ]] || die "$root has uncommitted changes; commit them or release from a clean worktree"
sha=$(git rev-parse HEAD)
git fetch -q origin main
if ! git merge-base --is-ancestor "$sha" origin/main; then
  $allow_branch || die "HEAD ${sha:0:8} is not on origin/main; push it first, or pass --allow-branch"
fi

# build-apk.sh refuses the main checkout, and a fixed worktree keeps apps/mobile/android and Gradle's
# outputs warm between releases.
build_dir=${MONI_BUILD_DIR:-$HOME/projects/moni-build}
step "build worktree $build_dir at ${sha:0:8}"
if [[ -d $build_dir ]]; then
  [[ $(git -C "$build_dir" rev-parse --path-format=absolute --git-common-dir) == $(git rev-parse --path-format=absolute --git-common-dir) ]] ||
    die "$build_dir is not a worktree of this repository"
  [[ -z $(git -C "$build_dir" status --porcelain --untracked-files=normal) ]] || die "$build_dir has uncommitted changes"
  git -C "$build_dir" checkout -q --detach "$sha"
else
  git worktree add -q --detach "$build_dir" "$sha"
fi
(cd "$build_dir" && pnpm install --frozen-lockfile --prefer-offline >/dev/null)

if $gate; then
  step gate
  "$build_dir/scripts/verify/gate.sh" || die "the gate failed at ${sha:0:8}"
fi

# A cached bundle keeps the versionCode it was built with, which Play refuses a second time.
cache=${MONI_APK_CACHE:-$HOME/.cache/moni-apk}
$dry_run || rm -rf "${cache:?}/$sha-release-aab"
step "build release AAB"
"$build_dir/apps/mobile/scripts/device/build-apk.sh" --release-aab
aab=$cache/$sha-release-aab/app-release.aab
build_json=$cache/$sha-release-aab/build.json
[[ -f $aab ]] || die "no AAB at $aab"

step "verify $aab"
jarsigner -verify "$aab" | grep -q '^jar verified' || die "jarsigner could not verify $aab"
signers=$(unzip -Z1 "$aab" | grep -cE '^META-INF/[^/]+\.(RSA|DSA|EC)$' || true)
((signers == 1)) || die "$aab has $signers signers; Play wants exactly the upload key"
signing=${MONI_SIGNING:-$HOME/.config/moni/signing/signing.properties}
upload_sha1=$(
  # shellcheck disable=SC1090
  source "$signing"
  MONI_STORE_PASSWORD=$MONI_STORE_PASSWORD keytool -list -v -keystore "$MONI_STORE_FILE" -alias "$MONI_KEY_ALIAS" \
    -storepass:env MONI_STORE_PASSWORD | sed -n 's/^[[:space:]]*SHA1: //p'
)
aab_sha1=$(keytool -printcert -jarfile "$aab" | sed -n 's/^[[:space:]]*SHA1: //p')
[[ -n $upload_sha1 && $aab_sha1 == "$upload_sha1" ]] || die "$aab is signed by $aab_sha1, not the upload key $upload_sha1"
manifest=$(node "$here/aab.mjs" "$aab")
read -r package version_code version_name < <(node -e 'const m = JSON.parse(process.argv[1]); console.log(m.package, m.versionCode, m.versionName)' "$manifest")
built_code=$(node -e 'console.log(require(process.argv[1]).versionCode)' "$build_json")
[[ $package == com.monicat.android ]] || die "the AAB is $package, not com.monicat.android"
[[ $version_code == "$built_code" ]] || die "the AAB's versionCode $version_code is not the built $built_code"
echo "signed by the upload key $upload_sha1; $package $version_name ($version_code)"
embedded=$(mktemp -d)
trap 'rm -rf "$embedded"' EXIT
unzip -q -j "$aab" base/assets/index.android.bundle base/assets/app.manifest base/assets/fingerprint -d "$embedded" ||
  die "$aab has no embedded bundle, app.manifest and fingerprint; is expo-updates installed?"
runtime=$(cat "$embedded/fingerprint")
# ota.sh recomputes the runtime from a checkout, so it must reach the same value the build embedded.
[[ $("$here/runtime.sh" "$build_dir/apps/mobile" production) == "$runtime" ]] ||
  die "the AAB's runtime $runtime differs from runtime.sh's; the build env and the publish env disagree"
echo "EAS Update runtime $runtime"

tag=android/v$version_name+$version_code
previous=$(git tag -l 'android/*' --merged "$sha" --sort=-creatordate | head -n 1)
if [[ -z $notes ]]; then
  range=${previous:+$previous..}$sha
  subjects=$(git log --no-merges --format='- %s' -n 60 "$range")
  user_facing=$(grep -E '^- (feat|fix|perf)' <<<"$subjects" || true)
  notes=${user_facing:-$subjects}
fi
notes=$(node "$here/play.mjs" notes "$notes")
step "release notes (since ${previous:-the first commit})"
echo "$notes"

sentry_release=com.monicat.android@$version_name+$version_code
if $dry_run; then
  echo "dry run: would upload to $track, tag $tag and push it"
  play_status="not uploaded (dry run)"
else
  step "upload to $track"
  play_status=$(node "$here/play.mjs" upload --aab "$aab" --track "$track" --notes "$notes" | tee /dev/stderr | tail -n 1)
  step "tag $tag"
  git tag -a "$tag" -m "$tag" -m "$(node "$here/ota.mjs" runtime-line "$runtime")" -m "$notes" "$sha"
  git push -q origin "refs/tags/$tag"
  step "embedded bundle to EAS Update"
  (cd "$build_dir/apps/mobile" && MONI_EMBEDDED_RUNTIME=$runtime npx --yes eas-cli@28.3.1 update:embedded:upload --platform android \
    --bundle "$embedded/index.android.bundle" --manifest "$embedded/app.manifest" --channel production \
    --non-interactive) || echo "warning: the embedded bundle upload failed; fresh installs download whole updates until the next release" >&2
fi

step "Sentry source maps for $sentry_release"
# The build uploads its source maps as an artifact bundle tied to the release and dist; Sentry makes
# the release itself only when the first event arrives, so the bundle is what proves the upload.
sentry_state="unchecked: no SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT"
env_file=$(git worktree list --porcelain | sed -n '1s/^worktree //p')/apps/mobile/.env
sentry_env=$(grep -E '^(SENTRY_AUTH_TOKEN|SENTRY_ORG|SENTRY_PROJECT|SENTRY_URL)=' "$env_file" 2>/dev/null || true)
token=${SENTRY_AUTH_TOKEN:-$(sed -n 's/^SENTRY_AUTH_TOKEN=//p' <<<"$sentry_env")}
org=${SENTRY_ORG:-$(sed -n 's/^SENTRY_ORG=//p' <<<"$sentry_env")}
project=${SENTRY_PROJECT:-$(sed -n 's/^SENTRY_PROJECT=//p' <<<"$sentry_env")}
url=${SENTRY_URL:-$(sed -n 's/^SENTRY_URL=//p' <<<"$sentry_env")}
if [[ -n $token && -n $org && -n $project ]]; then
  encoded=$(node -p 'encodeURIComponent(process.argv[1])' "$sentry_release")
  if bundles=$(curl -sf --max-time 20 -H "Authorization: Bearer $token" \
    "${url:-https://sentry.io}/api/0/projects/$org/$project/files/artifact-bundles/?query=$encoded"); then
    sentry_state=$(node -e '
      const [bundles, release, dist] = [JSON.parse(process.argv[1]), process.argv[2], process.argv[3]];
      const ok = bundles.some((b) => b.associations?.some((a) => a.release === release && a.dist === dist));
      console.log(ok ? "found" : "missing: no source maps uploaded for this release and dist (is SENTRY_AUTH_TOKEN in apps/mobile/.env?)");
    ' "$bundles" "$sentry_release" "$version_code")
  else
    sentry_state="unreachable"
  fi
fi
[[ $sentry_state == found ]] || echo "warning: Sentry source maps for $sentry_release $sentry_state" >&2

echo
echo "versionCode  $version_code ($version_name) from ${sha:0:8}"
echo "tag          $tag$($dry_run && echo ' (not created, dry run)')"
echo "play         $play_status"
echo "sentry       $sentry_release, dist $version_code, source maps $sentry_state"
echo "runtime      $runtime (ota.sh ships JS to this build until the fingerprint changes)"
