import { afloat } from "../engine/exhibit-kinds.mjs";
import { waterAt } from "../engine/piers.ts";

// Across and forward as fractions of the mapped width and length. Return east and north in decimeters.
function frame([, , east, north, heading, long, wide]) {
  const angle = heading * Math.PI / 1800, c = Math.cos(angle), s = Math.sin(angle);
  return (x, y) => [east + c * x * wide + s * y * long, north - s * x * wide + c * y * long];
}

const rectangle = (x, y, w, l) => [[x - w / 2, y - l / 2], [x + w / 2, y - l / 2], [x + w / 2, y + l / 2], [x - w / 2, y + l / 2]];
export function footprint(row) {
  const at = frame(row);
  return rectangle(0, 0, 1, 1).map(([x, y]) => at(x, y).map((v) => v / 5));
}

/** Original silhouettes, not models of a particular make or vessel. Every solid is a stack of convex rings.
 * @param {[string, string, number, number, number, number, number]} row
 * @param {import("../engine/hills.ts").Ground} ground
 * @returns {import("../engine/models.ts").Model} */
export function exhibitModel(row, ground) {
  const [id, kind, east, north, heading, long, wide] = row, at = frame(row);
  const foot = Math.round(10 * (afloat(kind) ? waterAt(ground, east / 10, -north / 10) : ground(east / 10, -north / 10)));
  const corners = [], last = [0, 0, 0], faces = new Map();
  function solid(color, ring, levels) {
    if (!faces.has(color)) faces.set(color, [color, "plain"]);
    const face = faces.get(color), n = ring.length;
    let prev;
    for (const [up, scale = 1] of levels) {
      const start = corners.length / 3;
      for (const [x, y] of ring) {
        const [a, b] = at(x * scale, y * scale);
        const h = up === 0 && !afloat(kind) ? ground(a / 10, -b / 10) * 10 - 1 : foot + up;
        for (const [i, v] of [a, h, b].entries()) { corners.push(Math.round(v) - last[i]); last[i] = Math.round(v); }
      }
      if (prev === undefined) {
        for (let i = 1; i < n - 1; i++) face.push(start, start + i + 1, start + i);
      } else for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        face.push(prev + i, prev + j, start + j, prev + i, start + j, start + i);
      }
      prev = start;
    }
    for (let i = 1; i < n - 1; i++) face.push(prev, prev + i, prev + i + 1);
  }
  const box = (color, x, y, w, l, low, high) => solid(color, rectangle(x, y, w, l), [[low], [high]]);
  const dark = "#394146", glass = "#557787", steel = "#8c989e", pale = "#c5c9c4", olive = "#6d7355";
  if (afloat(kind)) {
    const sub = kind === "submarine", carrier = kind === "carrier", h = Math.min(95, wide * (carrier ? 0.3 : 0.27));
    const hull = [[-0.32, -0.5], [0.32, -0.5], [0.5, -0.29], [0.5, 0.22], [0.34, 0.39], [0, 0.5], [-0.34, 0.39], [-0.5, 0.22], [-0.5, -0.29]];
    if (sub) {
      const oval = Array.from({ length: 16 }, (_, i) => [0.5 * Math.cos(i * Math.PI / 8), 0.5 * Math.sin(i * Math.PI / 8)]);
      solid(dark, oval, [[-5], [h * 0.45, 0.97], [h, 0.68]]);
      box("#4a5356", 0, 0.04, 0.31, 0.15, h, h * 2.5);
      box(dark, 0, 0.07, 0.05, 0.01, h * 2.5, h * 3.3);
    } else {
      solid(steel, hull, [[-6, carrier ? 0.63 : 0.88], [h, carrier ? 0.82 : 1]]);
      if (carrier) box(dark, 0, 0, 1, 1, h, h * 1.1);
      const x = carrier ? 0.34 : 0, w = carrier ? 0.2 : 0.68;
      box(steel, x, 0, w, carrier ? 0.19 : 0.43, h, h * 1.8);
      box(pale, x, 0.055, w * 0.72, 0.075, h * 1.8, h * 2.65);
      box(dark, x, 0.055, w * 0.78, 0.08, h * 2.65, h * 2.86);
      box(steel, x, 0.055, 0.04, 0.012, h * 2.86, h * 4.1);
      box(dark, x, -0.05, w * 0.46, 0.05, h * 1.8, h * 2.6);
    }
  } else if (kind === "aircraft" || kind === "helicopter") {
    const h = Math.min(60, long * 0.15), rotor = kind === "helicopter";
    const body = [[-0.035, -0.5], [0.035, -0.5], [0.095, 0.09], [0.075, 0.38], [0, 0.5], [-0.075, 0.38], [-0.095, 0.09]];
    solid(steel, body, [[h * 0.42, 0.88], [h, 1], [h * 1.4, 0.79]]);
    box(glass, 0, 0.23, 0.116, 0.15, h, h * 1.57);
    box(steel, 0, -0.42, 0.035, 0.12, h, h * 2.05);
    if (rotor) {
      box(dark, 0, 0.07, 0.04, 0.04, h * 1.4, h * 2);
      box(dark, 0, 0.07, 1, 0.024, h * 2, h * 2 + 1);
      box(dark, 0, 0.07, 0.028, 0.78, h * 2, h * 2 + 1);
    } else {
      solid(pale, [[-0.5, -0.17], [0.5, -0.17], [0.5, -0.09], [0, 0.19], [-0.5, -0.09]], [[h * 0.75], [h * 0.88]]);
      box(pale, 0, -0.416, 0.38, 0.088, h * 0.86, h);
    }
    for (const x of [-0.052, 0.052]) box(dark, x, -0.055, 0.035, rotor ? 0.42 : 0.08, 0, h * 0.8);
    if (!rotor) box(dark, 0, 0.29, 0.032, 0.05, 0, h * 0.7);
  } else {
    const h = Math.min(20, wide * 0.46);
    for (const x of [-0.38, 0.38]) {
      if (kind === "tank") box(dark, x, -0.055, 0.24, 0.84, 0, h * 0.76);
      else for (const y of [-0.3, 0.3]) box(dark, x, y, 0.2, 0.17, 0, h * 0.83);
    }
    box(olive, 0, -0.05, 0.93, 0.9, h * 0.51, h * 1.15);
    if (kind === "tank") {
      solid("#575f47", rectangle(0, 0, 0.7, 0.42), [[h * 1.15], [h * 1.8, 0.73]]);
      box(dark, 0, 0.32, 0.068, 0.36, h * 1.42, h * 1.57);
    } else {
      box(glass, 0, 0.24, 0.85, 0.29, h * 1.15, h * 1.9);
      box(olive, 0, 0.24, 0.87, 0.31, h * 1.9, h * 2.05);
      box("#928e76", 0, -0.21, 0.89, 0.54, h * 1.15, h * 1.75);
    }
  }
  return { id, exhibit: [kind, heading, long, wide, east, north], foot, corners, faces: [...faces.values()] };
}
