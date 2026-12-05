// Town pieces shared by the street / house / plaza / clock-tower sets: wet road + kerbs + sidewalk, lived-in houses with lit windows, fences, bins, parked cars, power lines, puddles.
import * as THREE from 'three';
import { sidingMat, shingleMat, S, M, B, wbox, wplane, vplane, cylM, sphM, wall, architrave, decay, castAll, TAU, rng, shade, ptex, groundMat, windowPane, gableRoof, lightPool, grassField, sodiumLamp } from './kit.js';
import { halo, fogCards } from '../shaders.js';
import { sedan } from '/lib/props/city_vehicles.js';

export const MAT = {
  asphalt: () => { const m = S('asphalt', { color: 0x4a4c52, size: 512 }).clone(); m.roughness = 0.62; m.normalScale = new THREE.Vector2(0.28, 0.28); m.userData.shared = true; return m; },
  sidewalk: () => S('tile', { color: 0x8a8880, dark: 0x4a4944, grout: 0x1d1d1a, period: 1, size: 256 }),
  kerb: () => S('concrete', { color: 0x9a978f, dark: 0x4c4a46, size: 256 }),
  brick: (c = 0x8a4a3a, d = 0x4a2218) => S('brick', { color: c, dark: d, mortar: 0x4d4943, period: 2, size: 512 }),
  siding: (c = 0x7a8a84, d = 0x38403e) => sidingMat({ base: c, under: d, wear: 0.5 }),
  stucco: (c = 0xa8a090, d = 0x6a6454) => S('plaster', { color: c, dark: d, stain: 0x1d1a14, size: 256 }),
  roof: (c = 0x34383f) => shingleMat({ base: shade(c, 1.4) }),
  trim: (c = 0xb4ad9c) => S('plaster', { color: c, dark: shade(c, 0.55), stain: shade(c, 0.3), size: 128 }),
  woodDark: () => S('rottenWood', { color: 0x3a2d22, dark: 0x16100c, size: 256 }),
};

// ---------------------------------------------------------------- roads
// Road along x, centre z = zc. Returns group. Lane paint, kerbs, sidewalks both sides, drains, manholes, patches, litter.
export function roadSection({ x0 = -40, x1 = 40, zc = 12, w = 6.6, walkW = 1.8, seed = 3, markings = true, curb = 0.14, day = false } = {}) {
  const g = new THREE.Group(), r = rng(seed), L = x1 - x0, cx = (x0 + x1) / 2;
  const asph = day ? (() => { const m = S('asphalt', { color: 0x8a8c94, size: 512 }).clone(); m.color.setRGB(2.3, 2.3, 2.4); m.roughness = 0.9; return m; })() : MAT.asphalt();
  const road = new THREE.Mesh(wplane(L, w, 6, [cx, zc]), asph); road.position.set(cx, 0, zc); road.receiveShadow = true; g.add(road);
  const kerbM = MAT.kerb(), walkM = day ? S('tile', { color: 0xdcd8cc, dark: 0xa8a498, grout: 0x8a8678, period: 1, size: 256 }) : MAT.sidewalk();
  for (const s of [-1, 1]) {
    const kz = zc + s * (w / 2 + 0.1), wz = zc + s * (w / 2 + 0.2 + walkW / 2);
    B(g, [L, curb + 0.02, 0.2], [cx, curb / 2, kz], kerbM, { tile: 1.5, cast: false });
    const sw = new THREE.Mesh(wplane(L, walkW, 3.6, [cx, wz]), walkM); sw.position.set(cx, curb, wz); sw.receiveShadow = true; g.add(sw);
    B(g, [L, 0.5, 0.2], [cx, -0.18, wz + s * (walkW / 2 + 0.1)], kerbM, { tile: 1.5, cast: false });
  }
  if (markings) {
    const paint = new THREE.MeshStandardMaterial({ color: 0x7a7448, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (let x = x0 + 1; x < x1 - 2; x += 5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.13), paint); m.rotation.x = -Math.PI / 2; m.position.set(x + 1.3, 0.012, zc); m.receiveShadow = true; g.add(m); }
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.1), new THREE.MeshStandardMaterial({ color: 0x8d8a78, roughness: 0.6, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(cx, 0.011, zc + s * (w / 2 - 0.3)); g.add(m); }
  }
  // drains, manholes
  const metal = S('wetMetal', { color: 0x30343a, size: 128 });
  for (let i = 0; i < 4; i++) { const x = x0 + 8 + i * (L - 16) / 3 + r() * 3; const m = cylM(g, 0.34, 0.34, 0.02, 20, metal, [x, 0.012, zc + (i % 2 ? 1 : -1) * 1.0], { cast: false }); }
  for (let i = 0; i < 5; i++) { const x = x0 + 6 + r() * (L - 12), s = r() < 0.5 ? -1 : 1; B(g, [0.5, 0.012, 0.28], [x, curb * 0.2 + 0.006, zc + s * (w / 2 - 0.12)], metal, { tile: 0.5, cast: false }); }
  return g;
}
// patches of standing water: dark glossy discs that catch lamp glints. rects [{x,z,rx,rz}]
export function puddles(list, y = 0.014) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.03, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 1.5 });
  list.forEach((p, i) => { const e = new THREE.Mesh(new THREE.CircleGeometry(1, 28), m); e.rotation.x = -Math.PI / 2; e.scale.set(p.rx, p.rz, 1); e.position.set(p.x, y + (p.y ?? 0), p.z); e.rotation.z = (p.rot ?? 0); g.add(e); }); return g;
}
export function scatterPuddles(rect, n, seed = 7, sMin = 0.5, sMax = 1.8) { const r = rng(seed), [x0, z0, x1, z1] = rect; return Array.from({ length: n }, () => ({ x: x0 + (x1 - x0) * r(), z: z0 + (z1 - z0) * r(), rx: sMin + (sMax - sMin) * r() * r(), rz: (sMin + (sMax - sMin) * r() * r()) * 0.6, rot: r() * 3 })); }

// ---------------------------------------------------------------- houses
// A lived-in two-storey house facing +z (front at z=0, runs back to -d). lit: set of 'floor-index' keys for warm windows, tv: blue flicker windows.
export function townHouse(o = {}) {
  const { w = 9, d = 8, floors = 2, seed = 1, kind = 'siding', color = 0x7a8a84, roofC = 0x30343b, lit = [], tv = [], porchLight = false, chimney = true, shutters = true, trim = 0xb4ad9c, doorC = 0x4a2a22, fh = 2.7, steps = true, gable = true, number = 1, day = false, shutterC = 0x3a8a6a, curtainC = 0xfff4e0, boxC = 0xff5a6a } = o;
  const r = rng(seed), g = new THREE.Group(), H = floors * fh, upd = [];
  const wallM = kind === 'brick' ? MAT.brick(color, shade(color, day ? 0.72 : 0.45)) : kind === 'stucco' ? MAT.stucco(color, shade(color, day ? 0.86 : 0.6)) : MAT.siding(color, shade(color, day ? 0.84 : 0.5));
  const sw = kind === 'siding';
  const trimM = MAT.trim(trim), dark = day ? S('plaster', { color: shutterC, dark: shade(shutterC, 0.6), stain: shade(shutterC, 0.8), size: 128 }) : MAT.woodDark();
  B(g, [w + 0.3, 0.5, d + 0.3], [0, 0.0, -d / 2], S('concrete', { color: 0x6a6862, dark: 0x302f2c, size: 128 }), { tile: 3, cast: false });
  B(g, [w, H, d], [0, H / 2, -d / 2], wallM, { tile: kind === 'brick' ? 3.0 : sw ? 2.0 : 4, cast: true });
  // siding is horizontal: swap uv for the visible faces by rebuilding with swap
  // corner boards + belt course
  for (const sx of [-1, 1]) B(g, [0.12, H, 0.12], [sx * (w / 2 - 0.02), H / 2, 0.03], trimM, { tile: 1, cast: false });
  for (let f = 1; f < floors; f++) B(g, [w + 0.06, 0.12, 0.1], [0, f * fh, 0.02], trimM, { tile: 1, cast: false });
  // roof
  const rm = MAT.roof(roofC);
  g.add(gableRoof({ x0: -w / 2, x1: w / 2, z0: 0, z1: -d, y0: H, rise: Math.min(3.2, w * 0.3), over: 0.5, mat: rm, gable: wallM, trimMat: trimM }));
  if (chimney) { const cx = w * 0.28, ch = new THREE.Group(); ch.position.set(cx, H, -d * 0.62); g.add(ch); B(ch, [0.9, 3.6 + 0.0, 0.7], [0, 1.6, 0], MAT.brick(0x6a3a2c, 0x2a1410), { tile: 3, cast: true }); B(ch, [1.1, 0.14, 0.9], [0, 3.45, 0], S('concrete', { color: 0x7a7872, dark: 0x3a3936, size: 128 }), { tile: 1, cast: true }); }
  // windows
  const nW = Math.max(2, Math.round(w / 3.1)), step = w / nW;
  for (let f = 0; f < floors; f++) for (let i = 0; i < nW; i++) {
    const x = -w / 2 + step * (i + 0.5), isDoor = f === 0 && i === Math.floor(nW / 2);
    if (isDoor) {
      const dl = M(g, wbox(1.0, 2.1, 0.06, 1), dark, [x, 1.05 + 0.1, 0.04], [0, 0, 0], { cast: true }); dl.material = S('rottenWood', { color: doorC, dark: shade(doorC, 0.3), size: 128 });
      architrave(g, { axis: 'x', c: -0.075, t: 0.15, u0: x - 0.5, u1: x + 0.5, v0: 0.1, v1: 2.2, w: 0.1, dep: 0.1, mat: trimM }); M(g, new THREE.SphereGeometry(0.035, 8, 6), S('brass', { color: 0xaa8a4a, size: 128 }), [x + 0.35, 1.1, 0.1]);
      if (steps) { B(g, [1.7, 0.18, 0.9], [x, 0.28, 0.45], S('concrete', { color: 0x74726a, size: 128 }), { tile: 1.5, cast: true }); B(g, [1.3, 0.18, 0.5], [x, 0.37, 0.7], S('concrete', { color: 0x74726a, size: 128 }), { tile: 1.5, cast: true }); }
      const lampY = 2.35, pl = M(g, new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshStandardMaterial({ color: 0, emissive: porchLight ? 0xffc070 : 0x2a2418, emissiveIntensity: porchLight ? 3 : 0.1, toneMapped: false }), [x + 0.9, lampY, 0.12]);
      if (porchLight) { const h = halo(0xffb860, 1.1, 0.8); h.position.copy(pl.position); h.position.z += 0.1; g.add(h); const lp = lightPool(0xffb060, 1.8, 0.4, 0.58); lp.position.set(x + 0.4, 0.6, 1.0); g.add(lp); upd.push((t) => { h.material.opacity = 0.6 + 0.4 * Math.sin(t * 40 + seed) * Math.sin(t * 7) ; }); }
      continue;
    }
    const wy = f * fh + 1.0, ww = 1.15, wh = 1.45, key = `${f}-${i}`, isLit = lit.includes(key), isTv = tv.includes(key);
    let pane; if (day) { pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshStandardMaterial({ color: 0xa8cff0, emissive: 0x6aa6e0, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.2 })); pane.position.set(x, wy + wh / 2, 0.02); g.add(pane);
      for (const sx of [-1, 1]) B(g, [ww * 0.2, wh * 0.92, 0.03], [x + sx * ww * 0.4, wy + wh / 2, 0.045], new THREE.MeshStandardMaterial({ color: curtainC, roughness: 0.9 }), { tile: 1, cast: false });
      B(g, [0.04, wh, 0.03], [x, wy + wh / 2, 0.05], trimM, { tile: 1, cast: false }); B(g, [ww, 0.04, 0.03], [x, wy + wh * 0.55, 0.05], trimM, { tile: 1, cast: false });
      if (f === 0) { B(g, [ww + 0.2, 0.16, 0.26], [x, wy - 0.1, 0.17], S('wood', { color: 0xa8704a, dark: 0x5a3a20, size: 64 }), { tile: 1, cast: false }); for (let q = 0; q < 6; q++) M(g, new THREE.SphereGeometry(0.075 + r() * 0.03, 8, 6), new THREE.MeshStandardMaterial({ color: [boxC, 0xffd23a, 0xffffff, 0xc070e8, 0xff9a3a, boxC][q], roughness: 0.7 }), [x - ww * 0.42 + q * ww * 0.17, wy + 0.02 + r() * 0.04, 0.2]); } }
    else { pane = windowPane(ww, wh, isLit ? 'lit' : isTv ? 'tv' : 'dark', { seed: seed + i + f * 3, k: isLit ? 1.25 : 1.6 }); pane.position.set(x, wy + wh / 2, 0.02); g.add(pane); }
    if (isTv) upd.push((t) => { pane.userData.mat.emissiveIntensity = 0.7 + 1.2 * Math.abs(Math.sin(t * 3.1 + seed) * Math.sin(t * 1.7 + 1)); });
    if (isLit) upd.push((t) => { pane.userData.mat.emissiveIntensity = 1.25 + 0.06 * Math.sin(t * 13 + i) + (Math.sin(t * 0.3 + seed + i) > 0.97 ? -0.4 : 0); });
    architrave(g, { axis: 'x', c: -0.075, t: 0.15, u0: x - ww / 2, u1: x + ww / 2, v0: wy, v1: wy + wh, w: 0.09, dep: 0.07, mat: trimM, sill: true });
    if (shutters && (kind !== 'brick' || day)) for (const s of [-1, 1]) B(g, [0.5, wh + 0.1, 0.05], [x + s * (ww / 2 + 0.38), wy + wh / 2, 0.05], dark, { tile: 1, cast: false });
  }
  g.userData.update = (t) => upd.forEach((f) => f(t)); g.userData.size = [w, H, d];
  return g;
}

export function fence(len = 8, h = 0.95, { seed = 1, picket = true, broken = 0.12, day = false } = {}) {   // along x, centred; day = clean white picket fence
  if (day) broken = 0;
  const g = new THREE.Group(), r = rng(seed), m = day ? S('plaster', { color: 0xfffaf0, dark: 0xe0d8c8, stain: 0xf0e8d8, size: 64 }) : S('rottenWood', { color: 0x8a8678, dark: 0x2a2822, size: 128 }), n = Math.floor(len / 0.14);
  B(g, [len, 0.07, 0.04], [0, h * 0.28, 0], m, { tile: 1, cast: false }); B(g, [len, 0.07, 0.04], [0, h * 0.78, 0], m, { tile: 1, cast: false });
  for (let i = 0; i < n; i++) { if (r() < broken) continue; const x = -len / 2 + (i + 0.5) * len / n, hh = h * (0.9 + 0.2 * r()), lean = (r() - 0.5) * 0.08; const p = B(g, [0.09, hh, 0.025], [x, hh / 2, 0.035], m, { tile: 1, cast: false }); p.rotation.z = lean; }
  return g;
}
export function bins({ seed = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < 2; i++) { const b = new THREE.Group(); b.position.set(i * 0.7, 0, 0); b.rotation.y = (r() - 0.5) * 0.4; g.add(b); const m = S('rust', { color: [0x38403a, 0x2a3040][i], repeat: [2, 1], size: 128 }); cylM(b, 0.32, 0.27, 0.95, 14, m, [0, 0.475, 0], { cast: true }); cylM(b, 0.34, 0.34, 0.06, 14, m, [0, 0.98, 0], { cast: true }); B(b, [0.18, 0.04, 0.04], [0, 1.03, 0], m, { cast: false }); }
  const bag = sphM(g, 0.28, new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.4, metalness: 0.1 }), [-0.55, 0.22, 0.2], { scale: [1, 0.85, 0.9] });
  return g;
}
export function parkedCar(color = 0x3a4a60, kind = 'sedan', day = false) { const c = sedan({ color, kind }); if (!day) decay(c, { dark: 0.38, desat: 0.5, tint: 0x4a5058, tintK: 0.35, rough: 0.3 }); c.traverse((n) => { if (n.isMesh) n.castShadow = true; }); c.userData.update = null; return c; }

// power poles + sagging wires (static tubes + a gentle group sway). poles: [[x,z]...] along a line; returns group
export function powerLines({ pts, h = 7.6, sag = 0.7, seed = 2, wires = 3, arm = 0.9 } = {}) {
  const g = new THREE.Group(), r = rng(seed), pole = S('wood', { color: 0x4b3d30, dark: 0x1a1410, repeat: [1, 4], size: 128 }), blk = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.6 });
  const tops = [];
  pts.forEach(([x, z], i) => { const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p); cylM(p, 0.11, 0.16, h, 8, pole, [0, h / 2, 0], { cast: true });
    B(p, [0.12, 0.12, arm * 2], [0, h - 0.4, 0], pole, { tile: 1, cast: true }); B(p, [0.1, 0.1, arm * 1.6], [0, h - 1.1, 0], pole, { tile: 1, cast: true });
    for (let k = 0; k < wires; k++) { const zz = (k - (wires - 1) / 2) * (arm * 2 / wires) * 1.1; cylM(p, 0.03, 0.03, 0.14, 6, blk, [0, h - 0.3, zz], { cast: false }); tops.push([x, h - 0.2, z + zz]); } });
  const wm = new THREE.MeshBasicMaterial({ color: 0x0b0d12 }), sw = new THREE.Group(); g.add(sw);
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < wires; k++) { const a = tops[i * wires + k], b = tops[(i + 1) * wires + k], P = []; for (let s = 0; s <= 14; s++) { const u = s / 14; P.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag * (0.9 + 0.2 * r()), a[2] + (b[2] - a[2]) * u)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 28, 0.012, 3, false), wm); tube.userData.k = r(); sw.add(tube); }
  g.userData.update = (t) => { sw.children.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.7 + i) * 0.0008; c.position.y = Math.sin(t * 0.9 + i * 1.7) * 0.015; }); };
  return g;
}
export function hedge(len = 4, h = 1.1, seed = 1, color = 0x1e2e1e) { const g = new THREE.Group(), r = rng(seed), m = new THREE.MeshStandardMaterial({ color, roughness: 1 }); for (let i = 0; i < len * 2.2; i++) { const s = 0.4 + r() * 0.3; sphM(g, s, m, [-len / 2 + i / 2.2, h * 0.5 + (r() - 0.5) * 0.2, (r() - 0.5) * 0.3], { cast: true, w: 8, h: 6, scale: [1, h / 0.8 / 1.4, 0.9] }); } return g; }
export function letterbox() { const g = new THREE.Group(); B(g, [0.06, 1.0, 0.06], [0, 0.5, 0], S('rottenWood', { size: 128 }), { tile: 1 }); B(g, [0.3, 0.2, 0.4], [0, 1.05, 0], S('rust', { color: 0x3a3e44, size: 128 }), { tile: 1 }); return g; }

// ---------------------------------------------------------------- far skyline: instanced dark blocks with a few lit windows; fades into fog. rect [x0,z0,x1,z1], along a line of blocks.
export function skylineBand({ a = [-120, -40], b = [-120, 60], count = 40, hMin = 8, hMax = 34, depth = 2.5, seed = 5, color = 0x0b0f1a, windowsLit = 0.06, gap = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed), m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 }), geo = new THREE.BoxGeometry(1, 1, 1);
  const blocks = [], wp = [];
  for (let i = 0; i < count; i++) { const u = i / (count - 1), x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, w = 5 + r() * 8, h = hMin + (hMax - hMin) * r() * r(), dd = 6 + r() * 6; blocks.push([x + (r() - 0.5) * 6, z + (r() - 0.5) * 3, w, h, dd]);
    const nx = Math.floor(w / 1.8), ny = Math.floor(h / 2.4); for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) if (r() < windowsLit) wp.push([x + (r() - 0.5) * 0, z, ix, iy, w, h, nx, ny, blocks.length - 1]); }
  const im = new THREE.InstancedMesh(geo, m, count), d = new THREE.Object3D(); blocks.forEach(([x, z, w, h, dd], i) => { d.position.set(x, h / 2, z); d.scale.set(dd, h, w); d.rotation.y = 0; d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.frustumCulled = false; g.add(im);
  // lit windows as points on the face toward +x (the viewer side); faces are along z
  const lp = new Float32Array(wp.length * 3); wp.forEach(([, , ix, iy, w, h, nx, ny, bi], i) => { const [bx, bz, bw, bh, bd] = blocks[bi]; lp[i * 3] = bx + (bd / 2 + 0.05) * Math.sign(a[0] > 0 ? -1 : 1); lp[i * 3 + 1] = 1.6 + iy * 2.4 + 0.3; lp[i * 3 + 2] = bz - bw / 2 + (ix + 0.5) * bw / nx; if (lp[i * 3 + 1] > bh - 0.5) lp[i * 3 + 1] = bh - 0.8; });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); const pm = new THREE.PointsMaterial({ color: 0xffb870, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: true }); g.add(new THREE.Points(pg, pm));
  return g;
}
// distant clock tower silhouette with a glowing face (shaft + pyramid roof + lit dial). Faces +z/+x both.
export function distantTower({ h = 36, w = 5, face = 0xffd9a0 } = {}) {
  const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0x0d111b, roughness: 1 });
  B(g, [w, h, w], [0, h / 2, 0], stone, { tile: 4, cast: false }); const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, h * 0.28, 4), stone); roof.rotation.y = Math.PI / 4; roof.position.y = h + h * 0.14; g.add(roof);
  const mf = new THREE.MeshBasicMaterial({ color: new THREE.Color(face).multiplyScalar(1.7), toneMapped: false, fog: false });
  for (const [rx, p] of [[0, [0, h * 0.82, w / 2 + 0.05]], [Math.PI / 2, [w / 2 + 0.05, h * 0.82, 0]]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(w * 0.34, 24), mf); d.position.set(...p); if (rx) d.rotation.y = Math.PI / 2; g.add(d);
    const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.12, w * 0.26), new THREE.MeshBasicMaterial({ color: 0x0d111b, fog: false })); hand.position.set(p[0] + (rx ? 0.02 : 0), p[1] + w * 0.1, p[2] + (rx ? 0 : 0.02)); if (rx) hand.rotation.y = Math.PI / 2; g.add(hand); }
  const hl = halo(0xffc888, w * 3.2, 0.5); hl.position.set(0, h * 0.82, w * 0.6); g.add(hl);
  return g;
}
