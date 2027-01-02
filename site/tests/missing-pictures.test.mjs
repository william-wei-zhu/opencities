import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import sharp from "sharp";
import { commit, due, ready, sizeOf } from "../scripts/missing-pictures.mjs";

const home = mkdtempSync(join(tmpdir(), "missing-")), repo = join(home, "repo"), shots = join(home, "shots");
after(() => rmSync(home, { recursive: true, force: true }));
const draw = (width, height) => sharp({ create: { width, height, channels: 3, background: "#789" } });
const put = (root, file, text) => { mkdirSync(join(root, file, ".."), { recursive: true }); writeFileSync(join(root, file), text); };

test("only released places that main has no picture of are due, and a run takes at most so many", () => {
  const released = ["places/a", "places/es/one/place.json", "places/es/two/place.json", "places/es/three/place.json", "places/es/gone/place.json"];
  const main = [...released.slice(0, 4), "places/es/two/preview.jpg", "places/es/new/place.json"];
  assert.deepEqual(due(released, main), ["es/one", "es/three"]);
  assert.deepEqual(due(released, main, 1), ["es/one"]);
});

test("the size is read from the file itself", async () => {
  assert.deepEqual(sizeOf(await draw(1200, 630).jpeg({ mozjpeg: true }).toBuffer()), [1200, 630]);
  assert.deepEqual(sizeOf(await draw(480, 300).webp({ quality: 74 }).toBuffer()), [480, 300]);
  for (const other of [Buffer.alloc(0), Buffer.from("<html>"), await draw(1200, 630).png().toBuffer()]) assert.equal(sizeOf(other), null);
});

test("the commit adds whole pictures of places on main, and changes nothing else", async () => {
  const git = (...args) => execFileSync("git", ["-c", "user.name=a", "-c", "user.email=a@b.c", ...args], { cwd: repo, encoding: "utf8" }).trim();
  const jpg = await draw(1200, 630).jpeg().toBuffer(), webp = await draw(480, 300).webp().toBuffer();
  mkdirSync(repo); git("init", "-q");
  for (const id of ["es/one", "es/two", "es/half"]) put(repo, `places/${id}/place.json`, "{}");
  put(repo, "places/es/two/preview.jpg", "its maker's own");
  git("add", "."); git("commit", "-qm", "start");
  for (const id of ["es/one", "es/two", "es/unknown", "es/half"]) { put(shots, `${id}/preview.jpg`, jpg); if (id !== "es/half") put(shots, `${id}/preview-small.webp`, webp); }
  put(shots, "es/one/place.json", "not a picture"); put(shots, "es/wrong/preview.jpg", "<html>"); put(shots, "es/wrong/preview-small.webp", webp);
  assert.deepEqual(ready(shots).sort(), ["es/one", "es/two", "es/unknown"]);
  const main = git("rev-parse", "HEAD"), made = commit(repo, main, shots);
  assert.deepEqual(made.ids, ["es/one"]);
  assert.equal(git("rev-parse", `${made.sha}^`), main);
  assert.deepEqual(git("diff", "--name-status", main, made.sha).split("\n"), ["A\tplaces/es/one/preview-small.webp", "A\tplaces/es/one/preview.jpg"]);
  assert.equal(commit(repo, made.sha, shots), null);
});

test("the browser never runs beside the key, and only main's own code gets it", () => {
  const job = readFileSync(new URL("../../.github/workflows/pictures.yml", import.meta.url), "utf8"), [before, send] = job.split(/^ {2}send:$/m);
  assert.doesNotMatch(before, /secrets\.|environment:/);
  assert.match(send, /environment: merge/);
  assert.doesNotMatch(send, /npm (ci|install)|pictures\.mjs \$/);
  assert.match(before, /github\.ref == 'refs\/heads\/main'/);
});
