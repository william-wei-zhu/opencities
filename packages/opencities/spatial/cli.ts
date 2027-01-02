import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { endianness } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { makePlace } from "../../../site/scripts/place.mjs";
import { flatten, type Place } from "../src/engine/data.ts";
import { bake, hashOf } from "./bake.ts";
import { photoBand, type Photo, type DetailPage } from "./photos.ts";

const { values: { out }, positionals } = parseArgs({ options: { out: { type: "string" } }, allowPositionals: true });
const [id] = positionals;
if (!out || positionals.length !== 1 || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)) {
  throw new Error("Usage: node --experimental-strip-types packages/opencities/spatial/cli.ts us/san-francisco --out .cache/spatial/sf");
}
if (endianness() !== "LE") throw new Error("Spatial export requires a little-endian host");
const folder = resolve("places", id);
const { files } = await makePlace({
  id, folder, shared: false, near: [], spans: [], touches: false, area: undefined, scenes: undefined,
  preview: true, sharp, makeScenery: undefined,
});
const read = (file: string) => JSON.parse((files.get(file) ?? readFileSync(join(folder, file))).toString());
const trees = join(folder, "trees.bin");
const place: Place = read("place.json");
const photos: Photo[] = [], photoPages: DetailPage[] = [];
for (const [i, half] of (place.photos ?? []).entries()) {
  const name = (["near", "mid", "far"] as const)[i];
  const spot = name !== "far" && place.photoSpots?.[name];
  const [x, y] = spot ? flatten(place.center)(spot) : [0, 0];
  const band = await photoBand(sharp(join(folder, `${name}.webp`)), name, half, x / 2, -y / 2);
  photos.push(...band.photos);
  photoPages.push(...band.photoPages);
}
mkdirSync(out, { recursive: true });
const staging = mkdtempSync(join(out, ".baking-"));
const optional = (name: string) => existsSync(join(folder, name)) ? readFileSync(join(folder, name)) : undefined;
async function publish(root: string) {
  const manifest = await bake({
    place: { ...place, private: JSON.parse(readFileSync(join(folder, "place.json"), "utf8")).private },
    photos, photoPages, tileHeights: true, notice: optional("SOURCES.md"), lights: optional("lights.json"),
    engineInput: name => files.get(name) ?? optional(name),
    scene: read("scene.json"), edits: read("edits.json"),
    facts: existsSync(join(folder, "facts.json")) ? read("facts.json") : {},
    trees: existsSync(trees) ? new Int16Array(Uint8Array.from(files.get("trees.bin") ?? readFileSync(trees)).buffer) : new Int16Array(),
    near: name => Uint8Array.from(gunzipSync(readFileSync(join(folder, "near", `${name}.bin`)))).buffer,
  }, (file, data) => {
    mkdirSync(join(staging, dirname(file)), { recursive: true });
    writeFileSync(join(staging, file), data, { flag: "wx" });
  });
  const { version, bakeId } = manifest, data = JSON.stringify(manifest) + "\n";
  writeFileSync(join(staging, "manifest.json"), data);
  const target = join(root, bakeId);
  if (existsSync(target)) {
    if (readFileSync(join(target, "manifest.json"), "utf8") !== data) throw new Error(`Existing bake ${bakeId} is inconsistent`);
    const records = [...manifest.tiles, ...manifest.engine, ...Object.values(manifest.prototypes),
      ...manifest.photos ?? [], ...manifest.photoPages ?? [], manifest.buildings, manifest.notice, manifest.lights];
    for (const record of records) if (record && hashOf(readFileSync(join(target, record.file))) !== record.sha256) {
      throw new Error(`Existing bake ${bakeId} contains a damaged ${record.file}`);
    }
  } else renameSync(staging, target);
  const pointer = { version, bakeId, manifest: `${bakeId}/manifest.json`, sha256: hashOf(data) };
  writeFileSync(`${staging}.json`, JSON.stringify(pointer) + "\n");
  renameSync(`${staging}.json`, join(root, "current.json"));
  console.log(resolve(target));
  return manifest;
}
const manifest = await publish(out).finally(() => rmSync(staging, { recursive: true, force: true }));
for (const tier of ["overview", "district", "street"]) {
  const tiles = manifest.tiles.filter(tile => tile.tier === tier);
  const sum = (key: "triangles" | "vertices" | "bytes" | "gzipBytes" | "treeCount") => tiles.reduce((n, t) => n + t[key], 0);
  console.log(tier, tiles.length, "tiles,", sum("triangles"), "triangles,", sum("vertices"), "vertices,", sum("bytes"), "GLB bytes,", sum("gzipBytes"), "gzip bytes,", sum("treeCount"), "trees");
}
