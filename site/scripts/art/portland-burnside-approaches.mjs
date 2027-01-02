// Burnside Bridge, Portland • modeselektr. Rebuild via willamette-bridges.mjs.
// Multnomah County, seismic retrofit report, pp. 13–16, figures 1-2 and 1-3
// https://multco.us/file/eqrb_draft_feasibility_report%2C_august_2018%3A_appendix_e_-_seismic_retrofit_report/download#page=31
// Existing framing and bents, §5.2.1 https://multco.us/file/enhanced_retrofit_technical_report/download
// OSM contributors (ODbL), ways 117996189, 117996190 and 436490767.
// See SOURCES.md for Metro lidar, the towers, balusters and closed leaves.
// County spans scaled to city metres. The street forks and the positions of
// modern road and railway openings take precedence over the 1924 plan.
// Sections, bearing seats, services and the stripe pattern are visual estimates.
import { along, mix, shape, glb } from "./tools.mjs";
import { readGlb } from "../../../packages/opencities/src/builder/glb.mjs";
import { packNear } from "../../../packages/opencities/src/builder/detail.mjs";

// The two bascule towers retain their original stations relative to E694.
// All other dimensions here use Portland eastings. Follow every grade change.
const road = [
  [500.75,348.75,14.2],[508,349,14.5],[606,346,18.25],[615.5,345.5,18.25],
  [627,345.5,19.05],[683,344,21.3],[749,342,23.7],[779,341,23.95],
  [790.5,340.5,24.2],[814,340,24.3],[849.5,339,24.1],[944,336.5,23.3],
  [1023,334,22.55],[1045,333.5,22.5],[1112,332,21.55],[1149.5,330,21.1],
  [1188.5,328.5,20.4],[1203.5,328.5,20.2],
];
export const crossingProfile=road.map(([e,,h])=>[e-694,h]);
const level=e=>along(crossingProfile,e-694);
const axis=e=>along(road,e);
const widths=[[500.75,11.22],[513.8,16.76],[590,16.76],[615.5,15.45],[647,13.15],[1101,13.15],[1126.8,14.82],[1152.3,16.76],[1185.4,16.76],[1203.5,10.46]];
const edge=e=>along(widths,e);
// The mapped north facade at First stands 15.5 m off the road. Carry
// the 110 ft section south past it without moving the game's traffic.
const biases=[[509,0],[526,-1.9],[585,-1.9],[615.5,0]];
const bias=e=>along(biases,e);
const outerEdge=(e,d)=>d*edge(e)+bias(e);
export const alongCurb=e=>along([[500.75,-.95],[513.8,2.25],[590,2.25],[615.5,2.13],[631,0],[1101,0],[1149.5,2.38],[1185.4,2.38],[1203.5,-1.28]],e);
const curb=e=>9.42+alongCurb(e);
// Changes in the surveyed alignment are small. Keep sections parallel through
// the split decks so each side of an expansion joint shares the same vertices.
const loc=(e,v,h=0)=>[e+.02915*v, axis(e)+.999575*v, level(e)+h];
const at=(e,v,h=0)=>{
  const [x,n,y]=loc(e,v,h);
  return [x-814,y-24.1,340-n];
};
export const crossingPoint=([u,v,h])=>at(u+694,v,h);

const sides=[-1,1];
const west=[500.75,507.5,514.5,521,528,534.8,541.6,548.5,555.4,562.3,569.1,576,582.9,589.9,602,615.5,627.8,646,664.5,683];
const east=[944,967.65,995,1016.5,1037.5,1069,1101,1126.8,1152.3];
const tail=[1152.3,1159,1165.6,1172.2,1178.8,1185.4,1197.4,1203.5];
const cast="concrete #b4aea3", foot="concrete #908b80", ash="concrete #a49e92", cap="concrete #c9bfad";
const iron="metal #484e50",steel="metal #5e6662",web="metal #383b3c",rust="metal #635e56",blue="paint #769797";
const stone="concrete #89847a";
const intervals=(a,b,n,draw)=>{
  for(let i=0;i<n;i++)draw(mix(a,b,i/n),mix(a,b,(i+1)/n),i);
};
const each=(line,fn)=>line.slice(1).forEach((b,i)=>fn(line[i],b,i));
const stations=(a,b)=>[...new Set([a,b,...road.map(r=>r[0]),...widths.map(r=>r[0]),...biases.map(r=>r[0]),631,1101,1126.8,1149.5])]
  .filter(x=>x>=a&&x<=b).sort((x,y)=>x-y);

// The map still owns the motor lanes and their heights. Add only the bearing
// surfaces of the two walks. 'model' lets the drawn curb and rail take over
// and keeps cars off those strips. In particular, don't fill the park below.
export function fitWalks(scene){
  for(const [e,n,h] of road.slice(1,-1)){
    if(!scene.decks.some(d=>d[0]>=18&&d.some((x,i)=>i%3===1&&x===2*e&&d[i+1]===2*n&&d[i+2]===2*h)))
      throw Error("Refit the Burnside profile at E"+e);
  }
  scene.deckPaths??={};
  for(const side of sides){
    const w=7.25;
    const line=[w,...stations(500.75,1203.5).flatMap(e=>loc(e,outerEdge(e,side)-side*w/2).map(x=>Math.round(x*200)/100))];
    const existing=scene.decks.findIndex((d,i)=>scene.deckPaths[i]==="model"&&d[0]===w&&
      Math.abs(d[1]/2-500.75)<.6&&Math.abs(d.at(-3)/2-1203.5)<.6&&Math.sign(d[2]-697.5)===side);
    if(existing>=0){
      scene.decks[existing]=line;
      continue;
    }
    scene.deckPaths[scene.decks.length]="model";
    scene.decks.push(line);
    if(scene.deckColors)scene.deckColors.push("");
  }
  // Exact generated locations only. Never remove an I-5 or ramp post.
  const rows=[[1064,696,30.9],[1130,694,33.4],[1231,691,36.5],[1276,690,39.1],[1344,689,41.8],
              [1991,670,45.7],[2090,667,45],[2156,666,44.2],[2243,663,42.9],[2299,660,42.2],[2338,659,41.5]];
  scene.posts=scene.posts.filter(([x,y,z,,w])=>![18,21.5].includes(w)||!rows.some(([a,b,c])=>a===x&&b===y&&c===z));
}

const ring=(e,v,h,l,w)=>[[-l,-w],[l,-w],[l,w],[-l,w]].map(([x,y])=>at(e+x,v+y,h));
export function parapet(g,a,b,d){
  // Open the two switchbacks at First. The sidewalk flares here.
  if(a<512.2&&b>509.7){
    if(a<509.7)parapet(g,a,509.7,d);
    if(b>512.2)parapet(g,512.2,b,d);
    return;
  }
  // The stair head sits on the south sidewalk, across the joint at E944.
  if(d===-1&&a<946.55&&b>942.83){
    if(a<942.83)parapet(g,a,942.83,d);
    if(b>946.55)parapet(g,946.55,b,d);
    return;
  }
  const v=x=>outerEdge(x,d)-d*.14;
  const rail=(h,w,t,c)=>g.bar(c,at(a,v(a),h),at(b,v(b),h),w,t);
  if(g.phone){
    // Same terminals and handrail. The generic reduction can delete an
    // entire run of slender balusters between successive piers.
    rail(1.2,.35,.23,stone);
    rail(.31,.34,.26,stone);
    g.bar(stone,at(a,v(a),.15),at(a,v(a),1.34),.52);
    intervals(a+.3,b-.3,Math.round((b-a)/.77),(x,y)=>{
      const m=(x+y)/2;
      g.bar(stone,at(m,v(m),.42),at(m,v(m),1.11),.25);
    });
    return;
  }
  rail(1.21,.35,.19,stone);
  rail(1.314,.37,.041,ash);
  rail(.31,.34,.24,stone);
  const block=(h,l,w)=>ring(a,v(a),h,l,w);
  g.skin(stone,[block(.14,.27,.26),block(1.18,.25,.25),block(1.24,.31,.3),block(1.34,.31,.3)]);
  intervals(a+.29,b-.29,Math.max(1,Math.round((b-a-.58)/.52)),(x,y)=>{
    const m=(x+y)/2;
    g.skin(stone,[[.41,.122],[.60,.145],[.94,.084],[1.15,.139]].map(([h,r])=>ring(m,v(m),h,r,r)),{cap:false});
  });
}

export function drawApproaches(g){
  const beam=(a,b,w,c,h=w)=>g.bar(c,at(...a),at(...b),w,h);
  const cross=(x,r,h,w,t,c)=>beam([x,-r,h],[x,r,h],w,c,t);
  const box=(e,v,h,l,w,t,c)=>beam([e-l/2,v,h],[e+l/2,v,h],w,c,t);
  const strip=(a,b,v,h,w,t,c)=>beam([a,v(a),h],[b,v(b),h],w,c,t);
  // A sloping band with a changing width. Draw each long edge separately.
  function band(a,b,inner,outer,h,depth,material){
    const rim=(x,z)=>[at(x,inner(x),z),at(x,outer(x),z)];
    const [p,q]=rim(a,h),[r,s]=rim(b,h);
    g.quad(material,p,r,s,q);
    if(!depth)return;
    const [P,Q]=rim(a,h-depth),[R,S]=rim(b,h-depth);
    g.quad(material,P,Q,S,R);
    g.quad(material,p,P,R,r);
    g.quad(material,q,s,S,Q);
  }
  for(const [start,finish] of [[500.75,683],[944,1203.5]]){
    // Carry the slab under the game's asphalt and out to the cantilevers.
    each(stations(start,finish),(a,b)=>{
      band(a,b,x=>outerEdge(x,-1),x=>outerEdge(x,1),-.19,.6,cast);
      for(const d of sides){
        const v=x=>d*curb(x),outer=x=>outerEdge(x,d);
        band(a,b,d===1?v:outer,d===1?outer:v,.175,.46,"concrete #c0b6a5");
        strip(a,b,v,.23,.24,.4,"concrete #b8af9f");
        strip(a,b,x=>outer(x)-d*.17,-.53,.38,.55,foot);
        strip(a,b,x=>outer(x)-d*.06,-.22,.16,.16,cap);
        strip(a,b,x=>outer(x)-d*.11,-.76,.3,.1,steel);
      }
    });
    intervals(start,finish,Math.round((finish-start)/5.72),(a,b,i)=>{
      for(const side of sides){
        parapet(g,a,b,side);
        beam([a,side*(curb(a)+.13),.182],[a,outerEdge(a,side)-side*.32,.182],.04,foot,.012);
        if(i%3===0)box(a,outerEdge(a,side)-side*.46,-.85,.24,.28,.36,steel);
      }
    });
  }
  // West approach and the short bays behind the skatepark. Columns flare
  // into their caps. Leave the mapped First and Naito traffic openings clear.
  for(const row of [west,tail]){
    each(row,(a,b,i)=>{
      const deep=row===west&&i>=16;
      for(let j=-5;j<=5;j++){
        const v=x=>bias(x)+j*(edge(x)-1.92)/5;
        strip(a,b,v,deep?-1.56:-1.21,deep?.57:.36,deep?1.85:1.01,ash);
        if(deep)strip(a,b,v,-2.43,.71,.18,foot);
      }
      if(i>=13&&row===west||row===tail&&i===5)
        cross((a+b)/2,edge((a+b)/2)-1.5,-1.54,.38,.81,ash);
    });
    for(const [i,x] of row.entries()){
      if(x===683)continue;
      const r=edge(x)-2.04,deep=row===west&&i>=16;
      const h=deep?-2.48:x===tail[0]?-2.75:-1.77;
      const c=bias(x);
      beam([x,c-r-.55,h+.44],[x,c+r+.55,h+.44],1.08,cast,1.26);
      beam([x,c-r-.54,h-.19],[x,c+r+.54,h-.19],1.12,foot,.18);
      // The present street lanes pass where the old plans show a row.
      if(x===521||x===602)continue;
      const low=(row===west?9.15:x<1172?9.5:12.3)-level(x);
      const legs=row===west&&!deep?[-1,-.5,0,.5,1]:[-1,-1/3,1/3,1];
      for(const f of legs){
        const v=c+f*(r-.33),w=deep?.68:.46;
        const section=(z,l,b)=>ring(x,v,z,l,b);
        g.skin(cast,[section(low,w+.12,w+.12),section(h-1.4,w,w),section(h-.86,w+.06,w+.14),
          section(h-.48,w+.13,w+.48),section(h-.24,w+.16,w+.7)]);
        box(x,v,h-.35,2*w+.31,2*w+1.35,.21,ash);
        box(x,v,low+.43,2*w+.5,2*w+.52,.9,foot);
      }
      for(const s of sides)beam([x,c+s*(r-.76),h-.64],[x,c+s*(r+1.83),-.56],.56,cast,.44);
    }
  }
  // Abutments terminate the fill. The highway and Naito openings remain
  // open. On the river piers the approach seats stand above the truss shoes.
  for(const x of [500.75,1203.5]){
    const low=x<600?-5.12:-3.55,r=edge(x);
    cross(x,r-.58,(low-1.02)/2,.94,-low-1.02,ash);
    cross(x,r-.15,-1.12,1.18,.35,cast);
  }
  for(const [e,d] of [[683,-1],[944,1]]){
    const x=e+d*1.13;
    cross(x,10.58,-10.25,1.58,.83,foot);
    cross(x,10.14,-2.88,1.39,1.07,cast);
    for(const v of [-9.3,-3.1,3.1,9.3]){
      const sec=(h,l,r)=>ring(x,v,h,l,r);
      g.skin(ash,[sec(-10.55,.85,.97),sec(-9.54,.75,.78),sec(-4.7,.61,.67),sec(-3.26,.71,1.41)]);
      box(x,v,-2.49,1.51,1.73,.48,foot);
    }
  }

  // East viaduct. Two longitudinal plates widen at the street. A third
  // girder runs through the last two spans at the park. Place the actual
  // support row on the park's bearing, slightly oblique to the travel lanes.
  const offset=e=>along([[944,9.3],[1016,8.5],[1101,8.95],[1126.8,9.65],[1152.3,10.34]],e);
  const shift=e=>along([[944,0],[1069,0],[1101,-.64],[1126.8,330.42-axis(1126.8)],[1152.3,0]],e);
  const girder=(x,d)=>shift(x)+d*offset(x);
  for(const [i,x] of east.entries()){
    if(!i||i===east.length-1)continue;
    const park=x===1126.8, top=level(x)-2.68;
    const span=offset(x),bottom=i===1?2.5:i===2?7.65:9.05;
    const tie=park?13.96:i===6?14.3:i<=3?top-1.14:top-4.74;
    const bent=park?blue:"paint #939e98";
    const p=(v,y)=>park?[1126.8+.0368*v-814,y-24.1,340-330.42-.99932*v]:at(x,shift(x)+v,y-level(x));
    const bar=(a,b,w,h,c=bent)=>g.bar(c,p(...a),p(...b),w,h);
    const post=(v,y,z,w,c)=>bar([v,y],[v,z],w,w*.93,c);
    for(const d of park?[-1,0,1]:sides){
      const v=d*span;
      post(v,bottom,top+.04,.85,bent);
      if(park)post(v,tie-.23,top-.21,.87,"paint #a8b9b7");
      else {
        post(v,bottom-.2,bottom+2.36,1.24,cast);
        post(v,bottom+2.16,bottom+2.52,1.45,ash);
      }
      post(v,top-.53,top-.12,1.05,bent);
      post(v,top-.19,top+.07,1.14,steel);
      post(v,top,top+.24,.78,web);
      for(const sign of sides){
        const [e,y,z]=p(v,tie);
        g.box(steel,e+.442*sign,z,.038,.7,y-.21,y+.19);
        for(const a of sides)g.box(ash,e+.47*sign,z+.24*a,.05,.05,y-.029,y+.028);
      }
    }
    bar([-span,tie],[span,tie],.53,.43);
    for(const s of sides){
      const tip=s*span,lo=.52*tip;
      bar([lo,tie],[tip,top],.44,.46);
      bar([lo,tie],[0,top],.44,.46);
      bar([tip,tie+.2],[.78*tip,mix(tie,top,.54)],.35,.36);
      if(park)bar([0,tie+.18],[.242*tip,mix(tie,top,.535)],.35,.36);
      bar([lo,tie-.075],[lo,tie+.32],.62,.72);
    }
    bar([-span,top],[span,top],.68,.56,steel);
  }

  each(east,(a,b,i)=>{
    const ribs=i<6?sides:[-1,0,1];
    // Pipes are clamped below each floor beam and rise into a drain box
    // between bays. End the brackets at the outer stringer.
    for(const x of [a,(a+b)/2]){
      const v=girder(x,1);
      box(x,v+.8,-2.208,.135,1.08,.074,steel);
      for(const r of [.41,1.17])box(x,v+r,-1.51,.087,.08,1.44,steel);
    }
    each(stations(a,b),(u,t)=>{
      for(const d of ribs){
        const v=x=>girder(x,d);
        strip(u,t,v,-1.72,.41,1.92,iron);
        strip(u,t,v,-2.67,.65,.13,steel);
        strip(u,t,v,-.82,.63,.13,steel);
      }
      // Longitudinal strings, outer conduit rack and underside of the drain.
      for(let k=-5;k<=5;k++)if(k||i<6){
        const v=x=>girder(x,k/6);
        strip(u,t,v,-1.16,.125,.91,web);
        strip(u,t,v,-1.63,.22,.072,iron);
      }
      for(let k=0;k<5;k++)strip(u,t,x=>girder(x,1)+.57+k*.11,-2.14,.074,.081,k===1?rust:steel);
    });
    intervals(a,b,Math.round((b-a)/4.3),(x,y,j)=>{
      cross(x,edge(x)-.14,-1.59,.26,.83,iron);
      cross(x,edge(x)-.14,-2.015,.39,.09,steel);
      for(let k=-7;k<=7;k++)
        box(x,girder(x,k/8),-1.4,.42,.085,1.24,web);
      for(const u of [x,mix(x,y,1/3),mix(x,y,2/3)]){
        for(const r of ribs)box(u,girder(u,r),-1.7,.1,.62,1.92,j%4?iron:rust);
        for(const d of sides){
          const v=girder(u,d),tip=d*(edge(u)-.21);
          beam([u,v,-1.74],[u,tip,-.84],.17,steel,.26);
          beam([u,v,-.9],[u,tip,-.9],.18,web,.22);
          if(u===x){
            box(u,v,-2.41,.5,.68,.38,steel);
            box(u,v,-1.93,.6,.8,.12,steel);
          }
        }
      }
    });
  });

  // Fixed and moving spans. Cross beams and end diaphragms already belong
  // to the main drawbridge. Run the floor stringers between its two ribs.
  const joints=[683,765.58,773.92,814.69,855.46,863.8,944];
  each(joints,(a,b)=>{
    each(stations(a,b),(x,y)=>{
      for(let k=-5;k<=5;k++){
        const v=()=>k*1.55;
        strip(x,y,v,-1.32,.145,.58,iron);
        strip(x,y,v,-1.565,.25,.06,steel);
      }
    });
    intervals(a,b,Math.ceil((b-a)/5.8),(x,y)=>{
      cross(x,9.3,-1.76,.54,.14,steel);
      for(const d of sides){
        beam([x,0,-1.62],[y,d*9.25,-1.62],.14,iron,.16);
        beam([x,d*9.3,-1.36],[x,d*12.84,-.53],.19,steel,.2);
      }
    });
  });

  // Asphalt belongs to the live traffic model. Extend the edge of the road
  // at the tapers and mark the cycle lanes and five through lanes.
  each(stations(500.75,1203.5),(a,b)=>{
    const stripe=(x,y,v,w,color)=>band(x,y,t=>v(t)-w/2,t=>v(t)+w/2,.045,0,color);
    const ivory="paint #dfddcc",yellow="paint #dfb467";
    for(const d of sides){
      const v=x=>d*curb(x),inside=x=>d*(curb(x)-2.22);
      if(a<508||b>1188.5)band(a,b,d===1?()=>5.6:v,d===1?v:()=>-5.6,-.028,.19,"paint #66666a");
      band(a,b,d===1?inside:v,d===1?v:inside,.024,0,"paint #73787a");
      stripe(a,b,inside,.142,ivory);
      stripe(a,b,x=>1.48+d*.10,.094,yellow);
    }
    intervals(a,b,Math.max(1,Math.round((b-a)/10)),(u,t)=>{
      for(const n of [-4.42,-1.47,4.41])stripe(u,mix(u,t,.33),()=>n,.128,ivory);
      // Extra turn lane on the wide ends.
      if(alongCurb((u+t)/2)>1.8)stripe(u,mix(u,t,.33),()=>-7.19,.115,ivory);
    });
  });
  for(const e of [...joints,590,647,1101,1152.3]){
    cross(e,curb(e)-.15,.053,.14,.016,iron);
    for(const d of sides)cross(e+.096*d,curb(e)-.15,.054,.045,.017,ash);
  }
}

// Reuse the same sections on phones. Leave off small plates, pipework and
// bolts before simplification to preserve the outlines on a long crossing.
export async function phoneBridge(draw){
  const g=shape(), bar=g.bar;
  g.phone=true;
  g.bar=(color,a,b,width,depth=width)=>{
    if(Math.max(width,depth)<.195 && Math.max(a[1],b[1])<-.35)return;
    if(Math.min(width,depth)<.115 && Math.max(a[1],b[1])<-.45)return;
    bar(color,a,b,width,depth);
  };
  draw(g);
  const {soup,...pictures}=await readGlb(glb(g));
  return packNear(soup,{...pictures,most:71000,long:6});
}
