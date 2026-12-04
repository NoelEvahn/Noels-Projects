// Registry items for the people half of the pack (lineups, pose sheets, faces, crowd).
import * as THREE from 'three';
import { NIGHT, GRADE, surface } from '../shaders.js';
import { makeCast, makeFamily, CAST_NAMES, fearfulCrowd } from './cast.js';
import { HORROR_POSES, HORROR_FACES, POSE_NAMES, FACE_NAMES, blanketFor, tapeSmileOnFace } from './poses.js';
import { nightRoom, pointLight, spotLight } from '../props/horror_kit.js';
import { mat, add, box, cyl, sph } from '/lib/util.js';
import { cornerWall, doorSlab, bed } from '../props/horror_scene_bits.js';

export const ITEMS = [];
const PP = { ...GRADE.interior, bloom: 0.35, threshold: 1.0 };

// shared moody set: back wall + floor, a cold key from the side and a warm low practical
function stageSet(g, { back = -1.4, warm = 0xffb070, cold = 0x7f9cff, wash = true } = {}) {
  g.add(nightRoom({ w: 11, d: 8, h: 3.4, back, side: false, floor: 'concrete', floorRepeat: 3, floorColor: 0x6a655c, floorDark: 0x2a2825, wallColor: 0x9a9280 }));
  g.add(pointLight(warm, 5, 12, [-3.8, 2.4, 1.0]));
  g.add(pointLight(cold, 26, 14, [3.4, 2.6, -0.2]));          // moon rim from the back right
  g.add(pointLight(0xffe0c0, 2.2, 10, [0.5, 2.6, 4.4]));
  const dl = (c, k, p) => { const l = new THREE.DirectionalLight(c, k); l.position.set(...p); g.add(l); };
  dl(0x9db4e0, 1.05, [-3.5, 4.5, 6]);      // cold window light from the front left
  dl(0xffa868, 0.38, [4, 1.2, 5]);          // warm low bounce from the front right
  if (wash) { const s = spotLight(0x8aa0d8, 60, [-1.2, 3.2, back + 1.2], [0.8, 0.8, back], 0.75, 0.9, 12); g.add(s); }   // cold wash on the wall (window glow)
}
const lineup = (names, { xs, zs, face = 'neutral', pose = 'idle', t = 0 } = {}) => {
  const g = new THREE.Group();
  names.forEach((n, i) => {
    const ch = typeof n === 'string' ? (n.startsWith('@') ? makeFamily(n.slice(1)) : makeCast(n)) : n;
    ch.root.position.set(xs[i], 0, zs?.[i] ?? 0);
    ch.root.rotation.y = -xs[i] * 0.12;
    ch.act(pose, t, { face });
    g.add(ch.root);
  });
  return g;
};

// ---- lineups
const L = (id, title, note, names, xs, zs, cam) => ITEMS.push({ id, cat: 'people', title, note, stage: NIGHT.interior, post: PP,
  build() { const g = new THREE.Group(); stageSet(g); g.add(lineup(names, { xs, zs })); return { obj: g, cam }; } });
L('people_lineup_young', 'Cast: hero, crush, best friend', 'hero (day preset, unchanged) / crush / bestFriend / hero night variant', ['@hero', 'crush', 'bestFriend', 'heroNight'], [-1.35, -0.45, 0.45, 1.35], [0.2, 0.2, 0.2, 0.2], { pos: [0, 1.15, 8.4], target: [0, 0.95, 0], fov: 34 });
L('people_lineup_night', 'Night clothes: hero, mum, dad, kid', 'pyjamas / robes / slippers (families day presets: mum purple tee, dad green hoodie)', ['heroNight', 'mumNight', 'dadNight', 'kidNight'], [-1.35, -0.45, 0.45, 1.35], [0.2, 0.2, 0.2, 0.2], { pos: [0, 1.15, 8.4], target: [0, 0.95, 0], fov: 34 });
L('people_lineup_town', 'Townsfolk', 'mayor / guard / shopkeeper / old neighbour', ['mayor', 'guard', 'shopkeeper', 'oldNeighbour'], [-1.35, -0.45, 0.45, 1.35], [0.2, 0.2, 0.2, 0.2], { pos: [0, 1.15, 8.4], target: [0, 0.95, 0], fov: 34 });

// ---- pose sheets
const CAM3 = { pos: [0, 1.15, 8.8], target: [0, 0.95, 0], fov: 34 };
const sheet = (id, title, note, items, cam = CAM3, stageOpts = {}) => ITEMS.push({ id, cat: 'people', title, note, stage: NIGHT.interior, post: PP,
  build() {
    const g = new THREE.Group(); stageSet(g, { back: -1.2, ...stageOpts });
    const updates = [];
    items.forEach((it) => {
      const ch = makeCast(it.who ?? 'heroNight');
      const cell = new THREE.Group(); cell.position.set(...it.at); cell.rotation.y = it.ry ?? 0; cell.add(ch.root); g.add(cell);
      const apply = (t) => ch.act(it.pose, t, it.o ?? {});
      apply(it.t ?? 0.4); updates.push((t) => apply(it.animate ? t : it.t ?? 0.4));
      it.extra?.(cell, ch, g);
    });
    return { obj: g, cam, update: (t, c) => updates.forEach((u) => u(t)) };
  } });

sheet('people_poses_a', 'Poses: cower / frozenStill / handOverMouth / scream', 'HORROR_POSES.* (t closed form; tremor animates)', [
  { pose: 'cower', who: 'kidNight', at: [-1.45, 0, 0.2], ry: 0.15 }, { pose: 'frozenStill', who: 'mumNight', at: [-0.5, 0, 0.1] },
  { pose: 'handOverMouth', who: 'crush', at: [0.5, 0, 0.1] }, { pose: 'scream', who: 'heroNight', at: [1.5, 0, 0.2], ry: -0.15 },
], { pos: [0, 1.05, 8.2], target: [0, 0.9, 0], fov: 34 });
sheet('people_poses_d', 'Poses: beingDragged / kneelCrying / slowTurn', 'dragged away (arms reach back toward home), kneeling sobbing with tears, turning round (k=0, 0.55, 1)', [
  { pose: 'beingDragged', who: 'heroNight', at: [-1.7, 0, 0.1], ry: 0.25 }, { pose: 'kneelCrying', who: 'crush', at: [-0.65, 0, 0.1] },
  { pose: 'slowTurn', who: 'dadNight', at: [0.5, 0, 0.0], o: { k: 0.0 } }, { pose: 'slowTurn', who: 'dadNight', at: [1.55, 0, 0.0], o: { k: 0.6 } },
], { pos: [0, 1.0, 8.6], target: [0, 0.85, 0], fov: 34 });

// ---- temporary debug: one pose, front + three-quarter + side
for (const name of POSE_NAMES) ITEMS.push({ id: 'dbg_' + name, cat: 'dbg', title: 'dbg ' + name, stage: NIGHT.interior, post: PP,
  build() {
    const g = new THREE.Group(); stageSet(g, { back: -1.6 });
    const o = name === 'slowTurn' ? { k: 0.5 } : {};
    [[-1.3, 0], [0, 0.8], [1.3, 1.57]].forEach(([x, ry], i) => {
      const ch = makeCast(name === 'kneelCrying' ? 'crush' : 'heroNight'); const cell = new THREE.Group(); cell.position.set(x * 1.0, 0, 0); cell.rotation.y = ry; cell.add(ch.root); g.add(cell);
      ch.act(name, 0.4, o);
      if (/Door|Peephole/.test(name)) cell.add(doorSlab({ z: name === 'backAgainstDoor' ? -0.33 : name === 'listenAtDoor' ? 0.52 : 0.62, front: name !== 'backAgainstDoor' ? false : true }));
      if (name === 'peekAroundCorner') cell.add(cornerWall());
      if (name === 'hideUnderBlanket') { cell.add(bed({ top: -0.0, z0: -0.7 })); cell.add(blanketFor(ch)); ch.root.position.y = 0.3; }
    });
    return { obj: g, cam: { pos: [0, 1.3, 7.2], target: [0, 0.95, 0], fov: 36 } };
  } });

ITEMS.push({ id: 'dbg_hom', cat: 'dbg', title: 'dbg handOverMouth variants', stage: NIGHT.interior, post: PP,
  build() {
    const g = new THREE.Group(); stageSet(g, { back: -1.6 });
    [[1.9, -0.45, 0.7], [2.1, -0.4, 0.5], [1.7, -0.5, 0.9]].forEach((arm, i) => { const ch = makeCast('heroNight'); ch.root.position.set(-1.4 + i * 1.4, 0, 0); g.add(ch.root); ch.act('handOverMouth', 0.4, { arm }); });
    return { obj: g, cam: { pos: [0, 1.5, 5.2], target: [0, 1.4, 0], fov: 36 } };
  } });
