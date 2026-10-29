import { test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import curso from '../src/content/curso.json';

const dir = join(import.meta.dirname, '../src/levels');
const levels = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

test.each(levels.map((l) => [l.id, l]))('nível %s tem semestre, um facto por torre e cartão de zona', (id, l) => {
  const content = curso.levels[id];
  expect(content?.caption).toBeTruthy();
  const towers = l.pieces.filter((p) => p.type === 'tower').map((p) => p.id).sort();
  expect(Object.keys(content.towers).sort()).toEqual(towers);
  expect(curso.zones[l.zone]?.items.length).toBeGreaterThan(0);
});

test('factos curtos (até 60 caracteres)', () => {
  for (const l of Object.values(curso.levels)) {
    for (const f of Object.values(l.towers)) expect(f.length, f).toBeLessThanOrEqual(60);
  }
});
