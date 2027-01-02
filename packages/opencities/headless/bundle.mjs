import { build } from "esbuild";
import { fileURLToPath } from "node:url";

await build({
  entryPoints: [fileURLToPath(new URL("engine.mjs", import.meta.url))],
  bundle: true, format: "iife", globalName: "OpenCities", target: "es2022",
  outfile: ".cache/headless.js",
});
