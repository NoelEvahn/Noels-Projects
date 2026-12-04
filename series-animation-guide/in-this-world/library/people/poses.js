// Horror POSES / FACES for the people rig (character.js is NOT edited). Everything is a closed-form function of time.
//
//   const ch = horrorRig(makeCharacter(PRESETS.hero));          // adds ch.act / ch.faceH / tears (idempotent)
//   ch.act('cower', t);                                        // pose + face + body offset in one call
//   ch.act('scream', t, { face: 'silentScream' });             // override the face
//   ch.faceH('tearful', t);                                    // faces only
//   HORROR_POSES.cower(t, opts)  -> joint dict for ch.pose()   (extra keys: _root {x,z,ry}, _face, _wink, _need)
//   HORROR_FACES.terror(t)       -> dict for ch.face()         (extra keys: tears 0..1, _wink)
//
// Joint conventions of the rig (verified): aL* is the +x arm, aR* the -x arm; f = forward swing (rad), s = sideways raise (out), e = elbow bend;
// lean = forward lean of the upper body, hx>0 = head looks down, hy>0 = head turns toward +x, roll>0 = top of body tips toward -x.
// Body offsets (_root) move ch.body (x, z, ry) so ch.root stays yours to place.
import * as THREE from 'three';
import { mat, add, sph, cap, clamp, lerp, smooth } from '/lib/util.js';
import { POSES, FACES, HANDS } from '/lib/character.js';

const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const trem = (t, a = 1, f = 31) => sin(t * f) * 0.5 * a + sin(t * (f * 1.7) + 1.3) * 0.5 * a;      // fast fear tremor, always in [-a, a]
const breathe = (t, a = 1) => sin(t * 2.0) * a;

// extra hand gestures (arrays are [thumb,index,middle,ring,pinky] curl 0..1)
export const HORROR_HANDS = {
  claw: [0.25, 0.5, 0.55, 0.55, 0.5], grasp: [0.4, 0.62, 0.66, 0.66, 0.62], clutch: [0.55, 0.8, 0.85, 0.85, 0.8],
  braced: [0.0, -0.1, -0.05, -0.05, -0.1], reach: [0.1, 0.08, 0.1, 0.12, 0.15],
};
const H = (name) => HORROR_HANDS[name] ?? HANDS[name] ?? name;

// ------------------------------------------------------------------------------------------- POSES
// Each pose(t, o) returns the rig's joint dict plus: _face (default face name), _root {x,z,ry}, _wink 'L'|'R', _need (what prop it expects).
export const HORROR_POSES = {
  // balled up on the floor, arms over the head, trembling
  cower: (t = 0, o = {}) => ({
    plant: true, lean: 0.62, hx: 0.55, squash: 0.97, bob: trem(t, 0.006),
    aLf: 2.55, aLe: 2.35, aLs: 0.35, aRf: 2.45, aRe: 2.4, aRs: 0.35, hL: H('claw'), hR: H('clutch'),
    lLf: 1.45, lRf: 1.45, lLk: 2.45, lRk: 2.45, lLs: 0.22, lRs: 0.22, footFlat: 0.7, twist: trem(t, 0.03, 23),
    _face: 'terror', _root: { x: 0, z: 0, ry: 0 },
  }),
  // caught mid-stride and frozen: one foot hanging in the air, arms splayed and stiff, head turned toward the sound
  frozenStill: (t = 0, o = {}) => ({
    bob: 0.02, lean: -0.1, hx: -0.1, hy: 0.42, hz: 0.06, squash: 1.0,
    aLf: 0.35, aLs: 0.72, aLe: 0.55, aRf: -0.1, aRs: 0.6, aRe: 0.45, hL: H('claw'), hR: H('claw'),
    lLf: 0.95, lLk: 1.35, lRf: -0.08, lRk: 0.1, lLs: 0.06, lRs: 0.05, _face: 'wideEyes',
  }),
  // sitting up in bed, knees up, the blanket pulled to the nose (use blanketFor(ch) / bed())
  hideUnderBlanket: (t = 0, o = {}) => ({
    bob: -0.31 + trem(t, 0.004), lean: -0.22, hx: 0.05, squash: 1.0,
    aLf: 1.18, aLs: 0.5, aLe: 2.25, aRf: 1.18, aRs: 0.5, aRe: 2.25, hL: H('clutch'), hR: H('clutch'),
    lLf: 2.0, lRf: 2.0, lLk: 2.25, lRk: 2.25, lLs: 0.16, lRs: 0.16, footFlat: 1, _face: 'wideEyes', _need: 'bed',
    _root: { x: 0, z: -0.18, ry: 0 },
  }),
  // body behind a wall, only the head and fingers show past the corner (use cornerWall(); wall edge ~x=+0.18, wall front at z=+0.32)
  peekAroundCorner: (t = 0, o = {}) => {
    const k = o.k ?? 1;                                 // 0 = hidden, 1 = fully peeking
    const side = o.side ?? 1;
    const leanX = smooth(k);
    return {
      bob: -0.015, lean: 0.12, roll: -0.42 * leanX * side, hz: 0.28 * leanX * side, hy: -0.05 * side, hx: 0.04,
      aLf: 1.6, aLs: -0.22, aLe: 0.95, aRf: 0.3, aRs: 0.1, aRe: 0.8, hL: H('claw'), hR: H('clutch'), wL: 0.0,
      lLk: 0.1, lRk: 0.1, _face: 'wideEyes', _wink: o.wink, _need: 'cornerWall',
      _root: { x: 0.15 * leanX, z: 0, ry: 0 },
    };
  },
  // pressed flat against a door behind (door plane z=-0.30), palms on the wood, heart in the throat
  backAgainstDoor: (t = 0, o = {}) => ({
    bob: -0.02, lean: -0.09, hx: -0.12, squash: 1.0,
    aLf: -0.52, aLs: 0.44, aLe: 0.04, aRf: -0.52, aRs: 0.44, aRe: 0.04, hL: H('braced'), hR: H('braced'),
    lLk: 0.12, lRk: 0.12, lLs: 0.08, lRs: 0.08, _face: 'terror', _need: 'door at z=-0.30',
  }),
  // a hand clamped over the mouth, the other fist at the chest: the sound is swallowed
  handOverMouth: (t = 0, o = {}) => ({
    bob: -0.02 + trem(t, 0.004), lean: -0.1, hx: 0.02, squash: 1.0,
    twist: o.tw ?? 0.45, hy: -(o.tw ?? 0.45) * 0.95, aRf: o.arm?.[0] ?? 1.8, aRs: o.arm?.[1] ?? -0.52, aRe: o.arm?.[2] ?? 0.82, aLf: 0.7, aLs: 0.3, aLe: 1.7, hR: H('open'), hL: H('clutch'), wR: 0.0, _hs: { R: 1.8 },
    lLk: 0.15, lRk: 0.15, _face: 'wideEyes',
  }),
  // head thrown back, fists clenched, the whole body one scream
  scream: (t = 0, o = {}) => {
    const k = o.k ?? 1, v = 0.5 + 0.5 * sin(t * 18);
    return {
      bob: 0.02 * k, lean: -0.16 * k, hx: -0.3 * k, squash: lerp(1, 1.035, v * k),
      aLf: 0.25, aLs: 0.5, aLe: 0.6, aRf: 0.25, aRs: 0.5, aRe: 0.6, hL: H('fist'), hR: H('fist'),
      lLk: 0.24, lRk: 0.24, lLs: 0.12, lRs: 0.12, _face: 'scream',
    };
  },
  // ear against a door (door plane z=+0.52 in front), one palm flat on the wood
  listenAtDoor: (t = 0, o = {}) => ({
    bob: -0.05, lean: 0.2, hy: 1.12 * (o.side ?? 1), hx: 0.04, hz: 0.18 * (o.side ?? 1), squash: 1.0,
    aRf: 1.6, aRs: 0.1, aRe: 0.35, aLf: 0.55, aLs: 0.18, aLe: 1.3, hR: H('braced'), hL: H('clutch'),
    lLf: 0.1, lLk: 0.2, lRk: 0.12, _face: 'wideEyes', _need: 'door at z=+0.52',
  }),
  // stooped to the peephole, one eye shut, a hand on the door (door plane z=+0.62, peephole ~1.55 m)
  lookThroughPeephole: (t = 0, o = {}) => ({
    bob: -0.1, lean: 0.34, hx: -0.1, squash: 1.0, hz: 0.0,
    aLf: 1.45, aLs: 0.15, aLe: 0.5, aLf_: 0, aRf: 0.8, aRs: 0.15, aRe: 1.5, hL: H('braced'), hR: H('clutch'),
    lLf: 0.3, lRf: 0.05, lLk: 0.42, lRk: 0.2, _face: 'wideEyes', _wink: 'R', _need: 'door at z=+0.62',
  }),
  // flashlight held out in the right hand, left hand bracing under it, creeping forward
  holdFlashlight: (t = 0, o = {}) => ({
    bob: -0.05, lean: 0.14, hx: 0.0, hy: sin(t * 0.7) * 0.18, squash: 1.0,
    aRf: 1.42, aRs: 0.12, aRe: 0.42, aLf: 1.12, aLs: 0.28, aLe: 1.5, hR: H('grip'), hL: H('braced'),
    lLf: 0.34, lRf: -0.12, lLk: 0.5, lRk: 0.2, _face: 'wideEyes',
  }),
  // dragged away: body leaning back, heels skidding, arms thrown forward toward where they came from
  beingDragged: (t = 0, o = {}) => {
    const v = trem(t, 1, 11), reach = o.reach ?? 1;
    return {
      bob: -0.2, lean: -0.62, hx: -0.28, squash: 1.0, twist: v * 0.12, roll: v * 0.05,
      aLf: 2.55 * reach + v * 0.12, aLs: 0.22, aLe: 0.15, aRf: 2.3 * reach - v * 0.12, aRs: 0.34, aRe: 0.2,
      hL: H('claw'), hR: H('spread'),
      lLf: 1.0 + v * 0.1, lRf: 0.55 - v * 0.1, lLk: 0.1, lRk: 0.12, lLs: 0.12, lRs: 0.12, footFlat: 0.2,
      _face: 'silentScream', _root: { x: 0, z: 0, ry: 0 },
    };
  },
  // both knees on the floor, face in the hands, shoulders shaking
  kneelCrying: (t = 0, o = {}) => {
    const sob = sin(t * 9) * 0.5 + 0.5, s2 = sin(t * 4.5);
    return {
      bob: -0.285 + sob * 0.006, lean: 0.4 + sob * 0.025, hx: 0.22, squash: 1.0,
      aLf: 1.95, aLs: -0.05, aLe: 2.35, aRf: 1.95, aRs: -0.05, aRe: 2.35, hL: H('open'), hR: H('open'),
      lLf: 0.05, lRf: 0.05, lLk: 1.62, lRk: 1.62, lLs: 0.1, lRs: 0.1, footFlat: 1, twist: s2 * 0.015,
      _face: 'tearful',
    };
  },
  // turn around slowly: the head leads the body. k = 0..1 progress (or o.dur seconds from t=0). Starts with the back to camera.
  slowTurn: (t = 0, o = {}) => {
    const dur = o.dur ?? 6, k = o.k ?? clamp(t / dur), from = o.from ?? PI, to = o.to ?? 0;
    const e = smooth(k), eh = smooth(clamp(k * 1.7));
    const body = lerp(from, to, e), head = lerp(from, to, eh);
    let rel = ((head - body + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
    return {
      bob: 0, lean: 0.0, hy: clamp(rel, -1.35, 1.35), hx: 0.02, squash: 1.0,
      aLs: 0.16, aRs: 0.16, aLe: 0.2, aRe: 0.2, hL: H('relaxed'), hR: H('relaxed'),
      lLf: e < 0.98 ? sin(k * PI * 5) * 0.06 : 0, lRf: e < 0.98 ? -sin(k * PI * 5) * 0.06 : 0,
      _face: o.face ?? (k < 0.45 ? 'numb' : 'wideEyes'), _root: { x: 0, z: 0, ry: body },
    };
  },
};
HORROR_POSES.freeze = HORROR_POSES.frozenStill;
HORROR_POSES.hide = HORROR_POSES.hideUnderBlanket;

// ------------------------------------------------------------------------------------------- FACES
// dicts for ch.face(); extras: tears (0..1), _wink. pupils jitter closed form (fear tremor).
export const HORROR_FACES = {
  terror: (t = 0) => ({ mouthK: [1.25, 1.3], open: 0.7, wide: 1.1, teeth: true, brow: 1, browTilt: 0.85, eye: 1.5, pupilSize: 0.42, pupil: [trem(t, 0.16, 37), trem(t, 0.12, 29) * 0.8], smile: 0, lid: 0, blink: false }),
  silentScream: (t = 0) => ({ mouthK: [1.5, 1.7], open: 1, wide: 1.55, teeth: true, brow: 1, browTilt: 0.5, eye: 1.55, pupilSize: 0.34, pupil: [trem(t, 0.08, 41), 0.1], smile: 0, lid: 0, blink: false }),
  numb: (t = 0) => ({ open: 0, smile: -0.05, brow: -0.1, browTilt: 0, eye: 0.95, lid: 0.42, pupilSize: 0.7, pupil: [0.1, -0.35], blink: false }),
  wideEyes: (t = 0) => ({ open: 0.1, smile: 0, brow: 0.9, browTilt: 0.35, eye: 1.42, pupilSize: 0.5, pupil: [trem(t, 0.07, 17), trem(t, 0.05, 13)], lid: 0, blink: false }),
  tearful: (t = 0) => ({ open: 0.18, smile: -0.8, brow: 0.45, browTilt: 0.75, eye: 1.1, lid: 0.2, pupilSize: 1.15, pupil: [0, -0.15], tears: 1, blink: false }),
  // the town's smile, held a beat too long (townsfolk)
  rictus: (t = 0) => ({ open: 0.12, smile: 1, wide: 1.55, teeth: true, brow: 0.1, browTilt: 0, eye: 1.2, pupilSize: 0.55, lid: 0, blink: false }),
};

// ------------------------------------------------------------------------------------------- tears
const TEAR_M = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.72, emissive: 0x6a8ab0, emissiveIntensity: 0.35, clearcoat: 1 });
function buildTears(ch) {
  const R = ch.R, g = new THREE.Group(); g.visible = false; ch.head.add(g);
  const sides = [];
  for (const s of [-1, 1]) {
    const sg = new THREE.Group(); g.add(sg);
    // points on the head surface from under the eye down the cheek (spherical-ish)
    const P = (x, y) => { const z = Math.sqrt(Math.max(0.0001, 1 - x * x - (y / 0.98) * (y / 0.98))); return new THREE.Vector3(s * x * R, y * R * 0.98 - 0, z * R); };
    const path = [[0.30, -0.02], [0.325, -0.14], [0.35, -0.26], [0.375, -0.38], [0.40, -0.5], [0.41, -0.6]];
    const streak = [];
    for (let i = 0; i < path.length; i++) {
      const p = P(...path[i]); const n = p.clone().normalize();
      const m = new THREE.Mesh(new THREE.SphereGeometry(R * (0.04 - i * 0.0018), 10, 8), TEAR_M);
      m.position.copy(p).addScaledVector(n, R * 0.004); m.scale.set(1, 1.5, 0.5); m.lookAt(p.clone().multiplyScalar(3)); m.castShadow = false; sg.add(m); streak.push(m);
    }
    // welling pool under the eye
    const pool = new THREE.Mesh(new THREE.SphereGeometry(R * 0.11, 14, 8), TEAR_M);
    const pp = P(0.31, -0.2); pool.position.copy(pp).addScaledVector(pp.clone().normalize(), R * 0.01); pool.scale.set(1.5, 0.26, 0.5); pool.lookAt(pp.clone().multiplyScalar(3)); pool.castShadow = false; sg.add(pool);
    // running drop
    const drop = new THREE.Mesh(new THREE.SphereGeometry(R * 0.05, 12, 10), TEAR_M); drop.castShadow = false; sg.add(drop);
    sides.push({ s, P, path, drop, pool, streak });
  }
  const upd = (k, t) => {
    g.visible = k > 0.01; if (!g.visible) return;
    for (const sd of sides) {
      const ph = (t * 0.55 + (sd.s > 0 ? 0.37 : 0)) % 1, u = ph * ph * (3 - 2 * ph);
      const i = u * (sd.path.length - 1), i0 = Math.floor(i), i1 = Math.min(sd.path.length - 1, i0 + 1), f = i - i0;
      const a = sd.P(...sd.path[i0]), b = sd.P(...sd.path[i1]), p = a.lerp(b, f), n = p.clone().normalize();
      sd.drop.position.copy(p).addScaledVector(n, R * 0.03); sd.drop.scale.set(0.8, 1.35, 0.8).multiplyScalar(k);
      sd.drop.lookAt(p.clone().multiplyScalar(3));
      sd.pool.scale.set(1.5 * k, 0.26 * (0.8 + 0.4 * sin(t * 2 + sd.s)), 0.5);
      sd.streak.forEach((m, i) => (m.visible = i / sd.streak.length <= 0.4 + 0.6 * k));
    }
  };
  return { g, upd };
}

// ------------------------------------------------------------------------------------------- the rig upgrade
function setWink(ch, which, on) {
  const F = ch.F; if (!F) return;
  F.lids.forEach((lp, i) => { const s = F.eyes[i].s; if (on && ((which === 'L' && s === 1) || (which === 'R' && s === -1))) lp.rotation.x = -PI / 2 + 1.02 * PI; });
}
export function horrorRig(ch) {
  if (ch.act) return ch;
  const tears = buildTears(ch);
  ch.faceH = (name, t = 0, o = {}) => {
    const f = typeof name === 'string' ? HORROR_FACES[name]?.(t, o) ?? FACES[name] : name;
    if (!f) throw new Error('unknown face ' + name);
    const { tears: tk = 0, _wink, mouthK, ...dict } = f;
    ch.face({ ...dict, ...(o.override || {}) });
    if (mouthK && dict.open > 0.04) { const mm = ch.F.mouth.mm; mm.scale.x *= mouthK[0]; mm.scale.y *= mouthK[1]; }
    tears.upd(tk, t);
    const w = o.wink ?? _wink; if (w) setWink(ch, w, true);
    return ch;
  };
  ch.act = (name, t = 0, o = {}) => {
    const fn = HORROR_POSES[name] ?? ((tt) => POSES[name]?.(tt));
    const p = fn(t, o); if (!p) throw new Error('unknown pose ' + name);
    const { _root, _face, _wink, _need, _hs, ...j } = p;
    ch.pose(j);
    if (_hs) { if (_hs.L) ch.handL.scale.setScalar(_hs.L); if (_hs.R) ch.handR.scale.setScalar(_hs.R); }
    const r = { x: 0, z: 0, ry: 0, ...(_root || {}), ...(o.root || {}) };
    ch.body.position.x = r.x; ch.body.position.z = r.z; ch.body.rotation.y = r.ry;
    ch.faceH(o.face ?? _face ?? 'wideEyes', t, { wink: o.wink ?? _wink, ...(o.faceOpts || {}) });
    return ch;
  };
  ch.userData = ch.userData || {};
  return ch;
}

// ------------------------------------------------------------------------------------------- pose helpers / mini props
// A blanket pulled up over knees to the chin, for hideUnderBlanket (character sits on a bed whose top is at the root's y=0 plane; hips at ~0.3).
// Parametric draped sheet: profile from the chin over the knees to the bed, sagging toward the sides, with seeded creases.
export function blanketFor(ch, { color = 0x5a4a6a, width = 0.62, seed = 5, toNose = 0 } = {}) {
  const R = ch.R;
  const g = new THREE.Group();
  const chinY = 0.64 + 0.23 + 0.01 + toNose, chinZ = 0.30;   // relative to the root: shoulders ~y 1.0 with bob; calibrated visually
  const prof = (s) => {               // s 0 (chin) .. 1 (far end on the bed)
    const knee = [0.46, 0.42], foot = [0.9, 0.0];
    const pts = [[chinY, chinZ], [0.9, 0.36], [0.74, 0.43], [0.62, 0.52], [0.5, 0.62], [0.42, 0.72], [0.3, 0.86], [0.06, 1.05], [0.0, 1.22]];
    const f = s * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i, e = u * u * (3 - 2 * u);
    return [lerp(pts[i][0], pts[i + 1][0], e), lerp(pts[i][1], pts[i + 1][1], e)];
  };
  const nS = 28, nX = 28, pos = [], idx = [], uv = [];
  for (let i = 0; i <= nS; i++) for (let j = 0; j <= nX; j++) {
    const s = i / nS, x = (j / nX - 0.5) * 2, [y, z] = prof(s);
    const edge = Math.pow(Math.abs(x), 2.2), crease = sin(s * 17 + x * 4 + seed) * 0.018 + sin(x * 11 + s * 5 + seed * 2) * 0.012;
    const w = width * (1 + s * 0.55);
    pos.push(x * w, Math.max(0.0, y * (1 - edge * 0.95)) + crease * (1 - s * 0.5), z + edge * 0.04 * s); uv.push(j / nX * 2, s * 2);
  }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nX; j++) { const a = i * (nX + 1) + j, b = a + 1, c = a + nX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; g.add(m);
  return g;
}

// A tape grin across a face (smile tape): a ribbon hugging the head sphere at mouth height. Add to ch.head. Use with FACES numb/closed mouth.
export function tapeSmileOnFace(ch, { color = 0xd9d2b0, width = 0.11, wide = 0.72, up = 0.32 } = {}) {
  const R = ch.R, pts = [], n = 36;
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = u * wide, y = -0.42 + up * u * u - up * 0.15; const z = Math.sqrt(Math.max(0.05, 1 - x * x - y * y)); pts.push(new THREE.Vector3(x * R, y * R, z * R * 1.004)); }
  const pos = [], nor = [], idx = [], uv = [];
  pts.forEach((p, i) => {
    const nrm = p.clone().normalize(), tan = (pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)])).normalize(), side = new THREE.Vector3().crossVectors(nrm, tan).normalize();
    for (const sgn of [-1, 1]) { const q = p.clone().addScaledVector(side, sgn * width * R * 0.5).addScaledVector(nrm, R * 0.006 + (i % 6 === 3 ? 0.002 : 0)); pos.push(q.x, q.y, q.z); nor.push(nrm.x, nrm.y, nrm.z); uv.push(i / n, sgn > 0 ? 1 : 0); }
  });
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.castShadow = false; ch.head.add(mesh); return mesh;
}

// Sheet of all poses for review: returns [{name, pose, face, props}] (used by the registry)
export const POSE_NAMES = ['cower', 'frozenStill', 'hideUnderBlanket', 'peekAroundCorner', 'backAgainstDoor', 'handOverMouth', 'scream', 'listenAtDoor', 'lookThroughPeephole', 'holdFlashlight', 'beingDragged', 'kneelCrying', 'slowTurn'];
export const FACE_NAMES = ['terror', 'silentScream', 'numb', 'wideEyes', 'tearful', 'rictus'];
