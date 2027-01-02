// Burnside Bridge to Vera Katz Eastbank Esplanade, Portland. modeselektr.
// Coordinates in Portland metres [east, north, NAVD88]. See SOURCES.md.
// Shared rail, surface and mesh tools for these Portland paths.
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {shape, glb, along, mix, round} from "./tools.mjs";
import {groundFrom} from "../../../packages/opencities/src/builder/bridges.mjs";
import {addToScene, saveModel} from "../../../packages/opencities/src/builder/landmark.mjs";
import {readGlb} from "../../../packages/opencities/src/builder/glb.mjs";
import {lightShape, packNear} from "../../../packages/opencities/src/builder/detail.mjs";

const {hypot,cos,PI,abs,ceil,max,min}=Math, sides=[-1,1];
const ground=h=>{const fn=groundFrom(h);return (x,n)=>fn([x*2,n*2])};
const plus=([x,n,h],z)=>[x,n,h+z], lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const site=(x,n)=>[+(45.52+n/111320).toFixed(6),+(-122.678+x/(111320*cos(45.52*PI/180))).toFixed(6)];
const steel="metal #97a4a8", ink="metal #415259", pale="paint #d2dbd8", rust="metal #7a4030",
 concrete="concrete #aaa69b", panel="concrete #bdb8ac", seam="concrete #696762", lamp="lamp #ffda9f";

export function waterfront(dir,scene){
const read=f=>readFileSync(join(dir,f+".json"),"utf8"),facts=JSON.parse(read("facts"));
let info=read("place");
const terrain=ground(scene.hills);
const routes=[];
function walk(width,points){
 const line=[width,...points.flatMap(p=>p.map(v=>+(v*2).toFixed(3)))];
 routes.push(line);
}
function drawing(center,g,detail,phone){
 const [X,N,Z]=center, xyz=([x,n,h])=>[x-X,h-Z,N-n];
 const bar=(c,p,q,w,h=w)=>g.bar(c,xyz(p),xyz(q),w,h);
 const pole=(c,[x,n,z],lo,hi,width)=>bar(c,[x,n,z+lo],[x,n,z+hi],width);
 const tube=(c,p,sections,k=detail?10:6)=>{
  const [x,y,z]=xyz(p);
  g.skin(c,sections.map(([h,r])=>round(r,y+h,k,x,z)),{base:false});
 };
 const quad=(c,...a)=>g.quad(c,...a.map(xyz));
 // Track frame, with true mitres at corners. Positive offsets face right.
 function path(points){
  const knots=[0],normal=[];
  for(let i=1;i<points.length;i++){
   const [x,n]=points[i],dx=x-points[i-1][0],dn=n-points[i-1][1],l=hypot(dx,dn);
   normal.push([dn/l,-dx/l]);knots.push(knots[i-1]+l);
  }
  const normals=points.map((_,j)=>{
   const [x,y]=normal[max(0,j-1)],[u,v]=normal[min(j,normal.length-1)],k=1+x*u+y*v;
   return [(x+u)/k,(y+v)/k];
  });
  const length=knots.at(-1);
  function at(s,d=0,h=0){
   const j=max(1,knots.findIndex(t=>t>=min(length,s))), t=(min(length,max(0,s))-knots[j-1])/(knots[j]-knots[j-1]);
   const [x,y,z]=lerp(points[j-1],points[j],t),[a,b]=lerp(normals[j-1],normals[j],t);
   return [x+d*a,y+d*b,z+h];
  }
  function each(a,b,fn){
   let u=a;
   for(const v of [...knots.filter(v=>v>a+.001&&v<b-.001),b]){if(v>u+.001)fn(u,v);u=v}
  }
  function rail(c,d,z,w,h=w,a=0,b=length){
    each(a,b,(u,v)=>bar(c,at(u,d,z),at(v,d,z),w,h));
  }
  function band(c,l,r,z,a=0,b=length){
   each(a,b,(u,v)=>quad(c,at(u,l,z),at(u,r,z),at(v,r,z),at(v,l,z)));
  }
  function slab(width,depth,c=concrete){
   const d=width/2;
   band(c,-d,d,0);
   band(ink,d,-d,-depth);
   for(const k of sides)each(0,length,(a,b)=>{
    const side=[at(a,d*k,0),at(a,d*k,-depth),at(b,d*k,-depth),at(b,d*k,0)];
    quad(seam,...(k<0?side.reverse():side));
   });
   for(const t of [0,length])bar(c,at(t,-d,-depth/2),at(t,d,-depth/2),.07,depth);
  }
  return {knots,length,at,rail,band,slab,each};
 }
 return {bar,pole,quad,tri:(c,...a)=>g.tri(c,...a.map(xyz)),tube,path,detail,phone,terrain,plus,lerp};
}

async function install(id,name,way,x,n,draw,notes){
 const at=site(x,n),building="w"+way,source="https://www.openstreetmap.org/way/"+way;
 const east=Math.round((at[1]+122.678)*111320*cos(45.52*PI/180)*10)/10;
 const north=Math.round((at[0]-45.52)*111320*10)/10;
 const foot=Math.round(terrain(east,north)*10)/10;
 function make(detail,phone=false){
   const g=shape();
   draw(drawing([east,north,foot],g,detail,phone));
   return readGlb(glb(g));
 }
 // The bridges and trails share a 140k mobile budget.
 // Simplify before packing so thin posts and the high truss survive together.
 const {soup:portable,...colors}=await make(false,true);
 const phone=await packNear(portable,{...colors,most:id==="burnside-esplanade"?25000:30000,long:15});
 const {corners,faces}=await lightShape((await make(false)).soup);
 const {soup,...pics}=await make(true);
 // Keep every picket and step. Long straight runs on the float need fewer
 // extra corners for shade, leaving room for Steel across the river.
 const packed=await packNear(soup,id==="burnside-esplanade"?{...pics,long:26}:pics);
 const model={id,name,building,at,source,by:"modeselektr",license:"ODbL-1.0",
  open:true,hollow:true,land:true,near:true,terrainFit:true,replaces:[],corners,faces,notes};
 Object.assign(scene,addToScene(scene,model,JSON.parse(info).center));
 saveModel(dir,model);
 mkdirSync(join(dir,"near"),{recursive:true});
 writeFileSync(join(dir,"near",id+".bin"),packed.full);
 writeFileSync(join(dir,"near",id+"-small.bin"),phone.small);
 facts[building]={...facts[building],name};
 if(!JSON.parse(info).sources.some(s=>s.url===source)){
   const record={name:"OpenStreetMap contributors",license:"ODbL-1.0",url:source,used:name+" alignment in Portland"};
   info=info.replace('\n  ],\n  "measured"',',\n    '+JSON.stringify(record,null,2).replaceAll('\n','\n    ')+'\n  ],\n  "measured"');
 }
 assert(JSON.parse(info).sources.some(s=>s.url===source));
 console.log({id,foot,far:faces.length,faces:packed.faces,bytes:packed.full.length,phoneBytes:phone.small.length,phoneFaces:phone.smallFaces});
}
function finish(){
for(const route of routes){
 const prev=scene.decks.findIndex((p,i)=>scene.deckPaths[i]==="model"&&
    p[1]===route[1]&&p[2]===route[2]&&p.at(-3)===route.at(-3)&&p.at(-2)===route.at(-2));
 if(prev!==-1){scene.decks[prev]=route;continue}
 scene.deckPaths[scene.decks.length]="model";
 scene.decks.push(route);scene.deckColors.push("");
}
writeFileSync(join(dir,"place.json"),info);
writeFileSync(join(dir,"facts.json"),"{\n"+Object.entries(facts).map(([k,v])=>JSON.stringify(k)+":"+JSON.stringify(v)).join(",\n")+"\n}\n");
writeFileSync(join(dir,"scene.json"),JSON.stringify(scene));
}
return {walk,install,finish,terrain};
}
