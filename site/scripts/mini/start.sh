#!/bin/sh
set -eu
box=/Library/OpenCitiesSpeed
clean() {
  cd "$box/home"
  exec /usr/bin/env -i PATH=/usr/bin:/bin HOME="$box/home" TMPDIR="$box/home/tmp" PLAYWRIGHT_BROWSERS_PATH="$box/browsers" "$box/node" "$@"
}
case "$1" in
  run) clean "$box/fetch/mini/run.mjs" ;;
  round) clean "$box/fetch/mini/run.mjs" round ;;
  check) clean "$box/check.mjs" ;;
  stop) exec /usr/bin/pkill -KILL -U ocspeed ;;
  *) exit 2 ;;
esac
