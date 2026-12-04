// THE TALL MOTHER  ("In this town, nobody opens the door at 3 AM when mum knocks")
// ~4 m, gaunt, dirty nightgown with a torn hem, cracked porcelain mask (black eye holes with pin-prick glints, painted calm smile),
// backward-bending knees, arms that reach the floor, long fingers with dark nails, stringy hair.
//
//   const m = makeTallMother({ disguise: 0, detail: 'high' });  scene.add(m.root);
//   m.pose(TALL_MOTHER_POSES.walk(t)); m.update(t);          // pose = closed-form joints, update = secondary motion (hair, rags, glints, tremor)
//
// opts.disguise 0..1 : 0 = full monster. 1 = she passes as the R6 mum (R6_PRESETS.mum, face 'wrongSmile') stretched a little too tall (~2.3 m).
//   0..0.55: the monster itself, the mask slips and the body humanises a little. 0.55..0.66: the stretched R6 mum fades in over it (both at
//   the same ~3.4 m, a plain opacity cross-fade). 0.66..1: the R6 mum shrinks from 3.4 m to the 'slightly too tall' 2.3 m. The R6 mum copies the monster's
//   solved arm / leg / head directions, so every pose works at any disguise. Everything is a closed-form function of `disguise`,
//   also settable per frame: pose({ disguise }).
// Rig: { root, parts:{ head, neck, torso, armL, armR, elbowL, elbowR, handL, handR, legL, legR, kneeL, kneeR, footL, footR, eyes, mask, hair, skirt },
//        pose(p), update(t), setDisguise(d), heightM }.  root faces +Z, feet on y=0, 1 unit = 1 m.
// pose(p) keys (all optional):
//   hip (0.3..1, fraction of straight-leg height, default .955)  sway  yaw  pos:[x,y,z]  hipTwist hipRoll
//   lean (torso pitch, + = forward)  twist  roll   nk (neck pitch)  stretch (extra neck 0..1)   hx hy hz (head pitch/yaw/roll)
//   footL / footR : [x, lift, z] target of the foot (rig space; lift = height of the sole above the floor)   footYawL/R
//   armL / armR : { to:[x,y,z] wrist target (rig space), pole:[x,y,z], palm:[x,y,z] }   |  hangL / hangR (0..1, arm hangs straight down, 0.94 = fingertips at the floor)
//   aLf aLs aLe aRf aRs aRe : FK shoulder swing / raise / elbow bend (used instead of IK when given)
//   fL fR : finger curl 0..1    sL sR : finger spread 0..1    look:[x,y] eye-glint offset    maskSlip 0..1    disguise 0..1
// parts.r6 = the R6 mum rig (makeR6) while disguise > 0.55.
import * as THREE from 'three';
import { surface, noise2, fbm } from '../shaders.js';
import { rng, mat, add, sph, lerp, clamp, smooth } from '/lib/util.js';
import { makeR6, R6_PRESETS, R6_SKIN, R6_DIM } from '../people/r6.js';

const L = lerp, ss = (a, b, x) => smooth((x - a) / (b - a));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ dimensions (closed form in d)
export function tallMotherDims(d) {
  return {
    thigh: L(1.05, 0.31, d), shin: L(1.05, 0.29, d), ankle: L(0.1, 0.09, d), hipW: L(0.17, 0.125, d),
    rThigh: L(0.072, 0.1, d), rShin: L(0.05, 0.085, d),
    neckY: L(1.12, 0.73, d), shW: L(0.26, 0.31, d), neck: L(0.58, 0.23, d), rNeck: L(0.052, 0.085, d),
    upper: L(1.32, 0.25, d), fore: L(1.28, 0.22, d), rArm: L(0.07, 0.075, d), handS: L(1.0, 0.5, d),
    bodW: L(0.84, 1.16, d), bodD: L(0.7, 1.0, d),
    Rx: L(0.215, 0.44, d), Ry: L(0.34, 0.43, d), Rz: L(0.24, 0.43, d), hw: L(0.195, 0.40, d), hh: L(0.30, 0.37, d),
  };
}

// ------------------------------------------------------------------------------------------------ two-bone IK (rig space)
const _t1 = V3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4();
function solve2(S, T, U, F, pole) {
  const w = T.clone().sub(S); let D = w.length(); D = clamp(D, Math.abs(U - F) * 1.01 + 1e-3, (U + F) * 0.9995); w.normalize();
  const A = Math.acos(clamp((U * U + D * D - F * F) / (2 * U * D), -1, 1));
  const p = pole.clone().addScaledVector(w, -pole.dot(w));
  if (p.lengthSq() < 1e-6) p.set(Math.abs(w.x) < 0.9 ? 1 : 0, Math.abs(w.x) < 0.9 ? 0 : 1, 0).addScaledVector(w, -w.x);
  p.normalize();
  const a = w.clone().multiplyScalar(Math.cos(A)).addScaledVector(p, Math.sin(A));
  const E = S.clone().addScaledVector(a, U), T2 = S.clone().addScaledVector(w, D);
  return { a, b: T2.clone().sub(E).normalize(), tip: T2 };
}
// orients `pivot` (child of something) so its -Y axis follows a, and its child `mid` bends about X so the next bone follows b
function setLimb(rig, pivot, mid, sol, pole) {
  const { a, b } = sol;
  let X = a.clone().cross(b); if (X.lengthSq() < 1e-8) X = pole.clone().cross(a); X.normalize();
  const Y = a.clone().negate(), Z = V3().crossVectors(X, Y);
  _m1.makeBasis(X, Y, Z); const qF = new THREE.Quaternion().setFromRotationMatrix(_m1);   // wanted frame in rig space
  const qp = pivot.parent.getWorldQuaternion(new THREE.Quaternion()), qr = rig.getWorldQuaternion(new THREE.Quaternion());
  pivot.quaternion.copy(qr.invert().multiply(qp).invert().multiply(qF));                  // (rig^-1 * parent)^-1 * wanted
  mid.rotation.set(Math.acos(clamp(a.dot(b), -1, 1)), 0, 0);
}

// ------------------------------------------------------------------------------------------------ canvas paint (face)
const _tex = {};
let _cracks = null;
function crackPaths() {   // shared by the colour and bump canvases so they line up
  if (_cracks) return _cracks;
  const r = rng(555), out = [];
  const walk = (x, y, ang, len, w, depth) => {
    const pts = [[x, y]]; let px = x, py = y, a = ang;
    for (let s = 0; s < len; s += 9) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * 9; py += Math.sin(a) * 9; pts.push([px, py]);
      if (depth < 2 && r() < 0.11) walk(px, py, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.7), len * 0.45 - s * 0.2, w * 0.6, depth + 1); }
    out.push({ pts, w });
  };
  const W = 512, H = 640, P = (nu, nv) => [(nu * 0.5 + 0.5) * W, (0.5 - nv * 0.5) * H];
  walk(...P(0.62, -0.02), 1.9, 260, 4.6, 0); walk(...P(-0.15, 0.97), 1.7, 220, 4, 0); walk(...P(0.1, -0.5), 0.2, 120, 3.4, 0); walk(...P(-0.6, 0.55), 1.2, 180, 3.6, 0);
  walk(...P(0.75, 0.55), 2.0, 160, 3.2, 0); walk(...P(-0.5, -0.45), 1.0, 130, 3.2, 0); walk(...P(0.0, 0.2), 4.4, 110, 2.6, 0); walk(...P(-0.85, 0.1), 0.4, 120, 3, 0);
  return (_cracks = out);
}
function faceCanvas(kind) {
  if (_tex[kind]) return _tex[kind];
  const W = 512, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = (nu, nv) => [(nu * 0.5 + 0.5) * W, (0.5 - nv * 0.5) * H];
  const r = rng(kind === 'mask' ? 41 : kind === 'bump' ? 43 : 77);
  const line = (pts, w, col, cap = 'round') => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  if (kind === 'bump') {
    g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},0.03)`; g.beginPath(); g.arc(r() * W, r() * H, 3 + r() * 14, 0, TAU); g.fill(); }
    for (const cr of crackPaths()) line(cr.pts, cr.w * 1.8, '#000');
    return (_tex[kind] = c);
  }
  if (kind === 'mask') {
    const grd = g.createRadialGradient(W / 2, H * 0.45, H * 0.1, W / 2, H / 2, H * 0.62); grd.addColorStop(0, '#efe9dc'); grd.addColorStop(0.7, '#e6dfcf'); grd.addColorStop(1, '#b7a98f');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(120,100,70,${0.02 + r() * 0.04})` : `rgba(255,255,250,${0.03 + r() * 0.05})`; g.beginPath(); g.arc(r() * W, r() * H, 2 + r() * 16, 0, TAU); g.fill(); }
    // tear-streak grime from the eye holes
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const [x0, y0] = P(s * (0.36 + r() * 0.16), 0.02 - r() * 0.06), len = 120 + r() * 220; const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, 'rgba(34,26,20,0.5)'); gr.addColorStop(1, 'rgba(34,26,20,0)'); g.fillStyle = gr; g.fillRect(x0 - 3 - r() * 4, y0, 4 + r() * 8, len); }
    // painted cheeks (doll blush)
    for (const s of [-1, 1]) { const [x, y] = P(s * 0.56, -0.2), gr = g.createRadialGradient(x, y, 4, x, y, 62); gr.addColorStop(0, 'rgba(206,104,104,0.72)'); gr.addColorStop(1, 'rgba(206,104,104,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 62, 0, TAU); g.fill(); }
    // painted brows, one a little higher than the other
    line([P(0.2, 0.46), P(0.42, 0.56), P(0.7, 0.5)], 7, '#2a1812'); line([P(-0.2, 0.42), P(-0.42, 0.5), P(-0.7, 0.44)], 7, '#2a1812');
    // painted lips: calm, small, too red
    const A = P(-0.52, -0.4), B = P(0.52, -0.4), Cc = P(0, -0.64), Dd = P(0, -0.5);
    g.fillStyle = '#7a171c'; g.beginPath(); g.moveTo(...A); g.quadraticCurveTo(...Cc, ...B); g.quadraticCurveTo(...Dd, ...A); g.fill();
    g.strokeStyle = '#3c0a0e'; g.lineWidth = 2.5; g.stroke();
    line([P(-0.2, -0.535), P(0.2, -0.535)], 3, 'rgba(255,200,200,0.35)');
    for (const s of [-1, 1]) line([P(s * 0.56, -0.36), P(s * 0.6, -0.4), P(s * 0.58, -0.46)], 3, '#5a2a24');   // dimple ticks
    for (const cr of crackPaths()) { line(cr.pts, cr.w, '#2a1912'); line(cr.pts.map(([x, y]) => [x + 1.6, y + 1.2]), cr.w * 0.4, 'rgba(255,255,248,0.55)'); }
    // chips (transparent) at the rim
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    const chip = (nu, nv, rr) => { const [x, y] = P(nu, nv); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = rr * (0.5 + r() * 0.7); i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
    chip(-0.95, -0.35, 26); chip(0.2, 1.0, 22); chip(0.88, 0.6, 18); chip(-0.4, -0.93, 20);
    g.globalCompositeOperation = 'source-over';
    return (_tex[kind] = c);
  }
  // 'mum': warm skin, thick brows, blush, a smile that is slightly too wide
  g.fillStyle = '#d99a6c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(150,80,50,${0.02 + r() * 0.03})`; g.beginPath(); g.arc(r() * W, r() * H, 4 + r() * 18, 0, TAU); g.fill(); }
  for (const s of [-1, 1]) { const [x, y] = P(s * 0.62, -0.18), gr = g.createRadialGradient(x, y, 3, x, y, 52); gr.addColorStop(0, 'rgba(230,110,95,0.6)'); gr.addColorStop(1, 'rgba(230,110,95,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 52, 0, TAU); g.fill(); }
  line([P(0.2, 0.64), P(0.45, 0.72), P(0.75, 0.62)], 13, '#2b1d14'); line([P(-0.2, 0.64), P(-0.45, 0.72), P(-0.75, 0.62)], 13, '#2b1d14');
  line([P(-0.66, -0.36), P(-0.3, -0.56), P(0.3, -0.56), P(0.66, -0.36)], 8, '#5a2420');
  line([P(-0.72, -0.3), P(-0.68, -0.35)], 6, '#5a2420'); line([P(0.72, -0.3), P(0.68, -0.35)], 6, '#5a2420');
  return (_tex[kind] = c);
}
function gownCanvas(kind) {
  const key = 'gown_' + kind; if (_tex[key]) return _tex[key];
  const W = 512, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(kind === 'skirt' ? 12 : kind === 'alpha' ? 15 : 13);
  if (kind === 'alpha') {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
    let x = -20; while (x < W + 40) { const w = 26 + r() * 46, h = 30 + Math.pow(r(), 1.7) * 260; g.beginPath(); g.moveTo(x, H + 4); g.lineTo(x + w, H + 4); g.lineTo(x + w * (0.3 + r() * 0.4), H - h); g.closePath(); g.fill(); x += w * 0.55; }
    for (let i = 0; i < 26; i++) { const x0 = r() * W, y0 = H * (0.45 + r() * 0.5); g.beginPath(); g.ellipse(x0, y0, 2 + r() * 7, 3 + r() * 12, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 4; i++) { const x0 = r() * W, y0 = H * (0.6 + r() * 0.3); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + 8, y0 + 60 + r() * 120); g.lineTo(x0 - 6, y0 + 50 + r() * 100); g.closePath(); g.fill(); }
    return (_tex[key] = c);
  }
  g.fillStyle = '#b4ad9d'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,250,240'},${0.025 + r() * 0.04})`; g.fillRect(r() * W, 0, 2 + r() * 14, H); }          // folds
  for (let y = 0; y < H; y += 3) { g.fillStyle = 'rgba(0,0,0,0.035)'; g.fillRect(0, y, W, 1); }
  for (let i = 0; i < 90; i++) { const x0 = r() * W, y0 = r() * H, sz = 7 + r() * 8; g.fillStyle = `rgba(${150 + r() * 30},${150 + r() * 30},${185 + r() * 30},0.5)`; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.arc(x0 + Math.cos(a) * sz * 0.55, y0 + Math.sin(a) * sz * 0.55, sz * 0.38, 0, TAU); g.fill(); } g.fillStyle = 'rgba(190,160,100,0.6)'; g.beginPath(); g.arc(x0, y0, sz * 0.22, 0, TAU); g.fill(); }
  const stains = kind === 'skirt' ? 60 : 24;
  for (let i = 0; i < stains; i++) { const x0 = r() * W, y0 = (kind === 'skirt' ? 0.35 + 0.65 * Math.pow(r(), 0.6) : r()) * H, rr2 = 18 + r() * 70, gr = g.createRadialGradient(x0, y0, 2, x0, y0, rr2); const br = r() < 0.7; gr.addColorStop(0, br ? 'rgba(86,64,38,0.42)' : 'rgba(40,40,36,0.4)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x0, y0, rr2, 0, TAU); g.fill(); }
  if (kind === 'skirt') for (let i = 0; i < 40; i++) { const x0 = r() * W, len = 60 + r() * 320, gr = g.createLinearGradient(0, H - len, 0, H); gr.addColorStop(0, 'rgba(50,38,26,0)'); gr.addColorStop(1, 'rgba(50,38,26,0.55)'); g.fillStyle = gr; g.fillRect(x0, H - len, 3 + r() * 12, len); }
  if (kind === 'bodice') { g.fillStyle = '#e4ddcf'; for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(i * W / 24 + W / 48, 0, W / 48 + 2, 0, Math.PI); g.fill(); } g.fillRect(0, 0, W, 40); g.fillStyle = 'rgba(60,50,40,0.25)'; g.fillRect(0, 36, W, 3); }
  return (_tex[key] = c);
}
function gownTex(kind) { const t = new THREE.CanvasTexture(gownCanvas(kind)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = kind === 'alpha' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function skinCanvas() {
  if (_tex.skin) return _tex.skin;
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(31);
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#a9acb2'); gr.addColorStop(0.5, '#c4c6c8'); gr.addColorStop(1, '#a9acb2'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 380; i++) { const col = r() < 0.4 ? '90,70,100' : r() < 0.5 ? '60,60,64' : '150,130,90'; g.fillStyle = `rgba(${col},${0.03 + r() * 0.06})`; const x = r() * W, y = r() * H, rr = 6 + r() * 26; for (const dx of [-W, 0, W]) { g.beginPath(); g.arc(x + dx, y, rr, 0, TAU); g.fill(); } }
  for (let i = 0; i < 16; i++) { let x = r() * W, y = r() * H; g.strokeStyle = `rgba(60,80,125,${0.35 + r() * 0.3})`; g.lineWidth = 1.2 + r() * 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += (r() - 0.5) * 16; y += 16 + r() * 22; g.lineTo(x, y); if (r() < 0.2) { g.stroke(); g.beginPath(); g.moveTo(x, y); const bx = x + (r() - 0.5) * 40, by = y + 20; g.lineTo(bx, by); g.stroke(); g.beginPath(); g.moveTo(x, y); } } g.stroke(); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(30,24,20,${0.04 + r() * 0.08})`; g.fillRect(r() * W, r() * H, 1 + r() * 4, 4 + r() * 30); }
  return (_tex.skin = c);
}
function skinTex() { const t = new THREE.CanvasTexture(skinCanvas()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function faceTex(kind, srgb = true) { const t = new THREE.CanvasTexture(faceCanvas(kind)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ------------------------------------------------------------------------------------------------ geometry helpers
const _tubes = new Map();
function tube(k = 0.7, seg = 18) { const key = k + ':' + seg; if (!_tubes.has(key)) { const g = new THREE.CylinderGeometry(1, k, 1, seg, 3, false); g.translate(0, -0.5, 0); _tubes.set(key, g); } return _tubes.get(key); }
const BALL = sph(1, 20, 14);

function skirtGeo(seed, rWaist = 0.19, rHem = 0.5, len = 1.18, C = 64, R = 18) {
  const pos = [], uv = [], col = [], idx = [], r = rng(seed);
  const jag = []; for (let i = 0; i <= C; i++) jag.push((noise2(i * 0.55, 3.3, seed) - 0.5) * 0.08);
  jag[C] = jag[0];
  for (let j = 0; j <= R; j++) {
    const y01 = j / R;
    for (let i = 0; i <= C; i++) {
      const th = i / C * TAU, fold = (Math.sin(th * 5 + 1.3) * 0.06 + Math.sin(th * 9 + 0.2) * 0.035 + Math.sin(th * 15) * 0.015) * Math.pow(y01, 1.1);
      const rad = L(rWaist, rHem, Math.pow(y01, 0.82)) * (1 + fold);
      let yy = -len * y01; if (j === R) yy += jag[i]; else if (j === R - 1) yy += jag[i] * 0.35;
      pos.push(Math.sin(th) * rad, yy, Math.cos(th) * rad * 0.95); uv.push(i / C * 3, 1 - y01);
      const dirt = 0.85 - 0.5 * ss(0.55, 1, y01) * (0.6 + noise2(i * 0.4, j * 0.5, seed + 3) * 0.8) - 0.12 * noise2(i * 0.9, j * 0.3, seed + 8);
      col.push(dirt, dirt * 0.97, dirt * 0.92);
    }
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + 1, c = a + C + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bodiceGeo(seed, C = 56) {
  const prof = [[0.158, -0.06], [0.152, 0.08], [0.158, 0.3], [0.19, 0.55], [0.212, 0.78], [0.2, 0.96], [0.135, 1.07], [0.07, 1.12], [0.0, 1.14]];
  const pts = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(34), pos = [], uv = [], idx = [], col = [], R = pts.length - 1;
  for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
    const th = i / C * TAU, k = ss(0.0, 0.25, pts[j].y) * (1 - ss(0.8, 1.1, pts[j].y));
    const fold = (Math.sin(th * 4 + 0.7) * 0.05 + Math.sin(th * 7 + 2.0) * 0.03) * k, rad = Math.max(0, pts[j].x) * (1 + fold);
    pos.push(Math.sin(th) * rad, pts[j].y, Math.cos(th) * rad * 0.8); uv.push(i / C * 2, j / R);
    const dk = 0.9 - 0.25 * ss(0.8, 0.0, pts[j].y) - 0.1 * noise2(i * 0.5, j * 0.4, seed);
    col.push(dk, dk, dk * 0.97);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = j * (C + 1) + i, b = a + 1, c = a + C + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function ragCardGeo(w, h) {   // tapered torn strip hanging from y=0 down to -h
  const g = new THREE.BufferGeometry(), segs = 3, pos = [], uv = [], idx = [], col = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, ww = w * (1 - 0.65 * t * t) * 0.5, z = 0.03 * t * t; pos.push(-ww, -h * t, z, ww, -h * t, z); uv.push(0, 1 - t, 1, 1 - t); const k = 0.8 - 0.4 * t; col.push(k, k, k, k, k, k); }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ------------------------------------------------------------------------------------------------ hand
function buildHand(skinM, nailM, sgn, hi) {
  const g = new THREE.Group(), fingers = [];
  const palm = add(g, BALL, skinM, [0, -0.1, 0], [0, 0, 0], [0.08, 0.125, 0.038]); palm.castShadow = false;
  const FL = [0.95, 1.0, 0.95, 0.74], XS = [-0.06, -0.02, 0.02, 0.06];
  const mk = (x, y, z, lens, rad, rotZ, base) => {
    const f = { segs: [], base }, parent0 = new THREE.Group(); parent0.position.set(x, y, z); parent0.rotation.z = rotZ; g.add(parent0);
    let par = parent0;
    lens.forEach((len, i) => {
      const jnt = i === 0 ? parent0 : new THREE.Group(); if (i) { jnt.position.y = -lens[i - 1]; par.add(jnt); }
      add(jnt, tube(rad[i + 1] / rad[i], 10), skinM, [0, 0, 0], [0, 0, 0], [rad[i], len, rad[i]]).castShadow = false;
      add(jnt, BALL, skinM, [0, 0, 0], [0, 0, 0], rad[i] * 1.06).castShadow = false;
      f.segs.push(jnt); par = jnt;
    });
    const last = f.segs[f.segs.length - 1], ll = lens[lens.length - 1];
    const nail = add(last, new THREE.ConeGeometry(1, 1, 8), nailM, [0, -ll - 0.012, 0.003], [Math.PI, 0, 0], [rad[rad.length - 1] * 0.95, 0.085, rad[rad.length - 1] * 0.55]); nail.castShadow = false;
    fingers.push(f); return f;
  };
  for (let i = 0; i < 4; i++) { const k = FL[i]; mk(XS[i], -0.195, 0, [0.19 * k, 0.17 * k, 0.13 * k], [0.021, 0.0165, 0.0135, 0.0095], (i - 1.5) * 0.015, i); }
  const th = mk(sgn * 0.066, -0.08, 0.012, [0.12, 0.1], [0.025, 0.02, 0.0135], sgn * 0.55, 4);
  return { g, fingers, palm };
}

// ------------------------------------------------------------------------------------------------ the monster
export function makeTallMother(opts = {}) {
  const o = { disguise: 0, detail: 'high', seed: 7, ...opts }, hi = o.detail !== 'low';
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const hips = new THREE.Group(); rig.add(hips);
  const spine = new THREE.Group(); hips.add(spine);

  // ---- materials (clones: their tints animate with `disguise`)
  const skinM = new THREE.MeshPhysicalMaterial({ map: skinTex(), roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color(0xb0b8d0), sheenRoughness: 0.5 });
  const gownM = new THREE.MeshStandardMaterial({ map: gownTex('bodice'), roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  const skirtM = new THREE.MeshStandardMaterial({ map: gownTex('skirt'), alphaMap: gownTex('alpha'), alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
  const ragM = skirtM.clone();
  const pantsM = mat(0x3a3f66, { rough: 0.85 }), shoeM = mat(0xcfd2d6, { rough: 0.6 }), nailM = mat(0x0a0608, { rough: 0.22, metal: 0.25 });
  const hairM = new THREE.MeshStandardMaterial({ color: 0x070505, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const skullM = new THREE.MeshStandardMaterial({ color: 0x0b0909, roughness: 0.95 });
  const capM = new THREE.MeshStandardMaterial({ color: 0x070505, roughness: 0.95, metalness: 0 });
  const plainM = new THREE.MeshStandardMaterial({ map: gownTex('plain'), roughness: 0.95, side: THREE.DoubleSide }), sleeveM = plainM;

  const S = { d: -1, t: 0, posed: false, base: null, curl: [0, 0], spread: [0, 0], look: [0, 0], slip: 0, hipsWorldY: 2 };
  const parts = { root, rig, hips, torso: spine };

  // ---- legs
  const legs = [];
  for (const sgn of [1, -1]) {
    const hp = new THREE.Group(); hips.add(hp);
    const thighM = add(hp, tube(0.66), skinM), kneeBall = add(hp, BALL, skinM);
    const kn = new THREE.Group(); hp.add(kn); const shinM = add(kn, tube(0.62), skinM), ankBall = add(kn, BALL, skinM);
    const pT = add(hp, tube(0.82), pantsM), pS = add(kn, tube(0.9), pantsM);
    const foot = new THREE.Group(); kn.add(foot);
    // long thin bony foot like the hands: heel, a raised narrow arch, a ball, five long toes with dark nails
    add(foot, BALL, skinM, [0, -0.055, -0.035], [0, 0, 0], [0.032, 0.03, 0.05]);                 // heel
    add(foot, BALL, skinM, [0, -0.048, 0.1], [0.05, 0, 0], [0.024, 0.02, 0.14]);                   // arch / instep
    add(foot, BALL, skinM, [0, -0.07, 0.205], [0, 0, 0], [0.043, 0.017, 0.045]);                   // ball of the foot
    const toes = []; for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.021, len = 0.085 - Math.abs(i - 0.8) * 0.009;
      toes.push(add(foot, BALL, skinM, [x, -0.074, 0.25 + len * 0.5], [0, (i - 2) * 0.05, 0], [0.0095, 0.0085, len * 0.5]));
      toes.push(add(foot, BALL, nailM, [x * 1.05, -0.068, 0.25 + len * 0.98], [0, 0, 0], [0.0075, 0.005, 0.014])); }
    legs.push({ sgn, hp, kn, foot, thighM, shinM, kneeBall, ankBall, pT, pS, toes });
  }
  parts.legL = legs[0].hp; parts.legR = legs[1].hp; parts.kneeL = legs[0].kn; parts.kneeR = legs[1].kn; parts.footL = legs[0].foot; parts.footR = legs[1].foot;
  // pelvis (shows only in trousers)
  const pelvis = add(hips, BALL, pantsM, [0, -0.02, 0]);

  // ---- skirt (nightgown) + torn rags
  const skirtLen = 1.32;
  const skirtG = new THREE.Group(); hips.add(skirtG);
  const skirt = add(skirtG, skirtGeo(o.seed, 0.148, 0.58, skirtLen, hi ? 64 : 32, hi ? 18 : 10), skirtM, [0, 0.12, 0]); skirt.castShadow = true;
  const rags = [], rr = rng(o.seed + 5), nrag = 0;
  for (let i = 0; i < nrag; i++) {
    const th = i / nrag * TAU + rr() * 0.15, h = 0.22 + rr() * 0.4, w = 0.1 + rr() * 0.12;
    const pv = new THREE.Group(); const rad = 0.495 * (0.97 + rr() * 0.06);
    pv.position.set(Math.sin(th) * rad, 0.12 - skirtLen + 0.02 + (rr() - 0.5) * 0.1, Math.cos(th) * rad * 0.95); pv.rotation.y = th; skirtG.add(pv);
    const m = add(pv, ragCardGeo(w, h), ragM); m.castShadow = false; rags.push({ pv, ph: rr() * 6.28, amp: 0.04 + rr() * 0.07 });
  }
  parts.skirt = skirtG;

  // ---- bodice, yoke, neck, head
  const bodice = add(spine, bodiceGeo(o.seed, hi ? 56 : 28), gownM);
  const yoke = add(spine, BALL, plainM); yoke.visible = false;
  const neck = new THREE.Group(); spine.add(neck);
  const neckM = add(neck, tube(1.05, 16), skinM); neckM.rotation.x = Math.PI;
  const head = new THREE.Group(); neck.add(head);
  parts.head = head; parts.neck = neck;

  // skull + hair cap + bun + ears
  const skull = add(head, sph(1, 48, 32), skullM);
  const capGeo = new THREE.SphereGeometry(1, 40, 24, 0, TAU, 0, 1.25);
  const cap = add(head, capGeo, capM); cap.rotation.x = -0.64;
  const bun = add(head, BALL, capM);
  const ears = [-1, 1].map((s) => add(head, BALL, skullM));

  // face plate (rebuilt when the disguise changes)
  const NU = hi ? 56 : 32, NV = hi ? 72 : 40;
  const plateG = new THREE.Group(); head.add(plateG); parts.mask = plateG;
  const plateGeo = new THREE.PlaneGeometry(2, 2, NU, NV);
  const uvs = plateGeo.attributes.uv; for (let i = 0; i < uvs.count; i++) { /* PlaneGeometry uv already 0..1 (u right, v up) */ }
  const U = { mix: { value: 0 }, eye: { value: new THREE.Vector4(0.42, 0.12, 0.27, 0.22) }, slant: { value: 0.0 } };
  const texA = faceTex('mask'), texB = faceTex('mum'), bump = faceTex('bump', false);
  const plateM = new THREE.MeshPhysicalMaterial({ map: texA, bumpMap: bump, bumpScale: 2.2, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.14, side: THREE.DoubleSide });
  plateM.onBeforeCompile = (sh) => {
    sh.uniforms.uMapB = { value: texB }; sh.uniforms.uMix = U.mix; sh.uniforms.uEye = U.eye; sh.uniforms.uSlant = U.slant;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMapB; uniform float uMix; uniform vec4 uEye; uniform float uSlant;')
      .replace('#include <map_fragment>', `
        vec4 tA = texture2D( map, vMapUv ), tB = texture2D( uMapB, vMapUv ); vec4 tc = mix( tA, tB, uMix ); diffuseColor *= tc;
        vec2 pn = vMapUv * 2.0 - 1.0; vec2 qe = vec2( abs( pn.x ) - uEye.x, pn.y - uEye.y - ( abs( pn.x ) - uEye.x ) * uSlant );
        if ( dot( qe / uEye.zw, qe / uEye.zw ) < 1.0 ) discard; if ( tc.a < 0.5 ) discard;`);
  };
  const plate = new THREE.Mesh(plateGeo, plateM); plate.castShadow = true; plate.receiveShadow = true; plateG.add(plate);
  const rimM = new THREE.MeshStandardMaterial({ color: 0xcfc6b2, roughness: 0.4 });
  const rims = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 28), rimM); plateG.add(m); return m; });
  const nose = add(head, BALL, skullM);

  // eyes
  const eyes = new THREE.Group(); head.add(eyes); parts.eyes = eyes;
  const eyeList = [-1, 1].map((s) => {
    const g = new THREE.Group(); eyes.add(g);
    const wM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.08, metalness: 0.0 });
    const white = add(g, BALL, wM), iM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2 }), iris = add(g, BALL, iM, [0, 0, 0], [0, 0, 0]);
    const pupil = add(g, BALL, new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.2 }));
    const glM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), glint = new THREE.Mesh(BALL, glM); g.add(glint);
    const glint2 = new THREE.Mesh(BALL, glM); g.add(glint2);
    return { s, g, white, wM, iris, iM, pupil, glint, glint2 };
  });

  // ---- hair strands (vertex-shader ribbons: length, gravity (head-local), sway are uniforms)
  const HS = hi ? 420 : 150, SEG = 9;
  const hairU = { uLen: { value: 1 }, uDown: { value: V3(0, -1, 0) }, uT: { value: 0 }, uKick: { value: 0.3 } };
  const hr = rng(o.seed + 99), hpos = [], hroot = [], hout = [], hpar = [], hidx = [], hnorm = [];
  let nS = 0;
  while (nS < HS) {
    // root on the hair cap (cap frame: polar p from the tilted crown axis, azimuth a)
    const p = L(0.55, 1.22, Math.pow(hr(), 0.6)), a = hr() * TAU;
    let x = Math.sin(p) * Math.sin(a), yC = Math.cos(p), z = Math.sin(p) * Math.cos(a);
    // tilt back by 0.64 rad around X (same as cap)
    const ct = Math.cos(-0.64), st = Math.sin(-0.64); const y = yC * ct - z * st, zz = yC * st + z * ct; z = zz;
    if (z > -0.12 && Math.abs(x) < 0.74) continue;                       // keep the face clear
    const out = V3(x * 0.55, 0, (z >= 0 ? 1 : -1) * 0.85 * (0.4 + Math.abs(z))).normalize();
    const lenF = 0.7 + hr() * 0.75, ph = hr() * 6.28;
    for (let j = 0; j <= SEG; j++) for (const side of [-1, 1]) {
      hpos.push(0, 0, 0); hroot.push(x, y, z); hout.push(out.x, out.y, out.z); hpar.push(j / SEG, side, ph, lenF); hnorm.push(out.x, out.y, out.z);
    }
    const b = nS * (SEG + 1) * 2; for (let j = 0; j < SEG; j++) { const q = b + j * 2; hidx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    nS++;
  }
  for (let k = 0; k < 14; k++) {   // strays: a few strands drape over one side of the mask
    const a = 0.55 + hr() * 0.5, x = -Math.sin(a) * (0.1 + hr() * 0.4), yy = Math.cos(a) * 0.93 + 0.0, z = Math.sin(a) * 0.5 + 0.35;
    const nrm = V3(x, yy, z).normalize(), out = V3(x * 0.5, 0.0, 1.0).normalize(), lenF = 0.22 + hr() * 0.3, ph = hr() * 6.28;
    for (let j = 0; j <= SEG; j++) for (const side of [-1, 1]) { hpos.push(0, 0, 0); hroot.push(nrm.x, nrm.y, nrm.z); hout.push(out.x, out.y, out.z); hpar.push(j / SEG, side, ph, lenF); hnorm.push(out.x, out.y, out.z); }
    const b = nS * (SEG + 1) * 2; for (let j = 0; j < SEG; j++) { const q = b + j * 2; hidx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    nS++;
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(hpos, 3)); hg.setAttribute('aRoot', new THREE.Float32BufferAttribute(hroot, 3));
  hg.setAttribute('aOut', new THREE.Float32BufferAttribute(hout, 3)); hg.setAttribute('aPar', new THREE.Float32BufferAttribute(hpar, 4)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(hnorm, 3)); hg.setIndex(hidx);
  hg.boundingSphere = new THREE.Sphere(V3(0, 0, 0), 4);
  const hairMat = hairM.clone(); hairMat.roughness = 0.4; hairMat.metalness = 0.12;
  hairMat.onBeforeCompile = (sh) => {
    // sheen: a cold fresnel glow plus glossy bands along each strand, so the black hair catches the porch light
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHs; varying float vHp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHs; varying float vHp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hf = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.2 );
        float hb = 0.35 + 0.65 * pow( 0.5 + 0.5 * sin( vHs * 11.0 + vHp * 6.0 ), 6.0 );
        totalEmissiveRadiance += vec3( 0.10, 0.12, 0.2 ) * hf * hb * ( 0.5 + 0.7 * vHs );`);
    Object.assign(sh.uniforms, { uLen: hairU.uLen, uDown: hairU.uDown, uT: hairU.uT, uKick: hairU.uKick, uHead: { value: hairU.head } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRoot; attribute vec3 aOut; attribute vec4 aPar; uniform float uLen, uT, uKick; uniform vec3 uDown; uniform vec4 uHead;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( aOut );')
      .replace('#include <begin_vertex>', `
        vHs = aPar.x; vHp = aPar.z;
        float s = aPar.x * aPar.w * uLen; vec3 dn = normalize( uDown ); vec3 lat = normalize( cross( dn, aOut ) );
        vec3 rt = aRoot * uHead.xyz + vec3(0.0, uHead.w, 0.0);
        float kv = 0.65 + 0.7 * fract( aPar.z * 7.31 ); vec3 p = rt + aOut * uKick * kv * ( 1.0 - exp( -s * 5.0 ) ) + dn * s + lat * sin( s * 7.0 + aPar.z + uT * 1.1 ) * 0.02 * s + aOut * cos( s * 5.0 + aPar.z * 2.0 + uT * 0.8 ) * 0.015 * s;
        p += lat * aPar.y * 0.0042 * ( 1.0 - aPar.x * 0.8 );
        vec3 transformed = p;`);
  };
  hairU.head = new THREE.Vector4(0.2, 0.3, 0.2, 0.3);
  const strands = new THREE.Mesh(hg, hairMat); strands.frustumCulled = false; strands.castShadow = false; head.add(strands); parts.hair = strands;

  // ---- arms
  const arms = [];
  for (const sgn of [1, -1]) {
    const sh = new THREE.Group(); spine.add(sh);
    const upperM = add(sh, tube(0.85), skinM), shBall = add(sh, BALL, skinM);
    const el = new THREE.Group(); sh.add(el); const foreM = add(el, tube(0.72), skinM), elBall = add(el, BALL, skinM);
    const sleeve = add(sh, tube(1.45), plainM), cuff = add(sh, BALL, plainM);
    const hand = buildHand(skinM, nailM, sgn, hi); el.add(hand.g);
    arms.push({ sgn, sh, el, upperM, foreM, shBall, elBall, sleeve, cuff, hand });
  }
  parts.armL = arms[0].sh; parts.armR = arms[1].sh; parts.elbowL = arms[0].el; parts.elbowR = arms[1].el; parts.handL = arms[0].hand.g; parts.handR = arms[1].hand.g;

  // ---------------------------------------------------------------- the disguise: an R6 mum stretched a little too tall
  // lathe-monster parameter: the monster itself only goes 0 -> M_MAX (a partly humanised monster); past FADE0 the R6 mum takes over
  const M_MAX = 0.35, FADE0 = 0.55, FADE1 = 0.66, TALL = 1.18;
  const monsterK = (d) => M_MAX * clamp(d / FADE0, 0, 1);
  const dx = tallMotherDims(M_MAX), H_X = (dx.ankle + dx.thigh + dx.shin) * 0.89 + dx.neckY + dx.neck + dx.Ry * 1.64;
  const r6 = makeR6(R6_PRESETS.mum); r6.setFace('wrongSmile'); parts.r6 = r6;
  const r6g = new THREE.Group(); r6g.add(r6.root); root.add(r6g); r6g.visible = false;
  { // a longer neck: lift the head and fill the gap with a skin box (the R6 rig itself has no neck)
    const hd = r6.parts.head, up = hd.parent, nk = new THREE.Mesh(new THREE.BoxGeometry(R6_DIM.head[0] * 0.5, 0.2, R6_DIM.head[2] * 0.5), new THREE.MeshStandardMaterial({ color: R6_SKIN.light, roughness: 0.6 }));
    hd.position.y += 0.14; nk.position.set(0, R6_DIM.torso[1] + 0.04, 0); nk.castShadow = true; up.add(nk);
  }
  const fadeMats = { mon: [], r6: [] };
  { // own copies of every material so the two bodies can dither in and out independently (R6 materials are shared and cached)
    const cl = new Map();
    r6.root.traverse((m) => { if (!m.isMesh) return; const f = (x) => { if (!cl.has(x)) cl.set(x, x.clone()); return cl.get(x); }; m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); });
    cl.forEach((m) => { m.userData.t0 = m.transparent; m.userData.dw0 = m.depthWrite; fadeMats.r6.push(m); });
    const seen = new Set();
    rig.traverse((m) => { if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { if (seen.has(x)) return; seen.add(x); x.userData.t0 = x.transparent; x.userData.dw0 = x.depthWrite; fadeMats.mon.push(x); }); });
  }
  // a clean cross-fade: real transparency (no depth writes) only while the blend is running
  const setOp = (arr, a) => arr.forEach((m) => { m.opacity = a; const want = m.userData.t0 || a < 0.998; if (m.transparent !== want) { m.transparent = want; m.depthWrite = want ? false : m.userData.dw0; m.needsUpdate = true; } });
  function setR6Fade(dReq) {
    const a = ss(FADE0, FADE1, dReq);
    S.r6a = a; r6g.visible = a > 0.002; rig.visible = a < 0.998;
    setOp(fadeMats.mon, 1 - a); setOp(fadeMats.r6, a);
    const k = ss(FADE1, 1, dReq), sy = L(H_X / 1.95 * 0.97, TALL, k), sx = 1 / Math.pow(sy, 0.5);
    r6g.scale.set(sx, sy, sx); S.r6sy = sy;
  }
  const _a = V3(), _b = V3(), _c = V3();
  const rigPos = (o3, out) => rig.worldToLocal(o3.getWorldPosition(out));
  // copies the monster's solved limb directions onto the R6 mum (rig space -> R6 joint angles)
  function poseR6(j) {
    r6g.position.copy(rig.position); r6g.rotation.y = rig.rotation.y;
    const lean = j.lean * 0.9, drop = Math.min(0.12, Math.max(0, (0.955 - j.hip) * 0.5));
    const arm = (a) => {
      const S0 = rigPos(a.sh, _a), W = rigPos(a.hand.g, _b), v = _c.copy(W).sub(S0).normalize();
      const fwd = Math.atan2(v.z, -v.y) - lean * 0.9, out = clamp(Math.asin(clamp(v.x * a.sgn, -1, 1)), 0.05, 1.3);
      return [fwd, 0, out];
    };
    const leg = (lg) => {
      const H = rigPos(lg.hp, _a), A = rigPos(lg.foot, _b), v = _c.copy(A).sub(H).normalize();
      return [clamp(Math.atan2(v.z, -v.y) * 1.35, -0.95, 1.1), 0, 0.03];
    };
    r6.pose({ body: { y: -drop }, lean: [lean, j.twist, j.roll], head: [j.hx + j.nk * 0.6, j.hy, j.hz], armL: arm(arms[0]), armR: arm(arms[1]), legL: leg(legs[0]), legR: leg(legs[1]) });
  }

  // ---------------------------------------------------------------- layout (everything that depends on `disguise`)
  let D = tallMotherDims(0);
  const plateXY = (u, v, d) => {
    const dm = tallMotherDims(d), w = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v), L(2.3, 2.6, d)))) * (1 - L(0.3, 0.0, d) * (1 - v) * 0.5);
    return [dm.hw * u * w, dm.hh * v + dm.Ry * 0.82];
  };
  const plateZ = (x, y, d, dm) => { const yy = (y - dm.Ry * 0.82) / dm.Ry, xx = x / dm.Rx; return dm.Rz * Math.sqrt(Math.max(0, 1 - xx * xx - yy * yy)) + 0.012; };
  function layout(dReq) {
    S.d = dReq; const d = monsterK(dReq); S.m = d; D = tallMotherDims(d); const dm = D; setR6Fade(dReq);
    const pk = ss(0.45, 0.95, d), pk2 = ss(0.6, 1.0, d), skinK = d;
    // tints
    skinM.color.setRGB(L(0.95, 1.55, skinK), L(0.98, 1.0, skinK), L(1.05, 0.72, skinK));
    gownM.color.setRGB(L(1, 0.4, d), L(1, 0.15, d), L(1, 1.2, d)); skirtM.color.copy(gownM.color); ragM.color.copy(gownM.color); plainM.color.copy(gownM.color);
    hairM.color.setRGB(L(0.03, 0.18, d), L(0.02, 0.095, d), L(0.02, 0.07, d)); capM.color.copy(hairM.color); hairMat.color.copy(hairM.color); skullM.roughness = L(0.95, 0.6, ss(0.3, 1, d));
    skullM.color.setRGB(L(0.04, 0.7, ss(0.3, 1, d)), L(0.035, 0.32, ss(0.3, 1, d)), L(0.035, 0.15, ss(0.3, 1, d)));
    shoeM.color.setRGB(L(0.62, 0.46, ss(0.5, 1, d)), L(0.64, 0.07, ss(0.5, 1, d)), L(0.68, 0.14, ss(0.5, 1, d)));
    // legs
    for (const lg of legs) {
      lg.hp.position.set(lg.sgn * dm.hipW, 0, 0);
      lg.thighM.scale.set(dm.rThigh, dm.thigh, dm.rThigh); lg.kneeBall.scale.setScalar(dm.rThigh * 0.7 * 1.1); lg.kneeBall.position.y = -dm.thigh;
      lg.kn.position.y = -dm.thigh; lg.shinM.scale.set(dm.rThigh * 0.66, dm.shin, dm.rThigh * 0.66); lg.ankBall.scale.setScalar(dm.rShin * 0.8); lg.ankBall.position.y = -dm.shin;
      lg.foot.position.y = -dm.shin;
      lg.pT.scale.set(dm.rThigh * 1.35, dm.thigh * pk, dm.rThigh * 1.35); lg.pT.visible = pk > 0.02;
      lg.pS.scale.set(dm.rThigh * 0.66 * 1.35, dm.shin * pk2, dm.rThigh * 0.66 * 1.35); lg.pS.visible = pk2 > 0.02;
      lg.foot.scale.setScalar(L(1, 0.62, d)); lg.toes.forEach((t) => (t.visible = d < 0.6));
    }
    pelvis.scale.set(dm.hipW * 2.2, 0.17, 0.2); pelvis.visible = pk > 0.15;
    // skirt
    skirtG.visible = d < 0.85;
    // torso
    const sy = dm.neckY / 1.12; bodice.scale.set(dm.bodW / 0.84, sy, dm.bodD / 0.7); yoke.scale.set(dm.shW + 0.03, L(0.065, 0.1, d), L(0.12, 0.2, d)); yoke.position.y = dm.neckY - 0.06;
    neck.position.y = dm.neckY - 0.04; neckM.scale.set(dm.rNeck, dm.neck, dm.rNeck);
    // arms
    for (const a of arms) {
      a.sh.position.set(a.sgn * dm.shW, dm.neckY - 0.09, 0); a.upperM.scale.set(dm.rArm, dm.upper, dm.rArm); a.shBall.scale.setScalar(dm.rArm * 1.3);
      a.el.position.y = -dm.upper; a.foreM.scale.set(dm.rArm * 0.85, dm.fore, dm.rArm * 0.85); a.elBall.scale.setScalar(dm.rArm * 1.0); a.hand.g.position.y = -dm.fore; a.hand.g.scale.setScalar(dm.handS);
      const sl = ss(0.35, 1, d) * 0.55; a.sleeve.scale.set(dm.rArm * 1.45, Math.max(0.001, dm.upper * sl), dm.rArm * 1.45); a.sleeve.visible = sl > 0.02; a.cuff.scale.set(dm.rArm * 1.45, dm.rArm * 1.3, dm.rArm * 1.45);
    }
    // head
    head.position.y = dm.neck;
    skull.position.y = dm.Ry * 0.82; skull.scale.set(dm.Rx, dm.Ry, dm.Rz);
    cap.position.y = dm.Ry * 0.82; cap.scale.set(dm.Rx * 1.035, dm.Ry * 1.035, dm.Rz * 1.035);
    const bk = ss(0.35, 1, d); bun.visible = bk > 0.02; bun.scale.setScalar(0.17 * bk); bun.position.set(0, dm.Ry * 0.82 + dm.Ry * 0.78, -dm.Rz * 0.5);
    ears.forEach((e, i) => { const s = i ? 1 : -1; e.position.set(s * dm.Rx * 0.97, dm.Ry * 0.78, -dm.Rz * 0.05); e.scale.set(0.02 + 0.05 * d, 0.03 + 0.07 * d, 0.03 + 0.05 * d); e.visible = d > 0.35; });
    nose.position.set(0, dm.Ry * 0.82 - dm.hh * 0.12, plateZ(0, dm.Ry * 0.82 - dm.hh * 0.12, d, dm) + 0.01); nose.scale.setScalar(0.06 * ss(0.3, 1, d)); nose.visible = d > 0.3;
    // plate
    const pa = plateGeo.attributes.position, uvv = plateGeo.attributes.uv;
    for (let i = 0; i < pa.count; i++) {
      const u = uvv.getX(i) * 2 - 1, v = uvv.getY(i) * 2 - 1, [x, y] = plateXY(u, v, d);
      let z = plateZ(x, y, d, dm);
      const nb = 0.04 * (1 - d) * Math.exp(-Math.pow(x / 0.032, 2) - Math.pow((y - dm.Ry * 0.82 + dm.hh * 0.1) / (dm.hh * 0.28), 2));   // mask nose ridge
      z += nb + 0.012 * Math.sin(u * 3.1) * (1 - d) * 0;
      pa.setXYZ(i, x, y, z);
    }
    pa.needsUpdate = true; plateGeo.computeVertexNormals(); plateGeo.computeBoundingSphere();
    const rx = L(0.27, 0.33, d), ry = L(0.215, 0.36, d), ex = L(0.42, 0.45, d), ey = L(0.14, 0.12, d);
    U.eye.value.set(ex, ey, rx, ry); U.slant.value = L(-0.3, 0.0, d); U.mix.value = ss(0.05, 0.95, d);
    plateM.roughness = L(0.26, 0.55, d); plateM.clearcoat = L(0.85, 0.12, d); plateM.bumpScale = L(2.2, 0.0, d);
    rimM.color.setRGB(L(0.83, 0.86, d), L(0.77, 0.58, d), L(0.67, 0.4, d));
    const wfac = plateXY(1, ey, d)[0] / dm.hw, ek = ss(0.2, 1, d), ek2 = ss(0.25, 1, d);
    eyeList.forEach((e, i) => {
      const s = e.s, [px, py] = plateXY(s * ex, ey, d), pz = plateZ(px, py, d, dm), r = L(0.075, 0.14, d), dz = L(-(0.012 + 0.075), -0.05, d);
      e.g.position.set(px, py, pz + dz); e.g.scale.setScalar(r); e.r = r;
      e.wM.color.setRGB(L(0.015, 0.95, ek), L(0.015, 0.94, ek), L(0.015, 0.9, ek)); e.wM.roughness = L(0.6, 0.25, d);
      e.iM.color.setRGB(L(0.01, 0.22, ek2), L(0.01, 0.1, ek2), L(0.01, 0.05, ek2));
      const ik = Math.max(0.001, L(0.0, 0.62, ek)), pk3 = Math.max(0.001, L(0, 0.3, ek));
      e.iris.position.set(0, 0, 0.62); e.iris.scale.set(ik, ik, 0.4); e.pupil.position.set(0, 0, 0.93); e.pupil.scale.set(pk3, pk3, 0.12);
      const rm = rims[i]; rm.position.set(px, py, pz - 0.003); rm.scale.set(rx * dm.hw * wfac * 1.0, ry * dm.hh * 1.0, 0.07); rm.rotation.z = -s * L(0.3, 0, d); rm.visible = d < 0.9;
    });
    const hs = new THREE.Vector4(dm.Rx, dm.Ry, dm.Rz, dm.Ry * 0.82); hairU.head.copy(hs);
    hairU.uLen.value = L(1.0, 0.0, ss(0.1, 0.8, d)); hairU.uKick.value = L(0.3, 0.12, d);
    S.dims = dm;
  }

  // ---------------------------------------------------------------- pose
  const tmpV = V3(), pole = { L: V3(0.3, -0.1, -0.9), R: V3(-0.3, -0.1, -0.9) }, legPole = V3(0, 0, -1);
  function applyFingers() {
    arms.forEach((a, i) => {
      const cu = S.curl[i], sp = S.spread[i], tr = S.t;
      a.hand.fingers.forEach((f, k) => {
        const tremor = (0.05 + 0.05 * (1 - cu)) * Math.sin(tr * (5 + k * 1.3) + k * 2 + i), wob = Math.pow(Math.max(0, Math.sin(tr * 0.9 + k * 1.7 + i * 2.2)), 20) * 0.35;
        const base = cu * (k === 4 ? 1 : 1) + 0.07 * (1 - cu) + tremor * 0.3 + wob * (1 - cu);
        if (k < 4) { f.segs[0].rotation.x = -clamp(base, 0, 1.2) * 1.15; f.segs[1].rotation.x = -clamp(base, 0, 1.2) * 1.5; f.segs[2].rotation.x = -clamp(base, 0, 1.2) * 1.2; f.segs[0].rotation.z = (k - 1.5) * 0.015 + (k - 1.5) * sp * 0.2; }
        else { f.segs[0].rotation.x = -cu * 0.5 - 0.1; f.segs[0].rotation.y = -a.sgn * (0.2 + cu * 0.7); f.segs[1].rotation.x = -cu * 0.9; }
      });
    });
  }
  function orientHand(a, palm) {
    // twist the hand about the forearm axis until the palm (+Z of the hand) faces `palm` (rig space)
    a.hand.g.rotation.y = 0; rig.updateMatrixWorld(true);
    const rq = rig.getWorldQuaternion(new THREE.Quaternion()).invert();
    const z0 = V3(0, 0, 1).transformDirection(a.hand.g.matrixWorld).applyQuaternion(rq), fd = V3(0, -1, 0).transformDirection(a.el.matrixWorld).applyQuaternion(rq);
    const A = fd.clone().negate(), p0 = z0.clone().addScaledVector(fd, -z0.dot(fd)), p1 = palm.clone().addScaledVector(fd, -palm.dot(fd));
    if (p0.lengthSq() < 1e-6 || p1.lengthSq() < 1e-6) return; p0.normalize(); p1.normalize();
    a.hand.g.rotation.y = Math.atan2(A.dot(p0.clone().cross(p1)), p0.dot(p1));
  }

  const J = { hip: 0.955, sway: 0, yaw: 0, hipTwist: 0, hipRoll: 0, lean: 0, twist: 0, roll: 0, nk: 0, nz: 0, stretch: 0, hx: 0, hy: 0, hz: 0, fL: 0.2, fR: 0.2, sL: 0.1, sR: 0.1, maskSlip: 0 };
  function applyPose(p = {}) {
    const j = { ...J, ...p };
    const d = clamp(j.disguise ?? S.dRequested ?? o.disguise, 0, 1); S.dRequested = d;
    if (Math.abs(d - S.d) > 1e-4) layout(d);
    const dm = D, straight = dm.ankle + dm.thigh + dm.shin;
    rig.position.set(...(j.pos ?? [0, 0, 0])); rig.rotation.y = j.yaw;
    const hipY = straight * j.hip; S.hipsWorldY = hipY;
    hips.position.set(j.sway, hipY, 0); hips.rotation.set(0, j.hipTwist, j.hipRoll);
    spine.rotation.set(j.lean, j.twist, j.roll);
    neck.rotation.set(j.nk, 0, j.nz);
    const stretch = 1 + j.stretch * 0.9; neckM.scale.y = dm.neck * stretch; head.position.y = dm.neck * stretch;
    head.rotation.set(j.hx, j.hy, j.hz);
    // gown clearance: bunch up as the hips drop
    const sk = clamp((hipY + 0.04 - 0.03) / (skirtLen + 0.04), 0.22, 1); skirtG.scale.set(1 / Math.sqrt(sk), sk, 1 / Math.sqrt(sk)); skirtG.position.y = 0;
    skirtG.rotation.x = -(j.lean) * 0.25;
    // mask slip
    const mk = S.m, sl = Math.max(j.maskSlip, 4 * (mk / 0.7) * (1 - mk / 0.7) * 0.9); S.slip = sl; plateG.position.set(sl * 0.05, -sl * 0.02 - 0.0, 0.005 * sl); plateG.rotation.set(0, 0, -sl * 0.18);
    rig.updateMatrixWorld(true);
    // legs (IK, knees bend backward)
    const legT = [j.footL ?? [dm.hipW * 1.05, 0, 0], j.footR ?? [-dm.hipW * 1.05, 0, 0]];
    legs.forEach((lg, i) => {
      const f = legT[i], S0 = rig.worldToLocal(lg.hp.getWorldPosition(tmpV.clone())), T = V3(f[0], dm.ankle + f[1], f[2]);
      const sol = solve2(S0, T, dm.thigh, dm.shin, legPole); setLimb(rig, lg.hp, lg.kn, sol, legPole);
    });
    rig.updateMatrixWorld(true);
    legs.forEach((lg, i) => {   // flat feet
      const knq = lg.kn.getWorldQuaternion(new THREE.Quaternion()), rq = rig.getWorldQuaternion(new THREE.Quaternion());
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i ? j.footYawR : j.footYawL) ?? 0, 0)).premultiply(rq);
      lg.foot.quaternion.copy(knq.invert().multiply(want));
    });
    // arms
    const armK = [j.armL, j.armR], FK = [j.aLf !== undefined || j.aLs !== undefined || j.aLe !== undefined, j.aRf !== undefined || j.aRs !== undefined || j.aRe !== undefined];
    arms.forEach((a, i) => {
      const key = i ? 'R' : 'L', pl = pole[key];
      if (FK[i] && !armK[i]) {
        const f = j['a' + key + 'f'] ?? 0, s2 = j['a' + key + 's'] ?? 0.08, e = j['a' + key + 'e'] ?? 0.2;
        a.sh.rotation.set(-f, 0, a.sgn * s2); a.el.rotation.set(-e, 0, 0);
      } else {
        const S0 = rig.worldToLocal(a.sh.getWorldPosition(tmpV.clone()));
        let T, P = pl.clone(), palm = V3(-a.sgn, 0, 0.1);
        const spec = armK[i];
        if (spec) { T = V3(...spec.to); if (spec.pole) P = V3(...spec.pole); if (spec.palm) palm = V3(...spec.palm); }
        else { const hk = j['hang' + key] ?? 0.95, rch = (dm.upper + dm.fore) * hk; T = S0.clone().add(V3(a.sgn * (0.07 + dm.rArm * 1.2) + (j['hangX' + key] ?? 0), -rch, 0.03 + (j['hangZ' + key] ?? 0))); }
        const sol = solve2(S0, T, dm.upper, dm.fore, P); setLimb(rig, a.sh, a.el, sol, P);
        a._palm = palm;
      }
    });
    rig.updateMatrixWorld(true);
    arms.forEach((a, i) => { if (a._palm) { orientHand(a, a._palm); a._palm = null; } else a.hand.g.rotation.y = -a.sgn * Math.PI / 2; });
    S.curl[0] = j.fL; S.curl[1] = j.fR; S.spread[0] = j.sL; S.spread[1] = j.sR; S.look = j.look ?? [0, 0];
    applyFingers();
    // hair gravity in head space
    rig.updateMatrixWorld(true);
    const hq = head.getWorldQuaternion(new THREE.Quaternion()).invert(); hairU.uDown.value.set(0, -1, 0).applyQuaternion(hq);
    if (S.r6a > 0.002) poseR6(j);
    S.base = j;
  }
  const pose = (p) => { S.posed = true; applyPose(p); };

  function update(t) {
    S.t = t; hairU.uT.value = t;
    if (!S.posed) applyPose(TALL_MOTHER_POSES.idle(t)); else applyFingers();
    // rags sway
    rags.forEach((r, i) => { r.pv.rotation.x = Math.sin(t * 1.6 + r.ph) * r.amp + Math.sin(t * 0.7 + r.ph * 2) * 0.03; r.pv.rotation.z = Math.cos(t * 1.3 + r.ph) * r.amp * 0.6; });
    // glints wander
    eyeList.forEach((e, i) => {
      const lx = S.look[0] * 0.5 + Math.sin(t * 0.6 + i) * 0.04, ly = S.look[1] * 0.5 + Math.sin(t * 0.43 + i * 2) * 0.03, dd = S.m;
      const place = (m, x, y) => { const z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); m.position.set(x, y, z * 1.0); };
      place(e.glint, -0.3 + lx, 0.36 + ly); e.glint.scale.setScalar(L(0.05, 0.1, dd) * (1 + 0.25 * Math.sin(t * 7 + i * 3)));
      place(e.glint2, 0.28 + lx, -0.3 + ly); e.glint2.scale.setScalar(L(0.02, 0.05, dd)); e.glint2.visible = dd > 0.4;
      e.pupil.position.x = lx * 0.3; e.iris.position.x = lx * 0.3;
    });
    bodice.scale.y = D.neckY / 1.12 * (1 + 0.004 * Math.sin(t * 2.0));
  }

  layout(clamp(o.disguise, 0, 1)); S.dRequested = o.disguise;
  const rigObj = { root, parts, pose, update, setDisguise: (d) => pose({ ...(S.base ?? TALL_MOTHER_POSES.idle(0)), disguise: d }), opts: o, heightM: 4 };
  applyPose(TALL_MOTHER_POSES.idle(0)); update(0);
  rigObj.measure = () => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root, true); };
  const bb = rigObj.measure(); rigObj.heightM = Math.round((bb.max.y - Math.min(0, bb.min.y)) * 100) / 100; root.userData.heightM = rigObj.heightM;
  root.userData.rig = rigObj;
  return rigObj;
}

// ------------------------------------------------------------------------------------------------ poses (closed form in t)
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const step = (t, period, hold = 0.5) => { const p = ((t / period) % 1 + 1) % 1; return smooth(clamp((p - hold) / (1 - hold))); };  // pause, then a quick move
const pulse = (x, w) => Math.max(0, 1 - Math.abs(x) / w);
const twitch = (t, ph, rate = 1.3, k = 24) => Math.pow(Math.max(0, sin(t * rate + ph)), k);

function walkCycle(t, o = {}) {
  const T = o.T ?? 3.2, A = o.A ?? 0.52, lift = o.lift ?? 0.42, dir = o.dir ?? 1, sw = o.swing ?? 0.4;
  const leg = (ph) => { const f = (((t / T + ph) % 1) + 1) % 1; if (f < sw) { const u = f / sw, e = smooth(u); return [dir * (-A + 2 * A * e), lift * sin(PI * u) * (0.6 + 0.4 * sin(PI * u))]; } const u = (f - sw) / (1 - sw); return [dir * (A - 2 * A * u), 0]; };
  const [zL, yL] = leg(0), [zR, yR] = leg(0.5);
  return { footL: [0.19, yL, zL], footR: [-0.19, yR, zR], phase: sin(2 * PI * t / T) };
}

export const TALL_MOTHER_POSES = {
  // standing, arms hanging to the floor, head a little off-true, fingers twitching now and then
  idle: (t = 0) => ({ hip: 0.89, lean: 0.1 + 0.012 * sin(t * 1.1), twist: 0.02 * sin(t * 0.5), nk: 0.1, hx: 0.1 + 0.025 * sin(t * 0.4), hy: 0.05 * sin(t * 0.3), hz: 0.06 + 0.04 * sin(t * 0.37) + 0.12 * twitch(t, 1, 0.5, 40), sway: 0.02 * sin(t * 0.5), hangL: 0.94 + 0.01 * sin(t * 0.8), hangR: 0.94 + 0.01 * sin(t * 0.8 + 1), fL: 0.05 + 0.35 * twitch(t, 0.3, 0.9), fR: 0.02 + 0.35 * twitch(t, 2.3, 0.7) }),
  // stilted walk: long, high, deliberate steps (backward knees), arms trailing along the floor, head jerks forward on each step
  walk: (t = 0, o = {}) => { const w = walkCycle(t, o), k = w.phase; return { ...w, hip: 0.945 + 0.02 * Math.abs(k), lean: 0.12, twist: 0.09 * k, hipTwist: -0.12 * k, nk: 0.08, hx: 0.08 + 0.05 * pulse(((t / (o.T ?? 3.2)) * 2 % 1) - 0.4, 0.2), hy: -0.05 * k, hz: 0.07 + 0.06 * sin(t * 0.7), sway: 0.05 * k, hangL: 0.94, hangR: 0.94, hangZL: -0.15 * k - 0.1, hangZR: 0.15 * k - 0.1, fL: 0.3, fR: 0.3 }; },
  // lean in over the viewer: neck stretching, arms hanging wide, fingers splayed
  loom: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.7 - 1.2); return { hip: 0.9, lean: 0.35 + 0.2 * k, nk: 0.15 + 0.25 * k, stretch: 0.3 + 0.55 * k, hx: 0.35 + 0.1 * k, hz: 0.1 + 0.1 * sin(t * 0.5), hy: 0.04 * sin(t * 0.6), hangL: 0.9, hangR: 0.9, hangXL: 0.28, hangXR: -0.28, hangZL: 0.25, hangZR: 0.25, fL: 0.1, fR: 0.1, sL: 0.9, sR: 0.9, footL: [0.2, 0, 0.1], footR: [-0.2, 0, -0.12], sway: 0.02 * sin(t * 0.6) }; },
  // right arm stretched out toward the camera / person, fingers spread and trembling; left hangs
  reach: (t = 0, o = {}) => { const k = smooth(clamp(t / 1.2)), z = 0.4 + 1.9 * k; return { hip: 0.93, lean: 0.25 * k + 0.1, twist: -0.25 * k, hx: 0.12, hz: 0.12 + 0.05 * sin(t * 2), nk: 0.1, stretch: 0.2 * k, armR: { to: [o.x ?? -0.35, o.y ?? 2.15 - 0.4 * k, z + 0.1], pole: [-0.6, -0.5, -0.4], palm: [0, -0.6, 0.8] }, hangL: 0.94, fR: 0.05 + 0.08 * sin(t * 9) * 0.5, sR: 1, fL: 0.3 }; },
  // arm lunges out, hand snaps shut, drags back. Loops every 2.6 s
  grab: (t = 0, o = {}) => { const p = ((t % 2.6) + 2.6) % 2.6; const out = smooth(clamp(p / 0.55)), shut = smooth(clamp((p - 0.55) / 0.12)), back = smooth(clamp((p - 0.95) / 1.1)); const z = 0.5 + 1.75 * out * (1 - 0.55 * back);
    return { hip: 0.9, lean: 0.3 * out + 0.1, twist: -0.3 * out, hz: 0.08, hx: 0.2 * out, stretch: 0.15 * out, armR: { to: [o.x ?? -0.3, (o.y ?? 1.35) - 0.5 * back, z], pole: [-0.5, -0.6, -0.3], palm: [0, -0.7, 0.7] }, hangL: 0.94, fR: shut * 1.0 + (1 - out) * 0.2, sR: (1 - shut) * 0.9 * out, fL: 0.3 }; },
  // bent at the peephole: knees folded backwards, torso over, neck straight up, head tilted 90 degrees so the mask faces the door
  peek: (t = 0, o = {}) => { const doorZ = o.doorZ ?? 1.05, ey = o.eyeY ?? 1.55, pz = doorZ - (o.reach ?? 1.62), br = 0.012 * sin(t * 1.3);
    return { hip: 0.3, lean: 1.25 + br, nk: -0.55, stretch: 0, hx: -0.7, hy: 0, hz: 1.45 + 0.04 * sin(t * 0.8), pos: [0, 0, pz], footL: [0.34, 0, -0.1], footR: [-0.3, 0, -0.4],
      armR: { to: [-0.45, ey + 0.35, doorZ - 0.06 - pz], pole: [-0.7, -0.3, -0.2], palm: [0, 0, 1] }, hangL: 0.9, hangZL: 0.35, hangXL: 0.15, fR: 0.1, sR: 0.9, fL: 0.4, look: [0, 0] }; },
  crouchUnderDoor: (t = 0) => ({ hip: 0.52, lean: 0.9, nk: -0.6, hx: 0.25, hz: 0.12 * sin(t * 0.6), stretch: 0.1, footL: [0.34, 0, 0.1], footR: [-0.34, 0, -0.5], hangL: 0.9, hangR: 0.9, hangZL: 0.4, hangZR: 0.4, fL: 0.35, fR: 0.35 }),
  // three slow knocks on a door in front of her (door plane at doorZ), upright, head tilted, smiling
  knock: (t = 0, o = {}) => { const doorZ = o.doorZ ?? 1.1, h = o.height ?? 1.5, c = ((t % 3.0) + 3.0) % 3.0; const hit = pulse(c - 0.4, 0.07) + pulse(c - 1.0, 0.07) + pulse(c - 1.6, 0.07);
    const draw = 0.12 * (1 - hit); return { hip: 0.95, lean: 0.14, twist: -0.12, hx: 0.05, hz: 0.1 + 0.03 * sin(t), nk: 0.05, armR: { to: [-0.28, h, doorZ - 0.3 - draw - 0.12 * smooth(pulse(c - 0.3, 0.7) * 0)], pole: [-0.8, -0.6, -0.1], palm: [0, -1, 0.1] }, hangL: 0.94, fR: 1, fL: 0.25, sway: 0, footL: [0.19, 0, 0.0], footR: [-0.19, 0, 0.06] }; },
  // the signature: the head slowly rolls sideways to ~80 degrees and sits there, then snaps back
  headTilt: (t = 0) => { const p = ((t % 6) + 6) % 6, a = smooth(clamp((p - 0.5) / 2.2)), b = smooth(clamp((p - 4.4) / 0.18)); const k = a * (1 - b); return { ...TALL_MOTHER_POSES.idle(t), hz: 1.35 * k, nz: 0.15 * k, hy: 0.0, hx: 0.05, stretch: 0.15 * k, hip: 0.96, maskSlip: 0.25 * k }; },
  // walking away while the right hand drags something behind her; head turned right round, smiling back
  drag: (t = 0, o = {}) => { const w = walkCycle(t, { T: 3.6, A: 0.42, lift: 0.3, ...o }), k = w.phase; return { ...w, hip: 0.9, lean: 0.35, twist: 0.45, hipTwist: -0.12 * k, nk: 0.1, hy: -2.0, hx: 0.05, hz: 0.18, armR: { to: [-0.45, 0.62 + 0.04 * k, -1.1 - 0.08 * k], pole: [-0.7, -0.3, 0.2], palm: [0.3, -0.3, 1] }, hangL: 0.9, hangZL: 0.15, fR: 1, fL: 0.4, sway: 0.04 * k }; },
};
