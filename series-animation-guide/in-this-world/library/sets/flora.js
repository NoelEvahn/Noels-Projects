// Night vegetation: gnarled bare trees (bark texture, branch tubes, sway), dark pines (instanced, vertex-shader sway), dead corn, tall grass, bushes, leaf litter.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, M, TAU, rng, shade, fbm } from './kit.js';
import { displace, noise2 } from '../shaders.js';

const SW = { value: 0 };   // shared time uniform for tree sway (set by updateFlora)
export function updateFlora(t) { SW.value = t; }
// vertex-shader sway for trees: bends with height^2, phase by world position
function swayify(m, amp = 0.05, h = 8) {
  m.onBeforeCompile = (sh) => { sh.uniforms.uSwT = SW; sh.uniforms.uSwA = { value: amp }; sh.uniforms.uSwH = { value: h };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwT, uSwA, uSwH;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float isc = length(instanceMatrix[1].xyz);
      #else
        vec3 wo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float isc = 1.0;
      #endif
      float hh = clamp(position.y / uSwH, 0.0, 1.5); float ph = wo.x * 0.21 + wo.z * 0.17;
      float gust = 0.55 + 0.45 * sin(uSwT * 0.31 + wo.x * 0.04);
      transformed.x += (sin(uSwT * 1.25 + ph) * 0.6 + sin(uSwT * 2.3 + ph * 2.1) * 0.25) * uSwA * hh * hh * uSwH * gust;
      transformed.z += (cos(uSwT * 1.05 + ph * 1.3) * 0.5 + sin(uSwT * 2.9 + ph) * 0.2) * uSwA * hh * hh * uSwH * gust * 0.7;`); };
  m.customProgramCacheKey = () => 'sway' + amp + h; return m;
}
const _bm = new Map();
function barkMat(o = {}) { const k = JSON.stringify(o); if (!_bm.has(k)) { const m = S('bark', { color: o.color ?? 0x4a3d34, dark: o.dark ?? 0x120e0c, repeat: [1, 2], size: 256 }).clone(); m.userData.shared = true; _bm.set(k, swayify(m, o.amp ?? 0.018, o.h ?? 8)); } return _bm.get(k); }

// gnarled bare tree: recursive tapered branches. Returns Mesh (trunk+branches merged). h metres, spread 0..1 (how wide the crown opens)
export function bareTree({ h = 7, seed = 1, spread = 0.6, thick = 1, bark = {}, twigs = 1, lean = 0.1 } = {}) {
  const r = rng(seed), parts = [], up = new THREE.Vector3(0, 1, 0);
  const seg = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, r0 > 0.05 ? 8 : 4, 1, true); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L * 0.6 + a.y * 0.1);
    const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()); const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); parts.push(g); };
  const grow = (p, dir, len, rad, depth) => {
    const n = Math.max(2, Math.round(len / 0.9)); let pos = p.clone(), dd = dir.clone();
    for (let i = 0; i < n; i++) { dd.x += (r() - 0.5) * 0.35; dd.z += (r() - 0.5) * 0.35; dd.y += (r() - 0.5) * 0.12; dd.normalize(); const nxt = pos.clone().addScaledVector(dd, len / n), t0 = rad * (1 - i / n * 0.35), t1 = rad * (1 - (i + 1) / n * 0.35); seg(pos, nxt, t0, t1);
      if (depth < 4 && i > 0 && r() < 0.62 * (twigs)) { const ang = (0.5 + r() * 0.8) * spread * 1.6 + 0.35, az = r() * TAU, nd = new THREE.Vector3(Math.cos(az) * Math.sin(ang), Math.cos(ang) * 0.9 + 0.25, Math.sin(az) * Math.sin(ang)).add(dd.clone().multiplyScalar(0.5)).normalize(); grow(nxt, nd, len * (0.55 + r() * 0.25), rad * 0.55, depth + 1); }
      pos = nxt; }
    if (depth < 5) for (let k = 0; k < 2; k++) { const nd = dd.clone().add(new THREE.Vector3((r() - 0.5) * 1.2, 0.3 + r() * 0.4, (r() - 0.5) * 1.2)).normalize(); if (depth < 3 || r() < 0.5) grow(pos, nd, len * 0.45, rad * 0.45, depth + 1); }
  };
  const trunkTop = new THREE.Vector3((r() - 0.5) * lean * h, h * 0.35, (r() - 0.5) * lean * h);
  seg(new THREE.Vector3(0, -0.2, 0), trunkTop, 0.23 * thick * h / 7, 0.15 * thick * h / 7);
  // root flare
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); seg(new THREE.Vector3(Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5), new THREE.Vector3(Math.cos(a) * 0.12, 0.5, Math.sin(a) * 0.12), 0.06 * thick, 0.1 * thick); }
  const nm = 3 + Math.floor(r() * 2);
  for (let i = 0; i < nm; i++) { const a = i / nm * TAU + r(), s = 0.25 + spread * 0.5; grow(trunkTop, new THREE.Vector3(Math.cos(a) * s, 1, Math.sin(a) * s).normalize(), h * (0.5 + r() * 0.25), 0.15 * thick * h / 7, 1); }
  const geo = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g), false); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, barkMat({ ...bark, h: h * 0.8 })); m.castShadow = true; m.receiveShadow = true; return m;
}

// conifer: trunk (bark) + whorls of drooping needle fronds (alpha-cut needle sprig texture, so branches have real silhouettes, not flat facets).
// One material, one atlas: left half bark, right half needle sprig. palette 'night' (dark, moonlit) | 'day' (fresh green). detail 'high' | 'low'.
let _pineAtlas = null;
function pineAtlas() {
  if (_pineAtlas) return _pineAtlas;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), r = rng(91);
  // bark (left half): vertical plates and furrows
  g.fillStyle = '#4a3a30'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 520; i++) { const x = r() * 128, y = r() * 256, w = 1 + r() * 4, h = 8 + r() * 40, k = 0.5 + r() * 0.9; g.fillStyle = `rgba(${Math.floor(60 * k)},${Math.floor(44 * k)},${Math.floor(34 * k)},${0.35 + r() * 0.4})`; g.fillRect(x, y, w, h); }
  for (let i = 0; i < 70; i++) { const x = r() * 128; g.fillStyle = 'rgba(14,10,8,0.6)'; g.fillRect(x, 0, 1 + r() * 2, 256); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${150 + r() * 40},${120 + r() * 30},${96},0.14)`; g.fillRect(r() * 128, r() * 256, 2 + r() * 3, 3 + r() * 10); }
  // needle sprig (right half, transparent background): a stem with paired needle rows, tapering to the tip
  g.save(); g.beginPath(); g.rect(128, 0, 128, 256); g.clip();
  g.lineCap = 'round'; const cx = 192;
  g.strokeStyle = '#5a4a34'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, 256); g.lineTo(cx, 6); g.stroke();
  for (let y = 250; y > 8; y -= 2.1) { const u = 1 - y / 256, L = (52 - u * 30) * (0.8 + r() * 0.4), tone = 0.55 + r() * 0.45;
    for (const s of [-1, 1]) { const a = s * (1.0 - u * 0.25 + (r() - 0.5) * 0.35), ex = cx + Math.sin(a) * L, ey = y - Math.cos(a) * L * 0.55 - 6; g.strokeStyle = `rgb(${Math.floor(120 * tone)},${Math.floor(165 * tone)},${Math.floor(120 * tone)})`; g.lineWidth = 1.5 + r() * 0.8; g.beginPath(); g.moveTo(cx, y); g.lineTo(ex, ey); g.stroke(); } }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; _pineAtlas = t; return t;
}
let _pine = {};
function pineGeo(detail = 'high', seed = 1, palette = 'night') {
  const key = detail + seed + palette; if (_pine[key]) return _pine[key];
  const r = rng(seed * 7 + 3), hi = detail === 'high', H = 11, tiers = hi ? 15 : 8, parts = [], day = palette === 'day';
  const col = (g, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const c = f(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), g.attributes.uv.getY(i)); a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  // trunk: bark half of the atlas, v repeats with height
  const trunk = new THREE.CylinderGeometry(0.14, 0.34, H * 0.95, hi ? 10 : 6, hi ? 6 : 1, true); trunk.translate(0, H * 0.475, 0);
  { const uv = trunk.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02 + uv.getX(i) * 0.46, uv.getY(i) * 4); }
  parts.push(col(trunk, () => (day ? [0.55, 0.45, 0.4] : [0.55, 0.5, 0.46])));
  const lo = day ? [0.3, 0.52, 0.26] : [0.1, 0.16, 0.12], hiC = day ? [0.55, 0.8, 0.38] : [0.3, 0.42, 0.34];
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1), L = 2.9 * (1 - k * 0.86) + 0.35, y = 1.3 + k * (H - 2.4), nb = Math.max(5, Math.round((hi ? 10 : 7) * (1 - k * 0.45))), off = r() * 6.28, layers = hi ? 2 : 1;
    for (let q = 0; q < layers; q++) for (let b = 0; b < nb; b++) {
      const a = off + (b + q * 0.5 + (r() - 0.5) * 0.3) / nb * 6.2832, len = L * (0.82 + r() * 0.3), wd = Math.max(0.28, L * 0.34) * (0.9 + r() * 0.3), yy = y + q * 0.28 + (r() - 0.5) * 0.25, droop = 0.55 + 0.3 * (1 - k), segs = hi ? 4 : 2, tone = 0.8 + r() * 0.4;
      const ca = Math.cos(a), sa = Math.sin(a), pos = [], uv = [], clr = [], idx = [];
      for (let sgi = 0; sgi <= segs; sgi++) {
        const u = sgi / segs, px = ca * len * u, pz = sa * len * u, py = yy + len * (0.14 * u - droop * u * u * 0.55), w = wd * (0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82))) * (1 - u * 0.25);
        for (const s of [-1, 1]) { pos.push(px - sa * s * w, py - w * 0.28, pz + ca * s * w); uv.push(0.5 + 0.02 + (s < 0 ? 0 : 0.46), u); const m = 0.55 + 0.6 * u; clr.push(...[0, 1, 2].map((c) => (lo[c] + (hiC[c] - lo[c]) * m) * tone)); }
        if (sgi) { const bI = (sgi - 1) * 2; idx.push(bI, bI + 1, bI + 2, bI + 1, bI + 3, bI + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3)); g.setIndex(idx); parts.push(g);
    }
  }
  // leader tip: two crossed upright cards
  for (let q = 0; q < 2; q++) { const g = new THREE.PlaneGeometry(0.7, 1.7); g.translate(0, 0.85 + H - 1.4, 0); g.rotateY(q * Math.PI / 2); col(g, (x, yv, z, v) => hiC.map((c, i) => c * 0.9)); parts.push(g); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + 0.02 + uv.getX(i) * 0.46, uv.getY(i)); }
  const g = mergeGeometries(parts.map((q) => { const n = q.index ? q.toNonIndexed() : q; if (n.attributes.normal) n.deleteAttribute('normal'); return n; }), false); g.computeVertexNormals();
  _pine[key] = g; return g;
}
let _pineMat = {};
// instanced pine stand: positions [[x,z,scale]...] (or `area` + count); y via heightFn. Returns InstancedMesh (+ userData.update).
export function pines({ pts = null, area = null, count = 60, scale = [0.8, 1.5], seed = 3, heightFn = null, detail = 'high', avoid = null, tint = 1, palette = 'night' } = {}) {
  const r = rng(seed), list = [];
  if (pts) pts.forEach(([x, z, s]) => list.push([x, z, s ?? scale[0] + (scale[1] - scale[0]) * r()]));
  else { const [x0, z0, x1, z1] = area; let tries = 0; while (list.length < count && tries++ < count * 20) { const x = x0 + (x1 - x0) * r(), z = z0 + (z1 - z0) * r(); if (avoid && avoid(x, z)) continue; list.push([x, z, scale[0] + (scale[1] - scale[0]) * r()]); } }
  const mk = palette + detail; if (!_pineMat[mk]) _pineMat[mk] = swayify(new THREE.MeshStandardMaterial({ vertexColors: true, map: pineAtlas(), alphaTest: 0.42, roughness: 0.92, side: THREE.DoubleSide }), 0.02, 11);
  const im = new THREE.InstancedMesh(pineGeo(detail, 1 + (seed % 3), palette), _pineMat[mk], list.length), d = new THREE.Object3D(), c = new THREE.Color();
  list.forEach(([x, z, s], i) => { d.position.set(x, heightFn ? heightFn(x, z) - 0.1 : -0.1, z); d.rotation.set((r() - 0.5) * 0.06, r() * TAU, (r() - 0.5) * 0.06); d.scale.set(s * (0.85 + r() * 0.3), s * (0.9 + r() * 0.3), s * (0.85 + r() * 0.3)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); const v = (0.7 + r() * 0.6) * tint; im.setColorAt(i, c.setRGB(v, v, v)); });
  im.castShadow = detail === 'high'; im.receiveShadow = true; im.frustumCulled = false; im.userData.update = updateFlora; return im;
}

// corn: instanced stalks (stem + drooping blade leaves + tassel + cob). area, count; dead-brown / pale. Sways in waves (vertex shader, closed form).
let _corn = null;
function cornGeo() {
  if (_corn) return _corn; const r = rng(77), parts = [], H = 2.3; const colr = (g, rgb) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rgb[0]; a[i * 3 + 1] = rgb[1]; a[i * 3 + 2] = rgb[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const stem = new THREE.CylinderGeometry(0.012, 0.022, H, 5, 3); stem.translate(0, H / 2, 0); parts.push(colr(stem, [0.3, 0.3, 0.12]));
  for (let i = 0; i < 8; i++) { const y = 0.35 + i * 0.22, a = i * 2.4 + r() * 0.4, L = 0.75 - Math.abs(i - 4) * 0.05 + r() * 0.15, pos = [], idx = [], col = []; const sg = 5;
    for (let s = 0; s <= sg; s++) { const u = s / sg, w = 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.1)) * (1 - u * 0.4), px = u * L, py = Math.sin(u * 1.3) * L * 0.3 - u * u * L * 0.55; pos.push(px, py, -w, px, py, w); const k = 0.7 + 0.3 * (1 - u); col.push(0.12 * k, 0.17 * k, 0.07 * k, 0.12 * k, 0.17 * k, 0.07 * k); if (s) { const b = (s - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.rotateY(a); g.translate(0, y, 0); parts.push(g); }
  const cob = new THREE.CapsuleGeometry(0.04, 0.2, 3, 6); cob.rotateZ(0.3); cob.translate(0.07, 1.35, 0); parts.push(colr(cob, [0.28, 0.2, 0.08]));
  const tas = new THREE.ConeGeometry(0.05, 0.45, 5, 1); tas.translate(0, H + 0.1, 0); parts.push(colr(tas, [0.25, 0.2, 0.1]));
  _corn = mergeGeometries(parts.map((q) => { const n = q.index ? q.toNonIndexed() : q; if (n.attributes.uv) n.deleteAttribute('uv'); return n; }), false); return _corn;
}
export function cornField({ area = [-10, -10, 10, 10], count = 2500, seed = 4, avoid = null, row = 0.75, hScale = [0.9, 1.25], dead = 0.4, jitter = 0.18 } = {}) {
  const r = rng(seed), [x0, z0, x1, z1] = area, pts = [];
  for (let z = z0; z < z1; z += row) for (let x = x0; x < x1; x += 0.28) { if (pts.length >= count) break; const px = x + (r() - 0.5) * jitter * 2, pz = z + (r() - 0.5) * jitter; if (avoid && avoid(px, pz)) continue; pts.push([px, pz]); }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }); const U = { value: 0 };
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = U; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 wo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float hh = position.y / 2.3; float wave = sin(uT * 1.1 + wo.x * 0.25 + wo.z * 0.18) + 0.5 * sin(uT * 2.3 + wo.x * 0.6 + wo.z * 0.4);
    transformed.x += wave * 0.07 * hh * hh; transformed.z += cos(uT * 1.4 + wo.z * 0.3 + wo.x * 0.1) * 0.05 * hh * hh;
    if (position.y > 0.3) { transformed.x += sin(uT * 4.0 + wo.x * 3.0 + position.y * 5.0) * 0.012 * (length(position.xz) > 0.04 ? 1.0 : 0.0); }`); };
  const im = new THREE.InstancedMesh(cornGeo(), m, pts.length), d = new THREE.Object3D(), c = new THREE.Color();
  pts.forEach(([x, z], i) => { d.position.set(x, 0, z); d.rotation.set((r() - 0.5) * 0.12, r() * TAU, (r() - 0.5) * 0.12); const s = hScale[0] + (hScale[1] - hScale[0]) * r(); d.scale.set(s, s, s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); const deadK = r() < dead ? 1 : 0; im.setColorAt(i, deadK ? c.setRGB(1.2, 1.0, 0.6) : c.setRGB(1.0 + r() * 0.3, 1 + r() * 0.3, 1)); });
  im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.userData.update = (t) => { U.value = t; }; im.userData.count = pts.length; return im;
}
// boulders / bushes: displaced rocks with a surface; returns Mesh
export function rock(r = 0.5, seed = 1, kind = 'mossStone') { const g = displace(new THREE.IcosahedronGeometry(r, 3), r * 0.35, 1.8 / r, seed); const m = new THREE.Mesh(g, S(kind, { size: 128, repeat: [2, 2] })); m.scale.set(1, 0.7, 1); m.castShadow = true; m.receiveShadow = true; return m; }
export function bush(r = 0.7, seed = 1, color = 0x16241a) {
  const g = new THREE.Group(), rr = rng(seed), mat = new THREE.MeshStandardMaterial({ color, roughness: 1 }); swayify(mat, 0.02, 1.2);
  for (let i = 0; i < 6; i++) { const s = r * (0.5 + rr() * 0.5); const m = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(s, 2), s * 0.35, 3, seed + i), mat); m.position.set((rr() - 0.5) * r, s * 0.7 + rr() * r * 0.3, (rr() - 0.5) * r); m.castShadow = true; g.add(m); } return g; }

// ================================================================== DAY vegetation (normal mood)
// leaf cards: alpha-cut leaf-cluster sprite (vertex colours give the green / blossom tint)
let _leafTex = null;
function leafAtlas() {
  if (_leafTex) return _leafTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = rng(31);
  for (let i = 0; i < 46; i++) { const x = 14 + r() * 100, y = 14 + r() * 100, a = r() * 6.28, L = 9 + r() * 8, k = 150 + r() * 105; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${k},${k},${k})`; g.beginPath(); g.ellipse(0, 0, L, L * 0.5, 0, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _leafTex = t; return t;
}
const LEAF = { green: { lo: [0.05, 0.19, 0.04], hi: [0.30, 0.62, 0.12] }, fresh: { lo: [0.08, 0.26, 0.05], hi: [0.45, 0.78, 0.16] }, blossom: { lo: [0.62, 0.28, 0.38], hi: [1.0, 0.74, 0.82] }, autumn: { lo: [0.4, 0.12, 0.03], hi: [1.0, 0.55, 0.08] }, olive: { lo: [0.1, 0.16, 0.05], hi: [0.4, 0.5, 0.15] } };
let _leafMat = null;
// round-crowned leafy tree: bark trunk + forked limbs + lobes of leaf cards. kind: green | fresh | blossom | autumn | olive. h = total height (m)
export function leafyTree({ h = 7, seed = 1, kind = 'green', crown = 1, lean = 0.06 } = {}) {
  const r = rng(seed), g = new THREE.Group(), P = LEAF[kind] ?? LEAF.green, up = new THREE.Vector3(0, 1, 0), parts = [];
  const seg = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(), cg = new THREE.CylinderGeometry(r1, r0, L, 7, 1, true), uv = cg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L * 0.5);
    cg.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1))); parts.push(cg); };
  const th = h * 0.42, top = new THREE.Vector3((r() - 0.5) * lean * h, th, (r() - 0.5) * lean * h);
  seg(new THREE.Vector3(0, -0.1, 0), top, 0.2 * h / 7, 0.13 * h / 7);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); seg(new THREE.Vector3(Math.cos(a) * 0.35, 0.02, Math.sin(a) * 0.35), new THREE.Vector3(Math.cos(a) * 0.1, 0.45, Math.sin(a) * 0.1), 0.05 * h / 7, 0.09 * h / 7); }
  const lobes = [], nl = 4 + Math.floor(r() * 2);
  for (let i = 0; i < nl; i++) { const a = i / nl * TAU + r() * 0.6, rad = (0.22 + r() * 0.2) * h * crown, e = new THREE.Vector3(top.x + Math.cos(a) * rad, th + h * (0.2 + r() * 0.22), top.z + Math.sin(a) * rad); seg(top, e, 0.09 * h / 7, 0.045 * h / 7); lobes.push([e, h * (0.2 + r() * 0.07) * crown]); }
  lobes.push([new THREE.Vector3(top.x, th + h * 0.42, top.z), h * 0.27 * crown]);
  const trunkGeo = mergeGeometries(parts.map((q) => { const n = q.index ? q.toNonIndexed() : q; return n; }), false); trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, S('bark', { color: 0x6a5240, dark: 0x2a1e16, repeat: [1, 2], size: 128 })); trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);
  const pos = [], uv = [], col = [], idx = []; let n = 0; const per = 34;
  for (const [c, R] of lobes) for (let i = 0; i < per; i++) {
    const v = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.8, r() - 0.5).normalize().multiplyScalar(R * (0.35 + 0.65 * Math.cbrt(r()))), p = c.clone().add(v), s = R * (0.62 + r() * 0.45), a = r() * TAU, tl = (r() - 0.5) * 1.2;
    const k = Math.min(1, Math.max(0, (v.y / R + 1) * 0.5 * 0.6 + v.length() / R * 0.5 + (r() - 0.5) * 0.2)), tone = 0.8 + r() * 0.4, ca = Math.cos(a), sa = Math.sin(a);
    for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = ux * s * 0.5, ly = uy * s * 0.5; pos.push(p.x + ca * lx - sa * ly * Math.sin(tl) * 0.0 + sa * 0 + (ca * lx), p.y + ly * Math.cos(tl), p.z + sa * lx + 0); uv.push(ux > 0 ? 1 : 0, uy > 0 ? 1 : 0); col.push(...[0, 1, 2].map((q) => (P.lo[q] + (P.hi[q] - P.lo[q]) * k) * tone)); }
    // fix: build the card from two axes (horizontal dir and a tilted second axis) for proper orientation
    const b = n * 4, ax = new THREE.Vector3(ca, 0, sa), ay = new THREE.Vector3(-sa * Math.sin(tl), Math.cos(tl), ca * Math.sin(tl)); let q = 0;
    for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = p.clone().addScaledVector(ax, ux * s * 0.5).addScaledVector(ay, uy * s * 0.5); pos[(b + q) * 3] = w.x; pos[(b + q) * 3 + 1] = w.y; pos[(b + q) * 3 + 2] = w.z; q++; }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3); n++;
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); cg.setIndex(idx); cg.computeVertexNormals();
  const nrm = cg.attributes.normal; { const pp = cg.attributes.position; for (let i = 0; i < nrm.count; i++) { const v = new THREE.Vector3(pp.getX(i) - top.x, pp.getY(i) - (th + h * 0.3), pp.getZ(i) - top.z).normalize(); nrm.setXYZ(i, v.x, v.y, v.z); } }   // crown-shaped normals: soft ball shading, not card shading
  if (!_leafMat) _leafMat = swayify(new THREE.MeshStandardMaterial({ vertexColors: true, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }), 0.012, 8);
  const crownM = new THREE.Mesh(cg, _leafMat); crownM.castShadow = true; crownM.receiveShadow = true; g.add(crownM);
  g.userData.heightM = h; return g;
}
// flower patch: instanced stems + petal cups + centres (sway in the wind). area [x0,z0,x1,z1] at ground y; colors: hex list. base = y of the ground (for window boxes)
export function flowers({ area = [-1, -1, 1, 1], count = 200, colors = [0xff5a6a, 0xffd23a, 0xffffff, 0xc070e8, 0xff9a3a], seed = 3, h = 0.32, y = 0, avoid = null, heightFn = null, spread = 1 } = {}) {
  const r = rng(seed), [x0, z0, x1, z1] = area, pts = [];
  for (let i = 0, t = 0; i < count && t < count * 8; t++) { const x = x0 + (x1 - x0) * r(), z = z0 + (z1 - z0) * r(); if (avoid && avoid(x, z)) continue; pts.push([x, z, h * (0.65 + r() * 0.7), r() * TAU, r()]); i++; }
  const U = { value: 0 }, grp = new THREE.Group();
  const sway = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uT = U; sh.uniforms.uB = { value: y };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uB;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wq = instanceMatrix * vec4(position, 1.0); float hh = max(0.0, wq.y - uB) * 3.0; vec4 wo = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float ph = wo.x * 0.9 + wo.z * 0.7;
      transformed.x += (sin(uT * 1.9 + ph) * 0.5 + sin(uT * 0.8 + ph * 0.5) * 0.5) * 0.035 * hh * hh * 0.5; transformed.z += cos(uT * 1.5 + ph * 1.2) * 0.02 * hh * hh * 0.5;`); m.customProgramCacheKey = () => 'flsw'; return m; };
  const stemG = new THREE.CylinderGeometry(0.004, 0.008, 1, 4, 3); stemG.translate(0, 0.5, 0);
  const leafG = new THREE.PlaneGeometry(0.1, 0.05); leafG.rotateX(-0.5); leafG.translate(0.05, 0.25, 0);
  const sm = new THREE.InstancedMesh(mergeGeometries([stemG, leafG].map((q) => { const t = q.index ? q.toNonIndexed() : q; if (t.attributes.uv) t.deleteAttribute('uv'); if (t.attributes.normal) t.deleteAttribute('normal'); return t; }), false), sway(new THREE.MeshStandardMaterial({ color: 0x3f8a2a, roughness: 0.8, side: THREE.DoubleSide })), pts.length);
  const cupG = new THREE.ConeGeometry(0.055, 0.05, 8, 1, true); cupG.rotateX(Math.PI); const hm = new THREE.InstancedMesh(cupG, sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide })), pts.length);
  const cm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 6, 4), sway(new THREE.MeshStandardMaterial({ color: 0xf2c020, roughness: 0.6 })), pts.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  pts.forEach(([x, z, hh, a, q], i) => { const gy = (heightFn ? heightFn(x, z) : 0) + y; d.position.set(x, gy, z); d.rotation.set(0, a, 0); d.scale.set(1, hh, 1); d.updateMatrix(); sm.setMatrixAt(i, d.matrix);
    d.position.set(x, gy + hh, z); d.rotation.set((r() - 0.5) * 0.4, a, (r() - 0.5) * 0.4); const sc = 0.8 + r() * 0.7; d.scale.set(sc, sc, sc); d.updateMatrix(); hm.setMatrixAt(i, d.matrix); hm.setColorAt(i, c.set(colors[Math.floor(q * colors.length) % colors.length]));
    d.position.set(x, gy + hh + 0.012 * sc, z); d.updateMatrix(); cm.setMatrixAt(i, d.matrix); });
  for (const m of [sm, hm, cm]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; grp.add(m); }
  grp.userData.update = (t) => { U.value = t; }; return grp;
}
// round flowering / clipped garden bush
export function dayBush(rad = 0.7, seed = 1, kind = 'fresh', flowerColor = null) {
  const g = new THREE.Group(), rr = rng(seed), P = LEAF[kind] ?? LEAF.fresh, mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  const pos = [], uv = [], col = [], idx = []; let n = 0;
  for (let i = 0; i < 70; i++) { const v = new THREE.Vector3(rr() - 0.5, Math.abs(rr() - 0.15) * 0.8, rr() - 0.5).normalize().multiplyScalar(rad * (0.4 + 0.6 * rr())), s = rad * (0.55 + rr() * 0.4), a = rr() * TAU, tl = (rr() - 0.5) * 1.2, p = new THREE.Vector3(v.x, v.y * 0.9 + rad * 0.45, v.z);
    const ax = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), ay = new THREE.Vector3(-Math.sin(a) * Math.sin(tl), Math.cos(tl), Math.cos(a) * Math.sin(tl)), k = Math.min(1, p.y / (rad * 1.1)), tone = 0.8 + rr() * 0.4;
    for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = p.clone().addScaledVector(ax, ux * s * 0.5).addScaledVector(ay, uy * s * 0.5); pos.push(w.x, w.y, w.z); uv.push(ux > 0 ? 1 : 0, uy > 0 ? 1 : 0); col.push(...[0, 1, 2].map((q) => (P.lo[q] + (P.hi[q] - P.lo[q]) * k) * tone)); }
    const b = n * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); n++; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const nr = geo.attributes.normal, pp = geo.attributes.position; for (let i = 0; i < nr.count; i++) { const v = new THREE.Vector3(pp.getX(i), pp.getY(i) - rad * 0.4, pp.getZ(i)).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
  const m = new THREE.Mesh(geo, swayify(mat, 0.02, 1.2)); m.castShadow = true; m.receiveShadow = true; g.add(m);
  if (flowerColor !== null) { const fm = new THREE.MeshStandardMaterial({ color: flowerColor, roughness: 0.6 }); for (let i = 0; i < 26; i++) { const v = new THREE.Vector3(rr() - 0.5, Math.abs(rr() - 0.2) * 0.9, rr() - 0.5).normalize().multiplyScalar(rad * 0.95); const f = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.07, 6, 5), fm); f.position.set(v.x, v.y * 0.9 + rad * 0.45, v.z); g.add(f); } }
  return g;
}
// soft rolling hills for the far distance (smooth displaced domes, vertex-tinted green -> blue-grey haze). returns Group
export function hills({ ring = 140, count = 14, seed = 5, color = 0x5f9a4a, far = 0x8aa8c0, hMin = 14, hMax = 34, arc = [0, Math.PI * 2], z0 = null } = {}) {
  const r = rng(seed), g = new THREE.Group();
  for (let i = 0; i < count; i++) { const a = arc[0] + (arc[1] - arc[0]) * (i + r() * 0.6) / count, d = ring * (0.85 + r() * 0.35), hh = hMin + (hMax - hMin) * r(), w = 55 + r() * 45;
    const geo = new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI / 2); displace(geo, 0.05, 2.2, seed + i);
    const f = Math.min(1, Math.max(0, (d - 90) / 120)), c = new THREE.Color(color).lerp(new THREE.Color(far), f * 0.7), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); m.scale.set(w, hh, w * 0.8); m.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); m.rotation.y = r() * 3; g.add(m); }
  return g;
}
