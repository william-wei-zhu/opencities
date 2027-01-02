// Burnside Bridge to Vera Katz Eastbank Esplanade, Portland. modeselektr.
// Coordinates in Portland metres [east, north, NAVD88]. See SOURCES.md.
// Run after fitting the two bridge walks. No imagery used as texture.
import {readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
import {along,mix} from "./tools.mjs";
import {groundFrom} from "../../../packages/opencities/src/builder/bridges.mjs";
import {waterfront} from "./portland-river-model.mjs";
const dir=process.argv[2], read=f=>readFileSync(join(dir,f+".json"),"utf8");
const scene=JSON.parse(read("scene"));
const {hypot,cos,PI,abs,ceil,max,min}=Math, sides=[-1,1];
const ground=h=>{const fn=groundFrom(h);return (x,n)=>fn([x*2,n*2])};
const plus=([x,n,h],z)=>[x,n,h+z], lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const site=(x,n)=>[+(45.52+n/111320).toFixed(6),+(-122.678+x/(111320*cos(45.52*PI/180))).toFixed(6)];
const steel="metal #97a4a8", ink="metal #415259", pale="paint #d2dbd8", rust="metal #7a4030",
 concrete="concrete #aaa69b", panel="concrete #bdb8ac", seam="concrete #696762", lamp="lamp #ffda9f";

// OSM water relation 215160. The city's narrow waterway line left an aerial
// photograph of the bridge on the riverbed. Retain the rest of that line.
const right=[[76,893],[148,911],[174,916.1],[213,922.1],[229,926.1],[264,927.2],[280,927.2],[292,928.3],[304,931.6],[317,941.7],[323,942.5],[350,947.5],[443.5,964.7],[463,970.4],[581,970.4],[650,963.4],[682,952.1],[699,948.3],[727,944.2],[764,945.6]];
const left=[[76,639],[117,650.7],[153,658.9],[192,666.9],[239,675.1],[242,678.5],[255,680.1],[273,676.9],[280,679.7],[330,685.1],[356,687.1],[375,684.8],[510,664.4],[525,661.9],[560,656],[647,637.3],[686,626],[711,616.8],[737,607],[764,595]];
function river(){
 const coords=p=>p.flatMap(([n,e])=>[Math.round(e*2),Math.round(n*2)]);
 const polygon=[...coords(left),...coords([...right].reverse())];
 if(!scene.water.some(p=>p.join()===polygon.join()))scene.water.push(polygon);
 // The two flat pier silhouettes are now drawn and supported in 3D.
 scene.piers=scene.piers.filter(p=>!["1892,1127,1894,1124","1835,1077,1841,1070"].includes(p.slice(0,4).join()));
 const {half,across,steps}=scene.hills,scale=half*2/(across-1);
 let z=0,prev=0;
 scene.hills.steps=steps.map((step,i)=>{
   z+=step;
   const x=i%across*scale-half,n=half-Math.floor(i/across)*scale;
   let val=z;
   if(n>=115&&n<=711&&x>=along(left,n)+10&&x<along(right,n)+14){
     // Don't carry the elevation of the bank underneath the floating walk.
     val=27;
     if(n<290&&x>along(right,n)-6)val= Math.round(27+min(1,(x-along(right,n)+6)/19)*64);
     if(n>640&&x>along(right,n)-5)val=Math.round(27+min(1,(x-along(right,n)+5)/18)*44);
   }
   const change=val-prev;prev=val;return change;
 });
}
river();
// The 32 m terrain mesh used to lift the water and low gangway into
// the bank. Retain existing fine squares and add 2 m samples at the edge.
// Use a continuous transition to the terrain on all four outside edges.
function bankGrid(hills){
 const {across,half,fine}=hills,m=fine.across,cell=2*half/(across-1);
 const old=ground(hills),squares=new Map();
 let id=0,value=0,step=0;
 for(const skip of fine.squares){
  id+=skip;
  squares.set(id,Array.from({length:m*m},()=>value+=fine.steps[step++]));
 }
 const clip=x=>Math.min(1,Math.max(0,x));
 function surface(x,n){
   const base=old(x,n),d=x-along(right,n);
   if(n<94||n>723||x<875||x>1024)return base;
   const cut=clip(min((n-94)/36,(723-n)/38,(x-875)/15,(1024-x)/12));
   const crest=along([[94,10.4],[129,10.29],[170,9.95],[305,9.91],[325,7.1],[372,6.45],[570,5.4],[638,6.1],[697,7.9]],n);
   const foot=along([[94,1],[178,1],[215,-1],[280,-1],[332,1],[600,1],[630,4],[647,9],[672,10],[682,8],[720,1]],n);
   const rise=clip((d-foot)/6.7);
   let up=mix(2.7,crest,rise);
   if(d>foot+6.7){
     const road=along([[129,11.4],[207,11.08],[275,11.07],[298,11.2],[323,9.56],[475,9.5],[650,9.6],[705,9.65]],n);
     up=mix(crest,road,clip((d-foot-6.7)/8));
     if(n<316){
       const a=along([[130,967],[200,972],[280,978],[316,979]],n);
       up+=clip((x-a+15)/10)*clip((a+19-x)/10)*along([[130,1.4],[235,1.04],[292,.48],[316,0]],n);
       up=mix(up,9.61+clip((n-238)/65)*2.63,clip((x-993)/6)*clip((1016-x)/5));
     }
     // Flatten the embankment just below each abutment. If the
     // crossfall continues here, the soil can cover the asphalt edge.
     if(n>275&&n<310&&x>=945&&x<=993){
       const lid=x<955?10.96:x<966?11.55:x<980?11.12:11.41;
       up=mix(up,min(up,lid),clip((n-275)/8));
     }
     if(n<311&&x<947)up=min(up,9.91+max(0,x-944.6)*.21);
     if(n>590&&x<973)up=min(up,along([[590,3.45],[626,5.35],[665,7.12],[680,7.69],[685,7.95],[720,9]]));
   }
   return mix(base,up,cut);
 }
 for(let j=0;j<across-1;j++)for(let i=0;i<across-1;i++){
   const x=i*cell-half,n=half-j*cell;
   if(x<845||x>1024||n<92||n>754)continue;
   const k=j*across+i;
   if(squares.has(k))continue;
   squares.set(k,Array.from({length:m*m},(_,a)=>Math.round(surface(x+cell*(a%m)/m,n-cell*Math.floor(a/m)/m)*10)));
 }
 id=value=0;
 fine.steps=[];fine.squares=[];
 for(const k of [...squares.keys()].sort((a,b)=>a-b)){
   fine.squares.push(k-id);id=k;
   for(const v of squares.get(k)){fine.steps.push(v-value);value=v}
 }
}
bankGrid(scene.hills);
// Two canopy centres over the walking surface. Move their trunks to
// the adjacent planting strip, preserving the surveyed height and shape.
const treeFile=join(dir,"trees.bin");
const trees=readFileSync(treeFile);
for(let i=0;i<trees.length;i+=6){
 const x=trees.readInt16LE(i),n=trees.readInt16LE(i+2);
 if(x===1864&&n===410||x===1870&&n===502)trees.writeInt16LE(x-7,i);
}
writeFileSync(treeFile,trees);
const {walk,install,finish,terrain}=waterfront(dir,scene);
function bank({bar,pole,quad,tube,path,detail,phone}){
 const spur=[[911.3,119,10.32],[914.3,130,10.31],[921.9,154,10.28],[928.93,178.07,10.1],[931.31,193.98,10.11],[934.57,214.9,10.16],[936.28,227.05,10.21],[937.52,236.48,10.23],[939.62,261.91,10.13],[938.93,278.57,10.12],[938.02,286.85,10.1],[938.82,307.14,10.15]];
 const flight=[[938.93,278.57,10.12],[940.84,282.29,10.12],[942.14,285.1,10.12],
 [942.53,292,13.52],[942.7,295,13.52],[943.1,302.15,16.98],[943.33,306.35,16.98],
 [943.62,311.35,19.95],[943.75,313.65,19.95],[944.1,319.85,23.475],[944.43,325.73,23.475]];
 const ramp=[[928.93,178.07,10.1],[919.18,180.14,10.1],[919.26,184.49,10.1],[918.21,233.59,7.04],[917.46,278.92,4.25],[917.17,294.15,3.51]];
 const float=[[917.17,294.15,3.51],[917.12,306.72,3.51],[917.64,335.71,3.51],[917.95,344.88,3.51],[920.78,381.65,3.51],[923.77,408.56,3.51],[926.98,435.37,3.51],[931.11,463.1,3.51],[935.96,489.63,3.51],[944.8,534.63,3.51],[950.19,562.48,3.51],[952.26,571.94,3.51]];
 const north=[[952.26,571.94,3.51],[962.43,624.29,5.86],[970.16,663.73,7.52],[970.21,674,8.21],[970.2,684,9.17],[970.14,693,9.54]];
 const dock=[[944.8,534.63,3.51],[921.23,539.38,3.2],[926.59,628.41,3.2]];
 if(detail){
  walk(4.2,spur);walk(3.2,flight);walk(4.36,ramp);walk(5.96,float);walk(4.3,north);walk(2.94,dock);
 }
 // Handrails, welded mesh rails, post shoes and recessed walkway lights.
 function fence(p,d,a=0,b=p.length,h=1.18,mesh=false){
   const N=ceil((b-a)/2.63);
   p.rail(ink,d,h,.102,.095,a,b);
   p.rail(steel,d,h+.046,.078,.037,a,b);
   p.rail(steel,d,.18,.067,.079,a,b);
   if(phone)for(let j=1;j<=3;j++)p.rail(steel,d,.18+(h-.18)*j/4,.054,.055,a,b);
   if(detail)for(let i=1;i<=(mesh?6:2);i++)p.rail(steel,d,.18+(h-.18)*i/(mesh?7:3),mesh?.017:.047,mesh?.02:.04,a,b);
   for(let j=0;j<=N;j++){
    const s=mix(a,b,j/N),v=p.at(s,d);
    pole(ink,v,-.04,h,.087);
    if(detail){
     pole(steel,v,0,.105,.146);
     if(mesh)for(let k=1;k<=10&&j<N;k++)pole(steel,p.at(s+(b-a)/N*k/11,d),.2,h-.04,.017);
     if(mesh&&j%5===2){
       pole(steel,v,.42,.82,.32);
       bar(lamp,p.at(s-.102,d-Math.sign(d)*.163,.62),p.at(s+.102,d-Math.sign(d)*.163,.62),.063,.16);
     }
    }
   }
 }
 const sp=path(spur),down=path(flight);
 for(let i=1;i<sp.knots.length;i++)if(detail)sp.band(seam,-2.1,2.1,.015,sp.knots[i]-.04,sp.knots[i]);
 for(let i=13;i<sp.length-4;i+=23){
   const p=sp.at(i,2.08);
   pole(ink,p,.15,4.37,.082);
   pole(steel,p,4.1,4.35,.34);
   pole(lamp,p,4,4.1,.28);
 }
 sp.slab(4.38,.53);down.rail(ink,0,-.34,2.98,.38);
 for(const d of sides){
  if(d===1){fence(sp,2.09,0,sp.knots[9]-4.3);fence(sp,2.09,sp.knots[10]+.25)}
  else{fence(sp,-2.09,.2,sp.knots[3]-2.5);fence(sp,-2.09,sp.knots[3]+2.5,sp.knots[10])}
  down.rail(steel,d*1.57,-.27,.22,.42);
  fence(down,d*1.53,down.knots[2],down.length-2.24,1.14,true);
  down.rail(pale,d*1.41,.91,.072,.072,down.knots[2],down.length-2.24);
 }
 for(let j=1;j<flight.length;j++){
   const a=down.knots[j-1],b=down.knots[j],rise=flight[j][2]-flight[j-1][2];
   if(rise<.1){
     bar(steel,down.at(a,0,-.1),down.at(b,0,-.1),3.14,.2);continue;
   }
   const count=Math.round(rise/.168);
   for(let i=0;i<count;i++){
    const t=mix(a,b,(i+.5)/count),p=down.at(t,-1.51),q=down.at(t,1.51);
    bar(pale,plus(p,-.091),plus(q,-.091),(b-a)/count+.005,.18);
    if(detail)bar(ink,down.at(t-.42*(b-a)/count,-1.43,.004),down.at(t-.42*(b-a)/count,1.43,.004),.05,.013);
   }
 }
 // The stair truss passes through the independent mast. Its straight
 // chords span the level rests and end at the bridge expansion joint.
 const shoe=down.knots[2],head=down.knots[9];
 for(const d of sides){
   const side=(t,z)=>down.at(t,d*1.69,z);
   for(const [a,b,bays] of [[shoe,down.knots[5],5],[down.knots[5],down.knots[6],1],[down.knots[6],head,5]]){
     const pt=(i,top)=>lerp(side(a,top?2.29:-.63),side(b,top?2.29:-.63),i/bays);
     for(const upper of [false,true])bar(pale,pt(0,upper),pt(bays,upper),.20,.23);
     for(let i=0;i<bays;i++){
       bar(pale,pt(i,i%2),pt(i+1,!(i%2)),.176,.19);
       if(detail||i===0)bar(pale,pt(i,false),pt(i,true),.118,.15);
       if(detail){
         const foot=pt(i,false);
         pole(steel,foot,-.14,.14,.26);
         if(d===1)bar(ink,foot,plus(down.at(mix(a,b,i/bays),-1.69),foot[2]-down.at(mix(a,b,i/bays))[2]),.16,.19);
       }
     }
   }
   bar(pale,side(head,-.63),side(head,2.29),.18);
 }
 const tower=(i,j,h)=>[943.23+i*2.03+j*.104,304.34+j*1.85-i*.11,h];
 bar(concrete,tower(-1.14,0,6.09),tower(1.14,0,6.09),4.68,7.88);
 for(const d of sides){
   for(const k of sides){
     const p=tower(d,k,0);
     pole(steel,p,9.95,30.23,.29);
     pole(ink,p,10.02,10.55,.41);
     for(const h of [10.7,16.35,20.48,23.76,26.94,30.05]){
       if(k===1)bar(steel,tower(d,1,h),tower(d,-1,h),.215);
       if(d===1)bar(steel,tower(1,k,h),tower(-1,k,h),.22);
     }
     for(const [a,b] of [[10.7,16.35],[16.35,20.48],[20.48,23.76],[23.76,26.94],[26.94,30.05]]){
       bar(steel,tower(d,k,a),tower(d,-k,b),.176);
       // Leave the two portals completely open around the staircase.
       if(a!==16.35)bar(steel,tower(d,k,a),tower(-d,k,b),.176);
       if(detail){
         pole(ink,tower(d,k,a),-.19,.19,.328);
         if(d===1&&a!==16.35)bar(steel,tower(0,k,(a+b)/2-.16),tower(0,k,(a+b)/2+.16),.28);
       }
     }
   }
 }
 // Broad, flush concrete apron from the inshore path to the stair foot.
 const apron=path([[940.6,278.8,10.09],[941.72,282.32,10.09],[942.14,285.1,10.09]]);
 apron.slab(4.26,.4,panel);
 apron.rail(steel,2.06,1.1,.075);
 apron.rail(steel,2.06,.54,.06);
 for(let i=0;i<=4;i++)pole(steel,apron.at(apron.length*i/4,2.06),0,1.12,.09);
 for(const t of [1.5,3.4,5.3])apron.band(seam,-1.95,2.02,.01,t,t+.027);
 // Concrete edge beam at the river overlook beneath the mast.
 sp.rail(concrete,-2.12,-2.29,.18,4.4,sp.knots[10]-.5,sp.length);
 fence(sp,-2.09,sp.knots[10],sp.length,1.18,true);
 bar(steel,sp.at(sp.length,-2.07,1.18),sp.at(sp.length,2.07,1.18),.083);
 bar(steel,sp.at(sp.length,-2.07,.6),sp.at(sp.length,2.07,.6),.06);
 // Support the foot of the stair and the last projection of the promenade.
 bar(seam,sp.at(sp.length-.68,-1.99,-.62),sp.at(sp.length-.68,1.99,-.62),.78,.49);
 for(const d of sides){
   pole(seam,sp.at(sp.length-.68,d*1.62),-9,-.48,.55);
   pole(steel,down.at(down.knots[2],d*1.31),-6.3,-.3,.22);
 }
 for(let j=2;j<=4;j++)for(const s of sides){
   const t=down.knots[j],p=down.at(t,s*1.21,-.34);
   if(p[2]>10.5)pole(steel,p,8-p[2],0,.2);
 }

 const approach=path(ramp),pontoon=path(float),exit=path(north),pier=path(dock);
 for(const [p,width] of [[approach,4.5],[pontoon,6.12],[exit,4.5],[pier,3.1]]){
  const afloat=p===pontoon,side=width/2-.09,split=pontoon.knots[9];
  p.slab(width,afloat?.97:.52,p===pier?seam:afloat?panel:concrete);
  for(const k of sides){
   const d=side*k;
   if(afloat&&k<0){
    fence(p,d,0,split-1.63,1.16,true);
    fence(p,d,split+1.63,p.length,1.16,true);
   }else if(p!==pier)fence(p,d,p===approach?p.knots[2]-2.09:0,p.length,1.16,true);
   else fence(p,d,3,p.knots[1]-(k>0?1.7:0));
   p.rail(ink,d,-.19,.24,.37);
   if(detail){
    p.band(pale,d-.11,d+.11,.012,p===approach?p.knots[2]:0);
    p.rail(steel,d,-.08,.28,.09);
   }
  }
  if(detail){
    p.band(seam,-.012,.012,.011);
    for(let t=.15;t<p.length-.1;t+=afloat?6:3)p.band(seam,-side,side,.012,t,t+.028);
  }
 }
 for(const t of [13,31,51,69,88,99]){
   const v=exit.at(t);
   pole(seam,v,1-v[2],-.4,.67);
   bar(ink,exit.at(t,-2.1,-.58),exit.at(t,2.1,-.58),.6,.43);
 }
 // Capped guides along the river edge of the main float. Pair them at the gangway.
 function piling(p,s,d,height){
   const v=p.at(s,d);
   tube(rust,v,[[1.41-v[2],.385],[height,.385]]);
   tube("paint #ede7d4",v,[[height-.09,.4],[height+.56,.032]]);
   if(detail){
     tube(ink,v,[[-.38,.53],[.14,.53]]);
     tube(steel,v,[[.14,.54],[.205,.54]]);
     bar(ink,p.at(s,d,-.16),p.at(s,d-Math.sign(d)*.66,-.16),1.1,.29);
   }
 }
 for(const k of sides){
  if(k<0)for(let i=0;i<=22;i++){
    const t=pontoon.length*i/22;
    if(abs(t-pontoon.knots[9])<2.4)continue;
    piling(pontoon,t,-2.44,6.75);
    if(detail){
      tube("metal #af674a",pontoon.at(t,-2.44),[[1.69,.389],[1.79,.389]]);
      tube("metal #c0a980",pontoon.at(t,-2.44),[[.86,.389],[.91,.389]]);
    }
  }
  // Floating side cheeks at the two wide pockets in OSM 392385555.
  for(const [lo,hi] of [[248.75,261.94],[272.3,285.5]]){
    const a=approach.length-(294.15-lo),b=approach.length-(294.15-hi);
    const side=k<0?-5.46:4.86;
    const edge=t=>[...approach.at(t,(2.19*k+side)/2).slice(0,2),3.42];
    const block=path([edge(a),edge(b)]);
    block.slab(abs(side)-2.19,.75,steel);
    if(detail)for(let t=0;t<block.length;t+=.46)block.band(ink,-1.24,1.24,.012,t,t+.021);
    bar(steel,approach.at(a,side,3.45-approach.at(a)[2]),approach.at(b,side,3.45-approach.at(b)[2]),.11,.2);
    for(const t of [a+.75,b-.75]){
      const v=approach.at(t,k*3.13);
      piling(approach,t,k*3.13,10.4-v[2]);
    }
  }
  for(let i=0;i<6;i++)piling(pier,pier.knots[1]+i*17.6,k*2.04,6.99);
  for(let t=5;t<sp.length;t+=13)pole(seam,sp.at(t,k*1.48),-8.9,-.46,.43);
  for(let t=7;t<approach.length-40;t+=17)pole(ink,approach.at(t,k*1.82),-10,-.4,.34);
 }
 // Leave the centre open and keep clear of the Duckworth branch.
 if(detail||phone)for(const t of [2.5,7.5,13.5,18.5].map(i=>i*pontoon.length/22))for(const u of [t-1.25,t+1.25]){
   const bench=(c,d,z,w,h)=>bar(c,pontoon.at(u-.91,d,z),pontoon.at(u+.91,d,z),w,h);
   for(let j=0;j<3;j++)bench("wood #906445",-2.65+j*.16,.46,.14,.065);
   for(let j=0;j<2;j++)bench("wood #8f6346",-2.24,.74+.16*j,.067,.13);
   for(const x of [u-.72,u+.72]){
     pole(ink,pontoon.at(x,-2.24),0,.95,.07);
     pole(ink,pontoon.at(x,-2.67),0,.44,.07);
   }
 }
 // Ash Street elbow. The pier widens on the outside of the corner.
 const ash=path([[917.05,179.21,10.077],[925.86,179.21,10.077]]);
 ash.slab(6.61,.58,panel);
 for(const t of [1.1,5.15,8.22]){
   pole(rust,ash.at(t,2.57),-8.99,-.47,.47);
   if(t>4)pole(rust,ash.at(t,-2.56),-8.99,-.47,.47);
 }
 fence(ash,3.22,0,ash.length,1.18,true);
 fence(ash,-3.22,4.45,ash.length,1.18,true);
 quad(panel,ash.at(ash.length-.04,3.22,-.018),
   sp.at(sp.knots[3]-2.5,-2.04,-.04),sp.at(sp.knots[3]+2.5,-2.04,-.04),
   ash.at(ash.length-.04,-3.22,-.018));
 const ashEnd=path([ash.at(0,-3.22),ash.at(0,3.22)]);
 fence(ashEnd,0,0,ashEnd.length,1.18,true);
 for(const sign of sides){
   const from=ash.at(ash.length,sign*3.22);
   const to=sp.at(sp.knots[3]-sign*2.5,-2.09);
   const join=path([from,to]);
   fence(join,0,0,join.length,1.18,true);
 }
 // Open portal frames and overhead lateral ties at both ends of the float.
 for(const [p,a,b] of [[approach,approach.length-59.89,approach.length],[exit,0,57]]){
  const bays=ceil((b-a)/4.65);
  for(const k of sides){
   p.rail(pale,k*2.23,3.66,.21,.22,a,b);
   if(p===exit)piling(p,a+.5,k*2.76,6.25);
  }
  for(let i=0;i<=bays;i++){
   const u=mix(a,b,i/bays),v=mix(a,b,(i+1)/bays);
   bar(pale,p.at(u,-2.33,3.66),p.at(u,2.33,3.66),.19,.23);
   for(const k of sides){
    pole(pale,p.at(u,k*2.23),-.51,3.62,.18);
    if(i===bays)continue;
    bar(steel,p.at(u,k*2.23,3.66),p.at(v,-k*2.23,3.66),.078,.08);
    if(detail){
     bar(pale,p.at(u,k*2.23,i%2?.1:3.55),p.at(v,k*2.23,i%2?3.55:.1),.125);
     pole(ink,p.at(u,k*2.23),0,.45,.24);
    }
   }
  }
 }
 // Keep the maintenance dock clear of furniture. Black rub rail and cleats.
 for(const d of sides)for(let s=pier.knots[1]+3;s<pier.length;s+=9){
   pole(ink,pier.at(s,d*1.28),0,.29,.13);
   if(detail)bar(steel,pier.at(s-.24,d*1.28,.28),pier.at(s+.24,d*1.28,.28),.087);
 }
 // Broken revetment along the thin strip between the paths and freeway.
 const stone=["concrete #695f53","stone #847a69","stone #534f48"];
 const leaf=["leaf #545f38","leaf #747b48","leaf #465531","leaf #526340"];
 let seed=701;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // Keep the grass veneer beneath both sides of the Ash Street apron.
 const edge=n=>along(right,n),bankTop=n=>along([[125,10.15],[169,10.05],[173,9.87],[186,9.87],[194,10.03],[277,10.02],[309,8.4],[352,6.78],[487,6.07],[600,6.5],[668,7.45]],n);
 for(let n=132;n<604;n+=4){
   const place=(t,d,h)=>[edge(t)+d,t,h];
   const v=(t,d)=>place(t,d,bankTop(t));
   quad("earth #726e50",place(n,-.6,2.25),v(n,6),v(n+4,6),place(n+4,-.6,2.25));
   quad("grass #717344",v(n,6),v(n,11),v(n+4,11),v(n+4,6));
   if(n<290)quad(seam,v(n,11),place(n,11,2),place(n+4,11,2),v(n+4,11));
   if(n<226||n>446||(n>=285&&n<=349)||rnd()<.32)continue;
   const x=edge(n)+4.3+rnd()*1.4;
   if(abs(x-along(spur.map(([e,t])=>[t,e]),n))<4.4&&n<308)continue;
   const p=[x,n,bankTop(n)-1.14],r=1.02+rnd()*1.15,h=1.78+rnd()*2.6;
   pole("wood #665440",p,-2.4,h,.21);
   tube(leaf[Math.floor(rnd()*4)],p,[[h-1,r*.44],[h-.6,r],[h+.8,r*.87],[h+1.51,.36]],7);
   if(detail)for(let j=0;j<7;j++){
     const a=j*2.3999,u=1.1*Math.cos(a),v=1.25*Math.sin(a),z=p[2]+h+.53*Math.sin(3*a),t=r*(.48+.19*Math.cos(a));
     tube(leaf[j%4],[x+u,n+v,z],[[-.7,t*.54],[.33,t],[1.19,t*.68],[1.54,.17]],6);
   }
 }
 // Irregular groups of scrub and stone between the ledge and the water.
 if(detail)for(let j=0;j<194;j++){
   const n=197+rnd()*209,d=1.6+rnd()*4.67,r=.34+rnd()*.74;
   if(n>293&&n<320)continue;
   const z=max(terrain(edge(n)+d,n),mix(2.25,bankTop(n),(d+.6)/6.6));
   tube(leaf[j%4],[edge(n)+d,n,z],[[-1.38,r*.82],[.18,r],[r,.38]],6);
 }
 if(detail)for(let j=0;j<1180;j++){
   const n=j%2?135+rnd()*451:244+rnd()*129,d=rnd()*6,r=.22+rnd()*.53;
   const z=max(terrain(edge(n)+d,n),mix(2.25,bankTop(n),(d+.6)/6.6));
   tube(stone[j%3],[edge(n)+d,n,z],[[-r,r*.88],[r*.12,r],[r*.68,r*.39]],5);
 }
}

await install("burnside-esplanade","Eastbank Esplanade at Burnside",139322400,925,387,bank,
 "Burnside stair, shore path, south turn, floating walk and dock. OSM alignments, USGS 2019 elevations. Supports, finishes and individual steps estimated.");
finish();
