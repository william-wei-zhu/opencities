import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { pullUrl, REPO } from "./clearing.mjs";
import { core, current, onMain, pinsOf, reason, speedDescription, verifiedSpeed } from "./speed-mark.mjs";

const usage = "Use N@COMMIT --waive \"one public reason\", --together N@COMMIT M@COMMIT --on MAIN --note FILE, or N@COMMIT --check. Use all 40 characters.";
const repo = `repos/${REPO}`;

export function speedOk(args, api) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    waive: { type: "string" }, together: { type: "boolean" }, on: { type: "string" }, note: { type: "string" }, check: { type: "boolean" },
  } });
  const pins = pinsOf(positionals), flags = Object.keys(values).sort().join(",");
  if (!pins) throw Error(usage);
  const [first] = pins;
  if (flags === "check" && pins.length === 1) {
    const mark = verifiedSpeed({ ...first, get: api });
    if (!mark) throw Error("No valid speed decision for this commit. Follow the normal speed rules.");
    return `${mark.kind} by ${mark.login}: ${mark.url}`;
  }
  let body;
  if (flags === "waive" && pins.length === 1 && reason(values.waive)) {
    body = `Speed test waived for #${positionals[0]}.\n\nReason: ${values.waive.trim()}`;
  } else if (flags === "note,on,together" && pins.length > 1 && onMain(api, values.on)) {
    const note = readFileSync(values.note, "utf8").trim().replaceAll("\r\n", "\n");
    if (!note) throw Error("Give the public numbers or where to find them.");
    body = `Timed together on main ${values.on}: #${positionals.join(", #")}.\n\nNumbers: ${note}`;
  } else throw Error(usage);

  const me = api("user");
  if (me.type !== "User" || !core(api, me.login)) throw Error("Only someone who can merge Everything on main may decide on speed.");
  const check = (pin) => {
    if (!current(api, pin)) throw Error(`#${pin.number} isn't open against main at ${pin.head}. Check the whole set again.`);
  };
  pins.forEach(check);
  // A second pull request on the same commit would overwrite the first one's status.
  const heads = new Map(pins.map(({ number, head }) => [head, number]));
  for (let page = 1; ; page++) {
    const open = api(`${repo}/pulls?state=open&per_page=100&page=${page}`);
    const twin = open.find((p) => heads.has(p.head.sha) && heads.get(p.head.sha) !== p.number);
    if (twin) throw Error(`#${twin.number} has the same commit. Give each pull request a distinct head.`);
    if (open.length < 100) break;
  }
  const urls = new Map();
  try {
    for (const pin of pins) {
      const { number, head } = pin;
      check(pin);
      const comment = api(`${repo}/issues/${number}/comments`, { body });
      urls.set(number, comment.html_url);
      if (comment.html_url !== `${pullUrl(number)}#issuecomment-${comment.id}` || comment.body !== body) throw Error("Check the public comment.");
      check(pin);
      api(`${repo}/statuses/${head}`, { context: "speed", state: "success", description: speedDescription(number, body), target_url: comment.html_url });
    }
    const result = verifiedSpeed({ ...first, get: api, expected: { login: me.login, body, urls } });
    if (!result) throw Error("Could not verify the complete speed decision.");
    return `${result.kind} by ${result.login} for #${positionals.join(", #")}. This is not clearance.`;
  } catch (error) {
    throw Error(`Stopped. Check GitHub before retrying. Comments confirmed: ${[...urls.keys()].map((n) => `#${n}`).join(", ") || "none"}. ${error.message}`, { cause: error });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const api = (path, data) => JSON.parse(execFileSync("gh", ["api", path, ...(data ? ["--method", "POST", "--input", "-"] : [])],
    { encoding: "utf8", input: JSON.stringify(data), maxBuffer: 8e6 }));
  console.log(speedOk(process.argv.slice(2), api));
}
