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
