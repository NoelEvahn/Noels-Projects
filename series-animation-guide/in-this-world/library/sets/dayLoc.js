// NORMAL (day, lively) versions of the open-air locations: the plaza on market day and the clock tower square, reached with
//   buildPlaza({ mood:'normal' })  /  buildClockSquare({ mood:'normal' })      (the night builders in locations.js dispatch here)
// Shared day props are exported for sets/village.js:  stall(), bunting(), parasolTable(), fountainWater(), flowerPlanter(), bench(), well()
// Everything animates closed-form in t (bunting sways, fountain jets, tower clock hands, flowers and leaves in the wind, townsfolk).
import * as THREE from 'three';
import { DAY, GRADE } from '../shaders.js';
import { S, B, M, cylM, sphM, wplane, castAll, updatesOf, TAU, rng, shade, groundMat, cobbleMat, daySky, dayLamp, SUN_DIR } from './kit.js';
import { MAT, townHouse } from './town.js';
import { leafyTree, flowers, dayBush, hills, updateFlora } from './flora.js';
import { folk } from './folk.js';
import { dialTex } from './locations.js';

export const STAGE_DAY_OPEN = { ...DAY.sunny, ground: null, keyI: 3.0, hemiI: 1.25, fillI: 0.35, shadow: { extent: 20, size: 2048 }, keyDir: SUN_DIR };
export const POST_DAY_OPEN = { ...GRADE.sunny, bloom: 0.3, vignette: 0.12 };
const FLAG = [0xff5a6a, 0xffd23a, 0x4aa8e8, 0x6ad06a, 0xff9a3a, 0xc070e8, 0xffffff];
const PASTEL = [0xf4c6c8, 0xbcd8f0, 0xf8e4a2, 0xc6e6c2, 0xf6d6b2, 0xd8c8f2, 0xfaf4e6, 0xa8dcd8];
const ROOFS = [0x8a4a3a, 0x5a6a8a, 0x6a5a4a, 0x7a3a3a, 0x4a6a5a];
const DOORS = [0xd8402a, 0x2a6ac8, 0xf0b020, 0x2aa070, 0x8a3ab8, 0xe8603a];
const SHUT = [0x3a8a6a, 0x3a6ac0, 0xd8603a, 0x8a4ab8, 0x2a9ab0];

export function openBaseDay({ hillsOn = true, far = true } = {}) {
  const root = new THREE.Group(), ups = [], sky = daySky({ cloud: 0.6 }); root.add(sky);
  if (far) { const g = new THREE.Mesh(wplane(700, 700, 8, [0, 0]), groundMat('grass', { base: 0x4a9a34, lite: 0x8cd05c, dry: 0xa8c060 })); g.position.y = -0.08; g.receiveShadow = true; root.add(g); }
  if (hillsOn) root.add(hills({ ring: 190, count: 18, seed: 5, color: 0x6aaa4a, far: 0xa8c4dc, hMin: 14, hMax: 30 }));
  return { root, ups, sky };
}
export function finishDay({ root, ups, anchors = {}, cams, stage = STAGE_DAY_OPEN, post = POST_DAY_OPEN }) {
  castAll(root, true, true);
  const all = updatesOf(root); for (const f of ups) if (!all.includes(f)) all.push(f);
  return { obj: root, anchors, update: (t, cam) => { updateFlora(t); for (const u of all) u(t, cam); }, stage, post, cams, applyStage: (st) => { if (st) st.keyDir = SUN_DIR; } };
}

// ---------------------------------------------------------------- shared day props
let _stripe = new Map();
function stripeTex(a, b) { const k = a + '_' + b; if (_stripe.has(k)) return _stripe.get(k); const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; _stripe.set(k, t); return t; }
// market stall (faces +z): table, posts, striped sloped awning, produce, optional hanging lanterns. w ~ 2.4
export function stall({ w = 2.4, d = 1.3, awning = ['#e8483a', '#ffffff'], goods = [0xe84a3a, 0xffc83a, 0x6ad06a], seed = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed), wd = S('wood', { color: 0xc89460, dark: 0x8a5c30, size: 128 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, [0.07, 2.3, 0.07], [sx * (w / 2 - 0.05), 1.15, sz * (d / 2 - 0.05)], wd, { tile: 1 });
  B(g, [w, 0.08, d * 0.7], [0, 0.88, 0.1], wd, { tile: 1 }); B(g, [w - 0.1, 0.8, d * 0.6], [0, 0.44, 0.1], wd, { tile: 1 });
  const aw = new THREE.MeshStandardMaterial({ map: stripeTex(awning[0], awning[1]), roughness: 0.9, side: THREE.DoubleSide }); aw.map.repeat.set(w / 0.6, 1);
  const an = M(g, new THREE.PlaneGeometry(w + 0.3, d + 0.5), aw, [0, 2.4, 0.05], [-Math.PI / 2 + 0.28, 0, 0], { cast: true });
  B(g, [w + 0.3, 0.14, 0.03], [0, 2.18, d / 2 + 0.2], new THREE.MeshStandardMaterial({ color: new THREE.Color(awning[0]) }), { tile: 1, cast: false });
  const bm = new THREE.MeshStandardMaterial({ color: 0xc8924a, roughness: 0.9 });
  for (let i = 0; i < 3; i++) { const x = (i - 1) * (w / 3.2); B(g, [0.5, 0.18, 0.4], [x, 1.01, 0.12], bm, { tile: 1 }); const gm = new THREE.MeshStandardMaterial({ color: goods[i % goods.length], roughness: 0.6 });
    for (let k = 0; k < 9; k++) sphM(g, 0.07 + r() * 0.02, gm, [x + (r() - 0.5) * 0.36, 1.13 + (k > 5 ? 0.1 : 0) + r() * 0.03, 0.12 + (r() - 0.5) * 0.28], { w: 8, h: 6 }); }
  return g;
}
// string of triangular flags between two points; sways closed-form. returns Group with userData.update(t)
export function bunting(a, b, { n = 14, sag = 0.5, size = 0.28, seed = 1, colors = FLAG } = {}) {
  const g = new THREE.Group(), r = rng(seed), A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-size / 2, 0, 0, size / 2, 0, 0, 0, -size * 1.1, 0], 3)); tri.computeVertexNormals();
  const im = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 }), n), c = new THREE.Color();
  const pts = []; for (let s = 0; s <= 24; s++) { const u = s / 24, p = A.clone().lerp(Bv, u); p.y -= Math.sin(u * Math.PI) * sag; pts.push(p); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 3, false), new THREE.MeshBasicMaterial({ color: 0x4a4a4a })));
  const d = new THREE.Object3D(), pos = [], ph = [];
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = A.clone().lerp(Bv, u); p.y -= Math.sin(u * Math.PI) * sag; pos.push(p); ph.push(r() * TAU); im.setColorAt(i, c.set(colors[i % colors.length])); }
  const ry = Math.atan2(Bv.x - A.x, Bv.z - A.z) - Math.PI / 2;
  g.userData.update = (t) => { for (let i = 0; i < n; i++) { d.position.copy(pos[i]); d.rotation.set(0.12 * Math.sin(t * 1.6 + ph[i]), ry, 0.1 * Math.sin(t * 2.1 + ph[i] * 1.3)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.instanceMatrix.needsUpdate = true; };
  g.userData.update(0); im.frustumCulled = false; g.add(im); return g;
}
export function bench(color = 0xc8803a) { const g = new THREE.Group(), wd = S('wood', { color, dark: shade(color, 0.6), size: 128 }), iron = new THREE.MeshStandardMaterial({ color: 0x2a3a34, roughness: 0.5, metalness: 0.4 });
  B(g, [1.6, 0.06, 0.45], [0, 0.45, 0], wd, { tile: 1 }); B(g, [1.6, 0.4, 0.05], [0, 0.78, -0.2], wd, { tile: 1 }); for (const sx of [-0.7, 0.7]) B(g, [0.06, 0.45, 0.4], [sx, 0.22, 0], iron, { tile: 1 }); return g; }
// cafe table + parasol + two chairs
export function parasolTable({ color = 0xff5a6a, seed = 1 } = {}) { const g = new THREE.Group(), wd = S('wood', { color: 0xf2e8d8, dark: 0xc8b898, size: 64 });
  cylM(g, 0.5, 0.5, 0.04, 14, wd, [0, 0.74, 0], {}); cylM(g, 0.04, 0.05, 0.74, 8, wd, [0, 0.37, 0], {}); cylM(g, 0.02, 0.02, 2.0, 6, wd, [0, 1.3, 0], {});
  const pm = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }); const co = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.45, 12, 1, true), pm); co.position.y = 2.15; co.castShadow = true; g.add(co);
  for (const a of [0.6, 3.4]) { const c = new THREE.Group(); c.position.set(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8); c.rotation.y = -a + Math.PI / 2; g.add(c); B(c, [0.4, 0.05, 0.4], [0, 0.45, 0], wd, { tile: 1 }); B(c, [0.4, 0.45, 0.05], [0, 0.7, -0.18], wd, { tile: 1 }); for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) B(c, [0.04, 0.45, 0.04], [sx, 0.22, sz], wd, { tile: 1, cast: false }); }
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0xffffff })); cup.position.set(0.15, 0.79, 0.1); g.add(cup); return g; }
export function flowerPlanter({ r = 0.7, h = 0.5, seed = 1, colors } = {}) { const g = new THREE.Group(); cylM(g, r, r * 0.85, h, 16, S('concrete', { color: 0xe8e0d0, dark: 0xb8b0a0, size: 128 }), [0, h / 2, 0], {});
  const soil = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 14), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 })); soil.rotation.x = -Math.PI / 2; soil.position.y = h + 0.005; g.add(soil);
  g.add(flowers({ area: [-r * 0.6, -r * 0.6, r * 0.6, r * 0.6], count: Math.round(70 * r), seed, h: 0.34, y: h, colors, avoid: (x, z) => x * x + z * z > r * r * 0.4 })); return g; }
export function well({ seed = 1 } = {}) { const g = new THREE.Group(), st = S('stone', { color: 0xa8a49a, dark: 0x6a665c, size: 256, repeat: [3, 1] }), wd = S('wood', { color: 0xb8844a, dark: 0x6a4424, size: 128 });
  cylM(g, 0.75, 0.8, 0.9, 18, st, [0, 0.45, 0], {}); const water = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), new THREE.MeshStandardMaterial({ color: 0x2a6a9a, roughness: 0.1, metalness: 0.2 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.55; g.add(water);
  for (const s of [-1, 1]) B(g, [0.1, 1.9, 0.1], [s * 0.85, 1.4, 0], wd, { tile: 1 }); B(g, [2.0, 0.1, 0.12], [0, 2.3, 0], wd, { tile: 1 });
  const roof = new THREE.Group(); roof.position.y = 2.3; g.add(roof); for (const s of [-1, 1]) { const pl = M(roof, wbox2(1.35, 0.06, 1.2), new THREE.MeshStandardMaterial({ color: 0xc86a4a, roughness: 0.9 }), [0, 0.32, s * 0.5], [s * 0.6, 0, 0], { cast: true }); pl.rotation.x = -s * 0.6; }
  const rope = new THREE.Group(); rope.position.set(0, 2.2, 0); g.add(rope); const cyl = cylM(rope, 0.05, 0.05, 1.0, 6, new THREE.MeshStandardMaterial({ color: 0xb09a6a }), [0, -0.1, 0], {}); const bucket = cylM(rope, 0.14, 0.11, 0.2, 10, wd, [0, -0.85, 0], {}); g.userData.update = (t) => { rope.position.y = 2.2; rope.rotation.z = Math.sin(t * 0.8) * 0.04; };
  return g; }
function wbox2(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
// fountain: round basin, tiered stone, bright water with expanding ripple rings, 3 rings of droplets on parabolic arcs (closed-form)
export function fountainWater({ r = 3.0, h = 0.7, jet = 1.0 } = {}) {
  const g = new THREE.Group(), st = S('stone', { color: 0xdcd6c8, dark: 0xa8a294, size: 256, repeat: [3, 1] });
  M(g, new THREE.CylinderGeometry(r, r + 0.1, h, 28), st, [0, h / 2, 0], [0, 0, 0], { cast: true });
  const wm = new THREE.MeshStandardMaterial({ color: 0x4ab0e8, roughness: 0.08, metalness: 0.15, emissive: 0x2a78b8, emissiveIntensity: 0.35 });
  const wt = new THREE.Mesh(new THREE.CircleGeometry(r - 0.28, 32), wm); wt.rotation.x = -Math.PI / 2; wt.position.y = h - 0.08; g.add(wt);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.17, 8, 32), st); rim.rotation.x = Math.PI / 2; rim.position.y = h + 0.02; rim.castShadow = true; g.add(rim);
  M(g, new THREE.CylinderGeometry(0.4, 0.55, 1.5, 12), st, [0, 1.3, 0], [0, 0, 0], { cast: true }); M(g, new THREE.CylinderGeometry(1.15, 0.45, 0.3, 14), st, [0, 2.1, 0], [0, 0, 0], { cast: true });
  const bowl = new THREE.Mesh(new THREE.CircleGeometry(1.0, 20), wm); bowl.rotation.x = -Math.PI / 2; bowl.position.y = 2.27; g.add(bowl);
  M(g, new THREE.CylinderGeometry(0.16, 0.26, 0.9, 10), st, [0, 2.7, 0], [0, 0, 0], { cast: true });
  const rings = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = h - 0.05; g.add(m); rings.push(m); }
  const N = 96, drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 6, 5), new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.1, emissive: 0x8ac8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }), N), d = new THREE.Object3D();
  drops.frustumCulled = false; g.add(drops);
  g.userData.update = (t) => {
    for (let i = 0; i < N; i++) { const ring = i % 3, k = Math.floor(i / 3), ph = (t * 0.85 + k / (N / 3) + ring * 0.21) % 1, a = (k / (N / 3)) * TAU * (ring + 1) + ring;
      const vy = (ring === 0 ? 2.4 : ring === 1 ? 1.6 : 1.3) * jet, vr = ring === 0 ? 0.2 : ring === 1 ? 0.9 : 1.5, T = ph * 1.1, rr = (ring === 2 ? 0.8 : 0.1) + vr * ph * 1.2, y0 = ring === 0 ? 3.15 : 2.4, yy = y0 + vy * T - 3.2 * T * T;
      d.position.set(Math.cos(a) * rr, Math.max(yy, h - 0.05), Math.sin(a) * rr); d.scale.setScalar(yy < h ? 0.001 : 1); d.updateMatrix(); drops.setMatrixAt(i, d.matrix); }
    drops.instanceMatrix.needsUpdate = true;
    rings.forEach((m, i) => { const u = (t * 0.45 + i / 3) % 1; m.scale.setScalar(0.3 + u * (r - 0.6)); m.material.opacity = 0.5 * (1 - u); });
    wm.emissiveIntensity = 0.35 + 0.08 * Math.sin(t * 2.2);
  };
  g.userData.update(0); return g;
}
const house = (s, over = {}) => townHouse({ w: 9 + (s % 4), d: 9, floors: 2 + (s % 2), fh: 3.0, seed: s, kind: ['stucco', 'siding', 'brick', 'stucco'][s % 4], color: PASTEL[s % PASTEL.length], roofC: ROOFS[s % ROOFS.length], trim: 0xfffaf0, doorC: DOORS[s % DOORS.length], day: true, shutterC: SHUT[s % SHUT.length], boxC: [0xff5a6a, 0xffd23a, 0xc070e8][s % 3], chimney: s % 2 === 0, shutters: s % 3 !== 0, ...over });
const brickDay = () => { const m = MAT.brick(0xc8785a, 0x8a4a38); return m; };

// ================================================================== PLAZA on market day
export const PLAZA_DAY_CAMS = {
  wide: { pos: [-3.6, 1.8, 14.2], target: [0.4, 2.4, -2], fov: 64, keyDist: 26 },
  cage_low: { pos: [2.4, 0.85, 7.6], target: [0, 1.6, 0], fov: 58, keyDist: 20 },
  cage_top: { pos: [-1.5, 6.5, 9.5], target: [0, 0, 0], fov: 58, keyDist: 24 },
  lottery: { pos: [3.6, 1.25, 8.4], target: [6.5, 0.95, 5.3], fov: 54, keyDist: 20 },
  scale: { pos: [-4.2, 1.5, 8.2], target: [0.3, 1.1, 0.4], fov: 56, keyDist: 20 },
  town_hall: { pos: [0.5, 1.6, 8.5], target: [0, 4.2, -24], fov: 58, keyDist: 30 },
};
export function buildPlazaDay(o = {}) {
  const { figures = [], seed = 21, people = true } = o, { root, ups } = openBaseDay(), r = rng(seed), RP = 17;
  const cob = cobbleMat({ base: 0x9a948a, lite: 0xe4dccb }), discG = new THREE.CircleGeometry(RP, 72); { const p = discG.attributes.position, uv = discG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.55, p.getY(i) / 0.55); }
  const disc = new THREE.Mesh(discG, cob); disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; root.add(disc);
  { const kerb = new THREE.Mesh(new THREE.TorusGeometry(RP + 0.12, 0.14, 6, 96), S('stone', { color: 0xe8e4da, dark: 0xb0aca0, size: 256 })); kerb.rotation.x = Math.PI / 2; kerb.position.y = 0.05; root.add(kerb); }
  // the dais on market day: stepped stone bandstand base, ring of flower planters, a flag pole with bunting to the lamps
  const dais = new THREE.Group(); root.add(dais); const dm = S('stone', { color: 0xeae4d6, dark: 0xb8b2a2, size: 256, repeat: [3, 1] });
  M(dais, new THREE.CylinderGeometry(3.7, 3.9, 0.22, 8), dm, [0, 0.11, 0], [0, Math.PI / 8, 0], { cast: true }); M(dais, new THREE.CylinderGeometry(3.15, 3.3, 0.25, 8), dm, [0, 0.345, 0], [0, Math.PI / 8, 0], { cast: true }); M(dais, new THREE.CylinderGeometry(2.7, 2.8, 0.18, 8), S('stone', { color: 0xf2ece0, dark: 0xc8c2b4, size: 256, repeat: [3, 1] }), [0, 0.56, 0], [0, Math.PI / 8, 0], { cast: true });
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + TAU / 16, pl = flowerPlanter({ r: 0.45, h: 0.4, seed: k + 3 }); pl.position.set(Math.cos(a) * 2.3, 0.65, Math.sin(a) * 2.3); dais.add(pl); }
  const pole = new THREE.Group(); pole.position.set(0, 0.65, 0); dais.add(pole); cylM(pole, 0.05, 0.08, 6.2, 8, new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.4 }), [0, 3.1, 0], {}); sphM(pole, 0.1, new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.3, metalness: 0.5 }), [0, 6.25, 0]);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8, 8, 1), new THREE.MeshStandardMaterial({ map: stripeTex('#e8483a', '#ffd23a'), side: THREE.DoubleSide, roughness: 0.8 })); flag.position.set(0.65, 5.6, 0); pole.add(flag);
  ups.push((t) => { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.65; p.setZ(i, Math.sin(x * 4 - t * 4) * 0.08 * x); } p.needsUpdate = true; });
  // lamp ring + bunting between them, towards the pole
  const lampPos = []; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2, x = Math.cos(a) * 15.4, z = Math.sin(a) * 15.4, l = dayLamp({ h: 5.2 }); l.position.set(x, 0, z); root.add(l); lampPos.push([x, 5.0, z]); }
  lampPos.forEach((p, k) => { const q = lampPos[(k + 1) % lampPos.length]; const b = bunting([p[0], p[1], p[2]], [q[0], q[1], q[2]], { n: 14, sag: 0.9, seed: k + 1 }); root.add(b); ups.push(b.userData.update); });
  for (let k = 0; k < 4; k++) { const b = bunting([lampPos[k * 2][0], lampPos[k * 2][1], lampPos[k * 2][2]], [0, 6.0, 0], { n: 18, sag: 1.2, seed: 20 + k }); root.add(b); ups.push(b.userData.update); }
  // town hall (north) + ring of houses
  const hall = townHouse({ w: 22, d: 11, floors: 3, fh: 3.2, seed: 5, kind: 'brick', color: 0xd8886a, roofC: 0x5a6a8a, trim: 0xfffaf0, day: true, shutterC: 0x2a9ab0, curtainC: 0xfff0d0, boxC: 0xff5a6a, doorC: 0xd8402a, shutters: true, chimney: false, steps: true }); hall.position.set(0, 0, -22); root.add(hall); ups.push(hall.userData.update);
  for (const [a, s] of [[-0.55, 11], [-0.25, 13], [0.25, 15], [0.55, 17], [2.5, 19], [3.0, 21], [3.5, 23], [-2.7, 25]]) { const rad = 29 + (s % 3) * 2, x = Math.sin(a) * rad, z = -Math.cos(a) * rad; if (z < -20 && Math.abs(x) < 14) continue; const hh = house(s); hh.position.set(x, 0, z); hh.rotation.y = Math.atan2(-x, -z) * 0 + (Math.atan2(x, z) + Math.PI); root.add(hh); ups.push(hh.userData.update); }
  // market stalls (the lottery table becomes a stall), benches, trees, flower beds
  const stallSpec = [[6.4, 5.4, -0.5, ['#e8483a', '#ffffff']], [-9.5, 9.2, 0.6, ['#2a9ad8', '#ffffff']], [-11, -2, 1.2, ['#ffb020', '#ffffff']], [10.5, -3, -1.3, ['#3aaa5a', '#ffffff']], [-2.5, -9.6, 0.0, ['#d058b8', '#ffffff']]];
  stallSpec.forEach(([x, z, ry, aw], k) => { const s = stall({ awning: aw, seed: k + 1, goods: [[0xe84a3a, 0xffc83a, 0x6ad06a], [0xffa030, 0xe84a3a, 0xc070e8], [0xffd23a, 0x6ad06a, 0xe84a3a]][k % 3] }); s.position.set(x, 0, z); s.rotation.y = ry; root.add(s); });
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.35, b = bench(); b.position.set(Math.cos(a) * 13.4, 0, Math.sin(a) * 13.4); b.rotation.y = -a + Math.PI / 2; root.add(b); }
  const kindsT = ['fresh', 'green', 'blossom', 'fresh', 'green', 'blossom'];
  [[-13.8, -7], [14.5, -6], [-15.5, 6], [15.4, 8], [-5, 16.2], [6, 16.4]].forEach(([x, z], k) => { const t = leafyTree({ h: 7.5 + (k % 3), seed: k + 20, kind: kindsT[k], crown: 1.05 }); t.position.set(x, 0, z); t.rotation.y = k; root.add(t); });
  for (const [x, z] of [[-6, -12], [6, -12], [-12, -12], [12, -12]]) { const p = flowerPlanter({ r: 0.9, h: 0.6, seed: Math.abs(x) + 1 }); p.position.set(x, 0, z); root.add(p); }
  const hl = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 1.0, b = dayBush(0.7, k + 40, 'fresh', FLAG[k % 5]); b.position.set(Math.cos(a) * 16.1, 0, Math.sin(a) * 16.1); root.add(b); }
  if (people) root.add(folk([
    { who: 'friend', pos: [-1.2, 0.65, -1.4], ry: 0.4, act: 'wave', t0: 0.3 }, { who: 'crush', pos: [0.2, 0.65, -2.1], ry: -0.3, act: 'chat', t0: 0.9 }, { who: 'kid', act: 'skip', path: [[-8, 5], [-4.6, 7.4]], speed: 0.9, t0: 0 },
    { who: 'shopkeeper', pos: [6.4, 0, 4.4], ry: -0.5, act: 'wave', t0: 0.2 }, { who: 'baker', pos: [-9.9, 0, 8.2], ry: 0.6, act: 'idle', t0: 1.2 }, { who: 'mum', act: 'carry', path: [[-12, 1], [-8, 5.5]], speed: 0.9, t0: 2 },
    { who: 'mayor', pos: [0, 0, -9], ry: 0, act: 'cheer', t0: 0.1 }, { who: 'grandma', pos: [7.5, 0, 1.8], ry: 3.5, act: 'chat', t0: 0.4 }, { who: 'neighbour', pos: [8.6, 0, 2.0], ry: 2.5, act: 'chat', t0: 1.5 }, { who: 'kid', pos: [8.0, 0, 0.8], ry: 3.9, act: 'cheer', t0: 0.8 },
    { who: 'jogger', act: 'jog', path: [[-13, 7], [13, 7]], speed: 2.4, t0: 0 }, { who: 'dad', pos: [9.6, 0, 8.4], ry: 3.5, act: 'point', t0: 0.2 }, { who: 'farmer', pos: [10.6, 0, -1.6], ry: -1.3, act: 'idle', t0: 0.7 },
    { who: 'teen', act: 'walk', path: [[-2, 6.6], [-9, 2.6]], speed: 1.1, t0: 3 }, { who: 'woman', pos: [-11, 0, -3.8], ry: 1.2, act: 'wave', t0: 0.6 },
  ].concat(figures.map((f) => ({ who: f.preset ?? 'hero', pos: f.pos, ry: f.ry, act: f.act === 'frozen' ? 'idle' : f.act })))));
  return finishDay({ root, ups, anchors: { dais: { pos: [0, 0.65, 0], radius: 2.7 }, hall: [0, 0, -22] }, cams: PLAZA_DAY_CAMS });
}

// ================================================================== CLOCK SQUARE on a bright morning
export const TOWER_DAY_CAMS = {
  up: { pos: [1.5, 1.3, 7.0], target: [0, 17.5, -14], fov: 72, keyDist: 30 },
  square: { pos: [-3.5, 1.7, 22.5], target: [1.0, 8.0, -10], fov: 62, keyDist: 32 },
  face: { pos: [5.5, 8.4, 6.5], target: [0, 15.8, -10.6], fov: 40, keyDist: 30 },
  fountain: { pos: [-3.2, 1.3, 11.5], target: [0.6, 2.2, 0.5], fov: 60, keyDist: 24 },
};
export function buildClockSquareDay(o = {}) {
  const { figures = [], seed = 41, clock = 10 * 3600 + 8 * 60, people = true } = o, { root, ups } = openBaseDay(), r = rng(seed);
  const sqG = new THREE.PlaneGeometry(52, 46); { const p = sqG.attributes.position, uv = sqG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.55, p.getY(i) / 0.55); }
  const sq = new THREE.Mesh(sqG, cobbleMat({ base: 0x9a948a, lite: 0xe4dccb }));
  sq.rotation.x = -Math.PI / 2; sq.position.set(0, 0, 4); sq.receiveShadow = true; root.add(sq);
  { const m = S('stone', { color: 0xe8e4da, dark: 0xb0aca0, size: 256 }); for (const [w, d, x, z] of [[52, 0.4, 0, 27.2], [0.4, 46, 26.2, 4], [0.4, 46, -26.2, 4]]) B(root, [w, 0.16, d], [x, 0.04, z], m, { tile: 2 }); }
  // tower: warm brick shaft, pale stone trim, white-faced clocks, belfry, slate-blue spire
  const T = new THREE.Group(); T.position.set(0, 0, -14); root.add(T);
  const brick = MAT.brick(0xc8785a, 0x8a4a38), stone = S('concrete', { color: 0xf0ebe0, dark: 0xc0b8a8, size: 256 }), slate = S('stone', { color: 0x6a86b8, dark: 0x3a4a78, size: 256, repeat: [3, 3] });
  for (const [w, h, y] of [[9.4, 0.4, 0.2], [8.6, 0.4, 0.6], [7.8, 0.4, 1.0]]) B(T, [w, h, w], [0, y, 0], stone, { tile: 2 });
  B(T, [7.0, 15.5, 7.0], [0, 9.4, 0], brick, { tile: 3 });
  for (let i = 0; i < 4; i++) B(T, [7.5, 0.22, 7.5], [0, 3.8 + i * 3.6, 0], stone, { tile: 2, cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { B(T, [0.9, 6.5, 0.9], [sx * 3.65, 4.1, sz * 3.65], stone, { tile: 2 }); B(T, [0.7, 0.5, 0.7], [sx * 3.65, 7.5, sz * 3.65], stone, { tile: 2 }); }
  const gl = new THREE.MeshStandardMaterial({ color: 0xa8d0f0, emissive: 0x6aa6e0, emissiveIntensity: 0.4, roughness: 0.15 });
  for (const y of [5.0, 8.2, 11.4]) for (const s of [0, 1, 2, 3]) { const g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; g.position.y = y; T.add(g); B(g, [0.9, 1.9, 0.14], [0, 0, 3.5], stone, { tile: 1, cast: false }); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.6), gl); w.position.set(0, 0, 3.58); g.add(w); }
  const CY = 17.4, CW = 7.4;
  B(T, [CW, 4.2, CW], [0, CY + 0.2, 0], brick, { tile: 3 }); B(T, [CW + 0.7, 0.35, CW + 0.7], [0, CY - 2.05, 0], stone, { tile: 2 }); B(T, [CW + 0.7, 0.35, CW + 0.7], [0, CY + 2.45, 0], stone, { tile: 2 });
  const dial = dialTex(), dialM = new THREE.MeshStandardMaterial({ map: dial, roughness: 0.5 }), hands = [];
  for (let s = 0; s < 4; s++) { const g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; g.position.y = CY + 0.2; T.add(g);
    B(g, [4.9, 4.9, 0.18], [0, 0, CW / 2 + 0.03], stone, { tile: 2 }); const d = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), dialM); d.position.set(0, 0, CW / 2 + 0.13); g.add(d);
    const bz = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.09, 6, 48), S('brass', { color: 0xd8b050, size: 128 })); bz.position.set(0, 0, CW / 2 + 0.15); g.add(bz);
    const hm = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.5, metalness: 0.4 }), mh = new THREE.Group(), hh = new THREE.Group(), sh = new THREE.Group(); for (const q of [mh, hh, sh]) { q.position.set(0, 0, CW / 2 + 0.18); g.add(q); }
    const mk = (grp, len, w, z, m) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.03), m); bar.position.set(0, len * 0.42, z); grp.add(bar); const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 1.1, w * 4, 3), m); tip.position.set(0, len * 0.42 + len / 2 + w * 2, z); grp.add(tip); };
    mk(mh, 1.7, 0.1, 0.0, hm); mk(hh, 1.15, 0.15, 0.02, hm); const sb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.9, 0.01), new THREE.MeshBasicMaterial({ color: 0xd02a1a })); sb.position.set(0, 0.5, 0.04); sh.add(sb); hands.push({ mh, hh, sh }); }
  const setClock = (secs) => { const s = Math.floor(secs), m = s / 60, h = m / 60; for (const q of hands) { q.sh.rotation.z = -(s % 60) / 60 * TAU; q.mh.rotation.z = -(m % 60) / 60 * TAU; q.hh.rotation.z = -(h % 12) / 12 * TAU; } };
  ups.push((t) => setClock(clock + t));
  const BY = CY + 4.6;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(T, [1.0, 3.6, 1.0], [sx * 2.9, BY, sz * 2.9], stone, { tile: 2 });
  B(T, [7.4, 0.4, 7.4], [0, BY - 1.8, 0], stone, { tile: 2 }); B(T, [7.4, 0.4, 7.4], [0, BY + 1.8, 0], stone, { tile: 2 });
  { const bell = new THREE.Group(); bell.position.set(0, BY + 1.3, 0); T.add(bell); const prof = [[0.05, 0], [0.5, -0.1], [0.62, -0.5], [0.85, -1.05], [0.95, -1.3], [0.8, -1.35], [0.78, -1.2], [0.55, -0.7], [0.4, -0.35], [0.05, -0.2]].map((p) => new THREE.Vector2(p[0], p[1])); const bm = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), S('brass', { color: 0xd8b050, size: 256 })); bm.castShadow = true; bell.add(bm); ups.push((t) => { bell.rotation.x = Math.sin(t * 1.4) * 0.12; }); }
  { const sp = new THREE.Mesh(new THREE.ConeGeometry(5.6, 8.0, 4), slate); sp.rotation.y = Math.PI / 4; sp.position.set(0, BY + 6.0, 0); sp.castShadow = true; T.add(sp);
    cylM(T, 0.04, 0.05, 2.6, 6, new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.5 }), [0, BY + 10.8, 0], {}); const vane = new THREE.Group(); vane.position.set(0, BY + 11.6, 0); T.add(vane); B(vane, [1.2, 0.05, 0.05], [0, 0, 0], new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.5, roughness: 0.3 }), { tile: 1 }); const ar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 4), vane.children[0].material); ar.rotation.z = -Math.PI / 2; ar.position.x = 0.7; vane.add(ar); ups.push((t) => { vane.rotation.y = 0.8 * Math.sin(t * 0.5) + 0.6; }); }
  B(T, [2.2, 3.1, 0.3], [0, 1.55, 3.55], stone, { tile: 1 }); B(T, [1.6, 2.6, 0.18], [0, 1.3, 3.62], S('plaster', { color: 0xd8402a, dark: 0xa02a1a, stain: 0xa02a1a, size: 128 }), { tile: 1 });
  for (let i = 0; i < 3; i++) B(T, [3.2 + i * 0.5, 0.17, 0.5], [0, 0.085, 4.3 + (2 - i) * 0.45 - 0.6 + 0.9], stone, { tile: 1 });
  // fountain with running water, planters, parasol cafe
  const fo = fountainWater({ r: 3.0 }); fo.position.set(0, 0, 3.5); root.add(fo); ups.push(fo.userData.update);
  for (const [x, z, c] of [[-9, 7, 0xff5a6a], [9, 7, 0xffd23a], [-9, 0, 0xc070e8], [9, 0, 0xff9a3a]]) { const p = flowerPlanter({ r: 0.8, h: 0.55, seed: Math.abs(x + z) }); p.position.set(x, 0, z); root.add(p); }
  [[-15, 9, 0xff5a6a], [-17.5, 11.5, 0x4aa8e8], [-14.5, 13, 0xffd23a], [15, 10, 0x6ad06a], [17.5, 12.5, 0xff9a3a]].forEach(([x, z, c], k) => { const p = parasolTable({ color: c }); p.position.set(x, 0, z); p.rotation.y = k; root.add(p); });
  [[12, 17, 0.2, ['#e8483a', '#ffffff']], [-8, 18.5, -0.2, ['#2a9ad8', '#ffffff']], [4, 19, 0, ['#ffb020', '#ffffff']]].forEach(([x, z, ry, aw], k) => { const s = stall({ awning: aw, seed: k + 5 }); s.position.set(x, 0, z); s.rotation.y = ry + Math.PI; root.add(s); });
  // shops + houses framing the square
  const around = [[-30, -6, 1.5707, 11], [-30, 8, 1.5707, 13], [-30, 22, 1.5707, 17], [30, -4, -1.5707, 19], [30, 10, -1.5707, 23], [30, 24, -1.5707, 29], [-16, -22, 0, 31], [16, -22, 0, 37], [-26, -18, 0.8, 41], [26, -18, -0.8, 43]];
  for (const [x, z, ry, s] of around) { const hh = house(s, { w: 10 + (s % 3), d: 9 }); hh.position.set(x, 0, z); hh.rotation.y = ry; root.add(hh); ups.push(hh.userData.update); }
  for (const [x, z, ry] of [[-6, 9, 0.3], [6.5, 8.5, -0.4], [-8.5, 0, 1.4], [9, -1, -1.4]]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; root.add(b); }
  const kindsT = ['fresh', 'green', 'blossom', 'fresh'];
  [[-20, 18], [20, 19], [-14, -9], [14, -9], [-23, 4], [23, 5]].forEach(([x, z], k) => { const t = leafyTree({ h: 8 + (k % 3), seed: k + 40, kind: kindsT[k % 4], crown: 1.05 }); t.position.set(x, 0, z); t.rotation.y = k; root.add(t); });
  for (const [x, z, sd] of [[-12, 12, 51], [12, 12, 52], [-12, -6, 53], [12, -6, 54], [0, 22, 55]]) { const l = dayLamp({ h: 5.0 }); l.position.set(x, 0, z); root.add(l); }
  { const A = [[-12, 5, 12], [12, 5, 12], [-12, 5, -6], [12, 5, -6]]; [[0, 1], [2, 3], [0, 2], [1, 3]].forEach(([i, j], k) => { const b = bunting(A[i], A[j], { n: 16, sag: 1.0, seed: k + 3 }); root.add(b); ups.push(b.userData.update); }); }
  if (people) root.add(folk([
    { who: 'kid', act: 'skip', path: [[-4, 8], [4, 12]], speed: 1.1, t0: 0 }, { who: 'mum', pos: [-5.2, 0, 9.5], ry: -0.5, act: 'chat', t0: 0.4 }, { who: 'grandma', pos: [-6.4, 0, 9.0], ry: 1.1, act: 'chat', t0: 1.3 },
    { who: 'friend', pos: [3.8, 0, 8.4], ry: 3.6, act: 'wave', t0: 0.3 }, { who: 'crush', act: 'walk', path: [[-8, 6], [8, 6.5]], speed: 1.0, t0: 2 }, { who: 'jogger', act: 'jog', path: [[-20, 14], [20, 14]], speed: 2.6, t0: 1 },
    { who: 'neighbour', pos: [-8.2, 0, 1.4], ry: 1.2, act: 'idle', t0: 0.2 }, { who: 'dad', pos: [15.8, 0, 11.4], ry: 1.2, act: 'chat', t0: 0.8 }, { who: 'woman', pos: [-16.3, 0, 10.2], ry: -0.4, act: 'sit', t0: 0.5 },
    { who: 'shopkeeper', pos: [12, 0, 18.2], ry: 3.34, act: 'wave', t0: 0.9 }, { who: 'baker', pos: [-8, 0, 19.7], ry: 2.94, act: 'idle', t0: 0.2 }, { who: 'farmer', act: 'carry', path: [[18, 4], [24, 12]], speed: 0.9, t0: 2.4 },
    { who: 'teen', pos: [2.5, 0, 14.4], ry: 3.14, act: 'look', t0: 0 }, { who: 'mayor', pos: [0, 0, -9.7], ry: 0, act: 'cheer', t0: 0.6 },
  ].concat(figures.map((f) => ({ who: f.preset ?? 'hero', pos: f.pos, ry: f.ry, act: f.act === 'frozen' ? 'idle' : f.act })))));
  return finishDay({ root, ups, anchors: { tower: [0, 0, -14], clockFace: [0, CY + 0.2, -14 + CW / 2], doorway: [0, 0, -10.2], fountain: [0, 0, 3.5] }, cams: TOWER_DAY_CAMS });
}
