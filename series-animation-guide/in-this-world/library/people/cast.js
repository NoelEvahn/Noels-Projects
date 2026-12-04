// Horror-series cast helpers on the R6 rig (people/r6.js is never edited; everything extra lives here).
//   makeCast('crush')            -> makeR6 character + any extra kit (robe, slippers, backpack, duty belt) and horror .act(name, t, opts)
//   makeFamily('hero')           -> same, day clothes     (alias of makeCast on the R6 preset keys)
//   CAST[name]                   -> the preset (R6_PRESETS + the extra cast defined below)
//   fearfulCrowd(seed, n, opts)  -> { root, people, update(t) }  background people frozen in fear, all R6
// Extra cast (beyond r6.js): priest, teacher, neighbourKid, nightWatch, paperBoy, widow.
// Extra kit pieces (boxes, same bevelled look): addRobe, addSlippers, addBackpack, addDutyKit, addScarf.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from '/lib/util.js';
import { makeR6, R6_PRESETS, R6_DIM, R6_SKIN } from './r6.js';
import { actH, HORROR_FACES } from './poses.js';

const [TW, TH, TD] = R6_DIM.torso, [LW, LH, LD] = R6_DIM.limb;
const _g = new Map();
const rgeo = (w, h, d, r = 0.02) => { const k = [w, h, d, r].join(); if (!_g.has(k)) _g.set(k, new RoundedBoxGeometry(w, h, d, 2, r)); return _g.get(k); };
const _m = new Map();
const matte = (c, rough = 0.75) => { const k = c + ':' + rough; if (!_m.has(k)) _m.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough })); return _m.get(k); };
const shadeC = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
function bx(parent, w, h, d, color, pos, rot = [0, 0, 0], r = 0.02, rough) {
  const o = new THREE.Mesh(rgeo(w, h, d, r), matte(color, rough)); o.position.set(...pos); o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
}

// ------------------------------------------------------------------------------------------- extra kit
// Dressing gown over the pyjamas: torso shell, V lapels, belt with knot, wide sleeves with cuffs, a skirt to the shins.
export function addRobe(p, color = 0x7a4f8a, { length = 0.62 } = {}) {
  const dk = shadeC(color, 0.68), belt = shadeC(color, 0.5);
  bx(p.parts.torso, TW + 0.05, TH + 0.015, TD + 0.05, color, [0, TH / 2, 0], [0, 0, 0], 0.03, 0.9);
  for (const s of [-1, 1]) bx(p.parts.torso, 0.1, TH * 0.62, 0.02, dk, [s * 0.1, TH * 0.64, TD / 2 + 0.03], [0, 0, -s * 0.38], 0.008, 0.9);           // V lapels
  bx(p.parts.torso, TW + 0.07, 0.07, TD + 0.07, belt, [0, 0.2, 0], [0, 0, 0], 0.02, 0.8);                                                       // belt
  bx(p.parts.torso, 0.1, 0.09, 0.05, belt, [0.1, 0.2, TD / 2 + 0.05], [0, 0, 0.2], 0.02, 0.8);
  bx(p.parts.torso, 0.045, 0.2, 0.03, belt, [0.15, 0.08, TD / 2 + 0.05], [0, 0, 0.15], 0.01, 0.8);
  for (const arm of [p.parts.armL, p.parts.armR]) {
    bx(arm, LW + 0.055, LH * 0.8, LD + 0.055, color, [0, -LH * 0.4 + 0.01, 0], [0, 0, 0], 0.03, 0.9);
    bx(arm, LW + 0.07, 0.07, LD + 0.07, dk, [0, -LH * 0.8 + 0.02, 0], [0, 0, 0], 0.02, 0.9);
  }
  const g = new THREE.CylinderGeometry(1, 1.16, 1, 4, 1, true); g.rotateY(Math.PI / 4); g.scale(TW / Math.SQRT2 * 1.07, length, TD / Math.SQRT2 * 1.3);
  const skirt = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })); skirt.position.y = -length / 2 + 0.03; skirt.castShadow = true; p.parts.hips.add(skirt);
  return p;
}
// Fluffy slippers (a squat box with a lighter lining) over each foot.
export function addSlippers(p, color = 0xb8a090) {
  for (const leg of [p.parts.legL, p.parts.legR]) {
    bx(leg, LW + 0.03, 0.1, LD + 0.12, color, [0, -LH + 0.05, 0.05], [0, 0, 0], 0.04, 1);
    bx(leg, LW - 0.06, 0.03, 0.14, shadeC(color, 1.35), [0, -LH + 0.105, 0.0], [0, 0, 0], 0.012, 1);
  }
  return p;
}
// Backpack: box on the back, two thin straps over the shoulders on the front, a pocket.
export function addBackpack(p, color = 0x7a3a1a) {
  bx(p.parts.torso, 0.56, 0.62, 0.2, color, [0, TH * 0.52, -TD / 2 - 0.1], [0, 0, 0], 0.04, 0.8);
  bx(p.parts.torso, 0.4, 0.26, 0.06, shadeC(color, 0.8), [0, TH * 0.34, -TD / 2 - 0.22], [0, 0, 0], 0.02, 0.8);
  for (const s of [-1, 1]) { bx(p.parts.torso, 0.07, TH + 0.01, 0.025, shadeC(color, 0.7), [s * 0.2, TH / 2, TD / 2 + 0.012], [0, 0, 0], 0.006, 0.9); bx(p.parts.torso, 0.07, 0.025, TD + 0.02, shadeC(color, 0.7), [s * 0.2, TH + 0.002, 0], [0, 0, 0], 0.006, 0.9); }
  return p;
}
// Guard's duty belt with pouches, a baton and a brass buckle.
export function addDutyKit(p) {
  bx(p.parts.torso, TW + 0.045, 0.075, TD + 0.045, 0x0e0e12, [0, 0.06, 0], [0, 0, 0], 0.015, 0.5);
  bx(p.parts.torso, 0.09, 0.07, 0.02, 0xc9a24a, [0, 0.06, TD / 2 + 0.03], [0, 0, 0], 0.008, 0.35);
  for (const s of [-1, 1]) bx(p.parts.torso, 0.12, 0.14, 0.07, 0x16161a, [s * 0.26, 0.04, TD / 2 + 0.03], [0, 0, 0], 0.015, 0.55);
  bx(p.parts.hips, 0.05, 0.5, 0.05, 0x0a0a0e, [TW / 2 + 0.07, -0.08, 0.04], [0.08, 0, 0.04], 0.02, 0.4);
  return p;
}
// A long knitted scarf: a collar ring on the shoulders and a tail down the chest.
export function addScarf(p, color = 0x8a2a2a) {
  bx(p.parts.torso, TW + 0.06, 0.1, TD + 0.08, color, [0, TH - 0.03, 0], [0, 0, 0], 0.035, 1);
  bx(p.parts.torso, 0.14, 0.52, 0.04, color, [0.12, TH - 0.3, TD / 2 + 0.06], [0, 0, 0.05], 0.02, 1);
  bx(p.parts.torso, 0.145, 0.04, 0.045, shadeC(color, 1.5), [0.12, TH - 0.5, TD / 2 + 0.062], [0, 0, 0.05], 0.01, 1);
  return p;
}

// ------------------------------------------------------------------------------------------- presets
const P = (o) => ({ scale: 1, faceStyle: 'classic', shoes: { color: 0x2a2a2e }, ...o });
export const CAST = { ...R6_PRESETS,
  // ---- extra cast
  priest: P({ name: 'Father Aldous', role: 'priest', skin: R6_SKIN.pale, top: { style: 'coat', color: 0x17171b, inner: 0xeeeeee }, bottom: { style: 'longSkirt', color: 0x17171b, legs: 0x2a2a30 },
    shoes: { color: 0x0e0e10, sole: 0x0e0e10 }, hair: { style: 'combover', color: 0xcfcfd4 }, extras: { glasses: 0x2a2a2a } }),
  teacher: P({ name: 'Ms. Vale', role: 'teacher', skin: R6_SKIN.tan, top: { style: 'cardigan', color: 0x8a3a3a, inner: 0xf0e8d8 }, bottom: { style: 'skirt', color: 0x2a2a32, legs: 0x1a1a1e },
    shoes: { color: 0x2a1a14, sole: 0x1a100c }, hair: { style: 'bun', color: 0x1a120e }, extras: { glasses: 0x6a2a2a }, faceStyle: 'anime', eyeColor: 0x3a2a20 }),
  neighbourKid: P({ name: 'Wes', role: 'neighbour kid', scale: 0.8, skin: R6_SKIN.light, top: { style: 'hoodie', color: 0x3a8a9a, cuff: 0x2a6a78 }, bottom: { style: 'jeans', color: 0x3a3a50 },
    shoes: { color: 0xd8d8d0, sole: 0xb8b8b0, laces: true }, hair: { style: 'messy', color: 0x9a5a2a }, freckles: true }),
  nightWatch: P({ name: 'Sergeant Pike', role: 'night watch', skin: R6_SKIN.fair, top: { style: 'coat', color: 0x2a3a34, inner: 0x6a6a60 }, bottom: { style: 'trousers', color: 0x1c241f },
    shoes: { color: 0x0e0e10, sole: 0x0e0e10, boot: true }, hair: { style: 'buzz', color: 0x8a8a8a }, hat: { style: 'police', color: 0x2a3a34 }, extras: { moustache: 0x8a8a8a } }),
  paperBoy: P({ name: 'Lucas', role: 'paper boy', scale: 0.9, skin: R6_SKIN.brown, top: { style: 'bomber', color: 0x2a4a8a, accent: 0x1a2a4a, inner: 0xe8e8e8 }, bottom: { style: 'jeans', color: 0x30303a },
    shoes: { color: 0xe8e8e8, sole: 0x9a9a9a, laces: true }, hair: { style: 'short', color: 0x120c0a }, hat: { style: 'capBack', color: 0xe0b020, brim: 0xb08a10 } }),
  widow: P({ name: 'Mrs. Orne', role: 'widow', scale: 0.94, skin: R6_SKIN.pale, top: { style: 'coat', color: 0x2a2630, inner: 0x6a6070 }, bottom: { style: 'longSkirt', color: 0x2a2630, legs: 0x3a3a40 },
    shoes: { color: 0x14101a, sole: 0x0a080c }, hair: { style: 'bun', color: 0x8a8a92 }, extras: { glasses: 0x3a3030 } }),
};
export const CAST_NAMES = Object.keys(CAST);
for (const [k, v] of Object.entries(CAST)) v.key = k;

// extra kit per cast member (the R6 night variants already change the clothes; these add the over-garments)
const KIT = {
  mumNight: { robe: 0x7a4f8a, slippers: 0xd9a0b8 }, dadNight: { robe: 0x4a5a3a, slippers: 0x6a5040 }, grandmaNight: { robe: 0x7a8aa8, slippers: 0xb08a9a },
  sisterYoungNight: { slippers: 0xf0c8d8 }, sisterOlderNight: { slippers: 0x6a6a74 }, heroNight: { slippers: 0x8a7a9a },
  guard: { duty: true }, nightWatch: { duty: true }, friend: { backpack: 0x7a3a1a }, neighbourKid: { backpack: 0xc8402a }, paperBoy: { backpack: 0x6a5a2a },
  neighbour: { scarf: 0x8a2a2a },
};
export function makeCast(name, opts = {}) {
  const base = CAST[name];
  if (!base) throw new Error('unknown cast member ' + name);
  const p = makeR6(base, opts);
  const k = { ...(KIT[name] ?? {}), ...(opts.kit ?? {}) };
  if (k.robe && opts.robe !== false) addRobe(p, k.robe);
  if (k.slippers) addSlippers(p, k.slippers);
  if (k.backpack) addBackpack(p, k.backpack);
  if (k.duty) addDutyKit(p);
  if (k.scarf) addScarf(p, k.scarf);
  p.castName = name;
  p.actH = (pose, t = 0, o = {}) => actH(p, pose, t, o);          // horror pose + face in one call
  return p;
}
export const makeFamily = (who, opts) => makeCast(who, opts);                      // R6 day preset keys: hero, sisterOlder, sisterYoung, mum, dad, grandma ...
export const NIGHT_OF = { hero: 'heroNight', sisterOlder: 'sisterOlderNight', sisterYoung: 'sisterYoungNight', mum: 'mumNight', dad: 'dadNight', grandma: 'grandmaNight' };
export const makeNight = (who, opts) => makeCast(NIGHT_OF[who] ?? who, opts);

// ------------------------------------------------------------------------------------------- crowd
// n R6 townsfolk, each frozen in a different fear pose, facing a focal point. Deterministic. Drawn from a pool of at most 12 looks
// (textures are cached per look, so 30 people stay cheap).
//   opts: { area:[w,d], focus:[x,z], shape:'cluster'|'arc'|'line', poses:[...], night: true (pyjamas / coats) }
const TOPS = [
  { style: 'hoodie', color: 0x4a5a7a }, { style: 'flannel', color: 0x6a3a3a, pattern: 'plaid', patternColor: 0x2a1414, sleeve: 'rolled' }, { style: 'coat', color: 0x5a4a38, inner: 0x8a8070 },
  { style: 'cardigan', color: 0x6a7a5a, inner: 0xd8cfc0 }, { style: 'bomber', color: 0x3a3a46, accent: 0x1c1c24, inner: 0x8a8a90 }, { style: 'raincoat', color: 0x8a7a30 },
  { style: 'tee', color: 0x7a7a82, sleeve: 'short' }, { style: 'coat', color: 0x3a4a5a, inner: 0x7a7a80 },
];
const NIGHTS = [
  { style: 'pyjama', color: 0x5a6a9a, pattern: 'stripesV', patternColor: 0xb8c4e0 }, { style: 'nightgown', color: 0xe8e0d4 }, { style: 'pyjama', color: 0x7a4a5a, pattern: 'dots', patternColor: 0xe8c8d0 },
  { style: 'tee', color: 0x8a8a90, sleeve: 'short' },
];
const BOTTOMS = [{ style: 'jeans', color: 0x2c3a58 }, { style: 'trousers', color: 0x4a4038 }, { style: 'trousers', color: 0x2a2a30 }, { style: 'skirt', color: 0x4a3a52, legs: 0x1a1a1e }, { style: 'jeans', color: 0x1c1c22 }, { style: 'longSkirt', color: 0x3a3a48, legs: 0x2a2a30 }];
const HAIRS = [{ style: 'short' }, { style: 'messy' }, { style: 'long' }, { style: 'bob' }, { style: 'bun' }, { style: 'buzz' }, { style: 'ponytail' }, { style: 'bald' }, { style: 'combover' }];
const HCOL = [0x2a1a10, 0x4a2e1c, 0x120c0a, 0x8a4a22, 0xb8b0a8, 0xd8c070, 0x6a2a18];
const SKINS = [R6_SKIN.fair, R6_SKIN.light, R6_SKIN.tan, R6_SKIN.brown, R6_SKIN.deep, R6_SKIN.pale];
function crowdLook(r, i, night) {
  const t = night && r() < 0.55 ? NIGHTS[Math.floor(r() * NIGHTS.length)] : TOPS[Math.floor(r() * TOPS.length)];
  const bottom = ['nightgown'].includes(t.style) ? { style: 'gown', color: t.color } : t.style === 'pyjama' ? { style: 'pyjama', color: t.color, pattern: t.pattern, patternColor: t.patternColor } : BOTTOMS[Math.floor(r() * BOTTOMS.length)];
  const hair = { ...HAIRS[Math.floor(r() * HAIRS.length)], color: HCOL[Math.floor(r() * HCOL.length)], length: 0.4 + r() * 0.2 };
  const small = r() < 0.18;
  return { name: 'Townsperson', role: 'crowd', key: 'crowd' + i, scale: small ? 0.8 : 0.93 + r() * 0.12, skin: SKINS[Math.floor(r() * SKINS.length)], faceStyle: r() < 0.3 ? 'anime' : 'classic', eyeColor: 0x4a3020,
    top: t, bottom, shoes: night && t.style !== 'coat' && r() < 0.5 ? { bare: true } : { color: [0x2a1e18, 0x1a1a1e, 0x5a4a38, 0xd8d8d0][Math.floor(r() * 4)], sole: 0x1a1a1a }, hair };
}
export function fearfulCrowd(seed = 1, n = 12, opts = {}) {
  const r = rng(seed), [aw, ad] = opts.area ?? [5, 3.2], [fx, fz] = opts.focus ?? [0, 8], night = opts.night ?? true;
  const pool = []; for (let i = 0; i < Math.min(12, Math.max(4, n)); i++) pool.push(crowdLook(r, `${seed}_${i}`, night));
  const root = new THREE.Group(), people = [], spots = [];
  const poseSet = opts.poses ?? ['frozen', 'handOverMouth', 'cower', 'frozen', 'handOverMouth', 'frozen', 'stumbleBack', 'scream'];
  const faceFor = { frozen: ['numb', 'scared'], handOverMouth: ['scared', 'terror'], cower: ['terror'], stumbleBack: ['terror', 'scared'], scream: ['scream'], listenAtDoor: ['scared'] };
  for (let i = 0; i < n; i++) {
    let x, z;
    if (opts.shape === 'arc') { const a = (i / Math.max(1, n - 1) - 0.5) * 2.2; x = Math.sin(a) * aw / 2; z = (1 - Math.cos(a)) * ad * 0.9 + r() * 0.2; }
    else if (opts.shape === 'line') { x = (i / Math.max(1, n - 1) - 0.5) * aw; z = (r() - 0.5) * 0.4; }
    else { let best = null, bd = -1; for (let k = 0; k < 14; k++) { const cx = (r() - 0.5) * aw, cz = (r() - 0.5) * ad; const d = spots.reduce((m, s) => Math.min(m, Math.hypot(s[0] - cx, s[1] - cz)), 9); if (d > bd) { bd = d; best = [cx, cz]; } } [x, z] = best; }
    spots.push([x, z]);
    const look = pool[Math.floor(r() * pool.length)], ch = makeR6(look);
    ch.root.position.set(x, 0, z); ch.root.rotation.y = Math.atan2(fx - x, fz - z) + (r() - 0.5) * 0.3;
    const pose = poseSet[Math.floor(r() * poseSet.length)], fl = faceFor[pose] ?? ['scared'], face = fl[Math.floor(r() * fl.length)], ph = r() * 6.28;
    root.add(ch.root); people.push({ ch, pose, face, ph });
  }
  const update = (t = 0) => { for (const q of people) actH(q.ch, q.pose, t + q.ph, { face: q.face }); };
  update(0); root.userData.update = update;
  return { root, people, update };
}
