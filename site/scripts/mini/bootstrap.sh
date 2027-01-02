#!/bin/bash
# The small trusted installer, supplied from the reviewed local git object.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
umask 022
[[ $(id -u) == 0 && $6 =~ ^[0-9a-f]{40}$ && $7 =~ ^[0-9a-f]{64}$ && $8 =~ ^[0-9a-f]{64}$ ]] || exit 1
stage=$(mktemp -d /Library/OpenCitiesSpeed.stage.XXXXXXXX)
trap 'rm -rf "${stage:?}"' EXIT
cd "$stage"
install -m 0600 "$3/worker.tar" worker.tar
echo "$7  worker.tar" | shasum -a 256 -c -
tar --no-same-owner --no-same-permissions -xf worker.tar
# The bundle is flat except for mini/. Reject links and unexpected subdirectories.
shopt -s dotglob nullglob
for file in . ./* ./mini/*; do
  metadata=$(stat -f '%u %Mp%03Lp %l' "$file")
  read -r owner mode links <<< "$metadata"
  if [[ -L $file || $owner != 0 ]] || (( 8#$mode & 06022 )); then
    echo "Unsafe staged ownership or permissions: $file" >&2
    exit 1
  fi
  if [[ $file == . || $file == ./mini ]]; then
    [[ -d $file ]] || exit 1
  else
    [[ -f $file && $links == 1 ]] || exit 1
  fi
done
[[ $(cat revision) == "$6" ]] || exit 1
shasum -a 256 -c manifest
install -m 0644 "$3/worker.json" worker.json
echo "$8  worker.json" | shasum -a 256 -c -
/bin/bash "$stage/mini/setup.sh" "${@:1:7}" "$stage"
