import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { mayClear, mergersOf, pullUrl, REPO } from "./clearing.mjs";
import { placesAt } from "./auto-merge.mjs";
import { must } from "./pull-request.mjs";
import { PROJECT, validReadiness } from "../src/lib/queue.ts";

const ask = async (query) => JSON.parse(await must("gh", ["api", "graphql", "-f", `query=${query}`])).data;
const write = (sha, fields) => must("gh", ["api", `repos/${REPO}/statuses/${sha}`, ...Object.entries(fields).flatMap(([k, v]) => ["-f", `${k}=${v}`])]);

export async function setReadiness(args, read = ask, post = write) {
  const [pin, state, words] = args, [, number, sha] = /^([1-9]\d*)@([a-f0-9]{40})$/.exec(pin) ?? [];
  if (!sha || args.length !== 3 || !["pending", "success"].includes(state)) throw new Error('Use npm run readiness -- NUMBER@SHA pending|success "one line"');
  const description = state === "success" ? `Ready: ${words}` : words;
  if (!validReadiness(state.toUpperCase(), description)) throw new Error("Use one line of at most 140 characters including Ready: or give the reason, Owner: … Next: …");
  const { viewer, repository: { guide, main, pullRequest: pr } } = await read(`{ viewer { login } ${PROJECT} {
    guide: object(expression: "main:docs/reviewing.md") { ... on Blob { text } }
    main: object(expression: "main") { oid }
    pullRequest(number: ${number}) { state baseRefName headRefOid isDraft author { login }
      files(first: 100) { totalCount nodes { path changeType } } labels(first: 100) { totalCount nodes { name } } }
  } }`);
  if (pr?.state !== "OPEN" || pr.baseRefName !== "main" || pr.headRefOid !== sha) throw new Error(`Check the open pull request and newest commit of #${number}.`);
  const people = mergersOf(guide?.text ?? ""), files = pr.files?.nodes;
  const paths = files && pr.author && files.length === pr.files.totalCount && !files.some((f) => f.changeType === "RENAMED") ? files.map((f) => f.path) : null;
  const places = paths && people.get(viewer.login.toLowerCase()) === "places" ? await placesAt(main?.oid, process.cwd()) : [];
  if (!mayClear(people, viewer.login, pr.author?.login, paths, places)) throw new Error("Check this pull request's scope under Who can merge.");
  if (state === "success" && (pr.isDraft || pr.labels.totalCount > pr.labels.nodes.length || pr.labels.nodes.some((l) => l.name === "hold"))) throw new Error("A draft or a hold isn't ready for approval.");
  await post(sha, { context: "readiness", state, description, target_url: pullUrl(number) });
  return `#${number}@${sha}: ${description}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  console.log(await setReadiness(process.argv.slice(2)));
}
