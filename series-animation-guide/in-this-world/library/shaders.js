// Shader + procedural texture kit for the "in this world" series. Monsters and sets are DETAILED (textures, normal maps,
// fur, glow); people stay simple and geometric. Everything is deterministic: seeded noise, closed-form update(t).
//
//   surface(kind, opts)            -> cached MeshStandardMaterial / MeshPhysicalMaterial with colour + roughness + normal maps
//                                     kinds: stone, mossStone, fur, flesh, porcelain, rust, brass, wood, rottenWood, cloth, burlap,
//                                     bark, skinPale, chitin, wax, concrete, asphalt, brick, plaster, tile, glass, wetMetal
//   procMaps(kind, opts)           -> { map, roughnessMap, normalMap } (raw textures, if you need them on your own material)
//   furCards(mesh, opts)           -> InstancedMesh of shard-like fur cards scattered over a mesh surface (the look of the refs)
//   furShells(mesh, opts)          -> Group of shell layers (soft dense fur / moss); .userData.update(t) sways it
//   rimGlow(geo, color, opts)      -> additive fresnel shell mesh (outline glow / aura)
//   eyeMat(color, k)               -> emissive, not tone-mapped glowing material (bloom catches it)
//   halo(color, size, k)           -> camera-facing additive glow sprite
//   lightCone(opts)                -> volumetric-looking spot/god-ray cone (additive, soft edges, dust noise); .userData.update(t)
//   fogCards(opts)                 -> Group of drifting soft fog billboards; .userData.update(t, cam?)
//   NIGHT                          -> stage presets for makeStage(): moon, sodium, red, dawn, interior
//   noise2(x, y, seed), fbm(x, y, seed, oct)  -> CPU value noise (for vertex displacement)
//   displace(geo, amp, freq, seed) -> roughen a geometry along its normals with fbm (rocks, flesh, bark)
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { rng } from '/lib/util.js';

// ---------------------------------------------------------------- noise (CPU)
function hash(ix, iy, seed) { let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const fade = (t) => t * t * (3 - 2 * t);
// tileable value noise when period p is given
export function noise2(x, y, seed = 1, p = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const w = (a) => (p ? ((a % p) + p) % p : a);
  const a = hash(w(ix), w(iy), seed), b = hash(w(ix + 1), w(iy), seed), c = hash(w(ix), w(iy + 1), seed), d = hash(w(ix + 1), w(iy + 1), seed);
  const u = fade(fx), v = fade(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, seed = 1, oct = 5, p = 0) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += amp * noise2(x * f, y * f, seed + i * 17, p ? p * f : 0); n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}
// Worley (cell) noise, tileable: returns [f1, f2] distances
function worley(x, y, seed, p) {
  const ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j, wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
    const px = cx + hash(wx, wy, seed), py = cy + hash(wx, wy, seed + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}

export function displace(geo, amp = 0.05, freq = 2, seed = 1) {
  geo = geo.index ? geo : geo; geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = (fbm(x * freq + z * 0.7 * freq, y * freq - z * 0.3 * freq, seed, 4) - 0.5) * 2 * amp;
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
  }
  p.needsUpdate = true; geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- procedural texture maps
const SIZE = 256;
function canvas(n = SIZE) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
// height field -> normal map (sobel)
function normalFromHeight(h, n, strength) {
  const c = canvas(n), g = c.getContext('2d'), img = g.createImageData(n, n);
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
function tex(c, srgb, repeat) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat[0], repeat[1]); return t;
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r * 255, c.g * 255, c.b * 255]; };
const sat = (x) => Math.max(0, Math.min(1, x));

// Each recipe: (u, v, seed, P) -> { h: height 0..1, c: [r,g,b] 0..255, r: roughness 0..1 }. u,v in [0,P) tile.
const RECIPES = {
  stone: (u, v, s, P, o) => { const [f1, f2] = worley(u * 1.5, v * 1.5, s, P * 1.5); const crack = sat((f2 - f1) * 6); const n = fbm(u * 2, v * 2, s, 5, P * 2);
    const h = crack * 0.6 + n * 0.4; return { h, c: mixc(rgb(o.dark ?? 0x3e3c3a), rgb(o.color ?? 0x8a8478), sat(h * 1.2 - 0.1)), r: 0.85 + (1 - crack) * 0.1 }; },
  mossStone: (u, v, s, P, o) => { const b = RECIPES.stone(u, v, s, P, o); const m = sat((fbm(u * 1.2 + 9, v * 1.2, s + 3, 5, P * 1.2) - 0.48) * 5);
    return { h: b.h + m * 0.15, c: mixc(b.c, rgb(o.moss ?? 0x4f6b2a), m * 0.9), r: 0.9 }; },
  concrete: (u, v, s, P, o) => { const n = fbm(u * 4, v * 4, s, 5, P * 4), sp = hash(Math.floor(u * 60), Math.floor(v * 60), s) > 0.97 ? 0.3 : 0;
    return { h: n * 0.6 - sp, c: mixc(rgb(o.dark ?? 0x55534f), rgb(o.color ?? 0x8c8983), n), r: 0.92 }; },
  asphalt: (u, v, s, P, o) => { const n = fbm(u * 8, v * 8, s, 4, P * 8), g = hash(Math.floor(u * 120), Math.floor(v * 120), s);
    const wet = sat((fbm(u, v, s + 5, 4, P) - 0.5) * 4); return { h: n * 0.5 + g * 0.3, c: mixc(rgb(0x1e1f22), rgb(o.color ?? 0x3a3b3f), n * 0.7 + g * 0.3), r: 0.85 - wet * 0.6 }; },
  brick: (u, v, s, P, o) => { const rows = 8 * (P || 1), y = v * rows, row = Math.floor(y), x = u * rows / 2 + (row % 2) * 0.5, col = Math.floor(x);
    const fy = y - row, fx = x - col, mortar = Math.min(fy, 1 - fy) < 0.08 || Math.min(fx, 1 - fx) < 0.04; const tone = hash(col, row, s), n = fbm(u * 16, v * 16, s, 3);
    return mortar ? { h: 0.1, c: rgb(o.mortar ?? 0x77716a), r: 0.95 } : { h: 0.7 + n * 0.3, c: mixc(rgb(o.dark ?? 0x5a261c), rgb(o.color ?? 0x9a4a35), tone * 0.7 + n * 0.3), r: 0.85 }; },
  plaster: (u, v, s, P, o) => { const n = fbm(u * 3, v * 3, s, 6, P * 3), stain = sat((fbm(u * 1.5, v * 0.6 + 3, s + 9, 4, P * 1.5) - 0.55) * 3);
    return { h: n * 0.3, c: mixc(mixc(rgb(o.dark ?? 0xa89c86), rgb(o.color ?? 0xd8cdb4), n), rgb(o.stain ?? 0x5d5242), stain * 0.6), r: 0.9 }; },
  tile: (u, v, s, P, o) => { const k = 6 * (P || 1), fx = (u * k) % 1, fy = (v * k) % 1, g = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.04, n = fbm(u * 10, v * 10, s, 3);
    return g ? { h: 0, c: rgb(o.grout ?? 0x4a4a46), r: 0.9 } : { h: 0.8, c: mixc(rgb(o.dark ?? 0xb8b4aa), rgb(o.color ?? 0xe6e2d8), n), r: 0.25 + n * 0.2 }; },
  wood: (u, v, s, P, o) => { const n = fbm(u * 2, v * 0.25, s, 4, P * 2), ring = 0.5 + 0.5 * Math.sin((u * 18 + n * 6) * Math.PI), plank = Math.min((u * 4) % 1, 1 - (u * 4) % 1) < 0.02;
    return { h: plank ? 0 : ring * 0.4 + n * 0.3, c: plank ? rgb(0x1a1008) : mixc(rgb(o.dark ?? 0x3b2414), rgb(o.color ?? 0x7a5232), ring * 0.6 + n * 0.4), r: 0.7 }; },
  rottenWood: (u, v, s, P, o) => { const b = RECIPES.wood(u, v, s, P, { color: o.color ?? 0x5a4a3a, dark: o.dark ?? 0x1e1712 }); const rot = sat((fbm(u * 3, v * 3, s + 4, 5, P * 3) - 0.55) * 4);
    return { h: b.h - rot * 0.3, c: mixc(b.c, rgb(0x2a3020), rot * 0.7), r: 0.9 }; },
  bark: (u, v, s, P, o) => { const n = fbm(u * 6, v * 1.2, s, 5, P * 6), ridge = Math.abs(Math.sin((u * 14 + n * 3) * Math.PI));
    return { h: ridge * 0.7 + n * 0.3, c: mixc(rgb(o.dark ?? 0x1c1410), rgb(o.color ?? 0x4e3d30), ridge), r: 0.95 }; },
  fur: (u, v, s, P, o) => { const n = fbm(u * 2, v * 2, s, 4, P * 2), strand = fbm(u * 40, v * 3, s + 1, 3, P * 40);
    return { h: strand, c: mixc(rgb(o.dark ?? 0x0b0b0d), rgb(o.color ?? 0x2a2a30), strand * 0.7 + n * 0.3), r: 0.8 }; },
  flesh: (u, v, s, P, o) => { const n = fbm(u * 3, v * 3, s, 5, P * 3), [f1] = worley(u * 3, v * 3, s, P * 3 || 3), vein = sat(1 - Math.abs(fbm(u * 2, v * 2, s + 2, 5, P * 2) - 0.5) * 30);
    return { h: n * 0.5 + f1 * 0.3, c: mixc(mixc(rgb(o.dark ?? 0x5a1e22), rgb(o.color ?? 0xb0605a), n), rgb(o.vein ?? 0x3a1030), vein * 0.7), r: 0.35 + n * 0.2 }; },
  skinPale: (u, v, s, P, o) => { const n = fbm(u * 5, v * 5, s, 5, P * 5), vein = sat(1 - Math.abs(fbm(u * 2.5, v * 2.5, s + 2, 5, P * 2.5) - 0.5) * 40);
    return { h: n * 0.3, c: mixc(mixc(rgb(o.dark ?? 0xb7aea2), rgb(o.color ?? 0xe8e0d2), n), rgb(o.vein ?? 0x6a7a90), vein * 0.5), r: 0.55 }; },
  porcelain: (u, v, s, P, o) => { const n = fbm(u * 2, v * 2, s, 4, P * 2); const [f1, f2] = worley(u * 2.5, v * 2.5, s + 3, P * 2.5 || 3); const crack = (f2 - f1) < 0.035 && fbm(u * 3, v * 3, s + 5, 3) > (o.crackAmount ?? 0.45);
    return { h: crack ? 0 : 0.6 + n * 0.1, c: crack ? rgb(o.crackColor ?? 0x2a1a14) : mixc(rgb(o.dark ?? 0xd8d2c6), rgb(o.color ?? 0xf6f2ea), n), r: crack ? 0.9 : 0.18 }; },
  rust: (u, v, s, P, o) => { const n = fbm(u * 4, v * 4, s, 5, P * 4), r = sat((fbm(u * 2, v * 2, s + 6, 5, P * 2) - 0.45) * 3);
    return { h: n * 0.4 + r * 0.3, c: mixc(rgb(o.color ?? 0x5a5e62), mixc(rgb(0x6a2e14), rgb(0xa8582a), n), r), r: 0.4 + r * 0.55 }; },
  brass: (u, v, s, P, o) => { const n = fbm(u * 3, v * 3, s, 5, P * 3), tarn = sat((fbm(u * 2, v * 2, s + 3, 5, P * 2) - 0.5) * 3);
    return { h: n * 0.2, c: mixc(rgb(o.color ?? 0xc9a24a), rgb(0x3a4a32), tarn * 0.8), r: 0.3 + tarn * 0.5 }; },
  wetMetal: (u, v, s, P, o) => { const n = fbm(u * 6, v * 2, s, 4, P * 6); return { h: n * 0.2, c: mixc(rgb(0x2a2c30), rgb(o.color ?? 0x60646a), n), r: 0.25 + n * 0.3 }; },
  cloth: (u, v, s, P, o) => { const k = 64 * (P || 1), w = (Math.sin(u * k * Math.PI) * Math.sin(v * k * Math.PI)) * 0.5 + 0.5, n = fbm(u * 3, v * 3, s, 4, P * 3);
    const dirt = sat((fbm(u * 1.5, v * 1.5, s + 7, 4, P * 1.5) - 0.55) * 3) * (o.dirt ?? 0.5);
    return { h: w * 0.5, c: mixc(mixc(rgb(o.dark ?? 0x6a6458), rgb(o.color ?? 0xcfc7b4), w * 0.3 + n * 0.7), rgb(0x3a2e20), dirt), r: 0.95 }; },
  burlap: (u, v, s, P, o) => { const k = 28 * (P || 1), wx = Math.abs(Math.sin(u * k * Math.PI)), wy = Math.abs(Math.sin(v * k * Math.PI)), n = fbm(u * 4, v * 4, s, 4, P * 4);
    return { h: Math.max(wx, wy) * 0.8, c: mixc(rgb(o.dark ?? 0x5a4428), rgb(o.color ?? 0xa88a5a), Math.max(wx, wy) * 0.5 + n * 0.5), r: 0.97 }; },
  chitin: (u, v, s, P, o) => { const [f1, f2] = worley(u * 4, v * 4, s, P * 4 || 4), n = fbm(u * 3, v * 3, s, 4, P * 3), edge = sat((f2 - f1) * 5);
    return { h: edge, c: mixc(rgb(o.dark ?? 0x0e0c10), rgb(o.color ?? 0x3a2a40), edge * 0.6 + n * 0.4), r: 0.25 + (1 - edge) * 0.3 }; },
  wax: (u, v, s, P, o) => { const n = fbm(u * 2, v * 5, s, 5, P * 2); return { h: n * 0.4, c: mixc(rgb(o.dark ?? 0xc9b48a), rgb(o.color ?? 0xf1e4c0), n), r: 0.45 }; },
  glass: (u, v, s, P, o) => { const n = fbm(u * 4, v * 4, s, 3, P * 4); return { h: n * 0.05, c: rgb(o.color ?? 0xbfd0d8), r: 0.05 + n * 0.08 }; },
};

const _maps = new Map();
// opts: { color, dark, seed, size (128..512), repeat:[u,v], normal: strength, ... recipe options }
export function procMaps(kind, o = {}) {
  const key = kind + JSON.stringify(o);
  if (_maps.has(key)) return _maps.get(key);
  const R = RECIPES[kind]; if (!R) throw new Error('unknown surface ' + kind);
  const n = o.size ?? SIZE, P = o.period ?? 4, seed = o.seed ?? 7;
  const col = canvas(n), rough = canvas(n), gc = col.getContext('2d'), gr = rough.getContext('2d');
  const ic = gc.createImageData(n, n), ir = gr.createImageData(n, n), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = R((x / n) * P, (y / n) * P, seed, P, o), i = (y * n + x) * 4;
    H[y * n + x] = s.h; ic.data[i] = s.c[0]; ic.data[i + 1] = s.c[1]; ic.data[i + 2] = s.c[2]; ic.data[i + 3] = 255;
    const rv = sat(s.r) * 255; ir.data[i] = rv; ir.data[i + 1] = rv; ir.data[i + 2] = rv; ir.data[i + 3] = 255;
  }
  gc.putImageData(ic, 0, 0); gr.putImageData(ir, 0, 0);
  const out = { map: tex(col, true, o.repeat), roughnessMap: tex(rough, false, o.repeat), normalMap: tex(normalFromHeight(H, n, (o.normal ?? 1) * n / 64), false, o.repeat) };
  _maps.set(key, out); return out;
}

const _surf = new Map();
// surface(kind, { color, dark, seed, repeat, normal, metal, emissive, emissiveIntensity, physical:{clearcoat, sheen, transmission}, side, transparent, opacity })
export function surface(kind, o = {}) {
  const key = kind + JSON.stringify(o);
  if (_surf.has(key)) return _surf.get(key);
  const maps = procMaps(kind, { color: o.color, dark: o.dark, seed: o.seed, repeat: o.repeat, normal: o.normal, size: o.size, period: o.period, moss: o.moss, vein: o.vein, crackAmount: o.crackAmount, crackColor: o.crackColor, dirt: o.dirt, mortar: o.mortar, stain: o.stain, grout: o.grout });
  const metalDefault = { rust: 0.6, brass: 0.85, wetMetal: 0.8 }[kind] ?? 0;
  const base = { ...maps, color: 0xffffff, roughness: 1, metalness: o.metal ?? metalDefault, normalScale: new THREE.Vector2(1, 1).multiplyScalar(o.normalScale ?? 1),
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 };
  const physDefault = { porcelain: { clearcoat: 0.8, clearcoatRoughness: 0.15 }, flesh: { clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color(0xff8080) },
    skinPale: { sheen: 0.4, sheenColor: new THREE.Color(0xffe0d0) }, wax: { clearcoat: 0.3, sheen: 0.5, sheenColor: new THREE.Color(0xfff0c0) }, chitin: { clearcoat: 1, clearcoatRoughness: 0.2, iridescence: 0.3 },
    fur: { sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x9090a0) }, glass: { transmission: 0.9, thickness: 0.1, ior: 1.45 } }[kind];
  const phys = o.physical ?? physDefault;
  const m = phys ? new THREE.MeshPhysicalMaterial({ ...base, ...phys }) : new THREE.MeshStandardMaterial(base);
  if (o.tint !== undefined) m.color.set(o.tint);
  _surf.set(key, m); return m;
}

// ---------------------------------------------------------------- fur
// Shard fur cards (the furry-monster refs): tapered, slightly curved cards scattered over a mesh, pointing along normal + gravity.
// opts: { count, length, width, color, tip, seed, gravity (0..1), droop, jitter, lenVar, wind (sway amplitude, rad) }
export function furCards(mesh, o = {}) {
  const r = rng(o.seed ?? 11), count = o.count ?? 1500, L = o.length ?? 0.25, Wd = o.width ?? 0.08;
  // card: a bent tapered strip (3 segments), origin at root, extends +Y, faces +Z
  const g = new THREE.BufferGeometry(), segs = 3, pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, w = Wd * (1 - t * 0.92) * 0.5, z = -(o.droop ?? 0.25) * t * t;
    pos.push(-w, t, z, w, t, z); uv.push(0, t, 1, t); }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const root = new THREE.Color(o.color ?? 0x15151a), tip = new THREE.Color(o.tip ?? 0x3a3a44);
  // vertex colour gradient root->tip via a shader hook on uv.y
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: o.rough ?? 0.75, side: THREE.DoubleSide, vertexColors: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRoot = { value: root }; sh.uniforms.uTip = { value: tip };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vT;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvT = uv.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; uniform vec3 uRoot; uniform vec3 uTip;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * mix(uRoot, uTip, pow(vT, 0.8)), opacity );');
  };
  const im = new THREE.InstancedMesh(g, m, count); im.castShadow = true; im.receiveShadow = true;
  mesh.updateMatrixWorld(true);
  const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(r).build();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), grav = new THREE.Vector3(0, -1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3(), M = new THREE.Matrix4();
  const base = [];
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n);
    const dir = n.clone().lerp(grav, o.gravity ?? 0.45).normalize();
    dir.x += (r() - 0.5) * (o.jitter ?? 0.4); dir.y += (r() - 0.5) * (o.jitter ?? 0.4) * 0.5; dir.z += (r() - 0.5) * (o.jitter ?? 0.4); dir.normalize();
    q.setFromUnitVectors(up, dir);
    const spin = new THREE.Quaternion().setFromAxisAngle(dir, r() * Math.PI * 2); q.premultiply(spin);
    const len = L * (1 - (o.lenVar ?? 0.45) * r());
    s.set(1 + r() * 0.6, len, 1);
    M.compose(p.clone().addScaledVector(n, -0.005), q, s); im.setMatrixAt(i, M);
    base.push({ p: p.clone(), q: q.clone(), s: s.clone(), ph: r() * 6.28 });
  }
  // the cards live in the mesh's local space: parent the InstancedMesh to the mesh
  im.matrixAutoUpdate = true;
  const wind = o.wind ?? 0;
  im.userData.update = (t) => {
    if (!wind) return;
    const e = new THREE.Euler(), qq = new THREE.Quaternion();
    for (let i = 0; i < base.length; i++) { const b = base[i]; e.set(Math.sin(t * 2.1 + b.ph) * wind, 0, Math.cos(t * 1.7 + b.ph) * wind * 0.6); qq.setFromEuler(e).multiply(b.q); M.compose(b.p, qq, b.s); im.setMatrixAt(i, M); }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

// Shell fur / moss: N inflated copies of the mesh, alpha-tested by strand noise. opts: { layers, length, color, tip, density, seed, wind }
export function furShells(mesh, o = {}) {
  const grp = new THREE.Group(), layers = o.layers ?? 14, L = o.length ?? 0.06;
  const mats = [];
  for (let i = 1; i <= layers; i++) {
    const f = i / layers;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.color ?? 0x1a1a1e).lerp(new THREE.Color(o.tip ?? 0x4a4a55), f), roughness: 0.85, alphaTest: 0.5, transparent: false });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uF = { value: f }; sh.uniforms.uL = { value: L }; sh.uniforms.uT = { value: 0 }; sh.uniforms.uDen = { value: o.density ?? 180 }; sh.uniforms.uWind = { value: o.wind ?? 0.02 };
      m.userData.sh = sh;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uF, uL, uT, uWind; varying vec3 vObj;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed += normal * uF * uL; transformed.y -= uF * uF * uL * 0.6;
          transformed.x += sin(uT * 2.0 + position.y * 3.0) * uWind * uF * uF; vObj = position;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          uniform float uF, uDen; varying vec3 vObj;
          float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
        .replace('#include <alphatest_fragment>', `float strand = h3(floor(vObj * uDen)); if (strand < uF * 0.95 + 0.05) discard;`);
    };
    mats.push(m);
    const shell = new THREE.Mesh(mesh.geometry, m); shell.castShadow = false; shell.receiveShadow = true;
    shell.position.copy(mesh.position); shell.quaternion.copy(mesh.quaternion); shell.scale.copy(mesh.scale);
    grp.add(shell);
  }
  grp.userData.update = (t) => { for (const m of mats) if (m.userData.sh) m.userData.sh.uniforms.uT.value = t; };
  return grp;
}

// ---------------------------------------------------------------- glow
export function rimGlow(geo, color = 0xff3020, o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uP: { value: o.power ?? 2.5 }, uK: { value: o.intensity ?? 1.5 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position + normal * ' + (o.inflate ?? 0.02).toFixed(4) + ', 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uP, uK; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), uP); gl_FragColor = vec4(uC * f * uK, f); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 2; return mesh;
}
export const eyeMat = (color = 0xffd040, k = 2.5) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: k, toneMapped: false, roughness: 0.3 });

let _haloTex = null;
function haloTex() {
  if (_haloTex) return _haloTex;
  const c = canvas(128), g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.2, 'rgba(255,255,255,0.55)'); grd.addColorStop(0.55, 'rgba(255,255,255,0.12)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128); _haloTex = new THREE.CanvasTexture(c); return _haloTex;
}
export function halo(color = 0xffc060, size = 1, k = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  s.scale.setScalar(size); return s;
}

// Volumetric-looking cone (street lamp, flashlight, floodlight, god ray). Apex at origin, opening toward -Y. opts: { length, radius, color, intensity, dust }
export function lightCone(o = {}) {
  const L = o.length ?? 6, R = o.radius ?? 2;
  const geo = new THREE.CylinderGeometry(o.apex ?? 0.05, R, L, 48, 16, true); geo.translate(0, -L / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(o.color ?? 0xffe2a8) }, uK: { value: o.intensity ?? 0.6 }, uL: { value: L }, uT: { value: 0 }, uDust: { value: o.dust ?? 0.5 } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vY = -position.y; vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uC; uniform float uK, uL, uT, uDust; varying float vY; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
      void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float fall = 1.0 - smoothstep(0.0, uL, vY); float startFade = smoothstep(0.0, 0.3, vY);
        float dust = mix(1.0, 0.55 + 0.9 * vn(vP * 3.0 + vec3(0.0, uT * 0.3, uT * 0.2)), uDust);
        float a = edge * fall * startFade * uK * dust; gl_FragColor = vec4(uC * a, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 3;
  mesh.userData.update = (t) => { m.uniforms.uT.value = t; };
  return mesh;
}

// Drifting fog billboards (ground mist / alley haze). opts: { count, area:[w,d], y:[min,max], size, color, opacity, seed, speed }
let _fogTex = null;
function fogTex() {
  if (_fogTex) return _fogTex;
  const n = 128, c = canvas(n), g = c.getContext('2d'), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x / n - 0.5, dy = y / n - 0.5, r = Math.hypot(dx, dy) * 2, f = fbm(x / 24, y / 24, 5, 5, 128 / 24 * 0);
    const a = sat((1 - r) * 1.2) * sat(f * 1.6 - 0.25); const i = (y * n + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); _fogTex = new THREE.CanvasTexture(c); return _fogTex;
}
export function fogCards(o = {}) {
  const r = rng(o.seed ?? 5), grp = new THREE.Group(), n = o.count ?? 24, [aw, ad] = o.area ?? [20, 20], [y0, y1] = o.y ?? [0.2, 1.2], S = o.size ?? 5, sp = o.speed ?? 0.25;
  const m = new THREE.MeshBasicMaterial({ map: fogTex(), color: o.color ?? 0x9aa6b8, transparent: true, opacity: o.opacity ?? 0.35, depthWrite: false, fog: true });
  const cards = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(S * (0.7 + r() * 0.6), S * (0.35 + r() * 0.3)), m);
    const b = { x: (r() - 0.5) * aw, y: y0 + r() * (y1 - y0), z: (r() - 0.5) * ad, ph: r() * 6.28, v: (0.5 + r()) * sp };
    p.position.set(b.x, b.y, b.z); p.renderOrder = 1; grp.add(p); cards.push([p, b]);
  }
  grp.userData.update = (t, cam) => {
    for (const [p, b] of cards) {
      let x = b.x + t * b.v; x = ((x + aw / 2) % aw + aw) % aw - aw / 2;
      p.position.set(x, b.y + Math.sin(t * 0.4 + b.ph) * 0.08, b.z);
      if (cam) p.quaternion.copy(cam.quaternion); else p.rotation.y = 0;
    }
  };
  return grp;
}

// ---------------------------------------------------------------- stage presets (pass as item.stage / makeStage(opts))
export const NIGHT = {
  moon: { sky: ['#05070f', '#1a2238', '#0c1224'], fog: [0x141b2c, 8, 60], key: 0x9fb4ff, keyI: 0.9, hemiI: 0.25, hemiSky: 0x5068a0, hemiGround: 0x1a1410, fillC: 0x3a4a80, fillI: 0.25, rimC: 0xa0c0ff, rimI: 1.4, ground: 0x15161a, env: 0.12, keyPos: [-5, 10, -4] },
  sodium: { sky: ['#07060a', '#2a1a10', '#140e0c'], fog: [0x1e140c, 6, 45], key: 0xffb060, keyI: 1.2, hemiI: 0.22, hemiSky: 0x806040, hemiGround: 0x100c08, fillC: 0x304060, fillI: 0.2, rimC: 0xffc080, rimI: 1.0, ground: 0x18140f, env: 0.1 },
  red: { sky: ['#0a0204', '#3a0a0c', '#1a0406'], fog: [0x2a0608, 5, 40], key: 0xff4030, keyI: 1.1, hemiI: 0.2, hemiSky: 0x802020, hemiGround: 0x100404, fillC: 0x301018, fillI: 0.2, rimC: 0xff6040, rimI: 1.5, ground: 0x140808, env: 0.08 },
  dawn: { sky: ['#4a5a70', '#c8b8a8', '#8a8c98'], fog: [0x9a9aa4, 10, 70], key: 0xffd8b0, keyI: 1.3, hemiI: 0.6, hemiSky: 0xb0b8d0, hemiGround: 0x403830, fillC: 0x8090b0, fillI: 0.4, rimC: 0xffe0c0, rimI: 0.8, ground: 0x3a3a3c, env: 0.25 },
  interior: { sky: ['#050506', '#0c0b0a'], fog: [0x0a0908, 4, 22], key: 0xffc890, keyI: 0.7, hemiI: 0.15, hemiSky: 0x605040, hemiGround: 0x0a0806, fillC: 0x2a3550, fillI: 0.25, rimC: 0x8090c0, rimI: 0.7, ground: null, env: 0.06 },
};
// Daytime / lively presets (same fields as NIGHT): for the normal, non-horror versions of sets and props.
export const DAY = {
  sunny: { sky: ['#4f8fd8', '#9cc6ee', '#e4eef6'], fog: [0xc6d8ea, 40, 260], key: 0xfff1d6, keyI: 2.6, hemiI: 1.1, hemiSky: 0xbcd8ff, hemiGround: 0x6a5a40, fillC: 0xa8c4ff, fillI: 0.5, rimC: 0xfff0d0, rimI: 0.6, ground: 0x6b8a4a, env: 0.6, keyPos: [8, 14, 6] },
  golden: { sky: ['#5a7cc0', '#f0b878', '#ffe0b0'], fog: [0xf0c898, 30, 200], key: 0xffc888, keyI: 2.4, hemiI: 0.9, hemiSky: 0xffd8b0, hemiGround: 0x5a4030, fillC: 0x8098d0, fillI: 0.45, rimC: 0xffd090, rimI: 1.0, ground: 0x7a7040, env: 0.5, keyPos: [-12, 6, -4] },
  snow: { sky: ['#6aa0e0', '#b8d6f2', '#f2f6fa'], fog: [0xe4eef8, 30, 220], key: 0xfff6ea, keyI: 2.4, hemiI: 1.3, hemiSky: 0xd0e4ff, hemiGround: 0xb8c4d0, fillC: 0xb0c8f0, fillI: 0.6, rimC: 0xffffff, rimI: 0.5, ground: 0xe8eef4, env: 0.7, keyPos: [6, 12, 8] },
  overcast: { sky: ['#8a96a4', '#b4bcc4', '#d0d4d8'], fog: [0xb8bec6, 20, 160], key: 0xf0f0f0, keyI: 1.4, hemiI: 1.2, hemiSky: 0xd0d8e0, hemiGround: 0x5a5a50, fillC: 0xc0c8d0, fillI: 0.5, rimC: 0xffffff, rimI: 0.3, ground: 0x606a50, env: 0.45 },
  interior: { sky: ['#e8e0d4', '#f6efe4'], fog: [0xf0e6d8, 14, 60], key: 0xfff0dc, keyI: 1.8, hemiI: 1.0, hemiSky: 0xfff6ea, hemiGround: 0x8a7a66, fillC: 0xd8e4ff, fillI: 0.6, rimC: 0xfff4e0, rimI: 0.4, ground: null, env: 0.5 },
};
// default post grades per mood (item.post)
export const GRADE = {
  sunny: { tint: [1.02, 1.0, 0.97], saturation: 1.08, contrast: 1.04, bloom: 0.35, vignette: 0.15, grain: 0.02 },
  golden: { tint: [1.08, 0.99, 0.9], saturation: 1.05, contrast: 1.05, bloom: 0.5, vignette: 0.2, grain: 0.02 },
  snow: { tint: [0.98, 1.0, 1.04], saturation: 1.0, contrast: 1.03, bloom: 0.4, vignette: 0.15, grain: 0.02 },
  overcast: { tint: [1.0, 1.0, 1.01], saturation: 0.9, contrast: 1.0, bloom: 0.25, vignette: 0.2, grain: 0.02 },
  interiorDay: { tint: [1.04, 1.0, 0.95], saturation: 1.02, contrast: 1.03, bloom: 0.4, vignette: 0.2, grain: 0.02 },
  moon: { tint: [0.9, 0.97, 1.12], saturation: 0.8, contrast: 1.12, lift: [0.0, 0.006, 0.018], bloom: 0.9 },
  sodium: { tint: [1.12, 0.98, 0.84], saturation: 0.85, contrast: 1.1, bloom: 0.9 },
  red: { tint: [1.2, 0.85, 0.82], saturation: 0.9, contrast: 1.15, bloom: 1.0 },
  dawn: { tint: [1.0, 0.98, 0.96], saturation: 0.75, contrast: 1.05, bloom: 0.5, vignette: 0.35 },
  interior: { tint: [1.08, 1.0, 0.9], saturation: 0.85, contrast: 1.12, bloom: 0.8, vignette: 0.55 },
};
