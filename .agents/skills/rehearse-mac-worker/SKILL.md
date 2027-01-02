---
name: rehearse-mac-worker
description: "Guide a maintainer through the offline OpenCities worker rehearsal for PR #1958 on a disposable Apple silicon Mac. Not for joining a real worker or upgrading the live mini."
---

# Rehearse the Mac worker

Guide the person one step at a time. Start with the safety questions, not
commands. Give the next action and expected result, check the evidence, and
keep a short pass/fail/not-tested list. Resume from that list after a reboot.
Never sign in, dispatch, post, push, merge or change the live mini.

## Stop unless the person confirms all of this

- This is a **disposable physical Apple silicon Mac**, not a daily-use Mac,
  the incumbent, a shared installation or just another user on one. A VM can
  give partial evidence only. There is a tested way to erase or restore it.
- No GitHub credentials, tokens, shared keychains, mounted personal homes,
  real `gh` or existing worker. Check presence only; never display secrets.
  The operator and administrator are separate local accounts. The operator
  stays logged in. Use AC power, at least 8 GB free plus download and backup
  space, Git and Homebrew Node 22+ at `/opt/homebrew/bin/node`. Public HTTPS
  downloads are needed; only GitHub worker calls are simulated.
- The person approves creating a hidden account and group, a limited sudo
  rule, programs under `/Library/OpenCitiesSpeed`, a system launchd job and
  fixture files under `/opt/homebrew/bin`. They run privileged commands
  themselves in Terminal. Ask again before interruption, reboot or cleanup.
  Never ask for a password, run unattended privileged steps or cut power.

If any answer is no or unknown, **stop before changing anything**. Report
the missing prerequisite. Do not suggest signing out or moving a real `gh`.

## Pin the test, not the branch tip

The branch supplies this skill only. Use separate clean, administrator-owned
checkouts for the programs. Verify `git rev-parse HEAD` and a clean
`git status --porcelain` in each. Do not switch the skill's checkout.

| Checkout | Exact revision |
| --- | --- |
| Candidate | `731df3144b10862664557dfb491e957b1e29a0de` |
| Legacy fixture | `15f6444c6ebef34ac21fee8c96b3d8554249f674` |

If needed, use anonymous public Git over HTTPS with a sparse checkout of
`site/scripts`, `site/tests/fixtures/worker`, `docs` and root files. Verify
the final PR head passed review and CI. Compare that head with the
candidate even after merge: stop unless the only differences are this skill
and its Claude link. Never substitute latest
`main`. A changed worker needs a fresh review and pin.

1. Before any setup, check both accounts for `gh` and check for existing
   `ocspeed`, `/Library/OpenCitiesSpeed`, `/etc/sudoers.d/opencities-speed`
   and `dev.opencities.speed` in launchd and `/Library/LaunchDaemons`.
   Stop on any collision. From the **candidate** root, follow only the
   [offline fixture section](../../../docs/worker-install.md#rehearse-the-legacy-timer-on-a-disposable-second-mac).
   Use Bash for its snippet. Never overwrite a file. Verify `which -a gh`
   shows only `/opt/homebrew/bin/gh` and `gh --version` says `offline rehearsal`
   for both accounts. Compare that file with `site/tests/fixtures/worker/gh`
   and `worker-revision` beside it with the candidate SHA. Verify the five
   `worker-*.mjs` copies against the candidate too. Repeat after
   restores and reboots. Save this clean fixture baseline.
2. From the candidate root run `bash site/scripts/mini/worker.sh preflight`.
   Expect all probes to pass against the fixture. Its simulated permission
   and main SHA prove nothing about a real GitHub account. Stop on failure.
   In the steps below, `worker` means `bash site/scripts/mini/worker.sh`
   from this root. Expand it and replace `OPERATOR` with the verified local
   short name in every command you give the administrator.

## Fresh worker

1. Have the administrator run `worker join cedar OPERATOR`. Inspect private
   staging with sudo during join. Expect root-owned programs, no writable
   group/other or set-ID bits, no links in the program archive, pinned Node
   22.22.0 arm64, and sandboxed Chromium reporting Apple M graphics.
   Verify `ocspeed` has no login, cannot read the operator's home, keychain
   or state, and cannot write programs. Check permissions without reading
   private contents. Expect `in/` and `state/` owned by the operator,
   `home/` by `ocspeed`, and mode 0700 on `state/` and `home/`.
   The sudo rule permits only `start run`, `round`, `check` and
   `stop` as `ocspeed`, never root.
   Before cleanup, save only `browsers/`, `node_modules/playwright-core/`
   and `avatars/` from this verified install on separate disposable storage
   for the legacy test. Have the operator add a harmless marker in `state/`.
2. As the operator, check `worker status --json` (use the installed
   `node` and `admin/worker.mjs` under `/Library/OpenCitiesSpeed` with
   `status --json` if the administrator's checkout is private). Expect the candidate revision, `cedar`,
   `standby: true`, `polling: false`, `reference: false`. Verify no recurring
   timer after ten minutes and reboot. `worker leave OPERATOR` leaves files
   offline. Rejoin with the same alias, leave again, then roll back with
   `worker rollback OPERATOR`: expect offline and retained synthetic state.
3. Exercise cleanup below. On a separate fresh baseline, interrupt an
   approved first install after its marker appears. Expect incomplete status
   and explicit uninstall, not a working poller. Restore the clean baseline
   before the legacy test; never layer the old installer over a new worker.

## Legacy upgrade and recovery

1. Recheck the fake client. The legacy installer **deletes the worker
   directory**. On the clean disposable baseline only, prepare the operator's
   `~/opencities/tools/{quiet.sh,browsers}` and
   `~/opencities/main/{node_modules/playwright-core,site/public/avatars}`.
   Use the candidate quiet script and copies of the verified browser,
   Playwright and avatar directories from the fresh test, saved separately
   before cleanup, or stop if these are unavailable. Never copy live state.
   From the **legacy** root the administrator runs
   `sudo bash site/scripts/mini/setup.sh OPERATOR` once. Expect a successful
   check and one 600-second timer. An idle old turn may log only a timestamp.
   Seed harmless synthetic `state/done.json` and `state/starts.json` as the
   operator and record their checksums.
2. Return to the **candidate** root. Simulate a manual test by having the
   operator create a new empty `~/opencities/tools/lock` only if absent.
   Start `worker join mac-mini OPERATOR`. Expect the timer to drain and
   unload before the installer waits for the shared lock. End the
   simulation within ten minutes using `rmdir` only on that still-empty
   directory you created. Never run `fetch.mjs` by hand or clear a busy lock.
   Verify unchanged history, `previous/complete`, one 600-second timer,
   `mac-mini`, reference true, and a fresh `lastTurn` with result `No jobs`
   after a turn and again after reboot and operator login. Allow a full
   ten-minute interval each time. The fixture returns empty daily and PR
   queues. Don't run `line.mjs --automatic` or follow the status update command.
   Any real job or dispatch attempt is a failure: stop the rehearsal.
3. Use separate disposable restore points for each interruption. On the
   upgraded fixture, simulate a lock only: as the operator create a new
   `~/opencities/tools/lock` if absent and put the PID of a harmless temporary
   `sleep` process in `fetch-pid` inside it. Run `worker leave OPERATOR`,
   verify the timer is disabled, restart, then rejoin and roll back. Repeat
   with an empty directory and then a zero-byte `fetch-pid`. Verify all
   three pre-boot locks clear. A fresh empty marker must not be taken over.
   This does not demonstrate draining an actual launchd test. For a malformed
   nonempty PID stop and restore the baseline; never guess ownership.
   Interrupt an upgrade holding the install
   lock, fail a check and interrupt a rollback in separate trials. Before the
   first complete backup, retry an intact install or restore the baseline.
   With a complete backup use `worker rollback OPERATOR`, repeating after
   interruption. Expect the original fixture timer (`role: legacy`,
   `polling: true`) and history back unless explicitly left offline.
   Verify no extra sudo permission after failure.
4. Check AC loss on a battery-capable test Mac and revision-bearing results
   with local simulations only. An empty queue cannot prove an in-flight
   timing stopped. Mark anything not demonstrated as **not tested**, including
   real sign-in, real `gh` upgrades and dispatch. Never mix those with this
   fixture. A real client upgrade check belongs on standby-only reviewed main.

## Close out even on failure

For a complete managed install, have the administrator run `worker leave
OPERATOR` then `worker uninstall OPERATOR`. For an interrupted fresh install
with the recovery marker, uninstall directly. Verify no worker account,
group, rule, launchd job, plist or installation directory remains. If recovery
is uncertain, stop and restore the disposable image rather than improvising.
Uninstall does not remove the fake client, saved assets or legacy tools.
Restore or erase the entire test environment **before any sign-in**.

Give the person a short, unsent report: exact SHAs, macOS and chip, each
phase's outcome, first redacted failure, skipped checks and cleanup result.
No raw logs, private paths or account names. Maintainers must record a pass
before live standby installs or an incumbent upgrade, not before merge.
