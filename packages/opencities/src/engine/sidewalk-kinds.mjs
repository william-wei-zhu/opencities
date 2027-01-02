/** What a sidewalk can be paved with, in every city. `lay` in `sidewalk-shaders.ts` draws each `pattern`. Colors run from the darkest stone to the lightest, then the joint, then a second stone where a pattern has one.
 * `size` is how far a stone reaches across the sidewalk and along it, in meters. Sizes and colors without a source below are estimates.
 * @typedef {{ pattern: string; size: [number, number]; joint: number; colors: string[]; shift?: number; vary?: [number, number]; turn?: number }} Kind */
/** @type {Record<string, Kind | null>} */
export const KINDS = {
  /** The drawing for a place whose usual paving nobody has looked up yet. */
  slabs: null,
  concrete: { pattern: "poured", size: [1.5, 1.5], joint: 0.012, colors: ["#a3a19b", "#b9b6ae", "#76746f"] },
  asphalt: { pattern: "asphalt", size: [1, 1], joint: 0, colors: ["#62625f", "#777672", "#62625f"] },
  // 600 mm courses of varying length: https://democracy.cityoflondon.gov.uk/documents/s193195/231026%20CITY%20PR%20TOOLKIT-FINAL%20DRAFT%20markup.pdf
  flagstones: { pattern: "rows", size: [0.85, 0.6], joint: 0.007, vary: [0.6, 0], shift: 0.5, colors: ["#a3957c", "#c2b59b", "#6b6354"] },
  granite: { pattern: "rows", size: [0.36, 0.17], joint: 0.007, vary: [0.6, 0.35], shift: 0.5, colors: ["#8d877c", "#b5ac9b", "#4c4a45"] },
  bricks: { pattern: "rows", size: [0.2, 0.1], joint: 0.004, shift: 0.5, colors: ["#7c4336", "#a5604b", "#55463d"] },
  herringbone: { pattern: "herringbone", size: [0.2, 0.1], joint: 0.004, turn: 45, colors: ["#74443a", "#99604f", "#4f423b"] },
  tiles: { pattern: "rows", size: [0.3, 0.3], joint: 0.004, shift: 0.5, colors: ["#8f908d", "#a6a6a1", "#5f605d"] },
  zigzag: { pattern: "zigzag", size: [0.225, 0.1125], joint: 0.004, shift: 0.5, colors: ["#8f8882", "#aaa29a", "#5c5852", "#a0604f"] },
  blocks: { pattern: "rows", size: [0.2, 0.1], joint: 0.003, shift: 0.5, colors: ["#8d8479", "#bcb2a4", "#6b665e"] },
  setts: { pattern: "rows", size: [0.1, 0.1], joint: 0.007, vary: [0.35, 0.15], shift: 0.5, colors: ["#6f6f70", "#a19d96", "#474645"] },
  arcs: { pattern: "arcs", size: [0.1, 0.1], joint: 0.007, colors: ["#5f6062", "#908d88", "#3f3f3e"] },
  mosaic: { pattern: "rows", size: [0.055, 0.055], joint: 0.004, vary: [0.5, 0.3], shift: 0.5, turn: 45, colors: ["#bdb8ab", "#dcd7ca", "#8d887b"] },
  waves: { pattern: "waves", size: [0.055, 0.055], joint: 0.004, vary: [0.5, 0.3], shift: 0.5, turn: 45, colors: ["#c4bfb2", "#dfdacd", "#8d887b", "#36373a"] },
  // Two colors, mostly blue and white: https://prague.eu/cs/dlazba/
  checks: { pattern: "checks", size: [0.06, 0.06], joint: 0.004, vary: [0.25, 0.1], shift: 0, colors: ["#b9b6ae", "#d5d2c9", "#76746d", "#6a7079"] },
  // Slabs about a meter wide with small limestone on both sides: https://www.berliner-mieterverein.de/?p=17074
  "slabs-and-mosaic": { pattern: "path", size: [1, 1], joint: 0.007, colors: ["#8f8d88", "#aaa7a0", "#55534e", "#807e78"] },
  // Slabs of 0.80 by 0.625 m between rows of granite setts: https://www.kk.dk/borger/parkering-trafik-og-veje/trafik-og-veje/vejgenopretning-i-koebenhavn
  "slabs-and-setts": { pattern: "lanes", size: [0.8, 0.625], joint: 0.006, colors: ["#9b9a96", "#b1afa9", "#5b5a56", "#6f6e6d"] },
  flowers: { pattern: "flowers", size: [0.2, 0.2], joint: 0.003, shift: 0, colors: ["#8e8c87", "#a4a19a", "#64625d"] },
  // 20 cm, with round grooves: https://buenosaires.gob.ar/gcaba_historico/desarrollourbano/manualdedisenourbano/materiales/pavimentos-de-piezas/mosaicos-ranurados
  grooves: { pattern: "grooves", size: [0.2, 0.2], joint: 0.003, shift: 0, colors: ["#aa9f83", "#c4b999", "#7a7261"] },
  // 40 cm concrete tiles with squares pressed into them, in brown or red: https://yotathai.com/unit-materials/9/9-137
  squares: { pattern: "squares", size: [0.4, 0.4], joint: 0.004, shift: 0, colors: ["#8c7468", "#a88d7e", "#5f5048"] },
  hexagons: { pattern: "hexagons", size: [0.2, 0.2], joint: 0.004, colors: ["#5d5e5e", "#737370", "#3f3f3e"] },
};

/** The usual paving of a country or of one place, on its wide streets and on the others. A place comes before its country. What a city says itself is linked, and the rest is typical, like the sidewalks themselves. Real sidewalks change from house to house.
 * @type {Record<string, [main: string, side: string]>} */
export const USUAL = {
  // Concrete is New York's standard: https://www.nycstreetdesign.info/node/590 and Minneapolis's: https://sdg.minneapolismn.gov/design-guidance/sidewalks/sidewalk-surface-design
  us: ["concrete", "concrete"], ca: ["concrete", "concrete"],
  // York stone, granite and asphalt are the City's three materials, in the toolkit linked above.
  "gb/london": ["flagstones", "asphalt"],
  // Concrete slabs and asphalt are the two common ones: https://barnet.moderngov.co.uk/documents/s33286/Highway%20Maintenance%20Proposed%20Footway%20Treatment%20Types.pdf
  gb: ["slabs", "asphalt"],
  fr: ["asphalt", "asphalt"],
  // https://openresearch.amsterdam/image/2019/11/25/handboek_rood.pdf
  nl: ["tiles", "tiles"], "nl/amsterdam": ["herringbone", "tiles"],
  "de/berlin": ["slabs-and-mosaic", "slabs-and-mosaic"],
  "dk/copenhagen": ["slabs-and-setts", "slabs-and-setts"],
  "cz/prague": ["checks", "checks"],
  // https://pmc.ncbi.nlm.nih.gov/articles/PMC9420186
  pt: ["mosaic", "mosaic"], "br/rio-de-janeiro": ["mosaic", "mosaic"],
  "es/barcelona": ["flowers", "flowers"],
  ar: ["grooves", "grooves"],
  // Thick granite without concrete below, since 2011: https://www.heraldk.com/article/2026033114102541781
  "kr/seoul": ["granite", "blocks"], kr: ["blocks", "blocks"],
  jp: ["blocks", "blocks"], tw: ["blocks", "blocks"],
  // Most of Mumbai's sidewalks were redone in paver blocks: https://www.freepressjournal.in/mumbai/paver-blocks-gets-the-boot-in-mumbais-footpath-redesign
  in: ["zigzag", "zigzag"],
  // Government price lists count sidewalks in these tiles, linked above.
  th: ["squares", "squares"],
  // Guesses that no page here backs up. A likely kind is closer to the real place than the same slabs everywhere, so replace one as soon as you find a source (Andy, December 31, 2026).
  at: ["asphalt", "asphalt"], ch: ["asphalt", "asphalt"], fi: ["asphalt", "asphalt"], hu: ["asphalt", "asphalt"], it: ["asphalt", "asphalt"], nz: ["asphalt", "asphalt"], sk: ["asphalt", "asphalt"],
  au: ["concrete", "concrete"], bb: ["concrete", "concrete"], cu: ["concrete", "concrete"], ie: ["concrete", "concrete"], mf: ["concrete", "concrete"], mx: ["concrete", "concrete"], ph: ["concrete", "concrete"], sg: ["concrete", "concrete"], to: ["concrete", "concrete"],
  be: ["tiles", "tiles"], de: ["tiles", "tiles"], eg: ["tiles", "tiles"], es: ["tiles", "tiles"], jo: ["tiles", "tiles"], ma: ["tiles", "tiles"], vn: ["tiles", "tiles"],
  ae: ["blocks", "blocks"], cn: ["blocks", "blocks"], et: ["blocks", "blocks"], hk: ["blocks", "blocks"], id: ["blocks", "blocks"], il: ["blocks", "blocks"], iq: ["blocks", "blocks"], ir: ["blocks", "blocks"], kz: ["blocks", "blocks"], my: ["blocks", "blocks"], ng: ["blocks", "blocks"], qa: ["blocks", "blocks"], rw: ["blocks", "blocks"], tr: ["blocks", "blocks"], uz: ["blocks", "blocks"], za: ["blocks", "blocks"], ee: ["blocks", "blocks"], lt: ["blocks", "blocks"], lv: ["blocks", "blocks"],
  np: ["zigzag", "zigzag"], pk: ["zigzag", "zigzag"],
  cl: ["grooves", "grooves"],
  br: ["mosaic", "mosaic"],
  pl: ["tiles", "blocks"], se: ["tiles", "asphalt"],
};

/** What a place's wide streets and its other streets are paved with. `sidewalks` in place.json comes first.
 * @param {{ id?: string; sidewalks?: string | string[] }} place @returns {[main: string, side: string]} */
export function sidewalksOf({ id = "", sidewalks }) {
  const own = typeof sidewalks === "string" ? [sidewalks, sidewalks] : sidewalks;
  const [main, side] = own ?? USUAL[id] ?? USUAL[id.split("/")[0]] ?? ["slabs", "slabs"];
  return [main, side];
}
