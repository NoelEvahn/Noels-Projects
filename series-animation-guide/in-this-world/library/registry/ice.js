import * as THREE from 'three';
import { DAY, NIGHT, GRADE } from '../shaders.js';
import { makeMountainRange, makeSteamSea, makeWorldBelow } from '../sets/mountains.js';

export const ITEMS = [];
const tune = (stage, ext = 200, far = 600) => { const c = stage.key.shadow.camera; Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext, far }); c.updateProjectionMatrix(); };
const SNOWDAY = { ...DAY.snow, ground: null, fog: [0xdbe7f4, 1500, 5200], shadow: { size: 2048, extent: 200 } };

ITEMS.push({ id: 'ice_mountains_day', cat: 'ice', title: 'Snowy mountain range (day)', note: 'ridged peaks, snow line, pine valley', stage: SNOWDAY, post: GRADE.snow,
  build({ stage }) {
    tune(stage, 600, 3000); stage.keyDir = [-0.75, 0.5, 0.5];
    const m = makeMountainRange({ peaks: 'range', size: 4200, res: 360, snowLine: 200, treeLine: 150 }); const g = new THREE.Group(); g.add(m.group);
    return { obj: g, cam: { pos: [0, 120, 900], target: [0, 330, -900], fov: 50, keyDist: 800 } };
  } });

// ---------------------------------------------------------------- village
import { buildIceVillage } from '../sets/ice_town.js';
const VDAY = { ...DAY.snow, ground: null, fog: [0xdbe7f4, 900, 4200], keyI: 2.3, hemiI: 0.85, env: 0.5, shadow: { size: 2048, extent: 80 } };
const ICE_PEAKS = [{ x: -700, z: -1000, R: 520, H: 900 }, { x: 150, z: -1500, R: 700, H: 1050 }, { x: 900, z: -900, R: 480, H: 840 }, { x: -1400, z: -300, R: 520, H: 760 }, { x: 1500, z: -100, R: 560, H: 800 }, { x: -1100, z: 900, R: 520, H: 780 }, { x: 1000, z: 1100, R: 520, H: 720 }, { x: -250, z: -700, R: 330, H: 700 }, { x: 560, z: -480, R: 260, H: 620 }, { x: -2000, z: -1400, R: 800, H: 1100 }, { x: 1900, z: -1300, R: 800, H: 1050 }, { x: 520, z: 1600, R: 480, H: 780 }, { x: -350, z: 1450, R: 420, H: 700 }, { x: 1400, z: 700, R: 400, H: 690 }];
function iceWorld({ mood = 'normal', people = true, steamLift = 0, peaks = true, below = false } = {}) {
  const g = new THREE.Group(), v = buildIceVillage({ mood, people }); g.add(v.group);
  const steam = makeSteamSea({ y: -34, lift: steamLift, radius: 3000, remnants: below ? 110 : 0, color: mood === 'horror' ? 0xb89a98 : 0xf3f7ff, opacity: mood === 'horror' ? 0.8 : 0.62 }); g.add(steam);
  let mt = null; if (peaks) { mt = makeMountainRange({ peaks: ICE_PEAKS, size: 4600, res: 320, baseY: -520, snowLine: 330, treeLine: 150, pines: 0, seed: 9 }); g.add(mt.group); }
  if (below) { const wb = makeWorldBelow({ mood, baseY: -900 }); g.add(wb); }
  return { g, v, steam, update: (t, cam) => { v.update(t, cam); steam.userData.update(t, cam); } };
}
ITEMS.push({ id: 'ice_village_hero', cat: 'ice', title: 'Icy mountain village (day, hero)', note: 'lively sunny village on the peak: pits, benches, shrine, steam sea, peaks', stage: VDAY, post: GRADE.sunny,
  build({ stage }) {
    tune(stage, 80, 400); stage.keyDir = [-0.55, 0.7, 0.55];
    const w = iceWorld();
    return { obj: w.g, cam: { pos: [-2, 2.6, 24], target: [10, 4.6, -16], fov: 62, keyDist: 120 }, update: w.update };
  } });
const villageShot = (id, title, note, cam, o = {}) => ITEMS.push({ id, cat: 'ice', title, note, stage: { ...VDAY, ...(o.stage ?? {}) }, post: o.post ?? GRADE.sunny,
  build({ stage }) { tune(stage, o.ext ?? 40, 300); stage.keyDir = o.keyDir ?? [-0.5, 0.75, 0.5]; const w = iceWorld({ mood: o.mood ?? 'normal', steamLift: o.lift ?? 0 }); return { obj: w.g, cam: { ...cam, keyDist: 80 }, update: (t, c) => w.update(t + (o.t0 ?? 0), c) }; } });
villageShot('ice_village_pit', 'Ice-digging pit (day)', 'stepped pit, diggers swinging pickaxes, ladder, hoist, sleds', { pos: [-10, 7, 22], target: [-27, -1, 8], fov: 58 });
villageShot('ice_village_benches', "Collectors' benches (day)", 'shaping ice blocks into balls; crates of finished balls', { pos: [-1, 3, 17], target: [-2, 1.3, 5], fov: 50 });
villageShot('ice_village_shrine', 'The drop-hole shrine (day)', 'droppers carry balls up the chute and into the hole', { pos: [10, 3.2, 12], target: [16, 1.5, -5], fov: 55 });

// ---------------------------------------------------------------- bunker hatch + machinery hall
import { makeBunkerHatch, buildMachineryHall } from '../sets/ice_town.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { surface } from '../shaders.js';
const heroAt = (g, x, y, z, ry, pose, t = 0, tweak = {}, face = 'neutral') => { const h = makeR6(R6_PRESETS.hero); h.root.position.set(x, y, z); h.root.rotation.y = ry; h.pose({ ...R6_POSES[pose](t), ...tweak }); h.setFace(face); g.add(h.root); return h; };
const HALL = { sky: ['#0a0c10', '#14181e'], fog: [0x151920, 30, 120], key: 0x8090b0, keyI: 0.35, hemiI: 0.5, hemiSky: 0x607090, hemiGround: 0x2a2620, fillC: 0x4a6a9a, fillI: 0.3, rimC: 0x8aa0c0, rimI: 0.4, ground: null, env: 0.22, shadow: { size: 1024, extent: 40 } };
const HALLGRADE = { tint: [1.04, 1.0, 0.94], saturation: 1.0, contrast: 1.1, lift: [0.004, 0.005, 0.01], bloom: 0.8, vignette: 0.4 };
function hallItem(id, title, note, cam, o = {}) {
  ITEMS.push({ id, cat: 'ice', title, note, stage: { ...HALL, ...(o.horror ? { hemiSky: 0x804050, fillC: 0x803040 } : {}) }, post: o.horror ? { ...HALLGRADE, tint: [1.15, 0.9, 0.88] } : HALLGRADE,
    build({ stage }) { tune(stage, 40, 160); stage.keyDir = [0.2, 0.9, 0.5]; const h = buildMachineryHall({ mood: o.horror ? 'horror' : 'normal', jam: o.jam ?? 0, jamAt: o.jamAt ?? null }); const g = new THREE.Group(); g.add(h.group);
      if (o.hero) o.hero(g, h);
      return { obj: g, cam: { ...cam, keyDist: 40 }, update: (t, c) => h.update(t + (o.t0 ?? 0), c) }; } });
}
hallItem('ice_hall_wide', 'Machinery hall (wide)', 'ice balls ride the conveyor into the crusher; the heat mat glows', { pos: [-29, 2.4, 6.5], target: [-2, 2.6, -0.5], fov: 66 });
hallItem('ice_hall_crusher', 'The crusher (toothed rollers)', 'balls tumble into the hopper and are crushed', { pos: [-8.5, 3.2, 9], target: [1.9, 2.8, 0], fov: 54 });
hallItem('ice_hall_mat', 'The heat mat and steam vents', 'slush melts into steam on the glowing mat', { pos: [8, 3.6, 10.5], target: [11, 1.2, 0], fov: 58 });
hallItem('ice_hall_jam', 'The jam (hero wedges the crusher)', 'bar between the rollers, belt queued up, warning light', { pos: [3.8, 2.4, 11.5], target: [-0.2, 2.9, 0], fov: 58 }, { jam: 1, t0: 1.0,
  hero: (g, h) => { heroAt(g, 0.9, 0, 6.4, 2.9, 'reach', 0.5, { armR: [1.55, 0, 0.1], armL: [0.9, 0, 0.1] }, 'scared'); } });
hallItem('ice_hall_horror', 'Machinery hall (horror, red alarm)', 'emergency lamps, dark steam', { pos: [-29, 2.4, 6.5], target: [-2, 2.6, -0.5], fov: 66 }, { horror: true });
const PI = Math.PI;

const BUNK = { ...DAY.snow, ground: null, fog: [0xdbe7f4, 150, 1500], keyI: 2.3, hemiI: 0.85, env: 0.5, shadow: { size: 2048, extent: 24 } };
function bunkerScene(open, mood = 'normal') {
  const g = new THREE.Group(), bk = makeBunkerHatch({ open, mood }); g.add(bk.group);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: mood === 'horror' ? 0x8a8aa0 : 0xbccde2, roughness: 0.9 })); ground.rotation.x = -PI / 2; ground.position.y = 0.0; ground.receiveShadow = true; g.add(ground);
  const rk = surface('stone', { repeat: [1, 1], size: 256, color: 0xc4beb2, dark: 0x7a7468, seed: 30 });
  for (const [x, z, s] of [[-18, -16, 5], [19, -18, 6], [-30, -8, 4], [31, -10, 5], [0, -34, 14], [-9, 6, 2.4]]) { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), rk); const p = r.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.22 * Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2.3) * Math.cos(p.getZ(i) * 2.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } r.geometry.computeVertexNormals(); r.scale.set(s * 1.1, s * 0.8, s); r.position.set(x, s * 0.25, z); r.castShadow = true; r.receiveShadow = true; g.add(r); const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshStandardMaterial({ color: 0xdde8f4, roughness: 0.9 })); cap.scale.set(s * 1.0, s * 0.26, s * 0.85); cap.position.set(x, s * 0.78, z); g.add(cap); }
  // a trail of footprints leading to the hatch
  const fp = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 8), new THREE.MeshBasicMaterial({ color: 0x8aa0c0 }), 30), m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0));
  for (let i = 0; i < 30; i++) { const z = 28 - i * 0.7, x = 10 - i * 0.2 + Math.sin(i) * 0.1 + (i % 2) * 0.35 - 0.17; m4.compose(new THREE.Vector3(x - 8 + i * 0.15, 0.03, z), q, new THREE.Vector3(1, 1.7, 1)); fp.setMatrixAt(i, m4); } g.add(fp);
  return { g, bk };
}
ITEMS.push({ id: 'ice_bunker_hatch', cat: 'ice', title: 'Bunker hatch (shut, day)', note: 'concrete bunker half buried in snow, steel hatch, hazard stripes, steaming pipe', stage: BUNK, post: GRADE.sunny,
  build({ stage }) { tune(stage, 24, 200); stage.keyDir = [-0.6, 0.65, 0.55]; const { g, bk } = bunkerScene(0); heroAt(g, 3.0, 2.75, 2.6, PI - 0.6, 'idle', 0, {}, 'scared'); return { obj: g, cam: { pos: [-4, 8.2, 11], target: [1.4, 3.0, 0.8], fov: 50, keyDist: 50 }, update: (t) => bk.update(t) }; } });
ITEMS.push({ id: 'ice_bunker_open', cat: 'ice', title: 'Bunker hatch (open)', note: 'lid swung up, stair shaft glowing cold; hero peers down', stage: BUNK, post: GRADE.sunny,
  build({ stage }) { tune(stage, 24, 200); stage.keyDir = [-0.6, 0.65, 0.55]; const { g, bk } = bunkerScene(1); heroAt(g, 0.2, 2.5, 2.7, PI + 0.15, 'idle', 0, { lean: [0.45, 0, 0], head: [0.4, 0, 0] }, 'scared'); return { obj: g, cam: { pos: [3.5, 9.5, 7.5], target: [0, 2.2, 0.2], fov: 48, keyDist: 50 }, update: (t) => bk.update(t) }; } });

// ---------------------------------------------------------------- steam sea, world below, night, horror
import { makeCreatureSwarm } from '../sets/mountains.js';
const RIMDIR = [0.17, 0.985];
const rimAt = (w, back = 0) => { let r = 30; while (r < 70 && w.v.heightAt(RIMDIR[0] * r, RIMDIR[1] * r) > -0.5) r += 0.25; r -= 2.2 + back; return { x: RIMDIR[0] * r, z: RIMDIR[1] * r, y: w.v.heightAt(RIMDIR[0] * r, RIMDIR[1] * r), r }; };
const rimHero = (g, w, pose = 'idle', face = 'neutral', tweak = {}) => { const p = rimAt(w); return heroAt(g, p.x, p.y, p.z, Math.atan2(RIMDIR[0], RIMDIR[1]) + 0.5, pose, 0, tweak, face); };
const rimCam = (w, dy, tgt, fov, tx = 150) => { const p = rimAt(w, 8.5); return { pos: [p.x - 1.2, p.y + 2.7 + dy, p.z], target: [p.x + tx, tgt, p.z + 600], fov, keyDist: 100 }; };
ITEMS.push({ id: 'ice_steam_sea', cat: 'ice', title: 'The steam sea (day)', note: 'the cliff edge, the sea of steam hiding the world, peaks poking through', stage: VDAY, post: GRADE.sunny,
  build({ stage }) { tune(stage, 60, 300); stage.keyDir = [-0.55, 0.7, 0.55]; const w = iceWorld(); rimHero(w.g, w);
    return { obj: w.g, cam: rimCam(w, 2.2, -25, 62, 120), update: w.update }; } });
ITEMS.push({ id: 'ice_world_below', cat: 'ice', title: 'The world below (steam lifted)', note: 'the beautiful world: meadows, forests, lakes, villages, rainbow', stage: { ...VDAY, fog: [0xcfe2f4, 1500, 11000] }, post: GRADE.sunny,
  build({ stage }) { tune(stage, 60, 300); stage.keyDir = [-0.5, 0.75, 0.45]; const w = iceWorld({ steamLift: 1, peaks: false, below: true }); rimHero(w.g, w, 'idle', 'smile', { head: [0.25, 0, 0] });
    return { obj: w.g, cam: rimCam(w, 6, -260, 66, 230), update: w.update }; } });
const VNIGHT = { ...NIGHT.moon, fog: [0x141b2c, 400, 3200], keyI: 1.0, hemiI: 0.4, rimI: 1.6, shadow: { size: 2048, extent: 80 }, ground: null };
ITEMS.push({ id: 'ice_mountains_night', cat: 'ice', title: 'Snowy mountain range (night)', note: 'same range under the moon', stage: { ...NIGHT.moon, ground: null, fog: [0x141b2c, 1500, 5200], keyI: 1.1, hemiI: 0.45, shadow: { size: 2048, extent: 200 } }, post: GRADE.moon,
  build({ stage }) { tune(stage, 600, 3000); stage.keyDir = [-0.75, 0.5, 0.5]; const m = makeMountainRange({ peaks: 'range', size: 4200, res: 360, snowLine: 200, treeLine: 150 }); const g = new THREE.Group(); g.add(m.group);
    return { obj: g, cam: { pos: [0, 120, 900], target: [0, 330, -900], fov: 50, keyDist: 800 } }; } });
const HORRORSKY = { sky: ['#12060e', '#5a1c2a', '#d4602a'], fog: [0x5a2630, 300, 3200], key: 0xff7a58, keyI: 1.0, hemiI: 0.4, hemiSky: 0x9a506a, hemiGround: 0x2a1a20, fillC: 0x6a3050, fillI: 0.3, rimC: 0xff9a70, rimI: 1.2, ground: null, env: 0.22, keyPos: [-8, 5, 10], shadow: { size: 2048, extent: 80 } };
const HORRORGRADE = { tint: [1.14, 0.9, 0.9], saturation: 0.9, contrast: 1.12, bloom: 0.8, vignette: 0.5, grain: 0.04 };
ITEMS.push({ id: 'ice_village_horror', cat: 'ice', title: 'Icy mountain village (horror: the sky goes dark)', note: 'everyone stands still facing the hole, red sky, limp flags', stage: HORRORSKY, post: HORRORGRADE,
  build({ stage }) { tune(stage, 80, 400); stage.keyDir = [-0.7, 0.35, 0.6]; const w = iceWorld({ mood: 'horror' }); return { obj: w.g, cam: { pos: [-2, 2.6, 24], target: [10, 4.6, -16], fov: 62, keyDist: 120 }, update: w.update }; } });
ITEMS.push({ id: 'ice_cliff_swarm', cat: 'ice', title: 'They climb up the cliff (horror)', note: 'dark many-legged things pour over the rim into the village', stage: HORRORSKY, post: HORRORGRADE,
  build({ stage }) { tune(stage, 80, 400); stage.keyDir = [-0.5, 0.4, 0.8]; const w = iceWorld({ mood: 'horror' }); const sw = makeCreatureSwarm({ count: 220, from: [0, -70, 66], to: [0, 1.0, 49], spread: 56, scale: 1.1 }); w.g.add(sw);
    return { obj: w.g, cam: { pos: [2, 2.6, 16], target: [0, 4.0, 52], fov: 62, keyDist: 100 }, update: (t, c) => { w.update(t, c); sw.userData.update(t); } }; } });
