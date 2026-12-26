// Solid letters for signs, from outlines saved in las-vegas-letters.json. The outlines come from ordinary fonts.
import { readFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";

const saved = JSON.parse(readFileSync(new URL("las-vegas-letters.json", import.meta.url), "utf8")), kept = new Map();
/** The letters of a name as rings and triangles, one unit tall, with its left bottom at 0. */
function drawn(name) {
  if (kept.has(name)) return kept.get(name);
  const rings = saved[name].map((r) => { const l = []; for (let i = 0; i < r.length; i += 2) { const p = new Vector2(r[i], -r[i + 1]); if (!l.length || l.at(-1).distanceTo(p) > 0.05) l.push(p); } if (l[0].distanceTo(l.at(-1)) < 0.05) l.pop(); return l; }).filter((l) => l.length > 2);
  const xs = rings.flat().map((p) => p.x), ys = rings.flat().map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), k = 1 / (Math.max(...ys) - y0);
  for (const p of rings.flat()) p.set((p.x - x0) * k, (p.y - y0) * k);
  // A ring inside an odd number of others is a hole in the smallest one around it.
  const within = (p, r) => r.reduce((odd, a, i) => { const b = r[(i + 1) % r.length]; return a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !odd : odd; }, false), size = (r) => Math.abs(ShapeUtils.area(r));
  const around = rings.map((r) => rings.filter((o) => o !== r && within(r[0], o))), outer = rings.filter((_, i) => around[i].length % 2 === 0), holes = new Map(outer.map((r) => [r, []]));
  rings.forEach((r, i) => { if (around[i].length % 2) holes.get(around[i].filter((o) => holes.has(o)).sort((a, b) => size(a) - size(b))[0])?.push(r); });
  const faces = [], edges = [];
  for (const [r, h] of holes) {
    if (ShapeUtils.area(r) < 0) r.reverse(); for (const o of h) if (ShapeUtils.area(o) > 0) o.reverse();
    const all = [r, ...h].flat(); for (const t of ShapeUtils.triangulateShape(r, h)) faces.push(t.map((i) => all[i]));
    for (const o of [r, ...h]) o.forEach((a, i) => edges.push([a, o[(i + 1) % o.length]]));
  }
  const made = { faces, edges, wide: (Math.max(...xs) - x0) * k }; kept.set(name, made); return made;
}
export const widthOf = (name, high) => drawn(name).wide * high;
/** Hangs a name. `place(x, up, out)` says where a spot of it goes: meters right of its middle, above its foot, and out from the wall. */
export function sign(s, name, high, place, { face, side = face, deep = 0.35, back = false, squeeze = 1 }) {
  const { faces, edges, wide } = drawn(name), at = (p, out) => place((p.x - wide / 2) * high * squeeze, p.y * high, out);
  for (const t of faces) { s.tri(face, ...t.map((p) => at(p, deep))); if (back) s.tri(face, ...[...t].reverse().map((p) => at(p, 0))); }
  if (deep > 0.02) for (const [a, b] of edges) s.quad(side, at(a, 0), at(b, 0), at(b, deep), at(a, deep));
}
