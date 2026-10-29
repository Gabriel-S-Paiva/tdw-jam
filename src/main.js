import './fonts.js';
import * as THREE from 'three';
import { loadLevel } from './engine/level.js';
import { Session, railReach } from './engine/state.js';
import { traceBeams, isSolved } from './engine/beam.js';
import { createScene } from './render/scene.js';
import { createBoard, cellToWorld } from './render/board.js';
import { createBeamView } from './render/beamView.js';
import { createFinale } from './render/finale.js';
import { pickPiece, pickGround } from './render/picking.js';
import { createHud } from './ui/hud.js';
import { bindInput } from './ui/input.js';
import { createAudio } from './audio/audio.js';
import curso, { format } from './content/index.js';
import solucoes from './solucoes.json';
import { rotationSteps } from './engine/rules.js';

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
  onHint: () => showHint(),
  onSkip: () => skipLevel(),
  onMenu: () => openMenu(),
  onNavigate: () => audio.hover(),
  // Com o tdw-ware aberto por cima, o som do SINAL cala-se para não se misturarem.
  onBonus: (open) => audio.duck(open),
  onRiftHover: (on) => audio.riftHover(on),
  // Cartão secreto dos professores: a fenda abre e um sino por cada sinal já encontrado.
  onTribute: (lit) => {
    audio.rift();
    lit.forEach((on, i) => on && setTimeout(() => audio.chime(7 + i), 500 + i * 350));
  },
  foundSignals: () => foundSignals,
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

// Progresso guardado no browser: o nível onde o jogador ia. Sem armazenamento, o jogo funciona na mesma.
const SAVE_KEY = 'sinal-progresso';
function readProgress() {
  try {
    const i = Number(localStorage.getItem(SAVE_KEY));
    return Number.isInteger(i) && i > 0 && i < levelDefs.length ? i : 0;
  } catch {
    return 0;
  }
}
function saveProgress(i) {
  try {
    localStorage.setItem(SAVE_KEY, String(i));
  } catch {
    // Modo privado ou armazenamento bloqueado: o progresso vale só para esta sessão.
  }
}

// Quem já acabou o SINAL desbloqueia o tdw-ware no menu. Em desenvolvimento, ?desbloqueado simula isso.
const DONE_KEY = 'sinal-concluido';
function isCompleted() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('desbloqueado')) return true;
  try {
    return localStorage.getItem(DONE_KEY) === '1';
  } catch {
    return false;
  }
}
function markCompleted() {
  try {
    localStorage.setItem(DONE_KEY, '1');
  } catch {
    // Sem armazenamento: o desbloqueio vale só até fechar a página.
  }
  completedNow = true;
}
let completedNow = false;
const unlocked = () => completedNow || isCompleted();

// Sidequest dos sinais escondidos: as iniciais de cada professor que o jogador já encontrou.
const SIGNALS_KEY = 'sinal-sinais';
const foundSignals = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(SIGNALS_KEY) ?? '[]');
  if (Array.isArray(saved)) saved.forEach((s) => foundSignals.add(String(s)));
} catch {
  // Sem armazenamento: os sinais valem só para esta sessão.
}
function markSignal(initials) {
  foundSignals.add(initials);
  try {
    localStorage.setItem(SIGNALS_KEY, JSON.stringify([...foundSignals]));
  } catch {
    // Idem.
  }
}

function load(i) {
  saveProgress(i);
  if (board) scene.remove(board.root, beam.root);
  index = i;
  level = loadLevel(levelDefs[i]);
  session = new Session(level);
  // Easter egg: num nível de cada professor, as iniciais ficam gravadas num bloco.
  const prof = curso.tribute.professors.find((p) => p.level === level.id);
  tribute = prof ? { ...prof, found: foundSignals.has(prof.initials) } : null;
  board = createBoard(level, session.state, tribute);
  beam = createBeamView(level, { packets: board.style.packets });
  view.setTheme(board.style.background);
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
  hud.showSkip(false);
  levelStart = performance.now();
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
    hud.showSkip(false);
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

// Cena final: as torres de todo o jogo desenham um cursor do rato, e a câmara afasta-se até se ver tudo.
let finale = null;
let tribute = null;
let constellationShown = false;
async function playFinale() {
  locked = true;
  constellationShown = false;
  await hud.fade(true);
  scene.remove(board.root, beam.root);
  hud.setChrome(false);
  finale = createFinale(totalTowers, { reduceMotion: view.reduceMotion.matches });
  finale.onLight((i) => audio.chime(i));
  scene.add(finale.root);
  view.setTheme(0x03050b);
  view.frame(finale.box);
  view.setBoost(2.4);
  hud.fade(false);
  audio.setProgress(3, 4);
  await finale.done;
}

function endFinale() {
  if (!finale) return;
  scene.remove(finale.root);
  finale = null;
  view.setBoost(1);
  hud.setChrome(true);
}

async function advance() {
  hud.hideFacts();
  const next = levelDefs[index + 1];
  if (!next || next.zone !== level.zone) await hud.showZone(curso.zones[level.zone]);

  if (next) {
    await hud.fade(true);
    load(index + 1);
    locked = false;
    showTip();
    hud.fade(false);
  } else {
    await finishGame();
  }
}

// Fim do jogo: cena final, ecrã final e, com "Voltar ao menu", o menu com o jogo desbloqueado.
async function finishGame() {
  await playFinale();
  hud.hideConstellation();
  const firstTime = !unlocked();
  markCompleted();
  await hud.showEnd(curso.end, totalTowers, foundSignals.size);
  await hud.fade(true);
  endFinale();
  load(0);
  view.setDrift(true);
  audio.setMode('menu');
  hud.fade(false);
  const menu = hud.showIntro(curso.intro, { unlocked: true });
  // O som acompanha a fenda a abrir no menu (a animação começa ao fim de ~1,1 s).
  setTimeout(() => {
    audio.rift();
    if (firstTime) audio.glitch();
  }, 1100);
  await menu;
  audio.setMode('game');
  view.setDrift(false);
  locked = false;
  showTip();
}

function act(fn, sound) {
  if (locked) return;
  if (fn()) {
    sound?.();
    board.setHint(null);
    refresh();
  }
}

// Ajuda curta no início dos níveis que trazem uma peça ou regra nova.
function showTip() {
  const tip = content().tip;
  if (tip) hud.showFacts([tip], 7000);
}

// Dica: a primeira peça do caminho da luz que ainda não está na posição da solução.
function showHint() {
  const sol = solucoes[level.id];
  if (locked || !sol) return;
  const ui = curso.ui;
  for (const id of sol.order) {
    const p = level.byId.get(id);
    if (p.rotatable && session.state.rot[id] !== sol.rot[id]) {
      const steps = rotationSteps(p.type);
      const n = (((sol.rot[id] - session.state.rot[id]) % steps) + steps) % steps;
      board.setHint(id);
      hud.showFacts([n === 1 ? ui.hintRotateOne : format(ui.hintRotateMany, { n })], 5000);
      audio.ui();
      return;
    }
    if (p.rail && session.state.pos[id] !== sol.pos[id]) {
      board.setHint(id, p.rail[sol.pos[id]]);
      hud.showFacts([ui.hintSlide], 5000);
      audio.ui();
      return;
    }
  }
}

// Avançar: aplica a solução; as torres acendem e os factos do nível aparecem na mesma.
function skipLevel() {
  const sol = solucoes[level.id];
  if (locked || !sol) return;
  const s = session.state;
  act(() => session.apply({ rot: { ...s.rot, ...sol.rot }, pos: { ...s.pos, ...sol.pos } }));
}

// O botão "Avançar" aparece ao fim de 3 minutos no mesmo nível.
const SKIP_AFTER = 180_000;
let levelStart = 0;
setInterval(() => {
  if (!locked && level && performance.now() - levelStart > SKIP_AFTER) hud.showSkip(true);
}, 5000);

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
    } else if (tribute && !locked && pickPiece(camera, canvas, board.tributePickables(), x, y, 0.6)) {
      // Três cliques seguidos no bloco gravado revelam o sinal escondido. Não conta como jogada.
      const result = board.tapTribute();
      if (result === 'tap') audio.hover();
      if (result === 'found') {
        markSignal(tribute.initials);
        audio.chime(4);
        const n = foundSignals.size;
        hud.showFacts([format(curso.tribute.found, { n, total: curso.tribute.professors.length, name: tribute.name })], 5000);
      }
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
  hint: () => showHint(),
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
  const menuShown = hud.showIntro(curso.intro, { resume: true, unlocked: unlocked() });
  if (unlocked()) setTimeout(() => audio.rift(), 1100);
  const choice = await menuShown;
  audio.setMode('game');
  if (choice === 'restart') {
    await hud.fade(true);
    load(0);
    hud.fade(false);
  }
  view.setDrift(false);
  locked = false;
  showTip();
}

// Ecrã inicial: o primeiro nível por trás, com a câmara a derivar devagar.
// Em desenvolvimento, ?nivel=N começa diretamente no nível N.
// Quem já tinha começado vê "Continuar" e "Recomeçar", como ao voltar ao menu a meio do jogo.
const nivelParam = import.meta.env.DEV ? new URLSearchParams(location.search).get('nivel') : null;
const startAt = nivelParam ? Number(nivelParam) - 1 : -1;
const saved = startAt >= 0 && startAt < levelDefs.length ? startAt : readProgress();
load(saved);
view.setDrift(true);
// A música do menu fica pronta já; começa a tocar na primeira interação com a página.
audio.init();
audio.setMode('menu');
hud.showIntro(curso.intro, { resume: saved > 0, unlocked: unlocked() }).then(async (choice) => {
  if (choice === 'restart') load(0);
  // Em desenvolvimento, ?final salta diretamente para a cena final.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('final')) {
    audio.setMode('game');
    view.setDrift(false);
    await finishGame();
    return;
  }
  audio.setMode('game');
  audio.start();
  audio.setProgress(level.zone, lit.size);
  view.setDrift(false);
  locked = false;
  showTip();
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  view.update(dt, clock.elapsedTime);
  board.update(dt, clock.elapsedTime);
  if (finale) {
    finale.update(dt);
    const p = finale.progress();
    view.setBoost(1 + Math.pow(1 - p, 3) * 1.4);
    // Com o logótipo completo, os professores aparecem por cima, um a um, cada um com um sino.
    if (p >= 1 && !constellationShown) {
      constellationShown = true;
      hud.showConstellation();
      curso.tribute.professors.forEach((p, i) => {
        if (foundSignals.has(p.initials)) setTimeout(() => audio.chime(7 + i), 200 + i * 350);
      });
    }
  }
  beam.update(dt, clock.elapsedTime);
  view.render();
});
