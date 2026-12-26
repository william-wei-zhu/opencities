import { EA, englandGround, englandRoofs, englandTrees } from "../england.mjs";

/** The masts of a tall ship at the quay of the Royal Albert Dock looked like four trees of 22 m to the laser. */
const MASTS = [53.4007, -2.9921, 53.4011, -2.9917];
const trees = async (box) => (await englandTrees(box)).filter((t) => !(t.lat > MASTS[0] && t.lon > MASTS[1] && t.lat < MASTS[2] && t.lon < MASTS[3]));

// Liverpool. Every roof and tree is measured. A sandstone ridge climbs from the docks to Everton and Edge Hill, so the ground heights are kept. Mappers drew 143,000 buildings here, most of them single houses in terraces.
export default {
  box: [53.33, -3.11, 53.49, -2.8], ground: englandGround, whole: true, hilly: true, joins: true, roofs: englandRoofs,
  source: { ...EA, used: "Ground heights, and heights and shapes of roofs" },
  trees: { source: { ...EA, used: "Positions and heights of trees" }, read: trees },
};
