const TYPES = new Set(['emitter', 'mirror', 'prism', 'block', 'tower', 'portal']);
const ROTATABLE = new Set(['mirror', 'prism']);
const RAILABLE = new Set(['mirror', 'prism', 'block']);

// Células de um carril reto entre duas pontas, inclusive.
function railCells(def, [a, b]) {
  const [x0, y0] = a;
  const [x1, y1] = b;
  if (x0 !== x1 && y0 !== y1) throw new Error(`Nível ${def.id}: carril tem de ser reto`);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const sx = Math.sign(x1 - x0);
  const sy = Math.sign(y1 - y0);
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + sx * i, y: y0 + sy * i }));
}

// Converte o JSON de um nível num modelo com acesso rápido por célula.
export function loadLevel(def) {
  const [w, h] = def.size;
  const floor = def.floor ?? Array.from({ length: h }, () => '.'.repeat(w));
  if (floor.length !== h || floor.some((row) => row.length !== w)) {
    throw new Error(`Nível ${def.id}: "floor" não corresponde a "size"`);
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;

  // Peças fixas por célula; as peças em carril ficam de fora e são postas pelo estado.
  const cells = new Array(w * h).fill(null);
  const railOwner = new Array(w * h).fill(null);
  const pieces = def.pieces.map((p) => {
    if (!TYPES.has(p.type)) throw new Error(`Nível ${def.id}: tipo desconhecido "${p.type}"`);
    if (!inside(p.x, p.y)) throw new Error(`Nível ${def.id}: peça ${p.id} fora da grelha`);
    const piece = {
      id: p.id,
      type: p.type,
      x: p.x,
      y: p.y,
      dir: p.dir ?? 0,
      rot: p.rot ?? 0,
      accept: p.accept ?? null,
      pair: p.pair ?? null,
      rotatable: !!p.editable && ROTATABLE.has(p.type) && !p.rail,
      rail: null,
    };

    if (p.rail) {
      if (!RAILABLE.has(p.type)) throw new Error(`Nível ${def.id}: ${p.type} não pode andar em carril`);
      piece.rail = railCells(def, p.rail);
      piece.start = piece.rail.findIndex((c) => c.x === p.x && c.y === p.y);
      if (piece.start < 0) throw new Error(`Nível ${def.id}: peça ${p.id} fora do seu carril`);
      for (const c of piece.rail) {
        if (!inside(c.x, c.y)) throw new Error(`Nível ${def.id}: carril de ${p.id} sai da grelha`);
        const i = c.y * w + c.x;
        if (railOwner[i]) throw new Error(`Nível ${def.id}: carris sobrepostos em ${c.x},${c.y}`);
        railOwner[i] = piece;
      }
    } else {
      const i = p.y * w + p.x;
      if (cells[i]) throw new Error(`Nível ${def.id}: duas peças em ${p.x},${p.y}`);
      cells[i] = piece;
    }
    piece.editable = piece.rotatable || !!piece.rail;
    return piece;
  });

  for (let i = 0; i < cells.length; i++) {
    if (cells[i] && railOwner[i]) throw new Error(`Nível ${def.id}: peça fixa em cima do carril de ${railOwner[i].id}`);
  }

  const byId = new Map();
  for (const p of pieces) {
    if (byId.has(p.id)) throw new Error(`Nível ${def.id}: id repetido "${p.id}"`);
    byId.set(p.id, p);
  }
  for (const p of pieces) {
    if (p.type !== 'portal') continue;
    const other = byId.get(p.pair);
    if (!other || other.type !== 'portal' || other.pair !== p.id) {
      throw new Error(`Nível ${def.id}: portal ${p.id} sem par válido`);
    }
  }

  return {
    id: def.id,
    zone: def.zone ?? 1,
    name: def.name ?? '',
    width: w,
    height: h,
    floor: floor.map((row) => [...row].map((c) => c !== '-')),
    pieces,
    byId,
    staticCells: cells,
    inside,
    emitters: pieces.filter((p) => p.type === 'emitter'),
    towers: pieces.filter((p) => p.type === 'tower'),
    editable: pieces.filter((p) => p.editable),
    movable: pieces.filter((p) => p.rail),
  };
}

// Posição atual de uma peça, tendo em conta o carril.
export function positionOf(piece, state) {
  return piece.rail ? piece.rail[state.pos[piece.id]] : piece;
}

// Grelha de ocupação para um estado: peças fixas mais as peças em carril na posição atual.
export function occupancy(level, state) {
  const cells = level.staticCells.slice();
  for (const p of level.movable) {
    const c = positionOf(p, state);
    cells[c.y * level.width + c.x] = p;
  }
  return cells;
}
