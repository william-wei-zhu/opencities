// Portland's two river walks. Run after Hawthorne, Burnside and the float.
// East, north and NAVD88 metres. OpenStreetMap and 2019 3DEP, see LESSONS.md.
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {CHERRY,SLENDER,COLUMN,withShape} from "../../../packages/opencities/src/engine/tree-shapes.mjs";
import {fingerprint} from "../../../packages/opencities/src/engine/road-facts.ts";
import {wetOf} from "../../../packages/opencities/src/builder/water.mjs";
import {groundFrom} from "../../../packages/opencities/src/builder/bridges.mjs";
import {along,mix} from "./tools.mjs";
import {west,east,ways,cherries} from "./portland-loop-lines.mjs";
import {waterfront} from "./portland-river-model.mjs";
import {addEastFloors,belowEast,eastDetails} from "./portland-eastbank.mjs";
import {market} from "./portland-market.mjs";
import {salmon} from "./portland-salmon.mjs";
const dir=process.argv[2], file=f=>join(dir,f), read=f=>readFileSync(file(f),"utf8");
const scene=JSON.parse(read("scene.json")), place=read("place.json");
assert.equal(JSON.parse(place).id,"us/portland");
const {hypot,min,max,ceil,round,abs}=Math, clamp=t=>min(1,max(0,t));
const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
const backwards=id=>[...ways[id]].reverse(), merge=(...ls)=>ls.flat().filter((p,i,l)=>!i||length(p,l[i-1])>.02);
const segments=p=>p.slice(1).map((q,i)=>[p[i],q]);
function grade(p,levels){
  let s=0;
  const d=p.map((q,i)=>s+=i?length(p[i-1],q):0);
  return p.map(([x,y],i)=>[x,y,along(levels,d[i]/s)]);
}
const byNorth=(p,profile)=>p.map(([x,n])=>[x,n,along(profile,n)]);
const north=byNorth(merge(backwards(115809983),backwards(95509829).slice(0,-3),[[970.14,693]]),
  [[693,9.54],[726,9.48],[766,10.06],[800,10.5],[857,10.58],[894.03,10.42]]);
const eastGrade=[[-802.27,10.24],[-720,10.18],[-615,10.05],[-490,10.31],[-381.06,10.03],[-311,10.14],[-248,10.1],[-122,10.29],[-26,10.6],[44,10.52],[119,10.32]];
const down=byNorth(merge([[911.3,119]],ways[30259552].slice(4),ways[30259585],ways[117446011],ways[30259584]),eastGrade);
const up=byNorth(ways[30259708],eastGrade);
const trail=byNorth(merge(ways[115809984],ways[667602925]),eastGrade);
// Use the same 2.7 m stage as the float, including the coarse wet cells.
const river=()=>2.7;
const crest=n=>along([[-730,10],[-713,10.38],[-674,10.24],[-590,10.31],[-545,10.39],[-485,10.36],[-310,10.32],[-188,10.4],[-58,10.63],[90,10.55],[230,10.46],[360,10.32],[516,10.55],[690,10.57],[762,10.45]],n);
// Support the park promenade where the fine ground slopes down behind
// the wall cap. These strips give the path a floor without drawing a
// second path over it. Keep the stair opening clear at Salmon Springs.
// OSM 1318914207 through 117445995, 117446010 via 186703040 to
// 158787569 and 30409874, plus the southern turn under Hawthorne.
function support(nodes,width=2.5){
  const floor=[width,...nodes.flatMap(([x,n])=>[x*2,n*2,+(2*(crest(n)-.02)).toFixed(3)])];
  scene.floors??=[];
  if(!scene.floors.some(line=>line.join()===floor.join()))scene.floors.push(floor);
}
const riverPath=[[388.0,-600.04],[394.22,-576.93],[398.06,-567.42],[405.97,-537.9],[406.94,-534.65],[407.91,-531.39],[408.88,-528.12],[409.88,-524.72],[421.21,-492.94],[423.21,-484.22],[455.85,-388.12],[481.76,-312.88],[521.92,-211.8],[564.31,-105.12],[575.66,-78.66],[585.52,-54.71],[586.38,-52.62],[596.74,-25.28],[612.51,14.68],[624.85,47.58],[627.98,55.92],[634.1,72.52],[644.71,111.51],[650.27,131.05],[654.96,152.65],[659.63,173.05],[664.92,205.49],[666.11,209.9],[668.55,219.7],[669.05,223.06],[669.27,226.02],[669.1,228.72],[667.8,237.13],[667.75,238.54],[668.2,240.11],[668.98,242.21],[669.86,245.66],[670.66,250.12],[670.81,253.12],[670.67,257.72],[669.8,261.85],[668.58,265.54],[666.96,269.26],[665.95,272.2],[665.65,274.18],[665.79,275.81],[669.11,311.66],[671.95,326.53],[671.07,331.98],[672.81,339.69],[673.17,342.61],[673.71,358.56],[673.81,367.53],[674.05,368.8],[674.93,370.21],[679.0,375.62],[679.62,376.71],[679.87,378.03],[679.2,381.92],[678.41,387.95],[677.65,392.34],[670.79,440.46],[663.05,491.11],[660.96,504.94],[659.95,508.16],[657.22,525.98],[657.82,529.12],[649.85,572.25],[631.42,650.36],[621.3,684.68],[611.26,713.96],[604.95,730.37],[590.57,764.95]];
// The viewer adds 0.8 m each side of an at-grade floor. Include the bike
// wheel samples at the outer mitres of w186703040 without widening the
// rest of the promenade or cutting into the opening at the dock.
support(riverPath.filter(([,n])=>n<=209.9));
support(riverPath.filter(([,n])=>n>=205.49&&n<=392.34),4.24);
support(riverPath.filter(([,n])=>n>=387.95));
// The south park path (115687517) continues under Hawthorne. Match the
// existing paving on the outside bend as far as the separate return.
support([[388,-600.04],[372,-662.25],[369.35,-672.51],[366.71,-694.85],[366.44,-697.17]]);
support([[366.44,-697.17],[367.0,-710.5],[366.85,-723.0],[366.36,-728.4],[364.56,-730.08]]);
const edge=n=>along(west,n);
// Flatten just the trail cross-section. Keep both banks independent from the
// decks above. Leave the east stair and gangways on their own surveyed grid.
function contour(hills){
  const {half,across,fine}=hills,m=fine.across,L=2*half/(across-1),old=groundFrom(hills,true);
  let id=0,z=0,k=0;
  const cells=new Map();
  for(const skip of fine.squares)cells.set(id+=skip,Array.from({length:m*m},()=>z+=fine.steps[k++]));
  const runs=segments(north).concat(segments(trail),segments(down),segments(up));
  function surface(x,n){
    const base=old([2*x,2*n]), d=x-edge(n);
    // The shallow contour at Steel covers the walk by the east pier.
    if(n>854&&n<907&&x>742&&x<807){
      const k=clamp(min(n-854,907-n,x-742,807-x)/9);
      return mix(base,min(base,9.64),k);
    }
    if(x<724&&n>=-736&&n<=780&&d>-21){
      const blend=clamp(min((n+736)/23,(780-n)/18,(d+21)/11));
      let level=mix(crest(n)-.06,river(n),clamp((d+2.3)/.48));
      // Recess the unpaved grid beneath the existing sloped park surface.
      // Keep the lower path separate from the Burnside deck above it.
      if(n>302&&n<386&&d<0){
        const f=clamp(min((n-302)/9,(386-n)/10,(x-647)/7));
        level=mix(level,min(level,10.04),f);
      }
      if(n>-545&&n<-513&&d>-11){
        // Ramp leaves a lower shelf projecting from the Salmon steps.
        const a=.344*(x-423.91)+.939*(n+504.82),b=.939*(x-423.91)-.344*(n+504.82);
        if(a< -18&&a> -38)level=mix(10.31,8.5,clamp((b+6.52)/2.32));
        if(b>-.88)level=river(n);
        if(b> -1.94&&a> -22)level=river(n);
      }
      // This tile reaches the Madison float on the opposite bank.
      return belowEast(x,n,mix(base,level,blend));
    }
    if(x>=724&&x<along(east,n)-4&&n>=-720&&n<95)return mix(base,river(n),clamp(min((x-724)/15,(n+720)/30,(95-n)/23)));
    let best=9,h=base;
    for(const [a,b] of runs){
      if(n<min(a[1],b[1])-9||n>max(a[1],b[1])+9||x<min(a[0],b[0])-9||x>max(a[0],b[0])+9)continue;
      const u=b[0]-a[0],v=b[1]-a[1],t=clamp(((x-a[0])*u+(n-a[1])*v)/(u*u+v*v)),r=hypot(x-a[0]-u*t,n-a[1]-v*t);
      if(r<best){best=r;h=mix(a[2],b[2],t)-.17;}
    }
    return belowEast(x,n,mix(base,h,clamp((9-best)/4.5)*clamp((n+803)/14)));
  }
  for(let j=0;j<across-1;j++)for(let i=0;i<across-1;i++){
    const x=i*L-half,n=half-j*L;
    if(x<290||x>1010||n< -830||n>970)continue;
    const key=j*across+i;
    const values=Array.from({length:m*m},(_,q)=>round(surface(x+q%m*L/m,n-Math.floor(q/m)*L/m)*10));
    if(cells.has(key)||values.some((h,q)=>abs(h-old([2*(x+q%m*L/m),2*(n-Math.floor(q/m)*L/m)])*10)>.501))cells.set(key,values);
  }
  id=z=0;fine.steps=[];fine.squares=[];
  for(const key of [...cells.keys()].sort((a,b)=>a-b)){
    fine.squares.push(key-id);id=key;
    for(const v of cells.get(key)){fine.steps.push(v-z);z=v;}
  }
}
contour(scene.hills);
const water=[...west,...east.toReversed()].flatMap(([n,x])=>[round(2*x),round(2*n)]);
if(!scene.water.some(p=>p.join()===water.join()))scene.water.push(water);
// Replace just the plan symbol for the surveyed boarding pontoon.
scene.piers=scene.piers.filter(p=>p.slice(0,8).join()!=="858,-997,848,-994,837,-1022,848,-1026");
// The site levels inland water on the coarse grid before drawing the fine
// squares. A blurred high sample beside Salmon flooded the detailed dock.
function matchRiver(){
  const h=scene.hills,wet=wetOf(scene),L=h.half*2/(h.across-1);
  let z=0,prior=0;
  h.steps=h.steps.map((d,i)=>{
    z+=d;
    const x=i%h.across*L-h.half,n=h.half-Math.floor(i/h.across)*L;
    const target=wet[i]&&n>=-752&&n<=763&&x>edge(n)-1&&x<=along(east,n)+1?round(river(n)*10):z;
    const step=target-prior;prior=target;return step;
  });
}
matchRiver();
const season={from:"03-18",to:"04-07",source:"https://www.travelportland.com/attractions/cherry-blossoms/",checked:"2026-12-31"};
const inventory={
  "name": "City of Portland, Portland Parks & Recreation",
  "license": "PDDL-1.0",
  "url": "https://www.portlandmaps.com/arcgis/rest/services/Public/Parks_Misc/MapServer/8",
  "used": "Akebono cherry positions in Governor Tom McCall Waterfront Park, observed in 2023"
};
let info=place;
if(!JSON.parse(info).blossoms)info=info.replace('  "landmarks":','  "blossoms": '+JSON.stringify(season)+',\n  "landmarks":');
if(!JSON.parse(info).sources.some(s=>s.url===inventory.url)){
  info=info.replace('\n  ],\n  "measured"',',\n    '+JSON.stringify(inventory,null,2).replaceAll('\n','\n    ')+'\n  ],\n  "measured"');
  assert(JSON.parse(info).sources.some(s=>s.url===inventory.url));
}
writeFileSync(file("place.json"),info);
const raw=readFileSync(file("trees.bin")),trees=Array.from(new Int16Array(raw.buffer,raw.byteOffset,raw.length/2));
for(const [i,x,n,h,u,v,height] of cherries){
  const next=[u,v,withShape(height,CHERRY)];
  if(i<0){
    if(!trees.some((a,j)=>j%3===0&&a===u&&trees[j+1]===v&&trees[j+2]===next[2]))trees.push(...next);
  }else{
    const last=trees.slice(i*3,i*3+3).join();
    assert(last===[x,n,h].join()||last===next.join(),"Rematch Portland cherry "+i+" against current inventory");
    trees.splice(i*3,3,...next);
  }
}
// Preserve the existing stems and heights beside the park ramp. The
// generic crowns previously occluded the entire walk at head height.
for(const [i,x,n,h,shape] of [[8558,633,-1241,140,COLUMN],[345,649,-1272,95,SLENDER],
  [343,654,-1281,91,SLENDER],[347,646,-1243,88,SLENDER]]){
  const old=trees.slice(i*3,i*3+3),next=withShape(h,shape);
  assert(old[0]===x&&old[1]===n&&(old[2]===h||old[2]===next),"Rematch ramp tree "+i);
  trees[3*i+2]=next;
}
// One generic trunk falls inside 115809984 at Salmon. Keep its height
// and shift the stem west into the planting strip between the walks.
const stem=27904*3;
assert([1555,1550].includes(trees[stem])&&trees[stem+1]===-1192&&trees[stem+2]===127,"Rematch Salmon tree");
trees[stem]=1550;
writeFileSync(file("trees.bin"),new Int16Array(trees));
const {install,finish,walk,terrain}=waterfront(dir,scene);
const steel="metal #45555a",cap="metal #94a6a5",stone="concrete #bcb7aa",charcoal="metal #424946";
function railing(g,p,d,a=0,b=p.length){
  if(b<=a)return;
  p.rail(steel,d,1.12,.082,.092,a,b);
  if(g.detail||g.phone){
    const count=ceil((b-a)/(g.detail?2.5:5));
    for(let i=0;i<=count;i++)g.pole(steel,p.at(mix(a,b,i/count),d),-.06,1.15,.085);
    for(const h of g.detail?[.19,.42,.65,.88]:[.54])p.rail(cap,d,h,.048,.05,a,b);
  }
}
function strip(g,line,w,{rails=[],stairs=false,slab=.29,material=stone,supports=0,open=[],ends=0,register=true}={}){
  const p=g.path(line);
  // Widths below two metres are treated as cables by the viewer.
  if(g.detail&&register)walk(max(2,w),line);
  p.slab(w,slab,material);
  for(const d of rails){
    let a=ends;
    for(const [side,u,v]of open)if(side===d){railing(g,p,d*(w/2-.065),a,u);a=v;}
    railing(g,p,d*(w/2-.065),a,p.length-ends);
  }
  if(g.detail&&stairs)for(const [a,b]of segments(p.knots)){
    const rise=p.at(b)[2]-p.at(a)[2],count=round(abs(rise)/.165);
    if(!count)continue;
    for(let j=0;j<count;j++){
      const t=mix(a,b,(j+.5)/count),r=(b-a)/count/2,z=abs(rise)/count/2+.014;
      g.bar(stone,p.at(t,-w/2,z-.07),p.at(t,w/2,z-.07),r*2+.01,.14);
    }
  }
  if(supports)for(let a=supports/2;a<p.length;a+=supports){
    const [x,y,z]=p.at(a),foot=terrain(x,y);
    if(z>foot+.5)g.pole(steel,[x,y,z],foot-z-.2,-.12,.33);
  }
  return p;
}
const both=[-1,1];
// Steel east. The stairs continue to the pedestrian overcrossing of the
// railroad, independent of the upper bridge. OSM 154070496, 144929464,
// 144929463 and 51807308 with the two distinct levels of the 2019 scan.
const crossing=[
  [835.95,890.09,10.437],[843.12,890.07,10.48],
  [852.79,888.53,14.68],[855.5,888.12,14.73],
  [865.15,886.72,18.86],[866.91,886.46,18.9],[869.84,884.26,18.92],
  [872.12,884.83,18.94],[911.92,896.01,19.68],[923.8,900.38,19.93],[926.59,901.21,20.15]
];
function axis(a,b,profile,v,h){
  const l=length(a,b),c=(b[0]-a[0])/l,s=(b[1]-a[1])/l;
  return profile.map(([u,z])=>[a[0]+u*c-v(u)*s,a[1]+u*s+v(u)*c,z+h]);
}
const L=hypot(200.42,130.79),lower=axis([589.53,775.99],[789.95,906.78],[[0,10.22],[85,10.22],[152.5,10.22],[L,10.22]],u=>-along([[0,6.18],[85,5.78],[152.5,5.78],[L,10.88]],u)-1.79,0);
walk(2.82,lower);
// Lower and upper legs of the same ramp (445394707/8/10/9 and
// 30259255). Round the one landing at the south end. Width and the
// intervening levels follow the mapped path and Metro 2019 returns.
const switchback=[
  north[3],[860.32,875.82,10.54],[866,872.06,10.66],[876.14,865.36,11.21],
  [897.9,848.79,12.48],[912.95,836.39,13.4],[923.64,826.38,13.99],
  [932.65,816.49,14.62],[935.38,813.72,14.73],
  ...Array.from({length:13},(_,i)=>{
    const t=.683-Math.PI+i*Math.PI/12;
    return [938.67+2.73*Math.cos(t),812.96+2.73*Math.sin(t),14.75+.025*i/12];
  }),
  [936.75,819.36,14.8],[927.87,830.98,15.47],[917.93,842.31,16.1],
  [908.07,852.62,16.77],[884.71,873.13,18.24],[874.8,880.55,18.82],crossing[6]
];
function eastJunction(g){
  const white="paint #e1e6e1",light="concrete #c4c3b9",metal="metal #75858b";
  const landing=strip(g,crossing.slice(0,7),5.26,{stairs:true,register:false,material:light});
  const rise=landing.knots[1],top=landing.knots[5];
  for(const d of [-2.52,0,2.52]){
    const a=rise-(d===0?.15:.66),b=top+.16;
    railing(g,landing,d,a,b);
    if(d!==0)landing.rail(light,d,.075,.18,.19,a,b);
  }
  // A level fan between the through route and the stair.
  const fan=[[835.95,890.09,10.437],[843.12,890.07,10.48],[843.8,884.55,10.46]];
  g.tri(light,...fan);
  const climb=strip(g,crossing.slice(6),3.7,{rails:both,ends:1.83,open:[[1,0,4.68]],register:false,material:light});
  // Keep the right portal and rail out of the turning path at the head.
  const a=4.68,b=climb.knots[2];
  for(const side of both){
    const d=side*1.81;
    climb.rail(white,d,3.85,.18,.22,a,b);
    climb.rail(white,d,-.34,.27,.61,a,b);
    for(let i=0;i<12;i++){
      const u=mix(a,b,i/12),v=mix(a,b,(i+1)/12);
      g.pole(white,climb.at(u,d),-.48,3.92,.13);
      g.bar(white,climb.at(u,d,i%2?3.82:.1),climb.at(v,d,i%2?.1:3.82),.166);
      if(g.detail)g.bar(cap,climb.at(u,d,3.83),climb.at(v,-d,3.83),.075);
    }
    for(const t of [a,b]){
      g.pole(white,climb.at(t,d),-.48,3.92,.25);
      g.pole(stone,climb.at(t,side*1.3),-8.9,-.18,.55);
      g.bar(white,climb.at(t,d,3.85),climb.at(t,0,3.85),.23,.31);
    }
    if(g.detail||g.phone)for(let i=0;i<6;i++){
      const t=1.76*i/6;
      g.bar(white,climb.at(a,t,3.7),climb.at(a,t+.29,3.42),.065);
      g.bar(white,climb.at(a,-t,3.7),climb.at(a,-t-.29,3.42),.065);
    }
    g.bar(white,climb.at(a,d,3.41),climb.at(a,0,3.41),.13);
  }
  // Two open spans over the lower access. Keep the return beside the
  // lower leg, separated by the parapet until the shared level turn.
  const ramp=strip(g,switchback,4.6,{material:light,rails:both,ends:4.4,register:false});
  const screen=(p,x,y,d)=>{
    p.each(x,y,(u,v)=>{
      const l=p.at(u,d,-.11),r=p.at(v,d,-.11);
      const low=q=>[q[0],q[1],min(q[2]-.2,10.02)];
      const face=[l,r,low(r),low(l)];
      g.quad("concrete #aca89c",...(d<0?face:face.reverse()));
      if(g.detail||g.phone){
        const count=ceil((v-u)/4.4);
        for(let i=0;i<count;i++){
          const q=p.at(mix(u,v,i/count),d+Math.sign(d)*.027,-.23);
          if(q[2]>10.45)g.pole("concrete #9d9a8f",q,10.03-q[2],0,.062);
        }
      }
    });
  };
  for(const d of both){
    screen(landing,rise,landing.length,d*2.61);
    for(const [i,j] of [[1,5],[6,23],[24,28]])screen(ramp,ramp.knots[i],ramp.knots[j],d*2.27);
    ramp.rail(light,d*2.2,.095,.18,.21,4.4,ramp.length-4.4);
    for(const k of [5,6,23,24])g.pole(stone,ramp.at(ramp.knots[k],d*1.69),-6.45,-.15,.45);
  }
  if(g.detail||g.phone){
    for(let i=4.5;i<ramp.length-4;i+=3.6)
      g.bar("concrete #99998e",ramp.at(i,-2.09,.005),ramp.at(i,2.09,.005),.026,.014);
    for(const p of [ramp.at(15,2.09),ramp.at(52,2.09),ramp.at(85,2.09),landing.at(5,-2.52)]){
      g.pole(metal,p,0,4.55,.11);
      const top=[p[0],p[1]-.69,p[2]+4.54];
      g.bar(metal,g.plus(p,4.54),top,.085);
      g.tube(white,top,[[-.32,.26],[-.16,.095],[0,.08]],8);
      g.tube("lamp #fff5d4",top,[[-.41,.08],[-.32,.175]],8);
    }
  }
}
function steelAccess(g){
  strip(g,[[590.57,764.95,10.45],lower[0]],2.85);
  strip(g,[lower.at(-1),[808,895.1,10.28],north[0]],2.85,{rails:both,supports:11});
  strip(g,north,3.8,{material:"concrete #a9a59a",rails:[1],ends:6});
  eastJunction(g);
  // Trackside fence curls away from the footpath at the west turn.
  const fence=g.path([[589.8,767.2,10.39],[592.65,770.52,10.26],[600.3,775.48,10.22]]);
  for(const h of [.08,1.2,2.35])fence.rail(steel,0,h,.071);
  fence.rail(steel,-.34,2.73,.07);
  if(g.detail||g.phone)for(let s=0;s<fence.length;s+=g.detail?.2:.52){
    g.pole(steel,fence.at(s),0,2.37,.031);
    g.bar(steel,fence.at(s,0,2.35),fence.at(s,-.34,2.73),.031);
  }
  if(g.detail||g.phone){
    const way=g.path(lower);
    for(const d of [-1.37,1.37]){
      for(const h of [.3,.47,.65,.84])way.rail(steel,d,h,.022);
      if(g.detail)for(let s=.1;s<way.length;s+=.27)g.pole(steel,way.at(s,d),.14,1.08,.025);
    }
  }
  for(const side of both){
    const main=axis([589.53,775.99],[789.95,906.78],[[0,24.05],[35,26.2],[57,27.05],[87,27.1],[152,27.25],[L,27.3]],()=>side*10.63,.21);
    if(g.detail)walk(2,main);
    const westWalk=side>0?grade([main[0],...ways[348027807].slice(2)],[[0,24.26],[.24,21.64],[1,15.1]]):
      grade([...ways[153469330],main[0]],[[0,14],[.44,18.25],[.75,21.03],[1,24.26]]);
    const eastWalk=side>0?grade([main.at(-1),...backwards(156121087).slice(2)],[[0,27.51],[.67,23.85],[1,21.6]]):
      grade([main.at(-1),...ways[348027809].slice(4)],[[0,27.51],[1,25.02]]);
    // The north walk shares the edge of the existing road at the bend.
    // Follow the higher road there and ease back to the surveyed grade.
    if(side>0)for(const point of eastWalk){
      point[2]+=along([[921,0],[935,.27],[948,.27],[971,0]],point[1]);
    }
    strip(g,westWalk,1.88,{rails:[-1],ends:2});
    strip(g,eastWalk,1.88,{rails:[-side],ends:2});
  }
}
function eastPaths(g){
  strip(g,down,3.7,{material:"concrete #aaa697"});
  strip(g,up,3.55,{material:"concrete #898580"});
  strip(g,trail,3.7,{material:"concrete #aaa697"});
  // Retaining curb and diagonal inset bands at the east Morrison underpass.
  const passage=g.path(trail);
  for(let i=1;i<passage.length-2;i+=2.75){
    const [x,n]=passage.at(i);
    if(n< -322||n> -230)continue;
    passage.rail("concrete #beb9ac",-1.81,.13,.18,.34,i,i+2.75);
    if(n> -300&&n< -257){
      g.bar("concrete #817d74",passage.at(i-1,-1.65,.018),passage.at(i+1,1.81,.018),.15,.026);
    }
  }
  eastDetails(g,passage,g.path(down));
}
function morrison(g){
  const span=side=>axis([537,-197],[754,-280],[[0,21.3],[65,24.5],[119,25.3],[173,24.6],[hypot(217,83),21.5]],()=>side>0?12.1:-13.2,.19);
  const south=span(-1),northWalk=span(1);
  if(g.detail){walk(3.64,south);walk(2.1,northWalk);}
  const roll=merge(backwards(115811864),ways[101455195],ways[189781331].slice(0,-1),[south[0]]);
  const i=roll.findIndex(p=>p[0]===419.6),m=roll.findIndex(p=>p[0]===395.92);
  const entry=merge(grade(roll.slice(0,m+1),[[0,10.357],[.32,11.01],[.59,12.44],[1,14.28]]),
    grade(roll.slice(m,i+1),[[0,14.28],[1,15.52]]),
    grade(roll.slice(i),[[0,15.52],[.24,17.14],[.7,19.96],[1,21.49]]));
  const e=g.path(entry);
  strip(g,entry,3.65,{rails:both,ends:3,open:[[-1,e.knots[i]-2,e.knots[i]+2],[1,e.knots[m]-1.65,e.knots[m]+1.65]]});
  strip(g,grade(ways[115811862],[[0,15.17],[1,15.52]]),2.32,{rails:[-1],ends:2});
  strip(g,[entry[m],[397.69,-192.72,14.28],[390.05,-198.01,10.62],[377.11,-194.29,10.62],[374.43,-193.6,10.192]],1.65,{stairs:true,rails:both,ends:1});
  const split=grade([south.at(-1),...ways[681301892].slice(1)],[[0,21.69],[.6,19.83],[1,18.46]]);
  strip(g,split,3.7,{rails:both,ends:2});
  const spiral=merge(grade(ways[112090593],[[0,18.46],[.36,16.12],[.72,14.06],[1,12.45]]),
    grade(ways[117446019],[[0,12.45],[.73,10.42],[1,10.03]]));
  strip(g,spiral,3.45,{rails:both,ends:2});
  // Leave a clear shoulder beside the mapped road at Water Avenue.
  const waterWalk=merge(ways[115811860],ways[115811861]).map(([x,n])=>{
    const shift=clamp((x-864)/12)*clamp((895-x)/10);
    return [x-shift*1.24,n-shift*.95];
  });
  strip(g,grade(waterWalk,[[0,18.46],[.32,17.98],[.76,15.72],[.85,15.05],[1,13.18]]),3.6,{rails:both,ends:3});
  for(const t of [13,27,42,54]){
    const p=g.path(spiral);
    g.bar(steel,p.at(t,0,-.24),p.at(t,0,9.1-p.at(t)[2]),.36,.36);
  }
  // The north walk ends at the east stair head. No route through the gates.
  const n=grade([...ways[127586066].slice(0,-1),northWalk[0]],[[0,14.2],[.37,16.85],[1,21.49]]);
  strip(g,n,2.03,{rails:[-1]});
  strip(g,[n[0],[428.4,-109,14.2],[427.29,-100.09,9.74]],1.8,{rails:both,stairs:true});
  strip(g,grade([northWalk.at(-1),...ways[681301890].slice(1)],[[0,21.69],[1,18.51]]),2.02,{rails:[-1]});
}
function first(g){
  strip(g,[[511.3,362.85,14.65],[511.26,364.7,14.65],[511.18,369.63,11.92],[511.18,370.55,11.92],[513.43,370.58,11.92],[513.43,369.65,11.92],[513.47,365.43,9.69],[515.16,365.46,9.68]],1.5,{stairs:true,rails:both,ends:.6});
  strip(g,[[510.6,333.25,14.62],[510.69,331.84,14.62],[510.95,326.72,11.86],[510.98,325.8,11.86],[513.15,325.91,11.86],[513.15,326.77,11.86],[512.93,330.56,9.77],[515.95,330.51,9.77]],1.68,{stairs:true,rails:both,ends:.6});
}
// Cap the exposed edge of the park. The inland path belongs to the park layer.
// Return the wall around the lower boarding landing instead of fencing it in.
function quay(lo,hi){
  return g=>{
    if(lo===52)market(g);
    const ns=[...new Set([lo,hi,...west.map(p=>p[0]).filter(n=>n>lo&&n<hi),
      ...Array.from({length:ceil((hi-lo)/14)},(_,i)=>lo+i*14)])].sort((a,b)=>a-b);
    // Match slightly higher existing park panels. Keep all other
    // points on the surveyed wall profile.
    const coping=n=>crest(n)+along([[-713,0],[-455,0],[-448,.06],[-442,0],[-363,0],[-355,.21],[-348,.21],[-340,0],
      [563,0],[573,.207],[593,.19],[603,0],[761,0]],n);
    ns.push(...[-455,-448,-442,-363,-355,-348,-340,317,329,357,369,563,573,593,603].filter(n=>n>lo&&n<hi&&!ns.includes(n)));
    ns.sort((a,b)=>a-b);
    const line=ns.map(n=>[edge(n),n,coping(n)]),p=g.path(line);
    p.each(0,p.length,(a,b)=>{
      const face=(s,h)=>{const [x,y]=p.at(s);return [x,y,h];};
      const top=s=>p.at(s,0,-.14),foot=s=>face(s,river(p.at(s)[1])-.56);
      g.quad("concrete #9a9181",top(a),face(a,river(p.at(a)[1])+.52),face(b,river(p.at(b)[1])+.52),top(b));
      g.quad("concrete #655f53",face(a,river(p.at(a)[1])+.52),foot(a),foot(b),face(b,river(p.at(b)[1])+.52));
    });
    // The exposed coping is narrow. Recess its heel below the finished
    // paving, leaving the separate park surface visible up to the edge.
    p.band("concrete #c2bbab",-.48,.1,0);
    p.band("concrete #a79f90",-2.58,-.48,-.12);
    // Bury the landward end below the bank. Otherwise diagonal terrain
    // triangles can leave a slot behind the coping at the cherry rows.
    p.each(0,p.length,(a,b)=>g.quad("concrete #968f81",
      p.at(a,-4.9,-.22),p.at(a,-2.58,-.12),p.at(b,-2.58,-.12),p.at(b,-4.9,-.22)));
    p.rail("stone #b6ad9e",-.48,-.07,.09,.15);
    p.rail("stone #d0c8b4",0,-.12,.38,.32);
    p.rail("stone #827965",0,-.67,.19,.21);
    if(g.detail||g.phone){
      const metal="metal #667575",post="concrete #bab5a7";
      p.rail("metal #736954",-.24,1.105,.113,.104);
      p.rail(metal,-.24,.18,.077,.085);
      const count=round(p.length/5.6),span=p.length/count;
      for(let i=0;i<count;i++){
        const s=(i+.5)*span,q=p.at(s,.017);
        g.pole("stone #756f64",q,river(q[1])-q[2],-.22,.065);
        g.pole(post,p.at(s,-.24),-.12,1.22,.51);
        if(g.detail){
          g.pole("stone #cfc9b9",p.at(s,-.24),1.15,1.25,.53);
          g.pole("stone #a59d8c",p.at(s,-.24),0,.35,.62);
        }
        const n=g.detail?19:7;
        for(let j=0;j<n;j++)
          g.pole(metal,p.at((i+j/n)*span,-.24),.17,1.1,g.detail?.039:.061);
        // Periodic mooring bollards clear of both through routes.
        if(g.detail && i%7===2 && q[1]>400 && q[1]<675)
          g.tube("metal #343f3c",p.at(s,-.98),[[-.17,.18],[.37,.13],[.45,.18],[.52,.18]],8);
      }
    }
    // Support the projecting lip where the grid drops to river level.
    if(g.detail)walk(2.66,ns.map((n,i)=>{
      // Turn inland around the river pier and rejoin the coping beyond.
      const bend=clamp(min((n-317)/12,(369-n)/12));
      return p.at(p.knots[i],mix(-1.24,-8.05,bend),-.045);
    }));
  };
}
const models=[
  ["steel-landing","Steel Bridge landings",154070500,801,863,steelAccess,"Lower path by the tracks, upper walks, stair and single-switchback Esplanade access to the rail overcrossing."],
  ["first-steps","Burnside Bridge west steps",117739105,512,347,first,"The two switchbacks to First Avenue."],
  ["eastbank-trail","Vera Katz Eastbank Esplanade",115809984,826,-343,eastPaths,"Directional paths, shared trail under Morrison and landing at Hawthorne."],
  ["morrison-path","Morrison Bridge shared path",189781331,673,-255,morrison,"Naito loop, bridge walks and east spiral. No continuation beyond the north stair head."],
  ["mccall-south","Waterfront Park seawall",117445995,488,-348,g=>{quay(-713,-540)(g);quay(-524,52)(g);},"River wall, including the opening for Salmon Springs Dock."],
  ["mccall-north","Cherry promenade seawall",117446010,668,417,quay(52,761),"Wall around the northern promenade and the historical plaza."],
  ["salmon-springs-dock","Portland Spirit at Salmon Springs Dock",391954362,427,-505,g=>salmon(g,strip,railing),"Public boarding arrangement. Moored yacht facing upriver, fixed river stage. Deck details estimated."]
];
for(const [id,name,way,x,n,draw,notes] of models){
  await install(id,name,way,x,n,draw,notes+" OpenStreetMap and USGS 3DEP. Concealed grades, supports and finishes approximate.");
}
// Append after the established landing IDs, which are shared check points.
walk(3.7,crossing);
walk(4.6,switchback);
walk(5.26,crossing.slice(0,7));
addEastFloors(walk);
finish();

// Retain Downtown's reviewed street facts. A sidewalk, stair or bike ramp
// added as a deck has no motor lane, even beside a named road.
const facts=JSON.parse(read("road-facts.json"));
const count=facts.decks.name.length;
assert.equal(facts.decks.kind.length,count);
assert.equal(facts.fits,fingerprint({roads:scene.roads,decks:scene.decks.slice(0,count)}),
  "Rematch Downtown street facts before adding waterfront paths");
for(let i=count;i<scene.decks.length;i++){
  assert(["model","walk","cycle"].includes(scene.deckPaths[i]),"Expected a waterfront path");
  facts.decks.name.push(0);
  facts.decks.kind.push(0);
}
facts.fits=fingerprint(scene);
writeFileSync(file("road-facts.json"),JSON.stringify(facts)+"\n");
