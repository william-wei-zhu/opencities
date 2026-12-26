// The cultural axis of Parque Ibirapuera. Use the map's ordinary building
// sections for these recent works. The building records list the sources.
const center = [-23.5874, -46.6557], angle = 38.6;

// OpenStreetMap r2738162 in local meters. Split across the opening so
// both the ceiling and the pavement keep the oval garden clear.
const perimeter = [[
    [-152.71, 320], [-155.29, 325.15], [-161.11, 334.2], [-188.91, 383.38], [-188.95, 391.63], [-144.39, 348.81],
    [-140.47, 346.63], [-136.24, 345.08], [-131.83, 344.17], [-127.34, 343.94], [-122.85, 344.39], [-118, 345.62],
    [-113.84, 347.37], [-109.95, 349.66], [-106.43, 352.49], [-101.55, 358.21], [-96.98, 366.88], [-93.76, 375.33],
    [-90.36, 388.15], [-78.84, 505.74], [-68.92, 505.85], [-67.58, 466.99], [-59.93, 385.84], [-60.19, 371.77],
    [-60.88, 365.03], [-62.1, 358.37], [-64.53, 349.67], [-67.84, 341.21], [-70.79, 335.1], [-76.58, 325.39],
    [-80.49, 320], [-104.51, 320], [-104.59, 320.34], [-107.61, 323.66], [-109.9, 325.59], [-113.68, 328.02],
    [-116.39, 329.28], [-122.16, 330.94], [-128.14, 331.35], [-134.32, 330.57], [-136.04, 329.87], [-137.73, 328.38],
    [-138.85, 326.43], [-139.33, 324.23], [-139.23, 322.73], [-138.52, 320.61], [-137.89, 320],
  ], [
    [-80.49, 320], [-92.61, 303.3], [-97.62, 295.76], [-104.23, 283.92], [-109.24, 272.69], [-112.31, 261.82],
    [-113.7, 250.63], [-113.79, 243.43], [-113.43, 238.93], [-111.4, 230.17], [-109.02, 224.05], [-106.96, 220.04],
    [-104.56, 216.24], [-100.84, 211.53], [-89.9, 201.3], [-77.06, 191.73], [-65.19, 184.42], [60.66, 116.28],
    [60.63, 109.35], [11.62, 115.61], [4.88, 116.14], [-8.35, 115.57], [-15.04, 114.58], [-21.63, 113.03],
    [-28.07, 110.95], [-32.71, 108.98], [-36.62, 106.73], [-41.37, 103.03], [-44.52, 99.79], [-48.08, 94.93],
    [-50.22, 90.74], [-51.78, 86.5], [-53.3, 79.14], [-53.44, 71.62], [-51.91, 62.92], [-49.15, 54.35],
    [-46.4, 48.18], [-43.11, 42.29], [-13.61, -2.21], [-11.59, -6.23], [-9.13, -12.52], [-7.89, -16.85],
    [-6.63, -23.5], [-6.21, -27.99], [-6.2, -34.75], [-19.59, -137.61], [-30.1, -137.47], [-42.28, -58.8],
    [-50.79, -13.01], [-57.72, 13.68], [-67.56, 45.23], [-73.54, 62.31], [-83.29, 86.71], [-122.07, 173],
    [-127.34, 187.06], [-131.87, 201.39], [-136.45, 219.59], [-139.26, 234.35], [-142.43, 259.52], [-145.56, 295.35],
    [-146.68, 302.02], [-149.01, 310.72], [-152.26, 319.11], [-152.71, 320], [-137.89, 320], [-133.68, 315.93],
    [-127.21, 312.16], [-120.02, 310.12], [-112.53, 309.93], [-109.68, 310.35], [-107.56, 311.11], [-105.79, 312.49],
    [-104.54, 314.36], [-103.9, 317.28], [-104.51, 320],
  ]];
// The fascia is thinner than the interior of the slab.
const soffit = [[
    [-186.12, 385.02], [-146.13, 346.59], [-140.11, 343.44], [-135.42, 341.98], [-130.55, 341.23], [-125.63, 341.22],
    [-120.26, 342.06], [-115.57, 343.52], [-111.14, 345.63], [-107.03, 348.33], [-103.35, 351.59], [-98.33, 358.05],
    [-94.42, 365.75], [-91.09, 374.48], [-87.89, 386.11], [-76.3, 502.97], [-71.62, 503.02], [-70.38, 466.81],
    [-62.72, 385.68], [-62.99, 371.94], [-63.99, 363.27], [-67.18, 350.57], [-73.27, 336.4], [-78.89, 326.97],
    [-83.84, 320], [-101.73, 320], [-102.15, 321.78], [-106.92, 326.8], [-113.83, 331.22], [-120.06, 333.37],
    [-128.24, 334.15], [-132.56, 333.84], [-136, 332.96], [-139.9, 330.16], [-141.47, 327.44], [-142.13, 324.36],
    [-141.77, 321.25], [-141.27, 320], [-149.61, 320], [-149.71, 320.26], [-152.84, 326.51], [-158.75, 335.7],
    [-186.11, 384.12],
  ], [
    [-83.84, 320], [-100, 297.24], [-106.74, 285.17], [-111.87, 273.65], [-115.06, 262.38], [-116.5, 250.76],
    [-116.21, 238.58], [-114.05, 229.27], [-109.4, 218.65], [-102.94, 209.67], [-91.7, 199.15], [-78.61, 189.41],
    [-66.55, 181.98], [57.85, 114.62], [57.84, 112.55], [4.97, 118.94], [-8.65, 118.36], [-20.13, 116.32],
    [-32.51, 112.18], [-36.8, 109.94], [-42.05, 106.16], [-46.64, 101.62], [-49.58, 97.76], [-52.12, 93.31],
    [-54.45, 87.32], [-56.08, 79.45], [-56.24, 71.42], [-54.62, 62.22], [-51.76, 53.33], [-45.49, 40.82],
    [-16.07, -3.55], [-11.79, -13.4], [-9.41, -23.86], [-8.99, -34.53], [-22.04, -134.78], [-27.7, -134.7],
    [-39.51, -58.33], [-48.05, -12.4], [-55.02, 14.43], [-62.1, 37.5], [-69.61, 59.75], [-80.71, 87.81],
    [-119.48, 174.05], [-125.89, 191.5], [-130.17, 205.73], [-133.71, 220.18], [-137.06, 238.47], [-139.64, 259.8],
    [-142.78, 295.7], [-143.94, 302.6], [-146.34, 311.59], [-149.61, 320], [-141.27, 320], [-140.91, 319.09],
    [-135.39, 313.71], [-128.31, 309.59], [-123.66, 308.01], [-118.81, 307.14], [-110.62, 307.34], [-108.15, 307.84],
    [-105.33, 309.19], [-101.98, 313.2], [-101.09, 317.27], [-101.73, 320],
  ]];

// Coordinates are estimates on a roughly 15 m module. Each row starts
// with the northing along the avenue, then the columns across it.
const rows = [
  [-100, -25], [-85, -32, -18], [-70, -33, -17],
  [-55, -34, -16], [-40, -38, -19], [-25, -42, -27, -12],
  [-10, -44, -31, -16], [5, -50, -37, -24], [20, -53, -38],
  [35, -58, -44], [50, -64, -51], [65, -70, -57],
  [80, -74, -59], [95, -81, -68, -55], [110, -87, -72, -56, -41],
  [125, -94, -79, -64, -49, -34, -19, -4, 11, 26], [140, -101, -86, -71, -56, -41, -26, -11, 4], [155, -108, -91, -74, -57, -40, -23],
  [170, -114, -98, -82, -66, -50], [185, -121, -106, -91, -76], [200, -126, -111, -96],
  [215, -128, -111], [230, -132, -117], [245, -134, -119],
  [260, -135, -120], [275, -136, -116], [290, -138, -123, -108],
  [305, -141, -125, -109, -96], [320, -145, -99, -85], [335, -154, -139, -117, -99, -81],
  [350, -158, -100, -85, -70], [365, -91, -68], [380, -87, -65],
  [395, -84, -66], [410, -83, -68], [425, -82, -69],
  [440, -75], [455, -75], [470, -75],
];

function slab(x, n, turn = angle) {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { roof: "slab", shift: [x * c - n * s, x * s + n * c].map((v) => Math.round(v * 100) / 100) };
}

function marquise(plan) {
  const k = plan(center, angle);
  // 500 fixtures in the city's electrical schedule. A square grid on
  // the park axis fits that many centers under the inset ceiling.
  const lit = { roof: "slab", lights: [6.66, 360 - angle] };
  const white = "#f1eee6", cement = "#c5bfb5", edge = "#eee9db";
  for (const patch of perimeter) {
    k.part(patch, 4.4, 4.65, edge, "none", "#e2ded4", { roof: "slab" });
    k.part(patch, 0, 0.15, "#aca79f", "none", cement, lit);
  }
  for (const patch of soffit) k.part(patch, 3.99, 5.09, white, "none", "#d8d6cf", lit);
  for (const [n, ...across] of rows) for (const x of across) k.round(x, n, 0.26, 8, 0, 4.03, white);

  // Four pairs of forked supports near the ends. Broader feet face
  // into the span, leaving the middle clear to walk through.
  for (const [x, n, turn, end] of [[-25, -122, 0, -1], [47.3, 117, 72, -1], [-74.3, 491, 0, 1], [-174, 369.3, 36, 1]]) {
    const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (const sign of [-1, 1]) {
      const arm = (u, width, depth, dx, dy, top) => {
        const corner = (i, j) => [x + sign * (u + i * width) * c - j * depth * s, n + sign * (u + i * width) * s + j * depth * c];
        const ring = [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)];
        k.part(ring, 0, top, white, "none", white, slab(sign * dx, end * dy, angle + turn));
      };
      arm(2.94, 0.53, 0.83, -0.74, -0.78, 4.03);
      arm(3.09, 0.61, 1.24, x === -25 ? 2.3 : 1.47, 3.55, 4.45);
    }
  }

  // MAM shares this roof. Its entrance turns toward the sculpture
  // garden. Keep a passage around the galleries to reach the Bienal.
  const rear = [[-30.3, -104.4], [-37.7, -59.5], [-42.62, -36.9], [-44.64, -24]];
  const front = [[-30.21, -21.5], [-23.14, -21.1], [-20.25, -21.61], [-17.11, -23.48],
    [-14.12, -26.4], [-12, -30.3], [-10.83, -35.92], [-10.76, -40.26], [-11.25, -49.7]];
  const hall = [...rear, front[0], [-29.48, -51.78], front.at(-1), [-18.71, -103.85]];
  const glass = [...front, [-29.5, -51.82]], frame = "#454541";
  k.part(hall, 0, 4.03, "#e0dcd1");
  k.part(glass, 0, 0.32, frame);
  k.part(glass, 0.32, 3.83, "#777671", "glass");
  k.part(glass, 3.83, 4.02, frame);
  // A dark doorway where the solid and the glazed walls meet.
  k.box(-30.27, -21.4, 4.56, 1.1, 2.39, 4.02, "#393b37", "none", frame, { roof: "slab" });
  k.box(-30.27, -21.26, 3.3, 0.49, 0.18, 2.39, "#21292a", "glass");
  for (const side of [-1, 1]) k.box(-30.27 + side * 1.88, -21.4, 0.57, 1.02, 0, 2.4, frame);
  k.box(-30.27, -21.13, 0.18, 0.54, 0, 2.44, frame);
  // The brick-colored strip in front of the curved glass.
  const path = [[-39, -17.55], [-25, -17.07], [-20, -17.47], [-15.36, -19.4], [-11.92, -22.48],
    [-9.37, -26.4], [-8.16, -30.3], [-7.78, -35.92], [-7.81, -40.26], [-9.18, -49.7], [-15.61, -104]];
  const right = path.map(([x, n], i) => {
    const [x0, n0] = path[Math.max(i - 1, 0)], [x1, n1] = path[Math.min(i + 1, path.length - 1)];
    const d = Math.hypot(x1 - x0, n1 - n0);
    return [x - (n1 - n0) * 0.65 / d, n + (x1 - x0) * 0.65 / d];
  });
  k.part([...path, ...right.reverse()], 0.14, 0.17, "#aa7864");
  return k.sections;
}

/** A single spherical cap with a clip where the glazed doorway
 * cuts into its base. The park plan gives the number of round lights. */
function oca(plan, height) {
  const k = plan(center, angle), concrete = "#dedbd2", base = "#d7d3ca", sill = "#545652";
  const radius = 38, rim = 4.3, sphere = (radius ** 2 + height ** 2) / (2 * height);
  const r = Math.sqrt(sphere ** 2 - (sphere - height + rim) ** 2);
  const radial = (turn, out, side = 0) => {
    const a = (turn + 3.6) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [58.06 + out * s + side * c, 27.46 + out * c - side * s];
  };
  const arc = (out, begin, count) => Array.from({ length: count }, (_, i) => radial(begin + i * 5, out));
  const rimLine = [...arc(radius, 12.5, 68), radial(-12, r), ...arc(r, -7.5, 4), radial(12, r)];
  k.part(rimLine, 0, height, concrete, "none", concrete, { roof: "cap", roofHeight: height });

  const slope = (turn, rise) => ({ roof: "slope", slopeToward: (turn + 325) % 360, roofHeight: Math.round(rise * 100) / 100 });
  // Align each window to the tangent of the lowest band on the shell.
  const a = 2 * Math.atan2(height, radius) * 6 / 7, outside = radius * Math.cos(Math.PI / 72);
  const grade = (height - sphere * (1 - Math.cos(a))) / (outside - sphere * Math.sin(a) * Math.cos(Math.PI / 72));
  for (let turn = 20; turn <= 340; turn += 10) {
    // Thirty-three round lights. Two small planes follow the slope,
    // the outer one standing for the reveal around the dark glass.
    const porthole = (width, count, y, lip, color, finish) => {
      const ring = Array.from({ length: count }, (_, i) => {
        const a = i * Math.PI * 2 / count;
        const out = outside - (y + width * Math.cos(a)) / grade;
        return radial(turn, out, width * Math.sin(a));
      });
      k.part(ring, 0.38, y + width + lip, color, finish, color, slope(turn, width * 2));
    };
    porthole(1.05, 18, 2.04, 0.047, "#a29c92", "none");
    porthole(0.87, 18, 2.12, 0.084, "#3a4442", "lit");
  }

  // Glazed entrance and four paired doors looking toward the auditorium.
  const bay = (x, n, w, d, ...rest) => k.part([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => radial(0, n + j * d / 2, x + i * w / 2)), ...rest);
  bay(0, 34.22, 14.9, 2.1, 0, rim, "#696c68", "glass");
  bay(0, 36.7, 15.22, 7.05, 0, 0.15, "#c5c1b7");
  bay(0, 34.64, 14.99, 2.38, 3.94, 4.32, concrete, "none", base, { roof: "slab" });
  for (let i = -2; i <= 2; i++) bay(i * 2.94, 35.43, 0.16, 0.66, 0, 2.19, sill);
  bay(0, 35.43, 11.92, 0.66, 2.15, 2.28, sill);
  return k.sections;
}

/** A white wedge with the external stage on its high side. The south
 * entrance is a notch between the two sloping sides of the roof. */
function auditorium(plan) {
  const k = plan(center, angle), x = 56.36;
  const white = "#e5e4e0", red = "#cf2528", dark = "#443a3c", base = "#c5bbb1";
  const shell = [[30.08, 249.51], [43.24, 165.18], [52.05, 165.18], [52.05, 183.6],
    [60.67, 183.6], [60.67, 165.13], [69.48, 165.13], [82.93, 250.43]];
  k.part(shell, 0, 26.25, white, "none", "#dfddd6", { roof: "slope", roofHeight: 25.91, slopeToward: 180 - angle });
  k.box(x, 183.4, 8.64, 0.85, 0, 6.0, "#4e4544", "glass");
  k.box(x, 167.55, 8.59, 31.42, 0, 0.14, base);
  k.box(x, 174.75, 4.1, 16, 0.13, 0.154, "#514d48");
  for (const q of [-1, 1]) {
    k.box(x + q * 4.31, 162.54, 0.22, 5.46, 0, 0.37, white);
    k.box(x + q * 4.26, 181.47, 0.21, 4.54, 0, 4.59, "#832c32");
    k.box(x + q * 8.88, 162.41, 8.2, 0.87, 0, 0.55, white, "none", white, slab(0, 0.38));
  }
  // A simple red canopy in two flat planes, with no emblem or artwork.
  k.box(x, 182.65, 8.76, 3.25, 5.31, 6.78, red, "none", red, slab(0, -15.9));
  k.box(x, 167.2, 8.76, 0.61, 6.63, 12.12, red, "none", red, slab(0, -8.54));

  // A 20 by 6 m sliding door opens onto a raised platform at the lawn.
  const back = (w, offset, depth, bottom, top, color, options) => {
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) =>
      [x + i * w / 2, 249.97 + i * w * 0.00869 + offset + j * depth / 2]);
    k.part(ring, bottom, top, color, "none", color, options);
  };
  back(56.7, -0.1, 4.65, 0, 1.63, white);
  back(42.5, 2.7, 6.4, 1.56, 1.88, "#d9d6cd", { roof: "slab" });
  back(20.48, 0.15, 0.48, 1.81, 8.11, dark);
  back(20, 0.37, 0.25, 1.88, 7.88, red);
  return k.sections;
}

export const ibirapuera = (plan) => ({
  w125450896: () => auditorium(plan),
  w27030322: (height) => oca(plan, height),
  r2738162: () => marquise(plan),
});
