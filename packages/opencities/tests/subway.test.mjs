import assert from "node:assert/strict";
import test from "node:test";
import { Raycaster, Vector3 } from "three";
import { worldOf } from "../src/engine/explore/collide.ts";
import { buildRails } from "../src/engine/rails.ts";
import { followTrain } from "../src/engine/train-follow.ts";

// One side platform above another. Each tunnel is split where the map
// changes ways, well away from the platform and the mouths.
// The lower platform extends beyond the 12 m track lookup on its far side.
const flat = () => 0, levels = [["Muni", 8, -8, 5.7], ["BART", 9, -15, 13.7]];
const data = {
  period: 120, cars: { car: { long: 18, paint: ["#aaa", "#bbb", "#ccc", "#ddd"] } }, trains: { train: { cars: ["car"], speed: 10 } },
  tracks: levels.flatMap(([, kind, y]) => [[kind, 0, 0, y * 10, 700, 0, 0], [kind, 700, 0, y * 10, 2300, 0, 0]]),
  platforms: levels.map(([, , y, w]) => [1000, 17, y * 10 + 8, 1000, 0, 0, 0, w * 10 - 17, 0, -1000, 0, 0]),
  routes: levels.map(([name, , y]) => ({ name, line: [0, 0, y * 10, 3000, 0, 0], long: 300, stops: [[150, 10]], hidden: [] })),
  trips: [[0, "train", 0], [1, "train", 0]],
};
const build = (input, id = "us/san-francisco") => buildRails(input, flat, { defines: {}, uniforms: {} }, async () => {}, "us", { color: "#aaa", flat: true }, { id, center: [0, 0], roads: [] });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} isn't ${b}`);

test("stacked packed stations keep the street intact and leave each platform clear to its own wall", async () => {
  for (const tracks of [data.tracks, data.tracks.slice().reverse()]) {
    const rails = await build({ ...data, tracks });
    try {
      const world = worldOf([], flat, [], undefined, [], [], undefined, () => rails.footing);
      const fixed = rails.group.children.filter((m) => m.geometry?.hasAttribute("aAbout") && m.material.depthWrite);
      assert.equal(rails.pickTrain(new Raycaster().ray), null);
      rails.clock(26);
      for (const [i, [, , y]] of levels.entries()) {
        const p = new Vector3(150 + 18 * 0.26, y + 0.8, -2.5);
        assert.equal(rails.boarding.near(p, 300, () => true)?.car, rails.movers[i]);
      }
      assert.ok(!rails.group.children.some((m) => m.material?.stencilWrite), "no openings in the street");
      for (const mesh of fixed) {
        mesh.geometry.computeBoundingBox();
        assert.ok(mesh.geometry.boundingBox.max.y < 0, "nothing reaches the surface");
      }
      for (const [, , y, wide] of levels) {
        for (const z of [-2, -4, -wide + 0.6]) {
          near(world.floor(150, 0, z), 0);
          near(world.floor(150, y + 0.8, z), y + 0.8);
          near(world.ceiling(150, y + 0.8, z), y + 4.8);
          const p = { x: 150, y: y + 0.8, z };
          world.push(p, 0.35, 1.8);
          near(p.z, z);
        }
        const along = new Raycaster(new Vector3(60, y + 2, 0), new Vector3(1, 0, 0), 0, 20);
        assert.equal(along.intersectObjects(fixed).length, 0, "no end wall where the ways meet");
        for (const x of [100.1, 150, 199.9]) {
          const across = new Raycaster(new Vector3(x, y + 2, 0), new Vector3(0, 0, -1));
          const [wall] = across.intersectObjects(fixed);
          assert.ok(wall.distance > wide && wall.distance < wide + 1);
        }
      }
    } finally { rails.dispose(); }
  }
});

test("the follow camera sees the selected car on its own level through the tunnel and station wait", async () => {
  const rails = await build(data, "us/chicago");
  try {
    rails.clock(6);
    const follow = rails.movers.map((m) => followTrain(m, 0, rails.footing));
    const above = { ...rails.movers[0], y: 0.12 };
    assert.equal(followTrain(above, 0, rails.footing)().frame, undefined, "a streetcar over a tunnel stays outside");
    for (let t = 6; t < 45; t++) {
      rails.clock(t);
      for (const [i, next] of follow.entries()) {
        const { frame, y } = next(), [name, , level] = levels[i];
        near(y, level + 0.12);
        const eye = new Vector3(...frame.eye), toward = new Vector3(...frame.look).sub(eye).normalize();
        assert.ok(eye.y < level + 4.8 && eye.y > level + 0.8);
        const hit = rails.pickTrain(new Raycaster(eye, toward).ray);
        assert.equal(hit?.mover, rails.movers[i], name);
        if (t === 26) near(rails.movers[i].x, 150);
      }
    }
  } finally { rails.dispose(); }
});

test("one mover goes from daylight through a modeled station and back, but not through a gap between portal stubs", async () => {
  const route = {
    name: "Muni", long: 820, stops: [[240, 10]], hidden: [[560, 820]],
    line: [0, 0, 2, 600, 0, 0, 800, 0, -82, 2000, 0, 0, 800, 0, 82, 600, 0, 0, 800, 0, -82, 2600, 0, 0],
  };
  const rails = await build({
    ...data, routes: [route], trips: [[0, "train", 0]],
    tracks: [
      [0, 0, 0, 2, 600, 0, 0, 800, 0, -82], [8, 1400, 0, -80, 2000, 0, 0],
      [0, 3400, 0, -80, 800, 0, 82, 600, 0, 0, 800, 0, -82],
      [8, 5600, 0, -80, 500, 0, 0], [8, 8200, 0, -80, -500, 0, 0],
    ],
    platforms: [[1900, 17, -72, 1000, 0, 0, 0, 40, 0, -1000, 0, 0]],
  });
  try {
    rails.clock(4);
    const [car] = rails.movers, follow = followTrain(car, 0, rails.footing);
    for (let t = 4; t <= 70; t++) {
      rails.clock(t);
      const step = follow();
      assert.ok(step && Math.abs(step.dx) <= 10.01, `lost the train at ${t}s`);
      if (t === 4 || t === 70) { near(step.y, 0.32); assert.equal(step.frame, undefined); }
      if (t === 35) { near(step.x, 240); near(step.y, -7.88); assert.ok(step.frame); }
    }
    rails.clock(94);
    assert.equal(car.y, -1e4);
    assert.equal(follow(), null);
  } finally { rails.dispose(); }
});
