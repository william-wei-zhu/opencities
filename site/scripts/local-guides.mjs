// Checks every guide in a folder and writes one list for each city, as the job in the guides' own repository would after each merge.
//   node site/scripts/local-guides.mjs FOLDER                    reads FOLDER/guides/*.json and FOLDER/blocked.json, and writes FOLDER/cities
//   node site/scripts/local-guides.mjs FOLDER --block USERNAME   for maintainers, after a report that is right: removes their guide, and keeps the account out for 30 days
//   node site/scripts/local-guides.mjs --account USERNAME        asks GitHub whether an account may leave its first guide, for the check of a pull request
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { BLOCKED, noRoom, OLD, readGuide } from "../src/lib/local-guides.ts";

/** Sorts guides into cities. `files` are their names and what is in them, the oldest first, and `blocked` says who may not have one, and until which day. */
export function listsOf(files, blocked = [], today = new Date().toISOString().slice(0, 10)) {
  const out = new Map(blocked.filter((b) => b.until > today).map((b) => [b.id.toLowerCase(), b.until])), had = new Set(), cities = {}, wrong = [];
  for (const [file, text] of files) {
    const say = (...what) => wrong.push(...what.map((w) => `${file}: ${w}`));
    let x;
    try { x = JSON.parse(text); } catch { say("can't be read"); continue; }
    const read = readGuide(x, file.replace(/\.json$/, ""));
    if (read.wrong) { say(...read.wrong); continue; }
    const { place, guide } = read, name = guide.id.toLowerCase();
    if (out.has(name)) { say(`is blocked until ${out.get(name)}`); continue; }
    // GitHub counts capital and small letters in a username as the same.
    if (had.has(name)) { say("already has a guide"); continue; }
    const city = (cities[place] ??= []), full = noRoom(guide, city);
    if (full) { say(full); continue; }
    had.add(name);
    city.push(guide);
  }
  return { cities, wrong };
}

/** Blocks an account from today on. Blocks that are over are left out, and a new one takes the place of an older one. */
export function block(blocked, id, now = Date.now()) {
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  return [...blocked.filter((b) => b.until > day(now) && b.id.toLowerCase() !== id.toLowerCase()), { id, until: day(now + BLOCKED * 86_400_000) }];
}

/** What keeps an account from leaving a guide, or null. It holds back accounts made only to cause trouble. `account`, `repos` and `events` are GitHub's own answers. A fork doesn't count, and neither does a commit to one, because leaving a guide makes both. */
export function wrongAccount(account, repos, events, now = Date.now()) {
  if (account?.type !== "User") return "isn't a person's account";
  const since = Date.parse(account.created_at);
  // Without a date nobody knows, so it doesn't pass.
  if (!(now - since >= OLD * 86_400_000)) return `isn't ${OLD} days old yet`;
  // An empty project has the size 0.
  if (repos.some((r) => !r.private && !r.fork && r.size > 0)) return null;
  const forks = new Set(repos.filter((r) => r.fork).map((r) => r.full_name.toLowerCase()));
  return events.some((e) => e.type === "PushEvent" && e.public && now - Date.parse(e.created_at) < OLD * 86_400_000 && !forks.has(e.repo.name.toLowerCase())) ? null : "has no public project of its own and no recent public commits";
}

/** Asks GitHub about an account. Without an answer it throws, so nobody passes by accident. */
export async function askAccount(name, get = fetch) {
  const ask = async (path) => {
    const r = await get(`https://api.github.com/users/${name}${path}`, { headers: { Accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    return r.json();
  };
  return wrongAccount(await ask(""), await ask("/repos?type=owner&sort=pushed&per_page=100"), await ask("/events/public?per_page=100"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === "--account") {
    const name = process.argv[3];
    if (!name || !/^[a-z\d-]{1,39}$/i.test(name)) { console.error("Name a GitHub username."); process.exit(1); }
    const wrong = await askAccount(name).catch((e) => `can't be checked now, so try again later (${e.message})`);
    console.log(wrong ? `✗ ${name} ${wrong}` : `${name} can leave a guide`);
    process.exit(wrong ? 1 : 0);
  }
  const folder = process.argv[2];
  if (!folder || !existsSync(join(folder, "guides"))) { console.error("Name a folder that has a folder \"guides\" in it."); process.exit(1); }
  const list = join(folder, "blocked.json"), at = process.argv.indexOf("--block"), who = at > 0 ? process.argv[at + 1] : null;
  let blocked = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : [];
  if (at > 0) {
    // Only a real name, because it is also the name of the file that goes.
    if (!who || !/^[a-z\d-]{1,39}$/i.test(who)) { console.error("Name the GitHub username to block."); process.exit(1); }
    blocked = block(blocked, who);
    writeFileSync(list, `${JSON.stringify(blocked, null, 2)}\n`);
    // Their guide goes too, or it would come back when the block ends.
    for (const f of readdirSync(join(folder, "guides"))) if (f.toLowerCase() === `${who.toLowerCase()}.json`) rmSync(join(folder, "guides", f));
    console.log(`${who} can't have a guide until ${blocked.at(-1).until}`);
  }
  const { cities, wrong } = listsOf(readdirSync(join(folder, "guides")).filter((f) => f.endsWith(".json")).sort().map((f) => [f, readFileSync(join(folder, "guides", f), "utf8")]), blocked);
  rmSync(join(folder, "cities"), { recursive: true, force: true });
  for (const [place, list] of Object.entries(cities)) { const to = join(folder, "cities", `${place}.json`); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, JSON.stringify(list)); }
  for (const w of wrong) console.log(`✗ ${w}`);
  console.log(`${Object.values(cities).flat().length} guides in ${Object.keys(cities).length} cities`);
  if (wrong.length) process.exitCode = 1;
}
