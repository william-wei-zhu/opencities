// An easter egg: the marching band of Green Valley High School in Henderson, on its own football field.
// They march from one picture to the next and start again: a trumpet, a film camera, a tank and the initials T.B.
// Where the field lies, how large it is and which way it runs were measured in the public-domain NAIP aerial photo. The pictures are made up.
//   BY=your-github-username node site/scripts/art/green-valley-band.mjs [PREVIEW.svg]
import { readFileSync, writeFileSync } from "node:fs";

const { cos, sin, PI, hypot, min, max, round } = Math, by = process.env.BY;
if (!by) throw new Error("Say whose work this is: BY=your-github-username node site/scripts/art/green-valley-band.mjs");
const PLACE = new URL("../../../places/us/henderson/", import.meta.url), BAND = 240;
if (!readFileSync(new URL("place.json", PLACE), "utf8").includes("us/henderson")) throw new Error("Henderson isn't here.");

// ---- The pictures, in meters right and up from the middle of the field, as the home stands see them ----

const line = (...points) => points, shut = (...points) => [...points, points[0]];
const arc = (x, y, r, from, to, steps = 24) => Array.from({ length: steps + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / steps) * PI) / 180; return [x + r * cos(a), y + r * sin(a)]; });
const circle = (x, y, r) => arc(x, y, r, 0, 360), box = (x0, y0, x1, y1) => shut([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

/** A line whose people walk around a middle once while the picture stands, or along the line itself by so many places. */
const spins = (stroke, x, y) => Object.assign(stroke, { around: [x, y] }), rolls = (stroke, places) => Object.assign(stroke, { places });

const trumpet = [
  // The mouthpiece, and the long tube to the bell.
  line([-42, 4.6], [-42, 9.4]), line([-42, 7], [18, 7]),
  // The bell opens wider and wider.
  line([18, 7], [24, 8], [30, 10], [35, 13.4], [39, 18.6]), line([18, 7], [24, 6], [30, 4], [35, 0.6], [39, -4.6]), line([39, 18.6], [40.6, 12], [40.6, 2], [39, -4.6]),
  // The loop under it.
  [...arc(-22, -1, 8, 90, 270, 14), ...arc(15, -1, 8, -90, 90, 14)],
  // Three valves with their buttons.
  ...[-13, -4, 5].flatMap((x) => [box(x - 2.1, -13, x + 2.1, 12), line([x, 12], [x, 16]), line([x - 2.1, 16], [x + 2.1, 16])]),
];
const camera = [
  box(-20, -18, 14, 1),
  // Two reels of film, each with its hub and holes.
  // They turn, like the reels of a camera that is filming.
  spins(circle(-11, 11, 9.4), -11, 11), spins(circle(8.5, 10, 8.4), 8.5, 10), spins(circle(-11, 11, 2.2), -11, 11), spins(circle(8.5, 10, 2), 8.5, 10),
  ...[90, 210, 330].flatMap((a) => [[-11, 11, 5.7], [8.5, 10, 5.1]].map(([x, y, r]) => spins(circle(x + r * cos((a * PI) / 180), y + r * sin((a * PI) / 180), 1.3), x, y))),
  // The lens and its hood, and the eyepiece.
  line([14, -4.5], [21, -4.5], [33, 1.5], [33, -18.5], [21, -12.5], [14, -12.5]), line([-20, -3], [-27, -3], [-27, -9], [-20, -9]),
];
const tank = [
  // The track rolls forward, and its wheels turn with it.
  rolls(shut([-35, -12.5], [-33, -7.5], [29, -7.5], [31, -12.5], [22, -20], [-26, -20]), 12), ...[-23, -12.6, -2.2, 8.2, 18.6].map((x) => spins(circle(x, -14, 3.6), x, -14)),
  // The hull, the turret with its hatch, the gun and an aerial.
  line([-33, -7.5], [-30, 0], [24, 0], [31, -7.5]), line([-18, 0], [-15, 10], [6, 10], [13, 0]), line([-10, 10], [-10, 13.4], [-2, 13.4], [-2, 10]),
  line([8, 7.4], [36, 10.4]), line([10.2, 4], [36, 7]), shut([36, 5.6], [42, 6.3], [42, 12.5], [36, 11.8]), line([-14, 10], [-19, 21]),
];
const initials = [
  shut([-39, 20], [-9, 20], [-9, 12], [-20, 12], [-20, -20], [-28, -20], [-28, 12], [-39, 12]), circle(-8, -17.2, 2.8), circle(37, -17.2, 2.8),
  [[4, -20], [4, 20], [17, 20], ...arc(17, 10.5, 9.5, 90, -90, 14), ...arc(18, -9.5, 10.5, 90, -90, 16), [4, -20]],
  [[12, 14.4], [16.5, 14.4], ...arc(16.5, 10.2, 4.2, 90, -90, 8), [12, 6], [12, 14.4]], [[12, -4.4], [17.5, -4.4], ...arc(17.5, -9.3, 4.9, 90, -90, 8), [12, -14.2], [12, -4.4]],
];

/** Puts the whole band on the lines of a picture, evenly. */
function places(strokes) {
  const long = strokes.map((s) => s.slice(1).reduce((t, p, i) => t + hypot(p[0] - s[i][0], p[1] - s[i][1]), 0)), closed = strokes.map((s) => hypot(s[0][0] - s.at(-1)[0], s[0][1] - s.at(-1)[1]) < 0.01);
  // As many on each line as its share, and the band's exact number in all.
  const all = long.reduce((a, b) => a + b, 0), share = long.map((l) => (l / all) * BAND), many = share.map((v) => max(2, Math.floor(v)));
  while (many.reduce((a, b) => a + b, 0) < BAND) { const i = share.map((v, k) => [v - many[k], k]).sort((a, b) => b[0] - a[0])[0][1]; many[i]++; }
  while (many.reduce((a, b) => a + b, 0) > BAND) { const i = share.map((v, k) => [many[k] - v, k]).filter(([, k]) => many[k] > 2).sort((a, b) => b[0] - a[0])[0][1]; many[i]--; }
  const along = (s, left) => {
    for (let k = 1; k < s.length; k++) { const [a, b] = [s[k - 1], s[k]], d = hypot(b[0] - a[0], b[1] - a[1]); if (left <= d + 1e-6 && d) return a.map((v, c) => v + ((b[c] - v) * left) / d); left -= d; }
    return s.at(-1);
  };
  return strokes.flatMap((s, n) => Array.from({ length: many[n] }, (_, i) => {
    const step = long[n] / (closed[n] ? many[n] : many[n] - 1), from = step * i, p = [...along(s, from)];
    if (s.around) p.turn = { around: s.around };
    // Where they are once the picture has moved: in the place of someone further along.
    if (s.places) { p.turn = { from, by: step * s.places, line: s }; p.end = along(s, (from + step * s.places) % long[n]); }
    return p;
  }));
}

/** Moves people who would stand in each other's way a step apart, as where two lines cross. */
function apart(spots, least = 1.05) {
  // People who walk in a circle or along a line keep to it, and the others make room.
  const at = spots.map((p) => Object.assign([...p], { turn: p.turn, end: p.end })), stays = (p) => Boolean(p.turn);
  for (let turn = 0; turn < 60; turn++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
    let [dx, dy] = [at[j][0] - at[i][0], at[j][1] - at[i][1]], d = hypot(dx, dy);
    if (d >= least) continue;
    if (d < 0.01) { dx = cos(i); dy = sin(i); d = 1; }
    const push = ((least - min(d, least)) / 2 + 0.01) / d;
    const [one, two] = stays(at[i]) === stays(at[j]) ? (stays(at[i]) ? [0, 0] : [1, 1]) : stays(at[i]) ? [0, 2] : [2, 0];
    at[i][0] -= dx * push * one; at[i][1] -= dy * push * one; at[j][0] += dx * push * two; at[j][1] += dy * push * two;
  }
  return at;
}

/** Who goes where, so that all of them together walk the least (the Hungarian method). `cost[i][j]` is for person i on spot j. */
function assign(cost) {
  const n = cost.length, u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const least = new Float64Array(n + 1).fill(Infinity), used = new Uint8Array(n + 1);
    do {
      used[j0] = 1; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < least[j]) { least[j] = c; way[j] = j0; } if (least[j] < delta) { delta = least[j]; j1 = j; } }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else least[j] -= delta;
      j0 = j1;
    } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const to = new Array(n); for (let j = 1; j <= n; j++) to[p[j] - 1] = j - 1; return to;
}
const names = ["a trumpet", "a film camera", "a tank", "T.B."], shows = [trumpet, camera, tank, initials].map((p) => apart(places(p))), leaves = (p) => p.end ?? p, far = (a, b) => hypot(leaves(a)[0] - b[0], leaves(a)[1] - b[1]) ** 1.6;
// Everyone keeps their place in the list. Each picture is dealt out again, given the one before and the one after, until it stops getting better.
for (let turn = 0; turn < 4; turn++) for (let k = 0; k < 4; k++) { const [before, after] = [shows[(k + 3) % 4], shows[(k + 1) % 4]], now = shows[k], first = turn === 0 && k < 3; shows[k] = assign(before.map((b, i) => now.map((q) => (first && k === 0 ? 0 : far(b, q)) + (turn ? far(q, after[i]) : 0)))).map((j) => now[j]); }
const walk = shows.map((s, k) => s.map((p, i) => hypot(leaves(p)[0] - shows[(k + 1) % 4][i][0], leaves(p)[1] - shows[(k + 1) % 4][i][1])));

const show = {
  by, sources: ["https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip", "https://en.wikipedia.org/wiki/Green_Valley_High_School_(Nevada)"],
  notes: "An easter egg, not a record of a real show. The field is measured in the aerial photo, and the uniforms use the school's colors, green, blue and silver.",
  // The middle of the field, and the compass direction of its right side as the home stands see it.
  at: [36.059131, -115.057394], right: 90, hold: 14, march: 13,
  formations: shows.map((s, k) => ({ name: names[k], at: s.map((p) => p.map((v) => round(v * 100) / 100)),
    // Who walks around which middle, clockwise, and who follows a line and how far.
    ...(s.some((p) => p.turn?.around) && { spins: Object.values(Object.groupBy(s.map((p, i) => [p, i]).filter(([p]) => p.turn?.around), ([p]) => p.turn.around.join())).map((l) => ({ around: l[0][0].turn.around, who: l.map(([, i]) => i) })) }),
    ...(s.some((p) => p.turn?.line) && { roll: { line: s.find((p) => p.turn?.line).turn.line.map((q) => [...q]), who: s.flatMap((p, i) => (p.turn?.line ? [[i, round(p.turn.from * 100) / 100]] : [])), by: round(s.find((p) => p.turn?.line).turn.by * 100) / 100 } }) })),
};
writeFileSync(new URL("show.json", PLACE), JSON.stringify(show));
console.log(`${BAND} people. The longest walk is ${max(...walk.flat()).toFixed(0)} m, and the usual one ${(walk.flat().reduce((a, b) => a + b, 0) / walk.flat().length).toFixed(0)} m. ${(JSON.stringify(show).length / 1024).toFixed(0)} KB.`);
if (process.argv[2]) writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 232 106" width="1624"><rect width="232" height="106" fill="#fff"/>${show.formations.map((f, k) => `<g transform="translate(${58 + (k % 2) * 116},${26 + Math.floor(k / 2) * 53})"><rect x="-55" y="-24.4" width="110" height="48.8" fill="#2f5d3a"/>${f.at.map(([x, y]) => `<circle cx="${x}" cy="${-y}" r="0.55" fill="#fff"/>`).join("")}</g>`).join("")}</svg>`);
