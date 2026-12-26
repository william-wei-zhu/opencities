// Den Sorte Diamant, drawn in the harbour facade's frame, in metres.
// The four corners and the saw-tooth plan of the adjoining low wing are from
// OSM relation 19856927. The DHM profiles put their roofs at 26 and 9 m
// respectively, with a quay elevation of 2 m. Called by copenhagen-squares.mjs.
import { masonry } from "./masonry.mjs";

export async function diamond(save) {
  const k = masonry(), { s } = k;
  const p = (u, depth, h) => [203.5 + .837*u - .547*depth, h, 659 - .547*u - .837*depth];
  const granite = "stone #242731", seam = "metal #3c4148", sky = "glass #728e9e";
  const glass = "glass #354958", frame = "metal #a1a7aa", lead = "lead #555a61";
  const bar = (m,a,b,w) => s.bar(m,p(...a),p(...b),w);
  const rect = (a,b,c,d,z) => [p(a,c,z),p(b,c,z),p(b,d,z),p(a,d,z)];
  const slab = (m,a,b,c,d,z,h) => s.skin(m,[rect(a,b,c,d,z),rect(a,b,c,d,h)],{base:true});

  // The waterfront edge leans out over the glazed foyer. Each black volume
  // has an inclined inner cheek and a narrow, vertically recessed roof court.
  const face = z => (24-z)*.184;
  for (const sign of [-1,1]) {
    const outer = sign<0 ? 0 : 81.7, inner = z => 40.85+sign*(6.36+z*.14);
    const x = (z,t) => outer+(inner(z)-outer)*t;
    const ring = z => rect(Math.min(outer,inner(z)),Math.max(outer,inner(z)),face(z),38,z);
    s.skin(granite,[ring(3.65),ring(24)],{base:true,cap:false});
    const a=sign<0?12:63, b=a+6;
    const [l,r]=[outer,inner(24)].sort((u,v)=>u-v);
    for(const [u,v,c,d] of [[l,a,0,38],[b,r,0,38],[a,b,0,8],[a,b,29,38]]) slab(lead,u,v,c,d,23.9,24.07);
    slab("paint #688052",a,b,8,29,19.5,20.2);
    for (const u of [a,b]) s.quad(granite,p(u,8,20),p(u,29,20),p(u,29,24),p(u,8,24));
    for (const z of [6.4,10.05,13.7,17.35,21]) {
      const t=sign<0||z>19||Math.abs(z-14)<1 ? .9 : .65;
      const left = h=>Math.min(x(h,.07),x(h,t)), right = h=>Math.max(x(h,.07),x(h,t));
      const h=z+1.25, d=face(z)-.055, e=face(h)-.055;
      s.quad(glass,p(left(z),d,z),p(right(z),d,z),p(right(h),e,h),p(left(h),e,h));
      for(let j=1;j<12;j++){
        const f=.07+(t-.07)*j/12;
        bar(seam,[x(z,f),d-.02,z],[x(h,f),e-.02,h],.09);
      }
      const u = outer+sign*.046;
      const corners = [p(u,face(z)+1,z),p(u,36,z),p(u,36,h),p(u,face(h)+1,h)];
      s.quad(glass,...(sign>0?corners:corners.reverse()));
      for(let v=6;v<36;v+=2) bar(seam,[u,v,z],[u,v,h],.087);
    }
    for(let i=1;i<16;i++){
      const t=i/16;
      bar(seam,[x(3.65,t),face(3.65)-.01,3.65],[x(24,t),-.01,24],.033);
    }
    for(let h=5;h<24;h+=1.2) bar(seam,[outer,face(h)-.02,h],[inner(h),face(h)-.02,h],.035);
    bar(frame,[outer,0,24],[inner(24),0,24],.14);
    bar(seam,[outer,face(3.65),3.65],[outer,0,24],.16);
  }
  slab(glass,.65,81,5.25,37.7,-.3,3.65);
  for(let u=1;u<81;u+=2.52) bar(frame,[u,5.2,.03],[u,5.2,3.7],.11);

  // The glazed cleft opens toward the sky. A grid of structural steel
  // continues over the roof, with the low bridges crossing Christians Brygge.
  const pane = (t,h) => p(40.85+t*(6.36+.14*h),face(h)+.6,h);
  for(let i=0;i<8;i++){
    const a=i/4-1, b=a+.25;
    for(let j=0;j<12;j++){
      const z=j*2;
      s.quad((i+j)%3===0?"glass #648193":sky,pane(a,z),pane(b,z),pane(b,z+2),pane(a,z+2));
    }
    s.bar(frame,pane(a,0),pane(a,24),.108);
  }
  for(let z=0;z<=24;z+=2) s.bar(frame,pane(-1,z),pane(1,z),.125);
  slab(sky,31.12,50.58,.65,38,23.89,23.99);
  for(let i=0;i<=8;i++) bar(frame,[31.12+2.4325*i,.65,24.07],[31.12+2.4325*i,38,24.07],.12);
  for(let v=1;v<38;v+=2) bar(seam,[31.12,v,24.05],[50.58,v,24.05],.11);
  slab(glass,.55,81.1,38,39.7,0,15.2);
  for(let u=1;u<81;u+=2.4) bar(seam,[u,39.73,0],[u,39.73,15.2],.14);
  for(const [u,v,w,top,base] of [[18.55,14.2,3.6,20,16.9],[41.65,41.65,18.3,13.6,6.1],[64.3,68.1,3.6,20,16.9]]){
    const deck = z => [p(u-w/2,36,z),p(u+w/2,36,z),p(v+w/2,53.3,z),p(v-w/2,53.3,z)];
    for(const [z,h,m] of [[base,base+.46,lead],[base+.46,top-.4,sky],[top-.4,top,lead]]) s.skin(m,[deck(z),deck(h)],{base:true});
    for(const d of [-1,1]) for(let i=0;i<=9;i++){
      const t=i/9, x=u+(v-u)*t+d*w/2;
      bar(seam,[x,36+t*17.3,base],[x,36+t*17.3,top],.15);
    }
  }

  // The long white wing (Fisken) narrows along the quay.
  const fish=[[81.7,5.2],[107.4,6.3],[108.1,23.7],[112.7,22.5],[115.2,7.2],[125.8,7.9],[126.7,19.3],
    [131.3,18.1],[133,8],[143.4,8.4],[143.9,14.6],[148.3,13],[149.8,9],[173.4,10.3],[175,12.8],
    [165.1,16.9],[132.9,27.8],[104.8,34.2],[81.7,36.2]];
  const plan=fish.map(([u,v])=>p(u,v,0)), pale="paint #ded8c9";
  s.skin(pale,[plan,plan.map(([x,,z])=>[x,7.15,z])],{cap:false});
  k.lid("lead #a09f98",plan.map(([x,,z])=>[x,-z]),7.15);
  for(const [i,j] of [[0,1],[4,5],[8,9],[12,13]]){
    const [x,y]=fish[i],[a,b]=fish[j];
    for(let u=x+2;u<a-1;u+=3.2){
      const v=y+(b-y)*(u-x)/(a-x)-.08;
      s.quad(glass,p(u,v,3.9),p(u+1.68,v+.07,3.9),p(u+1.68,v+.07,5.2),p(u,v,5.2));
    }
  }
  const [x,,z]=p(41,20,0);
  await save(k,"den-sorte-diamant","r19856927","Den Sorte Diamant",[x,-z],"Black_Diamond_(library)",
    "OpenStreetMap plan, DHM profiles for roofs and suspended crossings. The glazing, inclination and joints are estimated. See https://www.kb.dk/besoeg-os/den-sorte-diamant/om-bygningen and https://dac.dk/en/magazine/places/the-black-diamond-sparkling-gem-on-the-waterfront-38.",
    ["w416721425","w421170927","w421170930"]);
}
