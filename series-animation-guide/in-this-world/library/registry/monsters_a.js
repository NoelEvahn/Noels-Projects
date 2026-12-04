// Pack monsters_a: the Tall Mother, the Grinner, the Choir, the Reflection.
import * as THREE from 'three';
import { surface, NIGHT, GRADE, halo, lightCone, fogCards, eyeMat } from '../shaders.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';
import { makeTallMother, TALL_MOTHER_POSES } from '../monsters/tall_mother.js';
import { makeGrinner, GRINNER_POSES } from '../monsters/grinner.js';
import { makeChoir, CHOIR_POSES } from '../monsters/choir.js';
import { makeReflection, REFLECTION_POSES, crackTex } from '../monsters/reflection.js';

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
      const m = makeTallMother({}); g.add(m.root); const h = heroR6(1.55, 2.3, 0.5); g.add(h.root);
      g.add(spot(0xc8d8ff, 150, [-3, 1.5, 8], [0.4, 2.3, 0.4], 0.6, true)); g.add(spot(0xffd0a0, 55, [2.5, 0.7, 7.5], [0.4, 1.2, 0.4], 0.5)); g.add(spot(0x6080ff, 60, [3.5, 4, -0.6], [0, 2.4, 0], 0.7));
      return { obj: g, cam: { pos: [0.6, 1.4, 10.5], target: [0.6, 2.0, 0.4], fov: 40 }, update: (t) => { m.pose(TALL_MOTHER_POSES.idle(t)); m.update(t); h.pose({ ...R6_POSES.frozen(t), head: [-0.25, -0.8, 0] }); } };
    } });
}

{
  const mk = (id, title, note, posefn, o = {}) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...tallScene(posefn, o) });
  mk('monsters_a_tall_mother_mum', 'The Tall Mother: disguised as mum', 'disguise 1: the R6 mum, stretched slightly too tall, wrongSmile face; porch at 3 AM', (t) => ({ ...TALL_MOTHER_POSES.idle(t), hz: 0.16 + 0.04 * Math.sin(t * 0.6), hx: 0.02 }),
    { d: 1, camera: { pos: [0.9, 1.2, 7.6], target: [0, 1.65, 0], fov: 36 }, keyPos: [-2, 2.4, 6], keyTarget: [0, 1.9, 0], keyK: 70, keyAngle: 0.5 });
  mk('monsters_a_tall_mother_walk', 'The Tall Mother: stilted walk', 'walk(t): long high steps, backward knees, arms trailing', (t) => TALL_MOTHER_POSES.walk(t), { camera: { pos: [5.5, 1.6, 6.5], target: [0, 1.9, 0], fov: 42 } });
  mk('monsters_a_tall_mother_peek', 'The Tall Mother: peephole', 'peek(t): bent at the peephole, head tilted 90 degrees', (t) => TALL_MOTHER_POSES.peek(t, { doorZ: 1.09 }), { porchOpts: { doorZ: 1.15, flip: true }, camera: { pos: [6.8, 2.2, -1.9], target: [-0.5, 1.3, -0.3], fov: 54 }, keyPos: [4, 3.5, -3], keyTarget: [0, 1.6, 0.4] });
  mk('monsters_a_tall_mother_knock', 'The Tall Mother: knock', 'knock(t): three slow knocks on the door (shot at the moment of the first knock)', (t) => TALL_MOTHER_POSES.knock(t - 0.2 + 3.0, { doorZ: 1.34 }), { porchOpts: { doorZ: 1.15, flip: true }, camera: { pos: [6.0, 2.3, -1.2], target: [0, 2.35, 0.7], fov: 52 }, keyPos: [4.5, 2.8, -0.6], keyTarget: [0, 1.8, 0.7], keyK: 50 });
  mk('monsters_a_tall_mother_headtilt', 'The Tall Mother: head tilt', 'headTilt(t): the signature, head rolls to 80 degrees', (t) => TALL_MOTHER_POSES.headTilt(t), { camera: { pos: [0, 2.6, 6.2], target: [0, 2.9, 0], fov: 40 } });
  mk('monsters_a_tall_mother_drag', 'The Tall Mother: drag', 'drag(t): walking off, dragging, head turned back', (t) => TALL_MOTHER_POSES.drag(t), { camera: { pos: [3.5, 1.8, 6.5], target: [0, 1.9, -0.4], fov: 42 } });
  ITEMS.push({ id: 'monsters_a_tall_mother_disguise', cat: 'monsters_a', title: 'The Tall Mother: ordinary R6 mum, then disguise 1 / 0.8 / 0.62 / 0.35 / 0', note: 'makeTallMother({ disguise })',
    stage: { ...NIGHT.interior, keyI: 0.5, hemiI: 0.4, env: 0.12 }, post: { ...GRADE.interior, bloom: 0.8, vignette: 0.5 },
    build() {
      const g = new THREE.Group(); const ms = [];
      { const ref = makeR6(R6_PRESETS.mum); ref.root.position.x = -5.2; ref.setFace('smile'); ref.pose(R6_POSES.idle(0.3)); g.add(ref.root); }   // an ordinary R6 mum for comparison
      [1, 0.8, 0.62, 0.35, 0].forEach((d, i) => { const m = makeTallMother({ disguise: d }); m.root.position.x = (i - 2) * 1.7; g.add(m.root); ms.push(m); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), surface('wood', { repeat: [6, 3], color: 0x5a4430, dark: 0x1c130c })); fl.rotation.x = -Math.PI / 2; fl.position.z = 2; fl.receiveShadow = true; g.add(fl);
      g.add(spot(0xe8e0ff, 700, [-3, 5, 11], [-0.9, 1.6, 0], 1.0, true)); g.add(spot(0x6a88ff, 300, [3, 6, -3], [-0.9, 2.0, 0], 1.0)); g.add(spot(0xffd0a0, 300, [2, 1, 11], [-0.9, 1.5, 0], 1.0));
      return { obj: g, cam: { pos: [-0.9, 1.9, 16], target: [-0.9, 1.75, 0], fov: 46 }, update: (t) => ms.forEach((m) => { m.pose({ ...TALL_MOTHER_POSES.idle(t), hz: 0.04, disguise: m.opts.disguise }); m.update(t); }) };
    } });
}


// ================================================================= THE GRINNER
// night street: asphalt, a kerb, one sodium lamp with a cone, mist. She/he stands in the lamp's edge, the teeth catch the light.
const monScene = (make, posefn, { camera, victim, extra, lampX = -2.4, fogK = 0.3, key = 0xc8d4ff, keyK = 120, keyPos = [-3, 3.5, 6], keyTarget = [0, 1.8, 0], rimK = 150, hemi = 0.2, bloom = 1.0, rimWarm = 1.6 } = {}) => ({
  stage: { ...NIGHT.moon, keyI: 0.25, hemiI: hemi, env: 0.1, rimI: hemi > 0.15 ? NIGHT.moon.rimI : 0.3 }, post: { ...GRADE.moon, bloom, vignette: 0.6 },
  build() {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), surface('asphalt', { repeat: [8, 8] })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    const m = make(); g.add(m.root);
    g.add(spot(key, keyK, keyPos, keyTarget, 0.6, true)); g.add(spot(0x7a98ff, rimK, [3.5, 5.5, -3.2], [0, 2, 0], 0.7)); g.add(spot(0x5a78e0, rimK * 0.6, [-4, 3.5, -2.5], [0, 1.8, 0], 0.8)); g.add(spot(0xffa860, rimK * rimWarm, [3.2, 4.5, -5], [0, 1.8, 0], 0.7));
    const cone = lightCone({ length: 7, radius: 2.0, intensity: 0.35, color: 0xffd8a0 }); cone.position.set(lampX, 7, 0.8); g.add(cone);
    const lamp = halo(0xffd890, 1.0, 1.3); lamp.position.set(lampX, 7, 0.8); g.add(lamp);
    const fog = fogCards({ count: 16, area: [12, 7], y: [0.1, 0.9], size: 4, opacity: fogK * 0.6, color: 0x707890 }); fog.position.z = 1; g.add(fog);
    let v = null; if (victim) { v = victim(g); }
    if (extra) extra(g, m);
    return { obj: g, cam: camera ?? { pos: [0, 1.3, 8.2], target: [0, 1.6, 0], fov: 40 }, update: (t, c) => { if (posefn) m.pose(posefn(t)); m.update(t); cone.userData.update(t); fog.userData.update(t, c); if (v) v(t); } };
  },
});
{
  const mk = (id, title, note, posefn, o = {}) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...monScene(makeGrinner, posefn, o) });
  mk('monsters_a_grinner_hero', 'The Grinner: hero shot', 'idle; night street, sodium lamp', (t) => GRINNER_POSES.idle(t), { camera: { pos: [1.2, 1.1, 8.0], target: [0, 1.5, 0], fov: 40 } });
  mk('monsters_a_grinner_face', 'The Grinner: face', 'close-up of the wall of square teeth, slit eyes', (t) => ({ ...GRINNER_POSES.idle(t), lean: 0.5, hx: 0.05 }), { camera: { pos: [0.4, 2.7, 5.4], target: [0, 2.45, 0.9], fov: 26 }, keyPos: [-1.5, 3.4, 5], keyTarget: [0, 2.4, 0.9], keyK: 90 });
  mk('monsters_a_grinner_grin', 'The Grinner: the grin', 'grin(t): head back, jaw hinged wide, then snaps shut', (t) => GRINNER_POSES.grin(t + 1.6), { camera: { pos: [1.5, 1.7, 6.5], target: [0, 2.2, 0], fov: 42 } });
  mk('monsters_a_grinner_reach', 'The Grinner: reach', 'right arm reaching toward the viewer', (t) => GRINNER_POSES.reach(1.5 + 0.15 * Math.sin(t)), { camera: { pos: [1.6, 1.5, 6.2], target: [-0.2, 1.7, 0.8], fov: 44 } });
  mk('monsters_a_grinner_walk', 'The Grinner: knuckle-walk', 'walk(t): heavy knuckle-walk, arms swing and drag', (t) => GRINNER_POSES.walk(t), { camera: { pos: [5.5, 1.5, 6.0], target: [0, 1.6, 0], fov: 42 } });
  ITEMS.push({ id: 'monsters_a_grinner_scale', cat: 'monsters_a', title: 'The Grinner: scale shot with the hero', note: 'idle next to makeR6(R6_PRESETS.hero)', ...monScene(makeGrinner, (t) => GRINNER_POSES.idle(t),
    { camera: { pos: [0.5, 1.3, 9.0], target: [0.6, 1.5, 0.4], fov: 40 }, victim: (g) => { const h = heroR6(1.75, 1.7, 0.45); g.add(h.root); return (t) => h.pose({ ...R6_POSES.frozen(t), head: [-0.35, -0.75, 0] }); } }) });
}


// ================================================================= THE CHOIR
{
  const cs = (posefn, o = {}) => monScene(makeChoir, posefn, { key: 0xd8c8c0, keyK: 200, keyPos: [-3.5, 3.0, 6.5], keyTarget: [0, 1.8, 0], rimK: 35, rimWarm: 0.6, hemi: 0.1, bloom: 0.55, ...o });
  const mk = (id, title, note, posefn, o = {}) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...cs(posefn, o) });
  mk('monsters_a_choir_hero', 'The Choir: hero shot', 'idle; every mouth murmuring, night street', (t) => CHOIR_POSES.idle(t + 0.4), { camera: { pos: [1.4, 1.4, 9.6], target: [0, 2.0, 0], fov: 40 } });
  mk('monsters_a_choir_face', 'The Choir: the top mouth', 'call(t): the big mouth wide open, all the others calling', (t) => CHOIR_POSES.call(t + 1.2), { camera: { pos: [0.7, 3.7, 4.4], target: [0, 3.75, 0.3], fov: 32 }, keyPos: [-2.0, 4.8, 5.0], keyTarget: [0, 3.7, 0.3], keyK: 110 });
  mk('monsters_a_choir_call', 'The Choir: call', 'call(t): the signature, all mouths open in rolling waves', (t) => CHOIR_POSES.call(t + 0.6), { camera: { pos: [1.8, 1.8, 8.0], target: [0, 1.9, 0], fov: 42 } });
  mk('monsters_a_choir_reach', 'The Choir: tendril reach', 'reach(t): right tendril stretches toward the viewer', (t) => CHOIR_POSES.reach(1.5 + 0.1 * Math.sin(t)), { camera: { pos: [2.2, 1.4, 6.8], target: [-0.3, 1.6, 0.8], fov: 44 } });
  mk('monsters_a_choir_loom', 'The Choir: loom', 'loom(t): bends down over the viewer, top mouth open', (t) => CHOIR_POSES.loom(t), { camera: { pos: [0.8, 1.2, 7.0], target: [0, 2.0, 0.6], fov: 44 } });
  ITEMS.push({ id: 'monsters_a_choir_scale', cat: 'monsters_a', title: 'The Choir: scale shot with the hero', note: 'idle next to makeR6(R6_PRESETS.hero)', ...cs((t) => CHOIR_POSES.idle(t + 0.4),
    { camera: { pos: [0.9, 1.3, 9.6], target: [0.9, 1.9, 0.4], fov: 40 }, victim: (g) => { const h = heroR6(1.9, 2.2, 0.5); g.add(h.root); return (t) => h.pose({ ...R6_POSES.frozen(t), head: [-0.45, -0.7, 0] }); } }) });
}


// ================================================================= THE REFLECTION
// A free-standing cracked cheval mirror in a dark room. The room (warm lamp) is in front of the glass; the mirror world behind it is cold and empty.
// A real mirror image of a figure at (x, z) facing -Z is the same figure at (x, -z) facing +Z with left and right swapped (which is what makeReflection does).
function mirrorSet({ glassOn = true, hole = false, FW = 1.9, cx = 0 } = {}) {
  const g = new THREE.Group();
  const wood = surface('concrete', { repeat: [8, 8], color: 0x3a3836, dark: 0x1a1918 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), wood); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), surface('plaster', { repeat: [6, 2], color: 0x5a6070, dark: 0x2a2e3a })); back.position.set(0, 6, -9); g.add(back);   // the far wall of the mirror world
  const frameM = surface('rottenWood', { repeat: [1, 3], color: 0x5a3e28, dark: 0x1a100a });
  const brass = new THREE.MeshStandardMaterial({ color: 0x8a7440, metalness: 0.85, roughness: 0.45 });
  const FH = 2.75, T = 0.14; g.position.x = cx;
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(T, FH, 0.14), frameM); post.position.set(s * (FW / 2 - T / 2), FH / 2 + 0.05, 0); post.castShadow = true; g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.9), frameM); foot.position.set(s * (FW / 2 - T / 2), 0.05, 0); g.add(foot); }
  for (const y of [0.1, FH]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(FW, T, 0.14), frameM); bar.position.set(0, y + 0.05, 0); bar.castShadow = true; g.add(bar); }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(FW - 2 * T + 0.02, 0.02, 0.16), brass); trim.position.set(0, FH - T / 2 + 0.05, 0); g.add(trim);
  if (glassOn) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(FW - 2 * T, FH - T - 0.1), new THREE.MeshPhysicalMaterial({ map: crackTex(21, 2, 0.5, 1024), transparent: true, depthWrite: false, roughness: 0.04, metalness: 0.0, clearcoat: 1, color: 0x90a8c8, emissive: 0xa8c4ee, emissiveIntensity: 0.3, opacity: 0.62 }));
    pane.position.set(0, (FH + 0.1) / 2 + 0.05, 0.002); pane.renderOrder = 5; g.add(pane);
    // a second layer of cracks, mirrored and offset, so the glass looks fractured through
    const pane2 = pane.clone(); pane2.material = pane.material.clone(); pane2.material.map = crackTex(22, 1, 0.45, 1024); pane2.material.opacity = 0.55; pane2.position.z = -0.002; pane2.scale.x = -1; g.add(pane2);
  }
  return g;
}
const lampWarm = (g, pos = [3, 2.4, 4.2], k = 26) => { const l = new THREE.PointLight(0xffb070, k, 0, 2); l.position.set(...pos); g.add(l); const h = halo(0xffd8a0, 0.5, 0.8); h.position.set(...pos); };
const refStage = { ...NIGHT.interior, fog: [0x06080e, 6, 26], keyI: 0.15, hemiI: 0.2, env: 0.08 }, refPost = { ...GRADE.interior, tint: [0.92, 0.98, 1.08], saturation: 0.8, bloom: 0.7, vignette: 0.65 };
function refScene({ mirror = {}, ref = {}, refPoseFn, followFn, hero = true, heroPoseFn, camera, heroPos = [0.2, 1.4], heroFace = 'scared', glassOn = true, refPos = [0.2, -1.4], refRy = 0, extra, keyK = 110 } = {}) {
  return { stage: refStage, post: refPost, build() {
    const g = new THREE.Group(); g.add(mirrorSet({ glassOn, ...mirror }));
    const m = makeReflection(ref); m.root.position.set(refPos[0], 0, refPos[1]); m.root.rotation.y = refRy; g.add(m.root);
    if (followFn) m.follow(followFn, 1);
    let h = null; if (hero) { h = heroR6(heroPos[0], heroPos[1], Math.PI, heroFace); g.add(h.root); }
    g.add(spot(0xffb878, keyK, [3.2, 3.2, 5.2], [-0.2, 1.3, 1.2], 0.7, true));                 // the warm lamp of the real room, on the hero
    g.add(spot(0x7aa0ff, 85, [-2.6, 3.4, -4.6], [refPos[0], 1.4, refPos[1]], 0.5));              // cold from the mirror world
    g.add(spot(0x88b0ff, 55, [2.4, 2.6, -4.4], [refPos[0], 1.4, refPos[1]], 0.5));
    const fog = fogCards({ count: 12, area: [12, 8], y: [0.1, 1.2], size: 3.6, opacity: 0.12, color: 0x5a6a88 }); fog.position.z = -2; g.add(fog);
    if (extra) extra(g, m, h);
    return { obj: g, cam: camera ?? { pos: [2.4, 1.55, 4.9], target: [-0.1, 1.45, -0.6], fov: 40 }, update: (t, c) => { if (refPoseFn) m.pose(refPoseFn(t)); m.update(t); if (h && heroPoseFn) h.pose(heroPoseFn(t)); fog.userData.update(t, c); } };
  } };
}
{
  const mk = (id, title, note, o) => ITEMS.push({ id, cat: 'monsters_a', title, note, ...refScene(o) });
  mk('monsters_a_reflection_hero', 'The Reflection: hero shot', 'he reaches for the glass; his reflection does not move', { mirror: { FW: 3.0, cx: -0.4 }, heroPos: [-0.95, 1.5], refPos: [-0.95, -1.4], refPoseFn: (t) => REFLECTION_POSES.still(t), heroPoseFn: (t) => ({ ...R6_POSES.reach(t), head: [0.05, 0, 0] }), camera: { pos: [2.2, 1.55, 5.2], target: [-0.45, 1.4, -0.3], fov: 42 } });
  mk('monsters_a_reflection_lag', 'The Reflection: one second late', 'follow(heroPose, 1): the mirror copy lags the real hero by one second', { followFn: (t) => ({ ...R6_POSES.listenAtDoor(t), head: [0.05, 0.3 * Math.sin(t * 1.3), 0] }), heroPoseFn: (t) => ({ ...R6_POSES.listenAtDoor(t), head: [0.05, 0.3 * Math.sin(t * 1.3), 0] }), camera: { pos: [2.2, 1.55, 5.2], target: [-0.45, 1.4, -0.3], fov: 42 } });
  mk('monsters_a_reflection_reach', 'The Reflection: reach', 'reach(t): one arm straight out through the cracked glass, palm to the viewer', { hero: false, glassOn: true, refPos: [0, 0.35], keyK: 28, refPoseFn: (t) => REFLECTION_POSES.reach(1.5 + 0.1 * Math.sin(t)), camera: { pos: [0.5, 1.4, 4.0], target: [0, 1.35, 0], fov: 42 } });
  ITEMS.push({ id: 'monsters_a_reflection_scale', cat: 'monsters_a', title: 'The Reflection: scale shot with the hero', note: 'still next to makeR6(R6_PRESETS.hero), no glass between them',
    stage: refStage, post: refPost,
    build() {
      const g = new THREE.Group(); const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), surface('concrete', { repeat: [8, 8], color: 0x3a3836, dark: 0x1a1918 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
      const m = makeReflection({}); m.root.position.set(0.55, 0, 0); g.add(m.root); const h = heroR6(-0.65, 0.3, 0.35, 'scared'); g.add(h.root);
      g.add(spot(0xffb878, 60, [-3.2, 3, 5], [0, 1.2, 0], 0.7, true)); g.add(spot(0x7aa0ff, 70, [2.5, 3.4, -3.2], [0.4, 1.3, 0], 0.6)); g.add(spot(0x88b0ff, 25, [3.4, 2, 4], [0.5, 1.2, 0], 0.6));
      return { obj: g, cam: { pos: [0, 1.35, 5.8], target: [0, 1.15, 0], fov: 40 }, update: (t) => { m.pose(REFLECTION_POSES.still(t)); h.pose({ ...R6_POSES.frozen(t), head: [0.05, -0.5, 0] }); } };
    } });
  mk('monsters_a_reflection_face', 'The Reflection: face', 'close-up: black glossy lens eyes, too-wide smile, cracked glass', { hero: false, glassOn: false, refPos: [0, 0.8], refPoseFn: (t) => ({ ...REFLECTION_POSES.idle(t), head: [0.02, 0.08, 0.2] }), keyK: 30, camera: { pos: [0.1, 1.74, 2.35], target: [0, 1.7, 0.8], fov: 22 } });
}

ITEMS.push({ id: 'monsters_a_tall_mother_knockdbg', cat: 'monsters_a', title: 'dbg', note: 'dbg', ...tallScene((t) => TALL_MOTHER_POSES.knock(t - 0.2 + 3.0, { doorZ: 1.34 }), { porchOpts: { doorZ: 1.15, flip: true }, camera: { pos: [0.2, 6.0, 0.9], target: [-0.2, 1.4, 0.95], fov: 40 }, keyPos: [3, 3, 0], keyTarget: [0, 1.5, 1], keyK: 80 }) });
