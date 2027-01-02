#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PW_APPLE_TEAM:?Set the confirmed Apple team ID and configure signing in Xcode first}"
# Xcode's automatic team setup remains available for local development.
# Supply both profile names for an offline, manually signed store archive.
signing=()
if [[ -n "${PW_APP_PROFILE:-}" || -n "${PW_WIDGET_PROFILE:-}" ]]; then
  : "${PW_APP_PROFILE:?Set the host App Store profile name}"
  : "${PW_WIDGET_PROFILE:?Set the widget App Store profile name}"
  [[ -s ios/App/App/GoogleService-Info.plist ]] || { echo "Missing iPhone announcement configuration."; exit 1; }
  signing=(CODE_SIGN_STYLE=Manual "CODE_SIGN_IDENTITY=Apple Distribution"
    "PW_PROFILE_App=$PW_APP_PROFILE" "PW_PROFILE_PrayerWidget=$PW_WIDGET_PROFILE"
    'PROVISIONING_PROFILE_SPECIFIER=$(PW_PROFILE_$(TARGET_NAME))')
fi
xcodebuild -version
npm run build
npm run check
mkdir -p artifacts
archive="$PWD/artifacts/Prayer-Warrior-$(date +%Y%m%d-%H%M%S).xcarchive"
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$archive" DEVELOPMENT_TEAM="$PW_APPLE_TEAM" PW_CARPLAY="${PW_CARPLAY:-}" ${signing[@]+"${signing[@]}"} archive
if [[ -n "${PW_APP_PROFILE:-}" ]]; then
  python3 scripts/verify-iphone-archive.py "$archive"
fi
echo "Validate in Xcode Organizer: $archive"
