// Silhouettes along Avenida São João. Where the map uses several building ids
// for one tower a small mesh can replace all of them, with one shared footing.
import { rectangle, studio } from "./architecture.mjs";

const tile = "paint #ddcdae", rim = "paint #e7dcbc", granite = "stone #504744";
const shadow = "glass #484745", metal = "metal #655e53", roof = "concrete #9c9383";

/** A few upright strips across a single dark face. */
function bays(k, face, low, high, cols, rows, width, fin = 0.51) {
  const w = width / 2, side = width / cols, rise = (high - low) / rows;
  k.pane(shadow, face, -w, w, low, high, 0.055);
  for (let i = 1; i < rows; i++) {
    const y = low + i * rise;
    k.pane(tile, face, -w, w, y - rise * 0.18, y + rise * 0.18, 0.13);
  }
  for (let i = 0; i <= cols; i++) {
    const x = -w + side * i;
    if (fin) k.strip(rim, face, [[x, low], [x, high]], fin, 0.45, 0.43);
    else k.pane(tile, face, x - 0.26, x + 0.26, low, high, 0.22);
  }
}

/** Edifício São João, former Banco do Brasil headquarters. Black granite
 * on the street, two smaller end blocks and a stepped tower between them. */
export function saoJoao() {
  const k = studio(), at = [-23.545088, -46.63496];
  // The three exposed walls look across São João, São Bento and Líbero Badaró.
  const plan = [[-29, -11.1], [30.3, -11.8], [30.2, -9.3], [33.4, -9.4],
    [31.7, 13.8], [20.7, 13], [-19.3, 10.3], [-28.8, 9.6], [-31, -7.6], [-28.9, -7.9]];
  const base = k.mass(granite, plan, -5.1, 8.3);
  for (const i of [0, 3, 7]) {
    for (const x of [-3.3, 0, 3.3]) k.pane(metal, base[i], x - 1.28, x + 1.28, -1.5, 6.85, 0.13);
  }
  const foot = k.mass(tile, plan, 8.3, 63.03, roof);
  bays(k, foot[3], 8.45, 61.96, 5, 11, 16.9, 0.86);
  bays(k, foot[7], 8.45, 61.96, 5, 11, 13.45, 0.82);
  bays(k, foot[5], 9, 61.12, 14, 11, 35.8, 0);
  const front = [[-17.5, -10.6], [18.4, -11.1], [18.4, 7.9], [-17.2, 8]];
  const trunk = k.mass(tile, front, 62.91, 122.55, roof);
  bays(k, foot[0], 8.46, 63.01, 13, 11, 34.87);
  bays(k, trunk[0], 63.04, 121.6, 13, 12, 34.87);
  for (const [x, n, w, d, high, side] of [[-13.61, -0.09, 17.68, 19.08, 115.09, 3], [14.9, 0.93, 16.87, 22.2, 109.56, 1]]) {
    const wing = k.mass(tile, rectangle(x, n, w, d), 62.88, high, roof);
    bays(k, wing[side], 63.32, high - 1, 8, 11, 15.85);
    bays(k, wing[2], 63.32, high - 1, 6, 11, 14.71, 0);
    bays(k, trunk[side], high + 0.47, 121.62, 6, side === 1 ? 3 : 2, 13.91, 0);
  }
  const crown = k.mass(tile, rectangle(0.5, 2.45, 30.05, 11.25), 122.46, 135.5, roof);
  bays(k, crown[0], 123, 134.58, 12, 3, 28.3, 0);
  for (const i of [1, 3]) bays(k, crown[i], 123, 134.58, 6, 3, 9.97, 0);
  const core = k.mass(tile, rectangle(0.53, 7.83, 11, 7.45), 62.73, 143, roof);
  bays(k, core[2], 63.55, 134.76, 4, 14, 8.68, 0);
  for (const i of [1, 3]) bays(k, core[i], 135.66, 138.94, 3, 1, 5.29, 0);
  k.turn(-31);
  return { k, at, replaces: ["w425691464", "w425691468", "w425691888", "w425691891"] };
}
