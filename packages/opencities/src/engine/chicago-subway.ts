import type { Edge } from "./cuttings.ts";
import { flatten } from "./data.ts";
import type { Point, Rails } from "./rails.ts";
import { subway, type SubwayStop } from "./subway.ts";

// OpenStreetMap contributors (ODbL), 2026-12-31. Platform ways and estimates
// in places/us/chicago/SOURCES.md. Side entrances are southbound, then northbound.
export const STATE_STREET: SubwayStop[] = [
  ["North/Clybourn", 41.9106332, -87.6491303, 152, true],
  ["Clark/Division", 41.9038890, -87.6321563, 90, false, [41.9037038, -87.632750, 0]],
  ["Chicago", 41.8966320, -87.6282037, 102, true, [41.8967738, -87.6284646, 89], [41.8965961, -87.6277745, 269]],
  ["Grand", 41.8916897, -87.6280699, 93, true, [41.8917472, -87.6283283, 88], [41.8916066, -87.6276147, 269]],
  ["Lake", 41.8847347, -87.6278933, 196, false, [41.8854680, -87.6280954, 179]],
  ["Monroe", 41.8807526, -87.6277466, 285, false, [41.8815493, -87.6279023, 178]],
  ["Jackson", 41.8783923, -87.6276847, 240, false, [41.8790055, -87.6275882, 179]],
  ["Harrison", 41.8731591, -87.6275700, 174, false, [41.8741796, -87.6277500, 179]],
  ["Roosevelt", 41.8683184, -87.6274656, 200, false, [41.8677818, -87.6276010, 0]],
];

export function stateStreet(data: Rails, center: [number, number]) {
  return subway(data, center, {
    line: "Red", stops: STATE_STREET, trainLength: 112,
    approaches: [[41.92510, -87.65281], [41.85368, -87.63111]], // Fullerton and Cermak-Chinatown
  });
}

// CTA's 1993 diagram, tracks B and A respectively. Only 223/224 are shown
// with panic doors here. The film's B 202 number isn't a key to the diagram.
const EXITS: [at: [number, number], south: string, north: string, door?: boolean][] = [
  [[41.908031, -87.645521], "CLYBOURN & OGDEN SW", "CLYBOURN & OGDEN SE"],
  [[41.901573, -87.628361], "BELLEVUE & STATE NE", "1034 N. STATE"],
  [[41.88638, -87.62796], "224 N. STATE", "223 N. STATE", true],
  [[41.864051, -87.627361], "11 W. 14TH STREET", "1400 S. STATE"],
];
export type ExitBoard = Point & { dx: number; dz: number; address: string; door: boolean };

/** The running tracks keep right. Attach each sign to the inside of the outer wall. */
export function exitBoards(center: [number, number], line: Point[], sides: number[][], edges: [Edge, Edge][]) {
  const project = flatten(center);
  const signs: ExitBoard[] = [];
  const wall = (i: number) => {
    const inset = edges[i][1].wide - 0.035;
    return { x: line[i].x + sides[i][0] * inset, z: line[i].z + sides[i][1] * inset };
  };
  for (const [crossing, south, north, door = false] of EXITS) {
    const [east, up] = project(crossing);
    const x = east / 2, z = -up / 2;
    // Roofed track sections are at most five meters long.
    let i = 0, best = 12 ** 2;
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1], b = line[j];
      const d = ((a.x + b.x) / 2 - x) ** 2 + ((a.z + b.z) / 2 - z) ** 2;
      if (d < best) { i = j; best = d; }
    }
    if (!i || [i - 1, i].some((k) => edges[k][1].shared || edges[k].some((e) => e.station))) continue;
    const a = wall(i - 1), b = wall(i), length = Math.hypot(b.x - a.x, b.z - a.z);
    // Both plaques and the frame have to fit on one uninterrupted wall panel.
    if (length < 3.7) continue;
    signs.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: (line[i].y + line[i - 1].y) / 2 + 2.15,
      dx: (a.x - b.x) / length, dz: (a.z - b.z) / length, address: b.z > a.z ? south : north, door });
  }
  return signs;
}
