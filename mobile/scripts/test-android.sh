#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ -z "${JAVA_HOME:-}" && -x /usr/libexec/java_home ]]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
fi
tools="$ANDROID_HOME/build-tools/37.0.0"
test -x "$tools/apksigner" || { echo "Install Android SDK build tools 37.0.0 first"; exit 1; }
mkdir -p artifacts/cloud
(cd android && ./gradlew --no-daemon --max-workers=3 :app:testDebugUnitTest :app:assembleDebug :app:assembleRelease)
apk=android/app/build/outputs/apk/debug/app-debug.apk
"$tools/apksigner" verify --verbose "$apk"
unzip -p "$apk" assets/public/index.html | grep 'Prayer Warrior' >/dev/null || { echo 'Missing app entry page'; exit 1; }
cp "$apk" artifacts/cloud/Prayer-Warrior-Galaxy-debug.apk
cp android/app/build/outputs/apk/release/app-release-unsigned.apk artifacts/cloud/Prayer-Warrior-Galaxy-unsigned.apk
echo "Signed debug APK for testing and unsigned release APK produced."
