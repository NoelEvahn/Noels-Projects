// Registry items for the people half of the pack (R6 cast): lineups, pose sheets, poses in context, faces, crowd.
import * as THREE from 'three';
import { NIGHT, GRADE, surface, fogCards, lightCone, halo } from '../shaders.js';
import { R6_FACES } from './r6.js';
import { makeCast, fearfulCrowd } from './cast.js';
import { actH, setFaceX, blanketFor, holdProp, HORROR_FACES } from './poses.js';
import { nightRoom, pointLight, spotLight } from '../props/horror_kit.js';
import { cornerWall, doorSlab, bed } from '../props/horror_scene_bits.js';
import { flashlight } from '../props/horror_home.js';
import { mat, add, box, textBoard } from '/lib/util.js';

export const ITEMS = [];
const STAGE = { ...NIGHT.interior, fog: [0x0a0908, 18, 70] };      // the interior grade with the fog pushed back (the studio sheets are shot from 10+ m)
const PP = { ...GRADE.interior, bloom: 0.35, threshold: 1.0 };

// shared moody set: back wall + floor, a cold key from the side and a warm low practical
function stageSet(g, { back = -1.4, warm = 0xffb070, cold = 0x7f9cff, wash = true } = {}) {
  g.add(nightRoom({ w: 26, d: 14, h: 6, back, side: false, floor: 'concrete', floorRepeat: 3, floorColor: 0xa09a8c, floorDark: 0x4a463e, wallColor: 0x9a9280 }));
  g.add(pointLight(warm, 7, 14, [-3.8, 2.6, 1.6]));
  g.add(pointLight(cold, 12, 16, [3.8, 2.8, -0.2]));
  g.add(pointLight(0xffe0c0, 3.0, 12, [0.5, 2.8, 5.0]));
  const dl = (c, k, p) => { const l = new THREE.DirectionalLight(c, k); l.position.set(...p); g.add(l); };
  dl(0x9db4e0, 3.4, [-3.5, 4.5, 6]);
  dl(0xffa868, 1.3, [4, 1.2, 5]);
  g.add(new THREE.HemisphereLight(0x8a98b8, 0x30281e, 1.6));
  if (wash) g.add(pointLight(0x7f98d8, 5, 6, [-1.0, 2.6, back + 0.9]));
}
const plate = (text, w = 1.5) => { const tb = textBoard(w, w * 0.2, [{ text, size: 0.32, y: 0.55, color: '#e8e8ee' }], { bg: '#0e1014', border: '#3a3e48', radius: 14 }); tb.rotation.x = -1.2; return tb; };

// ---------------------------------------------------------------- tiered groups
// cells: 'castName' or { who, pose, face, o, ry, dx, animate, t }. The group is laid out in tiers on risers (front row first).
// build({ renderer }) adapts: a wide frame (w > h) gets rows of `per` across, a portrait frame gets 2 across and a camera that fits the stack.
const STEP = 0.6, GAP = 1.7, FOV = 40;
function fitCam(wd, ht, cy, cz, aspect, pad = 1.18) {                 // camera that frames a wd x ht box centred (0, cy, cz) from +z
  const t = Math.tan(FOV * Math.PI / 360), D = Math.max(ht / (2 * t), wd / (2 * t * aspect)) * pad;
  return { pos: [0, cy + ht * 0.42 + 0.5, cz + D], target: [0, cy - ht * 0.02, cz], fov: FOV };
}
function tiers(g, rows, sp, plates) {
  const updates = [];
  rows.forEach((row, r) => {
    const z = -r * GAP, y = r * STEP;
    if (r) { const riser = add(g, box(row.length * sp + 1.6, y, GAP - 0.1), surface('wood', { period: 1, color: 0x2a2018, dark: 0x0c0806, repeat: [3, 1] }), [0, y / 2, z]); riser.receiveShadow = true; }
    row.forEach((cell, i) => {
      const c = typeof cell === 'string' ? { who: cell } : cell, x = (i - (row.length - 1) / 2) * sp + (c.dx ?? 0) + (r % 2 ? sp * 0.28 : 0);
      const p = makeCast(c.who), ry = c.ry ?? -x * 0.07; p.root.position.set(x, y, z); p.root.rotation.y = ry; g.add(p.root);
      const pose = c.pose ?? 'idle', ph = 0.3 + i + r * 3, apply = (t) => actH(p, pose, t, { ...(c.o ?? {}), face: c.face ?? (pose === 'idle' ? 'neutral' : undefined) });
      apply(c.t ?? ph); updates.push((t) => apply(c.animate === false || pose === 'idle' ? c.t ?? ph : t));
      if (plates && c.pose) { const pl = plate(c.pose, 1.3); pl.position.set(x, y + 0.01, z + 1.15); g.add(pl); }
    });
  });
  return updates;
}
const group = (id, title, note, cells, o = {}) => ITEMS.push({ id, cat: 'people', title, note, stage: STAGE, post: PP,
  build({ renderer } = {}) {
    const wide = renderer ? renderer.domElement.width > renderer.domElement.height : true, aspect = renderer ? renderer.domElement.width / renderer.domElement.height : 1.5;
    const per = wide ? (o.per ?? 3) : 2, rows = []; for (let i = 0; i < cells.length; i += per) rows.push(cells.slice(i, i + per));
    const sp = o.sp ?? (wide ? 2.35 : 1.9), wd = per * sp + 2.0, ht = (rows.length - 1) * STEP + 2.3, g = new THREE.Group();
    stageSet(g, { back: -(rows.length * GAP + 1.2) }); const ups = tiers(g, rows, sp, o.plates !== false);
    const cam = fitCam(wd, ht, ht / 2 - 0.1, -(rows.length - 1) * GAP / 2, aspect);
    return { obj: g, cam, update: (t) => ups.forEach((u) => u(t)) };
  } });

group('people_lineup_young', 'Cast: hero, crush, best friend, sisters', 'R6 presets hero Jonah / crush Ivy / friend Dez / sisterOlder Mara / sisterYoung Pip',
  [{ who: 'sisterYoung', face: 'smile' }, { who: 'hero', face: 'smile' }, { who: 'crush', face: 'smile' }, { who: 'friend', face: 'smile' }, { who: 'sisterOlder' }], { per: 3 });
group('people_lineup_night', 'Night clothes: the family at 3 AM', 'heroNight / sisters / mumNight (robe + slippers) / dadNight (robe) / grandmaNight (robe, hairnet)',
  [{ who: 'sisterYoungNight', face: 'scared' }, { who: 'heroNight', face: 'scared' }, { who: 'sisterOlderNight', face: 'numb' }, { who: 'dadNight', face: 'scared' }, { who: 'mumNight', face: 'neutral' }, { who: 'grandmaNight', face: 'numb' }], { per: 3 });
group('people_lineup_town', 'Townsfolk', 'guard Officer Crane (duty belt) / mayor Hale (chain) / shopkeeper Mr. Abel / old neighbour Mr. Finch (scarf)',
  [{ who: 'guard' }, { who: 'mayor' }, { who: 'shopkeeper' }, { who: 'neighbour' }], { per: 2 });
group('people_lineup_extra', 'Extra cast (people/cast.js)', 'neighbourKid Wes / teacher Ms. Vale / paperBoy Lucas / priest Father Aldous / nightWatch Sgt. Pike / widow Mrs. Orne',
  [{ who: 'neighbourKid', face: 'smile' }, { who: 'teacher', face: 'smile' }, { who: 'paperBoy' }, { who: 'priest' }, { who: 'nightWatch' }, { who: 'widow' }], { per: 3 });

// ---------------------------------------------------------------- pose sheets (HORROR_POSES via actH; pose names on the floor plates)
group('people_poses_a', 'Poses: cower / handOverMouth / scream / stumbleBack / frozen / pointAt', 'HORROR_POSES via actH(p, name, t); tremor animates',
  [{ pose: 'cower', who: 'sisterYoungNight', ry: 0.3 }, { pose: 'handOverMouth', who: 'crush', ry: -0.3 }, { pose: 'scream', who: 'heroNight', ry: 0.1 },
    { pose: 'stumbleBack', who: 'friend', ry: -0.3 }, { pose: 'frozen', who: 'mumNight' }, { pose: 'pointAt', who: 'dadNight', ry: -0.5 }], { per: 3, sp: 2.6 });
group('people_poses_b', 'Poses: kneelCrying / sitFloor / beingDragged / collapse / slowTurn', 'kneeling sobbing, sitting hugging the shins, dragged away by the ankles, limp on the floor, turning round (k = 0 and 0.55)',
  [{ pose: 'kneelCrying', who: 'crush', ry: 0.45 }, { pose: 'sitFloor', who: 'sisterOlderNight', ry: -0.4 }, { pose: 'beingDragged', who: 'heroNight', ry: -1.2, dx: 0.4 },
    { pose: 'collapse', who: 'dadNight', ry: 0.5, face: 'numb' }, { pose: 'slowTurn', who: 'grandmaNight', o: { k: 0.0 }, animate: false }, { pose: 'slowTurn', who: 'mumNight', o: { k: 0.55 }, animate: false }], { per: 3, sp: 2.6 });

// ---------------------------------------------------------------- poses in context
const ctx = (id, title, note, build) => ITEMS.push({ id, cat: 'people', title, note, stage: STAGE, post: PP, build });

// two figures in profile, each touching its own door (a thin slab seen edge-on), so both the pose and the contact read
const doorShot = (id, title, note, defs) => ctx(id, title, note, () => {
  const g = new THREE.Group(); stageSet(g, { back: -3.0, wash: false });
  const ups = [];
  defs.forEach(([pose, who, dz, front, ry], i) => {
    const x = (i - 0.5) * 3.2, cell = new THREE.Group(); cell.position.set(x, 0, 0); cell.rotation.y = ry; g.add(cell);
    cell.add(doorSlab({ z: dz, front, w: 1.2 }));
    const p = makeCast(who); cell.add(p.root); const ap = (t) => actH(p, pose, t); ap(0.6); ups.push(ap);
    const pl = plate(pose, 1.8); pl.position.set(x, 0.01, 1.35); g.add(pl);
  });
  g.add(pointLight(0xffb070, 12, 9, [0, 2.6, 3.0]));
  return { obj: g, cam: { pos: [0, 1.8, 6.4], target: [0, 1.0, 0], fov: 38 }, update: (t) => ups.forEach((u) => u(t)) };
});
doorShot('people_pose_door_a', 'Poses at a door: listenAtDoor / lookThroughPeephole', 'doorSlab as a prop; listen z=+0.52 (ear and both palms on the wood), peephole z=+0.62 (stooped, one hand on the door); seen in profile',
  [['listenAtDoor', 'heroNight', 0.52, true, 1.35], ['lookThroughPeephole', 'sisterOlderNight', 0.62, true, -1.35]]);
doorShot('people_pose_door_b', 'Poses at a door: backAgainstDoor / knock', 'backAgainstDoor: rig stands with its back to a door at z=-0.42; knock(t): fist raised, animates; door at z=+0.5',
  [['backAgainstDoor', 'sisterOlderNight', -0.42, false, 1.35], ['knock', 'dad', 0.5, true, -1.35]]);
ctx('people_pose_corner', 'Pose: peekAroundCorner (k = 0, 0.55, 1)', 'cornerWall() with the rig behind it: hidden, one eye and a hand, then the whole head; k animates the lean', () => {
  const g = new THREE.Group(); stageSet(g, { back: -2.4, wash: false });
  [0.0, 0.55, 1.0].forEach((k, i) => {
    const cell = new THREE.Group(); cell.position.set(-2.6 + i * 2.6, 0, 0); cell.rotation.y = 0.55; g.add(cell);
    cell.add(cornerWall({ edge: -0.02, len: 1.7, h: 2.6 })); const p = makeCast('crush'); cell.add(p.root);
    actH(p, 'peekAroundCorner', 0.5, { k });
  });
  g.add(pointLight(0xffd8a8, 12, 9, [0.5, 2.8, 3.0]));
  return { obj: g, cam: { pos: [0.2, 1.5, 6.0], target: [0, 1.1, 0], fov: 38 } };
});
ctx('people_pose_bed', 'Pose: hideUnderBlanket (sitting up in bed)', 'bed() + blanketFor(rig): rig root at the mattress top, blanket drawn up to the nose, only the eyes show; trembles', () => {
  const g = new THREE.Group(); stageSet(g, { back: -1.8, wash: false });
  const bd = bed({ top: 0.0, w: 1.7, len: 2.1, z0: -0.7 }); bd.position.y = 0.52; g.add(bd);
  const p = makeCast('sisterOlderNight'); p.root.position.set(0, 0.52, 0.0); g.add(p.root); actH(p, 'hideUnderBlanket', 0.5);
  const bl = blanketFor(p, { color: 0x6a5a7a, width: 0.8, toNose: 0.14 }); bl.position.y = 0.52; g.add(bl);
  g.add(pointLight(0x9fb4ff, 8, 7, [1.6, 2.2, 2.2]));
  return { obj: g, cam: { pos: [1.3, 1.9, 4.2], target: [0, 1.3, 0.1], fov: 38 }, update: (t) => actH(p, 'hideUnderBlanket', t) };
});
ctx('people_pose_flashlight', 'Pose: holdFlashlight (the beam leads)', 'holdProp(p, flashlight()) on the right hand; lightCone + SpotLight beam sweeps with the head, flickers (dying battery)', () => {
  const g = new THREE.Group(); g.add(nightRoom({ w: 20, d: 10, h: 5, back: -2.2, floor: 'wood', floorColor: 0x6a4a2c, floorDark: 0x1f130a, floorRepeat: 9, wallColor: 0x8a8272 }));
  g.add(pointLight(0x7f9cff, 3, 10, [2.2, 2.6, 2.6])); g.add(new THREE.HemisphereLight(0x405070, 0x100c08, 0.5));
  const p = makeCast('heroNight'); p.root.position.set(-1.9, 0, 0.6); p.root.rotation.y = 1.0; g.add(p.root);
  const fl = flashlight({ flicker: 0.25, length: 2.3, radius: 0.7 }); fl.scale.setScalar(2.4); holdProp(p, fl, { y: -0.7 });
  const ap = (t) => { actH(p, 'holdFlashlight', t); fl.userData.update(t); }; ap(0.5);
  return { obj: g, cam: { pos: [0.4, 1.7, 7.0], target: [0.2, 1.0, 0], fov: 40 }, update: (t) => ap(t) };
});

// ---------------------------------------------------------------- faces (heads scaled 1.8x so the decals read)
const facesItem = (id, title, names, cols) => ITEMS.push({ id, cat: 'people', title, note: names.join(' ') + '  (R6_FACES via p.setFace, extras via setFaceX)', stage: STAGE, post: PP,
  build({ renderer } = {}) {
    const aspect = renderer ? renderer.domElement.width / renderer.domElement.height : 1.5, g = new THREE.Group(); stageSet(g, { back: -2.0, wash: false });
    const K = 1.8, sp = 1.55 * K, rowsN = Math.ceil(names.length / cols), rowH = 1.95 * K;
    names.forEach((n, i) => {
      const p = makeCast(i % 2 ? 'crush' : 'hero'); setFaceX(p, n); p.parts.torsoMesh.visible = false;
      for (const q of ['legL', 'legR', 'armL', 'armR']) p.parts[q].visible = false;
      p.parts.hips.children.forEach((o) => { if (o !== p.parts.torso && o !== p.parts.legL && o !== p.parts.legR) o.visible = false; });     // the skirt
      const row = Math.floor(i / cols), x = ((i % cols) - (cols - 1) / 2) * sp, y = 0.8 + (rowsN - 1 - row) * rowH;
      p.root.scale.setScalar(K); p.root.position.set(x, y - 1.52 * K, 0); g.add(p.root);
      const pl = plate(n, 1.5); pl.rotation.x = 0; pl.position.set(x, y - 0.55, 0.9); g.add(pl);
    });
    g.add(pointLight(0xffe0c0, 18, 14, [0, 3.5, 5])); g.add(pointLight(0x9fb4ff, 14, 14, [-3, 2.5, 4]));
    const wd = cols * sp + 0.8, ht = rowsN * rowH + 0.4, cy = 0.8 + (rowsN - 1) * rowH / 2 - 0.1;
    return { obj: g, cam: { ...fitCam(wd, ht, cy, 0, aspect, 1.0), pos: [0, cy + 0.3, fitCam(wd, ht, cy, 0, aspect, 1.0).pos[2]], target: [0, cy - 0.1, 0] } };
  } });
facesItem('people_faces', 'Faces: R6_FACES (hero classic, crush anime)', R6_FACES, 4);
facesItem('people_faces_extra', 'Faces: tapeSmile / hollow / sleepy / rictus (setFaceX)', HORROR_FACES, 4);

// ---------------------------------------------------------------- crowd
const crowd = (id, title, note, seed, n, copts, cam) => ITEMS.push({ id, cat: 'people', title, note, stage: NIGHT.moon, post: { ...GRADE.moon, bloom: 0.4, threshold: 1.0 },
  build() {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), surface('asphalt', { repeat: [10, 10] })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    const c = fearfulCrowd(seed, n, copts); g.add(c.root);
    g.add(spotLight(0xbcd0ff, 420, [-5, 8, 13], [0, 1, 0], 0.8, 0.9, 40)); g.add(pointLight(0xffa860, 8, 12, [3.5, 2.4, 3.0])); g.add(new THREE.HemisphereLight(0x6070a0, 0x181410, 0.9));
    const fog = fogCards({ count: 14, area: [20, 10], y: [0.2, 0.9], size: 5, opacity: 0.2, color: 0x8aa0c0 }); fog.position.z = -2; g.add(fog);
    return { obj: g, cam, update: (t, cam2) => { c.update(t); fog.userData.update(t, cam2); } };
  } });
crowd('people_crowd', 'fearfulCrowd: the town, frozen in the street', 'fearfulCrowd(seed, n, { area, focus, shape, poses, night }) — 20 R6 townsfolk in night clothes and coats, a different fear pose each, all staring at the same thing off-camera', 4, 20, { area: [10, 6], focus: [-3, 14], shape: 'cluster' }, { pos: [0.5, 3.6, 10.5], target: [0, 1.0, 0], fov: 40 });
crowd('people_crowd_arc', 'fearfulCrowd: an arc watching the cage', 'shape: "arc" — 12 townsfolk in a half circle round something in front of them (the plaza), poses: frozen / handOverMouth / stumbleBack / cower', 9, 12, { area: [9, 3.6], focus: [0, -6], shape: 'arc', poses: ['frozen', 'handOverMouth', 'stumbleBack', 'frozen', 'cower'] }, { pos: [0, 3.0, -8.2], target: [0, 1.0, 1.0], fov: 40 });
