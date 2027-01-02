import { flatten } from "../engine/data.ts";
import { deltas, lineOf } from "../engine/rails.ts";

// The old flat map lost the IDs of these four shelters and the Peoria entrance.
// Match both opposite corners, not just any building near a platform. See Chicago's SOURCES.md.
const shelters = [
  [[41.8755368, -87.6897362], [41.8755162, -87.6875348]], // Western
  [[41.8756734, -87.674254], [41.8756624, -87.6720488]], // Illinois Medical District
  [[41.8759391, -87.6583213], [41.8758547, -87.6605184]], // Racine
  [[41.87553, -87.6485702], [41.8754487, -87.6507128]], // UIC-Halsted
];
const peoria = [[41.8755133, -87.6500827], [41.875479, -87.6496063]];
const uic = [[41.8754534, -87.6507131], [41.875488, -87.6485687], [41.8755238, -87.6485698], [41.8754889, -87.6507141]];

/** Repair the older Chicago map before making either the squares or the whole scene. */
export function bluePlatforms(scene, rails, center) {
  if (scene.hills || !rails.routes.some((r) => r.name === "Blue")) return false;
  const project = flatten(center);
  const corners = [...shelters, peoria].map((pair) => pair.map((p) => project(p).map(Math.round)));
  const gone = [...(scene.gone ?? [])], old = new Set(gone);
  let at = -1, changed = false;
  scene.buildings = scene.buildings.filter((building) => {
    do at++; while (old.has(at));
    const [id, height] = building;
    // Damen's one-story station house is below the elevated tracks.
    if (id === "w1190243534" && height === 21) { building[1] = 10; changed = true; }
    if (id || height > 19) return true;
    const index = corners.findIndex((pair) => pair.every(([x, y]) => {
      for (let i = 2; i < building.length; i += 2) if (building[i] === x && building[i + 1] === y) return true;
      return false;
    }));
    if (index < 0) return true;
    changed = true;
    gone.push(at);
    const ring = building.slice(2);
    if (index === shelters.length) {
      // Peoria's entrance is above the island, not a wall through it.
      (scene.parts ??= []).push([height, 11, 0, 0, 0, 0, "", "", 100_000 + at, id, ...ring]);
    } else {
      const roof = [];
      for (let i = 0; i < ring.length; i += 2) roof.push({ x: ring[i] / 2, z: -ring[i + 1] / 2, y: 5.1 });
      (rails.roofs ??= []).push(deltas(roof));
    }
    return false;
  });
  if (gone.length) scene.gone = gone.sort((a, b) => a - b);
  // Level -1 relative to the street, but in the open, between two tracks at +0.3 m.
  const island = uic.map((point) => {
    const [x, y] = project(point);
    return { x: Math.round(x * 5) / 10, z: -Math.round(y * 5) / 10, y: 1.1 };
  });
  const near = (p) => Math.hypot(p.x - island[0].x, p.z - island[0].z) < 8;
  if (!rails.platforms.some((p) => lineOf(p).some(near)) && rails.tracks.some((t) => lineOf(t, 1).some(near))) {
    rails.platforms.push(deltas(island));
    changed = true;
  }
  return changed;
}
