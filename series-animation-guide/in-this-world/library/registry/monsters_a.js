// Pack monsters_a: the Tall Mother, the Grinner, the Choir, the Reflection.
import * as THREE from 'three';
import { surface, NIGHT, GRADE, halo, lightCone, fogCards, eyeMat } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { makeTallMother, TALL_MOTHER_POSES } from '../monsters/tall_mother.js';

export const ITEMS = [];

// ---------------------------------------------------------------- shared little sets / lights
const spot = (color, k, pos, target, angle = 0.5, shadow = false) => {
  const l = new THREE.SpotLight(color, k, 0, angle, 0.7, 2); l.position.set(...pos); l.target.position.set(...target); l.castShadow = shadow;
  if (shadow) { l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.03; }
  const g = new THREE.Group(); g.add(l); g.add(l.target); return g;
};
// front-door porch at night: brick wall, wooden door, boards, a bare bulb. The door plane is at z = doorZ.
function porch({ doorZ = -1.2, lamp = true, wide = 8, flip = false } = {}) {
  const g = new THREE.Group(); const fz = flip ? -1 : 1;   // flip: the outer face of the door looks toward -z (she stands in front of it, facing +z)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(wide * 2, 14), surface('wood', { repeat: [5, 4], color: 0x5a4430, dark: 0x1c130c })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 2); floor.receiveShadow = true; g.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(wide * 2, 9), surface('brick', { repeat: [7, 3], color: 0x6c3a2c, dark: 0x2c1410, mortar: 0x4a4540 })); wall.position.set(0, 4.5, doorZ - 0.08 * fz); if (flip) wall.rotation.y = Math.PI; wall.receiveShadow = true; g.add(wall);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.0, 0.12), surface('wood', { repeat: [1, 1], color: 0x5c3d26, dark: 0x1a100a })); door.position.set(0, 1.5, doorZ); door.castShadow = door.receiveShadow = true; g.add(door);
  const frame = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8 });
  for (const [w, h, x, y] of [[0.14, 3.2, -0.82, 1.6], [0.14, 3.2, 0.82, 1.6], [1.78, 0.14, 0, 3.1]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), frame); m.position.set(x, y, doorZ + 0.02 * fz); g.add(m); }
  const peep = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.9, roughness: 0.3 })); peep.rotation.x = Math.PI / 2; peep.position.set(0, 1.55, doorZ + 0.07 * fz); g.add(peep);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0x9a8040, metalness: 0.9, roughness: 0.35 })); knob.position.set(0.55, 1.3, doorZ + 0.11 * fz); g.add(knob);
  if (lamp) {
    const bulb = halo(0xffd890, 0.9, 1.5); bulb.position.set(-1.7, 3.6, doorZ + 0.5 * fz); g.add(bulb);
    const pl = new THREE.PointLight(0xffc070, 9, 0, 2); pl.position.set(-1.7, 3.5, doorZ + 0.6 * fz); g.add(pl);
  }
  return g;
}
const heroR6 = (x, z, ry = 0, face = 'scared') => { const c = makeR6(R6_PRESETS.hero); c.root.position.set(x, 0, z); c.root.rotation.y = ry; c.pose(R6_POSES.idle(0)); c.setFace(face); return c; };

// ================================================================= THE TALL MOTHER
const tallScene = (posefn, { d = 0, porchOpts, extra, camera, fogK = 0.28, key = 0xc8d8ff, keyK = 110, keyPos = [-3, 1.5, 8], keyTarget = [0, 2.3, 0], keyAngle = 0.6, post } = {}) => ({
  stage: { ...NIGHT.interior, keyI: 0.35, hemiI: 0.28, env: 0.1 }, post: post ?? { ...GRADE.interior, bloom: 0.9, vignette: 0.6 },
  build() {
    const g = new THREE.Group(); g.add(porch(porchOpts));
    const m = makeTallMother({ disguise: d }); g.add(m.root);
    g.add(spot(key, keyK, keyPos, keyTarget, keyAngle, true));
    g.add(spot(0xffd0a0, 55, [2.5, 0.7, 7.5], [0, 1.2, 0], 0.5));
    g.add(spot(0x6a88ff, 130, [2.5, 6.5, -2.2], [0, 3.3, 0], 0.5));
    g.add(spot(0x6a88ff, 70, [-3, 4, -1.6], [0, 2.4, 0], 0.7));
    const fog = fogCards({ count: 14, area: [10, 6], y: [0.1, 1.0], size: 3.5, opacity: fogK * 0.6, color: 0x7a8498 }); fog.position.z = 1; g.add(fog);
    if (extra) extra(g, m);
    const cam = camera ?? { pos: [0, 1.2, 7.4], target: [0, 2.1, 0], fov: 40 };
    return { obj: g, cam, update: (t, c) => { if (posefn) m.pose(posefn(t)); m.update(t); fog.userData.update(t, c); } };
  },
});

{
  const hero = tallScene((t) => TALL_MOTHER_POSES.idle(t));
  ITEMS.push({ id: 'monsters_a_tall_mother_hero', cat: 'monsters_a', title: 'The Tall Mother: hero shot', note: 'idle; porch, 3 AM', ...hero });
}

{
  const mk = (id, title, note, posefn, o = {}) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...tallScene(posefn, o) });
  mk('monsters_a_tall_mother_face', 'The Tall Mother: face', 'close-up of the cracked porcelain mask', (t) => ({ ...TALL_MOTHER_POSES.idle(t), hz: 0.2, hx: 0.05, hy: -0.18, lean: 0.1 }),
    { camera: { pos: [0.5, 3.75, 2.3], target: [0.0, 3.62, 0.2], fov: 26 }, keyPos: [-1.6, 3.8, 4], keyTarget: [0, 3.6, 0.2], keyK: 40, keyAngle: 0.5 });
  mk('monsters_a_tall_mother_reach', 'The Tall Mother: reach', 'right arm reaching toward the viewer', (t) => TALL_MOTHER_POSES.reach(1.5 + 0.15 * Math.sin(t)),
    { camera: { pos: [1.6, 1.6, 6.4], target: [-0.2, 2.1, 0.8], fov: 42 } });
  ITEMS.push({ id: 'monsters_a_tall_mother_scale', cat: 'monsters_a', title: 'The Tall Mother: scale shot with the hero', note: 'idle next to makeR6(R6_PRESETS.hero)',
    stage: { ...NIGHT.interior, keyI: 0.35, hemiI: 0.28, env: 0.1 }, post: { ...GRADE.interior, bloom: 0.9, vignette: 0.6 },
    build() {
      const g = new THREE.Group(); g.add(porch());
      const m = makeTallMother({}); g.add(m.root); const h = heroR6(1.3, 2.2, 0.5); g.add(h.root);
      g.add(spot(0xc8d8ff, 150, [-3, 1.5, 8], [0.4, 2.3, 0.4], 0.6, true)); g.add(spot(0xffd0a0, 55, [2.5, 0.7, 7.5], [0.4, 1.2, 0.4], 0.5)); g.add(spot(0x6080ff, 60, [3.5, 4, -0.6], [0, 2.4, 0], 0.7));
      return { obj: g, cam: { pos: [0.6, 1.4, 10.5], target: [0.6, 2.0, 0.4], fov: 40 }, update: (t) => { m.pose(TALL_MOTHER_POSES.idle(t)); m.update(t); h.pose({ ...R6_POSES.frozen(t), head: [-0.25, -0.8, 0] }); } };
    } });
}

{
  const mk = (id, title, note, posefn, o = {}) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...tallScene(posefn, o) });
  mk('monsters_a_tall_mother_walk', 'The Tall Mother: stilted walk', 'walk(t): long high steps, backward knees, arms trailing', (t) => TALL_MOTHER_POSES.walk(t), { camera: { pos: [5.5, 1.6, 6.5], target: [0, 1.9, 0], fov: 42 } });
  mk('monsters_a_tall_mother_peek', 'The Tall Mother: peephole', 'peek(t): bent at the peephole, head tilted 90 degrees', (t) => TALL_MOTHER_POSES.peek(t, { doorZ: 1.09 }), { porchOpts: { doorZ: 1.15, flip: true }, camera: { pos: [5.0, 1.7, 0.2], target: [0, 1.7, 0.5], fov: 42 }, keyPos: [4, 2.5, 5], keyTarget: [0, 1.6, 0.4] });
  mk('monsters_a_tall_mother_knock', 'The Tall Mother: knock', 'knock(t): three slow knocks on the door', (t) => TALL_MOTHER_POSES.knock(t, { doorZ: 1.0 }), { porchOpts: { doorZ: 1.15, flip: true }, camera: { pos: [5.2, 1.8, 2.6], target: [0, 2.0, 0.5], fov: 42 }, keyPos: [4, 2.5, 5], keyTarget: [0, 2, 0.4] });
  mk('monsters_a_tall_mother_headtilt', 'The Tall Mother: head tilt', 'headTilt(t): the signature, head rolls to 80 degrees', (t) => TALL_MOTHER_POSES.headTilt(t), { camera: { pos: [0, 2.6, 6.2], target: [0, 2.9, 0], fov: 40 } });
  mk('monsters_a_tall_mother_drag', 'The Tall Mother: drag', 'drag(t): walking off, dragging, head turned back', (t) => TALL_MOTHER_POSES.drag(t), { camera: { pos: [3.5, 1.8, 6.5], target: [0, 1.9, -0.4], fov: 42 } });
  ITEMS.push({ id: 'monsters_a_tall_mother_disguise', cat: 'monsters_a', title: 'The Tall Mother: disguise 1 / 0.8 / 0.62 / 0.35 / 0', note: 'makeTallMother({ disguise })',
    stage: { ...NIGHT.interior, keyI: 0.5, hemiI: 0.4, env: 0.12 }, post: { ...GRADE.interior, bloom: 0.8, vignette: 0.5 },
    build() {
      const g = new THREE.Group(); const ms = [];
      [1, 0.8, 0.62, 0.35, 0].forEach((d, i) => { const m = makeTallMother({ disguise: d }); m.root.position.x = (i - 2) * 1.55; g.add(m.root); ms.push(m); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), surface('wood', { repeat: [6, 3], color: 0x5a4430, dark: 0x1c130c })); fl.rotation.x = -Math.PI / 2; fl.position.z = 2; fl.receiveShadow = true; g.add(fl);
      g.add(spot(0xe8e0ff, 380, [-3, 5, 9], [0, 2.0, 0], 0.8, true)); g.add(spot(0x6a88ff, 190, [3, 6, -3], [0, 2.4, 0], 0.8)); g.add(spot(0xffd0a0, 150, [2, 1, 9], [0, 1.5, 0], 0.8));
      return { obj: g, cam: { pos: [0, 1.8, 12], target: [0, 1.7, 0], fov: 46 }, update: (t) => ms.forEach((m) => { m.pose({ ...TALL_MOTHER_POSES.idle(t), disguise: m.opts.disguise }); m.update(t); }) };
    } });
}
