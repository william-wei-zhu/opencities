#!/bin/bash
# Render only. setup.sh decides whether a recurring timer is allowed.
set -eu
agent=$1; uid=$2; gh=$3
[[ $agent =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ && $uid =~ ^[0-9]+$ && $gh =~ ^/[a-zA-Z0-9_./+@-]+$ ]] || exit 2
case "$4" in
  check) arg='<string>--check</string>'; schedule='<key>RunAtLoad</key><true/>' ;;
  poll) arg=''; schedule='<key>StartInterval</key><integer>600</integer>' ;;
  *) exit 2 ;;
esac
cat <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>Label</key><string>dev.opencities.speed</string>
  <key>ProgramArguments</key><array>
    <string>/bin/launchctl</string><string>asuser</string><string>$uid</string>
    <string>/usr/bin/sudo</string><string>-H</string><string>-u</string><string>$agent</string>
    <string>/usr/bin/env</string><string>PATH=/usr/bin:/bin:/usr/sbin:/sbin</string><string>OC_GH=$gh</string>
    <string>/Library/OpenCitiesSpeed/node</string><string>/Library/OpenCitiesSpeed/fetch/mini/fetch.mjs</string>$arg
  </array>
  <key>StandardOutPath</key><string>/Library/OpenCitiesSpeed/log.txt</string>
  <key>StandardErrorPath</key><string>/Library/OpenCitiesSpeed/log.txt</string>
  $schedule
</dict></plist>
EOF
