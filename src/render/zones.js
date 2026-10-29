import * as THREE from 'three';

// Cada zona é um ano do curso e tem o seu aspeto:
// 1.º ano "Estrutura": um esboço, com o chão em planta técnica e arestas a ciano.
// 2.º ano "Forma": a pedra ganha cor e textura.
// 3.º ano "Movimento": circuitos que pulsam devagar, partículas no ar e a luz a correr pelos feixes.

// Pedra: manchas suaves (ruído grosso ampliado) com grão fino por cima.
function stoneTexture() {
  const small = document.createElement('canvas');
  small.width = small.height = 20;
  const sg = small.getContext('2d');
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      const v = 185 + Math.floor(Math.random() * 55);
      sg.fillStyle = `rgb(${v}, ${v}, ${v})`;
      sg.fillRect(x, y, 1, 1);
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, 128, 128);
  const img = g.getImageData(0, 0, 128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    for (let k = 0; k < 3; k++) img.data[i + k] = Math.max(0, Math.min(255, img.data[i + k] + n));
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Painel técnico (2.º ano): grafite com relevo, parafusos nos cantos, pistas de circuito e uma linha de cor.
// Devolve a textura base e a textura de brilho (só a linha de cor), para a linha acender.
function techTextures(accent) {
  const size = 256;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')];
  };
  const [base, g] = make();
  g.fillStyle = '#20263a';
  g.fillRect(0, 0, size, size);
  const panel = g.createLinearGradient(0, 0, size, size);
  panel.addColorStop(0, '#46506a');
  panel.addColorStop(1, '#323a52');
  g.fillStyle = panel;
  g.fillRect(10, 10, size - 20, size - 20);
  // Relevo: aresta clara em cima e à esquerda, escura em baixo e à direita.
  g.lineWidth = 3;
  g.strokeStyle = '#6a7590';
  g.beginPath();
  g.moveTo(10, size - 10);
  g.lineTo(10, 10);
  g.lineTo(size - 10, 10);
  g.stroke();
  g.strokeStyle = '#151a26';
  g.beginPath();
  g.moveTo(size - 10, 10);
  g.lineTo(size - 10, size - 10);
  g.lineTo(10, size - 10);
  g.stroke();
  // Pistas de circuito com pontos de solda, quase impercetíveis: textura de fundo, não desenho.
  g.globalAlpha = 0.25;
  g.strokeStyle = '#56607a';
  g.fillStyle = '#6a7590';
  g.lineWidth = 2;
  for (const [x0, y0, x1, y1, x2, y2] of [
    [40, 70, 120, 70, 120, 130],
    [60, 200, 60, 150, 150, 150],
    [180, 40, 180, 100, 220, 100],
    [150, 210, 210, 210, 210, 170],
  ]) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    for (const [x, y] of [[x0, y0], [x2, y2]]) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Parafusos nos cantos.
  g.globalAlpha = 0.35;
  g.fillStyle = '#7c87a2';
  for (const [x, y] of [[24, 24], [size - 24, 24], [24, size - 24], [size - 24, size - 24]]) {
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }

  g.globalAlpha = 1;
  // Linha de cor em L, no canto inferior esquerdo, na base (suave) e na textura de brilho.
  const [glow, e] = make();
  e.fillStyle = '#000';
  e.fillRect(0, 0, size, size);
  for (const ctx of [g, e]) {
    ctx.globalAlpha = ctx === g ? 0.35 : 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(30, size - 120);
    ctx.lineTo(30, size - 30);
    ctx.lineTo(120, size - 30);
    ctx.stroke();
  }
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(base), emissiveMap: tex(glow) };
}

// Painel do 3.º ano: o painel de grafite do 2.º ano, mais azulado, iluminado pela borda.
// A evolução vem da luz e não de mais desenho: um único contorno interior aceso, de ciano para violeta.
function movimentoTextures(a, b) {
  const size = 256;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')];
  };
  const [base, g] = make();
  const [glow, e] = make();
  g.fillStyle = '#1a1f33';
  g.fillRect(0, 0, size, size);
  const panel = g.createLinearGradient(0, 0, size, size);
  panel.addColorStop(0, '#323a58');
  panel.addColorStop(1, '#222842');
  g.fillStyle = panel;
  g.fillRect(10, 10, size - 20, size - 20);
  g.lineWidth = 3;
  g.strokeStyle = '#4e5878';
  g.beginPath();
  g.moveTo(10, size - 10);
  g.lineTo(10, 10);
  g.lineTo(size - 10, 10);
  g.stroke();
  g.strokeStyle = '#11141f';
  g.beginPath();
  g.moveTo(size - 10, 10);
  g.lineTo(size - 10, size - 10);
  g.lineTo(10, size - 10);
  g.stroke();

  e.fillStyle = '#000';
  e.fillRect(0, 0, size, size);
  for (const ctx of [g, e]) {
    const line = ctx.createLinearGradient(0, 0, size, size);
    line.addColorStop(0, a);
    line.addColorStop(1, b);
    ctx.globalAlpha = ctx === g ? 0.3 : 1;
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(30, 30, size - 60, size - 60, 18);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const tex = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(base), emissiveMap: tex(glow) };
}

const movimentoPanel = ([a, b]) =>
  new THREE.MeshStandardMaterial({
    ...movimentoTextures(a, b), emissive: 0xffffff, emissiveIntensity: 0.15, metalness: 0.6, roughness: 0.35,
  });

// Paleta de design para as linhas de cor do 2.º ano: ciano TDW, magenta, âmbar e verde.
const FORMA_ACCENTS = ['#00ccff', '#ff5fa2', '#ffb347', '#7dffb0'];

const techPanel = (accent) => {
  const { map, emissiveMap } = techTextures(accent);
  return new THREE.MeshStandardMaterial({
    map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.28, metalness: 0.45, roughness: 0.5,
  });
};

const edge = (color, opacity) => new THREE.LineBasicMaterial({ color, transparent: true, opacity });

let stone;
const cache = {};

export function zoneStyle(zone) {
  if (cache[zone]) return cache[zone];
  stone ??= stoneTexture();
  let style;
  if (zone === 1) {
    style = {
      background: 0x03060c,
      floors: [new THREE.MeshStandardMaterial({ color: 0x151c2a, roughness: 1 })],
      edge: edge(0x00ccff, 0.7),
      block: new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 1 }),
      blockEdges: edge(0x00ccff, 0.65),
    };
  } else if (zone === 2) {
    style = {
      background: 0x06070c,
      floors: FORMA_ACCENTS.map(techPanel),
      edge: edge(0x8fa3c0, 0.18),
      block: new THREE.MeshStandardMaterial({ ...techTextures('#2a3142'), metalness: 0.4, roughness: 0.55 }),
    };
  } else {
    style = {
      background: 0x070616,
      floors: [['#00ccff', '#9b7bff'], ['#9b7bff', '#00ccff']].map(movimentoPanel),
      edge: edge(0x9b7bff, 0.35),
      block: new THREE.MeshStandardMaterial({ color: 0x1c1f40, metalness: 0.5, roughness: 0.4 }),
      blockEdges: edge(0x9b7bff, 0.85),
      wave: true,
      particles: true,
      packets: true,
    };
  }
  cache[zone] = style;
  return style;
}
