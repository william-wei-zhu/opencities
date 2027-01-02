import { facadeSeed, verandas } from "../src/engine/verandas.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Vector3 } from "three";
import { porchTiles, touches } from "../src/builder/porches.mjs";
import { residential } from "../src/engine/explore/porches.ts";
import { porchUniforms } from "../src/engine/porch-shadows.ts";
import { thingsOf } from "../src/engine/explore/things.ts";

const house = [0,14, -12,0, 12,0, 12,24, -12,24];
const land = { buildings:[house], roads:[[6,-100,-26,100,-26]] };
const ground = () => 0;
const at = (map,options) => [...porchTiles(map,ground,options).values()].flatMap(t => t.fronts);
const wait = () => new Promise(resolve => setImmediate(resolve));

test("fronts fit the street-facing edge regardless of winding and preserve the input footprint", () => {
  const before = structuredClone(land);
  const [row] = at(land);
  assert.equal(row[0],0);
  assert.equal(row[1],0);
  assert.equal(Math.abs(row[2]),0);
  assert.equal(row[3],-1);
  assert.equal(row[6],5.9);
  assert.deepEqual(land,before);
  const reversed = [0,14,-12,24,12,24,12,0,-12,0];
  assert.equal(at({...land,buildings:[reversed]})[0][3],-1);
  assert.equal(at({...land,buildings:[["w1",...house.slice(1)]]}).length,0);
  assert.equal(at({...land,roads:[]}).length,0);
});

test("no steps in a path or water, on a tree, over a neighbor or under a bridge", () => {
  const path=[2,-40,-1,40,-1];
  assert.deepEqual(at(land,{paths:{walk:[path]}}),[]);
  assert.deepEqual(at(land,{trees:new Int16Array([0,-1,45])}),[]);
  assert.deepEqual(at({...land, water:[[-60,40,60,40,60,-60,-60,-60]]}),[]);
  assert.deepEqual(at({...land, decks:[[4, -40,-1,4,40,-1,4]]}),[]);
  assert.deepEqual(at({...land, buildings:[house,[0,3,-4,-1,4,-1,4,-6,-4,-6]]}),[]);
  assert.deepEqual(at({...land, roads:[[6,-60,-9,60,-9]]}),[]);
  assert.ok(at({...land, roads:[[6,-60,-14,60,-14]]})[0][6]<4);
  assert.equal(porchTiles(land,(_,z)=>z*2).size,0);
  assert.ok(touches([-3,-2,3,2],0,0,.6,.8,.1,.1));
  assert.ok(!touches([.5,3,3,.5],0,0,0,1,1,1));
});

test("late tiles cannot repopulate a previous street, and disposal resets geometry, collision and lights", async () => {
  const row=at(land)[0];
  const scene=new Scene(), u=porchUniforms(), loads=[];
  const source={tiles:["0_0","-1_0","1_0"],load:key=>new Promise(resolve=>loads.push({key,resolve}))};
  let posts=[];
  const layer=residential(source,scene,ground,u,{floor:(x,y,z)=>y+.12},false,list=>{posts=list;});
  layer.follow(0,0,true);
  assert.equal(loads.length,2);
  layer.follow(1500,0,true);
  loads[0].resolve({fronts:[row],verge:[]});
  loads[1].resolve({fronts:[row],verge:[]});
  await wait();
  layer.follow(1500,0,true);
  assert.ok(scene.children.every(mesh=>mesh.count===0));
  loads[2].resolve({fronts:[[1500,...row.slice(1)]],verge:[[1506,0,0,1,1]]});
  await wait();
  layer.follow(1500,0,true);
  assert.ok(posts.length>2);
  assert.equal(u.uStreetCount.value,1);
  assert.ok(Math.abs(u.uStreetLamps.value[0].y-6.03)<.001);
  for(const mesh of scene.children) {
    assert.ok(mesh.count<=mesh.instanceMatrix.count);
    assert.ok(mesh.instanceMatrix.array.slice(0,16*mesh.count).every(Number.isFinite));
  }
  layer.follow(1500,0,false);
  assert.equal(posts.length,0);
  assert.equal(u.uStreetCount.value,0);
  layer.follow(1500,0,true);
  assert.equal(u.uStreetCount.value,1);
  layer.dispose();
  assert.equal(posts.length,0);
  assert.equal(scene.children.length,0);
  assert.equal(u.uStreetCount.value,0);
});

test("approach walls block a step across a collision grid seam, and disappear on leaving", () => {
  const things=thingsOf(ground,{});
  things.porches([{x:14,z:0,r:.1,tall:2,to:{x:17,z:0}}]);
  for(const x of [14.2,16.8])assert.ok(things.push(new Vector3(x,0,.1),.3,1.6));
  things.porches([]);
  assert.ok(!things.push(new Vector3(16.8,0,.1),.3,1.6));
});

test("native flat roofs seat tanks on the slab below the parapet only above seven metres", () => {
  for (const [height,deck] of [[7,7],[7.5,6.5],[8,7]]) {
    const scene=new Scene();
    const homes=verandas(scene,ground,porchUniforms(),{floor:(x,y,z)=>y},false);
    const [row]=at(land);
    row[5]=height;
    homes.follow([row],[]);
    const tank=scene.children[1].instanceMatrix.array;
    assert.ok(Math.abs(tank[2*16+13]-.73-deck)<1e-5);
    homes.dispose();
  }
});

test("a building directly outside the gate forces a smaller forecourt", () => {
  const obstruction=["w2",12,-20,-14,20,-14,20,-20,-20,-20];
  const rows=at({...land,buildings:[house,obstruction]});
  assert.ok(rows.every(row=>row[6]<5.9));
});

test("a rolled-back gate has an open approach on the mirrored side", () => {
  const homes=verandas(new Scene(),ground,porchUniforms(),{floor:(x,y,z)=>y},false);
  const [row]=at(land);
  const seen=new Set();
  for(let x=1;x<100;x++){
    const seed=facadeSeed(x,0), side=(seed>>>22)%2?1:-1, open=(seed>>>11)%4===2;
    row[0]=x;
    const posts=[];
    homes.follow([row],posts);
    const driver=new Vector3(x+(2.12-row[4])*side,0,5.38);
    const things=thingsOf(ground,{});
    things.porches(posts);
    assert.equal(things.push(driver,.25,1.65),!open);
    seen.add([side,open].join());
  }
  assert.equal(seen.size,4);
  homes.dispose();
});
