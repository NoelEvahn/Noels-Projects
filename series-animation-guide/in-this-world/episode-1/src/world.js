// The one world of Episode 1: the hero house (interior + porch + street) from the series library, plus the cast, the door, the shoes and a few local helpers.
// Library files are read-only; everything episode-specific lives here. Everything is a closed-form function of t.
import * as THREE from 'three';
import { makeStage } from '/lib/stage.js';
import { rng } from '/lib/util.js';
import { buildHouseInterior, STAGE_HOUSE, POST_HOUSE } from '/itw/sets/house.js';
import { makeCast, makeNight } from '/itw/people/cast.js';
import { makeR6, R6_PRESETS, R6_POSES } from '/itw/people/r6.js';
import { HORROR_POSES, setFaceX } from '/itw/people/poses.js';
import { makeTallMother, TALL_MOTHER_POSES } from '/itw/monsters/tall_mother.js';
import { shoe } from '/itw/props/horror_door.js';
import { halo, lightCone, fogCards } from '/itw/shaders.js';
import { flicker } from '/itw/fx/flicker.js';
import { breathVapour } from '/itw/fx/vapour.js';
import { shadowCaster } from '/itw/fx/shadowCaster.js';

export { THREE, R6_POSES, HORROR_POSES, TALL_MOTHER_POSES, setFaceX };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

const MODES = {   // light levels per mode: 'in' (inside the house) and 'out' (street / porch)
  in: { hemi: STAGE_HOUSE.hemiI, key: STAGE_HOUSE.keyI, fill: STAGE_HOUSE.fillI, rim: STAGE_HOUSE.rimI, ext: 9 },
  out: { hemi: 0.55, key: 2.6, fill: 0.15, rim: 0.5, ext: 14 },
  dawn: { hemi: 1.5, key: 1.6, fill: 0.5, rim: 0.3, ext: 14, hemiSky: 0xc4cde0, keyC: 0xe8dccc },
};

export async function buildWorld() {
  const stage = makeStage(STAGE_HOUSE);
  const set = buildHouseInterior({ tvOn: false });
  if (set.applyStage) set.applyStage(stage);
  stage.scene.add(set.obj);
  const scene = stage.scene;
  let HH = null; set.obj.traverse((n) => { if (n.userData && n.userData.heroHouse) HH = n.userData.heroHouse; });
  const W = { stage, scene, set, post: { ...POST_HOUSE, bloom: 0.5, threshold: 0.86 }, HH, A: {}, X: {} };

  // ---- the front door (the library's placeholder door; hinge group animated here)
  const door = HH.placeholderDoor, hinge = door.children[0];
  W.hideDoor = (b = true) => { door.visible = !b; };
  W.door = (open = 0, shake = 0) => { hinge.rotation.y = -open + shake * 0.012; hinge.rotation.z = shake * 0.004; };

  // ---- cast (R6) ------------------------------------------------------------------------------------------------------------------
  const add = (name, obj) => { W.A[name] = obj; obj.root.visible = false; scene.add(obj.root); return obj; };
  add('jonah', makeNight('hero')); add('mara', makeNight('sisterOlder')); add('pip', makeNight('sisterYoung')); add('dad', makeNight('dad'));
  // Jonah gets the family bear: a plain box bear for Pip
  const bear = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.95 }); const b = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; bear.add(o); };
    b(0.2, 0.22, 0.14, 0, 0, 0); b(0.15, 0.15, 0.13, 0, 0.18, 0); b(0.05, 0.05, 0.04, -0.07, 0.27, 0); b(0.05, 0.05, 0.04, 0.07, 0.27, 0); b(0.06, 0.14, 0.06, -0.13, 0.0, 0); b(0.06, 0.14, 0.06, 0.13, 0.0, 0); } W.bear = bear; scene.add(bear); bear.visible = false;
  // the real Mum: Ruth outside for a year, in a long brown coat, frost on her
  const realPreset = { ...R6_PRESETS.mum, key: 'realMum', top: { style: 'coat', color: 0x5a4a38, inner: 0xe6dccb }, bottom: { style: 'longSkirt', color: 0x3a2e28, legs: 0xd8b49a }, shoes: { color: 0x3a2a20, sole: 0x2a1c14 } };
  add('realMum', makeR6(realPreset));
  W.A.realMum.setFace('scared');
  // frost: pale boxes on her shoulders and hair
  { const fm = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.9, emissive: 0x28303a, emissiveIntensity: 0.5 }); const r = W.A.realMum;
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.3), fm); o.position.set(s * 0.28, 0.02, 0); r.parts.armL.parent.add(o); o.position.y = 0.77; }
    const hf = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.36), fm); hf.position.set(0, 0.5, 0); r.parts.head.add(hf); }
  // the Mum in the house: the Tall Mother at disguise 1 (R6 mum, stretched, wrong smile); disguise < 1 morphs her to the monster
  const tm = makeTallMother({ disguise: 1 }); tm.root.visible = false; scene.add(tm.root); W.A.tm = tm;

  // ---- shoes -----------------------------------------------------------------------------------------------------------------------
  const pair = (opts, x, z, ry, gap = 0.09) => { const g = new THREE.Group(); const a = shoe({ ...opts, seed: 1 }), b = shoe({ ...opts, seed: 2 }); a.position.set(-gap, 0, 0); b.position.set(gap, 0, 0.02); a.rotation.y = 0.05; b.rotation.y = -0.07; g.add(a, b); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };
  const boots = { color: 0x5a4636, sole: 0x2a2018, kind: 'boot', dirt: 0.8 };
  W.X.dadBootsHall = pair(boots, 0.62, -0.5, Math.PI * 0.5 + 0.2); W.X.dadBootsHall.rotation.y = 0.15;
  W.X.dadBootsPorch = pair(boots, 0.0, 1.25, Math.PI);             // on the porch mat, toes to the street
  W.X.streetPair = pair({ kind: 'sneaker', color: 0xd8d4c8, sole: 0x8a7a64, dirt: 0.6 }, -2.4, 9.3, 0.4, 0.1);
  W.X.streetPair.visible = true;
  W.X.lawn = [];   // other houses' shoes: lawn / step / fence
  const lawn = [[-14.5, 5.2, 0.3, { kind: 'flat', color: 0x9a7a8a, sole: 0x3a2a30 }], [13.8, 4.4, 1.2, { kind: 'boot', color: 0x3a3a40, sole: 0x1a1a1e, dirt: 0.7 }], [28.2, 5.0, -0.5, { kind: 'child', color: 0xe02a2a, sole: 0xe8e0cc }], [-28.5, 4.2, 2.0, { kind: 'sneaker', color: 0x3a5a8a, sole: 0xc8c8c0 }],
    [-7.2, 10.2, -0.2, { kind: 'boot', color: 0x6a5238, sole: 0x2a2018, dirt: 0.9 }], [9.0, 13.3, 0.9, { kind: 'flat', color: 0x7a4a5a, sole: 0x3a2a30 }]];
  for (const [x, z, ry, o] of lawn) { const p = pair(o, x, z, ry, 0.1); W.X.lawn.push(p); }
  // the family's shoes for the hall (shoes_hall): lined up in the dark
  W.X.famShoes = new THREE.Group(); { const f = W.X.famShoes; const mk = (o, x, z, ry) => { const p = pair(o, x, z, ry, 0.1); scene.remove(p); f.add(p); };
    mk({ kind: 'boot', color: 0x5a4636, sole: 0x2a2018, dirt: 0.8 }, -0.5, 0, 0); mk({ kind: 'flat', color: 0xb84a6a, sole: 0x3a2a30 }, -0.2, 0, 0.04); mk({ kind: 'sneaker', color: 0xe8e4d8, sole: 0xb08a58, accent: 0xb8222a }, 0.12, 0, -0.03);
    mk({ kind: 'boot', color: 0x3a9a5a, sole: 0x1c5a30, size: 0.62, dirt: 0.1 }, 0.4, 0, 0.02); mk({ kind: 'sneaker', color: 0x2a2a30, sole: 0xc8c8c0 }, 0.66, 0, 0); }
  W.X.famShoes.position.set(0.0, 0, -0.55); scene.add(W.X.famShoes); W.X.famShoes.visible = false;

  // ---- light spill from the porch into the hall when the door is open + a porch rim light on whoever stands outside --------------------
  const spill = new THREE.SpotLight(0xffc888, 0, 14, 0.62, 0.8, 1.3); spill.position.set(0.3, 2.3, 2.3); spill.target.position.set(0, 0.5, -3.2); scene.add(spill, spill.target); W.spill = spill;
  const porchKey = new THREE.PointLight(0xffb470, 0, 9, 1.5); porchKey.position.set(0.1, 2.1, 1.7); scene.add(porchKey); W.porchKey = porchKey;
  const hallRim = new THREE.PointLight(0xa8c0ff, 0, 7, 1.6); hallRim.position.set(0, 1.9, -1.2); scene.add(hallRim); W.hallRim = hallRim;   // cold light on people in the hall
  // a handheld-style fill for close-ups indoors (cool, soft) so faces never go black
  const faceFill = new THREE.PointLight(0xb8ccff, 0, 5, 1.5); scene.add(faceFill); W.faceFill = faceFill;
  W.fill = (pos, k, color) => { faceFill.position.set(...pos); faceFill.intensity = k * (W.fillK ?? 0.2); if (color != null) faceFill.color.setHex(color); };
  W.fill([0, 0, 0], 0);

  // breath vapour for the cold porch scenes
  const vapour = (origin, dir) => { const v = breathVapour({ origin, dir, period: 2.2, puffs: 5, size: 0.22, rise: 0.1, speed: 0.25 }); scene.add(v); v.visible = false; return v; };
  W.X.vapourMum = vapour([0, 1.6, 1.2], [0, 0, -1]);
  W.X.vapourJ = vapour([0, 1.5, 1.2], [0, 0, 1]);

  // ---- shadow caster on the hall wall (a long arm's shadow); invisible until used
  W.X.shadow = shadowCaster({ light: [0.2, 1.3, 1.6], target: [-1.35, 1.5, -2.2], kind: 'reach', dist: 1.2, scale: 1.0, intensity: 0, color: 0xffc890, angle: 0.55, decay: 1.2 });
  scene.add(W.X.shadow.obj ?? W.X.shadow.group);

  // the porch lamp group (so a shot can kill the porch light)
  { let lamp = null; set.obj.traverse((n) => { if (n.isGroup && Math.abs(n.position.x - 1.15) < 1e-3 && Math.abs(n.position.y - 2.2) < 1e-3 && Math.abs(n.position.z) < 1e-3) lamp = n; }); W.lamp = lamp; }
  W.porchLamp = (k) => { if (W.lamp) W.lamp.visible = k < 0.5; if (HH.lights.porch) HH.lights.porch.intensity *= (1 - k); if (HH.lights.porchSpill) HH.lights.porchSpill.intensity *= (1 - k); };

  // ---- lighting mode ---------------------------------------------------------------------------------------------------------------
  const sky0 = stage.hemi.color.getHex(), key0 = stage.key.color.getHex();
  W.mode = (m) => { const M = MODES[m]; stage.hemi.color.setHex(M.hemiSky ?? sky0); stage.key.color.setHex(M.keyC ?? key0); stage.hemi.intensity = M.hemi; stage.key.intensity = M.key; stage.fill.intensity = M.fill; stage.rim.intensity = M.rim;
    const c = stage.key.shadow.camera; if (c.right !== M.ext) { c.left = -M.ext; c.right = M.ext; c.top = M.ext; c.bottom = -M.ext; c.updateProjectionMatrix(); } };

  // ---- show / hide ------------------------------------------------------------------------------------------------------------------
  const actors = Object.values(W.A);
  const extras = [W.X.dadBootsHall, W.X.dadBootsPorch, W.X.streetPair, ...W.X.lawn, W.X.famShoes, W.X.vapourMum, W.X.vapourJ, bear];
  W.reset = () => { door.visible = true; for (const a of actors) a.root.visible = false; for (const e of extras) e.visible = false; W.door(0, 0); spill.intensity = 0; porchKey.intensity = 0; hallRim.intensity = 0; faceFill.intensity = 0; W.hideShadow(); };
  W.hideShadow = () => { W.X.shadow.obj.visible = false; };
  W.showShadow = () => { W.X.shadow.obj.visible = true; };
  W.on = (...names) => { for (const n of names) { const a = W.A[n]; if (a) a.root.visible = true; else if (W.X[n]) { for (const o of [].concat(W.X[n])) o.visible = true; } else if (n === 'bear') bear.visible = true; } };
  // place + pose a R6 character: put('jonah', [x,y,z], ry, 'poseName', t, {face})
  W.put = (name, pos, ry, pose, t = 0, o = {}) => { const a = W.A[name]; a.root.visible = true; a.root.position.set(...pos); a.root.rotation.set(0, ry, 0); a.root.scale.setScalar(o.scale ?? 1);
    const fn = HORROR_POSES[pose] ?? R6_POSES[pose]; const { need, ...p } = (fn ? fn(t, o) : {}); const over = o.over; a.pose(over ? { ...p, ...over } : p); if (o.face) setFaceX(a, o.face); return a; };
  // place + pose the Tall Mother / Mum in the house
  W.putTM = (pos, ry, poseObj, t, disguise = 1) => { tm.root.visible = true; tm.root.position.set(...pos); tm.root.rotation.set(0, ry, 0); tm.pose({ ...poseObj, disguise }); tm.update(t); return tm; };
  return W;
}
