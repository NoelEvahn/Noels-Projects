// Pack monsters_c: The Colossus, The Collector, The Scarecrow King, The Moth Saint.
import * as THREE from 'three';
import { surface, lightCone, fogCards, halo, NIGHT, GRADE } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { rng } from '/lib/util.js';
import { makeColossus, COLOSSUS_POSES } from '../monsters/colossus.js';
import { makeCollector, COLLECTOR_POSES } from '../monsters/collector.js';

export const ITEMS = [];

const BIG = { ...NIGHT.moon, keyI: 3.4, hemiI: 0.9, fillI: 0.9, rimI: 2.6, env: 0.3, groundR: 320, fog: [0x141b2c, 55, 320], shadow: { extent: 38, size: 2048 } };
const POST = { ...GRADE.moon, vignette: 0.5, grain: 0.05 };
const hero = (x, z, ry, act = 'idle', t = 0, preset = R6_PRESETS.hero) => { const ch = makeR6(preset); ch.root.position.set(x, 0, z); ch.root.rotation.y = ry; ch.act(act, t); return ch; };

// ---- shared set dressing
function road(g, size = 160, rep = 50) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), surface('asphalt', { repeat: [rep, rep] })); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.receiveShadow = true; g.add(m); }
function village(g, seed, { rMin = 24, rMax = 80, n = 22, skip = null } = {}) {
  const r = rng(seed), roof = surface('brick', { repeat: [4, 3], color: 0x4a2a22, dark: 0x1e0e0c }), wall = surface('plaster', { repeat: [3, 2], color: 0x8a8272, dark: 0x4a4438 });
  const win = new THREE.MeshStandardMaterial({ color: 0x0a0806, emissive: 0xffb050, emissiveIntensity: 1.6, toneMapped: false }), dead = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.3 });
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = rMin + r() * (rMax - rMin), x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (skip && skip(x, z)) continue;
    const w = 8 + r() * 6, dp = 7 + r() * 5, h = 5.5 + r() * 4, house = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), wall); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; house.add(body);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, dp) * 0.62, 3.6 + r() * 1.5, 4), roof); rf.position.y = h + 1.9; rf.rotation.y = Math.PI / 4 + (w > dp ? 0 : 0); rf.scale.set(w / Math.hypot(w, dp) * 1.4, 1, dp / Math.hypot(w, dp) * 1.4); rf.castShadow = true; house.add(rf);
    for (let k = 0; k < 4; k++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.8), r() < 0.35 ? win : dead); wn.position.set(-w / 2 + 1.6 + k * ((w - 3.2) / 3), h * 0.55, dp / 2 + 0.02); house.add(wn); }
    house.position.set(x, 0, z); house.rotation.y = a + Math.PI + (r() - 0.5) * 0.6; g.add(house);
  }
}
function lampPost(g, x, z, color = 0xffc070) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 8), surface('rust', { size: 128 })); p.position.set(x, 3.5, z); g.add(p); const h = halo(color, 3.2, 1.3); h.position.set(x, 7.2, z); g.add(h); }

// =====================================================================  THE COLOSSUS
const colossusScene = (poseName, tFn, withHero) => () => {
  const g = new THREE.Group(); road(g); village(g, 7, { skip: (x, z) => Math.hypot(x, z) < 26 || (z > 22 && Math.abs(x) < 45) });
  lampPost(g, 11, 14); lampPost(g, -13, 22);
  const c = makeColossus({ seed: 21 }); g.add(c.root);
  let ch = null; if (withHero) { ch = hero(-2.2, 15.5, 0.35, 'frozen'); g.add(ch.root); }
  const fog = fogCards({ count: 22, area: [120, 90], y: [0.5, 4], size: 22, opacity: 0.22, seed: 3 }); g.add(fog);
  return { g, c, ch, fog };
};
ITEMS.push({ id: 'monsters_c_colossus_hero', cat: 'monsters_c', title: 'The Colossus', note: 'makeColossus() ~30 m stone golem of the dead, loom pose', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene()(); return { obj: g, cam: { pos: [-28, 5, 58], target: [0, 16.5, 0], fov: 36, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.loom(t)); c.update(t); fog.userData.update(t, cam); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_scale', cat: 'monsters_c', title: 'The Colossus, scale shot', note: 'R6 hero (1.95 m) at its feet', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene(null, null, true)(); return { obj: g, cam: { pos: [-3, 1.5, 30], target: [0, 11, 0], fov: 52, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.idle(t)); c.update(t); fog.userData.update(t, cam); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_face', cat: 'monsters_c', title: 'The Colossus, face', note: "the dad's face in the stone, jaw hanging open", stage: BIG, post: POST,
  build() { const { g, c } = colossusScene()(); return { obj: g, cam: { pos: [8, 21, 36], target: [0, 26.5, 0], fov: 36, keyDist: 28 }, update: (t) => { c.pose({ ...COLOSSUS_POSES.loom(t), lean: 0.12, hx: 0.1, jaw: 0.27 }); c.update(t); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_reach', cat: 'monsters_c', title: 'The Colossus, reach', note: 'reach pose; an R6 victim cowers in the road beneath the hand, lit by a streetlamp', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene()(); const v = hero(-9.2, 16.2, 0.45, 'cower'); v.pose({ ...R6_POSES.cower(0), head: [-0.55, 0.15, 0.06] }); v.setFace('terror'); g.add(v.root);
    lampPost(g, -13.5, 17.5, 0xffb868); const pl = new THREE.PointLight(0xffb070, 220, 30, 2); pl.position.set(-12.2, 6.2, 17.8); g.add(pl);
    const pf = new THREE.PointLight(0x8aa0d0, 90, 30, 2); pf.position.set(-6, 12, 16); g.add(pf);
    return { obj: g, cam: { pos: [-1.8, 0.85, 26.5], target: [-9.2, 6.4, 13.5], fov: 74, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.reach(t)); c.update(t); fog.userData.update(t, cam); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_walk', cat: 'monsters_c', title: 'The Colossus, walk', note: 'heavy walk cycle', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene()(); return { obj: g, cam: { pos: [44, 4, 40], target: [0, 14, 0], fov: 42, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.walk(t)); c.update(t); fog.userData.update(t, cam); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_punch', cat: 'monsters_c', title: 'The Colossus, punch', note: 'punch pose', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene()(); return { obj: g, cam: { pos: [44, 4, 40], target: [0, 14, 0], fov: 42, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.punch(t)); c.update(t); fog.userData.update(t, cam); } }; } });
ITEMS.push({ id: 'monsters_c_colossus_kneel', cat: 'monsters_c', title: 'The Colossus, kneel + grab', note: 'kneel pose', stage: BIG, post: POST,
  build() { const { g, c, fog } = colossusScene()(); return { obj: g, cam: { pos: [44, 4, 40], target: [0, 13, 0], fov: 42, keyDist: 28 }, update: (t, cam) => { c.pose(COLOSSUS_POSES.kneel(t)); c.update(t); fog.userData.update(t, cam); } }; } });

// =====================================================================  THE COLLECTOR
const ALLEY = { ...NIGHT.sodium, keyI: 2.3, hemiI: 0.55, fillI: 0.5, rimI: 2.0, env: 0.18, shadow: { extent: 9, size: 2048 }, fog: [0x1e140c, 8, 40] };
const POST_S = { ...GRADE.sodium, vignette: 0.55, grain: 0.05 };
function alley(g, { wallZ = -3.2, lamp = [3.2, 0, 1.5], brick = false } = {}) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(22, 12, 0.6), brick ? surface('brick', { repeat: [4, 2], color: 0x7a3a2a, dark: 0x2a100c, normalScale: 0.5 }) : surface('plaster', { repeat: [2, 1], color: 0x6a5446, dark: 0x2a1e16, normalScale: 0.3 })); wall.position.set(0, 6, wallZ); wall.receiveShadow = true; g.add(wall);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), surface('asphalt', { repeat: [14, 14] })); road.rotation.x = -Math.PI / 2; road.position.y = 0.01; road.receiveShadow = true; g.add(road);
  lampPost(g, lamp[0], lamp[2], 0xffa850); const pl = new THREE.PointLight(0xffa860, 50, 16, 2); pl.position.set(lamp[0], 6.4, lamp[2]); g.add(pl);
  const cone = lightCone({ length: 7, radius: 2.6, intensity: 0.45, color: 0xffb060 }); cone.position.set(lamp[0], 7.1, lamp[2]); g.add(cone);
  const fog = fogCards({ count: 22, area: [18, 10], y: [0.2, 3.2], size: 6, opacity: 0.2, color: 0xb09070, seed: 9 }); g.add(fog);
  return { cone, fog };
}
const collectorScene = (hz) => { const g = new THREE.Group(), env = alley(g), c = makeCollector({ seed: 77 }); g.add(c.root); return { g, c, env }; };
const colUpd = (c, env, poseFn) => (t, cam) => { c.pose(poseFn(t)); c.update(t); env.cone.userData.update(t); env.fog.userData.update(t, cam); };
ITEMS.push({ id: 'monsters_c_collector_hero', cat: 'monsters_c', title: 'The Collector', note: 'makeCollector() ~5 m, eight legs, coat of kids\' things, loom', stage: ALLEY, post: POST_S,
  build() { const { g, c, env } = collectorScene(); return { obj: g, cam: { pos: [-0.5, 3.0, 8.6], target: [0, 3.9, 0], fov: 38 }, update: colUpd(c, env, COLLECTOR_POSES.loom) }; } });
ITEMS.push({ id: 'monsters_c_collector_scale', cat: 'monsters_c', title: 'The Collector, scale shot', note: 'R6 hero (1.95 m) beneath it', stage: ALLEY, post: POST_S,
  build() { const { g, c, env } = collectorScene(); const ch = hero(1.3, 3.5, Math.PI + 0.3, 'frozen'); g.add(ch.root);
    return { obj: g, cam: { pos: [-3.4, 1.1, 10], target: [0.3, 2.3, 1.2], fov: 46 }, update: colUpd(c, env, COLLECTOR_POSES.idle) }; } });
ITEMS.push({ id: 'monsters_c_collector_face', cat: 'monsters_c', title: 'The Collector, face', note: 'pale face in the hood, too many eyes', stage: ALLEY, post: POST_S,
  build() { const { g, c, env } = collectorScene(); return { obj: g, cam: { pos: [0.7, 4.1, 3.5], target: [0, 4.55, 0.55], fov: 26 }, update: (t, cam) => { c.pose({ ...COLLECTOR_POSES.loom(t), hx: 0.2, lean: 0.3 }); c.update(t); env.fog.userData.update(t, cam); env.cone.userData.update(t); } }; } });
ITEMS.push({ id: 'monsters_c_collector_coat', cat: 'monsters_c', title: 'The Collector, coat', note: 'close on the coat: stitched backpacks, sneakers on laces and jackets taken from children', stage: ALLEY, post: POST_S,
  build() { const { g, c, env } = collectorScene(); return { obj: g, cam: { pos: [1.9, 2.5, 6.2], target: [0, 2.85, 0], fov: 38 }, update: colUpd(c, env, COLLECTOR_POSES.idle) }; } });
ITEMS.push({ id: 'monsters_c_collector_climb', cat: 'monsters_c', title: 'The Collector, climbWall', note: 'climbing a plaster wall, head cranked back toward us', stage: ALLEY, post: POST_S,
  build() { const g = new THREE.Group(), env = alley(g, { wallZ: 2.45, lamp: [-4, 0, -2] }), c = makeCollector({ seed: 77 }); c.root.position.set(0, 3.6, 0); g.add(c.root);
    const pl2 = new THREE.PointLight(0xffc080, 160, 16, 2); pl2.position.set(2.2, 5.2, -3.4); g.add(pl2); const pl3 = new THREE.PointLight(0x90a8d0, 60, 14, 2); pl3.position.set(-3, 8, -4); g.add(pl3);
    return { obj: g, cam: { pos: [-3.2, 3.2, -8.8], target: [0, 4.6, 0.5], fov: 46 }, update: colUpd(c, env, COLLECTOR_POSES.climbWall) }; } });
ITEMS.push({ id: 'monsters_c_collector_snatch', cat: 'monsters_c', title: 'The Collector, snatch', note: 'lunge and grab', stage: ALLEY, post: POST_S,
  build() { const { g, c, env } = collectorScene(); return { obj: g, cam: { pos: [6.5, 1.2, 9], target: [0, 2.2, 1.2], fov: 40 }, update: colUpd(c, env, COLLECTOR_POSES.snatch) }; } });

// (other monsters appended below)
