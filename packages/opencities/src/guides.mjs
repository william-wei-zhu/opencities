// Local guides: a contributor's own avatar, left at a building they made, with a few words. Each is one small file in `guides/` in the place's folder.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The most letters a guide says, and how many meters from its building it may stand. The site offers it from closer by. */
export const WORDS = 100, REACH = 50;
/** The same people and outfits that visitors choose from, in live/src/rules.ts. */
const AVATAR = /^[a-i](\+(hero|aviator|astronaut))?$/, USER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, ID = /^[nwr]\d+$/;
const FIELDS = ["building", "by", "at", "height", "facing", "avatar", "says", "language"];
const number = (x, from, to) => typeof x === "number" && Number.isFinite(x) && x >= from && x <= to;

/** What is wrong with a guide's words, or null. The meaning is for the review to judge. */
export function wrongWords(says) {
  if (typeof says !== "string" || !says.trim()) return "needs \"says\", with a few words";
  if ([...says].length > WORDS) return `"says" has ${[...says].length} letters, and at most ${WORDS} fit`;
  if (says !== says.trim() || says !== says.normalize("NFC")) return "\"says\" has spaces around it or letters in an unusual form";
  // Emoji and some scripts join letters with two signs that nobody sees. Anything else that is invisible stays out, and so do new lines.
  if (/[\p{C}\p{Zl}\p{Zp}]/u.test(says.replace(/(?<=[\p{L}\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])[\u200C\u200D](?=[\p{L}\p{Extended_Pictographic}])/gu, ""))) return "\"says\" has invisible letters or a new line";
  if (/\p{M}{5,}/u.test(says)) return "\"says\" has too many marks on one letter";
  if (/https?:|www\.|:\/\/|[\p{L}\d-]\.(?:[a-z]{2,})(?:\/|\b)/iu.test(says)) return "\"says\" can't have a link";
  if (says.includes("@")) return "\"says\" can't have an email address or an account";
  if (/\+\s?\d[\d\s().-]{5,}\d|(?:\d[\s().-]*){9,}|\b\d{3}[-. ]\d{4}\b/u.test(says)) return "\"says\" can't have a phone number";
  return null;
}

/** What is wrong with one guide's file. */
export function checkGuide(x, file) {
  const g = x && typeof x === "object" && !Array.isArray(x) ? x : {}, bad = [];
  for (const k of Object.keys(g)) if (!FIELDS.includes(k)) bad.push(`"${k.slice(0, 40)}" isn't a field we use`);
  if (!ID.test(g.building ?? "")) bad.push("\"building\" must be the building's map id, such as w123456");
  if (typeof g.by !== "string" || !USER.test(g.by)) bad.push("\"by\" must be your GitHub username");
  if (!bad.length && file !== `${g.building}-${g.by.toLowerCase()}.json`) bad.push(`the file must be named ${g.building}-${g.by.toLowerCase()}.json`);
  if (!Array.isArray(g.at) || g.at.length !== 2 || !number(g.at[0], -90, 90) || !number(g.at[1], -180, 180)) bad.push("\"at\" must be [latitude, longitude]");
  if (g.height !== undefined && !number(g.height, 0, 1000)) bad.push("\"height\" must be the meters above the ground");
  if (!number(g.facing, 0, 360)) bad.push("\"facing\" must be a compass direction from 0 to 360");
  if (typeof g.avatar !== "string" || !AVATAR.test(g.avatar)) bad.push("\"avatar\" must be a person from a to i, and may wear +hero, +aviator or +astronaut");
  if (typeof g.language !== "string" || !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(g.language)) bad.push("\"language\" must be a code, such as en");
  const words = wrongWords(g.says);
  if (words) bad.push(words);
  return bad;
}

const list = (folder, kind) => (existsSync(join(folder, kind)) ? readdirSync(join(folder, kind)).filter((f) => f.endsWith(".json")).sort().map((f) => [f, JSON.parse(readFileSync(join(folder, kind, f), "utf8"))]) : []);

/** The name of each contributed building of a place, and everyone who made or improved it: its shape or facts, its 3D model or its inside. */
export function makersIn(folder) {
  const made = new Map(), add = (id, name, by) => {
    if (!ID.test(id ?? "") || !USER.test(by ?? "")) return;
    const m = made.get(id) ?? { name: !name || /^unnamed\b/i.test(name) ? "this building" : name, by: [] };
    if (!m.by.some((u) => u.toLowerCase() === by.toLowerCase())) m.by.push(by);
    made.set(id, m);
  };
  for (const [, b] of list(folder, "buildings")) add(b.id, b.name, b.by);
  for (const [, m] of list(folder, "models")) for (const id of new Set([m.building, ...(m.houses ?? []).map((h) => h.building)])) add(id, m.name, m.by);
  for (const [, i] of list(folder, "interiors")) add(i.id, i.name, i.by);
  return made;
}
const isMaker = (made, g) => Boolean(made.get(g.building)?.by.some((u) => u.toLowerCase() === g.by.toLowerCase()));

/** What is wrong with a guide that a pull request adds or changes: only whoever made the building leaves one there, in their own name. Older guides aren't asked, so nobody's work on a building breaks somebody else's guide. `meters` is how far it stands from its building, or null when the map doesn't have that building. */
export function checkNewGuide(g, { made, author, owners = [], homes = [], meters }) {
  const bad = [], same = (a) => a.toLowerCase() === g.by.toLowerCase();
  if (author && !same(author) && !owners.some((o) => o.toLowerCase() === author.toLowerCase())) bad.push(`"by" is ${g.by}, but ${author} opened the pull request. A guide speaks only for whoever sends it`);
  if (!isMaker(made, g)) bad.push(`${g.by} hasn't made or improved ${g.building} yet. Add to the building first, and leave a guide there once that is merged`);
  if (homes.includes(g.building)) bad.push(`${g.building} is a private home, so nobody stands there`);
  if (meters === null) bad.push(`${g.building} isn't a building on this map`);
  else if (meters > REACH) bad.push(`stands ${Math.round(meters)} m from its building, and at most ${REACH} m is fine`);
  return bad;
}

/** A place's guides as the site shows them, with the names of their buildings. One whose maker no longer has a part in the building is left out. */
export function guidesIn(folder, made = makersIn(folder)) {
  return list(folder, "guides").filter(([, g]) => isMaker(made, g)).map(([f, { building, ...g }]) => ({ id: f.slice(0, -5), building, name: made.get(building).name, ...g }));
}
