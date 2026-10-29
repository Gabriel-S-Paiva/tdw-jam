import { test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import curso from '../src/content/pt.json';

const dir = join(import.meta.dirname, '../src/levels');
const levels = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

test.each(levels.map((l) => [l.id, l]))('nível %s tem semestre, um facto por torre e cartão de zona', (id, l) => {
  const content = curso.levels[id];
  expect(content?.name).toBeTruthy();
  expect(content.caption).toBeTruthy();
  const towers = l.pieces.filter((p) => p.type === 'tower').map((p) => p.id).sort();
  expect(Object.keys(content.towers).sort()).toEqual(towers);
  expect(curso.zones[l.zone]?.items.length).toBeGreaterThan(0);
});

test('factos curtos (até 60 caracteres)', () => {
  for (const l of Object.values(curso.levels)) {
    for (const f of Object.values(l.towers)) expect(f.length, f).toBeLessThanOrEqual(60);
  }
});

// Cada tradução tem de ter as mesmas chaves que o português, para nenhum texto ficar em falta.
const keys = (o, prefix = '') =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
const contentDir = join(import.meta.dirname, '../src/content');
const translations = readdirSync(contentDir).filter((f) => f.endsWith('.json') && f !== 'pt.json');
test.each(translations.length ? translations : [null])('tradução %s tem as mesmas chaves que pt.json', (f) => {
  if (!f) return;
  const other = JSON.parse(readFileSync(join(contentDir, f), 'utf8'));
  expect(keys(other).sort()).toEqual(keys(curso).sort());
});
