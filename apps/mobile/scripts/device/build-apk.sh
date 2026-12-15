#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$here/env.sh"

usage() {
  echo "usage: build-apk.sh [--allow-main] [--clean-prebuild] [--dev | --preview | --release-aab]" >&2
  exit 2
}

allow_main=false clean_prebuild=false build_mode=e2e
while (($#)); do
  case $1 in
    --allow-main) allow_main=true ;;
    --clean-prebuild) clean_prebuild=true ;;
    --dev | --preview | --release-aab)
      [[ $build_mode == e2e ]] || usage
      build_mode=${1#--}
      ;;
    *) usage ;;
  esac
  shift
done

root=$(git -C "$here" rev-parse --show-toplevel)
mobile=$root/apps/mobile
git_dir=$(git -C "$root" rev-parse --absolute-git-dir)
common_dir=$(git -C "$root" rev-parse --path-format=absolute --git-common-dir)
main_checkout=$(git -C "$root" worktree list --porcelain | sed -n '1s/^worktree //p')
if [[ $git_dir == "$common_dir" ]] && ! $allow_main; then
  echo "build-apk.sh refuses to run in the main checkout $root, because prebuild --clean rewrites apps/mobile/android. Run it in a git worktree, or pass --allow-main." >&2
  exit 3
fi

exec 7>"$git_dir/moni-build-apk.lock"
flock 7

# The default is MoniCat E2E as a release on the mock AI, for agents and Maestro.
# --dev is MoniCat E2E as a dev client on the real AI backend, loading its code from Metro.
# --preview is the owner's daily Moni (com.monicat.android): a release build from .env, signed with
# the EAS key so it installs over the daily app and keeps its data.
# MONI_ABIS replaces arm64-v8a for the non-AAB builds, such as x86_64 for an emulator.
# --release-aab is the same app as the Google Play upload: every Play ABI, signed with the EAS key,
# which Play App Signing takes as the upload key.
abis=${MONI_ABIS:-arm64-v8a} version_code=
case $build_mode in
  e2e) env_flag= package=com.monicat.android.e2e task=assembleRelease built=android/app/build/outputs/apk/release/app-release.apk ;;
  dev) env_flag=--real-ai package=com.monicat.android.e2e task=assembleDebug built=android/app/build/outputs/apk/debug/app-debug.apk ;;
  preview) env_flag=--preview package=com.monicat.android task=assembleRelease built=android/app/build/outputs/apk/release/app-release.apk ;;
  release-aab)
    env_flag=--preview package=com.monicat.android task=bundleRelease built=android/app/build/outputs/bundle/release/app-release.aab
    abis=arm64-v8a,armeabi-v7a,x86_64
    # Play refuses a versionCode at or below one it has seen. Minutes since 2026 only grow, need no
    # state, and stay under Play's 2100000000 ceiling for thousands of years.
    version_code=${MONI_VERSION_CODE:-$((($(date -u +%s) - $(date -u -d 2026-01-01 +%s)) / 60))}
    ;;
esac
artifact=app-release.${built##*.}
signing=${MONI_SIGNING:-$HOME/.config/moni/signing/signing.properties}
if [[ $env_flag == --preview && ! -f $signing ]]; then
  echo "build-apk.sh --$build_mode needs the EAS signing key at $signing, see apps/mobile/README.md" >&2
  exit 5
fi
# shellcheck disable=SC2086
source "$here/app-env.sh" "$mobile" "$main_checkout" $env_flag
# app.config.ts sends this as expo-channel-name, so each build asks EAS Update for its own channel's
# updates; the e2e variant always uses the e2e channel.
case $build_mode in
  preview) export MONI_UPDATE_CHANNEL=preview ;;
  release-aab) export MONI_UPDATE_CHANNEL=production ;;
  *) unset MONI_UPDATE_CHANNEL ;;
esac
e2e_now=${EXPO_PUBLIC_E2E_NOW:-}
# Maestro outlasts a 4 s toast: it waits up to 9 s for the screen to settle around each tap while one
# shows, so an e2e build keeps them 30 s. Set it empty for a build a person tries.
[[ $env_flag == --preview ]] || export EXPO_PUBLIC_E2E_TOAST_MS=${EXPO_PUBLIC_E2E_TOAST_MS-30000}
env_hash=$(printf '%s\n' "APP_VARIANT=${APP_VARIANT:-}" "MONI_UPDATE_CHANNEL=${MONI_UPDATE_CHANNEL:-}" "EXPO_PUBLIC_AI_API_URL=$EXPO_PUBLIC_AI_API_URL" "EXPO_PUBLIC_E2E_NOW=$e2e_now" "EXPO_PUBLIC_E2E_TOAST_MS=${EXPO_PUBLIC_E2E_TOAST_MS:-}" "${env_assignments[@]}" | sort | sha256sum | cut -c1-16)

inputs=(apps/mobile packages package.json pnpm-lock.yaml pnpm-workspace.yaml)
sha=$(git -C "$root" rev-parse HEAD)
key=$sha
if [[ -n $(git -C "$root" status --porcelain --untracked-files=all -- "${inputs[@]}") ]]; then
  diff_hash=$(
    cd "$root"
    git diff --binary HEAD -- "${inputs[@]}"
    git ls-files -z --others --exclude-standard -- "${inputs[@]}" | sort -z | xargs -0 -r sha256sum
  )
  key=$sha-dirty-$(sha256sum <<<"$diff_hash" | cut -c1-12)
fi

[[ -z $e2e_now ]] || key=$key-clock
[[ $build_mode == e2e ]] || key=$key-$build_mode
[[ $abis == arm64-v8a || $build_mode == release-aab ]] || key=$key-${abis//,/-}
cache=${MONI_APK_CACHE:-$HOME/.cache/moni-apk}
out=$cache/$key
if [[ -f $out/$artifact ]] && grep -q "\"envHash\": \"$env_hash\"" "$out/build.json" 2>/dev/null; then
  echo "cached $key $out/$artifact"
  sed -n 's/^  "versionCode": \([0-9]*\),$/versionCode \1/p' "$out/build.json"
  exit 0
fi

start=$SECONDS
cd "$mobile"
native_fingerprint() {
  node -e '
    const expo = require.resolve("expo/package.json", { paths: [process.argv[1]] });
    const { createFingerprintAsync } = require(require.resolve("@expo/fingerprint", { paths: [expo] }));
    createFingerprintAsync(process.argv[1], { platforms: ["android"] }).then((f) => console.log(f.hash));
  ' "$mobile"
}
prebuild=false
# The fingerprint changes when android/ first appears, so it is saved after prebuild.
if $clean_prebuild || [[ $(cat android/.moni-fingerprint 2>/dev/null) != "$(native_fingerprint)" ]]; then
  prebuild=true
  npx expo prebuild --platform android --clean --no-install
  native_fingerprint >android/.moni-fingerprint
fi
# EXPO_PUBLIC_* values are inlined into the JS bundle, but Gradle doesn't see env as an input, so an
# env-only change (toast length, privacy URL) reused the old bundle. Drop the bundle so it is made again.
rm -rf android/app/build/generated/assets/react android/app/build/generated/res/react android/app/build/intermediates/assets
gradle_args=("$task" "-PreactNativeArchitectures=$abis" --build-cache)
# plugins/with-version-code-property.js reads it into defaultConfig.
[[ -z $version_code ]] || gradle_args+=("-PmoniVersionCode=$version_code")
(cd android && ./gradlew "${gradle_args[@]}")
if [[ $env_flag == --preview ]]; then
  # shellcheck disable=SC1090
  source "$signing"
  if [[ $build_mode == release-aab ]]; then
    # Gradle signs the bundle with the debug key, and Play rejects a bundle with two signers.
    zip -q -d "$built" 'META-INF/*' || (($? == 12))
    MONI_STORE_PASSWORD=$MONI_STORE_PASSWORD MONI_KEY_PASSWORD=$MONI_KEY_PASSWORD "${MONI_JARSIGNER:-jarsigner}" \
      -keystore "$MONI_STORE_FILE" -storepass:env MONI_STORE_PASSWORD -keypass:env MONI_KEY_PASSWORD \
      "$built" "$MONI_KEY_ALIAS"
  else
    apksigner=${MONI_APKSIGNER:-$(compgen -G "$ANDROID_HOME/build-tools/*/apksigner" | sort -V | tail -n 1)}
    MONI_STORE_PASSWORD=$MONI_STORE_PASSWORD MONI_KEY_PASSWORD=$MONI_KEY_PASSWORD "$apksigner" sign \
      --ks "$MONI_STORE_FILE" --ks-key-alias "$MONI_KEY_ALIAS" \
      --ks-pass env:MONI_STORE_PASSWORD --key-pass env:MONI_KEY_PASSWORD "$built"
  fi
fi
seconds=$((SECONDS - start))

mkdir -p "$cache"
staging=$(mktemp -d "$cache/.staging.XXXXXX")
cp "$built" "$staging/$artifact"
bytes=$(stat -c %s "$staging/$artifact")
cat >"$staging/build.json" <<JSON
{
  "key": "$key",
  "sha": "$sha",
  "package": "$package",
  "versionCode": ${version_code:-null},
  "bytes": $bytes,
  "buildSeconds": $seconds,
  "prebuild": $prebuild,
  "envHash": "$env_hash",
  "e2eNow": "$e2e_now",
  "builtAt": "$(date -Iseconds)"
}
JSON
rm -rf "$out"
mv "$staging" "$out"
echo "built $key $out/$artifact in $seconds s"
[[ -z $version_code ]] || echo "versionCode $version_code"
