// Gives every live place the card and share pictures that it came without, so its certificate shows the place and not the logo.
//   node site/scripts/missing-pictures.mjs --due               prints the places that are released and have no picture on main
//   node site/scripts/missing-pictures.mjs --send FOLDER       puts the pictures in FOLDER on main, in one commit. Only .github/workflows/pictures.yml runs this
// pictures.mjs takes them in between, from the live site. They go live with the next release, so they cost no build of their own.
// Until then the certificates read them from main, as site/src/lib/fresh.ts does.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PLACE = /^[a-z]{2}\/[a-z0-9-]+$/, MOST = 60;
/** The places in the released version, which the live site is built from, without a picture on main. Git says both, so the site isn't asked. At most `most` in one run, so that it never outlasts its job. The next run takes the rest. */
export const due = (released, main, most = MOST) => {
  const has = new Set(main);
  return released.flatMap((f) => f.match(/^places\/([^/]+\/[^/]+)\/place\.json$/)?.[1] ?? []).filter((id) => PLACE.test(id) && has.has(`places/${id}/place.json`) && !Object.keys(FILES).some((f) => has.has(`places/${id}/${f}`))).slice(0, most);
};

/** The width and height in a JPEG's or WebP's own header, or null for any other file. */
export function sizeOf(b) {
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 15) === "WEBPVP8") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    return null;
  }
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < b.length && b[at] === 0xff; at += 2 + b.readUInt16BE(at + 2)) if (b[at + 1] >= 0xc0 && b[at + 1] <= 0xc2) return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
  return null;
}
const FILES = { "preview.jpg": [1200, 630], "preview-small.webp": [480, 300] };
/** The places in a folder whose two pictures are both whole, and nothing else from it. */
export function ready(folder) {
  const ids = readdirSync(folder).filter((c) => /^[a-z]{2}$/.test(c)).flatMap((c) => readdirSync(join(folder, c)).map((p) => `${c}/${p}`)).filter((id) => PLACE.test(id));
  return ids.filter((id) => Object.entries(FILES).every(([f, size]) => { const at = join(folder, id, f); return existsSync(at) && statSync(at).size < 1_000_000 && sizeOf(readFileSync(at))?.join() === size.join(); }));
}

const gitIn = (cwd) => (args, more = {}) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "inherit"], ...more }).trim();
const filesAt = (git, ref) => git(["ls-tree", "-r", "-z", "--name-only", ref, "places"]).split("\0");
/** A commit on top of `main` with the pictures that it still lacks, or null when it lacks none. It only ever adds files. */
export function commit(cwd, main, folder) {
  const git = gitIn(cwd), has = new Set(filesAt(git, main)), ids = ready(folder).filter((id) => has.has(`places/${id}/place.json`) && !Object.keys(FILES).some((f) => has.has(`places/${id}/${f}`)));
  if (!ids.length) return null;
  const dir = mkdtempSync(join(tmpdir(), "pictures-")), env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") }, who = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
  try {
    git(["read-tree", main], { env });
    for (const id of ids) for (const f of Object.keys(FILES)) git(["update-index", "--add", "--cacheinfo", `100644,${git(["hash-object", "-w", join(folder, id, f)])},places/${id}/${f}`], { env });
    // The maps' contents aren't on this computer, and don't have to be.
    const tree = git(["write-tree", "--missing-ok"], { env });
    return { ids, sha: git([...who, "commit-tree", tree, "-p", main, "-m", `Add the pictures of ${ids.length} ${ids.length === 1 ? "place" : "places"}`, "-m", `Taken from the live site by site/scripts/missing-pictures.mjs: ${ids.join(", ")}`], { env }) };
  } finally { rmSync(dir, { recursive: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cwd = process.cwd(), git = gitIn(cwd), newest = () => { git(["fetch", "-q", "--no-tags", "origin", "+refs/heads/main:refs/remotes/origin/main"]); return git(["rev-parse", "refs/remotes/origin/main"]); };
  if (process.argv[2] === "--due") {
    const main = newest();
    git(["fetch", "-q", "--no-tags", "origin", "+refs/heads/release:refs/remotes/origin/release"]);
    const ids = due(filesAt(git, "refs/remotes/origin/release"), filesAt(git, main), Number(process.env.MOST) || MOST).join(" ");
    console.log(ids);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `places=${ids}\n`);
  } else if (process.argv[2] === "--send") {
    for (let tries = 1; ; tries++) {
      const made = commit(cwd, newest(), process.argv[3]);
      if (!made) { console.log("Main lacks none of these pictures."); break; }
      // Without force, so git refuses when main moved meanwhile. Then it starts again from the newest main.
      try { git(["push", "-q", "origin", `${made.sha}:refs/heads/main`]); console.log(`Added the pictures of ${made.ids.join(", ")}.`); break; } catch (e) { if (tries === 4) throw e; }
    }
  } else { console.log("node site/scripts/missing-pictures.mjs --due | --send FOLDER"); process.exitCode = 1; }
}
