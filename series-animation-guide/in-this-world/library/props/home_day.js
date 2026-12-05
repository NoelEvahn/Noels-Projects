// NORMAL (daytime) versions of the house props: bright, clean, lived-in. mood: 'normal'. Lit with DAY.interior / GRADE.interiorDay (porch: DAY.sunny).
// Same builders as the horror set (props/horror_*.js) with their `day` options; ids people_*_day.
import * as THREE from 'three';
import { DAY, GRADE, surface } from '../shaders.js';
import { mat, add, box, sph, cyl, rbox, cone, shade, rng } from '/lib/util.js';
import { nightRoom, pointLight } from './horror_kit.js';
import { frontDoor, doormat, shoePile, coatHooks } from './horror_door.js';
import { photoWall, calendar, analogClock, digitalClock, phone, flashlight, candles, mirror, knifeBlock, chefKnife, drippingTap, childDrawing } from './horror_home.js';

export const ITEMS = [];
const POST = { ...GRADE.interiorDay, bloom: 0.3, threshold: 1.0 };
const reg = (id, title, note, stage, post, build) => ITEMS.push({ id, cat: 'props', mood: 'normal', title, note, stage, post, build });
const ups = (...list) => (t, cam) => list.forEach((o) => o?.userData?.update?.(t, cam));
// clean canvas wood (soft plank seams, seeded grain); the shared 'wood' recipe has near-black plank gaps that read as dirt in a bright room
const _wc = new Map();
function dayWood(color = 0xc8955a, rx = 1, ry = 1, planks = 5, seed = 3) {
  const key = [color, rx, ry, planks, seed].join();
  if (_wc.has(key)) return _wc.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rng(seed), pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const k = 0.93 + r() * 0.14, col = new THREE.Color(color).multiplyScalar(k); x.fillStyle = '#' + col.getHexString(); x.fillRect(i * pw, 0, pw, 512);
    for (let j = 0; j < 22; j++) { const gx = i * pw + 3 + r() * (pw - 6); x.strokeStyle = `rgba(${r() < 0.5 ? '90,55,20' : '255,235,200'},${0.05 + r() * 0.08})`; x.lineWidth = 1 + r() * 1.6; x.beginPath(); x.moveTo(gx, 0); for (let y = 0; y <= 512; y += 64) x.lineTo(gx + Math.sin(y * 0.02 + j) * 2.5, y); x.stroke(); }
    x.fillStyle = 'rgba(110,70,30,0.35)'; x.fillRect(i * pw, 0, 1.5, 512);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }); _wc.set(key, m); return m;
}
const wood = (color = 0xc8955a) => dayWood(color, 1, 1, 4, 7);
const room = (back = 0, o = {}) => nightRoom({ w: 8, d: 7, h: 3, back, floorMat: dayWood(0xd8b078, 3, 3, 8, 11), wallColor: 0xf0e4c8, baseColor: 0xfaf6ee, ...o });
const soft = (g, ...extra) => { g.add(pointLight(0xfff0d8, 3, 8, [-1.5, 2.4, 2.4])); g.add(pointLight(0xd8e8ff, 2, 8, [2.0, 1.8, 2.0])); extra.forEach((e) => g.add(e)); };

// potted plant with flowers (helper)
function pot(x, z, s = 1, flower = 0xf06a8a) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  add(g, cyl(0.17, 0.12, 0.3, 20), mat(0xc8643a, { rough: 0.8 }), [0, 0.15, 0]); add(g, cyl(0.185, 0.185, 0.04, 20), mat(0xb8562e, { rough: 0.8 }), [0, 0.31, 0]);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; add(g, sph(0.11, 10, 8), mat(i % 2 ? 0x4aa04a : 0x3a8a3a, { rough: 0.9 }), [Math.cos(a) * 0.1, 0.43 + (i % 3) * 0.05, Math.sin(a) * 0.1]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.4; add(g, sph(0.05, 8, 6), mat(i % 2 ? flower : 0xffd23f, { rough: 0.6 }), [Math.cos(a) * 0.12, 0.58 + (i % 2) * 0.05, Math.sin(a) * 0.12]); }
  return g;
}
// vase with flowers (helper)
function vase(x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  add(g, cyl(0.05, 0.035, 0.16, 18), new THREE.MeshPhysicalMaterial({ color: 0xbfe0f0, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1 }), [0, 0.08, 0]);
  const cols = [0xf06a8a, 0xffd23f, 0xffffff, 0xff8a3a, 0xb07af0];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, r = 0.04 + (i % 3) * 0.015, h = 0.2 + (i % 4) * 0.03; add(g, cyl(0.004, 0.004, h, 5), mat(0x3a8a3a, { rough: 0.9 }), [Math.cos(a) * r * 0.5, 0.1 + h / 2, Math.sin(a) * r * 0.5], [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25]); add(g, sph(0.03, 8, 6), mat(cols[i % 5], { rough: 0.6 }), [Math.cos(a) * r, 0.1 + h, Math.sin(a) * r]); }
  return g;
}
const table = (g, w, d, h, x, y, z, color = 0xc8955a) => { add(g, box(w, 0.05, d), wood(color), [x, h, z]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, box(0.05, h, 0.05), wood(shade(color, 0.9)), [x + sx * (w / 2 - 0.05), h / 2, z + sz * (d / 2 - 0.05)]); };

// ---------------------------------------------------------------- front door
reg('people_door_day', 'Front door (normal)', 'frontDoor({ wreath, number, color, wallColor }) — painted red, flower wreath, brass number, welcome mat, potted flowers; same closed-form knock(t) (pattern: []) so it can still be knocked', DAY.interior, POST, () => {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), dayWood(0xd8b078, 3, 2, 8, 11)); floor.rotation.x = -Math.PI / 2; floor.position.z = 2.4; floor.receiveShadow = true; g.add(floor);
  const door = frontDoor({ pattern: [], leak: 0, feet: 0, color: 0xc8463a, wreath: true, number: true, wallColor: 0xf2e6c0, outside: 0xfff0c0 }); g.add(door);
  const mt = doormat({ text: 'WELCOME', w: 0.9, d: 0.55, worn: false }); mt.position.set(0, 0, 0.55); g.add(mt);
  g.add(pot(-0.95, 0.35, 1.0)); g.add(pot(0.95, 0.3, 0.8, 0xb07af0));
  soft(g);
  return { obj: g, cam: { pos: [0.3, 1.4, 3.8], target: [0.0, 1.15, 0], fov: 38 }, update: ups(door) };
});

// ---------------------------------------------------------------- coat hooks
reg('people_coat_hooks_day', 'Coat hooks (normal)', 'coatHooks({ day: true }) — green parka, yellow scarf, blue cap, red umbrella, keys; bench with a cushion and a basket under it; sways in a breeze', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0xe0eed8 }));
  const ch = coatHooks({ day: true }); g.add(ch);
  add(g, rbox(1.3, 0.06, 0.38, 0.02), wood(0xd8a868), [0, 0.46, 0.3]); for (const sx of [-1, 1]) add(g, box(0.06, 0.44, 0.34), wood(0xc89858), [sx * 0.58, 0.22, 0.3]);
  add(g, rbox(0.5, 0.08, 0.3, 0.035), mat(0x4a8ad8, { rough: 0.9 }), [-0.3, 0.53, 0.3]);
  add(g, cyl(0.17, 0.14, 0.2, 20), mat(0xc8a060, { rough: 0.95 }), [0.35, 0.1, 0.35]);
  const rug = add(g, rbox(1.6, 0.012, 0.8, 0.005), mat(0x8ab4e0, { rough: 1 }), [0, 0.006, 0.5]);
  soft(g);
  return { obj: g, cam: { pos: [0.3, 1.1, 3.3], target: [0, 1.0, 0.1], fov: 42 }, update: ups(ch) };
});

// ---------------------------------------------------------------- photos
reg('people_photo_wall_day', 'Family photos (normal)', 'photoWall({ day: true }) — six bright framed photos of the whole R6 family (no ghost, no gap), colourful frames', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0xd8ecf0 }));
  const pw = photoWall({ day: true }); pw.position.set(0, 1.55, 0); pw.scale.setScalar(1.1); g.add(pw);
  soft(g);
  return { obj: g, cam: { pos: [0.2, 1.5, 3.3], target: [0.15, 1.5, 0], fov: 34 } };
});

// ---------------------------------------------------------------- calendar + clock
reg('people_calendar_clock_day', 'Calendar, clock (normal)', 'calendar({ day, circle }) sunny June page with a PARTY! day circled; analogClock({ day }) 3:00 PM ticking; digitalClock({ ampm: PM }) soft blue; vase of flowers', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0xf6e8c8 }));
  const cal = calendar({ day: true, month: 'JUNE', crossed: 0, circle: 14, startDay: 0, days: 30 }); cal.position.set(-0.45, 2.15, 0.0); cal.scale.setScalar(1.5); g.add(cal);
  const ac = analogClock({ r: 0.22, glow: false, day: true }); ac.position.set(0.45, 1.85, 0.02); g.add(ac);
  table(g, 1.1, 0.5, 0.8, 0.05, 0, 0.3);
  const dc = digitalClock({ size: 1.3, color: '#38b0ff', ampm: 'PM', lightK: 0.05, haloK: 0.15, bodyColor: 0xf0f0f4 }); dc.position.set(-0.22, 0.845, 0.33); g.add(dc);
  g.add(vase(0.28, 0.825, 0.3, 1.2));
  soft(g);
  return { obj: g, cam: { pos: [0.1, 1.45, 3.15], target: [0.0, 1.3, 0.1], fov: 38 }, update: ups(ac, dc) };
});

// ---------------------------------------------------------------- phone
reg('people_phone_day', 'Phone (normal)', 'phone({ day: true, lines }) — sunny lock screen, friendly messages from mum and friends; lies on a bright duvet', DAY.interior, { ...POST, bloom: 0.06, threshold: 1.5 }, () => {
  const g = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 40, 40), surface('cloth', { color: 0xf4c8d8, dark: 0xe0a8c0, repeat: [3, 3], dirt: 0.0, seed: 5, normal: 0.6 })); sheet.rotation.x = -Math.PI / 2;
  { const p = sheet.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x - 0.05, y); p.setZ(i, Math.sin(x * 3.1 + 1) * Math.cos(y * 2.3) * 0.02 * Math.min(1, d * 3)); } sheet.geometry.computeVertexNormals(); } sheet.receiveShadow = true; g.add(sheet);
  const ph = phone({ day: true, light: false, time: '3:15', date: 'Saturday 14 June', lines: [['MUM', "Dinner's at 6, love you x"], ['Dez', 'u coming to the park?'], ['Ivy', 'see you tomorrow :)']] }); ph.rotation.set(-Math.PI / 2, 0, 0.35); ph.position.set(0.05, 0.007, 0.0); g.add(ph);
  add(g, rbox(0.7, 0.14, 0.4, 0.06), surface('cloth', { color: 0xfff6f0, dark: 0xf0dcd8, repeat: [1, 1], normal: 0.4 }), [-0.5, 0.075, -0.32], [0, 0.3, 0]);
  add(g, cyl(0.04, 0.035, 0.09, 16), mat(0xf0f0f0, { rough: 0.4 }), [0.28, 0.045, -0.12]);                     // mug
  g.add(pointLight(0xfff0d8, 1.0, 8, [-0.6, 3.0, 0.3])); g.add(pointLight(0xd8e8ff, 0.6, 8, [0.9, 2.6, -0.6]));
  return { obj: g, cam: { pos: [0.14, 0.27, 0.25], target: [0.05, 0.012, 0.0], fov: 38 }, update: ups(ph) };
});

// ---------------------------------------------------------------- flashlight
reg('people_flashlight_day', 'Flashlight (normal)', 'flashlight({ beam: false, body }) — a yellow camping torch switched off, on a picnic cloth with a mug and a map', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(-2.2, { wallColor: 0xe6f0f4 }));
  table(g, 1.1, 0.6, 0.58, 0, 0, 1.3, 0xd8a868);
  const cl = add(g, box(1.16, 0.006, 0.66), new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#e04a4a'; for (let i = 0; i < 4; i++) { x.fillRect(i * 32 + 8, 0, 16, 128); x.fillRect(0, i * 32 + 8, 128, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2.4); return t; })(), roughness: 0.9 }), [0, 0.611, 1.3]);
  const piv = new THREE.Group(); piv.position.set(0.0, 0.66, 1.3); piv.rotation.y = 0.5; g.add(piv);
  const fl = flashlight({ beam: false, body: 0xf0b020, haloSize: 0.1 }); fl.rotation.x = -Math.PI / 2 + 0.03; piv.add(fl);
  add(g, cyl(0.045, 0.04, 0.1, 18), mat(0x3a78c8, { rough: 0.4 }), [-0.32, 0.665, 1.2]);                     // enamel mug
  add(g, rbox(0.26, 0.012, 0.2, 0.004), mat(0xf2e8c8, { rough: 0.9 }), [0.28, 0.62, 1.22], [0, 0.3, 0]);   // folded map
  soft(g);
  return { obj: g, cam: { pos: [0.9, 1.05, 2.4], target: [0.0, 0.64, 1.2], fov: 40 }, update: ups(fl) };
});

// ---------------------------------------------------------------- candles
reg('people_candles_day', 'Candles (normal)', 'candles({ waxColor, light: false }) — pastel candles on a dining table with a flower vase and a fruit bowl, flames soft in daylight; flicker closed form', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(-0.9, { wallColor: 0xf6e4d0 }));
  table(g, 1.6, 1.0, 0.74, 0, 0, 0.1, 0xd8a868);
  add(g, box(1.7, 0.01, 1.1), mat(0xf2e8da, { rough: 0.95 }), [0, 0.775, 0.1]);
  const cl = candles({ n: 4, hMax: 0.26, spread: 0.1, light: false, waxColor: 0xf6cfe0, haloK: 0.35 }); cl.position.set(-0.28, 0.78, 0.15); g.add(cl);
  g.add(vase(0.2, 0.78, 0.0, 1.4));
  add(g, cyl(0.14, 0.09, 0.07, 22), mat(0xf4f0e8, { rough: 0.4 }), [0.5, 0.82, 0.3]);
  for (const [x, z, c] of [[0.46, 0.28, 0xe03a2a], [0.54, 0.33, 0xf0b020], [0.5, 0.24, 0x7ac040]]) add(g, sph(0.045, 12, 10), mat(c, { rough: 0.5 }), [x, 0.88, z]);
  soft(g);
  return { obj: g, cam: { pos: [-0.05, 1.2, 1.95], target: [-0.06, 0.98, 0.15], fov: 38 }, update: ups(cl) };
});

// ---------------------------------------------------------------- mirror
reg('people_mirror_day', 'Mirror (normal)', 'mirror({ day: true, crack: 0 }) — clean oval mirror with a gold frame reflecting a bright window and a plant; console table underneath', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0xe4ecd8 }));
  const m = mirror({ day: true, crack: 0, figure: 0 }); m.position.set(0, 1.55, 0.02); g.add(m);
  table(g, 0.9, 0.3, 0.8, 0, 0, 0.2, 0xd8a868); g.add(vase(0.22, 0.825, 0.2, 1.1)); g.add(pot(-0.2, 0.2, 0.28).translateY(0.825));
  soft(g);
  return { obj: g, cam: { pos: [0.2, 1.3, 3.2], target: [0, 1.2, 0], fov: 34 } };
});

// ---------------------------------------------------------------- kitchen
const dayCounter = (g) => {
  add(g, box(2.4, 0.04, 0.7), wood(0xe8cfa4), [0, -0.02, 0.0]); add(g, box(2.4, 0.86, 0.66), mat(0xf4f0e8, { rough: 0.6 }), [0, -0.47, 0.0]);
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), surface('tile', { period: 1, color: 0xfafaf4, dark: 0xe8e8e0, grout: 0xd0ccc0, repeat: [1, 1], seed: 3, size: 256, normal: 0.3 })); bs.material.map.repeat.set(5, 1.1); bs.position.set(0, 0.35, -0.351); g.add(bs);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), surface('plaster', { color: 0xfbe9a8, dark: 0xf0d890, stain: 0xe8d088, repeat: [1, 1], seed: 4, normal: 0.4 })); wl.position.set(0, 1.5, -0.352); g.add(wl);
};
reg('people_knife_block_day', 'Knife block (normal)', 'knifeBlock({ missing: [] }) — the full set of five, cutting board with tomatoes, a lemon and a loaf, bright kitchen counter', DAY.interior, POST, () => {
  const g = new THREE.Group(); dayCounter(g);
  const kb = knifeBlock({ missing: [] }); kb.position.set(-0.12, 0, -0.1); g.add(kb);
  add(g, rbox(0.34, 0.025, 0.22, 0.008), wood(0xe0b878), [0.2, 0.0125, 0.1], [0, 0.2, 0]);
  for (const [x, z, c, r] of [[0.14, 0.08, 0xe03a2a, 0.035], [0.24, 0.13, 0xe03a2a, 0.032], [0.3, 0.04, 0xf2d020, 0.032]]) add(g, sph(r, 14, 10), mat(c, { rough: 0.45 }), [x, 0.026 + r, z]);
  add(g, rbox(0.2, 0.06, 0.07, 0.03), mat(0xc88a42, { rough: 0.8 }), [0.4, 0.03, -0.18], [0, 0.4, 0]);
  g.add(pointLight(0xfff0d8, 3, 5, [-0.6, 0.9, 0.9])); g.add(pointLight(0xd8e8ff, 2, 5, [1.0, 1.0, 1.0]));
  return { obj: g, cam: { pos: [0.34, 0.45, 1.25], target: [0.12, 0.14, 0.0], fov: 40 } };
});
reg('people_tap_day', 'Kitchen tap (normal)', 'drippingTap({ day: true, rate: 0.4 }) — clean white-tiled sink, bright water, a yellow sponge, a green soap bottle and a mug; the tap drips slowly', DAY.interior, POST, () => {
  const g = new THREE.Group(); const tp = drippingTap({ day: true, rate: 0.4 }); g.add(tp);
  add(g, rbox(0.1, 0.03, 0.065, 0.01), mat(0xf2d020, { rough: 0.9 }), [0.34, 0.015, -0.1], [0, 0.3, 0]);
  add(g, cyl(0.03, 0.03, 0.17, 16), mat(0x4aaa5a, { rough: 0.3 }), [-0.36, 0.085, -0.12]); add(g, cyl(0.012, 0.012, 0.05, 10), mat(0xf0f0f0, { rough: 0.4 }), [-0.36, 0.19, -0.12]);
  add(g, cyl(0.04, 0.035, 0.09, 18), mat(0xd8483a, { rough: 0.4 }), [0.4, 0.045, 0.0]);
  g.add(pointLight(0xfff0d8, 2.5, 4, [-0.7, 0.7, 0.8])); g.add(pointLight(0xd8e8ff, 2, 5, [0.9, 1.0, 0.7]));
  return { obj: g, cam: { pos: [0.34, 0.38, 0.62], target: [0.0, 0.08, -0.04], fov: 38 }, update: ups(tp) };
});

// ---------------------------------------------------------------- child's drawing
reg('people_drawing_day', 'Child\'s drawing (normal)', 'childDrawing({ day: true }) — crayon sun, rainbow, house, flowers and the whole family at normal height, "MY FAMILY"', DAY.interior, POST, () => {
  const g = new THREE.Group(); g.add(room(0, { wallColor: 0xcfe4f6 }));
  const d = childDrawing({ w: 0.42, day: true }); d.position.set(0, 1.5, 0.0); d.rotation.z = 0.02; g.add(d);
  soft(g);
  return { obj: g, cam: { pos: [0.1, 1.5, 1.45], target: [0, 1.5, 0], fov: 36 } };
});

// ---------------------------------------------------------------- porch shoes
reg('people_shoes_day', 'Porch shoes (normal)', 'shoePile("tidy") — everyone\'s shoes in neat pairs on the mat: dad\'s boots, mum\'s pink flats, the hero\'s sneakers, Pip\'s green wellies; sunny porch with potted flowers', DAY.sunny, { ...GRADE.sunny, bloom: 0.25, threshold: 1.1 }, () => {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), surface('plaster', { color: 0xf6ead0, dark: 0xe8d8b8, stain: 0xd8c8a8, repeat: [1, 1], seed: 4, normal: 0.4 })); wall.material.map.repeat.set(2, 1.4); wall.position.set(0, 1.5, -0.4); g.add(wall);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), dayWood(0xd8b078, 2, 1, 10, 6)); deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0.01, 2.0); deck.receiveShadow = true; g.add(deck);
  const dm = doormat({ w: 1.3, d: 0.8, worn: false, color: 0xd8b878, dark: 0xb89858, ink: '#7a4a2a' }); g.add(dm);
  const pile = shoePile('tidy'); pile.position.set(0, 0.026, 0); g.add(pile);
  g.add(pot(-0.95, -0.1, 0.9)); g.add(pot(0.98, -0.12, 0.8, 0xb07af0));
  return { obj: g, cam: { pos: [0.05, 1.15, 2.05], target: [0.0, 0.08, 0.0], fov: 42 } };
});
