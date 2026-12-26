import { COURT, FINISH } from "../engine/ground-finish.mjs";
import { area, simplify, tidy } from "./geo.mjs";
import { clip } from "./shapes.mjs";

/** Only the open surface of a lot or square. Some of São Paulo's parking
 * outlines are whole apartment blocks with underground garages. */
export function openPaving(t) {
  if ((t.building && t.building !== "no") || (t.construction && t.construction !== "no") || Number(t.level ?? 0) !== 0 || Number(t.layer ?? 0) !== 0) return;
  if ([t.indoor, t.tunnel, t.bridge, t.covered].some((v) => v && v !== "no") || /^(roof|rooftop|indoor|underground)$/.test(t.location)) return;
  const hard = /^(paved|asphalt|concrete|concrete:plates|sett|paving_stones|cobblestone)$/.test(t.surface);
  if (t.amenity === "parking") {
    if ((t.parking && t.parking !== "surface") || (t.surface && !hard)) return;
    return /^concrete/.test(t.surface) ? FINISH.concrete : FINISH.asphalt;
  }
  if ((t["area:highway"] === "pedestrian" || (t.highway === "pedestrian" && t.area === "yes") || (t.place === "square" && hard)) && (!t.surface || hard)) return FINISH.stone;
  if (t.leisure !== "pitch") return;
  if (/^(clay|saibro|terra)$/.test(t.surface)) return FINISH.clay;
  if (t.surface === "sand" || t.sport === "beachvolleyball") return FINISH.sand;
  if (/^(artificial_turf|grass|grass_paver)$/.test(t.surface)) return FINISH.turf;
  if (/^(tennis|basketball|volleyball|futsal)$/.test(t.sport)) return FINISH.hard;
  if (hard) return FINISH.concrete;
  if (/^(soccer|society_soccer|rugby)$/.test(t.sport)) return FINISH.turf;
}

// Club measurements take precedence over the outline of the lawn. The
// Pacaembu rectangle (105 x 68 on the map) has a new synthetic surface.
// https://www.palmeiras.com.br/nubank-parque/
// https://www.saopaulofc.net/estrutura/morumbis/
// https://www.juventus.com.br/clube/infraestrutura/estadio/
// https://nova.totalgrass.com.br/portfolio/mercado-livre-arena-pacaembu/
const stadiums = {
  328676525: [COURT.synthetic, 105, 68],
  420948326: [COURT.synthetic, 105, 68],
  457901486: [COURT.grass, 105, 68],
  207393700: [COURT.grass, 105, 69.3],
};

/** As in sampa.world's stadium-fields, turn the mapped pitch into a
 * local rectangle. Skip combined enclosures and irregular shapes.
 * Keep the center in half meters, but measure the lines in meters. */
export function playingField({ id, tags: t }, ring) {
  if (t.leisure !== "pitch" || !/^(soccer|tennis|basketball|volleyball)$/.test(t.sport)) return;
  if (ring.length !== 4 || (t.sport === "soccer" && openPaving(t) !== FINISH.turf)) return;
  // Average the directions of the two long sides. Half-meter rounding
  // can otherwise give the two ends of a narrow court different angles.
  const [[x, y], [a, b], [u, v], [i, j]] = ring;
  const long = [a - x + u - i, b - y + v - j], short = [u - a + i - x, v - b + j - y];
  const width = Math.min(Math.hypot(...long), Math.hypot(...short)) / 4;
  const length = Math.max(Math.hypot(...long), Math.hypot(...short)) / 4;
  if (Math.hypot(a + i - x - u, b + j - y - v) > Math.max(3, width * 0.12)) return;
  if (width < 7 || length < 15 || area(ring) < length * width * 0.99) return;
  const [dx, dy] = Math.hypot(...long) > Math.hypot(...short) ? long : short;
  const angle = Math.round(Math.atan2(dy, dx) * 18000 / Math.PI) / 100;
  const draw = (sport, l, w) => [sport, (x + a + u + i) / 4, (y + b + v + j) / 4, angle, l, w];
  if (t.sport === "soccer") {
    if (length < 89 || width < 44 || length > 121 || width > 91 || length < 1.25 * width) return;
    if (stadiums[id]) return draw(...stadiums[id]);
    const round = (m) => Math.round(m * 2) / 2;
    return draw(t.surface === "artificial_turf" ? COURT.synthetic : COURT.grass, round(length), round(width));
  }
  // A court outline may include the run-off or stop at the line.
  const fit = (sport, l, w) => draw(sport, Math.min(l, Math.round(length * 10) / 10), Math.min(w, Math.round(width * 10) / 10));
  if (t.sport === "tennis" && length >= 22 && length <= 39 && width >= 8 && width <= 19.5) return fit(COURT.tennis, 23.77, width < 10 ? 8.23 : 10.97);
  if (t.sport === "basketball" && length >= 25 && length <= 35 && width >= 13.8 && width <= 21) return fit(COURT.basketball, 28, 15);
  if (t.sport === "volleyball" && length >= 17 && length <= 32 && width >= 8 && width <= 17) return fit(COURT.volleyball, 18, 9);
}

/** Take one copy of each mapped area. Outlines with the same ID can
 * occur in both the list of streets and the list of open spaces. */
export function surfacesOf(elements, p, h) {
  const surfaces = [], courts = [], pitches = [], painted = new Set();
  for (const e of elements) {
    if (e.type !== "way" || !e.tags || painted.has(e.id)) continue;
    const finish = openPaving(e.tags);
    if (finish === undefined || !e.geometry?.length || e.geometry.some((q) => !q)) continue;
    const ring = e.geometry.map(p.to);
    if (ring.length < 4 || ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) continue;
    const shape = simplify(tidy(ring) ?? [], 1.5), outline = clip(shape, h);
    if (!outline || area(outline) < 60) continue;
    painted.add(e.id);
    surfaces.push([finish, ...outline.flat()]);
    if (e.tags.leisure !== "pitch") continue;
    pitches.push(outline);
    // Never fit a court to a rectangle cut by the edge of the city.
    if (shape.some(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) > h)) continue;
    const court = playingField(e, shape);
    if (court) courts.push([...court, finish]);
  }
  return { surfaces, courts, pitches, painted };
}

/** The height grid sees the stands as the two sides of a hill, sometimes
 * several meters apart. Give all the triangles under a pitch one level.
 * Adjacent courts can share grid corners, so settle each cluster together. */
export function levelCourts(up, across, half, courts) {
  const step = 2 * half / (across - 1), pads = new Map();
  // A grid corner affects the cells on either side of it. A square of
  // this radius and the rotated field overlap only on all four axes.
  for (const [, x, n, degrees, length, width] of courts) {
    const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const du = length / 2 + 1, dv = width / 2 + 1, reach = (Math.abs(c) + Math.abs(s)) * step;
    const dx = Math.abs(c) * du + Math.abs(s) * dv, dy = Math.abs(s) * du + Math.abs(c) * dv;
    const mx = half + x / 2, my = half - n / 2;
    const lo = (d) => Math.max(0, Math.floor(d / step)), hi = (d) => Math.min(across - 1, Math.ceil(d / step));
    let pad = new Set();
    for (let j = lo(my - dy); j <= hi(my + dy); j++) for (let i = lo(mx - dx); i <= hi(mx + dx); i++) {
      const u = i * step - mx, v = my - j * step;
      if (Math.abs(c * u + s * v) > du + reach || Math.abs(c * v - s * u) > dv + reach) continue;
      const k = j * across + i;
      let other = pads.get(k);
      if (other && other !== pad) {
        if (other.size > pad.size) [pad, other] = [other, pad];
        for (const key of other) { pad.add(key); pads.set(key, pad); }
      }
      pad.add(k);
      pads.set(k, pad);
    }
  }
  const result = up.slice(), edges = new Set();
  const around = (k, r, visit) => {
    const x = k % across, y = Math.floor(k / across);
    for (let j = Math.max(0, y - r); j <= Math.min(across - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(across - 1, x + r); i++) visit(j * across + i);
  };
  for (const pad of new Set(pads.values())) {
    const heights = [...pad].map((i) => up[i]).sort((a, b) => a - b), mid = heights.length / 2;
    const level = (heights[Math.floor(mid)] + heights[Math.ceil(mid) - 1]) / 2;
    for (const k of pad) {
      result[k] = level;
      around(k, 5, (q) => { if (!pads.has(q)) edges.add(q); });
    }
  }
  // Spread a step down from the stands over the next few grid cells.
  // Prefer the original slope, allowing a 10% grade on gentle ground.
  // Where the two sides conflict, meet halfway. Keep some weight on the
  // original heights so a small court doesn't smooth the whole hillside.
  const cells = [...edges], next = new Float64Array(cells.length);
  for (let pass = 0; pass < 20; pass++) {
    cells.forEach((k, i) => {
      let sum = 4 * up[k], count = 4, low = -Infinity, high = Infinity;
      around(k, 1, (other) => {
        if (other === k) return;
        const d = Math.abs(k - other), diagonal = d !== 1 && d !== across;
        const gap = Math.max(Math.abs(up[other] - up[k]), step * (diagonal ? Math.SQRT2 : 1) * 0.1);
        const h = result[other];
        low = Math.max(low, h - gap);
        high = Math.min(high, h + gap);
        sum += h;
        count++;
      });
      next[i] = low > high ? (low + high) / 2 : Math.min(high, Math.max(low, sum / count));
    });
    cells.forEach((k, i) => { result[k] = next[i]; });
  }
  return { up: result, flat: [...pads.keys()] };
}
