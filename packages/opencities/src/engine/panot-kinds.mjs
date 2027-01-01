// Which pavement tiles a place is known for, and on which stretches. A street that isn't here keeps
// the generic pavers, because no open dataset records the tile design street by street: every entry
// below is a stretch a city source names, with that source. This says what the tiles on a stretch
// look like, never that every metre of a named street has them.

/** What a sidewalk is paved with. "generic" is the ordinary large paver every place gets. */
export const KINDS = ["generic", "flor", "quatre-pastilles", "diagonal"];

/** Places with tiles of their own. `street` must match the whole name the map gives the road.
 * `stretch` is the two ends of the documented part, latitude and longitude, and `within` how far
 * from that line a road's middle may be and still count, for wide avenues and their side roads.
 * @type {Record<string, { kind: string, street: RegExp, stretch?: [number, number][], within?: number, source: string }[]>} */
export const PAVED = {
  "es/barcelona": [
    {
      kind: "diagonal",
      street: /^Avinguda Diagonal( \(lateral.*\))?$/,
      // The leaf panot of the 2014 Diagonal reform, from Plaça de Francesc Macià to the
      // Passeig de Gràcia. Four 20 cm tiles make one plane-tree leaf. The rest of the
      // avenue is not claimed: sources only document the reformed stretch.
      stretch: [[41.3927447, 2.1445005], [41.3965752, 2.1589052]],
      within: 90,
      source: "https://ajuntament.barcelona.cat/premsa/2014/10/08/comenca-la-instal%c2%b7lacio-del-nou-panot-diagonal/",
    },
    {
      kind: "flor",
      street: /^Carrer de Fernando Poo$/,
      // The city mosaic inventory records four-petal flor panots, 20 x 20 cm, on this street.
      source: "https://ajuntament.barcelona.cat/arqueologiabarcelona/mosaics/mosaic/carrer-de-fernando-poo/",
    },
    {
      kind: "flor",
      street: /^Carrer de Judea$/,
      // Numbers 1 to 7 were repaved in flor panot in 2022; the street is short and the
      // documented part is most of it.
      stretch: [[41.4247305, 2.1403927], [41.4247305, 2.1403927]],
      within: 70,
      source: "https://ajuntament.barcelona.cat/horta-guinardo/ca/noticia/arranjament-de-vorera-al-carrer-de-judea-1227004",
    },
    {
      kind: "flor",
      street: /^Passeig de la Mare de Déu del Coll$/,
      // Numbers 111 to 127 were repaved in flor panot in 2022, like the rest of that part.
      stretch: [[41.4214908, 2.1501889], [41.4214908, 2.1501889]],
      within: 70,
      source: "https://ajuntament.barcelona.cat/horta-guinardo/es/noticia/obras-de-arreglo-de-acera-en-el-paseo-de-la-mare-de-deu-del-coll-1236226",
    },
    {
      kind: "quatre-pastilles",
      street: /^Carrer de Béjar$/,
      // Both sidewalks between Creu Coberta and Consell de Cent were paved in quatre
      // pastilles, the most widespread of the 1906 designs.
      stretch: [[41.3774193, 2.145083], [41.3752401, 2.1464762]],
      within: 45,
      source: "https://ajuntament.barcelona.cat/premsa/2014/01/31/lajuntament-amplia-les-voreres-del-carrer-bejar-en-el-tram-entre-creu-coberta-i-consell-de-cent-al-barri-dhostafrancs/",
    },
  ],
};

/** @param {[number, number] | undefined} at @param {[number, number][] | undefined} stretch @param {number} within */
const nearStretch = (at, stretch, within) => {
  if (!stretch) return true;
  if (!at) return false;
  // Meters east and north of the first end, near enough at city scale.
  /** @param {[number, number]} p */
  const east = (p) => (p[1] - stretch[0][1]) * 111320 * Math.cos((stretch[0][0] * Math.PI) / 180);
  /** @param {[number, number]} p */
  const north = (p) => (p[0] - stretch[0][0]) * 111320;
  const [ax, ay, bx, by] = [0, 0, east(stretch[1]), north(stretch[1])];
  const [x, y] = [east(at), north(at)];
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
  return Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))) <= within;
};

/** The kind of tile on a street of a place at a spot, or "generic" when nothing is documented.
 * @param {string} place @param {string | undefined} street @param {[number, number] | undefined} at @returns {string} */
export const kindOf = (place, street, at) =>
  PAVED[place]?.find((entry) => street && entry.street.test(street) && nearStretch(at, entry.stretch, entry.within ?? 60))?.kind ?? "generic";
