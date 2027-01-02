import { readFileSync } from "node:fs";
import { groundFrom } from "../bridges.mjs";
import { project } from "../geo.mjs";
import { overturePieces } from "../overture.mjs";
import { speciesShape } from "../plants.mjs";
import { PORTUGAL, portugalGround } from "../portugal.mjs";
import { unmapped } from "../rio.mjs";

/** Over how many meters past Lisbon's own map the ground goes from that map's heights to the laser scan's. */
const FADE = 250;
/** The laser scan's ground, except where Lisbon's own map lies. Its heights come from a coarser source, about 4 m off, and streets and bridges on the two maps have to meet. */
async function ground(box, say) {
  const scan = await portugalGround(box, say), read = (name) => JSON.parse(readFileSync(new URL(`../../../../../places/pt/lisbon/${name}.json`, import.meta.url), "utf8"));
  const { center, reach } = read("place"), { hills } = read("scene"), at = groundFrom(hills), { to } = project(center);
  return (lat, lon) => {
    const own = scan(lat, lon), [x, y] = to({ lat, lon }), past = Math.max(Math.abs(x), Math.abs(y)) / 2 - reach;
    if (own === null || past >= FADE) return own;
    const t = Math.min(1, Math.max(0, past / FADE)), s = t * t * (3 - 2 * t);
    return own * s + (at([x, y]) + hills.low) * (1 - s);
  };
}

// The north-east of Lisbon along the Tagus: the grounds of Expo 98, with Moscavide, Portela and parts of Olivais and Sacavém. It is a second map of Lisbon, in examples/parque-das-nacoes.
export default {
  trees: {
    // Every treetop, so typical trees only fill woods that the scan doesn't reach, in the far west and north.
    measured: true,
    source: { name: "Câmara Municipal de Lisboa, Arvoredo", license: "CC0-1.0", url: "https://services.arcgis.com/1dSrzEWVQn5kHHyK/arcgis/rest/services/Ambiente_DMEVAE/FeatureServer/0", used: "Where the city's trees stand, and their species" },
    also: () => [{ name: "Direção-Geral do Território, LiDAR 2024", license: "CC BY 4.0", url: "https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/", used: "Heights of buildings and trees, and where other trees stand" }],
    read: ([s, w, n, e]) => {
      const { species, trees } = JSON.parse(readFileSync(new URL("./data/pt-parque-das-nacoes-trees.json", import.meta.url), "utf8")), shapes = species.map((name) => speciesShape(name)), out = [];
      for (let i = 0; i < trees.length; i += 4) {
        const lat = 38.7 + trees[i] / 1e5, lon = -9.2 + trees[i + 1] / 1e5;
        // 8 m is the usual height of the city's trees in the scan.
        if (lat > s && lat < n && lon > w && lon < e) out.push({ lat, lon, tall: trees[i + 2] / 10 || 8, shape: shapes[trees[i + 3]] });
      }
      return out;
    },
  },
  box: [38.745, -9.14, 38.807, -9.055], ground, groundSource: PORTUGAL, outlines: overturePieces, houses: unmapped,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints", license: "ODbL-1.0", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
