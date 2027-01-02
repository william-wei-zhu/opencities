// The railway in the southwest corner of Sun Moon Lake's map keeps its tracks and platforms. `npm run trains` puts six-car trains with an engine on it, far too long for that branch line, so this takes the trains out.
// node site/scripts/art/sun-moon-lake-rails.mjs, after npm run trains or npm run new.
import { readFileSync, writeFileSync } from "node:fs";

const file = "places/tw/sun-moon-lake/rails.json", rails = JSON.parse(readFileSync(file, "utf8"));
writeFileSync(file, `${JSON.stringify({ ...rails, routes: [], trips: [], trains: {}, cars: {} })}\n`);
