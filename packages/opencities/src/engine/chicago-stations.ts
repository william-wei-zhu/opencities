import { flatten } from "./data.ts";
import { platformOf, topOf } from "./footing.ts";
import { nearPit, type Pit } from "./pit.ts";
import { platformAxis, platformMounts, type PlatformMount } from "./platform-signs.ts";
import { lineOf, type Point, type Rails } from "./rails.ts";
import { STATE_STREET } from "./chicago-subway.ts";
import { distances } from "./subway.ts";

export { POST } from "./platform-signs.ts";

// The middles of the mapped platforms, not the street entrances. OpenStreetMap
// contributors (ODbL), places/us/chicago/rails.json and station names in signs.json.
// https://www.openstreetmap.org/copyright
// Names and lines serving these platforms checked 2026-12-31 against CTA's route guides:
// https://www.transitchicago.com/greenline/   https://www.transitchicago.com/pinkline/
// https://www.transitchicago.com/brownline/   https://www.transitchicago.com/purpleline/
// https://www.transitchicago.com/orangeline/  https://www.transitchicago.com/redline/
// https://www.transitchicago.com/blueline/
// State/Lake is closed. The subways at Clark/Lake and Roosevelt have separate platforms.
// On the Loop, Orange, Pink and Purple run clockwise on the inner track, Brown
// counterclockwise on the outer. Green uses both tracks on Lake and Wabash.
const LAKE = ["Green", "Pink"], INNER = ["Orange", "Pink", "Purple"], OUTER = ["Brown"];
const GREEN_IN = ["Green", ...INNER], GREEN_OUT = ["Green", ...OUTER];
const NORTH = ["Brown", "Purple"], EXPRESS = ["Red", "Brown", "Purple"];
// Where services differ by platform, the first list is for the north or west side.
const STATIONS: [name: string, lat: number, lon: number, lines: string[], southOrEast?: string[]][] = [
  ...STATE_STREET.map(([name, lat, lon]): [string, number, number, string[]] => [name, lat, lon, ["Red"]]),
  ["Damen", 41.88498, -87.67715, ["Green"]],
  ["Ashland", 41.88534, -87.66650, LAKE],
  ["Morgan", 41.88560, -87.65153, LAKE],
  ["Clinton", 41.88572, -87.64187, LAKE],
  ["Clark/Lake", 41.88575, -87.63136, GREEN_OUT, GREEN_IN],
  ["Washington/Wabash", 41.88247, -87.62621, GREEN_IN, GREEN_OUT],
  ["Adams/Wabash", 41.87957, -87.62613, GREEN_IN, GREEN_OUT],
  ["Roosevelt", 41.86735, -87.62665, ["Green", "Orange"]],
  ["Cermak-McCormick Place", 41.85258, -87.62642, ["Green"]],
  ["35th-Bronzeville-IIT", 41.83220, -87.62589, ["Green"]],
  ["Harold Washington Library-State/Van Buren", 41.87691, -87.62897, INNER, OUTER],
  ["LaSalle/Van Buren", 41.87688, -87.63142, INNER, OUTER],
  ["Quincy", 41.87877, -87.63376, OUTER, INNER],
  ["Washington/Wells", 41.88238, -87.63386, OUTER, INNER],
  ["Merchandise Mart", 41.88881, -87.63401, NORTH],
  ["Chicago", 41.89587, -87.63571, NORTH],
  ["Sedgwick", 41.91041, -87.63895, NORTH],
  ["Armitage", 41.91796, -87.65263, NORTH],
  ["Fullerton", 41.92510, -87.65281, EXPRESS],
  ["Diversey", 41.93250, -87.65313, NORTH],
  ["Wellington", 41.93644, -87.65327, NORTH],
  ["Belmont", 41.93973, -87.65334, EXPRESS],
  ["Cermak-Chinatown", 41.85368, -87.63111, ["Red"]],
  ["Sox-35th", 41.83235, -87.63070, ["Red"]],
  ["Polk", 41.87158, -87.66958, ["Pink"]],
  ["18th", 41.85791, -87.66920, ["Pink"]],
  ["Damen", 41.85450, -87.67710, ["Pink"]],
  ["Western", 41.85439, -87.68463, ["Pink"]],
  ["Halsted", 41.84693, -87.64809, ["Orange"]],
  ["Ashland", 41.83939, -87.66525, ["Orange"]],
  ["Western", 41.91592, -87.68692, ["Blue"]],
  ["Damen", 41.90979, -87.67751, ["Blue"]],
  ["UIC-Halsted", 41.87549, -87.64964, ["Blue"]],
  ["Racine", 41.87590, -87.65942, ["Blue"]],
  ["Illinois Medical District", 41.87567, -87.67315, ["Blue"]],
  ["Western", 41.87553, -87.68864, ["Blue"]],
];

// The commuter platforms get neutral names, never CTA colors. Centers from the
// deck outlines; names checked against Metra's stops.txt (see SOURCES.md).
const COMMUTER: typeof STATIONS = [
  ["Ogilvie Transportation Center", 41.88404, -87.64053, ["UP-N", "UP-NW", "UP-W"]],
  ["Clybourn", 41.91719, -87.66825, ["UP-N", "UP-NW"]],
  ["Western Ave", 41.88940, -87.68906, ["MD-N", "MD-W", "NCS"]],
  ["Western Avenue", 41.85782, -87.68508, ["BNSF"]],
  ["Halsted Street", 41.86042, -87.64740, ["BNSF"]],
  ["LaSalle Street", 41.87390, -87.63220, ["RI"]],
  ["35th St. - Lou Jones", 41.83200, -87.62944, ["RI"]],
  ["Van Buren St.", 41.87706, -87.62300, ["ME", "SSL"]],
  ["Museum Campus/11th St.", 41.86856, -87.62150, ["ME", "SSL"]],
  ["18th St.", 41.85752, -87.61774, ["ME"]],
  ["27th St.", 41.84420, -87.61337, ["ME"]],
];

// The route ends at the map edge or at the split in its trip around the Loop.
function destination(line: string, path: Point[], loop: boolean) {
  const start = path[0], end = path.at(-1)!;
  const outbound = loop || Math.hypot(end.x, end.z) > Math.hypot(start.x, start.z);
  switch (line) {
    case "Green": return end.x < start.x ? "Harlem/Lake" : "Ashland/63rd or Cottage Grove";
    case "Blue": return end.z < start.z ? "O’Hare" : "Forest Park";
    case "Red": return end.z < start.z ? "Howard" : "95th/Dan Ryan";
    case "Brown": return outbound ? "Kimball" : "Loop";
    case "Purple": return outbound ? "Linden" : "Loop";
    case "Orange": return outbound ? "Midway" : "Loop";
    case "Pink": return outbound ? "54th/Cermak" : "Loop";
  }
}

type Call = { line: string; path: Point[]; to?: string };
/** The stop distances are on the route before its line was simplified, as in buildRails. */
function stationsOn(routes: Rails["routes"], center: [number, number]) {
  const project = flatten(center);
  const stations = [...STATIONS, ...COMMUTER].map(([name, lat, lon, lines, southOrEast], i) => {
    const [east, north] = project([lat, lon]);
    return { name, lines, southOrEast, commuter: i >= STATIONS.length, x: east / 2, z: -north / 2, calls: [] as Call[] };
  });
  for (const route of routes) {
    const served = stations.filter((s) => s.lines.includes(route.name) || s.southOrEast?.includes(route.name));
    if (!served.length) continue;
    const path = lineOf(route.line), { at } = distances(path);
    let i = 1;
    for (const [stop] of route.stops) {
      if (route.hidden.some(([from, to]) => from <= stop && stop <= to)) continue;
      const distance = (stop / route.long) * at[at.length - 1];
      while (i + 1 < at.length && at[i] < distance) i++;
      const a = path[i - 1], b = path[i], length = at[i] - at[i - 1];
      if (!length) continue;
      const t = (distance - at[i - 1]) / length, x = a.x + t * (b.x - a.x), z = a.z + t * (b.z - a.z);
      // Opposing directions often stop at opposite ends of a 180 m platform.
      const station = served.find((s) => Math.hypot(s.x - x, s.z - z) < (s.commuter ? 180 : 110));
      if (station) station.calls.push({ line: route.name, path, to: destination(route.name, path, !!station.southOrEast) });
    }
  }
  return stations;
}

export type PlatformSign = PlatformMount & { deck: number; name: string; lines: readonly string[]; front: string[]; back: string[] };

/** Find the running line opposite the middle, not the front of a stopped train around a bend. */
function beside(call: Call, x: number, z: number, y: number, dx: number, dz: number) {
  let best = 8, side = 0;
  for (let i = 1; i < call.path.length; i++) {
    const a = call.path[i - 1], b = call.path[i], u = b.x - a.x, v = b.z - a.z;
    if (Math.abs(u * dx + v * dz) <= 0.94 * Math.hypot(u, v)) continue;
    const t = Math.min(1, Math.max(0, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v)));
    if (Math.abs(a.y + (b.y - a.y) * t + 0.76 - y) > 3) continue;
    const rx = a.x + t * u - x, rz = a.z + t * v - z, far = Math.hypot(rx, rz);
    if (far < best) { best = far; side = rz * dx - rx * dz; }
  }
  if (side) return { ...call, side };
}

export function platformSigns(data: Rails, center: [number, number], wells: Pit[] = []) {
  const stations = stationsOn(data.routes, center), signs: PlatformSign[] = [];
  const nearStairs = nearPit(wells, 0.4);
  for (const [deck, flat] of data.platforms.entries()) {
    const platform = platformOf(flat), { box, ring } = platform, cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2;
    const station = stations.find((s) => s.calls.length && Math.hypot(s.x - cx, s.z - cz) < (s.commuter ? 65 : 50));
    if (!station) continue;
    const { dx, dz } = platformAxis(platform), y = topOf(platform, cx, cz) ?? ring[0].y;
    const southOrEast = Math.abs(dx) > Math.abs(dz) ? cz > station.z : cx > station.x;
    const services = southOrEast && station.southOrEast ? station.southOrEast : station.lines;
    const nearby = station.calls.map((c) => beside(c, cx, cz, y, dx, dz)).filter((c) => c !== undefined);
    if (!nearby.length) continue;
    // Two tracks can be on the same side of a platform. Only the nearest one boards there.
    const calls = nearby.filter((c) => !nearby.some((q) => q.side * c.side > 0 && Math.abs(q.side) + 1 < Math.abs(c.side)));
    const directions = (side: number) => services.flatMap((line) => {
      const call = calls.find((c) => c.line === line && c.side * side > 0);
      return call?.to ? [`${line} to ${call.to}`] : [];
    });
    const front = directions(1), back = directions(-1);
    const both = calls.some((c) => c.side * calls[0].side < 0);
    const track = both ? undefined : { x: cx - dz * calls[0].side, z: cz + dx * calls[0].side };
    const single = [...front, ...back];
    // Some Loop trips split or skip a stop in the timetable. The route guides
    // still identify which services and destinations belong on each side.
    if (station.southOrEast) for (const line of services) {
      if (line !== "Green" && !single.some((text) => text.startsWith(`${line} `)))
        single.push(`${line} to ${destination(line, calls[0].path, true)}`);
    }
    for (const mount of platformMounts(platform, undefined, { track, blocked: y < 0 ? nearStairs : undefined })) {
      signs.push({ deck, name: station.name, lines: station.commuter ? [] : services, ...mount,
        front: both ? front : single, back: both ? back : single });
    }
  }
  return signs;
}
