#!/bin/bash
# Administrator half of worker.mjs. Only the named operator uses gh. Never run Node as root.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
umask 022
BOX=/Library/OpenCitiesSpeed; T=ocspeed; LABEL=dev.opencities.speed
PLIST=/Library/LaunchDaemons/$LABEL.plist; RULE=/etc/sudoers.d/opencities-speed
AGENT=${2:-${SUDO_USER:-}}
stage=""; lock=""; temporary=false; smoke_path=""
fail() { echo "$*" >&2; exit 1; }
present() { [[ -e $1 || -L $1 ]]; }
owned() { [[ ! -L $1 && $(stat -f %u "$1") == 0 ]] && (( (8#$(stat -f %Lp "$1") & 022) == 0 )); }
operator() { /usr/bin/sudo -H -u "$AGENT" -- "$@"; }
release_lock() {
  if [[ -n $lock ]]; then operator rm -f "$lock/install"; operator rmdir "$lock"; fi
}
cleanup() {
  if $temporary; then rm -f "$RULE"; fi
  if [[ -n $smoke_path ]]; then rm -f "$smoke_path"; fi
  release_lock
  rm -f /var/run/opencities-speed-install.pid
}

account() {
  local num hidden auth password shell home groups
  num=$(id -u "$T")
  [[ $num -ge 420 && $num -le 480 && $(id -g "$T") == "$num" && $(id -gn "$T") == "$T" ]] || fail "Unexpected test account."
  hidden=$(dscl . -read "/Users/$T" IsHidden)
  auth=$(dscl . -read "/Users/$T" AuthenticationAuthority 2>&1)
  password=$(dscl . -read "/Users/$T" Password)
  shell=$(dscl . -read "/Users/$T" UserShell)
  home=$(dscl . -read "/Users/$T" NFSHomeDirectory)
  no_login "$hidden" "$auth" "$password" "$shell" "$home" || fail "Unexpected test login settings."
  groups=$(dscl . -search /Groups GroupMembership "$T")
  [[ -z $groups ]] || fail "Unexpected group membership."
}

drain() {
  touch "$BOX/offline"
  if present "$PLIST"; then launchctl disable "system/$LABEL"; fi
  if launchctl print "system/$LABEL" >/dev/null 2>&1; then
    echo "Waiting for the current turn to finish."
    while launchctl print "system/$LABEL" | grep -E '^[[:space:]]*pid = ' >/dev/null; do sleep 3; done
    launchctl bootout "system/$LABEL"
    while launchctl print "system/$LABEL" >/dev/null 2>&1; do sleep 1; done
  fi
  # macOS keeps distnoted and cfprefsd around even when the worker is idle.
  if id "$T" >/dev/null 2>&1 && ps -U "$T" -o comm= | test_running; then fail "Test processes still running."; fi
}

enable() {
  rm -f "$BOX/offline" "$BOX/left"
  if [[ -f $PLIST ]]; then
    launchctl enable "system/$LABEL"
    launchctl bootstrap system "$PLIST"
    echo "Polling every ten minutes."
  else echo "Standby. No timer installed."; fi
}

rule() {
  echo "$AGENT ALL=($T) NOPASSWD: $BOX/start $1" > "$BOX/rule"
  visudo -cqf "$BOX/rule"
  install -m 0440 -o root -g wheel "$BOX/rule" "$RULE"
  rm "$BOX/rule"
}
commands="run, $BOX/start round, $BOX/start check, $BOX/start stop"

inspect() {
  existing=false; standing=false; partial=false
  users=$(dscl . -list /Users UniqueID); groups=$(dscl . -list /Groups PrimaryGroupID)
  if ! present "$BOX"; then
    [[ $action == install ]] || fail "Not installed."
    if id "$T" >/dev/null 2>&1 || grep -Eq "^${T}([[:space:]]|$)" <<<"$groups" || present "$RULE" || present "$PLIST" ||
       launchctl print "system/$LABEL" >/dev/null 2>&1; then fail "Account, rule or timer already exists."; fi
    return
  fi
  existing=true
  owned "$BOX" || fail "Unexpected installation directory."
  if present "$RULE"; then
    owned "$RULE" || fail "Unexpected sudoers permissions."
    if ! grep -Fxq "$AGENT ALL=($T) NOPASSWD: $BOX/start $commands" "$RULE" &&
       ! grep -Fxq "$AGENT ALL=($T) NOPASSWD: $BOX/start check" "$RULE"; then fail "Unrelated sudo rule."; fi
  fi
  if present "$PLIST"; then
    if ! owned "$PLIST" || ! grep -Fq "<string>$BOX/fetch/mini/fetch.mjs</string>" "$PLIST"; then fail "Unrelated timer."; fi
  fi
  if present "$BOX/installing"; then
    owned "$BOX/installing" || fail "Unexpected installation marker."
    read -r owner number < "$BOX/installing"
    [[ $owner == "$AGENT" && $number =~ ^4[2-8][0-9]$ ]] || fail "Wrong operator or installation marker."
    partial=true
    [[ $action == remove || $action == rollback ]] || fail "Interrupted install. Roll back or explicitly uninstall first."
    return
  fi
  owned "$BOX/start" || fail "Unexpected launcher."
  owned "$RULE" || fail "Missing sudo rule."
  [[ -d $BOX/state && ! -L $BOX/state && $(stat -f %u "$BOX/state") == "$uid" &&
     -d $BOX/in && ! -L $BOX/in && $(stat -f %u "$BOX/in") == "$uid" ]] || fail "Wrong operator or staging paths."
  account
  if present "$BOX/worker.json"; then
    owned "$BOX/worker.json" || fail "Unexpected configuration."
    if [[ -f $BOX/incumbent ]]; then standing=true; fi
  else
    [[ -f $PLIST && -f $BOX/fetch/mini/fetch.mjs && -f $BOX/log.txt ]] || fail "Not the legacy installation."
    standing=true
  fi
}

remove() {
  if $partial; then
    # The marker predates both dscl creates. Don't take over a different numbered record.
    users=$(dscl . -list /Users)
    groups=$(dscl . -list /Groups)
    if grep -Eq "^${T}([[:space:]]|$)" <<<"$users"; then
      partial_id "$(dscl . -read "/Users/$T" UniqueID)" UniqueID "$number" || fail "Unexpected user."
    fi
    if grep -Eq "^${T}([[:space:]]|$)" <<<"$groups"; then
      partial_id "$(dscl . -read "/Groups/$T" PrimaryGroupID)" PrimaryGroupID "$number" || fail "Unexpected group."
    fi
  else
    [[ -f $BOX/left ]] || fail "Leave first."
    echo "$AGENT $(id -u "$T")" > "$BOX/installing"
  fi
  drain
  rm -f "$RULE" "$PLIST"
  if grep -Eq "^${T}([[:space:]]|$)" <<<"$users"; then dscl . -delete "/Users/$T"; fi
  if grep -Eq "^${T}([[:space:]]|$)" <<<"$groups"; then dscl . -delete "/Groups/$T"; fi
  rm -rf /Library/OpenCitiesSpeed
}

provision() {
  if $existing; then return; fi
  free=""
  for n in $(seq 480 -1 420); do
    if ! awk '{print $2}' <<<"$users
$groups" | grep -qx "$n"; then free=$n; break; fi
  done
  [[ -n $free ]] || fail "No free account number."
  echo "$AGENT $free" > "$stage/new/installing"
  mv "$stage/new" "$BOX"
  dscl . -create "/Groups/$T"
  dscl . -create "/Groups/$T" PrimaryGroupID "$free"
  dscl . -create "/Users/$T"
  dscl . -create "/Users/$T" UniqueID "$free"
  dscl . -create "/Users/$T" PrimaryGroupID "$free"
  dscl . -create "/Users/$T" UserShell /usr/bin/false
  dscl . -create "/Users/$T" RealName "OpenCities speed tests"
  dscl . -create "/Users/$T" NFSHomeDirectory "$BOX/home"
  dscl . -create "/Users/$T" Password "*"
  dscl . -create "/Users/$T" IsHidden 1
  account
  install -d -m 0755 -o "$AGENT" -g wheel "$BOX/in"
  install -d -m 0700 -o "$AGENT" -g wheel "$BOX/state"
  install -d -m 0700 -o "$T" -g "$T" "$BOX/home" "$BOX/home/tmp"
}

stage_files() {
  [[ $gh =~ ^/[a-zA-Z0-9_./+@-]+/gh$ && -x $gh && $revision =~ ^[0-9a-f]{40}$ && $digest =~ ^[0-9a-f]{64}$ ]] || fail "Invalid install inputs."
  local api=(/bin/launchctl asuser "$uid" /usr/bin/sudo -H -u "$AGENT" -- "$gh" api --hostname github.com)
  [[ $("${api[@]}" repos/william-wei-zhu/opencities --jq .permissions.push) == true &&
     $("${api[@]}" repos/william-wei-zhu/opencities/git/ref/heads/main --jq .object.sha) == "$revision" ]] || fail "Need current main and operator write access."
  owned "$stage" || fail "Expected a verified root-owned bundle."
  cd "$stage"
  mkdir -p new/admin
  install -m 0644 mini/{setup.sh,remove.sh,release.sh,worker.mjs,github.mjs,bundle.mjs,power.mjs} new/admin/
  # https://nodejs.org/dist/v22.22.0/SHASUMS256.txt
  install -m 0600 "$dir/node.tar.gz" node.tar.gz
  echo '5ed4db0fcf1eaf84d91ad12462631d73bf4576c1377e192d222e48026a902640  node.tar.gz' | shasum -a 256 -c -
  tar -xOzf node.tar.gz node-v22.22.0-darwin-arm64/bin/node > node
  chmod 0755 node
  for file in browsers node_modules avatars; do
    [[ -d $dir/$file && ! -L $dir/$file ]] || fail "Missing $file."
    cp -R -P "$dir/$file" "$stage/"
    chown -R -P root:wheel "$stage/$file"
    chmod -R -P go-w,a+rX "$stage/$file"
  done
  chmod 0755 "$stage/new" "$stage/new/admin"
  cd /
}

smoke_node() {
  # Expose only the verified binary. The staging directory stays private to root.
  smoke_path="$BOX/node-check"
  rm -f "$smoke_path"
  ln "$stage/node" "$smoke_path"
  smoke /usr/bin/sudo -u "$T" -- /usr/bin/env -i PATH=/usr/bin:/bin HOME="$BOX/home" "$smoke_path" || fail "Pinned Node cannot run as $T."
  rm "$smoke_path"
  smoke_path=""
}

take_lock() {
  if ! $standing; then return; fi
  local path="$home/opencities/tools/lock" pid command boot changed marker
  operator test -w "$home/opencities/tools" || fail "Missing shared lock directory."
  echo "Waiting for the shared test lock."
  until operator mkdir "$path" 2>/dev/null; do
    operator test -d "$path" || fail "Cannot create the shared lock."
    # shlock serializes installers, so only an interrupted one can have left this marker.
    if operator test -f "$path/fetch-pid" && operator test -s "$path/fetch-pid"; then
      pid=$(operator cat "$path/fetch-pid") || continue
      [[ $pid =~ ^[1-9][0-9]*$ ]] || fail "Invalid poller lock."
      # A PID may belong to something else after a restart. A failed process listing isn't proof of exit.
      command=$(ps -axww -o pid=,command= | awk -v pid="$pid" '$1 == pid {print $0}')
      if [[ ! $command =~ [/[:space:]]node[[:space:]](.*[/[:space:]])?fetch\.mjs([[:space:]]|$) ]]; then
        # A later poller may already have replaced the dead one's marker.
        [[ $(operator cat "$path/fetch-pid") == "$pid" ]] || continue
        operator rm "$path/fetch-pid" || continue
        operator rmdir "$path" || fail "Unexpected shared lock contents."
        continue
      fi
    elif operator test -f "$path/install" && ! operator test -e "$path/fetch-pid"; then
      break
    else
      # Manual jobs also use empty directories. Age alone never proves a job has stopped.
      marker=$path
      if operator test -f "$path/fetch-pid"; then marker="$path/fetch-pid"; fi
      changed=$(operator stat -f %m "$marker") || continue
      boot=$(sysctl -n kern.boottime | awk '{print $4}')
      boot=${boot%,}
      [[ $boot =~ ^[0-9]+$ && $changed =~ ^[0-9]+$ ]] || fail "Cannot date shared lock."
      if (( changed < boot )); then
        if [[ $marker != "$path" ]]; then
          if operator test -s "$marker"; then continue; fi
          operator rm "$marker" || continue
        fi
        operator rmdir "$path" || fail "Unexpected shared lock contents."
        continue
      fi
      if (( $(date +%s) - changed >= 600 )); then
        fail "Check for a manual test. Retry after it finishes; if abandoned, restart the Mac and retry."
      fi
    fi
    sleep 5
  done
  lock=$path
  operator touch "$lock/install"
}

replace() {
  if $existing; then
    backup
    install -d -m 0755 "$BOX/admin"
    install -m 0644 "$stage/new/admin/"* "$BOX/admin/"
    echo "$AGENT $(id -u "$T")" > "$BOX/installing"
    rm -f "$RULE"
    clear_release
  fi
  printf %s "$home" > "$BOX/operator-home"
  install -m 0755 "$stage/mini/start.sh" "$BOX/start"
  install -m 0644 "$stage/mini/check.mjs" "$stage/mini/quiet.sh" "$BOX/"
  mkdir -p "$BOX/fetch/mini"
  install -m 0644 "$stage/mini/"{fetch,line,run,power,github}.mjs "$BOX/fetch/mini/"
  install -m 0644 "$stage/"{speed-result,speed-mark,clearing,frame-stats,frames,frame-sandbox,new-shaders}.mjs "$BOX/fetch/"
  mv "$stage/"{node,worker.json,browsers,node_modules,avatars} "$BOX/"
  if $standing; then touch "$BOX/incumbent"; fi
}

timer() {
  /bin/bash "$stage/mini/timer.sh" "$AGENT" "$uid" "$gh" "$2" > "$1"
  plutil -lint "$1"
}
probe() {
  # A failed probe must not grant permission to run bundles.
  temporary=true
  rule check
  timer "$BOX/check.plist" check
  launchctl enable "system/$LABEL"
  launchctl bootstrap system "$BOX/check.plist"
  for _ in $(seq 90); do
    sleep 2
    result=$(launchctl print "system/$LABEL" | awk '/last exit code = [0-9]+$/{print $NF}')
    [[ -z $result ]] || break
  done
  launchctl bootout "system/$LABEL"
  while launchctl print "system/$LABEL" >/dev/null 2>&1; do sleep 1; done
  rm "$BOX/check.plist" "$RULE"
  temporary=false
  [[ $result == 0 ]] || fail "Check failed. See $BOX/log.txt. Roll back or explicitly uninstall."
}

finish() {
  touch "$BOX/checked"
  if $standing; then timer "$BOX/timer" poll; mv "$BOX/timer" "$PLIST"; fi
  rule "$commands"
  rm "$BOX/installing"
  enable
}

steps() {
  local sequence=(stage_files inspect_install provision smoke_node)
  # A still-loaded timer could replace a stale PID while we reclaim its lock.
  if $existing; then sequence+=(drain take_lock); fi
  sequence+=(replace probe finish)
  for step in "${sequence[@]}"; do
    if [[ $action == dry-run ]]; then echo "$step"; else "$step"; fi
  done
}

inspect_install() {
  # shellcheck source=site/scripts/mini/release.sh
  source "$stage/mini/release.sh"
  inspect
  if $standing; then [[ $role == standing ]] || fail "Keep the incumbent role."
  else [[ $role == volunteer ]] || fail "New workers can only stand by."; fi
}

rollback() {
  [[ -f $BOX/previous/complete ]] || fail "No previous installation."
  account
  if [[ -f $BOX/previous/timer ]]; then standing=true; fi
  drain
  take_lock
  echo "$AGENT $(id -u "$T")" > "$BOX/installing.new"
  mv "$BOX/installing.new" "$BOX/installing"
  rm -f "$RULE"
  restore
  rule "$commands"
  rm -f "$BOX/installing"
  if [[ -f $BOX/left ]]; then
    if present "$PLIST"; then launchctl disable "system/$LABEL"; fi
    echo "Restored. Still offline."
  else enable; fi
}

main() {
  action=${1:-}
  if [[ $action == dry-run ]]; then
    existing=false
    if [[ ${2:-} == upgrade ]]; then existing=true; fi
    steps; return
  fi
  [[ $(uname) == Darwin && $(id -u) == 0 && $AGENT =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ && $AGENT != "$T" ]] || fail "Use sudo and name the operator."
  uid=$(id -u "$AGENT")
  [[ $uid -ge 501 ]] || fail "Use a developer account."
  home=$(dscl . -read "/Users/$AGENT" NFSHomeDirectory)
  home=${home#NFSHomeDirectory: }
  [[ $home == /* ]] || fail "Missing operator home."
  /usr/bin/shlock -p "$$" -f /var/run/opencities-speed-install.pid || fail "Another worker operation is in progress."
  trap cleanup EXIT
  if [[ $action == install ]]; then
    dir=$3; gh=$4; role=$5; revision=$6; digest=$7; stage=$8
    cd /
    existing=false
    if present "$BOX"; then existing=true; fi
    steps; return
  fi
  # shellcheck source=site/scripts/mini/release.sh
  source "$(dirname "$0")/release.sh"
  inspect
  case "$action" in
    leave) touch "$BOX/left"; drain; echo "Offline. Programs and state kept." ;;
    remove) remove ;;
    rollback) rollback ;;
    *) fail "Use worker.mjs, or sudo bash setup.sh rollback OPERATOR." ;;
  esac
}
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
