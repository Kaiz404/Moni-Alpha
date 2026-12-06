/**
 * Lets a Gradle property set the versionCode: `./gradlew bundleRelease -PmoniVersionCode=<n>`, as
 * build-apk.sh --release-aab does for each Play upload. Without the property it stays app.json's.
 * A property, not app.json, so a new code changes neither the native fingerprint nor prebuild.
 * AGP's android.injected.version.code reaches APK outputs but not the bundle's manifest.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const VERSION_CODE = /^(\s*)versionCode (\d+)$/m;

module.exports = function withVersionCodeProperty(config) {
  return withAppBuildGradle(config, (mod) => {
    if (!VERSION_CODE.test(mod.modResults.contents)) {
      throw new Error('with-version-code-property: no `versionCode <n>` line in android/app/build.gradle');
    }
    mod.modResults.contents = mod.modResults.contents.replace(
      VERSION_CODE,
      "$1versionCode Integer.parseInt(findProperty('moniVersionCode') ?: '$2')",
    );
    return mod;
  });
};
