// Registry items for the props half of the pack: each prop shown in context (dark rooms / porch / graveyard), animated through update(t).
import * as THREE from 'three';
import { NIGHT, GRADE, surface, fogCards, lightCone, halo } from '../shaders.js';
import { mat, add, box, sph, cyl, rbox, cap, shade } from '/lib/util.js';
import { nightRoom, pointLight, spotLight, floorSpill } from './horror_kit.js';
import { frontDoor, wallWithOpening, doormat, shoePile, shoe, coatHooks, clawScratches } from './horror_door.js';
import { photoWall, photoFrame, calendar, analogClock, digitalClock, phone, flashlight, candles, mirror, knifeBlock, chefKnife, drippingTap, childDrawing } from './horror_home.js';
import { lotteryDrum, lotteryTable, paperSlip, coffin, gravestones, smileTape } from './horror_town.js';

export const ITEMS = [];
const PP = { ...GRADE.interior, bloom: 0.7, threshold: 0.9 };
const MOON = { ...GRADE.moon, bloom: 0.6, threshold: 0.9 };
const reg = (id, title, note, stage, post, build) => ITEMS.push({ id, cat: 'props', title, note, stage, post, build });
const ups = (...list) => (t, cam) => list.forEach((o) => o?.userData?.update?.(t, cam));
// interior wall (plaster) at z=back, floor, shared helper for context shots
const room = (back = 0, o = {}) => nightRoom({ w: 8, d: 7, h: 3, back, floor: 'wood', floorColor: 0x6a4a2c, floorDark: 0x1f130a, floorRepeat: 7, wallColor: 0x9a917c, ...o });

// ---------------------------------------------------------------- front door
const DOORGREEN = 0x4c8262;
const doorFloor = () => { const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), surface('wood', { period: 1, color: 0x6a4a2c, dark: 0x3a2814, repeat: [3, 2], seed: 9, normal: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.position.z = 2.4; floor.receiveShadow = true; return floor; };
reg('people_door_knock', 'Front door: knock', 'frontDoor({ pattern, leak }) — knock(t) closed form: leaf shudder, chain rattle, lintel dust; light leaks under the door', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(doorFloor());
  const door = frontDoor({ pattern: [0.4, 1.1, 1.7], leak: 0.9, feet: 0.8, color: DOORGREEN }); g.add(door);
  g.add(pointLight(0xa8bcff, 8, 9, [1.8, 2.2, 2.4])); g.add(pointLight(0xffc890, 6, 7, [-1.6, 1.4, 1.4])); g.add(pointLight(0xffc890, 1.5, 4, [0.0, 0.4, 0.9]));
  g.add(spotLight(0xffd8a8, 22, [-1.7, 1.7, 1.6], [0.1, 1.2, 0], 0.7, 0.9, 7));
  return { obj: g, cam: { pos: [0.4, 1.35, 3.6], target: [0.0, 1.2, 0], fov: 38 }, update: ups(door) };
});
reg('people_door_open', 'Front door: open a crack', 'frontDoor({ open: 0.22 }) — outside light fans across the floor, chain off; setOpen(a) animates', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(doorFloor());
  const door = frontDoor({ open: 0.22, leak: 0.6, outside: 0x7088c0, color: DOORGREEN }); g.add(door);
  g.add(pointLight(0x9fb8ff, 2.5, 9, [-0.1, 1.4, -0.4])); g.add(pointLight(0xffc890, 14, 8, [-1.4, 1.6, 2.2])); g.add(pointLight(0xffc890, 3, 5, [0.8, 0.6, 1.4]));
  g.add(spotLight(0xa8c0ff, 4, [0.0, 1.8, -0.3], [0.15, 0, 2.0], 0.8, 0.9, 7));
  return { obj: g, cam: { pos: [0.5, 1.2, 3.8], target: [0.05, 1.05, 0], fov: 38 }, update: ups(door) };
});
reg('people_door_feet', 'Door: feet in the light gap', 'frontDoor({ feet: 1 }) — two dark shapes break the light under the door (someone is standing outside)', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(doorFloor());
  const door = frontDoor({ pattern: [], leak: 1, feet: 1, outside: 0xffc070, color: DOORGREEN }); g.add(door);
  g.add(pointLight(0x7f9cff, 8, 7, [1.4, 1.6, 2.0])); g.add(pointLight(0xffc890, 8, 5, [-1.0, 1.1, 1.8])); g.add(spotLight(0xffe0b8, 10, [0.5, 1.6, 2.2], [0, 0.4, 0], 0.5, 0.9, 6));
  return { obj: g, cam: { pos: [0.2, 0.55, 3.0], target: [0.0, 0.7, 0.0], fov: 44 }, update: ups(door) };
});

// ---------------------------------------------------------------- porch shoes
const porch = (kind, title, note, cam) => reg('people_shoes_' + kind, title, note, NIGHT.moon, { ...MOON, bloom: 0.3, threshold: 1.15 }, () => {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), surface('plaster', { color: 0x8a7a68, dark: 0x746858, stain: 0x5a5044, repeat: [1, 1], seed: 4, normal: 0.4 })); wall.material.map.repeat.set(2, 1.4); wall.position.set(0, 1.5, -0.4); g.add(wall);
  const stone = add(g, box(2.6, 0.12, 1.5), surface('concrete', { color: 0x8a867c, dark: 0x3a3834, repeat: [2, 1], seed: 6 }), [0, -0.06, 0.35]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), surface('asphalt', { repeat: [4, 3] })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.13, 3.5); g.add(ground);
  const dm = doormat({ w: kind === 'family' ? 1.9 : kind === 'pair' ? 0.95 : 0.9, d: kind === 'family' ? 0.95 : 0.6 }); dm.position.set(kind === 'family' ? 0.1 : 0, 0, 0.18); dm.rotation.y = 0.04; g.add(dm);
  const pile = shoePile(kind); pile.position.set(kind === 'family' ? 0.1 : 0.0, 0.026, 0.28); g.add(pile);
  g.add(pointLight(0xffc880, 12, 8, [-0.9, 1.7, 1.0])); g.add(pointLight(0x9fb4ff, 8, 9, [1.6, 2.4, 2.2])); g.add(spotLight(0xffe4c0, 16, [0.0, 2.6, 1.6], [0.1, 0, 0.3], 0.7, 0.9, 8));
  const door = frontDoor({ wall: false, pattern: [], leak: 0.0 }); door.position.set(-1.5, 0, -0.3); door.scale.setScalar(0.0001); g.add(door);
  const lampG = new THREE.Group(); lampG.position.set(-1.1, 1.8, 0.2); g.add(lampG); lampG.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd090, toneMapped: false }))); const hh = halo(0xffa850, 0.9, 1); lampG.add(hh);
  return { obj: g, cam };
});
porch('family', 'Porch: the family\'s shoes, left in a hurry', 'shoePile("family") — dad\'s boots, mum\'s flats, hero\'s sneakers (one on its side), the kid\'s red one alone', { pos: [0.15, 1.35, 1.95], target: [0.05, 0.05, 0.12], fov: 42 });
porch('pair', 'Porch: one pair of boots', 'shoePile("pair") — dad\'s boots, side by side on the mat', { pos: [0.0, 0.85, 2.7], target: [0.0, 0.15, 0.26], fov: 34 });
porch('child', 'Porch: a child\'s shoe', 'shoePile("child") — a small red sneaker on its side, lace trailing, one sock', { pos: [0.2, 0.75, 1.8], target: [0.05, 0.06, 0.28], fov: 34 });

// ---------------------------------------------------------------- coat hooks
reg('people_coat_hooks', 'Coat hooks: dad\'s coat still hanging', 'coatHooks() — userData.update(t): the parka, scarf, keys sway in a draft', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0x8a8068 }));
  const ch = coatHooks(); ch.position.set(0, 0, 0.0); g.add(ch);
  g.add(pointLight(0xffc080, 7, 6, [-1.6, 1.7, 1.6])); g.add(pointLight(0x7f9cff, 4, 6, [1.9, 2.2, 1.2]));
  g.add(spotLight(0xffd8a0, 26, [-0.9, 2.7, 1.8], [0, 1.1, 0.1], 0.55, 0.8, 6));
  return { obj: g, cam: { pos: [0.3, 1.2, 3.1], target: [0, 1.05, 0.1], fov: 38 }, update: ups(ch) };
});

// ---------------------------------------------------------------- photos
reg('people_photo_wall', 'Family photos on the wall', 'photoWall() / photoFrame({kind: family|dadHero|wedding|portrait|noDad, scratched, cracked}) — canvas-painted family; a ghost mark where one hung', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(0, { wall: 'plaster', wallColor: 0x9c9078 }));
  const pw = photoWall(); pw.position.set(0, 1.55, 0); pw.scale.setScalar(1.15); g.add(pw);
  g.add(pointLight(0xffb878, 4, 6, [-1.2, 2.2, 1.3])); g.add(pointLight(0x8aa0ff, 3, 6, [1.8, 1.6, 1.8]));
  g.add(spotLight(0xffd8a8, 18, [-1.6, 2.9, 1.8], [0, 1.5, 0], 0.5, 0.8, 7));
  return { obj: g, cam: { pos: [0.2, 1.5, 3.3], target: [0.15, 1.5, 0], fov: 34 } };
});

// ---------------------------------------------------------------- calendar + clocks
reg('people_calendar_clock', 'Calendar, 3:00 clocks', 'calendar({crossed, circle}) days struck out in red marker; analogClock() 3:00 with ticking second hand; digitalClock() glowing 3:00 (colon blinks)', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(0));
  const cal = calendar({ crossed: 17, circle: 18 }); cal.position.set(-0.45, 2.15, 0.0); cal.scale.setScalar(1.5); g.add(cal);
  const ac = analogClock({ r: 0.22 }); ac.position.set(0.45, 1.85, 0.02); g.add(ac);
  const tab = add(g, rbox(1.1, 0.05, 0.5, 0.01), surface('wood', { period: 1, color: 0x5a3a20, dark: 0x1c1008, repeat: [1, 1] }), [0.05, 0.82, 0.3]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, box(0.05, 0.8, 0.05), surface('wood', { period: 1, color: 0x4a3018, dark: 0x1a0e06, repeat: [1, 1] }), [0.05 + sx * 0.5, 0.4, 0.3 + sz * 0.2]);
  const dc = digitalClock({ size: 1.3 }); dc.position.set(0.0, 0.845, 0.33); g.add(dc);
  add(g, cyl(0.04, 0.034, 0.1, 18), new THREE.MeshPhysicalMaterial({ color: 0xbfd0d8, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 }), [0.36, 0.9, 0.3]);
  g.add(pointLight(0xffb878, 4, 5, [-1.4, 2.3, 1.3])); g.add(pointLight(0x7f9cff, 4, 6, [1.8, 2.4, 1.6]));
  g.add(spotLight(0xffd0a0, 5, [-1.4, 2.8, 1.5], [0, 1.9, 0], 0.55, 0.8, 6));
  return { obj: g, cam: { pos: [0.1, 1.45, 3.15], target: [0.0, 1.35, 0.1], fov: 38 }, update: ups(ac, dc) };
});

// ---------------------------------------------------------------- phone
reg('people_phone', 'Phone with glowing screen', 'phone({ lines, time }) — canvas lock screen with notifications and typing dots (update(t)), cold screen light on the sheets', NIGHT.interior, PP, () => {
  const g = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 40, 40), surface('cloth', { color: 0x9a96b0, dark: 0x5a566e, repeat: [3, 3], dirt: 0.1, seed: 5, normal: 0.6 })); sheet.rotation.x = -Math.PI / 2; { const p = sheet.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x - 0.05, y); p.setZ(i, Math.sin(x * 3.1 + 1) * Math.cos(y * 2.3) * 0.02 * Math.min(1, d * 3)); } sheet.geometry.computeVertexNormals(); } sheet.receiveShadow = true; g.add(sheet);
  const ph = phone(); ph.rotation.set(-Math.PI / 2, 0, 0.35); ph.position.set(0.05, 0.007, 0.0); g.add(ph);
  add(g, rbox(0.7, 0.14, 0.4, 0.06), surface('cloth', { color: 0xd0cad8, dark: 0x8a8498, repeat: [1, 1], normal: 0.4 }), [-0.5, 0.075, -0.32], [0, 0.3, 0]);
  g.add(pointLight(0xffb878, 0.6, 3, [-0.8, 0.9, 0.5])); g.add(pointLight(0x8aa0ff, 1.2, 3, [0.5, 0.5, 0.6]));
  return { obj: g, cam: { pos: [0.2, 0.36, 0.36], target: [0.05, 0.015, 0.0], fov: 38 }, update: ups(ph) };
});

// ---------------------------------------------------------------- flashlight
reg('people_flashlight', 'Flashlight with beam', 'flashlight({ flicker }) — upright, grip at origin; lightCone + SpotLight; flicker closed form', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(-2.2, { wallColor: 0x8c8470 }));
  const piv = new THREE.Group(); piv.position.set(0.0, 0.64, 1.3); piv.rotation.y = 0.0; g.add(piv);
  const fl = flashlight({ flicker: 0.35, length: 3.6, radius: 1.1, haloSize: 0.22, spotK: 3 }); fl.rotation.x = -Math.PI / 2 + 0.03; piv.add(fl);
  const tw = surface('wood', { period: 1, color: 0x7a5232, dark: 0x4a3220, repeat: [1, 1], normal: 0.2 });
  add(g, box(1.1, 0.05, 0.6), tw, [0.0, 0.585, 1.3]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, box(0.05, 0.58, 0.05), tw, [sx * 0.5, 0.29, 1.3 + sz * 0.25]);
  g.add(pointLight(0x7f9cff, 6, 7, [1.0, 1.4, 1.9])); g.add(pointLight(0xffc890, 4, 6, [-0.9, 1.2, 1.5]));
  return { obj: g, cam: { pos: [1.2, 1.0, 2.3], target: [0.0, 0.66, 0.9], fov: 46 }, update: ups(fl) };
});

// ---------------------------------------------------------------- candles
reg('people_candles', 'Candles', 'candles({ n, light }) — flames flicker closed form, halos pulse, wax drips, one flickering PointLight', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(-0.9, { wallColor: 0x8c8470 }));
  const tbl = add(g, box(1.6, 0.05, 1.0), surface('wood', { period: 1, color: 0x4a2e1a, dark: 0x160c06, repeat: [1, 1] }), [0, 0.74, 0.1]);
  const cl = candles({ n: 6, hMax: 0.26, spread: 0.12 }); cl.position.set(-0.05, 0.765, 0.15); g.add(cl);
  const c2 = candles({ n: 2, hMax: 0.2, spread: 0.07, light: false, seed: 11 }); c2.position.set(0.45, 0.765, -0.1); g.add(c2);
  g.add(pointLight(0x6f8cff, 1.5, 6, [1.8, 2.2, 1.6]));
  return { obj: g, cam: { pos: [0.22, 1.12, 1.35], target: [-0.02, 0.9, 0.12], fov: 36 }, update: ups(cl, c2) };
});

// ---------------------------------------------------------------- mirror
reg('people_mirror', 'Cracked mirror', 'mirror({ crack: 0..1, figure: 0..1 }) — canvas-painted reflection, spiderweb cracks grow with `crack`, setCrack(k) re-paints; a tall figure stands behind the reflection', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0x8c8470 }));
  const m = mirror({ crack: 0.5, figure: 0.9 }); m.position.set(0, 1.5, 0.02); g.add(m);
  g.add(pointLight(0xffb070, 4, 6, [-1.4, 1.6, 1.5])); g.add(pointLight(0x8aa0ff, 3, 6, [1.6, 2.4, 1.6]));
  g.add(spotLight(0xffd8a8, 12, [-1.2, 2.8, 1.4], [0, 1.4, 0], 0.5, 0.8, 6));
  return { obj: g, cam: { pos: [0.2, 1.5, 3.0], target: [0, 1.5, 0], fov: 34 } };
});

// ---------------------------------------------------------------- lottery
reg('people_lottery', 'Lottery drum + slips', 'lotteryDrum() cage turns, ~110 paper slips tumble (instanced, closed form); lotteryTable() with the black box and one marked slip', NIGHT.sodium, { ...GRADE.sodium, bloom: 0.6 }, () => {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), surface('wood', { period: 1, color: 0x5a3a20, dark: 0x1c1008, repeat: [4, 3] })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), surface('plaster', { color: 0x8a8068, dark: 0x3a3426, repeat: [1, 1] })); wall.material.map.repeat.set(3, 1.5); wall.position.set(0, 2.5, -2.3); g.add(wall);
  const tb = lotteryTable(); tb.position.set(0.0, 0, 0.0); tb.rotation.y = 0; g.add(tb);
  const dr = lotteryDrum(); dr.scale.setScalar(0.9); dr.position.set(-0.28, 0.8, -0.05); g.add(dr);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false })); bulb.position.set(0, 2.5, 0.2); g.add(bulb); g.add(halo(0xffc070, 0.9, 1.2)); g.children[g.children.length - 1].position.copy(bulb.position);
  add(g, cyl(0.004, 0.004, 1.5, 6), mat(0x111111), [0, 3.25, 0.2]);
  g.add(spotLight(0xffd8a0, 55, [0, 2.5, 0.3], [0, 0.8, 0], 0.6, 0.7, 7)); g.add(pointLight(0x7f9cff, 3, 7, [2.4, 2.4, 2.2]));
  const cone = lightCone({ length: 2.5, radius: 1.2, color: 0xffd8a0, intensity: 0.35 }); cone.position.set(0, 2.5, 0.2); g.add(cone);
  return { obj: g, cam: { pos: [0.9, 1.55, 2.5], target: [-0.1, 0.95, 0.0], fov: 38 }, update: (t, c) => { dr.userData.update(t); cone.userData.update(t); } };
});

// ---------------------------------------------------------------- coffin
reg('people_coffin', 'Coffin', 'coffin({ open: 0..1 }) — stepped lid with brass handles slides off diagonally; setOpen(k)', NIGHT.interior, PP, () => {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), surface('tile', { period: 1, color: 0x6a6860, dark: 0x2a2824, grout: 0x1a1816, repeat: [1, 1] })); floor.material.map.repeat.set(5, 4.5); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), surface('stone', { color: 0x6a665c, dark: 0x25231f, repeat: [1, 1] })); wall.material.map.repeat.set(4, 1.5); wall.position.set(0, 2, -2.2); g.add(wall);
  const cf = coffin({ open: 0.45 }); cf.rotation.y = 0.5; g.add(cf);
  const cl = candles({ n: 4, hMax: 0.32, spread: 0.14, light: true, seed: 3 }); cl.position.set(-0.85, 0, -0.9); const cl2 = candles({ n: 3, hMax: 0.3, spread: 0.1, light: false, saucer: false, seed: 4 }); cl2.position.set(0.8, 0, 0.9); g.add(cl, cl2);
  { const stand = add(g, cyl(0.04, 0.07, 0.95, 12), BRASSY(), [-0.85, 0.475, -0.9]); cl.position.y = 0.95; }
  g.add(pointLight(0x7f9cff, 6, 8, [2.0, 3.0, 2.6])); g.add(pointLight(0xffb070, 4, 6, [-0.9, 1.5, 0.2])); g.add(spotLight(0xffd8b0, 22, [0.4, 2.8, 1.8], [0, 0.4, 0], 0.5, 0.8, 6)); g.add(pointLight(0xffc080, 6, 5, [0.6, 1.1, 1.4]));
  return { obj: g, cam: { pos: [1.7, 1.35, 2.5], target: [0.0, 0.4, 0.0], fov: 38 }, update: ups(cl, cl2) };
});
function BRASSY() { return surface('brass', { color: 0xb8923e, repeat: [1, 1], size: 128 }); }

// ---------------------------------------------------------------- gravestones
reg('people_graves', 'Gravestones', 'gravestones({ n }) — arch, cross, obelisk, ledger, broken stones, mossy / bare textures, engraved text', NIGHT.moon, MOON, () => {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), surface('mossStone', { color: 0x2a2a24, dark: 0x0e0e0a, moss: 0x24351a, repeat: [1, 1], seed: 3 })); ground.material.map.repeat.set(10, 10); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const gs = gravestones({ n: 7 }); g.add(gs);
  const fog = fogCards({ count: 16, area: [14, 9], y: [0.15, 0.7], size: 4.4, opacity: 0.32, color: 0x8aa0c0 }); fog.position.z = -1; g.add(fog);
  g.add(spotLight(0xa8c0ff, 260, [-3, 5, 4], [0, 0.8, -0.5], 0.8, 0.9, 16));
  return { obj: g, cam: { pos: [0.3, 1.05, 4.0], target: [0, 0.8, -0.5], fov: 38 }, update: (t, cam) => fog.userData.update(t, cam) };
});

// ---------------------------------------------------------------- smile tape
reg('people_smile_tape', 'Smile tape', 'smileTape() — a grin and two eyes made of tape strips on plaster, and the roll printed with tiny grins', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(-0.002, { w: 6, h: 4, wallColor: 0x9a917c, wallRepeat: 2 }));
  const st = smileTape({ wall: false }); st.position.set(0, 1.4, 0); st.scale.setScalar(1.6); g.add(st);
  g.add(pointLight(0xffb878, 3, 5, [-1.1, 1.8, 1.4])); g.add(pointLight(0x8aa0ff, 2.5, 6, [1.5, 2.0, 1.5]));
  g.add(spotLight(0xffd8a8, 9, [-1.3, 2.6, 1.4], [0, 1.4, 0], 0.5, 0.8, 6));
  return { obj: g, cam: { pos: [0.3, 1.5, 2.6], target: [0, 1.3, 0], fov: 36 } };
});

// ---------------------------------------------------------------- kitchen
const counter = (g) => {
  add(g, box(2.4, 0.04, 0.7), surface('concrete', { color: 0x9a968c, dark: 0x7a766c, repeat: [2, 1], seed: 5, normal: 0.3 }), [0, -0.02, 0.0]); add(g, box(2.4, 0.86, 0.66), mat(0x3a342c, { rough: 0.8 }), [0, -0.47, 0.0]);
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), surface('tile', { period: 1, color: 0xd8d4c6, dark: 0xb8b4a6, grout: 0x9a968a, repeat: [1, 1], seed: 3, size: 256, normal: 0.3, tint: 0xc0bcb0 })); bs.material.map.repeat.set(5, 1.1); bs.position.set(0, 0.35, -0.351); bs.receiveShadow = true; g.add(bs);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), surface('plaster', { color: 0xa0987f, dark: 0x847c68, stain: 0x6a6252, repeat: [1, 1], seed: 4, normal: 0.4 })); wl.position.set(0, 1.5, -0.352); g.add(wl);
};
reg('people_knife_block', 'Kitchen knife block (one missing)', 'knifeBlock({ missing:[3] }) + chefKnife() — an empty slot, a knife somewhere else', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); counter(g);
  const kb = knifeBlock(); kb.position.set(-0.1, 0, -0.05); g.add(kb);
  const kn = chefKnife(); kn.position.set(0.24, 0.003, 0.14); kn.rotation.y = 0.25; g.add(kn);
  g.add(pointLight(0xffc888, 1.8, 4, [-0.7, 0.8, 0.8])); g.add(pointLight(0x8aa0ff, 1.5, 5, [1.0, 1.0, 1.0]));
  g.add(spotLight(0xffe0b8, 4, [-0.5, 1.2, 0.9], [-0.02, 0.15, 0.0], 0.45, 0.8, 4));
  return { obj: g, cam: { pos: [0.32, 0.38, 0.8], target: [0.0, 0.14, 0.02], fov: 38 } };
});
reg('people_tap', 'Dripping tap', 'drippingTap({ rate }) — a drop swells, falls and rings the water (update(t) closed form)', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); const tp = drippingTap(); g.add(tp); const cnt = box(2.0, 0.04, 0.7); add(g, cnt, surface('concrete', { color: 0x8a867c, dark: 0x3a3834, repeat: [2, 1], seed: 5 }), [0, -0.062, 0.0]).visible = false;
  g.add(pointLight(0xffb070, 3.0, 4, [-0.7, 0.7, 0.8])); g.add(pointLight(0x8aa0ff, 1.5, 5, [0.5, 1.4, 0.2]));
  return { obj: g, cam: { pos: [0.34, 0.38, 0.62], target: [0.0, 0.08, -0.04], fov: 38 }, update: ups(tp) };
});

// ---------------------------------------------------------------- claw scratches
reg('people_scratches', 'Claw scratches on the door', 'clawScratches({ count, kind }) — blood-free decal: gouges through the paint into raw wood (alpha + bump), offset 6 mm', NIGHT.interior, PP, () => {
  const g = new THREE.Group();
  const dm = surface('plaster', { period: 1, color: DOORGREEN, dark: shade(DOORGREEN, 0.86), stain: shade(DOORGREEN, 0.78), repeat: [1, 1], seed: 11, normal: 0.2 });
  const slab = add(g, box(1.0, 2.0, 0.05), dm, [0, 1.0, -0.025]);
  for (const [px, py, pw, ph] of [[-0.24, 1.45, 0.34, 0.8], [0.24, 1.45, 0.34, 0.8], [-0.24, 0.55, 0.34, 0.7], [0.24, 0.55, 0.34, 0.7]]) { add(g, rbox(pw, ph, 0.016, 0.006), dm, [px, py, 0.006]); }
  const sc = clawScratches({ w: 0.52, h: 0.9, count: 4, seed: 3 }); sc.position.set(0.0, 1.25, 0.012); g.add(sc);
  const sc2 = clawScratches({ w: 0.36, h: 0.6, count: 3, seed: 8, angle: 0.1 }); sc2.position.set(-0.3, 0.52, 0.024); g.add(sc2);
  g.add(spotLight(0xffc890, 22, [1.6, 1.3, 1.0], [0, 1.2, 0], 0.7, 0.9, 6)); g.add(pointLight(0x7f9cff, 3, 5, [-1.4, 2.0, 1.8]));
  return { obj: g, cam: { pos: [0.1, 1.2, 2.2], target: [0, 1.2, 0], fov: 36 } };
});

// ---------------------------------------------------------------- child's drawing
reg('people_drawing', 'Child\'s drawing of a tall woman', 'childDrawing() — crayon on folded paper: the family by the house, and THE NICE LADY, far taller than the roof', NIGHT.interior, PP, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0x9a917c }));
  const d = childDrawing({ w: 0.42 }); d.position.set(0, 1.5, 0.0); d.rotation.z = 0.025; g.add(d);
  g.add(pointLight(0xffb070, 2, 5, [-1.0, 1.8, 1.3])); g.add(pointLight(0x8aa0ff, 1.5, 6, [1.5, 2.0, 1.4]));
  g.add(spotLight(0xffd8a8, 5, [-1.1, 2.6, 1.3], [0, 1.5, 0], 0.5, 0.8, 6));
  return { obj: g, cam: { pos: [0.1, 1.5, 1.45], target: [0, 1.5, 0], fov: 36 } };
});
