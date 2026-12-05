// The 47 shots of Episode 1. Each is a pure function (u = seconds into the shot, d = shot length, W = world, T = film time) -> { cam, mode, ... }.
// Coordinates: the hero house (library sets/house.js). Ground floor y=0, upstairs floor y=2.85. Front door in the plane z=-0.12 facing +z (street);
// hall x[-1.4,1.4] z[-0.12,-9]; stairs x[-1.33,-0.4], climbing toward -z (z=-1.2 bottom, z=-5.2 top); kitchen x[1.4,5]; bedroom (up) x[-5,-1.4];
// porch z[0,2.6]; road centre z=12. R6 rigs face +z at ry=0; ry=pi faces -z.
import { THREE, sm, TALL_MOTHER_POSES as TP } from './world.js';
import { knockPulse } from './timeline.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const lerp = (a, b, k) => a + (b - a) * k;
const V = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const C = (pos, target, fov = 50, roll = 0) => ({ pos, target, fov, roll });
// camera move A -> B over the shot with an ease (default smooth); 'lin' = constant speed
const mv = (u, d, A, B, ease = sm) => { const k = ease(u / d); return { pos: V(A.pos, B.pos, k), target: V(A.target, B.target, k), fov: lerp(A.fov, B.fov, k), roll: lerp(A.roll ?? 0, B.roll ?? 0, k) }; };
const lin = (x) => Math.min(1, Math.max(0, x));
const stairY = (z) => Math.min(2.85, Math.max(0, (-1.2 - z) / 4.0 * 2.85));
const kp = (T) => knockPulse(T);
const SIT = -0.57;
const idleTM = (t) => TP.idle(t);

export const SHOT_FNS = {
  // ================================================================ I. THE RULE
  bed_face(u, d, W, T) {   // Jonah sits up in bed, the red clock lights his face
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'scared' }); W.fill([-3.3, 4.3, -2.2], 6, 0xff6a48);
    return { cam: mv(u, d, C([-2.3, 4.3, -3.45], [-4.05, 4.6, -3.1], 38), C([-2.7, 4.4, -3.3], [-4.05, 4.6, -3.1], 34)) };
  },
  clock(u, d, W, T) {      // the red 3:00, Jonah blurred behind it
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'scared' });
    return { cam: mv(u, d, C([-3.35, 3.78, -1.0], [-4.5, 3.5, -1.75], 36), C([-3.75, 3.7, -1.2], [-4.5, 3.46, -1.75], 32)), post: { bloom: 0.25, exposure: 0.6 } };
  },
  door_knock(u, d, W, T) { // the front door from inside, light under it, the knock shakes it
    W.door(0, kp(T)); W.on('dadBootsHall');
    return { cam: mv(u, d, C([0.15, 1.5, -6.0], [0, 1.3, 0], 50), C([0.1, 1.45, -3.6], [0, 1.25, 0], 46)) };
  },
  street_shoes(u, d, W) {
    W.on('streetPair'); W.fill([-1.4, 2.4, 8.2], 90, 0xffc27a);
    return { mode: 'out', cam: mv(u, d, C([2.4, 1.35, 5.2], [-1.8, 0.4, 9.4], 56), C([0.6, 1.0, 6.4], [-2.3, 0.3, 9.3], 50)) };
  },
  boots_low(u, d, W) {
    W.on('streetPair'); W.fill([-1.2, 1.6, 8.3], 50, 0xffc27a);
    return { mode: 'out', cam: mv(u, d, C([-0.7, 0.24, 8.2], [-2.4, 0.16, 9.3], 42), C([-1.7, 0.2, 8.6], [-2.4, 0.14, 9.3], 36)) };
  },
  lawn_shoes(u, d, W) {
    W.on('lawn'); W.fill([-6.0, 2.6, 9.0], 140, 0xffc27a);
    return { mode: 'out', cam: mv(u, d, C([-1.6, 1.1, 6.6], [-7.2, 0.2, 10.2], 56), C([-4.2, 0.7, 8.4], [-7.4, 0.15, 10.2], 46)) };
  },
  house_front(u, d, W, T) {
    return { mode: 'out', cam: mv(u, d, C([-8, 1.7, 17.0], [0.5, 3.4, 0], 58), C([-5, 1.6, 14.0], [0.5, 3.2, 0], 56)) };
  },
  dad_boots(u, d, W, T) {
    W.on('dadBootsHall'); W.door(0, kp(T) * 0.4); W.fill([0.4, 0.8, -1.6], 6, 0xa8bce8);
    return { cam: mv(u, d, C([0.5, 0.55, -2.0], [0.4, 0.2, -0.3], 48), C([0.6, 0.34, -1.2], [0.55, 0.12, -0.45], 42)) };
  },

  // ================================================================ II. ONE YEAR AGO
  dad_at_door(u, d, W, T) {
    W.put('dad', [0, 0, -0.52], 0, 'listenAtDoor', T, { face: 'scared' }); W.door(0, kp(T)); W.fill([0.9, 2.0, -3.0], 9, 0xa8bce8);
    return { cam: mv(u, d, C([0.95, 1.55, -4.4], [0, 1.25, -0.4], 46), C([0.7, 1.5, -3.2], [0, 1.3, -0.4], 42)) };
  },
  peephole(u, d, W, T) {   // through the peephole: Mum on the porch, smiling too wide
    W.hideDoor(); W.putTM([0, 0, 1.0], PI, { ...idleTM(T), hz: 0.12 + 0.03 * sin(T * 1.1) }, T, 1); W.porchKey.intensity = 40; W.porchKey.position.set(0.5, 2.0, 2.3);
    return { cam: mv(u, d, C([0, 1.7, -0.3], [0, 1.95, 1.2], 92), C([0, 1.7, -0.3], [0, 1.98, 1.2], 84)), peephole: true, mode: 'out' };
  },
  door_open(u, d, W, T) {  // Dad opens: the porch light floods the hall
    const o = sm(u / 1.6) * 1.35; W.door(o, 0); W.spill.intensity = 120 * sm(u / 1.4); W.porchKey.intensity = 10 * sm(u / 1.4);
    W.put('dad', [-0.2, 0, -0.85], 0, 'reach', T, { face: 'numb', over: { armR: [0.9, 0, 0.1] } }); W.putTM([0.1, 0, 2.3], PI, idleTM(T), T, 1);
    return { cam: mv(u, d, C([0.9, 1.5, -5.0], [0.1, 1.6, 0.6], 46), C([0.8, 1.5, -4.0], [0.1, 1.6, 0.6], 44)) };
  },
  shadow_reach(u, d, W, T) {   // from the porch: Dad frozen in the lit doorway, a long dark arm slides in from the left of frame; the light dies
    W.mode('out'); W.door(1.35, 0); W.spill.intensity = 40; W.porchKey.intensity = 0;
    W.put('dad', [0.1, 0, -0.45], 0, 'frozen', T, { face: 'terror' }); W.putTM([-1.9 + 0.5 * sm(u / 1.8), 0, 2.2], PI / 2, TP.reach(T), T, 0);
    return { mode: 'out', cam: mv(u, d, C([0.9, 1.45, 5.2], [-0.2, 1.7, 0.4], 50), C([0.6, 1.45, 4.6], [-0.2, 1.75, 0.4], 46)), dipOut: 0.4, porchOff: 0.7 };
  },
  dawn_boots(u, d, W, T) {
    W.on('dadBootsPorch'); W.door(0.25, 0);
    return { mode: 'dawn', cam: mv(u, d, C([0.9, 0.55, 2.7], [0, 0.18, 1.2], 50), C([0.4, 0.4, 2.2], [0, 0.15, 1.25], 44)), post: { tint: [1.04, 1.02, 1.0], saturation: 0.55, contrast: 1.0, lift: [0.02, 0.02, 0.025], exposure: 1 }, dipIn: 0.3 };
  },
  mum_returns(u, d, W, T) {
    W.door(1.3, 0); W.spill.intensity = 40; W.mode('dawn');
    W.put('pip', [-0.65, 0, -3.1], 0, 'idle', T, { face: 'neutral' }); W.put('mara', [0.5, 0, -3.3], 0, 'idle', T, { face: 'scared' });
    W.putTM([0.0, 0, lerp(-0.2, -1.2, sm(u / d))], PI, TP.walk(T * 0.6), T, 1);
    return { mode: 'dawn', cam: mv(u, d, C([-0.1, 1.2, -6.6], [0.0, 1.5, -0.6], 50), C([-0.1, 1.2, -6.0], [0.0, 1.55, -0.6], 46)), post: { tint: [1.0, 1.0, 1.04], saturation: 0.7, contrast: 1.04 } };
  },
  mum_hug(u, d, W, T) {
    W.put('pip', [0.05, 0, -1.7], 0, 'reach', T, { face: 'neutral', over: { armL: [1.2, 0, 0.2], armR: [1.2, 0, 0.2] } }); W.putTM([0.05, 0, -1.2], PI, { ...idleTM(T), hz: 0.08 + 0.1 * sm((u - 1.0) / 0.8) }, T, 1); W.fill([0.9, 1.8, -4.0], 14, 0xffd0a0);
    return { cam: mv(u, d, C([0.9, 1.3, -5.2], [0.05, 1.5, -1.3], 42), C([0.6, 1.35, -4.4], [0.05, 1.6, -1.3], 38)), post: { exposure: 0.8 } };
  },
  night1(u, d, W, T) {     // NIGHT 1: Pip on the stairs with the bear
    const f = kp(T);
    W.put('pip', [-0.85, stairY(-2.2), -2.2], 0, 'cower', T, { face: 'terror', over: { lean: [0.42 + 0.2 * f, 0, 0] } }); W.fill([0.2, 1.8, -0.2], 4, 0xa8bce8);
    return { cam: mv(u, d, C([-0.7, 0.95, -0.05], [-0.85, 1.3, -2.2], 56), C([-0.75, 0.9, -0.1], [-0.85, 1.3, -2.2], 50)), post: { exposure: 0.6 } };
  },
  night100(u, d, W, T) {   // NIGHT 100: Mara on the landing
    const f = kp(T);
    W.put('mara', [-0.7, 2.85, -5.6], 0, 'sitFloor', T, { face: 'numb', over: { head: [0.1 + 0.2 * f, 0, 0] } }); W.fill([0.2, 4.6, -3.4], 12, 0xa8bce8);
    return { cam: mv(u, d, C([-0.8, 2.3, -1.5], [-0.7, 3.7, -5.6], 50), C([-0.8, 2.6, -2.2], [-0.7, 3.7, -5.6], 46)) };
  },
  night364(u, d, W, T) {   // NIGHT 364: Jonah does not flinch any more
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'numb' }); W.fill([-3.3, 4.4, -2.2], 5, 0xff6a48);
    return { cam: mv(u, d, C([-2.5, 4.55, -1.9], [-4.05, 4.45, -3.1], 44), C([-2.55, 4.65, -2.3], [-4.05, 4.55, -3.1], 38)) };
  },
  kitchen_tea(u, d, W, T) {
    W.putTM([3.85, 0, -4.15], -0.81, { ...idleTM(T), hz: 0.05 }, T, 1); W.fill([2.0, 1.8, -3.0], 8, 0xb8ccff);
    return { cam: mv(u, d, C([1.5, 1.25, -2.0], [4.0, 1.4, -4.4], 64), C([1.9, 1.25, -2.4], [4.0, 1.5, -4.4], 58)) };
  },
  jonah_awake(u, d, W, T) {
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'numb' }); W.fill([-3.3, 4.4, -2.2], 5, 0xff6a48);
    return { cam: mv(u, d, C([-2.3, 4.7, -2.3], [-4.05, 4.6, -3.1], 36), C([-2.55, 4.7, -2.6], [-4.05, 4.6, -3.1], 32)) };
  },

  // ================================================================ III. TONIGHT
  clock365(u, d, W, T) {
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'scared' });
    return { cam: mv(u, d, C([-3.5, 3.8, -1.0], [-4.5, 3.5, -1.75], 34), C([-3.9, 3.72, -1.25], [-4.5, 3.46, -1.75], 30)), post: { bloom: 0.25, exposure: 0.6 } };
  },
  jonah_wakes(u, d, W, T) {
    W.put('jonah', [-4.05, 3.38, -3.1], PI / 2, 'hideUnderBlanket', T, { face: 'scared', over: { lean: [0.35, 0, 0] } }); W.fill([-2.2, 4.8, -2.4], 6, 0xa8bce8);
    return { cam: mv(u, d, C([-1.7, 4.7, -5.0], [-3.8, 4.45, -3.1], 52), C([-2.0, 4.65, -4.5], [-3.8, 4.45, -3.1], 46)) };
  },
  stairs_down(u, d, W, T) {
    return { cam: mv(u, d, C([-0.8, 4.45, -5.65], [-0.95, 2.9, -1.6], 58), C([-0.85, 4.1, -4.9], [-0.95, 2.0, -1.4], 55)) };
  },
  descend(u, d, W, T) {
    const k = lin(u / d), z = lerp(-4.4, -2.2, k);
    W.put('jonah', [-0.85, stairY(z) + 0.02, z], 0, 'walk', T * 0.55, { face: 'scared' }); W.fill([-0.2, 1.8, z + 1.8], 10, 0xa8bce8);
    return { cam: mv(u, d, C([-0.3, 1.2, -0.3], [-0.85, 1.9, -3.5], 56), C([-0.3, 1.15, -0.4], [-0.85, 1.7, -3.0], 52)) };
  },
  kitchen_mum(u, d, W, T) {
    W.putTM([3.6, 0, -2.95], -PI / 2, { ...idleTM(T), hz: 0.05 }, T, 1); W.fill([1.5, 1.8, -2.4], 6, 0xb8ccff);
    return { cam: mv(u, d, C([0.6, 1.55, -2.3], [3.6, 1.75, -3.0], 52), C([1.0, 1.6, -2.4], [3.6, 1.85, -3.0], 46)) };
  },
  siblings(u, d, W, T) {
    W.put('mara', [-0.7, 2.85, -5.75], 0, 'frozen', T, { face: 'scared' }); W.put('pip', [-1.0, 2.85, -5.6], 0, 'hideUnderBlanket', T, { face: 'terror', over: { body: { y: 0 }, legL: [0, 0, 0], legR: [0, 0, 0] } }); W.fill([0.2, 3.6, -2.4], 6, 0xa8bce8);
    return { cam: mv(u, d, C([-0.75, 1.9, -2.6], [-0.85, 3.5, -5.6], 62), C([-0.8, 2.3, -3.3], [-0.85, 3.6, -5.6], 58)) };
  },
  joey_knock(u, d, W, T) {
    W.door(0, kp(T)); W.put('jonah', [-0.1, 0, -1.7], 0, 'frozen', T, { face: 'scared' }); W.on('dadBootsHall');
    return { cam: mv(u, d, C([0.9, 1.5, -5.2], [0, 1.3, 0], 46), C([0.8, 1.5, -4.4], [0, 1.3, 0], 42)) };
  },
  jonah_face(u, d, W, T) {   // (hall pendants hang at x=0, z=-2.2 / -6.4, the console table at x=1.15 z=-1.55, the open cupboard at x=-0.4 z=-2.75: keep the lens clear of them)
    W.put('jonah', [0.4, 0, -4.4], 0, 'frozen', T, { face: 'terror' }); W.fill([0.9, 2.3, -1.4], 22, 0xffc890); W.door(0, 0.2);
    return { cam: mv(u, d, C([0.45, 1.3, -0.3], [0.4, 1.7, -4.4], 36), C([0.45, 1.35, -0.45], [0.4, 1.72, -4.4], 32)) };
  },
  mum_tilt(u, d, W, T) {   // wide: Mum at the far end of the hall, head tilted, all of her in frame
    W.putTM([0.75, 0, -5.0], 0, TP.headTilt(T + 1.5 + u * 0.4), T, 1); W.fill([0.4, 2.0, -3.0], 14, 0xffc890);
    return { cam: mv(u, d, C([0.1, 1.5, -0.9], [0.65, 1.55, -5.0], 48), C([0.2, 1.55, -1.3], [0.7, 1.7, -5.0], 42)) };
  },
  scale(u, d, W, T) {      // Mum and Pip side by side from a low camera: she towers over the child
    W.put('pip', [0.95, 0, -4.2], 0, 'idle', T, { face: 'scared' }); W.putTM([0.1, 0, lerp(-4.6, -4.3, sm(u / d))], 0, TP.idle(T), T, 1); W.fill([0.5, 1.4, -1.6], 12, 0xffd0a0);
    return { cam: mv(u, d, C([0.5, 0.8, -0.4], [0.5, 1.5, -4.4], 62), C([0.5, 0.85, -0.7], [0.5, 1.6, -4.4], 58)) };
  },
  to_door(u, d, W, T) {
    const k = sm(u / d), z = lerp(-2.8, -1.0, k);
    W.put('jonah', [0.4, 0, z], 0, 'walk', T * 0.5, { face: 'numb' }); W.put('mara', [-0.5, 0, -3.1], 0, 'reach', T, { face: 'terror', over: { armR: [1.5, 0, 0.1] } }); W.door(0, kp(T) * 0.2);
    return { cam: mv(u, d, C([0.3, 1.5, -6.4], [0.1, 1.3, -0.5], 48), C([0.3, 1.5, -5.4], [0.1, 1.3, -0.4], 44)) };
  },
  mum_dont(u, d, W, T) {
    W.putTM([0.55, 0, -4.8], 0, { ...idleTM(T), hz: 0.12 }, T, 1); W.fill([0.3, 2.2, -2.6], 14, 0xffc890);
    return { cam: mv(u, d, C([0.35, 2.0, -2.5], [0.55, 2.05, -4.8], 38), C([0.4, 2.02, -2.9], [0.55, 2.05, -4.8], 32)) };
  },
  hand_knob(u, d, W, T) {
    W.door(0, 0);
    W.put('jonah', [0.05, 0, -0.95], 0, 'reach', T, { face: 'scared' }); W.fill([1.0, 2.0, -2.2], 10, 0xffc890);
    return { cam: mv(u, d, C([1.1, 1.75, -5.4], [0.2, 1.65, -0.6], 46), C([1.0, 1.75, -4.6], [0.2, 1.6, -0.55], 42)) };
  },
  open(u, d, W, T) {
    const o = sm(u / 1.6) * 1.45; W.door(o, 0); W.spill.intensity = 130 * sm(u / 1.2); W.porchKey.intensity = 12 * sm(u / 1.0);
    W.put('jonah', [-0.35, 0, -1.2 - 0.3 * sm(u / d)], 0, 'stumbleBack', T * 0.3, { face: 'scared', over: { body: { rx: 0 }, lean: [0.0, 0, 0], armL: [0.7, 0, 0.35], armR: [0.7, 0, 0.35] } }); W.put('realMum', [0.2, 0, 1.45], PI, 'idle', T, { face: 'crying' });
    return { cam: mv(u, d, C([0.9, 1.5, -7.6], [0.1, 1.5, 0.6], 44), C([0.8, 1.5, -6.6], [0.1, 1.5, 0.6], 42)) };
  },

  // ================================================================ IV. THE DOOR
  real_mum(u, d, W, T) {
    W.door(1.45, 0); W.porchKey.intensity = 14; W.mode('out'); W.on('vapourMum'); W.X.vapourMum.position.set(0.2, 0, 1.45);
    W.put('realMum', [0.2, 0, 1.45], PI, 'idle', T, { face: 'crying' }); W.spill.intensity = 40;
    return { mode: 'out', cam: mv(u, d, C([0.5, 1.7, -1.0], [0.2, 1.62, 1.5], 40), C([0.4, 1.72, -0.5], [0.2, 1.68, 1.5], 34)) };
  },
  embrace(u, d, W, T) {    // over Mum's shoulder: Jonah's face as they hold each other
    W.door(1.45, 0); W.porchKey.intensity = 6; const g = sm(u / 1.0);
    W.put('jonah', [0.2, 0, lerp(0.25, 0.8, g)], 0, 'reach', T, { face: 'crying', over: { armL: [1.0, 0, 0.45], armR: [1.0, 0, 0.45], head: [0.1, 0, 0] } });
    W.put('realMum', [0.2, 0, 1.4], PI, 'reach', T, { face: 'crying', over: { armL: [1.0, 0, 0.45], armR: [1.0, 0, 0.45] } }); W.on('vapourMum'); W.X.vapourMum.position.set(0.2, 0, 1.4);
    return { mode: 'out', cam: mv(u, d, C([-1.9, 1.7, 4.2], [0.2, 1.7, 1.1], 42), C([-1.5, 1.75, 3.7], [0.2, 1.75, 1.1], 38)), porchOff: 0.6 };
  },
  unmask(u, d, W, T) {     // over Mum and Jonah's backs: the Mum in the hall unfolds into the Tall Mother
    const k = sm((u - 0.4) / 2.0); W.door(1.45, 0); W.spill.intensity = 60; W.hallRim.intensity = 14;
    W.put('realMum', [0.85, 0, 1.3], PI + 0.3, 'idle', T, { face: 'scared', over: { armL: [1.5, 0, 0.3], armR: [0.4, 0, 0.3] } }); W.put('jonah', [-0.7, 0, 1.2], PI - 0.2, 'idle', T, { face: 'terror' });
    W.putTM([0.1, 0, -1.7], 0, { ...TP.headTilt(T * 0.8 + 1.0), ...(k > 0.3 ? { lean: 0.25 + 0.3 * k, nk: 0.2 } : {}) }, T, 1 - k);
    return { mode: 'out', cam: mv(u, d, C([0.1, 1.5, 6.4], [0.1, 1.8, -1.7], 46), C([0.1, 1.5, 5.6], [0.1, 1.95, -1.7], 42)), porchOff: 0.6 };
  },
  run_cmd(u, d, W, T) {
    W.door(1.45, 0); W.porchKey.intensity = 14; W.on('vapourMum'); W.X.vapourMum.position.set(0.2, 0, 1.45);
    W.put('realMum', [0.2, 0, 1.45], 0, 'idle', T, { face: 'scream' });
    return { mode: 'out', cam: mv(u, d, C([0.6, 1.7, 4.8], [0.2, 1.7, 1.4], 40), C([0.45, 1.75, 4.2], [0.2, 1.72, 1.4], 34)), porchOff: 0.5, post: { exposure: 0.85 } };
  },
  run_street(u, d, W, T) {
    const k = u / d, z = lerp(3.0, 10.5, k), rt = T * 1.35;
    W.put('jonah', [-0.2, 0, z], 0, 'run', rt, { face: 'scream' }); W.put('realMum', [0.6, 0, z - 0.6], 0, 'run', rt + 0.3, { face: 'scared' });
    W.put('mara', [-1.0, 0, z - 1.1], 0, 'run', rt + 0.5, { face: 'scream' }); W.put('pip', [0.1, 0, z - 1.7], 0, 'run', rt + 0.2, { face: 'scream' });
    return { mode: 'out', cam: mv(u, d, C([0.0, 1.0, 9.0], [0.0, 1.2, 3.0], 60), C([0.2, 1.1, 14.5], [0.0, 1.2, 6.0], 56), lin) };
  },
  tm_doorway(u, d, W, T) {
    W.door(1.5, 0); W.spill.intensity = 50; W.hallRim.intensity = 10;
    W.putTM([0.05, 0, -1.0], 0, { ...TP.crouchUnderDoor(T), hz: 0.5 + 0.9 * sm((u - 0.6) / 1.2) }, T, 0);
    return { mode: 'out', cam: mv(u, d, C([0.4, 1.3, 9.0], [0.05, 1.6, 0.0], 40), C([0.2, 1.3, 7.2], [0.05, 1.6, 0.0], 34)) };
  },
  door_shut(u, d, W, T) {
    const o = 1.45 * (1 - sm((u - 0.3) / 0.35)); W.door(o, 0); W.spill.intensity = 40 * (1 - sm((u - 0.3) / 0.35));
    W.putTM([0.05, 0, -1.0], 0, TP.crouchUnderDoor(T), T, 0);
    return { mode: 'out', cam: mv(u, d, C([0.7, 1.45, 6.2], [0, 1.5, 0], 50), C([0.5, 1.4, 5.0], [0, 1.5, 0], 46)), porchOff: sm((u - 0.8) / 0.3), thump: 2 };
  },
  shoes_hall(u, d, W, T) {
    W.on('famShoes'); W.X.famShoes.position.set(0.0, 0, -1.3); W.fill([0.3, 1.0, -3.0], 8, 0xa8bce8);
    W.putTM([0.1, 0, -0.45], PI, { ...TP.crouchUnderDoor(T), hz: 0.7, hip: 0.3 }, T, 0);
    return { cam: mv(u, d, C([0.5, 0.4, -5.0], [0.0, 0.8, -0.8], 52), C([0.35, 0.35, -4.4], [0.0, 0.85, -0.8], 48)) };
  },
  next_night(u, d, W, T) {
    const f = sm(u / 1.2);
    W.put('jonah', [0.0, 0, 1.45], PI, 'knock', T, { face: 'terror', over: { armR: [lerp(0.3, 1.5, f), 0, 0.05] } }); W.put('realMum', [0.6, 0, 2.0], PI, 'idle', T, { face: 'scared' });
    W.put('mara', [-0.6, 0, 2.0], PI, 'cower', T * 0.3, { face: 'scared', over: { body: { y: 0 }, legL: [0, 0, 0.05], legR: [0, 0, 0.05], lean: [0.1, 0, 0] } }); W.put('pip', [0.0, 0, 2.3], PI, 'idle', T, { face: 'crying' });
    W.on('vapourJ'); W.X.vapourJ.position.set(0, 0, 1.45); W.porchKey.intensity = 8;
    return { mode: 'out', cam: mv(u, d, C([0.6, 1.6, 8.0], [0.0, 1.45, 1.2], 54), C([0.4, 1.55, 7.0], [0.0, 1.45, 1.2], 50)) };
  },
  plea(u, d, W, T) {
    W.door(0, kp(T)); W.put('jonah', [0.15, 0, 0.75], PI, 'knock', T * 0.4 + 0.2, { face: 'crying' }); W.on('vapourJ'); W.X.vapourJ.position.set(0.15, 0, 0.75); W.porchKey.intensity = 8;
    return { mode: 'out', cam: mv(u, d, C([0.9, 1.65, 5.2], [0.1, 1.5, 0.5], 46), C([0.7, 1.65, 4.6], [0.1, 1.55, 0.5], 42)) };
  },
  listen(u, d, W, T) {
    W.putTM([0.3, 0, -1.6], PI / 2 + 0.7, { ...idleTM(T), hz: 0.25 + 0.05 * sin(T) }, T, 1); W.door(0, kp(T)); W.fill([1.0, 1.9, -2.6], 8, 0xffc890);
    return { cam: mv(u, d, C([1.1, 1.6, -3.9], [0.2, 1.9, -1.6], 48), C([1.0, 1.7, -3.2], [0.2, 1.95, -1.6], 40)) };
  },
  house_end(u, d, W, T) {
    W.put('jonah', [0.0, 0, 1.45], PI, 'idle', T, { face: 'terror' }); W.put('realMum', [0.55, 0, 1.9], PI, 'idle', T, { face: 'scared' }); W.put('mara', [-0.5, 0, 1.9], PI, 'idle', T, { face: 'scared' }); W.put('pip', [0.0, 0, 2.2], PI, 'idle', T, { face: 'crying' });
    return { mode: 'out', cam: mv(u, d, C([-6, 1.8, 15.5], [0.5, 3.0, 0], 58), C([-3.5, 1.7, 12.5], [0.3, 2.4, 0.5], 54)) };
  },
  porch_end(u, d, W, T) {
    W.door(0, kp(T)); W.put('jonah', [0.0, 0, 1.2], PI, 'knock', T, { face: 'crying' }); W.put('realMum', [0.6, 0, 1.85], PI, 'idle', T, { face: 'scared' }); W.put('pip', [-0.4, 0, 1.85], PI, 'idle', T, { face: 'crying' }); W.put('mara', [-1.0, 0, 1.8], PI, 'idle', T, { face: 'scared' });
    W.on('vapourJ'); W.X.vapourJ.position.set(0, 0, 1.2); W.porchKey.intensity = 8;
    return { mode: 'out', cam: mv(u, d, C([-1.8, 1.7, 6.4], [0.0, 1.4, 0.9], 50), C([-1.0, 1.65, 5.4], [0.0, 1.4, 0.7], 46)), dipOut: 0.3 };
  },
};
