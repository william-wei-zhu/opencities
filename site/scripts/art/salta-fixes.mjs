// Repairs to the finished map of Salta, which change nothing the second time. salta.mjs runs them.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";

/** The map already draws one of the sports grounds as a building, and football-grounds.mjs takes that as a sign that all of them are there. That building goes, unless every ground is there, so that they all come in together. */
export function freshGrounds(scene, ids) {
  const there = scene.buildings.filter(([id]) => ids.includes(id)).length;
  if (!there || there === ids.length) return scene;
  const gone = [...(scene.gone ?? [])], left = new Set(gone), buildings = [];
  let at = -1;
  for (const b of scene.buildings) { do at++; while (left.has(at)); if (ids.includes(b[0])) gone.push(at); else buildings.push(b); }
  return { ...scene, buildings, gone: gone.sort((a, b) => a - b) };
}

/** How far apart the road of a bridge is compared with the ground, in half meters, and how deep it may lie before it counts as buried, in meters. */
const STEP = 4, BURIED = 0.5, UNDER = 0.1;

/** Bridges with ground over their road, and the places where it is. */
export function sunken({ hills, decks }) {
  const ground = groundFrom(hills, true), found = [];
  decks.forEach(([, ...flat], deck) => {
    const at = [];
    let worst = 0;
    for (let k = 0; k + 5 < flat.length; k += 3) {
      const [x, y, h, u, v, w] = flat.slice(k, k + 6), n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / STEP));
      for (let j = 0; j <= n; j++) { const f = j / n, spot = [x + (u - x) * f, y + (v - y) * f], road = (h + (w - h) * f) / 2, over = ground(spot) - road; if (over > 0) at.push({ spot, road }); worst = Math.max(worst, over); }
    }
    if (worst > BURIED) found.push({ deck, at });
  });
  return found;
}

/** Squares of 50 m are too coarse for a steep bank, so they buried the end of a bridge. Only the corners of the ground that do it go down, to just under the road. */
export function underDecks(scene) {
  const { half, across } = scene.hills, cell = (2 * half) / (across - 1);
  let now = scene;
  for (let turn = 0; turn < 40; turn++) {
    const found = sunken(now);
    if (!found.length) return now;
    const ground = groundFrom(now.hills, true);
    let sum = 0, before = 0;
    const up = now.hills.steps.map((s) => (sum += s)), down = new Map();
    for (const { at } of found) for (const { spot: [x, y], road } of at) {
      const c = (x / 2 + half) / cell, r = (half - y / 2) / cell, i = Math.floor(c), j = Math.floor(r), k = j * across + i, by = Math.ceil((ground([x, y]) - road + UNDER) * 10);
      // Only corners above the road, so the land below the bridge stays.
      for (const n of c - i + r - j <= 1 ? [k, k + 1, k + across] : [k + 1, k + across, k + across + 1]) if (up[n] > road * 10) down.set(n, Math.max(down.get(n) ?? 0, by));
    }
    for (const [n, by] of down) up[n] -= by;
    now = { ...now, hills: { ...now.hills, steps: up.map((v) => { const s = v - before; before = v; return s; }) } };
  }
  throw new Error("The ground still covers a bridge");
}

export function clearGrounds(folder, list) {
  const file = join(folder, "scene.json"), { grounds } = JSON.parse(readFileSync(new URL(list, import.meta.url), "utf8"));
  writeFileSync(file, JSON.stringify(freshGrounds(JSON.parse(readFileSync(file, "utf8")), grounds.map((g) => g.id))));
}

export function fixSalta(folder) {
  const file = join(folder, "scene.json"), scene = JSON.parse(readFileSync(file, "utf8")), fixed = underDecks(scene);
  const heights = ({ steps }) => { let sum = 0; return steps.map((s) => (sum += s)); }, was = heights(scene.hills), now = heights(fixed.hills), moved = now.flatMap((v, k) => (v === was[k] ? [] : [(was[k] - v) / 10]));
  writeFileSync(file, JSON.stringify(fixed));
  console.log(`${moved.length} corners of the ground lowered, by ${Math.max(0, ...moved)} m at most`);
}
