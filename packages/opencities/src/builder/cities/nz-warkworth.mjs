import { GROUND, SURFACE, WARKWORTH, warkworthBridges, warkworthGround, warkworthRoofs, warkworthTrees } from "../warkworth.mjs";

// Warkworth. The Mahurangi River cuts a valley through the town, and the usual spacing of ground heights would soften its banks, so the ground is kept closer together.
const MOST = 60_000;
// Roofs, trees and bridges come from the same scan, so they share one credit.
const SCAN = { ...SURFACE, used: "Heights, shapes and colors of roofs, positions and heights of trees, and heights of bridges" };
export default {
  box: WARKWORTH, ground: warkworthGround, whole: true, hilly: true, step: 16, groundSource: { ...GROUND, used: "Bare ground" },
  roofs: warkworthRoofs, bridges: warkworthBridges, joins: true, source: SCAN,
  // The scan knows where a tree stands and how tall it is, but not its species. Those come from OpenStreetMap.
  trees: { positionsOnly: true, whole: true, every: true, read: (box) => warkworthTrees(MOST)(box, console.log), source: SCAN }, mostTrees: MOST,
};
