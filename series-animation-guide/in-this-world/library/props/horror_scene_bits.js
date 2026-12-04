// Small set pieces used by the pose sheets: wall corner, plain door slab, bed.
import * as THREE from 'three';
import { mat, add, box, cyl, sph, rbox } from '/lib/util.js';
import { surface } from '../shaders.js';

// A wall that ends in a corner. Wall front face at z=+0.32 (relative to a character at the origin), edge at x=edge, extends to x=-len.
export function cornerWall({ edge = 0.18, len = 1.6, h = 2.6, thick = 0.2, z = 0.32 } = {}) {
  const g = new THREE.Group();
  const m = surface('plaster', { color: 0x8a8272, dark: 0x3a362e, repeat: [1, 1], seed: 6 });
  const w = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), m); w.position.set(edge - len / 2, h / 2, z + thick / 2); w.castShadow = w.receiveShadow = true; g.add(w);
  add(g, box(0.02, h, thick + 0.01), mat(0x5a5242, { rough: 0.9 }), [edge + 0.008, h / 2, z + thick / 2]);       // corner bead
  add(g, box(len, 0.12, thick + 0.03), mat(0x2a2218, { rough: 0.7 }), [edge - len / 2, 0.06, z + thick / 2]);
  return g;
}
// A plain door slab at plane z (face toward the camera or away), 0.9 x 2.0, with knob. Faces +z if front=true.
export function doorSlab({ z = 0.52, x = 0, front = true, w = 1.1, h = 2.1 } = {}) {
  const g = new THREE.Group();
  const dm = surface('wood', { period: 1, color: 0x8a6a46, dark: 0x3a2a1a, repeat: [1, 1] });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), dm); slab.position.set(x, h / 2, z + (front ? 0.025 : -0.025)); slab.castShadow = slab.receiveShadow = true; g.add(slab);
  for (const [py, ph] of [[1.5, 0.7], [0.55, 0.8]]) add(g, rbox(w * 0.7, ph, 0.02, 0.01), dm, [x, py, z + (front ? -0.003 : 0.003)]);
  add(g, box(w + 0.16, 0.08, 0.1), mat(0x2a2218), [x, h + 0.04, z]); for (const s of [-1, 1]) add(g, box(0.08, h + 0.08, 0.1), mat(0x2a2218), [x + s * (w / 2 + 0.04), h / 2 + 0.04, z]);
  add(g, sph(0.035, 14, 10), mat(0xb08a3a, { metal: 0.8, rough: 0.35 }), [x + w * 0.38, 1.0, z + (front ? 0.07 : -0.07)]);
  return g;
}
// Simple bed: frame, mattress top at y=0 relative plane? mattress top at y=top. Character sits with hips at ~top+0.03.
export function bed({ top = 0.0, w = 1.4, len = 2.0, z0 = -0.5 } = {}) {
  const g = new THREE.Group();
  add(g, box(w + 0.08, 0.06, len + 0.08), mat(0x3a2a1c, { rough: 0.7 }), [0, top - 0.3, z0 + len / 2]);
  add(g, rbox(w, 0.28, len, 0.08), surface('cloth', { color: 0xcfc7b4, dark: 0x6a6458, repeat: [3, 3], dirt: 0.2 }), [0, top - 0.14, z0 + len / 2]);
  add(g, box(w + 0.1, 1.15, 0.07), mat(0x2f2216, { rough: 0.7 }), [0, top + 0.3, z0 - 0.03]);
  add(g, rbox(0.55, 0.12, 0.34, 0.05), mat(0xd8d2c4, { rough: 0.95 }), [-0.28, top + 0.05, z0 + 0.2]);
  return g;
}
