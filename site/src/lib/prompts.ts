import { REPO } from "./brand.ts";
import { GUIDES, TERMS, WANDER, WORDS } from "./local-guides.ts";
import type { Text } from "./language.ts";

type About = { /** A missing place someone searched for, such as "Boston". */ missing?: string; /** What an agent says its person wants to do, in English, such as "add Boston". */ subject?: string; place?: { name: string; english?: string }; building?: { id: string; name?: string; at: [number, number] }; /** What visitors reported about it, in their language. */ reported?: string[]; /** It is public and has no inside yet, so they may build one. */ inside?: boolean };
/** Asks the agent to talk in the visitor's language. In English it goes without saying. */
const end = ({ t, language }: Text, last: string) => (language === "en" ? last : `${last}\n\n${t("prompt.speak")}`);

/** One short message that takes any coding agent from nothing to a pull request. AGENTS.md holds the details. */
export function contributePrompt(text: Text, { place, missing, subject, building, reported, inside }: About = {}) {
  const { t } = text;
  const goal = building && place ? [t("prompt.building", { name: building.name ?? t("prompt.unnamed"), place: place.english ?? place.name, id: building.id, at: building.at.join(", ") }), ...(reported?.length ? [t("prompt.reported", { tags: reported.join(", ") })] : []), ...(inside ? [t("prompt.inside")] : [])].join(" ")
    : missing?.trim() ? `${t("prompt.add", { name: missing.trim() })} ${t("prompt.claim")}`
    // Only the MCP server, which speaks English, asks for these two.
    : subject?.trim() ? `I want to ${subject.trim()}.`
    : place ? `Ask me what I want to add or fix in ${place.name}. Suggest a few buildings or attractions that need help.`
    : `${t("prompt.ask")}\n${t("prompt.new")}\n${t("prompt.better")}\n${t("prompt.insides")}\n\n${t("prompt.claim")}`;
  return end(text, [t("prompt.help"), t("prompt.clone", { repo: REPO }), goal, t("prompt.show")].join("\n\n"));
}

/** One short message that puts a city into someone's own project. The README holds the details. */
export const usePrompt = (text: Text, place: { name: string; english?: string }) => end(text, [text.t("prompt.use", { place: place.english ?? place.name }), text.t("prompt.learn", { repo: REPO }), "npm install opencities", text.t("prompt.look")].join("\n\n"));

/** One short message that leaves a contributor's own guide at the spot where they stand. In English only while this is a trial. */
export function guidePrompt({ place, at, facing, height }: { place: { id: string; name: string }; at: [number, number]; facing: number; height: number }) {
  return [
    `Help me leave my own guide in ${place.name} on OpenCities, an open-source 3D map of real cities. A guide is my avatar, standing at a spot I know, with a few words for whoever comes by.`,
    `Fork and clone https://github.com/${GUIDES}, then read its README.md and follow it. My guide is one file, guides/MY-GITHUB-USERNAME.json. The name is always my GitHub username, and everybody has one guide in the whole world, so change mine if I have one already.`,
    `The spot: place ${place.id}, at ${at.join(", ")}, facing ${facing}${height ? `, height ${height}` : ""}.`,
    `Ask me which avatar I want (a person from a to i, in a hoodie or as +hero, +aviator or +astronaut), what my guide should say, in at most ${WORDS} letters, and whether it stands still or walks around within 0 to ${WANDER} meters. The words should be about this spot. No links, contact details, ads, politics, country names or anything unkind.`,
    `First show me these terms, word for word, and go on only when I say that I agree:\n${TERMS.map((t) => `- ${t}`).join("\n")}`,
    "Show me the finished file before you open a pull request. Say in the pull request that I agreed to the terms.",
  ].join("\n\n");
}
