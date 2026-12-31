import test from "node:test";
import assert from "node:assert/strict";
import { joinApproaches } from "../scripts/approaches.mjs";

test("tie only the intended deck, independently of order", () => {
  const source = [6, 40, 20, 10, 52, 20, 15], replacement = [6, 40, 20, 10, 46, 20, 11, 52, 20, 15];
  const decks = [[2, 0, 0, 0, 10, 5, 0], source.slice()];
  joinApproaches(decks, [{source, replacement}]);
  assert.deepEqual(decks[1], replacement);
  assert.throws(() => joinApproaches(decks, [{source, replacement}]));
  assert.throws(() => joinApproaches([source], [{source, replacement: replacement.slice(0,-3)}]));
});
