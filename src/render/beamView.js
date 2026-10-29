import * as THREE from 'three';
import { materials } from './materials.js';
import { BEAM_Y } from './board.js';

const core = new THREE.BoxGeometry(1, 1, 1);

// Desenha os segmentos do feixe como caixas emissivas (núcleo + halo aditivo).
export function createBeamView(level) {
  const root = new THREE.Group();
  const ox = (level.width - 1) / 2;
  const oz = (level.height - 1) / 2;

  function set(segments) {
    root.clear();
    for (const s of segments) {
      const dx = s.x1 - s.x0;
      const dz = s.y1 - s.y0;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const cx = (s.x0 + s.x1) / 2 - ox;
      const cz = (s.y0 + s.y1) / 2 - oz;
      const horizontal = Math.abs(dx) > Math.abs(dz);

      const inner = new THREE.Mesh(core, materials.beamCore);
      inner.scale.set(horizontal ? len : 0.06, 0.06, horizontal ? 0.06 : len);
      inner.position.set(cx, BEAM_Y, cz);
      const glow = new THREE.Mesh(core, materials.beamGlow);
      glow.scale.set(horizontal ? len : 0.2, 0.2, horizontal ? 0.2 : len);
      glow.position.copy(inner.position);
      root.add(inner, glow);
    }
  }

  return { root, set };
}
