// Run from a reviewed checkout of main. Nothing from a pull request is installed.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { api as github, tool } from "./github.mjs";
import { bundle, sha256 } from "./bundle.mjs";
import { blocked, minimumFree, workerRoot as box } from "./power.mjs";

const here = dirname(fileURLToPath(import.meta.url)), repo = "william-wei-zhu/opencities";
const label = "dev.opencities.speed";
const hashes = {
  "avatars/a.glb": "e02e3307097f320a6bb947c6c0798498214c00767cd8f4542a752e84267d919f",
  "avatars/clips/idle.glb": "2a5881c657fc85c65cf8ff92b82af7edbcaa4fb3aab3a6d2d2c8d1cf7d37cda3",
  "avatars/clips/run.glb": "ade027b11d9614d32193cc5c72078e298ea163205441d5e50c51d984169957e7",
  "avatars/clips/jump.glb": "408e8dc36f320adf5369014795d6ea2b606bf411bd7eb2a70b7cc973e15d00be",
};
const assets = Object.keys(hashes);
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: here, encoding: "utf8", timeout: 60_000 }).trim();

export function timerStatus(timer) {
  if (timer.status !== 0) return "Timer not loaded";
  if (/last exit code = [1-9]|last terminating signal = [A-Z0-9]/.test(timer.stdout)) return "Last turn failed; inspect log.txt";
  return "Polling";
}

export function identity(alias, previous, legacy) {
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(alias ?? "")) throw new Error("Supply a public alias: 1-40 lowercase letters, digits or hyphens");
  if (previous) {
    if (alias !== previous.machine) throw new Error(`Keep this machine's id: ${previous.machine}`);
    const expected = identity(alias, null, previous.role === "standing");
    if (previous.poll !== expected.poll || previous.role !== expected.role || previous.reference !== expected.reference)
      throw new Error("Inconsistent worker settings");
    return expected;
  }

  if (legacy !== (alias === "mac-mini")) throw new Error("mac-mini is reserved for the existing timer");
  return { machine: alias, role: legacy ? "standing" : "volunteer", reference: legacy, poll: legacy };
}

export function installation({ user, group, directory, daemon, legacy, managed }) {
  if (!directory && !user && !group && !daemon) return "new";
  if (directory && user && group) {
    if (managed) return "upgrade";
    if (daemon && legacy) return "legacy";
  }
  throw new Error("Account or install path collision; do not take it over");
}

export function checkAsset(data, expected) {
  if (data.length < 20 || data.toString("ascii", 0, 4) !== "glTF" || data.readUInt32LE(4) !== 2 || data.readUInt32LE(8) !== data.length)
    throw new Error("Expected a complete binary glTF avatar");
  if (sha256(data) !== expected) throw new Error("Avatar differs from the reviewed version");
}

function preflight(username = userInfo().username) {
  if (process.platform !== "darwin" || process.getuid() === 0) throw new Error("Run on macOS without sudo");
  if (!/^[a-z_][a-z0-9_-]*$/i.test(username) || username === "ocspeed") throw new Error("Invalid operator");
  const uid = Number(run("/usr/bin/id", "-u", username)), local = uid === process.getuid();
  const failures = [];
  function probe(name, read) {
    try {
      const value = read();
      if (!value) throw new Error("not available");
      console.log(`ok   ${name}: ${value}`);
      return value;
    } catch (error) { failures.push(name); console.error(`FAIL ${name}: ${error.message}`); }
  }
  probe("operator", () => uid >= 501 && username);
  probe("AC power", () => run("/usr/bin/pmset", "-g", "batt").startsWith("Now drawing from 'AC Power'"));
  probe("Apple silicon", () => /Apple M/.test(run("/usr/sbin/sysctl", "-n", "machdep.cpu.brand_string")));
  probe("8 GB free", () => { const { bavail, bsize } = statfsSync(existsSync(box) ? box : "/Library"); return bavail * bsize >= minimumFree; });
  probe(`Node ${process.version} (22+)`, () => Number(process.versions.node.split(".")[0]) >= 22);
  const gh = probe("gh 2+", () => {
    const path = tool(run("/usr/bin/which", "-a", "gh"));
    return /^gh version ([2-9]|\d{2,})\./.test(run(path, "--version")) && path;
  });
  const api = (path) => github(`repos/${repo}${path}`, {}, gh);
  if (local) probe("writer on github.com", () => api("").permissions?.push === true);
  else console.log("The privileged step will check main and write access in the operator's session.");
  const revision = probe("clean, current main", () => {
    const sha = run("git", "rev-parse", "HEAD");
    return !run("git", "--no-optional-locks", "status", "--porcelain", "--", "..", "../../../package-lock.json") &&
      (!local || api("/git/ref/heads/main").object.sha === sha) && sha;
  });
  const installed = probe("account and paths", () => {
    const user = /^ocspeed$/m.test(run("/usr/bin/dscl", ".", "-list", "/Users"));
    const group = /^ocspeed$/m.test(run("/usr/bin/dscl", ".", "-list", "/Groups"));
    const daemon = !!lstatSync(`/Library/LaunchDaemons/${label}.plist`, { throwIfNoEntry: false });
    const root = lstatSync(box, { throwIfNoEntry: false });
    if (!root) return installation({ user, group, daemon });
    if (!root.isDirectory() || root.uid !== 0 || root.mode & 0o022 || !user || !group ||
        !["in", "state"].every((file) => { const stat = lstatSync(`${box}/${file}`); return stat.isDirectory() && stat.uid === uid; }) ||
        run("dscl", ".", "-read", "/Users/ocspeed", "UserShell") !== "UserShell: /usr/bin/false" ||
        run("dscl", ".", "-read", "/Users/ocspeed", "NFSHomeDirectory") !== `NFSHomeDirectory: ${box}/home`) return false;
    return installation({ user, group, daemon, directory: true, managed: existsSync(`${box}/worker.json`),
      legacy: existsSync(`${box}/fetch/mini/fetch.mjs`) });
  });
  for (const file of assets) probe(file, () => run("/usr/bin/curl", "-qfsSIL", "--proto", "=https", "--max-time", "20", `https://opencities.dev/${file}`).includes(" 200"));
  if (failures.length) throw new Error(`Not ready: ${failures.join(", ")}`);
  return { gh, revision, installed, username };
}

function prepare(dir, pin) {
  const download = (url) => execFileSync("/usr/bin/curl", ["-qfsSL", "--proto", "=https", "--max-time", "120", url], { maxBuffer: 64 << 20 });
  writeFileSync(join(dir, "node.tar.gz"), process.env.OC_NODE_TAR ? readFileSync(process.env.OC_NODE_TAR) :
    download("https://nodejs.org/dist/v22.22.0/node-v22.22.0-darwin-arm64.tar.gz"));
  const tar = download(pin.resolved);
  if (`sha512-${createHash("sha512").update(tar).digest("base64")}` !== pin.integrity) throw new Error("Playwright differs from package-lock.json");
  const core = join(dir, "node_modules/playwright-core");
  mkdirSync(core, { recursive: true });
  execFileSync("/usr/bin/tar", ["-xzf", "-", "--strip-components", "1", "-C", core], { input: tar });
  execFileSync(process.execPath, [join(core, "cli.js"), "install", "--only-shell", "chromium"], {
    stdio: "inherit", env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: join(dir, "browsers") },
  });
  mkdirSync(join(dir, "avatars/clips"), { recursive: true });
  for (const file of assets) {
    const data = download(`https://opencities.dev/${file}`);
    checkAsset(data, hashes[file]);
    writeFileSync(join(dir, file), data);
  }
}

export function drift(config, read) {
  const main = read("git/ref/heads/main").object.sha;
  if (main === config.revision) return { main, changed: false };
  const files = ["site/scripts", "site/scripts/mini"].flatMap((dir) => read(`contents/${dir}?ref=${main}`));
  const current = new Map(files.map((entry) => [entry.path, entry.sha]));
  const changed = Object.entries(config.blobs).some(([path, sha]) => current.get(path) !== sha);
  if (changed) return { main, changed };
  const lock = JSON.parse(Buffer.from(read(`contents/package-lock.json?ref=${main}`).content, "base64"));
  return { main, changed: lock.packages["node_modules/playwright-core"].integrity !== config.playwright };
}

export function pollStatus(timer, config, has, plugged, free) {
  if (!config) return has("offline") ? "Offline" : timerStatus(timer);
  const stop = blocked(config, has);
  if (stop) return stop;
  const state = timerStatus(timer);
  if (state !== "Polling") return state;
  if (!plugged) return "Paused: AC power required";
  if (free < minimumFree) return "Paused: less than 8 GB free";
  return state;
}

export function lockStatus(path, stat = lstatSync) {
  if (!path) return "unknown";
  try { stat(path); return "busy"; }
  catch (error) {
    if (error.code === "ENOENT") return "free";
    if (error.code === "EPERM" || error.code === "EACCES") return "unknown";
    throw error;
  }
}

function status() {
  if (!existsSync(box)) return { installed: false };
  if (existsSync(`${box}/installing`)) return { installed: false, reason: "Incomplete install. Roll back or explicitly uninstall." };
  const read = (name) => existsSync(`${box}/${name}`) ? JSON.parse(readFileSync(`${box}/${name}`)) : null;
  const config = read("worker.json");
  const timer = spawnSync("/bin/launchctl", ["print", `system/${label}`], { encoding: "utf8" });
  const home = config ? readFileSync(`${box}/operator-home`, "utf8") :
    lstatSync(`${box}/state`).uid === process.getuid() ? userInfo().homedir : null;
  const lock = config?.role === "volunteer" ? join(box, "state/lock") : home && join(home, "opencities/tools/lock");
  const { bavail, bsize } = statfsSync(box);
  const power = run("/usr/bin/pmset", "-g", "batt").split("\n")[0];
  let reason = pollStatus(timer, config, (file) => existsSync(join(box, file)), power.startsWith("Now drawing from 'AC Power'"), bavail * bsize);
  if (config && reason === "Polling" && !existsSync(config.gh)) reason = "Missing gh; rejoin with a stable path";
  const result = {
    installed: true, revision: config?.revision ?? null, machine: config?.machine ?? "mac-mini", reference: config?.reference ?? true,
    role: config?.role ?? "legacy", account: run("id", "-un", "ocspeed"), capabilities: config?.capabilities ?? null,
    polling: reason === "Polling", standby: reason.startsWith("Standby"), reason,
    power, lowDisk: bavail * bsize < minimumFree,
    lock: lockStatus(lock), lastTurn: read("state/turn.json"), lastDispatch: read("state/sent"),
    update: `git pull --ff-only && bash site/scripts/mini/worker.sh join ${config?.machine ?? "mac-mini"}${config && config.operator !== userInfo().username ? ` ${config.operator}` : ""}`,
  };
  try {
    if (config) {
      const gh = config.operator === userInfo().username ? config.gh : tool(run("/usr/bin/which", "-a", "gh"));
      return { ...result, ...drift(config, (path) => github(`repos/${repo}/${path}`, { timeout: 10000 }, gh)) };
    }
  } catch (error) { console.error(`Cannot compare with main: ${error.message}`); }
  return { ...result, main: null, changed: null };
}

function show(json) {
  const result = status();
  if (json) return console.log(JSON.stringify(result));
  if (!result.installed) return console.log(result.reason ?? "Not installed");
  console.log(`${result.machine} (${result.role}, reference: ${result.reference}, account: ${result.account}): ${result.reason}`);
  console.log(`${result.power}. Lock: ${result.lock}. ${result.lowDisk ? "Low disk." : "Disk OK."}`);
  console.log("Last turn:", result.lastTurn ?? "none", "Last dispatch:", result.lastDispatch ?? "none");
  console.log(`Installed: ${result.revision ?? "legacy"}. Main: ${result.main ?? "unknown"}. Worker behind main: ${result.changed ?? "unknown"}.`);
  console.log(`Harness fixes require a manual rejoin from reviewed main: ${result.update}`);
}

function main([command, alias, operator, ...rest]) {
  if (command === "status" && (!alias || alias === "--json") && !operator) return show(alias === "--json");
  if (rest.length || (operator && command !== "join") || (alias && !["join", "leave"].includes(command))) throw new Error("Use join ALIAS [OPERATOR] or leave [OPERATOR]");
  if (command === "preflight") return preflight();
  if (command === "leave") return execFileSync("/usr/bin/sudo", ["/bin/bash", `${box}/admin/setup.sh`, "leave", alias ?? userInfo().username], { stdio: "inherit" });
  if (command !== "join") throw new Error("Use preflight | join PUBLIC-ALIAS | status | leave");
  const { gh, revision, installed, username } = preflight(operator);
  const old = installed === "upgrade" ? JSON.parse(readFileSync(`${box}/worker.json`)) : null;
  const config = { ...identity(alias, old, installed === "legacy"), revision, operator: username, capabilities: ["automatic", "walk", "night"] };
  const dir = mkdtempSync(join(tmpdir(), "opencities-speed-"));
  try {
    const { digest, pin, blobs, bootstrap } = bundle(dir, revision);
    prepare(dir, pin);
    const settings = JSON.stringify({ ...config, gh, blobs, playwright: pin.integrity });
    writeFileSync(join(dir, "worker.json"), settings);
    execFileSync("/usr/bin/sudo", ["/bin/bash", "-c", bootstrap.toString(), "bootstrap", "install", username, dir, gh, config.role, revision, digest, sha256(settings)],
      { stdio: "inherit" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
  show(false);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
