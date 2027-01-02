import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {powerOf} from '../../src/engine/explore/power.ts';
import {roadsOf} from '../../src/engine/explore/roads.ts';
import {serviceLoop} from './local-parts.ts';
import {roof,rooftop} from './roof-fixture.mjs';

test('only a tagged, unobstructed, unoccupied pole adds slack; no change to perches',()=>{
  function sample(id,flags=0,obstructed=false){
    const scene=new THREE.Scene();
    const file={poles:[['n1',0,0,'telecom',8,'concrete',flags],['n2',20,0,'telecom',8,'concrete',0]],spans:[['w1',0,1,'telecom',3]]};
    const power=powerOf(scene,roadsOf([]),{ground:()=>0,bridge:()=>0,fits:(_x,_y,_z,r)=>!obstructed||r<.5},{},file,p=>p,()=>{},undefined,undefined,{nodes:new Set([id]),make:serviceLoop});
    for(let i=0;i<32;i++)power.follow(0,0);
    const list=power.wires(0,0,30);
    assert.equal(list.length,1);
    const mid=list[0].at(10);
    const count=scene.children.filter(m=>m.visible&&m.isInstancedMesh).reduce((n,m)=>n+m.count,0);
    power.dispose();
    assert.equal(scene.children.length,0);
    return {count,mid};
  }
  const off=sample('other'),on=sample('n1');
  assert.equal(on.count,off.count+1);
  assert.deepEqual(on.mid,off.mid);
  assert.deepEqual(sample('n1',0,true),off);
  assert.deepEqual(sample('n1',1),sample('other',1));
});
test('timber stays inside the same roof and yields to solar panels',()=>{
  const a=roof(rooftop.group,true);
  assert.ok(Math.max(...a.pos.filter((_,i)=>i%3===1))>6);
  for(let i=0;i<a.pos.length;i+=3)if(a.pos[i+1]>1.1){
    assert.ok(Math.abs(a.pos[i])<=8.5&&Math.abs(a.pos[i+2])<=6.5);
  }
  assert.deepEqual(roof(rooftop.group,true,true),roof(rooftop.group,false,true));
});
