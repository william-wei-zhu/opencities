import PROFILES from "./bird-habitat.json" with { type: "json" };
import { LOOKS } from "./bird-looks.ts";
import { habitOf, pick } from "./bird-ways.ts";
import type { Habitat } from "./habitat.ts";

export type BirdWeight = readonly [id: string, seen: number];
type Profile = { habitat: string; lifestyle: string; weights: Record<Habitat, number> };

const profiles = PROFILES as Record<string, Profile>;
const WATER = new Set(["Wetland", "Riverine", "Coastal", "Marine"]);

/** How well a bird fits a habitat, from its AVONET profile. Unknown kinds keep a middle weight so a list never goes empty by itself. */
export function fitOf(id: string, habitat: Habitat) {
  return profiles[id]?.weights[habitat] ?? 0.35;
}

export function waterBird(id: string) {
  const profile = profiles[id];
  if (!profile) return false;
  return WATER.has(profile.habitat) || profile.lifestyle === "Aquatic";
}

/** The place list, weighed for the habitat. If nothing fits, the whole list stays, so a place never goes silent. */
export function weigh(list: readonly BirdWeight[], habitat: Habitat, wet: boolean) {
  const kept = list.flatMap(([id, seen]) => {
    if (!wet && waterBird(id) && habitat !== "water") return [];
    // Beside water, a water bird is weighed as a water bird, even if the bank itself is a park or a wood.
    const fit = wet && waterBird(id) ? Math.max(fitOf(id, habitat), fitOf(id, "water")) : fitOf(id, habitat);
    return fit >= 0.08 ? [[id, seen * fit] as BirdWeight] : [];
  });
  return kept.length ? kept : [...list];
}

const crowd = (id: string) => {
  const way = id === "chicken" ? "chicken" : LOOKS[id]?.way;
  if (!way) return false;
  const habit = habitOf(id, way);
  return habit.many[1] > 2 && (habit.seats.ground ?? 0) + (habit.seats.lawn ?? 0) > (habit.seats.tree ?? 0) && habit.many[0] > 0;
};

/**
 * One flock choice. Downtown keeps today's rule: three of every four land flocks come from the ground crowds.
 * Woods use the habitat weights and almost never those crowds, so single birds and pairs are what turn up.
 */
export function chooseFlock(list: readonly BirdWeight[], habitat: Habitat, turn: number, wet: boolean, swimmers: readonly BirdWeight[], chance = Math.random) {
  if (!list.length) return undefined;
  if (habitat === "town") {
    const crowds = list.filter(([id]) => crowd(id));
    const fit = turn === 1 && wet ? swimmers : turn < 3 ? crowds : [];
    return pick(fit.length ? fit : list, chance);
  }
  const weighed = weigh(list, habitat, wet);
  if (habitat === "water" && wet && turn === 1 && swimmers.length) return pick(weigh(swimmers, "water", true), chance);
  if ((habitat === "park" || habitat === "farm" || habitat === "grass") && turn === 0) {
    const crowds = weighed.filter(([id]) => crowd(id));
    if (crowds.length) return pick(crowds, chance);
  }
  return pick(weighed, chance);
}

export const habitats = ["town", "park", "grass", "forest", "water", "farm"] as const;
