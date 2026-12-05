// Night town street: houses with a few lit windows, sodium streetlamps (cone, flicker, moths, wet-road glints), wet asphalt with puddles, fog, power lines, far skyline + clock tower.
// buildStreet(opts) -> { obj, anchors, update(t, cam), stage, post, cams }.  Road runs along x at z=12; the hero's house (episode 1) stands at x=0 on the north side (z<0).
import * as THREE from 'three';
import { NIGHT, GRADE, fogCards, halo } from '../shaders.js';
import { MOON_DIR, S, M, B, wplane, nightSky, sodiumLamp, lightPool, groundMat, grassField, updatesOf, castAll, TAU, rng, shade, decay, flicker } from './kit.js';
import { roadSection, puddles, scatterPuddles, townHouse, fence, bins, parkedCar, powerLines, hedge, skylineBand, distantTower, letterbox, MAT } from './town.js';
import { bareTree, updateFlora } from './flora.js';
import { heroHouse } from './house.js';
import { rain } from '../fx/rain.js';
import { buildStreetDay, STAGE_STREET_DAY, POST_STREET_DAY } from './dayStreet.js';

export const STAGE_STREET = { sky: ['#04060e', '#1d2a45', '#0a1020'], fog: [0x182238, 14, 120], key: 0x9db4ff, keyI: 3.2, hemiI: 0.6, hemiSky: 0x5a70b0, hemiGround: 0x22201a, fillC: 0x4a5a90, fillI: 0.18, rimC: 0xa0c0ff, rimI: 0.6, ground: null, env: 0.1, shadow: { extent: 16, size: 2048 }, keyDir: MOON_DIR };
export const POST_STREET = { ...GRADE.moon, bloom: 1.0, threshold: 0.78, vignette: 0.5, grain: 0.05 };
const P = { x: 0, z: 12, w: 6.6 };   // road

// real lights follow the camera: N point lights hop between the nearest lamps each frame (cheap, always lit where it matters)
export function lampLightPool(lamps, N = 4, intensity = 55, color = 0xffa24a) {
  const g = new THREE.Group(), L = Array.from({ length: N }, () => { const l = new THREE.PointLight(color, intensity, 24, 1.7); g.add(l); return l; });
  const wp = new THREE.Vector3();
  g.userData.update = (t, cam) => { const c = cam ? cam.position : new THREE.Vector3(0, 2, 12); const k = (Math.abs(c.x) < 5.4 && c.z < 0.9 && c.z > -9.4) ? 0.06 : 1; const sorted = lamps.map((lp) => { lp.getWorldPosition(wp); const hp = lp.userData.headPos; return { lp, d: Math.hypot(wp.x + hp.x - c.x, wp.z + hp.z - c.z), x: wp.x + hp.x, y: hp.y, z: wp.z + hp.z }; }).sort((a, b) => a.d - b.d);
    L.forEach((l, i) => { const s = sorted[i]; if (!s) { l.intensity = 0; return; } l.position.set(s.x, s.y - 0.3, s.z); l.intensity = intensity * lamps[0].userData.fl(t, s.lp) * k; }); };
  return g;
}

export function buildStreet(o = {}) {
  if (o.mood === 'normal') return buildStreetDay(o);   // sunny, lively daytime version (sets/dayStreet.js)
  const { seed = 11, rainOn = false, hero = true, heroInterior = false, fogK = 1, lights = 4, stage = null } = o;
  const r = rng(seed), root = new THREE.Group(), anchors = {}, ups = [];
  const sky = nightSky({ moonDir: MOON_DIR }); root.add(sky);
  // ground
  const grass = groundMat('grass'), L = 240, gx = 0;
  for (const [z0, z1] of [[-60, 6.7], [17.3, 70]]) { const m = new THREE.Mesh(wplane(L, z1 - z0, 4, [gx, (z0 + z1) / 2]), grass); m.position.set(gx, -0.04, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); }
  root.add(roadSection({ x0: -120, x1: 120, zc: P.z, w: P.w }));
  root.add(puddles(scatterPuddles([-30, 9.5, 30, 14.8], 26, seed, 0.6, 2.4)));
  // houses
  const kinds = ['siding', 'brick', 'stucco', 'siding', 'brick'], cols = [0x6b7a78, 0x8a4a3a, 0x8c8470, 0x5b6a80, 0x7b3f35, 0x7d7a90, 0x6a7a62];
  const litN = new Set(['1-1', '0-0', '1-0']), litSpots = [[-28, 'n'], [14, 'n'], [35, 's'], [-7, 's']];
  const mk = (x, side, i) => { const rr = rng(seed * 31 + i * 7 + (side === 's' ? 100 : 0)); const lit = [], tv = []; const spot = litSpots.find((s) => s[0] === x && s[1] === side); if (spot) { lit.push('1-1'); if (rr() < 0.5) tv.push('0-0'); } else if (rr() < 0.12) lit.push('1-0');
    const h = townHouse({ w: 8.2 + rr() * 1.6, d: 8 + rr() * 2, floors: rr() < 0.65 ? 2 : 1, seed: seed + i * 3 + (side === 's' ? 50 : 0), kind: kinds[Math.floor(rr() * kinds.length)], color: cols[Math.floor(rr() * cols.length)], roofC: [0x30343b, 0x3a3030, 0x2a3036][Math.floor(rr() * 3)], lit, tv, porchLight: rr() < 0.3, chimney: rr() < 0.7, shutters: rr() < 0.5, doorC: [0x4a2a22, 0x23343a, 0x3a2036][Math.floor(rr() * 3)] });
    h.position.set(x, 0, side === 'n' ? 0 : 24); if (side === 's') h.rotation.y = Math.PI; root.add(h); ups.push(h.userData.update); return h; };
  let i = 0; for (const x of [-98, -84, -70, -56, -42, -28, -14, 14, 28, 42, 56, 70, 84, 98]) mk(x, 'n', i++);
  for (const x of [-91, -77, -63, -49, -35, -21, -7, 7, 21, 35, 49, 63, 77, 91]) mk(x, 's', i++);
  if (hero) { const h = heroHouse({ interior: heroInterior, stage, tvOn: o.tvOn }); root.add(h.obj); ups.push(h.update); Object.assign(anchors, h.anchors); }
  // yards: fences, hedges, bins, mailboxes, tufts
  for (const x of [-98, -84, -70, -56, -42, -28, -14, 14, 28, 42, 56, 70, 84, 98]) { const f = fence(7.5, 0.95, { seed: Math.abs(x) + 2 }); f.position.set(x, 0, 6.2); root.add(f); if (r() < 0.5) { const b = bins({ seed: Math.abs(x) }); b.position.set(x + 4.6, 0, 3.0); root.add(b); } if (r() < 0.5) { const h = hedge(3.2, 1.0, Math.abs(x)); h.position.set(x - 3, 0, 5.4); root.add(h); } }
  for (const x of [-91, -77, -63, -49, -35, -21, -7, 7, 21, 35, 49, 63, 77, 91]) { const f = fence(7.5, 0.95, { seed: Math.abs(x) + 9 }); f.position.set(x, 0, 17.8); root.add(f); if (r() < 0.5) { const b = bins({ seed: Math.abs(x) + 3 }); b.position.set(x - 4.2, 0, 20.5); root.add(b); } }
  const gf = grassField({ area: [-50, -12, 50, 6.4], count: 7000, h: 0.34, seed: 3, color: 0x1e3220, tip: 0x4a6638, avoid: (x, z) => (Math.abs(x) < 5.8 && z > -9.8 && z < 0.6) || (Math.abs(x) < 2.6 && z < 3.2) }); root.add(gf); ups.push(gf.userData.update);
  const gf2 = grassField({ area: [-50, 17.6, 50, 24], count: 4000, h: 0.34, seed: 4, color: 0x1e3220, tip: 0x4a6638 }); root.add(gf2); ups.push(gf2.userData.update);
  // trees on the verge
  for (const [x, z, s] of [[-17, 7.2, 5], [-45, 7.2, 6], [27, 7.2, 5.6], [47, 7.2, 5], [-63, 7.2, 6.5], [-31, 16.8, 5.5], [-3, 16.9, 6.5], [19, 16.8, 6], [57, 16.8, 5.2]]) { const t = bareTree({ h: s * 1.2, seed: Math.abs(x) + 5, spread: 0.7 }); t.position.set(x, 0, z); root.add(t); }
  // lamps: north verge every 28 m (arm toward road), south verge offset 14
  const lamps = [], fl = (t, lp) => flicker(t, { seed: lp.userData.seed, rate: 6, depth: 0.1, drop: 0.04, dropRate: 3, dropLen: 0.3 });
  const placeLamp = (x, z, dir, sd) => { const l = sodiumLamp({ h: 5.6, arm: 1.5, dir, seed: sd, light: 0, radius: 3.4, coneI: 0.55 }); l.position.set(x, 0, z); l.userData.seed = sd; l.userData.fl = fl; root.add(l); lamps.push(l); ups.push(l.userData.update); return l; };
  let ls = 1; for (let x = -98; x <= 98; x += 28) placeLamp(x + 6, 8.0, 0, ls++); for (let x = -84; x <= 98; x += 28) placeLamp(x + 6, 16.2, Math.PI, ls++);
  const pool = lampLightPool(lamps, lights, 60); root.add(pool); ups.push(pool.userData.update);
  // power lines along the north verge (behind the lamps), parked cars, far skyline + clock tower
  const pl = powerLines({ pts: [-84, -56, -28, 0, 28, 56, 84].map((x) => [x + 2, 9.2]), h: 7.6, sag: 0.8, seed: 3 }); root.add(pl); ups.push(pl.userData.update);
  const cars = [[-22, 10.6, 0, 0x3a4a60], [31, 13.8, Math.PI, 0x5a2a2a], [-61, 10.7, 0, 0x2a3a30], [10.5, 14.0, Math.PI, 0x4a4a52]]; cars.forEach(([x, z, ry, c], k) => { const car = parkedCar(c); car.position.set(x, 0, z); car.rotation.y = ry + Math.PI / 2; root.add(car); });
  const sk = skylineBand({ a: [-135, -60], b: [-135, 90], count: 30, seed: 4 }), sk2 = skylineBand({ a: [135, -60], b: [135, 90], count: 30, seed: 6 }), sk3 = skylineBand({ a: [-100, -75], b: [100, -75], count: 36, hMin: 9, hMax: 26, seed: 8 });
  root.add(sk, sk2, sk3); const tower = distantTower({ h: 40, w: 5.5 }); tower.position.set(-118, 0, 14); tower.rotation.y = -0.2; root.add(tower);
  // fog banks + drifting mist near the ground
  const fogs = fogCards({ count: 22, area: [90, 40], y: [0.3, 1.8], size: 11, opacity: 0.16 * fogK, color: 0x5a6d90, speed: 0.3, seed: 2 }); fogs.position.set(0, 0, 10); root.add(fogs); ups.push((t, cam) => fogs.userData.update(t, cam));
  const rn = rain({ area: [30, 30], height: 14, count: 3200, ripples: { rect: [-20, 8.8, 20, 15.2], y: 0.016, count: 300 }, intensity: rainOn ? 1 : 0 }); rn.visible = rainOn; root.add(rn); ups.push((t, cam) => rn.userData.update(t, cam));
  castAll(root, true, true);
  const all = updatesOf(root); for (const f of ups) if (!all.includes(f)) all.push(f);   // heroHouse.update (lamp dimming, room fills) is not a userData.update
  const update = (t, cam) => { updateFlora(t); sky.userData.update(t, cam); gf.userData.update(t); gf2.userData.update(t); for (const u of all) if (u !== sky.userData.update && u !== gf.userData.update && u !== gf2.userData.update) u(t, cam); };
  const cams = {
    down_street: { pos: [-47, 1.75, 12.4], target: [20, 3.2, 8], fov: 58, keyDist: 26 },
    across_road: { pos: [-6, 1.7, 15.6], target: [-2, 3.4, 2], fov: 62, keyDist: 26 },
    lamp_up: { pos: [-9, 1.2, 11.2], target: [6, 4.6, 8], fov: 70, keyDist: 26 },
    sidewalk_walk: { pos: [-14, 1.6, 7.6], target: [10, 1.9, 7.6], fov: 55, keyDist: 26 },
    from_porch: { pos: [0, 1.6, 2.0], target: [0, 2.0, 18], fov: 60, keyDist: 26 },
  };
  return { obj: root, anchors: { ...anchors, roadZ: P.z, lamps: lamps.map((l) => l.position.clone()) }, update, stage: STAGE_STREET, post: POST_STREET, cams, groups: { lamps }, applyStage: (st) => applyStage(st) };
}
export { MOON_DIR };
export function applyStage(st) { if (!st) return; st.keyDir = STAGE_STREET.keyDir; }
