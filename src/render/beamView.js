import * as THREE from 'three';
import { materials } from './materials.js';
import { BEAM_Y } from './board.js';

const core = new THREE.BoxGeometry(1, 1, 1);
const packetCore = new THREE.SphereGeometry(0.055, 12, 8);
const packetGlow = new THREE.SphereGeometry(0.13, 12, 8);
const PACKET_SPEED = 1.8;
const PACKET_GAP = 1.1;

// Desenha os segmentos do feixe como caixas emissivas (núcleo + halo aditivo).
// Com `packets`, pulsos de luz correm ao longo do feixe, como informação numa rede.
export function createBeamView(level, { packets = false } = {}) {
  const root = new THREE.Group();
  let runners = [];
  const ox = (level.width - 1) / 2;
  const oz = (level.height - 1) / 2;

  function set(segments) {
    root.clear();
    runners = [];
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

      if (packets) {
        const count = Math.max(1, Math.floor(len / PACKET_GAP));
        for (let k = 0; k < count; k++) {
          const p = new THREE.Group();
          p.add(new THREE.Mesh(packetCore, materials.beamCore), new THREE.Mesh(packetGlow, materials.beamGlow));
          root.add(p);
          runners.push({ p, s, len, offset: k / count });
        }
      }
    }
  }

  function update(dt, t) {
    for (const r of runners) {
      const f = (t * PACKET_SPEED / r.len + r.offset) % 1;
      r.p.position.set(r.s.x0 + (r.s.x1 - r.s.x0) * f - ox, BEAM_Y, r.s.y0 + (r.s.y1 - r.s.y0) * f - oz);
    }
  }

  return { root, set, update };
}
