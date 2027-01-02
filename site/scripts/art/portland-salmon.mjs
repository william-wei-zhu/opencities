// Portland Spirit. Local s points downriver along the dock and d points out
// into the Willamette. The 2019 return tapers at the south end, toward Hawthorne.
// Metres, NAVD88. Dimensions and sources in Portland's LESSONS.md.
export function salmon(g,strip,railing){
  const {bar,pole,quad,detail,phone}=g;
  // The Salmon survey had 3.5 m water. Set the floating assembly 0.8 m
  // lower to match the Eastbank survey. Keep the apron on land fixed.
  const shore=(s,d,z)=>[423.91+.344*s+.939*d,-504.82+.939*s-.344*d,z];
  const at=(s,d,z)=>shore(s,d,z-.8);
  const white="paint #f4efe4",shadow="metal #b3b9b8",glass="glass #162e39",blue="paint #085347",
    dark="metal #073e35",cream="paint #dfdfcc",oak="metal #95745d",red="paint #983e31";
  const e=(c,a,b,w,h=w)=>bar(c,at(...a),at(...b),w,h);
  const box=(c,a,b,u,v,h,k)=>e(c,[a,(u+v)/2,(h+k)/2],[b,(u+v)/2,(h+k)/2],v-u,k-h);
  // The public route stays on the upper path. Steps lead down across the
  // projecting shelf. The gangway then runs parallel to the seawall.
  const fixed=(c,a,b,u,v,h,k)=>box(c,a,b,u,v,h+.8,k+.8);
  // Keep the entire descending run south of the projection in the
  // existing park surface. The survey gives the apron at 8.8 m and a
  // curved change in level. The tread spacing and finish are estimates.
  const teal="metal #248888",stone="stone #aca79d",landing=shore(-29.44,.51,8.84);
  strip(g,[shore(-29.44,-6.4,10.45),shore(-29.44,-3.68,10.4),
    shore(-29.44,-.78,8.84),landing],2.62,{stairs:true});
  fixed("concrete #91887a",-36,-21,-4.88,1.75,2.12,8.784);
  // Two arcs with a wide intermediate tread. Preserve the upper walk
  // and a clear aisle across the lower terrace to the gangway.
  for(const [a,b,run,bow] of [[-36,-30.75,-3.25,.33],[-28.13,-27.86,-3.66,.02],[-22.95,-21,-3.84,.13]]){
    const span=b-a, rows=detail?9:5;
    const P=(t,k,z)=>shore(a+t*span,run+bow*4*t*(1-t)+2.7*k/rows+(k>rows/2?.37:0),z);
    const panels=Math.max(1,Math.round(span/.59));
    for(let j=0;j<panels;j++){
      const u=j/panels,v=(j+1)/panels;
      quad(stone,shore(a+span*u,-3.95,10.39),shore(a+span*v,-3.95,10.39),P(v,0,10.39),P(u,0,10.39));
      for(let k=0;k<rows;k++){
        const h=10.39-1.55*k/rows,z=10.39-1.55*(k+1)/rows;
        quad("concrete #86847d",P(u,k,h),P(v,k,h),P(v,k,z),P(u,k,z));
        quad(stone,P(u,k,z),P(v,k,z),P(v,k+1,z),P(u,k+1,z));
      }
    }
  }
  // Close the edge beneath the projecting corner of the park.
  const corner=[[-27.86,-4.05],[-27.86,-2.75],[-27.26,-2.29],[-23.16,-.35],[-22.95,-4.2]];
  for(let i=1;i<corner.length;i++){
    const a=corner[i-1],b=corner[i];
    quad("concrete #9e978b",shore(...a,10.37),shore(...b,10.37),shore(...b,8.74),shore(...a,8.74));
    bar(teal,shore(...a,11.39),shore(...b,11.39),.088);
    for(let j=0;j<4;j++)pole(teal,g.lerp(shore(...a,10.31),shore(...b,10.31),j/4),0,1.1,.064);
  }
  for(const s of [-30.74,-28.14]){
    bar(teal,shore(s,-3.68,11.35),shore(s,-.78,9.8),.077);
    for(const [d,z] of [[-3.68,10.4],[-.78,8.84]])pole(teal,shore(s,d,z),-.05,1,.067);
  }
  fixed("stone #bcb6a5",-36,-21,1.65,1.82,8.54,8.86);
  for(const h of [9.03,9.72,9.95])bar(teal,shore(-36,1.6,h),shore(-21,1.6,h),.084);
  for(let s=-36;s<=-21;s+=2.5){
    pole(teal,shore(s,1.6,8.78),0,1.2,.12);
    if(s===-36||s===-21)pole(stone,shore(s,1.6,8.78),0,1.2,.38);
  }
  if(detail)for(let i=0;i<30;i++)for(const z of [9.03,9.71]){
    const t=-36+i*.5;
    bar(teal,shore(t,1.6,z),shore(t+.5,1.6,18.74-z),.036);
  }
  // Finish the descent before the float. The level runout starts a
  // metre short of its south edge so both wheels stay on the landing
  // when travelling along the pontoon. Keep the original plan line.
  const south=-7.44, toe=south-1, offset=s=>.51-.16*(s+21)/19.75;
  const slope=strip(g,[landing,shore(-21,.51,8.84),at(toe,offset(toe),3.99),
    at(-1.25,.35,3.99),at(.65,.35,3.99)],2.02,{material:shadow});
  const head=slope.knots[1];
  for(const d of [-.95,.95]){
    for(const h of [.16,.42,.72,1.07])slope.rail(teal,d,h,.063,.074,head,slope.length-1.01);
    slope.rail("wood #725943",d,1.14,.096,.058,head,slope.length-1.01);
    for(let i=head;i<slope.length-1.1;i+=1.45){
      const j=Math.min(i+1.45,slope.length-1.01);
      pole(teal,slope.at(i,d),-.04,1.12,.093);
      bar(teal,slope.at(i,d,.14),slope.at(j,d,1.03),.072);
    }
  }
  if(detail)for(let t=head+.33;t<slope.length-2;t+=.26)
    bar("metal #7e8d90",slope.at(t,-.88,.012),slope.at(t,.88,.012),.034,.021);
  strip(g,[at(south,1.49,3.95),at(7.58,1.49,3.95)],5.58,{material:"concrete #a5a39b",slab:.7});
  // Keep the plate low across the float. Rise over the gap to
  // clear the gunwale, then meet the existing cabin threshold.
  strip(g,[at(.65,.35,3.99),at(.65,4.28,4.06),at(.65,5.01,5.12),
    at(.65,5.43,5.045)],2,{rails:[-1,1],ends:.93,slab:.14});
  for(const q of [-5.7,5.7]){
    for(const k of [-1,1])e(teal,[q+k*1.09,-.96,3.99],[q+k*.17,-.96,9.57],.18);
    e(teal,[q-.29,-.96,9.6],[q+.29,-.96,9.6],.19);
  }
  for(const s of [-7,7]){
    pole(dark,at(s,3.78,3),0,5.65,.4);
    pole(white,at(s,3.78,8.65),0,.27,.42);
    // Return the low south guards to the gangway sides, leaving the
    // full width of the landing open between the two rails.
    const spans=s<0?[[-.95,offset(s)-.95],[offset(s)+.95,3.4]]:[[-.95,3.4]];
    for(const [a,b] of spans)for(const h of [.18,.4])e(shadow,[s,a,3.95+h],[s,b,3.95+h],.093);
  }
  box("paint #e6e0d0",4.28,6.97,0,2.54,3.97,6.06);
  box(blue,4.05,7.2,-.15,2.69,6.06,6.28);
  box(glass,4.24,4.27,.27,2.31,4.91,5.91);
  // The 150-foot overall length includes the stem and stern platforms.
  // At z=3.5 the waterline is 128 feet long. Maximum beam is 36 feet.
  const beam=5.4864, center=10.58;
  const point=(s,d,h)=>at(s,d+center,h);
  const board=(c,a,b,u,v,h,k)=>box(c,a,b,u+center,v+center,h,k);
  function ring(a,b,w,h){
    const r=[[a,0],[a+2.6,w*.45],[a+6.6,w*.87],[a+10.2,w],[b-1.5,w],[b,w*.91]];
    return [...r,...r.slice(1).reverse().map(([s,d])=>[s,-d])].map(([s,d])=>point(s,d,h));
  }
  function skin(c,p,q,roof=false){
    for(let j=0;j<p.length;j++){
      const k=(j+1)%p.length;
      quad(c,p[j],p[k],q[k],q[j]);
    }
    if(roof)for(let j=1;j<q.length-1;j++)g.tri(c,q[0],q[j],q[j+1]);
  }
  const low=ring(-21.08,17.9344,5.09,3.5),stripe=ring(-21.38,18.22,5.26,3.98),top=ring(-24.78,19.7,beam,5.03);
  skin(dark,ring(-19.4,16.5,4.65,2.52),low);
  skin(blue,low,stripe);
  skin(white,stripe,ring(-22.14,18.55,5.37,4.53));
  skin(dark,ring(-22.14,18.55,5.37,4.53),top,true);
  board(white,19.1,20.94,-4.8,4.8,4.73,4.97);
  const rim=(p,c,w)=>p.forEach((a,i)=>bar(c,a,p[(i+1)%p.length],w));
  rim(top,dark,.145);
  // Leave the shoreside gate in line with the boarding plate.
  const fence=ring(-24.7,20.94,5.36,6.03);
  fence.splice(8,0,point(1.7,-5.36,6.03),point(-.4,-5.36,6.03));
  for(let i=0;i<fence.length;i++){
    if(i===8)continue;
    const a=fence[i],b=fence[(i+1)%fence.length];
    bar(white,a,b,.074);
    if(detail||phone){
      bar(shadow,g.plus(a,-.49),g.plus(b,-.49),.044);
      const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.8);
      for(let j=0;j<n;j++)pole(white,g.lerp(a,b,j/n),-1,0,.058);
      if(i===7)pole(white,b,-1,0,.058);
    }
  }
  // Tapered saloons with a raked front screen. Keep the window openings
  // in the same sloping plane as the belt so they read from either bank.
  function cabin(a,b,w,h,H,rake,panes,sideCount,coat){
    const front=(d,z,offset=0)=>point(a+z*rake-offset,d,h+z);
    const c=(z)=>[[a+z*rake,-w*.74],[a+z*rake,w*.74],[a+2.08,w],[b,w],[b,-w],[a+2.08,-w]].map(([x,d])=>point(x,d,h+z));
    const foot=H*.2,head=H*.83;
    skin(white,c(0),c(foot));skin(coat,c(foot),c(head));skin(white,c(head),c(H),true);
    for(let i=0;i<panes;i++){
      const d=-w*.69+1.38*w*i/panes,u=d+1.38*w/panes-.17;
      const frame=[front(d,foot+.12,.043),front(u,foot+.12,.043),front(u,head-.13,.043),front(d,head-.13,.043)];
      quad(glass,...frame);if(detail||phone)rim(frame,shadow,.062);
    }
    for(const k of [-1,1]){
      const d=k*w,n=detail||phone?sideCount:1;
      for(let i=0;i<n;i++){
        const u=a+2.32+i*(b-a-2.68)/n,v=a+2.32+(i+1)*(b-a-2.68)/n-.111;
        if(h<6 && u<.65 && v>-.33)continue;
        const panel=[point(u+.055,d+k*.038,h+foot+.047),point(v,d+k*.038,h+foot+.047),
          point(v-.09,d+k*.038,h+head-.055),point(u+.13,d+k*.038,h+head-.055)];
        quad(glass,...panel);
        if(detail)rim(panel,"metal #9aa9a5",.036);
      }
      if(h<6){
        board(blue,-.33,1.63,d-.059,d+.059,h,h+2.18);
        board(glass,.43,.96,d-.078,d+.078,h+1.02,h+1.79);
      }
    }
    board(white,a-.14,b+.42,-w-.19,w+.19,h+H-.02,h+H+.16);
  }
  cabin(-19.45,18.72,5.03,5.035,2.66,.49,3,26,dark);
  cabin(-17.89,15.45,4.54,7.85,2.68,.45,3,24,blue);
  // Promenade outside the upper cabin, open foredeck and mast.
  board(white,-20.5,19.15,-5.22,5.22,7.65,7.85);
  board(cream,-16.64,17.85,-4.92,4.92,10.68,10.74);
  cabin(-15.99,-10.28,3.05,10.74,2.23,-.11,5,3,white);
  board(white,-16.68,6.04,-4.85,4.85,12.96,13.16);
  board(cream,-16.64,5.98,-4.81,4.81,12.86,12.96);
  const bring=(c,s,d,z,u,v,h,w)=>bar(c,point(s,d,z),point(u,v,h),w);
  for(const k of [-1,1]){
    for(const [z,d,a,b] of [[7.84,5.14,-20.4,19.14],[10.72,4.83,-16.45,17.8]]){
      for(const j of [.34,.68,1.04])bring(white,a,k*d,z+j,b,k*d,z+j,.059);
      for(let t=a;t<b;t+=1.8)pole(white,point(t,k*d,z),0,1.05,.058);
      bring(white,a,k*d,z+1.04,a-1,k*d*.76,z+1.04,.06);
    }
    for(const t of [-12,-3.9,4.1])bring(white,t,k*4.62,10.69,t+1.14,k*4.62,12.97,.235);
    bring(white,16.67,k*4.65,7.8,15.06,k*4.65,10.67,.23);
    bring(white,-21.4,0,8.87,-21.4,k*3.9,8.87,.07);
    if(detail){
      for(let j=0;j<9;j++){
        const a=j*Math.PI*2/9,b=(j+1)*Math.PI*2/9;
        bring(j%3===0?white:"paint #e58532",-15+.32*Math.sin(a),k*5.17,8.44+.32*Math.cos(a),
          -15+.32*Math.sin(b),k*5.17,8.44+.32*Math.cos(b),.082);
      }
    }
  }
  for(let i=0;i<14;i++)board(shadow,15.31+i*.275,15.6+i*.275,-4,-2.8,10.66-i*.206,10.76-i*.206);
  for(const d of [-4,-2.8])bring(white,15.31,d,11.75,19.16,d,8.87,.067);
  board(white,6.96,9.19,-1.65,1.65,10.71,12.55);
  board(blue,7.01,9.12,-1.67,1.67,11.63,11.84);
  pole(white,point(-10.31,0,13.05),0,2.44,.15);
  bring(white,-10.31,-1.64,14.54,-10.31,1.64,14.54,.098);
  pole(white,point(-22.45,0,5.02),0,2.87,.068);
  for(const k of [-1,1]){
    pole(white,point(-10.31,k*1.23,14.56),0,.66,.064);
    g.tube(cream,point(-10.31,k*1.23,14.55),[[0,.18],[.25,.19],[.3,.09]],8);
  }
  if(detail||phone)for(let i=0;i<15;i++){
    const lamp=t=>point(-10.31+t*1.68,0,15.42-t*.23-.76*Math.sin(Math.PI*t/15));
    bar(shadow,lamp(i),lamp(i+1),.026);
    if(detail)pole("lamp #ffe1a3",lamp(i+1),-.108,-.018,.086);
  }
  pole(white,point(14.89,0,10.73),0,1.28,.07);
  for(const k of [-1,1]){
    bar(oak,at(k*7,3.76,5.3),point(k*15,-5.04,5.43),.083);
    bar(oak,at(k*7,3.76,5.3),point(k*3,-5.04,5.29),.074);
  }
}
