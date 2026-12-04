// Pack monsters_c: The Colossus, The Collector, The Scarecrow King, The Moth Saint.
import * as THREE from 'three';
import { surface, lightCone, fogCards, halo, NIGHT, GRADE } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { rng, clamp } from '/lib/util.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeColossus, COLOSSUS_POSES } from '../monsters/colossus.js';
import { makeCollector, COLLECTOR_POSES } from '../monsters/collector.js';
import { makeScarecrow, SCARECROW_POSES } from '../monsters/scarecrow.js';
import { makeMothSaint, MOTH_POSES } from '../monsters/moth_saint.js';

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

// =====================================================================  THE SCARECROW KING
const FIELD = { ...NIGHT.moon, keyI: 2.2, hemiI: 0.7, fillI: 0.7, rimI: 2.4, env: 0.3, groundR: 200, fog: [0x1a2030, 18, 120], shadow: { extent: 16, size: 2048 } };
const POST_F = { ...GRADE.moon, vignette: 0.5, grain: 0.05 };
// corn: instanced stalks (one tapered stem + crossed leaf cards), rows with a gap where the monster stands
function cornfield(g, { radius = 26, gap = 2.6, seed = 5, lane = null } = {}) {
  const r = rng(seed), geos = [];
  const stem = new THREE.CylinderGeometry(0.018, 0.035, 2.5, 5); stem.translate(0, 1.25, 0); geos.push(stem);
  for (let i = 0; i < 7; i++) { const lf = new THREE.PlaneGeometry(0.12, 0.95, 1, 3), p = lf.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.475; p.setZ(k, -0.35 * (y / 0.95) ** 2 * 0.95); p.setY(k, y); p.setX(k, p.getX(k) * (1.5 - 1.4 * y / 0.95)); }
    lf.rotateX(0.55 + r() * 0.3); lf.translate(0, 0.35 + i * 0.28, 0.02); lf.rotateY(i * 2.4); geos.push(lf); }
  const geo = mergeGeometries(geos.map((q) => q.toNonIndexed()));
  const m = new THREE.MeshStandardMaterial({ color: 0x8a8a52, roughness: 0.9, side: THREE.DoubleSide });
  const spots = []; for (let x = -radius; x <= radius; x += 0.78) for (let z = -radius; z <= radius; z += 0.62) { const px = x + (r() - 0.5) * 0.3, pz = z + (r() - 0.5) * 0.3, d = Math.hypot(px, pz); if (d > radius || d < gap) continue; if (lane) { let skip = false; for (const [lx, lz] of (Array.isArray(lane[0]) ? lane : [lane])) { const t = clamp((px * lx + pz * lz) / (lx * lx + lz * lz), 0, 1.05), dd = Math.hypot(px - lx * t, pz - lz * t); if (dd < 2.2 + t * 2.5) skip = true; } if (skip) continue; } spots.push([px, pz]); }
  const im = new THREE.InstancedMesh(geo, m, spots.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  spots.forEach(([x, z], i) => { const sc = 0.85 + r() * 0.4; q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.12, r() * 6.28, (r() - 0.5) * 0.12)); M4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc, sc * (0.85 + r() * 0.3), sc)); im.setMatrixAt(i, M4); col.setHSL(0.14 + r() * 0.04, 0.16 + r() * 0.14, 0.17 + r() * 0.1); im.setColorAt(i, col); });
  im.receiveShadow = true; g.add(im);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), surface('asphalt', { repeat: [30, 30], color: 0x2a2418, dark: 0x0e0c08, normalScale: 0.4 })); ground.rotation.x = -Math.PI / 2; ground.position.y = 0.01; ground.receiveShadow = true; g.add(ground);
  const fog = fogCards({ count: 22, area: [60, 50], y: [0.4, 2.2], size: 16, opacity: 0.16, seed: 4, color: 0x8090a8 }); g.add(fog); return { fog };
}
const scarecrowScene = (opts = {}, lane = null) => { const g = new THREE.Group(), env = cornfield(g, { lane }), k = makeScarecrow({ seed: 13, ...opts }); g.add(k.root);
  const pl = new THREE.PointLight(0x7a92c8, 260, 46, 2); pl.position.set(-9, 7, 13); g.add(pl);
  const fl = new THREE.PointLight(0x9ab0e0, 150, 24, 2); fl.position.set(-3.5, 7.2, 6.5); g.add(fl); const fl2 = new THREE.PointLight(0x8aa0d0, 70, 14, 2); fl2.position.set(-2.5, 2.4, 6.5); g.add(fl2);                // cold front fill on the head and chest
  const bk = new THREE.PointLight(0xa8c0ff, 220, 30, 2); bk.position.set(5, 8, -7); g.add(bk); return { g, k, env }; };    // moon rim from behind: lifts the silhouette off the corn
const skUpd = (k, env, poseFn) => (t, cam) => { k.pose(poseFn(t)); k.update(t); env.fog.userData.update(t, cam); };
ITEMS.push({ id: 'monsters_c_scarecrow_hero', cat: 'monsters_c', title: 'The Scarecrow King', note: 'makeScarecrow() ~6.4 m burlap giant, sickle crown and fingers, crows in the chest, loom pose in the cornfield', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [-5.2, 12.4]); return { obj: g, cam: { pos: [-5.2, 1.0, 12.4], target: [0, 3.7, 0], fov: 44, keyDist: 14 }, update: skUpd(k, env, SCARECROW_POSES.loom) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_scale', cat: 'monsters_c', title: 'The Scarecrow King, scale shot', note: 'R6 hero (1.95 m) standing in the corn before it', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [[-7, 11.5], [4.6, 5.2]]); const h = hero(2.6, 2.9, Math.PI + 0.7, 'frozen'); g.add(h.root);
    return { obj: g, cam: { pos: [-7, 1.1, 11.5], target: [0.9, 3.0, 1.2], fov: 54, keyDist: 14 }, update: skUpd(k, env, SCARECROW_POSES.idle) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_face', cat: 'monsters_c', title: 'The Scarecrow King, face', note: 'burlap head, ember eyes, torn stitched mouth, crown of sickles', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene(); const lo = new THREE.PointLight(0x90a8d8, 28, 9, 2); lo.position.set(1.2, 3.6, 4.2); g.add(lo); return { obj: g, cam: { pos: [1.8, 5.2, 5.6], target: [0, 5.2, 0.4], fov: 32, keyDist: 6 }, update: skUpd(k, env, (t) => ({ ...SCARECROW_POSES.loom(t), lean: 0.22, hx: 0.05, jaw: 0.55 })) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_reach', cat: 'monsters_c', title: 'The Scarecrow King, reach', note: 'sickle fingers reaching down at someone cowering in the corn', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [-5.5, 11]); const v = hero(-1.0, 3.9, Math.PI - 0.3, 'cower'); g.add(v.root);
    return { obj: g, cam: { pos: [-5.5, 1.4, 9.5], target: [-0.8, 2.4, 2.6], fov: 52, keyDist: 14 }, update: skUpd(k, env, SCARECROW_POSES.reach) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_crows', cat: 'monsters_c', title: 'The Scarecrow King, crows', note: 'rise pose: the mouth tears open and the crows burst out of the chest', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [-5, 17]); return { obj: g, cam: { pos: [-6, 1.2, 15], target: [0, 7.5, 0], fov: 62, keyDist: 14 }, update: skUpd(k, env, (t) => SCARECROW_POSES.rise(t + 4.6)) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_chest', cat: 'monsters_c', title: 'The Scarecrow King, chest', note: 'close on the ripped chest and the crows living in it', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene(); return { obj: g, cam: { pos: [1.4, 3.3, 4.2], target: [0, 3.5, 0.2], fov: 34, keyDist: 6 }, update: skUpd(k, env, (t) => ({ ...SCARECROW_POSES.idle(t), peek: 1 })) }; } });


// =====================================================================  THE MOTH SAINT
const NAVE = { ...NIGHT.moon, keyI: 2.4, hemiI: 0.6, fillI: 0.6, rimI: 2.6, env: 0.25, groundR: 120, fog: [0x121a2a, 14, 90], shadow: { extent: 12, size: 2048 } };
const POST_M = { ...GRADE.moon, vignette: 0.5, grain: 0.05 };
const mothScene = ({ lamp = true } = {}) => { const g = new THREE.Group(); road(g, 120, 40); village(g, 11, { rMin: 28, rMax: 70, n: 14, skip: (x, z) => z > 18 && Math.abs(x) < 30 });
  const m = makeMothSaint({ seed: 31 }); g.add(m.root);
  const fog = fogCards({ count: 20, area: [40, 30], y: [0.2, 2.4], size: 9, opacity: 0.2, seed: 8, color: 0x8a9ab4 }); g.add(fog);
  const bk = new THREE.PointLight(0xa8c0ff, 160, 22, 2); bk.position.set(3, 6.5, -6); g.add(bk);                          // moon rim: separates the pale fur and wings from the dark
  let cone = null; if (lamp) { lampPost(g, -9, -4, 0xffc880); const pl = new THREE.PointLight(0xffb870, 90, 16, 2); pl.position.set(-9, 6.6, -3.6); g.add(pl); cone = lightCone({ length: 6.5, radius: 2.4, intensity: 0.4, color: 0xffc080 }); cone.position.set(-9, 7.1, -4); g.add(cone); }
  return { g, m, fog, cone }; };
const mothUpd = (S, poseFn) => (t, cam) => { S.m.pose(poseFn(t)); S.m.update(t); S.fog.userData.update(t, cam); if (S.cone) S.cone.userData.update(t); };
ITEMS.push({ id: 'monsters_c_moth_hero', cat: 'monsters_c', title: 'The Moth Saint', note: 'makeMothSaint() ~4.2 m hovering fur-robed saint: eye-spot moth wings, ring of baby teeth for a halo, feathered antennae, loom pose', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); return { obj: S.g, cam: { pos: [0.3, 1.3, 11.4], target: [0, 2.6, 0], fov: 46, keyDist: 10 }, update: mothUpd(S, MOTH_POSES.loom) }; } });
ITEMS.push({ id: 'monsters_c_moth_scale', cat: 'monsters_c', title: 'The Moth Saint, scale shot', note: 'R6 hero (1.95 m) on the road looking up at it', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); const h = hero(1.9, 3.0, Math.PI + 0.55, 'frozen'); S.g.add(h.root);
    return { obj: S.g, cam: { pos: [-3.2, 1.0, 12.5], target: [0.9, 2.4, 1.2], fov: 54, keyDist: 10 }, update: mothUpd(S, MOTH_POSES.idle) }; } });
ITEMS.push({ id: 'monsters_c_moth_face', cat: 'monsters_c', title: 'The Moth Saint, face', note: 'serene closed-eyed wax face, a smile full of baby teeth, antennae, the teeth halo behind', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); return { obj: S.g, cam: { pos: [0.9, 4.1, 3.6], target: [0, 4.15, 0.2], fov: 30, keyDist: 6 }, update: mothUpd(S, (t) => ({ ...MOTH_POSES.idle(t), hx: 0.22, hz: 0.12, jaw: 0.1 })) }; } });
ITEMS.push({ id: 'monsters_c_moth_reach', cat: 'monsters_c', title: 'The Moth Saint, reach', note: 'a long pale hand reaching down at someone frozen on the road', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); const v = hero(-0.8, 2.7, Math.PI - 0.4, 'cower'); S.g.add(v.root);
    return { obj: S.g, cam: { pos: [-4.4, 1.5, 8.4], target: [-0.6, 2.4, 1.6], fov: 50, keyDist: 10 }, update: mothUpd(S, MOTH_POSES.reach) }; } });
ITEMS.push({ id: 'monsters_c_moth_bless', cat: 'monsters_c', title: 'The Moth Saint, bless', note: 'signature: arms raised, eyes open on gold rings, proboscis unrolling from the smile', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); return { obj: S.g, cam: { pos: [3.6, 3.0, 7.0], target: [0, 3.1, 0.6], fov: 44, keyDist: 8 }, update: mothUpd(S, (t) => MOTH_POSES.bless(t + 3.8)) }; } });
ITEMS.push({ id: 'monsters_c_moth_wing', cat: 'monsters_c', title: 'The Moth Saint, wing', note: 'close on a hindwing: the staring eye spot, powdery scales, frayed edge', stage: NAVE, post: POST_M,
  build() { const S = mothScene({ lamp: false }); return { obj: S.g, cam: { pos: [3.6, 2.8, 5.2], target: [1.9, 2.4, -0.4], fov: 36, keyDist: 6 }, update: mothUpd(S, (t) => ({ ...MOTH_POSES.loom(t), wo: 1 })) }; } });
ITEMS.push({ id: 'monsters_c_moth_walk', cat: 'monsters_c', title: 'The Moth Saint, glide', note: 'walk pose: it does not walk, it glides forward, legs trailing, wings beating slowly', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); return { obj: S.g, cam: { pos: [7.5, 1.4, 9.5], target: [0, 2.4, 0], fov: 46, keyDist: 10 }, update: mothUpd(S, MOTH_POSES.walk) }; } });
ITEMS.push({ id: 'monsters_c_moth_grab', cat: 'monsters_c', title: 'The Moth Saint, grab', note: 'grab pose: long fingers sweep out and close', stage: NAVE, post: POST_M,
  build() { const S = mothScene(); return { obj: S.g, cam: { pos: [-5.5, 1.6, 8.0], target: [-0.4, 2.4, 1.2], fov: 50, keyDist: 10 }, update: mothUpd(S, (t) => MOTH_POSES.grab(t + 1.1)) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_walk', cat: 'monsters_c', title: 'The Scarecrow King, walk', note: 'walk cycle through the corn', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [-9, 12]); return { obj: g, cam: { pos: [-9, 1.2, 12], target: [0, 3.4, 0], fov: 46, keyDist: 14 }, update: skUpd(k, env, SCARECROW_POSES.walk) }; } });
ITEMS.push({ id: 'monsters_c_scarecrow_grab', cat: 'monsters_c', title: 'The Scarecrow King, grab', note: 'sickle hand sweeps down and closes', stage: FIELD, post: POST_F,
  build() { const { g, k, env } = scarecrowScene({}, [-7, 11]); return { obj: g, cam: { pos: [-7, 1.5, 11], target: [-0.5, 2.8, 1.5], fov: 52, keyDist: 14 }, update: skUpd(k, env, (t) => SCARECROW_POSES.grab(t + 1.0)) }; } });
