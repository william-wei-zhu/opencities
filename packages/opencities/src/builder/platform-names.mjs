import { ShapeUtils, Vector2 } from "three";
import { nameOnly } from "../private.mjs";
import { boxOf, tidy } from "./geo.mjs";

export const plainPlatformName = (s) => typeof s === "string" && s.length > 0 && s.length <= 255 && s === s.trim() && !/[<>\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(s);

/** Only explicit platform members of a single stop area can borrow its name. */
export function stopAreaNames(relations) {
  const areas = new Map();
  for (const { type, id, tags, members } of relations) {
    if (type !== "relation" || tags?.public_transport !== "stop_area" || !Number.isSafeInteger(id) || id < 1) continue;
    for (const member of members ?? []) {
      if (member.role !== "platform" || member.type !== "way" && member.type !== "relation") continue;
      const key = `${member.type[0]}${member.ref}`, known = areas.get(key);
      areas.set(key, aboveGroundRail(tags) && (known === undefined || known?.id === id) ? { id, tags } : null);
    }
  }
  return areas;
}

function sourceOf({ type, id, tags } = {}, areas) {
  if (type !== "way" && type !== "relation" || !Number.isSafeInteger(id) || id < 1) return null;
  if (tags?.railway !== "platform" && tags?.public_transport !== "platform") return null;
  const key = `${type[0]}${id}`, area = tags.name === undefined ? areas?.get(key) : null;
  const raw = area ? area.tags.name : tags.name, name = typeof raw === "string" ? nameOnly(raw.trim()) : "";
  return { key, id: area ? `r${area.id}` : key, name: plainPlatformName(name) ? name : "" };
}

function aboveGroundRail(tags) {
  return !(Number(tags.layer) < 0 || Number(tags.level) < 0 || tags.location === "underground" ||
    (tags.tunnel && tags.tunnel !== "no") || (tags.bus === "yes" || tags.tram === "yes") && tags.train !== "yes");
}

/** The OSM source of a new platform's name, or null without a reliable label. */
export function platformName(index, element, areas) {
  const source = sourceOf(element, areas);
  return source?.name ? [index, source.id, source.name] : null;
}

const turn = ([a, b], [x, y], [u, v]) => (x - a) * (v - b) - (y - b) * (u - a);
const area = (ring) => ring.slice(2).reduce((sum, p, i) => sum + turn(ring[0], ring[i + 1], p), 0) / 2;
const hits = ([w, s, e, n], [a, b, c, d]) => w < c && e > a && s < d && n > b;

function shapeOf(outline) {
  if (!outline.every((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]))) return null;
  const ring = tidy(outline), size = ring && Math.abs(area(ring));
  if (!(size > 1e-8)) return null;
  const triangles = ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), []).map((face) => {
    const triangle = face.map((i) => ring[i]);
    return area(triangle) < 0 ? triangle.reverse() : triangle;
  });
  if (Math.abs(triangles.reduce((sum, t) => sum + area(t), 0) - size) > Math.max(1e-8, size * 1e-6)) return null;
  return { box: boxOf(ring), size, triangles };
}

function packedShape(line) {
  if (!Array.isArray(line) || line.length % 3 !== 0 || !line.every(Number.isSafeInteger)) return null;
  const ring = [];
  for (let i = 0, x = 0, y = 0; i < line.length; i += 3) ring.push([(x += line[i]) / 10, (y += line[i + 1]) / 10]);
  return shapeOf(ring);
}

/** Intersect the actual outlines, not their boxes: two narrow diagonal platforms can share most of a box. */
function shared(a, b) {
  if (!hits(a.box, b.box)) return 0;
  let size = 0;
  for (const first of a.triangles) for (const second of b.triangles) {
    let ring = first;
    for (let i = 0; i < 3 && ring.length; i++) {
      const u = second[i], v = second[(i + 1) % 3], before = ring;
      ring = [];
      let p = before.at(-1), d = turn(u, v, p);
      for (const q of before) {
        const next = turn(u, v, q);
        if ((d < 0) !== (next < 0)) {
          const t = d / (d - next);
          ring.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
        if (next >= 0) ring.push(q);
        p = q;
        d = next;
      }
    }
    size += area(ring);
  }
  return size;
}

/**
 * Sparse [platformIndex, osmId, name] rows for existing rails.platforms, in index order.
 * `stands` is the platform answer to ASKED; pass it unfiltered so unnamed platforms can rule out a match.
 * `outlinesOf(element)` returns its uncut rings of [east, north] in local meters, or [] without usable geometry.
 */
export function matchPlatformNames(platforms = [], stands, outlinesOf, areas) {
  if (!platforms.length) return [];
  const sources = new Map();
  for (const element of stands) {
    const source = sourceOf(element, areas);
    if (!source) continue;
    const { key } = source;
    // An ineligible platform or an outline missing its holes can rule out a match, but not prove one.
    if (!aboveGroundRail(element.tags) || element.members?.some((m) => m.role === "inner")) source.name = "";
    const known = sources.get(key) ?? { ...source, shapes: [] };
    if (known.name !== source.name || known.id !== source.id) known.name = "";
    for (const ring of outlinesOf(element)) {
      const shape = shapeOf(ring);
      if (shape) known.shapes.push(shape);
    }
    sources.set(key, known);
  }
  const drawn = platforms.map(packedShape);
  return drawn.flatMap((platform, index) => {
    if (!platform) return [];
    let match = null, rivals = 0;
    for (const source of sources.values()) {
      let rival = false;
      for (const shape of source.shapes) {
        const common = shared(platform, shape);
        if (common >= platform.size * 0.5) rival = true;
        // Clearing tracks can split a platform. A piece must still cover a substantial part of the source.
        if (common >= platform.size * 0.9 && common >= shape.size * 0.25) match = source;
      }
      if (rival && ++rivals > 1) return [];
    }
    if (!match?.name) return [];
    // The map's flat outlines can't tell which deck is which when packed platforms overlap.
    if (drawn.some((other, i) => other && i !== index && shared(platform, other) >= Math.min(platform.size, other.size) * 0.5)) return [];
    return [[index, match.id, match.name]];
  });
}
