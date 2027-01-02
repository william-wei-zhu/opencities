// From the repository root:
// node site/scripts/art/willamette-bridges.mjs places/us/portland GITHUB_USERNAME [name ...]
// Choose individual crossings by their short ids. The geometry is in meters.
// Use steel-frame in place of steel to refresh only its light shape on an
// existing map, without rebuilding the detailed files or fitting rails again.
// Survey, engineering dimensions, inferred details and rebuild notes are in SOURCES.md.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addLandmark, addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { readGlb } from "../../../packages/opencities/src/builder/glb.mjs";
import { lightShape, packNear } from "../../../packages/opencities/src/builder/detail.mjs";
import { withLandmarks } from "../../../packages/opencities/src/builder/tour.mjs";
import { drawBascule } from "./willamette-bascules.mjs";
import { crossingProfile, crossingPoint, fitWalks, phoneBridge } from "./portland-burnside-approaches.mjs";
import { drawFixed } from "./willamette-fixed.mjs";
import { alignRails } from "./willamette-rails.mjs";
import { drawLift } from "./willamette-lifts.mjs";
import { along, glb, shape } from "./tools.mjs";

// The map's planar coordinates are meters east and north from central Portland.
// Road profiles are pairs of distance from the west and deck elevation.
// Follow existing street levels where there is a mapped deck. Tilikum uses
// class 17 lidar returns directly. Only remove posts on the named road widths.
// prettier-ignore
const bridges = [
  { id: "ross-island", name: "Ross Island Bridge", way: 123374695, color: "#25567b", width: 15.74, posts: [15.5],
    start: [680.809, -2130.408], end: [1259.22, -2066.03],
    profile: [[0,35.85],[118.35,38.6],[223.05,41.3],[258.25,41.4],[521.85,36.5],[557.05,35.6],[568.65,34.8],[581.98,34.85]] },
  { id: "tilikum", name: "Tilikum Crossing", way: 285156477, color: "#e7e5dc", width: 23, posts: [3],
    start: [662.72, -1858.06], end: [1046.84, -1500.59],
    profile: [[0, 16.8], [52, 19.3], [105, 21.8], [157, 24.3], [210, 26.8], [236, 27.4], [262, 27.6], [288, 27.3], [315, 26.6], [367, 24.1], [419, 21.6], [472, 19.1], [525, 16.7]] },
  { id: "marquam", name: "Marquam Bridge", way: 123689401, color: "#b4b7ad", width: 18.1, posts: [15.5],
    start: [561.417, -1454.645], end: [819.09, -1233.36],
    profile: [[0,48.6],[166.85,51],[178.95,51],[190.95,51],[238.85,50.2],[262.95,50.2],[322.85,48.7],[339.65,48.3]] },
  { id: "hawthorne", name: "Hawthorne Bridge", way: 681301899, color: "#427763", width: 21.9, posts: [5, 7.5],
    start: [358, -682], end: [753, -829],
    profile: [[0, 16.4], [75, 18.5], [150, 18.5], [210, 17.7], [320, 15.9], [422, 14.1]] },
  { id: "morrison", name: "Morrison Bridge", way: 5531324, color: "#6a7277", width: 27.4, posts: [21.5],
    start: [537, -197], end: [754, -280], replaces: ["w392702864","w392702866"],
    profile: [[0, 21.3], [65, 24.5], [119, 25.3], [173, 24.6], [233, 21.5]] },
  { id: "burnside", name: "Burnside Bridge", way: 117996189, color: "#bb936f", width: 26.2, posts: [18],
    start: [694, 343.5], end: [934, 336.5], replaces: ["w392706131"],
    profile: crossingProfile },
  { id: "steel", name: "Steel Bridge", way: 30288924, color: "#413c39", width: 22, posts: [5],
    start: [589.53, 775.99], end: [789.95, 906.78],
    profile: [[0, 24.05], [35, 26.2], [57, 27.05], [87, 27.1], [152, 27.25], [239, 27.3]] },
  { id: "broadway", name: "Broadway Bridge", way: 119646676, color: "#ac4d3c", width: 20.8, posts: [14.5],
    start: [58, 1126], end: [443, 1433.5], replaces: ["w392707015","w392707016"],
    profile: [[0, 21.4], [32.3, 22.5], [172.9, 27.9], [208.5, 28.9], [261.1, 30], [271.4, 30], [294.9, 30.7], [312, 30.9],
      [316.6, 30.9], [344.4, 30.4], [353.3, 29.9], [363.6, 29.9], [458.6, 27.6], [501.6, 26]] },
];
const [folder, by, ...requested] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the Portland folder and your GitHub username.");
const frameOnly = requested.includes("steel-frame");
if (frameOnly) {
  if (requested.includes("steel")) throw Error("Choose steel or steel-frame, not both.");
  requested[requested.indexOf("steel-frame")] = "steel";
}
for (const id of requested) if (!bridges.some((b) => b.id === id)) throw Error("Unknown bridge " + id);
const read = (file) => JSON.parse(readFileSync(join(folder, file), "utf8"));
const place = read("place.json");
if (place.id !== "us/portland" || place.center.join() !== "45.52,-122.678") throw Error("Check the Portland origin.");
const map = project(place.center);
const output = ".cache/willamette";
mkdirSync(output, { recursive: true });
for (const b of bridges) {
  if (requested.length && !requested.includes(b.id)) continue;
  const [x, y] = b.start,
    dx = b.end[0] - x,
    dy = b.end[1] - y;
  const L = Math.hypot(dx, dy),
    c = dx / L,
    s = dy / L,
    w = b.width / 2,
    metal = b.color;
  const deck = (u) => along(b.profile, u);
  const base = Math.round(10 * deck(L / 2)) / 10;
  const spot = (u) => {
    const { lat, lon } = map.from([2 * (x + c * u), 2 * (y + s * u)]);
    return [lat, lon].map((n) => Math.round(n * 1e6) / 1e6);
  };
  // u follows the bridge, v goes to the left, h is above the riding surface.
  const g = shape();
  const point = b.id === "burnside" ? crossingPoint : ([u, v, h]) => [(u - L / 2) * c - v * s, deck(u) + h - base + 0.2, -(u - L / 2) * s - v * c];
  const panels = (a, z, n, draw) => {
    for (let i = 0; i < n; i++) draw(a + ((z - a) * i) / n, a + ((z - a) * (i + 1)) / n, i);
  };
  const options = { id: b.id, g, point, deck, L, panels, metal, profile: b.profile };
  const scene = read("scene.json");
  let plain;
  if (b.id === "steel") {
    const frame = shape();
    drawLift({ ...options, g: frame, steel: true, plain: true });
    const data = glb(frame);
    if (frameOnly) {
      const model = read("models/steel-bridge.json");
      if (model.building !== "w" + b.way || model.at.join() !== spot(L / 2).join()) throw Error("Check the Steel Bridge alignment.");
      Object.assign(model, await lightShape((await readGlb(data)).soup));
      saveModel(folder, model);
      writeFileSync(join(folder, "scene.json"), JSON.stringify(addToScene(scene, model, place.center)));
      continue;
    }
    plain = join(output, "steel-frame.glb");
    writeFileSync(plain, data);
  }
  if (b.id === "hawthorne" || b.id === "steel") drawLift({ ...options, steel: b.id === "steel" });
  else if (["broadway", "burnside", "morrison"].includes(b.id)) drawBascule(options);
  else drawFixed(options);
  if (b.id === "hawthorne") {
    const { drawApproaches, fitRoads } = await import("./portland-hawthorne.mjs");
    fitRoads(scene);
    drawApproaches(scene, options);
  }
  const file = join(output, b.id + ".glb");
  writeFileSync(file, glb(g));
  writeFileSync(
    join(output, b.id + ".json"),
    JSON.stringify(
      {
        name: b.name,
        by,
        source: "https://www.openstreetmap.org/way/" + b.way,
        license: "ODbL-1.0",
        at: spot(L / 2),
        originElevation: base - 0.2,
        axes: ["east", "up", "south"],
        units: "meters",
        start: b.start,
        end: b.end,
        profile: b.profile,
        center: place.center,
      },
      null,
      2,
    ) + "\n",
  );
  if (Math.max(Math.abs(x + dx / 2), Math.abs(y + dy / 2)) > scene.reach) throw Error(b.name + " falls outside the map.");
  const source = "https://www.openstreetmap.org/way/" + b.way;
  await addLandmark(
    folder,
    file,
    {
      id: b.id === "tilikum" ? "tilikum-crossing" : b.id + "-bridge",
      plain,
      name: b.name,
      building: "w" + b.way,
      by,
      at: spot(L / 2),
      source,
      credit: "OpenStreetMap contributors",
      license: "ODbL-1.0",
      replaces: b.replaces,
      // Let rays pass through the open spaces below the deck.
      hollow: b.id === "burnside",
      road: { height: base, width: b.width, ends: [spot(0), spot(L)] },
      notes:
        "Drawn by site/scripts/art/willamette-bridges.mjs from mapped roads, public engineering records and the 2019 Metro lidar survey. Hidden framing, piers, lights and finishes are approximate. See SOURCES.md. Rerun after rebuilding roads.",
    },
    console.log,
  );
  if (b.id === "burnside") {
    // Like the float, use longer intervals for shade on straight members.
    // Keep the original full drawing separate from the fitted phone rails.
    const { soup, ...pictures } = await readGlb(readFileSync(file));
    const { full, faces } = await packNear(soup, { ...pictures, long: 26 });
    writeFileSync(join(folder, "near", "burnside-bridge.bin"), full);
    console.log("Burnside desktop:", faces, "triangles,", full.length, "bytes.");
    const { small, smallFaces } = await phoneBridge(g => drawBascule({ ...options, g }));
    writeFileSync(join(folder, "near", "burnside-bridge-small.bin"), small);
    console.log("Fitted phone railings:", smallFaces, "triangles,", small.length, "bytes.");
  }
  if (b.id === "tilikum" || b.id === "steel") {
    const rail = read("rails.json");
    alignRails(rail, b);
    writeFileSync(join(folder, "rails.json"), JSON.stringify(rail));
  }
  const updated = read("scene.json");
  if (b.id === "burnside") fitWalks(updated);
  if (b.id === "hawthorne") {
    updated.decks = scene.decks;
    updated.deckColors = scene.deckColors;
    updated.deckPaths = scene.deckPaths;
    updated.hills = scene.hills;
    updated.posts = scene.posts;
  }
  updated.posts = updated.posts.filter(([px, py, pz, , width]) => {
    const east = px / 2 - x,
      north = py / 2 - y,
      u = east * c + north * s,
      v = north * c - east * s;
    // Keep the mapped Tilikum path, approaches and off-span supports. Only the
    // 3 m path south of the center line can have duplicate posts under the stays.
    if (b.id === "tilikum" && (v < -12 || v > -6)) return true;
    const z = pz / 2 - deck(u);
    return (
      !b.posts.includes(width) ||
      u < 0 ||
      u > L ||
      Math.abs(v) > w + 1 ||
      (Math.abs(z) > 1.25 && !(b.id === "marquam" && Math.abs(z + 7) < 1.25))
    );
  });
  if (scene.posts.length !== updated.posts.length)
    console.log("Replaced " + (scene.posts.length - updated.posts.length) + " generated supports.");
  writeFileSync(join(folder, "scene.json"), JSON.stringify(updated));
  const text = readFileSync(join(folder, "place.json"), "utf8");
  writeFileSync(join(folder, "place.json"), withLandmarks(text, place.landmarks));
}
