import assert from "node:assert/strict";
import { test } from "node:test";
import { quarterOf, roughness, unpack } from "../src/builder/scotland.mjs";

test("each quarter of a 10 km square has its own file", () => {
  assert.equal(quarterOf(325100, 673500), "NT27SE");
  assert.equal(quarterOf(324900, 673500), "NT27SW");
  assert.equal(quarterOf(326700, 676900), "NT27NE");
  assert.equal(quarterOf(259000, 665000), "NS56NE");
  assert.equal(quarterOf(264900, 664900), "NS66SW");
});

/** Packs bytes the way the survey's files are, with a table that is cleared when it is full. */
function pack(bytes) {
  const out = [];
  let held = 0, bits = 0, width = 9, next = 258, table = new Map(), before = "";
  const put = (code) => { held = (held << width) | code; bits += width; while (bits >= 8) { out.push((held >> (bits - 8)) & 255); bits -= 8; } held &= (1 << bits) - 1; }, codeOf = (s) => (s.length === 1 ? s.charCodeAt(0) : table.get(s));
  put(256);
  for (const b of bytes) {
    const c = String.fromCharCode(b), both = before + c;
    if (!before || table.has(both)) { before = both; continue; }
    put(codeOf(before));
    table.set(both, next++);
    if (next === 4095) { put(256); table = new Map(); next = 258; width = 9; } else if (next > (1 << width) - 1) width++;
    before = c;
  }
  put(codeOf(before)); put(257);
  if (bits) out.push((held << (8 - bits)) & 255);
  return Uint8Array.from(out);
}

test("a packed piece of the scan comes back as it was, through every width of code", () => {
  const plain = Uint8Array.from({ length: 40_000 }, (_, i) => (i < 9000 ? 7 : Math.floor(Math.abs(Math.sin(i * 12.9898) * 43758.5453)) % 61)), out = new Uint8Array(plain.length);
  assert.equal(unpack(pack(plain), out), plain.length);
  assert.deepEqual(out, plain);
});

test("a crown of leaves is rough, and a steep roof is not", () => {
  const n = 20, grid = (up) => Int16Array.from({ length: n * n }, (_, k) => up(k % n, Math.floor(k / n))), middle = 10 * n + 10;
  assert.equal(roughness(grid((c) => 60 + 12 * c), n, middle), 0);
  assert.ok(roughness(grid((c) => 100 - 10 * Math.abs(c - 10)), n, middle) < 3.5);
  assert.ok(roughness(grid((c, r) => 120 + ((c * 7 + r * 13) % 11) * 3), n, middle) > 3.5);
});
