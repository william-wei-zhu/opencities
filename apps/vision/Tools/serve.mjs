import { createReadStream, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream";

const root = process.env.SPATIAL_ROOT
  ? pathToFileURL(resolve(process.env.SPATIAL_ROOT) + sep)
  : new URL("../../../.cache/spatial/sf-v2/", import.meta.url);
const pointer = readFileSync(new URL("current.json", root));
const { version, bakeId, manifest } = JSON.parse(pointer);
if (version !== 2 || !/^[a-f0-9]{64}$/.test(bakeId) || manifest !== `${bakeId}/manifest.json`) {
  throw new Error("Expected a spatial v2 current.json");
}
const bake = JSON.parse(readFileSync(new URL(manifest, root)));
if (bake.version !== 2 || bake.bakeId !== bakeId) throw new Error("Wrong spatial manifest");
const records = [
  ...bake.tiles, ...(bake.photos ?? []), ...(bake.photoPages ?? []), ...(bake.engine ?? []),
  ...Object.values(bake.prototypes ?? {}), bake.buildings, bake.notice, bake.lights,
];
const files = new Set(records.filter(Boolean).map(({ file }) => `/${bakeId}/${file}`));
files.add(`/${manifest}`);
const host = process.env.HOST ?? "127.0.0.1";

createServer((req, res) => {
  const [path] = req.url.split("?", 1);
  if (req.method !== "GET") return res.writeHead(405).end();
  // Freeze the pointer and the allowlist together until this process restarts.
  if (path === "/current.json") {
    return res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(pointer);
  }
  if (!files.has(path)) return res.writeHead(404).end();
  const file = new URL(path.slice(1), root);
  if (!file.href.startsWith(root.href)) return res.writeHead(404).end();
  res.setHeader("Content-Type", file.pathname.endsWith(".glb") ? "model/gltf-binary"
    : file.pathname.endsWith(".webp") ? "image/webp"
    : file.pathname.endsWith(".md") ? "text/markdown; charset=utf-8" : "application/json");
  const stream = createReadStream(file);
  stream.once("error", () => { if (!res.headersSent) res.writeHead(404).end(); });
  stream.once("open", () => {
    res.setHeader("Vary", "Accept-Encoding");
    if (!file.pathname.endsWith(".webp") && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "")) {
      res.setHeader("Content-Encoding", "gzip");
      pipeline(stream, createGzip(), res, () => {});
    } else {
      pipeline(stream, res, () => {});
    }
  });
}).listen(8787, host, () => {
  console.log(`Serving San Francisco at http://${host}:8787/`);
  for (const { address, family, internal } of Object.values(networkInterfaces()).flat()) {
    if (internal || family !== "IPv4") continue;
    if (host === "0.0.0.0" || host === address) {
      console.log(`Headset: http://${address}:8787/`);
    } else if (host === "127.0.0.1") {
      console.log(`LAN: ${address}. To share on a trusted network restart with HOST=${address}`);
    }
  }
});
