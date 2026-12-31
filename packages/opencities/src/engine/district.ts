import { isTraveler } from "./beside.ts";
import { districtWalk } from "./district-walk.ts";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { fragment, vertex } from "./district-shading.ts";

type File = { url: string; bytes: number };
type Tile = { id: string; min: number[]; max: number[]; near: File; far?: File; water: { material: string; y: number }[] };
type Index = { tiles: Tile[]; origin: number[]; linear: number[]; rings: number[][][] };
type Component = { root: T.Group; level: File; destroy: () => void };
const vec = (a: number[]) => new T.Vector3(a[0], a[1], a[2]);

/** The renderer and walking surface change together. A stereo view currently
 * uses the base map until the next complete, mono camera pass. */
export function districtVisibility() {
  const uniform = { value: 0 };
  return {
    uniform,
    visible: () => uniform.value === 1,
    suspend: () => { uniform.value = 0; },
  };
}

/** Use a single ownership map for terrain and structures. Keep the underlying records for picking and navigation. */
function footprint(rings: number[][][]) {
  const box = new T.Box2();
  for (const ring of rings) for (const [x,z] of ring) box.expandByPoint(new T.Vector2(x,z));
  const size = box.getSize(new T.Vector2()), canvas = document.createElement("canvas");
  canvas.width = 2048; canvas.height = Math.ceil(2048 * size.y / size.x);
  const c = canvas.getContext("2d")!;
  c.fillStyle = "white";
  for (const ring of rings) {
    c.beginPath();
    for (const [x,z] of ring) c.lineTo(canvas.width*(x-box.min.x)/size.x, canvas.height*(z-box.min.y)/size.y);
    c.closePath(); c.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
  const visibility = districtVisibility();
  const u = { districtMap: {value:map}, districtRect:{value:new T.Vector4(box.min.x,box.min.y,size.x,size.y)},
    districtView:{value:new T.Matrix4()}, districtSize:{value:new T.Vector2()}, districtOn:visibility.uniform };
  const seen = new WeakSet<T.Material>();
  return {
    ...visibility,
    destroy(){ map.dispose(); },
    update(scene: T.Scene, camera: T.Camera, renderer: T.WebGLRenderer, show: boolean, preparing: boolean) {
      u.districtOn.value = +show;
      if (!show && !preparing) return;
      // Stagger the initial shader changes over the incoming components.
      let budget = show ? Infinity : 8;
      u.districtView.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
      renderer.getDrawingBufferSize(u.districtSize.value);
      scene.traverse(o => {
        if (budget <= 0 || !(o instanceof T.Mesh) || o.geometry.type === "SphereGeometry" || o instanceof T.SkinnedMesh || isTraveler(o) || o.userData.moving) return;
        for (const m of (Array.isArray(o.material)?o.material:[o.material]) as T.Material[]) {
          if (seen.has(m)) continue;
          seen.add(m); budget--;
          const old=m.onBeforeCompile, key=m.customProgramCacheKey();
          m.customProgramCacheKey=()=>key+"-district";
          m.onBeforeCompile=function(shader, gl){
            old.call(this,shader,gl);
            Object.assign(shader.uniforms,u);
            shader.fragmentShader=shader.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, `
              uniform sampler2D districtMap;
              uniform mat4 districtView;
              uniform vec2 districtSize;
              uniform vec4 districtRect;
              uniform float districtOn;
              void main(){
                if(districtOn>.5){
                  vec4 world=districtView*vec4(gl_FragCoord.xy/districtSize*2.-1.,gl_FragCoord.z*2.-1.,1.);
                  vec2 p=(world.xz/world.w-districtRect.xy)/districtRect.zw;
                  if(all(greaterThanEqual(p,vec2(0.))) && all(lessThanEqual(p,vec2(1.))) && texture2D(districtMap,p).a>.5)discard;
                }
            `);
          };
          m.needsUpdate=true;
        }
      });
    }
  };
}

export async function district(url: string, signal: AbortSignal, wake: () => void) {
  const res=await fetch(url,{signal});
  if(!res.ok) throw Error("District index unavailable");
  const index:Index=await res.json(), base=new URL(".",res.url);
  signal.throwIfAborted();
  const [a,b,c,d]=index.linear, [x,y,z]=index.origin;
  const frame=new T.Matrix4().set(a,0,b,x, 0,1,0,y, c,0,d,z, 0,0,0,1), inverse=frame.clone().invert();
  const scene=new T.Scene(), loader=new GLTFLoader(), mask=footprint(index.rings);
  const local=new T.PerspectiveCamera();
  local.matrixAutoUpdate=local.matrixWorldAutoUpdate=false;
  const bounds=index.tiles.map(t=>new T.Box3(vec(t.min),vec(t.max)));
  const items=new Map<Tile,Component>(), failed=new Set<File>();
  const attempts = new Map<File, number>();
  const walk = districtWalk(index, mask.visible);
  const sun=new T.Vector3(-.38,.84,.5).normalize(), daylight=new T.Vector3(1,1,1), eye=new T.Vector3(), screen=new T.Vector2();
  const depth=new T.DepthTexture(3072,3072,T.UnsignedIntType);
  depth.compareFunction=T.LessEqualCompare;
  depth.magFilter=depth.minFilter=T.LinearFilter;
  const shadow=new T.WebGLRenderTarget(3072,3072,{depthTexture:depth,format:T.RedFormat});
  const light=new T.OrthographicCamera(-735,735,640,-640,5,1295);
  light.position.set(290,10,0).addScaledVector(sun,650); light.lookAt(290,10,0);
  const cast=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.3,polygonOffsetUnits:1.8});
  const pools=new Map<number,T.WebGLRenderTarget>();
  for (const t of index.tiles) for(const w of t.water) if(!pools.has(w.y))pools.set(w.y,new T.WebGLRenderTarget(1,1));
  const clip = new T.Matrix4(), reflected = new T.Matrix4(), flip = new T.Matrix4().makeScale(1,-1,1);
  const frustum = new T.Frustum(), lastView = new T.Matrix4();
  const mirror={value:1}, reflecting={value:0};
  const shade={sun:{value:sun},daylight:{value:daylight},eye:{value:eye},screen:{value:screen},depthMap:{value:depth},mirror,reflecting};
  let active=false, loading=false, dirty=true, mirrorReady=false;
  async function load(tile:Tile,level:File) {
    const response=await fetch(new URL(level.url,base),{signal});
    if(!response.ok||!response.body)throw Error(level.url);
    const bytes = response.headers.get("content-encoding") === "gzip" ? await response.arrayBuffer() : await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    signal.throwIfAborted();
    const {scene:root}=await loader.parseAsync(bytes,base.href);
    const textures=new Set<T.Texture>();
    root.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const m=o.material as T.MeshStandardMaterial;
      const water=tile.water.find(w=>w.material===m.name), plane=water?.y??0;
      for(const tex of [m.map,m.normalMap])if(tex){tex.anisotropy=4;textures.add(tex)}
      const shaded=new T.RawShaderMaterial({vertexShader:vertex,fragmentShader:fragment,glslVersion:T.GLSL3,side:T.DoubleSide,
        transparent:m.opacity<1,depthWrite:m.opacity===1,uniforms:{...shade,
          albedo:{value:new T.Vector4(m.color.r,m.color.g,m.color.b,m.opacity)},surface:{value:new T.Vector2(m.metalness,m.roughness)},
          tileMap:{value:m.map},tiled:{value:!!m.map},reliefMap:{value:m.normalMap},relief:{value:!!m.normalMap},reliefScale:{value:m.normalScale.x},
          water:{value:!!water},mirrorLevel:{value:plane},reflection:{value:water?pools.get(plane)!.texture:null}}});
      shaded.forceSinglePass=true; o.material=shaded; m.dispose();
      o.userData.water=!!water;
      o.frustumCulled=true;
    });
    function destroy(){
      scene.remove(root);
      root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}});
      for(const t of textures){t.dispose();if (typeof ImageBitmap !== "undefined" && t.image instanceof ImageBitmap) t.image.close()}
    }
    if(signal.aborted||!active)return destroy();
    items.get(tile)?.destroy();
    walk.add(tile.id,root);
    scene.add(root); items.set(tile,{root,level,destroy}); dirty=true;
  }
  function drop(){
    attempts.clear(); failed.clear();
    walk.clear();
    for(const t of items.values())t.destroy();
    items.clear(); shadow.dispose(); for(const p of pools.values())p.dispose();
    dirty=true;
  }
  signal.addEventListener("abort",()=>{drop();mask.destroy();cast.dispose()},{once:true});
  function step(renderer:T.WebGLRenderer,world:T.Scene,camera:T.PerspectiveCamera,night:number){
    eye.copy(camera.position).applyMatrix4(inverse);
    const ranges=bounds.map(box=>box.distanceToPoint(eye));
    const distance=Math.min(...ranges);
    if(active && distance>2550){active=false;drop()}
    if(!active && distance<2150)active=true;
    const complete=items.size===index.tiles.length;
    mask.update(world,camera,renderer,complete,active);
    if(!active)return;
    const desired=index.tiles.map((t,i)=>{
      const level=t.far && ranges[i]>(items.get(t)?.level===t.near?560:430)?t.far:t.near;
      return {t,level,range:ranges[i]};
    });
    if(!loading){
      const need=desired.filter(({t,level})=>items.get(t)?.level!==level&&!failed.has(level))
        .sort((a,b)=>Number(items.has(a.t))-Number(items.has(b.t))||a.range-b.range)[0];
      if(need){
        loading=true;
        load(need.t,need.level).catch(e=>{if (!signal.aborted && active) {
            const tries = (attempts.get(need.level) ?? 0) + 1;
            attempts.set(need.level, tries); failed.add(need.level);
            if (tries < 3) setTimeout(() => {
              if (!signal.aborted && active) { failed.delete(need.level); wake(); }
            }, 1000 * tries);
            else console.warn("District component unavailable", e);
          }})
          .finally(()=>{loading=false;if(!signal.aborted)wake()});
      }
    }
    if(!complete)return;
    daylight.set(1-.8*night,1-.75*night,1-.63*night);
    local.matrixWorld.multiplyMatrices(inverse,camera.matrixWorld);
    local.matrixWorldInverse.copy(local.matrixWorld).invert();
    local.projectionMatrix.copy(camera.projectionMatrix);
    local.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    renderer.getDrawingBufferSize(screen);
    const prior=renderer.getRenderTarget(), auto=renderer.autoClear, clear=renderer.getClearColor(new T.Color()), alpha=renderer.getClearAlpha();
    try{
      renderer.autoClear=true;
      if(dirty){
        scene.traverse(o=>{if(o instanceof T.Mesh)o.visible=!o.userData.water&&!o.material.transparent});
        scene.overrideMaterial=cast;
        renderer.setRenderTarget(shadow);renderer.render(scene,light);
        scene.overrideMaterial=null;
        dirty=false;mirrorReady=false;
      }
      clip.multiplyMatrices(local.projectionMatrix, local.matrixWorldInverse);
      // Reflections are sampled in screen space. A stale target swims across the
      // surface on the next camera frame, even when only a few milliseconds old.
      reflecting.value = 1 - T.MathUtils.smoothstep(distance, 950, 1150);
      const width = Math.ceil(screen.x / 2), height = Math.ceil(screen.y / 2);
      const resized = [...pools.values()].some(t => t.width !== width || t.height !== height);
      if (reflecting.value > 0 && (!mirrorReady || resized || !clip.equals(lastView))) {
        mirror.value=-1;
        renderer.setClearColor(0xa6cde9,1);
        for(const [plane,target] of pools){
          // A normal frustum would drop reflections of objects behind the camera.
          flip.elements[13] = 2*plane;
          frustum.setFromProjectionMatrix(reflected.multiplyMatrices(clip, flip));
          target.setSize(width, height);
          scene.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;
            o.visible=!o.userData.water && frustum.intersectsObject(o);
            if(o.visible)o.material.uniforms.mirrorLevel.value=plane}});
          renderer.setRenderTarget(target); renderer.render(scene,local);
        }
        lastView.copy(clip);
        mirrorReady = true;
      }
    }finally{
      mirror.value=1; scene.overrideMaterial=null;
      scene.traverse(o=>{if(o instanceof T.Mesh){o.visible=true;o.frustumCulled=true;if(!o.userData.water)o.material.uniforms.mirrorLevel.value=0}});
      renderer.setRenderTarget(prior);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;
    }
  }
  function paint(renderer:T.WebGLRenderer){
    if(!mask.visible())return;
    const auto=renderer.autoClear;
    try{renderer.autoClear=false;renderer.render(scene,local)}finally{renderer.autoClear=auto}
  }
  return {step,paint,floor:walk.floor,suspend:mask.suspend};
}
