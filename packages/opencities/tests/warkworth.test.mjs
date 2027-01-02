import assert from "node:assert/strict";
import { test } from "node:test";

test("only Warkworth uses the northern Auckland photos, and its surveys each have their own credit", async () => {
  const { photoKey, photosAt } = await import("../src/builder/ground.mjs");
  const { GROUND, SURFACE, WARKWORTH, WARKWORTH_PHOTO } = await import("../src/builder/warkworth.mjs");
  const { default: warkworth } = await import("../src/builder/cities/nz-warkworth.mjs");
  const { AUCKLAND } = await import("../src/builder/auckland.mjs");
  assert.equal(photoKey("nz", [-36.4, 174.667]), "warkworth");
  assert.match(photosAt("nz", [-36.4, 174.667]).source.url, /auckland_2024_0\.075m/);
  assert.equal(photoKey("nz", [-36.85, 174.76]), "auckland", "Auckland");
  assert.equal(photoKey("nz", [-37.807, 175.262]), "hamilton", "Hamilton");
  assert.ok(WARKWORTH[0] > AUCKLAND[2], "Warkworth's box stays north of Auckland's");
  assert.equal(new Set([GROUND, SURFACE, WARKWORTH_PHOTO.source].map((s) => s.url)).size, 3);
  assert.deepEqual(warkworth.source, warkworth.trees.source);
  assert.equal(warkworth.trees.positionsOnly, true, "species come from OpenStreetMap");
});

test("Warkworth names its mapped woods from the Rodney survey, and every plant is in the catalog", async () => {
  const { readFileSync } = await import("node:fs");
  const { checkWoods } = await import("../src/builder/woods.mjs");
  const { plantOf } = await import("../src/builder/plants.mjs");
  const place = JSON.parse(readFileSync(new URL("../../../places/nz/warkworth/place.json", import.meta.url), "utf8"));
  assert.ok(place.woods?.length, "woods");
  assert.deepEqual(checkWoods(place.woods), []);
  for (const wood of place.woods) {
    assert.ok(wood.area?.length > 2, "each mix stays inside a mapped wood");
    assert.match(wood.source, /pnap-rodney-1992\.pdf$/);
    for (const name of Object.keys(wood.mix)) assert.ok(plantOf(name), name);
  }
  assert.ok(place.sources.some((s) => s.name === "Department of Conservation" && s.license === "CC BY 4.0"));
});
