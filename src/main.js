import './fonts.js';
import * as THREE from 'three';
import { loadLevel } from './engine/level.js';
import { Session, railReach } from './engine/state.js';
import { traceBeams, isSolved } from './engine/beam.js';
import { createScene } from './render/scene.js';
import { createBoard, cellToWorld } from './render/board.js';
import { createBeamView } from './render/beamView.js';
import { pickPiece, pickGround } from './render/picking.js';
import { createHud } from './ui/hud.js';
import { bindInput } from './ui/input.js';
import { createAudio } from './audio/audio.js';
import curso from './content/index.js';

const levelDefs = Object.entries(import.meta.glob('./levels/*.json', { eager: true, import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, def]) => def);
const totalTowers = levelDefs.reduce((n, d) => n + d.pieces.filter((p) => p.type === 'tower').length, 0);

const app = document.getElementById('app');
const view = createScene(app);
const { renderer, scene, camera } = view;
const canvas = renderer.domElement;
const audio = createAudio();

let index = 0;
let level;
let session;
let board;
let beam;
let lit = new Set();
let seenFacts = new Set();
let beamLength = 0;
let selected = null;
let keyboardMode = false;
let locked = true;
let drag = null;
const railDir = {};

const soundState = () => ({ all: !audio.muted, music: !audio.musicMuted });

const hud = createHud(app, {
  onUndo: () => act(() => session.undo(), audio.undo),
  onReset: () => act(() => session.reset(), audio.reset),
  onMenu: () => openMenu(),
  onNavigate: () => audio.hover(),
  onSound: (kind) => {
    if (kind === 'all') audio.setMuted(!audio.muted);
    else audio.setMusicMuted(!audio.musicMuted);
    return soundState();
  },
  sound: soundState(),
});
document.addEventListener('click', (e) => {
  if (e.target.closest?.('button, a')) audio.ui();
});

const content = () => curso.levels[level.id] ?? { towers: {} };

function load(i) {
  if (board) scene.remove(board.root, beam.root);
  index = i;
  level = loadLevel(levelDefs[i]);
  session = new Session(level);
  board = createBoard(level, session.state);
  beam = createBeamView(level);
  scene.add(board.root, beam.root);
  view.frame(board.box);
  lit = new Set();
  seenFacts = new Set();
  beamLength = 0;
  drag = null;
  selected = level.editable[0]?.id ?? null;
  board.setFocus(keyboardMode ? selected : null);
  hud.setLevel(i, levelDefs.length, content().caption);
  hud.hideFacts();
  refresh({ quiet: true });
}

function refresh({ quiet = false } = {}) {
  const result = traceBeams(level, session.state);
  board.setState(session.state, result);
  beam.set(result.segments);

  // Torres que acenderam agora: clarão, som e, da primeira vez, o facto do curso.
  const newly = level.towers.filter((t) => result.lit.has(t.id) && !lit.has(t.id));
  const facts = [];
  newly.forEach((t, i) => {
    board.flash(t.id);
    if (!quiet) {
      audio.tower(result.lit.size - newly.length + i);
      view.shakeCamera();
    }
    if (!seenFacts.has(t.id) && content().towers[t.id]) {
      seenFacts.add(t.id);
      facts.push(content().towers[t.id]);
    }
  });
  lit = new Set(result.lit);

  const length = result.segments.reduce((a, s) => a + Math.abs(s.x1 - s.x0) + Math.abs(s.y1 - s.y0), 0);
  if (!quiet && length > beamLength + 0.5 && !newly.length) audio.beam();
  beamLength = length;
  audio.setProgress(level.zone, result.lit.size);

  if (isSolved(level, result) && !quiet) {
    locked = true;
    board.setFocus(null);
    board.setHover(null);
    canvas.style.cursor = '';
    audio.solved();
    // Deixa ver a última torre a acender e abre o resumo do nível; avança só quando o jogador quiser.
    setTimeout(async () => {
      hud.hideFacts();
      await hud.showLevelDone({
        caption: content().caption,
        name: content().name ?? level.name,
        facts: level.towers.map((t) => content().towers[t.id]).filter(Boolean),
      });
      advance();
    }, 1400);
  } else if (facts.length) {
    hud.showFacts(facts, 6000);
  }
}

async function advance() {
  hud.hideFacts();
  const next = levelDefs[index + 1];
  if (!next || next.zone !== level.zone) await hud.showZone(curso.zones[level.zone]);

  if (next) {
    await hud.fade(true);
    load(index + 1);
    locked = false;
    hud.fade(false);
  } else {
    await hud.showEnd(curso.end, totalTowers);
    await hud.fade(true);
    load(0);
    locked = false;
    hud.fade(false);
  }
}

function act(fn, sound) {
  if (locked) return;
  if (fn()) {
    sound?.();
    refresh();
  }
}

function rotate(id) {
  act(() => session.rotate(id), () => audio.rotate(session.state.rot[id]));
}

// Um clique numa peça deslizante avança uma casa; no fim do carril, volta para trás.
function step(id) {
  const reach = railReach(level, session.state, id);
  const here = session.state.pos[id];
  let dir = railDir[id] ?? 1;
  if (!reach.includes(here + dir)) dir = -dir;
  railDir[id] = dir;
  if (reach.includes(here + dir)) act(() => session.move(id, here + dir), audio.slide);
}

function activate(id) {
  const piece = level.byId.get(id);
  if (piece.rotatable) rotate(id);
  else if (piece.rail) step(id);
}

// Seleção pelo teclado: a peça editável mais próxima no sentido da seta, medido no ecrã.
const tmp = new THREE.Vector3();
function screenPos(id) {
  const p = level.byId.get(id);
  const c = p.rail ? p.rail[session.state.pos[id]] : p;
  cellToWorld(level, c.x, c.y, tmp);
  tmp.y = 0.4;
  tmp.project(camera);
  return [tmp.x, -tmp.y];
}

function moveSelection([vx, vy]) {
  if (!selected) return;
  const [sx, sy] = screenPos(selected);
  let best = null;
  let bestScore = Infinity;
  for (const p of level.editable) {
    if (p.id === selected) continue;
    const [px, py] = screenPos(p.id);
    const dx = px - sx;
    const dy = py - sy;
    const along = dx * vx + dy * vy;
    if (along <= 0) continue;
    const score = along + Math.abs(dx * vy - dy * vx) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = p.id;
    }
  }
  if (best) selected = best;
}

// No toque o alcance é maior: o dedo é menos preciso que o rato.
const pick = (x, y, type) => pickPiece(camera, canvas, board.pickables(), x, y, type === 'touch' ? 0.95 : 0.75);

const usePointer = () => {
  keyboardMode = false;
  board.setFocus(null);
};

bindInput(canvas, {
  tap(x, y, type) {
    usePointer();
    const id = pick(x, y, type);
    if (id) {
      selected = id;
      activate(id);
    }
  },
  press(x, y, type) {
    if (locked) return false;
    const id = pick(x, y, type);
    if (!id || !level.byId.get(id).rail) return false;
    drag = { id, index: session.state.pos[id], reach: [session.state.pos[id], ...railReach(level, session.state, id)] };
    return true;
  },
  drag(x, y) {
    if (!drag) return;
    usePointer();
    const g = pickGround(camera, canvas, x, y);
    if (!g) return;
    const piece = level.byId.get(drag.id);
    let best = drag.index;
    let bestD = Infinity;
    for (const i of drag.reach) {
      const w = cellToWorld(level, piece.rail[i].x, piece.rail[i].y, tmp);
      const d = (w.x - g.x) ** 2 + (w.z - g.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best !== drag.index) {
      drag.index = best;
      board.preview(drag.id, best);
    }
  },
  release(cancelled) {
    if (!drag) return;
    const { id, index: target } = drag;
    drag = null;
    selected = id;
    if (cancelled || target === session.state.pos[id]) {
      board.preview(id, session.state.pos[id]);
      return;
    }
    act(() => session.move(id, target), audio.slide);
  },
  hover(x, y) {
    const id = locked || x == null ? null : pick(x, y, 'mouse');
    board.setHover(id);
    canvas.style.cursor = id ? 'pointer' : '';
  },
  move(v) {
    if (locked) return;
    if (keyboardMode) moveSelection(v);
    keyboardMode = true;
    board.setFocus(selected);
  },
  activateSelected() {
    if (!selected || locked) return;
    keyboardMode = true;
    board.setFocus(selected);
    activate(selected);
  },
  undo: () => act(() => session.undo(), audio.undo),
  reset: () => act(() => session.reset(), audio.reset),
});

// Voltar ao menu inicial a meio do jogo: "Continuar" retoma o nível, "Recomeçar" volta ao primeiro.
async function openMenu() {
  if (locked) return;
  locked = true;
  board.setFocus(null);
  board.setHover(null);
  hud.hideFacts();
  view.setDrift(true);
  audio.setMode('menu');
  const choice = await hud.showIntro(curso.intro, { resume: true });
  audio.setMode('game');
  if (choice === 'restart') {
    await hud.fade(true);
    load(0);
    hud.fade(false);
  }
  view.setDrift(false);
  locked = false;
}

// Ecrã inicial: o primeiro nível por trás, com a câmara a derivar devagar.
// Em desenvolvimento, ?nivel=N começa diretamente no nível N.
const startAt = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('nivel')) - 1 : -1;
load(startAt > 0 && startAt < levelDefs.length ? startAt : 0);
view.setDrift(true);
// A música do menu fica pronta já; começa a tocar na primeira interação com a página.
audio.init();
audio.setMode('menu');
hud.showIntro(curso.intro).then(() => {
  audio.setMode('game');
  audio.start();
  audio.setProgress(level.zone, lit.size);
  view.setDrift(false);
  locked = false;
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  view.update(dt, clock.elapsedTime);
  board.update(dt, clock.elapsedTime);
  renderer.render(scene, camera);
});
