// Shared kit for the "sets" pack: world-UV boxes (textures tile in metres and line up across wall pieces), wall-with-holes builder, decay re-skinning of toy props,
// night sky dome (stars, drifting cloud, moon, lightning flash), sodium street lamp (cone + halo + light pool + wet-road glint + moths), light pools, gable roofs.
import * as THREE from 'three';
import { surface, lightCone, halo, fogCards, fbm, noise2 } from '../shaders.js';
import { rng, shade } from '/lib/util.js';
import { flicker } from '../fx/flicker.js';
import { moths } from '../fx/moths.js';
export const TAU = Math.PI * 2;
export const MOON_DIR = [-0.3, 0.52, 0.8];   // direction TOWARD the moon (the key light + the sky-dome moon agree)
export const S = (kind, o = {}) => surface(kind, o);

// ---------------------------------------------------------------- geometry with metric UVs
// Box whose UVs are world-metric: (coordinate along the face)/tile, using centre c so neighbouring pieces line up.
export function wbox(w, h, d, tile = 2, c = [0, 0, 0], off = [0, 0], swap = false) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const f = Math.floor(i / 4), x = p.getX(i) + c[0], y = p.getY(i) + c[1], z = p.getZ(i) + c[2];
    let u, v; if (f < 2) { u = z; v = y; } else if (f < 4) { u = x; v = z; } else { u = x; v = y; }
    if (swap) { const q = u; u = v; v = q; }
    uv.setXY(i, u / tile + off[0], v / tile + off[1]);
  }
  return g;
}
export function wplane(w, d, tile = 3, c = [0, 0]) {   // horizontal plane (y up), metric uv
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + c[0]) / tile, -(p.getZ(i) + c[1]) / tile); return g;
}
export function vplane(w, h, tile = 3, c = [0, 0, 0], axis = 'z') {  // vertical plane facing +z (axis 'z') or +x (axis 'x'), metric uv
  const g = new THREE.PlaneGeometry(w, h); if (axis === 'x') g.rotateY(Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = axis === 'x' ? p.getZ(i) + c[2] : p.getX(i) + c[0]; uv.setXY(i, u / tile, (p.getY(i) + c[1]) / tile); } return g;
}
// plain mesh helper. pos = centre.
export function M(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]);
  if (o.scale) { if (Array.isArray(o.scale)) m.scale.set(...o.scale); else m.scale.setScalar(o.scale); }
  m.castShadow = o.cast ?? false; m.receiveShadow = o.recv ?? true; if (parent) parent.add(m); return m;
}
// box at centre pos with world-metric uvs
export function B(parent, size, pos, mat, o = {}) {
  const m = M(parent, wbox(size[0], size[1], size[2], o.tile ?? 2, pos, o.off ?? [0, 0]), mat, pos, o.rot ?? [0, 0, 0], { cast: o.cast ?? true, recv: o.recv ?? true });
  return m;
}
export function cylM(parent, r0, r1, h, seg, mat, pos, o = {}) { return M(parent, new THREE.CylinderGeometry(r0, r1, h, seg), mat, pos, o.rot ?? [0, 0, 0], { cast: o.cast ?? true, recv: true }); }
export function sphM(parent, r, mat, pos, o = {}) { return M(parent, new THREE.SphereGeometry(r, o.w ?? 14, o.h ?? 10), mat, pos, [0, 0, 0], { cast: o.cast ?? false, recv: true, scale: o.scale }); }

// Wall run with rectangular holes. axis 'x': runs along x at z=c (thickness t, big faces +z=A / -z=B); axis 'z': runs along z at x=c (A = +x face, B = -x face).
// holes: [{ u0, u1, v0, v1 }] in run-coordinate (x or z) and height. Returns the group.
export function wall(parent, { axis = 'x', c = 0, from, to, y0 = 0, y1 = 2.6, t = 0.15, holes = [], A, B: Bm, trim, tile = 2.5, cast = true, swap = false }) {
  const g = new THREE.Group(); parent.add(g);
  const mats = axis === 'x' ? [trim, trim, trim, trim, A, Bm] : [A, Bm, trim, trim, trim, trim];
  const lo = Math.min(from, to), hi = Math.max(from, to), hs = [...holes].sort((a, b) => a.u0 - b.u0);
  const piece = (u0, u1, v0, v1) => { if (u1 - u0 < 0.002 || v1 - v0 < 0.002) return; const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, pos = axis === 'x' ? [uc, vc, c] : [c, vc, uc], size = axis === 'x' ? [u1 - u0, v1 - v0, t] : [t, v1 - v0, u1 - u0];
    const m = M(g, wbox(size[0], size[1], size[2], tile, pos, [0, 0], swap), mats, pos, [0, 0, 0], { cast, recv: true }); };
  let u = lo; for (const h of hs) { piece(u, h.u0, y0, y1); piece(h.u0, h.u1, y0, h.v0); piece(h.u0, h.u1, h.v1, y1); u = h.u1; } piece(u, hi, y0, y1);
  return g;
}
// architrave (trim frame) around a hole on both sides of a wall. axis as in wall(). dep = how far it sticks out of each face
export function architrave(parent, { axis = 'x', c = 0, t = 0.15, u0, u1, v0, v1, w = 0.07, dep = 0.025, mat, sill = false, sillMat = null }) {
  const bar = (a0, a1, b0, b1) => { for (const s of [-1, 1]) { const uc = (a0 + a1) / 2, vc = (b0 + b1) / 2, off = s * (t / 2 + dep / 2 - 0.005), pos = axis === 'x' ? [uc, vc, c + off] : [c + off, vc, uc], size = axis === 'x' ? [a1 - a0, b1 - b0, dep] : [dep, b1 - b0, a1 - a0];
    M(parent, wbox(size[0], size[1], size[2], 1.5, pos), mat, pos, [0, 0, 0], { cast: false, recv: true }); } };
  bar(u0 - w, u0, v0, v1 + w); bar(u1, u1 + w, v0, v1 + w); bar(u0 - w, u1 + w, v1, v1 + w); if (v0 > 0.05 || sill) bar(u0 - w, u1 + w, v0 - w, v0);
  if (sill) for (const s of [-1, 1]) { const uc = (u0 + u1) / 2, pos = axis === 'x' ? [uc, v0 - 0.03, c + s * (t / 2 + 0.05)] : [c + s * (t / 2 + 0.05), v0 - 0.03, uc], size = axis === 'x' ? [u1 - u0 + 0.2, 0.05, 0.14] : [0.14, 0.05, u1 - u0 + 0.2];
    M(parent, wbox(size[0], size[1], size[2], 1.5, pos), sillMat ?? mat, pos, [0, 0, 0], { cast: false, recv: true }); }
}

// ---------------------------------------------------------------- decay: re-skin toy props for the night / horror look (clones materials, never touches the originals)
const _dec = new Map();
export function decay(obj, o = {}) {
  const { dark = 0.5, desat = 0.45, tint = 0x6a665c, tintK = 0.2, rough = 0.85, keepEmissive = true } = o, key = JSON.stringify(o), tc = new THREE.Color(tint);
  const conv = (m) => {
    if (!m || !m.isMaterial || m.isShaderMaterial || m.isMeshBasicMaterial || m.isSpriteMaterial) return m;
    const k = m.uuid + key; if (_dec.has(k)) return _dec.get(k);
    const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
    if (c.color && !(c.transparent && c.opacity < 0.7)) { const l = (c.color.r * 0.3 + c.color.g * 0.59 + c.color.b * 0.11); c.color.lerp(new THREE.Color(l, l, l), desat).lerp(tc, tintK).multiplyScalar(dark); }
    if (c.roughness !== undefined && !(c.metalness > 0.5)) c.roughness = Math.max(c.roughness, rough);
    if (!keepEmissive && c.emissive) c.emissive.set(0);
    _dec.set(k, c); return c;
  };
  obj.traverse((n) => { if (n.material) n.material = Array.isArray(n.material) ? n.material.map(conv) : conv(n.material); });
  return obj;
}
export function castAll(obj, c = true, r = true) { obj.traverse((n) => { if (n.isMesh || n.isInstancedMesh) { if (!n.userData.noShadow) n.castShadow = c; n.receiveShadow = r; } }); return obj; }
// collect update fns of everything under g
export function updatesOf(g) { const l = []; g.traverse((o) => { if (o.userData && typeof o.userData.update === 'function' && !l.includes(o.userData.update)) l.push(o.userData.update); }); return l; }
export function place(obj, x, y, z, ry = 0, s = 1) { obj.position.set(x, y, z); obj.rotation.y = ry; if (s !== 1) obj.scale.setScalar(s); return obj; }

// ---------------------------------------------------------------- night sky dome
// Gradient + stars + drifting cloud banks lit by the moon + moon disc/halo + lightning flash. radius 900 (camera far must be > 900; default 2000 ok). Follows the camera in update.
export function nightSky(o = {}) {
  const { top = 0x04060e, mid = 0x101a30, horizon = 0x1d2a45, moonDir = [-0.45, 0.62, 0.65], moonColor = 0xbcd0ff, stars = 1, cloud = 0.55, haze = 0x2a3858, moonSize = 1 } = o;
  const md = new THREE.Vector3(...moonDir).normalize();
  const U = { uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uHor: { value: new THREE.Color(horizon) }, uMoon: { value: md }, uMoonC: { value: new THREE.Color(moonColor) }, uT: { value: 0 }, uFlash: { value: 0 }, uStars: { value: stars }, uCloud: { value: cloud }, uMS: { value: moonSize }, uHaze: { value: new THREE.Color(haze) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uMoon, uMoonC, uHaze; uniform float uT, uFlash, uStars, uCloud, uMS; varying vec3 vD;
      float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.28, h)); col = mix(col, uTop, smoothstep(0.25, 0.95, h)); col = mix(uHor * 0.5, col, smoothstep(-0.35, 0.0, h));
        float md = max(dot(d, uMoon), 0.0);
        vec3 sp = d * 160.0; vec3 cell = floor(sp); float hh = h31(cell); vec3 fp = fract(sp) - 0.5; float st = step(0.965, hh) * smoothstep(0.35, 0.0, length(fp)) * (0.55 + 0.45 * sin(uT * (1.5 + hh * 3.0) + hh * 60.0));
        col += vec3(0.8, 0.88, 1.0) * st * uStars * smoothstep(0.02, 0.3, h) * 1.4;
        vec2 cp = d.xz / (h + 0.35) * 1.3 + vec2(uT * 0.006, uT * 0.002); float cl = smoothstep(0.42, 0.78, fb(cp * 1.6)) * smoothstep(0.0, 0.2, h) * uCloud;
        vec3 cc = mix(uHaze * 0.55, uMoonC * 0.55, pow(md, 3.0)); col = mix(col, cc, cl * 0.75);
        float disc = smoothstep(0.99965 - 0.00018 * uMS, 0.9998, md * 1.0 + 0.0) ; col += uMoonC * (disc * 7.0 * (1.0 - cl * 0.85) + pow(md, 260.0) * 0.55 + pow(md, 28.0) * 0.12 + pow(md, 6.0) * 0.03);
        col += vec3(0.55, 0.68, 1.0) * uFlash * (0.4 + 0.9 * smoothstep(-0.1, 0.6, h) + cl * 1.5);
        gl_FragColor = vec4(col, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), m); mesh.renderOrder = -10; mesh.frustumCulled = false;
  mesh.userData.update = (t, cam) => { U.uT.value = t; if (cam) mesh.position.copy(cam.position); };
  mesh.userData.setFlash = (k) => { U.uFlash.value = k; }; mesh.userData.uniforms = U; mesh.userData.moonDir = md;
  return mesh;
}

// ---------------------------------------------------------------- light pools / glints (cheap fake lighting for lamps that have no real light)
let _poolTex = null;
function poolTex() { if (_poolTex) return _poolTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.55)'); r.addColorStop(0.65, 'rgba(255,255,255,0.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); _poolTex = new THREE.CanvasTexture(c); return _poolTex; }
export function lightPool(color = 0xffa850, r = 3, k = 0.5, y = 0.02) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: poolTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2; m.userData.base = k; return m;
}
// elongated glint on wet ground that points toward the camera (reflection of a lamp). Origin at the lamp foot.
let _glintTex = null;
function glintTex() { if (_glintTex) return _glintTex; const w = 32, h = 128, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / (w - 1) * 2 - 1, v = y / (h - 1); const a = Math.exp(-u * u * 3.5) * (1 - v) ** 1.4 * (0.75 + 0.25 * Math.sin(v * 40 + u * 4)); const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.max(0, a) * 255; }
  g.putImageData(img, 0, 0); _glintTex = new THREE.CanvasTexture(c); return _glintTex; }
export function glint(color = 0xffa850, len = 4, wd = 0.7, k = 0.5) {
  const g = new THREE.PlaneGeometry(wd, len); g.rotateX(-Math.PI / 2); g.translate(0, 0, len / 2);   // quad from origin extending +z
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: glintTex(), color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.position.y = 0.025; m.renderOrder = 3; m.userData.base = k; return m;
}

// ---------------------------------------------------------------- sodium street lamp (own look: dark painted iron, sodium lamp, cone, halo, pool, glint, moths)
// opts: { h, arm, color, light: PointLight intensity or 0 (glow only), seed, flick, dir: arm direction angle (0 = +z toward the road)}
export function sodiumLamp(o = {}) {
  const { h = 5.4, arm = 1.3, color = 0xffa24a, light = 0, seed = 1, dir = 0, flick = 1, moth = true, coneI = 0.5, pool = 1, glints = true, radius = 3.2, rad = 0.07 } = o;
  const g = new THREE.Group(), iron = S('rust', { color: 0x2e3338, repeat: [1, 3], size: 128 }), dark = S('wetMetal', { color: 0x3a3f46, repeat: [1, 1], size: 128 });
  M(g, new THREE.CylinderGeometry(rad * 1.9, rad * 2.3, 0.5, 10), iron, [0, 0.25, 0], [0, 0, 0], { cast: true });     // base collar
  M(g, new THREE.CylinderGeometry(rad * 0.9, rad * 1.5, h, 10), iron, [0, h / 2, 0], [0, 0, 0], { cast: true });      // pole
  const A = new THREE.Group(); A.rotation.y = dir; g.add(A);
  M(A, new THREE.CylinderGeometry(0.035, 0.05, arm + 0.2, 8), iron, [0, h + 0.02, arm / 2 - 0.05], [Math.PI / 2 - 0.15, 0, 0], { cast: true });      // arm
  M(A, new THREE.TorusGeometry(0.28, 0.04, 6, 10, Math.PI / 2), iron, [0, h - 0.24, 0.0], [0, Math.PI / 2, 0]);     // bracket
  const head = new THREE.Group(); head.position.set(0, h + 0.1, arm); A.add(head);
  M(head, new THREE.CylinderGeometry(0.12, 0.34, 0.2, 10, 1, false, 0, TAU), dark, [0, 0.05, 0], [0, 0, 0], { cast: true });       // hood
  M(head, new THREE.SphereGeometry(0.1, 8, 6, 0, TAU, 0, Math.PI / 2), dark, [0, 0.15, 0]);
  const bulbM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: 3.5, toneMapped: false }); M(head, new THREE.CylinderGeometry(0.2, 0.26, 0.05, 10), bulbM, [0, -0.07, 0]);
  const hl = halo(color, 2.4, 0.9); hl.position.set(0, -0.1, 0); head.add(hl);
  const hl2 = halo(color, 0.55, 2.2); hl2.position.set(0, -0.08, 0); head.add(hl2);
  const cone = lightCone({ length: h + 0.2, radius: radius * 0.85, color, intensity: coneI, apex: 0.2, dust: 0.6 }); cone.position.set(0, -0.08, 0); head.add(cone);
  let pl = null; if (light > 0) { pl = new THREE.PointLight(color, light, 22, 1.7); pl.position.set(0, -0.35, 0); head.add(pl); }
  const hx = Math.sin(dir) * arm, hz = Math.cos(dir) * arm;
  const pool_ = lightPool(color, radius * 1.15, 0.5 * pool); pool_.position.set(hx, 0.02, hz); g.add(pool_);
  let gl = null; if (glints) { gl = glint(color, 3.6, 0.9, 0.45); gl.position.set(hx, 0.025, hz); g.add(gl); }
  if (moth) { const mo = moths({ count: 9, radius: 0.5, seed: seed + 3 }); mo.position.set(0, -0.15, 0); head.add(mo); g.userData.moths = mo; }
  g.userData.headPos = new THREE.Vector3(hx, h + 0.0, hz); g.userData.light = pl; g.userData.head = head;
  g.userData.update = (t, cam) => {
    const f = flick ? flicker(t, { seed, rate: 7, depth: 0.12, drop: 0.045, dropRate: 3.1, dropLen: 0.35 }) : 1;
    bulbM.emissiveIntensity = 3.5 * f; hl.material.opacity = 0.5 + 0.5 * f; cone.material.uniforms.uK.value = coneI * f; cone.userData.update(t);
    pool_.material.opacity = 0.55 + 0.45 * f; if (pl) pl.intensity = light * f; if (gl) { gl.material.opacity = 0.5 + 0.5 * f; if (cam) gl.rotation.y = Math.atan2(cam.position.x - (g.position.x + hx), cam.position.z - (g.position.z + hz)) - g.rotation.y; }
    if (g.userData.moths) g.userData.moths.userData.update(t);
  };
  return g;
}

// ---------------------------------------------------------------- gable roof (ridge along x). z0 = front eave line (larger z), z1 = back eave line. y0 = wall top, rise = ridge above y0.
export function gableRoof({ x0, x1, z0, z1, y0, rise, over = 0.45, mat, gable, trimMat, t = 0.12, gableDepth = 0.25 }) {
  const g = new THREE.Group(), zr = (z0 + z1) / 2, hz = Math.abs(z0 - zr), D = hz + over, w = (x1 - x0) + over * 2, cx = (x0 + x1) / 2;
  const eaveY = y0 - rise * over / hz, ridgeY = y0 + rise, dy = ridgeY - eaveY, L = Math.hypot(D, dy), a = Math.atan2(dy, D);
  for (const s of [1, -1]) {
    const slab = M(g, wbox(w, t, L + 0.04, 1.2, [0, 0, 0], [s * 0.37, 0]), mat, [cx, (eaveY + ridgeY) / 2 + Math.cos(a) * t / 2, zr + s * D / 2 + Math.sin(a) * t / 2 * s], [s * a, 0, 0], { cast: true });
    // fascia board along the eave
    M(g, wbox(w, 0.16, 0.05, 1, [0, 0, 0]), trimMat ?? mat, [cx, eaveY - 0.02, zr + s * D], [0, 0, 0], { cast: true });
  }
  M(g, wbox(w + 0.04, 0.12, 0.36, 1, [0, 0, 0]), trimMat ?? mat, [cx, ridgeY + 0.03, zr], [0, 0, 0], { cast: true });
  const shp = new THREE.Shape(); shp.moveTo(-hz, 0); shp.lineTo(hz, 0); shp.lineTo(0, rise); shp.closePath();
  for (const sx of [x0, x1 - gableDepth]) { const eg = new THREE.ExtrudeGeometry(shp, { depth: gableDepth, bevelEnabled: false }); const p = eg.attributes.position, uv = eg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 2.5, p.getY(i) / 2.5);
    const m = new THREE.Mesh(eg, gable); m.rotation.y = Math.PI / 2; m.position.set(sx, y0, zr); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}


// ---------------------------------------------------------------- custom procedural textures (my own; the shared kit has no grass / wallpaper / curtain)
export function ptex(size, fn, { srgb = true, repeat = null, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const r = fn(x / size, y / size, x, y); const i = (y * size + x) * 4; img.data[i] = r[0]; img.data[i + 1] = r[1]; img.data[i + 2] = r[2]; img.data[i + 3] = r[3] ?? 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(...repeat); return t;
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hx = (h) => { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; };   // linear->(approx) use sRGB hex directly
const hs = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const _cm = new Map();
function cached(k, f) { if (!_cm.has(k)) _cm.set(k, f()); return _cm.get(k); }
// ground cover textures tile metric 4 m: kind grass | dirt | gravel | leaves
export function groundMat(kind = 'grass', o = {}) {
  return cached('gm' + kind + JSON.stringify(o), () => {
    const P = 8, base = hs(o.base ?? (kind === 'grass' ? 0x1f3320 : kind === 'dirt' ? 0x3a2c20 : kind === 'gravel' ? 0x4a4944 : 0x2a2418)), lite = hs(o.lite ?? (kind === 'grass' ? 0x3e5a30 : kind === 'dirt' ? 0x5c4733 : kind === 'gravel' ? 0x7b7a74 : 0x5a4224)), dry = hs(o.dry ?? 0x56532c);
    const H = new Float32Array(128 * 128);
    const map = ptex(o.size ?? 256, (u, v) => { const n = fbm(u * P, v * P, 3, 5, P), fine = noise2(u * 96, v * 96, 5, 96), streak = noise2(u * 140, v * 24, 9, 140), patch = fbm(u * 3, v * 3, 11, 3, 3);
      let c;
      if (kind === 'grass') { c = mixc(base, lite, Math.min(1, n * 0.9 + streak * 0.5 * (fine * 0.7 + 0.3))); c = mixc(c, dry, Math.max(0, patch - 0.55) * 1.5); }
      else if (kind === 'gravel') { c = mixc(base, lite, fine * 0.75 + n * 0.3); }
      else if (kind === 'leaves') { c = mixc(base, lite, fine * 0.8 + n * 0.4); if (noise2(u * 40, v * 40, 3, 40) > 0.78) c = mixc(c, hs(0x7a4a1c), 0.7); }
      else c = mixc(base, lite, n * 0.8 + fine * 0.3);
      return [c[0], c[1], c[2]]; }, { repeat: null });
    const m = new THREE.MeshStandardMaterial({ map, roughness: kind === 'gravel' ? 0.95 : 0.98, metalness: 0, color: 0xffffff });
    m.userData.tile = o.tile ?? 4; return m;
  });
}
// wallpaper: vertical stripes + small motif + damp stains from the ceiling. o: { base, stripe, motif, stain }
export function paperMat(o = {}) {
  return cached('pm' + JSON.stringify(o), () => {
    const b = hs(o.base ?? 0x6a5d46), s2 = hs(o.stripe ?? 0x55493a), mo = hs(o.motif ?? 0x8c7a56), st = hs(o.stain ?? 0x2a2218);
    const map = ptex(256, (u, v) => { const sx = (u * 8) % 1, band = sx < 0.5 ? 0 : 1, mx = (u * 8) % 1, my = (v * 8) % 1, d = Math.abs(mx - 0.25) + Math.abs(my - 0.5), motif = band === 0 && d < 0.17 ? 1 : 0;
      const n = fbm(u * 6, v * 6, 4, 4, 6), damp = Math.max(0, fbm(u * 2, v * 1.2, 8, 4, 2) - 0.56) * 3 * (0.4 + 0.6 * (1 - v)), fine = noise2(u * 120, v * 120, 3, 120);
      let c = mixc(b, s2, band * 0.65); c = mixc(c, mo, motif * 0.5); c = mixc(c, b, 0.0); c = mixc(c, st, Math.min(0.75, damp)); const k = 0.82 + n * 0.3 + (fine - 0.5) * 0.12; return [c[0] * k, c[1] * k, c[2] * k]; });
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, color: 0xffffff }); return m;
  });
}
// painted plaster wall / ceiling: soft mottling, fine speckle, vertical damp streaks hanging from the top (v up), ceilings get a ringed water stain.
// o: { base, dark, stain, ceiling:false, grime:0.5 }
export function paintMat(o = {}) {
  return cached('pt' + JSON.stringify(o), () => {
    const b = hs(o.base ?? 0xb8b0a0), d = hs(o.dark ?? 0x8a8272), st = hs(o.stain ?? 0x4a4030), grime = o.grime ?? 0.5, ceil = !!o.ceiling;
    const map = ptex(256, (u, v) => {
      const n = fbm(u * 4, v * 4, 31, 4, 4), fine = noise2(u * 160, v * 160, 7, 160), blot = fbm(u * 2, v * 2, 41, 3, 2);
      let c = mixc(d, b, 0.55 + (n - 0.5) * 0.9); c = mixc(c, [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8], Math.max(0, blot - 0.55) * 1.4);
      let s = 0;
      if (ceil) { const dx = u - 0.35, dy = v - 0.6, r = Math.hypot(dx * 1.0, dy * 1.2) + (fbm(u * 6, v * 6, 5, 3, 6) - 0.5) * 0.12; s = (r < 0.2 ? 0.28 : 0) + (Math.abs(r - 0.2) < 0.012 ? 0.45 : 0); }
      else { const sk = noise2(u * 26, v * 1.4, 9, 26), top = Math.pow(v, 2.2); s = Math.max(0, sk - 0.52) * 2.2 * top + Math.max(0, fbm(u * 3, v * 1.5, 12, 4, 3) - 0.6) * 1.2 * (0.3 + top); }
      c = mixc(c, st, Math.min(0.7, s * grime)); const k = 0.94 + (fine - 0.5) * 0.12; return [c[0] * k, c[1] * k, c[2] * k];
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.93, color: 0xffffff });
  });
}
// curtain / lit window texture: kind 'lit' (warm light through a curtain), 'tv' (blue), 'dim' (nightlight), 'dark' (nothing). Used as emissiveMap on a pane.
export function windowTex(kind = 'lit', seed = 1) {
  return cached('wt' + kind + seed, () => ptex(128, (u, v) => {
    const fold = 0.82 + 0.18 * Math.sin(u * 30 + seed), n = fbm(u * 5, v * 5, seed, 3, 5); let k = fold * (0.7 + 0.5 * n) * (0.55 + 0.45 * v);
    const bar = (Math.abs(u - 0.5) < 0.012 || Math.abs(v - 0.5) < 0.012 || u < 0.03 || u > 0.97 || v < 0.03 || v > 0.97) ? 0.04 : 1;
    const base = kind === 'tv' ? [150, 190, 255] : kind === 'dim' ? [255, 150, 70] : [255, 196, 120]; const o = kind === 'dark' ? 0 : 1; k *= bar * o; return [base[0] * k, base[1] * k, base[2] * k]; }, { aniso: 1 }));
}
export function windowPane(w, h, kind = 'lit', { seed = 1, k = 1.5, color = null } = {}) {
  const dark = kind === 'dark';
  const m = dark ? new THREE.MeshStandardMaterial({ color: 0x080c14, roughness: 0.06, metalness: 0.6, envMapIntensity: 1 }) : new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: windowTex(kind, seed), emissiveIntensity: k, toneMapped: false, roughness: 0.5 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.userData.mat = m; return mesh;
}
// swaying blades: instanced thin tapered blades, vertex-shader sway (closed form in t). area [x0,z0,x1,z1], returns InstancedMesh with userData.update(t)
export function grassField({ area, count = 4000, h = 0.35, w = 0.035, color = 0x2c4a28, tip = 0x5a7a3c, seed = 5, y = 0, heightFn = null, avoid = null, sway = 1, lean = 0.25, wind = 1 }) {
  const r = rng(seed), [x0, z0, x1, z1] = area;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.7, 0.5, 0, w * 0.7, 0.5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, vertexColors: false }); const U = { value: 0 };
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = U; sh.uniforms.uSw = { value: sway }; sh.uniforms.uWd = { value: wind };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uSw, uWd; varying float vH;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = position.y; vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float ph = wp.x * 0.35 + wp.z * 0.22; float amt = position.y * position.y;
      float sc = length(instanceMatrix[1].xyz); transformed.x += (sin(uT * 1.6 * uWd + ph) * 0.5 + sin(uT * 0.7 * uWd + ph * 0.5 + wp.z * 0.1) * 0.5) * 0.35 * amt * uSw / max(sc, 0.2) * 0.5; transformed.z += cos(uT * 1.3 * uWd + ph * 1.3) * 0.12 * amt * uSw / max(sc, 0.2) * 0.5;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform float uT;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity ); diffuseColor.rgb *= mix(0.55, 1.35, vH);'); };
  const im = new THREE.InstancedMesh(g, m, count), d = new THREE.Object3D(), c = new THREE.Color(), c0 = new THREE.Color(color), c1 = new THREE.Color(tip); let n = 0;
  for (let i = 0; i < count * 3 && n < count; i++) { const x = x0 + (x1 - x0) * r(), z = z0 + (z1 - z0) * r(); if (avoid && avoid(x, z)) continue; const yy = (heightFn ? heightFn(x, z) : 0) + y;
    d.position.set(x, yy, z); d.rotation.set((r() - 0.5) * lean, r() * TAU, (r() - 0.5) * lean); const s = h * (0.55 + r() * 0.9); d.scale.set(1, s, 1); d.updateMatrix(); im.setMatrixAt(n, d.matrix); c.copy(c0).lerp(c1, r() * r()); im.setColorAt(n, c); n++; }
  im.count = n; im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.receiveShadow = true;
  im.userData.update = (t) => { U.value = t; }; return im;
}


// ---------------------------------------------------------------- custom PBR textures (colour + normal + roughness from one height/colour function). Cached by key.
export function pbr(key, size, fn, { rough = 0.9, normal = 1.2, metal = 0, color = 0xffffff, normalScale = 1 } = {}) {
  return cached('pbr' + key + size, () => {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
    const cc = mk(), cr = mk(), g1 = cc.getContext('2d'), g2 = cr.getContext('2d'), i1 = g1.createImageData(size, size), i2 = g2.createImageData(size, size), H = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const r = fn(x / size, y / size); const i = (y * size + x) * 4; H[y * size + x] = r.h; i1.data[i] = r.c[0]; i1.data[i + 1] = r.c[1]; i1.data[i + 2] = r.c[2]; i1.data[i + 3] = 255; const rv = Math.max(0, Math.min(1, r.r ?? rough)) * 255; i2.data[i] = i2.data[i + 1] = i2.data[i + 2] = rv; i2.data[i + 3] = 255; }
    g1.putImageData(i1, 0, 0); g2.putImageData(i2, 0, 0);
    const cn = mk(), g3 = cn.getContext('2d'), i3 = g3.createImageData(size, size), at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)], st = normal * size / 64;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * st, dy = (at(x, y + 1) - at(x, y - 1)) * st, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4; i3.data[i] = (-dx / l * 0.5 + 0.5) * 255; i3.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; i3.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; i3.data[i + 3] = 255; }
    g3.putImageData(i3, 0, 0);
    const T = (c, s) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
    return new THREE.MeshStandardMaterial({ map: T(cc, true), roughnessMap: T(cr, false), normalMap: T(cn, false), roughness: 1, metalness: metal, color, normalScale: new THREE.Vector2(normalScale, normalScale) });
  });
}
const hashI = (a, b = 0, s = 0) => { let h = (a * 374761393 + b * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// horizontal clapboard (use with wbox swap=false: u along x, v up). tile 2.0 m => 10 boards of 0.2 m. o: { base, shadow, wear (0..1 peeling) }
export function sidingMat(o = {}) {
  const base = hs(o.base ?? 0x9aa7a2), under = hs(o.under ?? 0x4a4a46), wear = o.wear ?? 0.5, stain = hs(o.stain ?? 0x1c2420);
  return pbr('siding' + JSON.stringify(o), 256, (u, v) => {
    const B = 10, bv = v * B, row = Math.floor(bv), f = bv - row, tone = 0.88 + hashI(row, 3) * 0.2, grain = noise2(u * 14 + row * 3.1, bv * 0.7, 5, 14) * 0.5 + noise2(u * 90, row * 5.0 + 1, 7, 90) * 0.5, big = fbm(u * 4, v * 4, 9, 4, 4);
    const lap = f < 0.1 ? f / 0.1 : 1, bevel = f > 0.88 ? 1 - (f - 0.88) / 0.12 * 0.0 : 1, shadow = f < 0.07 ? 0.25 : 1, peel = Math.max(0, big - (0.62 - 0.25 * wear)) * 5, streak = noise2(u * 30, v * 1.5, 3, 30) * Math.max(0, 0.7 - f) * 0.5;
    let c = [base[0] * tone * (0.9 + grain * 0.2), base[1] * tone * (0.9 + grain * 0.2), base[2] * tone * (0.9 + grain * 0.2)]; c = mixc(c, under, Math.min(1, peel) * 0.7); c = mixc(c, stain, Math.min(0.55, streak + Math.max(0, fbm(u * 2, v * 2, 21, 3, 2) - 0.6) * 1.2));
    const k = shadow * (0.6 + 0.4 * lap); return { c: [c[0] * k, c[1] * k, c[2] * k], h: (f < 0.07 ? 0 : 0.3 + 0.5 * f) + grain * 0.1 - Math.min(1, peel) * 0.1, r: 0.8 + peel * 0.1 };
  }, { normal: 2.2 });
}
// floorboards along v (z): tile 2.4 m, 16 boards 0.15 m wide. o: { base, dark }
export function floorMat(o = {}) {
  const lo = hs(o.dark ?? 0x2a180c), hi = hs(o.base ?? 0x8a6440), wornc = hs(o.worn ?? 0xb09068);
  return pbr('floor' + JSON.stringify(o), 512, (u, v) => {
    const N = 16, bu = u * N, idx = Math.floor(bu), f = bu - idx, tint = 0.55 + hashI(idx, 1) * 0.55, off = hashI(idx, 2), L = 2, bv = v * L + off, seg = Math.floor(bv), sf = bv - seg, tint2 = 0.85 + hashI(idx, seg, 4) * 0.3;
    const grain = noise2(u * N * 6 + idx * 7, v * 4, 3, N * 6) * 0.6 + noise2(u * 200, v * 10, 6, 200) * 0.4, gap = f < 0.05 || f > 0.97 || sf < 0.01, wear = Math.max(0, fbm(u * 3, v * 3, 8, 3, 3) - 0.5) * 2;
    let c = mixc(lo, hi, Math.min(1, tint * tint2 * (0.75 + grain * 0.5))); c = mixc(c, wornc, wear * 0.25); if (gap) c = [8, 6, 4];
    return { c, h: gap ? 0 : 0.6 + grain * 0.2, r: gap ? 1 : 0.55 + wear * 0.3 + (1 - grain) * 0.1 };
  }, { normal: 1.6 });
}
// roof shingles: tile 1.2 m, 6 rows; o: { base }
export function shingleMat(o = {}) {
  const base = hs(o.base ?? 0x30353d), moss = hs(0x1c2a1c);
  return pbr('shingle' + JSON.stringify(o), 256, (u, v) => {
    const R = 6, rv = v * R, row = Math.floor(rv), f = rv - row, tabs = 6, tu = u * tabs + (row % 2) * 0.5, tab = Math.floor(tu), tf = tu - tab, tone = 0.65 + hashI(tab, row, 3) * 0.7, edge = tf < 0.05 || f < 0.1, m = Math.max(0, fbm(u * 3, v * 3, 4, 3, 3) - 0.55) * 2.5;
    let c = mixc([base[0] * tone, base[1] * tone, base[2] * tone], moss, Math.min(0.8, m)); const k = edge ? 0.35 : 1; return { c: [c[0] * k, c[1] * k, c[2] * k], h: edge ? 0 : 0.4 + f * 0.5, r: 0.9 };
  }, { normal: 2.0 });
}


// small rounded cobbles: domed stones (about 0.2 m across at tile 1.6 m), thin dark joints, matte damp finish. o: { base, lite, tile (metres per texture) }
export function cobbleMat(o = {}) {
  const lo = hs(o.base ?? 0x3a3c40), hi = hs(o.lite ?? 0x7a7c80), P = 8;
  const m = pbr('cobble' + JSON.stringify(o), 256, (u, v) => {
    const x = u * P, y = v * P, ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9, cid = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, wx = ((cx % P) + P) % P, wy = ((cy % P) + P) % P, px = cx + 0.15 + hashI(wx, wy, 1) * 0.7, py = cy + 0.15 + hashI(wx, wy, 2) * 0.7, d = Math.hypot(px - x, py - y); if (d < f1) { f2 = f1; f1 = d; cid = wx * 31 + wy; } else if (d < f2) f2 = d; }
    const edge = f2 - f1, gap = edge < 0.07, dome = Math.min(1, edge / 0.45), tone = 0.55 + hashI(cid, 3, 5) * 0.6, warm = hashI(cid, 8, 9), n = fbm(u * 24, v * 24, 6, 3, 24);
    let c = mixc(lo, hi, Math.min(1, tone * (0.7 + n * 0.5))); c = mixc(c, [c[0] * 1.15, c[1] * 1.0, c[2] * 0.85], warm * 0.5); const k = gap ? 0.28 : 0.8 + dome * 0.35;
    return { c: [c[0] * k, c[1] * k, c[2] * k], h: gap ? 0 : 0.35 + dome * 0.6 + n * 0.1, r: gap ? 1 : 0.78 + n * 0.15 };
  }, { normal: 1.8 });
  return m;
}

// ---------------------------------------------------------------- DAY sky dome (normal mood): blue gradient, soft drifting cumulus, sun disc + glow. radius 900, follows the camera.
export const SUN_DIR = [0.42, 0.7, 0.58];   // direction TOWARD the sun (the key light and the sky dome agree)
export function daySky(o = {}) {
  const { top = 0x2f78d0, mid = 0x74b4ee, horizon = 0xd6e8f6, sunDir = SUN_DIR, sunColor = 0xfff2d0, cloud = 0.6, haze = 0xeaf2f8, golden = 0 } = o;
  const sd = new THREE.Vector3(...sunDir).normalize();
  const U = { uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uHor: { value: new THREE.Color(horizon) }, uSun: { value: sd }, uSunC: { value: new THREE.Color(sunColor) }, uT: { value: 0 }, uCloud: { value: cloud }, uHaze: { value: new THREE.Color(haze) }, uGold: { value: golden } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uSun, uSunC, uHaze; uniform float uT, uCloud, uGold; varying vec3 vD;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.3, h)); col = mix(col, uTop, smoothstep(0.25, 0.95, h)); col = mix(uHor * 0.92, col, smoothstep(-0.25, 0.0, h));
        float sd = max(dot(d, uSun), 0.0);
        col = mix(col, vec3(1.0, 0.72, 0.45), uGold * pow(1.0 - clamp(h, 0.0, 1.0), 3.0) * 0.7);
        vec2 cp = d.xz / (h + 0.3) * 1.2 + vec2(uT * 0.012, uT * 0.004); float n = fb(cp * 1.5), n2 = fb(cp * 1.5 + vec2(0.07, 0.05));
        float cl = smoothstep(0.5, 0.78, n) * smoothstep(0.0, 0.14, h) * uCloud; float lit = clamp(0.62 + (n2 - n) * 5.0 + pow(sd, 3.0) * 0.4, 0.55, 1.1);
        vec3 cc = mix(uHaze * 0.82, vec3(1.0), lit - 0.4); col = mix(col, cc, cl * 0.9);
        col += uSunC * (smoothstep(0.9993, 0.9997, sd) * 6.0 * (1.0 - cl) + pow(sd, 90.0) * 0.5 + pow(sd, 6.0) * 0.12);
        gl_FragColor = vec4(col, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), m); mesh.renderOrder = -10; mesh.frustumCulled = false;
  mesh.userData.update = (t, cam) => { U.uT.value = t; if (cam) mesh.position.copy(cam.position); }; mesh.userData.uniforms = U;
  return mesh;
}
// plain daytime street lamp (green-black iron, glass globe), unlit
export function dayLamp({ h = 4.2, color = 0x24332c, seed = 1 } = {}) {
  const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.5 });
  M(g, new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), iron, [0, 0.25, 0], [0, 0, 0], { cast: true }); M(g, new THREE.CylinderGeometry(0.05, 0.08, h, 10), iron, [0, h / 2, 0], [0, 0, 0], { cast: true });
  M(g, new THREE.CylinderGeometry(0.2, 0.08, 0.14, 10), iron, [0, h + 0.05, 0]); M(g, new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf8f4e8, roughness: 0.2, emissive: 0xfff2d0, emissiveIntensity: 0.25 }), [0, h + 0.3, 0]);
  M(g, new THREE.ConeGeometry(0.28, 0.18, 10), iron, [0, h + 0.58, 0]);
  return g;
}

export { surface, lightCone, halo, fogCards, rng, shade, flicker, fbm, noise2 };
