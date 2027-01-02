import * as THREE from "three";

/** The soft dark patch under an animal, which also shows how high it flies. */
export const patch = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  vertexShader: "attribute vec4 aGo; varying vec2 vAt; varying float vDark; void main() { vAt = position.xz * 2.0; vDark = aGo.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec2 vAt; varying float vDark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vDark * (1.0 - smoothstep(0.25, 1.0, length(vAt)))); }" });
