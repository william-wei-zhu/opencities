import * as THREE from "three";
import type { Post } from "./explore/things.ts";
import type { Ground } from "./hills.ts";
import type { Pavement } from "./verandas.ts";
import { foliage } from "./courtyard-plants.ts";

// Screened procedural candidates, not mapped street-light or tree records.
// [east, north, outward east, outward north, kind: 0 planting / 1 lamp].
export type VergeItem = [number,number,number,number,0|1];

export function streetVerges(scene: THREE.Scene, ground: Ground, uniforms: THREE.ShaderMaterial["uniforms"], paving:Pavement, small:boolean) {
  const mat=new THREE.ShaderMaterial({
    uniforms, vertexShader: `
      uniform vec3 uGround,uSun;
      varying vec3 shade;
      void main(){
        mat3 m=mat3(instanceMatrix);
        vec3 size=vec3(length(m[0]),length(m[1]),length(m[2]));
        vec3 n=normalize(m*(normal/max(size*size,vec3(.0001))));
        shade=instanceColor*uGround*(.72+.22*max(n.y,0.)+.31*max(dot(n,uSun),0.));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,fragmentShader:`varying vec3 shade;void main(){gl_FragColor=vec4(shade,1.);}`
  });
  const bulbMat=new THREE.ShaderMaterial({
    uniforms:{uNight:uniforms.uNight||{value:0}},
    vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uNight;void main(){gl_FragColor=vec4(mix(vec3(.58,.54,.43),vec3(1.,.82,.47),smoothstep(.02,.65,uNight)),1.);}`
  });
  const make=(g:THREE.BufferGeometry,m:THREE.ShaderMaterial,cap:number)=>{
    const mesh=new THREE.InstancedMesh(g,m,cap);
    mesh.setColorAt(0,new THREE.Color(0xffffff)); mesh.count=0;mesh.frustumCulled=false;
    scene.add(mesh);return mesh;
  };
  const poles=make(new THREE.CylinderGeometry(.5,.5,1,8),mat,384);
  const arms=make(new THREE.BoxGeometry(),mat,384);
  const leaves=make(foliage(),mat,384);
  const bulbs=make(new THREE.BoxGeometry(),bulbMat,128);
  const meshes=[poles,arms,leaves,bulbs];
  const t=new THREE.Object3D(), color=new THREE.Color();

  function part(mesh:THREE.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0) {
    if(mesh.count>=mesh.instanceMatrix.count)return;
    t.position.set(x,y,z);t.rotation.set(0,angle,0);t.scale.set(w,h,d);t.updateMatrix();
    mesh.setMatrixAt(mesh.count,t.matrix);mesh.setColorAt(mesh.count++,color.setHex(c,THREE.LinearSRGBColorSpace));
  }
  const clearLight=()=>{if(uniforms.uStreetCount)uniforms.uStreetCount.value=0;};
  return {
    follow(near: VergeItem[],posts:Post[]) {
      for(const mesh of meshes)mesh.count=0;
      let count=0;
      const lights=uniforms.uStreetLamps?.value as THREE.Vector3[]|undefined;
      for(const r of near.slice(0,small?40:128)){
        const [a,b,nx,ny,kind]=r,zz=-b,raw=ground(a,zz),y=paving?paving.floor(a,raw,zz):raw;
        const angle=Math.atan2(-ny,-nx);
        if(kind===1){
          posts.push({x:a,z:zz,r:.11,tall:6.15});
          const height=6.15,px=a-nx*.80,pz=zz+ny*.80;
          // Small base, tapered-looking pole, projecting head and a warm luminous panel.
          part(poles,a,y+.18,zz,.23,.36,.23,0x596267);
          part(poles,a,y+height*.5,zz,.115,height,.115,0x646e71);
          part(arms,a-nx*.46,y+height-.08,zz+ny*.46,1.02,.095,.095,0x687276,angle);
          part(arms,px,y+height-.13,pz,.48,.17,.24,0x626c70,angle);
          part(bulbs,px,y+height-.225,pz,.36,.035,.17,0xffd69c,angle);
          if(lights && count<lights.length)lights[count++].set(px,y+height-.24,pz);
        }else{
          // Confined foliage keeps the screened road/verge clear. Height and tint are deterministic.
          const seed=Math.abs(Math.sin(a*12.9898+b*78.233)), h=.66+.60*seed;
          part(poles,a,y+h*.40,zz,.075,h*.80,.075,0x6b513a);
          part(leaves,a,y+h*.72,zz,.96,h,.96,[0x496333,0x657e3e,0x385429][Math.floor(seed*3)%3],seed*6.28);
        }
      }
      if(uniforms.uStreetCount)uniforms.uStreetCount.value=count;
      for(const mesh of meshes){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
    },
    dispose(){clearLight();for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose();}mat.dispose();bulbMat.dispose();}
  };
}
