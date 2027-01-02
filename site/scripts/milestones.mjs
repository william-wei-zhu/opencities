// Tells whoever put a place on the map that it reached 100, 1,000 or 10,000 hearts, in a comment on their own merged pull request. GitHub then sends them an email.
// The rules are in docs/hearts.md, "Milestones".
//
//   node site/scripts/milestones.mjs        says what it would do
//   node site/scripts/milestones.mjs --go   does it. Only the job in .github/workflows/milestones.yml runs this
import { pathToFileURL } from "node:url";
import { api, pages } from "./release.mjs";

const SITE = "https://opencities.dev", ME = "github-actions[bot]";
/** Comments for one run. The rest wait for the next day, so a mistake can't write to everybody at once. */
export const MOST = 10;
const MARK = "<!-- hearts:";

/** Names come from contributors, so they can't mention anyone or make a link. */
const plain = (s) => String(s).replace(/[@<>[\]`*\\]/g, "").replace(/\s+/g, " ").trim();
/** Only lines that can be used safely. */
export const good = (x) => Number.isInteger(x?.number) && x.number > 0 && Number.isInteger(x.reached) && x.reached > 0 && /^[a-z\d][a-z\d-]{0,38}$/i.test(x.user ?? "") && /^\/[a-z\d-]+$/.test(x.path ?? "") && Boolean(plain(x.name ?? ""));
export const words = ({ name, path, reached, user }) => `${MARK}${reached} -->\n@${user}, ${plain(name)} just passed ${reached.toLocaleString("en-US")} hearts from people who explored it. You put it on the map: ${SITE}${path}\n\nYour page shows how everything you built is doing: ${SITE}/contributors#${user}\n\nThank you for building it!`;
/** Whether this milestone, or a bigger one, was told already. Hearts can be taken back and given again. */
export const told = (comments, reached) => comments.some((c) => c.user?.login === ME && c.body?.startsWith(MARK) && parseInt(c.body.slice(MARK.length), 10) >= reached);

/** Goes through every place with a milestone. One that can't be read is left for the next day. */
export async function milestones({ go = false, get = api, ask = fetch, say = console.log } = {}) {
  const answer = await ask(`${SITE}/api/love`, { signal: AbortSignal.timeout(30_000) });
  // The site has no database, or not this version yet.
  if (answer.status === 404) { say("The site counts no hearts."); return 0; }
  if (!answer.ok) throw new Error(`the site answered ${answer.status}`);
  let sent = 0, failed = 0;
  for (const x of (await answer.json()).filter(good)) {
    if (sent >= MOST) { say("The rest wait for the next run."); break; }
    try {
      const comments = await pages((page) => get(`issues/${x.number}/comments?per_page=100&page=${page}`), undefined, { most: 10 });
      if (!comments) throw new Error("it has too many comments to read");
      if (told(comments, x.reached)) continue;
      const pull = await get(`pulls/${x.number}`);
      if (!pull.merged_at || pull.user.login !== x.user || pull.labels.some((l) => l.name === "taken-back")) { say(`#${x.number}: nobody to tell`); continue; }
      say(`#${x.number} by ${x.user}: ${plain(x.name)} passed ${x.reached}`);
      if (go) await get(`issues/${x.number}/comments`, "-X", "POST", "-f", `body=${words(x)}`);
      sent++;
    } catch (e) { failed++; say(`#${x.number}: left for the next run, because ${e.message}`); }
  }
  return failed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = (await milestones({ go: process.argv.includes("--go") })) ? 1 : 0;
