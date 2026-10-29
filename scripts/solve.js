// Resolve cada nível por pesquisa em largura sobre o estado das peças editáveis.
// Uma jogada = rodar uma peça uma vez, ou deslizar uma peça para qualquer posição alcançável.
// Uso: npm run solve [-- 01 02]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLevel } from '../src/engine/level.js';
import { initialState, rotatePiece, movePiece, railReach, stateKey } from '../src/engine/state.js';
import { traceBeams, isSolved } from '../src/engine/beam.js';

const MAX_STATES = 2_000_000;

const dir = join(dirname(fileURLToPath(import.meta.url)), '../src/levels');
// Os nomes dos níveis estão no ficheiro de texto, junto dos factos.
const names = JSON.parse(readFileSync(join(dir, '../content/pt.json'), 'utf8')).levels;
const only = process.argv.slice(2);
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .filter((f) => !only.length || only.includes(f.replace('.json', '')))
  .sort();

function* neighbours(level, state) {
  for (const p of level.editable) {
    if (p.rotatable) yield [p.id, rotatePiece(level, state, p.id)];
    if (p.rail) for (const i of railReach(level, state, p.id)) yield [p.id, movePiece(state, p.id, i)];
  }
}

// Assinatura do caminho de luz, para contar soluções realmente diferentes.
const pathKey = (result) =>
  result.segments.map((s) => `${s.x0},${s.y0},${s.x1},${s.y1}`).sort().join(';');

export function solve(level) {
  const start = initialState(level);
  const seen = new Set([stateKey(start)]);
  const queue = [{ state: start, moves: [] }];
  let best = null;
  let bestState = null;
  let solved = 0;
  const paths = new Set();

  for (let head = 0; head < queue.length; head++) {
    const { state, moves } = queue[head];
    const result = traceBeams(level, state);
    if (isSolved(level, result)) {
      solved++;
      paths.add(pathKey(result));
      if (!best) {
        best = moves;
        bestState = state;
      }
    }
    if (seen.size >= MAX_STATES) continue;
    for (const [id, next] of neighbours(level, state)) {
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ state: next, moves: [...moves, id] });
    }
    queue[head] = null;
  }
  return { moves: best, state: bestState, states: seen.size, solved, paths: paths.size, capped: seen.size >= MAX_STATES };
}

// Solução para as dicas do jogo: o estado final das peças que importam, pela ordem em que a luz passa
// por elas (as peças em carril vão no fim). Os engodos ficam de fora.
function hintFor(level, state) {
  const order = [];
  for (const b of traceBeams(level, state).bounces) {
    const p = level.byId.get(b.id);
    if (p.rotatable && !order.includes(p.id)) order.push(p.id);
  }
  for (const p of level.movable) order.push(p.id);
  const rot = {};
  const pos = {};
  for (const id of order) {
    if (level.byId.get(id).rail) pos[id] = state.pos[id];
    else rot[id] = state.rot[id];
  }
  return { order, rot, pos };
}

const hints = {};

let failed = 0;
for (const f of files) {
  let level;
  try {
    level = loadLevel(JSON.parse(readFileSync(join(dir, f), 'utf8')));
  } catch (err) {
    console.log(`✗ ${f}: ${err.message}`);
    failed++;
    continue;
  }
  const r = solve(level);
  const label = `${level.id} "${names[level.id]?.name ?? '?'}"`;
  const stats = `${r.states} estados${r.capped ? ' (limite)' : ''}, ${r.solved} resolvem, ${r.paths} caminho(s)`;
  if (r.moves === null) {
    console.log(`✗ ${label}: sem solução (${stats})`);
    failed++;
  } else if (r.moves.length === 0) {
    console.log(`! ${label}: já começa resolvido`);
    failed++;
  } else {
    console.log(`✓ ${label}: ${r.moves.length} jogadas · ${stats}`);
    hints[level.id] = hintFor(level, r.state);
  }
}

// Só grava as soluções quando correu sobre todos os níveis e todos têm solução.
if (!only.length && !failed) {
  const out = join(dir, '../solucoes.json');
  writeFileSync(out, `${JSON.stringify(hints, null, 2)}\n`);
  console.log('Soluções gravadas em src/solucoes.json');
}

if (!files.length) console.log('Sem níveis.');
process.exit(failed ? 1 : 0);
