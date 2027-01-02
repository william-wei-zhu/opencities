// Installed beside the mini picker too. Read GitHub through the caller, never run code from the pull request.
import { createHash } from "node:crypto";
import { mergersOf, pullUrl, REPO, same } from "./clearing.mjs";

const repo = `repos/${REPO}`, sha = /^[a-f0-9]{40}$/;
export const speedDescription = (number, body) => `Speed decision for #${number}: ${createHash("sha256").update(body).digest("hex")}`;

export function core(get, login) {
  const page = get(`${repo}/contents/docs/reviewing.md?ref=main`);
  return mergersOf(Buffer.from(page.content, "base64").toString()).get(login?.toLowerCase()) === "all";
}

export function pinsOf(list) {
  const pins = list.map((s) => {
    const [, n, head] = /^([1-9]\d*)@([a-f0-9]{40})$/.exec(s) ?? [];
    return { number: Number(n), head };
  });
  if (!pins.length || pins.some((p) => !Number.isSafeInteger(p.number)) ||
      new Set(pins.map((p) => p.number)).size !== pins.length || new Set(pins.map((p) => p.head)).size !== pins.length) return null;
  return pins;
}

export function current(get, { number, head }, allowMerged = false, before = Infinity) {
  const pull = get(`${repo}/pulls/${number}`);
  if (pull.number !== number || pull.head?.sha !== head || pull.base?.ref !== "main" ||
      !(pull.state === "open" || (allowMerged && pull.merged === true))) return false;
  if (before === Infinity) return true;
  // A force push back to the same SHA revives its old statuses. Commit dates don't date pushes.
  const name = pull.head.repo?.full_name, ref = `refs/heads/${pull.head.ref}`;
  if (!name || !pull.head.ref) return false;
  const [last] = get(`repos/${name}/activity?per_page=1&ref=${encodeURIComponent(ref)}`);
  return last?.ref === ref && last.after === head && Date.parse(last.timestamp) < before;
}

export function onMain(get, base) {
  return sha.test(base) && get(`${repo}/compare/${base}...main?per_page=1`).merge_base_commit?.sha === base;
}

export const reason = (text) => !!text?.trim() && !/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u.test(text);

// A status is per commit, not per pull request. Bind it to a specific public comment there and to its unedited contents.
function record(get, { number, head }, expected) {
  const status = get(`${repo}/commits/${head}/statuses?per_page=100`).find((s) => same(s.context, "speed"));
  if (status?.state !== "success" || status.creator?.type !== "User" || !status.creator.login) return null;
  const url = status.target_url, id = /#issuecomment-([1-9]\d*)$/.exec(url)?.[1];
  if (!id || url !== `${pullUrl(number)}#issuecomment-${id}`) return null;
  const comment = get(`${repo}/issues/comments/${id}`);
  if (comment.html_url !== url || comment.user?.type !== "User" || !same(comment.user.login, status.creator.login) ||
      typeof comment.body !== "string" || status.description !== speedDescription(number, comment.body)) return null;
  if (expected && (expected.urls.get(number) !== url || expected.body !== comment.body || !same(expected.login, status.creator.login))) return null;
  const at = Math.min(Date.parse(status.created_at), Date.parse(comment.created_at));
  return Number.isFinite(at) ? { login: status.creator.login, url, body: comment.body, at } : null;
}

/** Null is no exception. An API error must not be mistaken for permission to skip a test. */
export function verifiedSpeed({ number, head, get, expected }) {
  if (!Number.isSafeInteger(number) || number < 1 || !sha.test(head)) return null;
  const own = record(get, { number, head }, expected);
  if (!own || !core(get, own.login)) return null;
  const { login, url, body } = own, waiver = `Speed test waived for #${number}@${head}.\n\nReason: `;
  if (body.startsWith(waiver) && reason(body.slice(waiver.length))) {
    return current(get, { number, head }, false, own.at) ? { kind: "waived", login, url } : null;
  }
  const [, base, list, note] = /^Timed together on main ([a-f0-9]{40}): #([^\n]+)\.\n\nNumbers: ([\s\S]+)$/.exec(body) ?? [];
  const pins = list && pinsOf(list.split(", #"));
  if (!pins || pins.length < 2 || !note.trim() || !pins.some((p) => p.number === number && p.head === head) || !onMain(get, base)) return null;
  // A train may already have merged a member. A replacement head or a partial set of marks invalidates the whole comparison.
  let before = own.at;
  for (const pin of pins) {
    if (pin.number === number) continue;
    const other = record(get, pin, expected);
    if (other?.body !== body || !same(other.login, login)) return null;
    before = Math.min(before, other.at);
  }
  if (!pins.every((p) => current(get, p, p.number !== number, before))) return null;
  return { kind: "together", login, url };
}
