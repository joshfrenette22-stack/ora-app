#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
xcodebuild -version
out="$PWD/artifacts/cloud"
derived="$PWD/artifacts/DerivedData"
mkdir -p "$out"
project=(-project ios/App/App.xcodeproj -scheme App -derivedDataPath "$derived")
xcodebuild "${project[@]}" -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO -quiet build
echo "Unsigned iPhone release build passed."
xcodebuild "${project[@]}" -configuration Debug -destination 'generic/platform=iOS Simulator' -quiet build
app="$derived/Build/Products/Debug-iphonesimulator/App.app"
test -f "$app/public/index.html"
ditto -c -k --keepParent "$app" "$out/Prayer-Warrior-Simulator.zip"
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
phone=$(xcrun simctl list devices available -j | node -e '
const {devices} = JSON.parse(require("fs").readFileSync(0,"utf8"));
const list = Object.entries(devices).filter(([k])=>k.includes(".iOS-")).reverse().flatMap(([,v])=>v).filter(d=>d.name.startsWith("iPhone") && d.isAvailable);
const d = list.find(d=>d.state==="Booted") || list[0];
if(!d) throw Error("Install an iOS simulator runtime in Xcode Settings > Components.");
console.log(d.udid);')
xcrun simctl bootstatus "$phone" -b
xcrun simctl install "$phone" "$app"
pid=$(xcrun simctl launch --terminate-running-process "$phone" "$bundle" | awk '{print $NF}')
sleep 9
kill -0 "$pid"
xcrun simctl io "$phone" screenshot "$out/iPhone-launch.png"
echo "Launched $bundle in Simulator. Inspect iPhone-launch.png for rendering."
