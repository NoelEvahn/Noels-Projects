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
const VDAY = { ...DAY.snow, ground: null, fog: [0xdbe7f4, 900, 4200], keyI: 1.7, hemiI: 0.75, env: 0.45, shadow: { size: 2048, extent: 80 } };
function iceWorld({ mood = 'normal', people = true, steamLift = 0, peaks = true } = {}) {
  const g = new THREE.Group(), v = buildIceVillage({ mood, people }); g.add(v.group);
  const steam = makeSteamSea({ y: -34, lift: steamLift, radius: 3000, color: mood === 'horror' ? 0xb89a98 : 0xf3f7ff, opacity: mood === 'horror' ? 0.8 : 0.62 }); g.add(steam);
  let mt = null; if (peaks) { mt = makeMountainRange({ peaks: 'ring', size: 4200, res: 300, baseY: -520, snowLine: 330, treeLine: 150, pines: 0, seed: 9 }); g.add(mt.group); }
  return { g, v, steam, update: (t, cam) => { v.update(t, cam); steam.userData.update(t, cam); } };
}
ITEMS.push({ id: 'ice_village_hero', cat: 'ice', title: 'Icy mountain village (day, hero)', note: 'lively sunny village on the peak: pits, benches, shrine, steam sea, peaks', stage: VDAY, post: GRADE.sunny,
  build({ stage }) {
    tune(stage, 80, 400); stage.keyDir = [-0.55, 0.7, 0.55];
    const w = iceWorld();
    return { obj: w.g, cam: { pos: [14, 15, 52], target: [0, 5, -22], fov: 60, keyDist: 120 }, update: w.update };
  } });
