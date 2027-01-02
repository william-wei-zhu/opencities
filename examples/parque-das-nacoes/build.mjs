// Builds the north-east of Lisbon: Parque das Nações, with Moscavide, Portela and parts of Olivais and Sacavém.
//
//   node examples/parque-das-nacoes/build.mjs .cache/Lisbon.osm.pbf
//
// README.md says more. `npm run new` makes the map as it does for any place. This moves it here, and then adds the measured heights and roofs, the bridge and the landmarks.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const extract = process.argv[2], made = "places/pt/parque-das-nacoes", map = "examples/parque-das-nacoes/map", run = (...args) => execFileSync(process.execPath, args, { stdio: "inherit" });
if (!extract) throw new Error("Say which map file to read, a .osm.pbf that holds the whole square.");
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
const read = (folder) => JSON.parse(readFileSync(`${folder}/place.json`, "utf8")), old = read(map);

if (!existsSync(made)) run("packages/opencities/bin/opencities.mjs", "new", "Parque das Nações, Lisboa", "--name", "Parque das Nações", `--at=${old.center}`, "--reach", String(old.reach), "--within", "Lisbon", "--extract", extract);
// It belongs to Lisbon, so it has no name, border or people of its own.
const { photos, counts, relief, built, sources, wildGrass } = read(made), own = old.sources.filter((s) => !sources.some((q) => q.url === s.url));
rmSync(`${made}/border.json`, { force: true }); rmSync(`${map}/models`, { recursive: true, force: true }); rmSync(`${map}/near`, { recursive: true, force: true });
cpSync(made, map, { recursive: true });
writeFileSync(`${map}/place.json`, `${JSON.stringify({ ...old, photos, counts, relief, built, ...(wildGrass && { wildGrass }), sources: [...sources, ...own] }, null, 2)}\n`);
rmSync(made, { recursive: true });
// Homes that the map names after the people who live there keep their shape and lose their names, as AGENTS.md asks under "Keep private homes out".
const hidden = new Set(old.private ?? []), edit = (file, change) => { const data = JSON.parse(readFileSync(`${map}/${file}`, "utf8")); change(data); return data; };
writeFileSync(`${map}/facts.json`, `{\n${Object.entries(edit("facts.json", (f) => { for (const id of hidden) if (f[id]) for (const k of ["name", "names", "website", "wikidata", "wikipedia"]) delete f[id][k]; })).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
const { shops, ...street } = edit("street.json", (s) => { s.shops = s.shops.filter((x) => !hidden.has(x.id)); });
writeFileSync(`${map}/street.json`, `${JSON.stringify(street).slice(0, -1)},"shops":[\n${shops.map((x) => JSON.stringify(x)).join(",\n")}\n]}\n`);

run("examples/parque-das-nacoes/heights.mjs");
run("examples/parque-das-nacoes/roofs.mjs");
run("packages/opencities/bin/opencities.mjs", "bridges", map);
run("site/scripts/art/parque-das-nacoes.mjs");
