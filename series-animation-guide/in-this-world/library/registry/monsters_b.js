import * as THREE from 'three';
import { NIGHT, GRADE, fogCards, lightCone, halo, surface } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { mk, street } from '../monsters/b_kit.js';
import { makeTimekeeper, TIMEKEEPER_POSES } from '../monsters/timekeeper.js';
import { makeEye, EYE_POSES } from '../monsters/eye.js';
import { makeWarden, WARDEN_POSES, makeWardenCage } from '../monsters/warden.js';
import { makeLantern, LANTERN_POSES } from '../monsters/lantern.js';

export const ITEMS = [];
const big = (st, ext = 24, far = 260, ground = 400) => ({ ...st, keyI: st.keyI * 2.6, hemiI: st.hemiI * 2.6, env: 0.7, rimI: st.rimI * 2.2, fillI: st.fillI * 2, shadow: { size: 2048, extent: ext }, groundR: ground, fog: [st.fog[0], 70, far] });
function tuneShadow(stage, ext = 24, far = 140) { const c = stage.key.shadow.camera; Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext, far }); c.updateProjectionMatrix(); }
const ground = (g, kind = 'concrete', size = 360, tile = 6, opt = { color: 0x4a4c52, dark: 0x1c1d22 }) => { const geo = new THREE.PlaneGeometry(size, size); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size, uv.getY(i) * size);
  const m = new THREE.Mesh(geo, mk(kind, { repeat: [1 / tile, 1 / tile], size: 256, rough: 0.7, ...opt })); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.receiveShadow = true; g.add(m); return m; };
// extra lights for giants: warm low front light + cold back rim
function lights(g, o = {}) { const w = new THREE.DirectionalLight(o.warm ?? 0xff9a50, o.wi ?? 1.3); w.position.set(...(o.wp ?? [18, 5, 40])); g.add(w); const c = new THREE.DirectionalLight(o.cold ?? 0x7fa0ff, o.ci ?? 2.2); c.position.set(...(o.cp ?? [-25, 30, -45])); g.add(c); return [w, c]; }
const withHero = (g, x, z, ry = 0, pose = "idle", t = 0, y = 0, tweak = null) => { const ch = makeR6(R6_PRESETS.hero); ch.root.position.set(x, y, z); ch.root.rotation.y = ry; ch.pose({ ...R6_POSES[pose](t), ...(tweak ?? {}) }); ch.setFace({ idle: "neutral", frozen: "numb", cower: "terror", run: "scared", reach: "scared", scream: "scream" }[pose] ?? "neutral"); g.add(ch.root); return ch; };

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
    const hero = withHero(g, -1.0, 9, Math.PI + 0.35, 'frozen', 0, 0, { head: [-0.8, 0, 0] });
    const fog = fogCards({ count: 20, area: [50, 30], y: [0.3, 2], size: 10, opacity: 0.2, color: 0x7080a0 }); g.add(fog);
    return { obj: g, cam: { pos: [6, 1.5, 28], target: [0, 11.5, -6], fov: 64, keyDist: 60 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.loom(t)); tk.update(t, cam); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_timekeeper_face', cat: 'monsters_b', title: 'The Timekeeper (face close-up)', note: 'cracked glass dial, ticking hands, jaw', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 14);
    const g = new THREE.Group(); lights(g, { wp: [8, 22, 30] });
    const tk = makeTimekeeper(); tk.pose(TIMEKEEPER_POSES.jawOpen(0.6, 0.8)); g.add(tk.root);
    return { obj: g, cam: { pos: [6, 22.5, 17], target: [0, 25.2, 0], fov: 46, keyDist: 30 }, update: (t, cam) => { tk.pose(TIMEKEEPER_POSES.jawOpen(t, 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4)))); tk.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_timekeeper_reach', cat: 'monsters_b', title: 'The Timekeeper (reach / grab down a street)', note: 'houses in the foreground, the hand comes down into the street', stage: big(NIGHT.moon), post: GRADE.moon,
  build({ stage }) {
    tuneShadow(stage, 40, 200);
    const g = new THREE.Group(); const st = street({ seed: 7, z0: 30, z1: -110, road: 11 }); g.add(st); lights(g, { wp: [-14, 8, 40] });
    const tk = makeTimekeeper(); tk.root.position.set(3, 0, -24); tk.root.rotation.y = -0.62; g.add(tk.root);
    const fog = fogCards({ count: 22, area: [60, 90], y: [0.5, 3], size: 12, opacity: 0.2, color: 0x7080a0 }); fog.position.z = -30; g.add(fog);
    const pose = (t) => ({ ...TIMEKEEPER_POSES.grab(t), aRf: 1.28 + 0.03 * Math.sin(t * 1.3), aRe: 0.28, aRs: 0.02, wR: Math.PI * 0.5, gR: 0.08 + 0.08 * Math.sin(t * 2), lean: 0.62, aLf: 0.45, aLs: 0.3, gL: 0.4, hy: 0.62 });
    return { obj: g, cam: { pos: [2.5, 1.7, 21], target: [0, 11, -20], fov: 64, keyDist: 60 }, update: (t, cam) => { tk.pose(pose(t)); tk.update(t, cam); st.userData.update(t); fog.userData.update(t, cam); } };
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
ITEMS.push({ id: 'monsters_b_warden_hero', cat: 'monsters_b', title: 'The Warden (hero)', note: 'cube-headed titan pressed against the bars of its steel cage, floodlit', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true, z: 1.4 });
    return { obj: g, cam: { pos: [-20, 21, 48], target: [0, 9.2, 0], fov: 44, keyDist: 70 }, update: (t, cam) => { wd.pose(WARDEN_POSES.leanOnBars(t)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_scale', cat: 'monsters_b', title: 'The Warden (scale, open lock, with hero)', note: 'hero at the gate; the padlock is open', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: false });
    const hero = withHero(g, -1.4, cage.frontZ + 10, Math.PI + 0.45, 'frozen', 0, 0, { head: [-0.7, 0, 0] });
    return { obj: g, cam: { pos: [4.0, 1.5, cage.frontZ + 20], target: [-0.3, 6.4, cage.frontZ - 2], fov: 60, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.headTilt(t, 0.8)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_face', cat: 'monsters_b', title: 'The Warden (face close-up)', note: 'speaker grille, single red light', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true, z: -1 });
    return { obj: g, cam: { pos: [8, 18, cage.frontZ + 18], target: [0, 13.4, -1], fov: 34, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.headTilt(t, 0.7)); wd.update(t); cage.update(t); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_reach', cat: 'monsters_b', title: 'The Warden (reaching through the bars)', note: 'leans on the bars, arm through', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: true, z: 1.2 });
    withHero(g, -8.5, cage.frontZ + 13, Math.PI - 0.5, 'cower');
    return { obj: g, cam: { pos: [-16, 2.4, cage.frontZ + 20], target: [0, 8, 4], fov: 55, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.reachThrough(t)); wd.update(t); cage.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_warden_lock', cat: 'monsters_b', title: 'The Warden cage: the open padlock', note: 'locked:false', stage: WARD, post: GRADE.moon,
  build({ stage }) {
    const { g, cage, wd, fog } = wardenScene(stage, { locked: false });
    withHero(g, 2.2, cage.frontZ + 3.2, Math.PI + 0.35, 'idle');
    return { obj: g, cam: { pos: [-1.8, 2.6, cage.frontZ + 9], target: [0.5, 3.6, cage.frontZ], fov: 46, keyDist: 60 }, update: (t, cam) => { wd.pose(WARDEN_POSES.idle(t)); wd.update(t); cage.update(t); } };
  } });

// ---------------------------------------------------------------- Eye
const EYESKY = { sky: ['#07060f', '#1c1a30', '#0c0a1a'], fog: [0x0c0a18, 400, 1800], key: 0x8fa0ff, keyI: 0.6, hemiI: 0.3, hemiSky: 0x5060a0, hemiGround: 0x14100c, fillC: 0x3a3a70, fillI: 0.3, rimC: 0xa090ff, rimI: 1.0, ground: 0x0e0e12, env: 0.25, groundR: 900, shadow: { size: 1024, extent: 60 } };
const EYEGRADE = { tint: [1.03, 1.0, 1.04], saturation: 0.9, contrast: 1.12, lift: [0.0, 0.004, 0.01], bloom: 0.85, vignette: 0.5 };
ITEMS.push({ id: 'monsters_b_eye_face', cat: 'monsters_b', title: 'The Eye (face close-up)', note: 'iris fibres, dilating pupil, cloud lids, lightning veins', stage: { ...EYESKY, ground: null }, post: EYEGRADE,
  build({ stage }) {
    const g = new THREE.Group(); const eye = makeEye(); g.add(eye.root);
    return { obj: g, cam: { pos: [-30, 20, 330], target: [0, 5, 0], fov: 44, keyDist: 60 }, update: (t, cam) => { eye.pose({ ...EYE_POSES.loom(t), lid: 0.28, dilate: 0.55 + 0.1 * Math.sin(t) , beam: 0 }); eye.update(t, cam); } };
  } });

// ---- street-level Eye shots: the camera stands in a night street, the Eye hangs in the sky (root.lookAt aims its gaze, beamLength matches the distance)
const EYESTREET = { ...EYESKY, ground: null, fog: [0x0c0a18, 800, 2800], keyI: 1.0, rimI: 1.2 };
function eyeStreet({ eyeAt = [0, 340, -430], gazeAt = [0, 0, -40], beam = 0, beamWidth = 1, houses = {} } = {}) {
  const g = new THREE.Group(); const st = street({ seed: 5, z0: 40, z1: -170, road: 11, lit: 0.12, ...houses }); g.add(st);
  const ground2 = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), mk('asphalt', { repeat: [1 / 12, 1 / 12], size: 256, rough: 0.8, color: 0x2a2a30 })); ground2.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 1600)); ground2.rotation.x = -Math.PI / 2; ground2.position.y = -0.02; g.add(ground2);
  const dist = new THREE.Vector3(...eyeAt).distanceTo(new THREE.Vector3(...gazeAt));
  const eye = makeEye({ beamLength: dist - 110, beamWidth }); eye.root.position.set(...eyeAt); eye.root.lookAt(new THREE.Vector3(...gazeAt)); g.add(eye.root);
  const d = new THREE.DirectionalLight(0xa8b4ff, 1.3); d.position.set(...eyeAt); d.target.position.set(...gazeAt); g.add(d, d.target);   // cold light falling from the Eye
  return { g, eye, st, dist };
}
ITEMS.push({ id: 'monsters_b_eye_street', cat: 'monsters_b', title: 'The Eye (street level, looking up past the houses)', note: 'hero shot: the Eye hangs over the end of the street', stage: EYESTREET, post: EYEGRADE,
  build() {
    const { g, eye, st } = eyeStreet({ beam: 0 });
    return { obj: g, cam: { pos: [0, 1.7, 30], target: [0, 105, -380], fov: 62, keyDist: 60 }, update: (t, cam) => { eye.pose({ ...EYE_POSES.stare(t), lid: 0.1, dilate: 0.6, beam: 0 }); eye.update(t, cam); st.userData.update(t); } };
  } });
ITEMS.push({ id: 'monsters_b_eye_scale', cat: 'monsters_b', title: 'The Eye (scale, with hero)', note: 'hero in the street staring up; the Eye is ~300 m across', stage: EYESTREET, post: EYEGRADE,
  build() {
    const { g, eye, st } = eyeStreet({ eyeAt: [10, 300, -330], gazeAt: [0, 0, -10] });
    const hero = withHero(g, 2.4, 2.5, 0.15, 'frozen', 0, 0, { head: [-0.95, 0, 0], armL: [0.1, 0, 0.3], armR: [0.1, 0, 0.3] });
    return { obj: g, cam: { pos: [3.4, 1.5, 17], target: [4, 48, -120], fov: 60, keyDist: 60 }, update: (t, cam) => { eye.pose({ ...EYE_POSES.loom(t), beam: 0 }); eye.update(t, cam); st.userData.update(t); } };
  } });
ITEMS.push({ id: 'monsters_b_eye_beam', cat: 'monsters_b', title: 'The Eye (the beam: pulled into the sky)', note: 'it saw something move; the shoes stay on the road', stage: EYESTREET, post: { ...EYEGRADE, bloom: 1.05 },
  build() {
    const { g, eye, st } = eyeStreet({ eyeAt: [0, 300, -250], gazeAt: [0, 0, -26], beamWidth: 0.2 });
    const shoeM = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.7 });
    for (const [x, z, ry] of [[-0.5, -24.5, 0.4], [0.4, -26.2, 1.9]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.42), shoeM); s.position.set(x, 0.1, z); s.rotation.y = ry; s.castShadow = true; g.add(s); }
    const hero = makeR6(R6_PRESETS.hero); hero.setFace('scream'); g.add(hero.root);
    return { obj: g, cam: { pos: [-4, 1.6, 8], target: [0, 24, -100], fov: 60, keyDist: 60 }, update: (t, cam) => {
      eye.pose({ ...EYE_POSES.grab(t), dilate: 0.12 }); eye.update(t, cam); st.userData.update(t);
      const u = Math.min(1, t / 3), rise = 7 + 150 * u * u; hero.root.position.set(0.1 * Math.sin(t * 2), rise, -25.4); hero.root.rotation.y = 0.4 + t * 0.35; hero.pose({ ...R6_POSES.scream(t), body: { rx: 0.1 * Math.sin(t * 2.3), rz: 0.2 * Math.sin(t * 1.7) } });
    } };
  } });

// ---------------------------------------------------------------- Lantern (month of winter dark: its eyes are the only light)
const LANT = { ...NIGHT.moon, keyI: 0.3, hemiI: 0.1, env: 0.08, rimI: 0.9, fillI: 0.12, groundR: 400, fog: [0x0a0c14, 50, 260], shadow: { size: 2048, extent: 45 } };
const snow = (g) => ground(g, 'plaster', 400, 8, { color: 0xaab4c8, dark: 0x3a4254 });
const lanternScene = (stage, { dim = 0, face = 0, ext = 45, snowy = true, fogOn = true, light = 1, halo = 1 } = {}) => {
  tuneShadow(stage, ext, 220);
  const g = new THREE.Group(); if (snowy) snow(g);
  const ln = makeLantern({ dim, face, light, halo }); g.add(ln.root);
  const fog = fogCards({ count: 26, area: [90, 70], y: [0.5, 5], size: 16, opacity: 0.2, color: dim > 0.5 ? 0x4a5060 : 0x806a60 }); if (fogOn) g.add(fog);
  return { g, ln, fog };
};
ITEMS.push({ id: 'monsters_b_lantern_hero', cat: 'monsters_b', title: 'The Lantern (hero)', note: '20 m fur mountain, furnace-slit eyes the only light in the dark', stage: LANT, post: { ...GRADE.sodium, bloom: 1.1, vignette: 0.45 },
  build({ stage }) {
    const { g, ln, fog } = lanternScene(stage);
    return { obj: g, cam: { pos: [17, 4, 46], target: [0, 10.5, 2], fov: 46, keyDist: 60 }, update: (t, cam) => { ln.pose(LANTERN_POSES.idle(t)); ln.update(t, cam); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_lantern_scale', cat: 'monsters_b', title: 'The Lantern (scale, with hero)', note: 'hero in the snow, lit by its eyes, throwing a long shadow', stage: LANT, post: { ...GRADE.sodium, bloom: 1.1, vignette: 0.45 },
  build({ stage }) {
    const { g, ln, fog } = lanternScene(stage);
    withHero(g, 0.4, 19, Math.PI - 0.8, 'frozen', 0, 0, { head: [-0.5, 0, 0] });
    const hl = new THREE.PointLight(0xffa060, 9, 40, 1.4); hl.position.set(1.0, 2.2, 14); g.add(hl);      // the creature's light falling on him
    return { obj: g, cam: { pos: [5.6, 1.5, 26.5], target: [-1.5, 8.5, 6], fov: 60, keyDist: 60 }, update: (t, cam) => { ln.pose(LANTERN_POSES.lookDown(t)); ln.update(t, cam); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_lantern_face', cat: 'monsters_b', title: 'The Lantern (face close-up)', note: 'furnace slits under a singed brow, embers rising', stage: LANT, post: { ...GRADE.sodium, bloom: 1.2, vignette: 0.5 },
  build({ stage }) {
    const { g, ln, fog } = lanternScene(stage, { ext: 20, fogOn: false, light: 0.3, halo: 0.3 });
    return { obj: g, cam: { pos: [3, 12.6, 22], target: [0, 12.8, 10], fov: 40, keyDist: 30 }, update: (t, cam) => { ln.pose(LANTERN_POSES.blaze(t)); ln.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_lantern_reach', cat: 'monsters_b', title: 'The Lantern (reach over the street)', note: 'the hand comes down between the houses', stage: LANT, post: { ...GRADE.sodium, bloom: 1.1, vignette: 0.45 },
  build({ stage }) {
    tuneShadow(stage, 50, 220);
    const g = new THREE.Group(); const st = street({ seed: 11, z0: 30, z1: -80, road: 11, lit: 0.05 }); g.add(st);
    const ln = makeLantern({ light: 0.6 }); ln.root.position.set(0, 0, -34); g.add(ln.root);
    const hl = new THREE.PointLight(0xff9a58, 120, 70, 1.3); hl.position.set(-5, 12, -14); g.add(hl);        // front light so the reaching hand is not a silhouette
    const fog = fogCards({ count: 22, area: [60, 90], y: [0.5, 4], size: 14, opacity: 0.16, color: 0x806a60 }); fog.position.z = -20; g.add(fog);
    return { obj: g, cam: { pos: [1.5, 1.7, 22], target: [0, 9, -24], fov: 66, keyDist: 60 }, update: (t, cam) => { ln.pose(LANTERN_POSES.reach(t)); ln.update(t, cam); st.userData.update(t); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_lantern_dim', cat: 'monsters_b', title: 'The Lantern (dim: banked embers)', note: 'dim = 0.9: the eyes are low red coals, lids heavy', stage: { ...LANT, keyI: 0.35 }, post: { ...GRADE.sodium, bloom: 1.0, vignette: 0.5 },
  build({ stage }) {
    const { g, ln, fog } = lanternScene(stage, { dim: 0.9 });
    return { obj: g, cam: { pos: [-20, 4.5, 56], target: [0, 10.5, 0], fov: 46, keyDist: 60 }, update: (t, cam) => { ln.pose(LANTERN_POSES.dimOut(t, 0.9)); ln.update(t, cam); fog.userData.update(t, cam); } };
  } });
ITEMS.push({ id: 'monsters_b_lantern_pupils', cat: 'monsters_b', title: "The Lantern (the twist: Grandma's face in its pupils)", note: 'face: 1 -> round pupils showing her face', stage: LANT, post: { ...GRADE.sodium, bloom: 1.1, vignette: 0.5 },
  build({ stage }) {
    const { g, ln } = lanternScene(stage, { face: 1, ext: 20, fogOn: false, light: 0.3, halo: 0.35 });
    return { obj: g, cam: { pos: [1.5, 12.9, 27], target: [0, 12.9, 10], fov: 36, keyDist: 30 }, update: (t, cam) => { ln.pose({ ...LANTERN_POSES.idle(t), face: 1, lid: 0 }); ln.update(t, cam); } };
  } });
