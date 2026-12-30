// Local guides: a contributor's own avatar with a few words, one for each person in a place. Whoever built the place meets people where they start walking, and everyone else walks beside a building they made. Each is one small file in `guides/` in the place's folder, named after its person.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The most letters a guide says after its welcome, and how many meters it may stand from its building. */
export const WORDS = 200, REACH = 50;
/** The same people and outfits that visitors choose from, in live/src/rules.ts. */
const AVATAR = /^[a-i](\+(hero|aviator|astronaut))?$/, USER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, ID = /^[nwr]\d+$/;
const FIELDS = ["building", "by", "at", "facing", "avatar", "says", "language"];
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
  if (g.building !== undefined && !ID.test(g.building)) bad.push("\"building\" must be the building's map id, such as w123456. Leave it out to meet people where they start walking");
  if (typeof g.by !== "string" || !USER.test(g.by)) bad.push("\"by\" must be your GitHub username");
  else if (file !== `${g.by.toLowerCase()}.json`) bad.push(`the file must be named ${g.by.toLowerCase()}.json, because everyone has one guide in a place`);
  if (g.building === undefined) { if (g.at !== undefined || g.facing !== undefined) bad.push("only a guide with a \"building\" has \"at\" and \"facing\". The others stand in front of whoever comes in"); }
  else if (!Array.isArray(g.at) || g.at.length !== 2 || !number(g.at[0], -90, 90) || !number(g.at[1], -180, 180)) bad.push("\"at\" must be [latitude, longitude]");
  if (g.building !== undefined && !number(g.facing, 0, 360)) bad.push("\"facing\" must be a compass direction from 0 to 360");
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
/** Whether someone may have this guide: whoever made its building, or built the place when it has none. */
const isTheirs = (g, made, place) => ((g.building ? made.get(g.building)?.by : place.maintainers) ?? []).some((u) => u.toLowerCase() === g.by.toLowerCase());

/** What is wrong with a guide that a pull request adds or changes. Older ones aren't asked, so nobody's work on a building breaks somebody else's guide. `meters` is how far it stands from its building, or null when the map doesn't have that. */
export function checkNewGuide(g, { made, place, author, owners = [], meters }) {
  const bad = [], same = (a) => a.toLowerCase() === g.by.toLowerCase();
  if (author && !same(author) && !owners.some((o) => o.toLowerCase() === author.toLowerCase())) bad.push(`"by" is ${g.by}, but ${author} opened the pull request. A guide speaks only for whoever sends it`);
  if (!isTheirs(g, made, place)) bad.push(g.building ? `${g.by} hasn't made or improved ${g.building} yet. Add to the building first, or in the same pull request` : `${g.by} didn't build this place, so the guide needs a "building" that they made or improved`);
  if (place.private?.includes(g.building)) bad.push(`${g.building} is a private home, so nobody stands there`);
  if (!g.building) return bad;
  if (meters === null) bad.push(`${g.building} isn't a building on this map`);
  else if (meters > REACH) bad.push(`stands ${Math.round(meters)} m from its building, and at most ${REACH} m is fine`);
  return bad;
}

/** A place's guides as the site shows them, with the name of their building or of the place. One whose person no longer has a part in it is left out. */
export function guidesIn(folder, place, made = makersIn(folder)) {
  return list(folder, "guides").filter(([, g]) => isTheirs(g, made, place)).map(([f, g]) => ({ id: f.slice(0, -5), name: g.building ? made.get(g.building).name : place.name, ...g }));
}
