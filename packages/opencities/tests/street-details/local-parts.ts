import * as THREE from "three";

export type Part = [THREE.BufferGeometry, string, number?];
export const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w,h,d).translate(x,y,z);
export const shaft = (r: number, h: number, x: number, y: number, z: number, sides = 8) => new THREE.CylinderGeometry(r,r,h,sides,1,true).translate(x,y,z);
export const bar = (a: number[], b: number[], r: number, sides = 5) => {
  const start = new THREE.Vector3().fromArray(a), end = new THREE.Vector3().fromArray(b);
  const mid = start.clone().lerp(end,.5);
  return new THREE.CylinderGeometry(r,r,start.distanceTo(end),sides,1,true)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize()))
    .translate(mid.x,mid.y,mid.z);
};
export const plate = (w: number, d: number, x: number, y: number, z: number, turn = 0) =>
  new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).rotateY(turn).translate(x,y,z);

/** Original chevron stamp, without a city seal or lettering. Local +z is toward the street. */
export function cover(kind: "access" | "round" | "drain") {
  const parts: Part[] = [];
  const dark = "#292b2a", rim = "#54534e", alloy = "#918e7e";
  if (kind === "round") {
    for (const [i,r] of [.348,.335,.31,.295,.274,.116,.099].entries())
      parts.push([new THREE.CircleGeometry(r,32).rotateX(-Math.PI/2).translate(0,.003+i*.0015,0),
        [dark,rim,dark,alloy,rim,dark,rim][i]]);
    for (let k=0;k<24;k++) {
      const a=k*Math.PI/12;
      for (const r of [.157,.23])
        parts.push([plate(.019,.063,r*Math.sin(a),.011,r*Math.cos(a),a+(r<.2?.45:-.45)),"#807b6e"]);
    }
    for (const x of [-.068,.068]) parts.push([plate(.015,.041,x,.015,0),dark]);
    return parts;
  }
  const drain = kind==="drain", w = drain?.44:.78, d = drain?.69:.53;
  parts.push([plate(w+.065,d+.065,0,.003,0),rim],[plate(w+.03,d+.03,0,.005,0),dark]);
  if (drain) {
    for (let i=-5;i<=5;i++) parts.push([plate(w,.031,0,.008,i*.064),"#77766d"]);
    for (const x of [-.206,0,.206]) parts.push([plate(.027,d,x,.01,0),"#868378"]);
  } else {
    parts.push([plate(w,d,0,.007,0),"#aca999"],[plate(w-.048,d-.048,0,.009,0),"#807e73"]);
    for (let i=-5;i<=5;i++) for (let j=-3;j<=3;j++)
      parts.push([plate(.022,.059,i*.063,.011,j*.063,(i%2?1:-1)*.61),"#c4c0ae"]);
    for (const x of [-.28,.28]) parts.push([plate(.065,.03,x,.014,0),dark]);
  }
  return parts;
}

/** Pole hardware only. Never creates a new span or a perch. */
export function serviceLoop(): Part[] {
  const rubber = "#29282a", strap = "#686665";
  const parts: Part[] = [
    [box(.48,.43,.25,.29,-.23,.19),"#666966"],
    [box(.41,.35,.02,.29,-.23,.324),"#969387"],
    [box(.18,.52,.16,-.2,-.19,.11),rubber],
    [box(1.36,.064,.09,0,.02,.16),strap],
  ];
  for (const y of [-.29,-.09]) parts.push([shaft(.153,.052,0,y,0),strap]);
  for (const s of [-1,1]) {
    for (let i=0;i<2;i++) {
      parts.push([new THREE.TorusGeometry(.218+i*.045,.019,3,12)
        .scale(1,1.21,1).rotateY(.3*s).translate(.57*s,-.29,.13+i*.035),rubber]);
    }
    parts.push([box(.045,.114,.13,s*.57,.014,.183),strap]);
    for (const d of [0,.071]) {
      const path = new THREE.CatmullRomCurve3([[.34*s,-.34,.17], [.28*s,-.71-d,.15],
        [.07*s,-.89-d,.18],[.01,-.49,.2],[.03*s,.72,.125]].map(v=>new THREE.Vector3(...v)));
      parts.push([new THREE.TubeGeometry(path,12,.017,3),rubber]);
    }
  }
  return parts;
}

export function insadongLamp(): Part[] {
  const iron = "#302f2d", trim = "#655d4f", pane = "#cec4aa";
  const parts: Part[] = [
    [shaft(.088,4,0,2,0,12),iron], [shaft(.16,.62,0,.31,0,12),iron],
    [box(2.1,.071,.085,0,3.8,0),iron],
  ];
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    parts.push([shaft(.014,2.68,.086*Math.sin(a),1.99,.086*Math.cos(a),4),"#4a453e"]);
  }
  for (const y of [.09,.59,.68,3.32,3.4,3.62,3.76,3.91])
    parts.push([new THREE.CylinderGeometry(.135,.15,.052,8,1,true).translate(0,y,0),trim]);
  for (const s of [-1,1]) {
    const path = new THREE.CatmullRomCurve3([[.085,3.41],[.28,3.61],[.69,3.83],[1.05,3.81],[1.19,3.91],[1.1,4.03],[1.02,3.98],[1.045,3.94]].map(([x,y])=>new THREE.Vector3(x*s,y,0)));
    parts.push([new THREE.TubeGeometry(path,13,.024,3),iron]);
  }
  parts.push([shaft(.023,.19,-.88,3.72,0),iron]);
  for (const [x,y] of [[-.88,3.26],[0,4.29]]) {
    parts.push([box(.376,.53,.376,x,y,0),pane,3]);
    for (const d of [-1,1]) {
      parts.push([box(.456,.05,.456,x,y+.29*d,0),iron]);
      for (const f of [-1,1]) parts.push([box(.029,.553,.029,x+d*.183,y,f*.183),iron]);
      const ink = (w:number,h:number,u:number,v:number,angle:number) => new THREE.PlaneGeometry(w,h)
        .rotateZ(angle).rotateY(d<0?Math.PI:0).translate(x+d*u,y+v,d*.19);
      parts.push([ink(.013,.52,-.05,0,-.27),iron]);
      for (const i of [-1,0,1]) parts.push([ink(.021,.119,.003+i*.034,i*.12+.03,-1.03),iron],
        [ink(.016,.09,-.077+i*.034,i*.12+.034,.72),iron]);
    }
    parts.push([new THREE.CylinderGeometry(.12,.36,.115,4).rotateY(Math.PI/4).translate(x,y+.364,0),iron],
      [shaft(.05,.09,x,y+.443,0),trim]);
  }
  return parts;
}

/** Bake the horizontal metalwork once, not a stack of coplanar surfaces per cover. */
export function relief(parts: Part[], width: number, depth: number, resolution = 240) {
  const canvas=document.createElement("canvas");
  canvas.width=Math.ceil(width*resolution); canvas.height=Math.ceil(depth*resolution);
  const c=canvas.getContext("2d")!;
  c.translate(canvas.width/2,canvas.height/2);
  c.scale(canvas.width/width,canvas.height/depth);
  for (const [g,color] of parts) {
    const p=g.attributes.position;
    c.fillStyle=color;
    c.beginPath();
    const ids=g.index;
    for (let i=0;i<(ids?.count??p.count);i+=3) {
      for (let j=0;j<3;j++) {
        const k=ids?ids.getX(i+j):i+j;
        if(j===0)c.moveTo(p.getX(k),p.getZ(k));else c.lineTo(p.getX(k),p.getZ(k));
      }
      c.closePath();
    }
    c.fill();g.dispose();
  }
  return new THREE.CanvasTexture(canvas);
}

/** Warning and directional tiles are separate so a gap never invents a route. */
export function tactile(country: "kr"|"jp", warning:boolean) {
  const parts: Part[]=[];
  const gold=country==="kr"?"#dbab32":"#deb849";
  const tile=(x:number,z:number,dots:boolean)=>{
    parts.push([plate(.297,.297,x,0,z),gold]);
    for(const [offset,color] of [[.005,"#a4782e"],[-.003,"#f4cd57"]] as const){
      for(let i=0;i<(dots?5:4);i++){
        if(dots)for(let j=-2;j<=2;j++)
          parts.push([new THREE.CircleGeometry(.013,8).rotateX(-Math.PI/2).translate(x+.06*(i-2)+offset,0,z+.06*j+offset),color]);
        else parts.push([plate(.028,.266,x+(i-1.5)*.075+offset,0,z+offset),color]);
      }
    }
  };
  tile(0,0,warning);
  return parts;
}

const lens=(x:number,y:number,n:number):Part=>[new THREE.CylinderGeometry(.11,.11,.05,12).rotateX(Math.PI/2).translate(x,y,.19),["#8a2d26","#8a6c24","#1f7a4c"][n],n];
export function stockSignal(): Part[] {
  return [[new THREE.CylinderGeometry(.056,.08,4.9,7).translate(0,1.95,0),"#3a3f42"],
    [box(.36,1.08,.28,0,3.8,.02),"#24282a"],lens(0,4.14,0),lens(0,3.8,1),lens(0,3.46,2)];
}
export function localSignal(country:"kr"|"jp"):Part[] {
  const steel="#767b7a", black="#24282a", side=country==="kr"?1:-1;
  const parts:Part[]=[[shaft(.092,5.5,0,2.75,0),steel],[box(3.17,.088,.095,1.53*side,5.32,0),steel],
    [bar([0,4.68,0],[1.11*side,5.32,0],.036),steel],
    [box(1.24,.421,.28,2.45*side,4.96,.02),black]];
  for(const x of [2.12,2.78])parts.push([shaft(.03,.21,x*side,5.23,0),steel]);
  for(let i=0;i<3;i++){
    const x=(2.45+(i-1)*.393)*side;
    parts.push(lens(x,4.96,i),[box(.289,.032,.24,x,5.099,.279),black]);
  }
  const x=.318*side;
  parts.push([box(.36,.786,.18,x,2.71,.06),black],[box(.21,.066,.06,.097*side,2.7,.05),steel]);
  for (const stop of [true,false]){
    const y=stop?2.895:2.525,n=stop?4:5,c=stop?"#902619":"#197a4a";
    const line=(u:number,v:number,a:number,b:number)=>parts.push([bar([x+u,y+v,.166],[x+a,y+b,.166],.017,4),c,n]);
    parts.push([new THREE.CircleGeometry(.032,10).translate(x,y+.094,.173),c,n]);
    line(0,.059,0,-.036);
    for(const s of [-1,1]){
      line(0,-.024,s*(stop?.021:.074),-.123);
      line(0,.043,s*.045,.009);
      line(s*.045,.009,s*(stop?.045:.092),stop?-.038:.009+s*.032);
    }
  }
  return parts;
}

/** A clear service bay, measured from the street. No pipes across windows or doors. */
export function equipment() {
  const parts:Part[]=[];
  const shell="#d0cdc0", shade="#756f64", steel="#605e56", gas="#994d38";
  const x=-.36,y=3.04;
  parts.push([box(1.16,.724,.42,x,y,.284),shell],
    [box(1.21,.044,.49,x,y+.36,.28),"#b9b8af"],
    [box(.86,.63,.017,x-.105,y,.499),"#a19e92"],
    [new THREE.CircleGeometry(.303,24).translate(x-.105,y,.512),"#4b4a47"]);
  for(const d of [-1,1]){
    const u=x+d*.421;
    parts.push([box(.058,.052,.515,u,2.65,.26),steel],
      [bar([u,2.42,.056],[u,2.64,.456],.024,4),steel]);
  }
  const strip=(w:number,h:number,u:number,v:number,z:number)=>new THREE.PlaneGeometry(w,h).translate(x+u,y+v,z);
  for(let i=-7;i<=7;i++)parts.push([strip(.617,.016,-.105,i*.041,.523),"#bcb9ae"]);
  for(let i=-3;i<=3;i++)parts.push([strip(.014,.612,-.105+i*.089,0,.528),"#969387"]);
  parts.push([new THREE.CircleGeometry(.076,12).translate(x-.105,y,.54),shell]);
  for(let i=0;i<6;i++)parts.push([strip(.158,.013,.394,-.205+.033*i,.499),shade]);
  for(const [i,u] of [.57,.814].entries()){
    const r=i?.028:.066,c=i?gas:"#90877b";
    parts.push([shaft(r,6.1,u,3.13,.128),c]);
    for(const v of [.42,1.87,3.48,5.27]){
      parts.push([shaft(r+.012,.056,u,v,.128,6),steel],[box(.044,.045,.12,u,v,.064),steel]);
    }
    parts.push([bar([u,6.18,.128],[u,6.36,.021],r),c]);
  }
  parts.push([box(.124,.176,.11,.814,2.88,.153),gas],[box(.15,.021,.044,.814,2.913,.23),"#e0ac42"]);
  const path = new THREE.CatmullRomCurve3([[.19,3.11,.22],[.357,3.02,.22],[.306,2.51,.135],[.16,2.49,.05]].map(v=>new THREE.Vector3(...v)));
  parts.push([new THREE.TubeGeometry(path,9,.036,5),"#e2dbbf"]);
  return parts;
}
