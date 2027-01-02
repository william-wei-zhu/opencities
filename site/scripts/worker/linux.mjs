// Start this from reviewed main, never from the checkout being tested.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = fileURLToPath(new URL("..", import.meta.url));
const usage = "Use linux.mjs test CHECKOUT NPM_CACHE [TEST_FILE...], build CHECKOUT NPM_CACHE PLACE..., or still CHECKOUT NPM_CACHE PLACE (PNG on stdout).";

export function request([job, source, cache, ...inputs]) {
  if (!source || !cache || !["test", "build", "still"].includes(job) || new Set(inputs).size !== inputs.length
    || (job === "test" ? inputs.length > 16 || inputs.some((file) => !/^(?:site|live|packages\/opencities)\/tests\/[a-z0-9-]+\.test\.mjs$/.test(file))
      : inputs.length < 1 || inputs.length > (job === "still" ? 1 : 8) || inputs.some((place) => !/^[a-z]{2}\/[a-z0-9-]+$/.test(place)))) throw Error(usage);
  return { job, source, cache, inputs };
}

function directory(path) {
  const real = realpathSync(path);
  if (!statSync(real).isDirectory() || real === "/") throw Error(`Not a worker directory: ${path}`);
  return real;
}

function npmRoot(node) {
  const cli = process.env.NPM_CLI ?? join(dirname(node), "../lib/node_modules/npm/bin/npm-cli.js");
  if (!statSync(cli, { throwIfNoEntry: false })?.isFile()) throw Error("Set NPM_CLI to the npm-cli.js belonging to your trusted Node installation.");
  return dirname(dirname(realpathSync(cli)));
}

const prepare = String.raw`
set -euo pipefail
umask 077
tar -C /work --no-same-owner --no-same-permissions -xf -
cd /work
job=$1
shift
if [[ "$job" != test ]]; then
  for place; do
    if [[ ! -f "places/$place/place.json" || ! -f "places/$place/scene.json" ]]; then
      printf 'Materialize %s in the candidate checkout before running this job.\n' "$place" >&2
      exit 1
    fi
  done
fi
npm ci --offline --ignore-scripts --no-audit --no-fund --cache /cache </dev/null >&2
if [[ "$job" == test ]]; then
  if (( $# )); then exec node --test -- "$@" </dev/null; fi
  exec npm test </dev/null
fi
export PREPARE_ONLY="$*"
if [[ "$job" == build ]]; then exec npm run build </dev/null; fi
npm run prepare-data -w site </dev/null >&2
exec node /harness/worker/still.mjs "$1" </dev/null
`;

const snapshot = String.raw`
set -euo pipefail
source=$1
cache=$2
shift 2
tar -C "$source" --one-file-system --exclude=.git --exclude=.env --exclude='.env.*' --exclude=.npmrc \
  --exclude=node_modules --exclude=.next --exclude=.cache --exclude="$cache" -cf - . | "$@"
`;

function run({ job, source, cache, inputs }) {
  if (process.platform !== "linux") throw Error("This worker requires Linux and unprivileged Bubblewrap.");
  if (process.getuid() === 0) throw Error("Run the worker as an ordinary user, not root.");
  source = directory(source);
  if (!lstatSync(join(source, "package-lock.json"), { throwIfNoEntry: false })?.isFile()) throw Error("Give a disposable OpenCities checkout, with package-lock.json.");
  cache = directory(cache);
  const content = directory(join(cache, "_cacache"));
  if (content !== join(cache, "_cacache") || cache === source) throw Error("Give a dedicated npm cache directory with a real _cacache subdirectory.");
  const node = realpathSync(process.execPath), npm = npmRoot(node), still = job === "still";
  const workMiB = Number(process.env.WORKER_TMP_MIB ?? 1792);
  if (!Number.isInteger(workMiB) || workMiB < 1024 || workMiB > 12288) throw Error("WORKER_TMP_MIB must be an integer from 1024 to 12288.");
  const args = ["--unshare-all", "--unshare-user", "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    // Chromium needs a nested user namespace for its own sandbox. Test and build don't.
    ...(!still ? ["--disable-userns"] : []),
    "--clearenv", "--setenv", "PATH", "/tools:/usr/bin:/bin", "--setenv", "HOME", "/tmp/home",
    "--setenv", "TMPDIR", "/tmp", "--setenv", "NEXT_TELEMETRY_DISABLED", "1", "--setenv", "CI", "1",
    "--ro-bind", "/usr", "/usr", "--tmpfs", "/usr/local",
    ...["/bin", "/sbin", "/lib", "/lib64"].flatMap((path) => existsSync(path) ? ["--ro-bind", path, path] : []),
    ...["/etc/ld.so.cache", "/etc/fonts"].flatMap((path) => existsSync(path) ? ["--ro-bind", path, path] : []),
    "--proc", "/proc", "--dev", "/dev", "--size", "67108864", "--tmpfs", "/dev/shm",
    "--size", "134217728", "--tmpfs", "/tmp", "--dir", "/tmp/home",
    "--size", String(workMiB * 1024 ** 2), "--tmpfs", "/work", "--size", "33554432", "--tmpfs", "/cache",
    "--ro-bind", content, "/cache/_cacache", "--ro-bind", node, "/tools/node", "--ro-bind", npm, "/npm",
    "--symlink", "/npm/bin/npm-cli.js", "/tools/npm"];
  if (still) {
    const chromium = realpathSync(process.env.CHROMIUM ?? "/usr/bin/chromium");
    if (!chromium.startsWith("/usr/") || chromium.startsWith("/usr/local/")) throw Error("CHROMIUM must resolve to a system Chromium executable under /usr, outside /usr/local.");
    const playwright = dirname(createRequire(import.meta.url).resolve("playwright-core/package.json"));
    args.push("--setenv", "CHROMIUM", chromium, "--ro-bind", playwright, "/harness/node_modules/playwright-core");
    for (const file of ["frame-sandbox.mjs", "frame-stats.mjs", "frames.mjs", "new-shaders.mjs", "worker/still.mjs"]) {
      args.push("--ro-bind", join(scripts, file), `/harness/${file}`);
    }
  }
  const result = spawnSync("/usr/bin/timeout", ["--kill-after=5s", "20m", "/bin/bash", "-c", snapshot, "snapshot", source,
    `./${relative(source, cache)}`, "/usr/bin/prlimit", "--nproc=512:512", "--fsize=1073741824:1073741824",
    "bwrap", ...args, "--remount-ro", "/", "/bin/bash", "-c", prepare, "worker", job, ...inputs], {
    env: { PATH: "/usr/bin:/bin" }, stdio: ["ignore", "inherit", "inherit"],
  });
  if (result.error || result.status !== 0) throw Error(`Isolated ${job} failed (${result.error?.message ?? result.signal ?? `exit ${result.status}`}); no host fallback.`);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try { run(request(process.argv.slice(2))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
