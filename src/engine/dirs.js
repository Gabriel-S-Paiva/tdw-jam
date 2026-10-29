// Direções ortogonais na grelha. y cresce para sul.
export const N = 0;
export const E = 1;
export const S = 2;
export const W = 3;

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

export const opposite = (d) => (d + 2) % 4;
export const turnRight = (d) => (d + 1) % 4;
export const turnLeft = (d) => (d + 3) % 4;
