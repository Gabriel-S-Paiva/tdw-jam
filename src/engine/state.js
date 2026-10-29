import { rotationSteps } from './rules.js';
import { occupancy } from './level.js';

// Estado mutável de um nível: rotação das peças rotativas e posição das peças em carril.
export function initialState(level) {
  const rot = {};
  const pos = {};
  for (const p of level.pieces) {
    if (p.type === 'mirror' || p.type === 'prism') rot[p.id] = p.rot % rotationSteps(p.type);
    if (p.rail) pos[p.id] = p.start;
  }
  return { rot, pos };
}

export function rotatePiece(level, state, id) {
  const steps = rotationSteps(level.byId.get(id).type);
  return { ...state, rot: { ...state.rot, [id]: (state.rot[id] + 1) % steps } };
}

export function movePiece(state, id, index) {
  return { ...state, pos: { ...state.pos, [id]: index } };
}

// Índices do carril que a peça consegue alcançar sem atravessar outra peça móvel.
export function railReach(level, state, id) {
  const piece = level.byId.get(id);
  const cells = occupancy(level, state);
  const free = (i) => {
    const c = piece.rail[i];
    const o = cells[c.y * level.width + c.x];
    return !o || o === piece;
  };
  const here = state.pos[id];
  const out = [];
  for (let i = here - 1; i >= 0 && free(i); i--) out.push(i);
  for (let i = here + 1; i < piece.rail.length && free(i); i++) out.push(i);
  return out;
}

export const stateKey = (state) =>
  Object.keys(state.rot).sort().map((k) => state.rot[k]).join('') +
  '|' +
  Object.keys(state.pos).sort().map((k) => state.pos[k]).join(',');

// Sessão de jogo com desfazer ilimitado. O reinício também fica no histórico.
export class Session {
  constructor(level) {
    this.level = level;
    this.state = initialState(level);
    this.history = [];
  }

  rotate(id) {
    if (!this.level.byId.get(id)?.rotatable) return false;
    this.history.push(this.state);
    this.state = rotatePiece(this.level, this.state, id);
    return true;
  }

  move(id, index) {
    const p = this.level.byId.get(id);
    if (!p?.rail || index === this.state.pos[id]) return false;
    if (!railReach(this.level, this.state, id).includes(index)) return false;
    this.history.push(this.state);
    this.state = movePiece(this.state, id, index);
    return true;
  }

  // Aplica um estado inteiro de uma vez (usado por "Avançar"); também se pode desfazer.
  apply(next) {
    this.history.push(this.state);
    this.state = next;
    return true;
  }

  undo() {
    if (!this.history.length) return false;
    this.state = this.history.pop();
    return true;
  }

  reset() {
    const fresh = initialState(this.level);
    if (stateKey(fresh) === stateKey(this.state)) return false;
    this.history.push(this.state);
    this.state = fresh;
    return true;
  }
}
