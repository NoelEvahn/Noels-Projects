// Local helper kit for the monsters_b pack (Timekeeper, Warden, Eye, Lantern). Not part of the shared kit.
//   mk(kind, opts)        cached textured material from shaders.procMaps with its own UV repeat (no texture regeneration per repeat)
//   bbox(w,h,d,r)         bevelled box with metre-scaled UVs (texture repeat = tiles per metre)
//   boxUV(geo, s)         triplanar-ish metre UVs for any geometry
//   gearGeo / gearTrain   extruded toothed gears + meshing trains (closed-form rotation)
//   rivets / chain        instanced rivets, instanced chain links along a path
//   steam                 rising soft puffs (closed-form), sprite based
//   hash1, puffTex, TAU
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { procMaps, fbm } from '../shaders.js';
import { rng, canvasTex } from '/lib/util.js';

export const TAU = Math.PI * 2;
export const hash1 = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const _m = new Map();
const METAL = { rust: 0.55, brass: 0.7, wetMetal: 0.7 };
export function mk(kind, o = {}) {
  const key = kind + JSON.stringify(o);
  if (_m.has(key)) return _m.get(key);
  const pm = procMaps(kind, { color: o.color, dark: o.dark, seed: o.seed, size: o.size, normal: o.normal, moss: o.moss, vein: o.vein, crackAmount: o.crackAmount, crackColor: o.crackColor, dirt: o.dirt, mortar: o.mortar, stain: o.stain, grout: o.grout });
  const rep = o.repeat ?? [1, 1];
  const cl = (t) => { const c = t.clone(); c.repeat.set(rep[0], rep[1]); c.needsUpdate = true; return c; };
  const base = { map: cl(pm.map), roughnessMap: cl(pm.roughnessMap), normalMap: cl(pm.normalMap), color: o.tint ?? 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? METAL[kind] ?? 0,
    normalScale: new THREE.Vector2(1, 1).multiplyScalar(o.normalScale ?? 1), emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1, side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent, opacity: o.opacity ?? 1 };
  const m = o.physical ? new THREE.MeshPhysicalMaterial({ ...base, ...o.physical }) : new THREE.MeshStandardMaterial(base);
  _m.set(key, m); return m;
}

export function boxUV(geo, s = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i) * s, p.getY(i) * s); else if (ay >= az) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s); else uv.setXY(i, p.getX(i) * s, p.getY(i) * s);
  }
  uv.needsUpdate = true; return geo;
}
export function bbox(w, h, d, r = 0.1, seg = 3) { r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3); return boxUV(new RoundedBoxGeometry(w, h, d, seg, r)); }
export function cylUV(rt, rb, h, seg = 24) { return boxUV(new THREE.CylinderGeometry(rt, rb, h, seg)); }

// parent, geo, mat, pos, rot, scale (same as util.add, shadows on)
export function put(parent, geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const m = new THREE.Mesh(geo, material); m.position.set(pos[0], pos[1], pos[2]); m.rotation.set(rot[0], rot[1], rot[2]);
  if (Array.isArray(scale)) m.scale.set(scale[0], scale[1], scale[2]); else m.scale.setScalar(scale);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}

// ---------------------------------------------------------------- gears
export function gearGeo(teeth = 16, rO = 1, rI = 0.85, thick = 0.2, o = {}) {
  const s = new THREE.Shape(), dA = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * dA, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    const pts = [P(a0, rI), P(a0 + dA * 0.13, rO), P(a0 + dA * 0.37, rO), P(a0 + dA * 0.5, rI)];
    pts.forEach(([x, y], j) => { if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y); });
  }
  s.closePath();
  const hole = o.hole ?? rO * 0.16, mkHole = (cx, cy, r) => { const p = new THREE.Path(); p.absarc(cx, cy, r, 0, TAU, true); return p; };
  if (hole > 0) s.holes.push(mkHole(0, 0, hole));
  const win = o.windows ?? (rI > 0.7 ? 5 : 0);
  if (win) { const rm = (hole + rI) * 0.5 + (o.windowShift ?? 0), rw = (rI - hole) * 0.28; for (let i = 0; i < win; i++) { const a = (i + 0.5) / win * TAU; s.holes.push(mkHole(Math.cos(a) * rm, Math.sin(a) * rm, rw)); } }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.12, bevelSize: thick * 0.1, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -thick / 2); return g;
}
// specs: [{ x, y, z, rp (pitch radius), parent: index|-1, w (root angular speed rad/s), thick, mat, tooth }]; module fixed so meshing gears share tooth size. Returns array of { mesh, update(t) }
export function gearTrain(group, specs, o = {}) {
  const pitch = o.pitch ?? 0.9, out = [];
  specs.forEach((sp, i) => {
    const n = Math.max(8, Math.round(TAU * sp.rp / pitch)), th = sp.tooth ?? 0.14 * Math.min(1.2, pitch / 0.9 + 0.4);
    const mesh = put(group, gearGeo(n, sp.rp + th, sp.rp - th * 1.15, sp.thick ?? 0.22, { windows: sp.windows, hole: sp.hole }), sp.mat, [sp.x, sp.y, sp.z ?? 0]);
    mesh.userData.n = n; out.push({ mesh, n, sp, tau: 0.25 * TAU / n });
  });
  out.forEach((g) => {
    const sp = g.sp;
    if (sp.parent === undefined || sp.parent < 0) { g.base = sp.a0 ?? 0; g.k = sp.w ?? 0.5; return; }
    const P = out[sp.parent], th = Math.atan2(sp.y - P.sp.y, sp.x - P.sp.x);   // direction parent -> this
    g.parent = P; g.base = th + Math.PI - g.tau - Math.PI / g.n;
    if (P.firstChild === undefined) { P.firstChild = th; if (P.sp.parent === undefined || P.sp.parent < 0) P.base = th - P.tau; }
  });
  const ang = (g, t) => (g.parent ? g.base - (g.parent.n / g.n) * (ang(g.parent, t) - g.parent.base) : g.base + g.k * t);
  const update = (t) => { for (const g of out) g.mesh.rotation.z = ang(g, t); };
  return { gears: out, update };
}

// ---------------------------------------------------------------- instanced bits
export function rivets(parent, pts, r, material, flat = 0.6) {
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), material, pts.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, flat);
  pts.forEach((p, i) => { const qq = p[3] ? new THREE.Quaternion().setFromEuler(new THREE.Euler(p[3][0], p[3][1], p[3][2])) : q; M.compose(new THREE.Vector3(p[0], p[1], p[2]), qq, s); im.setMatrixAt(i, M); });
  im.castShadow = true; parent.add(im); return im;
}
export function chain(points, o = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), link = o.link ?? 0.5, Rr = link * 0.34, step = Rr * 1.55;
  const n = Math.max(2, Math.floor(curve.getLength() / step));
  const geo = new THREE.TorusGeometry(Rr, o.r ?? 0.07, 6, 14); geo.scale(0.62, 1, 1);
  const im = new THREE.InstancedMesh(geo, o.mat ?? new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.8, roughness: 0.45 }), n), M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u), q = new THREE.Quaternion().setFromUnitVectors(up, tg);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(tg, (i % 2) * Math.PI / 2)); M.compose(p, q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M);
  }
  im.castShadow = true; return im;
}

// ---------------------------------------------------------------- soft puffs / steam
let _puff = null;
export function puffTex() {
  if (_puff) return _puff;
  const n = 128;
  _puff = canvasTex(n, n, (g) => {
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x / n - 0.5, dy = y / n - 0.5, r = Math.hypot(dx, dy) * 2, f = fbm(x / 20, y / 20, 11, 4);
      const a = Math.max(0, Math.min(1, (1 - r) * 1.5)) * Math.max(0, Math.min(1, f * 1.7 - 0.2)); const i = (y * n + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * a * 255;
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
  return _puff;
}
// steam({ count, seed, height, spread, size, color, opacity, speed, drift }) -> Group; .userData.update(t)
export function steam(o = {}) {
  const r = rng(o.seed ?? 3), g = new THREE.Group(), n = o.count ?? 12, H = o.height ?? 5, S = o.size ?? 1.5, sp = o.speed ?? 0.18, parts = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: puffTex(), color: o.color ?? 0xbfc4cc, transparent: true, opacity: 0, depthWrite: false, rotation: r() * 6.28, fog: true });
    const s = new THREE.Sprite(m); g.add(s); parts.push({ s, m, off: r(), v: sp * (0.7 + r() * 0.6), dx: (r() - 0.5) * (o.spread ?? 0.6), dz: (r() - 0.5) * (o.spread ?? 0.6), dr: (o.drift ?? 0.8) * (0.5 + r()), sz: S * (0.7 + r() * 0.6) });
  }
  g.userData.update = (t) => {
    for (const p of parts) {
      const u = (t * p.v + p.off) % 1;
      p.s.position.set(p.dx * u + p.dr * u * u, u * H, p.dz * u); p.s.scale.setScalar(p.sz * (0.35 + 1.6 * u)); p.m.opacity = Math.sin(Math.PI * Math.min(1, u * 1.1)) * (o.opacity ?? 0.35) * (1 - u * 0.4);
    }
  };
  g.userData.update(0); return g;
}

// tube with tapering radius along a curve of [x,y,z] points
export function taperTube(points, r0, r1, seg = 40, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const ring = Math.floor(i / (rad + 1)), u = ring / seg, cp = curve.getPointAt(Math.min(1, u));
    c.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(cp); pos.setXYZ(i, cp.x + c.x * (r0 + (r1 - r0) * u), cp.y + c.y * (r0 + (r1 - r0) * u), cp.z + c.z * (r0 + (r1 - r0) * u));
  }
  g.computeVertexNormals(); return g;
}
