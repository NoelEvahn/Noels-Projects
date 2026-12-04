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
const ICE_PEAKS = [{ x: -700, z: -1000, R: 520, H: 900 }, { x: 150, z: -1500, R: 700, H: 1050 }, { x: 900, z: -900, R: 480, H: 840 }, { x: -1400, z: -300, R: 520, H: 760 }, { x: 1500, z: -100, R: 560, H: 800 }, { x: -1100, z: 900, R: 520, H: 780 }, { x: 1000, z: 1100, R: 520, H: 720 }, { x: -250, z: -700, R: 330, H: 700 }, { x: 560, z: -480, R: 260, H: 620 }, { x: -2000, z: -1400, R: 800, H: 1100 }, { x: 1900, z: -1300, R: 800, H: 1050 }];
function iceWorld({ mood = 'normal', people = true, steamLift = 0, peaks = true } = {}) {
  const g = new THREE.Group(), v = buildIceVillage({ mood, people }); g.add(v.group);
  const steam = makeSteamSea({ y: -34, lift: steamLift, radius: 3000, color: mood === 'horror' ? 0xb89a98 : 0xf3f7ff, opacity: mood === 'horror' ? 0.8 : 0.62 }); g.add(steam);
  let mt = null; if (peaks) { mt = makeMountainRange({ peaks: ICE_PEAKS, size: 4600, res: 320, baseY: -520, snowLine: 330, treeLine: 150, pines: 0, seed: 9 }); g.add(mt.group); }
  return { g, v, steam, update: (t, cam) => { v.update(t, cam); steam.userData.update(t, cam); } };
}
ITEMS.push({ id: 'ice_village_hero', cat: 'ice', title: 'Icy mountain village (day, hero)', note: 'lively sunny village on the peak: pits, benches, shrine, steam sea, peaks', stage: VDAY, post: GRADE.sunny,
  build({ stage }) {
    tune(stage, 80, 400); stage.keyDir = [-0.55, 0.7, 0.55];
    const w = iceWorld();
    return { obj: w.g, cam: { pos: [-16, 3.6, 42], target: [8, 6.5, -16], fov: 62, keyDist: 120 }, update: w.update };
  } });
const villageShot = (id, title, note, cam, o = {}) => ITEMS.push({ id, cat: 'ice', title, note, stage: { ...VDAY, ...(o.stage ?? {}) }, post: o.post ?? GRADE.sunny,
  build({ stage }) { tune(stage, o.ext ?? 40, 300); stage.keyDir = o.keyDir ?? [-0.5, 0.75, 0.5]; const w = iceWorld({ mood: o.mood ?? 'normal', steamLift: o.lift ?? 0 }); return { obj: w.g, cam: { ...cam, keyDist: 80 }, update: (t, c) => w.update(t + (o.t0 ?? 0), c) }; } });
villageShot('ice_village_pit', 'Ice-digging pit (day)', 'stepped pit, diggers swinging pickaxes, ladder, hoist, sleds', { pos: [-10, 7, 22], target: [-27, -1, 8], fov: 58 });
villageShot('ice_village_benches', "Collectors' benches (day)", 'shaping ice blocks into balls; crates of finished balls', { pos: [-1, 3, 17], target: [-2, 1.3, 5], fov: 50 });
villageShot('ice_village_shrine', 'The drop-hole shrine (day)', 'droppers carry balls up the chute and into the hole', { pos: [10, 3.2, 12], target: [16, 1.5, -5], fov: 55 });
