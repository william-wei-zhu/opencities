// Two curved viaducts carried by the arms of one X, as on the
// Ponte Estaiada in São Paulo. The central structure is relative
// to the foundation, so the same plan works on hilly ground.
const n1 = (x) => Math.round(10 * x) / 10;
const mix = (a, b, t) => a + (b - a) * t;
const limit = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);

function trace(deck) {
  const path = [];
  let length = 0;
  for (let i = 1; i < deck.length; i += 3) {
    const p = [deck[i] / 2, deck[i + 1] / 2, deck[i + 2] / 2];
    if (path.length) length += distance(path.at(-1), p);
    path.push([...p, length]);
  }
  const between = (i, f) => path[i - 1].map((v, j) => mix(v, path[i][j], f));
  const nearest = ([x, y]) => {
    let gap = Infinity, at;
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i - 1], dx = path[i][0] - u, dy = path[i][1] - v;
      const f = limit(((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1));
      const d = Math.hypot(u + f * dx - x, v + f * dy - y);
      if (d < gap) { gap = d; at = between(i, f); }
    }
    return { gap, at };
  };
  const point = (d) => {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1][3], b = path[i][3];
      if (b >= d && b > a) return between(i, limit((d - a) / (b - a)));
    }
    return path.at(-1);
  };
  return { length, point, nearest, deck };
}

// Test both ends of the suspended span. The road crossing at the
// tower and the adjoining motorway ramps are all close to its center.
function match(routes, arc, land, river) {
  let best, least = 22;
  for (const route of routes) {
    const a = route.nearest(arc(land)), b = route.nearest(arc(-river));
    if (a.gap + b.gap >= least) continue;
    const m = route.nearest(arc(0));
    if (m.gap + a.gap + b.gap >= least) continue;
    const sign = Math.sign(a.at[3] - b.at[3]);
    if (!sign) continue;
    const start = m.at[3], low = sign < 0 ? start - route.length : -start, high = route.length + low;
    if (!(low < -river && high > land)) continue;
    least = m.gap + a.gap + b.gap;
    best = { ...route, sign, start, low, high };
  }
  return best;
}

// Ease out of the summit and back into the measured approach.
// A short vertical curve at either end keeps the grade nearly constant.
function grade(t) {
  const f = 0.08;
  if (t < f) return t * t / (2 * f * (1 - f));
  if (t > 1 - f) return 1 - grade(1 - t);
  return (t - f / 2) / (1 - f);
}

function follow(route, arc, summit, width, { land, river }, posts) {
  const { low, high, start, sign, point, nearest, deck } = route;
  const mapped = (t) => point(start + t * sign);
  // Blend the approaches, keeping the actual joins at either end.
  // On a long ramp stop once a gentle grade reaches the old surface.
  const ends = [Math.max(low, -355), Math.min(high, 355)];
  const at = (t) => {
    const old = mapped(t), end = ends[t < 0 ? 0 : 1];
    if (Math.abs(t) >= Math.abs(end)) return old.slice(0, 3);
    const [x, y] = arc(t), span = t < 0 ? river : land;
    const f = smooth(limit((Math.abs(t) - span) / 52));
    return [mix(x, old[0], f), mix(y, old[1], f), mix(summit, mapped(end)[2], grade(t / end))];
  };
  // No columns below the stays. Outside the span reposition only
  // the columns which were holding this very road, not one above it.
  for (let j = posts.length - 1; j >= 0; j--) {
    const post = posts[j], { gap, at: p } = nearest([post[0] / 2, post[1] / 2]);
    if (gap > 0.75 || Math.abs(p[2] - post[2] / 2) > 0.25) continue;
    const d = (p[3] - start) * sign;
    if (d > -river - 12 && d < land + 12) posts.splice(j, 1);
    else {
      const [x, y, z] = at(d);
      post[0] = n1(x * 2); post[1] = n1(y * 2); post[2] = n1(z * 2);
      post[4] = width;
    }
  }
  const ticks = [low, -river, 0, land, high];
  for (const [a, b] of [[low, -river], [-river, 0], [0, land], [land, high]]) {
    const n = Math.ceil((b - a) / (a < -river || a >= land ? 10 : 5));
    for (let i = 1; i < n; i++) ticks.push(mix(a, b, i / n));
  }
  ticks.sort((a, b) => sign * (a - b));
  deck.splice(0, deck.length, width, ...ticks.flatMap((t) => at(t).map((v) => n1(v * 2))));
  return at;
}

// Adapt the architectural washes in sampa.world's landmark-lighting
// to the local frame of the X. Bake a pair of intensities at each end
// of a beam, the warm lights on the base and neutral ones higher up.
function floodlights(x, y, h) {
  const edge = (d, radius, feather) => 1 - smooth(limit((Math.abs(d) / radius - feather) / (1 - feather)));
  const wash = (up, a, b, c, power, feather) =>
    power * edge(x, a, feather) * edge(y, b, feather) * edge(h - up, c, feather - 0.04);
  const warm = wash(34, 30, 33, 31, 0.39, 0.36);
  const neutral = wash(77, 27, 28, 45, 0.56, 0.40) + wash(122, 24, 24, 31, 0.52, 0.37);
  const stays = 0.35 * edge(x + 22, 129, 0.53) * edge(y - 19, 92, 0.53) * edge(h - 68, 41, 0.49);
  return [warm, neutral + stays].map((v) => Math.round(v * 100) / 100);
}

/** The two tower locations are the feet of the X in plan. The ends
 * are where the two curved decks arrive on the same side, one per
 * tower. Sizes and levels follow figures 1, 4 and 7 in Concreto 50.
 * https://ibracon.org.br/publicacoes/revistas_ibracon/rev_construcao/pdf/Revista_Concreto_50.pdf#page=27 */
export function crossedBridge(b, projection, { ground, decks, posts, stayed }) {
  const { radius, land, river, meet, fork, tie, cap } = b.crossed;
  const here = ([lat, lon]) => projection.to({ lat, lon }).map((x) => x / 2);
  const [north, south] = b.towers.map((t) => here(t.at));
  const x = (north[0] + south[0]) / 2, y = (north[1] + south[1]) / 2;
  const angle = Math.atan2(south[0] - north[0], north[1] - south[1]), c = Math.cos(angle), s = Math.sin(angle);
  const half = distance(north, south) / 2, base = ground([2 * x, 2 * y]);
  const place = (u, v, h = 0) => [x + c * u - s * v, y + s * u + c * v, base + h];
  const local = ([a, d, z]) => [(a - x) * c + (d - y) * s, (d - y) * c - (a - x) * s, z - base];
  const paths = b.ends.map((end, i) => {
    const side = i ? -1 : 1, [u, v] = local(here(end));
    const turn = Math.atan2(side * v, u) + land / (2 * radius);
    return (t, off = 0) => {
      const a = turn - t / radius;
      return place(radius * (Math.sin(turn) - Math.sin(a)) - side * off * Math.sin(a),
        side * radius * (Math.cos(a) - Math.cos(turn)) + off * Math.cos(a));
    };
  });
  const nearby = decks.filter((d) => {
    for (let i = 1; i < d.length; i += 3) if (Math.abs(d[i] / 2 - x) < 55 && Math.abs(d[i + 1] / 2 - y) < 55) return true;
    return false;
  }).map(trace);
  const routes = paths.map((arc) => match(nearby, arc, land, river));
  // A partial map may not reach both ends of the bridge. Never
  // drop the default supports unless both roads can be joined up.
  if (!routes[0] || !routes[1] || routes[0].deck === routes[1].deck) return [];
  const beams = [], { towerColor: stone, color, width, stays } = b;
  const beam = (paint, thick, a, d, ...section) => {
    const profile = [...floodlights(...local(a)), ...floodlights(...local(d)), ...section];
    const units = (v) => Math.round(v * 200) / 100;
    beams.push([paint, thick, ...a.map(units), ...d.map(units), profile]);
  };
  // The feet split around the bike path. Keep the horizontal
  // cross sections of the sloping shafts square to the river.
  const leg = (a, d, r, f, top = r, g = f) => beam(stone, r, place(...a), place(...d), angle, f, top, g);
  const bar = (height, a, r, f) => beam(stone, r, place(0, -a, height), place(0, a, height), angle, f, r, f);
  const [lo, hi] = b.towers.map((t) => t.deck);
  const foot = half - (hi - lo) / 3, neck = foot - (meet - hi) / 3;
  const spread = (h) => neck + (h - fork) / 4.5;
  for (const side of [-1, 1]) {
    for (const k of [-1, 1]) {
      leg([8.2 * k, side * (half + 2), -2], [3.3 * k, side * half, lo - 0.6], 2.55, 6, 2.35, 5);
    }
    leg([0, side * half, lo - 1], [0, side * foot, hi], 6.05, 5, 5.87, 4);
    leg([0, side * foot, hi], [0, side * neck, meet], 5.87, 4, 3.75, 3);
    leg([0, side * neck, meet], [0, side * neck, fork], 3.75, 3, 3.45, 2.5);
    let h = fork;
    const depth = (v) => mix(3.45, 2.05, (v - fork) / (cap - fork));
    for (const high of [tie, cap]) {
      leg([0, side * spread(h), h], [0, side * spread(high), high], depth(h), 2.5, depth(high), 2.5);
      h = high;
    }
    leg([0, side * spread(cap), cap], [0, side * (spread(cap) + 3.5), b.towers[0].top], depth(cap), 2.5, 1.9, 0.25);
  }
  for (const h of [lo, hi]) bar(h - 1.8, h === lo ? half : foot, h === lo ? 6.05 : 5.84, 1.05);
  for (const h of [meet + 0.9, fork - 0.9]) bar(h, neck, 3.45, 0.9);
  bar(tie, spread(tie), 2.74, 1.65);

  // An ordinary viaduct gets 80 cm of edge on either side of
  // the road. Here the published width already includes both.
  paths.forEach((arc, i) => {
    const side = i ? -1 : 1;
    stayed.push(decks.indexOf(routes[i].deck));
    const at = follow(routes[i], arc, base + b.towers[i].deck, width - 1.6, b.crossed, posts);
    const edge = (t, off, up = 0) => {
      const [u, v] = arc(t, off);
      return [u, v, at(t)[2] + up];
    };
    for (const end of [-river, land]) {
      // Bearings at the outer ends, stopping short of the roadway.
      const [u, v, z] = at(end);
      const bed = ground([2 * u, 2 * v]);
      const [a, d] = edge(end, 1), turn = Math.atan2(d - v, a - u);
      beam(stone, 3, [u, v, bed - 1.4], [u, v, z - 3], turn, 0.8, 3, 0.8);
      beam(stone, 3, [u, v, z - 3], [u, v, z - 1.3], turn, 0.8, width / 2, 0.8);
      // The inner anchorages point to the arm on the land side
      // of each curve. Above the water the two fans interlace.
      const spacing = end > 0 ? 6.5 : 7;
      for (let j = 0; j < stays; j++) {
        const dist = end - Math.sign(end) * (0.9 + stays - 1 - j) * spacing;
        // Offset the two sets of sockets vertically on the river
        // side so the crossing stays pass one another in space.
        const f = (j + 0.5) / stays, h = mix(fork + 1, cap - 1, f) - (end < 0 ? 0.2 * side : 0);
        for (const k of [-1, 1]) {
          const onDeck = edge(dist, k * (width / 2 - 0.75), 0.35);
          const onMast = place(Math.sign(end) * mix(3.2, 1.9, f), side * spread(h) + k * 1.5, h);
          beam(color, 0.095, onDeck, onMast);
        }
      }
    }
  });
  return beams;
}
