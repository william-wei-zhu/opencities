import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkAsset, drift, identity, installation, lockStatus, pollStatus, timerStatus } from "../scripts/mini/worker.mjs";
import { tool } from "../scripts/mini/github.mjs";
import { bundle, sha256 } from "../scripts/mini/bundle.mjs";
import { another, locked, recordTurn, retry } from "../scripts/mini/fetch.mjs";
import { measure, ready } from "../scripts/mini/power.mjs";

const disk = () => ({ bavail: 8e6, bsize: 1000 }), ac = () => true;
const volunteer = identity("cedar", null, false), mini = identity("mac-mini", null, true);
const setup = fileURLToPath(new URL("../scripts/mini/setup.sh", import.meta.url));
const helpers = fileURLToPath(new URL("../scripts/mini/release.sh", import.meta.url));
function fixture(code, ...args) {
  return spawnSync("/bin/bash", ["-euc", `source "$1"; source "$2"; shift 2; ${code}`, "fixture", setup, helpers, ...args], { encoding: "utf8" });
}

test("bootstrap drops archived ownership and permissions before trusting any extracted program", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worker-stage-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bootstrap = readFileSync(join(setup, "../bootstrap.sh"), "utf8");
  const run = (fault) => fixture(`
    cd "$1"; fault=$2; program=$3
    id() { echo 0; }
    mktemp() { mkdir stage; echo "$PWD/stage"; }
    install() { touch "$4"; }
    shasum() { cat >/dev/null; }
    tar() {
      echo "$*" > ../flags
      mkdir mini; echo "${"a".repeat(40)}" > revision; touch manifest mini/start.sh
      echo 'echo reached' > mini/setup.sh
      case $fault in link) ln -s start.sh mini/link ;; hard) ln mini/start.sh mini/hard ;; esac
    }
    stat() {
      local owner=0 mode=644 special=0 links=1
      if [[ $3 == *start.sh ]]; then
        case $fault in owner) owner=501 ;; mode) mode=664 ;; setid) special=4; mode=755 ;; short) special=4; mode=55 ;; hard) links=2 ;; esac
      fi
      if [[ $2 == *%03Lp* ]]; then printf -v mode '%03d' "$mode"; fi
      if [[ $2 == *%Mp* ]]; then mode=$special$mode; fi
      echo "$owner $mode $links"
    }
    set -- install operator "$PWD" gh volunteer ${"a".repeat(40)} ${"b".repeat(64)} ${"c".repeat(64)}
    source /dev/stdin <<< "$program"`, dir, fault, bootstrap);
  const ok = run("none");
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /reached/);
  for (const fault of ["owner", "mode", "setid", "short", "link", "hard"]) {
    const result = run(fault);
    assert.notEqual(result.status, 0, fault);
    assert.doesNotMatch(result.stdout, /reached/);
  }
  assert.match(readFileSync(join(dir, "flags"), "utf8"), /--no-same-owner --no-same-permissions/);
});

test("a serialized installer waits for active tests and reclaims stale markers as the operator", (t) => {
  const home = mkdtempSync(join(tmpdir(), "worker-lock-")), lock = join(home, "opencities/tools/lock");
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(lock, { recursive: true });
  const take = (command = "") => fixture(`
    home=$1; standing=true; AGENT=developer; processes=$2
    operator() { [[ $AGENT == developer ]]; "$@"; }
    ps() { printf '%s\\n' "$processes"; }
    sysctl() { echo '{ sec = 1000, usec = 0 }'; }
    stat() { echo 1100; }
    date() { echo 1200; }
    sleep() { exit 42; }
    take_lock
    [[ -f $lock/install ]]
    release_lock`, home, command).status;
  assert.equal(take(), 42, "manual lock");
  writeFileSync(join(lock, "fetch-pid"), "123");
  for (const node of ["/opt/homebrew/bin/node", "/Library/OpenCitiesSpeed/node"])
    assert.equal(take(`123 ${node} /Library/OpenCitiesSpeed/fetch/mini/fetch.mjs`), 42, "poller still holds it");
  for (const path of ["fetch.mjs", "./fetch.mjs", "site/scripts/mini/fetch.mjs", "--trace-warnings ./my tools/fetch.mjs"])
    assert.equal(take(`123 node ${path}`), 42, path);
  assert.equal(take("456 /bin/other"), 0, "dead poller after leave");
  mkdirSync(lock);
  writeFileSync(join(lock, "fetch-pid"), "123");
  assert.equal(take("123 /bin/other"), 0, "PID reused after reboot");
  mkdirSync(lock);
  writeFileSync(join(lock, "install"), "");
  assert.equal(take(), 0, "stale install");
  assert.ok(!existsSync(lock));
  assert.equal(take(), 0, "fresh lock");
});

test("empty manual locks survive this boot but an interrupted mkdir from a previous boot is cleared", (t) => {
  const home = mkdtempSync(join(tmpdir(), "worker-empty-")), lock = join(home, "opencities/tools/lock");
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(lock, { recursive: true });
  const take = (when) => fixture(`
    home=$1; standing=true; when=$2
    operator() { "$@"; }
    sysctl() { echo '{ sec = 1000, usec = 0 }'; }
    stat() { echo "$when"; }
    date() { echo 1800; }
    sleep() { exit 42; }
    take_lock; release_lock`, home, when).status;
  assert.equal(take("1700"), 42, "recent manual lock");
  assert.equal(take("1100"), 1, "give recovery instructions rather than stealing a long manual run");
  assert.ok(existsSync(lock));
  assert.equal(take("900"), 0, "no manual job survived the reboot");
  assert.ok(!existsSync(lock));
  mkdirSync(lock);
  writeFileSync(join(lock, "fetch-pid"), "");
  assert.equal(take("1700"), 42, "poller may still be writing its PID");
  assert.equal(take("900"), 0, "interrupted PID write before reboot");
});

test("the poller recovers a pre-boot empty PID but never steals a fresh or malformed marker", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worker-pid-")), lock = join(dir, "lock"), pid = join(lock, "fetch-pid");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(lock);
  writeFileSync(pid, "bad");
  assert.throws(() => locked(lock), /Invalid poller lock/);
  writeFileSync(pid, "");
  assert.equal(locked(lock), false);
  utimesSync(pid, 1, 1);
  assert.equal(locked(lock), true);
  assert.equal(readFileSync(pid, "utf8"), String(process.pid));
});

test("the rehearsal gh serves empty queues to both timers and refuses dispatch", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worker-gh-")), repo = "repos/william-wei-zhu/opencities";
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const gh = join(dir, "gh"), revision = "a".repeat(40);
  writeFileSync(gh, readFileSync(new URL("./fixtures/worker/gh", import.meta.url)));
  writeFileSync(join(dir, "worker-revision"), revision);
  writeFileSync(join(dir, "worker-run.mjs"), "fixture code");
  const call = (...args) => spawnSync("/bin/bash", [gh, "api", ...args], { encoding: "utf8" });
  const raw = (file) => call("-H", "Accept: application/vnd.github.raw+json", `${repo}/contents/site/scripts/${file}?ref=${revision}`);
  assert.equal(raw("mini/run.mjs").stdout, "fixture code");
  assert.notEqual(raw("../worker-revision").status, 0);
  assert.equal(call("--hostname", "github.com", `${repo}/git/ref/heads/main`, "--jq", ".object.sha").stdout.trim(), revision);
  for (const name of ["speed-test", "daily-round"]) {
    const url = `${repo}/actions/artifacts?name=${name}&per_page=100&page=1`;
    for (const args of [[url], ["--hostname", "github.com", url]]) {
      const result = call(...args);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(JSON.parse(result.stdout).artifacts, []);
    }
  }
  assert.notEqual(call(`${repo}/actions/workflows/speed-result.yml/dispatches`, "-X", "POST").status, 0);
  assert.notEqual(call("-X", "POST", repo).status, 0);
});

test("the smoke check gets only the pinned executable outside private staging", (t) => {
  const box = mkdtempSync(join(tmpdir(), "worker-smoke-"));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  const check = fixture(`
    BOX=$1; stage=$BOX/stage; mkdir -m 0700 "$stage"; touch "$stage/node"
    smoke() { while (( $# > 1 )); do shift; done; [[ $1 == "$BOX/node-check" && $1 -ef $stage/node ]]; }
    smoke_node
    [[ ! -e $BOX/node-check && -f $stage/node ]]`, box);
  assert.equal(check.status, 0, check.stderr);
});

test("an interrupted rollback leaves inspect able to recover for the named operator only", (t) => {
  const box = mkdtempSync(join(tmpdir(), "worker-recovery-"));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  mkdirSync(join(box, "previous"));
  writeFileSync(join(box, "previous/complete"), "");
  writeFileSync(join(box, "rule"), "old");
  const init = `
    BOX=$1; RULE=$BOX/rule; PLIST=$BOX/timer; AGENT=$2; action=$3
    owned() { [[ -e $1 ]]; }
    dscl() { echo "ocspeed 478"; }
    id() { echo 478; }
    account() { :; }; drain() { drained=true; }; take_lock() { [[ $drained == true ]]; }
    restore() { [[ ! -e $RULE && $(cat "$BOX/installing") == "developer 478" ]] && exit 42; exit 1; }`;
  assert.equal(fixture(`${init}\nrollback`, box, "developer", "rollback").status, 42);
  const inspect = (agent, action) => fixture(`${init}\ninspect; $partial`, box, agent, action).status;
  for (const action of ["rollback", "remove"]) assert.equal(inspect("developer", action), 0);
  assert.notEqual(inspect("other", "rollback"), 0);
  assert.notEqual(inspect("developer", "install"), 0);
});

test("status and the poller require both installation markers and AC power", () => {
  const ok = { status: 0, stdout: "last exit code = 0" };
  const markers = (missing) => (file) => file !== "offline" && file !== missing;
  const report = (plugged = true, free = 8e9) => pollStatus(ok, mini, markers(), plugged, free);
  assert.equal(report(), "Polling");
  assert.equal(pollStatus(ok, null, markers()), "Polling", "restored legacy timer");
  assert.equal(pollStatus(ok, null, () => true), "Offline");
  for (const marker of ["incumbent", "checked"]) {
    assert.notEqual(pollStatus(ok, mini, markers(marker), true, 8e9), "Polling");
    assert.equal(ready(mini, markers(marker), ac, disk), false);
  }
  assert.match(report(false), /AC power/);
});

test("status and the poller enforce 8 GB on the worker volume", () => {
  const online = (file) => file !== "offline";
  assert.match(pollStatus({ status: 0, stdout: "" }, mini, online, true, 8e9 - 1), /8 GB/);
  assert.equal(ready(mini, online, ac, (path) => {
    assert.equal(path, "/Library/OpenCitiesSpeed");
    return disk();
  }), true);
});

test("a separate administrator cannot infer a free lock from inaccessible operator files", () => {
  assert.equal(lockStatus(null, assert.fail), "unknown", "no known legacy operator home");
  assert.equal(lockStatus("/private/lock", () => { throw Object.assign(new Error(), { code: "EACCES" }); }), "unknown");
  assert.equal(lockStatus("/private/lock", () => { throw Object.assign(new Error(), { code: "ENOENT" }); }), "free");
  assert.equal(lockStatus("/private/lock", () => ({})), "busy");
});

test("the archive pins the reviewed programs and does not depend on working files after packaging", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worker-bundle-")), revision = "a".repeat(40);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { digest, blobs, bootstrap } = bundle(dir, revision, (sha, file) => {
    assert.equal(sha, revision);
    return Buffer.from(file === "package-lock.json" ? '{"packages":{"node_modules/playwright-core":{"integrity":"pin"}}}' : file);
  });
  const archive = readFileSync(join(dir, "worker.tar"));
  assert.equal(digest, sha256(archive));
  writeFileSync(join(dir, "mini/bootstrap.sh"), "changed");
  assert.equal(bootstrap.toString(), "site/scripts/mini/bootstrap.sh");
  const unpack = join(dir, "unpacked");
  mkdirSync(unpack);
  execFileSync("tar", ["-xf", join(dir, "worker.tar")], { cwd: unpack });
  assert.equal(readFileSync(join(unpack, "revision"), "utf8").trim(), revision);
  for (const path of ["mini/setup.sh", "mini/bootstrap.sh", "mini/github.mjs", "speed-mark.mjs", "clearing.mjs", "frames.mjs", "mini/run.mjs"]) {
    assert.ok(blobs[`site/scripts/${path}`]);
    assert.equal(readFileSync(join(unpack, path), "utf8"), `site/scripts/${path}`);
  }
  archive[0] ^= 1;
  assert.notEqual(sha256(archive), digest);
});

test("account accepts the native hidden attribute and a missing authority, not a login or an unrelated system user", () => {
  const check = (hidden, auth, home = "/Library/OpenCitiesSpeed/home", shell = "/usr/bin/false") => fixture(`
    hiddenField=$1; authField=$2; homeField=$3; shellField=$4
    id() { case "$1" in -gn) echo ocspeed ;; *) echo 478 ;; esac; }
    dscl() {
      case "$4" in
        IsHidden) echo "$hiddenField" ;;
        AuthenticationAuthority) echo "$authField" ;;
        NFSHomeDirectory) echo "NFSHomeDirectory: $homeField" ;;
        UserShell) echo "UserShell: $shellField" ;;
        Password) echo "Password: *" ;;
        GroupMembership) return 0 ;;
        *) [[ $2 == -search ]] ;;
      esac
    }
    account`, hidden, auth, home, shell).status;
  const native = "dsAttrTypeNative:IsHidden: 1", absent = "No such key: AuthenticationAuthority";
  assert.equal(check(native, absent), 0);
  assert.equal(check("IsHidden: 1", absent), 0);
  assert.notEqual(check("No such key: IsHidden", "AuthenticationAuthority: ;ShadowHash;", "/Users/operator", "/bin/zsh"), 0);
  assert.notEqual(check(native, "AuthenticationAuthority: ;ShadowHash;"), 0);
  assert.notEqual(check("No such key: IsHidden", absent, "/var/empty"), 0);
  assert.notEqual(check(native, ""), 0);
});

test("stage and smoke the pinned binary before waiting for the lock, draining or replacing", () => {
  const plan = (kind) => execFileSync("/bin/bash", [setup, "dry-run", kind], { encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(plan("upgrade"), ["stage_files", "inspect_install", "provision", "smoke_node", "drain", "take_lock", "replace", "probe", "finish"]);
  assert.ok(!plan("new").includes("drain"));
  const smoke = (version, arch) => fixture(`
    version=$1; arch=$2
    binary() { if [[ $1 == --version ]]; then echo "$version"; else [[ $1 == -e ]]; echo "$arch"; fi; }
    smoke binary`, version, arch).status;
  assert.equal(smoke("v22.22.0", "arm64"), 0);
  assert.notEqual(smoke("v22.22.0", ""), 0);
  assert.notEqual(smoke("v22.21.0", "arm64"), 0);
});

test("drain waits for an active turn but ignores lingering system helpers", (t) => {
  const box = mkdtempSync(join(tmpdir(), "worker-drain-"));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  const drain = (processes) => fixture(`
    BOX=$1; PLIST=$BOX/plist; processes=$2
    id() { echo 478; }
    ps() { echo "$processes"; }
    launchctl() {
      if [[ $1 == bootout ]]; then [[ -f $BOX/waited ]]; touch "$BOX/stopped"; return; fi
      [[ ! -f $BOX/stopped ]] || return 1
      if [[ ! -f $BOX/waited ]]; then echo " pid = 123"; fi
    }
    sleep() { touch "$BOX/waited"; }
    drain`, box, processes);
  assert.equal(drain("/usr/sbin/distnoted\n/usr/sbin/cfprefsd").status, 0);
  assert.ok(existsSync(join(box, "stopped")));
  assert.notEqual(drain("/Library/OpenCitiesSpeed/node").status, 0);
});

test("interrupted account creation accepts only a missing or matching id", () => {
  for (const field of ["UniqueID", "PrimaryGroupID"]) {
    const matches = (value) => fixture('partial_id "$1" "$2" 478', value, field).status === 0;
    assert.ok(matches(`No such key: ${field}`));
    assert.ok(matches(`${field}: 478`));
    assert.ok(!matches(`${field}: 501`));
    assert.ok(!matches(""));
  }
});

test("interrupted timings consume a start and the third stays done", () => {
  const state = { "starts.json": {}, "done.json": [8] };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const start = another(state["starts.json"], 9), done = state["done.json"];
    state["starts.json"] = start.starts;
    state["done.json"] = [...done, 9];
    retry(start, done, (key, value) => { state[key] = value; });
    assert.equal(state["starts.json"][9], attempt);
    assert.deepEqual(state["done.json"], attempt === 3 ? [8, 9] : [8]);
  }
});

test("only an existing installation with its own timer can migrate to polling", () => {
  const installed = { user: true, group: true, directory: true };
  assert.equal(installation({}), "new");
  for (const partial of [{ user: true }, { group: true }, { daemon: true }, { directory: true }, installed, { ...installed, legacy: true }])
    assert.throws(() => installation(partial), /collision/);
  assert.equal(installation({ ...installed, legacy: true, daemon: true }), "legacy");
  assert.equal(installation({ ...installed, managed: true }), "upgrade");
  assert.throws(() => identity("mac-mini", null, false), /reserved/);
  assert.throws(() => identity("cedar", null, true), /reserved/);
  assert.throws(() => identity("elm", volunteer, false), /Keep/);
  assert.throws(() => identity("cedar", { ...volunteer, poll: true }, false), /Inconsistent/);
  assert.deepEqual(identity("mac-mini", mini, false), mini);
  assert.equal(volunteer.reference, false);
  const online = (file) => file !== "offline";
  assert.equal(ready(volunteer, online, ac, disk), false);
  assert.equal(ready({ ...volunteer, poll: true }, online, ac, disk), false);
  assert.equal(ready(mini, online, ac, disk), true);
  assert.equal(ready(mini, () => true, ac, disk), false);
  assert.equal(ready(mini, online, () => false, disk), false);
  assert.equal(ready(mini, online, ac, () => ({ bavail: 7999999, bsize: 1000 })), false);
});

test("a battery transition stops the current timing and discards its result, even after reconnecting", async () => {
  assert.equal(await measure(assert.fail, assert.fail, () => false), null);
  const idle = () => () => {};
  assert.equal(await measure(() => 42, assert.fail, ac, idle), 42);
  let finish, cancelled = false;
  const result = await measure(() => new Promise((resolve) => { finish = resolve; }), () => finish(42), ac, (interrupt) => {
    queueMicrotask(interrupt);
    return () => { cancelled = true; };
  });
  assert.equal(result, null);
  assert.equal(cancelled, true);
});

test("the check runs once in the discovered operator session, without installing a schedule", () => {
  const script = fileURLToPath(new URL("../scripts/mini/timer.sh", import.meta.url));
  const render = (mode) => execFileSync("/bin/bash", [script, "developer", "512", tool("/custom/bin/gh"), mode], { encoding: "utf8" });
  const check = render("check"), poll = render("poll");
  assert.match(check, /asuser<\/string><string>512/);
  assert.match(check, /<string>developer<\/string>/);
  assert.match(check, /OC_GH=\/custom\/bin\/gh/);
  assert.match(check, /--check/);
  assert.doesNotMatch(check, /StartInterval/);
  assert.match(poll, /StartInterval<\/key><integer>600/);
  assert.doesNotMatch(poll, /--check|RunAtLoad/);
  assert.equal(spawnSync("/bin/bash", [script, "bad&name", "512", "/bin/gh", "poll"]).status, 2);
  for (const path of ["relative", "/opt/node&", "/bin:bad", "/bin/$(bad)"]) assert.throws(() => tool(path));
  assert.equal(tool("/Users/me/Library/Caches/app/gh\n/opt/homebrew/bin/gh"), "/opt/homebrew/bin/gh");
  for (const path of ["/tmp/bin/gh", "/private/var/folders/a/b/gh", "/opt/homebrew/Cellar/gh/2.98/bin/gh"]) assert.throws(() => tool(path));
  assert.match(timerStatus({ status: 0, stdout: "last exit code = 127" }), /failed/);
  assert.match(timerStatus({ status: 0, stdout: "last exit code = 0" }), /Polling/);
});

test("reject an HTML response or a truncated avatar before requesting sudo", () => {
  assert.throws(() => checkAsset(Buffer.from("<html>not found</html>")));
  const glb = Buffer.alloc(32);
  glb.write("glTF"); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(32, 8);
  const expected = createHash("sha256").update(glb).digest("hex");
  checkAsset(glb, expected);
  glb[30] = 1;
  assert.throws(() => checkAsset(glb, expected), /differs/);
  assert.throws(() => checkAsset(glb.subarray(0, 30)));
});

test("backup finishes before replacement; rollback keeps new history and an explicit leave", (t) => {
  const box = mkdtempSync(join(tmpdir(), "worker-release-"));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  const script = fileURLToPath(new URL("../scripts/mini/release.sh", import.meta.url));
  const release = (operation) => spawnSync("/bin/bash", ["-euc", 'source "$1"; BOX=$2; PLIST=$BOX/schedule; "$3"', "test", script, box, operation]);
  const put = (file, data) => writeFileSync(join(box, file), data);
  const get = (file) => readFileSync(join(box, file), "utf8");
  mkdirSync(join(box, "state"));
  put("state/done.json", "[1]");
  put("start", "first");
  put("schedule", "timer");
  assert.notEqual(release("restore").status, 0);
  assert.equal(get("start"), "first");
  assert.equal(release("backup").status, 0);
  assert.equal(release("clear_release").status, 0);
  assert.equal(existsSync(join(box, "schedule")), false);
  assert.equal(get("state/done.json"), "[1]");
  put("state/done.json", "[1,2]");
  put("start", "second");
  put("checked", "");
  assert.equal(release("backup").status, 0);
  assert.equal(release("clear_release").status, 0);
  put("start", "third");
  put("left", "offline");
  assert.equal(release("restore").status, 0);
  assert.equal(get("start"), "first");
  assert.equal(get("schedule"), "timer");
  assert.equal(get("state/done.json"), "[1,2]");
  assert.equal(get("left"), "offline");
});

test("status distinguishes unrelated main commits from worker, harness or browser changes", () => {
  const config = { revision: "before", blobs: { "site/scripts/frames.mjs": "one", "site/scripts/mini/run.mjs": "two" }, playwright: "pin" };
  const compare = (frame, run, integrity) => drift(config, (path) => {
    if (path === "git/ref/heads/main") return { object: { sha: "after" } };
    assert.ok(path.endsWith("?ref=after"));
    if (path.includes("package-lock")) return { content: Buffer.from(JSON.stringify({ packages: { "node_modules/playwright-core": { integrity } } })).toString("base64") };
    return path.includes("/mini") ? [{ path: "site/scripts/mini/run.mjs", sha: run }] : [{ path: "site/scripts/frames.mjs", sha: frame }];
  });
  assert.deepEqual(compare("one", "two", "pin"), { main: "after", changed: false });
  assert.ok(compare("other", "two", "pin").changed);
  assert.ok(compare("one", undefined, "pin").changed);
  assert.ok(compare("one", "two", "new").changed);
});

test("a failed turn is recorded without replacing the error or exposing its details", async () => {
  const states = [], save = (record) => states.push(record.result);
  await recordTurn(() => "Sent", save);
  await assert.rejects(recordTurn(() => { throw new Error("private"); }, save), /private/);
  assert.deepEqual(states, ["Running", "Sent", "Running", "Failed; inspect log.txt"]);
});
