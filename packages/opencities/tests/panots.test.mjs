import assert from "node:assert/strict";
import test from "node:test";
import { KINDS, PAVED, kindOf } from "../src/engine/panot-kinds.mjs";

test("documented Barcelona stretches get their tile, everything else stays generic", () => {
  // The Diagonal leaf only on the reformed stretch, not the whole avenue.
  assert.equal(kindOf("es/barcelona", "Avinguda Diagonal", [41.3946, 2.1517]), "diagonal");
  assert.equal(kindOf("es/barcelona", "Avinguda Diagonal (lateral mar)", [41.3946, 2.1517]), "diagonal");
  assert.equal(kindOf("es/barcelona", "Avinguda Diagonal", [41.4050, 2.1930]), "generic");
  assert.equal(kindOf("es/barcelona", "Avinguda Diagonal", undefined), "generic");
  // Flor where the city records it.
  assert.equal(kindOf("es/barcelona", "Carrer de Fernando Poo", [41.3985, 2.2055]), "flor");
  assert.equal(kindOf("es/barcelona", "Carrer de Judea", [41.4247305, 2.1403927]), "flor");
  assert.equal(kindOf("es/barcelona", "Passeig de la Mare de Déu del Coll", [41.4214908, 2.1501889]), "flor");
  assert.equal(kindOf("es/barcelona", "Passeig de la Mare de Déu del Coll", [41.4154632, 2.1463511]), "generic");
  // Quatre pastilles on the documented part of Béjar.
  assert.equal(kindOf("es/barcelona", "Carrer de Béjar", [41.3763, 2.1458]), "quatre-pastilles");
  // No invented citywide pattern, and no other place.
  assert.equal(kindOf("es/barcelona", "Carrer de Girona", [41.3946, 2.1517]), "generic");
  assert.equal(kindOf("es/granada", "Carrer de Fernando Poo", [41.3985, 2.2055]), "generic");
  assert.equal(kindOf("es/barcelona", undefined, [41.3946, 2.1517]), "generic");
});

test("every registry entry names a known kind and a source", () => {
  for (const entries of Object.values(PAVED)) for (const entry of entries) {
    assert.ok(KINDS.includes(entry.kind), entry.kind);
    assert.match(entry.source, /^https:\/\//);
  }
});
