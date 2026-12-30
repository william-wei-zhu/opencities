import { REPO } from "./brand.ts";

/** Local guides: the avatars of people who built a place, one for each, with a few words. Each is one file in `guides/` in the place's folder, and packages/opencities/src/guides.mjs has the rules for it. */
export type Guide = { /** The name of its file. */ id: string; /** What they built: the building beside them, or the place. */ name: string; /** The building's map id. They walk around beside it, and without one they meet whoever comes in. */ building?: string; /** Their GitHub username, which is also the only name a guide can have. */ by: string; /** Beside their building, and where they look as a compass direction in degrees. */ at?: [lat: number, lon: number]; facing?: number; avatar: string; says: string; /** The language of the words, such as "en". */ language: string };
/** Whether guides show, from the setting GUIDES in next.config.ts. */
export const GUIDES = Boolean(process.env.NEXT_PUBLIC_GUIDES);
/** Where the browser keeps which avatar someone chose. */
export const AVATAR = "opencities-avatar";
/** What they wear, such as "a+hero", or nothing when they never chose. */
export const avatarNow = () => { try { return localStorage.getItem(AVATAR) ?? undefined; } catch { return undefined; /* storage is blocked */ } };

/** Where someone reports a guide: an issue, filled in for them. This site keeps nothing. */
export const reportLink = (g: Pick<Guide, "id" | "by" | "name" | "says">, place: string) => `${REPO}/issues/new?${new URLSearchParams({ title: `Report the guide of ${g.by} at ${g.name}`, body: `Guide: places/${place}/guides/${g.id}.json\nIt said: "${g.says}"\n\nWhat is wrong with it?\n` })}`;
