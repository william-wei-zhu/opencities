---
name: speed-worker
description: Check, join, inspect or disconnect this Mac as an OpenCities automatic speed worker. Use when a trusted developer asks to volunteer their Mac for speed tests. New Macs stand by until shared claims are ready.
---

# Lend this Mac for speed tests

**Before joining or upgrading**, confirm that #1958 merged and maintainers
recorded a successful offline second-Mac rehearsal. Otherwise stop before
installation. Volunteers do not need to rehearse or change their sign-in.

Use only on the developer's own Apple silicon Mac, plugged in, from a clean,
reviewed checkout of current `main`. Never run these commands from a pull
request. Use the developer's own stable `gh` 2+ sign-in with write
access. No Remote Login, shared key or Actions runner.

1. Run `bash site/scripts/mini/worker.sh preflight`. This only reads. Report
   blockers; don't change account permissions to get past a failed check.
2. Agree on a unique public alias (lowercase letters, digits and hyphens, not
   a host name) and get explicit permission for the administrator step.
   Have the developer run `bash site/scripts/mini/worker.sh join cedar`
   with that alias instead of `cedar` **in their own terminal**, not the
   agent session. If the signed-in operator isn't an administrator, an
   administrator runs `bash site/scripts/mini/worker.sh join cedar OPERATOR`
   in their own reviewed checkout while the operator is logged in. Append
   the same local account name to leave, rollback and uninstall too.
3. Run `bash site/scripts/mini/worker.sh status` (or `status --json`). Expect **standby**, not
   polling. Registration is local only. No shared queue or public feed yet.
4. **Leave before you sleep:** have the developer run
   `bash site/scripts/mini/worker.sh leave` in their terminal.
   Wait for it to finish, then confirm offline with `status`. It drains the
   current turn and keeps the installation. Rejoin with the same alias.

`join` downloads Playwright from the root lockfile, its matching Chromium
headless shell, and `avatars/a.glb` and `avatars/clips/{idle,run,jump}.glb`
from https://opencities.dev for walk tests. Never commit these files. It
installs the verified official arm64 Node build and the harness in `/Library/OpenCitiesSpeed`, a
hidden no-login `ocspeed` account, and a sudo rule for four fixed commands
as that account. A one-shot launchd check verifies GitHub access, closed
homes and sandboxed Metal graphics. On failure inspect `log.txt` there
locally; never post logs or private paths. Never run a bundle as yourself.

Follow [the administrator guide](../../../docs/worker-install.md) for upgrades,
rollback and explicit uninstall. Only the existing timer upgrades with
`join mac-mini`. Volunteers never write daily history. Rejoin from reviewed
main for harness fixes; status reports whether the worker is behind.
