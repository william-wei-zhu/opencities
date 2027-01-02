import * as T from 'three';
import {cornersOf} from '../../src/engine/corners.ts';
import {groundOf} from '../../src/engine/hills.ts';
import {furnishRoofs} from '../../src/engine/rooftops.ts';
T.ColorManagement.enabled=false;
const ground=groundOf(undefined);
export function roof(group,timber,solar=false) {
  const m=cornersOf({position:3,normal:3,aWall:2,aBuild:4,aPaint:3});
  const b=[[group,'fixture',60,-17,-13,17,-13,17,13,-17,13]];
  for(const _ of furnishRoofs(m,[{b,p:[],t:[]}],ground,0,0,{},undefined,undefined,solar?new Set([group]):undefined,timber)){}
  const g=m.done().toNonIndexed(),a=g.attributes;
  const read=k=>Array.from({length:a.position.count},(_,i)=>[a[k].getX(i),a[k].getY(i),a[k].getZ(i)]).flat();
  const pos=read('position').map((x,i)=>i%3===1?x-29:x);
  return {pos,normal:read('normal'),color:read('aPaint').map(x=>x<0?.42:x)};
}
// Fixed seed: a roof that already has a tank and space for the wider support frame.
export const rooftop = { x: -3.49, z: 4, group: 26, shapes: [roof(26,false),roof(26,true)] };
