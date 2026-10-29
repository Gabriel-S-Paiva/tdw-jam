import { describe, test, expect } from 'vitest';
import { loadLevel } from '../src/engine/level.js';
import { initialState, Session } from '../src/engine/state.js';
import { traceBeams, isSolved } from '../src/engine/beam.js';
import { N, E, S, W } from '../src/engine/dirs.js';
import { railReach } from '../src/engine/state.js';

const make = (size, pieces) => loadLevel({ id: 't', size, pieces });
const run = (level, state = initialState(level)) => traceBeams(level, state);

describe('propagação do feixe', () => {
  test('linha reta até à torre', () => {
    const lv = make([5, 1], [
      { id: 'e', type: 'emitter', x: 0, y: 0, dir: E },
      { id: 't', type: 'tower', x: 4, y: 0 },
    ]);
    const r = run(lv);
    expect(r.lit.has('t')).toBe(true);
    expect(r.segments).toHaveLength(1);
    expect(r.segments[0]).toMatchObject({ x0: 0, y0: 0, x1: 3.75, y1: 0, end: 'tower' });
    expect(isSolved(lv, r)).toBe(true);
  });

  test('sai da grelha e perde-se', () => {
    const lv = make([3, 3], [
      { id: 'e', type: 'emitter', x: 1, y: 1, dir: N },
      { id: 't', type: 'tower', x: 2, y: 2 },
    ]);
    const r = run(lv);
    expect(r.segments[0]).toMatchObject({ x1: 1, y1: -0.5, end: 'edge' });
    expect(isSolved(lv, r)).toBe(false);
  });

  test('bloco trava o feixe na face', () => {
    const lv = make([5, 1], [
      { id: 'e', type: 'emitter', x: 0, y: 0, dir: E },
      { id: 'b', type: 'block', x: 2, y: 0 },
      { id: 't', type: 'tower', x: 4, y: 0 },
    ]);
    const r = run(lv);
    expect(r.segments[0]).toMatchObject({ x1: 1.5, end: 'stop' });
    expect(r.lit.size).toBe(0);
  });

  // Feixe a viajar para este (entra pelo lado W) numa célula 3x3 com espelho ao centro.
  test.each([
    [0, null], // lados N,E: W é costas
    [1, null], // lados E,S: W é costas
    [2, S], // lados S,W
    [3, N], // lados W,N
  ])('espelho na rotação %i desvia para %s', (rot, out) => {
    const lv = make([3, 3], [
      { id: 'e', type: 'emitter', x: 0, y: 1, dir: E },
      { id: 'm', type: 'mirror', x: 1, y: 1, rot },
    ]);
    const r = run(lv);
    if (out === null) {
      expect(r.segments).toHaveLength(1);
      expect(r.segments[0]).toMatchObject({ x1: 1, y1: 1, end: 'stop' });
      expect(r.bounces).toHaveLength(0);
    } else {
      expect(r.segments).toHaveLength(2);
      expect(r.segments[1]).toMatchObject({ x0: 1, y0: 1, dir: out, end: 'edge' });
      expect(r.bounces).toEqual([{ x: 1, y: 1, id: 'm' }]);
    }
  });

  test('torre que exige um lado só acende por esse lado', () => {
    const pieces = (accept) => [
      { id: 'e', type: 'emitter', x: 0, y: 0, dir: E },
      { id: 't', type: 'tower', x: 2, y: 0, accept },
    ];
    expect(run(make([3, 1], pieces(W))).lit.has('t')).toBe(true);
    const wrong = run(make([3, 1], pieces(N)));
    expect(wrong.lit.has('t')).toBe(false);
    expect(wrong.hits.get('t')).toEqual([E]);
  });

  test('o feixe cruza o próprio caminho sem parar', () => {
    // e → (3,1) desce → (3,3) vai para oeste → (1,3) sobe e cruza a linha y=1 em (1,1).
    const lv = make([5, 5], [
      { id: 'e', type: 'emitter', x: 0, y: 1, dir: E },
      { id: 'a', type: 'mirror', x: 3, y: 1, rot: 2 }, // W→S
      { id: 'b', type: 'mirror', x: 3, y: 3, rot: 3 }, // N→W
      { id: 'c', type: 'mirror', x: 1, y: 3, rot: 0 }, // E→N
      { id: 't', type: 'tower', x: 1, y: 0 },
    ]);
    const r = run(lv);
    expect(r.lit.has('t')).toBe(true);
    expect(r.segments).toHaveLength(4);
  });

  test('dois emissores acendem duas torres', () => {
    const lv = make([3, 3], [
      { id: 'e1', type: 'emitter', x: 0, y: 0, dir: E },
      { id: 't1', type: 'tower', x: 2, y: 0 },
      { id: 'e2', type: 'emitter', x: 0, y: 2, dir: E },
      { id: 't2', type: 'tower', x: 2, y: 2 },
    ]);
    expect(isSolved(lv, run(lv))).toBe(true);
  });
});

describe('prisma', () => {
  test('divide o feixe que chega pelo eixo', () => {
    const lv = make([5, 5], [
      { id: 'e', type: 'emitter', x: 2, y: 4, dir: N },
      { id: 'p', type: 'prism', x: 2, y: 2, rot: 0 },
      { id: 'tw', type: 'tower', x: 0, y: 2 },
      { id: 'te', type: 'tower', x: 4, y: 2 },
    ]);
    const r = run(lv);
    expect(isSolved(lv, r)).toBe(true);
  });

  test('trava o feixe que chega pelo outro eixo', () => {
    const lv = make([5, 5], [
      { id: 'e', type: 'emitter', x: 2, y: 4, dir: N },
      { id: 'p', type: 'prism', x: 2, y: 2, rot: 1 },
      { id: 't', type: 'tower', x: 0, y: 2 },
    ]);
    const r = run(lv);
    expect(r.lit.size).toBe(0);
    expect(r.segments[0]).toMatchObject({ x1: 2, y1: 2.3, end: 'stop' });
  });

  test('rodar o prisma alterna entre os dois eixos', () => {
    const lv = make([3, 3], [{ id: 'p', type: 'prism', x: 1, y: 1, rot: 0, editable: true }]);
    const s = new Session(lv);
    s.rotate('p');
    s.rotate('p');
    expect(s.state.rot.p).toBe(0);
  });

  test('ciclo fechado termina', () => {
    // O ramo este do prisma dá a volta por três espelhos e volta a entrar no prisma.
    const lv = make([5, 5], [
      { id: 'e', type: 'emitter', x: 2, y: 4, dir: N },
      { id: 'p', type: 'prism', x: 2, y: 2, rot: 0 },
      { id: 'a', type: 'mirror', x: 4, y: 2, rot: 3 },
      { id: 'b', type: 'mirror', x: 4, y: 0, rot: 2 },
      { id: 'c', type: 'mirror', x: 2, y: 0, rot: 1 },
    ]);
    const r = run(lv);
    // emissor→prisma, ramo oeste, ramo este→a, a→b, b→c, c→prisma; as cabeças repetidas são cortadas.
    expect(r.segments.map((s) => s.end)).toEqual(['turn', 'edge', 'turn', 'turn', 'turn', 'turn']);
  });
});

describe('portais', () => {
  const pieces = [
    { id: 'e', type: 'emitter', x: 0, y: 0, dir: E },
    { id: 'a', type: 'portal', x: 2, y: 0, pair: 'b' },
    { id: 'b', type: 'portal', x: 1, y: 3, pair: 'a' },
    { id: 't', type: 'tower', x: 4, y: 3, accept: W },
  ];

  test('o feixe sai pelo par na mesma direção', () => {
    const lv = make([5, 5], pieces);
    const r = run(lv);
    expect(r.segments[0]).toMatchObject({ x1: 2, y1: 0, end: 'portal' });
    expect(r.segments[1]).toMatchObject({ x0: 1, y0: 3, dir: E, end: 'tower' });
    expect(r.lit.has('t')).toBe(true);
  });

  test('portal sem par é rejeitado', () => {
    expect(() => make([3, 1], [{ id: 'a', type: 'portal', x: 0, y: 0, pair: 'z' }])).toThrow();
  });

  test('dois portais frente a frente não entram em ciclo', () => {
    // Sai de b para este, volta a entrar em a para este, e assim por diante: tem de parar.
    const lv = make([6, 1], [
      { id: 'e', type: 'emitter', x: 0, y: 0, dir: E },
      { id: 'b', type: 'portal', x: 1, y: 0, pair: 'a' },
      { id: 'a', type: 'portal', x: 3, y: 0, pair: 'b' },
    ]);
    const r = run(lv);
    expect(r.segments.length).toBeLessThan(5);
  });
});

describe('carril', () => {
  const pieces = [
    { id: 'e', type: 'emitter', x: 0, y: 1, dir: E },
    { id: 'm', type: 'mirror', x: 2, y: 3, rot: 2, rail: [[2, 3], [2, 0]] },
    { id: 'n', type: 'block', x: 3, y: 0, rail: [[3, 0], [3, 2]] },
    { id: 't', type: 'tower', x: 2, y: 4 },
  ];

  test('deslizar o espelho para o caminho do feixe acende a torre', () => {
    const lv = make([5, 5], pieces);
    const s = new Session(lv);
    expect(isSolved(lv, traceBeams(lv, s.state))).toBe(false);
    expect(s.move('m', 2)).toBe(true); // célula (2,1)
    expect(isSolved(lv, traceBeams(lv, s.state))).toBe(true);
    s.undo();
    expect(s.state.pos.m).toBe(0);
  });

  test('não atravessa outras peças e não é rotativo', () => {
    const lv = make([5, 5], pieces);
    const s = new Session(lv);
    expect(s.rotate('m')).toBe(false);
    expect(railReach(lv, s.state, 'm').sort()).toEqual([1, 2, 3]);
    expect(s.move('m', 9)).toBe(false);
  });

  test('peça fixa em cima de um carril é rejeitada', () => {
    expect(() => make([5, 5], [...pieces, { id: 'x', type: 'block', x: 2, y: 1 }])).toThrow();
  });
});

describe('sessão', () => {
  const lv = make([3, 3], [
    { id: 'e', type: 'emitter', x: 0, y: 1, dir: E },
    { id: 'm', type: 'mirror', x: 1, y: 1, rot: 0, editable: true },
    { id: 'f', type: 'mirror', x: 2, y: 2, rot: 0 },
    { id: 't', type: 'tower', x: 1, y: 0 },
  ]);

  test('roda, resolve, desfaz e reinicia', () => {
    const s = new Session(lv);
    expect(s.rotate('f')).toBe(false); // não editável
    s.rotate('m');
    s.rotate('m');
    s.rotate('m');
    expect(s.state.rot.m).toBe(3);
    expect(isSolved(lv, traceBeams(lv, s.state))).toBe(true);
    s.undo();
    expect(s.state.rot.m).toBe(2);
    s.reset();
    expect(s.state.rot.m).toBe(0);
    s.undo(); // o reinício também se desfaz
    expect(s.state.rot.m).toBe(2);
    s.undo();
    s.undo();
    expect(s.undo()).toBe(false);
  });
});

describe('validação do nível', () => {
  test('rejeita duas peças na mesma célula', () => {
    expect(() => make([2, 1], [
      { id: 'a', type: 'block', x: 0, y: 0 },
      { id: 'b', type: 'block', x: 0, y: 0 },
    ])).toThrow();
  });
});
