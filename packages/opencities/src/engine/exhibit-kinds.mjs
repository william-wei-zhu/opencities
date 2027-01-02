// Typical length and width in meters for a historic object mapped as a point.
// A museum vessel always needs its own outline, never a berth or a point.
export const SIZES = { tank: [6, 3], vehicle: [4.8, 2], aircraft: [12, 10], helicopter: [11, 9] };
export const afloat = (kind) => kind === "ship" || kind === "submarine" || kind === "carrier";

/** Only permanent exhibits. A military area, an aircraft stand and a mooring say nothing about what is there. */
export function exhibitKind(t) {
  if ((t.access && !/^(yes|public|permissive|customers)$/.test(t.access)) || (t.indoor && t.indoor !== "no") || t.level !== undefined ||
    (t.location && !/^(outdoor|outdoors|surface|overground|afloat)$/.test(t.location)) || t.covered === "yes" ||
    (t.tunnel && t.tunnel !== "no") || t.ruins === "yes" || t.demolished === "yes" || t.construction || t.proposed || t.abandoned === "yes") return;
  if (t.building === "hangar" || (t.aeroway === "hangar" && t.building === "yes")) return "hangar";
  if (t.military || t.landuse || t.aeroway || !/^(attraction|museum)$/.test(t.tourism)) return;
  if (t.historic === "ship") {
    const type = t["ship:type"];
    if (type === "submarine") return "submarine";
    if (type === "aircraft_carrier") return "carrier";
    if (/^(battleship|warship|destroyer|frigate|corvette|patrol_boat|torpedo_boat|gunboat|minesweeper|(light_|heavy_)?cruiser)$/.test(type)) return "ship";
    return;
  }
  if (t.building) return;
  if (t.historic === "aircraft") return (t["aircraft:type"] ?? t.aircraft) === "helicopter" ? "helicopter" : "aircraft";
  if (t.historic === "tank" || t.historic === "vehicle") return t.historic;
}
