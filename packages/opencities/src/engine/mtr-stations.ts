import * as THREE from "three";
import { flatten } from "./data.ts";
import * as boards from "./explore/signs/station-board.js";
import { stationBoardFromTDK } from "./explore/signs/tdk.js";
import { footingOf, topOf, type Footing } from "./footing.ts";
import { drawNames, platformMounts, type NamedMount } from "./platform-signs.ts";
import { lineOf, type Point, type Rails } from "./rails.ts";

// OpenStreetMap contributors (ODbL), Hong Kong rails, scene and signs. The first
// point locates the pair of stops, not a door. See Hong Kong's SOURCES.md.
const STATIONS: {
  chinese: string; english: string; building: string; at: [number, number];
  entrances: [lat: number, lon: number, facing: number][];
}[] = [
  {
    chinese: "海洋公園", english: "Ocean Park", building: "w391176774", at: [22.248676, 114.174364],
    entrances: [[22.2480707, 114.1745306, 162], [22.2483354, 114.1738402, 51], [22.248911, 114.1749711, 263]],
  },
  {
    chinese: "黃竹坑", english: "Wong Chuk Hang", building: "w302998785", at: [22.247884, 114.167509],
    entrances: [[22.2477339, 114.1669095, 77], [22.2481012, 114.1676575, 210], [22.2482035, 114.1680915, 347], [22.247909, 114.1680534, 167]],
  },
];

/** A point on platforms[deck], with the train's direction there. Stop is the index in routes[route].stops. */
export type MtrCall = Point & { deck: number; route: number; stop: number; dx: number; dz: number };

/** Facing is the mapped entrance bearing clockwise from north. Entrance level and
 * the connection to the platform are unknown, so no street height or stairs are implied. */
export function mtrStations(rails: Rails, center: [number, number], tracks = footingOf(rails)) {
  const project = flatten(center);
  const spot = (at: [number, number]) => {
    const [east, north] = project(at);
    return { x: east / 2, z: -north / 2 };
  };
  const stations = STATIONS.map(({ chinese, english, building, at, entrances }) => ({
    name: `${chinese} ${english}`, chinese, english, building, service: "SIL" as const, ...spot(at), calls: [] as MtrCall[],
    entrances: entrances.map(([lat, lon, facing]) => ({ lat, lon, facing, ...spot([lat, lon]) })),
  }));
  rails.routes.forEach((way, route) => {
    if (way.name !== "SIL" || way.long <= 0) return;
    // Match the timetable's distances to the simplified line, as in buildRails.
    const line = lineOf(way.line), at = [0];
    for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
    way.stops.forEach(([distance], stop) => {
      if (way.hidden.some(([from, to]) => from <= distance && distance <= to)) return;
      const along = distance * at[at.length - 1] / way.long;
      const i = at.findIndex((d, j) => j > 0 && d >= along);
      if (i < 1 || at[i] === at[i - 1]) return;
      const a = line[i - 1], b = line[i], length = at[i] - at[i - 1], t = (along - at[i - 1]) / length;
      const x = a.x + t * (b.x - a.x), z = a.z + t * (b.z - a.z), y = a.y + t * (b.y - a.y);
      const station = stations.find((s) => Math.hypot(s.x - x, s.z - z) < 20);
      if (!station || ![2, 3, 4, 5].includes(tracks.beside(x, y, z) ?? -1)) return;
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
      // Four meters off each track is inside its own deck, short of the seam
      // between the two halves at Wong Chuk Hang. This is not a door reach.
      const matches: MtrCall[] = [];
      for (const offset of [-4, 4]) {
        const px = x + offset * dz, pz = z - offset * dx;
        rails.platforms.forEach((_, deck) => {
          const top = topOf(tracks.platform(deck), px, pz);
          if (top !== null && Math.abs(top - y - 0.76) < 0.8) matches.push({ deck, route, stop, x: px, y: top, z: pz, dx, dz });
        });
      }
      if (matches.length === 1) station.calls.push(matches[0]);
    });
  });
  return stations.filter((s) => s.calls.length);
}

export function mtrPlatforms(data: Rails, center: [number, number], footing: Footing, fonts?: string) {
  const station = mtrStations(data, center, footing).find((s) => s.building === "w391176774");
  if (!station) return;
  const { system, sign: { name, ...label } } = stationBoardFromTDK({
    style: { preset: "hk_mtr" },
    station: { name: station.chinese, name_en: station.english },
  });
  const signs: NamedMount[] = [];
  for (const call of station.calls) {
    const { deck, dx, dz } = call;
    if (station.calls.some((other) => other !== call && other.deck === deck)) continue;
    // The matched point is four meters left of the running line.
    const track = { x: call.x - 4 * dz, z: call.z + 4 * dx };
    for (const mount of platformMounts(footing.platform(deck), undefined, { track }))
      signs.push({ ...mount, name, detail: { system, ...label } });
  }
  if (signs.length) return drawNames(signs, fonts, boards);
}

// Estimated half-dimensions. The roof of w302998785 spans 23.48–24.98 m above map zero.
const ALONG = 1, ACROSS = 0.65, ROOF = 24.95, CREAM = "#EFE9DB";
type Pier = Point & { dx: number; dz: number };

function islandPiers(calls: MtrCall[], footing: Footing) {
  const [a, b] = calls;
  if (calls.length !== 2 || a.route === b.route || a.deck === b.deck || a.dx * b.dx + a.dz * b.dz > -0.99) return;
  const [north, south] = (a.dx > 0 ? [a, b] : [b, a]).map((c) => footing.platform(c.deck));
  const seam = north.ring.filter((p) => south.ring.some((q) => q.x === p.x && q.y === p.y && q.z === p.z)).sort((p, q) => p.x - q.x);
  if (seam.length !== 4 || Math.abs(Math.hypot(seam[3].x - seam[0].x, seam[3].z - seam[0].z) - 76) > 1) return;

  const piers: Pier[] = [];
  for (const t of [0.4, 0.6]) {
    const x = seam[0].x + t * (seam[3].x - seam[0].x);
    const i = seam.findIndex((p) => p.x >= x), p = seam[i - 1], q = seam[i];
    if (!p || !q) return;
    const slope = (q.z - p.z) / (q.x - p.x), z = p.z + slope * (x - p.x);
    const dx = 1 / Math.hypot(1, slope), dz = dx * slope;
    const y = topOf(north, x, z);
    if (y === null || Math.abs(y - 16) > 0.5 || Math.abs((topOf(south, x, z) ?? Infinity) - y) > 0.01) return;
    // Set the foot into the lower slope. Both track-facing sides need a clear walking lane.
    let base = y;
    for (const u of [-ALONG, ALONG]) for (const v of [-2.5, -ACROSS, ACROSS, 2.5]) {
      const floor = topOf(v < 0 ? north : south, x + dx * u - dz * v, z + dz * u + dx * v);
      if (floor === null || Math.abs(floor - y) > 1) return;
      if (Math.abs(v) === ACROSS) base = Math.min(base, floor);
    }
    piers.push({ x, y: base - 0.03, z, dx, dz });
  }
  return piers;
}

/** The two central name piers in the platform panorama, not a row of freestanding boards. */
export function mtrPiers(data: Rails, center: [number, number], footing: Footing, fonts?: string) {
  const station = mtrStations(data, center, footing).find((s) => s.building === "w302998785");
  const piers = station && islandPiers(station.calls, footing);
  if (!station || !piers) return;
  const { system, sign } = stationBoardFromTDK({
    style: { preset: "hk_mtr", band_color: CREAM },
    station: { name: station.chinese, name_en: station.english },
  });
  const group = new THREE.Group(), material = new THREE.MeshBasicMaterial({ vertexColors: true });
  let disposed = false;
  const canvas = typeof document !== "undefined" ? document.createElement("canvas") : undefined;
  const ctx = canvas?.getContext("2d");
  if (canvas && ctx) {
    canvas.width = 384;
    canvas.height = canvas.width / boards.stationBoardRatio(system, sign);
    const texture = material.map = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    const paint = () => {
      if (disposed) return;
      boards.drawStationBoard(ctx, system, sign, canvas.width, canvas.height);
      texture.needsUpdate = true;
    };
    paint();
    if (fonts) void import("./explore/signs/fonts.js")
      .then(({ load }) => load(boards.stationBoardFonts(system, sign), { base: fonts }))
      .then(paint)
      .catch((error) => console.warn("Platform sign fonts:", error));
  } else material.color.setStyle(CREAM, THREE.LinearSRGBColorSpace);

  const geometry = new THREE.BoxGeometry(ALONG * 2, 1, ACROSS * 2);
  const { normal, uv } = geometry.attributes, colors: number[] = [];
  for (let i = 0; i < uv.count; i++) {
    // Clamp the cream margin over the rest of each pier. The box reverses U on the back.
    const face = normal.getZ(i) !== 0, shade = face ? 1 : 0.85;
    uv.setXY(i, face ? 0.5 + (uv.getX(i) - 0.5) * 2 * ALONG / 1.6 : 0, 0.5 + (9 * uv.getY(i) - 1.7) / 0.4);
    colors.push(shade, shade, shade);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.InstancedMesh(geometry, material, piers.length);
  piers.forEach(({ x, y, z, dx, dz }, i) => {
    const matrix = new THREE.Matrix4().makeRotationY(-Math.atan2(dz, dx));
    matrix.scale(new THREE.Vector3(1, ROOF - y, 1)).setPosition(x, (ROOF + y) / 2, z);
    mesh.setMatrixAt(i, matrix);
  });
  group.add(mesh);
  return {
    group,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.clear();
      mesh.dispose(); geometry.dispose(); material.map?.dispose(); material.dispose();
    },
    push(p: Point, radius: number, height: number) {
      for (const { x, y, z, dx, dz } of piers) {
        if (p.y >= ROOF || p.y + height <= y) continue;
        const u = (p.x - x) * dx + (p.z - z) * dz, v = (p.z - z) * dx - (p.x - x) * dz;
        if (Math.abs(u) >= ALONG + radius || Math.abs(v) >= ACROSS + radius) continue;
        let du = u - Math.max(-ALONG, Math.min(ALONG, u)), dv = v - Math.max(-ACROSS, Math.min(ACROSS, v));
        const gap = Math.hypot(du, dv);
        if (gap >= radius) continue;
        const reach = radius + 0.001;
        if (gap) { du *= reach / gap - 1; dv *= reach / gap - 1; }
        else if (ALONG - Math.abs(u) < ACROSS - Math.abs(v)) du = (u < 0 ? -1 : 1) * (ALONG + reach) - u;
        else dv = (v < 0 ? -1 : 1) * (ACROSS + reach) - v;
        p.x += dx * du - dz * dv; p.z += dz * du + dx * dv;
        return true;
      }
      return false;
    },
  };
}
