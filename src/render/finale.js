import * as THREE from 'three';
import { materials, COLORS } from './materials.js';

// Cena final: uma torre por cada torre acesa no jogo, a desenhar o logótipo TDW.
// Acendem uma a uma, ligadas por feixes, enquanto a câmara se afasta até se ver a figura inteira.

// Traço central das letras do logótipo TDW, nas coordenadas do SVG (1106 × 426, y para baixo).
// Cada traço é uma linha aberta; os feixes ligam torres seguidas do mesmo traço.
const STROKES = [
  // T: barra de cima com as pontas viradas para baixo, a haste e a base.
  [[37, 150], [37, 25], [276, 25], [276, 150]],
  [[156, 25], [156, 401]],
  [[50, 401], [250, 401]],
  // D: haste e a curva.
  [[390, 401], [390, 25], [480, 25], [565, 60], [605, 140], [612, 213], [600, 300], [560, 370], [480, 401], [390, 401]],
  // W: a forma em ziguezague que sobe para a direita.
  [[730, 0], [730, 400], [918, 230], [918, 370], [1090, 250]],
];
const CENTER = [553, 213];
const SCALE = 0.0075;
// Na vista isométrica, o chão na direção do ecrã para baixo aparece encolhido (~0,577): compensa-se.
const SQUASH = 1 / Math.sqrt(1 / 3);
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const DOWN = new THREE.Vector3(1, 0, 1).normalize();

const STEP = 0.18; // segundos entre torres
const HOLD = 4.5; // segundos com a figura completa: tempo para ler os nomes dos professores

// Usa os vértices de todos os traços e, se faltarem torres, divide ao meio os segmentos mais longos.
function strokePoints(count) {
  const strokes = STROKES.map((pts) => pts.map((p) => [...p]));
  const total = () => strokes.reduce((n, s) => n + s.length, 0);
  while (total() < count) {
    let best = null;
    strokes.forEach((s, si) =>
      s.slice(1).forEach((p, i) => {
        const len = Math.hypot(p[0] - s[i][0], p[1] - s[i][1]);
        if (!best || len > best.len) best = { si, i, len };
      }),
    );
    const s = strokes[best.si];
    const [a, b] = [s[best.i], s[best.i + 1]];
    s.splice(best.i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  return strokes;
}

const geo = {
  plinth: new THREE.BoxGeometry(0.34, 0.06, 0.34),
  shaft: new THREE.CylinderGeometry(0.07, 0.1, 0.7, 6),
  crystal: new THREE.OctahedronGeometry(0.11, 0),
  beam: new THREE.BoxGeometry(1, 0.04, 0.04),
  beamGlow: new THREE.BoxGeometry(1, 0.14, 0.14),
};

export function createFinale(count, { reduceMotion = false } = {}) {
  const root = new THREE.Group();

  // Grelha de planta técnica por baixo, como no 1.º ano.
  const grid = new THREE.GridHelper(40, 80, 0x00ccff, 0x00ccff);
  grid.material.transparent = true;
  grid.material.opacity = 0.08;
  grid.material.depthWrite = false;
  root.add(grid);

  const strokes = strokePoints(count);
  const toWorld = ([x, y]) =>
    new THREE.Vector3()
      .addScaledVector(RIGHT, (x - CENTER[0]) * SCALE)
      .addScaledVector(DOWN, (y - CENTER[1]) * SCALE * SQUASH);
  const pos = [];
  const links = [];
  for (const s of strokes) {
    s.forEach((p, k) => {
      if (k) links.push([pos.length - 1, pos.length]);
      pos.push(toWorld(p));
    });
  }

  const towers = pos.map((p) => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(geo.plinth, materials.plinth);
    plinth.position.y = 0.03;
    const shaft = new THREE.Mesh(geo.shaft, materials.stoneLight);
    shaft.position.y = 0.41;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b5, emissive: COLORS.amber, emissiveIntensity: 0, flatShading: true,
    });
    const crystal = new THREE.Mesh(geo.crystal, mat);
    crystal.position.y = 0.88;
    g.add(plinth, shaft, crystal);
    g.position.copy(p);
    root.add(g);
    return { g, crystal, mat, lit: 0 };
  });

  // Feixes entre torres seguidas do mesmo traço, que crescem à medida que a luz passa.
  const beams = links.map(([i, j]) => {
    const a = pos[i];
    const b = pos[j];
    const len = a.distanceTo(b);
    const group = new THREE.Group();
    group.position.copy(a).setY(0.5);
    group.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    const core = new THREE.Mesh(geo.beam, materials.beamCore);
    const glow = new THREE.Mesh(geo.beamGlow, materials.beamGlow);
    // Caixas de comprimento 1 a começar na torre; o pivô estica-as até ao comprimento do feixe.
    for (const m of [core, glow]) m.position.x = 0.5;
    const pivot = new THREE.Group();
    pivot.add(core, glow);
    group.add(pivot);
    root.add(group);
    return { pivot, len, from: i };
  });

  const box = new THREE.Box3();
  for (const p of pos) box.expandByPoint(p);
  box.min.y = 0;
  box.max.y = 1.2;
  box.expandByScalar(0.6);

  let t = 0;
  let resolveDone;
  const done = new Promise((r) => (resolveDone = r));
  // A figura pode ter mais torres do que as pedidas, se os vértices não couberem.
  const n = pos.length;
  const total = n * STEP + HOLD;
  let lastLit = -1;
  let onLight = null;

  function update(dt) {
    t += reduceMotion ? total : dt;
    const progress = t / STEP;
    towers.forEach((tw, i) => {
      const goal = progress >= i ? 1 : 0;
      tw.lit += (goal - tw.lit) * (1 - Math.exp(-dt * 8));
      tw.mat.emissiveIntensity = tw.lit * 3;
      tw.crystal.rotation.y += dt * (0.4 + tw.lit);
    });
    beams.forEach((bm) => {
      const f = Math.min(1, Math.max(0, progress - bm.from));
      bm.pivot.scale.x = Math.max(0.0001, f * bm.len);
    });
    const litNow = Math.min(n - 1, Math.floor(progress));
    while (lastLit < litNow) onLight?.(++lastLit);
    if (t >= total && resolveDone) {
      resolveDone();
      resolveDone = null;
    }
  }

  // Progresso da animação, de 0 a 1, para a câmara se afastar ao mesmo ritmo.
  const progress01 = () => Math.min(1, t / (n * STEP));

  return {
    root,
    box,
    update,
    progress: progress01,
    done,
    onLight(fn) {
      onLight = fn;
    },
  };
}
