// Lightning flash helper: scheduled flashes (multi-pulse), a jagged bolt ribbon in the sky, and hooks that flash lights + the sky dome.
//   const L = lightning({ seed, first:3, period:9, times:[...], peak:7, pos:[-30,25,-60] });  scene.add(L);
//   L.userData.attach({ sky: skyDome, lights: [{ light, gain }] })  -> sky.userData.setFlash(k) and light.intensity = base + gain*k each frame
//   every frame: L.userData.update(t, cam);  L.userData.k(t) = 0..1 flash level (use it to flash window glass, rain brightness, etc.)
import * as THREE from 'three';
import { rng } from '/lib/util.js';
const pulse = (d, s, w) => (d < s || d > s + w ? 0 : 1 - (d - s) / w);
export function lightning(o = {}) {
  const { seed = 9, first = 3.0, period = 9, times = null, peak = 6, pos = [-24, 26, -50], color = 0xcdd9ff, bolt = true, light = true } = o;
  const r = rng(seed), g = new THREE.Group();
  const ev = times ?? Array.from({ length: 80 }, (_, i) => first + i * period + r() * period * 0.45);
  const k = (t) => { let v = 0; for (let i = 0; i < ev.length; i++) { const d = t - ev[i]; if (d < 0 || d > 1.3) continue;
    v = Math.max(v, pulse(d, 0, 0.09), 0.55 * pulse(d, 0.14, 0.06), 0.9 * pulse(d, 0.27, 0.16) * Math.exp(-(d - 0.27) * 2.5), 0.35 * pulse(d, 0.55, 0.3)); } return v; };
  const eventAt = (t) => { let idx = -1; for (let i = 0; i < ev.length; i++) if (t >= ev[i] && t < ev[i] + 1.3) idx = i; return idx; };
  let dl = null;
  if (light) { dl = new THREE.DirectionalLight(color, 0); dl.position.set(...pos); dl.castShadow = false; g.add(dl); }
  // bolt: camera-facing zig-zag ribbon + wide soft glow ribbon, rebuilt when the event index changes
  let boltMesh = null, glowMesh = null, lastIdx = -2;
  const mk = (w, op) => { const gg = new THREE.BufferGeometry(); const m = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); m.frustumCulled = false; m.renderOrder = 4; m.userData.w = w; return m; };
  if (bolt) { boltMesh = mk(0.35, 1); glowMesh = mk(1.8, 0.28); g.add(boltMesh, glowMesh); }
  const build = (idx) => {
    const rr = rng(seed * 100 + idx * 7 + 3), pts = [[0, 0]]; const top = o.boltTop ?? 60, bot = o.boltBottom ?? 0; let x = 0;
    const segs = 14; for (let i = 1; i <= segs; i++) { x += (rr() - 0.5) * 7; pts.push([x, -i * (top - bot) / segs]); }
    const branches = []; for (let b = 0; b < 3; b++) { const s = 3 + Math.floor(rr() * 8); let [bx, by] = pts[s]; const dirx = rr() < 0.5 ? -1 : 1; const bp = [[bx, by]]; for (let i = 0; i < 4; i++) { bx += dirx * (2 + rr() * 4); by -= 3 + rr() * 3; bp.push([bx, by]); } branches.push(bp); }
    for (const m of [boltMesh, glowMesh]) { const w = m.userData.w; const P = [], I = []; const strip = (pl, wk) => { const b = P.length / 3; pl.forEach(([px, py], i) => { const ww = w * wk * (1 - i / (pl.length + 1) * 0.5); P.push(px - ww, py, 0, px + ww, py, 0); if (i) { const a = b + (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); };
      strip(pts, 1); branches.forEach((bp) => strip(bp, 0.45)); m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.geometry.setIndex(I); m.geometry.computeBoundingSphere(); }
  };
  g.userData.k = k; g.userData.events = ev;
  const att = { sky: null, lights: [], lightSky: [] };
  g.userData.attach = (a) => { if (a.sky) att.sky = a.sky; if (a.lights) att.lights.push(...a.lights.map((l) => ({ light: l.light, gain: l.gain ?? 1, base: l.base ?? l.light.intensity }))); return g; };
  g.userData.update = (t, cam) => {
    const f = k(t), idx = eventAt(t);
    if (dl) { dl.intensity = peak * f; }
    if (att.sky && att.sky.userData.setFlash) att.sky.userData.setFlash(f);
    for (const l of att.lights) l.light.intensity = l.base + l.gain * f;
    if (bolt) { const on = f > 0.25 && idx >= 0; boltMesh.visible = glowMesh.visible = on; if (on) { if (idx !== lastIdx) { build(idx); lastIdx = idx; }
      const bx = pos[0] * 0.9 + (idx % 5 - 2) * 9, bz = pos[2]; for (const m of [boltMesh, glowMesh]) { m.position.set(bx, o.boltTop ?? 60, bz); if (cam) m.rotation.y = Math.atan2(cam.position.x - bx, cam.position.z - bz); m.material.opacity = (m === boltMesh ? 1 : 0.28) * Math.min(1, f * 1.4); } } }
  };
  g.userData.update(0.6, null);
  return g;
}
