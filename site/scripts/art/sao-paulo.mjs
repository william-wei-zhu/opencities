// São Paulo's landmarks. Rebuild with: node site/scripts/art/sao-paulo.mjs OUT_FOLDER [id ...]
// npm run landmark makes both sizes for the street and the small shape used in a distant view.
// All dimensions are meters. References are in the building file, or in the drawing
// script for a landmark whose height is only an estimate from scaled plans.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cathedral } from "./sao-paulo/se.mjs";
import { luz } from "./sao-paulo/luz.mjs";
import { saoJoao } from "./sao-paulo/centro.mjs";
import { theatro } from "./sao-paulo/theatro.mjs";
import { esplanada } from "./sao-paulo/esplanada.mjs";
import { mercado } from "./sao-paulo/mercado.mjs";
import { ipiranga } from "./sao-paulo/ipiranga.mjs";
import { terrace } from "./sao-paulo/ipiranga-terrace.mjs";
import { jardim } from "./sao-paulo/jardim.mjs";

const landmarks = {
  "catedral-da-se": ["w8093737", cathedral],
  "estacao-da-luz": ["w8105832", luz],
  "edificio-sao-joao": ["w425691597", saoJoao],
  "theatro-municipal-de-sao-paulo": ["w46927931", theatro],
  "esplanada-lina-bo-bardi": ["w1370081498", esplanada],
  "mercado-municipal-de-sao-paulo": ["r4602996", mercado],
  "museu-paulista": ["w166784137", ipiranga],
  "esplanada-do-museu-paulista": ["w680090112", terrace],
  "jardim-frances-do-ipiranga": ["r2640643", jardim],
};

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("Choose a folder for the GLB files.");
mkdirSync(folder, { recursive: true });
for (const id of only.length ? only : Object.keys(landmarks)) {
  const [building, draw] = landmarks[id];
  const { k, at, adapted, replaces = [], estimate, far, phone, partly } = await draw();
  const { name, by, facts } = estimate ?? JSON.parse(readFileSync(`places/br/sao-paulo/buildings/${building}.json`, "utf8"));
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
  let extra = replaces.length ? " --replaces " + replaces.join(",") : "";
  if (partly) extra += " --partly";
  if (phone) {
    const small = join(folder, id + "-phone.glb");
    writeFileSync(small, phone.save());
    extra += ` --phone "${small}"`;
  }
  if (far) {
    // Only permanent obstacles and surfaces underfoot belong in this file.
    const light = join(folder, id + "-far.glb");
    writeFileSync(light, far.save());
    extra += ` --far "${light}"`;
  }
  const notes = estimate?.notes ?? `See buildings/${building}.json for the measurements, estimates and open references.`;
  console.log(`npm run landmark -- places/br/sao-paulo "${file}" --building ${building}${extra} --name "${name}" --at="${at.join(",")}" --by ${by} --source https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/sao-paulo.mjs --license MIT --notes "${credit} ${notes}"`);
}
