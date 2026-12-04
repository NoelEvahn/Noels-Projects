// THE COLLECTOR: ~5 m tall. A hooded thing on eight long jointed chitin legs. Its coat is stitched from the things it took:
// kids' backpacks, shoes and jackets (instanced, bright faded colours). Inside the hood a pale face with too many eyes.
//
//   const c = makeCollector({ seed, detail: 'high'|'low' });  c.root, c.parts, c.pose(p), c.update(t), c.heightM (~5.1)
//   parts: root, rig (hub, pitch pivot), torso, head, armL, armR, foreL, foreR, handL, handR, legs[8] ({hip,femur,tibia}), legL (=front-left leg), legR (=front-right leg), eyes[]
//   pose keys: bob (hub height +-), dz (hub forward shift, feet stay put), pitch (whole body about the hub; -PI/2 = climbing a wall that is +Z of the root, head up, legs into the wall)
//     lean twist roll | hx (+ down) hy hz | aLf aLs aLe cL, aRf aRs aRe cR | spread (stance width k) | legs: [8 x {x,y,z}] foot offsets from the rest stance (L0..L3 front->back, R0..R3)
//   legs are solved with IK (foot targets in the stance frame), so any pose keeps feet planted. Feet at y=0, faces +Z, 1 unit = 1 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, eyeMat, halo, procMaps, fbm } from '../shaders.js';
import { rng, mat, canvasTex, clamp, smooth } from '/lib/util.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const L1 = 3.4, L2 = 3.8, HUB = 1.8, TS = 1.18;
const PAL = [0xc9a227, 0xb04a42, 0x3f8f86, 0xd08aa4, 0x2f4a80, 0x8a8f3c, 0xd0782c, 0x7fb0d0, 0x7a5aa0, 0xe0d4b0, 0xc85a5a, 0x5aa070];
const dull = (hex, k = 0.72) => { const c = new THREE.Color(hex); const l = (c.r + c.g + c.b) / 3; c.r = l + (c.r - l) * k; c.g = l + (c.g - l) * k; c.b = l + (c.b - l) * k; return c.multiplyScalar(1.05); };

const bone = (r0, r1, L, seg = 10) => { const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); g.rotateX(PI / 2); g.translate(0, 0, L / 2); return g; };
const limbDown = (r0, r1, L, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, L, seg, 1); g.translate(0, -L / 2, 0); return g; };

function patchTex(seed) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed); g.fillStyle = '#5a4c3c'; g.fillRect(0, 0, w, h);
    const patch = (x, y, pw, ph) => {
      const col = '#' + dull(PAL[(r() * PAL.length) | 0], 0.7).getHexString(); g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((r() - 0.5) * 0.12); g.fillStyle = col; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      const k = r();
      if (k < 0.28) { g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 4; for (let i = -pw; i < pw; i += 14) { g.beginPath(); g.moveTo(i, -ph / 2); g.lineTo(i, ph / 2); g.stroke(); } }
      else if (k < 0.45) { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 6; for (let i = -pw; i < pw; i += 22) { g.beginPath(); g.moveTo(-pw / 2, i); g.lineTo(pw / 2, i); g.moveTo(i, -ph / 2); g.lineTo(i, ph / 2); g.stroke(); } }
      else if (k < 0.55) { g.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((r() - 0.5) * pw, (r() - 0.5) * ph, 6 + r() * 6, 0, 7); g.fill(); } }
      g.strokeStyle = 'rgba(235,225,200,0.75)'; g.lineWidth = 3; g.setLineDash([9, 7]); g.strokeRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12); g.setLineDash([]);
      g.strokeStyle = 'rgba(20,12,8,0.55)'; g.lineWidth = 3; g.strokeRect(-pw / 2, -ph / 2, pw, ph); g.restore();
    };
    for (let y = -40; y < h; y += 90 + ((r() * 40) | 0)) for (let x = -40; x < w; x += 80 + ((r() * 50) | 0)) patch(x, y, 100 + r() * 60, 100 + r() * 50);
    // grime
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,20,10,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: [5, 2] });
}

// coat radius profile [y, r] (torso-local y, 0 = hem)
const PROF = [[0.0, 1.04], [0.12, 1.0], [0.4, 0.92], [0.7, 0.8], [1.0, 0.68], [1.2, 0.62], [1.32, 0.6], [1.42, 0.5], [1.52, 0.3]];
const rAt = (y) => { y = clamp(y, 0, 1.52); for (let i = 1; i < PROF.length; i++) if (y <= PROF[i][0]) { const a = PROF[i - 1], b = PROF[i], k = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; } return 0.3; };
const dRdY = (y) => (rAt(y + 0.02) - rAt(y - 0.02)) / 0.04;

// item geometries (vertex colours: body 1.0 -> tinted by instance colour)
function vc(g, k) { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function backpackGeo() {
  const rb = (w, h, d, x, y, z, k, rad = 0.05) => { const s = new THREE.Shape(), r = Math.min(rad, w / 2 - 1e-3, h / 2 - 1e-3); const X = -w / 2, Y = -h / 2;
    s.moveTo(X + r, Y); s.lineTo(X + w - r, Y); s.quadraticCurveTo(X + w, Y, X + w, Y + r); s.lineTo(X + w, Y + h - r); s.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h); s.lineTo(X + r, Y + h); s.quadraticCurveTo(X, Y + h, X, Y + h - r); s.lineTo(X, Y + r); s.quadraticCurveTo(X, Y, X + r, Y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 5 }); g.translate(x, y, z); return vc(g, k); };
  const parts = [rb(0.3, 0.4, 0.1, 0, 0, 0, 1.0, 0.08), rb(0.22, 0.14, 0.06, 0, -0.1, 0.13, 0.72, 0.04), rb(0.2, 0.05, 0.04, 0, 0.05, 0.175, 0.35, 0.02)];
  const strap = (x) => { const g = new THREE.BoxGeometry(0.035, 0.34, 0.015); g.translate(x, -0.06, -0.01); return vc(g, 0.2); };
  const handle = new THREE.TorusGeometry(0.05, 0.01, 5, 10, PI); handle.translate(0, 0.2, 0.05); parts.push(vc(handle, 0.25), strap(-0.09), strap(0.09));
  const zip = new THREE.BoxGeometry(0.2, 0.012, 0.01); zip.translate(0, -0.03, 0.18); parts.push(vc(zip, 0.15));
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed())); g.computeVertexNormals(); return g;
}
function shoeGeo() {
  const parts = [], b = (w, h, d, x, y, z, k, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1); g.rotateX(rx); g.translate(x, y, z); parts.push(vc(g.toNonIndexed(), k)); };
  b(0.1, 0.035, 0.28, 0, -0.06, 0.01, 0.95);                                                 // sole
  const up = new THREE.SphereGeometry(0.5, 12, 8); up.scale(0.1, 0.1, 0.26); up.translate(0, -0.015, 0.0); parts.push(vc(up.toNonIndexed(), 1.0));
  const toe = new THREE.SphereGeometry(0.5, 10, 8); toe.scale(0.1, 0.07, 0.1); toe.translate(0, -0.035, 0.12); parts.push(vc(toe.toNonIndexed(), 0.9));
  const tongue = new THREE.BoxGeometry(0.06, 0.08, 0.02); tongue.rotateX(-0.6); tongue.translate(0, 0.04, 0.0); parts.push(vc(tongue.toNonIndexed(), 0.8));
  for (let i = 0; i < 3; i++) b(0.075, 0.01, 0.012, 0, 0.03 - 0.0, -0.02 + i * 0.045, 0.98);
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
function jacketGeo() {
  const s = new THREE.Shape(); // hoodie / jacket silhouette, facing +Z
  s.moveTo(-0.14, -0.22); s.lineTo(0.14, -0.22); s.lineTo(0.15, 0.1); s.lineTo(0.3, -0.12); s.lineTo(0.36, -0.06); s.lineTo(0.2, 0.2); s.lineTo(0.08, 0.24); s.lineTo(0.05, 0.2); s.lineTo(-0.05, 0.2); s.lineTo(-0.08, 0.24);
  s.lineTo(-0.2, 0.2); s.lineTo(-0.36, -0.06); s.lineTo(-0.3, -0.12); s.lineTo(-0.15, 0.1); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }); g.computeVertexNormals(); return g;
}

export function makeCollector(opts = {}) {
  const o = { seed: 77, detail: 'high', ...opts };
  const low = o.detail === 'low', r = rng(o.seed);
  const root = new THREE.Group(); root.name = 'collector';
  const rig = new THREE.Group(); rig.position.set(0, HUB, 0); root.add(rig);
  const put = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(rx, ry, rz); mm.castShadow = mm.receiveShadow = true; parent.add(mm); return mm; };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const chitin = surface('chitin', { size: 256, repeat: [1, 3], color: 0x453552, dark: 0x120e16 }), chitinDark = surface('chitin', { size: 256, repeat: [2, 2], color: 0x2a2030, dark: 0x0a080c, seed: 3 });
  const skin = surface('skinPale', { size: 256, color: 0xd4cbbd, dark: 0x9a9288 }), skinFace = surface('porcelain', { size: 256, color: 0xe6e2da, dark: 0xb8b4aa, crackAmount: 0.62, crackColor: 0x3a2a24, emissive: 0x8a96a8, emissiveIntensity: 0.1 });
  const cloth = surface('cloth', { size: 256, repeat: [3, 3], color: 0x9a8650, dirt: 0.8 });

  // ---------------- thorax + legs (all in rig space, origin = hub)
  put(rig, new THREE.SphereGeometry(0.72, 24, 16), chitin, 0, -0.05, 0, 0, 0, 0).scale.set(1, 0.85, 1.25);
  const abd = put(rig, new THREE.SphereGeometry(0.72, 24, 16), chitinDark, 0, -0.18, -1.15); abd.scale.set(1.05, 0.95, 1.5);
  put(rig, new THREE.CylinderGeometry(0.28, 0.4, 0.9, 14), chitin, 0, 0.35, 0);
  const legs = [], PHI = [32, 68, 108, 148];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1, idx = i % 4, ph = side * PHI[idx] * PI / 180;
    const H = new THREE.Vector3(sin(ph) * 0.62, -0.12, cos(ph) * 0.52 - 0.05), F = new THREE.Vector3(sin(ph) * 2.55, 0, cos(ph) * 2.35 - 0.1);
    const hip = grp(rig, H.x, H.y, H.z), femur = grp(hip), tibia = grp(femur, 0, 0, L1);
    put(hip, new THREE.SphereGeometry(0.19, 12, 10), chitinDark);
    put(femur, bone(0.19, 0.105, L1), chitin); put(femur, new THREE.SphereGeometry(0.14, 12, 10), chitinDark, 0, 0, L1);
    put(tibia, bone(0.1, 0.03, L2), chitin);
    put(tibia, new THREE.ConeGeometry(0.035, 0.28, 8), chitinDark, 0, 0, L2 + 0.1, PI / 2);
    const nS = low ? 5 : 9, spines = new THREE.InstancedMesh(new THREE.ConeGeometry(0.028, 0.2, 5), chitinDark, nS), M4 = new THREE.Matrix4();
    for (let k = 0; k < nS; k++) { const t = (k + 0.5) / nS, rad = (0.19 - 0.085 * t) * 0.9; M4.compose(new THREE.Vector3(0, rad + 0.01, t * L1), new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2 - 0.3, 0, 0)), new THREE.Vector3(1, 0.6 + r() * 0.8, 1)); spines.setMatrixAt(k, M4); }
    spines.castShadow = true;
    femur.add(spines); legs.push({ hip, femur, tibia, H, F, side, idx, i });
  }
  // the spine sets above are laid out for the femur; give the tibia its own (shorter) set
  for (const lg of legs) { const n = low ? 5 : 8, im = new THREE.InstancedMesh(new THREE.ConeGeometry(0.02, 0.15, 5), chitinDark, n), M4 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; M4.compose(new THREE.Vector3(0, (0.1 - 0.065 * t) * 0.9 + 0.01, t * L2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2 - 0.5, 0, 0)), new THREE.Vector3(1, 0.7 + r() * 0.7, 1)); im.setMatrixAt(k, M4); }
    lg.tibia.add(im); }

  // ---------------- torso, coat, items
  const torso = grp(rig, 0, 0.55, 0); torso.scale.setScalar(TS);
  const pts = new THREE.SplineCurve(PROF.map(([y, rr]) => new THREE.Vector2(rr, y))).getPoints(28).map((p) => new THREE.Vector2(p.x, p.y));
  const coatG = new THREE.LatheGeometry(pts, low ? 28 : 56); coatG.rotateY(PI);
  { const p = coatG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z) || 1, k = 1 + (fbm(x * 2.2 + y, z * 2.2, 4, 3) - 0.5) * 0.12 + 0.025 * sin(Math.atan2(x, z) * 9 + y * 3); p.setXYZ(i, x * k, y, z * k); } coatG.computeVertexNormals(); }
  const coatMat = new THREE.MeshStandardMaterial({ map: patchTex(o.seed), normalMap: procMaps('cloth', { size: 256, repeat: [10, 4], normal: 1.5 }).normalMap, roughness: 0.95, side: THREE.DoubleSide });
  put(torso, coatG, coatMat);
  // shoulders (patched epaulettes) + stitched collar
  for (const s of [1, -1]) put(torso, new THREE.SphereGeometry(0.2, 14, 10), coatMat, s * 0.56, 1.25, 0).scale.set(1.1, 0.8, 1);
  { const c = put(torso, new THREE.TorusGeometry(0.33, 0.1, 8, 24), cloth, 0, 1.46, 0, PI / 2); c.scale.set(1, 1, 1.4); }

  // items
  const items = {};
  const mk = (geo, mt, n) => { const im = new THREE.InstancedMesh(geo, mt, n); im.castShadow = im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); torso.add(im); return im; };
  const itemMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), jacketMat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  const nB = low ? 36 : 72, nS = low ? 26 : 56, nJ = low ? 22 : 46;
  const bp = mk(backpackGeo(), itemMat, nB), sh = mk(shoeGeo(), itemMat, nS), jk = mk(jacketGeo(), jacketMat, nJ), cordN = low ? 12 : 26;
  const cords = mk(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), mat(0x3a3028, { rough: 1 }), cordN);
  const col = new THREE.Color(), Mx = new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const frame = (n, spin, up = V(0, 1, 0)) => { const z = n.clone(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); const m = new THREE.Matrix4().makeBasis(x, y, z); if (spin) m.multiply(new THREE.Matrix4().makeRotationZ(spin)); return m; };
  const place = (im, i, th, y, size, spin, off, color, k = 1) => {
    const rr = rAt(y) + off, n = V(sin(th), -dRdY(y), cos(th)).normalize(), m = frame(n, spin);
    m.setPosition(rr * sin(th), y, rr * cos(th)); m.scale(V(size * k, size * k, size)); im.setMatrixAt(i, m); col.copy(dull(color, 0.8)); im.setColorAt(i, col);
  };
  const hang = []; // hem-hanging shoes: anchor + base placement for the sway
  for (let i = 0; i < nB; i++) { const y = 0.2 + r() * 1.25, th = r() * PI * 2; place(bp, i, th, y, (0.62 + r() * 0.45) * (0.55 + rAt(y) * 0.5), (r() - 0.5) * 0.9, 0.01 + (i / nB) * 0.1, PAL[(r() * PAL.length) | 0]); }
  for (let i = 0; i < nJ; i++) { const y = 0.25 + r() * 1.2, th = r() * PI * 2; place(jk, i, th, y, 0.85 + r() * 0.55, (r() - 0.5) * 1.6, 0.012 + (i / nJ) * 0.09, PAL[(r() * PAL.length) | 0]); }
  const nHang = cordN;
  for (let i = 0; i < nS; i++) {
    const hung = i < nHang, th = hung ? (i / nHang) * PI * 2 + (r() - 0.5) * 0.2 : r() * PI * 2, y = hung ? 0.02 : 0.3 + r() * 1.1, color = PAL[(r() * PAL.length) | 0];
    if (hung) {
      const A = V((rAt(0.0) + 0.0) * sin(th), 0.0, (rAt(0.0)) * cos(th)), n = V(sin(th), 0, cos(th)), drop = 0.3 + r() * 0.3, toe = n.clone().multiplyScalar(0.35).add(V(0, -0.9, 0)).normalize(), sq = 0.9 + r() * 0.35;
      const heel = A.clone().add(V(0, -drop, 0)).addScaledVector(n, 0.07);
      const x = n.clone().cross(toe).normalize(), yy = toe.clone().cross(x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, yy, toe));
      hang.push({ i, A, heel, q, sq, th, ph: r() * 6.28, color, toe });
      col.copy(dull(color, 0.8)); sh.setColorAt(i, col);
    } else { place(sh, i, th, y, 0.9 + r() * 0.4, r() * PI * 2, 0.012 + (i / nS) * 0.05, color); }
  }
  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), axis = new THREE.Vector3(), sw = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Sv = new THREE.Vector3();
  const setHang = (t) => {
    for (const h of hang) {
      const ang = sin(t * 1.2 + h.ph) * 0.2 + sin(t * 2.9 + h.ph * 2) * 0.05; axis.set(cos(h.th), 0, -sin(h.th));
      sw.setFromAxisAngle(axis, ang); const d = tmpV.copy(h.heel).sub(h.A).applyQuaternion(sw), P = h.A.clone().add(d);
      tmpQ.copy(sw).multiply(h.q); Sv.set(h.sq, h.sq, h.sq); Mx.compose(P, tmpQ, Sv); sh.setMatrixAt(h.i, Mx);
      const len = d.length(), dir = d.clone().normalize(), cq = new THREE.Quaternion().setFromUnitVectors(Y, dir); Mx.compose(h.A.clone().addScaledVector(d, 0.5), cq, Sv.set(1, len, 1)); cords.setMatrixAt(h.i, Mx);
    }
    sh.instanceMatrix.needsUpdate = true; cords.instanceMatrix.needsUpdate = true;
  };
  setHang(0);
  [bp, sh, jk].forEach((im) => { if (im.instanceColor) im.instanceColor.needsUpdate = true; });

  // ---------------- head: hood + pale face with too many eyes
  const head = grp(torso, 0, 1.48, 0.06), eyes = [];
  const hood = put(head, new THREE.SphereGeometry(1, 40, 28, PI / 2 + 0.62, PI * 2 - 1.24), surface('cloth', { size: 256, repeat: [2, 2], color: 0xb09a48, dirt: 0.9 }), 0, 0.42, -0.02); hood.scale.set(0.6, 0.72, 0.66); hood.material = hood.material.clone(); hood.material.side = THREE.FrontSide;
  const hoodIn = put(head, new THREE.SphereGeometry(1, 36, 24, PI / 2 + 0.62, PI * 2 - 1.24), mat(0x040302, { rough: 1, side: THREE.BackSide }), 0, 0.42, -0.02); hoodIn.scale.set(0.585, 0.7, 0.64);
  { const peak = put(head, new THREE.ConeGeometry(0.2, 0.55, 12), hood.material, 0, 1.05, -0.38, -2.0); peak.scale.set(1, 1, 0.8); }
  for (const sg of [1, -1]) { const ph = PI / 2 + sg * 0.62, cp = []; for (let k = 0; k <= 24; k++) { const th = 0.06 + (k / 24) * (PI - 0.7); cp.push(new THREE.Vector3(-cos(ph) * sin(th) * 0.6, 0.42 + cos(th) * 0.72, -0.02 + sin(ph) * sin(th) * 0.66)); }
    put(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 40, 0.04, 6), hood.material); }
  const face = put(head, new THREE.SphereGeometry(1, 36, 28), skinFace, 0, 0.4, 0.14); face.scale.set(0.23, 0.4, 0.2);
  const jaw = put(head, new THREE.SphereGeometry(1, 20, 14), skinFace, 0, 0.1, 0.12); jaw.scale.set(0.17, 0.2, 0.15);
  // eyes: 2 big, 4 forehead, 4 cheeks, 1 centre, 2 tiny under the nose
  const eyeDefs = [[-0.1, 0.5, 0.34, 0.058], [0.1, 0.5, 0.34, 0.058], [-0.06, 0.66, 0.29, 0.03], [0.06, 0.66, 0.29, 0.03], [-0.16, 0.63, 0.24, 0.026], [0.16, 0.63, 0.24, 0.026], [0, 0.74, 0.21, 0.024],
    [-0.18, 0.4, 0.28, 0.034], [0.18, 0.4, 0.28, 0.034], [-0.13, 0.31, 0.32, 0.024], [0.13, 0.31, 0.32, 0.024], [0, 0.45, 0.38, 0.02]];
  const eWhite = eyeMat(0xdce8b8, 0.55), eDark = mat(0x050304, { rough: 0.3 });
  eyeDefs.forEach(([x, y, z, rr], i) => {
    const e = grp(head, x * 0.9, y, z - 0.015); put(e, new THREE.SphereGeometry(rr * 1.55, 14, 10), eDark, 0, 0, -rr * 0.25).scale.set(1, 1, 0.55);
    put(e, new THREE.SphereGeometry(rr, 14, 10), eWhite, 0, 0, rr * 0.1); const pupil = put(e, new THREE.SphereGeometry(rr * 0.7, 10, 8), eDark, 0, 0, rr * 0.82); pupil.scale.set(0.3, 1.05, 0.3);
    e.userData = { pupil, base: pupil.position.clone(), ph: i * 1.7, rr }; eyes.push(e);
    if (i < 2) { const h = halo(0xc8e890, rr * 9, 0.4); h.position.set(0, 0, rr * 1.2); e.add(h); }
  });
  { const m = put(head, new THREE.TorusGeometry(0.2, 0.017, 6, 28, 1.7), mat(0x0a0405, { rough: 0.6 }), 0, 0.33, 0.36, 0, 0, -PI / 2 - 0.85); m.scale.set(1.3, 0.6, 1);   // too-wide smile
  }

  // ---------------- arms: thin, too long, pale
  const A = {};
  for (const [key, s] of [['L', 1], ['R', -1]]) {
    const arm = grp(torso, s * 0.62, 1.25, 0), fore = grp(arm, 0, -1.3, 0), hand = grp(fore, 0, -1.45, 0);
    put(arm, limbDown(0.075, 0.055, 1.3), skin); put(arm, new THREE.CylinderGeometry(0.15, 0.17, 0.7, 14, 1, true), coatMat, 0, -0.35, 0).material = coatMat;
    put(fore, limbDown(0.052, 0.04, 1.45), skin); put(fore, new THREE.SphereGeometry(0.075, 10, 8), skin); put(hand, new THREE.SphereGeometry(0.06, 10, 8), skin);
    const palm = put(hand, new THREE.SphereGeometry(1, 12, 8), skin, 0, -0.1, 0); palm.scale.set(0.07, 0.12, 0.035);
    const fing = [];
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.045, len = [0.55, 0.66, 0.62, 0.5][i], pr = grp(hand, x, -0.2, 0), di = grp(pr, 0, -len * 0.55, 0);
      put(pr, limbDown(0.016, 0.012, len * 0.55, 6), skin); put(di, limbDown(0.012, 0.004, len * 0.5, 6), skin); pr.rotation.z = (i - 1.5) * 0.06 * s; fing.push([pr, di]); }
    const tp = grp(hand, -s * 0.07, -0.08, 0.02), td = grp(tp, 0, -0.26, 0); put(tp, limbDown(0.018, 0.013, 0.26, 6), skin); put(td, limbDown(0.013, 0.005, 0.24, 6), skin); tp.rotation.z = s * 0.7; fing.push([tp, td]);
    A[key] = { arm, fore, hand, fing, s };
  }

  // ---------------- API
  const state = { legOffs: null };
  const T = new THREE.Vector3();
  function pose(p = {}) {
    const g = (k) => p[k] ?? 0;
    rig.position.set(0, HUB + g('bob'), g('dz')); rig.rotation.set(g('pitch'), 0, 0);
    torso.rotation.set(g('lean'), g('twist'), g('roll')); head.rotation.set(g('hx'), g('hy'), g('hz'));
    for (const k of ['L', 'R']) { const a = A[k], s = a.s; a.arm.rotation.set(-g('a' + k + 'f'), 0, s * g('a' + k + 's')); a.fore.rotation.x = -g('a' + k + 'e'); const c = g('c' + k); a.fing.forEach(([pr, di], i) => { pr.rotation.x = -c * 1.1; di.rotation.x = -c * 1.4; }); }
    const sp = p.spread ?? 1, offs = p.legs || [];
    for (const lg of legs) {
      const off = offs[lg.i] || {}; T.set(lg.F.x * sp + (off.x ?? 0), lg.F.y + (off.y ?? 0), lg.F.z * (0.4 + 0.6 * sp) + (off.z ?? 0)); T.sub(rig.position);
      const dx = T.x - lg.H.x, dy = T.y - lg.H.y, dz = T.z - lg.H.z, d = Math.hypot(dx, dz) || 1e-4, beta = Math.atan2(dy, d);
      const D = clamp(Math.hypot(d, dy), Math.abs(L1 - L2) + 0.1, L1 + L2 - 0.02);
      const gam = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), del = Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
      lg.hip.rotation.y = Math.atan2(dx, dz); lg.femur.rotation.x = -(beta + gam); lg.tibia.rotation.x = PI - del;
    }
  }
  function update(t) {
    setHang(t);
    for (const e of eyes) { const u = e.userData, bl = ((t * 0.31 + u.ph * 0.13) % 1) < 0.035 ? 0.08 : 1; e.scale.y = bl;
      u.pupil.position.set(u.base.x + (sin(t * 13 + u.ph * 5) * 0.5 + sin(t * 3.1 + u.ph)) * u.rr * 0.06, u.base.y + sin(t * 11 + u.ph * 3) * u.rr * 0.05, u.base.z); }
  }
  root.userData.heightM = 5.3;
  const parts = { root, rig, torso, head, armL: A.L.arm, armR: A.R.arm, foreL: A.L.fore, foreR: A.R.fore, handL: A.L.hand, handR: A.R.hand, legs, legL: legs[0], legR: legs[4], eyes };
  pose(COLLECTOR_POSES.idle(0)); update(0);
  return { root, parts, pose, update, heightM: 5.3 };
}

// ------------------------------------------------------------------ poses
const ss = (a, b, x) => smooth((x - a) / (b - a));
const gait = (t, speed, stride, lift, spreadOut = 0.0, dir = 1) => {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const A = [0, 2, 5, 7].includes(i), ph = (((t * speed + (A ? 0 : 0.5)) % 1) + 1) % 1, st = 0.55;
    let dz, dy = 0, dx = 0;
    if (ph < st) dz = (0.5 - ph / st) * stride; else { const s = (ph - st) / (1 - st); dz = (-0.5 + smooth(s)) * stride; dy = sin(s * PI) * lift; dx = sin(s * PI) * spreadOut * (i < 4 ? 1 : -1); }
    out.push({ x: dx, y: dy, z: dz * dir });
  }
  return out;
};
const bump = (u) => (u > 0 && u < 1 ? sin(u * PI) ** 2 : 0);
export const COLLECTOR_POSES = {
  idle: (t = 0) => {
    const legs = []; for (let i = 0; i < 8; i++) { const u = (((t * 0.22 + i * 0.381) % 1) + 1) % 1 * 6; const k = bump(u); legs.push({ x: 0, y: 0.45 * k, z: 0.35 * k * (i % 2 ? 1 : -1) }); }
    const snap = ss(0.8, 0.88, sin(t * 0.5 + 1) * 0.5 + 0.5);
    return { bob: -0.12 + sin(t * 1.1) * 0.035, lean: 0.06, hx: 0.12 + 0.05 * sin(t * 0.6), hy: 0.5 * snap * sin(t * 0.37) + 0.1 * sin(t * 0.8), hz: 0.18 * sin(t * 0.47) + 0.2 * snap, aLf: 0.55 + 0.04 * sin(t * 1.7), aRf: 0.5 + 0.04 * sin(t * 1.9), aLe: 1.2, aRe: 1.3, aLs: 0.2, aRs: 0.2, cL: 0.5 + 0.35 * sin(t * 5 + 1), cR: 0.45 + 0.35 * sin(t * 5.7), legs }; },
  crawl: (t = 0) => ({ bob: -0.55 + Math.abs(sin(t * 0.9 * PI)) * 0.07, spread: 1.15, lean: 0.14, twist: sin(t * 0.9 * PI * 2) * 0.05, hx: 0.3, hy: sin(t * 1.3) * 0.15, aLf: 0.9, aRf: 0.9, aLe: 0.8, aRe: 0.9, aLs: 0.4, aRs: 0.4, cL: 0.6, cR: 0.6, legs: gait(t, 0.9, 2.0, 1.5, 0.3) }),
  walk: (t = 0) => ({ bob: -0.25 + Math.abs(sin(t * 0.8 * PI)) * 0.06, lean: 0.05, aLf: 0.4, aRf: 0.4, aLe: 1.1, aRe: 1.1, aLs: 0.2, aRs: 0.2, cL: 0.4, cR: 0.4, hx: 0.1, legs: gait(t, 0.8, 2.0, 1.4, 0.25) }),
  loom: (t = 0) => ({ bob: 0.05 + sin(t * 0.8) * 0.03, spread: 1.25, lean: 0.35, hx: 0.4 + 0.04 * sin(t * 1.3), hz: 0.12 * sin(t * 0.5), aLf: 1.0, aRf: 0.95, aLe: 0.5, aRe: 0.55, aLs: 0.7, aRs: 0.7, cL: 0.2, cR: 0.2, legs: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: 0, y: 0, z: 0 })) }),
  climbWall: (t = 0) => ({ pitch: -PI / 2, bob: -0.1, spread: 1.15, lean: 0.0, hx: -1.25 + 0.05 * sin(t * 0.9), hy: 0.15 * sin(t * 0.7), hz: 0.2 * sin(t * 0.5), aLf: 0.2, aRf: 0.2, aLe: 1.0, aRe: 1.0, aLs: 0.3, aRs: 0.3, cL: 0.6, cR: 0.6, legs: gait(t, 0.55, 2.0, 1.2, 0.2) }),
  reach: (t = 0) => ({ bob: -0.3, dz: 0.5, spread: 1.1, lean: 0.55, hx: 0.5, aLf: 1.45 + 0.05 * sin(t * 1.3), aRf: 1.5 + 0.05 * sin(t * 1.1), aLe: 0.12, aRe: 0.1, aLs: 0.18, aRs: 0.15, cL: 0.0 + 0.1 * sin(t * 6), cR: 0.0 + 0.1 * sin(t * 5), legs: [{ z: 0.5 }, { z: 0.2 }, {}, {}, { z: 0.4 }, { z: 0.15 }, {}, {}] }),
  grab: (t = 0) => ({ bob: -0.3, dz: 0.4, spread: 1.15, lean: 0.5, hx: 0.55, aLf: 1.2, aRf: 1.25, aLe: 0.7, aRe: 0.6, aLs: 0.1, aRs: 0.1, cL: 0.85, cR: 0.85, legs: [{ z: 0.4 }, { z: 0.15 }, {}, {}, { z: 0.35 }, { z: 0.1 }, {}, {}] }),
  snatch: (t = 0) => { const u = (t % 2.4) / 2.4, wind = ss(0, 0.45, u) * (1 - ss(0.45, 0.5, u)), hit = ss(0.45, 0.58, u) * (1 - ss(0.62, 0.95, u)), close = ss(0.54, 0.66, u) * (1 - ss(0.92, 1, u));
    return { bob: -0.25 - 0.2 * wind, dz: -0.35 * wind + 1.0 * hit, spread: 1.2, lean: -0.25 * wind + 0.6 * hit, hx: 0.15 + 0.5 * hit, aLf: -0.3 * wind + 1.5 * hit - 0.5 * ss(0.7, 1, u) * hit, aRf: -0.3 * wind + 1.45 * hit, aLe: 1.0 * wind + 0.1 * hit + 0.9 * close, aRe: 1.0 * wind + 0.1 * hit + 0.9 * close, aLs: 0.5, aRs: 0.5, cL: 0.9 * close + 0.0, cR: 0.9 * close, legs: [{ z: 0.3 * hit }, { z: 0.2 * hit }, {}, {}, { z: 0.3 * hit }, { z: 0.2 * hit }, {}, {}] }; },
};
