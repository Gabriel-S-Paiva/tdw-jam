import { DX, DY } from './dirs.js';
import { interact, towerAccepts } from './rules.js';
import { occupancy, positionOf } from './level.js';

// Propaga todos os feixes a partir dos emissores.
// Cada cabeça (x, y, dir) só é processada uma vez, o que corta ciclos.
export function traceBeams(level, state) {
  const segments = [];
  const bounces = [];
  const hits = new Map();
  const lit = new Set();
  const visited = new Set();
  const cells = occupancy(level, state);
  const { width } = level;

  const queue = level.emitters.map((e) => ({ x: e.x, y: e.y, dir: e.dir }));

  while (queue.length) {
    const head = queue.shift();
    const startKey = `${head.x},${head.y},${head.dir}`;
    if (visited.has(startKey)) continue;
    visited.add(startKey);

    const { dir } = head;
    let x = head.x;
    let y = head.y;
    const seg = { x0: x, y0: y, x1: x, y1: y, dir };

    for (;;) {
      const nx = x + DX[dir];
      const ny = y + DY[dir];

      if (!level.inside(nx, ny)) {
        seg.x1 = x + DX[dir] * 0.5;
        seg.y1 = y + DY[dir] * 0.5;
        seg.end = 'edge';
        break;
      }

      const key = `${nx},${ny},${dir}`;
      if (visited.has(key)) {
        seg.x1 = nx;
        seg.y1 = ny;
        seg.end = 'loop';
        break;
      }
      visited.add(key);

      const piece = cells[ny * width + nx];
      const rot = piece ? state.rot[piece.id] ?? piece.rot : 0;
      const r = interact(piece, rot, dir);

      if (r.kind === 'pass') {
        x = nx;
        y = ny;
        continue;
      }

      if (r.kind === 'tower') {
        seg.x1 = nx - DX[dir] * 0.25;
        seg.y1 = ny - DY[dir] * 0.25;
        seg.end = 'tower';
        if (!hits.has(piece.id)) hits.set(piece.id, []);
        hits.get(piece.id).push(dir);
        if (towerAccepts(piece, dir)) lit.add(piece.id);
        break;
      }

      if (r.kind === 'stop') {
        seg.x1 = nx - DX[dir] * r.inset;
        seg.y1 = ny - DY[dir] * r.inset;
        seg.end = 'stop';
        break;
      }

      seg.x1 = nx;
      seg.y1 = ny;

      if (r.kind === 'portal') {
        seg.end = 'portal';
        const out = positionOf(level.byId.get(piece.pair), state);
        queue.push({ x: out.x, y: out.y, dir });
        break;
      }

      // turn
      seg.end = 'turn';
      bounces.push({ x: nx, y: ny, id: piece.id });
      for (const d of r.dirs) queue.push({ x: nx, y: ny, dir: d });
      break;
    }

    segments.push(seg);
  }

  return { segments, bounces, hits, lit };
}

export function isSolved(level, result) {
  return level.towers.length > 0 && level.towers.every((t) => result.lit.has(t.id));
}
