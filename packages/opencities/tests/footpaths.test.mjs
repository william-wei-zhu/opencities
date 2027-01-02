import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { addFootpaths, kindOf, pathsFrom, squaresFrom } from "../src/builder/footpaths.mjs";
import { project } from "../src/builder/geo.mjs";
import { checkFootpaths } from "../src/check.mjs";
import { buildFootpaths, cellsOf, layCell, walkingIn } from "../src/engine/footpaths.ts";
import { FROM } from "../src/engine/footpath-kinds.mjs";
import { pack, unpack } from "../src/engine/garden-kinds.mjs";

const place = { center: [37.87, -122.26], reach: 1000 }, { from, exact } = project(place.center);
const spot = ([x, y]) => { const p = from([x * 2, y * 2]); return [p.lon, p.lat]; };
const row = (id, points, more = {}) => ({ class: "footway", sources: [{ dataset: "OpenStreetMap", record_id: `${id}@3` }], geometry: { type: "LineString", coordinates: points.map(spot) }, ...more });
const meters = (steps) => unpack(steps).map(([lat, lon]) => exact({ lat, lon }).map((v) => Math.round(v / 2)));
const run = (steps) => { let r = steps.next(); while (!r.done) r = steps.next(); return r.value; };
const fileOf = (paths, squares = []) => ({ ...FROM, read: "2026-12-30", paths, squares });

test("a path is cut where it is a sidewalk, a tunnel or another floor, and nobody's private path is shown", () => {
  const line = [[0, 0], [100, 0]];
  const rows = [
    row("w5", line, { subclass: "sidewalk" }), row("w4", line, { access_restrictions: [{ access_type: "denied" }] }), row("w3", line, { road_flags: [{ values: ["is_tunnel"], between: [0.4, 0.6] }] }),
    row("w2", line, { level_rules: [{ value: 1 }] }), row("w1", line, { subclass_rules: [{ value: "sidewalk", between: [0, 0.5] }], width_rules: [{ value: 3.5 }] }), row("w6", line, { class: "service", subclass: "parking_aisle" }), row("w7", line, { class: "motorway" }),
  ];
  const paths = pathsFrom(rows, place);
  assert.deepEqual(paths.map((p) => p[0]), ["w1", "w3", "w3-2"]);
  assert.deepEqual([meters(paths[0][2]), paths[0][3]], [[[50, 0], [100, 0]], 3.5]);
  assert.deepEqual(pathsFrom([...rows].reverse(), place), paths, "the order of the rows doesn't matter");
});
test("a path stops at the curb, and one beside a street is its sidewalk", () => {
  const street = [[6, 0, -400, 0, 400]], across = pathsFrom([row("w1", [[-60, 0], [60, 0]])], place, street);
  assert.deepEqual(across.map((p) => meters(p[2])), [[[-60, 0], [-3, 0]], [[3, 0], [60, 0]]]);
  assert.equal(pathsFrom([row("w1", [[5, -60], [5, 60]])], place, street).length, 0);
  assert.equal(pathsFrom([row("w1", [[20, -60], [20, 60]])], place, street).length, 1);
});
test("a street for walking is a path itself, and is no street for cars", () => {
  const roads = [[8, 0, -200, 0, 200], [6, 200, -200, 200, 200]], paths = pathsFrom([row("w1", [[0, -100], [0, 100]], { class: "pedestrian", width_rules: [{ value: 8 }] })], place, roads);
  assert.deepEqual(paths.map((p) => p[3]), [8]);
  const walking = walkingIn(run(cellsOf(fileOf(paths), place.center)));
  assert.deepEqual(roads.map(walking), [true, false]);
});
test("a path is made of what the map says, or of what is usual", () => {
  assert.deepEqual([["footway"], ["path"], ["cycleway"], ["track"], ["steps", "paved"], ["footway", "gravel"], ["path", "paved"], ["pedestrian", "paving_stones"], ["footway", "unpaved"]].map((a) => kindOf(...a)), ["concrete", "dirt", "asphalt", "gravel", "steps", "gravel", "concrete", "stone", "dirt"]);
});
test("a line across a square is made of what the square is, and the rounded ends beside it stay out", () => {
  const ring = [[-20.5, -20.5], [20.5, -20.5], [20.5, 20.5], [-20.5, 20.5], [-20.5, -20.5]], squares = squaresFrom([{ class: "pedestrian", sources: [{ dataset: "OpenStreetMap", record_id: "w9@1" }], surface: "brick", geometry: { type: "Polygon", coordinates: [ring.map(spot)] } }], place);
  const cut = (rows) => pathsFrom(rows, place, [], new Set(), squares).map((p) => [p[0], p[1], ...meters(p[2])]);
  assert.deepEqual(cut([row("w1", [[-60, 0], [60, 0]])]), [["w1", "concrete", [-60, 0], [-22, 0]], ["w1-2", "stone", [-20, 0], [21, 0]], ["w1-3", "concrete", [22, 0], [60, 0]]]);
  assert.deepEqual(cut([row("w1", [[-60, 0], [60, 0]], { class: "steps" })]).map((p) => p[1]), ["steps"]);
});
test("a square whose paving the map doesn't say is stone when the paths across it are", () => {
  const ring = [[-20.5, -20.5], [20.5, -20.5], [20.5, 20.5], [-20.5, 20.5], [-20.5, -20.5]], area = (more) => [{ class: "pedestrian", sources: [{ dataset: "OpenStreetMap", record_id: "w9@1" }], geometry: { type: "Polygon", coordinates: [ring.map(spot)] }, ...more }];
  const brick = row("w1", [[-60, 0], [60, 0]], { road_surface: [{ value: "paving_stones" }] }), plain = row("w2", [[0, -60], [0, 60]]), kind = (more, lines) => squaresFrom(area(more), place, new Set(), lines)[0][1];
  assert.deepEqual([kind({}, [brick, plain]), kind({}, [plain]), kind({ surface: "asphalt" }, [brick]), kind({}, [row("w1", [[-60, 40], [60, 40]], { road_surface: [{ value: "paving_stones" }] })]), kind({}, [row("w1", [[-60, 0], [60, 0]], { road_surface: [{ value: "asphalt" }] })])], ["stone", "concrete", "asphalt", "concrete", "concrete"]);
});
test("a path lies on the ground with its full width, in every cell it crosses", () => {
  const ground = (x, z) => 0.1 * x + 0.02 * z, file = fileOf(pathsFrom([row("w1", [[-300, 20], [300, 20]], { width_rules: [{ value: 4 }] })], place));
  const cells = [...run(cellsOf(file, place.center)).values()];
  assert.ok(cells.length > 1);
  let area = 0;
  for (const c of cells) {
    const { position, index } = run(layCell(c, ground)), at = (i) => [position[i * 3] + c.x, position[i * 3 + 1], position[i * 3 + 2] + c.z];
    for (let i = 0; i * 3 < position.length; i++) { const [x, y, z] = at(i); assert.ok(Math.abs(y - ground(x, z)) < 0.01); assert.ok(Math.abs(z + 20) < 2.1); }
    for (let i = 0; i < index.length; i += 3) { const [a, b, d] = [0, 1, 2].map((k) => at(index[i + k])); area += Math.abs((b[0] - a[0]) * (d[2] - a[2]) - (d[0] - a[0]) * (b[2] - a[2])) / 2; }
  }
  assert.ok(Math.abs(area - 600 * 4 - Math.PI * 4) < 5, `${area}`);
});
test("a square keeps the lawn inside it free, and isn't laid over a pit", () => {
  const ring = (r) => [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]], squares = squaresFrom([{ class: "pedestrian", sources: [{ dataset: "OpenStreetMap", record_id: "r7@1" }], surface: "brick", geometry: { type: "Polygon", coordinates: [ring(30).map(spot), ring(10).map(spot)] } }], place);
  assert.deepEqual([squares.length, squares[0][0], squares[0][1], squares[0].length], [1, "r7", "stone", 4]);
  const [cell] = [...run(cellsOf(fileOf([], squares), place.center)).values()].filter((c) => c.squares.length);
  const areaOf = (open) => { const { position: p, index } = run(layCell(cell, () => 0, open)); let sum = 0; for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => index[i + k] * 3); sum += Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])) / 2; } return sum; };
  assert.ok(Math.abs(areaOf() - 3200) < 20, `${areaOf()}`);
  assert.ok(areaOf((x) => x > 15) < 2700);
});
test("only a file from the command passes the check", () => {
  const paths = pathsFrom([row("w1", [[-60, 0], [60, 0]])], place), good = fileOf(paths);
  assert.deepEqual(checkFootpaths(good, place), []);
  assert.equal(checkFootpaths({ ...good, note: "hello" }, place).length, 1);
  assert.equal(checkFootpaths(fileOf([...paths, ...paths]), place).length, 1);
  assert.equal(checkFootpaths(fileOf([["w2", "lava", paths[0][2], 2]]), place).length, 1);
  assert.equal(checkFootpaths(fileOf([["w2", "dirt", [1e6, 1e6, 5, 5], 2]]), place).length, 1);
});
test("a square whose outline is among the paths too is drawn once, and what a model draws isn't drawn", async () => {
  const folder = mkdtempSync(join(tmpdir(), "footpaths-")), ring = [[-30, -30], [30, -30], [30, 30], [-30, 30], [-30, -30]], square = (id, by) => ({ class: "pedestrian", sources: [{ dataset: "OpenStreetMap", record_id: `${id}@1` }], geometry: { type: "Polygon", coordinates: [ring.map(([x, y]) => spot([x + by, y]))] } });
  writeFileSync(join(folder, "place.json"), JSON.stringify({ ...place, name: "Here" }));
  writeFileSync(join(folder, "scene.json"), JSON.stringify({ roads: [], models: [{ id: "gate", building: "w9" }] }));
  await addFootpaths(folder, () => {}, { read: async (kind) => (kind === "base/land_use" ? [square("w7", 0), square("w9", 200)] : [row("w7", ring, { class: "pedestrian" }), row("w8", [[-90, 0], [-40, 0]])]) });
  const made = JSON.parse(readFileSync(join(folder, "footpaths.json"), "utf8"));
  assert.deepEqual([made.paths, made.squares].map((l) => l.map((p) => p[0])), [["w8"], ["w7"]]);
  assert.deepEqual(checkFootpaths(made, place), []);
});
test("a footbridge that the map lays on the ground as a street is a path as wide as that street", () => {
  const line = [[0, 0], [0, 100]], flags = { road_flags: [{ values: ["is_bridge"], between: [0.4, 0.7] }], level_rules: [{ value: 1, between: [0.4, 0.7] }] }, bridge = [5, 0, 80, 0, 140];
  const paths = pathsFrom([row("w1", line, flags)], place, [bridge]);
  assert.deepEqual(paths.map((p) => [p[0], p[3], meters(p[2])]), [["w1", 2.4, [[0, 0], [0, 40]]], ["w1-2", 5, [[0, 40], [0, 71]]], ["w1-3", 2.4, [[0, 71], [0, 100]]]]);
  assert.equal(walkingIn(run(cellsOf(fileOf(paths), place.center)))(bridge), true);
  const over = [6, -200, 110, 200, 110], crossed = pathsFrom([row("w1", line, flags)], place, [bridge, over]), is = walkingIn(run(cellsOf(fileOf(crossed), place.center)));
  assert.deepEqual([bridge, over].map(is), [true, false], "also when a street for cars runs under it");
  const gap = pathsFrom([row("w1", line, flags)], place);
  assert.deepEqual(gap.map((p) => p[3]), [2.4, 2.4], "one that the map doesn't have is left out");
});
test("the outline of a square is no street for cars, and a path that only people on foot may use is open", () => {
  const ring = [[-30, -30], [30, -30], [30, 30], [-30, 30], [-30, -30]], squares = squaresFrom([{ class: "pedestrian", sources: [{ dataset: "OpenStreetMap", record_id: "w7@1" }], geometry: { type: "Polygon", coordinates: [ring.map(spot)] } }], place);
  assert.equal(walkingIn(run(cellsOf(fileOf([], squares), place.center)))([5, -60, -60, 60, -60]), true);
  const closed = { access_type: "denied", when: null, between: null }, foot = (recognized) => ({ access_restrictions: [closed, { access_type: "allowed", when: { mode: ["foot"], recognized } }] });
  assert.deepEqual([foot(null), foot(["as_private"]), { access_restrictions: [closed] }].map((a) => pathsFrom([row("w1", [[0, 0], [50, 0]], a)], place).length), [1, 0, 0]);
});

test("the graphics chip gets ready with the paint of the paths before the first one is drawn", async () => {
  const file = { paths: [["w1", "stone", pack([[0, 0], [0, 0.001]]), 2]], squares: [] }, asked = [];
  const ready = async (what) => what.traverse((o) => { if (o.isMesh && o.geometry.getAttribute("position").count > 0) asked.push(o.material); });
  const made = await buildFootpaths(file, [0, 0], () => 0, { defines: {}, uniforms: {} }, false, [], async () => {}, ready);
  while (made.follow(0, 0, 100)) ;
  assert.ok(made.group.children.length > 0);
  for (const mesh of made.group.children) assert.ok(asked.includes(mesh.material));
  made.dispose();
});

const pathCell=(line=[0,0,8,0],from=0,to=line.length/2-1,x=0,z=0)=>({ x,z,squares:[],paths:[{line:Float32Array.from(line),from,to,along:0,half:2.2,kind:1}] });
function areaOfMesh(mesh) {
  let area=0;
  for(let i=0;i<mesh.index.length;i+=3) {
    const [a,b,c]=mesh.index.slice(i,i+3).map(n=>n*3),p=mesh.position;
    area+=Math.abs((p[b]-p[a])*(p[c+2]-p[a+2])-(p[c]-p[a])*(p[b+2]-p[a+2]))/2;
  }
  return area;
}
function maximumSag(mesh,ground,cell) {
  let highest=0;
  for(let i=0;i<mesh.index.length;i+=3) {
    const corners=mesh.index.slice(i,i+3).map(n=>mesh.position.slice(n*3,n*3+3));
    for(const sample of [corners,[corners[0],corners[1]],[corners[1],corners[2]],[corners[2],corners[0]]]) {
      const average=k=>sample.reduce((sum,v)=>sum+v[k],0)/sample.length;
      highest=Math.max(highest,ground(average(0)+cell.x,average(2)+cell.z)-average(1));
    }
  }
  return highest;
}
test("footpath triangles refine convex terrain ridges but preserve their exact footprint and material", () => {
  const cell=pathCell(),flat=run(layCell(cell,()=>0)),ground=x=>Math.max(0,.16-.08*Math.abs(x-2)),mesh=run(layCell(cell,ground));
  assert.ok(mesh.index.length>flat.index.length,"the convex ridge needs more triangles");
  assert.ok(mesh.index.length<flat.index.length*4,"local adaptive cost stays bounded");
  assert.ok(Math.abs(areaOfMesh(mesh)-areaOfMesh(flat))<1e-6,"no added or lost horizontal pavement");
  assert.ok(maximumSag(mesh,ground,cell)<.0151,"the ground cannot rise through the 2 cm pavement lift");
  assert.equal(mesh.about.length,mesh.position.length/3*4);
  for(let i=0;i<mesh.position.length;i+=3) {
    assert.equal(mesh.position[i+1],ground(mesh.position[i],mesh.position[i+2]));
    assert.ok(mesh.about.slice(i/3*4,i/3*4+4).every(Number.isFinite));
    assert.equal(mesh.about[i/3*4+2],2.2);
    assert.equal(mesh.about[i/3*4+3],1);
  }
});
test("flat or shallow terrain keeps its original triangle budget", () => {
  const cell=pathCell(),flat=run(layCell(cell,()=>0)),slight=run(layCell(cell,x=>.01*Math.sin(x*Math.PI/4)**2));
  assert.deepEqual(slight.index,flat.index);
  assert.deepEqual(slight.about,flat.about);
  assert.equal(slight.position.length,flat.position.length);
});
test("refined adjoining path cells share the same ridge edge heights and positions", () => {
  const line=[236,0,240,0,244,0],a=pathCell(line,0,1,120,120),b=pathCell(line,1,2,360,120),ground=(_,z)=>Math.max(0,.16-.20*Math.abs(z-.55));
  const left=run(layCell(a,ground)),right=run(layCell(b,ground));
  const boundary=(mesh,cell)=>[...new Set(mesh.index.filter(i=>Math.abs(mesh.position[i*3]+cell.x-240)<1e-7).map(i=>[mesh.position[i*3+2]+cell.z,mesh.position[i*3+1]].map(v=>v.toFixed(6)).join(",")))].sort();
  assert.ok(boundary(left,a).length>5,"shared edge is refined");
  assert.deepEqual(boundary(left,a),boundary(right,b));
  assert.ok(maximumSag(left,ground,a)<.0151);
  assert.ok(maximumSag(right,ground,b)<.0151);
});

test("a very sharp native terrain fold uses the existing exact drape fallback without widening pavement", () => {
  const cell=pathCell([120,120,128,120],0,1,120,120),flat=run(layCell(cell,()=>0)),
    fold=2.37*187-200, height=(x,z)=>10-50*Math.abs(x+z-fold);
  let sampledPlain=0;
  const ground=Object.assign((x,z)=>height(x,z),{ folds:{plain:(x,z)=>{sampledPlain++;return height(x,z);},half:100,cell:2.37,small:2.37} });
  const mesh=run(layCell(cell,ground));
  assert.ok(sampledPlain>0,"the rare steep cell invokes the trusted terrain fold cutter");
  assert.ok(Math.abs(areaOfMesh(mesh)-areaOfMesh(flat))<1e-5);
  assert.ok(maximumSag(mesh,ground,cell)<.0151);
  assert.equal(mesh.about.length,mesh.position.length/3*4);
  assert.ok(mesh.index.length<flat.index.length*6,"exact fold fallback avoids runaway tessellation");
});

test("a narrow ridge at one-quarter of a coarse edge is not missed by midpoint sampling", () => {
  const cell=pathCell(), ground=x=>Math.max(0,.12-.5*Math.abs(x-1)), mesh=run(layCell(cell,ground));
  const samples=[[.25,.75,0],[.75,.25,0],[0,.25,.75],[0,.75,.25],[.25,0,.75],[.75,0,.25],[.5,.25,.25],[.25,.5,.25],[.25,.25,.5]];
  assert.ok(mesh.index.length>run(layCell(cell,()=>0)).index.length);
  for(let i=0;i<mesh.index.length;i+=3) {
    const pts=mesh.index.slice(i,i+3).map(k=>mesh.position.slice(k*3,k*3+3));
    for(const weights of samples){const avg=k=>pts.reduce((sum,p,j)=>sum+p[k]*weights[j],0);assert.ok(ground(avg(0),avg(2))-avg(1)<.0151);}
  }
});

test("an adaptive and an exact-draped path cell keep a shared concave cross-section together", () => {
  const line=[236,0,240,0,244,0],a=pathCell(line,0,1,120,120),b=pathCell(line,1,2,360,120),cell=2.37,fold=cell*187-200,trough=cell*43-100;
  b.paths[0].along=4;
  const height=(x,z)=>10-50*Math.abs(x+z-fold)+.22*Math.abs(z-trough);
  let exact=0;const g=Object.assign(height,{folds:{plain:(x,z)=>{exact++;return height(x,z);},half:100,cell,small:cell}});
  const A=run(layCell(a,g));assert.equal(exact,0);
  const B=run(layCell(b,g));assert.ok(exact>0);
  const profile=(mesh,c)=>[...new Map(mesh.index.filter(i=>Math.abs(mesh.position[i*3]+c.x-240)<1e-6).map(i=>[+(mesh.position[i*3+2]+c.z).toFixed(8),mesh.position[i*3+1]])).entries()].sort((a,b)=>a[0]-b[0]);
  const p=profile(A,a),q=profile(B,b),at=(list,x)=>{for(let i=1;i<list.length;i++){const [a,y]=list[i-1],[b,Y]=list[i];if(x>=a-1e-7&&x<=b+1e-7)return y+(Y-y)*(x-a)/(b-a);}return NaN;};
  for(const [z] of [...p,...q])assert.ok(Math.abs(at(p,z)-at(q,z))<.02);
  assert.ok(Math.abs(areaOfMesh(A)+areaOfMesh(B)-areaOfMesh(run(layCell(pathCell(line),()=>0))))<1e-6);
});

test("a dense square in a sharp terrain cell falls back progressively without losing its paving footprint", () => {
  const cell=pathCell([120,120,128,120],0,1,120,120);
  cell.squares.push({rings:[Float32Array.from([110,110,150,110,150,150,110,150])],kind:2});
  const flat=run(layCell(cell,()=>0)),fold=2.37*187-200,height=(x,z)=>10-50*Math.abs(x+z-fold);
  let plain=0,yields=0,ground=Object.assign(height,{folds:{plain:(x,z)=>{plain++;return height(x,z);},half:100,cell:2.37,small:2.37}});
  const steps=layCell(cell,ground);let result=steps.next();while(!result.done){yields++;result=steps.next();}
  const mesh=result.value;
  assert.ok(plain>0 && yields>=8,"the dense fallback follows exact folds and distributes work over multiple slices");
  assert.ok(mesh.index.length<flat.index.length*20,"the 40 m square and path have bounded triangulation");
  assert.ok(Math.abs(areaOfMesh(mesh)-areaOfMesh(flat))<1e-5);
  assert.ok(maximumSag(mesh,ground,cell)<.0151);
  assert.equal(mesh.about.length,mesh.position.length/3*4);
});
