import { readFileSync } from "node:fs";
import { SRSP, scotlandGround, scotlandRoofs, scotlandTrees } from "../scotland.mjs";
import { paintStone, stonesOf } from "../stone.mjs";

/** The stone of each listed building, read from Historic Environment Scotland's records by `site/scripts/art/glasgow-stone.mjs`. */
const listed = () => Object.values(JSON.parse(readFileSync(new URL("./gb-glasgow-stone.json", import.meta.url), "utf8")).buildings);

const HES = { name: "Historic Environment Scotland, listed buildings, edited by OpenCities", license: "OGL-UK-3.0", url: "https://portal.historicenvironment.scot", notice: "Contains Historic Environment Scotland and Ordnance Survey data © Historic Environment Scotland - Scottish Charity No. SC045925 © Crown copyright and database right 2026", used: "Which old buildings are blond, red or painted stone" };

/** Pale sandstone from quarries in and around the city, some of it still dark with soot, and red sandstone from Dumfriesshire and Ayrshire. Read from photos in soft daylight, and a little stronger, because the viewer calms a recorded color. Many early terraces are painted white or cream. */
export const STONES = { blond: ["#cdb488", "#c6ab80", "#d3bd95", "#bba27a", "#a8926f"], red: ["#a8695a", "#a06252", "#b0735f", "#985d50"], painted: ["#ddd6c6", "#e4dfd3", "#cfc6b3"] };

const KINDS = /^(yes|residential|apartments|terrace|house|detached|semidetached_house|retail|commercial|office|school|hotel|pub|church|hall|public|civic)$/;
/** Buildings whose stone a photo shows, by map id: George House, and the newer part of the City Chambers. The Riverside Museum isn't stone at all. */
const SEEN = { 905726: "blond", 199383239: "blond", 13348001: "zinc", 169116496: "blond", 169116497: "blond" };
/** Scottish and Welsh slate, which covers nearly every old roof here. */
const SLATES = ["#575d63", "#62676b", "#4f555c", "#6b6e71"];

/** How far away a listed building may tell about this one, or 0 when it looks too new. Tenements have high rooms, so three or more floors of 3 m and over are old, and lower floors are not. A villa takes only the stone of its own street. `eaves` is the middle of the roof when the scan found no slopes, as on one with many dormers and chimneys. */
export function oldStone(t, size, eaves, rise) {
  const floors = parseFloat(t["building:levels"]), year = parseInt(t.start_date ?? t.year_of_construction, 10);
  if (year >= 1925 || !KINDS.test(t.building ?? "") || t["roof:shape"] === "flat" || (floors > 0 && eaves / floors < 3.05)) return 0;
  if (eaves >= (rise > 0 ? 10.5 : 13) && eaves < 22 && size > 60 && size < 3000) return 450;
  return rise > 0 && eaves >= 6 && eaves < 10.5 && size > 110 && size < 900 ? 90 : 0;
}

async function roofs(buildings, box, options) {
  const got = await scotlandRoofs(buildings, box, options);
  options.say?.(`Gave ${paintStone(buildings, stonesOf(buildings, listed(), options.center, oldStone, ["blond", "red"], SEEN), STONES, SLATES, got.sections)} buildings the color of their stone.`);
  return { ...got, also: [HES] };
}

// Glasgow, whose tenements are pale sandstone until about 1890 and red after that.
export default {
  box: [55.76, -4.45, 55.95, -4.05], ground: scotlandGround, whole: true, joins: true, rails: true, roofs,
  source: { ...SRSP, used: "Bare ground, and heights and shapes of roofs" },
  trees: { source: { ...SRSP, used: "Positions and heights of trees" }, read: scotlandTrees },
};
