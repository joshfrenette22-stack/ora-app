#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the installed Android SDK}"
: "${PW_KEYSTORE:?Set PW_KEYSTORE to the approved external release keystore path}"
: "${PW_ALIAS:?Set PW_ALIAS to the release key alias}"
: "${PW_STORE_PASS:?Provide PW_STORE_PASS in the environment}"
: "${PW_KEY_PASS:?Provide PW_KEY_PASS in the environment}"
tools="$ANDROID_HOME/build-tools/${PW_BUILD_TOOLS:-37.0.0}"
input=android/app/build/outputs/apk/release/app-release-unsigned.apk
output=artifacts/Prayer-Warrior-Galaxy.apk
test -x "$tools/apksigner" && test -x "$tools/zipalign" || { echo "Missing Android build tools at $tools"; exit 1; }
test -f "$PW_KEYSTORE" || { echo "No release keystore found"; exit 1; }
test ! -e "$output" || { echo "Archive the prior signed APK before signing another."; exit 1; }
mkdir -p artifacts
(
  unset PW_KEY_PASS PW_STORE_PASS PW_ALIAS PW_KEYSTORE
  npm run build
  npm run check
  npm run galaxy
)
"$tools/zipalign" -c -P 16 4 "$input"
"$tools/apksigner" sign --ks "$PW_KEYSTORE" --ks-key-alias "$PW_ALIAS" --ks-pass env:PW_STORE_PASS --key-pass env:PW_KEY_PASS --out "$output" "$input"
"$tools/apksigner" verify --verbose --print-certs "$output"
