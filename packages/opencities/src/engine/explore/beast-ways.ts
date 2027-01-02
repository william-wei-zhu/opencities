/**
 * How each wild animal lives: with whom, how fast, how near somebody may come and when it is awake.
 * The numbers are typical ones for its kind, not counts from one park. Nobody hunts anybody here: hunters only wander, rest and keep away from the others.
 */
export type Way = {
  /** `herd` grazes together with one on the lookout, `pack` travels in a line, `family` stays close, `troop` sits and forages, `shore` rests beside the water, and `alone` keeps to itself. */
  way: "herd" | "pack" | "family" | "troop" | "shore" | "alone";
  /** The fewest and the most in a group. */ many: [number, number];
  /** Meters at which it goes away from somebody who walks. Animals of a park know people, so this is less than elsewhere. */ shy: number;
  /** Meters per second. */ walk: number; run: number;
  /** When it is awake. The others are asleep. */ out: "day" | "night" | "both";
  /** Meters between two of them. */ apart: number;
  /** The share of males, whose antlers or tusks show, and of young ones. */ males: number; young: number;
  /** It lives from other animals, which keep their distance. */ hunter?: boolean;
  /** It goes away at a walk, because it fears nobody. */ calm?: boolean;
  /** Where it likes to be. */ likes?: "slopes" | "woods" | "open";
  /** How it rests. */ rests: "lie" | "sit" | "stand";
  /** It eats from the ground for a long time, and doesn't only sniff there. */ grazes?: boolean;
};
const SORTS: Record<Way["way"], Omit<Way, "many">> = {
  herd: { way: "herd", shy: 25, walk: 1.1, run: 11, out: "both", apart: 5, males: 0.15, young: 0.2, rests: "lie", grazes: true },
  pack: { way: "pack", shy: 45, walk: 1.7, run: 10, out: "both", apart: 3, males: 0.5, young: 0, rests: "lie", hunter: true, likes: "woods" },
  family: { way: "family", shy: 14, walk: 1.2, run: 5, out: "both", apart: 5, males: 0.15, young: 0.35, rests: "stand", grazes: true, calm: true },
  troop: { way: "troop", shy: 9, walk: 0.9, run: 6, out: "day", apart: 2.4, males: 0.3, young: 0.3, rests: "sit", grazes: true, likes: "woods" },
  shore: { way: "shore", shy: 7, walk: 0.35, run: 1.4, out: "both", apart: 1.8, males: 0.5, young: 0.15, rests: "stand" },
  alone: { way: "alone", shy: 25, walk: 0.9, run: 9, out: "both", apart: 4, males: 0.5, young: 0, rests: "lie" },
};
const as = (way: Way["way"], from: number, to: number, more: Partial<Way> = {}): Way => ({ ...SORTS[way], many: [from, to], ...more });
const cat = (more: Partial<Way> = {}) => as("alone", 1, 1, { hunter: true, shy: 50, walk: 1, run: 13, likes: "woods", ...more });
/** A bear walks alone, and eats plants most of the day. */
const bear = (more: Partial<Way> = {}) => as("alone", 1, 1, { hunter: true, calm: true, shy: 35, walk: 1, run: 9, grazes: true, likes: "woods", ...more });
/** A deer or goat that is seen alone or with one or two others. */
const few = (from: number, to: number, more: Partial<Way> = {}) => as("alone", from, to, { grazes: true, young: 0.15, ...more });

export const WAYS: Record<string, Way> = {
  "elk": as("herd", 8, 16, { likes: "open" }), "red-deer": as("herd", 7, 15), "mule-deer": as("herd", 3, 7, { shy: 19 }), "sika-deer": as("herd", 4, 9, { shy: 19 }), "chital": as("herd", 12, 24, { likes: "open" }), "fallow-deer": as("herd", 5, 12, { shy: 20 }), "dorcas-gazelle": as("herd", 3, 7, { shy: 28, run: 14, likes: "open", apart: 6, males: 0.4 }), "reindeer": as("herd", 12, 24, { males: 0.5, likes: "open" }),
  "roe-deer": few(1, 3), "sambar": few(1, 3, { likes: "woods" }), "muntjac": few(1, 1, { likes: "woods", run: 7 }), "musk-deer": few(1, 1, { likes: "woods", run: 8 }), "moose": few(1, 2, { calm: true, shy: 24, walk: 1.2 }),
  "swamp-deer": as("herd", 8, 18, { males: 0.3, likes: "open" }), "huemul": few(2, 4, { calm: true, shy: 16, run: 8, likes: "slopes", apart: 6 }), "guanaco": as("herd", 6, 12, { shy: 20, run: 14, out: "day", likes: "open", males: 0.1, young: 0.25 }),
  "bighorn": as("herd", 6, 12, { likes: "slopes", shy: 24, run: 9 }), "chamois": as("herd", 7, 15, { likes: "slopes" }), "ibex": as("herd", 6, 14, { likes: "slopes", shy: 18, run: 8 }), "nubian-ibex": as("herd", 5, 10, { likes: "slopes", shy: 24, run: 8 }), "tahr": as("herd", 7, 16, { likes: "slopes", run: 8 }),
  "goral": few(2, 5, { likes: "slopes", run: 8, apart: 6 }), "serow": few(1, 1, { likes: "slopes", run: 7 }),
  "bharal": as("herd", 7, 16, { likes: "slopes", shy: 24, run: 8, out: "day", males: 0.4 }),
  "gaur": as("herd", 6, 11, { calm: true, shy: 30, run: 8, apart: 6 }), "exmoor-pony": as("herd", 5, 12, { calm: true, shy: 10, run: 9, out: "both", rests: "stand", likes: "open", young: 0.15 }),
  "rhino": few(1, 2, { calm: true, shy: 22, walk: 1, run: 7, males: 0.5, young: 0, likes: "open", apart: 7 }), "elephant": as("family", 5, 9), "tapir": few(1, 1, { out: "night", likes: "woods", run: 6 }),
  "wild-boar": as("herd", 4, 9, { apart: 2.6, run: 8, likes: "woods", young: 0.45, out: "night" }), "javelina": as("herd", 6, 12, { apart: 2.2, run: 7, shy: 18, young: 0.15 }),
  "grizzly": bear({ likes: "open" }), "black-bear": bear({ shy: 28 }), "asian-black-bear": bear({ out: "night" }), "sloth-bear": bear(), "sun-bear": bear({ shy: 26 }),
  "tiger": cat({ calm: true }), "snow-leopard": cat({ likes: "slopes" }), "lynx": cat(), "bobcat": cat({ shy: 38 }), "mountain-lion": cat({ likes: "slopes" }),
  "wolf": as("pack", 4, 8), "dhole": as("pack", 6, 12, { out: "day" }), "coyote": as("alone", 1, 2, { hunter: true, shy: 32, walk: 1.4, run: 11 }), "hyena": as("alone", 1, 2, { hunter: true, shy: 40, walk: 1.3, out: "night" }),
  "red-fox": as("alone", 1, 1, { shy: 24, walk: 1.2 }), "wolverine": as("alone", 1, 1, { shy: 40, walk: 1.2, run: 8 }),
  "culpeo": as("alone", 1, 1, { shy: 20, walk: 1.2 }), "rhea": as("herd", 5, 14, { shy: 24, walk: 1, run: 14, out: "day", likes: "open", males: 0.5, apart: 4, rests: "stand" }),
  "macaque": as("troop", 10, 20), "long-tailed-macaque": as("troop", 10, 20, { shy: 6 }), "stump-tailed-macaque": as("troop", 9, 18), "langur": as("troop", 8, 16, { shy: 12, run: 8 }), "dusky-langur": as("troop", 6, 14, { shy: 12, run: 7 }),
  "fur-seal": as("shore", 6, 14, { apart: 2.6 }), "tawaki": as("shore", 2, 5, { shy: 9 }), "takahe": as("alone", 2, 3, { shy: 7, walk: 0.6, run: 3.5, out: "day", apart: 2, young: 0.25, rests: "stand", grazes: true, likes: "open" }),
  "water-monitor": as("shore", 1, 2, { shy: 12, walk: 0.5, run: 4, out: "day", apart: 6, rests: "lie" }),
};
/** The most animals on a map at one time, and on a phone. */
export const MOST = 100, FEW = 45;
