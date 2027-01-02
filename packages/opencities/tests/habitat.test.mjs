import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { project } from "../src/builder/geo.mjs";
import { chooseFlock, waterBird, weigh } from "../src/engine/explore/bird-choice.ts";
import { LOOKS } from "../src/engine/explore/bird-looks.ts";
import { builtUpOf } from "../src/engine/explore/built-up.ts";
import { solidsOf } from "../src/engine/pick.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { habitatReader } from "../src/engine/explore/habitat.ts";
import { animalsOf } from "../src/engine/explore/wildlife.ts";
import PLACES from "../src/engine/explore/wildlife-places.json" with { type: "json" };

const DOVES = new Set(["pigeon", "zebra-dove", "spotted-dove", "collared-dove", "mourning-dove", "laughing-dove", "eared-dove", "woodpigeon", "crested-pigeon"]);

function sceneOf(place) {
  return JSON.parse(readFileSync(new URL(`../../../places/${place}/scene.json`, import.meta.url), "utf8"));
}
function treesOf(place) {
  const raw = readFileSync(new URL(`../../../places/${place}/trees.bin`, import.meta.url));
  const list = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
  const trees = [];
  for (let i = 0; i < list.length; i += 3) trees.push({ x: list[i] / 2, z: -list[i + 1] / 2 });
  return trees;
}
/** The walls that people bump into, which the running site keeps for the squares it has loaded. */
const nearIn = (scene) => { const flat = () => 0; return worldOf(solidsOf(scene, flat, true), flat, []).near; };
function lookOf(place) {
  const land = sceneOf(place), trees = treesOf(place);
  const builtAt = builtUpOf(nearIn(land)), builtUp = (x, z) => builtAt(x, z).built;
  const habitat = habitatReader({
    land,
    builtUp,
    treesNear: (x, z, far = 40) => trees.filter((t) => Math.hypot(t.x - x, t.z - z) < far),
  });
  return { land, builtUp, habitat };
}
function at(place, lat, lon) {
  const { center } = JSON.parse(readFileSync(new URL(`../../../places/${place}/place.json`, import.meta.url), "utf8"));
  const [east, north] = project(center).exact({ lat, lon });
  return { x: east / 2, z: -north / 2 };
}
function landBirds(place, night) {
  return animalsOf(place).birds.filter(([id]) => {
    const way = id === "chicken" ? "chicken" : LOOKS[id]?.way;
    if (!way || way === "air" || way === "soar") return false;
    if (night) return way === "owl" || way === "gull" || way === "water" || way === "nightwader" || id === "burrowing-owl";
    return way !== "owl";
  });
}

test("built-up is near 0 away from buildings and high in a block of them", () => {
  // Rings are half meters, as in scene.json. These three blocks cover the middle of the sample.
  const block = builtUpOf(nearIn({ buildings: [
    ["a", 12, -80, -80, 80, -80, 80, 80, -80, 80],
    ["b", 12, 100, -80, 220, -80, 220, 80, 100, 80],
    ["c", 12, -80, 100, 80, 100, 80, 220, -80, 220],
  ] }));
  assert.ok(block(0, 0).built > 0.45, `downtown ${block(0, 0).built}`);
  assert.deepEqual(block(400, 400), { built: 0, floors: 0 });
});

test("a tower drawn in pieces counts its floors once", () => {
  const ring = (w) => [-w, -w, w, -w, w, w, -w, w], part = (base, top) => [top, base, 0, 0, 0, 0, 0, 0, 1, "t", ...ring(100)];
  const whole = builtUpOf(nearIn({ buildings: [["t", 140, ...ring(100)]] }))(0, 0, 40).floors;
  const pieces = builtUpOf(nearIn({ buildings: [], parts: [part(0, 60), part(60, 140)] }))(0, 0, 40).floors;
  assert.ok(Math.abs(whole - 20) < 0.5, `70 m is about 20 floors, not ${whole}`);
  assert.ok(Math.abs(pieces - whole) < 0.5, `${pieces} floors in pieces, ${whole} whole`);
});

test("Laie hills, Laie town, Waikiki, a temperate forest and a big downtown get different habitats", () => {
  const laie = lookOf("us/laie");
  // The temple walk is a lawn. The town spot is a built-up block nearby, and the hills are the wooded slope inland.
  assert.equal(laie.habitat(400, -240), "town", `Laie town ${laie.habitat(400, -240)} built ${laie.builtUp(400, -240)}`);
  assert.equal(laie.habitat(40, 1160), "forest", `Laie hills ${laie.habitat(40, 1160)}`);
  const honolulu = lookOf("us/honolulu"), beach = at("us/honolulu", 21.2766, -157.8278);
  assert.ok(["water", "park", "town"].includes(honolulu.habitat(beach.x, beach.z)), `Waikiki ${honolulu.habitat(beach.x, beach.z)}`);
  assert.equal(honolulu.habitat(1425, 2182), "town", `Waikiki town ${honolulu.habitat(1425, 2182)}`);
  const yosemite = lookOf("us/yosemite");
  assert.equal(yosemite.habitat(640, -880), "forest", `Yosemite ${yosemite.habitat(640, -880)}`);
  const york = lookOf("us/new-york");
  assert.equal(york.habitat(0, 0), "town", `New York ${york.habitat(0, 0)} built ${york.builtUp(0, 0)}`);
});

test("in forest, pigeons and doves are a small share, and downtown keeps today's share", () => {
  const list = animalsOf("us/laie").birds;
  let seed = 7;
  const chance = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const share = (habitat) => {
    let doves = 0;
    for (let i = 0; i < 400; i++) if (DOVES.has(chooseFlock(list, habitat, i % 4, false, [], chance))) doves++;
    return doves / 400;
  };
  const forest = share("forest"), town = share("town");
  assert.ok(forest < 0.12, `forest dove share ${forest}`);
  assert.ok(town > 0.18, `town dove share ${town}`);
});

test("water birds stay near water", () => {
  const list = animalsOf("us/honolulu").birds;
  let inland = 0, shore = 0;
  for (let i = 0; i < 300; i++) {
    if (waterBird(chooseFlock(list, "forest", i % 4, false, []))) inland++;
    if (waterBird(chooseFlock(list, "water", i % 4, true, list.filter(([id]) => waterBird(id))))) shore++;
  }
  assert.equal(inland, 0);
  assert.ok(shore > 40, `shore water birds ${shore}`);
});

test("every place still has birds in every habitat, by day and by night", () => {
  for (const place of Object.keys(PLACES)) {
    for (const night of [false, true]) {
      const list = landBirds(place, night);
      if (!list.length) continue;
      for (const habitat of ["town", "park", "grass", "forest", "water", "farm"]) {
        const weighed = weigh(list, habitat, habitat === "water");
        assert.ok(weighed.length, `${place} ${habitat} ${night ? "night" : "day"}`);
        assert.ok(chooseFlock(list, habitat, 2, habitat === "water", []), `${place} choice`);
      }
    }
  }
});
