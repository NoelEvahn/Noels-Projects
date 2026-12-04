// The icy mountain-top village of story 10 ("Feeding the Gods"), its bunker hatch and the machinery hall under it.
//
//   buildIceVillage(opts) -> { group, update(t, cam), heightAt(x, z), anchors, people[] }
//     opts: { mood: 'normal' | 'horror' (default normal), seed, people (default true), detail }
//     Layout (metres, plateau top at y = 0, village faces +Z): drop-hole shrine at anchors.hole (16, 0, -6); stepped ice pits at anchors.pitA / pitB (west);
//     collectors' benches at anchors.benches (middle); houses ring the north and east; the cliff edge starts at about r = 48 and drops into the steam sea.
//     Animates (closed form in t): chimney smoke, prayer flags and banners, R6 diggers swinging pickaxes, collectors shaping balls, droppers carrying balls to the hole and
//     dropping them in (a ball falls out of sight), bells, windows, ice glints. mood 'horror': everyone stands still facing the hole, flags hang limp and dark, the hole glows red.
//   makeBunkerHatch(opts)   -> { group, update(t), parts: { wheel, door } }       opts: { open (0..1), mood }
//   buildMachineryHall(opts)-> { group, update(t, cam), anchors }                  opts: { mood, jam (0..1 the crusher is jammed), balls, seed }
//   makeIceBall(r)          -> Mesh (shared look of every ice ball)
//   makeVillager(variant, role) -> R6 rig (winter clothes, scarf, mittens; people come only from people/r6.js)
//   winterPlateau(opts)     -> { mesh, heightAt, pits[] }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, procMaps, halo } from '../shaders.js';
import { rng, clamp, lerp, smooth } from '/lib/util.js';
import { mk, boxUV, put, bbox, steam, taperTube, puffTex, gearGeo } from '../monsters/b_kit.js';
import { heightfield, makeSteamSea } from './mountains.js';
import { makeR6, R6_PRESETS, R6_POSES } from '../people/r6.js';

const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const sm = (a, b, x) => smooth((x - a) / (b - a));
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lin = (hx) => { const c = new THREE.Color(hx); return [c.r, c.g, c.b]; };
const F = (x, z, s, o = 4) => fbm(x, z, s, o);

// ---------------------------------------------------------------- shared materials
let _M = null;
function MATS() {
  if (_M) return _M;
  const snowN = procMaps('plaster', { size: 256, color: 0xffffff, dark: 0xe4ecf6, seed: 4, normal: 0.8 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.9, normalMap: snowN.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) });
  snowN.normalMap.repeat.set(2, 2);
  _M = {
    snow,
    ice: new THREE.MeshPhysicalMaterial({ color: 0x9fdcff, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.9, emissive: 0x1d5a90, emissiveIntensity: 0.45, envMapIntensity: 1.6 }),
    ball: new THREE.MeshPhysicalMaterial({ color: 0xd8f3ff, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, emissive: 0x3a86c0, emissiveIntensity: 0.3, envMapIntensity: 1.8 }),
    stone: mk('stone', { repeat: [1, 1], size: 256, color: 0x9a958c, dark: 0x4a4640, seed: 12 }),
    wood: mk('wood', { repeat: [1, 1], size: 256, color: 0x9a6a3c, dark: 0x3a2412, seed: 5 }),
    darkWood: mk('wood', { repeat: [1, 1], size: 256, color: 0x5a3c26, dark: 0x24160c, seed: 8 }),
    shingle: mk('wood', { repeat: [1, 1], size: 256, color: 0x6a4a3a, dark: 0x2a1a12, seed: 9, tint: 0xcfc0b8 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5, metalness: 0.75 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc89a3a, roughness: 0.35, metalness: 0.85 }),
    rope: new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 0.95 }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0xc03228, roughness: 0.55 }),
  };
  return _M;
}
const paint = (hex, seed = 1) => mk('wood', { repeat: [1, 1], size: 256, color: 0xece0cc, dark: 0xa89878, seed, tint: hex });
export function makeIceBall(r = 0.4) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), MATS().ball); m.castShadow = true; return m; }
const solid = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, ...o });

// ---------------------------------------------------------------- the plateau (snow top, stepped ice pits, cliff edge)
export function winterPlateau(opts = {}) {
  const o = { seed: 5, R: 130, res: 300, mood: 'normal', ...opts };
  const pits = [{ x: -26, z: 9, r: 11.5, D: 8.5, ph: 0.4 }, { x: -20, z: -17, r: 8.5, D: 6.5, ph: 2.1 }];
  const edgeR = 49;
  const base = (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const rim = edgeR + (F(x / 22, z / 22, o.seed + 2, 3) - 0.5) * 12 + Math.sin(a * 3 + 1) * 3;                      // the cliff edge wobbles
    let y = (F(x / 9, z / 9, o.seed, 4) - 0.5) * 0.5 + (F(x / 40, z / 40, o.seed + 1, 3) - 0.5) * 0.9;               // snow drifts
    y += -Math.pow(sm(rim - 5, rim + 3, r), 1.0) * 14 - sm(rim, rim + 40, r) * (150 + (F(x / 15, z / 15, o.seed + 6, 4) - 0.5) * 90);      // lip then cliff
    y += sm(rim - 5, rim - 1, r) * 0.9 * (1 - sm(rim - 1, rim + 1, r));                                               // snow cornice on the lip
    return y;
  };
  const pitDepth = (x, z) => {
    let dmax = 0;
    for (const p of pits) {
      const dx = x - p.x, dz = z - p.z, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) / (p.r * (1 + 0.12 * Math.sin(a * 3 + p.ph) + 0.06 * Math.sin(a * 5 + p.ph * 2)));
      if (d > 1.35) continue;
      const v = p.D * (1 - clamp(d, 0, 1) * clamp(d, 0, 1)) / 1.7, w = v / 1.7 * 1.0;                         // terrace step 1.7 m
      const st = 1.7, q = (Math.floor(v / st) + sm(0.62, 0.9, v / st - Math.floor(v / st))) * st;
      const lip = 0.45 * Math.exp(-Math.pow((d - 1.1) / 0.09, 2));
      dmax = Math.max(dmax, (d < 1 ? q + 0.4 * sm(0.0, 0.1, 1 - d) : 0) - lip);
    }
    return dmax;
  };
  const h = (x, z) => base(x, z) - pitDepth(x, z);
  const pathD = (x, z) => {                                         // trampled paths: pits -> benches -> hole, and a lane to the houses
    const segs = [[-18, 6, -4, 5], [-4, 5, 12, -4], [-18, -12, -8, -2], [14, -2, 14, 12], [14, 12, 0, 30]];
    let m = 99; for (const [x0, z0, x1, z1] of segs) { const vx = x1 - x0, vz = z1 - z0, t = clamp(((x - x0) * vx + (z - z0) * vz) / (vx * vx + vz * vz), 0, 1); m = Math.min(m, Math.hypot(x - x0 - vx * t, z - z0 - vz * t)); }
    return m;
  };
  const snowW = lin(0xdfe9f5), snowS = lin(0xb4cbe6), path = lin(0xa9bcd6), iceA = lin(0xa4e0ff), iceB = lin(0x2a8ad0), rock = lin(0x5a5852), rockL = lin(0x8a8478);
  const color = (x, y, z, ny) => {
    const g = F(x / 3, z / 3, 9, 3), r = Math.hypot(x, z);
    let c = mix3(snowW, snowS, clamp((1 - ny) * 2.5 + (g - 0.5) * 0.35, 0, 1));
    c = mix3(c, path, (1 - sm(1.2, 3.2, pathD(x, z))) * 0.8 * (0.7 + g * 0.5));
    const dep = clamp(-y / 8, 0, 1) * (pitDepth(x, z) > 0.3 ? 1 : 0), pi = pitDepth(x, z);
    if (pi > 0.2) { c = mix3(mix3(iceA, iceB, clamp(pi / 8, 0, 1)), snowW, clamp(0.35 - pi * 0.12, 0, 0.35)); c = mix3(c, lin(0xe4f6ff), (F(x / 1.2, z / 1.2, 13, 3) - 0.5) * 0.5 + 0.1); }
    const cliff = sm(edgeR - 2, edgeR + 12, r) * (1 - sm(0.6, 0.93, ny));
    c = mix3(c, mix3(rock, rockL, F(x / 5, y / 4, 17, 4)), clamp(cliff * 1.2, 0, 1));
    return c;
  };
  const geo = heightfield({ x0: -o.R, z0: -o.R, w: o.R * 2, d: o.R * 2, nx: o.res, nz: o.res, h, color, uv: 0.4 });
  const sn = procMaps('plaster', { size: 256, color: 0xffffff, dark: 0xe4ecf6, seed: 4, normal: 0.8 });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, normalMap: sn.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }));
  mesh.receiveShadow = true;
  return { mesh, heightAt: h, pits, pitDepth, edgeR };
}

// ---------------------------------------------------------------- people: winter clothes on the R6 rig
const COATS = [0xc23b32, 0x2f8a8c, 0xd9a33a, 0x3a62b0, 0x4a8a4a, 0x7a4a9a, 0xe0702a, 0x2a5a7a, 0xb0407a];
const HATS = [0xf0e6d0, 0xc23b32, 0x2a3a6a, 0xd9a33a, 0x3a8a6a, 0x8a3a6a];
const SKINS = [0xf0d0b4, 0xe8c09a, 0xc8946a, 0x8e5a3a, 0xe8dccf, 0x5a3622];
const HAIR = [{ style: 'short', color: 0x4a2e1c }, { style: 'buzz', color: 0x16100c }, { style: 'long', color: 0x5a3420, length: 0.5 }, { style: 'ponytail', color: 0x7a3418, tie: 0x222222 }, { style: 'bob', color: 0x2a1e16 }, { style: 'messy', color: 0x8a6a3a }, { style: 'pigtails', color: 0xe0b860, tie: 0x40a0d0 }];
export function makeVillager(v = 0, role = 'digger', o = {}) {
  const r = rng(v * 31 + 7), pick = (a) => a[Math.floor(r() * a.length)];
  const coat = role === 'dropper' ? 0xb8281e : role === 'collector' ? pick([0x2f8a8c, 0x3a62b0, 0x4a8a4a, 0x7a4a9a]) : pick(COATS), hat = role === 'dropper' ? 0xf4efe2 : pick(HATS);
  const girl = r() < 0.45, hair = girl ? pick(HAIR.slice(2)) : pick(HAIR.filter((h) => !['long', 'pigtails', 'bob', 'ponytail'].includes(h.style)));
  const preset = { name: 'v' + v, role, key: `ice:${role}:${v}`, skin: pick(SKINS), scale: o.scale ?? (0.94 + r() * 0.1), faceStyle: girl ? 'anime' : 'classic', eyeColor: 0x3a3028, blush: girl,
    top: { style: pick(['coat', 'raincoat', 'bomber', 'hoodie']), color: coat, cuff: 0xf0e6d0, accent: 0x3a2e24 }, bottom: { style: 'trousers', color: pick([0x3a3a44, 0x4a3a2a, 0x2a3a4a, 0x2a2a30]) },
    shoes: { color: 0x3a2a1e, sole: 0x24180e, boot: true }, hair, hat: { style: 'beanie', color: hat } };
  const p = makeR6(preset);
  const T = 0.76, scarf = solid(pick([0xd9a33a, 0xc23b32, 0xf0e6d0, 0x2f8a8c, 0x7a4a9a]), { roughness: 0.95 }), mitt = solid(pick([0xf0e6d0, 0x3a2a2a, 0xc23b32]), { roughness: 0.95 });
  const add = (parent, geo, m, pos, rot = [0, 0, 0]) => { const me = new THREE.Mesh(geo, m); me.position.set(...pos); me.rotation.set(...rot); me.castShadow = true; parent.add(me); return me; };
  add(p.parts.torso, new THREE.BoxGeometry(0.62, 0.14, 0.5), scarf, [0, T - 0.02, 0.0]); add(p.parts.torso, new THREE.BoxGeometry(0.16, 0.42, 0.06), scarf, [0.16, T - 0.26, 0.27]);
  for (const a of [p.parts.armL, p.parts.armR]) add(a, new THREE.BoxGeometry(0.4, 0.2, 0.4), mitt, [0, -0.66, 0]);
  return p;
}

// ---------------------------------------------------------------- house
function makeHouse({ seed = 1, w = 7, d = 6, h = 3.2, mood = 'normal', wall = 0xb8452e, trim = 0xf4efe2, shutter = 0x2f7f86, chimney = true, smoke = true } = {}) {
  const M = MATS(), g = new THREE.Group(), r = rng(seed), up = [];
  g.name = 'house'; const ud = {};
  put(g, bbox(w + 0.4, 0.7, d + 0.4, 0.04), M.stone, [0, 0.35, 0]);
  const walls = put(g, boxUV(new THREE.BoxGeometry(w, h, d), 0.5), paint(wall, seed), [0, 0.7 + h / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.22, h + 0.1, 0.22), paint(trim, 3), [sx * (w / 2), 0.7 + h / 2, sz * (d / 2)]);          // corner posts
  const rh = 2.6 + r() * 0.9, ov = 0.7, yb = 0.7 + h;
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - ov, 0); sh.lineTo(0, rh); sh.lineTo(d / 2 + ov, 0); sh.lineTo(d / 2 + ov - 0.15, -0.16); sh.lineTo(-d / 2 - ov + 0.15, -0.16); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 1.0, bevelEnabled: false }); rg.translate(0, 0, -(w + 1.0) / 2); rg.rotateY(PI / 2); boxUV(rg, 0.4);
  put(g, rg, M.shingle, [0, yb, 0]);
  const sh2 = new THREE.Shape(); sh2.moveTo(-d / 2 - ov - 0.1, 0.12); sh2.lineTo(0, rh + 0.2); sh2.lineTo(d / 2 + ov + 0.1, 0.12); sh2.lineTo(d / 2 + ov - 0.4, -0.12); sh2.lineTo(0, rh - 0.12); sh2.lineTo(-d / 2 - ov + 0.4, -0.12); sh2.closePath();
  const sg = new THREE.ExtrudeGeometry(sh2, { depth: w + 1.15, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 2 }); sg.translate(0, 0.1, -(w + 1.15) / 2); sg.rotateY(PI / 2);
  put(g, sg, M.snow, [0, yb, 0]);
  // icicles along both front/back eaves
  const ic = new THREE.ConeGeometry(0.05, 0.4, 5); ic.rotateX(PI); const n = Math.floor((w + 1) / 0.42), im = new THREE.InstancedMesh(ic, M.ice, n * 2), Mx = new THREE.Matrix4(), q = new THREE.Quaternion();
  let ii = 0; for (const sz of [-1, 1]) for (let i = 0; i < n; i++) { const L = 0.5 + r() * 1.3; Mx.compose(new THREE.Vector3(-(w + 0.8) / 2 + i * 0.42 + r() * 0.1, yb - 0.45 - L * 0.17, sz * (d / 2 + ov - 0.1)), q, new THREE.Vector3(0.9 + r() * 0.5, L, 0.9 + r() * 0.5)); im.setMatrixAt(ii++, Mx); }
  g.add(im);
  // door and porch
  const dx = (r() - 0.5) * w * 0.3;
  put(g, new THREE.BoxGeometry(1.2, 2.2, 0.16), paint(shutter, 7), [dx, 0.7 + 1.1, d / 2 + 0.04]);
  put(g, new THREE.BoxGeometry(1.5, 0.12, 0.12), paint(trim, 3), [dx, 0.7 + 2.28, d / 2 + 0.08]);
  put(g, new THREE.SphereGeometry(0.07, 8, 6), M.brass, [dx + 0.4, 1.7, d / 2 + 0.16]);
  put(g, bbox(1.9, 0.2, 0.9, 0.03), M.darkWood, [dx, 0.8, d / 2 + 0.5]);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 18), solid(0x2f6a3a)); wreath.position.set(dx, 2.35, d / 2 + 0.16); g.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), solid(0xc23b32)); bow.position.set(dx, 2.15, d / 2 + 0.2); g.add(bow);
  // windows: glowing glass, white frames, coloured shutters, curtains, flower boxes
  const glass = new THREE.MeshStandardMaterial({ color: 0x23201c, emissive: mood === 'horror' ? 0xff8a30 : 0xffc680, emissiveIntensity: mood === 'horror' ? 1.1 : 0.85, roughness: 0.2 });
  const curtain = solid([0xe8d8c0, 0xd8788a, 0x8ab8d8][seed % 3]);
  const nW = Math.max(2, Math.floor(w / 2.6)), wx = [];
  for (let i = 0; i < nW; i++) { const x = (i - (nW - 1) / 2) * (w / nW); if (Math.abs(x - dx) < 1.5) continue; wx.push(x); }
  for (const x of wx) {
    const y = 0.7 + 1.75;
    put(g, new THREE.BoxGeometry(1.0, 1.15, 0.05), glass, [x, y, d / 2 + 0.02]);
    put(g, new THREE.BoxGeometry(0.06, 1.15, 0.12), paint(trim, 3), [x, y, d / 2 + 0.05]); put(g, new THREE.BoxGeometry(1.0, 0.06, 0.12), paint(trim, 3), [x, y, d / 2 + 0.05]);
    for (const [sx, sw] of [[-0.6, 0.3], [0.6, 0.3]]) put(g, new THREE.BoxGeometry(sw, 1.2, 0.06), paint(shutter, 7), [x + sx, y, d / 2 + 0.05]);
    put(g, new THREE.BoxGeometry(0.26, 0.95, 0.03), curtain, [x - 0.3, y + 0.05, d / 2 + 0.06]); put(g, new THREE.BoxGeometry(0.26, 0.95, 0.03), curtain, [x + 0.3, y + 0.05, d / 2 + 0.06]);
    put(g, new THREE.BoxGeometry(1.15, 0.2, 0.3), M.darkWood, [x, y - 0.72, d / 2 + 0.18]);
    put(g, new THREE.BoxGeometry(1.1, 0.07, 0.26), M.snow, [x, y - 0.6, d / 2 + 0.18]);       // snow in the flower box with a few hardy flowers
    const fc = [0xe84a6a, 0xf5c542, 0xffffff, 0xb06ae8]; for (let k = 0; k < 6; k++) put(g, new THREE.SphereGeometry(0.06, 6, 5), solid(fc[(k + seed) % 4]), [x - 0.45 + k * 0.18, y - 0.54, d / 2 + 0.16 + (k % 2) * 0.05]);
  }
  // side window glow so the gable ends read lived-in too
  put(g, new THREE.BoxGeometry(0.05, 0.9, 0.8), glass, [w / 2 + 0.02, 2.4, 0]); put(g, new THREE.BoxGeometry(0.05, 0.9, 0.8), glass, [-w / 2 - 0.02, 2.4, 0]);
  // chimney + smoke
  if (chimney) {
    const cx = w * 0.28 * (r() < 0.5 ? -1 : 1);
    put(g, bbox(0.9, rh + 1.6, 0.9, 0.04), M.stone, [cx, yb + (rh + 1.6) / 2 - 0.2, -d * 0.12]); put(g, bbox(1.15, 0.2, 1.15, 0.05), M.snow, [cx, yb + rh + 1.3, -d * 0.12]);
    if (smoke) { const s = steam({ count: 9, seed: seed + 4, height: 9, spread: 0.5, size: 1.6, color: mood === 'horror' ? 0x8a8088 : 0xe4e6ea, opacity: 0.55, speed: 0.12, drift: 2.2 }); s.position.set(cx, yb + rh + 1.4, -d * 0.12); g.add(s); up.push(s); }
  }
  // banner on a pole at the ridge end
  if (seed % 2 === 0) {
    put(g, new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), M.darkWood, [w / 2 + 0.2, yb + rh * 0.5 + 1.0, 0]);
    const bg = new THREE.PlaneGeometry(1.5, 0.6, 12, 1), bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: [0xc23b32, 0x2f8a8c, 0xd9a33a][seed % 3], side: THREE.DoubleSide, roughness: 0.9 })); bm.position.set(w / 2 + 0.2, yb + rh * 0.5 + 1.9, 0.75); bm.rotation.y = PI / 2; bm.castShadow = true; g.add(bm); ud.banner = bm;
  }
  // firewood stack and a sled by the wall
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 7), M.wood, 20), L = new THREE.Matrix4(), qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, PI / 2));
  let li = 0; for (let row = 0; row < 4; row++) for (let k = 0; k < 5 - (row % 2); k++) { L.compose(new THREE.Vector3(-w / 2 - 0.2, 0.2 + row * 0.2, d * 0.25 + k * 0.23 + (row % 2) * 0.11), qq, new THREE.Vector3(1, 1, 1)); logs.setMatrixAt(li++, L); } logs.count = li; g.add(logs);
  g.userData = { ...ud, update: (t) => { for (const s of up) s.userData.update(t); if (ud.banner) { const p = ud.banner.geometry.attributes.position, b = ud.banner.userData.base ??= p.array.slice(); for (let i = 0; i < p.count; i++) { const x = b[i * 3] + 0.75; p.setZ(i, b[i * 3 + 2] + sin(t * 3 + x * 3.2) * 0.08 * x); } p.needsUpdate = true; } } };
  g.userData.height = 0.7 + h + rh;
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- the whole village
export function buildIceVillage(opts = {}) {
  const o = { mood: 'normal', seed: 5, people: true, ...opts }, horror = o.mood === 'horror', M = MATS(), R = rng(o.seed);
  const group = new THREE.Group(); group.name = 'iceVillage';
  const plat = winterPlateau({ seed: o.seed, mood: o.mood }); group.add(plat.mesh);
  const H = plat.heightAt, updaters = [], people = [];
  const anchors = { hole: [16, 0, -6], pitA: [-26, 0, 9], pitB: [-20, 0, -17], benches: [-3, 0, 6], gate: [16, 0, -6], edge: plat.edgeR };

  // ---- houses: a loose ring to the north and east, each facing the square
  const WALLS = [0xb8452e, 0x2f7f86, 0xd9a33a, 0x7a9a4a, 0xc2607a, 0x4a6ab0, 0xe0803a, 0x9a4a8a], TRIMS = [0xf4efe2, 0xf4efe2, 0x3a2e24];
  const spots = [[-34, -32, 0], [-18, -38, 1], [-2, -41, 2], [14, -37, 3], [30, -26, 4], [36, -8, 5], [37, 10, 6], [30, 26, 7], [-42, -10, 3], [-44, 14, 5], [26, -40, 1]];
  const houses = [];
  spots.forEach(([x, z, k], i) => {
    const hs = makeHouse({ seed: i + 1, w: 6 + (i % 3), d: 5.2 + (i % 2) * 0.8, h: 3 + (i % 2) * 0.4, mood: o.mood, wall: WALLS[(i + k) % WALLS.length], trim: TRIMS[i % 3], shutter: WALLS[(i + 3 + k) % WALLS.length], smoke: !horror || i % 3 === 0 });
    hs.position.set(x, H(x, z), z); hs.rotation.y = Math.atan2(0 - x, 6 - z) + (i % 2 ? 0.08 : -0.08); group.add(hs); houses.push(hs); updaters.push(hs.userData.update);
  });
  // ---- steep timber meeting hall behind the shrine (taller, hero silhouette)
  const hall = makeHouse({ seed: 21, w: 12, d: 8, h: 4.4, mood: o.mood, wall: 0x8a3a2a, trim: 0xf4efe2, shutter: 0xd9a33a }); hall.position.set(8, H(8, -46), -46); hall.rotation.y = 0; group.add(hall); updaters.push(hall.userData.update);

  // ---- the drop-hole shrine
  const hole = anchors.hole, shrine = new THREE.Group(); shrine.position.set(hole[0], H(hole[0], hole[2]), hole[2]); group.add(shrine);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.6, 0.9, 40, 1, true), M.stone); boxUV(ring.geometry, 0.35); ring.position.y = 0.45; ring.castShadow = true; ring.receiveShadow = true; shrine.add(ring);
  const ringTop = new THREE.Mesh(new THREE.RingGeometry(2.7, 4.35, 40), M.stone); ringTop.rotation.x = -PI / 2; ringTop.position.y = 0.9; boxUV(ringTop.geometry, 0.35); shrine.add(ringTop);
  const ringIn = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.9, 40, 1, true), M.stone); ringIn.material = M.stone.clone(); ringIn.material.side = THREE.BackSide; ringIn.position.y = 0.45; shrine.add(ringIn);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const rk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.5), M.snow); rk.position.set(cos(a) * 3.5, 1.02, sin(a) * 3.5); rk.rotation.y = -a; rk.scale.set(1, 0.5 + R() * 0.8, 1); shrine.add(rk); }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.2, 60, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x06090e, side: THREE.BackSide })); shaft.position.y = -30; shrine.add(shaft);
  const glowDisk = new THREE.Mesh(new THREE.CircleGeometry(2.7, 32), new THREE.MeshBasicMaterial({ color: horror ? 0xff3a28 : 0xbfe4ff, toneMapped: false, transparent: true, opacity: 0.9 })); glowDisk.rotation.x = -PI / 2; glowDisk.position.y = -1.3; shrine.add(glowDisk);
  const hh = halo(horror ? 0xff4a30 : 0xaee0ff, 9, horror ? 0.8 : 0.45); hh.position.y = 0.4; shrine.add(hh);
  const up = steam({ count: 10, seed: 3, height: 7, spread: 1.6, size: 3.2, color: horror ? 0xd89a90 : 0xf2f8ff, opacity: horror ? 0.6 : 0.32, speed: 0.16, drift: 0.8 }); up.position.y = 0.5; shrine.add(up);
  // timber gate (torii-like): red posts, two lintels, snow caps, rope, bells
  const gx = 6.3, gate = new THREE.Group(); shrine.add(gate); gate.position.z = -0.2;
  for (const s of [-1, 1]) { put(gate, bbox(0.5, 7, 0.5, 0.05), M.redPaint, [s * gx, 3.5, 0]); put(gate, bbox(0.9, 0.5, 0.9, 0.08), M.stone, [s * gx, 0.25, 0]); }
  put(gate, bbox(2 * gx + 2.6, 0.5, 0.6, 0.06), M.redPaint, [0, 7.1, 0]); put(gate, bbox(2 * gx + 0.6, 0.38, 0.4, 0.04), M.redPaint, [0, 5.9, 0]); put(gate, bbox(2 * gx + 2.9, 0.22, 0.95, 0.12), M.snow, [0, 7.5, 0]);
  put(gate, bbox(0.5, 1.1, 0.4, 0.04), solid(0xf4efe2), [0, 6.5, 0]);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-gx, 5.6, 0.35], [-gx * 0.5, 5.15, 0.35], [0, 5.05, 0.35], [gx * 0.5, 5.15, 0.35], [gx, 5.6, 0.35]].map((p) => new THREE.Vector3(...p))), 30, 0.09, 6), M.rope); gate.add(rope);
  const bells = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(); b.position.set(-gx * 0.6 + i * gx * 0.3, 5.1 - (i % 2) * 0.05, 0.4); const bm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, TAU, 0, PI * 0.8), M.brass); bm.position.y = -0.3; b.add(bm); const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 4), M.rope); cord.position.y = -0.1; b.add(cord); gate.add(b); bells.push(b); }
  // offering altar, stone lanterns, ice-ball pyramid
  const altar = new THREE.Group(); altar.position.set(-6.6, 0, 3.6); shrine.add(altar); put(altar, bbox(2.4, 0.9, 1.2, 0.05), M.darkWood, [0, 0.45, 0]); put(altar, bbox(2.6, 0.1, 1.4, 0.04), solid(0xc03228), [0, 0.95, 0]);
  const pyr = [[0, 0], [0.5, 0], [-0.5, 0], [0.25, 0.4], [-0.25, 0.4], [0, 0.8]]; pyr.forEach(([x, y]) => { const b = makeIceBall(0.25); b.position.set(x * 0.9, 1.25 + y * 0.8, 0); altar.add(b); });
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 3.4 + (s > 0 ? 6.5 : -6.5) * 0, 0, 5.4); l.position.x = s * 8.6; shrine.add(l);
    put(l, new THREE.CylinderGeometry(0.2, 0.28, 0.9, 6), M.stone, [0, 0.45, 0]); put(l, bbox(0.7, 0.5, 0.7, 0.03), M.stone, [0, 1.15, 0]); put(l, new THREE.BoxGeometry(0.38, 0.32, 0.38), new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: horror ? 0xff6a20 : 0xffb050, emissiveIntensity: 1.5 }), [0, 1.15, 0]); put(l, new THREE.ConeGeometry(0.62, 0.36, 4), M.stone, [0, 1.58, 0]).rotation.y = PI / 4; put(l, new THREE.ConeGeometry(0.5, 0.16, 8), M.snow, [0, 1.72, 0]); }
  // wooden chute from the south into the hole (the droppers' ramp)
  const ramp = new THREE.Group(); ramp.position.set(0, 0, 4.3); shrine.add(ramp);
  const rampLen = 7, slope = Math.atan2(0.9, rampLen);
  const rbed = put(ramp, bbox(1.5, 0.14, rampLen, 0.03), M.wood, [0, 0.45, rampLen / 2 - 0.2]); rbed.rotation.x = slope; for (const s of [-1, 1]) { const rl = put(ramp, bbox(0.1, 0.3, rampLen, 0.02), M.darkWood, [s * 0.78, 0.55, rampLen / 2 - 0.2]); rl.rotation.x = slope; }
  const rampDown = new THREE.Vector3(0, 0.9, 4.3).add(new THREE.Vector3(0, 0, 0));

  // ---- ice pits: ladders, scaffolds, blocks and sleds
  const blockGeo = new THREE.BoxGeometry(1, 0.8, 0.8), blockInst = [], bm4 = new THREE.Matrix4();
  const sledAt = (x, z, ry) => { const s = new THREE.Group(); s.position.set(x, H(x, z), z); s.rotation.y = ry; group.add(s); put(s, bbox(1.4, 0.12, 2.6, 0.02), M.wood, [0, 0.3, 0]); for (const k of [-1, 1]) put(s, bbox(0.12, 0.16, 2.9, 0.02), M.darkWood, [k * 0.55, 0.12, 0]); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(blockGeo, M.ice); b.position.set(((i % 2) - 0.5) * 0.7, 0.75 + Math.floor(i / 2) * 0.82, (i < 2 ? -0.5 : 0.5) * 0.3); b.rotation.y = (i - 1.5) * 0.04; b.scale.set(0.8, 1, 1.5); b.castShadow = true; s.add(b); } return s; };
  sledAt(-10, 16, 0.3); sledAt(-13, 22, -0.2); sledAt(-4, 17, 0.5);
  const ladderAt = (px, pz, depth, ang) => { const lg = new THREE.Group(); const yTop = H(px, pz) + 0.0; lg.position.set(px, yTop, pz); lg.rotation.y = ang; group.add(lg); const L = depth + 1.3; for (const s of [-1, 1]) { const rail = put(lg, new THREE.BoxGeometry(0.1, L, 0.1), M.wood, [s * 0.3, -depth / 2 + 0.6, 0]); rail.rotation.x = 0.22; } for (let i = 0; i < depth / 0.4; i++) { const st = put(lg, new THREE.BoxGeometry(0.6, 0.06, 0.1), M.wood, [0, -i * 0.4 + 0.15, -(i * 0.4) * 0.22]); } return lg; };
  // pit A: pick the rim position on the far south edge of the pit for a ladder and a hoist
  const A = plat.pits[0], B = plat.pits[1];
  const pitPoint = (p, a, dd = 1) => [p.x + cos(a) * p.r * dd, p.z + sin(a) * p.r * dd];
  { const [lx, lz] = pitPoint(A, 1.9, 0.98); ladderAt(lx, lz, 4.2, 1.9 + PI / 2 + PI); }
  // timber hoist over pit A (crane with a bucket-sled, spinning pulley)
  const hoist = new THREE.Group(); { const [hx, hz] = pitPoint(A, 4.3, 1.12); hoist.position.set(hx, H(hx, hz), hz); hoist.rotation.y = -4.3 + PI / 2 + 0.2; group.add(hoist);
    for (const s of [-1, 1]) put(hoist, bbox(0.25, 4.6, 0.25, 0.03), M.darkWood, [s * 0.7, 2.3, 0]).rotation.z = -s * 0.12; put(hoist, bbox(1.9, 0.22, 0.25, 0.03), M.darkWood, [0, 4.5, 0]); const arm = put(hoist, bbox(0.22, 0.22, 4.6, 0.03), M.darkWood, [0, 4.6, 2.0]); arm.rotation.x = 0.05;
    const pul = put(hoist, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), M.iron, [0, 4.35, 4.0]); pul.rotation.z = PI / 2; hoist.userData.pul = pul;
    const rp = put(hoist, new THREE.CylinderGeometry(0.02, 0.02, 3.4, 4), M.rope, [0, 2.7, 4.0]); const bk = put(hoist, bbox(1.1, 0.7, 0.8, 0.04), M.darkWood, [0, 0.9, 4.0]); const ib = put(hoist, blockGeo, M.ice, [0, 1.4, 4.0]); ib.scale.set(0.9, 0.9, 0.9); hoist.userData.load = [rp, bk, ib]; }
  updaters.push((t) => { const u = (t * 0.1) % 1, y = Math.sin(u * PI) * 0.5; hoist.userData.pul.rotation.x = t * 3; for (const m of hoist.userData.load) m.position.y += 0; });
  // ice blocks piled by the pits and along the path
  const pile = new THREE.InstancedMesh(blockGeo, M.ice, 34), pq = new THREE.Quaternion(); let pi_ = 0;
  const stack = (cx, cz, n, ry) => { for (let i = 0; i < n; i++) { const row = Math.floor(Math.sqrt(2 * i)), x = cx + ((i - row * (row + 1) / 2 + row / 2) * 1.05) * cos(ry), z = cz - ((i - row * (row + 1) / 2 + row / 2) * 1.05) * sin(ry); pq.setFromEuler(new THREE.Euler(0, ry + (R() - 0.5) * 0.1, 0)); bm4.compose(new THREE.Vector3(x, H(x, z) + 0.4 + row * 0.8, z), pq, new THREE.Vector3(1, 1, 1)); pile.setMatrixAt(pi_++, bm4); } };
  stack(-12, 2, 10, 0.4); stack(-6, 14.5, 6, -0.1); stack(-36, 18, 6, 0.2); stack(-12, -11, 3, 0.1); pile.count = pi_; pile.castShadow = true; group.add(pile);

  // ---- collectors' benches (3 worktables in a row, each with a half-shaped block, a ball and a crate of finished balls)
  const benchXZ = [[-6, 3.2, 0.2], [-2, 7.4, -0.1], [2.5, 3.8, 0.3]];
  const benches = benchXZ.map(([x, z, ry], i) => {
    const b = new THREE.Group(); b.position.set(x, H(x, z), z); b.rotation.y = ry; group.add(b);
    put(b, bbox(2.4, 0.12, 1.1, 0.03), M.wood, [0, 0.95, 0]); for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(b, bbox(0.14, 0.95, 0.14, 0.02), M.darkWood, [sx * 1.05, 0.47, sz * 0.4]);
    put(b, bbox(2.2, 0.1, 0.18, 0.02), M.darkWood, [0, 0.35, 0.4]);
    const blk = put(b, blockGeo, M.ice, [-0.7, 1.4, 0]); blk.scale.set(0.8, 0.8, 0.8);
    const ball = makeIceBall(0.36); ball.position.set(0.25, 1.37, 0); b.add(ball);
    const crate = put(b, bbox(1.1, 0.5, 0.9, 0.03), M.darkWood, [1.9, 0.25, 0.1]); for (let k = 0; k < 5; k++) { const cb = makeIceBall(0.3); cb.position.set(1.7 + (k % 3) * 0.3 - 0.0, 0.55 + (k > 2 ? 0.2 : 0), 0.1 + (k % 2) * 0.2 - 0.1); b.add(cb); }
    const shav = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14), M.snow); shav.rotation.x = -PI / 2; shav.position.set(-0.2, 0.02, 1.2); b.add(shav);
    return { b, ball };
  });
  anchors.benches = [benchXZ[1][0], 0, benchXZ[1][1]];

  // ---- people
  const place = (p, x, z, ry, y = null) => { p.root.position.set(x, y ?? H(x, z), z); p.root.rotation.y = ry; group.add(p.root); return p; };
  const pickaxe = (p) => { const m = new THREE.Group(); const sh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.07), M.wood); sh.position.y = -0.95; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.08), M.iron); hd.position.y = -1.68; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 5), M.iron); tip.rotation.z = PI / 2; tip.position.set(0.38, -1.68, 0); const tip2 = tip.clone(); tip2.rotation.z = -PI / 2; tip2.position.x = -0.38; m.add(sh, hd, tip, tip2); m.traverse((q) => (q.castShadow = true)); p.parts.armR.add(m); m.position.set(0, -0.62, 0.0); return m; };
  const crew = { diggers: [], collectors: [], droppers: [] };
  if (o.people) {
    // diggers on the terraces of both pits (face the pit wall)
    const digSpots = [[-31.5, 13.8, -0.9, 0], [-26, 17, -3.1, 1], [-21, 12.5, -2.2, 2], [-22, 5, 2.4, 3], [-30, 4.2, 0.6, 4], [-26, 9.5, 0.2, 5], [-24, -12.5, 2.6, 6], [-17, -19, 0.2, 7], [-23, -21, -0.5, 8]];
    digSpots.forEach(([x, z, ry, i]) => { const pa = A, rr = Math.hypot(x - pa.x, z - pa.z); const p = makeVillager(i, 'digger'); const px = pickaxe(p); place(p, x, z, ry, plat.heightAt(x, z)); crew.diggers.push({ p, ph: i * 0.37, ry, x, z, px }); people.push(p); });
    // collectors at the benches
    benchXZ.forEach(([x, z, ry], i) => { for (const s of [0]) { const p = makeVillager(30 + i, 'collector'); const lx = x + sin(ry + PI) * 0.0, lz = z + 0.95; place(p, x + 0.0 + sin(ry) * 0.0, z + 1.15 * cos(ry), ry + PI, plat.heightAt(x, z)); crew.collectors.push({ p, ph: i * 0.31, ball: benches[i].ball, bench: benches[i].b }); people.push(p); } });
    // droppers walking balls from the benches, along the path, to the ramp and into the hole
    const route = [[-3, 9.5], [4, 9], [11, 6], [16, 4.6]];                                       // last point = the foot of the ramp; the ramp rises to the hole
    for (let i = 0; i < 3; i++) { const p = makeVillager(60 + i, 'dropper'); const ball = makeIceBall(0.34); p.parts.torso.add(ball); ball.position.set(0, 0.62, 0.5); const fall = makeIceBall(0.34); group.add(fall); crew.droppers.push({ p, ph: i / 3, ball, fall }); people.push(p); group.add(p.root); }
    crew.route = route; crew.rampTop = [16, 0.9, -2.0];
    // a few villagers just chatting by the houses + two kids and snowmen (lively)
    const chat = [[22, 14, -2.4, 70], [24.2, 14.8, 2.5, 71], [-14, 28, 2.6, 72]]; chat.forEach(([x, z, ry, v]) => { const p = makeVillager(v, 'chat'); place(p, x, z, ry); crew.diggers.push({ p, ph: v, idle: true, ry }); people.push(p); });
    const kids = [[-8, 33, 0.8, 80], [-5.6, 33.8, -1.2, 81]]; kids.forEach(([x, z, ry, v]) => { const p = makeVillager(v, 'chat', { scale: 0.7 }); place(p, x, z, ry); crew.diggers.push({ p, ph: v, kid: true, ry, x, z }); people.push(p); });
  }
  // snowmen
  const snowman = (x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, H(x, z), z); const mS = M.snow; for (const [r, y] of [[0.62, 0.55], [0.46, 1.4], [0.32, 2.0]]) { const sp = new THREE.Mesh(new THREE.SphereGeometry(r * s, 20, 14), mS); sp.position.y = y * s; sp.castShadow = true; g.add(sp); }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.35 * s, 6), solid(0xe86a20)); nose.rotation.x = PI / 2; nose.position.set(0, 2.02 * s, 0.34 * s); g.add(nose); for (const e of [-1, 1]) { const ey = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 6, 5), solid(0x111111)); ey.position.set(e * 0.1 * s, 2.1 * s, 0.29 * s); g.add(ey); } const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.24 * s, 0.3 * s, 10), solid(0x2a2a40)); hat.position.y = 2.42 * s; g.add(hat); const sc = new THREE.Mesh(new THREE.TorusGeometry(0.3 * s, 0.07 * s, 6, 14), solid(0xc23b32)); sc.rotation.x = PI / 2; sc.position.y = 1.72 * s; g.add(sc); group.add(g); return g; };
  snowman(-9.5, 34.5); snowman(-3.5, 35.5, 0.8);

  // ---- prayer flags: strings from the gate to nearby roofs, instanced triangles
  const flagStrings = [[[hole[0] - 6.3, 7.1, hole[2]], [-2, 7.5, -41]], [[hole[0] + 6.3, 7.1, hole[2]], [30, 8.5, -26]], [[hole[0] - 6.3, 6.4, hole[2]], [-12, 9, 1]], [[hole[0] + 6.3, 6.4, hole[2]], [36, 6.5, -8]]];
  const flagCols = [0xe84a4a, 0xf5c542, 0x3a9ae8, 0xf0f0f0, 0x4ab870], nFlagPer = 16, flagMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.7), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), flagStrings.length * nFlagPer);
  const flagData = []; flagStrings.forEach(([a, b], si) => { const A_ = new THREE.Vector3(...a), B_ = new THREE.Vector3(...b), mid = A_.clone().lerp(B_, 0.5); mid.y -= 2.2;
    const curve = new THREE.QuadraticBezierCurve3(A_, mid, B_); const str = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.02, 4), M.rope); group.add(str);
    for (let k = 0; k < nFlagPer; k++) { const u = (k + 0.7) / (nFlagPer + 0.4), p = curve.getPoint(u), tg = curve.getTangent(u); flagData.push({ p, tg, ph: R() * 6, i: si * nFlagPer + k }); flagMesh.setColorAt(si * nFlagPer + k, new THREE.Color(horror ? 0x5a2a2a : flagCols[(k + si) % 5])); } });
  group.add(flagMesh);
  const fq = new THREE.Quaternion(), fm = new THREE.Matrix4(), fe = new THREE.Euler();
  const updFlags = (t) => { for (const f of flagData) { const wob = horror ? 0.04 : 1; fe.set(sin(t * 4 + f.ph + f.p.x) * 0.25 * wob, Math.atan2(f.tg.x, f.tg.z) + PI / 2 + sin(t * 2.3 + f.ph) * 0.2 * wob, sin(t * 5 + f.ph) * 0.18 * wob); fq.setFromEuler(fe); fm.compose(new THREE.Vector3(f.p.x, f.p.y - 0.36, f.p.z), fq, new THREE.Vector3(1, 1, 1)); flagMesh.setMatrixAt(f.i, fm); } flagMesh.instanceMatrix.needsUpdate = true; };
  updFlags(0);

  // ---- rocks and snowy pines on the cliff lip (frame the view)
  { const rockG = new THREE.IcosahedronGeometry(1, 1); const rm = new THREE.InstancedMesh(rockG, mk('stone', { repeat: [1, 1], size: 256, color: 0x8a8478, dark: 0x3a3630, seed: 30 }), 26), Rm = new THREE.Matrix4(), rq = new THREE.Quaternion();
    for (let i = 0; i < 26; i++) { const a = (R() * 1.1 + 0.95) * PI, rr = 40 + R() * 7, x = cos(a) * rr, z = sin(a) * rr, s = 0.6 + R() * 1.6; rq.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); Rm.compose(new THREE.Vector3(x, H(x, z) + s * 0.25, z), rq, new THREE.Vector3(s * 1.2, s * 0.8, s)); rm.setMatrixAt(i, Rm); } rm.castShadow = true; group.add(rm); }

  // ---- animation ----
  const ro = crew.route, rampT = new THREE.Vector3(...(crew.rampTop ?? [0, 0, 0]));
  const pose = (p, pz) => { p.pose(pz); };
  const dropperAt = (d, t) => {
    const T = 22, u = ((t / T + d.ph) % 1 + 1) % 1;                      // one lap: collect (0..0.12), carry (0.12..0.5), drop (0.5..0.58), return (0.58..1)
    const route = ro, seg = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    const path = (k) => { const n = route.length - 1, f = clamp(k, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)); return seg(route[i], route[i + 1], f - i); };
    let pos, face, carry = false, walk = 0, bend = 0, fallY = null;
    if (u < 0.12) { pos = route[0]; face = 0.2; carry = u > 0.06; bend = 0.3 * sin(u / 0.12 * PI); }
    else if (u < 0.5) { const k = (u - 0.12) / 0.38; pos = path(k); const k2 = Math.min(1, k + 0.03), p2 = path(k2); face = Math.atan2(p2[0] - pos[0], p2[1] - pos[1]); carry = true; walk = k * 38; }
    else if (u < 0.58) { pos = route[route.length - 1]; face = Math.atan2(rampT.x - pos[0], rampT.z - pos[1]); carry = u < 0.54; bend = 0.5 * sin((u - 0.5) / 0.08 * PI); fallY = (u - 0.52) / 0.06; }
    else { const k = 1 - (u - 0.58) / 0.42; pos = path(k); const k2 = Math.max(0, k - 0.03), p2 = path(k2); face = Math.atan2(p2[0] - pos[0], p2[1] - pos[1]); walk = (u - 0.58) * 55; }
    return { pos, face, carry, walk, bend, fallY };
  };
  const update = (t, cam) => {
    for (const u of updaters) u(t);
    updFlags(t); steamHole(t);
    bells.forEach((b, i) => { b.rotation.z = (horror ? 0.02 : 0.12) * sin(t * 2.1 + i * 1.3); });
    // diggers: raise, strike (arms), step back
    for (const d of crew.diggers) {
      const { p } = d;
      if (horror) { p.pose({ head: [-0.55, 0, 0], armL: [0.05, 0, 0.06], armR: [0.05, 0, 0.06], lean: [-0.05, 0, 0] }); p.setFace('numb'); if (d.px) d.px.visible = false; continue; }
      if (d.idle) { p.pose({ head: [0.02, 0.3 * sin(t * 0.7 + d.ph), 0], armL: [0.9 + 0.05 * sin(t * 1.3), 0, 0.12], armR: [0.4 + 0.5 * Math.max(0, sin(t * 0.9 + d.ph)), 0, 0.12], lean: [0.02, 0, 0] }); p.setFace('smile'); continue; }
      if (d.kid) { const hop = Math.abs(sin(t * 3 + d.ph)) * 0.15; p.root.position.y = H(d.x, d.z) + hop; p.pose({ armL: [2.4 + sin(t * 6 + d.ph) * 0.5, 0, 0.5], armR: [2.4 - sin(t * 6 + d.ph) * 0.5, 0, 0.5], legL: [sin(t * 6) * 0.3, 0, 0], legR: [-sin(t * 6) * 0.3, 0, 0], head: [-0.1, 0.4 * sin(t * 1.4 + d.ph), 0] }); p.setFace('smile'); continue; }
      const u = ((t * 0.55 + d.ph) % 1 + 1) % 1; let a, lean;
      if (u < 0.55) { const k = u / 0.55; a = lerp(0.9, 2.55, smooth(k)); lean = -0.12 * k; } else if (u < 0.68) { const k = (u - 0.55) / 0.13; a = lerp(2.55, 0.55, k * k); lean = lerp(-0.12, 0.5, k * k); } else { const k = (u - 0.68) / 0.32; a = lerp(0.55, 0.9, smooth(k)); lean = lerp(0.5, 0, smooth(k)); }
      p.pose({ lean: [lean, 0, 0], head: [0.2 * lean + 0.05, 0, 0], armR: [a, 0, 0.08], armL: [a, 0, -0.14], legL: [0.12, 0, 0.1], legR: [-0.2, 0, 0.1] }); p.setFace(u > 0.6 && u < 0.72 ? 'scream' : 'neutral');
    }
    // collectors: chip and turn the ball
    for (const c of crew.collectors) {
      if (horror) { c.p.pose({ head: [-0.55, 0, 0], armL: [0.05, 0, 0.06], armR: [0.05, 0, 0.06] }); c.p.setFace('numb'); continue; }
      const w = t * 5 + c.ph * 6; c.p.pose({ lean: [0.28, 0, 0], head: [0.3 + 0.05 * sin(w), 0, 0], armR: [1.35 + 0.28 * Math.max(0, sin(w)), 0, 0.08], armL: [1.2 - 0.2 * sin(w), 0, -0.1] }); c.p.setFace('smile'); c.ball.rotation.y = t * 0.9 + c.ph; c.ball.rotation.x = 0.4 * sin(t * 0.8);
    }
    // droppers
    for (const d of crew.droppers) {
      const st = dropperAt(d, t), p = d.p;
      if (horror) { p.root.position.set(14.4 + (crew.droppers.indexOf(d) - 1) * 1.3, H(14, 6), 7.5); p.root.rotation.y = PI; p.pose({ head: [-0.6, 0, 0], armL: [0.05, 0, 0.06], armR: [0.05, 0, 0.06] }); d.ball.visible = false; d.fall.visible = false; continue; }
      const [x, z] = st.pos, rise = st.fallY !== null || (x > 12 && z < 7) ? 0 : 0, w = st.walk, s = sin(w);
      p.root.position.set(x, H(x, z), z); p.root.rotation.y = st.face;
      const carry = st.carry, ar = carry ? 1.2 : 0.5 * s;
      p.pose({ body: { y: 0.02 * Math.abs(s) }, lean: [carry ? 0.1 + st.bend : 0.04 + st.bend, 0, 0], head: [0.05, 0, 0], legL: [0.5 * s, 0, 0], legR: [-0.5 * s, 0, 0], armL: carry ? [ar, 0, -0.18] : [-0.5 * s, 0, 0.06], armR: carry ? [ar, 0, -0.18] : [0.5 * s, 0, 0.06] });
      p.setFace('neutral'); d.ball.visible = carry; d.ball.position.set(0, 0.62, 0.52);
      if (st.fallY !== null && st.fallY >= 0.0 && st.fallY < 1.2) { d.fall.visible = true; const k = st.fallY; const hx = 16, hz = -2.0; const px_ = lerp(x, hx, clamp(k * 2, 0, 1)), pz_ = lerp(z, hz, clamp(k * 2, 0, 1)); const base = H(16, 4.6) + 1.4; const y = k < 0.5 ? lerp(base, base - 0.6, k * 2) : base - 0.6 - 60 * (k - 0.5) * (k - 0.5) * 4; d.fall.position.set(k < 0.5 ? px_ : 16, y, k < 0.5 ? pz_ : -6.2 + (k - 0.5) * 0.2); if (k >= 0.5) d.fall.position.z = -5.8; } else d.fall.visible = false;
      if (st.fallY !== null && st.fallY < 0) d.fall.visible = false;
    }
    // hoist pulley
  };
  function steamHole(t) { up.userData.update(t); hh.material.opacity = (horror ? 0.8 : 0.5) + 0.12 * sin(t * 1.7); glowDisk.material.opacity = 0.7 + 0.2 * sin(t * 2.3); }
  update(0);
  return { group, update, heightAt: H, anchors, people, plat, crew };
}
