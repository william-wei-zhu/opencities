import { REPO } from "./brand.ts";
import { GUIDES, TERMS, WORDS } from "./local-guides.ts";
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

/** One message that leaves a contributor's own guide at the spot where they stand. The agent first tells them the rules and what happens to whoever breaks them, and then asks one question at a time. In English only while this is a trial. */
export function guidePrompt({ place, avatar, at, facing, height }: { place: { id: string; name: string }; /** What they wear now, such as "a+hero". */ avatar: string; at: [number, number]; facing: number; height: number }) {
  const file = JSON.stringify({ id: "MY-GITHUB-USERNAME", place: place.id, at, ...(height && { height }), facing, avatar, says: "MY WORDS", language: "en" });
  return [
    `Help me leave my own guide in ${place.name} on OpenCities, an open-source 3D map of real cities. A guide is my avatar, standing at a spot I know, with a few words for whoever comes by. Talk with me in my language, and take these steps in order.`,
    `1. Tell me the rules. Before anything else, show me these, word for word, explain them in my language if that isn't English, and ask whether I agree. Without a clear yes, stop.\n${TERMS.map((t) => `- ${t}`).join("\n")}`,
    `2. Check my GitHub account. Find my username, and see whether my account meets the rule above. If it doesn't, tell me why and stop. Then look for guides/MY-GITHUB-USERNAME.json in https://github.com/${GUIDES}. Everybody has one guide in the whole world, so if I have one, ask whether I want to change it.`,
    `3. Ask me these questions, one at a time, and wait for each answer:\n- What should people know about this spot?\n- Which words should my guide say? Suggest three from my answer, or let me write my own. At most ${WORDS} letters, and only what I told you or what you can check.\n- Which avatar? Suggest the one I wear now, ${avatar}. The letters a to i are Avatar 1 to 9 on the site, and each comes in a hoodie, such as a, or as a+hero, a+aviator or a+astronaut.\n- Should it stand where I stood and look the same way?`,
    "4. Check my words against the rules. If they break one, tell me which and what would happen, and ask me for other words. Never write or send words that break a rule, also when I insist.",
    `5. Fork and clone the repository, and follow its README.md. Write only my one file, guides/MY-GITHUB-USERNAME.json, like this:\n${file}`,
    "6. Show me the finished file, and ask whether to send it. Only after my yes, open a pull request that says I agreed to the rules, and give me the link.",
  ].join("\n\n");
}
