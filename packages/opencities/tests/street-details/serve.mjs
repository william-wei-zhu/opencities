import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { rooftop } from "./roof-fixture.mjs";

const page = `<!doctype html><meta charset="utf-8">
<title>OpenCities · street detail study</title>
<style>
  body { background: #1b2028; color: white; font: 16px system-ui; max-width: 1024px; margin: 1em auto }
  canvas { max-width: 100%; height: auto !important }
  fieldset { display: flex; flex-wrap: wrap; gap: 1em }
</style>
<script type="importmap">{"imports":{"three":"/three.module.js","three/examples/jsm/utils/BufferGeometryUtils.js":"/BufferGeometryUtils.js"}}</script>
<fieldset><legend>OpenCities · study only · synthetic scenes</legend>
<select aria-label="Fixture">
  <option value="covers">Access covers and grate</option>
  <option value="cables">Pole fittings</option>
  <option value="lamps">Insadong lamps</option>
  <option value="seoul">Seoul tactile paving</option>
  <option value="paving">Tokyo tactile paving</option>
  <option value="signals">Seoul signals</option>
  <option value="tokyo">Tokyo signals</option>
  <option value="roofs">New York roof tank</option>
  <option value="walls">Wall equipment</option>
  <option value="dense">Eight service bays</option>
</select>
<label><input type="checkbox" id="after" checked> Study (off: before)</label>
<label><input type="checkbox" id="night"> Night</label>
<button>Time both (median / p95)</button>
</fieldset>
<pre id="status" role="status"></pre>
<script type="module">
  import("./trial.mjs").catch(error => { document.querySelector("#status").textContent = error.message; throw error; });
</script>`;

const three = import.meta.resolve("three");
const imports = new Map([
  ["/three.module.js", new URL(three)],
  ["/three.core.js", new URL("three.core.js", three)],
  ["/BufferGeometryUtils.js", new URL(import.meta.resolve("three/examples/jsm/utils/BufferGeometryUtils.js"))],
  ["/trial.mjs", new URL("trial.mjs", import.meta.url)],
  ["/local-parts.ts", new URL("local-parts.ts", import.meta.url)],
]);

createServer(async (req, res) => {
  const path = req.url;
  if (req.method !== "GET") return res.writeHead(405).end();
  if (path === "/") return res.writeHead(200, { "Content-Type": "text/html" }).end(page);
  res.setHeader("Content-Type", "text/javascript");
  if (path === "/roof.mjs") return res.end(`export const rooftop = ${JSON.stringify(rooftop)};`);
  const file = /^\/engine\/[\w/-]+\.(ts|mjs)$/.test(path) ? new URL(`../../src${path}`, import.meta.url) : imports.get(path);
  if (!file) return res.writeHead(404).end();
  try {
    const source = await readFile(file, "utf8");
    res.end(path.endsWith(".ts") ? stripTypeScriptTypes(source) : source);
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(38432, "127.0.0.1", () => console.log("Street detail study: http://127.0.0.1:38432/"));
