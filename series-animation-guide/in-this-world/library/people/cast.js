// Horror-series cast: new presets on the SAME rig as the hero (hero/mum/dad/kid/grandma presets are untouched).
//   makeCast('crush')            -> character (horrorRig-upgraded: .act(), .faceH())
//   CAST.crush                   -> the preset (plain makeCharacter options)
//   fearfulCrowd(seed, n, opts)  -> { root, people, update(t) }  background people frozen in fear
// People stay simple and geometric. New people use fingered hands (fingers: true) so claws / flat palms read; pass { fingers: false } for ball hands.
import * as THREE from 'three';
import { mat, add, sph, cyl, cap, tor, rbox, box, shade, rng, C } from '/lib/util.js';
import { makeCharacter, PRESETS, SKIN, randomPerson } from '/lib/character.js';
import { horrorRig } from './poses.js';

// ------------------------------------------------------------------------------------------- night clothes helpers
// Fluffy slippers over the feet.
export function addSlippers(ch, color = 0xb8a090, lining = 0xe8dccb) {
  const m = mat(color, { rough: 1 }), ml = mat(lining, { rough: 1 });
  for (const f of ch.feet) {
    add(f, sph(0.112, 20, 14), m, [0, 0.0, 0.065], [0, 0, 0], [0.99, 0.74, 1.56]);
    add(f, sph(0.095, 16, 10), ml, [0, 0.045, -0.015], [0, 0, 0], [1.05, 0.5, 0.8]);                  // lining peeking at the heel
    add(f, sph(0.078, 12, 10), ml, [0, 0.03, 0.175], [0, 0, 0], [1.1, 0.5, 0.8]);                      // fluffy toe tuft
  }
  return ch;
}
// A dressing gown over whatever is underneath: wrap-over front, shawl collar, wide sleeves, belt with a knot.
export function addRobe(ch, color = 0x7a4f8a, { length = 0.62, belt = null, trim = null } = {}) {
  const W = ch.opts.width ?? 1, m = mat(color, { rough: 0.95 }), md = mat(shade(color, 0.7), { rough: 0.95 }), mb = mat(belt ?? shade(color, 0.6), { rough: 0.8 });
  ch.torsoMesh.material = m;
  ch.torsoMesh.scale.multiplyScalar(1.06);
  // skirt: flared lathe from the waist down to mid shin, open slightly at the front by a darker overlap panel
  const pts = []; for (let i = 0; i <= 8; i++) { const y = -0.02 - (i / 8) * length; pts.push(new THREE.Vector2((0.27 + 0.08 * (i / 8) ** 1.4) * W, y)); }
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
  skirt.castShadow = true; ch.hips.add(skirt);
  for (const s of [-1, 1]) add(ch.torso, rbox(0.085, 0.5, 0.03, 0.012), md, [s * 0.058, 0.09, 0.262], [0, 0, -s * 0.2]);       // lapels (V front)
  add(ch.torso, tor(0.155, 0.05, 8, 28), md, [0, 0.34, -0.005], [PI2 + 0.35, 0, 0]);                                        // shawl collar
  for (const s of [-1, 1]) add(ch.torso, sph(0.105, 14, 10), m, [s * 0.275 * W, 0.19, 0]);                                  // shoulder caps hide the day sleeves
  // belt + knot + two tails (anchor y -0.16 = waist)
  add(ch.torso, tor(0.272 * W, 0.022, 8, 40), mb, [0, -0.16, 0], [PI2, 0, 0], [1, 0.92, 1]);
  add(ch.torso, sph(0.036, 10, 8), mb, [0.06, -0.16, 0.268 * W]); add(ch.torso, cap(0.013, 0.12, 3, 6), mb, [0.08, -0.25, 0.268 * W], [0, 0, 0.12]); add(ch.torso, cap(0.013, 0.1, 3, 6), mb, [0.04, -0.245, 0.274 * W], [0, 0, -0.1]);
  // wide sleeves over the arms (upper arm and forearm)
  const mS = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  for (const A of [ch.aL, ch.aR]) {
    const up = new THREE.Mesh(cylArm(0.1, 0.118, 0.215), mS); up.castShadow = true; A.sh.add(up);
    const lo = new THREE.Mesh(cylArm(0.118, 0.098, 0.2), mS); lo.castShadow = true; A.el.add(lo);
    add(A.el, sph(0.118, 14, 10), m, [0, 0, 0]);                                                                              // elbow ball closes the bend
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.014, 8, 20), md); cuff.rotation.x = PI2; cuff.position.y = -0.2; A.el.add(cuff);
  }
  return ch;
}
const PI = Math.PI, PI2 = Math.PI / 2;
function cylArm(r0, r1, len) { const g = new THREE.CylinderGeometry(r0, r1, len, 20, 1, true); g.translate(0, -len / 2, 0); return g; }

// Mayor's chain of office + sash.
function addChain(ch) {
  const gold = mat(0xc9a24a, { metal: 0.8, rough: 0.35 });
  const chain = add(ch.torso, tor(0.19, 0.016, 8, 36, PI * 1.6), gold, [0, 0.3, 0.02], [PI2 - 0.6, 0, PI * 0.2 + 0.85]);
  add(ch.torso, tor(0.045, 0.013, 8, 18), gold, [0, 0.0, 0.252]); add(ch.torso, cyl(0.04, 0.04, 0.01, 18), mat(0x8a1f2a, { rough: 0.4 }), [0, 0.0, 0.254], [PI2, 0, 0]);
  const sash = add(ch.torso, rbox(0.09, 0.78, 0.03, 0.012), mat(0x7a1f2a, { rough: 0.7 }), [0.0, 0.05, 0.268], [0, 0, 0.62]);
  return ch;
}
// Guard's duty belt with pouches and a baton.
function addDutyKit(ch) {
  const leather = mat(0x15151a, { rough: 0.5 });
  add(ch.hips, tor(0.268 * (ch.opts.width ?? 1), 0.026, 8, 40), leather, [0, 0.03, 0], [PI2, 0, 0]);
  add(ch.hips, rbox(0.075, 0.1, 0.05, 0.01), leather, [0.19, -0.03, 0.2], [0, 0.6, 0]); add(ch.hips, rbox(0.075, 0.1, 0.05, 0.01), leather, [-0.19, -0.03, 0.2], [0, -0.6, 0]);
  add(ch.hips, cyl(0.016, 0.014, 0.46, 10), mat(0x0c0c10, { rough: 0.4 }), [0.285, -0.17, 0.05], [0.05, 0, 0.1]);
  add(ch.hips, sph(0.02, 8, 6), mat(0x0c0c10), [0.296, 0.06, 0.05]);
  add(ch.hips, rbox(0.04, 0.05, 0.02, 0.006), mat(0xc9a24a, { metal: 0.7, rough: 0.3 }), [-0.04, 0.03, 0.272]);   // buckle
  return ch;
}

// ------------------------------------------------------------------------------------------- presets
// All complete (no implicit merge with PRESETS.hero). fingers:true for readable claws / palms in the dark.
const F = { fingers: true };
export const CAST = {
  // ---- the crush: a teen girl. Silhouette = long dark waves + mustard dress + teal scarf + white hair flower. Reads from far away.
  crush: { ...F, skin: SKIN.brown, lashes: true, blush: 0.7, seed: 12, height: 0.96, head: 1.14, hair: { style: 'long', color: 0x2a1a14 }, brow: 0x140c08,
    outfit: { type: 'dress', color: 0xe0a526, color2: 0xfff1c4 }, pants: { type: 'skirt', color: 0xe0a526 }, shoes: 0x7a3a5a, shoeSole: 0xeeeeee, socks: 0xf2e6d8, acc: ['scarf:0x2bb7b0', 'flower:0xffffff'] },
  // ---- best friend: tall, lanky, ginger, round glasses, teal hoodie, backpack
  bestFriend: { ...F, skin: SKIN.pale, freckles: true, seed: 21, height: 1.05, width: 0.9, head: 1.1, hair: { style: 'messy', color: 0xc0561f }, brow: 0x8a3a14,
    outfit: { type: 'hoodie', color: 0x2bb7b0 }, pants: { type: 'long', color: 0x7a6a50 }, shoes: 0xf4c430, shoeSole: 0xe8e8e8, acc: ['glasses:0x222222', 'backpack:0x7a3a1a'] },

  // ---- night-clothes variants of the family (same faces / hair / skin / seeds as the day presets)
  heroNight: { ...F, skin: SKIN.peach, seed: 3, hair: { style: 'curly', color: 0x4a2f1c }, outfit: { type: 'stripes', color: 0x3b4f8a, color2: 0x9db0dc }, pants: { type: 'long', color: 0x3b4f8a }, shoes: 0xd8c8a8, shoeSole: 0xb8a888, socks: 0xcfd6ea, acc: [], _slippers: 0x8a7a9a },
  mumNight: { ...F, skin: SKIN.tan, lashes: true, seed: 5, hair: { style: 'bun', color: 0x2d1b14 }, outfit: { type: 'tee', color: 0xe9d8e6 }, pants: { type: 'long', color: 0xe9d8e6 }, shoes: 0xd8b0c0, shoeSole: 0xcba0b0, acc: [], _robe: 0x7a4f8a, _slippers: 0xd9a0b8 },
  dadNight: { ...F, skin: SKIN.peach, hair: { style: 'short', color: 0x22170f }, outfit: { type: 'stripes', color: 0x2c3e66, color2: 0xcfd6e6 }, pants: { type: 'long', color: 0x2c3e66 }, shoes: 0x6a5040, shoeSole: 0x4a3828, width: 1.12, acc: ['beard:0x4a3426'], _robe: 0x4a5a3a, _slippers: 0x6a5040 },
  kidNight: { ...F, skin: SKIN.peach, freckles: true, hair: { style: 'spiky', color: 0x7a4a22 }, outfit: { type: 'tee', color: 0x5aa0e0 }, pants: { type: 'long', color: 0x5aa0e0 }, shoes: 0xee8844, shoeSole: 0xdd7733, height: 0.62, head: 1.18, acc: [], _slippers: 0xee8844 },

  // ---- townsfolk
  mayor: { ...F, skin: SKIN.pale, seed: 31, width: 1.24, height: 1.0, hair: { style: 'parting', color: 0xb4b4be }, brow: 0x9a9aa4,
    outfit: { type: 'suit', color: 0x23262e }, pants: { type: 'long', color: 0x23262e }, shoes: 0x0e0e10, shoeSole: 0x222222, acc: ['tie:0x7a1f1f', 'bigmustache:0xb8b8c4'], _chain: true },
  guard: { ...F, skin: SKIN.brown, seed: 33, width: 1.2, height: 1.1, head: 1.08, hair: { style: 'short', color: 0x0e0a08 },
    outfit: { type: 'jumpsuit', color: 0x1b2430 }, pants: { type: 'long', color: 0x1b2430 }, shoes: 0x0c0c0e, shoeSole: 0x1a1a1c, acc: ['cap:0x1b2430', 'sunglasses', 'badge:0xc9a24a'], _duty: true },
  shopkeeper: { ...F, skin: SKIN.tan, seed: 35, width: 1.06, height: 0.97, hair: { style: 'bald', color: 0 }, brow: 0x3a2a1a,
    outfit: { type: 'cardigan', color: 0x7a5a3a, color2: 0xe8dcc0 }, pants: { type: 'long', color: 0x4a4a52 }, shoes: 0x4a3a30, shoeSole: 0x222222, acc: ['apron:0xa89c80', 'glasses:0x3a2a1a', 'mustache:0x3a2a1a'] },
  oldNeighbour: { ...F, skin: SKIN.pale, seed: 37, height: 0.9, width: 0.96, hair: { style: 'wispy', color: 0xd6d6dc }, brow: 0xcfcfd6,
    outfit: { type: 'cardigan', color: 0x5a4a3a, color2: 0xcdbb9a }, pants: { type: 'long', color: 0x44444c }, shoes: 0x3a2a20, shoeSole: 0x1a1a1a, acc: ['glasses:0x2a2a2a', 'flatCap:0x6a6a70', 'beard:0xcfcfd6'] },
};

export const CAST_NAMES = Object.keys(CAST);

export function makeCast(name, opts = {}) {
  const base = CAST[name] ?? PRESETS[name];
  if (!base) throw new Error('unknown cast member ' + name);
  const { _robe, _slippers, _chain, _duty, ...p } = base;
  const o = { ...p, ...opts };
  if (opts.fingers === false) delete o.fingers;
  const ch = makeCharacter(o);
  if (_robe && opts.robe !== false) addRobe(ch, _robe);
  if (opts.robe && !_robe) addRobe(ch, opts.robe);
  if (_slippers) addSlippers(ch, _slippers);
  if (_chain) addChain(ch);
  if (_duty) addDutyKit(ch);
  ch.castName = name;
  return horrorRig(ch);
}
// Night version of any day preset: makeNight('hero') etc.
export const NIGHT_OF = { hero: 'heroNight', mum: 'mumNight', dad: 'dadNight', kid: 'kidNight' };
export const makeNight = (who, opts) => makeCast(NIGHT_OF[who] ?? who, opts);

// Day-preset family with the horror rig (identical to the library's hero/mum/dad/kid/grandma, nothing changed).
export const makeFamily = (who) => horrorRig(makeCharacter(PRESETS[who]));

// ------------------------------------------------------------------------------------------- crowd
// n low-detail people in muted night colours, each frozen in a different fear pose, looking at a focal point. Deterministic.
//   opts: { area:[w,d], focus:[x,z], shape:'cluster'|'arc'|'line', poses:[...], mix: 0..1 (fraction cowering) }
export function fearfulCrowd(seed = 1, n = 12, opts = {}) {
  const r = rng(seed), [aw, ad] = opts.area ?? [5, 3.2], [fx, fz] = opts.focus ?? [0, 8];
  const root = new THREE.Group(), people = [];
  const cols = [0x4a5a7a, 0x6a4a52, 0x4a6a58, 0x7a6a4a, 0x5a4a6a, 0x6a6a72, 0x7a4a3a, 0x3a5a6a, 0x806a5a];
  const poseSet = opts.poses ?? ['frozenStill', 'handOverMouth', 'cower', 'frozenStill', 'handOverMouth', 'frozenStill'];
  const spots = [];
  for (let i = 0; i < n; i++) {
    let x, z;
    if (opts.shape === 'arc') { const a = (i / Math.max(1, n - 1) - 0.5) * 2.2; x = Math.sin(a) * aw / 2; z = (1 - Math.cos(a)) * ad * 0.9 + r() * 0.2; }
    else if (opts.shape === 'line') { x = (i / Math.max(1, n - 1) - 0.5) * aw; z = (r() - 0.5) * 0.4; }
    else { // poisson-ish cluster
      let best = null, bd = -1;
      for (let k = 0; k < 14; k++) { const cx = (r() - 0.5) * aw, cz = (r() - 0.5) * ad; const d = spots.reduce((m, s) => Math.min(m, Math.hypot(s[0] - cx, s[1] - cz)), 9); if (d > bd) { bd = d; best = [cx, cz]; } }
      [x, z] = best;
    }
    spots.push([x, z]);
    const ch = horrorRig(randomPerson(r, cols));
    ch.root.position.set(x, 0, z);
    ch.root.rotation.y = Math.atan2(fx - x, fz - z) + (r() - 0.5) * 0.25;
    const pose = poseSet[Math.floor(r() * poseSet.length)];
    const ph = r() * 6.28;
    root.add(ch.root); people.push({ ch, pose, ph });
    if (pose === 'backAgainstDoor') { ch.root.rotation.y = Math.PI + (r() - 0.5) * 0.3; }
  }
  const update = (t = 0) => { for (const p of people) { p.ch.act(p.pose, t + p.ph, p.pose === 'cower' ? {} : {}); p.ch.faceH(p.pose === 'cower' ? 'terror' : p.ph > 3.5 ? 'numb' : 'wideEyes', t + p.ph); } };
  update(0);
  root.userData.update = update;
  return { root, people, update };
}
