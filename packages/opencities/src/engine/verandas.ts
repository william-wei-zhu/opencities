import * as THREE from "three";
import { porchLighting, porchShadows } from "./porch-shadows.ts";
import { foliage } from "./courtyard-plants.ts";
import type { Post } from "./explore/things.ts";
import { footing, type Ground } from "./hills.ts";

// Illustrative exterior details on anonymous footprints. Dimensions in metres.
const Render = 0, Brick = 1, Stone = 2, Wood = 3, Iron = 4, Tile = 5, Light = 6, Leaf = 7, Screen = 8, Glass = 9, Slab = 10;
const ivory = 0xede7da, basalt = 0x494740, iron = 0x303639, clay = 0xa55b42;

// A stable mix of both coordinates avoids runs of identical neighbours on a grid.
export function facadeSeed(a:number,b:number) {
  let v = Math.imul(Math.round(a*4),73856093) ^ Math.imul(Math.round(b*4),19349663);
  v = Math.imul(v^(v>>>16),0x85ebca6b);
  v = Math.imul(v^(v>>>13),0xc2b2ae35);
  return (v^(v>>>16))>>>0;
}

function archHead() {
  const outline = new THREE.Shape();
  outline.moveTo(-.5,.5);
  outline.lineTo(-.5,-.5);
  outline.absellipse(0,-.5,.5,.71,Math.PI,0,true);
  outline.lineTo(.5,.5);
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false,curveSegments:10}).translate(0,0,-.5);
}

function finishes(uniforms: THREE.ShaderMaterial["uniforms"]) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 finish;
      varying float roomLight;
      varying vec3 tint, surface, world, face, local, unit;
      void main() {
        mat3 orient = mat3(instanceMatrix);
        vec3 size = vec3(length(orient[0]),length(orient[1]),length(orient[2]));
        surface = finish;
        // Evaluate once per vertex. Hashing interpolated coordinates thousands
        // of metres from the origin produced speckled light within a single pane.
        vec2 centre = instanceMatrix[3].xz + floor(instanceMatrix[3].y)*.37;
        roomLight = fract(sin(dot(centre,vec2(.372,.713)))*137.1);
        tint = instanceColor;
        world = (instanceMatrix * vec4(position,1.)).xyz;
        unit = position;
        local = position * size;
        face = normalize(orient * (normal / (size*size)));
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uGround, uSun;
      uniform float uNight;
      varying float roomLight;
      ${porchLighting}
      varying vec3 tint, surface, world, face, local, unit;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float grain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 n = normalize(face), color = tint;
        vec2 p = abs(n.y) > .65 ? local.xz : vec2(local.x+local.z,local.y);
        bool upright = surface.x > 10.5;
        float kind = upright ? 3. : surface.x, lit = max(dot(n,uSun),0.);
        float px = max(length(dFdx(p)),length(dFdy(p)));
        float crisp = 1.-smoothstep(.016,.055,px);
        float speck = (grain(p*63.)-.5)*crisp;
        if (kind > 9.5) {
          // Honed slab cladding, broken by fine seams and mineral veins.
          vec2 q = p*vec2(.82,1.8);
          float strata = grain(p*vec2(1.4,6.)+grain(p*3.)*.53);
          float vein = smoothstep(.6,.87,strata+speck*.14);
          vec2 seam = abs(fract(q)-.5);
          color *= .85+.18*strata+.11*speck+.15*vein+.095*hash(floor(q));
          color *= 1.-.31*crisp*smoothstep(.49-px,.5,max(seam.x,seam.y));
        } else if (kind > 8.5) {
          vec3 view = normalize(cameraPosition-world);
          vec3 ray = reflect(-view,n);
          float sky = smoothstep(-.08,.25,ray.y+.08*grain(ray.xz*12.));
          float curtain = smoothstep(.21,.32,abs(unit.x)+.05*unit.y);
          float fold = .5+.5*sin(p.x*43.+sin(p.x*15.));
          color *= .42+.64*sky;
          color += (.032+.21*sky)*vec3(.72,.84,1.)*grain(ray.xz*4.+ray.y*3.);
          color += vec3(.24,.20,.16)*curtain*(.28+.41*fold*crisp);
          // Uneven horizon, highlights on folds and darker window reveals.
          float treeLine=.065+.15*grain(vec2(24.*(ray.x+ray.z),.7))+.035*grain(ray.xz*83.);
          float reflection=smoothstep(treeLine-.015,treeLine+.025,ray.y);
          color=mix(color,vec3(.46,.59,.68),.27*reflection);
          color*=.76+.24*reflection;
          color *= .62+.38*smoothstep(0.,.13,.5-abs(unit.x));
          color *= 1.-.36*smoothstep(.23,.5,unit.y);
          color += uNight*vec3(.32,.19,.065)*(.35+curtain);
        } else if (kind < 2.5 || kind > 7.5 || abs(kind-5.) < .1) {
          float runoff = grain(p*vec2(9.,.68)+world.xz*.1);
          color *= .953+.106*speck+.081*(grain(p*4.)-.5)+.092*runoff;
          color *= 1.-.23*smoothstep(.30,.5,unit.y)*(1.-runoff);
          if (kind > .5) {
            bool brick = kind < 1.5 || kind > 7.5;
            vec2 block = brick ? vec2(.235,.085) : kind < 2.5 ? vec2(.60,.235) : vec2(.38,.38);
            vec2 q = p / block;
            if (kind < 2.5 || kind > 7.5) q.x += mod(floor(q.y),2.)*.5;
            vec2 uv = abs(fract(q)-.5);
            vec2 gap = (.5-uv)*block;
            float joint = 1.-smoothstep(.001,.006+px,min(gap.x,gap.y));
            color *= 1.+(hash(floor(q))-.5)*(brick?.32:.17);
            color *= 1.+crisp*.2*(fract(q.y)-.5);
            color = mix(color,brick?vec3(.56,.46,.39):color*.48,joint*crisp*.78);
            if (kind > 7.5 && uv.x < .225 && uv.y < .237) discard;
          }
        } else if (kind < 3.5) {
          if (upright) p = p.yx;
          float phase = grain(p*vec2(.82,5.)+world.zz)*5.;
          color *= 1.+.19*sin(phase+p.y*148.)*crisp+.39*(grain(p*vec2(1.5,38.))-.5);
        } else if (kind < 4.5) {
          float edge=max(abs(unit.x),abs(unit.y));
          color*=.91+.18*grain(p*3.)+.13*speck;
          color+=.068*smoothstep(.45,.5,edge)*crisp;
          color += .11*pow(max(0.,dot(normalize(cameraPosition-world),reflect(-uSun,n))),18.);
        } else if (kind > 6.5) {
          color *= .80+.52*unit.y+.27*grain(p*13.)+.16*speck;
        }
        // Recess depth and contact at the base are local to each part.
        float occlusion = mix(.48,1.,smoothstep(-.12,1.15,world.y-surface.z));
        if(kind<3.5 && abs(n.y)<.7){
          float patina=grain(world.xz*3.1+vec2(world.y*.5,0.));
          float splash=1.-smoothstep(.06,.49+.27*patina,world.y-surface.z);
          color*=1.-vec3(.22,.27,.32)*splash*(.65+.6*patina);
          color*=.95+.12*grain(p*vec2(1.9,.75)+world.xz*.07);
        }
        vec3 c = color * uGround * (.68+.16*n.y+.42*lit) * surface.y * occlusion;
        float shadow=porchShadow(world+n*.03);
        c *= 1.-vec3(.43,.39,.32)*shadow;
        c += color*lampLight(world,n,uNight)*surface.y*.62;
        if(kind==9.){
          // Leave some upstairs windows dark as daylight falls.
          float room=roomLight;
          c+=vec3(.76,.475,.198)*uNight*mix(.012,.38,smoothstep(.52,.57,room))*(1.-.57*abs(unit.y));
        }
        if (abs(kind-6.)<.1) c += uNight*vec3(.99,.76,.38);
        gl_FragColor = vec4(c,1.);
      }`
  });
}

export type Pavement = { floor(x:number, base:number, z:number):number };

// Sample the same geometry that is visible under the gate, including raised kerbs.
export function verandas(scene: THREE.Scene, ground: Ground, uniforms: THREE.ShaderMaterial["uniforms"], pavement: Pavement, small: boolean) {
  const limit = small ? 10 : 24;
  const shader = finishes(uniforms);
  const batch = (shape: THREE.BufferGeometry, desktop: number) => {
    const capacity = Math.ceil(desktop * limit / 24);
    const mesh = new THREE.InstancedMesh(shape, shader, capacity);
    const finish = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    shape.setAttribute("finish", finish);
    mesh.setColorAt(0, new THREE.Color());
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, finish, capacity };
  };
  const boxes = batch(new THREE.BoxGeometry(),10080);
  const rounds = batch(new THREE.CylinderGeometry(.5,.5,1,24),320);
  const leaves = batch(new THREE.SphereGeometry(.5,6,4),3456);
  const arches = batch(archHead(),144);
  const crowns = batch(foliage(),816);
  const batches = [boxes,rounds,leaves,arches,crowns];
  const shadows=porchShadows(batches.map(b=>b.mesh),uniforms);
  const frame = new THREE.Object3D(), tint = new THREE.Color();

  function house(row:number[], posts:Post[]) {
    const [a,b,n,e,h,top,depthLimit] = row, ring=row.slice(7);
    const compact=depthLimit<4, scale=compact?1:depthLimit/5.9;
    const angle = Math.atan2(n,-e);
    const level = (u:number,v:number) => {
      const x=a-e*u+n*v*scale, z=-b-n*u-e*v*scale, base=ground(x,z);
      return v>0 && pavement ? pavement.floor(x,base,z) : base;
    };
    const floor = level(0,0);
    // Match the native building mesh, including its one-metre parapet.
    const corners = [];
    for(let i=0;i<ring.length;i+=2) corners.push(new THREE.Vector2(ring[i],ring[i+1]));
    const {foot,rise: terrainRise} = footing(ground,corners);
    const height = top+terrainRise;
    const deck = foot+height-floor-(height>7?1:0);
    const roof = foot+height-floor-.65;
    const slab = THREE.MathUtils.clamp(roof/2,2.82,3.65);
    const seed = facadeSeed(a,b);
    const form = (seed>>>9)%6;
    const arcade = form===4, screen = form===1, pergola = form===2;
    const enclosed = form===0 || form===5;
    const accent = [0x43484a,0x853e2a,0x706053,0x9a5a40,0xbb996e,0x555755][form];
    const plaster = [ivory,0xdacfb9,0xc8c1ac,0xe8d6be][(seed>>>5)%4];
    const metal = [0x2d4845,0x403d39,0x303537,0x372b25][(seed>>>15)%4];
    const rock = screen ? clay : arcade ? 0xd9c8af : accent;
    const finish = screen ? Brick : arcade ? Stone : Slab;
    const wood = [0x844c32,0x68422f,0x96603f,0x784327][seed%4];
    const side = (seed>>>22)%2 ? 1 : -1;

    // Width axis points along the street. Positive depth points outward.
    function part(x:number,z:number,y:number,w:number,d:number,t:number,color:number,kind=Render,shade=1,group=boxes,lean=0,spin=0) {
      if (group.mesh.count>=group.capacity) return;
      frame.rotation.set(0,angle,0);
      frame.position.set(a,floor+y,-b);
      frame.translateX(x*side).translateZ(z>0?z*scale:z);
      frame.rotateY(spin);
      frame.rotateZ(lean);
      frame.scale.set(w,t,z>0?d*scale:d);
      frame.updateMatrix();
      const i=group.mesh.count++;
      group.mesh.setMatrixAt(i,frame.matrix);
      group.mesh.setColorAt(i,tint.setHex(color,THREE.LinearSRGBColorSpace));
      // Choose the direction once per board, so the grain runs through its centre.
      group.finish.setXYZ(i,kind===Wood && t>w && t>d ? 11 : kind,shade,floor);
    }
    const pier = 2.12-h;
    const gate = (seed>>>11)%4;
    const spot = (u:number,v:number) => ({x:a-e*u*side+n*v*scale,z:-b-n*u*side-e*v*scale});
    // The collision grid searches neighboring cells. Split long wall segments
    // and use the same mirroring and shortening as the actual gate geometry.
    function rail(left:number,right:number,z:number) {
      for(let u=left;u<right;u+=3) posts.push({...spot(u,z),to:spot(Math.min(right,u+3),z),r:.1,tall:2});
    }
    if(compact) rail(-h,h,.31);
    else {
      for(const u of [-h,h]) posts.push({...spot(u,0),to:spot(u,5.43),r:.1,tall:1.6});
      if(gate===2) {
        rail(-h,pier-1.1,5.43);
        rail(pier+1.65,h,5.43);
        for(const u of [pier-1.8,pier+1.8]) posts.push({...spot(u,0),to:spot(u,5.43),r:.16,tall:2.6});
        rail(pier-1.8,pier+1.8,.2);
      } else rail(-h,h,5.43);
    }
    const streetLevel=(u:number,v=5.5)=>level(u*side,v)-floor;
    const baseLine=Array.from({length:13},(_,i)=>streetLevel(h*(i/6-1)));
    const low = Math.min(0,...baseLine,streetLevel(-h,.1),streetLevel(h,.1))-.45;
    const edge = Math.max(...baseLine.slice(Math.min(11,Math.floor(4.2*6/h)),12));
    const far = Math.max(...baseLine);
    const lip = slab+.16;
    const roofLine = Math.max(roof+.44,lip+2.25);
    const dark = 0x182128;
    const green=[0x47672a,0x617739,0x324f2d,0x627337][(seed>>>8)%4];
    const blossom=[0xad2156,0xe15b3a,0xf4d9af,0xbf2865][(seed>>>12)%4];
    // On a narrow setback use a shallow entrance and reveal rather than
    // squeezing a drive or a rooftop tank into an unchecked area.
    function infill() {
      const deep=depthLimit>1.5, projection=deep?1.38:depthLimit*.74;
      const faces=Math.max(2,Math.round(2*h/3.65)), pitch=2*h/faces;
      const mid=roofLine-slab, lower=streetLevel(-h+pitch/2,.36);
      const cladding=screen||form===3;
      const wall=cladding?clay:plaster, material=cladding?Brick:Render;
      const bottom=Math.min(lower,streetLevel(0,.25),streetLevel(h,.25))-.37;
      part(0,.09,(bottom+roofLine)/2,2*h,.18,roofLine-bottom,wall,material);
      part(0,.19,bottom+.37,2*h,.13,.74,basalt,Stone);
      for(const y of [slab,roofLine]) {
        part(0,projection/2,y,2*h+.04,projection,.19,ivory);
        part(0,projection-.06,y-.13,2*h,.12,.07,metal,Iron);
      }
      const balcony=(seed>>>3)%faces;
      for(let i=0;i<faces;i++) {
        const u=-h+pitch*(i+.5);
        const projected=deep && i===balcony;
        const front=projected?.31:.24;
        if(i===0){
          const height=Math.max(1.8,slab-lower-.34);
          part(u,.235,lower+height/2,pitch*.8,.108,height,metal,Iron);
          for(let j=0;j<11;j++)part(u,.303,lower+height*(j+.5)/11,pitch*.74,.049,height/11-.023,wood,Wood);
          for(const s of [-1,1]){
            part(u+s*.09,.36,lower+1.02,.043,.057,.42,0xc9ad75,Iron);
            part(u+s*pitch*.43,.29,lower+1.97,.11,.16,.24,0xffe8bf,Light);
          }
          part(u,.22,lower+.024,pitch*.86,.41,.16,0x918980,Stone);
        } else {
          windowBay(u,.24,slab*.58,pitch*.62,slab*.5,3);
          if(screen||arcade)for(let j=0;j<8;j++)part(u+pitch*(j-3.5)*.078,.406,slab*.58,.027,.04,slab*.54,metal,Iron);
        }
        windowBay(u,front,slab+mid*.52,pitch*(projected?.81:.66),mid*(projected?.79:.58),3);
        if(projected){
          const x=u-pitch*.45;
          part(x,.7,slab+mid/2,.17,1.39,mid,rock,finish);
          if(screen)part(x+pitch*.21,1.22,slab+mid/2,pitch*.41,.15,mid,clay,Screen);
          if(arcade)part(u,1.23,roofLine-.42,pitch-.16,.2,.8,plaster,Render,1,arches);
          for(const y of [.18,1.1])part(u,1.32,slab+y,pitch,.075,.076,metal,Iron);
          for(let j=0;j<17;j++)part(u+(j-8)*pitch/17,1.32,slab+.62,.033,.04,.91,metal,Iron);
        } else if(pergola||form===5){
          for(let j=0;j<4;j++)part(u-pitch*.39+j*.115,projection-.065,slab+mid/2,.065,.13,mid,wood,Wood);
        }
        part(u+pitch*.46,.23,roofLine*.5,.15,.17,roofLine,rock,finish);
      }
      if(deep){
        const x=h-.52, y=streetLevel(x,.82);
        part(x,.82,y+.18,.63,.53,.49,clay);
        shrub(x,.82,y+.41,1.03,2);
      }
    }
    if(compact) {
      infill();
      return;
    }
    // The recessed drive, soffit and back door are within the screened forecourt.
    // Fit the crossfall in local, unmirrored coordinates. The two wheel
    // tracks can be several centimetres apart in elevation on a hillside.
    const drive = (u:number,v:number)=>level(pier*side+u,v)-floor;
    for (let i=0;i<15;i++) {
      const z=.19+.38*i, left=drive(-1.925,z), right=drive(1.925,z);
      const tilt=Math.atan2(right-left,3.85);
      const y=Math.max((left+right)/2,drive(0,z))+.071;
      part(pier,z,y-.19,3.85,.382,.38,0xafaa9f,Tile,.58+.42*i/14,boxes,tilt);
    }
    part(pier,.09,slab/2,3.8,.18,slab,basalt,Iron,.46);
    for(let i=0;i<16;i++) part(pier,.193,(i+.5)*slab/16,3.44,.048,slab/16-.018,wood,Wood,.58);
    part(pier,2.28,slab,4.16,4.59,.31,ivory);
    part(pier,2.26,slab-.19,3.82,4.36,.085,wood,Wood,.68);
    part(pier,4.59,slab-.1,4.19,.065,.072,basalt,Iron);
    for(const s of [-1,1]){
      const u=pier+s*1.8;
      part(u,4.02,(low+slab)/2,.37,.55,slab-low,rock,finish);
      part(u,4.02,.19,.425,.60,.68,basalt,Stone);
      part(u,3.84,slab-.36,.43,.85,.44,ivory);
      part(pier+s*1.08,3.88,slab-.24,.18,.18,.047,0xffebc4,Light,1,rounds);
      part(pier+s*1.96,2.24,lip+.45,.13,4.44,.9,ivory);
      part(pier+s*1.96,2.24,lip+.92,.18,4.48,.07,basalt,Iron);
      part(s*(h-.15),2.72,(1.6+far+low)/2,.16,5.43,1.6+far-low,ivory);
    }
    const rise = roofLine-lip, middle = lip+rise/2;
    const span = 2*h-4.28, bay = 2.07;
    function windowBay(u:number,z:number,y:number,w:number,t:number,panes:number) {
      part(u,z,y,w,.09,t,dark,Iron,.62);
      part(u,z+.06,y,w-.13,.04,t-.13,[0x344654,0x364346,0x263546,0x343b40][(seed>>>24)%4],Glass);
      for(let i=1;i<panes;i++)part(u+w*(i/panes-.5),z+.1,y,.046,.076,t,iron,Iron);
      part(u,z+.1,y+t*.24,w,.055,.042,iron,Iron);
      part(u,z+.12,y-t/2,w+.12,.28,.082,basalt,Slab);
      // Projecting drip edge over the glass, independent of the parapet.
      const awning=compact?.25:form===3?.6:.38;
      part(u,z+awning/2,y+t/2+.05,w+.16,awning,.105,form===3?rock:plaster,Render);
      if(!compact && w>2.3 && t>1.55 && y>slab && (seed>>>4)%3===0){
        for(let j=0;j<4;j++)part(u,z+.18,y+t/2-.08-j*.105,w,.13,.052,wood,Wood,.82);
      }
    }
    function arcadeRow(u:number,z:number,w:number,count:number) {
      const step = (w-.28)/count, crown = Math.min(.91,step*.42);
      for(let i=0;i<=count;i++){
        const x = u+(i-count/2)*step;
        part(x,z,middle,.24,.31,rise,plaster);
        for(const y of [lip+.17,roofLine-crown]) {
          part(x,z,y,.34,.4,.14,ivory);
          part(x,z,y+.096,.39,.45,.055,rock,Stone);
        }
        if(i<count)part(x+step/2,z,roofLine-crown/2,step-.22,.31,crown,plaster,Render,1,arches);
      }
    }
    // Move the glazing behind deep reveals. The original footprint remains intact.
    const push = [1.44,.67,.48,1.82,.35,1.25][form];
    part(bay,.14,slab/2,span,.28,slab,plaster,Render,.71);
    windowBay(bay,.33,slab*.58,span*.73,slab*.59,Math.round(span/1.5));
    part(bay,push/2,middle,span,push,rise,arcade?0x947962:plaster,Render,.78);
    const bays = arcade ? Math.max(2,Math.round(span/2.6)) : screen || form===5 ? 2 : 1;
    const baySize = span/bays;
    for(let i=0;i<bays;i++) {
      const u = bay+(i+.5-bays/2)*baySize;
      const tall = (form===3?.43:arcade?.76:.66)*rise;
      windowBay(u,push+.05,middle,baySize*(bays===1?.78:.69),tall,Math.ceil(baySize/1.55));
      if(screen || form===5) {
        const fins = Math.min(6,Math.floor(baySize/.44));
        for(let j=0;j<fins;j++)part(u-baySize*.42+j*.135,push+.31,middle,.071,.32,rise,
          screen?clay:wood,screen?Brick:Wood);
      }
    }
    const shade = arcade?1.67:push+(pergola?.99:.62);
    part(bay,shade/2,slab,span+.05,shade,.3,arcade?plaster:rock,finish);
    part(bay,shade/2,roofLine,span+.09,shade,.22,plaster);
    part(bay,shade-.17,roofLine-.18,span,.32,.124,wood,Wood,.66);
    if(arcade) {
      arcadeRow(bay,shade-.22,span,bays);
      part(bay,shade-.21,lip+.36,span,.24,.72,plaster);
      part(bay,shade-.21,lip+.75,span,.31,.085,rock,Stone);
      part(bay,shade-.19,roofLine+.24,span+.11,.49,.29,rock,Stone);
    } else {
      const tower = form===3 || form===5;
      const w = tower ? span*.22 : .31, height = rise+(tower?.86:.27);
      part(bay+span/2-w/2,push+.3,lip+height/2,w,.57,height,rock,finish);
      if(tower)for(let i=0;i<3;i++)part(bay+span/2-w*.5+(i-1)*.147,push+.6,middle,.055,.041,rise*.7,iron,Iron);
      if(screen)part(bay,shade-.12,roofLine+.29,span,.22,.42,clay,Screen);
      if(form===3)part(bay,shade-.1,lip+.32,span,.22,.69,clay,Brick);
    }

    // A covered room, open terrace, screened balcony or colonnade over the drive.
    const depth = pergola ? 1.27 : form===3 ? 2.15 : 4.57;
    part(pier,depth/2,roofLine,4.19,depth,.28,plaster);
    part(pier,depth/2,roofLine-.18,3.91,depth-.13,.08,wood,Wood,.7);
    if(enclosed){
      const z = form===5 ? 2.89 : 3.83;
      part(pier,z/2,middle,4.02,z,rise,rock,Slab,.72);
      windowBay(pier,z+.05,middle,3.65,rise*.81,3);
      for(const s of [-1,1])part(pier+s*1.91,4.12,middle,.32,.91,rise,plaster);
      if(form===5)for(let i=0;i<8;i++)part(pier-1.61+i*.16,4.13,middle,.09,.56,rise,wood,Wood);
    } else {
      windowBay(pier,.12,middle,3.49,rise*.83,3);
      if(arcade)arcadeRow(pier,4.19,4.07,2);
      if(screen) {
        part(pier-1.21,4.24,middle,1.57,.21,rise,clay,Screen);
        part(pier+1.86,4.24,middle,.27,.36,rise,clay,Brick);
        part(pier-1.92,2.15,middle,.22,4.26,rise,clay,Brick);
      }
      if(pergola){
        for(const s of [-1,1])part(pier+s*1.87,4.16,middle,.18,.21,rise,metal,Iron);
        part(pier,4.17,roofLine,4.16,.24,.26,metal,Iron);
        for(let i=0;i<11;i++)part(pier-1.93+i*.386,2.9,roofLine+.18,.145,3.49,.21,wood,Wood);
      }
    }
    if(enclosed || form===3) {
      part(pier,4.43,lip+.42,4.07,.21,.86,form===3?clay:plaster,form===3?Brick:Render);
      part(pier,4.43,lip+.89,4.11,.25,.07,metal,Iron);
    } else {
      for(const y of [.11,.94,1.03])part(pier,4.43,lip+y,4.05,.093,.061,metal,Iron);
      if(pergola){
        for(let i=0;i<5;i++)part(pier,4.43,lip+.2+i*.15,3.85,.062,.094,wood,Wood);
      }else{
        for(let i=0;i<23;i++)part(pier-1.91+i*.173,4.43,lip+.56,.036,.045,.91,metal,Iron);
      }
    }

    // Front boundary, pedestrian gate and a sheltered entrance.
    const width=2*h-5.91, center=1.29, front=edge+1.39+.15*((seed>>>18)%4), door=h-.97;
    // Keep the eaves open above the drive. Put the stair screen or
    // louvred sunshade over one end of the residential wing instead.
    if(!arcade && !screen && (seed>>>17)%3!==0) {
      const length=Math.min(3.2,span*.59);
      const at=bay+((seed>>>27)%2?1:-1)*(span-length)*.46;
      const y=roofLine+.49;
      for(const sign of [-1,1])part(at+sign*(length/2-.084),shade-.21,y,.16,.29,.88,rock,finish);
      for(let j=0;j<5;j++)part(at,shade-.24,y-.26+j*.142,length-.21,.14,.081,pergola?wood:metal,pergola?Wood:Iron);
      part(at,shade-.24,y+.45,length+.15,.43,.115,plaster);
    }
    const patterned = screen || pergola;
    part(center,5.4,(front+low)/2,width,.24,front-low,patterned?rock:plaster,patterned?finish:Render);
    if(arcade || form===5) {
      const panels = Math.ceil(width/2.3);
      for(let i=0;i<panels;i++){
        const x=center+width*((i+.5)/panels-.5);
        part(x,5.55,(front+edge)/2+.11,width/panels-.18,.09,front-edge-.62,rock,finish);
        part(x,5.606,(front+edge)/2+.11,width/panels-.32,.045,front-edge-.78,plaster);
      }
    } else if(form===0 || form===3) {
      part(center,5.54,front-.38,width,.12,.52,rock,finish);
      for(let i=0;i<3;i++)part(center,5.62,front-.29+i*.078,width,.044,.027,metal,Iron);
    }
    part(center,5.4,front+.047,width+.14,.34,.105,ivory);
    if(width>3 && !patterned && !arcade && (seed>>>10)%3===1){
      const strip=Math.min(width*.32,1.55);
      const u=center-(width-strip)/2;
      part(u,5.62,(edge+front)/2,strip,.13,front-edge,wood,Wood);
      for(let j=0;j<10;j++)part(u+strip*((j+.5)/10-.5),5.71,(edge+front)/2,.029,.048,front-edge,metal,Iron);
    }
    // A perforated privacy course or a short iron grille on the coping.
    const fence=(seed>>>2)%4;
    if(fence===1 || screen){
      part(center,5.41,front+.277,width,.165,.36,screen?clay:rock,Screen);
      part(center,5.41,front+.477,width+.04,.22,.069,basalt,Stone);
    } else if(fence===2){
      part(center,5.41,front+.43,width,.065,.052,metal,Iron);
      const bars=Math.floor(width/.19);
      for(let j=0;j<bars;j++)part(center+width*((j+.5)/bars-.5),5.41,front+.265,.025,.027,.34,metal,Iron);
    }
    part(center,5.53,(low+edge+.31)/2,width,.065,edge+.31-low,basalt,Stone);
    const gateBase=Math.max(streetLevel(door-.55),streetLevel(door+.55),streetLevel(door))+.047;
    const gateRise=2.02;
    const motorBase=Math.max(...Array.from({length:11},(_,i)=>streetLevel(pier+(i-5)*.34)))+.07;
    const gateTop=gateBase+2.13, motorTop=motorBase+2.1;
    for(const u of [-h+.24,4.06-h,h-1.71,h-.24]){
      const bottom=level(u*side,5.42)-floor-.35;
      const high=u<4.1-h?motorTop:gateTop;
      part(u,5.43,(bottom+high)/2,.36,.42,high-bottom,arcade || form===0?rock:plaster,arcade || form===0?finish:Render);
      part(u,5.43,high+.05,.42,.485,.11,basalt,Stone);
      part(u,5.655,high-.47,.14,.08,.35,iron,Iron);
      part(u,5.704,high-.47,.102,.025,.205,0xffdfa3,Light);
      for(const k of [-1,1])part(u,5.689,high-.47+k*.117,.18,.119,.033,metal,Iron);
      part(u,5.43,high+.124,.343,.41,.045,plaster);
    }
    part(door,5.365,gateBase+gateRise/2,1.14,.13,gateRise,iron,Iron);
    if(gate===1 || gate===3) {
      for(let j=0;j<8;j++)part(door-.44+.126*j,5.45,gateBase+gateRise/2,.108,.08,gateRise-.13,gate===1?wood:metal,gate===1?Wood:Iron);
    } else {
      for(let j=0;j<13;j++)part(door,5.45,gateBase+.15+j*.145,1.04,.08,.126,gate===2?wood:metal,gate===2?Wood:Iron);
    }
    part(door-.38,5.54,gateBase+1.04,.04,.068,.53,0xb09462,Iron);
    part(door,5.32,gateTop+.12,1.98,.93,.15,ivory);
    part(door,5.32,gateTop+.015,1.33,.84,.06,wood,Wood);
    // Close the space under each level gate with individually cut kick plates.
    function skirt(x:number,width:number,base:number,count:number) {
      const w=width/count;
      for(let j=0;j<count;j++){
        const u=x+(j+.5-count/2)*w;
        const y=streetLevel(u,5.39)-.055;
        const top=base+.12;
        if(y<top)part(u,5.385,(y+top)/2,w+.002,.116,top-y,iron,Iron);
      }
    }
    skirt(door,1.14,gateBase,6);
    if(gate!==2) {
      skirt(pier,3.38,motorBase,16);
      for(const s of [-1,1]){
        const x=pier+s*.85;
        part(x,5.34,motorBase+.83,1.69,.12,1.6,0x141a19,Iron);
        if(gate===0) {
          for(let i=0;i<11;i++)part(x,5.44,motorBase+.14+i*.134,1.56,.06,.109,metal,Iron);
        } else {
          for(let i=0;i<10;i++)part(x-.70+i*.155,5.44,motorBase+.84,.128,.075,1.43,gate===1?wood:metal,gate===1?Wood:Iron);
        }
        for(const y of [.11,1.59,1.98])part(x,5.48,motorBase+y,1.68,.094,.077,iron,Iron);
        for(let i=0;i<13;i++)part(x-.78+i*.13,5.44,motorBase+1.78,.036,.052,.41,metal,Iron);
        if(gate===0 || gate===3) {
          // Narrow bronze surrounds for the inset gate panels.
          for(const sign of [-1,1]){
            part(x+sign*.64,5.495,motorBase+.85,.025,.04,1.19,0x95774f,Iron);
            part(x,5.495,motorBase+.85+sign*.586,1.30,.04,.025,0x95774f,Iron);
          }
        }
        if(gate===3)for(const y of [.37,1.31])part(x,5.5,motorBase+y,1.65,.06,.058,0x877451,Iron);
        for(const y of [.16,1.5])part(x+s*.745,5.526,motorBase+y,.098,.058,.17,basalt,Iron);
        if(gate===1)for(const k of [-1,1])part(x+k*.71,5.5,motorBase+.84,.058,.07,1.43,iron,Iron);
        part(pier+s*.115,5.56,motorBase+1.04,.04,.105,.52,0xb09462,Iron);
      }
    } else {
      // Roll the gate back to leave the covered bay visible.
      part(pier-1.39,5.43,motorBase+.93,.56,.14,1.86,iron,Iron);
      for(let i=0;i<12;i++)part(pier-1.39,5.515,motorBase+.11+i*.146,.48,.05,.12,wood,Wood);
    }
    // Intercom, service panel and a downpipe tucked against the porch.
    const box = center+width/2-.47;
    part(box,5.66,edge+1.16,.34,.14,.43,0x696f69,Iron);
    part(box,5.74,edge+1.22,.215,.021,.13,dark,Glass);
    for(let j=0;j<4;j++)part(box,5.74,edge+1.1-j*.024,.215,.021,.015,iron,Iron);
    part(box,5.64,edge+.52,.041,.04,.94,basalt,Iron);
    const pipe = pier+2.04;
    part(pipe,3.97,(slab+low)/2,.082,.082,slab-low,0x878780,Iron);
    for(const y of [.52,2.35])part(pipe,3.97,y,.1,.114,.067,iron,Iron);
    function shrub(u:number,z:number,y:number,size:number,j:number) {
      const flower=(seed>>>16)%3;
      const scale=.61+.22*Math.sin(j*2.67+seed);
      const height=.25+size*scale;
      part(u,z,y+height*.45,.70,.39,height,green,Leaf,1,crowns,0,j*.13);
      // Stems meet the soil even on the tallest flowers.
      for(const s of [-1,1])part(u+s*.07,z,y+height*.33,.016,.021,height*.73,0x3f5423,Leaf,1,boxes,-s*.24*side);
      for(let i=0;i<5;i++){
        const phase=i*2.4+j*1.7+seed%19;
        const x=u+.124*Math.cos(phase), v=z+.052*Math.sin(phase);
        const t=y+height*(.41+.24*Math.sin(phase+seed)**2);
        for(let k=0;k<3;k++){
          const petal=phase+k*2.094;
          part(x+.023*Math.cos(petal),v+.019*Math.sin(petal),t,.061,.046,.068,flower===0?0x839042:blossom,Leaf,.87+k*.112,leaves,.56,petal);
        }
      }
    }
    const planter=width*(gate===2?.52:.67);
    const pots=seed%2===0;
    const start=center-.15-planter/2;
    const bed=Math.max(streetLevel(start,5.69),streetLevel(start+planter,5.69),streetLevel(center,5.69));
    if(!pots) {
      part(center-.15,5.69,(low+bed+.43)/2,planter,.36,bed+.43-low,rock,finish);
      part(center-.15,5.69,bed+.43,planter-.09,.31,.032,0x3d3622);
    }
    const count=pots?2:Math.ceil(planter/.93);
    for(let j=0;j<count;j++){
      const u=center-.15+planter*((j+.5)/count-.5);
      const base=pots?streetLevel(u,5.69):bed;
      if(pots) {
        part(u,5.69,base+.21,.39,.38,.47,clay);
        part(u,5.69,base+.43,.44,.41,.087,0xc37653);
      }
      shrub(u,5.68,base+.44,.63+((seed>>>j)%7)*.117,j);
    }
    if(!enclosed){
      part(pier+.72,4.12,lip+.25,1.74,.37,.48,clay);
      for(let j=0;j<3;j++)shrub(pier+.15+.57*j,4.14,lip+.49,.88,j);
    }
    // Garden trees and climbers occupy the space behind the compound wall.
    // Keep the entrance, porch opening and sidewalk free of trunks.
    const garden=(seed>>>6)%5;
    if(garden<3 && width>2.3){
      const trunk=center+(garden===1?.18:-.23)*width, z=3.87;
      const base=streetLevel(trunk,z)-.15;
      const tall=2.28+(seed%17)*.091;
      part(trunk,z,base+tall*.5,.135,.14,tall,0x624b33,Wood);
      for(let j=0;j<3;j++){
        const bend=(j-1)*.59;
        part(trunk+bend*.35,z,base+tall-.4,.07,.087,1.08,0x695136,Wood,1,boxes,-bend*side);
      }
      for(let j=0;j<9;j++){
        const theta=j*2.4;
        const u=trunk+.58*Math.cos(theta);
        const v=z+.48*Math.sin(theta);
        const y=base+tall-.38+.69*(j%3);
        part(u,v,y,1.38,1.18,1.42,[green,0x506b2c,0x729441][j%3],Leaf,1,crowns,.18,theta);
      }
    }
    if(garden===3 || (seed>>>13)%4===0){
      const offset=center-width*.28;
      for(let i=0;i<7;i++){
        const x=offset+width*.1*i;
        const y=front+.19+.19*Math.sin(seed+i*1.48);
        part(x,5.23,y,.82,.62,.88,green,Leaf,1,crowns,.16,i);
        part(x,5.46,y+.13,.52,.31,.44,blossom,Leaf,1,crowns,.24,i*.19);
      }
    }
    // Moulded tank on the deck, with sealed lid, ring ribs and supply pipe.
    const tank=seed%3===0?0x343f46:0x495661;
    part(0,-1.3,deck+.73,1.27,1.27,1.46,tank,Iron,1,rounds);
    for(const y of [.13,.4,1.1,1.36])part(0,-1.3,deck+y,1.32,1.32,.063,tank,Iron,1,rounds);
    part(0,-1.3,deck+1.49,.73,.73,.095,0x262e32,Iron,1,rounds);
    part(.72,-1.3,deck+.76,.058,.058,1.57,0x939891,Iron,1,rounds);
    part(.61,-1.3,deck+1.52,.27,.06,.064,0x939891,Iron);
  }

  return {
    follow(near: number[][], posts: Post[]) {
      shadows.invalidate();
      for(const {mesh} of batches) mesh.count=0;
      for (const row of near.slice(0,limit)) house(row,posts);
      for(const {mesh,finish} of batches) {
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor!.needsUpdate=true;
        finish.needsUpdate=true;
      }
    },
    shade(renderer:THREE.WebGLRenderer,x:number,z:number){
      shadows.draw(renderer,x,ground(x,z)+3,z);
    },
    dispose(){
      shadows.dispose();
      for(const {mesh} of batches) { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); }
      shader.dispose();
    }
  };
}
