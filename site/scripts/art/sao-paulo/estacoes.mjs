// The concourses straddle the running lines. Project the platform
// furniture between the two curves, the same way as the trains and
// platform edges in the viewer. Keep the OSM buildings separate so
// each still opens its own page and lists its own sources.
import { readFileSync } from "node:fs";
import { islandAt, trackOf } from "../../../../packages/opencities/src/engine/train-path.ts";

const silver = "#c7c4b8", sand = "#b7a78d", steel = "#949ba1", dark = "#525856";
const white = "#e2ded1", glass = "#4c636a", green = "#168979", red = "#a64c38";
const slab = { roof: "slab" }, light = { ...slab, lights: [7.1, 0] };
const two = (v) => Math.round(v * 100) / 100;

let along;
function service() {
  const root = "places/br/sao-paulo/";
  const { railway } = JSON.parse(readFileSync(root + "scene.json"));
  const { center } = JSON.parse(readFileSync(root + "place.json"));
  const paths = railway.tracks.map(trackOf);
  return { paths, center, stations: railway.stations };
}

function site(plan, id) {
  const { paths, center, stations } = along ??= service();
  const { middle: axis } = islandAt(paths, stations.find(([node]) => node === id));
  // Average the normal across one bay rather than following small
  // changes of direction at successive corners of a narrow post.
  const middle = (m, x) => {
    const a = axis(m - 9), b = axis(m + 9), c = axis(m);
    const dx = b[0] - a[0], dy = b[1] - a[1], q = x / Math.hypot(dx, dy);
    return [c[0] + dy * q, c[1] - dx * q];
  };
  const k = plan(center, 0);
  const box = (x, m, w, l, low, top, color, roof = slab, windows = "none") => {
    const a = m - l / 2, b = m + l / 2, u = x - w / 2, v = x + w / 2;
    k.part([middle(a, u), middle(a, v), middle(b, v), middle(b, u)], low, top, color, windows, color, windows === "none" ? roof : undefined);
  };
  const lean = (x, m, w, l, low, top, color, endX, endM) => {
    const a = middle(m, x), b = middle(endM, endX);
    box(x, m, w, l, low, top, color, { ...slab, shift: [two(b[0] - a[0]), two(b[1] - a[1])] });
  };
  return { box, lean, sections: k.sections };
}

// Repeated transverse beams support a corrugated canopy. The
// island and its yellow edges are already part of the railway.
function canopy({ box }, runs, wide = 6.45, post = silver, roof = "#b2b4af") {
  for (const [left, right] of runs) {
    const n = Math.ceil((right - left) / 9), step = (right - left) / n;
    for (let i = 0; i < n; i++) {
      const d = left + step * (i + 0.5);
      box(0, d, wide, step + 0.012, 5.03, 5.31, roof, light);
      box(0, d, wide - 0.18, 0.27, 4.72, 5.04, post);
      for (const s of [-1, 1]) {
        box(s * 0.97, d, 0.29, 0.4, 0, 4.8, post);
        box(s * (wide / 2 - 0.09), d, 0.16, step, 4.92, 5.38, silver);
      }
      if (i % 2 === 0) {
        for (const x of [-1, 1]) box(x, d + 1.32, 0.43, 2.07, 1.46, 1.9, "#9e8261");
      }
    }
  }
}

// At platform level the ticket hall is open from one side to the
// other. Only the central supports and the stairs reach the ground.
function stairs({ box }, x, d, side, width, top, run = 12) {
  const n = Math.ceil((top - 1.46) / 0.2), stride = run / n;
  for (let i = 0; i < n; i++) {
    const height = 1.46 + (top - 1.46) * (i + 1) / n;
    box(x, d + side * (n - i - 0.5) * stride, width, stride + 0.012, Math.max(1.45, height - 0.48), height, silver);
  }
}

function vault(k, center, height, upper = 14.1) {
  const { box, lean } = k;
  const face = 10.5, radius = 15;
  box(0, center - 3.2, 3.16, 4.6, 0, height + 3.37, sand);
  box(0, center, 20.6, 9, height - 0.57, height, sand, light);
  stairs(k, 0, center + 4.5, 1, 2.6, height);
  box(0, center - 1, 11, 4.7, height, height + 2.93, glass, undefined, "glass");
  box(0, center - 1, 11.38, 5, height + 2.92, height + 3.14, steel);
  for (const s of [-1, 1]) {
    // A low parapet on the elevated floor leaves the way across open.
    for (const side of [-1, 1]) {
      const x = side * face;
      box(side * 5.92, center + s * 4.41, 8.75, 0.18, height, height + 1.05, sand);
      box(x, center + s * 9.3, 0.85, 0.85, 0, 1.3, sand);
      lean(x, center + s * 9.3, 0.32, 0.46, 1.24, upper - 2.12, white, x, center + s * 8.8);
      lean(x, center + s * 9.3, 0.31, 0.37, height - 0.15, upper - 0.8, white, x, center + s * 5);
      box(x, center + s * 2.04, 0.37, 0.54, 0, height, silver);
    }
    box(s * (face - 0.06), center, 0.23, 6.3, height + 2.57, height + 3.32, green);
    // The roof curves in the direction of travel, with a straight
    // horizontal section across the full width of the mezzanine.
    const high = (u) => upper - 5.8 * u * u;
    for (let i = 0; i < 10; i++) {
      const a = (i + 1) / 10, b = i / 10, from = center + s * radius * a, to = center + s * radius * b;
      lean(0, from, 2 * face + 0.62, 0.6, high(a) - 0.12, high(b), "#bdbeb9", 0, to);
      for (const side of [-1, 1]) {
        const x = side * (face + 0.33);
        lean(x, from, 0.24, 0.72, high(a) - 0.39, high(b) + 0.09, white, x, to);
      }
    }
  }
}

function interchange(k) {
  const { box, lean } = k;
  const height = 8.55;
  box(0, 10, 22.4, 16, height - 0.65, height, red, light);
  for (const m of [2, 18]) stairs(k, 0, m, m === 2 ? -1 : 1, 3, height, 14);
  box(0, 10, 24, 19, 14.3, 14.76, silver, light);
  for (const side of [-1, 1]) {
    // The earlier access is closed off at the glazed concourse.
    box(side * 11.34, 10, 0.35, 17.65, height, 13.46, glass, undefined, "glass");
    for (const s of [-1, 1]) box(6.6 * s, 10 + side * 8.65, 9.4, 0.27, height, 13.46, glass, undefined, "glass");
    for (const x of [-11, -1.8, 1.8, 11]) box(x, 10 + side * 7.45, 0.68, 0.68, 0, 14.44, red);
    box(0, 10 + side * 8.87, 23, 0.31, 13.46, 14.36, red);
  }
  // The red frame steps out over the roadway towards the entrance.
  box(32, 9.77, 42, 9.82, 7.88, height, red, light);
  box(32, 9.77, 42, 10, 12.7, 13.16, steel);
  for (const side of [-1, 1]) {
    const y = 9.77 + 4.55 * side;
    box(32, y, 42, 0.26, height, height + 0.99, red);
    for (let i = 0; i <= 8; i++) {
      const x = 11.2 + 5.2 * i;
      box(x, y, 0.34, 0.46, height, 12.73, red);
      if (i < 8) lean(x, y, 0.26, 0.35, height + 0.94, 12.77, red, x + 5.2, y);
    }
  }
}

function passage({ box, lean }) {
  // Transfer from the south end of the island across to the metro.
  const across = (i) => [5.4 + 7.2 * i, -94.9 - i * 1.73];
  for (let i = 0; i < 8; i++) {
    const [u, v] = across(i), [x, m] = across(i + 0.5);
    box(x, m, 7.22, 8.65, 7.9, 8.55, red, light);
    box(x, m, 7.22, 9.2, 12.47, 12.82, steel);
    for (const s of [-1, 1]) {
      box(u, v + 4 * s, 0.4, 0.4, 8.55, 12.5, red);
      box(x, m + 4 * s, 7.21, 0.27, 8.55, 9.57, red);
      lean(u, v + s * 4, 0.35, 0.28, 9.57, 12.49, steel, u + 7.2, v + s * 4 - 1.73);
    }
  }
}

// A roof in a separate map outline on the other side of the
// Marginal. Do not close the stairs under one solid city block.
// The coordinates are meters from the city center. Local x runs
// along each building's long wall.
function entrances(plan) {
  const draw = (east, north, angle, build) => () => {
    const { center } = along ??= service();
    const [lat, lon] = center;
    const k = plan([lat + north / 111320, lon + east / (111320 * Math.cos(lat * Math.PI / 180))], angle);
    const box = (x, n, w, d, a, b, color, roof = slab) => k.box(x, n, w, d, a, b, color, "none", color, roof);
    build(box);
    return k.sections;
  };
  function hall(box, length, w, high, door, split = false, openEnd = false) {
    const half = length / 2, b = w / 2 - 0.55;
    const pieces = split ? [[-half, door - 4.5], [door + 4.5, half]] : [[-half, half]];
    for (const [l, r] of pieces) {
      box((l + r) / 2, 0, r - l, w, high - 0.31, high, silver, light);
    }
    for (const t of [-1, 1]) {
      const l = t < 0 ? -half + 0.45 : door + 3.75, r = t < 0 ? door - 3.75 : half - 0.45;
      const bays = Math.ceil((r - l) / 4.6);
      for (const s of [-1, 1]) {
        for (let i = 0; i <= bays; i++) {
          box(l + i * (r - l) / bays, s * b, 0.41, 0.49, 0, high - 0.15, steel);
        }
        if (r - l > 1) {
          box((l + r) / 2, s * b, r - l, 0.22, 2.65, high - 0.25, glass);
          for (let y = 3; y < high - 0.3; y += 0.82) box((l + r) / 2, s * (b + 0.2), r - l, 0.17, y, y + 0.11, silver);
        }
      }
      if (t < 0 && !split) box(door, -b, 7.5, 0.48, 3, 3.61, red);
    }
    for (const x of [-half + 0.41, half - 0.41]) {
      if (openEnd && x < 0) continue;
      box(x, 0, 0.32, w - 1.1, 0, 2.75, sand);
      box(x, 0, 0.32, w - 1.1, 2.75, high - 0.17, steel);
    }
  }
  return {
    w163506058: draw(-4199.7, -6739.13, 53.1, (box) => hall(box, 47, 14.2, 8.8, 11.2)),
    w163510298: draw(-3687.56, -4835.54, 73.6, (box) => hall(box, 43.3, 18.3, 10.4, 8.2)),
    w163510297: draw(-3268.77, -3582.09, 86.1, (box) => hall(box, 43, 15.65, 9.8, 9.4)),
    w979355386: draw(-3268.77, -3582.09, 86.1, (box) => {
      box(-13, 0, 14, 11.5, 2.6, 2.82, dark);
      for (const d of [-5.4, -1.8, 1.8, 5.4]) {
        for (let x = -19; x <= -7; x += 4) box(x, d, 0.35, 0.4, 0, 2.66, steel);
        box(-13, d, 12.5, 0.16, 0.68, 0.81, silver);
      }
    }),
    w163514665: draw(-3102.14, -2591.27, 106.7, (box) => hall(box, 41.6, 15.15, 4.36, -4.3, true)),
    w521878451: draw(-3138.8, -2624.1, 41.2, (box) => {
      box(0, 0, 83.1, 5.95, 9.04, 9.2, red, light);
      for (const n of [-2.85, 2.85]) for (let i = -40; i <= 40; i += 5) box(i, n, 0.33, 0.36, 6.3, 9.08, red);
    }),
    w163514664: draw(-3887.7, -1288.69, 52.7, (box) => hall(box, 41.5, 15.4, 9, 0, false, true)),
  };
}

export const estacoes = (plan) => {
  const draw = (id, make) => () => {
    const k = site(plan, id);
    make(k);
    return k.sections;
  };
  return {
    ...entrances(plan),
    w163506056: draw(4143521761, (k) => {
      vault(k, -24, 8.5);
      canopy(k, [[-89, -39], [-8, 89]]);
    }),
    w163510295: draw(4143521759, (k) => canopy(k, [[-89, -12], [20, 89]])),
    w163510299: draw(4143521759, (k) => vault(k, 4, 8.5)),
    w163510296: draw(4143521770, (k) => vault(k, -13, 8.5)),
    w163514666: draw(4128458354, (k) => {
      vault(k, -21, 8.5);
      canopy(k, [[-89, -36], [-5, 89]]);
    }),
    w1408876511: draw(4143233251, (k) => {
      vault(k, 6, 8.5);
      canopy(k, [[-89, -9], [22, 89]]);
    }),
    w163514661: draw(4143229056, interchange),
    w163514663: draw(4143229056, (k) => {
      canopy(k, [[-118, -113], [-76, -14], [34, 117]], 11.86, red, dark);
      k.box(1, -97, 10, 9, 7.91, 8.55, red, light);
      stairs(k, 0, -92.5, 1, 2.8, 8.55, 14);
      for (const x of [-3.2, 3.2]) k.box(x, -96, 0.72, 0.72, 0, 8.1, red);
    }),
    w393480116: draw(4143229056, passage),
    w163637467: draw(4143229055, (k) => {
      k.box(5.5, 1, 18.3, 9.4, 7.94, 8.5, red, light);
      k.box(5.5, 1, 19, 10.1, 12.92, 13.38, silver);
      for (const s of [-1, 1]) {
        const x = s < 0 ? 8.34 : 5.5, span = s < 0 ? 12.62 : 18.3;
        k.box(x, 1 + s * 4.5, span, 0.35, 8.5, 9.81, red);
        k.box(x, 1 + s * 4.5, span, 0.32, 9.81, 12.92, glass, undefined, "glass");
        for (const x of [-2.95, 1.88, 13.9]) k.box(x, 1 + s * 4, 0.43, 0.56, 0, 13, silver);
      }
      stairs(k, 0, -3.7, -1, 2.7, 8.5, 11.7);
    }),
  };
};
