// Shared helpers for the people_props pack: dark rooms, light spills, paper/canvas helpers. Deterministic, no clocks.
import * as THREE from 'three';
import { mat, add, box, sph, cyl, rng, canvasTex, shade } from '/lib/util.js';
import { surface, halo, lightCone } from '../shaders.js';

// A dark room shell: back wall at z=back (facing +z), floor, optional side walls. Textured through surface().
export function nightRoom({ w = 8, d = 8, h = 3, back = -1, wall = 'plaster', wallColor = 0x7a7466, wallDark = 0x3a362e, floor = 'wood', floorColor = 0x5a4026, floorDark = 0x1c1209, side = false, floorRepeat = 4, wallRepeat = 3, baseboard = true, baseColor = 0x2a2218, floorMat = null } = {}) {
  const g = new THREE.Group();
  const wm = surface(wall, { color: wallColor, dark: wall === 'plaster' ? shade(wallColor, 0.82) : wallDark, stain: shade(wallColor, 0.68), repeat: [wallRepeat, wallRepeat * h / w], seed: 4, normal: 0.5 });
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wm); bw.position.set(0, h / 2, back); bw.receiveShadow = true; g.add(bw);
  const fm = floorMat ?? surface(floor, { period: 1, color: floorColor, dark: floorDark, repeat: [floorRepeat, floorRepeat * d / w], seed: 9, normal: 0.3 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fm); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, back + d / 2); fl.receiveShadow = true; g.add(fl);
  if (side) for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(d, h), wm); sw.rotation.y = -s * Math.PI / 2; sw.position.set(s * w / 2, h / 2, back + d / 2); sw.receiveShadow = true; g.add(sw); }
  if (baseboard) add(g, box(w, 0.12, 0.03), mat(baseColor, { rough: 0.7 }), [0, 0.06, back + 0.015]);
  return g;
}
export const pointLight = (color, intensity, dist, pos, decay = 2) => { const l = new THREE.PointLight(color, intensity, dist, decay); l.position.set(...pos); return l; };
export const spotLight = (color, intensity, pos, target, angle = 0.5, pen = 0.6, dist = 12) => {
  const l = new THREE.SpotLight(color, intensity, dist, angle, pen, 1.6); l.position.set(...pos); l.target.position.set(...target); const g = new THREE.Group(); g.add(l, l.target); g.userData.light = l; return g;
};
// Hand-drawn / printed things: a seeded wobbly line on a 2D canvas.
export function wobble(g, pts, { w = 4, color = '#000', seed = 1, jitter = 1.5, cap = 'round' } = {}) {
  const r = rng(seed); g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.beginPath();
  pts.forEach((p, i) => { const x = p[0] + (r() - 0.5) * jitter, y = p[1] + (r() - 0.5) * jitter; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
}
// canvas paper background with fibre noise, returns ctx (already filled)
export function paper(g, w, h, base = '#e9e2cf', seed = 3, grain = 0.06) {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < w * h * 0.02; i++) { const x = r() * w, y = r() * h, a = r() * grain; g.fillStyle = r() < 0.5 ? `rgba(80,60,30,${a})` : `rgba(255,255,255,${a})`; g.fillRect(x, y, 1 + r() * 2, 1); }
}
// a floor/ground light-spill quad (additive, soft): gradient from a canvas
let _spillTex = null;
export function spillTex() {
  if (_spillTex) return _spillTex;
  _spillTex = canvasTex(128, 128, (g, w, h) => { const grd = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h); });
  return _spillTex;
}
export function floorSpill(w, d, color = 0xffc880, k = 0.8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: spillTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
}
export { surface, halo, lightCone };
