// THE MOTH SAINT: ~4.2 m. A pale, fur-robed figure that hovers a hand above the ground, long dead feet dangling under the hem. Moth wings with
// staring eye spots stand open behind it, a ring of baby teeth turns slowly behind its head like a halo, and a pair of feathered antennae
// twitch above a calm, closed-eyed face that smiles with a mouthful of tiny milk teeth. When it blesses you, a coiled proboscis unrolls from the mouth.
//
//   const m = makeMothSaint({ seed, detail: 'high'|'low', swarm: true });  m.root, m.parts, m.pose(p), m.update(t), m.heightM (~4.2)
//   parts: root, hover, torso, neck, head, jaw, armL, armR, foreL, foreR, handL, handR, legL, legR, shinL, shinR, wingL, wingR (forewings), hindL, hindR,
//          antL, antR, halo, halo2, eyes[] (lid, ball), proboscis, swarm
//   pose keys (radians): bob lean twist roll | hx hy hz | jaw | eo (eyes open 0..1) | pro (proboscis unrolled 0..1) | aLf aLs aLe aLr (shoulder fwd, out, elbow, roll), aR* | cL cR (finger curl 0..1)
//     | lLf lLk lRf lRk (dangling legs) | wo (wings open 0 = folded behind .. 1 = spread facing us) wa (flap amplitude) wf (flap Hz) | hr (extra halo turn)
//   Faces +Z. The toes hover ~0.3 m above y = 0 (that is the monster: it does not stand). 1 unit = 1 m.
//   update(t) = halo teeth turn, antennae twitch, fur wind, wing flutter, moth swarm (closed form, no state).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, furCards, furShells, eyeMat, halo, fbm } from '../shaders.js';
import { rng, mat, clamp, smooth } from '/lib/util.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const ss = (a, b, x) => smooth((x - a) / (b - a));
const HOVER = 0.3, L_UP = 1.15, L_FORE = 1.2, TORSO_H = 1.75, HIP_Y = 1.15;     // hover clearance, arm bones, neck base above the hips, hip height (world, hover 0)

// ---------------------------------------------------------------- wing textures (canvas, drawn per pixel: scaled dust, bands, veins, eye spots, frayed margin)
const _wing = new Map();
function wingTex(kind, seed) {
  const key = kind + seed; if (_wing.has(key)) return _wing.get(key);
  const S = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  // silhouette in uv (root at u=0). the root sits at v = vr
  const OUT = kind === 'fore'
    ? [[0.0, 0.42], [0.1, 0.58], [0.4, 0.8], [0.72, 0.93], [0.93, 0.99], [1.0, 0.9], [0.99, 0.62], [0.93, 0.34], [0.8, 0.13], [0.58, 0.07], [0.3, 0.14], [0.1, 0.27]]
    : [[0.0, 0.62], [0.12, 0.86], [0.42, 0.98], [0.78, 0.94], [0.97, 0.76], [1.0, 0.5], [0.95, 0.3], [0.88, 0.12], [0.8, 0.0], [0.72, 0.14], [0.5, 0.2], [0.22, 0.3], [0.04, 0.46]];
  const mask = mk(), mg = mask.getContext('2d');
  // closed Catmull-Rom through OUT
  const P = OUT.map(([u, v]) => [u * S, (1 - v) * S]), poly = [];
  for (let i = 0; i < P.length; i++) { const p0 = P[(i + P.length - 1) % P.length], p1 = P[i], p2 = P[(i + 1) % P.length], p3 = P[(i + 2) % P.length];
    for (let k = 0; k < 8; k++) { const t = k / 8, t2 = t * t, t3 = t2 * t; poly.push([0, 1].map((a) => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } }
  mg.fillStyle = '#000'; mg.fillRect(0, 0, S, S); mg.fillStyle = '#fff'; mg.beginPath(); poly.forEach(([x, y], i) => (i ? mg.lineTo(x, y) : mg.moveTo(x, y))); mg.closePath(); mg.fill();
  const M = mg.getImageData(0, 0, S, S).data, inside = (x, y) => x >= 0 && y >= 0 && x < S && y < S && M[(y * S + x) * 4] > 128;
  // eye spots (u, v, radius in v units, aspect)
  const EYES = kind === 'fore' ? [[0.66, 0.6, 0.17, 1.0], [0.4, 0.4, 0.06, 1.0]] : [[0.56, 0.6, 0.27, 1.0], [0.82, 0.3, 0.07, 1.0], [0.32, 0.3, 0.06, 1.0]];
  const col = mk(), emi = mk(), cg = col.getContext('2d'), eg = emi.getContext('2d'), ic = cg.createImageData(S, S), ie = eg.createImageData(S, S);
  const hash = (a, b, s) => { const x = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const CR = [212, 202, 180], AS = [150, 138, 118], DK = [64, 54, 44], BN = [40, 30, 24], GOLD = [238, 214, 130], VEIN = [112, 100, 84];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, u = x / S, v = 1 - y / S;
    if (!inside(x, y)) { ic.data[i + 3] = 0; continue; }
    // depth from the edge: share of neighbours inside at two radii
    let cnt = 0; for (let k = 0; k < 8; k++) { const a = k * PI / 4; cnt += inside(Math.round(x + cos(a) * 9), Math.round(y + sin(a) * 9)) ? 1 : 0; cnt += inside(Math.round(x + cos(a) * 20), Math.round(y + sin(a) * 20)) ? 1 : 0; }
    const depth = cnt / 16, n = fbm(u * 6 + seed, v * 6, seed, 5), fine = hash(x >> 1, y >> 1, seed);
    // frayed, torn margin
    if (depth < 0.95 && fbm(u * 24, v * 24, seed + 3, 4) > 0.42 + depth * 0.5) { ic.data[i + 3] = 0; continue; }
    // base ash/cream, darker toward the margin and the root fuzz
    let c = mix(AS, CR, clamp(n * 1.3 + (kind === 'fore' ? 0.1 : 0.2), 0, 1));
    c = mix(c, DK, (1 - clamp(depth * 1.5 - 0.2, 0, 1)) * 0.75);                                  // dark outer margin
    c = mix(c, [96, 84, 66], clamp(1 - u * 5, 0, 1) * 0.8);                                      // hairy root
    const band = sin(u * 26 + sin(v * 7 + seed) * 2.2) , band2 = sin(u * 14 - v * 5 + 2) ;
    if (band > 0.9) c = mix(c, BN, 0.28); if (band2 > 0.94) c = mix(c, DK, 0.25);                // wavy cross-bands like a real moth
    const ang = Math.atan2(v - (kind === 'fore' ? 0.42 : 0.62), u + 0.0001); if (Math.abs(sin(ang * 19)) > 0.965 && u > 0.12) c = mix(c, VEIN, 0.3);   // radiating veins
    c = c.map((q) => q * (0.9 + 0.2 * fine));                                                     // powdery scales
    // eye spots
    let em = c.map((q) => q * 0.1);
    for (const [eu, ev, er, asp] of EYES) {
      const dx = (u - eu) / (er * 0.82 * asp), dy = (v - ev) / er, d = Math.hypot(dx, dy);
      if (d < 1) { // rings: black rim, pale gold ring, umber, black pupil with a catchlight
        if (d > 0.86) c = BN; else if (d > 0.6) { c = GOLD; em = [96, 74, 30]; } else if (d > 0.4) c = [96, 54, 28]; else c = [8, 6, 8];
        const hx = dx + 0.18, hy = dy - 0.2; if (Math.hypot(hx, hy) < 0.14 && d <= 0.4) { c = [250, 244, 230]; em = [210, 205, 190]; }
      } else if (d < 1.12) c = mix(c, BN, 0.5);
    }
    ic.data[i] = c[0]; ic.data[i + 1] = c[1]; ic.data[i + 2] = c[2]; ic.data[i + 3] = 255; ie.data[i] = em[0]; ie.data[i + 1] = em[1]; ie.data[i + 2] = em[2]; ie.data[i + 3] = 255;
  }
  cg.putImageData(ic, 0, 0); eg.putImageData(ie, 0, 0);
  const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({ map: tx(col, true), emissiveMap: tx(emi, true), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5 }); m.emissiveIntensity = 0.9;
  _wing.set(key, m); return m;
}
// a wing: plane in XY with the root at the origin (x grows outward), cupped backwards and rippled a little
function wingGeo(W, H, vr, seed) {
  const g = new THREE.PlaneGeometry(W, H, 24, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / W + 0.5, v = p.getY(i) / H + 0.5; p.setX(i, u * W); p.setY(i, (v - vr) * H);
    p.setZ(i, -0.26 * u * u * W * 0.5 + 0.05 * Math.sin(u * 9 + v * 4 + seed) * u + 0.06 * (v - 0.5) * (v - 0.5) * W * 0.3 * u); }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- a feathered (pectinate) antenna: a curved stem with two rows of fine barbs
function antennaGeo(s, L = 1.0) {
  const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.1 * L, 0.4 * L, 0.05 * L), new THREE.Vector3(s * 0.34 * L, 0.7 * L, 0.02 * L), new THREE.Vector3(s * 0.62 * L, 0.84 * L, -0.12 * L), new THREE.Vector3(s * 0.84 * L, 0.78 * L, -0.3 * L)]);
  const parts = [new THREE.TubeGeometry(cv, 28, 0.014, 6)];
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  for (let i = 1; i < 44; i++) { const t = 0.06 + i / 44 * 0.92, pt = cv.getPoint(t), tg = cv.getTangent(t), side = new THREE.Vector3().crossVectors(tg, new THREE.Vector3(0, 0, 1)).normalize(), len = (0.3 * Math.pow(1 - t, 0.85) + 0.05) * L;
    for (const sg of [-1, 1]) { const dir = side.clone().multiplyScalar(sg).addScaledVector(tg, 0.55).addScaledVector(new THREE.Vector3(0, 0, 1), -0.1).normalize();
      const b = new THREE.ConeGeometry(0.0085, len, 4, 1); b.translate(0, len / 2, 0); q.setFromUnitVectors(up, dir); M.compose(pt, q, new THREE.Vector3(1, 1, 1)); b.applyMatrix4(M); parts.push(b); } }
  return mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g));
}

// ---------------------------------------------------------------- hanging ribbons of tattered fur-cloth (robe tiers, sleeves, hair): pinned at the top, a ragged point at the bottom
function ribbon(w, L, seed, taper = 0.7) {
  const r = rng(seed), sh = new THREE.Shape(), n = 6, left = [], right = [];
  for (let i = 0; i <= n; i++) { const t = i / n, ww = w / 2 * (1 - t * taper) * (0.85 + r() * 0.3), yy = -L * t * (i === n ? 1 : 0.94 + 0.06 * r()); left.push([-ww + (r() - 0.5) * w * 0.12, yy]); right.push([ww + (r() - 0.5) * w * 0.12, yy - (i === n ? 0 : r() * L * 0.06)]); }
  sh.moveTo(left[0][0], 0); for (const [x, y] of right) sh.lineTo(x, y); sh.lineTo(0, -L * 1.04); for (let i = n; i >= 0; i--) sh.lineTo(left[i][0], left[i][1]); sh.closePath();
  const g = new THREE.ShapeGeometry(sh), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 2.2, p.getY(i) * 2.2); return g;
}

// ---------------------------------------------------------------- the Moth Saint
export function makeMothSaint(opts = {}) {
  const o = { seed: 31, detail: 'high', swarm: true, ...opts }, low = o.detail === 'low', r = rng(o.seed);
  const root = new THREE.Group(); root.name = 'moth_saint';
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const put = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(rx, ry, rz); mm.castShadow = mm.receiveShadow = true; parent.add(mm); return mm; };
  const skin = surface('skinPale', { size: 256, repeat: [2, 2], color: 0xe4dccf, dark: 0xb4aca0, vein: 0x7a8498 });
  const wax = surface('wax', { size: 256, repeat: [1, 1], color: 0xefe6d6, dark: 0xd0c4aa });
  const furBase = surface('fur', { size: 256, repeat: [3, 4], color: 0xb4ab98, dark: 0x4a4438, normal: 0.8 });
  const cloth = surface('fur', { size: 256, repeat: [1, 1], color: 0xe2dac8, dark: 0x8a8272, normal: 0.7, side: THREE.DoubleSide }), clothPale = surface('fur', { size: 128, repeat: [2, 2], color: 0xf0e8d8, dark: 0x9a9282, normal: 0.5, seed: 9, side: THREE.DoubleSide });
  const hang = [];   // ribbons that always hang straight down in world space, whatever the body does
  const ribbons = (parent, items, m) => { for (const [x, y, z, w, L, yaw, seed] of items) { const mm = new THREE.Mesh(ribbon(w, L, seed), m); mm.position.set(x, y, z); mm.castShadow = false; parent.add(mm); hang.push({ m: mm, par: parent, yaw, ph: r() * 6, a: 0.04 + 0.05 * r() }); } };
  const black = mat(0x020203, { rough: 0.5 }), cavity = mat(0x070405, { rough: 1, side: THREE.BackSide });
  const FUR = { color: 0x544c40, tip: 0xf0e8d6 };
  const winds = [];
  const fur = (mesh, count, length, extra = {}) => { const s = furCards(mesh, { count: low ? Math.ceil(count / 3) : count, length, width: 0.045, ...FUR, gravity: 0.9, jitter: 0.22, droop: 0.3, rough: 0.85, seed: Math.floor(r() * 999), wind: 0.035, ...extra }); mesh.add(s); winds.push(s); return s; };

  const hover = grp(root, 0, HOVER, 0);

  // ---------------- dangling legs: long, thin, dead; toes pointed down just above the ground
  const legs = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const leg = grp(hover, s * 0.16, HIP_Y, 0), shin = grp(leg, 0, -0.62, 0);
    put(leg, new THREE.CylinderGeometry(0.075, 0.06, 0.62, 10), skin, 0, -0.31, 0);
    put(shin, new THREE.SphereGeometry(0.062, 10, 8), skin, 0, 0, 0);
    put(shin, new THREE.CylinderGeometry(0.06, 0.04, 0.5, 10), skin, 0, -0.25, 0);
    const foot = put(shin, new THREE.ConeGeometry(0.052, 0.34, 10), skin, 0, -0.67, 0.02); foot.scale.set(1, 1, 0.7);          // foot pointed like a dancer's, ballet-dead
    legs[k] = { leg, shin, s };
  }

  // ---------------- torso: a bell of pale fur from the neck to a ragged hem
  const torso = grp(hover, 0, HIP_Y, 0);
  const PROF = [[-0.45, 0.68], [-0.3, 0.55], [0.2, 0.37], [0.8, 0.29], [1.25, 0.31], [1.52, 0.35], [1.68, 0.3], [1.78, 0.17]];
  const prof = new THREE.SplineCurve(PROF.map(([y, rr]) => new THREE.Vector2(rr, y))).getPoints(34);
  const robeG = new THREE.LatheGeometry(prof, low ? 28 : 56); { const p = robeG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + (1 - smooth(clamp((y + 0.45) / 0.8, 0, 1))) * 0.16 * sin(a * 7 + 1) + (fbm(x * 2 + y, z * 2, 5, 3) - 0.5) * 0.08; p.setXYZ(i, x * k, y, z * k); } robeG.computeVertexNormals(); }
  const robe = put(torso, robeG, furBase); robe.scale.set(1, 1, 0.85);
  put(torso, robeG, mat(0x14110e, { rough: 1, side: THREE.BackSide })).scale.set(0.97, 0.99, 0.82);
  { const sh = furShells(robe, { layers: low ? 5 : 10, length: 0.1, color: 0x6c6456, tip: 0xece4d2, density: 90, wind: 0.02 }); torso.add(sh); winds.push(sh); }
  const hem = put(torso, new THREE.TorusGeometry(0.62, 0.08, 8, 40), furBase, 0, -0.38, 0, PI / 2); hem.scale.set(1, 0.9, 1.3); { const sh2 = furShells(hem, { layers: low ? 4 : 8, length: 0.12, color: 0x6c6456, tip: 0xece4d2, density: 70, wind: 0.02 }); torso.add(sh2); winds.push(sh2); }
  { const items = [], rr = (y) => { for (let i = 1; i < PROF.length; i++) if (y <= PROF[i][0]) { const a = PROF[i - 1], b = PROF[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); } return PROF[PROF.length - 1][1]; };
    [[1.45, 1.5, 22, 0.3], [0.95, 1.5, 22, 0.32], [0.4, 1.3, 20, 0.36], [-0.1, 1.0, 20, 0.4]].forEach(([y, L, n, w], ti) => { for (let i = 0; i < n; i++) { const a = (i + (ti % 2) * 0.5 + (r() - 0.5) * 0.3) / n * PI * 2, q = rr(y) * 1.02; items.push([sin(a) * q, y, cos(a) * q * 0.85, w * (0.8 + r() * 0.5), L * (0.75 + r() * 0.5), a, 200 + ti * 50 + i]); } });
    ribbons(torso, items, cloth); }
  // shoulder mantle + ruff round the neck (the fuzzy moth thorax)
  const mantle = put(torso, new THREE.TorusGeometry(0.34, 0.14, 8, 28), furBase, 0, 1.62, 0, PI / 2); mantle.scale.set(1.4, 1.1, 0.95); { const sh3 = furShells(mantle, { layers: low ? 5 : 10, length: 0.13, color: 0x70685a, tip: 0xf2eadb, density: 60, wind: 0.02 }); torso.add(sh3); winds.push(sh3); }
  const ruff = put(torso, new THREE.TorusGeometry(0.19, 0.09, 8, 20), furBase, 0, 1.78, 0.02, PI / 2); { const sh4 = furShells(ruff, { layers: low ? 5 : 10, length: 0.12, color: 0x70685a, tip: 0xf2eadb, density: 70, wind: 0.02 }); torso.add(sh4); winds.push(sh4); }

  // ---------------- neck + head
  const neck = grp(torso, 0, TORSO_H, 0);
  put(neck, new THREE.CylinderGeometry(0.075, 0.1, 0.7, 12), skin, 0, 0.26, 0);
  const head = grp(neck, 0, 0.78, 0);
  const HC = [0, 0.0, 0], HS = [0.27, 0.47, 0.3], TS = 0.62 * PI, hingeY = -0.1, hingeZ = -0.08;
  const fp = (nx, ny, dz = 0) => { const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return [HS[0] * nx, HS[1] * ny, HS[2] * nz + dz]; };   // a point on the face, nx/ny in -1..1
  const crG = new THREE.SphereGeometry(1, low ? 28 : 48, low ? 18 : 32, 0, PI * 2, 0, TS), jawG = new THREE.SphereGeometry(1, low ? 28 : 48, low ? 14 : 20, 0, PI * 2, TS, PI - TS);
  for (const g of [crG, jawG]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nrm = 1 + (fbm(x * 3 + 1, y * 3 + z, 8, 3) - 0.5) * 0.04; p.setXYZ(i, x * nrm, y * (y < 0 ? 1.12 : 1), z * nrm); } g.computeVertexNormals(); }   // long chin
  const cran = put(head, crG, wax, 0, 0, 0); cran.scale.set(...HS);
  put(head, crG, cavity, 0, 0, 0).scale.set(HS[0] * 0.97, HS[1] * 0.97, HS[2] * 0.97);
  const jaw = grp(head, 0, hingeY, hingeZ);
  const jawM = put(jaw, jawG, wax, 0, -hingeY, -hingeZ); jawM.scale.set(...HS);
  put(jaw, jawG, cavity, 0, -hingeY, -hingeZ).scale.set(HS[0] * 0.97, HS[1] * 0.97, HS[2] * 0.97);
  put(jaw, new THREE.SphereGeometry(1, 14, 10), mat(0x2a0c0c, { rough: 0.5 }), 0, -0.08 - hingeY, 0.08 - hingeZ).scale.set(0.15, 0.04, 0.16);                        // the tongue-pad
  // baby teeth along both rims (instanced)
  const rimPt = (phi, kS = 1) => [HS[0] * sin(TS) * sin(phi) * kS, HS[1] * cos(TS) * (cos(TS) < 0 ? 1.12 : 1), HS[2] * sin(TS) * cos(phi) * kS];
  const toothG = new RoundedBoxGeometry(0.026, 0.04, 0.024, 2, 0.008), toothM = new THREE.MeshPhysicalMaterial({ color: 0xe8dcc0, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.3, sheen: 0.3 });
  const teethU = new THREE.InstancedMesh(toothG, toothM, 25), teethL = new THREE.InstancedMesh(toothG, toothM, 23), M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler();
  for (let i = 0; i < 25; i++) { const phi = -1.2 + 2.4 * i / 24, [x, y, z] = rimPt(phi, 0.985), sc = 0.8 + r() * 0.5; QQ.setFromEuler(EE.set(0, phi, (r() - 0.5) * 0.12)); M4.compose(new THREE.Vector3(x, y - 0.02 * sc, z), QQ, new THREE.Vector3(1, sc, 1)); teethU.setMatrixAt(i, M4); }
  for (let i = 0; i < 23; i++) { const phi = -1.1 + 2.2 * i / 22, [x, y, z] = rimPt(phi, 0.985), sc = 0.8 + r() * 0.45; QQ.setFromEuler(EE.set(0, phi, (r() - 0.5) * 0.15)); M4.compose(new THREE.Vector3(x, y - hingeY + 0.02 * sc, z - hingeZ), QQ, new THREE.Vector3(1, sc, 1)); teethL.setMatrixAt(i, M4); }
  head.add(teethU); jaw.add(teethL);
  // lips: two thin tubes on the rim
  const lip = (arc, rad, parent, y) => { const g = new THREE.TorusGeometry(1, 0.045, 6, 28, arc); g.rotateX(PI / 2); g.rotateY(-(PI / 2 - arc / 2)); const m = put(parent, g, mat(0xb89a94, { rough: 0.5 }), 0, y, 0); m.scale.set(HS[0] * sin(TS) * 1.0, 0.42, HS[2] * sin(TS) * 1.0); return m; };
  lip(2.5, 1, head, HS[1] * cos(TS) * 1.12 + 0.005); lip(2.3, 1, jaw, HS[1] * cos(TS) * 1.12 - hingeY - 0.005);
  // the proboscis: 30 overlapping beads, coiled in the mouth, unrolls forward on `pro`
  const PN = low ? 18 : 30, probG = grp(head, 0, -0.175, 0.14), probMat = mat(0xd8bdb0, { rough: 0.35 }), probBeads = [];
  for (let i = 0; i < PN; i++) { const s = i / (PN - 1), b = put(probG, new THREE.SphereGeometry(0.024 * (1 - s * 0.68) + 0.006, 8, 6), probMat); b.castShadow = false; probBeads.push(b); }
  const setProbo = (u) => { for (let i = 0; i < PN; i++) { const s = i / (PN - 1), k = clamp(u * 1.7 - (1 - s) * 0.7, 0, 1), a = s * 15, rr = 0.075 * (1 - s * 0.78);
    const cx = rr * cos(a) * 1.0, cy = rr * sin(a) * 0.55, cz = 0.0 + 0.004 * i, sx = 0.012 * sin(s * 9) * k, sy = -0.55 * s * s * k - 0.16 * s * (1 - k), sz = 1.05 * s;
    probBeads[i].position.set(cx * (1 - k) + sx * k, cy * (1 - k) + sy * k + 0.03 * (1 - k), cz * (1 - k) + sz * k); probBeads[i].visible = u > 0.002 || s < 0.6; } };
  setProbo(0);
  // eyes: black wet orbs with a gold iris ring, hidden under closed lids (which carry the lashes)
  const eyes = [];
  for (const s of [-1, 1]) {
    const [ex, ey, ez] = fp(s * 0.36, 0.2, -0.065), e = grp(head, ex, ey, ez); e.rotation.y = s * 0.4;
    put(e, new THREE.SphereGeometry(1, 16, 10), mat(0x8a7672, { rough: 0.7 }), 0, -0.01, 0.045).scale.set(0.115, 0.095, 0.045);                  // sunken, bruised sockets
    const ball = put(e, new THREE.SphereGeometry(0.068, 16, 12), mat(0x030304, { rough: 0.08, metal: 0.2 }));
    const ring = put(e, new THREE.TorusGeometry(0.036, 0.0055, 6, 20), eyeMat(0xf2d68a, 2.2), 0, 0, 0.067);
    const catchl = put(e, new THREE.SphereGeometry(0.008, 6, 6), eyeMat(0xffffff, 3), -0.014, 0.016, 0.071);
    const lidP = grp(e, 0, 0, 0), lidG = new THREE.SphereGeometry(0.0745, 20, 14, 0, PI * 2, 0, 0.64 * PI); lidG.rotateX(PI / 2);
    put(lidP, lidG, wax); const seam = put(lidP, new THREE.TorusGeometry(0.052, 0.0032, 4, 16, PI), mat(0x1a1214, { rough: 0.8 }), 0, 0.012, 0.062); seam.rotation.z = PI;
    for (let i = 0; i < 9; i++) { const a = PI + 0.25 + (PI - 0.5) * i / 8, lash = put(lidP, new THREE.ConeGeometry(0.0026, 0.07, 4), mat(0x14100e, { rough: 0.8 }), cos(a) * 0.054, 0.012 + sin(a) * 0.054 - 0.01, 0.06, 0.35, 0, a + PI / 2 + PI); lash.castShadow = false; }
    e.userData = { lidP, ball, ring, catchl }; eyes.push(e);
  }
  // nose: two small slits and a ridge
  { const [nx0, ny0, nz0] = fp(0, -0.12, -0.01); put(head, new THREE.SphereGeometry(1, 10, 8), wax, nx0, ny0, nz0).scale.set(0.022, 0.085, 0.02); const [, ny1, nz1] = fp(0, -0.25, 0.012); for (const s of [-1, 1]) put(head, new THREE.SphereGeometry(1, 6, 6), black, s * 0.02, ny1, nz1).scale.set(0.008, 0.013, 0.007); }
  // hair: long pale fur falling from a skullcap on both sides of the face, to the waist
  { const capG = new THREE.SphereGeometry(1, 28, 16, PI / 2 + 1.0, PI * 2 - 2.0, 0, 0.62 * PI), cap = put(head, capG, clothPale, 0, 0.0, -0.02); cap.scale.set(HS[0] * 1.07, HS[1] * 1.04, HS[2] * 1.08); const items = []; for (let i = 0; i < (low ? 24 : 54); i++) { const a = PI / 2 + 1.15 + (PI * 2 - 2.3) * (i + r() * 0.6) / (low ? 24 : 54), th = 0.3 + r() * 0.8; items.push([-Math.cos(a) * HS[0] * 1.05 * sin(th), HS[1] * 1.0 * cos(th) - 0.02, sin(a) * HS[2] * 1.07 * sin(th) - 0.1, 0.07 + r() * 0.06, 1.1 + r() * 1.1, a - PI / 2, 700 + i]); }
    ribbons(head, items, clothPale);
    // parted at the front: nothing on the face (the front cap is carved by the hairline y)
  }
  // ---------------- antennae
  const ants = [];
  for (const s of [-1, 1]) { const a = grp(head, s * 0.085, 0.36, 0.1); a.rotation.set(-0.18, 0, -s * 0.1); put(a, antennaGeo(s, 1.0), mat(0xb8ae98, { rough: 0.8 })); ants.push(a); }

  // ---------------- the halo: a ring of baby teeth, strung on a thread, turning behind the head; a smaller ring turns the other way
  const haloG = grp(head, 0, 0.16, -0.38), halo2 = grp(head, 0, 0.16, -0.34);
  const tG = (() => { const a = new RoundedBoxGeometry(0.075, 0.07, 0.06, 3, 0.026); a.translate(0, 0.04, 0); const rt = [-0.02, 0.02].map((x) => { const c = new THREE.ConeGeometry(0.014, 0.06, 6); c.translate(x, -0.02, 0); return c; }); return mergeGeometries([a, ...rt].map((q) => q.index ? q.toNonIndexed() : q)); })(), nT = low ? 28 : 52, nT2 = low ? 14 : 26;
  const tI = new THREE.InstancedMesh(tG, toothM, nT), tI2 = new THREE.InstancedMesh(tG, toothM, nT2), cc = new THREE.Color();
  const ringTeeth = (im, n, R, sMin, sMax) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + (r() - 0.5) * 0.05, sc = sMin + r() * (sMax - sMin); QQ.setFromEuler(EE.set((r() - 0.5) * 0.3, (r() - 0.5) * 0.3, a - PI / 2 + (r() - 0.5) * 0.18));
    M4.compose(new THREE.Vector3(cos(a) * R, sin(a) * R, (r() - 0.5) * 0.04), QQ, new THREE.Vector3(sc, sc * (0.9 + r() * 0.3), sc)); im.setMatrixAt(i, M4); cc.setHSL(0.12 + r() * 0.03, 0.2 + r() * 0.35, 0.74 + r() * 0.18); im.setColorAt(i, cc); } im.castShadow = true; };
  ringTeeth(tI, nT, 0.8, 0.9, 1.5); ringTeeth(tI2, nT2, 0.52, 0.55, 0.9); haloG.add(tI); halo2.add(tI2);
  for (const [g, R] of [[haloG, 0.8], [halo2, 0.52]]) put(g, new THREE.TorusGeometry(R, 0.007, 5, 56), mat(0x5a4a30, { rough: 0.6, metal: 0.5 }));
  const hg = halo(0xffe6b0, 3.0, 0.55); hg.position.set(0, 0, -0.18); haloG.add(hg);
  const haloLight = new THREE.PointLight(0xffe6c0, 1.5, 7, 2); haloLight.position.set(0.0, 0.5, 1.1); head.add(haloLight);     // the halo lights its own serene face

  // ---------------- arms: wide fur sleeves, then bare pale forearms with far too long fingers
  const A = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const arm = grp(torso, s * 0.5, 1.6, 0), fore = grp(arm, 0, -L_UP, 0), hand = grp(fore, 0, -L_FORE, 0);
    const sl = put(arm, new THREE.CylinderGeometry(0.17, 0.3, L_UP * 0.94, 16, 4, true), furBase, 0, -L_UP * 0.47, 0); sl.material = furBase.clone(); sl.material.side = THREE.DoubleSide; { const shs = furShells(sl, { layers: low ? 4 : 8, length: 0.08, color: 0x6c6456, tip: 0xece4d2, density: 80, wind: 0.02 }); arm.add(shs); winds.push(shs); }
    { const items = []; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; items.push([sin(a) * 0.3, -L_UP * 0.92, cos(a) * 0.3, 0.17 + r() * 0.1, 0.6 + r() * 0.9, a, 900 + i + (s > 0 ? 0 : 40)]); } ribbons(arm, items, cloth); }
    put(arm, new THREE.CylinderGeometry(0.06, 0.055, L_UP, 8), skin, 0, -L_UP / 2, 0);
    put(fore, new THREE.SphereGeometry(0.06, 10, 8), skin);
    put(fore, new THREE.CylinderGeometry(0.056, 0.04, L_FORE, 10), skin, 0, -L_FORE / 2, 0);
    const cuff = put(fore, new THREE.TorusGeometry(0.1, 0.05, 6, 14), furBase, 0, -L_FORE * 0.9, 0, PI / 2); { const shc = furShells(cuff, { layers: 5, length: 0.05, color: 0x6c6456, tip: 0xece4d2, density: 90 }); fore.add(shc); winds.push(shc); }
    put(hand, new RoundedBoxGeometry(0.13, 0.19, 0.045, 2, 0.015), skin, 0, -0.08, 0);
    const fing = [];
    [[-0.05, 0.4, -0.12], [-0.017, 0.54, -0.04], [0.017, 0.58, 0.03], [0.05, 0.5, 0.1]].forEach(([x, L, sp], i) => {
      const p1 = grp(hand, s * x, -0.17, 0), p2 = grp(p1, 0, -L * 0.52, 0); p1.rotation.z = sp * s;
      put(p1, new THREE.CylinderGeometry(0.014, 0.011, L * 0.52, 6), skin, 0, -L * 0.26, 0); put(p2, new THREE.SphereGeometry(0.011, 6, 6)); put(p2, new THREE.CylinderGeometry(0.011, 0.006, L * 0.48, 6), skin, 0, -L * 0.24, 0); fing.push([p1, p2, i]); });
    { const p1 = grp(hand, -s * 0.075, -0.06, 0.01), p2 = grp(p1, 0, -0.2, 0); p1.rotation.z = s * 0.8; put(p1, new THREE.CylinderGeometry(0.014, 0.011, 0.2, 6), skin, 0, -0.1, 0); put(p2, new THREE.CylinderGeometry(0.011, 0.006, 0.2, 6), skin, 0, -0.1, 0); fing.push([p1, p2, 4]); }
    A[k] = { arm, fore, hand, fing, s };
  }

  // ---------------- wings: forewing + hindwing each side, hinged behind the shoulders
  const WF = { W: 3.5, H: 2.5, vr: 0.42 }, WH = { W: 2.7, H: 2.4, vr: 0.62 };
  const wingFore = wingTex('fore', 3), wingHind = wingTex('hind', 7), gF = wingGeo(WF.W, WF.H, WF.vr, 1), gH = wingGeo(WH.W, WH.H, WH.vr, 4);
  const wings = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const fw = grp(torso, s * 0.2, 1.55, -0.24), hw = grp(torso, s * 0.2, 1.38, -0.3);
    const fm = put(fw, gF, wingFore); fm.scale.x = s; fm.castShadow = false; fm.receiveShadow = false;
    const hm = put(hw, gH, wingHind); hm.scale.x = s; hm.castShadow = false; hm.receiveShadow = false;
    wings[k] = { fw, hw, s };
  }

  // ---------------- moths that come with it
  const nS = o.swarm ? (low ? 30 : 60) : 0, swarmG = grp(root, 0, 0, 0);
  const mothG = (() => { const v = []; for (const sx of [-1, 1]) v.push(0, 0, 0.05, sx * 0.14, 0.07, 0.07, sx * 0.1, 0.05, -0.07, 0, 0, 0.05, sx * 0.1, 0.05, -0.07, 0, 0, -0.06); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
  const swarm = new THREE.InstancedMesh(mothG, new THREE.MeshBasicMaterial({ color: 0x4a463c, side: THREE.DoubleSide, fog: true }), Math.max(1, nS)); swarm.frustumCulled = false; swarm.count = nS; swarmG.add(swarm);
  const sw = []; for (let i = 0; i < nS; i++) sw.push({ a: r() * 6.28, rad: 0.9 + r() * 2.8, y: 0.4 + r() * 4.4, sp: (0.25 + r() * 0.6) * (r() < 0.5 ? -1 : 1), ph: r() * 6.28, f: 14 + r() * 8, bob: 0.2 + r() * 0.5 });

  // ---------------- API
  const P = { root, hover, torso, neck, head, jaw, armL: A.L.arm, armR: A.R.arm, foreL: A.L.fore, foreR: A.R.fore, handL: A.L.hand, handR: A.R.hand, legL: legs.L.leg, legR: legs.R.leg, shinL: legs.L.shin, shinR: legs.R.shin,
    wingL: wings.L.fw, wingR: wings.R.fw, hindL: wings.L.hw, hindR: wings.R.hw, antL: ants[1], antR: ants[0], halo: haloG, halo2, eyes, proboscis: probG, swarm };
  const state = { p: {} }, V3 = new THREE.Vector3(), QP = new THREE.Quaternion(), QW = new THREE.Quaternion();
  function pose(p = {}) {
    state.p = p; const g = (k) => p[k] ?? 0;
    hover.position.y = HOVER + g('bob'); torso.rotation.set(g('lean'), g('twist'), g('roll')); neck.rotation.set(g('hx'), g('hy'), g('hz')); jaw.rotation.x = g('jaw');
    setProbo(g('pro'));
    for (const e of eyes) { const o2 = g('eo'); e.userData.lidP.rotation.x = -o2 * 1.55; e.userData.lidP.position.y = o2 * 0.02; for (const q of [e.userData.ball, e.userData.ring, e.userData.catchl]) q.visible = o2 > 0.03; }
    for (const k of ['L', 'R']) {
      const a = A[k], l = legs[k], s = a.s;
      a.arm.rotation.set(-g('a' + k + 'f'), 0, s * g('a' + k + 's')); a.fore.rotation.set(-g('a' + k + 'e'), g('a' + k + 'r') * s, 0);
      l.leg.rotation.set(-g('l' + k + 'f'), 0, s * 0.03); l.shin.rotation.x = g('l' + k + 'k');
      const c = g('c' + k); a.fing.forEach(([p1, p2, i]) => { p1.rotation.x = -c * (i === 4 ? 0.7 : 0.9 + i * 0.05); p2.rotation.x = -c * (i === 4 ? 0.9 : 1.25); });
    }
    const wo = p.wo ?? 0.7; wings.wo = wo;
  }
  function update(t) {
    const p = state.p, wo = p.wo ?? 0.7, wa = p.wa ?? 0.06, wf = p.wf ?? 0.5, hr = p.hr ?? 0;
    for (const s of winds) s.userData.update(t);
    { let lastP = null; for (const h of hang) { if (h.par !== lastP) { h.par.getWorldQuaternion(QP).invert(); lastP = h.par; } QW.setFromEuler(EE.set(h.a * sin(t * 1.1 + h.ph) + 0.03, h.yaw, h.a * 0.7 * sin(t * 0.8 + h.ph * 2))); h.m.quaternion.copy(QP).multiply(QW); } }
    haloG.rotation.z = t * 0.2 + hr; halo2.rotation.z = -t * 0.33 - hr * 1.5;
    haloLight.intensity = 1.5 * (0.92 + 0.08 * sin(t * 1.7));
    ants[0].rotation.z = 0.1 + 0.05 * sin(t * 2.3) + 0.03 * sin(t * 7.1); ants[1].rotation.z = -0.1 + 0.05 * sin(t * 2.1 + 1) + 0.03 * sin(t * 6.3);
    ants[0].rotation.x = -0.18 + 0.04 * sin(t * 1.7); ants[1].rotation.x = -0.18 + 0.04 * sin(t * 1.9 + 2);
    const fl = sin(t * wf * 2 * PI);
    for (const k of ['L', 'R']) { const w = wings[k], s = w.s, ph = k === 'L' ? 0 : 0.35 * sin(t * 1.3);
      w.fw.rotation.set(-0.12 + 0.03 * sin(t * 0.9), s * (lerpA(1.35, 0.14, wo) + wa * (fl + ph)), s * -0.06 + s * 0.04 * fl);
      w.hw.rotation.set(0.22, s * (lerpA(1.42, 0.22, wo) + wa * 0.8 * sin(t * wf * 2 * PI - 0.7 + ph)), s * 0.1); }
    for (const [i, e] of eyes.entries()) e.userData.ring.material.emissiveIntensity = 2.0 + 0.5 * sin(t * 1.9 + i);
    // moth swarm: spiralling round the saint, wings (instance x-scale) fluttering
    for (let i = 0; i < nS; i++) { const m = sw[i], a = m.a + t * m.sp, rad = m.rad + 0.3 * sin(t * 0.5 + m.ph), y = m.y + m.bob * sin(t * 1.4 + m.ph) + 0.5 * sin(t * 0.3 + m.ph * 2);
      V3.set(sin(a) * rad, y, cos(a) * rad); QQ.setFromEuler(EE.set(0.3 * sin(t * 3 + m.ph), a + (m.sp > 0 ? PI : 0), 0)); const fl2 = 0.25 + 0.75 * Math.abs(sin(t * m.f + m.ph)); M4.compose(V3, QQ, new THREE.Vector3(fl2, 1, 1)); swarm.setMatrixAt(i, M4); }
    swarm.instanceMatrix.needsUpdate = true;
  }
  const lerpA = (a, b, t) => a + (b - a) * t;
  pose(MOTH_POSES.idle(0)); update(0);
  root.userData.heightM = 4.2;
  return { root, parts: P, pose, update, heightM: 4.2 };
}

// ------------------------------------------------------------------ poses (closed-form in t)
export const MOTH_POSES = {
  idle: (t = 0) => ({ bob: 0.09 * sin(t * 1.1), lean: 0.02 * sin(t * 0.7), twist: 0.05 * sin(t * 0.3), roll: 0.02 * sin(t * 0.5), hx: 0.06 + 0.02 * sin(t * 0.8), hy: 0.1 * sin(t * 0.27), hz: 0.2 + 0.03 * sin(t * 0.5), jaw: 0.05 + 0.015 * sin(t * 0.6), eo: 0,
    aLs: 0.12, aRs: 0.12, aLf: 0.04 * sin(t * 0.9), aRf: 0.04 * sin(t * 0.9 + 1), aLe: 0.08, aRe: 0.08, cL: 0.25, cR: 0.25, lLf: 0.05 + 0.06 * sin(t * 0.9), lRf: 0.04 + 0.06 * sin(t * 0.9 + 1.4), lLk: 0.2 + 0.1 * sin(t * 1.1), lRk: 0.15 + 0.1 * sin(t * 1.1 + 1), wo: 0.7, wa: 0.07, wf: 0.4 }),
  walk: (t = 0) => ({ bob: 0.1 * sin(t * 1.6), lean: 0.22, twist: 0.04 * sin(t * 0.8), hx: 0.2, hz: 0.12 * sin(t * 0.7), jaw: 0.05, eo: 0, aLf: -0.25, aRf: -0.25, aLs: 0.2, aRs: 0.2, aLe: 0.1, aRe: 0.1, cL: 0.4, cR: 0.4,
    lLf: -0.45 + 0.1 * sin(t * 1.6), lRf: -0.5 + 0.1 * sin(t * 1.6 + 1), lLk: 0.5, lRk: 0.4, wo: 0.5, wa: 0.3, wf: 0.8 }),
  loom: (t = 0) => ({ bob: 0.12 + 0.05 * sin(t * 0.9), lean: 0.2 + 0.02 * sin(t * 0.8), hx: 0.34, hy: 0.06 * sin(t * 0.5), hz: 0.14, jaw: 0.1 + 0.02 * sin(t * 1.1), eo: 0, aLs: 0.7, aRs: 0.7, aLf: 0.2, aRf: 0.2, aLe: 0.3, aRe: 0.3, aLr: -0.3, aRr: -0.3, cL: 0.15 + 0.05 * sin(t * 1.4), cR: 0.15 + 0.05 * sin(t * 1.6),
    lLf: 0.1, lRf: 0.05, lLk: 0.25, lRk: 0.2, wo: 1, wa: 0.05, wf: 0.5 }),
  reach: (t = 0) => ({ bob: 0.14, lean: 0.38, hx: 0.34, hz: 0.12, jaw: 0.22, eo: 0.2, aRf: 1.4 + 0.04 * sin(t * 1.3), aRs: 0.04, aRe: 0.12, cR: 0.05 + 0.04 * sin(t * 2), aLf: 0.55, aLs: 0.5, aLe: 0.3, cL: 0.3, lLf: 0.35, lRf: -0.25, lLk: 0.5, lRk: 0.3, wo: 0.9, wa: 0.06, wf: 0.5, twist: -0.12 }),
  grab: (t = 0) => { const u = (t % 3.4) / 3.4, out = ss(0, 0.3, u) * (1 - ss(0.65, 0.92, u)), close = ss(0.28, 0.46, u) * (1 - ss(0.9, 1.0, u));
    return { bob: 0.14, lean: 0.22 + 0.32 * out, hx: 0.28, jaw: 0.2, eo: 0.1, aRf: 0.5 + 0.95 * out, aRs: 0.05, aRe: 0.4 - 0.3 * out, cR: 0.05 + 0.95 * close, aLf: 0.4, aLs: 0.45, aLe: 0.3, cL: 0.3, lLf: 0.2, lRf: -0.2, lLk: 0.4, lRk: 0.3, wo: 0.95, wa: 0.06, wf: 0.5, twist: -0.1 * out }; },
  // signature: arms rise, wings stand wide, the head tips back, eyes open on the gold rings and the proboscis unrolls from the smiling mouth
  bless: (t = 0) => { const u = (t % 7) / 7, up = ss(0.06, 0.3, u), ey = ss(0.28, 0.4, u), pr = ss(0.34, 0.7, u) * (1 - ss(0.9, 1, u)); return { bob: 0.25 * up + 0.07 * sin(t * 0.8), lean: -0.06 * up, hx: -0.22 * up, hz: 0.1, jaw: 0.08 + 0.5 * ss(0.3, 0.42, u) * (1 - ss(0.92, 1, u)), eo: ey * (1 - ss(0.94, 1, u)), pro: pr,
    aLs: 0.12 + 1.45 * up, aRs: 0.12 + 1.45 * up, aLf: 0.25 * up, aRf: 0.25 * up, aLe: 0.1 + 0.35 * up, aRe: 0.1 + 0.35 * up, aLr: -0.6 * up, aRr: -0.6 * up, cL: 0.25 - 0.1 * up, cR: 0.25 - 0.1 * up, lLf: 0.06, lRf: 0.04, lLk: 0.2, lRk: 0.15, wo: 0.7 + 0.3 * up, wa: 0.05 + 0.1 * up, wf: 0.6, hr: 1.2 * up }; },
};
