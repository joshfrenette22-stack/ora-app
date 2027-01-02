#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PW_APPLE_TEAM:?Set the confirmed Apple team ID and configure signing in Xcode first}"
xcodebuild -version
npm run build
npm run check
mkdir -p artifacts
archive="$PWD/artifacts/Prayer-Warrior-$(date +%Y%m%d-%H%M%S).xcarchive"
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$archive" DEVELOPMENT_TEAM="$PW_APPLE_TEAM" PW_CARPLAY="${PW_CARPLAY:-}" archive
echo "Validate in Xcode Organizer: $archive"
