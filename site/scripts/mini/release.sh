#!/bin/bash
# Keep state, staging, scratch and logs in place. Never traverse them as root.
files=(start fetch node node_modules browsers avatars check.mjs quiet.sh worker.json operator-home checked incumbent)

no_login() {
  [[ ( $1 == "dsAttrTypeNative:IsHidden: 1" || $1 == "IsHidden: 1" ) &&
     $2 == "No such key: AuthenticationAuthority" && $3 == "Password: *" &&
     $4 == "UserShell: /usr/bin/false" && $5 == "NFSHomeDirectory: /Library/OpenCitiesSpeed/home" ]]
}

test_running() {
  grep -E '(^|/)(node|chrome-headless-shell|Chromium Helper[^/]*|Chromium)$' >/dev/null
}

smoke() {
  [[ $("$@" --version) == v22.22.0 ]] && [[ $("$@" -e 'console.log(process.arch)') == arm64 ]]
}

partial_id() {
  [[ $1 == "$2: $3" || $1 == "No such key: $2" ]]
}

clear_release() {
  rm -f "${PLIST:?}"
  for file in "${files[@]}"; do rm -rf "${BOX:?}/$file"; done
}

backup() {
  if [[ -f $BOX/previous/complete ]]; then return; fi
  rm -rf "${BOX:?}/pending"
  mkdir "$BOX/pending"
  for file in "${files[@]}"; do
    if [[ -e $BOX/$file ]]; then cp -RpP "$BOX/$file" "$BOX/pending/"; fi
  done
  if [[ -f $PLIST ]]; then cp -p "$PLIST" "$BOX/pending/timer"; fi
  touch "$BOX/pending/complete"
  [[ ! -e $BOX/previous ]] || return 1
  mv "$BOX/pending" "$BOX/previous"
}

restore() {
  [[ -f $BOX/previous/complete ]] || return 1
  clear_release
  for file in "${files[@]}"; do
    if [[ -e $BOX/previous/$file ]]; then cp -RpP "$BOX/previous/$file" "$BOX/"; fi
  done
  if [[ -f $BOX/previous/timer ]]; then cp -p "$BOX/previous/timer" "$PLIST"; fi
}
