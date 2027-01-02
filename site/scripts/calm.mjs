import { quiet } from "../../packages/opencities/src/engine/explore/pet-rules.ts";

/** The buildings of a place where no pet can stay: private homes, where people pray, mourn or are ill, and what has no wall to stand at, such as a bridge. `files` are its contributed files. What one file of a building says counts for all of its files, as when only its 3D model is called a temple. */
export const calmIn = (place, facts, files) => new Set([
  ...(place.private ?? []),
  ...(place.landmarks ?? []).filter((l) => l.shape).map((l) => l.id),
  // The tower of a bridge mostly stands in the water.
  ...files.filter(({ kind, x }) => kind === "buildings" && /\bbridge\b.*\btower\b/i.test(x.name ?? "")).map(({ x }) => x.id),
  ...files.filter(({ kind, x }) => (kind === "buildings" || kind === "models") && (x.open || x.road || quiet({ use: facts[x.building ?? x.id]?.use, name: `${x.name ?? ""} / ${facts[x.building ?? x.id]?.name ?? ""}` }))).map(({ x }) => x.building ?? x.id),
]);
