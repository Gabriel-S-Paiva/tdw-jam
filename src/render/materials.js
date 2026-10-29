import * as THREE from 'three';

export const COLORS = {
  stone: 0x4a505c,
  stoneDark: 0x30353f,
  stoneLight: 0x6a7180,
  light: 0xffe2b0,
  amber: 0xffb347,
  focus: 0xffffff,
};

export const materials = {
  floor: new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.95, metalness: 0 }),
  floorEdge: new THREE.LineBasicMaterial({ color: 0x8a93a6, transparent: true, opacity: 0.18 }),
  plinth: new THREE.MeshStandardMaterial({ color: COLORS.stoneDark, roughness: 0.9 }),
  stoneLight: new THREE.MeshStandardMaterial({ color: COLORS.stoneLight, roughness: 0.85 }),
  block: new THREE.MeshStandardMaterial({ color: 0x3a3f49, roughness: 1 }),
  mirrorFace: new THREE.MeshStandardMaterial({
    color: 0xdfe6f2, roughness: 0.2, metalness: 0.6, emissive: 0x8a7a60, side: THREE.DoubleSide,
  }),
  mirrorBack: new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.9 }),
  marker: new THREE.MeshBasicMaterial({ color: 0xc9ced8 }),
  emitterCore: new THREE.MeshBasicMaterial({ color: COLORS.light }),
  beamCore: new THREE.MeshBasicMaterial({ color: 0xfff4de }),
  beamGlow: new THREE.MeshBasicMaterial({
    color: COLORS.amber, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false,
  }),
  focus: new THREE.MeshBasicMaterial({ color: COLORS.focus, transparent: true, opacity: 0.9, depthTest: false }),
  hover: new THREE.MeshBasicMaterial({ color: COLORS.focus, transparent: true, opacity: 0.45, depthTest: false }),
  prismCrystal: new THREE.MeshStandardMaterial({
    color: 0xe6f0ff, roughness: 0.1, metalness: 0.1, emissive: 0x7fa8d8, emissiveIntensity: 0.8,
    transparent: true, opacity: 0.85, flatShading: true,
  }),
  rail: new THREE.MeshStandardMaterial({ color: 0x1a1d23, roughness: 0.6, metalness: 0.4 }),
  wave: new THREE.MeshBasicMaterial({
    color: COLORS.amber, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false,
  }),
};

// Cada par de portais tem a sua cor (e, no tabuleiro, a sua forma de anel).
const PORTAL_COLORS = [0x6fd3ff, 0xd58cff, 0x7dffb0];
export function portalMaterials(i) {
  const color = PORTAL_COLORS[i % PORTAL_COLORS.length];
  return {
    color,
    ring: new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, roughness: 0.4 }),
    disc: new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  };
}

export function crystalMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0x9aa3b5, roughness: 0.3, metalness: 0.2, emissive: COLORS.amber, emissiveIntensity: 0,
    flatShading: true,
  });
}
