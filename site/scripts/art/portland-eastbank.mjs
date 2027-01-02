// Vera Katz Eastbank Esplanade, Portland. Map metres east, north and NAVD88.
// See Portland's LESSONS.md for the fixed and floating levels and way IDs.
import {along,mix} from "./tools.mjs";

const silver="metal #a4b1b1",iron="metal #47565a",dark="metal #36474a",
  slab="concrete #b4b0a6",curb="concrete #c8c5bb",joint="concrete #736f69",
  brick="stone #9f9685",light="lamp #ffefc7",cream="paint #fff3d2",rust="metal #834334";
const {min,max,hypot,ceil}=Math;
const clamp=t=>max(0,min(1,t));
const add=([x,y,z],u,v,h)=>[x+u,y+v,z+h];

// The scenic turnout (51807280) is lower than the through route. Four
// risers (112090599) descend across the break in the planting at Salmon.
const turnout=[[785.61,-542.26,10.20],[779.25,-547.84,10.15],[768.49,-611.2,9.42],
  [766.4,-623.50,9.38],[764.89,-643.3,9.38],[762.72,-671.62,9.88],[770.79,-683.05,10.13]];
const cross=[[774.59,-623.73,10.06],[772.08,-623.66,10.06],
  [770.16,-623.61,9.38],turnout[3]];
// At Madison, the descending ramp ends on the permissive part of the
// float. Way 471973930 to the north is not part of the walk.
const madison=[[770.05,-779.65,10.22],[752.61,-780.31,10.46],[743.37,-780.65,10.45],
  [737.33,-780.88,10.43]];
const mooring=[madison[2],[739.58,-775.7,10.44],[718.92,-752.12,3.51],
  [716.77,-746.38,3.51],[715.95,-730.21,3.51]];
const wash=[[863.3,-150.07,10.25],[857.6,-151.65,10.23],[852.8,-156.6,10.21],
  [848.48,-167,10.2],[847.9,-175.8,10.19],[849.14,-182.2,10.18],[852.65,-190.4,10.18]];

function salmonBalcony(){
  return [[766.6,-600.16,9.45],[762.51,-623.04,9.369],[760.94,-643.17,9.369]];
}
export function addEastFloors(walk){
  walk(4.8,turnout);
  walk(4.6,cross);
  walk(4.1,wash);
  walk(5.6,madison);
  walk(2.76,mooring);
  walk(3.13,salmonBalcony());
}

// Recess only the land under the visible slabs. Let the terrain fall to
// the water under the maintenance gangway, away from the through trail.
const crest=turnout.toReversed().map(([x,n,z])=>[n,x,z]);
const crestHeights=crest.map(([n,,z])=>[n,z]);
const bay=wash.toReversed().map(([x,n])=>[n,x]);
export function belowEast(x,n,h){
  if(n>=-690&&n<=-535&&x>747&&x<792){
    const d=x-along(crest,n);
    const amount=clamp((d+9)/3)*clamp((8-d)/3)*clamp((n+690)/9)*clamp((-535-n)/11);
    h=mix(h,min(h,along(crestHeights,n)-.27),amount);
  }
  if(n>=-203&&n<=-142&&x>838&&x<866){
    const d=x-along(bay,n);
    h=mix(h,min(h,9.92),clamp((8-Math.abs(d))/3)*clamp((n+200)/8)*clamp((-143-n)/6));
  }
  if(x>700&&x<754&&n> -797&&n< -717){
    const f=clamp((x-700)/9)*clamp((754-x)/22)*clamp((n+797)/16)*clamp((-717-n)/9);
    h=mix(h,min(h,2.7),f);
  }
  return h;
}

// Plain, two-sided block lettering for short street blades. No imagery.
const strokes={
 A:"6028 35",B:"602 253 586",C:"2068",D:"601586",E:"2068 34",G:"206854",H:"06 28 35",I:"02 17 68",
 K:"06 23 38",L:"068",M:"60428",N:"6082",O:"02860",P:"60253",R:"60253 48",S:"203586",T:"02 17",V:"072",W:"06482",Z:"0268"
};
function letters(g,[x,n,z],words,size){
  if(!g.detail&&!g.phone)return;
  for(const sign of [-1,1])for(let i=0;i<words.length;i++){
    const c=words[i];
    if(!strokes[c])continue;
    const at=k=>[x+sign*((i-(words.length-1)/2)*1.03+(k%3-1)*.32)*size,n-sign*.069,z+(1-Math.floor(k/3))*.5*size];
    for(const run of strokes[c].split(" "))for(let j=1;j<run.length;j++){
      g.bar(cream,at(+run[j-1]),at(+run[j]),size*.102,size*.105);
    }
  }
}
function marker(g,p,name,sign=1){
  const {bar,pole,quad,detail}=g,pt=(x,y,h)=>add(p,x,y,h);
  pole(slab,p,-.39,.14,.84);
  const ring=(z,r)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([x,y])=>pt(x,y,z));
  const a=ring(.14,.315),b=ring(4.92,.195);
  for(let j=0;j<4;j++){
    const k=(j+1)%4;
    quad(j%2?iron:silver,a[j],a[k],b[k],b[j]);
    if(detail)bar(iron,a[j],b[j],.025);
  }
  pole(iron,p,4.9,5.02,.81);
  const end=pt(-sign*.34,0,5.01);
  pole(light,p,5.04,5.42,.17);
  for(let j=0;j<6;j++){
    const arc=(i,k)=>pt(sign*(.28-1.15*i/6),.37*k,5.05+1.06*Math.sin(i*Math.PI/12));
    const roof="paint #d5dfda";
    quad(roof,arc(j,-1),arc(j+1,-1),arc(j+1,1),arc(j,1));
    const back=(i,k)=>add(arc(i,k),0,0,.026);
    quad(roof,back(j,1),back(j+1,1),back(j+1,-1),back(j,-1));
    for(const k of [-1,1])bar(iron,arc(j,k),arc(j+1,k),.046);
    if(j%2===0)bar(iron,arc(j,-1),arc(j,1),.04);
    if(j===5)for(const k of [-1,1])bar(silver,end,arc(6,k),.03);
  }
  if(name){
    const size=name.length>13?.109:.127,len=size*1.03*name.length+.2;
    bar(dark,pt(sign*.18,0,3.37),pt(sign*(len+.18),0,3.37),.116,.28);
    letters(g,pt(sign*(.18+len/2),0,3.37),name,size);
  }
  if(detail)for(const k of [-1,1]){
    const face=(h,shift=0)=>pt(.32*k,shift,h);
    bar("paint #355a68",face(.68),face(1.94),.39,.071);
    for(let j=0;j<6;j++)bar(cream,pt(.36*k,-.13,1.81-j*.04),pt(.36*k,.13,1.81-j*.04),.012);
  }
}

function seat(g,p,t,d){
  const at=(u,v,h)=>p.at(t+u,d+v,h);
  for(const s of [-.82,.82]){
    g.pole(dark,at(s,-.23,0),-.04,.91,.075);
    g.pole(dark,at(s,.19,0),-.04,.61,.064);
    g.bar(dark,at(s,-.24,.61),at(s,.2,.61),.068);
  }
  for(let j=0;j<4;j++)g.bar("wood #9b7957",at(-1,j*.125-.18,.46),at(1,j*.125-.18,.46),.118,.064);
  for(const h of [.7,.85])g.bar("wood #977759",at(-1,-.23,h),at(1,-.23,h),.064,.12);
}

function guard(g,p,d,a=0,b=p.length){
  const {detail,phone}=g;
  p.rail(iron,d,1.09,.109,.094,a,b);
  p.rail(silver,d,1.16,.078,.065,a,b);
  if(!detail&&!phone)return;
  for(const h of detail?[.15,.36,.57,.78,.99]:[.2,.64])p.rail(silver,d,h,.04,.044,a,b);
  const N=ceil((b-a)/2.46);
  for(let j=0;j<=N;j++){
    const u=mix(a,b,j/N);
    g.pole(iron,p.at(u,d),-.08,1.13,.083);
    if(detail&&j<N)for(let i=1;i<=7;i++)g.pole(silver,p.at(u+i*(b-a)/(8*N),d),.15,1.06,.019);
    if(detail&&j%6===3){
      g.pole(iron,p.at(u,d),.46,.79,.255);
      g.pole(light,p.at(u,d-Math.sign(d)*.135),.59,.7,.108);
    }
  }
}

export function eastDetails(g,passage,p){
  const {bar,pole,quad,detail,phone,path}=g;
  // Deck of the southbound metal walk (117446011). Keep the parallel
  // asphalt lane clear, with the guard tapering away before both merges.
  const a=p.knots.at(-3),b=p.knots.at(-2);
  p.band("metal #717c81",-1.84,1.84,.024,a,b);
  for(const k of [-1,1]){
    guard(g,p,k*1.791,a,b);
    p.rail(iron,k*1.79,-.23,.155,.48,a,b);
    p.band(silver,1.645*k-.075,1.645*k+.075,.037,a,b);
  }
  if(detail){
    for(let i=-10;i<=10;i++)p.band("metal #9ca4a5",i*.15-.012,i*.15+.012,.042,a,b);
    for(let t=a+.1;t<b-.1;t+=.247)p.band("metal #505e64",-1.55,1.55,.045,t,t+.027);
  }
  for(let t=a;t<b;t+=5.45){
    bar(iron,p.at(t,-1.85,-.3),p.at(t,1.85,-.3),.21,.31);
    p.band(iron,-1.78,1.78,.046,t,t+.061);
    bar(iron,p.at(t,1.72,-.45),p.at(t,-.9,-2.36),.205);
  }
  const lookout=path([p.at(a-2.9,1.79,-.021),p.at(a-2.9,4.16,-.021)]);
  lookout.slab(5.8,.43,slab);
  guard(g,lookout,-2.82);guard(g,lookout,2.82);
  const finish=(q,w)=>{
    for(const z of [.19,.63,1.11])bar(silver,q.at(q.length,-w,z),q.at(q.length,w,z),.084);
  };
  finish(lookout,2.82);
  marker(g,lookout.at(1.32,1.74),"");
  // The low seat wall ends before the entrance to the Ash Street pier.
  p.rail(curb,1.96,.07,.39,.32,1,54);
  p.rail(slab,-2.05,.72,.41,1.81,7,51);
  for(let t=8;t<52;t+=3.2)p.band(joint,-1.8,1.78,.022,t,t+.021);
  // Washington Street. Carry the main path straight past the wider bay.
  const w=path(wash);
  w.slab(4.24,.52,brick);
  guard(g,w,2.04,3.75,w.length-2);
  const alongTrail=n=>passage.knots[1]+(-140.33-n)/100.07*(passage.knots[2]-passage.knots[1]);
  for(let i=1;i<w.knots.length-2;i++){
    const v=j=>passage.at(alongTrail(wash[j][1]),1.82,-.036);
    quad(slab,w.at(w.knots[i],-2.08,-.026),w.at(w.knots[i+1],-2.08,-.026),v(i+1),v(i));
  }
  for(const t of [18,21,27])seat(g,w,t,1.54);
  marker(g,w.at(7.35,1.62),"SE WASHINGTON");
  w.rail(iron,2.04,-1.07,.23,1.95,4,w.length-2);
  if(detail)for(let t=4;t<w.length-2;t+=2.96)w.band(joint,-2,2,.012,t,t+.026);
  // SE Salmon Plaza. The tree strip divides the two elevations. Stop
  // the seat wall on each side of the four wide steps and their rails.
  const low=path(turnout),stairs=path(cross),mid=low.knots[3];
  low.slab(4.97,.44,brick);
  guard(g,low,2.39,7.35,mid-23.3);
  guard(g,low,2.39,mid+20.36,low.length-6.7);
  low.rail(slab,2.4,-1.1,.34,2.05,7,low.length-6);
  const balcony=path(salmonBalcony());
  balcony.slab(3.15,.41,"concrete #9daeb0");
  guard(g,balcony,1.5);
  for(const [t,over] of [[0,.19],[balcony.length,-.19]]){
    const end=(d,h)=>add(balcony.at(t,d,h),0,over,0);
    bar(slab,end(1.56,-.18),end(-1.56,-.18),.42,.36);
    for(const h of [.18,.64,1.11])bar(silver,end(1.5,h),end(-1.53,h),.074);
    for(const d of [-1.5,0,1.5])pole(iron,end(d,0),-.03,1.14,.073);
  }
  for(let t=0;t<balcony.length;t+=4.6){
    pole(rust,balcony.at(t,1.13),-6.89,-.37,.31);
    bar(iron,balcony.at(t,-1.63,-.55),balcony.at(t,1.47,-.55),.21,.29);
  }
  const lip=stairs.knots[1],toe=stairs.knots[2];
  for(let j=0;j<4;j++){
    const d=mix(lip,toe,(j+.5)/4);
    bar(curb,stairs.at(d,-2.95,-.017),stairs.at(d,2.95,-.017),.49,.2);
    if(detail)bar(joint,stairs.at(d+.205,-2.95,.145),stairs.at(d+.205,2.95,.145),.041,.021);
  }
  for(const k of [-1,1]){
    const d=k*2.59;
    stairs.rail(silver,d,.94,.071,.071,lip-.53,toe+.59);
    for(const u of [lip-.53,lip,toe,toe+.59])pole(iron,stairs.at(u,d),-.13,.94,.056);
  }
  // Leave a narrow air seam below both adjacent slabs.
  stairs.band(slab,-2.92,2.92,-.024,1.27,lip+.025);
  stairs.band(brick,-2.92,2.92,-.022,toe-.02,stairs.length-1.84);
  for(const [from,to] of [[15.6,mid-3.37],[mid+3.36,low.length-16]]){
    low.rail(slab,-2.67,.34,.47,.95,from,to);
    low.rail(curb,-2.67,.812,.54,.13,from,to);
    for(let t=from+.6;t<to-.3;t+=1.13){
      const v=.51+.19*Math.sin(t*3);
      g.tube("planting #53693e",low.at(t,-3.69),[[.47,.69],[.77,.73],[.59+v,.42]],7);
    }
  }
  for(let t=7;t<low.length-8;t+=2.18)low.band(joint,-2.38,2.38,.015,t,t+.018);
  if(detail)for(let i=-3;i<=3;i++)low.band(joint,i*.61,i*.61+.012,.012,7,low.length-8);
  marker(g,stairs.at(lip+.21,3.6),"SE SALMON ST");
  // Two low concrete tiers and a modest park name board. Keep the
  // SE Salmon Street entrance clear south of the planter.
  const pl=path([[777.99,-620.36,10.06],[779.81,-607.21,10.11]]);
  pl.rail(slab,0,.088,1.75,.63);
  pl.rail(curb,.32,.533,1.1,.41);
  const sign=pl.at(1.45,.2,.94);
  for(let j=0;j<9;j++)g.tube("planting #455e37",pl.at(j*1.27+2.15,.14),[[.62,.57],[1.19,.72],[1.47,.41]],7);
  for(const d of [-1.19,1.19])pole(iron,add(sign,d,0,0),-.17,1.71,.103);
  bar(dark,add(sign,-1.17,0,1.02),add(sign,1.17,0,1.02),.11,1.17);
  for(const [name,z] of [["VERA KATZ",1.33],["EASTBANK",1.02],["ESPLANADE",.71]])letters(g,add(sign,0,0,z),name,.193);
  // Madison Street apron and gangway. Leave the existing pier and
  // fire station intact. Do not extend the walking deck beyond the gate.
  const pad=path(madison),dock=path([...mooring,[715.93,-729.76,3.51]]);
  pad.slab(5.98,.55,slab);
  guard(g,pad,2.91,3,pad.knots[2]-2.19);
  guard(g,pad,2.91,pad.knots[2]+4.54,pad.length);
  guard(g,pad,-2.91,3);
  finish(pad,2.91);
  if(detail)for(let t=3;t<pad.length;t+=2.6)pad.band(joint,-2.88,2.88,.015,t,t+.036);
  for(const t of [14,22,29,32]){
    for(const d of [-2.41,2.41])pole(rust,pad.at(t,d),-9,-.42,.59);
    bar(iron,pad.at(t,-2.69,-.72),pad.at(t,2.69,-.72),.51,.5);
  }
  dock.slab(3,.39,silver);
  const start=dock.knots[1],stop=dock.knots[2];
  for(const d of [-1.42,1.42]){
    guard(g,dock,d,4.82,dock.length);
    for(let j=0;j<12;j++){
      const u=mix(start,stop,j/12),v=mix(start,stop,(j+1)/12);
      const top=t=>dock.at(t,d,1.29+.92*Math.sin(Math.PI*(t-start)/(stop-start)));
      bar(silver,top(u),top(v),.141);
      bar(silver,j%2?top(u):dock.at(u,d),j%2?dock.at(v,d):top(v),.097);
    }
  }
  for(const h of [.18,.63,1.11,1.8])bar(iron,dock.at(dock.length,-1.44,h),dock.at(dock.length,1.44,h),.074);
  for(let d=-1.4;d<=1.4;d+=.35)pole(iron,dock.at(dock.length,d),0,1.82,.053);
  // The long row of piles follows the float, not the access bridge.
  const line=path([[717.87,-754.5,3.51],[713.72,-692.32,3.51]]);
  for(let i=0;i<=9;i++){
    const v=line.at(line.length*i/9,-1.81);
    g.tube(rust,v,[[-2.1,.35],[6.37,.35]],10);
    g.tube("paint #ede9dc",v,[[6.34,.36],[6.91,.025]],10);
  }
}
