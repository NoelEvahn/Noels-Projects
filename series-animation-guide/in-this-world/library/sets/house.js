// The hero's house at 3 AM (episode 1 "The Knock"). Two storeys, 10 x 9 m, front (street side, porch, front door) at z=0, house runs back to z=-9, y=0 is the hall floor.
//   GROUND: hall x[-1.4,1.4] z[0,-9] (front door at x=0, stairs along the left wall, kitchen doorway right, living room doorway left, back door), living room x[-4.75,-1.47] z[-0.25,-6.43],
//           kitchen x[1.47,4.75] same depth. UPSTAIRS (floor y=2.85): landing/corridor above the hall, hero's bedroom above the living room, closed doors on the right.
//   anchors.frontDoor = { pos:[0,0,-0.12], rotY:0, w:1.0, h:2.15 }: a door unit by another builder goes here (opening is clear; set placeholderDoor:false to remove my stand-in door).
// heroHouse(opts) -> { obj, anchors, update(t, cam), lights } (shell + furnished interior + porch).  buildHouseInterior / buildHouseExterior (bottom of file) are the full sets.
import * as THREE from 'three';
import { NIGHT, GRADE, lightCone, halo, fogCards, fbm, noise2 } from '../shaders.js';
import { sidingMat, floorMat, shingleMat, S, M, B, wbox, wplane, vplane, cylM, sphM, wall, architrave, decay, castAll, updatesOf, place, TAU, rng, shade, ptex, paperMat, paintMat, windowPane, windowTex, gableRoof, lightPool, groundMat, nightSky } from './kit.js';
import { MAT } from './town.js';
import { flicker, stutter } from '../fx/flicker.js';
import { dustMotes } from '../fx/dust.js';
import { breathVapour } from '../fx/vapour.js';
import { MOON_DIR } from './kit.js';
import { buildStreet, lampLightPool } from './nightStreet.js';
import { bed, sofa, armchair, table, chair, desk, wardrobe, nightstand, shelfFilled, tvStand, coffeeTable, dresser } from '/lib/props/interiors_furniture.js';
import { fridge, kitchenRun, cooker, faucet, kettle } from '/lib/props/interiors_appliances.js';
import { curtains, wallClock, poster, floorLamp, tableLamp, coatRack, mug, bookStack, plant } from '/lib/props/interiors_decor.js';

export const FH = 2.6, SLAB = 0.25, F2 = FH + SLAB, UH = 2.5, TOP = F2 + UH;   // ground ceiling, slab, upstairs floor, upstairs height, upstairs ceiling
const L = { x0: -5, x1: 5, z1: -9 };
const WALL = { ext: 0.25, int: 0.14 };

// ---------------------------------------------------------------- materials
let DAYM = false;   // set by heroHouse({mood:'normal'}) for the duration of the (synchronous) build
function matsDay() {
  return {
    siding: sidingMat({ base: 0xb8d0e4, under: 0x90a8c0, wear: 0.05 }),
    hall: paperMat({ base: 0xf0e4c8, stripe: 0xe6d6b0, motif: 0xd6b878, stain: 0xf0e4c8 }),
    living: paperMat({ base: 0xc4dcb4, stripe: 0xb8d2a8, motif: 0xe8f0d8, stain: 0xc4dcb4 }),
    bedroom: paintMat({ base: 0xf8d8c4, dark: 0xe8bca4, stain: 0xf8d8c4 }),
    kitchenUp: paintMat({ base: 0xf6e29a, dark: 0xe0c670, stain: 0xf6e29a, grime: 0.0 }),
    cavity: S('plaster', { color: 0xe8e0d0, dark: 0xc8c0b0, size: 128 }),
    ceiling: paintMat({ base: 0xfaf6ee, dark: 0xeae4d8, stain: 0xfaf6ee, ceiling: true }),
    trim: S('plaster', { color: 0xfaf6ec, dark: 0xd8d0c0, stain: 0xe8e0d0, size: 128 }),
    floorHall: floorMat({ base: 0xd8a870, dark: 0x9a6a3a }),
    floorLiving: floorMat({ base: 0xe0b078, dark: 0xa07440 }),
    floorUp: floorMat({ base: 0xd4a46c, dark: 0x94663a }),
    carpet: S('cloth', { color: 0xe8dcc8, dark: 0xcdbfa8, dirt: 0.05, size: 256 }),
    tile: S('tile', { color: 0xf0ecd8, dark: 0xd8d4bc, grout: 0xb8b4a0, period: 1, size: 256 }),
    wood: S('wood', { color: 0xc89460, dark: 0x8a5c30, size: 256 }),
    door: S('plaster', { color: 0x3a9a78, dark: 0x1e6a50, stain: 0x1e6a50, size: 128 }),
    brass: S('brass', { color: 0xd8b050, size: 128 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xd8ecff, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
    metal: S('wetMetal', { color: 0x8a909a, size: 128 }),
    roof: shingleMat({ base: 0x8a5a4a }),
    concrete: S('concrete', { color: 0xc8c6be, dark: 0x9a9890, size: 256 }),
    porch: floorMat({ base: 0xd8c4a0, dark: 0x9a8660, worn: 0xf0e0c0 }),
    white: S('plaster', { color: 0xfffaf0, dark: 0xe0d8c8, stain: 0xf0e8d8, size: 128 }),
  };
}
function mats() {
  if (DAYM) return matsDay();
  const siding = sidingMat({ base: 0xa8b4ae, under: 0x48504c, wear: 0.55 });
  return {
    siding,
    hall: paperMat({ base: 0x6a6150, stripe: 0x58503f, motif: 0x887c5c, stain: 0x1e1a12 }),
    living: paperMat({ base: 0x4e6454, stripe: 0x445a4a, motif: 0x6f8a70, stain: 0x1c241c }),
    bedroom: paintMat({ base: 0x8a96a0, dark: 0x4e5a66, stain: 0x1a2028 }),
    kitchenUp: paintMat({ base: 0xc8b888, dark: 0x8a7a50, stain: 0x3a2c14, grime: 0.7 }),
    cavity: S('plaster', { color: 0x504a40, dark: 0x201c18, size: 128 }),
    ceiling: paintMat({ base: 0x948c7a, dark: 0x6e6858, stain: 0x3c3020, ceiling: true }),
    trim: S('plaster', { color: 0xcfc6b0, dark: 0x7a705c, stain: 0x3a3024, size: 128 }),
    floorHall: floorMat({ base: 0x8a6240, dark: 0x2a180c }),
    floorLiving: floorMat({ base: 0x9a7048, dark: 0x30200e }),
    floorUp: floorMat({ base: 0x80583a, dark: 0x24140a }),
    carpet: S('cloth', { color: 0x4a4a5a, dark: 0x22222c, dirt: 0.55, size: 256 }),
    tile: S('tile', { color: 0xb4b09c, dark: 0x4a4a3c, grout: 0x1e1c16, period: 1, size: 256 }),
    wood: S('rottenWood', { color: 0x5a4130, dark: 0x1c120c, size: 256 }),
    door: S('plaster', { color: 0x5a3c28, dark: 0x1e1208, stain: 0x0a0604, size: 128 }),
    brass: S('brass', { color: 0xb08a40, size: 128 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xa8c0dc, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
    metal: S('wetMetal', { color: 0x30343a, size: 128 }),
    roof: shingleMat({ base: 0x3a4048 }),
    concrete: S('concrete', { color: 0x7a7870, dark: 0x34332f, size: 256 }),
    porch: floorMat({ base: 0x8a7a64, dark: 0x2a2218, worn: 0xb8a888 }),
    white: S('plaster', { color: 0xdcd6c4, dark: 0x8a8470, stain: 0x4a4030, size: 128 }),
  };
}

// photo frame with a procedural family photo (silhouettes, sepia, glass glare)
const _photo = new Map();
function photoTex(k = 0) {
  if (_photo.has(k)) return _photo.get(k);
  const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d'), r = rng(k + 3);
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, ['#7a8a96', '#9a8a6a', '#6a7a60', '#a09080'][k % 4]); gr.addColorStop(1, ['#3a4650', '#4a3a2a', '#2a3a28', '#4a3a30'][k % 4]); g.fillStyle = gr; g.fillRect(0, 0, 96, 128);
  const n = 2 + (k % 3); for (let i = 0; i < n; i++) { const x = 20 + (i + 0.5) * (56 / n) + (r() - 0.5) * 6, s = 0.8 + r() * 0.4; g.fillStyle = ['#1c1814', '#2a2018', '#14181c'][i % 3]; g.beginPath(); g.arc(x, 62 - s * 4, 11 * s, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, 100, 17 * s, 30 * s, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 0); g.lineTo(0, 90); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _photo.set(k, t); return t;
}
export function frame(w, h, k = 0, M_ = null) {
  const g = new THREE.Group(), fm = M_ ?? S('wood', { color: [0x3a2a1c, 0x1e1a16, 0x6a5a3a, 0x2a2a2e][k % 4], dark: 0x0e0a06, size: 128 });
  B(g, [w, h, 0.03], [0, 0, 0.015], fm, { tile: 1, cast: false });
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), new THREE.MeshStandardMaterial({ map: photoTex(k), roughness: 0.4, metalness: 0 })); ph.position.z = 0.032; g.add(ph);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0.0, transparent: true, opacity: 0.08, depthWrite: false })); gl.position.z = 0.036; g.add(gl);
  return g;
}
// backyard glimpse through the back door: moonlit blue + bare tree silhouette (emissive plane)
let _yard = null, _yardD = null;
function yardTexDay() { if (_yardD) return _yardD; const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#6aa8ec'); gr.addColorStop(0.45, '#cfe6f8'); gr.addColorStop(0.5, '#8cc060'); gr.addColorStop(1, '#4e8a38'); g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  g.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, r] of [[30, 30, 16], [48, 26, 12], [90, 56, 14], [104, 52, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  g.fillStyle = '#5a3a24'; g.fillRect(58, 96, 8, 40); for (const [x, y, r, c2] of [[62, 80, 26, '#3a8a2a'], [44, 94, 18, '#4a9a34'], [80, 94, 18, '#46922e']]) { g.fillStyle = c2; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  g.fillStyle = '#f0f0e8'; g.fillRect(0, 150, 128, 6); for (let x = 0; x < 128; x += 12) g.fillRect(x, 140, 7, 24);
  for (const [x, y, c2] of [[20, 172, '#ff5a6a'], [40, 180, '#ffd23a'], [86, 176, '#ff9a3a'], [108, 182, '#d070f0']]) { g.fillStyle = c2; g.beginPath(); g.arc(x, y, 4, 0, 6.3); g.fill(); }
  _yardD = new THREE.CanvasTexture(c); _yardD.colorSpace = THREE.SRGBColorSpace; return _yardD; }
function yardTex() { if (DAYM) return yardTexDay(); if (_yard) return _yard; const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#2a3a62'); gr.addColorStop(0.7, '#1a2644'); gr.addColorStop(1, '#0e1522'); g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  g.strokeStyle = '#06080e'; g.lineCap = 'round'; const br = (x, y, a, l, w, d) => { if (d > 5 || l < 4) return; const x2 = x + Math.cos(a) * l, y2 = y - Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a + 0.5 + d * 0.05, l * 0.72, w * 0.7, d + 1); br(x2, y2, a - 0.45, l * 0.7, w * 0.7, d + 1); };
  br(40, 192, 1.4, 56, 7, 0); br(100, 192, 1.7, 40, 5, 1); g.fillStyle = '#05070b'; g.fillRect(0, 168, 128, 24); g.fillStyle = '#9fb4ff'; g.globalAlpha = 0.6; for (let i = 0; i < 14; i++) { g.fillRect((i * 53) % 128, (i * 37) % 80, 1.5, 1.5); }
  _yard = new THREE.CanvasTexture(c); _yard.colorSpace = THREE.SRGBColorSpace; return _yard; }

// ---------------------------------------------------------------- helpers
const glassIn = (parent, m, axis, c, u0, u1, v0, v1, bars = true) => {   // window glass + muntins inside a hole
  const w = u1 - u0, h = v1 - v0, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, pos = axis === 'x' ? [uc, vc, c] : [c, vc, uc];
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.glass); if (axis === 'z') g.rotation.y = Math.PI / 2; g.position.set(...pos); g.renderOrder = 5; parent.add(g);
  if (bars) { const bm = m.trim; const mk = (sw, sh, ox, oy) => { const p = axis === 'x' ? [uc + ox, vc + oy, c] : [c, vc + oy, uc + ox], s = axis === 'x' ? [sw, sh, 0.035] : [0.035, sh, sw]; M(parent, wbox(s[0], s[1], s[2], 1, p), bm, p, [0, 0, 0], { cast: false }); };
    mk(0.04, h, 0, 0); mk(w, 0.04, 0, h * 0.15); }
  return g;
};
const doorLeaf = (parent, m, { x, z, y0, w = 0.85, h = 2.05, axis = 'z', open = 0, side = 1, knob = 1, color = null }) => {   // door in a wall plane, hinge at one edge. axis 'z' = wall runs along z at x
  const g = new THREE.Group(); g.position.set(x, y0, z); parent.add(g); const hinge = new THREE.Group(); hinge.position.set(0, 0, -side * w / 2); hinge.rotation.y = open * (axis === 'z' ? 1 : 1); g.add(hinge);
  const leaf = B(hinge, [0.045, h, w], [0, h / 2, side * w / 2], color ?? m.door, { tile: 1, cast: true }); leaf.geometry = wbox(0.045, h, w, 1.2, [0, 0, 0]);
  for (const sx of [-1, 1]) for (const yy of [0.3, 0.72]) B(hinge, [0.012, h * (yy > 0.5 ? 0.34 : 0.28), w * 0.62], [sx * 0.026, h * (yy > 0.5 ? 0.7 : 0.28), side * w / 2], m.wood, { tile: 1, cast: false });
  if (knob) { for (const sx of [-1, 1]) sphM(hinge, 0.03, m.brass, [sx * 0.05, 1.0, side * (w - 0.1)], { w: 8, h: 6 }); }
  return g;
};
const ceilingLamp = (parent, m, x, y, z, { shade = 0xc8b890, drop = 0.35, seed = 1 } = {}) => {   // pendant, off, gently swaying
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); cylM(g, 0.01, 0.01, drop, 4, m.dark, [0, -drop / 2, 0], { cast: false });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.22, 16, 1, true), new THREE.MeshStandardMaterial({ color: shade, roughness: 0.9, side: THREE.DoubleSide })); sh.position.y = -drop - 0.11; sh.castShadow = true; g.add(sh);
  sphM(g, 0.04, new THREE.MeshStandardMaterial({ color: 0x222, emissive: 0x0, roughness: 0.3 }), [0, -drop - 0.05, 0]); cylM(g, 0.1, 0.1, 0.03, 12, m.dark, [0, 0.0, 0], { cast: false });
  g.userData.update = (t) => { g.rotation.z = Math.sin(t * 0.55 + seed) * 0.014; g.rotation.x = Math.cos(t * 0.43 + seed) * 0.01; }; return g;
};
// tv screen (off = glossy black + standby LED, on = static noise light)
function tvSet(w = 1.0, on = false) {
  const g = new THREE.Group(), h = w * 0.5625; B(g, [w + 0.06, h + 0.06, 0.06], [0, 0.55 + h / 2, 0], new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.4 }), { tile: 1 });
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const sm = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.08, metalness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: on ? 1 : 0, toneMapped: false });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sm); sc.position.set(0, 0.55 + h / 2, 0.032); g.add(sc);
  const led = sphM(g, 0.008, new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff2010, emissiveIntensity: 3, toneMapped: false }), [w / 2 - 0.05, 0.55 + 0.012, 0.035], { w: 6, h: 4 });
  let light = null; if (on) { light = new THREE.PointLight(0x9ab8ff, 9, 7, 1.8); light.position.set(0, 0.55 + h / 2, 0.5); g.add(light); }
  g.userData.update = (t) => { if (!on) { led.material.emissiveIntensity = 2.2 + 0.8 * Math.sin(t * 0.9); return; } const k = Math.floor(t * 18); const id = cx.createImageData(64, 36); for (let i = 0; i < 64 * 36; i++) { const v = (Math.sin((i + k * 977) * 12.9898) * 43758.5453 % 1 + 1) % 1 * 255 * 0.8; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } cx.putImageData(id, 0, 0); tex.needsUpdate = true; light.intensity = 7 + 4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.1)); };
  g.userData.update(0.6); return g;
}

// ---------------------------------------------------------------- the house
export function heroHouse(o = {}) {
  const { interior = true, placeholderDoor = true, doorOpen = 0, tvOn = false, seed = 5 } = o; DAYM = o.mood === 'normal';
  const g = new THREE.Group(), m = mats(), ups = [], lights = {}, anchors = {}, X = 0;
  const trim = m.trim, A = m.siding, wr = (a) => wall(g, { trim: m.trim, tile: 3.0, ...a });
  const Wext = WALL.ext, Wint = WALL.int, HX = -1.4, HX2 = 1.4, ZB = -6.5;
  const win = (axis, c, t, u0, u1, v0, v1, o2 = {}) => { architrave(g, { axis, c, t, u0, u1, v0, v1, w: 0.1, dep: 0.045, mat: m.white, sill: true, sillMat: m.white }); glassIn(g, m, axis, c, u0, u1, v0, v1, o2.bars !== false); };
  // ---- ground floor + upstairs floor slab (top faces carry the floor materials)
  const slab = (x0, x1, z0, z1, y0, y1, top, bot) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, mt = [m.cavity, m.cavity, top, bot, m.cavity, m.cavity]; M(g, wbox(x1 - x0, y1 - y0, z0 - z1, 2.4, [cx, (y0 + y1) / 2, cz], [0, 0]), mt, [cx, (y0 + y1) / 2, cz], [0, 0, 0], { cast: true }); };
  slab(HX, HX2, 0, L.z1, -0.4, 0, m.floorHall, m.dark); slab(L.x0, HX, 0, ZB, -0.4, 0, m.floorLiving, m.dark); slab(HX2, L.x1, 0, ZB, -0.4, 0, m.tile, m.dark); slab(L.x0, HX, ZB, L.z1, -0.4, 0, m.cavity, m.dark); slab(HX2, L.x1, ZB, L.z1, -0.4, 0, m.cavity, m.dark);
  // upstairs floor (void over the stairs x[-1.4,-0.4] z[-1.2,-5.2])
  slab(L.x0, HX, 0, L.z1, FH, F2, m.carpet, m.ceiling); slab(-0.4, L.x1, 0, L.z1, FH, F2, m.floorUp, m.ceiling); slab(HX, -0.4, 0, -1.2, FH, F2, m.floorUp, m.ceiling); slab(HX, -0.4, -5.2, L.z1, FH, F2, m.floorUp, m.ceiling);
  M(g, wbox(10, 0.25, 9, 2.4, [0, TOP + 0.125, -4.5]), [m.cavity, m.cavity, m.cavity, m.ceiling, m.cavity, m.cavity], [0, TOP + 0.125, -4.5], [0, 0, 0], { cast: true });
  // ---- exterior walls (ground y0..F2, upstairs F2..TOP+0.25)
  const yG = [0, F2], yU = [F2, TOP + 0.25];
  // front (z=0): living | hall | kitchen
  wr({ axis: 'x', c: -0.125, from: -5, to: HX, y0: 0, y1: F2, t: Wext, holes: [{ u0: -4.2, u1: -2.2, v0: 0.85, v1: 2.15 }], A, B: m.living });
  wr({ axis: 'x', c: -0.125, from: HX, to: HX2, y0: 0, y1: F2, t: Wext, holes: [{ u0: -0.5, u1: 0.5, v0: 0, v1: 2.55 }], A, B: m.hall });   // one opening (door + transom): two stacked holes made the 2nd piece cover the door
  B(g, [1.0, 0.12, 0.25], [0, 2.21, -0.125], m.white, { tile: 1 });   // transom bar between door and fanlight
  wr({ axis: 'x', c: -0.125, from: HX2, to: 5, y0: 0, y1: F2, t: Wext, holes: [{ u0: 2.6, u1: 3.8, v0: 1.0, v1: 2.1 }], A, B: m.kitchenUp });
  wr({ axis: 'x', c: -0.125, from: -5, to: HX, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: -4.2, u1: -2.2, v0: 3.85, v1: 5.1 }], A, B: m.bedroom });
  wr({ axis: 'x', c: -0.125, from: HX, to: HX2, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: -0.55, u1: 0.55, v0: 3.85, v1: 5.1 }], A, B: m.hall });
  wr({ axis: 'x', c: -0.125, from: HX2, to: 5, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: 2.4, u1: 3.8, v0: 3.85, v1: 5.1 }], A, B: m.cavity });
  win('x', -0.125, Wext, -4.2, -2.2, 0.85, 2.15); win('x', -0.125, Wext, 2.6, 3.8, 1.0, 2.1); win('x', -0.125, Wext, -4.2, -2.2, 3.85, 5.1); win('x', -0.125, Wext, -0.55, 0.55, 3.85, 5.1); win('x', -0.125, Wext, 2.4, 3.8, 3.85, 5.1);
  architrave(g, { axis: 'x', c: -0.125, t: Wext, u0: -0.5, u1: 0.5, v0: 0, v1: 2.15, w: 0.12, dep: 0.07, mat: m.white });
  // transom (glowing porch light through frosted fan-light)
  architrave(g, { axis: 'x', c: -0.125, t: Wext, u0: -0.5, u1: 0.5, v0: 2.27, v1: 2.55, w: 0.07, dep: 0.05, mat: m.white });
  const tr = windowPane(1.0, 0.28, 'dim', { seed: 4, k: 2.2 }); tr.position.set(0, 2.41, -0.13); g.add(tr); lights.transom = tr; if (DAYM) tr.userData.mat.emissiveIntensity = 0.55; for (const bx of [-0.25, 0, 0.25]) B(g, [0.025, 0.28, 0.03], [bx, 2.41, -0.115], m.white, { tile: 1, cast: false });
  // back (z=-9): cavity | hall (door glass) | cavity ; upstairs window
  wr({ axis: 'x', c: -8.875, from: -5, to: HX, y0: 0, y1: F2, t: Wext, A: m.cavity, B: A }); wr({ axis: 'x', c: -8.875, from: HX2, to: 5, y0: 0, y1: F2, t: Wext, A: m.cavity, B: A });
  wr({ axis: 'x', c: -8.875, from: HX, to: HX2, y0: 0, y1: F2, t: Wext, holes: [{ u0: -0.1, u1: 0.8, v0: 0, v1: 2.1 }], A: m.hall, B: A });
  wr({ axis: 'x', c: -8.875, from: -5, to: HX, y0: F2, y1: TOP + 0.25, t: Wext, A: m.cavity, B: A }); wr({ axis: 'x', c: -8.875, from: HX2, to: 5, y0: F2, y1: TOP + 0.25, t: Wext, A: m.cavity, B: A });
  wr({ axis: 'x', c: -8.875, from: HX, to: HX2, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: -0.45, u1: 0.45, v0: 3.95, v1: 5.1 }], A: m.hall, B: A });
  architrave(g, { axis: 'x', c: -8.875, t: Wext, u0: -0.1, u1: 0.8, v0: 0, v1: 2.1, w: 0.1, dep: 0.05, mat: m.white }); architrave(g, { axis: 'x', c: -8.875, t: Wext, u0: -0.45, u1: 0.45, v0: 3.95, v1: 5.1, w: 0.1, dep: 0.05, mat: m.white, sill: true });
  const yd = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.1), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: yardTex(), emissiveIntensity: DAYM ? 0.9 : 0.7, toneMapped: false })); yd.position.set(0.35, 1.05, -8.88); yd.rotation.y = Math.PI; g.add(yd);
  const yd2 = yd.clone(); yd2.scale.set(0.9 / 0.9, 1.15 / 2.1 * 1.0, 1); yd2.position.set(0, 4.52, -8.88); g.add(yd2); yd2.scale.set(1, 0.55, 1);
  glassIn(g, m, 'x', -8.74, -0.1, 0.8, 0, 2.1); glassIn(g, m, 'x', -8.74, -0.45, 0.45, 3.95, 5.1);
  // left wall x=-5 (interior = +x face = A): living / cavity ; window in living + bedroom
  wr({ axis: 'z', c: -4.875, from: 0, to: ZB, y0: 0, y1: F2, t: Wext, holes: [{ u0: -4.4, u1: -3.2, v0: 0.9, v1: 2.1 }], A: m.living, B: A }); wr({ axis: 'z', c: -4.875, from: ZB, to: L.z1, y0: 0, y1: F2, t: Wext, A: m.cavity, B: A });
  wr({ axis: 'z', c: -4.875, from: 0, to: ZB, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: -4.4, u1: -3.2, v0: 3.9, v1: 5.1 }], A: m.bedroom, B: A }); wr({ axis: 'z', c: -4.875, from: ZB, to: L.z1, y0: F2, y1: TOP + 0.25, t: Wext, A: m.cavity, B: A });
  win('z', -4.875, Wext, -4.4, -3.2, 0.9, 2.1); win('z', -4.875, Wext, -4.4, -3.2, 3.9, 5.1);
  // right wall x=5 (exterior = +x = A)
  wr({ axis: 'z', c: 4.875, from: 0, to: ZB, y0: 0, y1: F2, t: Wext, A, B: m.kitchenUp }); wr({ axis: 'z', c: 4.875, from: ZB, to: L.z1, y0: 0, y1: F2, t: Wext, A, B: m.cavity });
  wr({ axis: 'z', c: 4.875, from: 0, to: L.z1, y0: F2, y1: TOP + 0.25, t: Wext, holes: [{ u0: -3.2, u1: -2.0, v0: 3.9, v1: 5.1 }], A, B: m.cavity }); win('z', 4.875, Wext, -3.2, -2.0, 3.9, 5.1);
  // ---- interior walls
  wr({ axis: 'z', c: HX, from: -0.25, to: ZB, y0: 0, y1: FH, t: Wint, holes: [{ u0: -1.15, u1: -0.35, v0: 0, v1: 2.1 }], A: m.hall, B: m.living }); wr({ axis: 'z', c: HX, from: ZB, to: L.z1 + 0.25, y0: 0, y1: FH, t: Wint, A: m.hall, B: m.cavity });
  wr({ axis: 'z', c: HX, from: -0.25, to: ZB, y0: F2, y1: TOP, t: Wint, holes: [{ u0: -6.1, u1: -5.25, v0: F2, v1: F2 + 2.1 }], A: m.hall, B: m.bedroom }); wr({ axis: 'z', c: HX, from: ZB, to: L.z1 + 0.25, y0: F2, y1: TOP, t: Wint, A: m.hall, B: m.cavity });
  wr({ axis: 'z', c: HX2, from: -0.25, to: ZB, y0: 0, y1: FH, t: Wint, holes: [{ u0: -3.1, u1: -2.1, v0: 0, v1: 2.1 }], A: m.kitchenUp, B: m.hall }); wr({ axis: 'z', c: HX2, from: ZB, to: L.z1 + 0.25, y0: 0, y1: FH, t: Wint, A: m.cavity, B: m.hall });
  wr({ axis: 'z', c: HX2, from: -0.25, to: L.z1 + 0.25, y0: F2, y1: TOP, t: Wint, A: m.cavity, B: m.hall });
  wr({ axis: 'x', c: ZB, from: L.x0 + 0.25, to: HX - 0.07, y0: 0, y1: FH, t: Wint, A: m.living, B: m.cavity }); wr({ axis: 'x', c: ZB, from: HX2 + 0.07, to: L.x1 - 0.25, y0: 0, y1: FH, t: Wint, A: m.kitchenUp, B: m.cavity });
  wr({ axis: 'x', c: ZB, from: L.x0 + 0.25, to: HX - 0.07, y0: F2, y1: TOP, t: Wint, A: m.bedroom, B: m.cavity });
  anchors.frontDoor = { pos: [0, 0, -0.12], rotY: 0, w: 1.0, h: 2.15, note: 'door unit origin = floor centre of the opening, faces +Z (street); opening is x[-0.5,0.5] y[0,2.15] cut through a 0.25 m wall' };
  anchors.porchLight = [1.15, 2.2, 0.12]; anchors.bedroomWindow = [-3.2, 4.45, 0]; anchors.knockSpot = [0, 1.2, 0.3];
  // skirting
  const skirt = (axis, c, from, to, y, face) => { const L_ = Math.abs(to - from), mid = (from + to) / 2, p = axis === 'x' ? [mid, y + 0.07, c + face * 0.02] : [c + face * 0.02, y + 0.07, mid], s = axis === 'x' ? [L_, 0.14, 0.03] : [0.03, 0.14, L_]; M(g, wbox(s[0], s[1], s[2], 1, p), m.trim, p, [0, 0, 0], { cast: false }); };
  skirt('z', HX2 - 0.07, -2.1, -0.25, 0, -1); skirt('z', HX2 - 0.07, -9, -3.1, 0, -1); skirt('z', HX + 0.07, -5.2, -9, 0, 1); skirt('x', -8.99 + 0.12, HX, HX2, 0, 1);
  skirt('z', HX2 - 0.07, -9, -0.25, F2, -1); skirt('z', HX + 0.07, -9, -6.1, F2, 1); skirt('z', HX + 0.07, -5.25, -0.25, F2, 1);
  // ---- roof + chimney
  g.add(gableRoof({ x0: -5, x1: 5, z0: 0, z1: -9, y0: TOP + 0.25, rise: 2.9, over: 0.55, mat: m.roof, gable: A, trimMat: m.white }));
  { const ch = new THREE.Group(); ch.position.set(3.0, TOP + 0.25, -5.2); g.add(ch); B(ch, [1.0, 3.8, 0.8], [0, 1.6, 0], MAT.brick(0x6a3a2c, 0x2a1410), { tile: 3 }); B(ch, [1.25, 0.14, 1.05], [0, 3.55, 0], m.concrete, { tile: 1 }); for (const sx of [-0.3, 0.3]) cylM(ch, 0.14, 0.14, 0.34, 8, new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.95 }), [sx, 3.75, 0]); }
  // eaves guttering + porch
  for (const sz of [0.55, -9.55]) B(g, [10.9, 0.08, 0.12], [0, 5.46, sz], m.metal, { tile: 1, cast: false });
  {
    const P = new THREE.Group(); g.add(P);
    B(P, [3.8, 0.12, 2.6], [0, -0.06, 1.3], m.porch, { tile: 2.4 }); for (const [dz, dy, w] of [[2.3, -0.2, 2.4], [2.7, -0.35, 2.2]]) B(P, [w, 0.15, 0.5], [0, dy, dz], m.concrete, { tile: 1.5 });
    for (const sx of [-1, 1]) { B(P, [0.16, 2.7, 0.16], [sx * 1.8, 1.3, 2.45], m.white, { tile: 1 }); B(P, [0.22, 0.12, 0.22], [sx * 1.8, 0.1, 2.45], m.white, { tile: 1 }); for (let i = 0; i < 7; i++) B(P, [0.04, 0.8, 0.04], [sx * 1.8 + (sx > 0 ? -0.0 : 0) , 0.45, 2.45 - (i + 1) * 0.3 * 0 ], m.white, { tile: 1 }); }
    for (let i = 0; i < 6; i++) { B(P, [0.045, 0.8, 0.045], [-1.8, 0.45, 0.35 + i * 0.36], m.white, { tile: 1, cast: false }); B(P, [0.045, 0.8, 0.045], [1.8, 0.45, 0.35 + i * 0.36], m.white, { tile: 1, cast: false }); }
    B(P, [0.07, 0.07, 2.2], [-1.8, 0.85, 1.4], m.white, { tile: 1 }); B(P, [0.07, 0.07, 2.2], [1.8, 0.85, 1.4], m.white, { tile: 1 });
    const pr = M(P, wbox(4.2, 0.1, 2.8, 1.2, [0, 0, 0], [0.2, 0]), m.roof, [0, 2.78, 1.1], [0.13, 0, 0], { cast: true }); B(P, [4.2, 0.18, 0.1], [0, 2.62, 2.5], m.white, { tile: 1 });
    // doormat + boots
    B(P, [0.8, 0.02, 0.5], [0, 0.01, 0.45], S('burlap', { color: 0x7a6a4a, size: 128 }), { tile: 0.8, cast: false });
    for (const sx of [-1, 1]) { const b = new THREE.Group(); b.position.set(-1.35 + sx * 0.08, 0, 0.9); b.rotation.y = 0.5 * sx; P.add(b); B(b, [0.12, 0.2, 0.28], [0, 0.1, 0], new THREE.MeshStandardMaterial({ color: 0x1e1a14, roughness: 0.7 }), { tile: 1 }); }
    // porch light (wall lamp) + hanging planter + chair
    const lamp = new THREE.Group(); lamp.position.set(1.15, 2.2, -0.0); P.add(lamp); B(lamp, [0.12, 0.2, 0.1], [0, 0, 0.06], m.dark, { tile: 1 });
    const lm = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffb866, emissiveIntensity: 1.8, toneMapped: false }); const bulb = sphM(lamp, 0.075, lm, [0, -0.02, 0.2], { w: 10, h: 8 }); const hl = halo(0xffb060, 0.7, 0.5); hl.position.set(0, -0.02, 0.25); lamp.add(hl); hl.visible = !DAYM; if (DAYM) lm.emissiveIntensity = 0.15;
    const cone = lightCone({ length: 2.4, radius: 1.5, color: 0xffb060, intensity: 0.16, apex: 0.12 }); cone.position.set(0, -0.15, 0.2); lamp.add(cone); cone.visible = !DAYM;
    const pl = new THREE.PointLight(0xffa850, 9, 9, 1.6); pl.position.set(1.15, 2.05, 0.5); P.add(pl); lights.porch = pl;
    const spill = new THREE.SpotLight(0xffd0a0, 26, 12, 0.5, 0.7, 1.4); spill.position.set(0.9, 2.1, 2.2); spill.target.position.set(0, 0.9, -0.3); P.add(spill, spill.target); lights.porchSpill = spill;
    const poolP = lightPool(0xffa850, 2.2, 0.6, 0.015); poolP.position.set(0.5, 0, 1.2); P.add(poolP);
    const moth = ptex; ups.push((t) => { const f = flicker(t, { seed: 3, rate: 5, depth: 0.1, drop: 0.05, dropRate: 2.3, dropLen: 0.4 }); lm.emissiveIntensity = 1.8 * f; pl.intensity = 9 * f; spill.intensity = 26 * f; cone.userData.update(t); cone.material.uniforms.uK.value = 0.16 * f; hl.material.opacity = 0.35 + 0.3 * f; poolP.material.opacity = 0.5 + 0.5 * f; if (lights.transom) lights.transom.userData.mat.emissiveIntensity = 1.3 * (0.3 + 0.7 * f); });
    // wind chime
    const ch = new THREE.Group(); ch.position.set(-1.3, 2.62, 1.8); P.add(ch); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; cylM(ch, 0.008, 0.008, 0.25 + 0.06 * (i % 3), 5, m.metal, [Math.cos(a) * 0.05, -0.2 - 0.03 * (i % 3), Math.sin(a) * 0.05], { cast: false }); } cylM(ch, 0.06, 0.06, 0.012, 10, m.porch, [0, -0.04, 0], { cast: false }); ups.push((t) => { ch.rotation.z = Math.sin(t * 1.9) * 0.1; ch.rotation.x = Math.sin(t * 1.3 + 1) * 0.08; });
    // rocking chair (a dark silhouette on the porch)
    const rc = new THREE.Group(); rc.position.set(-1.1, 0, 1.5); rc.rotation.y = 0.6; P.add(rc); const chm = m.wood; B(rc, [0.5, 0.05, 0.5], [0, 0.45, 0], chm, { tile: 1 }); B(rc, [0.5, 0.55, 0.05], [0, 0.75, -0.24], chm, { tile: 1 }); for (const sx of [-1, 1]) { B(rc, [0.04, 0.4, 0.04], [sx * 0.22, 0.22, 0.2], chm, { tile: 1 }); B(rc, [0.04, 0.4, 0.04], [sx * 0.22, 0.22, -0.2], chm, { tile: 1 }); const rk = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.018, 4, 24, 0.9), chm); rk.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.45 + 0.0); rk.position.set(sx * 0.22, 0.75, 0); rc.add(rk); }
    rc.userData.update = (t) => { rc.rotation.z = Math.sin(t * 1.1) * 0.025; }; ups.push(rc.userData.update);
    anchors.porch = { floorY: 0, front: [0, 0, 2.6] };
  }
  const out = { obj: g, anchors, lights, mats: m, ups, parts: { g, m } };
  g.userData.heroHouse = out;
  out.day = DAYM; out.tvOn = DAYM ? false : tvOn; if (DAYM) { for (const k of ['porch', 'porchSpill']) if (lights[k]) lights[k].visible = false; }
  if (interior) furnish(out, o);
  // placeholder front door (stand-in; the real door unit replaces it)
  if (placeholderDoor) { const d = new THREE.Group(); d.position.set(0, 0, -0.12); g.add(d); const hg = new THREE.Group(); hg.position.set(-0.5, 0, 0); hg.rotation.y = -doorOpen; d.add(hg);
    const dp = DAYM ? S('plaster', { color: 0x56b088, dark: 0x2a8a60, stain: 0x2a8a60, size: 128 }) : S('plaster', { color: 0x4a9a70, dark: 0x1e5038, stain: 0x0a1a10, size: 128 });
    const lf = M(hg, wbox(1.0, 2.15, 0.06, 1.2, [0, 0, 0]), dp, [0.5, 1.075, 0], [0, 0, 0], { cast: true }); for (const yy of [0.55, 1.62]) { B(hg, [0.7, yy < 1 ? 0.8 : 0.6, 0.02], [0.5, yy, 0.035], dp, { tile: 1, cast: false }); B(hg, [0.7, yy < 1 ? 0.8 : 0.6, 0.02], [0.5, yy, -0.035], dp, { tile: 1, cast: false }); }
    sphM(hg, 0.04, m.brass, [0.9, 1.05, 0.06], { w: 8, h: 6 }); sphM(hg, 0.04, m.brass, [0.9, 1.05, -0.06], { w: 8, h: 6 }); const kn = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 14), m.brass); kn.position.set(0.5, 1.6, 0.06); hg.add(kn);
    const ge = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.014), new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); ge.rotation.x = -Math.PI / 2; ge.position.set(0, 0.012, -0.3); g.add(ge); ge.visible = !DAYM; ups.push((t) => { ge.material.opacity = 0.55 + 0.35 * flicker(t, { seed: 3, rate: 5, depth: 0.2 }); });
    out.placeholderDoor = d; }
  if (DAYM) { const seen = new Set(), tl = new Map(), cv = document.createElement('canvas'); cv.width = cv.height = 8; const cx = cv.getContext('2d', { willReadFrequently: true });
    const texLum = (t) => { if (!t || !t.image) return 1; if (tl.has(t)) return tl.get(t); let v = 1; try { cx.clearRect(0, 0, 8, 8); cx.drawImage(t.image, 0, 0, 8, 8); const d = cx.getImageData(0, 0, 8, 8).data; let a = 0; for (let i = 0; i < 64; i++) a += (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; v = Math.pow(a / 64, 2.2) * 1.0; } catch (e) { v = 1; } tl.set(t, v); return v; };   // day pass: lift materials that are too dark to read in sunlight
    g.traverse((n) => { if (!n.isMesh || !n.material) return; for (const q of [].concat(n.material)) { if (seen.has(q) || !q.color || q.isShaderMaterial || q.transparent) continue; seen.add(q); if (q.emissiveMap || (q.emissive && q.emissive.getHex() > 0)) continue;
      const l = (q.color.r * 0.3 + q.color.g * 0.59 + q.color.b * 0.11) * texLum(q.map); if (l < 0.3) q.color.multiplyScalar(Math.min(4, 0.27 / Math.max(l, 0.03))); } }); }
  castAll(g, true, true);
  const all = updatesOf(g); const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  out.update = (t, cam) => { for (const f of ups) f(t, cam); for (const f of all) f(t, cam);
    const inside = cam ? (Math.abs(cam.position.x) < 5.4 && cam.position.z > -9.4 ? 1 - sm(-0.7, 0.9, cam.position.z) : 0) : 0; out.insideK = inside;
    for (const f of out.fills || []) f.l.intensity = f.k * inside * (f.fl ? f.fl(t) : 1); if (lights.porch) lights.porch.intensity *= (1 - inside * 0.97); if (lights.porchSpill) lights.porchSpill.intensity *= (1 - inside * 0.92); if (lights.spillLiving && !out.day) { lights.spillLiving.intensity = 80 * inside * flicker(t, { seed: 5, rate: 4, depth: 0.08 }); lights.spillBed.intensity = 70 * inside * flicker(t, { seed: 6, rate: 4, depth: 0.08 }); } };
  return out;
}

// ---------------------------------------------------------------- full sets
// interior cams are inside the house; the lamp lights are dimmed so they cannot leak through walls (windows get their own spill spots)
export const STAGE_HOUSE = { sky: ['#04060e', '#1d2a45', '#0a1020'], fog: [0x182238, 18, 130], key: 0x9db4ff, keyI: 6.5, hemiI: 0.8, hemiSky: 0x5a72b8, hemiGround: 0x2a2620, fillC: 0x4a5a90, fillI: 0.0, rimC: 0xa0c0ff, rimI: 0.0, ground: null, env: 0.07, shadow: { extent: 9, size: 2048 }, keyDir: MOON_DIR };
export const POST_HOUSE = { ...GRADE.moon, bloom: 0.95, threshold: 0.72, vignette: 0.55, grain: 0.055, contrast: 1.12 };
export const STAGE_HOUSE_DAY = { sky: ['#4f8fd8', '#9cc6ee', '#e4eef6'], fog: [0xdce8f2, 40, 200], key: 0xfff0d6, keyI: 2.4, hemiI: 0.75, hemiSky: 0xdcecff, hemiGround: 0xb09a7a, fillC: 0xfff4e8, fillI: 0.35, rimC: 0xffffff, rimI: 0.0, ground: null, env: 0.55, shadow: { extent: 9, size: 2048 }, keyDir: [0.42, 0.7, 0.58] };
export const POST_HOUSE_DAY = { ...GRADE.interiorDay, bloom: 0.16, threshold: 0.95, vignette: 0.18, grain: 0.02 };
export const INTERIOR_CAMS = {
  hall: { pos: [0.3, 1.55, -0.55], target: [-0.1, 1.35, -8.0], fov: 66, keyDist: 18 },
  hall_door: { pos: [0.15, 1.5, -7.6], target: [0, 1.3, 0], fov: 54, keyDist: 18 },
  stairs_up: { pos: [0.3, 1.15, -0.6], target: [-0.8, 3.4, -5.2], fov: 72, keyDist: 18 },
  stairs_down: { pos: [-0.8, 4.45, -5.65], target: [-0.95, 2.55, -1.6], fov: 55, keyDist: 18 },
  kitchen_fridge: { pos: [2.0, 1.5, -2.5], target: [4.3, 1.0, -5.4], fov: 68, keyDist: 18 },
  kitchen_sink: { pos: [3.3, 1.5, -5.9], target: [3.3, 1.2, 0], fov: 62, keyDist: 18 },
  living_window: { pos: [-3.3, 1.5, -6.0], target: [-3.2, 1.3, 0], fov: 62, keyDist: 18 },
  living_tv: { pos: [-3.0, 1.8, -2.05], target: [-3.1, 0.95, -6.1], fov: 72, keyDist: 18 },
  living_sofa: { pos: [-3.2, 1.15, -5.9], target: [-3.0, 0.9, -0.4], fov: 64, keyDist: 18 },
  bedroom: { pos: [-1.7, 4.5, -5.9], target: [-3.8, 3.6, -1.8], fov: 74, keyDist: 18 },
  bedroom_door: { pos: [-1.55, 4.55, -5.7], target: [-3.9, 3.5, -2.6], fov: 66, keyDist: 18 },
  bedroom_bed: { pos: [-4.2, 4.05, -2.6], target: [-1.6, 3.7, -5.7], fov: 62, keyDist: 18 },
  bedroom_window: { pos: [-3.2, 4.3, -1.2], target: [0.4, 2.4, 6.0], fov: 62, keyDist: 18 },
  up_hall: { pos: [0.9, 4.45, -8.4], target: [-0.1, 4.0, -0.5], fov: 66, keyDist: 18 },
};
export const EXTERIOR_CAMS = {
  porch_front: { pos: [0.5, 1.55, 6.4], target: [0, 1.5, 0], fov: 52, keyDist: 26 },
  porch_low: { pos: [0.1, 0.55, 1.5], target: [0, 1.5, -0.1], fov: 62, keyDist: 26 },
  street_from_porch: { pos: [0.5, 1.6, 2.0], target: [0.0, 1.9, 14], fov: 64, keyDist: 26 },
  house_front: { pos: [-7, 1.7, 16.5], target: [0.5, 3.4, 0], fov: 60, keyDist: 26 },
  window_up: { pos: [-3.4, 1.0, 7.0], target: [-3.2, 4.6, 0], fov: 62, keyDist: 26 },
};
function houseSet(o, cams, stage, post, lights) {
  const s = buildStreet({ heroInterior: true, lights, ...o }); s.cams = cams; s.stage = stage; s.post = post; s.applyStage = (st) => { if (st) st.keyDir = stage.keyDir; };
  return s;
}
export function buildHouseInterior(o = {}) { if (o.mood === 'normal') return houseSet({ lights: 1, ...o }, INTERIOR_CAMS, STAGE_HOUSE_DAY, POST_HOUSE_DAY, 1); return houseSet({ lights: 1, ...o }, INTERIOR_CAMS, STAGE_HOUSE, POST_HOUSE, 1); }
export function buildHouseExterior(o = {}) { if (o.mood === 'normal') return houseSet(o, EXTERIOR_CAMS, { ...STAGE_HOUSE_DAY, hemiI: 1.15, keyI: 3.0, shadow: { extent: 16, size: 2048 } }, { ...GRADE.sunny, bloom: 0.3 }, 3); return houseSet(o, EXTERIOR_CAMS, { ...STAGE_HOUSE, hemiI: 0.5, fillI: 0.15, rimI: 0.5, keyI: 3.2, shadow: { extent: 14, size: 2048 } }, { ...POST_HOUSE, vignette: 0.5 }, 3); }

// ---------------------------------------------------------------- furnishing (ground floor, stairs, upstairs, rooms)
const DEC_NIGHT = { dark: 0.42, desat: 0.5, tint: 0x5a5a62, tintK: 0.22, rough: 0.85 }, DEC_DAY = { dark: 1.18, desat: -0.15, tint: 0xffffff, tintK: 0, rough: 0.7 };
function furnish(h, o) {
  const g = h.obj, m = h.mats, ups = h.ups, lights = h.lights, anchors = h.anchors, rn = rng(o.seed ?? 5);
  const DEC = DAYM ? DEC_DAY : DEC_NIGHT, dayOpt = (opt) => (DAYM ? {} : opt);
  const D = (obj, opt = {}) => { decay(obj, { ...DEC, ...dayOpt(opt) }); castAll(obj, true, true); return obj; };
  const L_ = (obj, x, y, z, ry = 0, s = 1) => { obj.position.set(x, y, z); obj.rotation.y = ry; if (s !== 1) obj.scale.setScalar(s); g.add(obj); return obj; };
  const blk = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const warm = 0xffa050, cold = 0xa8c0ff;
  const light = (c, i, d, x, y, z, dec = 1.8) => { const l = new THREE.PointLight(c, i, d, dec); l.position.set(x, y, z); l.visible = !DAYM; g.add(l); return l; };
  const emis = (c, k) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k, toneMapped: false });
  const cloth = (c, dirt = 0.5) => S('cloth', { color: c, dark: shade(c, 0.35), dirt, size: 128 });
  // =========================== STAIRS ===========================
  { const n = 14, run = 4.0 / n, rise = F2 / n, x0 = -1.33, x1 = -0.4, w = x1 - x0, wd = S('wood', DAYM ? { color: 0xe0b078, dark: 0xa87a44, size: 256 } : { color: 0x6a4a30, dark: 0x20120a, size: 256 }), car = cloth(DAYM ? 0xe05a6a : 0x9a3a44, 0.3);
    for (let i = 0; i < n; i++) { const top = rise * (i + 1), zc = -1.2 - run * (i + 0.5);
      B(g, [w, top, run], [x0 + w / 2, top / 2, zc], wd, { tile: 1.2, cast: true });                      // solid block step
      B(g, [w + 0.0, 0.035, run + 0.04], [x0 + w / 2, top + 0.0, zc + 0.02], m.floorHall, { tile: 2.4, cast: true });   // tread board with nosing
      B(g, [0.62, 0.012, run * 0.92], [x0 + w / 2 + 0.05, top + 0.022, zc], car, { tile: 0.8, cast: false });          // runner
      B(g, [0.62, rise * 0.97, 0.012], [x0 + w / 2 + 0.05, top - rise / 2, zc + run / 2 + 0.014], car, { tile: 0.8, cast: false }); }
    // open-side string board + balusters + handrail (slopes with the stairs)
    const ang = Math.atan2(F2, 4.0), len = Math.hypot(F2, 4.0), zm = -1.2 - 2.0, ym = F2 / 2;
    M(g, wbox(0.05, 0.28, len, 1, [x1, ym, zm]), m.white, [x1 + 0.0, ym + 0.1, zm], [ang, 0, 0], { cast: true });   // note: rotation about x: +ang tilts the +z end down
    for (let i = 0; i < n; i++) { const top = rise * (i + 1), zc = -1.2 - run * (i + 0.5); B(g, [0.028, 0.86, 0.028], [x1 - 0.02, top + 0.43, zc], m.white, { tile: 1, cast: true }); }
    const rail = M(g, wbox(0.07, 0.07, len, 1, [x1, 0, 0]), S('wood', DAYM ? { color: 0xc89460, dark: 0x8a5c30, size: 128 } : { color: 0x5a3a24, dark: 0x1a0e08, size: 128 }), [x1 - 0.02, ym + 0.93 + 0.0, zm], [ang, 0, 0], { cast: true });
    for (const [z, y] of [[-1.2, 0.0], [-5.2, F2]]) { B(g, [0.12, 1.1, 0.12], [x1 - 0.02, y + 0.55 + (y ? 0.1 : 0.1), z], S('wood', DAYM ? { color: 0xc89460, dark: 0x8a5c30, size: 128 } : { color: 0x5a3a24, dark: 0x1a0e08, size: 128 }), { tile: 1 }); }
    // upstairs guard rail along the void edge x=-0.4 (z -1.2 .. -5.2)
    B(g, [0.07, 0.07, 4.0], [x1 - 0.02, F2 + 0.98, -3.2], S('wood', DAYM ? { color: 0xc89460, dark: 0x8a5c30, size: 128 } : { color: 0x5a3a24, dark: 0x1a0e08, size: 128 }), { tile: 1 }); B(g, [0.05, 0.05, 4.0], [x1 - 0.02, F2 + 0.1, -3.2], m.white, { tile: 1 });
    for (let i = 0; i <= 26; i++) B(g, [0.03, 0.9, 0.03], [x1 - 0.02, F2 + 0.52, -1.2 - i * 4.0 / 26], m.white, { tile: 1, cast: i % 2 === 0 });
    B(g, [0.12, 1.1, 0.12], [x1 - 0.02, F2 + 0.55, -1.2], S('wood', DAYM ? { color: 0xc89460, dark: 0x8a5c30, size: 128 } : { color: 0x5a3a24, dark: 0x1a0e08, size: 128 }), { tile: 1 });
    // under-stair cupboard (small door ajar, black inside)
    B(g, [0.02, 1.0, 0.64], [x1 + 0.005, 0.5, -2.75], blk(0x020202), { tile: 1, cast: false }); architrave(g, { axis: 'z', c: x1 - 0.0, t: 0.0, u0: -3.08, u1: -2.42, v0: 0.0, v1: 1.0, w: 0.045, dep: 0.03, mat: m.white });
    const cd = doorLeaf(g, m, { x: x1 + 0.015, z: -2.75, y0: 0, w: 0.64, h: 1.0, axis: 'z', open: 1.15, side: 1, color: m.door }); cd.rotation.y = 0; cd.children[0].rotation.y = 1.15;
  }
  // =========================== HALL (ground) ===========================
  { // rug runner
    B(g, [0.95, 0.014, 7.4], [0.55, 0.008, -4.6], cloth(DAYM ? 0xd8586a : 0x6a2a2a, 0.6), { tile: 1.1, cast: false });
    // coat rack with coats + hero's backpack
    const cr = D(coatRack(2)); L_(cr, 1.05, 0, -0.62, 0.5);
    for (const [dx, c, s] of [[-0.14, 0x20242c, 1], [0.1, 0x3a2a22, 0.9], [0.04, 0x2a3a30, 0.8]]) { const co = new THREE.Group(); co.position.set(1.05 + dx * 0.4, 1.35 - (s - 1) * 0.1, -0.62 + dx); g.add(co); const cm = cloth(c, 0.3); B(co, [0.4 * s, 0.85 * s, 0.14], [0, 0, 0], cm, { tile: 0.8 }); B(co, [0.12, 0.6 * s, 0.1], [-0.25 * s, -0.12, 0], cm, { tile: 0.8 }); B(co, [0.12, 0.6 * s, 0.1], [0.25 * s, -0.12, 0], cm, { tile: 0.8 }); ups.push((t) => { co.rotation.z = Math.sin(t * 0.9 + dx * 9) * 0.02; }); }
    // shoes by the door
    for (let i = 0; i < 4; i++) { const sh = new THREE.Group(); sh.position.set(0.55 + (i % 2) * 0.22, 0, -0.4 - Math.floor(i / 2) * 0.28); sh.rotation.y = (rn() - 0.5) * 1.0 + 0.2; g.add(sh); B(sh, [0.11, 0.1, 0.28], [0, 0.06, 0], blk([0xe8e4dc, 0x20242a, 0x4a3a2a, 0x2a3a4a][i], 0.85), { tile: 1 }); B(sh, [0.12, 0.03, 0.3], [0, 0.015, 0], blk(0x15151a), { tile: 1 }); }
    // console table + mirror + lamp + bowl + keys
    const ct = new THREE.Group(); ct.position.set(1.15, 0, -1.55); g.add(ct); const wd = S('wood', { color: 0x4a3222, dark: 0x140c08, size: 128 });
    B(ct, [0.34, 0.04, 1.0], [0, 0.8, 0], wd, { tile: 1 }); for (const sz of [-0.44, 0.44]) for (const sx of [-0.13, 0.13]) B(ct, [0.04, 0.78, 0.04], [sx, 0.39, sz], wd, { tile: 1 }); B(ct, [0.3, 0.12, 0.9], [0, 0.72, 0], wd, { tile: 1 });
    sphM(ct, 0.09, S('porcelain', { size: 128 }), [0.0, 0.88, 0.22], { w: 12, h: 8, scale: [1, 0.55, 1] }); B(ct, [0.12, 0.012, 0.05], [0, 0.835, -0.1], m.brass, { tile: 0.3, cast: false });
    const tl = D(tableLamp(0xb8a070), { keepEmissive: false }); tl.position.set(0, 0.82, -0.32); ct.add(tl);
    const mir = new THREE.Group(); mir.position.set(1.31, 1.6, -1.55); mir.rotation.y = -Math.PI / 2; g.add(mir); B(mir, [0.68, 0.98, 0.04], [0, 0, 0.02], S('brass', { color: 0x7a6030, size: 128 }), { tile: 0.5, cast: false }); const mp = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.88), new THREE.MeshStandardMaterial({ color: 0x4a5668, roughness: 0.03, metalness: 1 })); mp.position.z = 0.043; mir.add(mp);
    // frames on both walls (family photos; stair-side ones climb)
    [[1.31, 1.55, -3.85, -Math.PI / 2, 0.4, 0.5, 0], [1.31, 1.5, -4.55, -Math.PI / 2, 0.3, 0.4, 1], [1.31, 1.6, -5.35, -Math.PI / 2, 0.45, 0.55, 2], [1.31, 1.5, -6.1, -Math.PI / 2, 0.3, 0.4, 3], [1.31, 1.45, -7.9, -Math.PI / 2, 0.5, 0.65, 0],
      [-1.31, 1.75, -1.9, Math.PI / 2, 0.3, 0.4, 3], [-1.31, 2.05, -2.55, Math.PI / 2, 0.4, 0.5, 1], [-1.31, 2.35, -3.2, Math.PI / 2, 0.3, 0.4, 2], [-1.31, 2.55, -3.85, Math.PI / 2, 0.4, 0.5, 0], [-1.31, 1.9, -6.0, Math.PI / 2, 0.45, 0.6, 1]].forEach(([x, y, z, ry, w, hh, k], i) => { const f = frame(w, hh, k); f.position.set(x, y, z); f.rotation.y = ry; f.rotation.z = (rn() - 0.5) * 0.05; g.add(f); });
    // telephone table (old rotary phone)
    const pt = new THREE.Group(); pt.position.set(1.12, 0, -6.9); g.add(pt); B(pt, [0.3, 0.04, 0.4], [0, 0.72, 0], wd, { tile: 1 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(pt, [0.035, 0.7, 0.035], [sx * 0.12, 0.35, sz * 0.17], wd, { tile: 1 });
    B(pt, [0.2, 0.09, 0.22], [0, 0.79, 0], blk(0x0e0e10, 0.3), { tile: 1 }); B(pt, [0.2, 0.03, 0.06], [0, 0.85, 0], blk(0x0e0e10, 0.3), { tile: 1 }); cylM(pt, 0.07, 0.07, 0.03, 16, blk(0x1a1a1c, 0.4), [0, 0.835, 0.02], {});
    // grandfather clock (pendulum swings)
    const gc = new THREE.Group(); gc.position.set(-0.95, 0, -8.55); g.add(gc); const cw = S('wood', { color: 0x3a2518, dark: 0x100804, size: 256 });
    B(gc, [0.5, 1.7, 0.28], [0, 0.85, 0], cw, { tile: 1 }); B(gc, [0.42, 0.45, 0.26], [0, 1.9, 0], cw, { tile: 1 }); B(gc, [0.52, 0.06, 0.3], [0, 1.7, 0], cw, { tile: 1 }); B(gc, [0.5, 0.1, 0.3], [0, 2.18, 0], cw, { tile: 1 }); const pe = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 4), cw); pe.rotation.y = Math.PI / 4; pe.position.set(0, 2.32, 0); gc.add(pe);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshStandardMaterial({ color: 0xcfc6a8, roughness: 0.6, emissive: 0x2a2418, emissiveIntensity: 0.4 })); face.position.set(0, 1.9, 0.135); gc.add(face);
    for (const [hx, hy, hl] of [[0, 0.07, 0.1], [0.0, 0.0, 0.0]]) { }
    const hd = new THREE.Group(); hd.position.set(0, 1.9, 0.14); gc.add(hd); const hand1 = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.11), blk(0x050505)); hand1.position.y = 0.055; hd.add(hand1); const hd2 = new THREE.Group(); hd2.position.copy(hd.position); hd2.rotation.z = Math.PI * 0.0; gc.add(hd2); const hand2 = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.08), blk(0x050505)); hand2.position.y = 0.04; hd2.add(hand2); hd.position.z = 0.141; hd2.position.z = 0.141;
    const glassB = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.0), new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.2 })); glassB.position.set(0, 0.9, 0.142); gc.add(glassB);
    const pend = new THREE.Group(); pend.position.set(0, 1.35, 0.143); gc.add(pend); B(pend, [0.012, 0.6, 0.008], [0, -0.3, 0], m.brass, { tile: 0.2, cast: false }); cylM(pend, 0.07, 0.07, 0.012, 16, m.brass, [0, -0.62, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    ups.push((t) => { pend.rotation.z = Math.sin(t * Math.PI * 1.0) * 0.16; });
    // hall pendants (dark, swaying), night light by the kitchen door
    for (const [z, sd] of [[-3.6, 1], [-6.8, 2]]) ceilingLamp(g, m, 0, FH, z, { seed: sd, shade: 0x6a6658 });
    B(g, [0.07, 0.12, 0.05], [1.31 - 0.0, 0.36, -1.85], blk(0xdcd4c0, 0.5), { tile: 1, cast: false }); B(g, [0.05, 0.075, 0.03], [1.285, 0.36, -1.85], emis(0xffa850, 3.0), { tile: 0.1, cast: false });
    const nl = light(0xff9a50, 1.8, 4, 1.1, 0.4, -1.85, 1.6); lights.nightlight = nl; ups.push((t) => { nl.intensity = 1.8 * (0.93 + 0.07 * Math.sin(t * 30) * Math.sin(t * 3)); });
    const nlp = lightPool(0xff9a50, 0.9, 0.5, 0.017); nlp.position.set(0.85, 0, -1.85); nlp.scale.set(1, 1, 1.6); g.add(nlp);
    // light under the front door (porch light) + the hall cold bounce light (moon from the living room doorway)
    light(0x7a96d8, 2.6, 8, 0, 2.3, -2.2, 1.4); light(0x6a84c8, 2.2, 8, 0, 2.3, -6.4, 1.4);
    // window spill spots: sodium streetlight leaking into living room and bedroom
    const sp1 = new THREE.SpotLight(0xffa24a, 0, 14, 0.34, 0.7, 1.5); sp1.position.set(-1.0, 4.0, 5.5); sp1.target.position.set(-3.3, 0.4, -2.2); g.add(sp1, sp1.target); lights.spillLiving = sp1;
    const sp2 = new THREE.SpotLight(0xffa24a, 0, 16, 0.3, 0.7, 1.5); sp2.position.set(-1.0, 6.5, 6.5); sp2.target.position.set(-3.4, 3.2, -2.0); g.add(sp2, sp2.target); lights.spillBed = sp2;
  }
  // =========================== UPSTAIRS HALL ===========================
  { const wd = S('wood', { color: 0x4a3222, dark: 0x140c08, size: 128 });
    B(g, [0.9, 0.014, 8.0], [0.55, F2 + 0.008, -4.9], cloth(0x3a4a5a, 0.6), { tile: 1.1, cast: false });
    // closed doors on the right wall (parents', bathroom with a warm strip under it)
    for (const [z, strip] of [[-3.75, false], [-7.45, true]]) { doorLeaf(g, m, { x: 1.30, z, y0: F2, w: 0.85, h: 2.05, axis: 'z', open: 0, side: 1 }); architrave(g, { axis: 'z', c: 1.4, t: 0.14, u0: z - 0.43, u1: z + 0.43, v0: F2, v1: F2 + 2.1, w: 0.07, dep: 0.03, mat: m.white });
      if (strip) { const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.018), new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); sm.position.set(1.28, F2 + 0.011, z); sm.rotation.set(-Math.PI / 2, 0, Math.PI / 2); g.add(sm); const bl = light(0xffc890, 3.2, 5, 1.0, F2 + 0.15, z, 1.8); ups.push((t) => { bl.intensity = 3.2 * (0.9 + 0.1 * Math.sin(t * 2)); }); } }
    // photos, small table + plant under the landing window, ceiling pendant
    [[1.31, F2 + 1.6, -1.6, -Math.PI / 2, 0.4, 0.5, 1], [1.31, F2 + 1.6, -5.4, -Math.PI / 2, 0.3, 0.4, 2], [1.31, F2 + 1.55, -6.3, -Math.PI / 2, 0.4, 0.5, 3], [-1.31, F2 + 1.6, -7.0, Math.PI / 2, 0.45, 0.55, 0], [-1.31, F2 + 1.55, -8.2, Math.PI / 2, 0.3, 0.4, 2]].forEach(([x, y, z, ry, w, hh, k]) => { const f = frame(w, hh, k); f.position.set(x, y, z); f.rotation.y = ry; g.add(f); });
    const tb = new THREE.Group(); tb.position.set(0.0, F2, -0.55); g.add(tb); B(tb, [0.7, 0.04, 0.32], [0, 0.72, 0], wd, { tile: 1 }); for (const sx of [-1, 1]) B(tb, [0.04, 0.7, 0.04], [sx * 0.3, 0.35, 0], wd, { tile: 1 }); const pl = D(plant({ kind: 'monstera', h: 0.7, seed: 3, pot: 0x7a5a4a }), { dark: 0.3 }); pl.position.set(0, 0.74, 0); tb.add(pl);
    ceilingLamp(g, m, 0.2, TOP, -4.0, { seed: 4, shade: 0x9a8a68 }); ceilingLamp(g, m, 0.1, TOP, -7.4, { seed: 5, shade: 0x9a8a68 });
    // hall access hatch + stain on ceiling
    B(g, [0.7, 0.02, 0.7], [0.3, TOP - 0.011, -6.0], blk(0x1e1a14, 0.9), { tile: 1, cast: false });
  }
  buildLiving(h, { D, L_, blk, cloth, light, emis, warm, cold, wd0: null });
  buildKitchen(h, { D, L_, blk, cloth, light, emis });
  buildBedroom(h, { D, L_, blk, cloth, light, emis });
  // =========================== room fills: soft cool bounce, no shadows, only on while the camera is inside (they would glow through the walls otherwise)
  h.fills = [];
  const fill = (c, k, d, x, y, z, dec = 1.5, fl = null) => { const l = new THREE.PointLight(c, 0, d, dec); l.position.set(x, y, z); g.add(l); h.fills.push({ l, k: DAYM ? k * 0.2 : k, fl }); return l; };
  const cool = 0x7a92d0, moon = 0x8aa4e0;
  if (DAYM) { const sun = 0xfff0d8, sky = 0xe8f2ff;
    fill(sun, 14, 8, 0.3, 2.0, -2.0, 1.2); fill(sky, 8, 8, 0.3, 1.6, -6.5, 1.2); fill(sun, 6, 6, -0.9, 1.4, -3.0, 1.2); fill(sun, 8, 6, 0.3, F2 + 1.8, -2.6, 1.2); fill(sky, 7, 7, 0.4, F2 + 1.8, -6.6, 1.2); fill(sun, 6, 6, -0.9, F2 + 1.4, -3.2, 1.2);
    fill(sun, 16, 9, -2.8, 1.9, -3.0, 1.2); fill(sky, 10, 8, -2.8, 1.4, -5.6, 1.2); fill(sun, 14, 9, 3.2, 1.9, -3.0, 1.2); fill(sky, 8, 7, 3.2, 1.4, -5.6, 1.2); fill(sun, 16, 9, -2.9, F2 + 1.9, -2.6, 1.2); fill(sky, 10, 8, -2.9, F2 + 1.4, -5.2, 1.2); }
  else {
  fill(0xff9a60, 10, 5.5, -0.9, 0.5, -1.0); fill(0xffb080, 7, 5.5, -0.9, 2.0, -2.6); fill(cool, 3.2, 6.5, 0.45, 1.5, -3.6); fill(cool, 2.4, 6.5, -0.2, 1.5, -7.3); fill(0x8a6a58, 4.0, 4.5, 0.2, 0.8, -5.0); fill(0x8a6a50, 12, 4.6, 0.5, 0.9, -1.7); fill(0x7a6458, 8, 4.6, 0.1, 0.9, -3.3);       // hall: blue wash, plus a faint warm bounce off the runner
  fill(0x7a8ab8, 2.2, 5, 0.2, F2 + 0.6, -5.0); fill(cool, 3.6, 6.5, -0.2, F2 + 1.5, -2.4); fill(cool, 2.6, 6.5, 0.5, F2 + 1.5, -6.3);                                       // up hall
  fill(moon, 5.5, 8.5, -2.5, 1.7, -2.2); fill(0x5a4a7a, 2.4, 5.5, -3.2, 0.6, -5.2);                                          // living: moon through the window + a violet low fill
  fill(0x9ab0cf, 4.2, 8, 3.4, 1.7, -2.0, 1.5); fill(0x7a6a50, 1.4, 4.5, 3.1, 0.7, -4.4);                                      // kitchen
  fill(0xa8b8d8, 8, 9, -2.9, F2 + 1.7, -2.4); fill(0x6a5a80, 9, 6, -3.1, F2 + 0.8, -4.6); fill(0xa0aac8, 3, 5, -2.1, F2 + 1.4, -5.5); fill(0xff9a50, 7, 4.2, -4.2, F2 + 0.9, -2.2); fill(0x8a98c8, 6, 5, -2.4, F2 + 0.5, -4.4); }   // bedroom
  // =========================== moonbeams, dust ===========================
  const md = new THREE.Vector3(...MOON_DIR).normalize(), v = md.clone().negate(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), v);
  const beam = (x, y, z, w, hh, len, k = 0.22) => { const c = lightCone({ length: len, radius: 0.5, apex: 0.5, color: 0xa4bcff, intensity: k, dust: 0.9 }); c.scale.set(w / 1.0, 1, hh / 1.0); const gr = new THREE.Group(); gr.position.set(x, y, z); gr.quaternion.copy(q); gr.add(c); g.add(gr); ups.push((t) => c.userData.update(t)); return gr; };
  if (!DAYM) { beam(-3.2, 1.5, -0.2, 2.0, 1.25, 3.4, 0.2); beam(-3.2, 4.5, -0.2, 2.0, 1.2, 3.6, 0.2); beam(0.0, 4.5, -0.2, 1.1, 1.2, 3.4, 0.2); beam(3.2, 1.5, -0.2, 1.2, 1.1, 3.2, 0.16); }
  if (!DAYM) { const dm = dustMotes({ center: [-3.2, 3.8, -2.0], box: [3.2, 2.2, 4.2], count: 160, beam: { origin: [-3.2, 4.8, 0.0], dir: v.toArray(), angle: 0.48, length: 4.5 } }); g.add(dm); ups.push((t) => dm.userData.update(t)); }
  if (!DAYM) { const dm2 = dustMotes({ center: [-3.2, 1.2, -2.0], box: [3.2, 2.0, 4.0], count: 140, beam: { origin: [-3.2, 2.0, 0.0], dir: v.toArray(), angle: 0.48, length: 4.5 } }); g.add(dm2); ups.push((t) => dm2.userData.update(t)); }
  if (!DAYM) { const dm3 = dustMotes({ center: [0.4, 3.9, -2.0], box: [2.4, 2.2, 4], count: 120, beam: { origin: [0, 4.9, 0.0], dir: v.toArray(), angle: 0.4, length: 4.5 } }); g.add(dm3); ups.push((t) => dm3.userData.update(t)); }
  if (!DAYM) { const dm4 = dustMotes({ center: [0, 1.4, -4.5], box: [2.4, 2.4, 8], count: 100, base: 0.1 }); g.add(dm4); ups.push((t) => dm4.userData.update(t)); }
}
function buildLiving(h, K) {
  const { D, L_, blk, cloth, light, emis } = K, g = h.obj, m = h.mats, ups = h.ups, lights = h.lights;
  B(g, [2.5, 0.014, 1.9], [-3.0, 0.008, -4.4], cloth(0x5a3032, 0.6), { tile: 1.2, cast: false });
  L_(D(sofa({ seats: 3, color: 0x7a5a50, seed: 2 }), { dark: 0.75 }), -3.0, 0, -3.55, Math.PI);
  { const bl = new THREE.Group(); bl.position.set(-3.5, 0.62, -3.7); bl.rotation.set(0.1, 0.4, 0.05); g.add(bl); B(bl, [0.8, 0.05, 0.55], [0, 0, 0], cloth(0x3a4a58, 0.7), { tile: 0.6 }); B(bl, [0.5, 0.08, 0.4], [0.2, 0.05, 0.1], cloth(0x3a4a58, 0.7), { tile: 0.6 }); }
  const ct = D(coffeeTable(0x5a4030)); L_(ct, -3.0, 0, -4.8, 0.1);
  { const pm = S('porcelain', { size: 128, crackAmount: 0.3 }); cylM(g, 0.12, 0.1, 0.02, 14, pm, [-3.2, 0.44, -4.8], {}); B(g, [0.04, 0.02, 0.15], [-3.15, 0.46, -4.8], blk(0x403828), { tile: 1 }); const mg = D(mug(0xb08060, { steamOn: false })); mg.position.set(-2.75, 0.43, -4.9); g.add(mg); B(g, [0.24, 0.008, 0.3], [-2.9, 0.43, -4.65], cloth(0x8a3a30, 0.2), { tile: 0.3, cast: false }); B(g, [0.045, 0.02, 0.15], [-3.35, 0.43, -4.95], blk(0x0e0e10, 0.4), { tile: 1 }); }
  const st = D(tvStand({ w: 1.5, color: 0x5a4030 })); L_(st, -3.1, 0, -6.12, 0);
  const tvs = tvSet(1.0, !!h.tvOn); tvs.position.set(-3.1, 0, -6.16); g.add(tvs); lights.tv = tvs;
  const ac = D(armchair({ color: 0x4a5a4a, seed: 3 })); L_(ac, -4.25, 0, -5.1, 1.18);
  const bs = D(shelfFilled({ w: 1.1, h: 1.9, d: 0.32, kind: 'mixed', seed: 4, color: 0x4a3626 })); L_(bs, -4.58, 0, -2.1, Math.PI / 2);
  const fl = D(floorLamp(0xe8d0a0, { style: 'shade' }), { keepEmissive: false }); L_(fl, -1.95, 0, -4.1, 0);
  const pl = D(plant({ kind: 'monstera', h: 1.1, seed: 4, pot: 0x5a4a3a }), { dark: 0.35 }); L_(pl, -4.4, 0, -0.75, 0);
  const cu = D(curtains(2.0, 1.75, DAYM ? 0xf0a840 : 0x7a3a40, { sway: 0.035, tied: true }), { dark: 0.5, desat: 0.35 }); cu.position.set(-3.2, 2.3, -0.34); g.add(cu);
  const cu2 = D(curtains(1.0, 1.4, DAYM ? 0xf0a840 : 0x6a4a40, { sway: 0.03, tied: true }), { dark: 0.5 }); cu2.position.set(-4.7, 2.2, -3.8); cu2.rotation.y = Math.PI / 2; g.add(cu2);
  [[-1.46, 1.6, -2.6, -Math.PI / 2, 0.4, 0.5, 2], [-1.46, 1.5, -3.2, -Math.PI / 2, 0.3, 0.4, 0], [-1.46, 1.65, -4.5, -Math.PI / 2, 0.55, 0.4, 3], [-4.73, 1.6, -4.2, Math.PI / 2, 0.4, 0.5, 1]].forEach(([x, y, z, ry, w, hh, k]) => { const f = frame(w, hh, k); f.position.set(x, y, z); f.rotation.y = ry; g.add(f); });
  const wc = D(wallClock(0.2, { h0: 3, m0: 0 })); wc.position.set(-4.72, 2.0, -5.6); wc.rotation.y = Math.PI / 2; g.add(wc);
  const pend = ceilingLamp(g, m, -3.0, FH, -4.5, { seed: 7, shade: 0xaa9a78 });
  // thrown shoes and a sock, a scatter cushion on the floor
  for (let i = 0; i < 2; i++) { const sh = new THREE.Group(); sh.position.set(-2.1 + i * 0.3, 0.05, -2.2 - i * 0.15); sh.rotation.y = 1.0 + i * 2.1; g.add(sh); B(sh, [0.11, 0.1, 0.27], [0, 0, 0], blk(i ? 0x2a2a30 : 0xcfcabd, 0.8), { tile: 1 }); }
  B(g, [0.4, 0.12, 0.4], [-4.2, 0.07, -3.6], cloth(0x6a5a3a, 0.5), { tile: 0.5 }).rotation.y = 0.5;
}
function buildKitchen(h, K) {
  const { D, L_, blk, cloth, light, emis } = K, g = h.obj, m = h.mats, ups = h.ups, lights = h.lights;
  const cab = 0x56604f, top = 0x40464a;
  const runA = D(kitchenRun({ w: 2.6, d: 0.62, h: 0.9, color: cab, top, sink: 0.2, seed: 2 }), { dark: 0.55, desat: 0.2 }); L_(runA, 3.4, 0, -0.56, Math.PI);
  const runB = D(kitchenRun({ w: 2.2, d: 0.62, h: 0.9, color: cab, top, seed: 3 }), { dark: 0.55, desat: 0.2 }); L_(runB, 4.44, 0, -2.5, -Math.PI / 2);
  L_(D(cooker({ pots: true, seed: 2 }), { dark: 0.55 }), 4.44, 0, -4.2, -Math.PI / 2);
  const fr = D(fridge({ open: 0.14, seed: 3, magnets: true }), { dark: 0.6, desat: 0.3 }); L_(fr, 4.38, 0, -5.55, -Math.PI / 2); lights.fridge = fr;
  const fl = light(0xdcefff, 6.5, 8, 2.6, 1.4, -5.4, 1.7); ups.push((t) => { fl.intensity = 6.5 * (0.94 + 0.06 * Math.sin(t * 50) * Math.sin(t * 2.3)); });
  const fp = lightPool(0xcfe6ff, 1.0, 0.55, 0.017); fp.position.set(3.7, 0, -5.45); fp.scale.set(1.6, 1, 1.2); g.add(fp);
  // upper cabinets on the right wall, range hood
  { const cm = S('wood', { color: 0x5a6450, dark: 0x1e2418, size: 128 }), hm = m.brass;
    B(g, [0.34, 0.75, 2.1], [4.57, 1.88, -2.45], cm, { tile: 1.2 });
    for (let i = 0; i < 3; i++) { const zc = -1.4 - 0.35 - i * 0.7; B(g, [0.02, 0.69, 0.64], [4.395, 1.88, zc], cm, { tile: 0.8, cast: false }); B(g, [0.02, 0.5, 0.5], [4.383, 1.88, zc], S('wood', { color: 0x48523f, dark: 0x181c12, size: 128 }), { tile: 0.8, cast: false }); B(g, [0.03, 0.12, 0.02], [4.38, 1.62, zc + 0.26], hm, { tile: 0.2, cast: false }); } }
  B(g, [0.34, 0.5, 0.6], [4.57, 1.95, -4.2], blk(0x30343a, 0.4), { tile: 1.2 });
  const kt = D(kettle({ color: 0x8a3a30, steamOn: false })); kt.position.set(4.4, 0.92, -1.7); g.add(kt);
  // table + chairs (one pulled out)
  const tb = D(table({ kind: 'dining', w: 1.3, d: 0.8, h: 0.75, color: 0x6a4a30 })); L_(tb, 2.7, 0, -3.6, 0);
  L_(D(chair({ kind: 'dining', color: 0x5a4030, seat: 0x7a5a3a })), 2.45, 0, -2.95, Math.PI); L_(D(chair({ kind: 'dining', color: 0x5a4030, seat: 0x7a5a3a })), 3.0, 0, -4.25, 0);
  L_(D(chair({ kind: 'dining', color: 0x5a4030, seat: 0x7a5a3a })), 1.95, 0, -3.6, Math.PI / 2); L_(D(chair({ kind: 'dining', color: 0x5a4030, seat: 0x7a5a3a })), 3.7, 0, -3.25, -0.9);
  { const pm = S('porcelain', { size: 128, crackAmount: 0.2 }); cylM(g, 0.11, 0.09, 0.02, 14, pm, [2.45, 0.76, -3.45], {}); cylM(g, 0.11, 0.09, 0.02, 14, pm, [3.0, 0.76, -3.75], {}); const mg = D(mug(0x5a7a8a, { steamOn: false })); mg.position.set(2.9, 0.75, -3.4); g.add(mg); B(g, [0.3, 0.006, 0.4], [2.25, 0.752, -3.8], blk(0xb0aa98, 0.9), { tile: 0.4, cast: false }).rotation.y = 0.3; }
  { const bn = new THREE.Group(); bn.position.set(1.85, 0, -0.75); g.add(bn); cylM(bn, 0.2, 0.16, 0.55, 14, blk(0x2a2e32, 0.5), [0, 0.28, 0], {}); cylM(bn, 0.21, 0.21, 0.03, 14, blk(0x3a3e42, 0.5), [0, 0.57, 0], {}); }
  const wc = D(wallClock(0.2, { h0: 3, m0: 0 })); wc.position.set(3.0, 1.95, -6.41); g.add(wc);
  const cu = D(curtains(1.3, 1.1, DAYM ? 0xfff6e0 : 0xa89a68, { sway: 0.04, tied: false }), { dark: 0.5, desat: 0.3 }); cu.position.set(3.2, 2.2, -0.33); g.add(cu);
  B(g, [1.6, 0.015, 1.1], [2.7, 0.009, -3.6], cloth(0x4a4a3a, 0.5), { tile: 0.8, cast: false });
  const pw = ceilingLamp(g, m, 2.7, FH, -3.6, { seed: 3, shade: 0x8a8a70 });
}
function buildBedroom(h, K) {
  const { D, L_, blk, cloth, light, emis } = K, g = h.obj, m = h.mats, ups = h.ups, lights = h.lights, Y = F2;
  const bd0 = bed({ size: 'single', color: 0x34486a, frame: 0x4a3626, seed: 3, pillows: 2, messy: 0.3, headboard: 'panel' }); { const fold = new THREE.Color(shade(0x34486a, 0.82)).getHex(), one = new THREE.MeshStandardMaterial({ color: 0x34486a, roughness: 0.95 }); bd0.traverse((n) => { if (n.isMesh && n.material && n.material.color && n.material.color.getHex() === fold) n.material = one; }); }   // one duvet colour, not two
  const bd = D(bd0, { dark: 0.55, desat: 0.3 }); L_(bd, -3.7, Y, -3.1, Math.PI / 2);
  const ns = D(nightstand({ color: 0x4a3626 })); L_(ns, -4.45, Y, -1.95, Math.PI / 2);
  // glowing phone + red alarm clock on the nightstand
  { const ph = new THREE.Group(); ph.position.set(-4.4, Y + 0.56, -2.05); ph.rotation.y = 0.5; g.add(ph); B(ph, [0.075, 0.01, 0.15], [0, 0, 0], blk(0x0c0c10, 0.3), { tile: 0.2 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.135), new THREE.MeshStandardMaterial({ color: 0, emissive: 0x9ec0ff, emissiveIntensity: 2.4, toneMapped: false })); sc.rotation.x = -Math.PI / 2; sc.position.y = 0.0065; ph.add(sc);
    const pl = light(0x8ab4ff, 1.8, 3.5, -4.4, Y + 0.75, -2.05, 1.6); ups.push((t) => { const on = Math.sin(t * 0.35) > -0.2 ? 1 : 0.35; sc.material.emissiveIntensity = 2.4 * on; pl.intensity = 1.8 * on; });
    const ck = new THREE.Group(); ck.position.set(-4.5, Y + 0.56, -1.75); ck.rotation.y = 0.9; g.add(ck); B(ck, [0.14, 0.07, 0.06], [0, 0.035, 0], blk(0x15151a, 0.4), { tile: 0.2 });
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const c2 = cv.getContext('2d'); c2.fillStyle = '#000'; c2.fillRect(0, 0, 64, 32); c2.fillStyle = '#ff2a10'; c2.font = 'bold 26px monospace'; c2.textAlign = 'center'; c2.fillText('3:00', 32, 25); const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
    const dg = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: ct, emissiveIntensity: 2.2, toneMapped: false })); dg.position.set(0, 0.04, 0.032); ck.add(dg);
    const rl = light(0xff2a10, 0.9, 3, -4.45, Y + 0.7, -1.7, 1.6); ups.push((t) => { rl.intensity = 0.8 + 0.12 * Math.sin(t * 7); });
    cylM(g, 0.035, 0.03, 0.1, 10, new THREE.MeshStandardMaterial({ color: 0xaac8e0, roughness: 0.05, transparent: true, opacity: 0.4 }), [-4.35, Y + 0.6, -1.85], {}); }
  // desk + chair + monitor + laptop
  const dk = D(desk({ w: 1.4, d: 0.6, drawers: 2, color: 0x6a5a48, accent: 0x2a2a3a })); L_(dk, -3.2, Y, -6.08, 0);
  { const mon = new THREE.Group(); mon.position.set(-3.0, Y + 0.76, -6.2); g.add(mon); B(mon, [0.55, 0.32, 0.03], [0, 0.26, 0], blk(0x0c0c10, 0.3), { tile: 0.3 }); B(mon, [0.04, 0.14, 0.04], [0, 0.07, 0], blk(0x0c0c10, 0.3), { tile: 0.3 }); const mp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshStandardMaterial({ color: 0x03040a, roughness: 0.05, metalness: 0.6 })); mp.position.set(0, 0.26, 0.017); mon.add(mp);
    B(g, [0.34, 0.02, 0.23], [-3.55, Y + 0.77, -5.98], blk(0x2a2a30, 0.4), { tile: 0.3 }); B(g, [0.5, 0.02, 0.18], [-3.2, Y + 0.76, -5.85], blk(0x15151a, 0.4), { tile: 0.3 }); }
  const chr = D(require_chair()); L_(chr, -3.45, Y, -5.45, 0.5);
  // wardrobe, door ajar black inside
  const wd = D(wardrobe({ w: 1.2, h: 2.0, d: 0.55, color: 0x4a3a2c, open: 0.28, seed: 2 }), { dark: 0.5 }); L_(wd, -1.75, Y, -2.6, -Math.PI / 2);
  // posters + frames
  [[-4.73, Y + 1.7, -2.45, Math.PI / 2, 0.6, 0.8, 'rocket'], [-4.73, Y + 1.5, -5.1, Math.PI / 2, 0.5, 0.7, 'rocket']].forEach(([x, y, z, ry, w, hh, k], i) => { const p = D(poster(w, hh, { kind: i ? 'cat' : 'rocket', seed: i + 2 }), { dark: 0.55 }); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); });
  { const f = frame(0.25, 0.32, 2); f.position.set(-3.4, Y + 1.6, -6.42); g.add(f); }
  const cu = D(curtains(2.0, 1.85, DAYM ? 0xf4a8c0 : 0x2a3450, { sway: 0.04, tied: true }), { dark: 0.55, desat: 0.2 }); cu.position.set(-3.2, TOP - 0.1, -0.34); g.add(cu);
  const cu2 = D(curtains(1.5, 1.6, DAYM ? 0xf4a8c0 : 0x2a3450, { sway: 0.03, tied: true }), { dark: 0.55 }); cu2.position.set(-4.7, TOP - 0.2, -3.8); cu2.rotation.y = Math.PI / 2; g.add(cu2);
  ceilingLamp(g, m, -3.1, TOP, -3.3, { seed: 9, shade: 0x8a9ab0 });
  // floor mess: sneakers, backpack, clothes, console + controller
  for (let i = 0; i < 2; i++) { const sh = new THREE.Group(); sh.position.set(-2.3 - i * 0.25, Y + 0.05, -1.4 - i * 0.2); sh.rotation.y = 0.4 + i * 2.2; g.add(sh); B(sh, [0.11, 0.1, 0.28], [0, 0, 0], blk(0xe6e2da, 0.85), { tile: 1 }); B(sh, [0.12, 0.03, 0.3], [0, -0.04, 0], blk(0x1a1a20), { tile: 1 }); }
  { const bp = new THREE.Group(); bp.position.set(-1.95, Y + 0.22, -4.0); bp.rotation.set(0.1, 0.8, 0.3); g.add(bp); B(bp, [0.32, 0.44, 0.17], [0, 0, 0], cloth(0x2a3a5a, 0.6), { tile: 0.5 }); B(bp, [0.26, 0.16, 0.05], [0, -0.06, 0.1], cloth(0x1e2a42, 0.6), { tile: 0.5 }); }
  { const cl = new THREE.Group(); cl.position.set(-2.6, Y + 0.06, -3.4); g.add(cl); for (let i = 0; i < 5; i++) { const b = B(cl, [0.3 + 0.1 * (i % 2), 0.05, 0.25], [i * 0.04 - 0.08, i * 0.045, (i % 2) * 0.05], cloth([0x8a1c20, 0x2a3a5a, 0x444, 0x6a6a5a, 0xaa9a6a][i], 0.5), { tile: 0.4 }); b.rotation.y = i * 0.9; } }
  B(g, [2.0, 0.014, 1.5], [-3.2, Y + 0.008, -3.8], cloth(0x3a3a4a, 0.7), { tile: 1.0, cast: false });
  { const bh = new THREE.Group(); bh.position.set(-2.55, Y + 0.76, -5.25); g.add(bh); }
}
function require_chair() { return chair({ kind: 'office', color: 0x2a2a30, seat: 0x3a4a5a, seed: 2 }); }
