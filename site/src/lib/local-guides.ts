/**
 * Local guides: a contributor's own avatar, left at a spot in a city with a few words. Each person has one file, named after their GitHub username, in a small repository of its own.
 * So adding, changing or removing one never builds this site again. It is its own file, so the site and the script that makes the lists read a guide in the same way.
 */
export type Guide = { /** Their GitHub username, which is also the only name a guide can have. */ id: string; at: [lat: number, lon: number]; /** Meters above the ground, on a bridge or a terrace. */ height?: number; /** Where they look, as a compass direction in degrees. */ facing: number; avatar: string; says: string; /** The language of the words, such as "en". */ language: string; /** How far they walk around, in meters. */ wander?: number };
/** Guides are there wherever the site knows their repository. next.config.ts decides it. */
export const GUIDES = process.env.NEXT_PUBLIC_GUIDES ?? "";
/** The most letters a guide says, how far one may walk around, and how many there are in a city. */
export const WORDS = 100, WANDER = 8, MOST = 200;
/** How close two guides may stand, and how many within so many meters. */
export const APART = 3, CROWD = { most: 10, within: 50 };

/** The same people and outfits that visitors choose from, in live/src/rules.ts. */
const AVATAR = /^[a-i](\+(hero|aviator|astronaut))?$/;
const USER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, PLACE = /^[a-z]{2}\/[a-z0-9-]+$/;
const FIELDS = ["id", "place", "at", "height", "facing", "avatar", "says", "language", "wander"];
const number = (x: unknown, from: number, to: number): x is number => typeof x === "number" && Number.isFinite(x) && x >= from && x <= to;

/** What is wrong with a guide's words, or null. The meaning is for the review to judge. */
export function wrongWords(says: unknown): string | null {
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

/** Reads one guide, and says what is wrong with it. `file` is the name of its file without `.json`. */
export function readGuide(x: unknown, file?: string): { place: string; guide: Guide } | { wrong: string[] } {
  const g = (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as Record<string, unknown>, wrong: string[] = [];
  for (const k of Object.keys(g)) if (!FIELDS.includes(k)) wrong.push(`"${k.slice(0, 40)}" isn't a field we use`);
  if (typeof g.id !== "string" || !USER.test(g.id)) wrong.push("\"id\" must be a GitHub username");
  else if (file !== undefined && g.id !== file) wrong.push("\"id\" must be the same as the file's name");
  if (typeof g.place !== "string" || !PLACE.test(g.place)) wrong.push("\"place\" must be a map, such as us/boston");
  if (!Array.isArray(g.at) || g.at.length !== 2 || !number(g.at[0], -90, 90) || !number(g.at[1], -180, 180)) wrong.push("\"at\" must be [latitude, longitude]");
  if (g.height !== undefined && !number(g.height, 0, 1000)) wrong.push("\"height\" must be the meters above the ground");
  if (!number(g.facing, 0, 360)) wrong.push("\"facing\" must be a compass direction from 0 to 360");
  if (typeof g.avatar !== "string" || !AVATAR.test(g.avatar)) wrong.push("\"avatar\" must be a person from a to i, and may wear +hero, +aviator or +astronaut");
  if (typeof g.language !== "string" || !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(g.language)) wrong.push("\"language\" must be a code, such as en");
  if (g.wander !== undefined && !number(g.wander, 0, WANDER)) wrong.push(`"wander" must be from 0 to ${WANDER} meters`);
  const words = wrongWords(g.says);
  if (words) wrong.push(words);
  if (wrong.length) return { wrong };
  const { id, at, height, facing, avatar, says, language, wander } = g as unknown as Guide;
  return { place: g.place as string, guide: { id, at, ...(height && { height }), facing, avatar, says, language, ...(wander && { wander }) } };
}

export const metersBetween = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180));

/** Whether a new guide finds room among those already in its city. `others` doesn't hold their own older one. */
export function noRoom(guide: Guide, others: Guide[]): string | null {
  if (others.length >= MOST) return `the city already has ${MOST} guides`;
  const far = others.map((o) => ({ id: o.id, m: metersBetween(guide.at, o.at) })), next = far.find((o) => o.m < APART);
  if (next) return `stands closer than ${APART} m to ${next.id}`;
  if (far.filter((o) => o.m <= CROWD.within).length >= CROWD.most) return `${CROWD.most} guides already stand within ${CROWD.within} m`;
  return null;
}

/** Reads a city's list, which comes from outside this site. Whatever is broken in it is left out. */
export function readList(x: unknown): Guide[] {
  const seen = new Set<string>();
  return (Array.isArray(x) ? x.slice(0, MOST) : []).flatMap((one) => {
    const read = readGuide({ place: "xx/list", ...(one as object) });
    if ("wrong" in read || seen.has(read.guide.id.toLowerCase())) return [];
    seen.add(read.guide.id.toLowerCase());
    return [read.guide];
  });
}

/** How many days old a GitHub account must be before it can leave a guide. */
export const OLD = 30;
/** How many days an account can't have a guide after a maintainer confirmed that its words insult someone. A report alone never does this, or anyone could shut others out. */
export const BLOCKED = 30;
export type Block = { id: string; /** The day it ends, such as "2026-12-29". */ until: string };
/** What everybody agrees to before they leave a guide. The page shows it, and the prompt repeats it. */
export const TERMS = [
  "Your GitHub username stands over your guide and below its words, and everybody can see it.",
  `Your GitHub account must be at least ${OLD} days old, and have a public project of its own or recent public commits. Forks don't count.`,
  "Be kind. No insults, hate, sexual words, politics, ads, links or private people.",
  "Anyone can report a guide. A maintainer looks at it, and removes what breaks these rules.",
  `If your guide insults someone, it is removed, and your GitHub account can't leave another one for ${BLOCKED} days.`,
];

/** Why someone reports a guide. Nobody types anything, as in the reports about buildings. */
export const WHY = ["offensive", "ad", "private", "other"] as const;
export type Why = (typeof WHY)[number];

/** Where someone reports a guide when this site can't keep a report: an issue in the guides' repository, filled in for them. */
export const reportLink = (repo: string, g: Pick<Guide, "id" | "says">, place: string) => `https://github.com/${repo}/issues/new?${new URLSearchParams({ title: `Report the guide of ${g.id}`, body: `Guide: guides/${g.id}.json\nPlace: ${place}\nIt said: "${g.says}"\n\nWhat is wrong with it?\n` })}`;
