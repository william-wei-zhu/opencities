// https://wiki.openstreetmap.org/wiki/Key:golf, https://wiki.openstreetmap.org/wiki/Tag:golf%3Dpin
// https://wiki.openstreetmap.org/wiki/Tag:golf%3Dhole, https://wiki.openstreetmap.org/wiki/Tag:golf%3Dwater_hazard
// and https://wiki.openstreetmap.org/wiki/Tag:golf%3Dlateral_water_hazard, checked 2027-01-02.
import { area, inside, project, simplify } from "./geo.mjs";
import { lagoonWater } from "./lagoon.mjs";
import { clip, join } from "./shapes.mjs";

const AREAS = "fairway|green|tee|bunker|water|water_hazard|lateral_water_hazard|rough";
export const GOLF = ['node["golf"="pin"]', `way["golf"~"^(${AREAS}|hole)$"]`, `relation["golf"~"^(${AREAS})$"]`];
const point = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon);
const closed = (r) => r.length > 3 && r[0].every((v, i) => v === r.at(-1)[i]);
const outdoors = (t) => t.indoor !== "yes" && !/^(roof|indoor|underground)$/.test(t.location) && !(Number(t.layer) < 0) && (!t.tunnel || t.tunnel === "no");

/** Join before rounding or clipping: a gap in a boundary isn't a reason to fill it. */
export function golfRings(e, p) {
  if (e.members?.some((m) => m.type !== "way" && (m.role === "outer" || m.role === "inner"))) return null;
  const parts = e.type === "way" ? [e] : (e.members ?? []).filter((m) => m.type === "way" && (!m.role || m.role === "outer" || m.role === "inner"));
  if (parts.some((m) => !m.geometry || m.geometry.length < 2 || !m.geometry.every(point))) return null;
  const rings = (inner) => join(parts.filter((m) => (m.role === "inner") === inner).map((m) => m.geometry.map(p.exact)));
  const outer = rings(false), holes = rings(true);
  if (!outer.length || !outer.every(closed) || !holes.every(closed)) return null;
  return { outer, holes };
}

function outlines(e, p, half) {
  const rings = golfRings(e, p);
  if (!rings) return [];
  // Cut holes first: a hole may cover the entire visible part of the outline.
  const lines = (list) => list.map((r) => simplify(r, 0.8).slice(0, -1)).filter((r) => r.length >= 3);
  return lagoonWater(lines(rings.outer), lines(rings.holes), 0)
    .map((r) => clip(r.map((q) => q.map(Math.round)), half)).filter((r) => r && area(r) > 0);
}

/** Half meters east and north, like the other ground in scene.json. Rough goes through wildFrom instead. */
export function golfFrom(elements, { center, reach }) {
  const p = project(center), half = reach * 2, greens = [], tees = [], pins = new Map(), ends = [], out = [];
  const onMap = ([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= half;
  for (const e of elements) {
    const t = e.tags, kind = t?.golf, id = `${e.type[0]}${e.id}`;
    if (!kind || !outdoors(t)) continue;
    if (kind === "pin" && e.type === "node" && point(e)) {
      const q = p.to(e);
      if (onMap(q)) pins.set(q.join(), [id, "pin", ...q]);
    } else if (kind === "hole" && e.type === "way" && e.geometry?.length >= 2 && e.geometry.every(point)) {
      const q = p.to(e.geometry.at(-1));
      if (onMap(q)) ends.push([id, q]);
    } else if ((e.type === "way" || e.type === "relation") && t.area !== "no") {
      const water = /^(water|water_hazard|lateral_water_hazard)$/.test(kind);
      if (water) {
        if (t.intermittent === "yes" || (t.seasonal && t.seasonal !== "no") || t.water === "no" || (t.natural && t.natural !== "water")) continue;
      } else if (!/^(fairway|green|tee|bunker)$/.test(kind)) continue;
      if (kind === "bunker" && t.surface && t.surface !== "sand") continue;
      for (const ring of outlines(e, p, half)) {
        if (kind === "green") greens.push(ring);
        if (kind === "tee") tees.push(ring);
        out.push([id, water ? "water" : kind, ...ring.flat()]);
      }
    }
  }
  // Some pins mark the tee instead. Don't require a green where the map hasn't drawn one.
  for (const [key, [, , x, y]] of pins) {
    if (tees.some((r) => inside([x, y], r)) && !greens.some((r) => inside([x, y], r))) pins.delete(key);
  }
  // A hole runs from tee to pin. Only use its end on a mapped green without a more precise pin.
  for (const [id, q] of ends.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    const green = greens.find((r) => inside(q, r));
    if (green && ![...pins.values()].some(([, , x, y]) => inside([x, y], green))) pins.set(q.join(), [id, "pin", ...q]);
  }
  return [...out, ...pins.values()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

export const isRough = (t) => t.golf === "rough" && t.area !== "no" && outdoors(t);
