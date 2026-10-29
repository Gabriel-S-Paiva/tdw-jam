import * as THREE from 'three';
import { materials, crystalMaterial, portalMaterials, COLORS } from './materials.js';
import { DX, DY } from '../engine/dirs.js';
import { positionOf } from '../engine/level.js';
import { rotationSteps } from '../engine/rules.js';
import { zoneStyle } from './zones.js';

export const BEAM_Y = 0.45;
const QUARTER = Math.PI / 2;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Grelha (x, y) → mundo (x, z), com o tabuleiro centrado na origem.
export function cellToWorld(level, x, y, out = new THREE.Vector3()) {
  return out.set(x - (level.width - 1) / 2, 0, y - (level.height - 1) / 2);
}

export function worldToCell(level, p) {
  return { x: Math.round(p.x + (level.width - 1) / 2), y: Math.round(p.z + (level.height - 1) / 2) };
}

// Rotação em y que leva o eixo -z (norte) para a direção d.
const dirAngle = (d) => -d * QUARTER;

// Pseudo-aleatório estável por célula.
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

const MIRROR_S = 0.36;
const MIRROR_H = 0.66;

// Triângulo SO–NO–SE extrudido para cima. Coordenadas da forma: (x, -z).
function mirrorPrismGeometry() {
  const s = MIRROR_S;
  const shape = new THREE.Shape([new THREE.Vector2(-s, -s), new THREE.Vector2(s, -s), new THREE.Vector2(-s, s)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: MIRROR_H, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

const geo = {
  tile: new THREE.BoxGeometry(0.96, 0.4, 0.96),
  plinthSquare: new THREE.BoxGeometry(0.8, 0.12, 0.8),
  plinthRound: new THREE.CylinderGeometry(0.42, 0.44, 0.12, 32),
  tick: new THREE.BoxGeometry(0.06, 0.02, 0.14),
  railArrow: new THREE.ConeGeometry(0.07, 0.16, 3),
  mirrorPrism: mirrorPrismGeometry(),
  mirrorFace: new THREE.PlaneGeometry(MIRROR_S * 2 * Math.SQRT2 - 0.04, MIRROR_H - 0.04),
  frameH: new THREE.BoxGeometry(MIRROR_S * 2 * Math.SQRT2, 0.035, 0.035),
  frameV: new THREE.BoxGeometry(0.035, MIRROR_H, 0.035),
  block: new THREE.BoxGeometry(0.86, 0.56, 0.86),
  emitterBody: new THREE.CylinderGeometry(0.22, 0.3, 0.7, 6),
  emitterNozzle: new THREE.BoxGeometry(0.16, 0.16, 0.36),
  emitterCore: new THREE.SphereGeometry(0.09, 16, 12),
  towerBase: new THREE.BoxGeometry(0.7, 0.3, 0.7),
  towerShaft: new THREE.CylinderGeometry(0.2, 0.26, 1.3, 8),
  towerCap: new THREE.CylinderGeometry(0.32, 0.22, 0.12, 8),
  crystal: new THREE.OctahedronGeometry(0.2, 0),
  prismCrystal: new THREE.OctahedronGeometry(0.24, 0),
  prismSlot: new THREE.BoxGeometry(0.1, 0.05, 0.78),
  prismFin: new THREE.BoxGeometry(0.06, 0.5, 0.22),
  portalRound: new THREE.TorusGeometry(0.3, 0.05, 10, 40),
  portalSquare: new THREE.TorusGeometry(0.32, 0.055, 6, 4),
  portalDisc: new THREE.CircleGeometry(0.27, 32),
  portalMark: new THREE.BoxGeometry(0.08, 0.08, 0.08),
  gate: new THREE.BoxGeometry(0.34, 0.5, 0.06),
  rail: new THREE.BoxGeometry(1, 0.03, 0.16),
  railCap: new THREE.BoxGeometry(0.22, 0.06, 0.22),
  railStrip: new THREE.BoxGeometry(1, 0.012, 0.045),
  railCapGlow: new THREE.BoxGeometry(0.1, 0.012, 0.1),
  focus: new THREE.RingGeometry(0.5, 0.57, 48),
  hover: new THREE.RingGeometry(0.46, 0.5, 48),
  hint: new THREE.RingGeometry(0.4, 0.5, 48),
  hintTarget: new THREE.RingGeometry(0.12, 0.2, 4),
  wave: new THREE.RingGeometry(0.9, 1, 64),
};

const squarePlinth = () => {
  const m = mesh(geo.plinthSquare, materials.plinth);
  m.position.y = 0.06;
  return m;
};

// As peças editáveis distinguem-se pela forma da base, não só pela cor:
// rotativas têm base redonda com quatro entalhes; deslizantes têm base quadrada com setas no sentido do carril.
function rotatableBase() {
  const g = new THREE.Group();
  g.add(mesh(geo.plinthRound, materials.plinth));
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(geo.tick, materials.marker);
    const a = i * QUARTER + Math.PI / 4;
    t.position.set(Math.sin(a) * 0.35, 0.07, Math.cos(a) * 0.35);
    t.rotation.y = a;
    g.add(t);
  }
  g.position.y = 0.06;
  return g;
}

function railBase(piece) {
  const g = new THREE.Group();
  g.add(mesh(geo.plinthSquare, materials.plinth));
  const horizontal = piece.rail[0].y === piece.rail[piece.rail.length - 1].y;
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(geo.railArrow, materials.marker);
    a.rotation.set(Math.PI / 2, 0, 0);
    a.rotation.order = 'YXZ';
    a.rotation.y = horizontal ? (s > 0 ? -QUARTER : QUARTER) : s > 0 ? Math.PI : 0;
    a.position.set(horizontal ? s * 0.3 : 0, 0.08, horizontal ? 0 : s * 0.3);
    g.add(a);
  }
  g.position.y = 0.06;
  return g;
}

const baseFor = (piece) => (piece.rail ? railBase(piece) : piece.rotatable ? rotatableBase() : squarePlinth());

function buildMirror(piece) {
  const g = new THREE.Group();
  g.add(baseFor(piece));
  // Prisma triangular: na rotação 0 ocupa a metade sudoeste e a face refletora (a hipotenusa)
  // aponta para nordeste, ligando os lados N e E. A forma lê-se em qualquer ângulo de câmara.
  const pivot = new THREE.Group();
  const body = mesh(geo.mirrorPrism, materials.mirrorBack);
  body.position.y = 0.12;

  // Face espelhada com moldura metálica, na hipotenusa do prisma, virada para nordeste.
  const panel = new THREE.Group();
  panel.position.set(0.014, 0.12 + MIRROR_H / 2, -0.014);
  panel.rotation.y = (3 * Math.PI) / 4;
  const glass = materials.mirrorGlass.clone();
  const face = mesh(geo.mirrorFace, glass, { cast: false });
  face.position.z = 0.004;
  panel.add(face);
  const w = MIRROR_S * Math.SQRT2;
  for (const y of [-MIRROR_H / 2, MIRROR_H / 2]) {
    const bar = mesh(geo.frameH, materials.mirrorFrame);
    bar.position.y = y;
    panel.add(bar);
  }
  for (const x of [-w, w]) {
    const bar = mesh(geo.frameV, materials.mirrorFrame);
    bar.position.x = x;
    panel.add(bar);
  }
  // Brilho onde o feixe reflete, dentro do vidro (o centro da célula fica sobre a face).
  const spark = new THREE.Mesh(geo.mirrorFace, materials.mirrorGlow.clone());
  spark.position.set(0, BEAM_Y - (0.12 + MIRROR_H / 2), 0.008);
  panel.add(spark);
  pivot.add(body, panel);
  g.add(pivot);

  g.userData.pivot = pivot;
  g.userData.glass = glass;
  g.userData.spark = spark;
  g.userData.hit = 0;
  return g;
}

// Prisma: cristal ao centro e uma ranhura no eixo por onde aceita o feixe.
// As duas aletas laterais marcam os lados por onde a luz sai.
function buildPrism(piece) {
  const g = new THREE.Group();
  g.add(baseFor(piece));
  const pivot = new THREE.Group();
  const slot = new THREE.Mesh(geo.prismSlot, materials.marker);
  slot.position.y = 0.14;
  const crystal = mesh(geo.prismCrystal, materials.prismCrystal, { cast: false });
  crystal.scale.set(1, 1.7, 1);
  crystal.position.y = BEAM_Y;
  for (const s of [-1, 1]) {
    const fin = mesh(geo.prismFin, materials.stoneLight);
    fin.position.set(s * 0.33, BEAM_Y, 0);
    pivot.add(fin);
  }
  pivot.add(slot, crystal);
  g.add(pivot);
  g.userData.pivot = pivot;
  g.userData.spin = crystal;
  return g;
}

function buildPortal(piece, pairIndex) {
  const g = new THREE.Group();
  g.add(squarePlinth());
  const mats = portalMaterials(pairIndex);
  // Pares distinguem-se pela forma do anel (redondo ou quadrado), além da cor.
  const ring = mesh(pairIndex % 2 ? geo.portalSquare : geo.portalRound, mats.ring);
  ring.rotation.x = -Math.PI / 2;
  if (pairIndex % 2) ring.rotation.z = Math.PI / 4;
  ring.position.y = BEAM_Y;
  const disc = new THREE.Mesh(geo.portalDisc, mats.disc);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = BEAM_Y;
  g.add(ring, disc);
  const marks = new THREE.Group();
  for (let i = 0; i <= pairIndex; i++) {
    const m = new THREE.Mesh(geo.portalMark, mats.ring);
    const a = (i / (pairIndex + 1)) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
    marks.add(m);
  }
  marks.position.y = BEAM_Y + 0.28;
  g.add(marks);
  const light = new THREE.PointLight(mats.color, 0.8, 2.5, 2);
  light.position.y = BEAM_Y + 0.2;
  g.add(light);
  g.userData.spin = marks;
  g.userData.disc = disc;
  return g;
}

function buildEmitter(piece) {
  const g = new THREE.Group();
  g.add(squarePlinth());
  const body = mesh(geo.emitterBody, materials.stoneLight);
  body.position.y = 0.42;
  g.add(body);
  const aim = new THREE.Group();
  aim.rotation.y = dirAngle(piece.dir);
  const nozzle = mesh(geo.emitterNozzle, materials.stoneLight);
  nozzle.position.set(0, BEAM_Y, -0.26);
  const core = new THREE.Mesh(geo.emitterCore, materials.emitterCore);
  core.position.set(0, BEAM_Y, -0.45);
  aim.add(nozzle, core);
  g.add(aim);
  const glow = new THREE.PointLight(COLORS.light, 1.5, 3, 2);
  glow.position.set(0, BEAM_Y + 0.3, 0);
  g.add(glow);
  return g;
}

function buildTower(piece) {
  const g = new THREE.Group();
  const base = mesh(geo.towerBase, materials.plinth);
  base.position.y = 0.15;
  const shaft = mesh(geo.towerShaft, materials.stoneLight);
  shaft.position.y = 0.95;
  const cap = mesh(geo.towerCap, materials.plinth);
  cap.position.y = 1.62;
  const crystal = mesh(geo.crystal, crystalMaterial(), { cast: false });
  crystal.position.y = 1.9;
  g.add(base, shaft, cap, crystal);

  if (piece.accept != null) {
    // Portão no lado por onde o feixe tem de chegar.
    const gate = mesh(geo.gate, materials.marker, { cast: false });
    gate.position.set(DX[piece.accept] * 0.38, BEAM_Y, DY[piece.accept] * 0.38);
    gate.rotation.y = dirAngle(piece.accept);
    g.add(gate);
  }

  const light = new THREE.PointLight(COLORS.amber, 0, 7, 1.6);
  light.position.y = 1.9;
  g.add(light);
  g.userData.crystal = crystal;
  g.userData.light = light;
  g.userData.glow = 0;
  g.userData.flash = 0;
  return g;
}

function buildBlock(piece) {
  const g = new THREE.Group();
  if (piece.rail) g.add(railBase(piece));
  const b = mesh(geo.block, materials.block);
  b.position.y = piece.rail ? 0.36 : 0.28;
  if (piece.rail) b.scale.set(0.85, 0.85, 0.85);
  b.rotation.y = piece.rail ? 0 : (hash(piece.x, piece.y) - 0.5) * 0.12;
  g.add(b);
  return g;
}

function buildRail(level, piece) {
  const g = new THREE.Group();
  const a = cellToWorld(level, piece.rail[0].x, piece.rail[0].y);
  const b = cellToWorld(level, piece.rail.at(-1).x, piece.rail.at(-1).y);
  const len = a.distanceTo(b);
  const bar = mesh(geo.rail, materials.rail, { cast: false });
  bar.scale.x = len;
  bar.position.copy(a).add(b).multiplyScalar(0.5);
  bar.position.y = 0.005;
  if (a.x === b.x) bar.rotation.y = QUARTER;
  const strip = new THREE.Mesh(geo.railStrip, materials.railGlow);
  strip.scale.x = len;
  strip.position.copy(bar.position);
  strip.position.y = 0.026;
  strip.rotation.y = bar.rotation.y;
  g.add(bar, strip);
  for (const p of [a, b]) {
    const cap = mesh(geo.railCap, materials.rail, { cast: false });
    cap.position.set(p.x, 0.02, p.z);
    const dot = new THREE.Mesh(geo.railCapGlow, materials.railGlow);
    dot.position.set(p.x, 0.056, p.z);
    g.add(cap, dot);
  }
  return g;
}

// Iniciais de um professor cinzeladas no topo de um bloco (easter egg): a textura base é a pedra
// escavada; a segunda, a ciano, só acende quando alguém clica no bloco.
function engravingTextures(initials) {
  const make = (draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.font = '600 120px "Chakra Petch", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    draw(g);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    carved: make((g) => {
      g.fillStyle = 'rgba(150, 165, 190, 0.5)';
      g.fillText(initials, 131, 133);
      g.fillStyle = 'rgba(3, 5, 10, 0.85)';
      g.fillText(initials, 128, 128);
    }),
    lit: make((g) => {
      g.shadowColor = '#00ccff';
      g.shadowBlur = 24;
      g.fillStyle = '#9eeaff';
      g.fillText(initials, 128, 128);
    }),
  };
}

// Constrói o tabuleiro de um nível e devolve as funções para o atualizar.
// `tribute`, se existir, grava as iniciais de um professor no bloco b1 (easter egg).
export function createBoard(level, initial, tribute = null) {
  const root = new THREE.Group();
  const views = new Map();

  const style = zoneStyle(level.zone);
  const tiles = [];
  const edges = new THREE.EdgesGeometry(geo.tile);
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (!level.floor[y][x]) continue;
      const floorMat = style.floors[Math.floor(hash(x + 7, y + 3) * style.floors.length)];
      // Com onda de luz, cada laje tem o seu material para acender na sua vez.
      const tile = mesh(geo.tile, style.wave ? floorMat.clone() : floorMat, { cast: false });
      cellToWorld(level, x, y, tile.position);
      tile.position.y = -0.2 - hash(x, y) * 0.05;
      tile.add(new THREE.LineSegments(edges, style.edge));
      root.add(tile);
      tiles.push(tile);
    }
  }

  // 3.º ano: partículas de luz a subir devagar à volta do tabuleiro.
  let particles = null;
  if (style.particles) {
    const n = 60;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * (level.width + 2);
      pos[i * 3 + 1] = Math.random() * 3;
      pos[i * 3 + 2] = (Math.random() - 0.5) * (level.height + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particles = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        color: 0x00ccff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.35,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    root.add(particles);
  }

  const pairs = [...new Set(level.pieces.filter((p) => p.type === 'portal').map((p) => [p.id, p.pair].sort().join()))];
  for (const piece of level.pieces) {
    let view;
    if (piece.type === 'mirror') view = buildMirror(piece);
    else if (piece.type === 'prism') view = buildPrism(piece);
    else if (piece.type === 'portal') view = buildPortal(piece, pairs.indexOf([piece.id, piece.pair].sort().join()));
    else if (piece.type === 'emitter') view = buildEmitter(piece);
    else if (piece.type === 'tower') view = buildTower(piece);
    else view = buildBlock(piece);

    const c = positionOf(piece, initial);
    cellToWorld(level, c.x, c.y, view.position);
    view.userData.target = view.position.clone();
    if (view.userData.pivot) {
      view.userData.rot = initial.rot[piece.id];
      view.userData.angle = dirAngle(view.userData.rot);
      view.userData.pivot.rotation.y = view.userData.angle;
    }
    if (piece.type === 'block') {
      // Os blocos seguem o material da zona; no 1.º ano ficam contornados, como num esboço.
      view.traverse((m) => {
        if (m.isMesh && m.material === materials.block) {
          m.material = style.block;
          if (style.blockEdges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), style.blockEdges));
        }
      });
    }
    root.add(view);
    views.set(piece.id, view);
    if (piece.rail) root.add(buildRail(level, piece));
  }

  const focus = new THREE.Mesh(geo.focus, materials.focus);
  focus.rotation.x = -Math.PI / 2;
  focus.renderOrder = 10;
  focus.visible = false;
  root.add(focus);
  let focusId = null;

  // Anel mais fino e mais ténue: mostra a peça que o ponteiro vai apanhar.
  const hover = new THREE.Mesh(geo.hover, materials.hover);
  hover.rotation.x = -Math.PI / 2;
  hover.renderOrder = 9;
  hover.visible = false;
  root.add(hover);
  let hoverId = null;

  // Dica: anel ciano a pulsar na peça e, para peças em carril, uma marca na casa de destino.
  const hint = new THREE.Mesh(geo.hint, materials.hint);
  hint.rotation.x = -Math.PI / 2;
  hint.renderOrder = 11;
  hint.visible = false;
  const hintTarget = new THREE.Mesh(geo.hintTarget, materials.hint);
  hintTarget.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  hintTarget.renderOrder = 11;
  hintTarget.visible = false;
  root.add(hint, hintTarget);
  let hintId = null;

  const waves = [];

  const box = new THREE.Box3(
    new THREE.Vector3(-level.width / 2, 0, -level.height / 2),
    new THREE.Vector3(level.width / 2, 1.4, level.height / 2),
  );

  function setState(state, result) {
    const bounced = new Set(result.bounces.map((b) => b.id));
    for (const piece of level.pieces) {
      const view = views.get(piece.id);
      if (view.userData.pivot) {
        // Roda pelo caminho mais curto: em frente ao rodar, para trás ao desfazer.
        const steps = rotationSteps(piece.type);
        let delta = (((state.rot[piece.id] - view.userData.rot) % steps) + steps) % steps;
        if (delta > steps / 2) delta -= steps;
        view.userData.rot = state.rot[piece.id];
        view.userData.angle -= delta * QUARTER;
      }
      if (piece.rail) {
        const c = positionOf(piece, state);
        cellToWorld(level, c.x, c.y, view.userData.target);
      }
      if (piece.type === 'tower') view.userData.lit = result.lit.has(piece.id);
      if (piece.type === 'mirror') view.userData.hitGoal = bounced.has(piece.id) ? 1 : 0;
    }
  }

  // Mostra uma peça deslizante noutra posição enquanto é arrastada, sem mudar o estado.
  function preview(id, index) {
    const piece = level.byId.get(id);
    const c = piece.rail[index];
    cellToWorld(level, c.x, c.y, views.get(id).userData.target);
  }

  function setFocus(id) {
    focusId = id && views.has(id) ? id : null;
    focus.visible = !!focusId;
  }

  function setHint(id, cell = null) {
    hintId = id && views.has(id) ? id : null;
    hint.visible = !!hintId;
    hintTarget.visible = !!(hintId && cell);
    if (cell) cellToWorld(level, cell.x, cell.y, hintTarget.position).setY(0.04);
  }

  function setHover(id) {
    hoverId = id && views.has(id) && id !== focusId ? id : null;
    hover.visible = !!hoverId;
  }

  // Easter egg: as iniciais no topo do bloco b1, quase invisíveis até alguém clicar nele.
  let engraving = null;
  const block = tribute && views.get('b1');
  if (block) {
    const stone = block.children.find((m) => m.isMesh);
    const { carved, lit } = engravingTextures(tribute.initials);
    const plane = new THREE.PlaneGeometry(0.62, 0.62);
    // Quase invisível: só um risco ténue na pedra. A pista é um brilho fraco que passa a cada 10 s.
    const carvedMat = new THREE.MeshBasicMaterial({ map: carved, transparent: true, opacity: 0.08, depthWrite: false });
    const carvedMesh = new THREE.Mesh(plane, carvedMat);
    const glintMat = new THREE.MeshBasicMaterial({ color: 0x9eeaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.62), glintMat);
    const litMat = new THREE.MeshBasicMaterial({ map: lit, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const litMesh = new THREE.Mesh(plane, litMat);
    for (const m of [carvedMesh, litMesh, glint]) {
      m.rotation.x = -Math.PI / 2;
      m.position.y = geo.block.parameters.height / 2 + 0.002;
      stone.add(m);
    }
    glint.rotation.z = Math.PI / 4;
    engraving = { block, stone, stoneX: stone.position.x, carvedMat, litMat, glint, glintMat, goal: 0, taps: 0, lastTap: 0, nudge: 0 };
    // Já encontrado noutra partida: fica aceso desde o início.
    if (tribute.found) {
      engraving.goal = 1;
      litMat.opacity = 1;
    }
  }

  function tributePickables() {
    if (!engraving) return [];
    const p = engraving.block.position;
    return [{ id: 'tribute', x: p.x, y: 0.5, z: p.z }];
  }

  // Três cliques seguidos no bloco revelam o sinal; cada clique faz a pedra tremer, como pista.
  // Devolve 'found' ao terceiro clique, 'tap' nos outros e null se já estava revelado.
  function tapTribute() {
    if (!engraving || engraving.goal) return null;
    const now = performance.now();
    engraving.taps = now - engraving.lastTap < 1200 ? engraving.taps + 1 : 1;
    engraving.lastTap = now;
    engraving.nudge = 1;
    if (engraving.taps < 3) return 'tap';
    engraving.goal = 1;
    return 'found';
  }

  // Centro visível de cada peça editável, para escolher pelo ecrã a mais próxima do ponteiro.
  const editableIds = level.pieces.filter((p) => p.editable).map((p) => p.id);
  function pickables() {
    return editableIds.map((id) => {
      const v = views.get(id);
      return { id, x: v.position.x, y: 0.35, z: v.position.z };
    });
  }

  // O momento de acender uma torre: clarão no cristal e uma onda de luz pelo chão.
  function flash(id, strong = true) {
    const view = views.get(id);
    view.userData.flash = strong ? 1 : 0.4;
    const wave = new THREE.Mesh(geo.wave, materials.wave.clone());
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(view.position.x, 0.02, view.position.z);
    wave.userData.t = 0;
    root.add(wave);
    waves.push(wave);
  }

  function update(dt, t) {
    const k = 1 - Math.exp(-dt * 14);
    if (style.wave) {
      // Os circuitos pulsam devagar, numa onda suave que atravessa o tabuleiro.
      for (const tile of tiles) {
        const phase = reduceMotion.matches ? 0 : t * 0.9 + (tile.position.x + tile.position.z) * 0.35;
        tile.material.emissiveIntensity = 0.25 + (0.5 + 0.5 * Math.sin(phase)) * 0.35;
      }
    }
    if (particles) {
      const p = particles.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + dt * 0.25;
        p.setY(i, y > 3 ? 0 : y);
      }
      p.needsUpdate = true;
    }
    for (const view of views.values()) {
      const { pivot, crystal, light, spin, disc, target } = view.userData;
      if (target) view.position.lerp(target, 1 - Math.exp(-dt * 12));
      if (pivot) {
        pivot.rotation.y += (view.userData.angle - pivot.rotation.y) * k;
        // Levanta um pouco enquanto roda e volta a assentar.
        pivot.position.y = Math.min(Math.abs(view.userData.angle - pivot.rotation.y), 1) * 0.1;
      }
      if (view.userData.glass) {
        const u = view.userData;
        u.hit += (u.hitGoal - u.hit) * (1 - Math.exp(-dt * 8));
        u.glass.emissiveIntensity = 0.35 + u.hit * 0.35;
        u.spark.material.opacity = u.hit * (0.8 + Math.sin(t * 5 + view.position.x * 3) * 0.2);
      }
      if (spin) spin.rotation.y += dt * 0.8;
      if (disc) disc.material.opacity = 0.55 + Math.sin(t * 3 + view.position.x) * 0.2;
      if (crystal) {
        const goal = view.userData.lit ? 1 : 0;
        view.userData.glow += (goal - view.userData.glow) * (1 - Math.exp(-dt * 5));
        view.userData.flash *= Math.exp(-dt * 3);
        const g = view.userData.glow;
        const f = view.userData.flash;
        crystal.material.emissiveIntensity = g * 3 + f * 6;
        crystal.scale.setScalar(1 + f * 0.6);
        crystal.rotation.y += dt * (0.3 + g * 1.2 + f * 6);
        crystal.position.y = 1.9 + Math.sin(t * 1.5) * 0.03 * (0.3 + g) + f * 0.15;
        light.intensity = g * 6 + f * 18;
      }
    }
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.userData.t += dt;
      const p = w.userData.t / 1.6;
      w.scale.setScalar(0.3 + p * 7);
      w.material.opacity = Math.max(0, 0.7 * (1 - p));
      if (p >= 1) {
        root.remove(w);
        w.material.dispose();
        waves.splice(i, 1);
      }
    }
    if (hintId) {
      const v = views.get(hintId);
      const pulse = 0.5 + Math.sin(t * 5) * 0.5;
      hint.position.set(v.position.x, 0.04, v.position.z);
      hint.scale.setScalar(1 + pulse * 0.12);
      materials.hint.opacity = 0.55 + pulse * 0.4;
    }
    if (hoverId) {
      const v = views.get(hoverId);
      hover.position.set(v.position.x, 0.03, v.position.z);
    }
    if (engraving) {
      const e = engraving;
      e.litMat.opacity += (e.goal - e.litMat.opacity) * (1 - Math.exp(-dt * 3));
      e.nudge *= Math.exp(-dt * 6);
      e.carvedMat.opacity = 0.08 + e.nudge * 0.45;
      e.stone.position.x = e.stoneX + (e.nudge > 0.05 ? (Math.random() - 0.5) * 0.04 * e.nudge : 0);
      // O brilho atravessa o topo do bloco durante 0,7 s a cada 10 s, só enquanto não foi encontrado.
      const phase = t % 10;
      const sweep = !e.goal && !reduceMotion.matches && phase < 0.7 ? phase / 0.7 : -1;
      e.glintMat.opacity = sweep < 0 ? 0 : Math.sin(sweep * Math.PI) * 0.35;
      e.glint.position.x = sweep < 0 ? 0 : (sweep - 0.5) * 0.6;
      e.glint.position.z = -e.glint.position.x;
    }
    if (focusId) {
      const v = views.get(focusId);
      focus.position.set(v.position.x, 0.03, v.position.z);
      focus.material.opacity = 0.65 + Math.sin(t * 4) * 0.25;
    }
  }

  return { root, box, style, pickables, tributePickables, tapTribute, setState, preview, setFocus, setHover, setHint, flash, update };
}
