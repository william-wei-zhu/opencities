// The Túnel de Can Bellet in Sant Cugat del Vallès, which leads from Plaça dels Arreus under a hill to the roundabout at Avinguda d'Europa.
// It also closes the roundabout at Carrer d'Alfons d'Aragó, north of Volpelleres station, where the railway passes under the whole of it, and lays Plaça de Cerdanyola over Avinguda de les Roquetes.
// Run with: node site/scripts/art/sant-cugat-del-valles-tunnels.mjs. It can run again at any time, and has to after `npm run new` and `npm run roads`, which leave tunnels out.
// It changes `decks` and `oneWay` in scene.json and `tunnels` in place.json. The ground at both mouths comes from `mouths` in `builder/cities/es-sant-cugat-del-valles.mjs`.
// Both roads are OpenStreetMap's (w124127067 and w124124530). Their heights at the mouths are the map's own ground, from the ICGC laser scan. Between them the road is an estimate: the hill is hardly higher than the walls that the viewer draws, so the road dips until its ceiling is under the ground.
import { readFileSync, writeFileSync } from "node:fs";
import { CUTTINGS } from "../../../packages/opencities/src/builder/cities/es-sant-cugat-del-valles.mjs";
import { METERS } from "../../../packages/opencities/src/builder/geo.mjs";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";

const { round, hypot, cos, min, max, PI } = Math, folder = new URL("../../../places/es/sant-cugat-del-valles/", import.meta.url).pathname;
const scene = JSON.parse(readFileSync(`${folder}scene.json`, "utf8")), place = JSON.parse(readFileSync(`${folder}place.json`, "utf8"));
const [LAT, LON] = place.center, KX = METERS * cos((LAT * PI) / 180), at = ([lat, lon]) => [(lon - LON) * KX, (lat - LAT) * METERS], under = groundOf(scene.hills), ground = ([x, y]) => under(x, -y);
/** Each road from south to north. */
const ROADS = [
  [[41.481329, 2.06689], [41.481392, 2.066776], [41.48154, 2.066519], [41.481705, 2.066282], [41.482067, 2.065843], [41.482094, 2.065815], [41.48242, 2.065483], [41.482637, 2.065292], [41.482854, 2.065135], [41.483075, 2.064979], [41.483214, 2.064899]],
  [[41.481412, 2.066978], [41.481476, 2.066861], [41.481621, 2.06661], [41.48178, 2.066383], [41.482135, 2.065952], [41.482482, 2.065599], [41.482692, 2.065414], [41.482904, 2.065259], [41.483121, 2.065107], [41.483303, 2.064982]],
].map((l) => l.map(at));
const WIDE = 9, WALL = 21.5, SHARES = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 1], ROOF = 8, STEEPEST = 0.07;
/** The spot at a share of a line's length. */
const along = (l, share) => { const parts = l.slice(1).map((b, i) => hypot(b[0] - l[i][0], b[1] - l[i][1])); let left = share * parts.reduce((a, b) => a + b, 0); for (const [i, d] of parts.entries()) { if (left <= d || i === parts.length - 1) return [0, 1].map((k) => l[i][k] + ((l[i + 1][k] - l[i][k]) * left) / d); left -= d; } };
const past = (a, b, far) => { const d = hypot(a[0] - b[0], a[1] - b[1]); return [0, 1].map((k) => a[k] + ((a[k] - b[k]) * far) / d); };
const middle = (share) => { const [p, q] = ROADS.map((l) => along(l, share)); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };

const ends = [0, 1].map((share) => { const ups = ROADS.map((l) => ground(along(l, share))); return ups.reduce((a, b) => a + b, 0) / ups.length; });
/** The lowest ground over the tunnel between two shares of its length, from wall to wall. */
const lowest = (from, to) => { let low = Infinity; for (let s = from; s <= to + 1e-9; s += (to - from) / 6) { const [p, q] = ROADS.map((l) => along(l, s)), m = middle(s), d = hypot(p[0] - q[0], p[1] - q[1]); for (let w = -12; w <= 12; w += 2) low = min(low, ground([m[0] + ((p[0] - q[0]) * w) / d, m[1] + ((p[1] - q[1]) * w) / d])); } return low; };
const LONG = ROADS[0].slice(1).reduce((sum, b, i) => sum + hypot(b[0] - ROADS[0][i][0], b[1] - ROADS[0][i][1]), 0);
const floors = SHARES.map((s, i) => { const even = ends[0] + (ends[1] - ends[0]) * s; if (!i || i === SHARES.length - 1) return even; return max(min(even, lowest(SHARES[i - 1] || 0.05, min(SHARES[i + 1], 0.95)) - ROOF), ends[0] - STEEPEST * s * LONG, ends[1] - STEEPEST * (1 - s) * LONG); });
const floor = (share) => { const i = max(1, SHARES.findIndex((s) => s >= share - 1e-9)), [a, b] = [SHARES[i - 1], SHARES[i]]; return floors[i - 1] + ((floors[i] - floors[i - 1]) * (share - a)) / (b - a); };
for (const [side, road] of ROADS.entries()) {
  // Traffic keeps right: the western road comes from the north, and the eastern one goes there.
  const line = SHARES.flatMap((s, i) => (i ? [(SHARES[i - 1] + s) / 2, s] : [s])).map((s) => [...along(road, s), floor(s) + 0.1]), south = past(line[0], line[1], 1.5), north = past(line.at(-1), line.at(-2), 1.5);
  const whole = [[...south, min(ground(south), ends[0]) - 0.05], ...line, [...north, min(ground(north), ends[1]) - 0.05]]; if (!side) whole.reverse();
  const deck = [WIDE, ...whole.flatMap((p) => [round(p[0] * 2), round(p[1] * 2), round(p[2] * 20) / 10])], near = (d, n) => hypot(d.at(n) - deck.at(n), d.at(n + 1) - deck.at(n + 1)) < 8;
  const old = scene.decks.findIndex((d) => near(d, 1) && near(d, -3)), k = old < 0 ? scene.decks.length : old;
  scene.decks[k] = deck;
  if (!scene.oneWay.decks.includes(k)) scene.oneWay.decks.push(k);
}
// The tunnel bends, so its walls are straight pieces one after the other.
const spot = (share) => { const [x, y] = middle(share); return [round((LAT + y / METERS) * 1e6) / 1e6, round((LON + x / KX) * 1e6) / 1e6, round((floor(share) + scene.hills.low) * 100) / 100]; };
const own = SHARES.slice(1).map((s, i) => ({ from: spot(SHARES[i]), to: spot(s), levels: [0], width: WALL, approach: 3 }));

// The railway runs under the whole roundabout (w127553323 and w127553325), not under two bridges. The laser scan sees one lid over it, 30 m long, 7 m above the tracks.
// Two strips of road, the island between them and the footway (w1597695202) make the lid. A road is drawn 0.8 m wider on each side, so the strips just touch. Strips side by side have no wall between them. Which part is paved is an estimate.
const LID = [[6, 1112.9], [12.4, 1122.9, "walk"], [6, 1132.9], [3.6, 1138.5, "walk"]], WEST = [-293, 125.3], EAST = [-243, 124.5];
scene.deckPaths ??= {};
for (const [wide, north, kind] of LID) {
  const lid = (i) => i >= 0 && hypot(scene.decks[i][1] / 2 - WEST[0], scene.decks[i][2] / 2 - north) < 1, deck = [wide, ...[WEST, EAST].flatMap(([x, up]) => [round(x * 2), round(north * 2), round(up * 20) / 10])];
  let k = scene.decks.findIndex((_, i) => lid(i)); if (k < 0) k = scene.decks.length;
  scene.decks[k] = deck;
  if (kind) scene.deckPaths[k] = kind;
}
// Walls and a ceiling along the middle of the two tracks (w294580265 and w294580293). They start a little lower, so the ceiling stays under the lid.
const track = [[41.48218, 2.072445], [41.48257, 2.072325]].map(at), onTrack = (north) => { const s = (north - track[0][1]) / (track[1][1] - track[0][1]); return [track[0][0] + (track[1][0] - track[0][0]) * s, north]; };
const ending = (north) => { const [x, y] = onTrack(north); return [round((LAT + y / METERS) * 1e6) / 1e6, round((LON + x / KX) * 1e6) / 1e6, round((ground([x, y]) - 0.8 + scene.hills.low) * 100) / 100]; };
place.tunnels = [...own, { from: ending(1109.9), to: ending(1140.3), levels: [0], width: 12, approach: 2 }];
console.log(`The tracks under the roundabout lie at ${[1109.9, 1125, 1140.3].map((n) => ground(onTrack(n)).toFixed(1)).join(", ")} m, and its lid at ${EAST[1]} to ${WEST[1]} m.`);

// Avinguda de les Roquetes runs in a cutting under Plaça de Cerdanyola, which crosses it on two lids and is open in the middle. The laser scan shows where each lid starts and ends, and how high it is.
// The ground of the cutting comes from `CUTTINGS` in the city's file.
const RING = [1742.8, 541], DIP = [[41.477995, 2.09539], [41.47615, 2.097639]].map(at), DX = DIP[1][0] - DIP[0][0], DY = DIP[1][1] - DIP[0][1], DLONG = hypot(DX, DY), [ux, uy] = [DX / DLONG, DY / DLONG];
/** A spot so many meters from the middle of the roundabout along the avenue, and so many beside it. */
const beside = (far, side) => [RING[0] + ux * far - uy * side, RING[1] + uy * far + ux * side];
for (const [far, wide, up] of [[-32, 15.4, 75.4], [31, 12.4, 74.5]]) {
  const deck = [wide, ...[-10, 10].flatMap((side) => [...beside(far, side).map((v) => round(v * 2)), round(up * 20) / 10])];
  const old = scene.decks.findIndex((d) => hypot(d[1] - deck[1], d[2] - deck[2]) < 4 && hypot(d.at(-3) - deck.at(-3), d.at(-2) - deck.at(-2)) < 4);
  scene.decks[old < 0 ? scene.decks.length : old] = deck;
}
// The road between the lids (w539422473) goes on below them (w1365538080 and w1365538081), up to the next pieces.
const WHOLE = [[1716.5, 570], [1769.5, 512.5]], PART = [[1726.5, 559], [1759, 523.5]];
const same = (r, line) => r.length === 5 && line.every(([x, y], i) => hypot(r[1 + 2 * i] / 2 - x, r[2 + 2 * i] / 2 - y) < 2);
const piece = scene.roads.find((r) => same(r, PART) || same(r, WHOLE));
if (!piece) throw new Error("The road under Plaça de Cerdanyola isn't there.");
piece.splice(1, 4, ...WHOLE.flat().map((v) => v * 2));
const heights = (spots, side) => spots.map((far) => ground(beside(far, side)).toFixed(1)).join(", ");
console.log(`Under Plaça de Cerdanyola the road lies at ${heights([-60, -32, 0, 31, 60], 0)} m, and the street beside it at ${heights([-60, -32, 31, 60], 12)} m.`);

// The other short underpasses: the road through each, and a lid where the map has no bridge over it. How the lid is paved is an estimate.
for (const { half, lid, tunnel } of CUTTINGS) {
  if (!tunnel) continue;
  const line = tunnel.map(at), road = [max(5, round(half * 2 - 2)), ...line.flat().map((v) => round(v * 2))];
  const known = (list, one, step) => list.findIndex((d) => hypot(d[1] - one[1], d[2] - one[2]) < 3 && hypot(d.at(-step) - one.at(-step), d.at(1 - step) - one.at(1 - step)) < 3);
  const r = known(scene.roads, road, 2); scene.roads[r < 0 ? scene.roads.length : r] = road;
  if (!lid) continue;
  const [a, b] = [line[0], line.at(-1)], long = hypot(b[0] - a[0], b[1] - a[1]), [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], m = along(line, 0.5);
  const high = (up) => round((up + 0.1) * 20) / 10, across = () => [round((long - 1.6) * 10) / 10, ...[-half - 2.5, half + 2.5].flatMap((side) => [round((m[0] - dy * side) * 2), round((m[1] + dx * side) * 2), high(lid)])];
  const deck = Array.isArray(lid) ? [half * 2 + 5, ...line.flatMap((p, i) => [round(p[0] * 2), round(p[1] * 2), high(lid[0] + ((lid[1] - lid[0]) * i) / (line.length - 1))])] : across(), k = known(scene.decks, deck, 3);
  scene.decks[k < 0 ? scene.decks.length : k] = deck;
  console.log(`A lid of ${long.toFixed(0)} m at ${[lid].flat().join(" to ")} m, over a road at ${ground(m).toFixed(1)} m.`);
}
writeFileSync(`${folder}scene.json`, JSON.stringify(scene));
writeFileSync(`${folder}place.json`, `${JSON.stringify(place, null, 2)}\n`);
console.log(`The tunnel rises from ${ends[0].toFixed(1)} to ${ends[1].toFixed(1)} m, and its road lies at ${floors.map((v) => v.toFixed(1)).join(", ")}. The ground over it: ${SHARES.map((s) => ground(middle(s)).toFixed(1)).join(", ")}.`);
