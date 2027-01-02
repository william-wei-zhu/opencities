import * as T from 'three';
import * as parts from './local-parts.ts';
import {join,paintOf,lampGeometry,LAMP_LOOKS} from './engine/explore/posts.ts';
import {powerOf} from './engine/explore/power.ts';
import {ROUND} from './engine/traffic.ts';
import {rooftop} from './roof.mjs';
const {box,plate}=parts;
T.ColorManagement.enabled=false;
const renderer=new T.WebGLRenderer({antialias:true,stencil:true,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.LinearSRGBColorSpace;
renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join('\n'))};
document.body.append(renderer.domElement);
const W=1024,H=576,gl=renderer.getContext(),status=document.querySelector('#status');
const view={
 covers:[[.4,1.54,1.61],[0,0,0],42],
 cables:[[-4.6,3.75,1.9],[0,6.9,0],39],
 lamps:[[2.25,2.03,8.7],[0,3.85,0],50],
 paving:[[2.17,1.64,2.8],[0,0,.2],43],
 signals:[[1,2.05,7.3],[0,3.54,0],39],
 roofs:[[rooftop.x+6.5,7.4,rooftop.z+10.4],[rooftop.x,3.1,rooftop.z],39],
 walls:[[2.8,2,5.5],[0,3.57,0],40],
};
function fixture(test,next) {
  const id=({dense:'walls',seoul:'paving',tokyo:'signals'})[test]??test;
  const [eye,aim,fov]=test==='dense'?[[2.4,1.9,15.7],[0,3.1,0],37]:view[id],cam=new T.PerspectiveCamera(fov,16/9,.08,200);
  const scene=new T.Scene(),round={value:0};
  const uniforms={};
  for(const [name,v] of Object.entries({uSun:[-.53,.71,.46],uShade:[.84,.87,.95],uBeam:[.94,.85,.76],uDisc:[-.53,.71,.46],uGround:[.8,.79,.75],uFrost:[0,0,0],uAir:0,uHorizon:[.85,.84,.81],uGlare:[1,.9,.78],uSky:[.27,.5,.71],uMid:[.62,.74,.84],uNight:0,uRain:0,uStorm:0,uSnow:0,uFar:1200}))
    uniforms[name]={value:Array.isArray(v)?new T.Vector3(...v):v};
  const paint=paintOf(uniforms,round,id==='signals' && next);
  const scenery=[];
  function mesh(g,positions=[[0,0,0]],material=paint){
    const a=new T.InstancedBufferAttribute(new Float32Array(positions.length).fill(1),1);
    const m=new T.InstancedMesh(g.setAttribute('aFirst',a),material,positions.length);
    positions.forEach(([x,y,z,r=0],i)=>m.setMatrixAt(i,new T.Matrix4().makeRotationY(r).setPosition(x,y,z)));
    scene.add(m);return m;
  }
  const city=(w,h,d,x,y,z,c,l)=>scenery.push([box(w,h,d,x,y,z),c,l]);
  const wall=(n,width,depth,height,tint)=>{
    city(width,height,depth,n,height/2,-depth/2,tint);
    for(let y=4.9;y<height-1;y+=2.93){
      city(width+.07,.12,depth+.07,n,y-.92,-depth/2,"#91877d");
      for(let i=1.16;i<width-.6;i+=2.12) {
        const x=n-width/2+i;
        city(1.36,1.63,.09,x,y,.044,"#595a57");
        city(1.22,1.45,.09,x,y,.056,"#405464");
        city(.04,1.5,.05,x,y,.107,"#b0a898");
        city(1.48,.085,.215,x,y-.82,.062,"#a5a19a");
      }
    }
  };
  let clean=()=>{};
  const surfaces=[];
  const relief=(list,w,d,z,tile=false)=>{
    const map=tile?parts.relief(list,.3,.3,320):parts.relief(list,w,d);
    if(tile){map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w/.3,d/.3)}
    const mat=new T.MeshBasicMaterial({map,alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    surfaces.push(mat);
    scene.add(new T.Mesh(plate(w,d,0,.003,z),mat));
  };
  if(id==='roofs'||id==='lamps'||id==='signals'||id==='cables'){
    for(let i=-9;i<10;i++){
      const h=3+Math.abs(Math.sin(1.53*i+1))*9;
      const f=scenery.length;wall(i*6,5.98,6,h,['#9c8a7f','#807872','#bfb5a7','#958d89'][Math.abs(i)%4]);
      for(const [g] of scenery.slice(f))g.translate(0,id==='roofs'?-9:-1,id==='cables'?-20:-13);
      if(id==='roofs')city(5.98,7.5,6,i*6,-12.745,-16,"#88796c");
    }
  }
  const roadMaterial=new T.ShaderMaterial({uniforms,vertexShader:`varying vec3 xyz;void main(){xyz=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 xyz;uniform float uNight;
    float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    void main(){vec2 p=xyz.xz;float t=${id==='paving'?'step(-.99,p.y)':'0.'};
    float dust=.105*(hash(floor(p*176.))-.5)+.057*(hash(floor(p*48.))-.5)+.035*(hash(floor(p*12.))-.5);
    vec2 slab=abs(fract(p/vec2(.6,.3)+.5)-.5);
    vec3 c=mix(vec3(.32,.322,.325),vec3(.616,.596,.56)-.135*(1.-smoothstep(.002,.022,min(slab.x,slab.y))),t);
    ${['signals','paving'].includes(id)?'if(p.y < -1.08 && p.y>-8. && abs(p.x)<2. && fract(p.y*1.3)>.5)c=vec3(.85);':''}
    gl_FragColor=vec4((c+dust)*mix(vec3(1.),vec3(.38,.41,.52),uNight),1.);}`});
  scene.add(new T.Mesh(id==='roofs'?plate(240,240,0,-16,0):plate(90,90,0,0,0),roadMaterial));
  if(id==='covers'&&next){
    const all=[];
    for(const [kind,x,z] of [['round',-.74,.13],['access',.025,-.02],['drain',.83,-.016]]){
      for(const [g,c] of parts.cover(kind))all.push([g.translate(x,0,z),c]);
    }
    relief(all,2.3,1.04,0);
  }
  if(id==='cables'){
    const points=[[0,0],[-12,-3],[10,1],[1,-16],[-12,7]];
    const file={poles:points.map(([x,z],i)=>['fixture'+i,x,z,'telecom',8,'concrete',0]),spans:points.slice(1).map((_,i)=>['span'+i,0,i+1,'telecom',3])};
    const power=powerOf(scene,{near:()=>[],edge:()=>5},{ground:()=>0,fits:()=>true,bridge:()=>0},uniforms,file,x=>x,()=>{},undefined,undefined,next?{nodes:new Set(['fixture0']),make:parts.serviceLoop}:undefined);
    for(let i=0;i<30;i++)power.follow(0,0);
    if(power.wires(0,0,15).length!==4)throw Error('wrong wire count');
    clean=power.dispose;
  }
  if(id==='lamps'){
    if(next)LAMP_LOOKS.insadong={wide:2.42,deep:.52,tall:4.78,make:parts.insadongLamp};
    mesh(lampGeometry(next?'insadong':'generic'),[[0,0,0],[-4.55,0,-5.2],[-8.8,0,-10.4]]);
  }
  if(id==='paving'&&next){
    const country=test==='seoul'?'kr':'jp';
    relief(parts.tactile(country,true),2.1,.6,-.44,true);
    relief(parts.tactile(country,false),.3,1.8,.76,true);
  }
  if(id==='signals'){
    const g=next?parts.localSignal(test==='tokyo'?'jp':'kr'):parts.stockSignal();
    mesh(join(g),[[test==='tokyo'?1.85:-1.85,0,0]]);
  }
  if(id==='roofs'){
    city(17,15,13,0,-7.5,0,'#78746e');
    for(const s of [-1,1]){
      city(17,1,.24,0,.5,s*6.37,'#a09b93');
      city(.24,1,13,s*8.37,.5,0,'#a09b93');
    }
    const {pos,normal,color}=rooftop.shapes[+next],g=new T.BufferGeometry();
    for(const [key,data,n] of [['position',pos,3],['normal',normal,3],['aColor',color,3],['aLens',new Float32Array(pos.length/3).fill(-1),1]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,n));
    mesh(g);
  }
  if(id==='walls'){
    const positions=test==='dense'?Array.from({length:8},(_,i)=>[(i-3.5)*3.7,0,0]):[[0,0,0]];
    city(32,11,5,0,5.5,-2.5,'#c8b69a');
    for(const [x] of positions){
      for(const y of [4.95,7.87]){
        city(1.87,1.58,.094,x-.66,y,.05,'#655b51');
        for(const side of [-1,1])city(.84,1.42,.08,x-.66+side*.45,y,.073,'#405464');
        city(1.99,.083,.24,x-.66,y-.805,.12,'#9c8c79');
      }
      city(2.19,.16,.23,x-.77,2.34,.1,'#928477');
      city(2.12,1.67,.05,x-.75,1.22,.034,'#41505b');
    }
    if(next)mesh(join(parts.equipment()),positions);
  }
  if(scenery.length)mesh(join(scenery));
  return {scene,cam,light(night){
    uniforms.uNight.value=+night;
    uniforms.uShade.value.fromArray(night?[.39,.46,.61]:[.95,.975,1]);
    uniforms.uBeam.value.fromArray(night?[.15,.13,.1]:[1.05,.96,.86]);
    for(const mat of surfaces)mat.color.fromArray(night?[.32,.37,.48]:[.98,.99,1]);
    scene.background=new T.Color(night?0x212e46:0x97b7cf);
    round.value=night?ROUND/2+1:2;
  },position(t){
    cam.position.set(eye[0]+Math.sin(t)*eye[2]*.085,eye[1],eye[2]);cam.lookAt(...aim);
  },dispose(){
    clean();scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.dispose?.();m.material.dispose()}});
    for(const mat of surfaces)mat.map.dispose();
    paint.dispose();
  }};
}
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const pixel=new Uint8Array(4);
function draw(f,t=0){
  f.position(t);
  const start=performance.now();renderer.render(f.scene,f.cam);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const ms=performance.now()-start;
  if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('WebGL unavailable');
  return ms;
}
function bytes(f){
  const arrays=new Set();let maps=0;
  f.scene.traverse(m=>{if(m.geometry)for(const a of [...Object.values(m.geometry.attributes),m.geometry.index,m.instanceMatrix,m.instanceColor])if(a)arrays.add(a.array);
    const img=m.material?.map?.image;if(img)maps+=Math.ceil(img.width*img.height*4*4/3);
  });
  return [...arrays].reduce((n,a)=>n+a.byteLength,maps);
}
async function bench(pair,small){
  const dims=small?[288,162]:[448,252];renderer.setSize(...dims);
  const samples=[[],[]],counts=[];
  for(const f of pair){
    const first=draw(f);
    counts.push({first,bytes:bytes(f),calls:renderer.info.render.calls,tri:renderer.info.render.triangles,lines:renderer.info.render.lines});
  }
  for(let k=-5;k<36;k++){
    if(k%6===0)await tick();
    for (const i of k%2?[1,0]:[0,1]){
      const ms=draw(pair[i],k*.23);
      if(k>=0)samples[i].push(ms);
    }
  }
  const stats=samples.map(ms=>{const sorted=ms.slice().sort((a,b)=>a-b);return {median:(sorted[17]+sorted[18])/2,p95:sorted[34]}});
  return stats.map(({median,p95},i)=>`${dims.join('×')} ${i?'study':'before'}: ${median.toFixed(1)} / ${p95.toFixed(1)} ms, ${counts[i].calls} calls, ${counts[i].tri} triangles, ${Math.round(counts[i].bytes/1024)} KiB`).join('\n');
}
const form = document.querySelector('fieldset');
const choice = document.querySelector('select');
const night = document.querySelector('#night'), after = document.querySelector('#after');
let pair = [];
function show(){
  renderer.setSize(W,H);
  draw(pair[Number(after.checked)]);
}
function light(){
  status.textContent='';
  pair.forEach(f=>f.light(night.checked));
  show();
}
function choose(){
  pair.forEach(f=>f.dispose());
  pair=[fixture(choice.value,false),fixture(choice.value,true)];
  light();
}
choice.onchange=choose;
night.onchange=light;
after.onchange=show;
document.querySelector('button').onclick=async()=>{
  form.disabled=true;
  status.textContent='Measuring…';
  try {
    status.textContent=await bench(pair,false)+'\n'+await bench(pair,true);
  } catch(error) {
    status.textContent=error.message;
    throw error;
  } finally {
    form.disabled=false;
    show();
  }
};
choose();
