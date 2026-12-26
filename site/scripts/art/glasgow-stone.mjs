// Reads which stone Glasgow's listed buildings are made of, from Historic Environment Scotland's records, and writes packages/opencities/src/builder/cities/gb-glasgow-stone.json, which the builder uses to color the city.
//   node site/scripts/art/glasgow-stone.mjs
// It asks for one record at a time, keeps the answers in .cache/, stops when the site says no, and goes on from there the next time. All of them take about an hour.
// A record that names the color is sure, and so is one that says the stone is painted, as on many early terraces. The others go by their date: the red stone came by rail from about 1890, and every pale one that names its color is older than that or an exception.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url)), CACHE = `${root}.cache/glasgow-listed.json`;
const BOX = [-4.345, 55.81, -4.179, 55.906]; // West, south, east, north.
const MAP = "https://inspire.hes.scot/arcgis/rest/services/HES/HES_Designations/MapServer/0/query";
const PAGE = (id) => `https://portal.historicenvironment.scot/designation/${id}`;
const RED_FROM = 1890;

const save = (kept) => writeFileSync(CACHE, JSON.stringify(kept));
const kept = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : { points: null, records: {} };
if (!kept.points) {
  const ask = new URLSearchParams({ geometry: BOX.join(","), geometryType: "esriGeometryEnvelope", inSR: 4326, outSR: 4326, outFields: "*", returnGeometry: true, f: "json" });
  const got = await (await fetch(`${MAP}?${ask}`)).json();
  kept.points = {};
  for (const { attributes, geometry } of got.features) {
    const id = Object.values(attributes).find((v) => /^LB\d+$/.test(v)), all = geometry.points ?? [[geometry.x, geometry.y]];
    if (id) (kept.points[id] ??= []).push(...all.map(([lon, lat]) => [lat, lon]));
  }
  save(kept);
}

/** The words of a page, without its menus. */
const words = (page) => {
  const text = page.replace(/<(script|style).*?<\/\1>/gs, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, " ");
  const end = text.lastIndexOf("About Listed Buildings");
  return text.slice(text.lastIndexOf("Address/Name of Site", end), end).slice(0, 9000);
};
let asked = 0;
for (const id of Object.keys(kept.points)) {
  if (kept.records[id] !== undefined) continue;
  const answer = await fetch(PAGE(id)).catch(() => null);
  if (!answer?.ok) { console.log(`${id}: ${answer?.status ?? "no answer"}. Run this again later.`); break; }
  kept.records[id] = words(await answer.text());
  if (++asked % 25 === 0) { save(kept); console.log(`Read ${asked} records.`); }
  await new Promise((r) => setTimeout(r, 700));
}
save(kept);

const STONE = "(?:sandstone|ashlar|rubble|freestone|stone|masonry|facade|front)", NOT = "(?![ -](?:brick|tile|granite|terracotta|faience|marble|lion|clyde|cross|sea|gravel|telephone|paint))";
const says = (colors) => new RegExp(`\\b(?:${colors})\\b${NOT}[^.;]{0,40}?\\b${STONE}\\b|\\b(?:ashlar|sandstone|rubble)\\b[^.;]{0,20}\\b(?:${colors})\\b${NOT}`, "i");
const RED = says("red|pink|locharbriggs|corsehill|ballochmyle|dumfriesshire|salmon"), PALE = says("blonde?|cream|yellow|buff|honey|grey|gray|giffnock|bishopbriggs|pale");
const PAINTED = /\bpainted (?:and channelled |and coursed |polished |stugged )?(?:ashlar|stone|masonry|facade|front)|\b(?:ashlar|masonry|facade|front)[, (]+(?:all |now |mostly )?painted\b/i;
const OTHER = /\b(statue|lamp standards?|lamp posts?|fountain|telephone|post box|pillar box|gate ?piers|gateway|gates|railings|monument|memorial|tomb|mausoleum|footbridge|bridge|viaduct|sundial|police box|urinal|gasholder)\b/i;

/** The year that work on it began, or null. "Later 19th century" counts as before the red stone. */
function began(text) {
  const first = text.slice(0, 500), year = [...first.matchAll(/\b(1[6-9]\d\d)\b/g)].map((m) => +m[1]).find((y) => y < 1960);
  if (year) return year;
  const century = /\b(early|mid|later?|earlier)?[ -]*(1[789])th century/i.exec(first);
  return !century ? null : century[2] === "19" ? (/late\b/i.test(century[1] ?? "") ? 1885 : 1860) : (century[2] - 1) * 100 + 50;
}
function stoneOf(record) {
  const text = record.slice(record.indexOf(" Description ", record.indexOf("Coordinates")) + 13).split("References Bibliography")[0], title = record.slice(0, record.indexOf(" LB")).replace("Address/Name of Site", "").split(/\b(?:including|incl|with|and (?:boundary|gate|railings|retaining|garden|area|steps))\b/i)[0];
  const main = text.slice(0, 900);
  if (OTHER.test(title) && !/\bstoreys?\b/i.test(main)) return null;
  const red = RED.exec(text), pale = PALE.exec(text);
  if (red && !(pale?.index < red.index)) return ["red", true];
  if (pale) return ["blond", true];
  if (PAINTED.test(main.slice(0, 450))) return ["painted", true];
  if (/\b(harl|harled|render|rendered|stucco|stuccoed|concrete|faience|portland|brick|(cast[- ]iron|steel)[- ](framed?|clad|front))\b/i.test(main.slice(0, 300))) return null;
  const year = began(text);
  return /ashlar|sandstone|rubble|stone|masonry/i.test(main) && year && year < RED_FROM ? ["blond", false] : null;
}

const buildings = {}, count = {};
for (const [id, points] of Object.entries(kept.points).sort(([a], [b]) => (a < b ? -1 : 1))) {
  const got = kept.records[id] && stoneOf(kept.records[id]);
  count[got ? `${got[0]}, ${got[1] ? "said" : "by date"}` : kept.records[id] ? "not told" : "not read"] = (count[got ? `${got[0]}, ${got[1] ? "said" : "by date"}` : kept.records[id] ? "not told" : "not read"] ?? 0) + 1;
  if (got) buildings[id] = [...got, points.map((p) => p.map((v) => +v.toFixed(5)))];
}
const lines = Object.entries(buildings).map(([id, b]) => `    ${JSON.stringify(id)}: ${JSON.stringify(b)}`);
writeFileSync(`${root}packages/opencities/src/builder/cities/gb-glasgow-stone.json`, `{\n  "about": "Made by site/scripts/art/glasgow-stone.mjs from Historic Environment Scotland's records of listed buildings. Each has its stone, whether the record names the color (true) or only the date tells (false), and where it is.",\n  "buildings": {\n${lines.join(",\n")}\n  }\n}\n`);
console.log(count);
