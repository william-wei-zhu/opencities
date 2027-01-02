import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, InvertStencilOp, Mesh, ShaderMaterial, ShapeUtils } from "three";
import { colored } from "../npm/geometry.ts";
import { type Box, clipAll, clipLine, creditOf, treesIn } from "../npm/source.ts";
import { buildingGeometry, flatGeometry, roadGeometry, type SceneData } from "../src/engine/build.ts";
import { applyEdits, type Edits, type Facts, howKnown, type Place } from "../src/engine/data.ts";
import { pairs } from "../src/engine/facades.ts";
import { deckGeometry, groundOf } from "../src/engine/hills.ts";
import { tilesOf } from "../src/engine/house-roofs.ts";
import { hutsIn, roofed } from "../src/engine/huts.ts";
import { sandOnIslands } from "../src/engine/islets.ts";
import { landmarkGeometry } from "../src/engine/landmarks.ts";
import { type Model, modelGeometry } from "../src/engine/models.ts";
import { readNear } from "../src/engine/near.ts";
import { type Part, partGeometry } from "../src/engine/parts.ts";
import { buildRails, FINE, type Rails } from "../src/engine/rails.ts";
import { zeroOf } from "../src/engine/sea.mjs";
import { FACADE, LIGHT } from "../src/engine/shaders.ts";
import { numbersOf } from "../src/engine/squares.ts";
import { lookOf } from "../src/engine/styles.ts";
import { SHAPES } from "../src/engine/tree-shapes.mjs";
import { encode, grid, type Kind, prototype, type Tier } from "./glb.ts";
import { openings } from "./openings.ts";
import { paving, spawnOf, STREET_UNIT, terrainOf } from "./ground.ts";
import { prototypes } from "./prototypes.ts";
import type { Photo, DetailPage } from "./photos.ts";

type Source = {
  place: Place & { private?: string[] }; scene: SceneData; edits: Edits; facts: Record<string, Facts>; trees: Int16Array;
  near: (name: string) => ArrayBuffer;
  photos?: Photo[];
  photoPages?: DetailPage[];
  tileHeights?: boolean;
  notice?: Buffer;
  lights?: Buffer;
  assets?: Map<string, BufferGeometry>;
  engineInput?: (name: string) => Buffer | string | undefined;
};

const OPTIONAL_ENGINE = ["style", "rails", "lifts", "piers", "boats"];

/** The host applies edits itself. Give it the same pre-edit scene, never a second edited copy. */
function engineFiles(source: Source, hidden: Set<string>) {
  const { private: ignored, squares, ...place } = source.place;
  const { scene, edits } = source;
  if (hidden.size) {
    place.landmarks = place.landmarks?.filter(item => !hidden.has(item.id));
    place.interiors = place.interiors?.filter(item => !hidden.has(item.id));
  }
  const buildings = Object.fromEntries(Object.entries(edits.buildings).map(([id, edit]) =>
    [id, hidden.has(id) ? { id, sections: edit.sections } : edit]));
  const businesses = edits.businesses.filter(b => !hidden.has(b.id) && !(b.building && hidden.has(b.building)));
  const models = scene.models?.map(m => m.id && hidden.has(m.id) ? { ...m, name: undefined } : m);
  const files = new Map<string, unknown>([
    ["place", place], ["scene", { ...scene, models }], ["edits", { buildings, businesses }],
  ]);
  let rails: Rails | undefined;
  for (const name of OPTIONAL_ENGINE) {
    const raw = source.engineInput?.(`${name}.json`);
    if (raw === undefined) continue;
    const value = JSON.parse(raw.toString());
    if (name === "rails") rails = value;
    files.set(name, value);
  }
  return { files, rails };
}

async function railBeds(rails: Rails, place: Place, scene: SceneData, ground: ReturnType<typeof terrainOf>["ground"]) {
  const skin = { uniforms: {}, defines: {} } as Parameters<typeof buildRails>[2];
  const tracks = await buildRails(rails, ground, skin, async () => {}, place.id.split("/")[0], undefined,
    { center: place.center, roads: scene.roads, decks: scene.decks });
  if (!tracks) throw Error("Rail construction stopped");
  const beds: BufferGeometry[] = [], earth = new Color(lookOf(place).ground), stone = new Color("#9e998f"), concrete = new Color("#99968f");
  let cut: ReturnType<typeof openings> | undefined;
  const steel = new Color("#6b7370"), ballast = new Color("#82796e"), platform = new Color("#c2bdb3");
  try {
    // buildRails stages everything except the opaque track squares (beds and walls).
    const staged = new Set(tracks.inTurn.flat());
    for (const mesh of tracks.group.children) {
      if (!(mesh instanceof Mesh) || !(mesh.material instanceof ShaderMaterial)) continue;
      const paint = mesh.material;
      // openGround draws the same lids twice. Only the depth-clearing pass inverts the stencil.
      if (paint.stencilWrite && paint.stencilZPass === InvertStencilOp) cut = openings(mesh.geometry);
      if (staged.has(mesh) || !(mesh instanceof InstancedMesh) || paint.transparent || !mesh.geometry.hasAttribute("aAbout")) continue;
      const geometry = mesh.geometry.clone(), kind = geometry.attributes.aAbout, colors = new Float32Array(kind.count * 3);
      for (let i = 0; i < kind.count; i++) {
        const k = kind.getY(i) / FINE.what;
        const color = k >= 20 ? ballast : k === 1 || k === 19 ? earth : k >= 18 ? concrete : k === 2 ? steel : k === 4 ? platform : stone;
        color.toArray(colors, i * 3);
      }
      beds.push(geometry.setAttribute("color", new BufferAttribute(colors, 3)));
    }
  } finally {
    tracks.dispose();
  }
  return { beds, cut };
}

/** Bake the transform normally applied by near.ts, without its WebGL materials and image loader. */
function detail(model: Model, file: ArrayBuffer) {
  const { head, index, place, normal, color } = readNear(file), n = head.corners;
  const offset = [model.near![0] / 10, model.foot / 10, -model.near![1] / 10];
  const positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), colors = new Float32Array(n * 3);
  const rgb = new Color(), build = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    for (let j = 0; j < 3; j++) {
      positions[i * 3 + j] = offset[j] + head.low[j] + head.step * place[k + j];
      normals[i * 3 + j] = normal[k + j];
    }
    rgb.setRGB(color[k] / 255, color[k + 1] / 255, color[k + 2] / 255).convertSRGBToLinear().toArray(colors, i * 3);
    build[k + 2] = -1 - (place[k + 3] & 15);
  }
  return new BufferGeometry().setIndex(new BufferAttribute(index, 1))
    .setAttribute("position", new BufferAttribute(positions, 3)).setAttribute("normal", new BufferAttribute(normals, 3))
    .setAttribute("color", new BufferAttribute(colors, 3)).setAttribute("aBuild", new BufferAttribute(build, 4))
    .setAttribute("aWall", new BufferAttribute(new Float32Array(n * 2), 2));
}

function tierOf(source: Source, scene: SceneData, tier: Tier, terrain: ReturnType<typeof terrainOf>, anchors: Map<string, number[]>, skipped: Set<string>, beds: BufferGeometry[]) {
  const { place, edits, facts } = source, { center, reach } = place, look = lookOf(place);
  const { finish, add, at } = grid(center, tier, anchors), overview = tier === "overview", street = tier === "street";
  const r = reach * 2, box: Box = [-r, -r, r, r], { ground } = terrain;
  let left = overview ? 200_000 : Infinity;
  function draw(kind: Kind, g: BufferGeometry, color?: string, id?: string) {
    const cost = (g.index?.count ?? g.getAttribute("position").count) / 3;
    if (cost > left) { skipped.add(kind); return; }
    left -= cost;
    add(kind, g, color, id);
  }
  const water = look.water ?? LIGHT.water;
  for (const { kind, geometry, x, z, centroidsFrom } of terrain.pieces(overview)) {
    if (street) geometry.userData.step = STREET_UNIT;
    left -= geometry.index!.count / 3;
    add(kind, geometry, kind === "water" ? water : look.ground, undefined, overview ? at(x, z) : undefined, centroidsFrom);
  }
  if (left < 0) throw new Error("Locked terrain exceeds overview triangle budget");
  const drape = street ? terrain.streetPaving() : undefined;
  function lay(kind: Kind, g: BufferGeometry, color: string, level: number) {
    if (!g.attributes.position.count) return;
    if (drape) {
      // Inland water shares a primitive with the sea; only its own vertices may move.
      const lift = kind === "roads" ? 0.010 : kind === "piers" ? 0.008 : kind === "sand" ? 0.005 : 0.003;
      if (kind === "water") {
        const lake = drape(g, 0, STREET_UNIT);
        draw(kind, lake, color);
      } else draw(kind, drape(g, lift), color);
      return;
    }
    const pavement = paving(g, ground, level * terrain.step);
    const laid = terrain.cut ? terrain.cut(pavement) : pavement;
    if (ground.folds) laid.userData.step = terrain.step;
    draw(kind, laid, color);
  }
  const rings = (list?: number[][]) => flatGeometry(clipAll(list, box).map(pairs));
  if (!overview) {
    lay("green", rings(scene.green), look.green, 1);
    lay("sand", rings(scene.sand), LIGHT.sand, 2);
    lay("water", rings(scene.water), water, 2);
    lay("green", rings(scene.islands), look.green, 3);
    lay("sand", rings(sandOnIslands(scene.sand, scene.islands)), LIGHT.sand, 4);
    lay("piers", rings(scene.piers), look.ground, 3);
    const roads = scene.roads.filter(([w]) => street || w >= 7);
    lay("roads", roadGeometry(roads.flatMap(([w, ...line]) => clipLine(line, box, 2).map((points): [number, ...number[]] => [w, ...points]))), look.road, 4);
  }

  const known = (id: string | 0) => howKnown(id, facts, edits);
  const tour = new Set(place.landmarks?.flatMap(l => [l.id, ...l.also ?? []]));
  function shape(kind: "buildings" | "landmarks", g: BufferGeometry, id: string) {
    const { aWall, aBuild } = g.attributes;
    colored(g, look).setAttribute("aWall", aWall).setAttribute("aBuild", aBuild);
    draw(kind, g, undefined, id);
  }
  scene.models?.forEach((m, i) => {
    if (overview && !(m.id && tour.has(m.id)) && !m.open) return;
    const id = m.id || `local:model:${m.name ?? i}`;
    if (street && m.near && m.name) draw("landmarks", detail(m, source.near(m.name)), undefined, id);
    else shape("landmarks", modelGeometry([m], known, [i]), id);
  });
  if (scene.decks?.length) {
    const decks = deckGeometry(scene.decks, look.road, scene.deckColors, {
      ground, banks: scene.banks, posts: scene.posts, paths: scene.deckPaths, floors: scene.floors,
    });
    // A deck can straddle any tier boundary. All its pieces must round their shared corners alike.
    decks.computeBoundingBox();
    const { min, max } = decks.boundingBox!;
    const step = 2 ** Math.ceil(Math.log2(Math.max(1, max.x - min.x, max.y - min.y, max.z - min.z) / 65534));
    const positions = decks.attributes.position.array;
    for (let i = 0; i < positions.length; i++) positions[i] = Math.round(positions[i] / step) * step;
    if (overview) decks.userData.step = step;
    // The deck's top is enough at city scale. Keep the original faces, not a second road generator.
    if (overview) {
      const wall = decks.getAttribute("aWall");
      decks.setIndex(Array.from(decks.index!.array).filter(i => wall.getY(i) < 0));
    }
    draw("bridges", colored(decks, look, true));
  }
  if (!overview) for (const bed of beds) draw("bridges", bed);
  scene.tapers?.forEach((t, i) => shape("landmarks", landmarkGeometry([t], [], ground), `local:taper:${i}`));
  if (scene.beams?.length) shape("landmarks", landmarkGeometry([], scene.beams, ground), "local:beams");
  scene.stadiums.forEach((s, i) => shape("landmarks", buildingGeometry({ buildings: [], stadiums: [s] }, ground, known, look), `local:stadium:${i}`));

  const own = numbersOf(scene.buildings.length, scene.gone);
  const { flat, tiled, numbers } = roofed(scene.buildings, tilesOf(look), own, hutsIn(scene, known));
  const groups = new Map<number, Part[]>();
  for (const p of [...scene.parts ?? [], ...tiled]) {
    const group = groups.get(p[8]);
    if (group) group.push(p); else groups.set(p[8], [p]);
  }
  const jobs: { score: number; make: () => void }[] = [];
  function queue(id: string, height: number, outline: number[], make: () => BufferGeometry) {
    const important = tour.has(id) || !!edits.buildings[id];
    if (!important && tier === "district" && height < 16) return;
    const score = important ? Infinity : overview ? height * Math.sqrt(Math.abs(ShapeUtils.area(pairs(outline)))) : 0;
    jobs.push({ score, make: () => shape(important ? "landmarks" : "buildings", make(), id) });
  }
  for (const [group, parts] of groups) {
    const [p] = parts;
    queue(p[9] || `local:part:${group}`, Math.max(...parts.map(a => a[0])), p.slice(10) as number[], () => partGeometry(parts, known, ground, look));
  }
  flat.forEach((b, i) => queue(b[0] || `local:block:${numbers[i]}`, b[1], b.slice(2) as number[],
    () => buildingGeometry({ buildings: [b], stadiums: [], joinedFrom: street ? scene.joinedFrom : 0 }, ground, known, look, [numbers[i]], true)));
  if (overview) jobs.sort((a, b) => b.score - a.score);
  for (const job of jobs) {
    if (left < 8) { skipped.add("buildings"); break; }
    job.make();
  }
  if (!overview) for (const { x, y, height, shape } of treesIn(source.trees, box)) {
    if (!street && height < 12) continue;
    at(x, -y).trees.push([x, ground(x, -y), -y, height, shape || (look.conifers ? 2 : 1)]);
  }
  return finish();
}

export const hashOf = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");

export async function bake(source: Source, write: (file: string, data: Buffer) => void, tiers: Tier[] = ["overview", "district", "street"]) {
  const { place, edits } = source, scene = applyEdits(source.scene, edits, place.center);
  const credit = [creditOf(place).text, ...new Set(place.sources.filter(s => /public domain/i.test(s.license)).map(s => s.name))].join("; ");
  function save(file: string, data: Buffer) {
    write(file, data);
    return { file, bytes: data.length, gzipBytes: gzipSync(data, { level: 6 }).length, sha256: hashOf(data) };
  }
  const ground = groundOf(scene.hills), spawn = spawnOf(place, scene, ground);
  const hidden = new Set(place.private), { files, rails } = engineFiles(source, hidden);
  const { beds, cut } = rails && tiers.some(tier => tier !== "overview") ? await railBeds(rails, place, scene, ground) : { beds: [], cut: undefined };
  const anchors = new Map<string, number[]>(), tiles = [], skipped = new Set<string>();
  for (const m of scene.models ?? []) if (m.id) anchors.set(m.id, [m.corners[0] / 10, -m.corners[2] / 10]);
  for (const [id, , x, y] of scene.buildings) if (id && !anchors.has(id)) anchors.set(id, [x / 2, -y / 2]);
  for (const p of scene.parts ?? []) if (p[9] && !anchors.has(p[9])) anchors.set(p[9], [p[10] / 2, -p[11] / 2]);
  let terrain: ReturnType<typeof terrainOf> | undefined;
  for (const tier of tiers) {
    // The overview has no track beds. Only open the two levels that draw them.
    const clip = tier === "overview" ? undefined : cut;
    if (!terrain || terrain.cut !== clip) terrain = terrainOf(place, scene, clip);
    for (const [key, tile] of tierOf(source, scene, tier, terrain, anchors, skipped, beds)) {
      const file = `${tier}/${key}.glb`, { data, heights, ...stats } = encode(tile, credit);
      tiles.push({ tier, ...save(file, data), ...stats, heights: source.tileHeights ? heights : undefined });
    }
  }
  const photos = source.photos?.map(({ file, data, bounds }) => ({ ...save(file, data), bounds }));
  const photoPages = source.photoPages?.map(({ file, data, bounds, band }) => ({ ...save(file, data), bounds, band }));
  const notice = source.notice && save("SOURCES.md", source.notice);
  const lights = source.lights && save("lights.json", source.lights);
  const names: Record<string, string> = {};
  for (const id of anchors.keys()) {
    const name = edits.buildings[id]?.name ?? source.facts[id]?.name;
    if (name && !hidden.has(id)) names[id] = name;
  }
  const buildings = save("buildings.json", Buffer.from(JSON.stringify(names)));
  const engine = Array.from(files, ([name, value]) => ({
    path: `${place.id}/${name}.json`, ...save(`engine/${name}.json`, Buffer.from(JSON.stringify(value))),
  }));
  const assets = Object.fromEntries(Array.from(source.assets ?? prototypes(), ([key, g]) => {
    const { data, heights: ignored, ...stats } = prototype(key, g, credit);
    return [key, { ...save(`prototypes/${key.replaceAll(":", "-")}.glb`, data), ...stats }];
  }));
  const materials = {
    water: { color: lookOf(place).water ?? LIGHT.water, roughness: 0.35 },
    glass: [FACADE.glass, -9], lamp: [FACADE.lit, -10], flood: [FACADE.flood], neon: [-13],
    windows: { floorHeight: 3.3, facades: [FACADE.punched, FACADE.glass, FACADE.ribbon, FACADE.piers] },
  };
  const manifest = {
    version: 2, place: place.id, origin: place.center, elevation: zeroOf(scene.hills, place), spawn,
    credit, sources: place.sources, notice, lights, overviewBudgetSkips: [...skipped],
    materials, buildings, engine, photos, photoPages, treeShapes: SHAPES, prototypes: assets, tiles,
  };
  return { ...manifest, bakeId: hashOf(JSON.stringify(manifest)) };
}
