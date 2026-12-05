// A small DAYTIME village (the cheerful counterpart to the night town): cottages with thatch / tile roofs, a dirt lane, a village green with a well and
// market stalls, wooden fences, kitchen gardens, a windmill and golden fields, hills on the horizon, R6 villagers. Sunny, lively, tidy.
//   buildVillage(opts) -> { obj, anchors, update(t, cam), stage, post, cams, applyStage }      opts: { seed, people:true, figures:[{preset,pos,ry,act}] }
//   cams: lane, well, market, fields, windmill, scale.   Animates (closed-form in t): windmill sails, wind in grass/flowers/trees/wheat, well rope, bunting, villagers.
import * as THREE from 'three';
import { S, B, M, cylM, sphM, wplane, castAll, updatesOf, TAU, rng, shade, groundMat, gableRoof, shingleMat, grassField, SUN_DIR } from './kit.js';
import { leafyTree, flowers, dayBush, hills, updateFlora } from './flora.js';
import { folk } from './folk.js';
import { openBaseDay, finishDay, stall, bunting, bench, well, flowerPlanter, STAGE_DAY_OPEN, POST_DAY_OPEN } from './dayLoc.js';

export const STAGE_VILLAGE = { ...STAGE_DAY_OPEN, shadow: { extent: 22, size: 2048 } };
export const POST_VILLAGE = { ...POST_DAY_OPEN, saturation: 1.1 };
export const VILLAGE_CAMS = {
  lane: { pos: [-40, 1.7, 2.4], target: [4, 2.2, -4], fov: 60, keyDist: 30 },
  well: { pos: [14.6, 1.5, 3.4], target: [13.6, 1.5, -8.2], fov: 62, keyDist: 24 },
  market: { pos: [20, 1.6, 2.2], target: [14, 1.5, -10], fov: 62, keyDist: 24 },
  fields: { pos: [-10, 1.7, 18.6], target: [10, 2.2, 38], fov: 64, keyDist: 34 },
  windmill: { pos: [6, 1.4, 12.5], target: [22, 6.5, 20], fov: 56, keyDist: 34 },
  scale: { pos: [-6.5, 1.5, 2.6], target: [-2, 1.4, -6], fov: 56, keyDist: 24 },
};
const WALLS = [0xfaf2e2, 0xf6e4c2, 0xf0d2c4, 0xdcecd8, 0xe6e0f4, 0xfff4d8];
const DOORS = [0xd8402a, 0x2a6ac8, 0x2aa070, 0xf0a020, 0x8a3ab8];
const THATCH = { color: 0xe0c070, dark: 0xa88a40 };

// a cottage facing +z: whitewashed walls, dark timber frame, thatch or tile roof, chimney, door, shuttered windows with flower boxes
export function cottage({ w = 6.4, d = 5, h = 2.6, seed = 1, roof = 'thatch', wall = 0xfaf2e2, door = 0xd8402a, shut = 0x3a8a6a } = {}) {
  const g = new THREE.Group(), r = rng(seed), pl = S('plaster', { color: wall, dark: shade(wall, 0.85), stain: shade(wall, 0.8), size: 256 }), tb = S('wood', { color: 0x6a4a30, dark: 0x3a2818, size: 128 });
  B(g, [w + 0.2, 0.35, d + 0.2], [0, 0.1, -d / 2], S('stone', { color: 0xb0aaa0, dark: 0x7a746a, size: 128 }), { tile: 2, cast: false });
  B(g, [w, h, d], [0, h / 2 + 0.2, -d / 2], pl, { tile: 3 });
  for (const sx of [-1, 1]) B(g, [0.14, h, 0.14], [sx * (w / 2 - 0.02), h / 2 + 0.2, 0.0], tb, { tile: 1, cast: false });
  B(g, [w + 0.04, 0.14, 0.12], [0, h + 0.15, 0.0], tb, { tile: 1, cast: false }); B(g, [w + 0.04, 0.12, 0.12], [0, 1.1, 0.0], tb, { tile: 1, cast: false });
  const rm = roof === 'thatch' ? S('wood', { ...THATCH, size: 128, repeat: [2, 2] }) : shingleMat({ base: 0xb8603a });
  g.add(gableRoof({ x0: -w / 2, x1: w / 2, z0: 0, z1: -d, y0: h + 0.2, rise: roof === 'thatch' ? 2.0 : 1.7, over: 0.55, mat: rm, gable: pl, trimMat: roof === 'thatch' ? rm : tb, t: roof === 'thatch' ? 0.28 : 0.12 }));
  const ch = new THREE.Group(); ch.position.set(w * 0.25, h + 0.2, -d * 0.55); g.add(ch); B(ch, [0.7, 2.3, 0.7], [0, 1.0, 0], S('brick', { color: 0xc8785a, dark: 0x8a4a38, mortar: 0xe0d8c8, period: 2, size: 256 }), { tile: 2 }); B(ch, [0.85, 0.12, 0.85], [0, 2.2, 0], S('stone', { color: 0xc8c4ba, size: 64 }), { tile: 1 });
  // door
  const dm = S('plaster', { color: door, dark: shade(door, 0.7), stain: shade(door, 0.8), size: 128 }); B(g, [0.95, 1.9, 0.08], [-w * 0.18, 1.15, 0.03], dm, { tile: 1 }); B(g, [1.15, 0.1, 0.14], [-w * 0.18, 2.12, 0.04], tb, { tile: 1, cast: false });
  sphM(g, 0.04, new THREE.MeshStandardMaterial({ color: 0xffd23a, metalness: 0.6, roughness: 0.3 }), [-w * 0.18 + 0.32, 1.1, 0.1]); B(g, [1.3, 0.14, 0.7], [-w * 0.18, 0.18, 0.4], S('stone', { color: 0xb8b2a8, size: 64 }), { tile: 1, cast: false });
  // windows
  const glass = new THREE.MeshStandardMaterial({ color: 0xa8cff0, emissive: 0x6aa6e0, emissiveIntensity: 0.5, roughness: 0.15 }), sm = S('plaster', { color: shut, dark: shade(shut, 0.6), stain: shade(shut, 0.8), size: 64 });
  for (const wx of [w * 0.2, w * 0.38]) { if (wx > w / 2 - 0.5) continue; const x = wx; M(g, new THREE.PlaneGeometry(0.8, 0.9), glass, [x, 1.65, 0.02]); B(g, [0.06, 0.9, 0.04], [x, 1.65, 0.04], tb, { tile: 1, cast: false }); B(g, [0.8, 0.05, 0.04], [x, 1.7, 0.04], tb, { tile: 1, cast: false });
    for (const s of [-1, 1]) B(g, [0.38, 0.96, 0.05], [x + s * 0.6, 1.65, 0.06], sm, { tile: 1, cast: false }); B(g, [1.0, 0.14, 0.2], [x, 1.1, 0.14], S('wood', { color: 0xa8704a, size: 64 }), { tile: 1, cast: false });
    for (let q = 0; q < 5; q++) sphM(g, 0.07, new THREE.MeshStandardMaterial({ color: [0xff5a6a, 0xffd23a, 0xffffff, 0xc070e8, 0xff9a3a][q] }), [x - 0.36 + q * 0.18, 1.2 + r() * 0.04, 0.17], { w: 6, h: 5 }); }
  // west window
  M(g, new THREE.PlaneGeometry(0.8, 0.9), glass, [-w * 0.42, 1.65, 0.02]); B(g, [0.06, 0.9, 0.04], [-w * 0.42, 1.65, 0.04], tb, { tile: 1, cast: false });
  return g;
}
// post-and-rail fence along x (len m), centred
function railFence(len, h = 0.9, color = 0xb8844a) { const g = new THREE.Group(), wd = S('wood', { color, dark: shade(color, 0.6), size: 64 }); for (let x = -len / 2; x <= len / 2 + 0.01; x += 1.6) B(g, [0.1, h, 0.1], [x, h / 2, 0], wd, { tile: 1, cast: false }); for (const y of [h * 0.45, h * 0.85]) B(g, [len, 0.07, 0.05], [0, y, 0], wd, { tile: 1, cast: false }); return g; }
// kitchen garden: rows of leafy crops
function veg(area, seed = 1) { const g = new THREE.Group(), [x0, z0, x1, z1] = area; const m = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 1 }); B(g, [x1 - x0, 0.06, z1 - z0], [(x0 + x1) / 2, 0.03, (z0 + z1) / 2], m, { tile: 1, cast: false }); for (let z = z0 + 0.25; z < z1; z += 0.5) g.add(grassField({ area: [x0 + 0.1, z, x1 - 0.1, z + 0.04], count: 26, h: 0.28, w: 0.07, seed: seed + z * 7, color: 0x2e8a2a, tip: 0x78d048, y: 0.05 })); return g; }
function windmill() { const g = new THREE.Group(), wl = S('plaster', { color: 0xfaf4e6, dark: 0xd8d0c0, stain: 0xe8e0d0, size: 256 }), wd = S('wood', { color: 0xb8844a, dark: 0x6a4a28, size: 128 });
  M(g, new THREE.CylinderGeometry(2.0, 3.0, 9.0, 12), wl, [0, 4.5, 0], [0, 0, 0], { cast: true }); M(g, new THREE.ConeGeometry(2.6, 2.6, 12), new THREE.MeshStandardMaterial({ color: 0xc8603a, roughness: 0.8 }), [0, 10.3, 0], [0, 0, 0], { cast: true });
  B(g, [1.0, 2.0, 0.2], [0, 1.0, 2.9], S('plaster', { color: 0x2a6ac8, dark: 0x1a4a98, stain: 0x1a4a98, size: 64 }), { tile: 1 });
  const hub = new THREE.Group(); hub.position.set(0, 8.2, 2.5); g.add(hub); cylM(hub, 0.3, 0.3, 0.8, 10, wd, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
  const sails = new THREE.Group(); sails.position.z = 0.45; hub.add(sails);
  for (let k = 0; k < 4; k++) { const a = new THREE.Group(); a.rotation.z = k * Math.PI / 2; sails.add(a); B(a, [0.12, 7.6, 0.1], [0, 3.8, 0], wd, { tile: 1 }); const cl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5.4), new THREE.MeshStandardMaterial({ color: 0xfaf4e6, roughness: 0.9, side: THREE.DoubleSide })); cl.position.set(0.7, 4.4, 0.02); a.add(cl); for (let i = 1; i < 6; i++) B(a, [1.3, 0.05, 0.05], [0.7, 1.7 + i * 0.9, 0.04], wd, { tile: 1, cast: false }); }
  g.userData.update = (t) => { sails.rotation.z = -t * 0.35; }; return g; }

export function buildVillage(o = {}) {
  const { seed = 71, people = true, figures = [] } = o, { root, ups } = openBaseDay({ hillsOn: false }), r = rng(seed);
  root.add(hills({ ring: 150, count: 20, seed: 9, color: 0x6aaa4a, far: 0xa8c4dc, hMin: 12, hMax: 28 }));
  // village green + lane
  const lane = new THREE.Mesh(wplane(120, 4.6, 3, [0, 0]), groundMat('dirt', { base: 0x9a7a52, lite: 0xd2b47c })); lane.position.set(0, -0.02, 0); lane.receiveShadow = true; root.add(lane);
  const green = new THREE.Mesh(new THREE.CircleGeometry(11, 40), groundMat('grass', { base: 0x4aa034, lite: 0x92d85e, dry: 0xb0c868 })); green.rotation.x = -Math.PI / 2; green.position.set(14, 0.01, -9); green.receiveShadow = true; root.add(green);
  const path = new THREE.Mesh(wplane(2.2, 8, 3, [12, -4]), groundMat('dirt', { base: 0x9a7a52, lite: 0xd2b47c })); path.position.set(12, 0.015, -3.2); path.receiveShadow = true; root.add(path);
  // cottages: north side facing the lane, south side facing back
  const northX = [-34, -22, -10, 0.5], southX = [-30, -16, -3];
  northX.forEach((x, i) => { const c = cottage({ seed: i + 1, roof: i % 2 ? 'tile' : 'thatch', wall: WALLS[i % WALLS.length], door: DOORS[i % DOORS.length], shut: [0x3a8a6a, 0x3a6ac0, 0xd8603a, 0x8a4ab8][i % 4], w: 6 + (i % 3) * 0.5 }); c.position.set(x, 0, -6.2); root.add(c);
    const f = railFence(7.5, 0.9); f.position.set(x, 0, -2.6); root.add(f); root.add(flowers({ area: [x - 3.2, -4.6, x + 3.2, -3.0], count: 150, seed: i + 3, h: 0.32, avoid: (px, pz) => Math.abs(px - (x - 1.1)) < 0.9 && pz > -4.2 })); { const bsh = dayBush(0.5, i + 11, 'fresh', [0xff7aa8, 0xffd23a, 0xc070e8][i % 3]); bsh.position.set(x + 3.6, 0, -3.4); root.add(bsh); }
    const vg = veg([x + 1.2, -14, x + 5, -9.6], i * 3 + 1); root.add(vg); });
  southX.forEach((x, i) => { const c = cottage({ seed: i + 11, roof: i % 2 ? 'thatch' : 'tile', wall: WALLS[(i + 3) % WALLS.length], door: DOORS[(i + 2) % DOORS.length], shut: [0x2a9ab0, 0xd8603a, 0x3a8a6a][i % 3] }); c.position.set(x, 0, 11.6); c.rotation.y = Math.PI; root.add(c);
    const f = railFence(7.5, 0.9); f.position.set(x, 0, 7.4); root.add(f); root.add(flowers({ area: [x - 3.2, 7.8, x + 3.2, 9.4], count: 140, seed: i + 30, h: 0.32 })); });
  // green: well, stalls, bunting, tree, benches, planters
  const wl = well(); wl.position.set(13.5, 0, -8.2); root.add(wl); ups.push(wl.userData.update);
  const stalls = [[9, -4.2, 0.35, ['#e8483a', '#ffffff']], [18.4, -4.6, -0.4, ['#2a9ad8', '#ffffff']], [21, -10.5, -1.3, ['#ffb020', '#ffffff']], [6.2, -11, 1.3, ['#3aaa5a', '#ffffff']]];
  stalls.forEach(([x, z, ry, aw], k) => { const s = stall({ awning: aw, seed: k + 2, goods: [[0xe84a3a, 0xffc83a, 0x6ad06a], [0xffa030, 0x6ad06a, 0xc070e8], [0xffd23a, 0xe84a3a, 0xffa030], [0x6ad06a, 0xe84a3a, 0xffc83a]][k] }); s.position.set(x, 0, z); s.rotation.y = ry; root.add(s); });
  { const A = [[9, 3.2, -4.2], [18.4, 3.2, -4.6], [21, 3.2, -10.5], [6.2, 3.2, -11]]; [[0, 1], [1, 2], [3, 0]].forEach(([i, j], k) => { const b = bunting(A[i], A[j], { n: 14, sag: 0.9, seed: k + 4 }); root.add(b); ups.push(b.userData.update); }); }
  { const t = leafyTree({ h: 10, seed: 3, kind: 'fresh', crown: 1.2 }); t.position.set(15.5, 0, -14.5); root.add(t); const t2 = leafyTree({ h: 8, seed: 8, kind: 'blossom', crown: 1.1 }); t2.position.set(5, 0, -16); root.add(t2); }
  for (const [x, z, ry] of [[11, -12.4, 0.3], [17.4, -12.4, -0.3]]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = ry; root.add(b); }
  for (const [x, z] of [[11.6, -2.6], [16, -2.2]]) { const p = flowerPlanter({ r: 0.7, h: 0.5, seed: Math.abs(x) }); p.position.set(x, 0, z); root.add(p); }
  // lane-side trees + far cottages
  [[-42, 3.5, 7], [-26, 5.5, 8], [-6, 3.4, 7.5], [28, 3.3, 7], [32, -3.4, 8.2], [-38, -12, 9]].forEach(([x, z, h], k) => { const t = leafyTree({ h, seed: k + 50, kind: ['fresh', 'green', 'blossom'][k % 3], crown: 1.05 }); t.position.set(x, 0, z); t.rotation.y = k; root.add(t); });
  // fields: golden wheat strips, green crop rows, hay bales, windmill on the rise
  for (const [x0, x1, c0, c1] of [[-34, -6, 0xc8a030, 0xf2d868], [-4, 12, 0x3a8a2a, 0x88d048], [14, 38, 0xd0a838, 0xf6e070]]) { root.add(grassField({ area: [x0, 16, x1, 38], count: 15000, h: 0.9, w: 0.035, seed: x0 + 100, color: c0, tip: c1, wind: 1.4 })); }
  for (const [x, z] of [[-16, 15.2], [-12, 15.5], [3, 14.8], [25, 15.4]]) { const b = cylM(root, 0.7, 0.7, 1.1, 16, S('wood', { color: 0xe0c070, dark: 0xa88a40, size: 64 }), [x, 0.55, z], { rot: [0, 0, Math.PI / 2] }); b.rotation.set(0, 0, Math.PI / 2); }
  const wm = windmill(); wm.position.set(22, 0, 17); wm.rotation.y = 0.3; root.add(wm); ups.push(wm.userData.update);
  { const f = railFence(70, 1.0); f.position.set(0, 0, 14); root.add(f); }
  root.add(grassField({ area: [3, -20, 25, 2], count: 7000, h: 0.22, seed: 17, color: 0x3c9a2c, tip: 0xa8e068, avoid: (x, z) => Math.hypot(x - 13.5, z - 8.2 * -1) < 0 || (Math.abs(x - 12) < 1.3 && z > -7 && z < 1.5) }));
  root.add(flowers({ area: [3, -20, 25, 0], count: 320, seed: 19, h: 0.3, avoid: (x, z) => Math.hypot(x - 13.5, z + 8.2) < 1.8 || (Math.abs(x - 12) < 1.4 && z > -7) }));
  // villagers
  if (people) root.add(folk([
    { who: 'farmer', act: 'walk', path: [[-28, 1.0], [8, 1.0]], speed: 1.2, t0: 0 }, { who: 'grandma', pos: [16.6, 0, -5.0], ry: 0.8, act: 'chat', t0: 0.3 }, { who: 'neighbour', pos: [17.7, 0, -4.8], ry: -0.9, act: 'chat', t0: 1.4 },
    { who: 'shopkeeper', pos: [9, 0, -5.0], ry: 0.35 + Math.PI, act: 'wave', t0: 0.5 }, { who: 'baker', pos: [18.4, 0, -5.4], ry: -0.4 + Math.PI, act: 'idle', t0: 0.8 }, { who: 'woman', pos: [21, 0, -11.3], ry: -1.3 + Math.PI, act: 'idle', t0: 1.1 },
    { who: 'kid', act: 'skip', path: [[-14, 1.4], [6, 1.4]], speed: 1.1, t0: 0 }, { who: 'kid', act: 'skip', path: [[-13, 0.2], [7, 0.2]], speed: 1.0, t0: 0.7 }, { who: 'mum', act: 'carry', path: [[24, -1.2], [12, -2.2]], speed: 0.9, t0: 1 },
    { who: 'dad', pos: [-22, 0, -3.5], ry: 3.14, act: 'water', t0: 0, prop: 'can' }, { who: 'teen', pos: [-9.3, 0, -3.6], ry: 3.5, act: 'wave', t0: 0.4 }, { who: 'friend', pos: [3.4, 0, -1.6], ry: 2.2, act: 'wave', t0: 0.2 },
    { who: 'farmer', pos: [-4, 0, 17], ry: 2.5, act: 'sweep', t0: 0 }, { who: 'jogger', act: 'jog', path: [[-26, -0.9], [30, -0.9]], speed: 2.5, t0: 3 },
  ].concat(figures.map((f) => ({ who: f.preset ?? 'hero', pos: f.pos, ry: f.ry, act: f.act === 'frozen' ? 'idle' : f.act })))));
  return finishDay({ root, ups, anchors: { well: [13.5, 0, -8.2], windmill: [22, 0, 17], lane: [0, 0, 0] }, cams: VILLAGE_CAMS, stage: STAGE_VILLAGE, post: POST_VILLAGE });
}
