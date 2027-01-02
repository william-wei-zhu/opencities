// The code that /use and /llms.txt show for building a game. Run it against the published package whenever it or the package changes.
export const INSTALL = "npm install opencities three";

export const GAME = `import * as THREE from "three";
import { loadCity } from "opencities/three";

const scene = new THREE.Scene();

// 1.5 km around the Ferry Building in San Francisco.
const city = await loadCity("us/san-francisco", { at: [37.7955, -122.3937], radius: 1500 });
scene.add(city.group);

// Start your car at a latitude and longitude, on the ground.
const car = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 4.5), new THREE.MeshStandardMaterial({ color: "red" }));
car.position.copy(city.toScene([37.7946, -122.3951]));
scene.add(car);

// Every frame, after moving it, keep it on the ground.
car.position.y = city.ground(car.position.x, car.position.z);

// Show the credit that the map data's license asks for.
document.querySelector("#credit").innerHTML = city.credit.html;`;

/** The complete examples in the repository. */
export const EXAMPLES = [
  { name: "three.js", path: "examples/three" },
  { name: "React", path: "examples/react" },
  { name: "CesiumJS", path: "examples/cesium" },
] as const;
