// Makes the shapes of the wild animals in national parks, from our own code and with nobody else's models:
//   node site/scripts/art/beasts.mjs            writes site/public/drive/beasts/
//   node site/scripts/art/beasts.mjs --look elk writes only pictures of them, into .cache/beasts/
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { gzipSync } from "node:zlib";
import { cast } from "./beast-clay.mjs";
import { KINDS } from "./beast-kinds.mjs";
import { patterned } from "./beast-coats.mjs";
import { pack } from "./beast-pack.mjs";
import { sheet, shoot } from "./beast-look.mjs";

const root = new URL("../../../", import.meta.url).pathname;
/** One animal: its file, or its pictures. */
async function make(id, look) {
  const b = KINDS[id](), shapes = await cast({ ...b, cell: (b.at.H * (b.cell ?? 1)) / 72, near: b.near ?? 2600, far: b.far ?? 420 }), H = b.at.H, about = { near: shapes.near.index.length / 3, far: shapes.far.index.length / 3 };
  if (!look) { const file = gzipSync(pack(b, shapes), { level: 9 }); writeFileSync(`${root}site/public/drive/beasts/${id}.bin`, file); return { id, about, bytes: file.length }; }
  const shot = { span: H * (b.span ?? 2.5), mid: [0, H * (b.mid ?? 0.72), -H * (b.ahead ?? 0.12)], pattern: patterned(b), wide: 400, tall: 300 };
  return { id, about, name: `${id}, ${H} m high, ${about.near} and ${about.far} triangles`, pictures: await Promise.all([shoot(shapes.near, { ...shot, turn: Math.PI / 2, rise: 0.05 }), shoot(shapes.near, { ...shot, turn: Math.PI - 0.65 }), shoot(shapes.near, { ...shot, turn: 0.75 }), shoot(shapes.far, { ...shot, turn: Math.PI / 2, rise: 0.05 })]) };
}
if (!isMainThread) { parentPort.on("message", async (id) => parentPort.postMessage(id ? await make(id, workerData.look) : process.exit())); } else {
  const args = process.argv.slice(2), look = args.includes("--look"), only = args.filter((a) => !a.startsWith("--")), kinds = only.length ? only : Object.keys(KINDS), left = [...kinds], done = new Map(), start = performance.now();
  mkdirSync(`${root}${look ? ".cache/beasts" : "site/public/drive/beasts"}`, { recursive: true });
  await Promise.all(Array.from({ length: Math.min(kinds.length, Math.max(1, availableParallelism() - 3)) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { look } }), next = () => { const id = left.shift(); w.postMessage(id ?? null); if (!id) ok(); };
    w.on("message", (r) => { done.set(r.id, r); if (!look) console.log(r.id, r.about.near, r.about.far, r.bytes); next(); }); w.on("error", no); next();
  })));
  if (look) for (let i = 0; i * 6 < kinds.length; i++) await sheet(kinds.slice(i * 6, i * 6 + 6).map((id) => { const r = done.get(id); return { ...r, pictures: r.pictures.map((p) => Buffer.from(p)) }; }), `${root}.cache/beasts/look${i || ""}.png`, 400, 300);
  console.log(kinds.length, "animals in", Math.round((performance.now() - start) / 1000), "s");
}
