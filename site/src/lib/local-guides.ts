import { REPO } from "./brand.ts";

/** Local guides: a contributor's own avatar, left at a building they made, with a few words. Each is one file in `guides/` in the place's folder, and packages/opencities/src/guides.mjs has the rules for it. */
export type Guide = { /** The name of its file. */ id: string; /** The building's map id, and what it is called. */ building: string; name: string; /** Their GitHub username, which is also the only name a guide can have. */ by: string; at: [lat: number, lon: number]; /** Meters above the ground, on a bridge or a terrace. */ height?: number; /** Where they look, as a compass direction in degrees. */ facing: number; avatar: string; says: string; /** The language of the words, such as "en". */ language: string };
/** Whether guides show, from the setting GUIDES in next.config.ts. */
export const GUIDES = Boolean(process.env.NEXT_PUBLIC_GUIDES);
/** How close to a building someone has to be to leave a guide there, in meters. */
export const BESIDE = 30;
/** What everybody agrees to before they leave a guide. The page shows it, and docs/leave-a-guide.md has the same lines for their coding agent. */
export const TERMS = [
  "You can leave one guide at each building that you made or improved here.",
  "Your GitHub username stands over your guide and below its words, and everybody can see it.",
  "Be kind. No insults, hate, stereotypes, sexual words, politics, country names, ads, links or private people. Your words are judged together with your avatar and your spot, and when in doubt they are refused.",
  "Anyone with a GitHub account can report a guide. If it breaks a rule, a maintainer removes it.",
];

/** Each contributed building of a place: its map id, its name and everyone who made or improved it. */
export type Made = Record<string, [name: string, ...by: string[]]>;

/** Where someone reports a guide: an issue, filled in for them. This site keeps nothing. */
export const reportLink = (g: Pick<Guide, "id" | "by" | "name" | "says">, place: string) => `${REPO}/issues/new?${new URLSearchParams({ title: `Report the guide of ${g.by} at ${g.name}`, body: `Guide: places/${place}/guides/${g.id}.json\nIt said: "${g.says}"\n\nWhat is wrong with it?\n` })}`;
