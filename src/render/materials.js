import * as THREE from 'three';

export const COLORS = {
  stone: 0x4a505c,
  stoneDark: 0x30353f,
  stoneLight: 0x6a7180,
  light: 0xffe2b0,
  amber: 0xffb347,
  focus: 0xffffff,
};

// Textura da face dos espelhos: vidro prateado com dois reflexos em diagonal.
function mirrorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, '#ffffff');
  base.addColorStop(1, '#9fb6c8');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 128);
  g.globalAlpha = 0.55;
  g.fillStyle = '#ffffff';
  for (const [x, w] of [[40, 26], [92, 10]]) {
    g.beginPath();
    g.moveTo(x, 128);
    g.lineTo(x + w, 128);
    g.lineTo(x + w + 70, 0);
    g.lineTo(x + 70, 0);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Brilho redondo para o ponto onde o feixe bate num espelho.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Núcleo pequeno e quente; o resto da face fica com o reflexo normal.
  r.addColorStop(0, 'rgba(255, 244, 222, 0.95)');
  r.addColorStop(0.12, 'rgba(255, 196, 107, 0.75)');
  r.addColorStop(0.4, 'rgba(255, 160, 50, 0.18)');
  r.addColorStop(0.7, 'rgba(255, 160, 50, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const mirrorMap = mirrorTexture();

export const materials = {
  floor: new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.95, metalness: 0 }),
  floorEdge: new THREE.LineBasicMaterial({ color: 0x8a93a6, transparent: true, opacity: 0.18 }),
  plinth: new THREE.MeshStandardMaterial({ color: COLORS.stoneDark, roughness: 0.9 }),
  stoneLight: new THREE.MeshStandardMaterial({ color: COLORS.stoneLight, roughness: 0.85 }),
  block: new THREE.MeshStandardMaterial({ color: 0x3a3f49, roughness: 1 }),
  // Vidro espelhado: metal polido que reflete o ambiente (definido na cena), com um leve brilho próprio
  // para se ler mesmo à sombra. Cada espelho usa uma cópia, porque acende quando o feixe lhe bate.
  mirrorGlass: new THREE.MeshPhysicalMaterial({
    color: 0xd6f3ff, map: mirrorMap, metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05,
    envMapIntensity: 1.5, emissive: 0x3aa8d8, emissiveMap: mirrorMap, emissiveIntensity: 0.35,
  }),
  mirrorFrame: new THREE.MeshStandardMaterial({ color: 0xa6b2c4, metalness: 0.9, roughness: 0.32 }),
  // Brilho dentro do vidro: uma camada aditiva sobre a face, recortada pela moldura.
  mirrorGlow: new THREE.MeshBasicMaterial({
    map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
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
  hint: new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.9, depthTest: false }),
  prismCrystal: new THREE.MeshStandardMaterial({
    color: 0xe6f0ff, roughness: 0.1, metalness: 0.1, emissive: 0x7fa8d8, emissiveIntensity: 0.8,
    transparent: true, opacity: 0.85, flatShading: true,
  }),
  // Carril: metal claro com uma linha de luz por cima, para se ver em qualquer zona.
  rail: new THREE.MeshStandardMaterial({ color: 0x7d889c, roughness: 0.35, metalness: 0.7 }),
  railGlow: new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.9 }),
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
