import { KINDS } from "./sidewalk-kinds.mjs";

const n = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
const color = (hex: string) => { const v = parseInt(hex.slice(1), 16); return `vec3(${[v >> 16, (v >> 8) & 255, v & 255].map((c) => (c / 255).toFixed(4)).join(",")})`; };

/** Shared by every kind. `pave` is how many meters a pixel covers: a joint finer than that fades into the average, so nothing flickers far away. */
const TOOLS = /* glsl */ `
  float pave;
  float clear(float size) { return 1.0 - smoothstep(0.25, 0.85, pave / size); }
  float cut(float d, float w) { return (1.0 - smoothstep(w - 0.5 * pave, w + 0.5 * pave, d)) * min(1.0, 2.5 * w / pave); }
  // The two ends of a stone in a row, in stones, when each joint is moved by up to half of vary. The third number says which stone it is.
  vec3 ends(float x, float vary, float seed) {
    float i = floor(x), a = i + vary * (hash(vec2(i, seed)) - 0.5), b = i + 1.0 + vary * (hash(vec2(i + 1.0, seed)) - 0.5);
    if (x < a) { i -= 1.0; b = a; a = i + vary * (hash(vec2(i, seed)) - 0.5); }
    else if (x > b) { i += 1.0; a = b; b = i + 1.0 + vary * (hash(vec2(i + 1.0, seed)) - 0.5); }
    return vec3(a, b, i);
  }
  // How far the nearest joint is in meters, and a number of its own for each stone.
  vec2 stones(vec2 p, vec2 size, float shift, vec2 vary) {
    float y = p.y / size.y;
    vec3 row = ends(y, vary.y, 3.0);
    float x = p.x / size.x + shift * mod(row.z, 2.0) + (vary.x > 0.0 ? hash(vec2(row.z, 7.0)) : 0.0);
    vec3 one = ends(x, vary.x, row.z);
    return vec2(min(min(x - one.x, one.y - x) * size.x, min(y - row.x, row.y - y) * size.y), hash(vec2(one.z, row.z)));
  }
  vec3 stone(vec3 dark, vec3 light, vec3 joint, vec2 s, float w, float size) {
    float near = clear(size);
    return mix(mix(dark, light, mix(0.5, s.y, near)), joint, mix(min(0.5, 2.0 * w / size), cut(s.x, w), near));
  }
`;

/** One kind as a GLSL function of `p`, meters from the curb and along it, and `wide`, whether it lies on a wide street. */
function lay(name: string, id: string): string {
  const kind = KINDS[id];
  if (!kind) return "";
  const { pattern, size: [a, b], joint, shift = 0, vary = [0, 0], turn = 0, colors } = kind, [dark, light, seam, other = seam] = colors.map(color), small = Math.min(a, b), w = n(joint);
  const rad = (turn * Math.PI) / 180, turned = turn ? `p = mat2(${n(Math.cos(rad))}, ${n(Math.sin(rad))}, ${n(-Math.sin(rad))}, ${n(Math.cos(rad))}) * p;` : "";
  const rows = `stones(p, vec2(${n(a)}, ${n(b)}), ${n(shift)}, vec2(${n(vary[0])}, ${n(vary[1])}))`;
  const plain = (s: string, d = dark, l = light, size = small) => `stone(${d}, ${l}, ${seam}, ${s}, ${w}, ${n(size)})`;
  const body: Record<string, string> = {
    rows: `${turned} return ${plain(rows)};`,
    poured: `vec2 s = ${rows}; s.y = 0.5 + 0.35 * (s.y - 0.5); return ${plain("s")} * (1.0 + 0.05 * (soft(vec2(p.x * 4.0, p.y * 90.0)) - 0.5) * clear(0.02));`,
    asphalt: `return mix(${dark}, ${light}, 0.25 + 0.5 * soft(p * 0.45)) * (1.0 + 0.22 * (soft(p * 70.0) - 0.5) * clear(0.03));`,
    // Four squares in each step: two hold a brick across, and two hold one along.
    herringbone: `${turned}
      vec2 q = p / ${n(b)}, i = floor(q), f = q - i; float m = mod(i.x - i.y, 4.0);
      if (m < 1.5) { i.x -= m; f.x += m; } else { float up = m < 2.5 ? 1.0 : 0.0; i.y -= up; f.y += up; f = f.yx; }
      return ${plain(`vec2(min(min(f.x, 2.0 - f.x), min(f.y, 1.0 - f.y)) * ${n(b)}, hash(i))`)};`,
    zigzag: `vec2 q = p; p += 0.012 * (4.0 * abs(fract(q.yx / 0.1125) - 0.5) - 1.0);
      vec2 s = ${rows}; bool red = q.x < 0.45 || mod(q.x, 2.4) < 0.225;
      return red ? ${plain("s", `0.88 * ${other}`, other)} : ${plain("s")};`,
    arcs: `float x = (fract(p.x / 1.2) - 0.5) * 1.2; p = vec2(asin(x / 0.85) * 0.85 + 3.0 * floor(p.x / 1.2), p.y - sqrt(0.7225 - x * x)); return ${plain(rows)};`,
    waves: `float bend = p.x * 3.4907 + 1.9 * sin(p.y * 1.7453), side = sin(bend), soft_ = max(4.0 * pave, 0.02);
      float black = mix(0.5, smoothstep(-soft_, soft_, side), clear(0.9)); ${turned}
      vec2 s = ${rows}; return mix(${plain("s")}, ${plain("s", other, `1.25 * ${other}`)}, black);`,
    checks: `vec2 q = p / 0.36; float edge = min(abs(fract(q.x + 0.5) - 0.5), abs(fract(q.y + 0.5) - 0.5)) * 0.36, odd = mod(floor(q.x) + floor(q.y), 2.0);
      float black = p.x < 0.36 ? 1.0 : mix(0.5, mix(0.5, odd, smoothstep(0.0, max(0.5 * pave, 0.001), edge)), clear(0.36));
      vec2 s = ${rows}; return mix(${plain("s")}, ${plain("s", other, `1.2 * ${other}`)}, black);`,
    path: `float from = 1.2, broad = wide ? 3.0 : 1.0, x = p.x - from;
      if (x > 0.0 && x < broad) return ${plain(`stones(vec2(x, p.y), vec2(1.0, 0.8), 0.0, vec2(0.0, 0.5))`, dark, light, 0.8)};
      p = mat2(0.7071, 0.7071, -0.7071, 0.7071) * p;
      return ${plain("stones(p, vec2(0.06), 0.5, vec2(0.4, 0.2))", other, `1.25 * ${other}`, 0.06)};`,
    lanes: `float x = p.x - 0.2, lane = floor(x / 1.1); x -= 1.1 * lane;
      if (lane >= 0.0 && lane < (wide ? 5.0 : 2.0) && x < ${n(a)}) return ${plain(`stones(vec2(x, p.y), vec2(${n(a)}, ${n(b)}), 0.0, vec2(0.0))`)};
      return ${plain("stones(p, vec2(0.1), 0.5, vec2(0.3, 0.1))", other, `1.3 * ${other}`, 0.1)};`,
    // Four petals around a middle, inside a ring.
    flowers: `vec2 s = ${rows}, q = (fract(p / ${n(a)}) - 0.5) * ${n(a)}; vec3 c = ${plain("s")};
      vec2 r = abs(q); float petal = abs(length(vec2(max(r.x, r.y) - 0.036, min(r.x, r.y))) - 0.024), ring = abs(length(q) - 0.078), dot_ = abs(length(q) - 0.009);
      return mix(c, ${seam}, 0.8 * mix(0.12, cut(min(petal, min(ring, dot_)), 0.0035), clear(0.045)));`,
    grooves: `vec2 s = ${rows}; float q = abs(fract(p.x / 0.0333) - 0.5) * 0.0333; vec3 c = ${plain("s")};
      return mix(c, ${seam}, 0.75 * mix(0.25, cut(q, 0.0035), clear(0.033)));`,
    squares: `vec2 s = ${rows}, q = abs(fract(p / 0.1) - 0.5) * 0.1; vec3 c = ${plain("s")};
      return mix(c, ${seam}, 0.6 * mix(0.12, cut(0.05 - max(q.x, q.y), 0.003), clear(0.1)));`,
    hexagons: `vec2 r = vec2(1.0, 1.7320508), q = p / ${n(a)}, u = mod(q, r) - 0.5 * r, v = mod(q - 0.5 * r, r) - 0.5 * r, g = dot(u, u) < dot(v, v) ? u : v, i = q - g; g = abs(g);
      return ${plain(`vec2((0.5 - max(g.x, dot(g, vec2(0.5, 0.8660254)))) * ${n(a)}, hash(floor(i * 2.0 + 0.5)))`)};`,
  };
  return `vec3 ${name}(vec2 p, bool wide) { ${body[pattern]} }`;
}

/** The sidewalks of one place, for `streetFragment`. Only the kinds it needs are compiled. Empty where both are the plain slabs. */
export function sidewalkGlsl([main, side]: readonly [main: string, side: string]) {
  if (!KINDS[main] && !KINDS[side]) return "";
  const call = (name: string, id: string) => (KINDS[id] ? `c = ${name}(p, wide)` : "laid = false");
  return `${TOOLS}
  ${lay("mainWalk", main)}
  ${side === main ? "" : lay("sideWalk", side)}
  bool paving(vec2 p, bool wide, inout vec3 c) {
    bool laid = true;
    ${side === main ? call("mainWalk", main) : `if (wide) ${call("mainWalk", main)}; else ${call("sideWalk", side)}`};
    return laid;
  }`;
}
