import * as THREE from 'three';
import { NIGHT, GRADE, fogCards, lightCone, halo, surface } from '../shaders.js';
import { makeCharacter, PRESETS, POSES } from '/lib/character.js';
import { mk } from '../monsters/b_kit.js';
import { makeTimekeeper, TIMEKEEPER_POSES } from '../monsters/timekeeper.js';
import { makeEye, EYE_POSES } from '../monsters/eye.js';
import { makeWarden, WARDEN_POSES, makeWardenCage } from '../monsters/warden.js';

export const ITEMS = [];
const big = (st, ext = 24, far = 260, ground = 400) => ({ ...st, keyI: st.keyI * 2.6, hemiI: st.hemiI * 2.6, env: 0.7, rimI: st.rimI * 2.2, fillI: st.fillI * 2, shadow: { size: 2048, extent: ext }, groundR: ground, fog: [st.fog[0], 70, far] });
function tuneShadow(stage, ext = 24, far = 140) { const c = stage.key.shadow.camera; Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext, far }); c.updateProjectionMatrix(); }
const ground = (g, kind = 'concrete', size = 360, tile = 6, opt = { color: 0x4a4c52, dark: 0x1c1d22 }) => { const geo = new THREE.PlaneGeometry(size, size); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size, uv.getY(i) * size);
  const m = new THREE.Mesh(geo, mk(kind, { repeat: [1 / tile, 1 / tile], size: 256, rough: 0.7, ...opt })); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.receiveShadow = true; g.add(m); return m; };
// extra lights for giants: warm low front light + cold back rim
function lights(g, o = {}) { const w = new THREE.DirectionalLight(o.warm ?? 0xff9a50, o.wi ?? 1.3); w.position.set(...(o.wp ?? [18, 5, 40])); g.add(w); const c = new THREE.DirectionalLight(o.cold ?? 0x7fa0ff, o.ci ?? 2.2); c.position.set(...(o.cp ?? [-25, 30, -45])); g.add(c); return [w, c]; }
const withHero = (g, x, z, ry = 0, pose = 'idle') => { const ch = makeCharacter(PRESETS.hero); ch.root.position.set(x, 0, z); ch.root.rotation.y = ry; ch.pose(POSES[pose](0)); g.add(ch.root); return ch; };

ITEMS.push({ id: 'monsters_b_timekeeper_hero', cat: 'monsters_b', title: 'The Timekeeper (hero)', note: 'clock-faced colossus, 26 m', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 30);
    const g = new THREE.Group(); ground(g); lights(g);
    const tk = makeTimekeeper(); tk.pose(TIMEKEEPER_POSES.idle(0.6)); g.add(tk.root);
    const fog = fogCards({ count: 22, area: [60, 40], y: [0.5, 3], size: 14, opacity: 0.22, color: 0x7080a0 }); g.add(fog);
    return { obj: g, cam: { pos: [9, 1.4, 34], target: [0, 17.5, 0], fov: 58, keyDist: 50 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.idle(t)); tk.update(t, cam); fog.userData.update(t, cam); } };
  } });

ITEMS.push({ id: 'monsters_b_timekeeper_scale', cat: 'monsters_b', title: 'The Timekeeper (scale, with hero)', note: 'hero (1.4 m) at its foot', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 30);
    const g = new THREE.Group(); ground(g); lights(g);
    const tk = makeTimekeeper(); tk.pose(TIMEKEEPER_POSES.loom(0.6)); tk.root.position.z = -6; g.add(tk.root);
    const hero = withHero(g, -1.2, 5.5, 2.9, 'idle'); const lamp = lightCone({ length: 12, radius: 3, intensity: 0.5, color: 0xffcf90 }); lamp.position.set(1.5, 12, 7); g.add(lamp);
    const fog = fogCards({ count: 20, area: [50, 30], y: [0.3, 2], size: 10, opacity: 0.2, color: 0x7080a0 }); g.add(fog);
    return { obj: g, cam: { pos: [3.5, 1.1, 14], target: [0, 9.5, -6], fov: 62, keyDist: 50 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.loom(t)); tk.update(t, cam); lamp.userData.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_timekeeper_face', cat: 'monsters_b', title: 'The Timekeeper (face close-up)', note: 'cracked glass dial, ticking hands, jaw', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 14);
    const g = new THREE.Group(); lights(g, { wp: [8, 22, 30] });
    const tk = makeTimekeeper(); tk.pose(TIMEKEEPER_POSES.jawOpen(0.6, 0.8)); g.add(tk.root);
    return { obj: g, cam: { pos: [6, 22.5, 17], target: [0, 25.2, 0], fov: 46, keyDist: 30 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.jawOpen(t, 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4)))); tk.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_timekeeper_reach', cat: 'monsters_b', title: 'The Timekeeper (reach / grab over rooftops)', note: 'loom over a street, hand reaching down', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 30);
    const g = new THREE.Group(); ground(g); lights(g);
    const tk = makeTimekeeper(); tk.root.position.z = -10; g.add(tk.root);
    const fog = fogCards({ count: 20, area: [50, 30], y: [0.3, 2], size: 10, opacity: 0.2, color: 0x7080a0 }); g.add(fog);
    return { obj: g, cam: { pos: [-14, 3, 26], target: [0, 12, -10], fov: 56, keyDist: 50 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.grab(t)); tk.update(t, cam); fog.userData.update(t, cam); } };
  } });

// ---------------------------------------------------------------- Warden
const wardenScene = (stage, { pose = 'idle', locked = false, z = -1.5, hero = false, ext = 40 } = {}) => {
  tuneShadow(stage, ext, 200);
  const g = new THREE.Group(); const gr = ground(g); gr.position.y = 0.0;
  const cage = makeWardenCage({ locked }); g.add(cage.root);
  const wd = makeWarden(); wd.root.position.set(0, 0.5, z); g.add(wd.root);
  const fog = fogCards({ count: 26, area: [90, 60], y: [0.5, 4], size: 14, opacity: 0.18, color: 0x8090a8 }); g.add(fog);
  const lg = lights(g, { wi: 1.8, ci: 2.2, wp: [8, 20, 50], cp: [-25, 30, 40] });
  const k2 = new THREE.DirectionalLight(0xcfe0ff, 1.8); k2.position.set(-6, 35, 30); g.add(k2);
  return { g, cage, wd, fog };
};
const WARD = { ...NIGHT.moon, keyI: 1.2, hemiI: 0.35, env: 0.3, rimI: 2.5, fillI: 0.4, groundR: 400, fog: [0x141b2c, 60, 300], shadow: { size: 2048, extent: 40 } };
ITEMS.push({ id: 'monsters_b_warden_hero', cat: 'monsters_b', title: 'The Warden (hero)', note: 'cube-headed titan in its steel cage, floodlit', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true });
    return { obj: g, cam: { pos: [16, 5, 50], target: [0, 10, 0], fov: 52, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.idle(t)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_scale', cat: 'monsters_b', title: 'The Warden (scale, open lock, with hero)', note: 'hero at the gate; the padlock is open', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: false });
    const hero = withHero(g, 1.6, cage.frontZ + 6.5, Math.PI - 0.5, 'idle');
    return { obj: g, cam: { pos: [-3.5, 1.5, cage.frontZ + 14], target: [0.5, 7.5, cage.frontZ - 2], fov: 62, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.headTilt(t, 0.8)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_face', cat: 'monsters_b', title: 'The Warden (face close-up)', note: 'speaker grille, single red light', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true, z: -1 });
    return { obj: g, cam: { pos: [5, 12.4, cage.frontZ + 12], target: [0, 13.2, -1], fov: 40, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.headTilt(t, 0.7)); wd.update(t); cage.update(t); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_reach', cat: 'monsters_b', title: 'The Warden (reaching through the bars)', note: 'leans on the bars, arm through', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true, z: 1.2 });
    withHero(g, -4, cage.frontZ + 8, 0.4, 'shock');
    return { obj: g, cam: { pos: [-16, 2.4, cage.frontZ + 20], target: [0, 8, 4], fov: 55, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.reachThrough(t)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_lock', cat: 'monsters_b', title: 'The Warden cage: the open padlock', note: 'locked:false', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: false });
    withHero(g, 2.2, cage.frontZ + 3.2, Math.PI + 0.35, 'idle');
    return { obj: g, cam: { pos: [-1.8, 2.6, cage.frontZ + 9], target: [0.5, 3.6, cage.frontZ], fov: 46, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.idle(t)); wd.update(t); cage.update(t); } };
  } });
ITEMS.push({ id: 'monsters_b_dbg_warden', cat: 'dbg', title: 'dbg warden', stage: WARD, post: GRADE.moon,
  build({ stage }) { tuneShadow(stage, 30, 200); const g = new THREE.Group(); ground(g); lights(g, { wi: 1.6, ci: 2.4 }); const wd = makeWarden(); g.add(wd.root);
    return { obj: g, cam: { pos: [12, 2.5, 36], target: [0, 8.5, 0], fov: 56, keyDist: 50 }, update: (t) => { wd.pose(WARDEN_POSES.idle(t)); wd.update(t); } }; } });
ITEMS.push({ id: 'monsters_b_dbg_warden_face', cat: 'dbg', title: 'dbg warden face', stage: WARD, post: GRADE.moon,
  build({ stage }) { tuneShadow(stage, 30, 200); const g = new THREE.Group(); ground(g); lights(g, { wi: 1.6, ci: 2.4 }); const wd = makeWarden(); g.add(wd.root);
    return { obj: g, cam: { pos: [6, 12, 18], target: [0, 13.2, 0], fov: 42, keyDist: 50 }, update: (t) => { wd.pose(WARDEN_POSES.headTilt(t, 0.7)); wd.update(t); } }; } });

// ---------------------------------------------------------------- Eye
const EYESKY = { sky: ['#07060f', '#1c1a30', '#0c0a1a'], fog: [0x0c0a18, 400, 1800], key: 0x8fa0ff, keyI: 0.6, hemiI: 0.3, hemiSky: 0x5060a0, hemiGround: 0x14100c, fillC: 0x3a3a70, fillI: 0.3, rimC: 0xa090ff, rimI: 1.0, ground: 0x0e0e12, env: 0.25, groundR: 900, shadow: { size: 1024, extent: 60 } };
ITEMS.push({ id: 'monsters_b_eye_face', cat: 'monsters_b', title: 'The Eye (face close-up)', note: 'iris fibres, dilating pupil, cloud lids, lightning veins', stage: { ...EYESKY, ground: null }, post: { ...GRADE.moon, bloom: 1.0, vignette: 0.5 },
  build({ stage }) {
    const g = new THREE.Group(); const eye = makeEye(); g.add(eye.root);
    return { obj: g, cam: { pos: [-30, 20, 330], target: [0, 5, 0], fov: 44, keyDist: 60 }, update: (t, cam) => { eye.pose({ ...EYE_POSES.loom(t), lid: 0.28, dilate: 0.55 + 0.1 * Math.sin(t) , beam: 0 }); eye.update(t, cam); } };
  } });
