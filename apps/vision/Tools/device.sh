#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../OpenCities"

if [[ $# -lt 1 ]]; then
    echo "Usage: DEVELOPMENT_TEAM=… $0 DEVICE_ID [--overlay]" >&2
    xcrun devicectl list devices
    exit 2
fi
device=$1
shift
signing=()
if [[ -n ${DEVELOPMENT_TEAM:-} ]]; then
    signing+=("DEVELOPMENT_TEAM=$DEVELOPMENT_TEAM")
elif [[ -f ../Local.xcconfig ]]; then
    signing+=(-xcconfig ../Local.xcconfig)
else
    echo "Set DEVELOPMENT_TEAM or put DEVELOPMENT_TEAM = … in apps/vision/Local.xcconfig." >&2
    exit 2
fi

xcodebuild -project OpenCities.xcodeproj -scheme OpenCities -configuration Release \
    -destination "platform=visionOS,id=$device" -derivedDataPath ../.derived \
    -allowProvisioningUpdates "${signing[@]}" build
app=../.derived/Build/Products/Release-xros/OpenCities.app
bundle=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
xcrun devicectl device install app --device "$device" "$app"
xcrun devicectl device process launch --device "$device" --terminate-existing "$bundle" -- "$@"
