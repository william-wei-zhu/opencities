// The only checkout-dependent step. A publisher can produce this same archive on main.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const git = (revision, file) => execFileSync("git", ["--no-replace-objects", "show", `${revision}:${file}`], {
  cwd: fileURLToPath(new URL(".", import.meta.url)),
});

export function bundle(dir, revision, read = git) {
  // When the worker starts using request.mjs and timing.mjs, bundle both and speed-plan.mjs too.
  const files = ["speed-result.mjs", "speed-mark.mjs", "clearing.mjs", "frame-stats.mjs", "frames.mjs", "frame-sandbox.mjs", "new-shaders.mjs",
    "mini/check.mjs", "mini/fetch.mjs", "mini/line.mjs", "mini/github.mjs", "mini/run.mjs", "mini/power.mjs", "mini/quiet.sh",
    "mini/start.sh", "mini/release.sh", "mini/timer.sh", "mini/setup.sh", "mini/remove.sh", "mini/worker.mjs", "mini/bundle.mjs",
    "mini/worker.sh", "mini/bootstrap.sh"];
  mkdirSync(join(dir, "mini"));
  const blobs = {}, bootstrap = read(revision, "site/scripts/mini/bootstrap.sh");
  const manifest = files.map((file) => {
    const bytes = read(revision, `site/scripts/${file}`);
    blobs[`site/scripts/${file}`] = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
    writeFileSync(join(dir, file), bytes);
    return `${sha256(bytes)}  ${file}\n`;
  }).join("");
  writeFileSync(join(dir, "manifest"), manifest);
  writeFileSync(join(dir, "revision"), `${revision}\n`);
  const pin = JSON.parse(read(revision, "package-lock.json")).packages["node_modules/playwright-core"];
  writeFileSync(join(dir, "playwright.json"), JSON.stringify(pin));
  execFileSync("/usr/bin/tar", ["-cf", "worker.tar", "manifest", "revision", "playwright.json", ...files], { cwd: dir });
  return { digest: sha256(readFileSync(join(dir, "worker.tar"))), pin, blobs, bootstrap };
}
