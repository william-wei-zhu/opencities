import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { request } from "../scripts/worker/linux.mjs";

const launcher = fileURLToPath(new URL("../scripts/worker/linux.mjs", import.meta.url));
const run = promisify(execFile);

test("Linux requests accept only explicit, bounded non-timing jobs", () => {
  assert.deepEqual(request(["build", "branch", "cache", "us/boston", "fr/paris"]), {
    job: "build", source: "branch", cache: "cache", inputs: ["us/boston", "fr/paris"],
  });
  assert.deepEqual(request(["test", "branch", "cache", "site/tests/frames.test.mjs"]).inputs, ["site/tests/frames.test.mjs"]);
  for (const [job, ...places] of [["speed"], ["round"], ["timing"], ["test", "us/boston"], ["still"], ["still", "us/boston", "fr/paris"],
    ["build", "../boston"], ["build", "us/boston", "us/boston"], ["build", ...Array.from({ length: 9 }, (_, n) => `us/p${n}`)]]) {
    assert.throws(() => request([job, "branch", "cache", ...places]), /Use linux/);
  }
});

test("an isolated job cannot see host state or change its inputs", { skip: process.env.TEST_LINUX_WORKER !== "1", timeout: 60_000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), "local-worker-")), source = join(root, "source"), cache = join(root, "cache");
  const server = createServer((socket) => socket.destroy());
  try {
    await new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
    await mkdir(source);
    await mkdir(join(cache, "_cacache"), { recursive: true });
    const manifest = { name: "worker-test", version: "1.0.0", scripts: { test: "node probe.mjs" } };
    await writeFile(join(source, "package.json"), JSON.stringify(manifest));
    await writeFile(join(source, "package-lock.json"), JSON.stringify({ name: manifest.name, version: manifest.version, lockfileVersion: 3, packages: { "": { name: manifest.name, version: manifest.version } } }));
    const secret = join(root, "host-secret");
    await writeFile(secret, "private");
    await writeFile(join(source, ".env.local"), "private");
    await writeFile(join(source, ".git"), "private");
    await writeFile(join(source, "probe.mjs"), `
      import assert from "node:assert/strict";
      import { spawnSync } from "node:child_process";
      import { existsSync, writeFileSync } from "node:fs";
      import { connect } from "node:net";
      assert.equal(process.env.WORKER_SECRET, undefined);
      for (const path of [${JSON.stringify(secret)}, ".env.local", ".git"]) assert.equal(existsSync(path), false, path);
      assert.throws(() => writeFileSync("/cache/_cacache/written", "bad"), /EROFS/);
      writeFileSync("written", "ok");
      assert.notEqual(spawnSync("unshare", ["-Ur", "true"]).status, 0);
      const host = connect(${server.address().port}, "127.0.0.1");
      await assert.rejects(new Promise((ok, fail) => host.once("connect", ok).once("error", fail)), /ECONNREFUSED/);
      console.log("isolation verified");
    `);
    const { stdout } = await run(process.execPath, [launcher, "test", source, cache], { env: { ...process.env, WORKER_SECRET: "private" } });
    assert.match(stdout, /isolation verified/);
    await assert.rejects(readFile(join(source, "written")), /ENOENT/);
    await assert.rejects(run(process.execPath, [launcher, "build", source, cache, "us/boston"]), /Materialize us\/boston/);
  } finally {
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});
