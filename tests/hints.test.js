import { test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadLevel } from '../src/engine/level.js';
import { initialState } from '../src/engine/state.js';
import { traceBeams, isSolved } from '../src/engine/beam.js';
import solucoes from '../src/solucoes.json';

const dir = join(import.meta.dirname, '../src/levels');
const levels = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => loadLevel(JSON.parse(readFileSync(join(dir, f), 'utf8'))));

// As dicas e o botão "Avançar" usam estas soluções: têm de resolver o nível a partir do início.
test.each(levels.map((l) => [l.id, l]))('a solução do nível %s resolve-o', (id, level) => {
  const sol = solucoes[id];
  expect(sol, 'corre npm run solve para gerar src/solucoes.json').toBeTruthy();
  const start = initialState(level);
  const state = { rot: { ...start.rot, ...sol.rot }, pos: { ...start.pos, ...sol.pos } };
  expect(isSolved(level, traceBeams(level, state))).toBe(true);
});
