// The Eiffel Tower at Paris Las Vegas is a replica at half scale, so it uses the Paris tower that is already in this repository.
// Reads its close-up file back into a .glb, at the size given. Run with:
//   node site/scripts/art/half-eiffel.mjs OUT.glb 164.6
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { readNear } from "../../../packages/opencities/src/engine/near.ts";
import { glb, shape } from "./tools.mjs";

const [out, tall = "164.6"] = process.argv.slice(2);
if (!out) throw new Error("Say where to save it: node site/scripts/art/half-eiffel.mjs OUT.glb 164.6");

const file = gunzipSync(readFileSync(new URL("../../../places/fr/paris/near/eiffel-tower.bin", import.meta.url)));
const { head, index, place, color } = readNear(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
/** The names `npm run landmark` knows, by the number each surface is stored as. The Paris tower uses only these. */
const NAMES = { 1: "stone", 5: "metal", 8: "glass" };
const at = (i, j) => place[i * 4 + j] * head.step + head.low[j];

let top = 0;
for (let i = 0; i < head.corners; i++) top = Math.max(top, at(i, 1));
const k = Number(tall) / top, s = shape();
for (let t = 0; t < index.length; t += 3) {
  const three = [index[t], index[t + 1], index[t + 2]], i = three[0], name = NAMES[place[i * 4 + 3] & 15];
  if (!name) throw new Error(`Surface ${place[i * 4 + 3]} has no name here.`);
  const hex = [0, 1, 2].map((j) => color[i * 4 + j].toString(16).padStart(2, "0")).join("");
  // The iron is lit from top to bottom after dark, so it is called a lamp. By day it looks the same.
  s.tri(`${name === "metal" ? "lamp" : name} #${hex}`, ...three.map((c) => [0, 1, 2].map((j) => at(c, j) * k)));
}
writeFileSync(out, glb(s));
console.log(`${out}: ${(index.length / 3).toLocaleString("en")} triangles, ${(top * k).toFixed(1)} m tall, ${(k * 100).toFixed(1)}% of the Paris tower.`);
