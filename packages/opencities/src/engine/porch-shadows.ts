import * as THREE from "three";

// A small sun-facing depth pass for the 24 nearest plots. Keep the sampled
// texture and transform shared by houses, paving and the land underneath.
export const porchUniforms = () => ({
  uPorchDepth: { value: null as THREE.DepthTexture | null },
  uPorchSpace: { value: new THREE.Matrix4() },
  uPorchShade: { value: 0 },
  uStreetLamps: { value: Array.from({length:8},()=>new THREE.Vector3()) },
  uStreetCount: { value: 0 },
});

export const porchLighting = /* glsl */ `
  uniform sampler2D uPorchDepth;
  uniform mat4 uPorchSpace;
  uniform float uPorchShade;
  uniform vec3 uStreetLamps[8];
  uniform int uStreetCount;
  vec3 lampLight(vec3 at, vec3 normal, float night) {
    if(night<.01 || uStreetCount==0)return vec3(0.);
    float light=0.;
    for(int i=0;i<8;i++){
      if(i>=uStreetCount)break;
      vec3 delta=uStreetLamps[i]-at;
      float d2=dot(delta,delta);
      if(d2>225. || delta.y<0.)continue;
      vec3 ray=delta*inversesqrt(max(d2,.002));
      float cone=smoothstep(.25,.88,ray.y);
      light+=cone*(.18+.82*max(0.,dot(normal,ray)))*(1.-smoothstep(40.,225.,d2))*52./(d2+14.);
    }
    return vec3(1.,.76,.47)*light*night;
  }
  float porchShadow(vec3 at) {
    if (uPorchShade < .001) return 0.;
    vec3 q = (uPorchSpace * vec4(at,1.)).xyz*.5+.5;
    float rim = max(abs(q.x-.5),abs(q.y-.5));
    if (rim>.498 || q.z<0. || q.z>1.) return 0.;
    vec2 texel = 1./vec2(textureSize(uPorchDepth,0));
    float total=0.;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) {
      float z=texture2D(uPorchDepth,q.xy+vec2(float(x),float(y))*texel).r;
      total+=smoothstep(.00048,.00098,q.z-z);
    }
    return total*(uPorchShade/9.)*(1.-smoothstep(.37,.49,rim));
  }
`;

export function porchShadows(meshes:THREE.InstancedMesh[], uniforms:THREE.ShaderMaterial["uniforms"]) {
  const scene=new THREE.Scene(), sun=new THREE.Vector3();
  const eye=new THREE.OrthographicCamera(-46,46,46,-46,1,241);
  const depth=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:`
      attribute vec3 finish;
      varying vec3 brick;
      void main(){
        brick=vec3(position.x*length(instanceMatrix[0].xyz)/.235,position.y*length(instanceMatrix[1].xyz)/.085,finish.x);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 brick;
      void main(){
        if(abs(brick.z-8.)<.1){
          vec2 uv=abs(fract(brick.xy+vec2(mod(floor(brick.y),2.)*.5,0.))-.5);
          if(uv.x<.225 && uv.y<.237)discard;
        }
        gl_FragColor=vec4(1.);
      }`
  });
  const copies=meshes.map(source=>{
    const copy=new THREE.InstancedMesh(source.geometry,depth,0);
    copy.instanceMatrix=source.instanceMatrix;
    copy.frustumCulled=false;
    scene.add(copy);
    return copy;
  });
  let target:THREE.WebGLRenderTarget|undefined, dirty=true;
  return {
    invalidate(){dirty=true;},
    draw(renderer:THREE.WebGLRenderer, x:number,y:number,z:number){
      if(!uniforms.uPorchShade)return;
      const direction=uniforms.uSun.value as THREE.Vector3;
      const enabled=meshes[0].visible && meshes[0].count>0 && !renderer.xr.isPresenting;
      uniforms.uPorchShade.value=enabled?(1-uniforms.uNight.value)*(1-(uniforms.uStorm?.value??0)*.85):0;
      if(!enabled || (!dirty && sun.equals(direction)))return;
      if(!target){
        const size=renderer.capabilities.maxTextureSize>=1536 && renderer.domElement.width>800?1536:1024;
        target=new THREE.WebGLRenderTarget(size,size,{depthTexture:new THREE.DepthTexture(size,size)});
        uniforms.uPorchDepth.value=target.depthTexture;
      }
      sun.copy(direction);
      eye.position.set(x,y,z).addScaledVector(sun,120);
      eye.lookAt(x,y,z);
      eye.updateMatrixWorld();
      uniforms.uPorchSpace.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      copies.forEach((copy,i)=>copy.count=meshes[i].count);
      const prior=renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene,eye);
        dirty=false;
      } finally {renderer.setRenderTarget(prior);}
    },
    dispose(){
      if(uniforms.uPorchShade){
        uniforms.uPorchShade.value=0;
        if(uniforms.uStreetCount)uniforms.uStreetCount.value=0;
        uniforms.uPorchDepth.value=null;
      }
      target?.dispose();
      copies.forEach(mesh=>mesh.dispose());
      depth.dispose();
    },
  };
}
