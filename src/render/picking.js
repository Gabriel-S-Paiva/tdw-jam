import * as THREE from 'three';

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
const v = new THREE.Vector3();

function toScreen(camera, rect, x, y, z) {
  v.set(x, y, z).project(camera);
  return [((v.x + 1) / 2) * rect.width, ((1 - v.y) / 2) * rect.height];
}

// Escolhe a peça editável cujo centro visível está mais perto do ponteiro, no ecrã.
// Na vista isométrica as peças sobrepõem-se; assim cada uma fica com a sua fatia do ecrã
// e a da frente não rouba o clique à de trás. `reach` é o raio máximo, em casas.
export function pickPiece(camera, canvas, pickables, clientX, clientY, reach = 0.75) {
  const rect = canvas.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const [ax, ay] = toScreen(camera, rect, 0, 0, 0);
  const [bx, by] = toScreen(camera, rect, 1, 0, 0);
  const cell = Math.hypot(bx - ax, by - ay);

  let best = null;
  let bestD = (cell * reach) ** 2;
  for (const p of pickables) {
    const [sx, sy] = toScreen(camera, rect, p.x, p.y, p.z);
    const d = (sx - px) ** 2 + (sy - py) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p.id;
    }
  }
  return best;
}

// Ponto do chão sob o ponteiro, para arrastar peças pelo carril.
export function pickGround(camera, canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.intersectPlane(ground, hit) ? hit.clone() : null;
}
