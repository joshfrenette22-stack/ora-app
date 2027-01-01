#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
xcrun swiftc -D WIDGET_STORE_TEST ../App/Shared/*.swift \
    ../App/PrayerWidget/PrayerSchedule.swift ../App/PrayerWidget/Timeline.swift \
    ScheduleTests.swift WidgetDataTests.swift -o "$out/test"
"$out/test" "$@"
