// Breath vapour: soft puffs leave `origin` every `period` seconds (exhale `hold` s long), drift along dir, grow and fade. Cold-night breath for any head, or chimney/steam with different params.
//   const b = breathVapour({ origin:[x,y,z], dir:[0,0.1,1], period:3.2, puffs:7, size:0.35, rise:0.15, speed:0.5 }); parent.add(b); b.userData.update(t, cam)
// Move it with the head: set b.position (origin is local). b.userData.setBreathing(0..1) = how often it exhales (0 = holding breath).
import * as THREE from 'three';
import { puffTex } from './_tex.js';
export function breathVapour(o = {}) {
  const { origin = [0, 0, 0], dir = [0, 0.15, 1], period = 3.2, hold = 0.9, puffs = 7, size = 0.32, rise = 0.12, speed = 0.45, color = 0xcfd9ee, opacity = 0.34, life = 1.8, phase = 0 } = o;
  const g = new THREE.Group(), d = new THREE.Vector3(...dir).normalize(); let breathing = 1;
  const items = [];
  for (let i = 0; i < puffs; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, opacity: 0, depthWrite: false, fog: true })); m.renderOrder = 8; g.add(m); items.push(m); }
  g.userData.setBreathing = (k) => { breathing = k; };
  g.userData.update = (t) => {
    const cyc = Math.floor((t + phase) / period), u = (t + phase) - cyc * period;
    items.forEach((m, i) => {
      // puff i of the current / previous exhale
      const tt = u - (i / puffs) * hold; let age = tt; let c = cyc;
      if (tt < 0) { age = tt + period; c = cyc - 1; }
      const on = age >= 0 && age < life && breathing > 0.01 ? 1 : 0, a = age / life;
      const jitter = Math.sin(c * 12.9 + i * 7.1);
      m.visible = !!on; if (!on) return;
      const k = Math.min(1, age / 0.25);
      m.position.set(origin[0] + d.x * age * speed + jitter * 0.05 * age, origin[1] + d.y * age * speed + rise * age * age, origin[2] + d.z * age * speed + Math.cos(c * 5.3 + i) * 0.04 * age);
      m.scale.setScalar(size * (0.35 + 1.4 * a) * (0.8 + 0.4 * Math.abs(jitter)));
      m.material.opacity = opacity * breathing * k * (1 - a) * (1 - a) * (0.6 + 0.4 * Math.abs(jitter));
      m.material.rotation = jitter * 3 + a * 0.6;
    });
  };
  g.userData.update(0.6); return g;
}
