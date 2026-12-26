// Run after the Copenhagen build. The plan in copenhagen-squares.json is from
// OpenStreetMap (ODbL): way outlines, monument centre and [east,north,bearing]
// for benches, in metres from the city centre. Roof levels from DHM/Overflade.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { readGlb } from "../../../packages/opencities/src/builder/glb.mjs";
import { lightShape, packNear } from "../../../packages/opencities/src/builder/detail.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { diamond } from "./copenhagen-diamond.mjs";
import { masonry, sides, lift } from "./masonry.mjs";
import { glb, sub, cross } from "./tools.mjs";

const { PI, sin, cos, min, max, floor, hypot } = Math;
const folder = "places/dk/copenhagen/", read = (file) => JSON.parse(readFileSync(file, "utf8"));
const D = read(new URL("copenhagen-squares.json", import.meta.url)), place = read(folder + "place.json");
let scene = read(folder + "scene.json");
const { hills } = scene, [lat, lon] = place.center, ky = 111320, kx = ky * cos(lat * PI / 180);
for (const dir of ["models", "near"]) mkdirSync(folder + dir, { recursive: true });
const bronze = "metal #47554d", gold = "gold #d4a84e", stone = "stone #cbc1ae", granite = "stone #837d76";
const dark = "metal #353c39", green = "copper #638579", glass = "glass #455563";
const middle = (p) => [0,1].map(i => p.reduce((n,v) => n + v[i], 0) / p.length);

// Follow the same terrain triangles as the Saxon Garden in Warsaw (saski.mjs).
const { half, across } = hills, up = new Float32Array(hills.steps.length), cell = (2 * half) / (across - 1);
hills.steps.reduce((s, v, i) => { up[i] = (s + v) / 10; return s + v; }, 0);
const smooth = groundFrom(hills);
function ground(x, y) {
  const c = (x + half) / cell, r = (half - y) / cell, i = floor(c), j = floor(r), u = c - i, v = r - j, k = j * across + i, [a, b, d, e] = [up[k], up[k + 1], up[k + across], up[k + across + 1]];
  return u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v);
}
/** The part of a flat shape where `f` is above zero. */
const cut = (ring, f) => { const out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = f(p), b = f(q); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b))); }); return out; };
function cells(three) {
  const c = three.map(([x]) => (x + half) / cell), r = three.map(([, y]) => (half - y) / cell), out = [];
  for (let i = floor(min(...c)); i <= floor(max(...c)); i++) for (let j = floor(min(...r)); j <= floor(max(...r)); j++) {
    let ring = three;
    for (const f of [([x]) => (x + half) / cell - i, ([x]) => i + 1 - (x + half) / cell, ([, y]) => (half - y) / cell - j, ([, y]) => j + 1 - (half - y) / cell]) if (ring.length) ring = cut(ring, f);
    if (ring.length < 3) continue;
    const across1 = ([x, y]) => (x + half) / cell - i + (half - y) / cell - j - 1;
    for (const f of [across1, (p) => -across1(p)]) { const piece = cut(ring, f); if (piece.length > 2) out.push(piece); }
  }
  return out;
}
function pave(s, ring, material, height = .075) {
  for (const face of ShapeUtils.triangulateShape(ring.map(p => new Vector2(...p)), [])) {
    for (const part of cells(face.map(i => ring[i]))) {
      const points = part.map(([x,y]) => [x, ground(x,y)+height, -y]);
      for (let i=2; i<points.length; i++) {
        const a = points[0], b = points[i-1], c = points[i];
        const turn = cross(sub(b,a),sub(c,a))[1];
        if (Math.abs(turn) > .0001) s.tri(material,a,turn>0?b:c,turn>0?c:b);
      }
    }
  }
}

async function save(k, id, building, name, [x,y], reference, notes, replaces) {
  if (process.argv.includes("--install-only")) return;
  const at = [lat+y/ky,lon+x/kx].map(v=>+v.toFixed(7));
  const foot = Math.round(smooth([2*x,2*y])*10)/10;
  for (const positions of k.s.sets.values()) for (let j=0;j<positions.length;j+=3) {
    positions[j]-=x; positions[j+1]-=foot; positions[j+2]+=y;
  }
  const {soup,...pictures} = await readGlb(glb(k.s));
  const {full,small} = await packNear(soup,pictures);
  const model = {id, building, name, by:"martincollignon", at, near:true, license:"ODbL-1.0",
    ...(replaces && {replaces}),
    source:"https://www.openstreetmap.org/"+(building.startsWith("r")?"relation/":"way/")+building.slice(1),
    notes:notes+" Proportions and colors estimated from https://en.wikipedia.org/wiki/"+reference,
    ...await lightShape(soup)};
  saveModel(folder,model);
  writeFileSync(folder+"near/"+id+".bin",full);
  writeFileSync(folder+"near/"+id+"-small.bin",small);
  console.log(name, soup.kind.length, "triangles");
}

function benches(s, list) {
  for (const [x,y,bearing] of list) {
    const t = bearing*PI/180, h = ground(x,y);
    const p = (u,d,z) => [x+cos(t)*u+sin(t)*d,h+z,-y+sin(t)*u-cos(t)*d];
    for (const u of [-.78,.78]) {
      s.bar(dark,p(u,-.19,.08),p(u,-.24,.92),.055);
      s.bar(dark,p(u,.2,.08),p(u,.2,.68),.055);
      s.bar(dark,p(u,.2,.68),p(u,-.22,.68),.055);
    }
    for (const [d,z] of [[-.14,.51],[0,.51],[.14,.51],[-.2,.72],[-.22,.87]])
      s.bar("paint #374f48",p(-1,d,z),p(1,d,z),z>.6?.055:.13,z>.6?.13:.055);
  }
}

// The octagonal telephone pavilions, with glazed panels and ribbed copper caps.
function kiosk(k, ring) {
  const [x,y] = middle(ring), h = ground(x,y), r = hypot(ring[0][0]-x,ring[0][1]-y);
  const plan = ring.map(p=>[...p]);
  if (cross(sub(lift(plan,0)[1],lift(plan,0)[0]),sub(lift(plan,0)[2],lift(plan,0)[0]))[1]<0) plan.reverse();
  const wood = "paint #59382c";
  k.s.skin(wood,[h-.25,h+4.25].map(z=>lift(plan,z)));
  for (const f of sides(plan)) {
    const w=f.long*.4;
    k.block(granite,f,-w,w,h+.16,h+.51,0,.06);
    k.pane(glass,f,-w,w,h+1.15,h+3.45,.026);
    k.block(wood,f,-.04,.04,h+1,h+3.6,.02,.08);
    k.block(wood,f,-w,w,h+2.55,h+2.65,.02,.08);
    k.block(gold,f,-w,w,h+3.62,h+3.78,0,.06);
    k.s.tri(gold,f.at(-w,h+3.8,.04),f.at(w,h+3.8,.04),f.at(0,h+4.18,.04));
  }
  const roof = [[1.13,4.2],[1.13,4.34],[.63,5.25],[.52,5.65],[.55,5.8],[.45,6.12],[.15,6.52],[.04,7.15]];
  const rings = roof.map(([q,z])=>plan.map(([a,b])=>[x+(a-x)*q,h+z,-y-(b-y)*q]));
  k.s.skin(green,rings);
  for (let j=1;j<rings.length;j++) rings[j].forEach((p,i)=>k.s.bar(bronze,rings[j-1][i],p,.055));
  k.turned(gold,x,y,[[.04,h+7],[r*.08,h+7.15],[.03,h+7.32]]);
}

// Domhuset. The six free-standing Ionic columns and the staircase face east-northeast.
{
  const k=masonry(), {s}=k, plan=D.w133138381.filter((_,i)=>i<=14||i>=20);
  const f=sides(plan)[14], plaster="paint #d0a589", roof="slate #6d594e";
  const h=ground(...f.mid), at=(u,z,d)=>f.at(u,z+h,d);
  const block=(m,u,v,a,b,d,e)=>k.block(m,f,u,v,a+h,b+h,d,e);
  s.skin(plaster,[-1.3,16.3].map(z=>lift(plan,z+h)),{cap:false});
  k.lid(roof,plan,16.3+h);
  for (const [index,side] of sides(plan).entries()) {
    const edge=side.long/2;
    k.block(stone,side,-edge,edge,h+15.2,h+15.6,0,.37);
    k.block(stone,side,-edge,edge,h+16,h+16.45,0,.52);
    k.block(granite,side,-edge,edge,h-.75,h+1.3,0,.15);
    if (side.long<6) continue;
    const front=index===14, bays=front?13:Math.round(side.long/4.15);
    for(let i=0;i<bays;i++) {
      const u=side.long*((i+.5)/bays-.5);
      if(front&&Math.abs(u)<11.6) continue;
      const door=front&&Math.abs(u)>16&&Math.abs(u)<20;
      if(door){
        block(stone,u-1.74,u+1.74,0,6.14,0,.32);
        block("paint #473b35",u-1.34,u+1.34,0,5.83,.32,.38);
        block(stone,u-2,u+2,6.14,6.44,0,.63);
        s.tri(stone,at(u-2,6.44,.55),at(u+2,6.44,.55),at(u,7.57,.55));
      }
      for(const [a,b] of [[2.3,5.7],[10,12.4]]) {
        if(door&&a<3) continue;
        k.block(stone,side,u-1.04,u+1.04,h+a-.17,h+b+.18,0,.14);
        k.pane(glass,side,u-.87,u+.87,h+a,h+b,.16);
        k.block(stone,side,u-.046,u+.046,h+a,h+b,.16,.21);
        k.block(stone,side,u-.9,u+.9,h+b-.84,h+b-.76,.16,.21);
        if(a===2.3) k.block(stone,side,u-1.32,u+1.32,h+b+.27,h+b+.61,0,.39);
      }
    }
  }
  // Hipped wings and the transverse ridge over the portico.
  function hip(a,b,c,d,top) {
    const p=[[a,d],[b,d],[b,c],[a,c]].map(([u,v])=>at(u,16.34,v));
    if(b-a<d-c) p.push(p.shift());
    const ridge=[0,2].map(i=>p[i].map((v,j)=>j===1?top+h:v*.42+p[(i+3)%4][j]*.42+p[i+1][j]*.08+p[(i+2)%4][j]*.08));
    s.quad(roof,p[0],p[1],ridge[1],ridge[0]); s.quad(roof,p[2],p[3],ridge[0],ridge[1]);
    s.tri(roof,p[1],p[2],ridge[1]); s.tri(roof,p[3],p[0],ridge[0]);
  }
  hip(-28.5,28.6,-13.6,0,20.4);
  hip(-28.4,-17.35,-46,-6,20.15); hip(17.6,29,-59,-6,20);
  hip(-6.5,6.7,-51,-7,20.3); hip(6.7,18,-39,-25.9,19.5);
  for(let i=0;i<11;i++) block(granite,-11.6,11.6,-.38, .14+i*.175,0,7.75-i*.3);
  for(let i=-2;i<=2;i++) {
    const u=i*4.12;
    block(stone,u-1.58,u+1.58,1.9,8.7,0,.19);
    block("paint #48392d",u-1.34,u+1.34,1.9,8.4,.18,.23);
    block(stone,u-1.7,u+1.7,8.5,8.87,0,.44);
    block(glass,u-1,u+1,11,13,0,.08);
  }
  for(let i=0;i<6;i++) {
    const u=(i-2.5)*4.12,[x,,z]=at(u,0,3.54);
    k.turned(plaster,x,-z,[[.98,1.84],[.98,2.2],[.86,2.32],[.91,2.5],[.82,2.62],[.69,13.3],[.84,13.46],[.82,13.76]].map(([r,v])=>[r,h+v]),24);
    block(stone,u-.96,u+.96,13.7,14,2.6,4.48);
    for(const dir of [-1,1]) {
      const circle=Array.from({length:16},(_,j)=>at(u+.77*dir+.24*cos(j*PI/8),13.55+.24*sin(j*PI/8),4.34));
      circle.forEach((v,j)=>s.tri(stone,at(u+.77*dir,13.55,4.34),v,circle[(j+1)%16]));
    }
  }
  block(plaster,-11.6,11.6,13.96,16.55,-.02,4.64);
  for(const z of [14.2,15.95,16.4]) block(stone,-11.94,11.94,z,z+.18,0,4.94);
  // Inscription in the frieze. Each pair of digits locates a stroke on a 4 by 4 grid.
  const letters={
    M:"0004224440",E:"44040040 0242",D:"00043443413000",L:"040040",O:"011030414334140301",
    V:"042044",S:"440402424000",K:"0400 440240",A:"002440 1232",N:"00044044",
    B:"000434433202 32413000",Y:"042244 2220",G:"4414030110404222"
  };
  const motto="MED LOV SKAL MAN LAND BYGGE";
  [...motto].forEach((letter,i)=>{
    if(letter===" ") return;
    for(const path of letters[letter].split(" ")){
      const point=j=>at((i-(motto.length-1)/2)*.61+(Number(path[j])-2)*.096,14.8+Number(path[j+1])*.151,4.69);
      for(let j=2;j<path.length;j+=2) s.bar(bronze,point(j-2),point(j),.067);
    }
  });
  s.tri(plaster,at(-12,16.55,4.7),at(12,16.55,4.7),at(0,20.47,4.7));
  for (const u of [-12,12]) {
    const p=[at(u,16.55,5),at(0,20.55,5),at(0,20.55,-15),at(u,16.55,-15)];
    s.quad(green,...(u<0?p:p.reverse()));
    s.bar(stone,at(u,16.55,5),at(0,20.55,5),.44);
  }
  await save(k,"domhuset","w133138381","Domhuset",f.mid,"Copenhagen_Court_House","Plan and column spacing from OpenStreetMap. Main ridge and eaves from DHM. Rear wings simplified.");
}

// The two historic squares share Strøget, but the fall from one end to the
// other is almost three metres. Keep the bronze work level and bend the stone.
{
  const k=masonry(), {s}=k;
  pave(s,D.w24739672,"stone #b6aba0");
  for (const f of sides(D.w446824825)) {
    const w=f.long/2;
    pave(s, [[-w,-.32],[w,-.32],[w,.32],[-w,.32]].map(([u,d])=>{
      const [x,,z]=f.at(u,0,d); return [x,-z];
    }),"stone #72584e",.117);
  }
  const plan=D.w446824826.slice().reverse(), h=ground(...middle(plan));
  s.skin(granite,[h-.12,h+.5].map(z=>lift(plan,z)));
  for(const f of sides(D.w933291599)) {
    const z=ground(...f.mid);
    k.block("paint #564437",f,-f.long/2,f.long/2,z+.43,z+.55,-.4,.08);
    k.block(dark,f,-.04,.04,z,z+.43,-.27,-.04);
  }
  kiosk(k,D.w146415069);
  await save(k,"nytorv","w24739672","Nytorv",middle(plan),"Nytorv","OpenStreetMap outlines of the paving, town hall marker, former scaffold, bench and telephone kiosk. Kiosk roof estimated from its counterpart at Kongens Nytorv.");
}
{
  const k=masonry(),{s}=k, ring=D.w103181165,[x,y]=middle(ring), h=ground(x,y);
  pave(s,D.w25822563,"stone #b5aba0");
  benches(s,D.gammeltorv);
  const lip=(scale,z)=>ring.map(([a,b])=>[x+(a-x)*scale,h+z,-y-(b-y)*scale]);
  s.skin(granite,[lip(1.05,-.28),lip(1.05,.29),lip(.92,.29),lip(.92,.51),lip(.8,.51),lip(.8,1.05),lip(.83,1.08),lip(.83,1.2),lip(.74,1.2),lip(.74,1)],{cap:false});
  s.skin("glass #619698",[lip(.74,1.04)]);
  const turn=(m,points)=>k.turned(m,x,y,points.map(([r,z])=>[r,h+z]),32);
  turn(granite,[[1.31,1],[1.31,1.48],[.94,1.62],[.75,2.4],[.97,2.58],[.97,2.78]]);
  turn(bronze,[[.9,2.72],[1.37,2.93],[1.94,3.35],[2.24,3.48],[2.24,3.61],[.44,3.61],[.37,4.35],[.55,4.52]]);
  turn(gold,[[2.25,3.42],[2.25,3.49]]);
  turn(bronze,[[.48,4.5],[.29,5.51],[.38,5.87],[.11,6.1],[.2,6.3],[.13,6.51],[.02,6.54]]);
  for (const d of [-1,1]) {
    s.bar(bronze,[x,h+5.9,-y],[x+d*.5,h+5.45,-y],.16);
    k.turned(bronze,x+d*.42,y,[[.11,h+4.56],[.19,h+5.19],[.11,h+5.41],[.03,h+5.47]]);
  }
  for(let i=0;i<16;i++){
    const a=PI*i/8, p=(r,z)=>[x+r*cos(a),h+z,-y-r*sin(a)];
    s.bar(gold,p(1.41,2.92),p(2.07,3.39),.082);
    for(let j=0;j<7;j++){
      const jet=t=>p(2.21+t,3.51+.27*t-2.78*t*t);
      s.bar("glass #abd4d6",jet(j/7),jet((j+1)/7),.044);
    }
  }
  await save(k,"gammeltorv","w25822563","Gammeltorv",[x,y],"Caritas_Well","Caritasbrønden basin, square and benches from OpenStreetMap. Simplified figures, jets and gilded bowl.");
}

function horse(s,p,corners) {
  function volume(u,v,z,a,b,c) {
    const rings=Array.from({length:9},(_,j)=>{
      const t=PI*(j-4)/8;
      return Array.from({length:12},(_,i)=>p(u+a*cos(t)*cos(i*PI/6),v+b*cos(t)*sin(i*PI/6),z+c*sin(t)));
    });
    s.skin(bronze,rings,{cap:false});
  }
  for(const d of [-1,1]) for(const e of [-1,1]){
    if(corners) {
      volume(d*2.56,e*1.72,1.68,.56,.52,.97);
      volume(d*2.56,e*1.72,2.81,.32,.32,.38);
    }
    if(!corners && d===1 && e===1) {
      s.bar(bronze,p(1,.36,6.52),p(1.62,.36,5.91),.25);
      s.bar(bronze,p(1.62,.36,5.91),p(1.48,.36,5.35),.2);
    } else s.bar(bronze,p(1.24*d,.36*e,4.8),p(d,.36*e,6.52),.26);
  }
  volume(0,0,6.62,1.72,.68,.78);
  volume(1.23,0,7.23,.57,.53,.98);
  volume(1.86,0,7.94,.76,.32,.4);
  volume(-.22,0,7.91,.46,.54,.93);
  volume(-.22,0,9,.33,.32,.42);
  s.bar(bronze,p(-1.43,0,6.81),p(-2.12,0,5.02),.3);
  for(const d of [-1,1]){
    s.bar(bronze,p(-.27,.28*d,7.37),p(.18,.7*d,6.21),.24);
    s.bar(bronze,p(-.12,.36*d,8.35),p(.98,.4*d,7.63),.21);
  }
}

// Krinsen: twin rows of trees already stand around the garden in trees.bin.
{
  const k=masonry(),{s}=k,[x,y]=D.n1003298560;
  const axis=[.457,.889], p=(u,v,z)=>[x+axis[0]*u-axis[1]*v,z,-y-axis[1]*u-axis[0]*v];
  const rectangle=(a,b,z)=>[p(-a,-b,z),p(a,-b,z),p(a,b,z),p(-a,b,z)];
  const oval=(a,b,z)=>Array.from({length:96},(_,i)=>p(a*cos(i*PI/48),b*sin(i*PI/48),z));
  s.skin("stone #cbbfa9",[oval(45,37,.055)]);
  for(let j=0;j<5;j++) s.skin(granite,[oval(30+j*3.5,22+j*3.5,.075),oval(30.28+j*3.5,22.28+j*3.5,.075)],{cap:false});
  s.skin("paint #849451",[lift(D.w25607749,.115)]);
  benches(s,D.krinsen);
  for(const f of sides(D.w25607749)){
    const n=Math.ceil(f.long/2.5);
    for(let i=0;i<n;i++){
      const u=f.long*(i/n-.5);
      s.bar(dark,f.at(u,.1),f.at(u,.93),.085);
    }
    for(const z of [.38,.81]) s.bar(dark,f.at(-f.long/2,z),f.at(f.long/2,z),.045);
  }
  // Four lobes of the parterre and the low clipped borders.
  for(let i=0;i<4;i++){
    const a=i*PI/2, r=i%2?7.3:6.1, offset=i%2?10:17;
    const point=(t,d,z)=>p((offset+(r+d)*cos(t))*cos(a)-(r+d)*sin(t)*sin(a),(offset+(r+d)*cos(t))*sin(a)+(r+d)*sin(t)*cos(a),z);
    const limit=i%2?1.98:2.22;
    const arc=(d,z)=>Array.from({length:33},(_,j)=>point(limit*(j/16-1),d,z));
    for (const dir of [-1,1]) {
      const along=i%2?dir*11.4:11.4, across=i%2?7.4:dir*7.4;
      const sign=i===0||i===3?1:-1;
      const join=p(along*sign,across*(i<2?1:-1),.31);
      s.bar("paint #e8cf85",point(limit*dir,0,.31),join,.74,.24);
    }
    s.skin("paint #526531",[arc(-.9,.12),arc(-.9,.48),arc(-.26,.48),arc(-.26,.12)],{cap:false});
    s.skin("paint #e8cf85",[arc(-.22,.13),arc(-.22,.32),arc(.59,.32),arc(.59,.13)],{cap:false});
  }
  s.skin(stone,[rectangle(7,6,.1),rectangle(7,6,.27),rectangle(6,5,.27),rectangle(6,5,.47)]);
  s.skin(granite,[rectangle(3.5,2.5,.47),rectangle(3.5,2.5,.96),rectangle(2.5,1.66,1.16),rectangle(2.3,1.49,4.39),rectangle(2.65,1.76,4.52),rectangle(2.65,1.76,4.81)]);
  horse(s,p,true);
  await save(k,"krinsen","w25607749","Krinsen",[x,y],"Kongens_Nytorv","OpenStreetMap garden perimeter, bench locations and Christian V monument position. Flower beds, equestrian group and paving rings are schematic.");
}
{
  const k=masonry();
  kiosk(k,D.w132403429);
  await save(k,"taarnet","w132403429","Taarnet på Kongens Nytorv",middle(D.w132403429),"Kongens_Nytorv","Kiosk based on its octagonal OpenStreetMap footprint.");
}

// Paving between the two facing rows of benches on Rådhuspladsen.
{
  const k=masonry(), {s}=k;
  const edge=sides([D.cityHall[16],D.cityHall[20]])[0];
  const pt=(u,d)=>{const [x,,z]=edge.at(u,0,d);return [x,-z];};
  const band=(a,b,c,d,material,z)=>pave(s,[pt(a,c),pt(b,c),pt(b,d),pt(a,d)],material,z);
  band(-33,33,-66,10,"stone #b2a89c",.074);
  for (const d of [-60,-55,-49,-43,-37,-31,-25,-19,-13,-7,4]) band(-33,33,d,d+.3,granite,.11);
  for (const u of [-29,-22,-15,-8,-1,6,13,20,27]) band(u,u+.3,-66,10,granite,.126);
  benches(s,D.cityHall);
  const [x,y]=D.n3732130076, h=ground(x,y);
  k.square(granite,x,y,[[1.88,h-.2],[1.88,h+.42],[1.53,h+.42],[1.53,h+.82],[1.23,h+.82],[1.23,h+2]],41);
  k.turned("brick #a3573e",x,y,[[1.21,h+2],[1.21,h+2.52],[1.02,h+2.65],[.86,h+15.48],[1.13,h+15.72],[1.18,h+16.29]],24);
  k.turned(bronze,x,y,[[1.23,h+16.29],[1.23,h+16.55]]);
  for (const d of [-1,1]) {
    const a=x+d*.44;
    k.turned(bronze,a,y,[[.31,h+16.55],[.44,h+17.36],[.36,h+18.47],[.16,h+18.68],[.25,h+19],[.04,h+19.23]]);
    const horn=t=>[a+d*(.18+t*.66),h+18.88+.6*t-.35*sin(t*PI),-y-.21-1.42*sin(t*PI*.67)];
    for(let i=0;i<10;i++) s.bar(bronze,horn(i/10),horn((i+1)/10),.12);
    const [u,,z]=horn(1);
    k.turned(bronze,u,-z,[[.09,h+19.45],[.36,h+19.93],[.36,h+20]]);
  }
  await save(k,"raadhuspladsen","w549543686","Rådhuspladsen",[-621,-341],"Lur_Blowers","Lurblæserne (20 m) and benches positioned from OpenStreetMap. The paving grid, horns and figures are simplified.");
}

// The gravel walk traces the five bastions. Subdivide each strip on the
// terrain grid so it stays on the ramparts and at the gate approaches.
{
  const k=masonry(),{s}=k;
  pave(s,D.w664603959,"stone #b6aea2",.064);
  pave(s,D.w666368046,"stone #a79e92",.064);
  for(const [lines,width,tone,z] of [[D.gravel,2.4,"stone #d1c5ab",.106],[D.cobbles,4.2,granite,.137]]){
    for(const points of Object.values(lines)) for(let j=1;j<points.length;j++){
      const a=points[j-1], b=points[j], dx=b[0]-a[0], dy=b[1]-a[1], r=.5*width/hypot(dx,dy);
      const side=(p,d)=>[p[0]+dy*r*d,p[1]-dx*r*d];
      pave(s,[side(a,1),side(b,1),side(b,-1),side(a,-1)],tone,z);
    }
  }
  for(const points of Object.values(D.hedges)) for(let j=1;j<points.length;j++){
    const p=([x,y])=>[x,ground(x,y)+.48,-y];
    s.bar("paint #52643f",p(points[j-1]),p(points[j]),.7,.97);
  }
  await save(k,"kastellet","w175208408","Kastellet",[945,1380],"Kastellet,_Copenhagen","Rampart paths, roads, hedges, Kirkepladsen and Paradeplads from OpenStreetMap, following the map terrain. Path widths are estimated.");
}

// The octagonal forecourt and Saly's Frederik V, facing the Marble Church.
{
  const k=masonry(), {s}=k, x=892.02, y=556.81;
  const p=(u,v,z)=>[x-.903*u-.43*v,z,-y-.43*u+.903*v];
  const rect=(a,b,z)=>[p(-a,-b,z),p(a,-b,z),p(a,b,z),p(-a,b,z)];
  pave(s,D.w1307538577,"stone #b6aba0",.066);
  // Light bands frame the central setts and run between the four pairs of wings.
  for(const key of ["w179625022","w382642546","w382642551","w382642563","w382642568","w382642572","w382642575","w1106170662","w1106170663"]){
    for(const f of sides(D[key]).slice(0,key==="w179625022"?undefined:-1)){
      const w=f.long/2;
      for(const d of [-1,1]){
        const edge=[[-w,d*2.35],[w,d*2.35],[w,d*2.89],[-w,d*2.89]].map(([u,v])=>{
          const [a,,b]=f.at(u,0,v); return [a,-b];
        });
        pave(s,edge,stone,.113);
      }
    }
  }
  for(const side of sides(D.w179797868)){
    const n=Math.round(side.long/2.6);
    for(let i=0;i<n;i++){
      const [a,,b]=side.at(side.long*(i/n-.5),0);
      k.turned(granite,a,-b,[[.28,0],[.25,.84],[.16,1.08],[.05,1.11]],8);
    }
  }
  for(const f of sides(D.w179797870)){
    const n=Math.ceil(f.long/.27);
    for(let i=0;i<n;i++){
      const u=f.long*(i/n-.5);
      s.bar(dark,f.at(u,.08),f.at(u,1.55),i%8?.045:.13);
    }
    for(const z of [.29,1.33]) s.bar(dark,f.at(-f.long/2,z),f.at(f.long/2,z),.075);
  }
  s.skin(granite,[rect(5,3.8,.06),rect(5,3.8,.28),rect(4.6,3.4,.28),rect(4.6,3.4,.52)]);
  s.skin(stone,[rect(3.54,2.1,.52),rect(3.54,2.1,.91),rect(3,1.64,1.19),rect(2.72,1.52,4.35),rect(3.06,1.84,4.56),rect(3.06,1.84,4.78)]);
  s.skin(bronze,[rect(2.82,1.56,4.78),rect(2.82,1.56,4.96)]);
  horse(s,p,false);
  await save(k,"amalienborg-slotsplads","w1307538577","Amalienborg Slotsplads",[x,y],"Amalienborg",
    "Paving, gates, bollard lines and statue position from OpenStreetMap. Schematic horse, rider and plinth based on https://commons.wikimedia.org/wiki/File:Frederik_V_statue_in_Amalienborg_Palace_Copenhagen_2014_01.jpg");
}
await diamond(save);

// Reinstall the models after a fresh city build. Keep the original map IDs
// for picking, including standalone landmarks with no building outline.
const facts=read(folder+"facts.json");
for(const file of readdirSync(folder+"models").filter(f=>f.endsWith(".json")).sort()){
  const m=read(folder+"models/"+file);
  scene=addToScene(scene,m,place.center);
  const entry=facts[m.building]??={};
  if (m.id==="borsen") entry.name=m.name; // local name in place of the generic English label
  else entry.name??=m.name;
  if(m.id==="domhuset") delete entry.height; // old flat block's eave height
}
writeFileSync(folder+"scene.json",JSON.stringify(scene));
writeFileSync(folder+"facts.json","{\n"+Object.entries(facts).map(([id,f])=>JSON.stringify(id)+":"+JSON.stringify(f)).join(",\n")+"\n}\n");
