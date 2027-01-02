#!/bin/bash
# Run locally in Terminal. Join brings its own Node, even on a Mac without npm.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
box=/Library/OpenCitiesSpeed
case "${1:-}" in
  uninstall) exec /usr/bin/sudo /bin/bash "$box/admin/remove.sh" "${2:-$(id -un)}" ;;
  leave|rollback) exec /usr/bin/sudo /bin/bash "$box/admin/setup.sh" "$1" "${2:-$(id -un)}" ;;
  status)
    if [[ -f $box/installing ]]; then
      if [[ ${2:-} == --json ]]; then echo '{"installed":false,"reason":"Incomplete install; roll back or uninstall"}'; else echo "Incomplete install; roll back or uninstall"; fi
      exit
    fi
    if [[ -x $box/node ]]; then exec "$box/node" "$box/admin/worker.mjs" "$@"; fi
    if [[ ! -d $box ]]; then
      if [[ ${2:-} == --json ]]; then echo '{"installed":false}'; else echo "Not installed"; fi
      exit
    fi ;;
  preflight)
    if ! command -v node >/dev/null && [[ ! -x $box/node ]]; then
      [[ $(uname -s) == Darwin && $(sysctl -n hw.optional.arm64) == 1 && $(id -u) != 0 ]] || { echo "Use an Apple silicon Mac without sudo." >&2; exit 1; }
      pmset -g batt | grep -q "Now drawing from 'AC Power'" || { echo "Connect AC power." >&2; exit 1; }
      df -k /Library | awk 'END {exit !($4 >= 7812500)}' || { echo "Need 8 GB free." >&2; exit 1; }
      gh=$(which -a gh | grep -Ev '/(Caches?|\.cache|Cellar|tmp|temp|var/folders|\.\.)/' | head -1)
      [[ -n $gh && $("$gh" api --hostname github.com repos/william-wei-zhu/opencities --jq .permissions.push) == true ]] || { echo "Need stable gh and write access." >&2; exit 1; }
      [[ $(git -C "$here" rev-parse HEAD) == "$("$gh" api --hostname github.com repos/william-wei-zhu/opencities/git/ref/heads/main --jq .object.sha)" &&
         -z $(git -C "$here" --no-optional-locks status --porcelain -- .. ../../../package-lock.json) ]] || { echo "Use clean current main." >&2; exit 1; }
      echo "Basic checks passed. Join supplies Node and checks account, paths and assets before sudo."
      exit
    fi ;;
  join)
    dir=$(mktemp -d)
    trap 'rm -rf "${dir:?}"' EXIT
    export OC_NODE_TAR=$dir/node.tar.gz
    /usr/bin/curl -qfsSL --proto '=https' --max-time 120 --max-filesize 67108864 \
      https://nodejs.org/dist/v22.22.0/node-v22.22.0-darwin-arm64.tar.gz -o "$OC_NODE_TAR"
    (cd "$dir" && echo '5ed4db0fcf1eaf84d91ad12462631d73bf4576c1377e192d222e48026a902640  node.tar.gz' | /usr/bin/shasum -a 256 -c -)
    /usr/bin/tar -xOzf "$OC_NODE_TAR" node-v22.22.0-darwin-arm64/bin/node > "$dir/node"
    chmod 0700 "$dir/node"
    "$dir/node" "$here/worker.mjs" "$@"
    exit ;;
  *) echo "Use preflight | join ALIAS [OPERATOR] | status [--json] | leave [OPERATOR] | rollback [OPERATOR] | uninstall [OPERATOR]" >&2; exit 2 ;;
esac
if [[ -x $box/node ]]; then exec "$box/node" "$here/worker.mjs" "$@"; fi
command -v node >/dev/null || { echo "Standalone preflight needs Node 22+. Join supplies its own Node." >&2; exit 1; }
exec node "$here/worker.mjs" "$@"
