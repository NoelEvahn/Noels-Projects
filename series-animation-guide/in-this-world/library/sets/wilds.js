// The three "outside the town" locations: cemetery on its hill, the forest edge with its trail, the dead cornfield.
// Same return shape as buildStreet: { obj, anchors, update(t, cam), stage, post, cams, applyStage }.  1 unit = 1 m, the town is toward +z in all three.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRADE, lightCone, halo, fogCards, displace, fbm } from '../shaders.js';
import { S, M, B, wbox, wplane, cylM, sphM, TAU, rng, shade, groundMat, lightPool, ptex, MOON_DIR, flicker, grassField } from './kit.js';
import { bareTree, pines, cornField, rock, bush } from './flora.js';
import { openBase, finish, addFigures, beam, STAGE_OPEN, POST_OPEN } from './locations.js';

const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const ironM = (c = 0x1e2024) => S('rust', { color: c, repeat: [1, 2], size: 128 });
// heightfield mesh with metric uvs
function terrain(w, d, nx, nz, H, mat, c = [0, 0]) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + c[0], z = p.getZ(i) + c[1]; p.setY(i, H(x, z)); uv.setXY(i, x / 4, -z / 4); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.position.set(c[0], 0, c[1]); m.receiveShadow = true; return m;
}
// a ribbon lying on the terrain along x = cx(z), z from za down to zb
function ribbon(cx, za, zb, w, H, mat, lift = 0.02, step = 1.0) {
  const pos = [], uv = [], idx = []; let i = 0;
  for (let z = za; z >= zb - 1e-6; z -= step) { const x = cx(z); for (const s of [-1, 1]) { const xx = x + s * w / 2; pos.push(xx, H(xx, z) + lift, z); uv.push(xx / 4, -z / 4); } if (i) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } i++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
function lantern(root, ups, x, y, z, { k = 6, seed = 3 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); root.add(g); const im = ironM(0x15171a);
  cylM(g, 0.1, 0.12, 0.04, 8, im, [0, 0.02, 0], {}); cylM(g, 0.09, 0.09, 0.04, 8, im, [0, 0.33, 0], {}); for (const a of [0, 1, 2, 3]) cylM(g, 0.008, 0.008, 0.28, 4, im, [Math.cos(a * Math.PI / 2) * 0.085, 0.18, Math.sin(a * Math.PI / 2) * 0.085], { cast: false });
  const gm = new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xffa040, emissiveIntensity: 3.2, toneMapped: false, transparent: true, opacity: 0.92 }); cylM(g, 0.075, 0.075, 0.26, 10, gm, [0, 0.18, 0], { cast: false });
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 4, 12, Math.PI), im); t.position.y = 0.35; g.add(t);
  const l = new THREE.PointLight(0xffa04a, k, 7, 1.6); l.position.set(0, 0.3, 0); g.add(l); const h = halo(0xffa850, 1.1, 0.8); h.position.set(0, 0.2, 0); g.add(h); const pl = lightPool(0xffa04a, 1.6, 0.5, 0.04); pl.position.set(0, 0.0, 0); g.add(pl);
  ups.push((t_) => { const f = flicker(t_, { seed, rate: 8, depth: 0.22, drop: 0.04, dropRate: 3, dropLen: 0.2 }); l.intensity = k * f; gm.emissiveIntensity = 3.2 * f; h.material.opacity = 0.5 + 0.5 * f; pl.material.opacity = 0.5 + 0.5 * f; }); return g;
}

// ================================================================== CEMETERY
export const CEMETERY_CAMS = {
  gate: { pos: [0.6, 1.55, 21], target: [0, 2.6, -8], fov: 62, keyDist: 30 },
  graves_low: { pos: [-8.2, 0.5, 8.5], target: [-1.5, 1.0, -7], fov: 64, keyDist: 26 },
  mausoleum: { pos: [0.9, 1.5, -2.2], target: [0, 2.6, -17], fov: 56, keyDist: 26 },
  open_grave: { pos: [9.6, 3.0, 4.8], target: [5.0, 0.2, -3.2], fov: 56, keyDist: 24 },
  scale: { pos: [-2.8, 1.5, 19.5], target: [0.8, 1.2, 11.5], fov: 54, keyDist: 24 },
};
const MOON_C = [0.42, 0.46, -0.78], MOON_F = [-0.45, 0.5, -0.74], MOON_K = [0.28, 0.4, -0.87];   // wilds are shot looking north: the moon sits behind the scene for rim light and silhouettes
export const STAGE_CEMETERY = { ...STAGE_OPEN, keyDir: MOON_C, keyI: 3.4, hemiI: 1.35, fillI: 0.8, shadow: { extent: 20, size: 2048 } };
export const STAGE_FOREST = { ...STAGE_OPEN, keyDir: MOON_F, keyI: 3.6, fillI: 1.5, fog: [0x1a2438, 14, 100], hemiI: 2.1, shadow: { extent: 20, size: 2048 } };
export const STAGE_CORN = { ...STAGE_OPEN, keyDir: MOON_K, fog: [0x1a2236, 14, 100], hemiI: 0.95, fillI: 0.4, keyI: 4.2, shadow: { extent: 20, size: 2048 } };
const CZ = { z0: 11, z1: -26, x: 16 };   // fence rectangle: x +-16, z 11 (gate) .. -26
export function buildCemetery(o = {}) {
  const { figures = [], seed = 61 } = o, { root, ups } = openBase({ groundKind: 'grass', cloud: 0.5, moonDir: MOON_C }), r = rng(seed);
  const H = (x, z) => { const hill = 3.4 * sstep(9, -26, z), path = sstep(2.0, 5.0, Math.abs(x)), bump = (fbm(x * 0.12, z * 0.12, 7, 3) - 0.5) * 1.6 * sstep(8, 0, z) * 0 + (fbm(x * 0.18 + 3, z * 0.18, 9, 3) - 0.5) * 0.9; return hill * (0.55 + 0.45 * path) + bump * (0.3 + 0.7 * path) * sstep(30, 12, z + 20); };
  root.add(terrain(110, 90, 110, 90, H, groundMat('grass'), [0, -10]));
  // gravel path gate -> mausoleum
  root.add(ribbon(() => 0, 22, -13.5, 2.6, H, groundMat('gravel'), 0.03, 1));
  // ---- iron fence with spear finials, stone gate pillars and a half-open gate
  const bars = [], seg = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.17); for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; if (Math.abs(z - CZ.z0) < 0.1 && Math.abs(x) < 1.6) continue; bars.push([x, z, Math.atan2(z1 - z0, x1 - x0)]); }
    for (let k = 0; k < L; k += 2.0) { const a = [x0 + (x1 - x0) * k / L, z0 + (z1 - z0) * k / L], b = [x0 + (x1 - x0) * Math.min(1, (k + 2) / L), z0 + (z1 - z0) * Math.min(1, (k + 2) / L)]; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ha = H(a[0], a[1]), hb = H(b[0], b[1]); if (Math.abs(mz - CZ.z0) < 0.9 && Math.abs(mx) < 1.9) continue; const len = Math.hypot(b[0] - a[0], b[1] - a[1], hb - ha);
      for (const yy of [0.32, 1.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.045), ironM()); m.position.set(mx, (ha + hb) / 2 + yy, mz); m.rotation.order = 'YXZ'; m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); m.rotation.z = Math.atan2(hb - ha, Math.hypot(b[0] - a[0], b[1] - a[1])); m.castShadow = false; root.add(m); } } };
  seg(-CZ.x, CZ.z0, CZ.x, CZ.z0); seg(CZ.x, CZ.z0, CZ.x, CZ.z1); seg(CZ.x, CZ.z1, -CZ.x, CZ.z1); seg(-CZ.x, CZ.z1, -CZ.x, CZ.z0);
  { const bi = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 1.5, 0.026), ironM(), bars.length), fi = new THREE.InstancedMesh(new THREE.ConeGeometry(0.04, 0.16, 4), ironM(), bars.length), d = new THREE.Object3D();
    bars.forEach(([x, z, a], i) => { const y = H(x, z), jit = (((i * 7919) % 13) / 13 - 0.5) * 0.1; d.position.set(x, y + 0.7, z); d.rotation.set(0, 0, jit * (i % 5 === 0 ? 2 : 0)); d.updateMatrix(); bi.setMatrixAt(i, d.matrix); d.position.y = y + 1.5 + 0.08; d.updateMatrix(); fi.setMatrixAt(i, d.matrix); });
    bi.castShadow = fi.castShadow = true; root.add(bi, fi); }
  { const st = S('stone', { color: 0x6a6c68, dark: 0x1e201e, size: 256, repeat: [1, 2] }), mm = S('mossStone', { size: 256 });
    for (const s of [-1, 1]) { B(root, [0.8, 2.6, 0.8], [s * 1.85, H(s * 1.85, CZ.z0) + 1.3, CZ.z0], st, { tile: 1.2 }); B(root, [1.0, 0.18, 1.0], [s * 1.85, H(s * 1.85, CZ.z0) + 2.65, CZ.z0], mm, { tile: 1.2 }); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), mm); ball.position.set(s * 1.85, H(s * 1.85, CZ.z0) + 3.0, CZ.z0); ball.castShadow = true; root.add(ball); }
    const gate = (s, open) => { const gg = new THREE.Group(); gg.position.set(s * 1.45, H(s * 1.45, CZ.z0), CZ.z0); gg.rotation.y = s * open; root.add(gg); for (let i = 0; i <= 8; i++) { const x = -s * (0.06 + i * 0.16); B(gg, [0.025, 1.7, 0.025], [x, 0.9, 0], ironM(), { tile: 1, cast: false }); const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), ironM()); f.position.set(x, 1.88, 0); gg.add(f); } for (const y of [0.25, 0.95, 1.65]) B(gg, [1.4, 0.05, 0.05], [-s * 0.7, y, 0], ironM(), { tile: 1, cast: false }); const sc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 5, 18, Math.PI), ironM()); sc.position.set(-s * 0.7, 1.35, 0); gg.add(sc); return gg; };
    gate(-1, 0.1); const g2 = gate(1, -0.95);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.05, 6, 28, Math.PI), ironM()); arch.position.set(0, H(0, CZ.z0) + 2.8, CZ.z0); root.add(arch);
    for (let i = 0; i < 12; i++) { const a = i / 11 * Math.PI, f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), ironM()); f.position.set(Math.cos(a) * 1.85, H(0, CZ.z0) + 2.8 + Math.sin(a) * 1.85 + 0.08, CZ.z0); f.rotation.z = a - Math.PI / 2; root.add(f); } }
  // ---- gravestones (instanced): rounded slabs, crosses, obelisks, leaning and sinking, moss-stained
  { const mm = S('mossStone', { size: 256, color: 0x7a7e78, dark: 0x1c1e1c }), sh = new THREE.Shape(); sh.moveTo(-0.34, 0); sh.lineTo(0.34, 0); sh.lineTo(0.34, 0.8); sh.absarc(0, 0.8, 0.34, 0, Math.PI, false); sh.lineTo(-0.34, 0);
    const slab = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 }); slab.translate(0, 0, -0.07);
    const cross = mergeGeometries([new THREE.BoxGeometry(0.2, 1.3, 0.16).translate(0, 0.65, 0), new THREE.BoxGeometry(0.7, 0.2, 0.16).translate(0, 0.95, 0), new THREE.BoxGeometry(0.5, 0.18, 0.4).translate(0, 0.09, 0)].map((g) => g.toNonIndexed()));
    const obel = mergeGeometries([new THREE.CylinderGeometry(0.18, 0.34, 1.9, 4).translate(0, 1.15, 0).rotateY(Math.PI / 4), new THREE.BoxGeometry(0.8, 0.2, 0.8).translate(0, 0.1, 0), new THREE.BoxGeometry(0.62, 0.15, 0.62).translate(0, 0.27, 0)].map((g) => g.toNonIndexed()));
    const kinds = [{ g: slab, list: [] }, { g: cross, list: [] }, { g: obel, list: [] }];
    for (let z = 7; z > -23; z -= 3.0) for (let x = -13.5; x <= 13.5; x += 2.5) { const px = x + (r() - 0.5) * 0.9, pz = z + (r() - 0.5) * 0.8; if (Math.abs(px) < 2.6) continue; if (Math.abs(px) < 6.5 && pz < -12.5) continue; if (r() < 0.14) continue; const k = r() < 0.7 ? 0 : r() < 0.7 ? 1 : 2; kinds[k].list.push([px, pz, k === 2 ? 0.9 + r() * 0.5 : 0.8 + r() * 0.6]); }
    const d = new THREE.Object3D(); let total = 0;
    for (const kd of kinds) { const im = new THREE.InstancedMesh(kd.g, mm, kd.list.length), c = new THREE.Color(); kd.list.forEach(([x, z, s], i) => { d.position.set(x, H(x, z) - 0.06 - r() * 0.12, z); d.rotation.set((r() - 0.5) * 0.22, (r() - 0.5) * 0.5 + Math.PI * 0 + (x < 0 ? 0.0 : 0), (r() - 0.5) * 0.2); d.scale.set(s, s * (0.8 + r() * 0.3), s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); const v = 0.55 + r() * 0.7; im.setColorAt(i, c.setRGB(v, v, v * 1.02)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; root.add(im); total += kd.list.length; }
    root.userData.graves = total; }
  // low kerbed plots and flat ledger stones under the slabs: reads as graves, not just upright stones
  { const lg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.12, 1.9), S('mossStone', { size: 128, color: 0x5a5e58, dark: 0x181a18 }), 40), d = new THREE.Object3D(); let n = 0, rr = rng(seed + 5);
    for (let z = 7; z > -23 && n < 40; z -= 3.0) for (let x = -13.5; x <= 13.5 && n < 40; x += 2.5) { if (Math.abs(x) < 3 || (Math.abs(x) < 6.5 && z < -12.5) || rr() < 0.7) continue; d.position.set(x + (rr() - 0.5) * 0.3, H(x, z) - 0.02, z + 1.0); d.rotation.set(0, (rr() - 0.5) * 0.3, 0); d.updateMatrix(); lg.setMatrixAt(n++, d.matrix); } lg.count = n; lg.receiveShadow = true; root.add(lg); }
  // ---- mausoleum at the top of the path
  { const g = new THREE.Group(); g.position.set(0, H(0, -17), -17); root.add(g); const st = S('stone', { color: 0x70736f, dark: 0x1e201f, size: 256 }), mm = S('mossStone', { size: 256, color: 0x6a6e68, dark: 0x181a18 });
    for (let i = 0; i < 3; i++) B(g, [8.6 - i * 0.6, 0.22, 6.6 - i * 0.6], [0, -0.1 + i * 0.22, 0.4], st, { tile: 2 }); B(g, [6.4, 4.4, 5.0], [0, 2.9, -0.2], mm, { tile: 2 });
    B(g, [7.0, 0.35, 5.6], [0, 5.25, -0.2], st, { tile: 2 });   // cornice
    const tri = new THREE.Shape(); tri.moveTo(-3.7, 0); tri.lineTo(3.7, 0); tri.lineTo(0, 1.7); tri.lineTo(-3.7, 0); const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.5, bevelEnabled: false }), st); ped.position.set(0, 5.4, 2.3); ped.castShadow = true; g.add(ped);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 5.4), st); roof.position.set(0, 5.5, -0.25); roof.castShadow = true; g.add(roof);
    for (const x of [-2.5, -0.9, 0.9, 2.5]) { if (Math.abs(x) < 1) continue; const c = M(g, new THREE.CylinderGeometry(0.28, 0.32, 4.1, 14), st, [x, 2.85, 2.55], [0, 0, 0], { cast: true }); B(g, [0.8, 0.2, 0.8], [x, 0.9, 2.55], st, { tile: 1 }); B(g, [0.8, 0.2, 0.8], [x, 4.95, 2.55], st, { tile: 1 }); }
    for (const x of [-1.35, 1.35]) { M(g, new THREE.CylinderGeometry(0.2, 0.22, 3.9, 12), st, [x, 2.85, 2.55], [0, 0, 0], { cast: true }); }
    B(g, [2.2, 3.4, 0.5], [0, 2.1, 2.3], new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 1 }), { tile: 1, cast: false });   // doorway: black
    B(g, [0.12, 3.3, 0.16], [-1.05, 2.1, 2.62], ironM(), { tile: 1 }); const door = new THREE.Group(); door.position.set(1.0, 0.45, 2.6); door.rotation.y = -1.15; g.add(door);   // one iron door leaf standing open
    for (let i = 0; i < 9; i++) B(door, [0.03, 3.1, 0.03], [-0.07 - i * 0.2, 1.55, 0], ironM(), { tile: 1, cast: false }); for (const y of [0.3, 1.5, 2.9]) B(door, [1.9, 0.06, 0.05], [-0.95, y, 0], ironM(), { tile: 1, cast: false });
    const cl = new THREE.PointLight(0xffa040, 3.2, 6, 1.8); cl.position.set(0, 1.4, 1.7); g.add(cl); const gl = lightPool(0xff9a3a, 1.8, 0.45, 0.28); gl.position.set(0, 0.0, 3.7); g.add(gl); ups.push((t) => { const f = flicker(t, { seed: 9, rate: 5, depth: 0.5, drop: 0.1, dropRate: 3, dropLen: 0.4 }); cl.intensity = 3.2 * f; gl.material.opacity = 0.4 + 0.6 * f; });
    const fs = new THREE.SpotLight(0x8aa0d8, 520, 44, 0.5, 0.8, 1.5); fs.position.set(-8, g.position.y + 7, -4); fs.target.position.set(0, g.position.y + 2.4, -16); root.add(fs, fs.target);
    root.userData.mausoleum = g.position.clone(); }
  // ---- open grave + spade + dirt
  { const x = 5.2, z = -3.2, y = H(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.12; root.add(g);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.025; g.add(hole);
    const dm = groundMat('dirt', { base: 0x2a1e14, lite: 0x4a3724 }), mound = new THREE.Mesh(displace(new THREE.SphereGeometry(0.9, 18, 12), 0.1, 3, 5), dm); mound.scale.set(1.3, 0.55, 1.5); mound.position.set(1.4, 0.1, 0.1); mound.castShadow = mound.receiveShadow = true; g.add(mound);
    for (const [sx, sz] of [[-0.62, 0], [0.62, 0]]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 2.4), dm); e.position.set(sx, 0.02, 0); g.add(e); }
    B(g, [0.18, 0.04, 1.6], [0, 0.09, -0.6], S('rottenWood', { color: 0x4a3a2a, dark: 0x120c08, size: 128 }), { tile: 1 }); B(g, [0.18, 0.04, 1.4], [0.3, 0.13, -0.2], S('rottenWood', { color: 0x4a3a2a, dark: 0x120c08, size: 128 }), { tile: 1 }).rotation.y = 0.9;
    const sp = new THREE.Group(); sp.position.set(0.95, 0.0, 0.9); sp.rotation.set(0.12, 0.5, -0.1); g.add(sp); cylM(sp, 0.02, 0.02, 1.35, 6, S('wood', { color: 0x5a4028, dark: 0x1a1008, size: 128 }), [0, 0.95, 0], { cast: true }); B(sp, [0.2, 0.28, 0.02], [0, 0.17, 0], S('rust', { color: 0x40382e, size: 128 }), { tile: 1 }); B(sp, [0.2, 0.04, 0.04], [0, 1.6, 0], S('wood', { color: 0x5a4028, dark: 0x1a1008, size: 128 }), { tile: 1, cast: false });
    root.userData.grave = g.position.clone(); lantern(root, ups, x - 1.4, H(x - 1.4, z + 0.6), z + 0.6, { k: 7, seed: 5 }); }
  // ---- veiled mourning statue on a plinth (cloaked figure, head bowed, hood up)
  { const x = -6.2, z = -5.5, g = new THREE.Group(); g.position.set(x, H(x, z), z); g.rotation.y = 0.5; root.add(g); const mm = S('mossStone', { size: 256, color: 0x80847e, dark: 0x1c1e1c });
    B(g, [1.3, 0.3, 1.3], [0, 0.15, 0], mm, { tile: 1 }); B(g, [0.95, 1.1, 0.95], [0, 0.85, 0], mm, { tile: 1 });
    const prof = [[0.0, 0], [0.55, 0], [0.5, 0.35], [0.38, 0.8], [0.3, 1.25], [0.26, 1.45], [0.2, 1.52]].map((p) => new THREE.Vector2(p[0], p[1])); const body = new THREE.Mesh(displace(new THREE.LatheGeometry(prof, 18, 0, TAU).translate(0, 1.4, 0), 0.02, 4, 3), mm); body.castShadow = true; g.add(body);
    const hood = new THREE.Mesh(displace(new THREE.SphereGeometry(0.2, 14, 10), 0.015, 5, 2), mm); hood.scale.set(1, 1.15, 1.1); hood.position.set(0, 3.0, 0.05); hood.rotation.x = 0.35; hood.castShadow = true; g.add(hood);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 1 })); face.position.set(0, 2.97, 0.25); face.rotation.x = 0.35; g.add(face);
    for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.5, 3, 8), mm); arm.position.set(s * 0.2, 2.65, 0.2); arm.rotation.set(-0.9, 0, s * 0.35); arm.castShadow = true; g.add(arm); } }
  // trees, grass tufts, mist
  for (const [x, z, h, sd] of [[-15, 4, 10, 1], [14, 2, 11, 2], [-9, -20, 9, 3], [10, -22, 12, 4], [-17, -12, 8, 5], [17, -14, 9, 6], [3, -26, 10, 7]]) { const t = bareTree({ h, seed: sd + 60, spread: 0.75 }); t.position.set(x, H(x, z), z); root.add(t); }
  const gf = grassField({ area: [-30, -34, 30, 14], count: 6000, h: 0.32, seed: 5, color: 0x1c2e1c, tip: 0x4a6038, heightFn: H, avoid: (x, z) => Math.abs(x) < 1.6 }); root.add(gf); ups.push(gf.userData.update);
  const fogs = fogCards({ count: 34, area: [64, 56], y: [0.15, 1.3], size: 9, opacity: 0.2, color: 0x6a7ea0, speed: 0.18, seed: 4 }); fogs.position.set(0, 0, -6); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  addFigures(root, ups, figures.map((f) => ({ ...f, pos: [f.pos[0], H(f.pos[0], f.pos[2]) + f.pos[1], f.pos[2]] })));
  return finish({ root, ups, anchors: { gate: [0, 0, CZ.z0], mausoleum: [0, H(0, -17), -17], openGrave: [5.2, H(5.2, -3.2), -3.2], statue: [-6.2, H(-6.2, -5.5), -5.5] }, cams: CEMETERY_CAMS, stage: STAGE_CEMETERY });
}

// ================================================================== FOREST EDGE
const TRAILX = (z) => 2.2 * Math.sin(z * 0.11) + 0.012 * z;
export const FOREST_CAMS = {
  edge_wide: { pos: [-9, 1.7, 18], target: [1.5, 4.5, -12], fov: 62, keyDist: 30 },
  trail_in: { pos: [TRAILX(15) + 0.2, 1.15, 15], target: [TRAILX(-30) - 0.5, 2.0, -30], fov: 62, keyDist: 30 },
  flashlight: { pos: [1.0, 0.55, 3.2], target: [-0.4, 0.3, -3.5], fov: 58, keyDist: 20 },
  from_inside: { pos: [TRAILX(-14) - 0.5, 1.55, -14], target: [0, 3.0, 60], fov: 62, keyDist: 30 },
  scale: { pos: [-1.4, 1.5, 9.5], target: [TRAILX(0), 1.4, -3], fov: 56, keyDist: 24 },
};
export function buildForestEdge(o = {}) {
  const { figures = [], seed = 71, eyes = true } = o, { root, ups } = openBase({ groundKind: 'leaves', cloud: 0.45, moonDir: MOON_F }), r = rng(seed);
  const H = (x, z) => 1.8 * sstep(2, -42, z) + (fbm(x * 0.1 + 1, z * 0.1, 5, 3) - 0.5) * 0.8 * sstep(8, -6, z);
  root.add(terrain(200, 170, 120, 100, H, groundMat('leaves'), [0, -45]));
  root.add(ribbon(TRAILX, 40, -75, 2.1, H, groundMat('dirt', { base: 0x6a5640, lite: 0xb09468 }), 0.025, 1));
  // town-side grass strip in front of the trees
  const gf = grassField({ area: [-40, -10, 40, 40], count: 9000, h: 0.38, seed: 8, color: 0x1c2e1c, tip: 0x4a6038, heightFn: H, avoid: (x, z) => Math.abs(x - TRAILX(z)) < 1.2 }); root.add(gf); ups.push(gf.userData.update);
  const avoidTrail = (x, z) => Math.abs(x - TRAILX(z)) < 2.6 || z > -8 + 2 * Math.sin(x * 0.2);
  const hh = (x, z) => H(x, z);
  root.add(pines({ area: [-34, -52, 34, -9], count: 150, scale: [1.05, 1.9], seed: 4, heightFn: hh, avoid: avoidTrail, tint: 1.25 }));
  root.add(pines({ area: [-90, -120, 90, -50], count: 380, scale: [1.1, 2.1], seed: 9, heightFn: hh, avoid: (x, z) => Math.abs(x - TRAILX(z)) < 2.6, detail: 'low', tint: 0.9 }));
  root.add(pines({ area: [-70, -52, -30, -8], count: 70, scale: [1.0, 1.8], seed: 14, heightFn: hh, avoid: (x, z) => z > -8, detail: 'low', tint: 0.8 }));
  root.add(pines({ area: [30, -52, 70, -8], count: 70, scale: [1.0, 1.8], seed: 15, heightFn: hh, avoid: (x, z) => z > -8, detail: 'low', tint: 0.8 }));
  for (const [x, z, h, sd] of [[-7, -2, 9, 1], [9.5, -4, 10, 2], [-16, -9, 11, 3], [18, -10, 9.5, 4]]) { const t = bareTree({ h, seed: sd + 70, spread: 0.8 }); t.position.set(x, H(x, z), z); root.add(t); }
  for (let i = 0; i < 22; i++) { const z = -2 - r() * 22, x = (r() - 0.5) * 50; if (Math.abs(x - TRAILX(z)) < 1.8) continue; const b = bush(0.5 + r() * 0.7, i + 30, [0x16241a, 0x1a2a1c, 0x1e2a16][i % 3]); b.position.set(x, H(x, z) - 0.05, z); root.add(b); }
  for (let i = 0; i < 12; i++) { const z = 2 - r() * 26, x = (r() - 0.5) * 40; if (Math.abs(x - TRAILX(z)) < 1.6) continue; const rk = rock(0.35 + r() * 0.8, i + 3); rk.position.set(x, H(x, z) + 0.05, z); root.add(rk); }
  // fallen logs, stumps
  { const bm = S('bark', { color: 0x4a3d34, dark: 0x120e0c, repeat: [1, 3], size: 256 });
    for (const [x, z, ry, L] of [[-5.5, -9, 0.4, 6.5], [7.2, -14, -0.3, 5], [-12, -20, 1.2, 7]]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, L, 10), bm); lg.rotation.set(0, ry, Math.PI / 2); lg.position.set(x, H(x, z) + 0.28, z); lg.castShadow = lg.receiveShadow = true; root.add(lg); }
    for (const [x, z] of [[4.8, -7], [-3.2, -12]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.55, 10), bm); s.position.set(x, H(x, z) + 0.25, z); s.castShadow = true; root.add(s); const top = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10), S('wood', { color: 0x6a5238, dark: 0x2a1c10, size: 128 })); top.rotation.x = -Math.PI / 2; top.position.set(x, H(x, z) + 0.53, z); root.add(top); } }
  // crooked warning sign at the tree line
  { const x = TRAILX(-1) + 1.9, z = -1, g = new THREE.Group(); g.position.set(x, H(x, z), z); g.rotation.set(0, 0.5, 0.08); root.add(g); const wd = S('rottenWood', { color: 0x4a3a2a, dark: 0x120c08, size: 128 });
    B(g, [0.12, 2.2, 0.12], [0, 1.1, 0], wd, { tile: 1 }); const c = document.createElement('canvas'); c.width = 256; c.height = 128; const cx = c.getContext('2d'); cx.fillStyle = '#6a5a40'; cx.fillRect(0, 0, 256, 128); for (let i = 0; i < 400; i++) { cx.fillStyle = `rgba(${20 + (i * 7) % 40},${14 + (i * 5) % 30},8,0.18)`; cx.fillRect((i * 53) % 256, (i * 29) % 128, 18, 2); } cx.fillStyle = '#7a1a14'; cx.font = 'bold 40px Anton, Impact, sans-serif'; cx.textAlign = 'center'; cx.fillText('TURN BACK', 128, 62); cx.font = 'bold 24px Anton, Impact, sans-serif'; cx.fillText('BEFORE DARK', 128, 98); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const bd = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.05), [wd, wd, wd, wd, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 }), wd]); bd.position.set(0, 1.85, 0.08); bd.rotation.z = -0.07; bd.castShadow = true; g.add(bd); }
  lantern(root, ups, TRAILX(-1) + 1.45, H(TRAILX(-1) + 1.45, 0.3) + 0.02, 0.3, { k: 9, seed: 6 });   // a lantern hung low at the foot of the sign: the one warm light
  { const mb = beam(root, ups, [TRAILX(-16) - 5, 16, -22], [0.28, -1, 0.12], { length: 18, radius: 2.6, k: 0.16, color: 0xa8c0ff }); const mb2 = beam(root, ups, [TRAILX(-6) + 7, 15, -14], [-0.35, -1, 0.1], { length: 17, radius: 2.0, k: 0.12, color: 0xa8c0ff }); }
  // what was left behind on the trail: a sneaker and a flashlight still burning into the trees
  { const z = -1.6, x = TRAILX(z) + 0.4, g = new THREE.Group(); g.position.set(x, H(x, z) + 0.05, z); g.rotation.y = 0.9; root.add(g); const sh = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.8 }), so = new THREE.MeshStandardMaterial({ color: 0xb8b6ae, roughness: 0.9 });
    B(g, [0.1, 0.09, 0.26], [0, 0.055, 0], sh, { tile: 1 }).rotation.z = 1.35; B(g, [0.11, 0.025, 0.28], [-0.05, 0.02, 0], so, { tile: 1 }).rotation.z = 1.35; B(g, [0.08, 0.1, 0.1], [0.0, 0.06, -0.12], sh, { tile: 1 }); }
  { const z = -4.5, x = TRAILX(z) - 0.55, y = H(x, z) + 0.05, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.PI + 0.12; root.add(g);
    cylM(g, 0.035, 0.035, 0.22, 10, S('wetMetal', { color: 0x4a4e54, size: 128 }), [0, 0.04, -0.0], { rot: [Math.PI / 2, 0, 0], cast: false }); cylM(g, 0.05, 0.035, 0.07, 10, S('wetMetal', { color: 0x4a4e54, size: 128 }), [0, 0.04, 0.14], { rot: [Math.PI / 2, 0, 0], cast: false });
    const lm = new THREE.MeshBasicMaterial({ color: 0xfff4d0, toneMapped: false }); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.043, 12), lm); lens.position.set(0, 0.04, 0.176); g.add(lens); const hl = halo(0xfff0c8, 0.5, 0.9); hl.position.set(0, 0.05, 0.2); g.add(hl);
    const sp = new THREE.SpotLight(0xfff0d0, 320, 30, 0.26, 0.6, 1.5); sp.position.set(0, 0.06, 0.2); sp.target.position.set(0, 0.9, 10); g.add(sp, sp.target);
    const b = lightCone({ length: 12, radius: 1.5, apex: 0.03, color: 0xfff0d8, intensity: 0.45, dust: 0.7 }); b.rotation.x = -Math.PI / 2 + 0.07; b.position.set(0, 0.05, 0.2); g.add(b); ups.push((t) => { const f = flicker(t, { seed: 21, rate: 6, depth: 0.12, drop: 0.03, dropRate: 2, dropLen: 0.3 }); sp.intensity = 320 * f; b.userData.update(t); b.material.uniforms.uK.value = 0.45 * f; hl.material.opacity = 0.6 + 0.4 * f; });
    root.userData.flashlight = g.position.clone(); }
  // eyes deep in the trees (two faint amber points, a slow blink)
  if (eyes) { const z = -38, x = TRAILX(z) + 4.5, ey = new THREE.Group(); ey.position.set(x, H(x, z) + 1.35, z); root.add(ey); const em = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb040).multiplyScalar(3), toneMapped: false, fog: false });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), em); e.position.set(s * 0.2, 0, 0); ey.add(e); const h = halo(0xff9a30, 0.55, 0.7); h.position.set(s * 0.2, 0, 0); ey.add(h); }
    ups.push((t) => { const ph = (t * 0.23) % 1; ey.scale.y = ph > 0.93 ? Math.max(0.05, 1 - (ph - 0.93) / 0.035) : 1; ey.visible = true; }); }
  // the town far behind: a dim row of lit windows + the clock tower dial
  { const pts = [], rr = rng(3); for (let i = 0; i < 70; i++) pts.push((rr() - 0.5) * 150, 2 + rr() * 8, 70 + rr() * 10); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); root.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffb870, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })));
    const bl = new THREE.Mesh(new THREE.BoxGeometry(160, 9, 3), new THREE.MeshBasicMaterial({ color: 0x080b14, fog: false })); bl.position.set(0, 4.5, 80); root.add(bl); const ck = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.6), toneMapped: false, fog: false })); ck.position.set(-12, 21, 78.4); root.add(ck); const tw = new THREE.Mesh(new THREE.BoxGeometry(5.5, 26, 5.5), new THREE.MeshBasicMaterial({ color: 0x080b14, fog: false })); tw.position.set(-12, 13, 80); root.add(tw); }
  const fogs = fogCards({ count: 46, area: [90, 70], y: [0.25, 2.8], size: 11, opacity: 0.26, color: 0x4a5c7e, speed: 0.15, seed: 7 }); fogs.position.set(0, 0, -18); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  addFigures(root, ups, figures.map((f) => ({ ...f, pos: [f.pos[0], H(f.pos[0], f.pos[2]) + f.pos[1], f.pos[2]] })));
  return finish({ root, ups, anchors: { trailStart: [TRAILX(8), 0, 8], trailX: 'TRAILX(z) = 2.2*sin(0.11 z)+0.012 z', sign: [TRAILX(-1) + 1.9, 0, -1], eyes: [TRAILX(-38) + 4.5, 1.4, -38] }, cams: FOREST_CAMS, stage: STAGE_FOREST });
}

// ================================================================== CORNFIELD
export const CORN_CAMS = {
  road: { pos: [0.4, 1.6, 9], target: [0, 2.3, -30], fov: 60, keyDist: 30 },
  corn_wall: { pos: [-3.3, 1.2, -5], target: [-10, 1.6, -13], fov: 62, keyDist: 24 },
  post: { pos: [-0.6, 1.45, -2.2], target: [2.9, 2.6, -9.5], fov: 52, keyDist: 24 },
  crows: { pos: [-1.2, 1.1, 0], target: [1.5, 10, -16], fov: 68, keyDist: 30 },
  scale: { pos: [-0.6, 1.5, 7.5], target: [0.2, 1.4, -2], fov: 54, keyDist: 24 },
};
function cornWallTex() {
  return ptex(256, (u, v) => { const col = Math.floor(u * 40), cu = (u * 40) % 1, st = Math.abs(cu - 0.5) < 0.1 ? 1 : 0, n = fbm(u * 8, v * 3, 4, 3, 8), leaf = Math.max(0, fbm(u * 20 + v * 2, v * 6, 9, 3) - 0.45), tint = ((col * 2654435761) >>> 0) / 4294967296;
    const top = Math.pow(v, 3); let c = [48 + n * 40 + tint * 30, 44 + n * 36 + tint * 20, 22 + n * 14]; if (st) c = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.5]; c = [c[0] * (0.6 + leaf * 1.2), c[1] * (0.6 + leaf * 1.2), c[2] * (0.6 + leaf)]; const dark = (1 - v) * 0.6 + 0.4; return [c[0] * dark + top * 40, c[1] * dark + top * 34, c[2] * dark + top * 8]; });
}
function crowGeo() {
  const body = new THREE.SphereGeometry(0.11, 8, 6); body.scale(0.8, 0.75, 1.5); const head = new THREE.SphereGeometry(0.06, 7, 5); head.translate(0, 0.07, 0.17); const beak = new THREE.ConeGeometry(0.025, 0.1, 5); beak.rotateX(Math.PI / 2); beak.translate(0, 0.065, 0.27);
  const tail = new THREE.BoxGeometry(0.1, 0.012, 0.2); tail.translate(0, -0.01, -0.24); const wL = new THREE.BoxGeometry(0.45, 0.012, 0.16); wL.translate(0.3, 0.03, 0); const wR = new THREE.BoxGeometry(0.45, 0.012, 0.16); wR.translate(-0.3, 0.03, 0);
  const g = mergeGeometries([body, head, beak, tail, wL, wR].map((x) => (x.index ? x.toNonIndexed() : x))); return g;
}
function perchGeo() { const body = new THREE.SphereGeometry(0.11, 8, 6); body.scale(0.8, 0.8, 1.4); body.rotateX(0.5); const head = new THREE.SphereGeometry(0.06, 7, 5); head.translate(0, 0.12, 0.1); const beak = new THREE.ConeGeometry(0.025, 0.1, 5); beak.rotateX(Math.PI / 2); beak.translate(0, 0.11, 0.2); const tail = new THREE.BoxGeometry(0.09, 0.012, 0.2); tail.rotateX(0.7); tail.translate(0, -0.08, -0.17); return mergeGeometries([body, head, beak, tail].map((x) => (x.index ? x.toNonIndexed() : x))); }
export function buildCornfield(o = {}) {
  const { figures = [], seed = 81, crowCount = 14 } = o, { root, ups, sky } = openBase({ groundKind: 'dirt', cloud: 0.3, moonDir: MOON_K }), r = rng(seed);
  sky.userData.uniforms.uMS.value = 1.6;
  const H = () => 0;
  // dirt road with ruts
  root.add(ribbon(() => 0, 30, -90, 4.2, () => 0, groundMat('dirt', { base: 0x3a2e22, lite: 0x6a5538 }), 0.02, 2));
  for (const x of [-0.85, 0.85]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 120), new THREE.MeshBasicMaterial({ color: 0x050403, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.035, -30); root.add(m); }
  // corn: near stands (instanced stalks), mid-ground band, far textured walls
  root.add(cornField({ area: [-26, -23, -2.45, 3], count: 5600, seed: 4, row: 0.5, dead: 0.45 })); root.add(cornField({ area: [2.45, -23, 26, 3], count: 5600, seed: 5, row: 0.5, dead: 0.45 }));
  const wt = cornWallTex(), wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 1 }); wt.repeat.set(6, 1);
  for (const [w, d, x, z] of [[98, 3, -51, -48], [98, 3, 51, -48], [60, 120, -56, -10], [60, 120, 56, -10], [28, 3, -16.1, -24.6], [28, 3, 16.1, -24.6], [60, 3, -32, -36], [60, 3, 32, -36]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.5, d), wm); m.position.set(x, 1.25, z); m.receiveShadow = true; root.add(m); }
  // barbed-wire fence along the road (west), a few posts down
  { const wd = S('rottenWood', { color: 0x4a3a2a, dark: 0x120c08, size: 128 }); for (let z = 8; z > -40; z -= 3.2) { const p = B(root, [0.1, 1.2, 0.1], [-2.5, 0.6, z], wd, { tile: 1 }); p.rotation.z = (r() - 0.5) * 0.18; }
    for (const y of [0.5, 0.85, 1.12]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 48), ironM(0x3a3a3a)); m.position.set(-2.5, y, -16 + (y - 0.85) * 0); root.add(m); } }
  // the empty post for the Scarecrow King: a crossed pole with a rope, rags and a hanging sack (nothing on it yet)
  { const g = new THREE.Group(); g.position.set(3.1, 0, -9.5); g.rotation.y = -0.25; root.add(g); const wd = S('rottenWood', { color: 0x4a3a2a, dark: 0x140e08, size: 128 });
    B(g, [0.16, 4.2, 0.16], [0, 2.1, 0], wd, { tile: 1 }); const bar = B(g, [2.3, 0.13, 0.13], [0, 3.0, 0.04], wd, { tile: 1 }); bar.rotation.z = 0.04; for (const s of [-1, 1]) B(g, [0.06, 0.4, 0.06], [s * 1.1, 2.82, 0.04], wd, { tile: 1, cast: false });
    const bm = S('burlap', { color: 0x6a5a3a, dark: 0x1e160a, size: 128, side: THREE.DoubleSide }); const cloth = (w, h, x, y, ph) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 8), bm); m.position.set(x, y, 0.12); m.castShadow = true; g.add(m); const p = m.geometry.attributes.position, base = Float32Array.from(p.array); m.userData.update = (t) => { for (let i = 0; i < p.count; i++) { const k = (0.5 - base[i * 3 + 1] / h); p.setZ(i, Math.sin(t * 1.6 + base[i * 3] * 3 + ph) * 0.06 * k * k + Math.sin(t * 2.7 + ph) * 0.02 * k); } p.needsUpdate = true; }; return m; };
    cloth(0.7, 1.1, -0.35, 2.4, 0); cloth(0.5, 0.9, 0.5, 2.5, 1.7); cloth(0.3, 0.7, 0.05, 1.9, 3.1);
    const sack = new THREE.Mesh(displace(new THREE.SphereGeometry(0.22, 12, 10), 0.03, 4, 7), bm); sack.scale.set(0.9, 1.15, 0.9); sack.position.set(0, 3.45, 0.04); sack.castShadow = true; g.add(sack); const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 5, 12), S('burlap', { color: 0x3a2c18, size: 64 })); tie.rotation.x = Math.PI / 2; tie.position.set(0, 3.2, 0.04); g.add(tie);
    root.userData.post = g.position.clone(); }
  // crows: perched along the fence, on the crossbar and the ground, plus a flock circling against the moon
  { const mat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.55, metalness: 0.2 }), pg = perchGeo(), fg = crowGeo();
    const perch = [[3.1 - 0.95, 3.12, -9.5 + 0.05], [3.1 + 0.9, 3.12, -9.55], [-2.5, 1.27, -4.1], [-2.5, 1.27, -7.3], [-2.5, 1.27, -13.7], [-2.5, 1.27, -20.1], [0.9, 0.12, -6.2], [1.5, 0.12, -5.4], [-1.2, 0.12, -10.4], [3.4, 0.12, -5.0]];
    const pi = new THREE.InstancedMesh(pg, mat, perch.length), d = new THREE.Object3D(); perch.forEach(([x, y, z], i) => { d.position.set(x, y, z); d.rotation.set(0, (i * 1.7) % TAU, 0); d.scale.setScalar(1.0 + (i % 3) * 0.08); d.updateMatrix(); pi.setMatrixAt(i, d.matrix); }); pi.castShadow = true; root.add(pi);
    const fi = new THREE.InstancedMesh(fg, mat, crowCount); fi.frustumCulled = false; fi.castShadow = false; root.add(fi);
    ups.push((t) => { for (let i = 0; i < crowCount; i++) { const ph = i / crowCount * TAU, w = 0.35 + (i % 4) * 0.05, a = t * w + ph, R = 10 + (i % 5) * 2.4, cx = 4, cz = -20; d.position.set(cx + Math.cos(a) * R, 12 + (i % 6) * 1.1 + Math.sin(t * 0.8 + ph) * 0.8, cz + Math.sin(a) * R * 0.7); d.rotation.set(Math.sin(t * 6 + ph) * 0.12 - 0.05, -a, Math.sin(t * 5 + ph * 2) * 0.35 + 0.0); d.scale.setScalar(1.7); d.updateMatrix(); fi.setMatrixAt(i, d.matrix); } fi.instanceMatrix.needsUpdate = true; }); }
  // farmstead far down the road: farmhouse with one lit window, barn, windmill with turning blades
  { const dk = new THREE.MeshStandardMaterial({ color: 0x0c0f16, roughness: 1 }), g = new THREE.Group(); g.position.set(-16, 0, -58); root.add(g);
    B(g, [9, 5, 6], [0, 2.5, 0], dk, { tile: 3, cast: false }); const rf = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.2, 4), dk); rf.rotation.y = Math.PI / 4; rf.scale.set(1, 1, 0.75); rf.position.set(0, 6.6, 0); g.add(rf); B(g, [1.0, 3, 1.0], [2.8, 6.6, 0], dk, { tile: 1, cast: false });
    const wm_ = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(2.4), toneMapped: false }); const wn = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), wm_); wn.position.set(-1.6, 2.6, 3.02); g.add(wn); const wh = halo(0xffa850, 5, 0.6); wh.position.set(-1.6, 2.6, 3.4); g.add(wh);
    const barn = new THREE.Group(); barn.position.set(16, 0, -2); g.add(barn); B(barn, [10, 6, 8], [0, 3, 0], dk, { tile: 3, cast: false }); const br = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3.4, 4), dk); br.rotation.y = Math.PI / 4; br.scale.set(1, 1, 0.8); br.position.set(0, 7.5, 0); barn.add(br);
    const wmill = new THREE.Group(); wmill.position.set(42, 0, 4); g.add(wmill); const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, 11, 6), dk); tw.position.y = 5.5; wmill.add(tw); const hub = new THREE.Group(); hub.position.set(0, 10.5, 1.1); wmill.add(hub); for (let i = 0; i < 4; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 0.06), dk); bl.position.y = 2.8; const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; arm.add(bl); hub.add(arm); }
    ups.push((t) => { hub.rotation.z = t * 0.35; wh.material.opacity = 0.5 + 0.5 * flicker(t, { seed: 4, rate: 3, depth: 0.1 }); }); }
  const fogs = fogCards({ count: 30, area: [90, 70], y: [0.4, 1.8], size: 12, opacity: 0.2, color: 0x6a7a98, speed: 0.2, seed: 11 }); fogs.position.set(0, 0, -20); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  addFigures(root, ups, figures);
  return finish({ root, ups, anchors: { scarecrowPost: [3.1, 0, -9.5], roadStart: [0, 0, 9], farm: [-16, 0, -58] }, cams: CORN_CAMS, stage: STAGE_CORN });
}
