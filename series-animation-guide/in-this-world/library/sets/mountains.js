// Mountains for "In This World" (reusable for any genre, day or night): snowy peaks, ridged rock, pine forests, lakes and meadows, a drifting steam/cloud sea,
// and the lush world seen far below. Everything is deterministic (seeded noise) and closed-form in t.
//
//   makeMountainRange(opts) -> { group, mesh, heightAt(x, z) (world y), normalAt(x, z), update(t, cam) }
//     opts: { seed, size (m, default 3600), res (grid, default 300), baseY (group y, default 0),
//             peaks: [{ x, z, R (radius m), H (height m), sharp? }] | 'ring' | 'range' | 'valley',
//             snowLine (local y where snow starts), treeLine (local y), lush (green meadows, rivers, lakes: the world below),
//             pines (count, default scales with size), waterY (local y of lakes, lush only), mood: 'day' | 'night' | 'dusk' | 'horror' (only tints details), detail: 'high' | 'low' }
//   makeSteamSea(opts)   -> Group, .userData.update(t, cam): layered drifting cloud sheets + puffs. opts: { y, radius, seed, color, opacity, layers, puffs, holeR (clear hole radius), lift 0..1 (1 = steam gone) }
//   makeWorldBelow(opts) -> Group: makeMountainRange({ lush }) + water + villages + rainbow + low clouds. opts: { seed, mood, baseY, rainbow, sparkle }
//   makeCreatureSwarm(opts) -> Group: dark many-legged things climbing a cliff (horror): { count, seed, from:[x,y,z], to:[x,y,z], t0 } .userData.update(t)
//   heightfield({ x0, z0, w, d, nx, nz, h(x,z), color(x,y,z,ny, nrm) -> [r,g,b], skip?(x,z) -> true to leave a hole })   generic coloured terrain mesh
//   pineGeo()            merged pine geometry (vertex coloured), 1 unit radius at the base ~ 10 m tall in raw units
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, halo } from '../shaders.js';
import { rng, canvasTex, clamp, lerp, smooth } from '/lib/util.js';
import { puffTex } from '../monsters/b_kit.js';

const TAU = Math.PI * 2;
const sm = (a, b, x) => smooth((x - a) / (b - a));
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hexRGB = (hx) => { const c = new THREE.Color(hx); return [c.r, c.g, c.b]; };         // linear working-space colours (vertex colours are read as linear)
const F = (x, z, s, o = 4) => fbm(x, z, s, o);

// ---------------------------------------------------------------- generic coloured heightfield
export function heightfield({ x0 = 0, z0 = 0, w = 100, d = 100, nx = 100, nz = 100, h, color, uv = 0.05, skip = null }) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 3), uvs = new Float32Array((nx + 1) * (nz + 1) * 2), idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, x = x0 + (i / nx) * w, z = z0 + (j / nz) * d;
    pos[k * 3] = x; pos[k * 3 + 1] = h(x, z); pos[k * 3 + 2] = z; uvs[k * 2] = x * uv; uvs[k * 2 + 1] = z * uv;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (skip && skip(x0 + ((i + 0.5) / nx) * w, z0 + ((j + 0.5) / nz) * d)) continue; const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let k = 0; k < (nx + 1) * (nz + 1); k++) { const c = color(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], n.getY(k), [n.getX(k), n.getY(k), n.getZ(k)]); col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ---------------------------------------------------------------- pines (instanced, vertex coloured)
let _pine = null;
export function pineGeo() {
  if (_pine) return _pine;
  const parts = [], paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const col = f(p.getY(i), n.getY(i)); c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6); trunk.translate(0, 1.1, 0); parts.push(paint(trunk, () => hexRGB(0x3a281c)));
  [[2.2, 4.8, 3.0], [1.8, 4.0, 4.6], [1.35, 3.4, 6.2], [0.9, 2.8, 7.8]].forEach(([r, hh, y0], i) => {
    const c = new THREE.ConeGeometry(r, hh, 9, 2, true); c.translate(0, y0 + hh / 2 - 0.4, 0);
    parts.push(paint(c, (y, ny) => { const snow = clamp((ny - 0.2) * 1.2 + (y - y0) * 0.03 - 0.2, 0, 1); return mix3(hexRGB(i % 2 ? 0x1f4a34 : 0x1a4030), hexRGB(0xf2f7ff), snow * 0.85); }));
  });
  _pine = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g)); _pine.computeVertexNormals();
  return _pine;
}
export function scatterPines(group, h, normalY, { count = 800, seed = 5, region, scale = [0.8, 1.5], accept = () => true, matOpts = {} } = {}) {
  const R = rng(seed), mats = [], geo = pineGeo(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let tries = 0;
  while (mats.length < count && tries++ < count * 30) {
    const x = region[0] + R() * (region[2] - region[0]), z = region[1] + R() * (region[3] - region[1]), y = h(x, z), ny = normalY(x, z);
    if (!accept(x, y, z, ny, R)) continue;
    const k = lerp(scale[0], scale[1], R()); e.set((R() - 0.5) * 0.08, R() * TAU, (R() - 0.5) * 0.08); q.setFromEuler(e); s.set(k * (0.85 + R() * 0.3), k * (0.9 + R() * 0.3), k * (0.85 + R() * 0.3)); p.set(x, y - 0.3, z);
    mats.push(new THREE.Matrix4().compose(p, q, s));
  }
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, ...matOpts }), mats.length);
  mats.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; group.add(im); return im;
}

// ---------------------------------------------------------------- the mountain terrain
const PEAK_SETS = {
  ring: (R) => { const a = []; const r = rng(11); for (let i = 0; i < 11; i++) { const an = i / 11 * TAU + r() * 0.3, d = 700 + r() * 650; a.push({ x: Math.cos(an) * d, z: Math.sin(an) * d, R: 380 + r() * 330, H: 380 + r() * 480 }); } return a; },
  range: () => { const a = []; const r = rng(7); for (let i = 0; i < 9; i++) a.push({ x: -1500 + i * 360 + (r() - 0.5) * 200, z: -900 - r() * 450, R: 420 + r() * 260, H: 560 + r() * 620 }); for (let i = 0; i < 5; i++) a.push({ x: -1000 + i * 520 + (r() - 0.5) * 200, z: -300 - r() * 200, R: 260 + r() * 160, H: 240 + r() * 260 }); return a; },
  valley: () => { const a = []; const r = rng(5); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) a.push({ x: s * (650 + r() * 250), z: 400 - i * 430 + (r() - 0.5) * 120, R: 340 + r() * 220, H: 420 + r() * 520 }); a.push({ x: 0, z: -2300, R: 900, H: 1150 }); return a; },
};

export function makeMountainRange(opts = {}) {
  const o = { seed: 3, size: 3600, res: 300, baseY: 0, peaks: 'ring', snowLine: 380, treeLine: 150, lush: false, waterY: 14, mood: 'day', detail: 'high', ...opts };
  const peaks = typeof o.peaks === 'string' ? PEAK_SETS[o.peaks]() : o.peaks, seed = o.seed, S = o.size, res = o.detail === 'low' ? Math.round(o.res * 0.6) : o.res;
  const group = new THREE.Group(); group.position.y = o.baseY; group.name = 'mountains';
  const lushRiver = (z) => Math.sin(z / 520 + seed) * 330 + Math.sin(z / 170 + 2 * seed) * 60;
  const peakH = (x, z) => {
    let hmax = 0;
    for (const p of peaks) {
      const dx = x - p.x, dz = z - p.z, r = Math.hypot(dx, dz); if (r >= p.R) continue;
      const pr = 1 - r / p.R, a = Math.atan2(dz, dx), s2 = p.R * 0.4;
      const rid = 1 - Math.abs(2 * F(x / s2 + p.x * 0.01, z / s2, seed + 3, 5) - 1);                      // ridged noise: sharp crests
      const ang = 0.5 + 0.5 * Math.sin(a * (4 + (p.x * 7 | 0) % 3) + F(x / (p.R * 0.6), z / (p.R * 0.6), seed + 8, 3) * 7 + p.z);      // buttresses fan out from the summit
      const base = Math.pow(pr, p.sharp ?? 1.55), shape = 0.5 + 0.34 * rid + 0.3 * ang * pr;
      const det = (F(x / (p.R * 0.07), z / (p.R * 0.07), seed + 12, 4) - 0.5) * 0.16 * Math.pow(pr, 0.7);
      const rid2 = 1 - Math.abs(2 * F(x / (p.R * 0.13) + 5, z / (p.R * 0.13), seed + 15, 4) - 1), gul = Math.pow(rid2, 2.2) * 0.09 * Math.pow(Math.max(0, pr), 0.6) * sm(0.05, 0.3, pr);
      hmax = Math.max(hmax, p.H * (base * shape + det * pr + gul * base));
    }
    return hmax;
  };
  const foot = (x, z) => {                                          // the land between the peaks
    const n = F(x / 700, z / 700, seed + 20, 4);
    return o.lush ? 16 + (n - 0.5) * 120 + (F(x / 120, z / 120, seed + 21, 3) - 0.5) * 18 : 4 + (n - 0.5) * 60 + (F(x / 90, z / 90, seed + 22, 3) - 0.5) * 8;
  };
  const h = (x, z) => {
    let y = Math.max(foot(x, z), peakH(x, z) + foot(x, z) * 0.3);
    if (o.lush) { const rv = Math.abs(x - lushRiver(z)); y = lerp(o.waterY - 5, y, S > 8000 ? sm(30, 170, rv) : sm(10, 90, rv)); const lk = Math.hypot(x - 700, z + 400); y = lerp(o.waterY - 6, y, sm(180, 330, lk)); }
    return y;
  };
  const eps = 6, nrm = (x, z) => { const dx = h(x + eps, z) - h(x - eps, z), dz = h(x, z + eps) - h(x, z - eps); const v = new THREE.Vector3(-dx, 2 * eps, -dz).normalize(); return v; };
  const heightAt = (x, z) => o.baseY + h(x, z), normalAt = nrm;
  // palette
  const rockA = hexRGB(0x4a4038), rockB = hexRGB(0x8a7a68), rockC = hexRGB(0x5e5560), snowW = hexRGB(0xf6f9ff), snowS = hexRGB(0xd2e0f2), ice = hexRGB(0x8ec8f0);
  const meadowA = hexRGB(0x62a63e), meadowB = hexRGB(0x86b848), forest = hexRGB(0x23542f), field = hexRGB(0xc9b556), sand = hexRGB(0xd5c691), dirt = hexRGB(0x7a6a4a);
  const color = (x, y, z, ny) => {
    const strata = F(x / 60 + z / 90, y / 14, seed + 31, 4), grain = F(x / 9, z / 9, seed + 33, 3), big = F(x / 400, z / 400, seed + 34, 3);
    let c = mix3(mix3(rockA, rockB, strata), rockC, big * 0.5); c = c.map((v) => v * (0.62 + grain * 0.6));
    const snowLine = o.snowLine + (F(x / 140, z / 140, seed + 35, 4) - 0.5) * 160;
    if (o.lush) {
      const forestZone = F(x / 260, z / 260, seed + 40, 4), fieldZone = F(x / 330 + 7, z / 330, seed + 41, 4);
      let g = mix3(meadowA, meadowB, grain);
      if (fieldZone > 0.58 && ny > 0.9 && y < 90) g = mix3(g, field, sm(0.58, 0.64, fieldZone));
      if (forestZone > 0.52 && y < o.treeLine * 1.4) g = mix3(g, forest, sm(0.52, 0.58, forestZone));
      c = mix3(c, g, sm(0.62, 0.86, ny) * (1 - sm(o.treeLine * 0.8, o.treeLine * 1.7, y + (big - 0.5) * 120)));
      c = mix3(c, sand, 1 - sm(o.waterY + 0.5, o.waterY + 5, y));
    } else {
      const treeZone = F(x / 200, z / 200, seed + 42, 4);
      const pineC = mix3(hexRGB(0x22462f), hexRGB(0x31603a), grain);
      c = mix3(c, pineC, sm(0.7, 0.9, ny) * (1 - sm(o.treeLine * 0.6, o.treeLine, y)) * sm(0.38, 0.5, treeZone));
    }
    const snow = sm(snowLine - 30, snowLine + 60, y) * sm(0.05, 0.42, ny + (grain - 0.5) * 0.35 + (big - 0.5) * 0.2) + (o.lush ? 0 : 0.5 * sm(0.78, 0.97, ny) * (1 - sm(o.treeLine, o.treeLine * 2, y)));
    const sn = mix3(snowW, snowS, (1 - ny) * 1.2 + (grain - 0.5) * 0.4);
    c = mix3(c, sn, clamp(snow, 0, 1));
    return c;
  };
  const geo = heightfield({ x0: -S / 2, z0: -S / 2, w: S, d: S, nx: res, nz: res, h, color });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })); mesh.receiveShadow = true; group.add(mesh);
  // pines
  const nPine = o.pines ?? Math.round(S * 0.35);
  if (nPine > 0) scatterPines(group, h, (x, z) => nrm(x, z).y, { count: nPine, seed: seed + 50, region: o.pineR ? [-o.pineR, -o.pineR, o.pineR, o.pineR] : [-S * 0.45, -S * 0.45, S * 0.45, S * 0.45], scale: o.pineScale ?? [o.lush ? 3 : 2.2, o.lush ? 6 : 4.5],
    accept: (x, y, z, ny, R) => ny > 0.86 && y < o.treeLine * (0.8 + R() * 0.7) && y > (o.lush ? o.waterY + 4 : 0) && F(x / 200, z / 200, seed + 42, 4) > (o.lush ? F(x / 260, z / 260, seed + 40, 4) * 0 + 0.52 : 0.4) });
  // water (lush world: rivers, lakes) and a frozen lake in the cold valleys
  if (o.lush) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ color: 0x2f8fc4, roughness: 0.08, metalness: 0.25, envMapIntensity: 1.6 })); w.rotation.x = -Math.PI / 2; w.position.y = o.waterY; group.add(w);
  }
  return { group, mesh, heightAt, normalAt, localH: h, update: () => {} };
}

// ---------------------------------------------------------------- steam / cloud sea
let _cloud = null;
function cloudTex() {
  if (_cloud) return _cloud;
  const n = 256;
  _cloud = canvasTex(n, n, (g) => {
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const f = fbm(x / 64, y / 64, 21, 6, 4), f2 = fbm(x / 22, y / 22, 25, 4, 12), a = clamp((f * 1.5 + f2 * 0.35 - 0.38) * 2.2, 0, 1), i = (y * n + x) * 4;
      const shade = 0.82 + 0.18 * fbm(x / 40 + 3, y / 40, 29, 4, 6); img.data[i] = img.data[i + 1] = img.data[i + 2] = shade * 255; img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: true });
  _cloud.wrapS = _cloud.wrapT = THREE.RepeatWrapping; return _cloud;
}
// lumpy cloud ball: icosahedron pushed around by noise
const _lumps = {};
function lumpGeo(det = 3) {
  if (_lumps[det]) return _lumps[det];
  let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.5 * fbm(x * 1.7 + 4, y * 1.7 + z * 0.9, 51, 4, 3); p.setXYZ(i, x * k, y * k * 0.82, z * k); }
  g.computeVertexNormals(); _lumps[det] = g; return g;
}
export function makeSteamSea(opts = {}) {
  const o = { y: -30, radius: 2400, seed: 4, color: 0xf3f7ff, opacity: 0.62, layers: 6, puffs: 70, holeR: 0, lift: 0, thick: 14, balls: 2600, wisps: 16, remnants: 0, tint: 1, ...opts };
  const g = new THREE.Group(); g.name = 'steamSea'; g.position.y = o.y;
  const r = rng(o.seed), col = new THREE.Color(o.color);
  // base haze sheets (fill between the lumps)
  const sheets = [];
  for (let i = 0; i < Math.min(o.layers, 3); i++) {
    const t = cloudTex().clone(); t.needsUpdate = true; t.repeat.set(5 + i, 5 + i);
    const m = new THREE.MeshBasicMaterial({ map: t, color: col.clone().multiplyScalar(0.62 + 0.08 * i), transparent: true, opacity: o.opacity, depthWrite: false, fog: true });
    const sh = new THREE.Mesh(new THREE.CircleGeometry(o.radius, 48), m); sh.rotation.x = -Math.PI / 2; sh.position.y = -18 - i * 3; sh.renderOrder = 1 + i; g.add(sh); sheets.push({ sh, m, t, sp: 0.004 + 0.0025 * i, dir: i % 2 ? 1 : -1, ph: r() * 6 });
  }
  // the billowing bank: lumpy balls, lit from above, dark in the hollows
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, emissive: 0x6f7f95, emissiveIntensity: 0.16 });
  const topH = (x, z) => { const d = Math.hypot(x, z); return 4 + (fbm(x / 260, z / 260, o.seed + 3, 4, 4) - 0.5) * 55 + (fbm(x / 70, z / 70, o.seed + 5, 3, 6) - 0.5) * 18 - sm(40, 90, d) * 0 + (d < 200 ? -(1 - d / 200) * 6 : 0); };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
  const build = (n, rmin, rmax, yShift, sizeK, shade, seedOff, det = 3, rise = 0.3) => {
    const im = new THREE.InstancedMesh(lumpGeo(det), mat, n), R = rng(o.seed + seedOff);
    for (let i = 0; i < n; i++) {
      const d = rmin + Math.pow(R(), 0.62) * (rmax - rmin), a = R() * TAU, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const sz = (16 + R() * 34) * (1 + d / 1000) * sizeK * clamp(0.45 + d / 260, 0.45, 1), top = topH(x, z) + yShift + (R() - 0.5) * 8, y = top - sz * (rise + R() * 0.45);
      e.set((R() - 0.5) * 0.4, R() * TAU, (R() - 0.5) * 0.4); q.setFromEuler(e); Sc.set(sz * (1.1 + R() * 0.5), sz * (0.8 + R() * 0.3), sz * (1.1 + R() * 0.5)); P.set(x, y, z); M.compose(P, q, Sc); im.setMatrixAt(i, M);
      const hh = clamp((y + sz * 0.5 - (yShift - 22)) / 50, 0, 1), k = shade * (0.32 + 0.68 * Math.pow(hh, 1.4)) * (0.9 + R() * 0.1);
      C.setRGB(col.r * k * (o.tint === 1 ? 1 : o.tint) * (0.92 + 0.08 * hh), col.g * k * 0.97, col.b * k * (1.0 + 0.16 * (1 - hh))); im.setColorAt(i, C);
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.renderOrder = 4; return im;
  };
  const bank = build(Math.round(o.balls * 1.4), 30, o.radius, 0, 0.7, 1, 7); g.add(bank);
  const froth = build(Math.round(o.balls * 1.3), 30, o.radius * 0.8, 6, 0.38, 1.02, 13, 2, -0.1); g.add(froth);
  const rem = o.remnants ? build(o.remnants, 800, o.radius, -130, 0.55, 0.96, 19) : null; if (rem) g.add(rem);
  // soft sprite puffs on top for the sun-lit billow edges
  const puffs = [], pm = (c) => new THREE.SpriteMaterial({ map: puffTex(), color: c, transparent: true, opacity: 0.5, depthWrite: false, fog: true });
  for (let i = 0; i < o.puffs; i++) {
    const a = r() * TAU, d = 90 + Math.sqrt(r()) * o.radius * 0.4, s = new THREE.Sprite(pm(col.clone().multiplyScalar(0.96))); const sz = 90 + r() * 170;
    s.position.set(Math.cos(a) * d, topH(Math.cos(a) * d, Math.sin(a) * d) + 6 + r() * 14, Math.sin(a) * d); s.scale.set(sz, sz * 0.5, 1); s.renderOrder = 8; g.add(s); puffs.push({ s, x: s.position.x, z: s.position.z, y: s.position.y, ph: r() * 6, d });
  }
  // wisps rising off the cliff foot
  const wisps = [];
  for (let i = 0; i < o.wisps; i++) {
    const a = r() * TAU, d = 62 + r() * 90, s = new THREE.Sprite(pm(0xffffff)); s.renderOrder = 9; g.add(s); wisps.push({ s, x: Math.cos(a) * d, z: Math.sin(a) * d, ph: r(), sp: 0.03 + r() * 0.03, sz: 40 + r() * 40 });
  }
  g.userData.update = (t, cam) => {
    const lift = o.lift;
    for (const q2 of sheets) { q2.t.offset.x = (t * q2.sp * q2.dir) % 1; q2.t.offset.y = (t * q2.sp * 0.6 + q2.ph) % 1; q2.m.opacity = o.opacity * 0.6 * (1 - lift); q2.sh.visible = lift < 0.99; }
    bank.visible = froth.visible = lift < 0.5; if (rem) rem.visible = lift >= 0.5;
    for (const p of puffs) { p.s.position.set(p.x + Math.sin(t * 0.05 + p.ph) * 6, p.y + Math.sin(t * 0.2 + p.ph) * 1.5, p.z); p.s.material.opacity = 0.5 * (1 - lift); p.s.visible = lift < 0.5; }
    for (const w of wisps) { const u = (w.ph + t * w.sp) % 1; w.s.position.set(w.x + Math.sin(u * 5 + w.ph * 6) * 8, -34 + u * 95, w.z); w.s.scale.set(w.sz * (0.6 + u), w.sz * (0.6 + u), 1); w.s.material.opacity = 0.85 * Math.sin(u * Math.PI) * (1 - lift); w.s.visible = lift < 0.5; }
    if (cam && cam.far < 12000) { cam.far = 14000; cam.updateProjectionMatrix(); }
  };
  g.userData.update(0); return g;
}

// ---------------------------------------------------------------- the world below (when the steam lifts)
export function makeWorldBelow(opts = {}) {
  const o = { seed: 6, mood: 'day', baseY: -900, rainbow: true, size: 15000, res: 620, view: [0.38, 0.92], ...opts };
  const g = new THREE.Group(); g.name = 'worldBelow';
  const peaks = []; { const r = rng(o.seed + 31); for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + r() * 0.3, d = 1250 + r() * 750; peaks.push({ x: Math.cos(an) * d, z: Math.sin(an) * d, R: 380 + r() * 200, H: 230 + r() * 300 }); }
    for (let i = 0; i < 26; i++) { const an = i / 26 * TAU + r() * 0.2, d = 2800 + r() * 4200; peaks.push({ x: Math.cos(an) * d, z: Math.sin(an) * d, R: 600 + r() * 600, H: 380 + r() * 520 }); } }
  const wr = makeMountainRange({ seed: o.seed, peaks, size: o.size, res: o.res, lush: true, baseY: o.baseY, snowLine: 520, treeLine: 190, waterY: 14, pines: 5200, pineR: 2400, pineScale: [6, 12], mood: o.mood }); g.add(wr.group);
  // villages and distant towns: red-roofed cottages on the meadows, in the view direction
  const r = rng(o.seed + 9), hs = new THREE.BoxGeometry(5, 3.2, 6), rf = new THREE.ConeGeometry(4.6, 3, 4); rf.rotateY(Math.PI / 4); rf.translate(0, 3.1, 0);
  const sites = [], va = Math.atan2(o.view[0], o.view[1]); for (let k = 0, tries = 0; k < 12 && tries < 400; tries++) { const an = va + (r() - 0.5) * 1.0, d = 500 + r() * 2800, cx = Math.sin(an) * d, cz = Math.cos(an) * d, y = wr.localH(cx, cz); if (y > 17 && y < 34) { sites.push([cx, cz, d]); k++; } }
  const houses = [];
  for (const [cx, cz, d] of sites) { const sc = 1.5 + d / 450, n = 26; for (let i = 0; i < n; i++) { const rr = Math.sqrt(r()) * 12 * sc, a2 = r() * TAU, x = cx + Math.cos(a2) * rr, z = cz + Math.sin(a2) * rr, y = wr.group.position.y + wr.localH(x, z); if (y - o.baseY > 40 || y - o.baseY < 16.5) continue; houses.push([x, y, z, r() * TAU, sc]); } }
  const hm = new THREE.InstancedMesh(hs, new THREE.MeshStandardMaterial({ color: 0xf2e6d0, roughness: 0.9 }), houses.length), rm = new THREE.InstancedMesh(rf, new THREE.MeshStandardMaterial({ color: 0xb8442e, roughness: 0.8 }), houses.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  houses.forEach(([x, y, z, a, sc], i) => { q.setFromEuler(new THREE.Euler(0, a, 0)); M.compose(new THREE.Vector3(x, y + 1.6 * sc, z), q, new THREE.Vector3(sc, sc, sc)); hm.setMatrixAt(i, M); rm.setMatrixAt(i, M); });
  hm.frustumCulled = false; rm.frustumCulled = false; g.add(hm, rm);
  // rainbow: soft additive banded arc standing in the far valley
  if (o.rainbow) {
    const arc = new THREE.Group(), bands = [0xff4a4a, 0xff9a3a, 0xffe14a, 0x5ad45a, 0x4ab0ff, 0x6a5aff, 0xb06aff], Rr = 900;
    bands.forEach((c, i) => { const geo = new THREE.RingGeometry(Rr + i * 9, Rr + i * 9 + 9, 96, 1, 0.05, Math.PI - 0.1); const mm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); arc.add(mm); });
    arc.position.set(o.rainbowAt?.[0] ?? 650, o.baseY + 40, o.rainbowAt?.[1] ?? 2500); arc.rotation.y = -0.25; g.add(arc);
  }
  // low clouds drifting over the world (soft, white)
  const cl = new THREE.Group(), cr = rng(o.seed + 3); for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, fog: true })); const sz = 160 + cr() * 220; s.scale.set(sz, sz * 0.4, 1); s.position.set((cr() - 0.5) * 6400, o.baseY + 330 + cr() * 140, (cr() - 0.5) * 6400); cl.add(s); } g.add(cl);
  return Object.assign(g, { userData: { update: () => {}, heightAt: wr.heightAt, range: wr } });
}

// ---------------------------------------------------------------- horror: things climbing the cliff
export function makeCreatureSwarm(opts = {}) {
  const o = { count: 160, seed: 9, from: [0, -400, -60], to: [0, -4, -60], spread: 140, scale: 1, eye: 0xff3a2a, ...opts };
  const g = new THREE.Group(), r = rng(o.seed), n = o.count;
  const body = new THREE.SphereGeometry(1, 8, 6); body.scale(0.9, 0.7, 1.3);
  const legs = []; for (let i = 0; i < 8; i++) { const l = new THREE.CylinderGeometry(0.06, 0.05, 2.6, 4); l.translate(0, 1.3, 0); const a = (i % 4) / 4 * Math.PI - 1.1, sd = i < 4 ? 1 : -1; l.rotateZ(sd * (1.1 + (i % 2) * 0.3)); l.rotateY(a); legs.push(l); }
  const geo = mergeGeometries([body, ...legs]);
  const bm = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x0a0809, roughness: 0.55, metalness: 0.2 }), n);
  const eye = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.eye).multiplyScalar(3), toneMapped: false }), n * 2);
  const seeds = []; for (let i = 0; i < n; i++) seeds.push({ x: (r() - 0.5) * o.spread, ph: r(), sp: 0.5 + r() * 0.7, s: (1 + r() * 2.4) * o.scale, z: (r() - 0.5) * 30, w: r() * 6 });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), off = new THREE.Vector3();
  g.userData.update = (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i], u = ((s.ph + (t + (o.t0 ?? 0)) * 0.04 * s.sp) % 1);
      p.set(o.from[0] + (o.to[0] - o.from[0]) * u + s.x, o.from[1] + (o.to[1] - o.from[1]) * u + Math.sin(t * 6 * s.sp + s.w) * 0.25 * s.s, o.from[2] + s.z + Math.sin(t * 2 + s.w) * 0.3);
      e.set(-1.2 + Math.sin(t * 5 + s.w) * 0.08, Math.sin(s.w) * 0.4, Math.sin(t * 3 + s.w) * 0.15); q.setFromEuler(e); sc.setScalar(s.s); M.compose(p, q, sc); bm.setMatrixAt(i, M);
      for (const k of [-1, 1]) { off.set(k * 0.38 * s.s, 0.25 * s.s, 1.0 * s.s).applyQuaternion(q).add(p); M.compose(off, q, sc.setScalar(s.s)); eye.setMatrixAt(i * 2 + (k + 1) / 2, M); }
    }
    bm.instanceMatrix.needsUpdate = true; eye.instanceMatrix.needsUpdate = true;
  };
  bm.frustumCulled = false; eye.frustumCulled = false; g.add(bm, eye); g.userData.update(0); return g;
}
