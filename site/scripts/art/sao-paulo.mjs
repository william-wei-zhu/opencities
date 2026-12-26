// São Paulo's landmarks. Rebuild with: node site/scripts/art/sao-paulo.mjs OUT_FOLDER [id ...]
// npm run landmark makes both sizes for the street and the small shape used in a distant view.
// All dimensions are meters. Each building file gives the references and the estimates.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cathedral } from "./sao-paulo/se.mjs";
import { luz } from "./sao-paulo/luz.mjs";
import { saoJoao } from "./sao-paulo/centro.mjs";

const landmarks = {
  "catedral-da-se": ["w8093737", cathedral],
  "estacao-da-luz": ["w8105832", luz],
  "edificio-sao-joao": ["w425691597", saoJoao],
};

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("Choose a folder for the GLB files.");
mkdirSync(folder, { recursive: true });
for (const id of only.length ? only : Object.keys(landmarks)) {
  const [building, draw] = landmarks[id];
  const { name, by, facts } = JSON.parse(readFileSync(`places/br/sao-paulo/buildings/${building}.json`, "utf8"));
  const { k, at, adapted, replaces = [] } = await draw();
  let triangles = 0, top = -Infinity;
  for (const [material, p] of k.s.sets) {
    if (p.length % 9 || !p.every(Number.isFinite)) throw new Error(`Broken geometry in ${id}, ${material}`);
    for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    triangles += p.length / 9;
  }
  if (facts?.height && Math.abs(facts.height.value - top) > 0.05) throw new Error(`${id} reaches ${top} m. Check its measured height.`);
  const file = join(folder, id + ".glb");
  writeFileSync(file, k.save());
  console.log(`${name}: ${triangles.toLocaleString("en")} triangles, ${top.toFixed(2)} m.`);
  const credit = adapted ? `Adapted by ${by} from their own sampa.world ${adapted}.` : "Drawn for OpenCities.";
  const extra = replaces.length ? " --replaces " + replaces.join(",") : "";
  console.log(`npm run landmark -- places/br/sao-paulo "${file}" --building ${building}${extra} --name "${name}" --at="${at.join(",")}" --by ${by} --source https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/sao-paulo.mjs --license MIT --notes "${credit} See buildings/${building}.json for the measurements, estimates and open references."`);
}
