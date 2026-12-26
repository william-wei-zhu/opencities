// One clear summer pass over São Paulo. INPE's CBERS-4A image is 5.8 GB, so read just the
// 2 m tiles under the city. The same pass supplies all three zoom levels, including the phone.
import { inflateSync } from "node:zlib";
import sharp from "sharp";
import { describe } from "./gedtm.mjs";
import { boxOf, fromMercator, insideOf, METERS, middle, project, sites } from "./geo.mjs";
import { getBytes } from "./net.mjs";
import { unmapped } from "./rio.mjs";
import { ROADS } from "./roads.mjs";
import { clip, join } from "./shapes.mjs";
import { openPaving } from "./surfaces.mjs";

const SCENE = "CBERS4A_WPM_PCA_RGB321_20250227_203_143";
const FILE = `https://data.inpe.br/bdc/data/CB4A-WPM-PCA-FUSED/v001/203/143/2025/2/${SCENE}.tif`;
export const SAO_PAULO_PHOTO = {
  country: "br", area: [-23.61, -46.71, -23.5, -46.59], read: saoPauloPhoto,
  // About six meters per pixel across the widest view, as on the 12 km map.
  farSize: [2560, 1280],
  source: { name: "INPE, CBERS-4A/WPM, 27 February 2025, aligned and color corrected by OpenCities", short: "INPE CBERS-4A (adapted)", license: "CC BY 4.0", url: `https://data.inpe.br/bdc/stac/v1/collections/CB4A-WPM-PCA-FUSED-1/items/${SCENE}` },
};

const unit = (x) => Math.max(0, Math.min(1, x));
const fade = (x) => { const t = unit(x); return t * t * (3 - 2 * t); };

// Local meters along the front of Museu Paulista and down its garden axis.
const museum = [-23.5855774, -46.609716], kx = METERS * Math.cos(museum[0] * Math.PI / 180);
const turn = 5.1 * Math.PI / 180, ca = Math.cos(turn), sa = Math.sin(turn);
const local = (lat, lon) => {
  const x = (lon - museum[1]) * kx, y = (lat - museum[0]) * METERS;
  return [x * ca + y * sa, y * ca - x * sa];
};

// The two crossings over the tracks which the road solver used
// to leave at ground level, and the elevated station entrances.
// The Pinheiros transfer is within w393480116. Keep its drawn floor
// instead of a second, disconnected path under it.
// https://www.openstreetmap.org/way/320130376
function stationLinks(map, p, h, ground, edits) {
  const skip = new Set(), spans = [], posts = [];
  const drawn = new Set(edits.map((e) => e.id));
  if (drawn.has("w393480116")) skip.add(320130376);
  const ways = new Map();
  for (const w of [...map.ground, ...map.walks ?? []]) if (w.type === "way" && w.tags?.highway && w.geometry?.every(Boolean)) ways.set(w.id, w);
  const way = (id) => {
    const points = ways.get(Math.abs(id))?.geometry.map(p.to);
    if (!points || points.length < 2 || points.some(([x, y]) => Math.abs(x) > h || Math.abs(y) > h)) return [];
    return id < 0 ? points.reverse() : points;
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / 2;
  const add = (deck, line, a, b, first) => {
    let d = 0;
    const steps = line.map((q, i) => (d += i ? dist(line[i - 1], q) : 0));
    for (let i = first; i < line.length; i++) {
      const y = a + (b - a) * (steps[i] / (d || 1));
      deck.push(...line[i], Math.round(y * 200) / 100);
    }
  };
  // The Cidade Universitária entrance, the student footbridge and the
  // switchbacks to the bike path meet at two shared nodes. The
  // automatic solver left the lower end of the ramp in the air.
  // https://www.openstreetmap.org/way/163637473
  // https://www.openstreetmap.org/way/340296380
  // https://www.openstreetmap.org/way/150576587
  const hall = way(163637473), via = way(974453258), students = way(228078144);
  const steps = way(512334206), bridge = way(340296380), cycling = way(150576587);
  const index = (line, point) => point ? line.findIndex((q) => dist(q, point) < 0.75) : -1;
  const stairsAt = index(students, steps[0]), meet = index(bridge, students.at(-2)), turn = index(bridge, cycling[0]);
  if (drawn.has("w163637467") && hall.length > 1 && via.length > 1 && stairsAt > 0 && meet > 0 &&
      turn > meet && turn < bridge.length - 1 && steps.length > 1 && cycling.length > 1) {
    const top = ground(hall[0]) + 8.5, level = ground(bridge[turn]) + 8.65;
    const road = [2], ramp = [2], exit = [2.65], stair = [2.3];
    add(road, bridge.slice(0, meet + 1), ground(bridge[0]) + 0.06, level, 0);
    add(road, bridge.slice(meet, turn + 1), level, level, 1);
    add(road, bridge.slice(turn), level, ground(bridge.at(-1)) + 0.05, 1);
    add(ramp, cycling, level, ground(cycling.at(-1)) + 0.05, 0);
    add(exit, [...hall, ...via.slice(1), ...students.slice(1, -1)], top, level, 0);
    add(stair, steps, level, ground(steps.at(-1)) + 0.05, 0);
    for (const deck of [road, ramp, exit, stair]) spans.push({ deck, color: "#9a8a7a" });
    for (const id of [163637473, 974453258, 228078144, 340296380, 150576587, 417884771, 512334206, 1008093340, 1008093342, 1008093345]) skip.add(id);
  }

  // The bicycle link at Vila Olímpia clears the elevated exit
  // lane of the Marginal as well as the railway. Keep both returns.
  const run = way(-150576542), west = way(150576541), east = way(228075733);
  if (run.length && west.length && east.length && dist(west.at(-1), run[0]) < 0.8 && dist(east[0], run.at(-1)) < 0.8) {
    const deck = [2.3], high = ground(run.at(-1)) + 11;
    add(deck, west, ground(west[0]) + 0.05, high - 2, 0);
    add(deck, run, high - 2, high, 1);
    add(deck, east, high, ground(east.at(-1)) + 0.05, 1);
    spans.push({ deck, color: "#718285" });
    for (const [at, y] of [[run[0], high - 2], [run.at(-1), high]]) posts.push([...at, Math.round((y + 1) * 200) / 100, 0, 2.3]);
    for (const id of [150576542, 150576541, 228075733]) skip.add(id);
  }

  // Upper floor to street. The station drawings carry on from
  // these paths down to the island. A negative id reverses a way.
  for (const [building, id, steps] of [
    ["w163506056", -163506060, -228075441],
    ["w163510299", 975825545, 228075640],
    ["w163510296", 974106487, -228075926],
    ["w163514666", 967742170, 228077209],
    ["w1408876511", 163514670, 228077550],
  ]) {
    if (!drawn.has(building)) continue;
    const link = way(id), stairs = way(steps);
    if (id === 967742170) link.push(...way(967742169).slice(1));
    if (id === -163506060) link.splice(0, 2);
    if (!link.length || !stairs.length || dist(link.at(-1), stairs[0]) > 0.8) continue;
    const deck = [3.6], high = ground(link[0]) + 8.5, street = ground(stairs.at(-1)) + 0.05;
    const end = id === 974106487 ? street + 6.4 : high;
    if (id === 974106487) {
      // The same raised motorway exit crosses this entrance too.
      const mid = link[0].map((x, i) => (x + link.at(-1)[i]) / 2);
      add(deck, [link[0], mid, link.at(-1)], high, end, 0);
      deck[6] = Math.round((high + 5.35) * 200) / 100;
    } else add(deck, link, high, end, 0);
    add(deck, stairs, end, street, 1);
    spans.push({ deck, color: "#858783" });
    posts.push([...stairs[0], Math.round((end + 1) * 200) / 100, 0, 3.6]);
    skip.add(Math.abs(steps));
    skip.add(Math.abs(id));
  }
  return { skip, spans, posts };
}

// The two station nodes with a building only at the entrance have
// separate platform ways. Leave a gap for their elevated halls.
// https://www.openstreetmap.org/way/228076142
// https://www.openstreetmap.org/way/228078251
// https://commons.wikimedia.org/wiki/Category:Vila_Ol%C3%ADmpia_train_station
// https://commons.wikimedia.org/wiki/Category:Cidade_Universit%C3%A1ria_train_station
export const esmeralda = {
  name: "Linha 9 - Esmeralda", links: stationLinks,
  // Use the station names without commercial suffixes.
  names: { 4143521761: "Morumbi", 4143521759: "Berrini", 4143233251: "Hebraica-Rebouças" },
  // The entrance is not necessarily in the middle of the island.
  // Project the ends of the long station roofs onto each running line.
  // https://www.openstreetmap.org/way/163506056
  // https://www.openstreetmap.org/way/163514666
  // https://www.openstreetmap.org/way/1408876511
  // https://www.openstreetmap.org/way/163514663
  offsets: { 4143521761: 29, 4128458354: 11, 4143233251: -13, 4143229056: -10 },
  shades: {
    4143521770: { from: -25, to: 1, post: "#c5c2b5", solar: true },
    4143229055: { from: -15, to: 6, post: "#999491" },
  },
};

// The western light well looks like a small house from the air. Both the
// skylights and the planted banks are part of the terrace drawing.
// The low hedges and clipped trees of the formal garden have their own
// heights and spacing, unlike the surrounding wood. Leave that wood in.
// https://hf.arq.br/projeto/museu-paulista/
// https://rpaa.com.br/arte-paisagem/jardim-frances-do-museu-do-ipiranga/
export const saoPauloGardens = {
  "esplanada-do-museu-paulista"({ lat, lon }) {
    const [x, n] = local(lat, lon);
    return n > -9 && n < 52 && Math.abs(x) < (n < 10 ? 74 : n < 40 ? 85 : 58);
  },
  "jardim-frances-do-ipiranga"({ lat, lon }) {
    const [x, n] = local(lat, lon), u = Math.abs(x - 1.9);
    return n > 46 && n < 190 && u < 74 && (n < 163 || (n - 163) ** 2 + Math.max(0, u - 47) ** 2 < 27 ** 2);
  },
};

/** The raw grid climbs through the two wings. Average the levels at the
 * ends, then use the relative drops estimated from the museum section.
 * The retaining wall stands above its foot here. The raised square and
 * both stairs are drawn separately. Keep the lower basin level.
 * https://hf.arq.br/projeto/museu-paulista/
 * https://www.openstreetmap.org/way/166784137
 * https://www.openstreetmap.org/way/196505899 */
export function ipiranga(ground) {
  const end = (x) => ground(museum[0] + x * sa / METERS, museum[1] + x * ca / kx);
  const left = end(-61), right = end(61);
  if (left == null || right == null) return ground;
  const level = Math.round((left + right) * 5) / 10;
  return (lat, lon) => {
    const z = ground(lat, lon), [x, n] = local(lat, lon), side = Math.abs(x);
    if (z == null || side >= 134 || n <= -87 || n >= 244) return z;
    const mix = fade((134 - side) / 56) * fade((n + 87) / 56) * fade((244 - n) / 64);
    const drop = 7.2 * unit((n - 9) / 24) + 2.4 * unit((n - 78) / 43) + 0.045 * Math.max(0, n - 148);
    return z + mix * (level - drop - z);
  };
}

const parkLat = -23.5874, parkLon = -46.6557, parkMeter = METERS * Math.cos(parkLat * Math.PI / 180);
const axis = 38.6 * Math.PI / 180, east = Math.cos(axis), north = Math.sin(axis);
const parkPoint = ([u, v]) => ({ lat: parkLat + (north * u + east * v) / METERS, lon: parkLon + (east * u - north * v) / parkMeter });

/** The path ends partway to the Marquise on the map. Estimate the missing
 * stretch past the car park to the Oca, including its wider landing.
 * Follow the existing walk between the entrances. The large square
 * in an early design of the auditorium was never built.
 * https://www.openstreetmap.org/way/712333115
 * https://www.openstreetmap.org/way/125451406
 * https://prefeitura.sp.gov.br/documents/d/meio_ambiente/urb-ibi-urb-ap-015-r01-estacionamentos-pdf#page=1
 * https://revistaprojeto.com.br/acervo/oscar-niemeyer-auditorio-sao-14-12-2005/
 * https://ibirapuera.org/arquivos/pd/proposta_plano_diretor_compactada.pdf#page=43 */
export function ibirapueraPaths(paths) {
  const i = paths.findIndex((e) => e.type === "way" && e.id === 712333115);
  if (i < 0) return paths;
  const walk = paths[i], t = walk.tags;
  if (/^(no|private)$/.test(t.foot ?? t.access)) return paths;
  const out = paths.slice();
  if (!t.width) out[i] = { ...walk, tags: { ...t, width: "8" } };
  const link = (width, ...points) => out.push({ type: "way", tags: { highway: "footway", width: String(width) }, geometry: points.map(parkPoint) });
  link(7, [60.9, 71], [60.5, 112.7], [61, 136.5]);
  link(11, [60.5, 66], [60.9, 76]);
  link(5, [60.5, 112.7], [67, 106.7]);
  return out;
}

/** One continuous floor links the pavilions. The coarse grid sees roofs
 * in the Bienal and Museu Afro Brasil and puts hills across the walkway.
 * Estimate the shared level from open ground on either side of the roof.
 * Use the axes of the complex, leaving the banks of the lakes to the west.
 * https://www.openstreetmap.org/relation/2738162
 * https://ibirapuera.org/arquivos/pd/proposta_plano_diretor_compactada.pdf#page=65 */
export function ibirapuera(ground) {
  const paths = [[-88, 60], [7, 129], [-145, 167], [-90, 255], [-143, 374], [-55, 437], [6, -42]];
  const samples = paths.map(parkPoint).map(({ lat, lon }) => ground(lat, lon)).filter(Number.isFinite);
  if (samples.length < 4) return ground;
  const level = samples.sort((a, b) => a - b)[samples.length >> 1];
  return (lat, lon) => {
    const z = ground(lat, lon), x = (lon - parkLon) * parkMeter, n = (lat - parkLat) * METERS;
    if (z == null || x < -690 || x > 350 || n < -340 || n > 635) return z;
    const u = x * east + n * north, v = n * east - x * north;
    // The inner margins include the terrain corners under the paving.
    const pad = (west, east, south, north) => Math.max(west - u, u - east, south - v, v - north);
    const away = Math.min(
      pad(-118, 154, -223, -104), // Bienal
      pad(-92, 124, -147, 268), // MAM, Oca, Auditório
      pad(-164, -29, 129, 386), // junction and garden
      pad(-238, -41, 322, 493), // Culturas Brasileiras
      pad(-125, 52, 471, 555), // Museu Afro Brasil
    );
    return z + (level - z) * fade((72 - away) / 55);
  };
}

// Long sections of the same canal can be one water polygon or several
// touching ones. Pinheiros has a lift between the two reaches. The
// Tamanduateí rises upstream from its junction with the Tietê.
// Approximate gradients (meters per km) from GEDTM30 and the SP Águas
// gauge profiles. Read the relative drop, not a common absolute datum:
// EMAE uses a different vertical reference from SP Águas.
// https://hub.spaguas.sp.gov.br/boletins/arquivo/683#page=3
// https://hub.spaguas.sp.gov.br/boletins/arquivo/694#page=1
// https://hub.spaguas.sp.gov.br/boletins/arquivo/694#page=3
// The city shows 716.80 m on the lower canal, about 2.7 m below
// the bike path. Use the three readings taken on the same dry day
// in Table 4.1 for the Tamanduateí. The lower reach meets the Tietê
// and passes the market (716.82). The upper runs from Pacheco e Chaves
// (722.55) past the mouth of the Ipiranga (720.08).
// https://drive.prefeitura.sp.gov.br/cidade/secretarias/upload/obras/arquivos/CBH_2023_Belini-Corujas.pdf#page=170
// https://drive.prefeitura.sp.gov.br/cidade/secretarias/upload/obras/arquivos/CBH_2023_Ipiranga.pdf#page=138
// A typical section with a sloping lower tier, photographed near the center.
// https://commons.wikimedia.org/wiki/File:Rio_Tamanduate%C3%AD_-_Centro_e_ZL_paulistana.JPG
const tiete = [715.25, 0.12, 0], lower = [716.75, 0, 0.04];
const channels = {
  6057358: tiete, 4743886: tiete, 4743907: tiete,
  4743609: lower, 123657796: lower, 4735146: [721.8, 0, 0.04],
  423422691: [718.03, 0, 0.535, true],
  693853078: [715.48, 0.71, 1.14, true],
};

export function saoPauloChannels(center, half, ways) {
  const at = [-23.5615, -46.66], { to } = project(center);
  const [x, y] = project(at).to({ lat: center[0], lon: center[1] });
  const out = new Map();
  let approach, platform;
  for (const e of ways) {
    if (e.type !== "way") continue;
    if (e.tags?.man_made === "pier" && e.geometry?.every(Boolean)) {
      if (e.id === 1232030299) approach = e.geometry.map(to);
      if (e.id === 1232030300) platform = e.geometry.map(to);
    }
    if (e.tags?.water !== "river" || !channels[e.id] || !e.geometry?.every(Boolean)) continue;
    const ring = clip(e.geometry.map(to), 2 * half);
    if (!ring) continue;
    const [h, east, south, wall] = channels[e.id];
    const level = Math.round((h + (x * east - y * south) / 2000) * 1000) / 1000;
    out.set(e.id, { level, east, south, ...(wall && { wall }), edge: ring.flat() });
  }
  // Mirante Estaiada. The shore hinge and pontoon share a node
  // with their respective paths. Estimate 58 cm above the water
  // from the rail and planter heights in figure 12.
  // https://repositorio.ufscar.br/server/api/core/bitstreams/0f37142b-c454-4b12-9264-02a09503226d/content#page=73
  const upper = out.get(4735146);
  if (upper && approach?.length === 2 && platform?.length >= 4 && platform.every(([u, v]) => Math.max(Math.abs(u), Math.abs(v)) <= 2 * half)) {
    const touches = ([x, y]) => platform.some(([i, j]) => x === i && y === j);
    if (!touches(approach[1])) approach.reverse();
    if (!touches(approach[1]) || touches(approach[0])) return out;
    const [[x, y], [a, b]] = approach, dx = a - x, dy = b - y, size = 2 * Math.hypot(dx, dy);
    const [left, low, right, high] = boxOf(platform.map(([u, v]) => [
      (dx * (u - a) + dy * (v - b)) / size, (dx * (v - b) - dy * (u - a)) / size,
    ]));
    if (right - left > 6 && high - low > 6 && Math.abs(left) < 0.5) {
      upper.landing = [x, y, a, b, Math.round(10 * right) / 10, Math.round(10 * (high - low)) / 10, 0.58];
    }
  }
  return out;
}

/** The market stands on the floodplain. In the coarse grid the slope runs
 * through it, from the roofs on Rua da Cantareira down into the canal.
 * Level the hall at the estimate under its center. Stop at the riverbank.
 * https://www.openstreetmap.org/relation/4602996
 * https://vitruvius.com.br/revistas/read/projetos/03.036/2259 */
export function mercado(ground) {
  const lat0 = -23.5417394, lon0 = -46.6294214, k = METERS * Math.cos(lat0 * Math.PI / 180);
  const mid = ground(lat0, lon0), a = 68 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  if (mid == null) return ground;
  return (lat, lon) => {
    const z = ground(lat, lon), east = (lon - lon0) * k, north = (lat - lat0) * METERS;
    const along = Math.abs(east * c + north * s), across = north * c - east * s;
    if (z == null || along >= 225 || across <= -86 || across >= 175) return z;
    const mix = fade((225 - along) / 122) * fade((across + 86) / 24) * fade((175 - across) / 99);
    return z + mix * (mid - z);
  };
}

/** The terrain grid runs the slope of Rua Carlos Comenale right through the MASP.
 * Keep the open span level with Avenida Paulista. The park plan gives 815 m on the
 * avenue and 810 on Alameda Jaú. The museum section gives a 13 m drop on the
 * other side and a lower entrance 9.5 m below the terrace at the head of the steps.
 * https://legislacao.prefeitura.sp.gov.br/portaria-conjunta-secretaria-municipal-do-verde-e-do-meio-ambiente-svma-subprefeitura-de-pinheiros-sub-pi-2-de-14-de-setembro-de-2021
 * https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=28
 * https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=24 */
export function paulista(ground) {
  const lat0 = -23.5615, lon0 = -46.6559624, k = METERS * Math.cos(lat0 * Math.PI / 180);
  const a = 43.9 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return (lat, lon) => {
    const z = ground(lat, lon), east = (lon - lon0) * k, north = (lat - lat0) * METERS;
    const along = Math.abs(east * c - north * s), across = east * s + north * c;
    if (z == null || along >= 245 || across <= -425 || across >= 185) return z;
    // The terrace covers a hillside. Keep the entrance clear on the 24 m grid.
    // The longer side streets start downhill earlier and reach the square later.
    const side = fade((along - 37) / 29), start = 11 - 19 * side, end = 57 + 15 * side;
    const park = 5 * unit((-across - 44) / 259);
    const drop = 13 * unit((across - start) / (end - start)) + 0.14 * Math.max(0, across - 72);
    const mix = fade((245 - along) / 182) * fade((across + 425) / 122) * fade((185 - across) / 113);
    return z + mix * (815 - park - drop - z);
  };
}

/** Fill holes in residential districts. Open Buildings v3 gives 0.801 for an estimated
 * 85% precision across the region (S2 cell 94d, not a measure of this city alone).
 * https://storage.googleapis.com/open-buildings-data/v3/score_thresholds_s2_level_4.csv
 * Microsoft's scores have a different scale. Keep only its strongest detections. */
export function saoPauloHouses(pieces, taken, { center, ground }) {
  const { to } = project(center), line = (g) => (g ?? []).filter(Boolean).map(to);
  const keep = pieces.filter((p) => p.confidence >= (p.found === "Google" ? 0.801 : 0.9));
  // Check the middle and points near the corners. In particular, open courts,
  // road junctions and pools can look like roofs when seen from above.
  const samples = unmapped(keep, taken).map((house) => {
    const ring = house.ring.map(([lon, lat]) => to({ lat, lon })), [x, y] = middle(ring);
    return { house, points: [[x, y], ...ring.map(([u, v]) => [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75])] };
  });
  const { blocked, mark, beside } = sites(samples.flatMap((q) => q.points));
  for (const e of ground) {
    const t = e.tags ?? {}, width = t.highway === "cycleway" ? 3 : ROADS[t.highway];
    if (width && t.tunnel !== "yes") {
      const q = line(e.geometry);
      for (let i = 1; i < q.length; i++) beside(...q[i - 1], ...q[i], width);
    } else if (t.natural === "water" || /^(pitch|swimming_pool|stadium)$/.test(t.leisure) || openPaving(t) !== undefined) {
      const rings = e.type === "way" ? [line(e.geometry)] : join((e.members ?? []).filter((m) => m.role !== "inner").map((m) => line(m.geometry)));
      for (const ring of rings) {
        if (ring.length <= 3 || ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) continue;
        mark(...boxOf(ring), insideOf(ring));
      }
    }
  }
  return samples.filter(({ points }) => !points.some((q) => blocked.has(q))).map(({ house }) => house);
}

/** UTM zone 23 south. Invert the existing meter-to-degree transform at a few points per photograph. */
export function utm23(lon, lat) {
  const k = METERS * Math.cos(lat * Math.PI / 180);
  let east = (lon + 45) * k, north = lat * 110800;
  for (let i = 0; i < 4; i++) {
    const [a, b] = fromMercator(east, north, -45, 0.9996);
    east += (lon - a) * k;
    north += (lat - b) * 110800;
  }
  return [east + 500000, north + 10000000];
}

/** After reprojection the streets were still about 13 m out, varying across the city.
 * Shifts measured against the mapped roads in 1 km squares, in pixels right and down. */
export function sensorShift(lon, lat) {
  const x = (lon + 46.648) * 102.05, y = (lat + 23.557) * 111.32;
  return [3.61 + 0.059 * x + 0.04 * y, -5.72 - 0.192 * x - 0.24 * y];
}

const TILE = 512;
const piece = (from, length) => getBytes(FILE, { range: [from, length], timeout: 90_000 });
async function directory() {
  const b = await piece(0, 163840);
  if (b.toString("latin1", 0, 2) !== "II" || b.readUInt16LE(2) !== 43) throw new Error("Expected INPE's little-endian BigTIFF.");
  const start = Number(b.readBigUInt64LE(8)), tags = describe(b.subarray(start), start);
  const short = (t) => b.readUInt16LE(tags[t].at);
  if (short(322) !== TILE || short(323) !== TILE || short(259) !== 8 || short(277) !== 3 || short(258) !== 8 || short(317) !== 1 || tags[324].kind !== 16 || tags[325].kind !== 4) throw new Error("The CBERS tile layout has changed.");
  const across = Math.ceil(short(256) / TILE), down = Math.ceil(short(257) / TILE);
  const tie = tags[33922].at, west = b.readDoubleLE(tie + 24), north = b.readDoubleLE(tie + 32), cell = b.readDoubleLE(tags[33550].at);
  const pixel = (lon, lat) => {
    const [x, y] = utm23(lon, lat), [dx, dy] = sensorShift(lon, lat);
    return [(x - west) / cell + dx - 0.5, (north - y) / cell + dy - 0.5];
  };
  async function tile(x, y) {
    if (x < 0 || x >= across || y < 0 || y >= down) throw new Error("Outside the São Paulo image.");
    const i = y * across + x, at = Number(b.readBigUInt64LE(tags[324].at + 8 * i)), size = b.readUInt32LE(tags[325].at + 4 * i);
    const pixels = inflateSync(await piece(at, size));
    if (pixels.length !== TILE * TILE * 3) throw new Error("Incomplete CBERS tile.");
    return pixels;
  }
  return { pixel, tile };
}

/** The dark streets have a blue cast. Balance the bands and keep some color under the high-rises. */
function balance(raw) {
  const byte = (x) => Math.min(255, Math.max(0, Math.round(x)));
  for (let i = 0; i < raw.length; i += 3) {
    const r = (raw[i] - 9) * 0.73, g = raw[i + 1] - 21, b = (raw[i + 2] - 38) * 1.02;
    const l = Math.max(0, (r + g + b) / 3), light = 42 + Math.min(l, 115) * 1.32 + Math.max(0, l - 115) * 0.33;
    const color = Math.min(1.65, 0.42 + l / 28);
    raw[i] = byte(light + (r - l) * color);
    raw[i + 1] = byte(light + (g - l) * color);
    raw[i + 2] = byte(light + (b - l) * color);
  }
}

/** Draw a requested rectangle in geographic coordinates. An 8 by 8 grid follows the slight
 * curvature of the projection. Sample the original pixels before shrinking the widest views. */
export async function sampleCity({ pixel, tile }, [w, s, e, n], size) {
  const N = 8, points = Array.from({ length: N + 1 }, (_, y) => Array.from({ length: N + 1 }, (_, x) => pixel(w + (e - w) * x / N, n + (s - n) * y / N)));
  const xs = points.flat().map(([x]) => x), ys = points.flat().map(([, y]) => y);
  const x0 = Math.floor(Math.min(...xs) / TILE), y0 = Math.floor(Math.min(...ys) / TILE);
  const wide = Math.floor((Math.max(...xs) + 1) / TILE) - x0 + 1, high = Math.floor((Math.max(...ys) + 1) / TILE) - y0 + 1;
  const width = wide * TILE, input = Buffer.alloc(width * high * TILE * 3);
  // Keep the number of outstanding requests small, even when all three zooms arrive together.
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
    const part = await tile(x0 + x, y0 + y);
    for (let j = 0; j < TILE; j++) part.copy(input, ((y * TILE + j) * width + x * TILE) * 3, j * TILE * 3, (j + 1) * TILE * 3);
  }
  const count = Math.max(size, Math.round((Math.max(...xs) - Math.min(...xs)) / N) * N), step = count / N;
  const out = Buffer.alloc(count * count * 3), line = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < count; y++) {
    const row = Math.floor(y / step), v = (y + 0.5) / step - row;
    const ends = points[row].map(([a, b], j) => [line(a, points[row + 1][j][0], v) - x0 * TILE, line(b, points[row + 1][j][1], v) - y0 * TILE]);
    for (let x = 0; x < count; x++) {
      const col = Math.floor(x / step), u = (x + 0.5) / step - col, a = ends[col], b = ends[col + 1];
      const i = line(a[0], b[0], u), j = line(a[1], b[1], u), left = Math.floor(i), top = Math.floor(j);
      const p = 3 * (left + top * width), q = p + 3 * width;
      for (let c = 0; c < 3; c++) out[3 * (x + y * count) + c] = Math.round(line(line(input[p + c], input[p + c + 3], i - left), line(input[q + c], input[q + c + 3], i - left), j - top));
    }
  }
  balance(out);
  return sharp(out, { raw: { width: count, height: count, channels: 3 } }).resize(size).png({ compressionLevel: 1 }).toBuffer();
}

async function saoPauloPhoto(box, size) {
  return sampleCity(await directory(), box, size);
}
