# OpenCities Dev Worker on a Mac

> **Rollout, not merge, waits for rehearsal.** Maintainers must record a
> successful [offline rehearsal](../.agents/skills/rehearse-mac-worker/SKILL.md)
> before installing on a volunteer Mac or upgrading the original Mac.
> Volunteers keep their own sign-in and do not run the rehearsal.
> Until then, on the original Mac do not run
> `join mac-mini`, `leave`, `rollback`, `uninstall` or this change's `setup.sh`
> or `remove.sh`. Keep `~/opencities/tools` and `~/opencities/main`. Never run
> an older checkout's `setup.sh` with a real sign-in on another Mac: it starts polling.
> Merging alone does not upgrade the original installer or timer. Its poller
> still downloads `mini/run.mjs` from main for jobs. Without `worker.json`,
> daily rounds intentionally keep the original `mac-mini` identity.

Use a clean, reviewed checkout of `main`, never a pull request. Run these
commands from its root, in Terminal on a plugged-in Apple silicon Mac with
8 GB free. The operator is the local user signed in to a stable `gh` 2+
with write access to this repository. Keep that session open. Join supplies
Node and asks for administrator permission. No inbound access is needed.

The checksum proves the staged programs match the bundle made in the
administrator's checkout, not that GitHub published it. Join trusts that
checkout and session until attested releases replace local packaging.

```sh
bash site/scripts/mini/worker.sh preflight
bash site/scripts/mini/worker.sh join cedar
bash site/scripts/mini/worker.sh status
```

Choose a unique public alias instead of `cedar`. A new worker checks its
isolated browser and stands by without a timer until shared claims exist.
Preflight only reads; without Node it does basic checks and join does the
rest before sudo. **Leave before you sleep:** `bash site/scripts/mini/worker.sh leave`
waits for the current turn and keeps the files. Join again to resume.

The operator can list additional busy processes in
`/Library/OpenCitiesSpeed/state/quiet-processes`, one exact executable name
per line. These supplement the ordinary job and CPU checks.

`Paused: less than 8 GB free` means `polling: false` and `lowDisk: true`
on the volume holding `/Library/OpenCitiesSpeed`. Let hand-run jobs finish,
move your own unneeded downloads or completed job archives off that volume,
then check `df -h /Library/OpenCitiesSpeed`. Leave the worker's state, lock
and backup alone. The timer checks again next turn. On battery, reconnect
AC power. If the lock says `unknown`, check status as the operator.

## Upgrade or roll back

1. Run `bash site/scripts/mini/worker.sh status --json`. Keep `machine` unchanged.
   `revision` identifies the installed scripts; `changed` compares those files
   and the Playwright pin with `main` (`null` means unknown, not up to date).
   Harness updates need a rejoin. Review the changes before running `update`.
2. If the operator is not the administrator, find the operator with
   `stat -f %Su /Library/OpenCitiesSpeed/state`. The administrator appends
   that account name to **join, leave, rollback and uninstall**. For the
   original timer only, from the administrator's own reviewed checkout:

   ```sh
   git pull --ff-only && bash site/scripts/mini/worker.sh join mac-mini OPERATOR
   ```

   Replace `OPERATOR` with that name. Do not remove the old tools or main
   folders. Upgrade and rollback drain the timer before waiting for the
   shared lock. If that wait fails, the timer stays offline; resolve the
   blocker and retry the same operation. The upgrade waits for
   `~/opencities/tools/lock` in the operator's
   home, keeps `state/` and saves the first programs and timer in `previous/`.
   As the operator, verify status, `ocspeed`, reference `true`, the ten-minute
   timer and the next turn. Only this Mac should poll or write daily history.
3. If the check fails, inspect `/Library/OpenCitiesSpeed/log.txt` locally.
   Run `bash site/scripts/mini/worker.sh rollback OPERATOR` (omit `OPERATOR`
   only when administering your own install) to restore the first saved
   programs and timer without reverting results. An explicit leave stays
   offline. A legacy restore uses the old dependencies and power rules:
   keep it plugged in. Check status again. Never remove a busy lock.
   Join and rollback recognize a dead poller, including a reused process
   number. An empty lock can be a manual test. After ten minutes the installer
   stops and asks you to check. Retry when the test ends. If the lock was
   abandoned, restart the Mac and retry. An empty `fetch-pid` can mean the
   poller is still starting. Like an empty directory, it is safe to reclaim
   only after a reboot. Never delete a malformed marker by hand.
4. Only for an explicit uninstall, leave and then run
   `bash site/scripts/mini/worker.sh uninstall`. This invokes `remove.sh` and
   deletes the test account, rule, timer, local results and backup, not the
   hand-run queue. An interrupted first install can be uninstalled without
   leaving. For an interrupted upgrade prefer rollback to preserve history.

## Rehearse the legacy timer on a disposable second Mac

Never use a real writer's sign-in while the rehearsal timer is on. Use a
separate Mac with no GitHub credentials or tokens and no real `gh` installed.
The old timer looks in `/opt/homebrew/bin` even after rollback. From the
reviewed candidate checkout, put the offline fixture there **before** setting
up the legacy timer. Stop if any destination exists; never replace Homebrew's
`gh`. The fixture simulates write permission and main, serves five local files
for the legacy check, returns no jobs and refuses dispatch.

```sh
(
  set -eu
  bin=/opt/homebrew/bin
  for target in "$bin/gh" "$bin"/worker-*; do
    if test -e "$target" || test -L "$target"; then echo "Already exists: $target"; exit 1; fi
  done
  git rev-parse HEAD > "$bin/worker-revision"
  for file in frames frame-sandbox frame-stats new-shaders mini/run; do
    git show "HEAD:site/scripts/$file.mjs" > "$bin/worker-${file##*/}.mjs"
  done
  install -m 755 site/tests/fixtures/worker/gh "$bin/gh"
)
```

Verify `which -a gh` shows only `/opt/homebrew/bin/gh` and `gh --version`
says `offline rehearsal` for both accounts. Keep the fixture through rollback
and reboot. Use `sudo` to inspect private staging during join. Check the
ten-minute timer reports no jobs. Simulate an interrupted test with a local
test process and its `fetch-pid` lock, restart after `leave` disables the
timer, then rejoin and roll back. Verify the lock clears and the restored
timer still uses the fixture. Discard the test environment before signing in.

## Release direction (not installed yet)

A workflow on `main` that any [maintainer who can merge](reviewing.md#who-can-merge)
can start should publish the bundle, checksum and GitHub build attestation.
Before installing, verify the digest and use `gh attestation verify` with
`--repo william-wei-zhu/opencities`, `--signer-workflow` set to that exact
workflow and `--source-ref refs/heads/main`. Require a CLI supporting those
flags; fail closed if verification is unavailable. The trusted updater, not
the test account, should pick up verified releases between tests without the
original installer present. No personal signing key or maintainer Mac is
part of that trust chain.
