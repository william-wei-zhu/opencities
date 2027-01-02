import * as THREE from "three";

// Folded pairs of leaves around ascending shoots. One shared geometry serves
// small window boxes, flowering climbers and the larger garden crowns.
export function foliage() {
  const positions:number[]=[], indices:number[]=[];
  let seed=381;
  function roll(){
    seed=Math.imul(1664525,seed)+1013904223;
    return (seed>>>0)/4294967296;
  }
  const point=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  function blade(base:THREE.Vector3,angle:number,size:number,rise:number) {
    const dir=point(Math.cos(angle),rise,Math.sin(angle)).normalize().multiplyScalar(size);
    const cross=point(-Math.sin(angle),0,Math.cos(angle)).multiplyScalar(size*.255);
    const ridge=base.clone().addScaledVector(dir,.46);
    ridge.y+=size*.11;
    const tip=base.clone().add(dir);
    const start=positions.length/3;
    for(const p of [base,ridge.clone().sub(cross),ridge.clone().add(cross),tip]){
      positions.push(p.x,p.y,p.z);
    }
    indices.push(start,start+1,start+2,start+1,start+3,start+2,
      start+2,start+1,start,start+2,start+3,start+1);
  }
  for(let j=0;j<19;j++){
    const axis=j*2.4, spread=.04+.29*roll(), height=.91-.87*spread+.09*roll();
    for(let k=0;k<9;k++){
      const t=(k+.4)/9, r=spread*Math.sqrt(t);
      const root=point(r*Math.cos(axis),t*height-.5,r*Math.sin(axis));
      blade(root,axis+k*2.42,.119+.077*roll(),.29+roll()-.58*t);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  // Use a rounded canopy normal to light both sides without hard black backs.
  const normals=[];
  for(let i=0;i<positions.length;i+=3) {
    const v=point(positions[i],positions[i+1]*.56+.17,positions[i+2]).normalize();
    normals.push(v.x,v.y,v.z);
  }
  geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
  return geometry;
}
