// NORMAL (day, lively) version of the town street, reached with buildStreet({ mood: 'normal' }) (and buildHouseExterior({ mood:'normal' })).
// Same layout as the night street (road along x at z=12, hero house at x=0 on the north side) but: blue sky with clouds, bright grass, pastel houses with
// curtains + window boxes + coloured doors, white picket fences, flower beds, leafy trees, unlit day lamps, parked cars in real paint, and R6 townsfolk.
import * as THREE from 'three';
import { DAY, GRADE } from '../shaders.js';
import { S, B, M, wplane, daySky, dayLamp, SUN_DIR, groundMat, grassField, updatesOf, castAll, TAU, rng, shade } from './kit.js';
import { roadSection, townHouse, fence, hedge, parkedCar, letterbox, powerLines } from './town.js';
import { leafyTree, flowers, hills, dayBush, updateFlora } from './flora.js';
import { heroHouse } from './house.js';
import { folk } from './folk.js';

export const STAGE_STREET_DAY = { ...DAY.sunny, ground: null, keyI: 3.0, hemiI: 1.25, fillI: 0.35, shadow: { extent: 18, size: 2048 }, keyDir: SUN_DIR };
export const POST_STREET_DAY = { ...GRADE.sunny, bloom: 0.3, vignette: 0.12 };
const PASTEL = [0xf4c6c8, 0xbcd8f0, 0xf8e4a2, 0xc6e6c2, 0xf6d6b2, 0xd8c8f2, 0xfaf4e6, 0xa8dcd8];
const ROOFS = [0x8a4a3a, 0x5a6a8a, 0x6a5a4a, 0x7a3a3a, 0x4a6a5a];
const DOORS = [0xd8402a, 0x2a6ac8, 0xf0b020, 0x2aa070, 0x8a3ab8, 0xe8603a];
const SHUT = [0x3a8a6a, 0x3a6ac0, 0xd8603a, 0x8a4ab8, 0x2a9ab0];
const BOX = [0xff5a6a, 0xffd23a, 0xff9a3a, 0xc070e8, 0xff7aa8];

export function buildStreetDay(o = {}) {
  const { seed = 11, hero = true, heroInterior = false, people = true } = o;
  const r = rng(seed), root = new THREE.Group(), anchors = {}, ups = [];
  const sky = daySky({ cloud: 0.6 }); root.add(sky);
  // ground: bright lawns either side of the road; distant soft hills
  const grass = groundMat('grass', { base: 0x4a9a34, lite: 0x8cd05c, dry: 0xa8c060 }), L = 240;
  for (const [z0, z1] of [[-60, 6.7], [17.3, 70]]) { const m = new THREE.Mesh(wplane(L, z1 - z0, 4, [0, (z0 + z1) / 2]), grass); m.position.set(0, -0.04, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); }
  { const far = new THREE.Mesh(wplane(700, 700, 8, [0, 0]), grass); far.position.set(0, -0.08, 0); far.receiveShadow = true; root.add(far); root.add(hills({ ring: 190, count: 18, seed: 5, color: 0x6aaa4a, far: 0xa8c4dc, hMin: 14, hMax: 30 })); }
  root.add(roadSection({ x0: -120, x1: 120, zc: 12, w: 6.6, day: true }));
  // houses (pastel paint, curtains, window boxes, coloured doors)
  const kinds = ['siding', 'stucco', 'siding', 'stucco', 'brick'];
  const mk = (x, side, i) => { const rr = rng(seed * 31 + i * 7 + (side === 's' ? 100 : 0)); const pick = (a) => a[Math.floor(rr() * a.length)]; const kind = pick(kinds);
    const h = townHouse({ w: 8.2 + rr() * 1.6, d: 8 + rr() * 2, floors: rr() < 0.65 ? 2 : 1, seed: seed + i * 3 + (side === 's' ? 50 : 0), kind, color: kind === 'brick' ? 0xd8886a : pick(PASTEL), roofC: pick(ROOFS), trim: 0xfffaf0, doorC: pick(DOORS), day: true, shutterC: pick(SHUT), boxC: pick(BOX), curtainC: pick([0xfff4e0, 0xffe0e8, 0xe4f0ff, 0xfff0c0]), chimney: rr() < 0.6, shutters: rr() < 0.7 });
    h.position.set(x, 0, side === 'n' ? 0 : 24); if (side === 's') h.rotation.y = Math.PI; root.add(h); ups.push(h.userData.update); return h; };
  let i = 0; for (const x of [-98, -84, -70, -56, -42, -28, -14, 14, 28, 42, 56, 70, 84, 98]) mk(x, 'n', i++);
  for (const x of [-91, -77, -63, -49, -35, -21, -7, 7, 21, 35, 49, 63, 77, 91]) mk(x, 's', i++);
  if (hero) { const h = heroHouse({ interior: heroInterior, mood: 'normal', tvOn: false }); root.add(h.obj); ups.push(h.update); Object.assign(anchors, h.anchors); }
  // yards: white picket fences, hedges, flower beds, mailboxes
  const northX = [-98, -84, -70, -56, -42, -28, -14, 14, 28, 42, 56, 70, 84, 98], southX = [-91, -77, -63, -49, -35, -21, -7, 7, 21, 35, 49, 63, 77, 91];
  for (const x of northX) { const f = fence(7.5, 0.95, { day: true, seed: Math.abs(x) + 2 }); f.position.set(x, 0, 6.2); root.add(f); if (r() < 0.6) { const hd = hedge(3.2, 0.9, Math.abs(x), 0x3a8a34); hd.position.set(x + 3.9, 0, 5.2); root.add(hd); } }
  for (const x of southX) { const f = fence(7.5, 0.95, { day: true, seed: Math.abs(x) + 9 }); f.position.set(x, 0, 17.8); root.add(f); if (r() < 0.5) { const hd = hedge(3.0, 0.9, Math.abs(x) + 3, 0x3a8a34); hd.position.set(x - 3.6, 0, 19.0); root.add(hd); } }
  const heroYard = (x, z) => (Math.abs(x) < 2.4 && z < 3.4) || (Math.abs(x) < 5.8 && z > -9.8 && z < 0.6) || (x > -6.2 && x < 6.2 && z > 0.6 && z < 3.0 && Math.abs(x) < 2.4);
  const gf = grassField({ area: [-50, -12, 50, 6.4], count: 6500, h: 0.3, seed: 3, color: 0x3c8a2c, tip: 0x9ad860, avoid: (x, z) => heroYard(x, z) }); root.add(gf);
  const gf2 = grassField({ area: [-50, 17.6, 50, 24], count: 3500, h: 0.3, seed: 4, color: 0x3c8a2c, tip: 0x9ad860 }); root.add(gf2);
  // flower beds under the hero house + borders along the north fences, and across the road
  root.add(flowers({ area: [-4.9, 1.0, -2.0, 2.2], count: 160, seed: 3, h: 0.34 }), flowers({ area: [2.0, 1.0, 4.9, 2.2], count: 160, seed: 4, h: 0.34 }));
  for (const [a, b] of [[-50, 0], [0, 50]]) root.add(flowers({ area: [a + 1, 4.6, b - 1, 5.6], count: 220, seed: 8 + (a + 50) / 10, h: 0.3, avoid: (x, z) => Math.abs(x) < 3 }));
  root.add(flowers({ area: [-40, 18.4, 40, 19.4], count: 260, seed: 12, h: 0.3 }));
  for (const [x, z, c] of [[-4.6, 2.9, 0xff7aa8], [4.6, 2.9, 0xffd23a], [-7.5, 5.0, 0xc070e8], [7.5, 5.0, 0xff9a3a]]) { const b = dayBush(0.55, Math.abs(x) * 7 + 3, 'fresh', c); b.position.set(x, 0, z); root.add(b); }
  // leafy street trees along both verges
  const kindsT = ['fresh', 'green', 'blossom', 'fresh', 'green'];
  [[-17, 7.4, 6], [-45, 7.4, 7], [27, 7.4, 6.6], [47, 7.4, 6], [-63, 7.4, 7.2], [11, 7.4, 6.4], [-31, 16.6, 6.5], [-3, 16.7, 7.2], [19, 16.6, 6.8], [57, 16.6, 6.2], [-77, 16.6, 6.6], [36, 16.6, 7]].forEach(([x, z, s], k) => { const t = leafyTree({ h: s, seed: Math.abs(x) + 5, kind: kindsT[k % kindsT.length], crown: 1.05 }); t.position.set(x, 0, z); t.rotation.y = k; root.add(t); });
  // day lamps (green iron, unlit) every 28 m, a few cars in real paint, power lines
  for (let x = -98; x <= 98; x += 28) { const l = dayLamp({ h: 4.4 }); l.position.set(x + 6, 0, 8.0); root.add(l); }
  for (let x = -84; x <= 98; x += 28) { const l = dayLamp({ h: 4.4 }); l.position.set(x + 6, 0, 16.2); root.add(l); }
  [[-22, 10.6, 0, 0xe04a3a], [31, 13.8, Math.PI, 0x2a7ad8], [-61, 10.7, 0, 0xf0c030], [10.5, 14.0, Math.PI, 0xf4f4f0], [-66, 13.8, Math.PI, 0x2aa070]].forEach(([x, z, ry, c]) => { const car = parkedCar(c, 'sedan', true); car.position.set(x, 0, z); car.rotation.y = ry + Math.PI / 2; root.add(car); });
  for (const x of [-30, -12, 22, 40]) { const lb = letterbox(); lb.position.set(x + 2.6, 0, 6.5); root.add(lb); }
  // R6 townsfolk: neighbours chatting, a mum + kid, a jogger, a friend waving at the hero's gate, kids skipping, a shopkeeper with a basket
  if (people) root.add(folk([
    { who: 'friend', pos: [3.9, 0, 5.0], ry: 3.5, act: 'wave', t0: 0.4 },
    { who: 'mum', pos: [-18, 0, 7.6], ry: 1.2, act: 'chat', t0: 0.1 }, { who: 'neighbour', pos: [-16.7, 0, 7.4], ry: -1.9, act: 'chat', t0: 1.3 },
    { who: 'mum', act: 'walk', path: [[-40, 16.5], [-12, 16.5]], speed: 1.0, t0: 3 }, { who: 'kid', act: 'skip', path: [[-39, 16.9], [-11, 16.9]], speed: 1.0, t0: 3.4 },
    { who: 'dad', act: 'chat', pos: [-37, 0, 7.5], ry: 1.2, t0: 0.5 }, { who: 'woman', act: 'chat', pos: [-35.8, 0, 7.6], ry: -1.9, t0: 1.1 }, { who: 'kid', act: 'skip', path: [[-33, 8.2], [-26, 8.2]], speed: 0.9, t0: 0 },
    { who: 'jogger', act: 'jog', path: [[-44, 7.9], [6, 7.9]], speed: 2.4, t0: 0 },
    { who: 'woman', act: 'carry', path: [[14, 7.6], [40, 7.6]], speed: 0.95, t0: 2 }, { who: 'grandma', pos: [25, 0, 16.4], ry: 2.9, act: 'wave', t0: 0.9 },
    { who: 'dad', pos: [-3.5, 0, 3.7], ry: 3.14, act: 'water', t0: 0, prop: 'can' }, { who: 'kid', act: 'skip', path: [[2.6, 4.4], [6.2, 4.4]], speed: 0.8, t0: 1 },
    { who: 'farmer', act: 'walk', path: [[18, 16.5], [60, 16.5]], speed: 1.2, t0: 4 },
  ]));
  root.add(powerLines({ pts: [-84, -56, -28, 0, 28, 56, 84].map((x) => [x + 2, 9.2]), h: 7.6, sag: 0.8, seed: 3 }));
  castAll(root, true, true);
  const all = updatesOf(root); for (const f of ups) if (!all.includes(f)) all.push(f);
  const update = (t, cam) => { updateFlora(t); for (const u of all) u(t, cam); };
  const cams = {
    down_street: { pos: [-47, 1.75, 12.4], target: [20, 3.2, 8], fov: 58, keyDist: 26 },
    across_road: { pos: [-6, 1.7, 15.6], target: [-2, 3.4, 2], fov: 62, keyDist: 26 },
    lamp_up: { pos: [-9, 1.2, 11.2], target: [6, 4.6, 8], fov: 70, keyDist: 26 },
    sidewalk_walk: { pos: [-14, 1.6, 7.6], target: [10, 1.9, 7.6], fov: 55, keyDist: 26 },
    from_porch: { pos: [0, 1.6, 2.0], target: [0, 2.0, 18], fov: 60, keyDist: 26 },
  };
  return { obj: root, anchors: { ...anchors, roadZ: 12 }, update, stage: STAGE_STREET_DAY, post: POST_STREET_DAY, cams, applyStage: (st) => { if (st) st.keyDir = SUN_DIR; } };
}
