import * as THREE from 'three';

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

function aim(camera, canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}

// Devolve o id da peça editável sob o ponto (clientX, clientY), ou null.
export function pickPiece(camera, canvas, hitBoxes, clientX, clientY) {
  aim(camera, canvas, clientX, clientY);
  const h = raycaster.intersectObjects(hitBoxes, false)[0];
  return h ? h.object.userData.pieceId : null;
}

// Ponto do chão sob o ponteiro, para arrastar peças pelo carril.
export function pickGround(camera, canvas, clientX, clientY) {
  aim(camera, canvas, clientX, clientY);
  return raycaster.ray.intersectPlane(ground, hit) ? hit.clone() : null;
}
