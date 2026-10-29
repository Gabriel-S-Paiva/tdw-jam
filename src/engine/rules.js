import { opposite, turnLeft, turnRight } from './dirs.js';

// O que uma peça faz a um feixe que entra na sua célula a viajar na direção `dir`.
//   { kind: 'pass' }                    continua
//   { kind: 'stop', inset }             termina a `inset` células antes do centro
//   { kind: 'turn', dirs: [...] }       sai do centro nas direções indicadas
//   { kind: 'tower' }                   termina na torre (a torre decide se acende)
//   { kind: 'portal' }                  sai pelo portal par, na mesma direção

// Espelho de uma face: na rotação r liga os lados r e r+1 da célula.
// O feixe que entra por um desses lados sai pelo outro; pelas costas é travado.
export function mirrorSides(rot) {
  return [rot % 4, (rot + 1) % 4];
}

// Prisma: na rotação 0 aceita feixes que viajam norte–sul, na 1 este–oeste.
// Divide o feixe aceite em dois, para os lados; o outro eixo é travado.
export const prismAxis = (rot) => rot % 2;

export const rotationSteps = (type) => (type === 'prism' ? 2 : 4);

export function interact(piece, rot, dir) {
  if (!piece) return { kind: 'pass' };
  switch (piece.type) {
    case 'mirror': {
      const from = opposite(dir);
      const [a, b] = mirrorSides(rot);
      if (from === a) return { kind: 'turn', dirs: [b] };
      if (from === b) return { kind: 'turn', dirs: [a] };
      return { kind: 'stop', inset: 0 };
    }
    case 'prism':
      if (dir % 2 !== prismAxis(rot)) return { kind: 'stop', inset: 0.3 };
      return { kind: 'turn', dirs: [turnLeft(dir), turnRight(dir)] };
    case 'portal':
      return { kind: 'portal' };
    case 'block':
    case 'emitter':
      return { kind: 'stop', inset: 0.5 };
    case 'tower':
      return { kind: 'tower' };
    default:
      return { kind: 'pass' };
  }
}

// Uma torre acende se não exigir lado, ou se o feixe entrar pelo lado `accept`.
export function towerAccepts(piece, dir) {
  return piece.accept == null || piece.accept === opposite(dir);
}
