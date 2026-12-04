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

// ------------------------------------------------------------------ items taken from children (real shapes + painted textures)
function vc(g, k) { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// extrude a flat silhouette, project the texture straight onto the front/back (u,v from x,y inside the bounds)
function slab(shape, bounds, depth, bevel = 0.012) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 6 });
  const [x0, y0, x1, y1] = bounds, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0));
  g.translate(0, 0, -depth / 2); return g;
}
function rrShape(w, h, rt, rb) {
  const s = new THREE.Shape(), X = -w / 2, Y = -h / 2;
  s.moveTo(X + rb, Y); s.lineTo(X + w - rb, Y); s.quadraticCurveTo(X + w, Y, X + w, Y + rb); s.lineTo(X + w, Y + h - rt); s.quadraticCurveTo(X + w, Y + h, X + w - rt, Y + h);
  s.lineTo(X + rt, Y + h); s.quadraticCurveTo(X, Y + h, X, Y + h - rt); s.lineTo(X, Y + rb); s.quadraticCurveTo(X, Y, X + rb, Y); return s;
}
const BPW = 0.3, BPH = 0.4;
function backpackGeo() { return slab(rrShape(BPW, BPH, 0.12, 0.045), [-BPW / 2, -BPH / 2, BPW / 2, BPH / 2], 0.1, 0.018); }
function backpackTex() {
  return canvasTex(192, 256, (g, w, h) => {
    const r = rng(5);
    g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.06)'; g.lineWidth = 1; for (let y = 0; y < h; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }    // weave
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * w, r() * h, 5 + r() * 14, 3 + r() * 9, r() * 3, 0, 7); g.fill(); }
    const edge = (x, y, ww, hh, rad, fill, line = 'rgba(15,12,10,0.8)', lw = 3) => { g.beginPath(); g.roundRect(x, y, ww, hh, rad); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = line; g.lineWidth = lw; g.stroke(); };
    // side mesh pockets
    edge(w * 0.02, h * 0.5, w * 0.17, h * 0.42, 10, '#a8a8a8'); edge(w * 0.81, h * 0.5, w * 0.17, h * 0.42, 10, '#a8a8a8');
    // top flap with curved lower edge
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * 0.34); g.quadraticCurveTo(w / 2, h * 0.5, 0, h * 0.34); g.closePath(); g.fillStyle = '#e4e4e4'; g.fill(); g.strokeStyle = 'rgba(15,12,10,0.85)'; g.lineWidth = 3; g.stroke();
    g.setLineDash([6, 5]); g.strokeStyle = 'rgba(30,25,20,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, h * 0.31); g.quadraticCurveTo(w / 2, h * 0.46, w - 10, h * 0.31); g.stroke(); g.setLineDash([]);
    // buckle
    edge(w * 0.4, h * 0.38, w * 0.2, h * 0.07, 3, '#1a1816', '#000', 2); g.fillStyle = '#8a8478'; g.fillRect(w * 0.43, h * 0.395, w * 0.14, h * 0.04);
    // front pocket + zip
    edge(w * 0.18, h * 0.55, w * 0.64, h * 0.36, 12, '#d6d6d6'); g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.22, h * 0.6); g.lineTo(w * 0.78, h * 0.6); g.stroke();
    g.setLineDash([2, 3]); g.strokeStyle = '#999'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.22, h * 0.6); g.lineTo(w * 0.78, h * 0.6); g.stroke(); g.setLineDash([]);
    edge(w * 0.74, h * 0.6, w * 0.05, h * 0.06, 2, '#222', '#000', 1);
    // reflective stripe, badge, scuffs
    g.fillStyle = 'rgba(245,245,235,0.95)'; g.fillRect(w * 0.2, h * 0.8, w * 0.6, h * 0.025);
    g.fillStyle = 'rgba(20,20,20,0.8)'; g.beginPath(); g.arc(w * 0.3, h * 0.72, 11, 0, 7); g.fill(); g.fillStyle = '#eee'; g.beginPath(); g.arc(w * 0.3, h * 0.72, 5, 0, 7); g.fill();
    const gr = g.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.55)'); g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5);
    // straps
    for (const x of [w * 0.04, w * 0.96]) { g.fillStyle = 'rgba(10,8,8,0.88)'; g.fillRect(x - 6, h * 0.08, 12, h * 0.9); }
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  });
}
// hoodie lying flat, arms hanging
function jacketGeo() {
  const s = new THREE.Shape(), R = [[0.13, -0.24], [0.13, 0.1], [0.13, 0.13], [0.2, 0.15], [0.3, -0.17], [0.295, -0.24], [0.2, -0.235], [0.145, -0.04]];
  s.moveTo(-0.13, -0.24); s.lineTo(0.13, -0.24); s.lineTo(0.27, -0.24); s.lineTo(0.29, -0.17); s.lineTo(0.2, 0.15); s.lineTo(0.12, 0.17);
  s.lineTo(0.09, 0.2); s.lineTo(0.075, 0.27); s.quadraticCurveTo(0, 0.32, -0.075, 0.27); s.lineTo(-0.09, 0.2); s.lineTo(-0.12, 0.17); s.lineTo(-0.2, 0.15); s.lineTo(-0.29, -0.17); s.lineTo(-0.27, -0.24); s.closePath();
  return slab(s, [-0.31, -0.26, 0.31, 0.33], 0.028, 0.01);
}
function jacketTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const r = rng(9), X = (x) => (x + 0.31) / 0.62 * w, Y = (y) => (0.33 - y) / 0.59 * h;
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 1; for (let x = 0; x < w; x += 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    // folds
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = X(-0.12 + r() * 0.24), y = Y(-0.2 + r() * 0.3); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 30, y + 14, x + (r() - 0.5) * 40, y + 28 + r() * 20); g.stroke(); }
    for (const sg of [-1, 1]) { g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(X(sg * 0.2), Y(0.1 - i * 0.07)); g.quadraticCurveTo(X(sg * 0.225), Y(0.07 - i * 0.07), X(sg * 0.2), Y(0.04 - i * 0.07)); g.stroke(); } }
    // ribbed hem and cuffs (dark), body seam
    g.fillStyle = 'rgba(25,22,20,0.55)'; g.fillRect(X(-0.135), Y(-0.19), X(0.135) - X(-0.135), Y(-0.245) - Y(-0.19));
    for (const sg of [-1, 1]) { g.save(); g.translate(X(sg * 0.25), Y(-0.205)); g.rotate(sg * 0.2); g.fillRect(-26, -9, 52, 20); g.restore(); }
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(-0.135), Y(-0.04)); g.lineTo(X(-0.2), Y(0.14)); g.moveTo(X(0.135), Y(-0.04)); g.lineTo(X(0.2), Y(0.14)); g.stroke();
    // hood opening + drawstrings
    g.fillStyle = 'rgba(15,12,12,0.7)'; g.beginPath(); g.ellipse(X(0), Y(0.21), 0.04 * w / 0.62, 0.05 * h / 0.59, 0, 0, PI * 2); g.fill();
    g.strokeStyle = 'rgba(235,235,225,0.9)'; g.lineWidth = 3; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(X(sg * 0.04), Y(0.14)); g.quadraticCurveTo(X(sg * 0.06), Y(0.0), X(sg * 0.055), Y(-0.06)); g.stroke(); g.fillStyle = '#eee'; g.fillRect(X(sg * 0.055) - 3, Y(-0.06), 6, 11); }
    // zip + pockets
    g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(0), Y(0.12)); g.lineTo(X(0), Y(-0.235)); g.stroke(); g.setLineDash([2, 3]); g.strokeStyle = '#aaa'; g.lineWidth = 2; g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(X(sg * 0.1), Y(-0.1)); g.lineTo(X(sg * 0.055), Y(-0.17)); g.stroke(); }
    // sleeve stripes
    g.fillStyle = 'rgba(240,240,230,0.9)'; for (const sg of [-1, 1]) { g.save(); g.translate(X(sg * 0.26), Y(-0.09)); g.rotate(sg * 0.2); g.fillRect(-20, -3, 40, 6); g.fillRect(-20, 7, 40, 3); g.restore(); }
    const gr = g.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.4)'); g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5);
  });
}
// sneaker: tinted upper + untinted (cream) sole, toe cap and laces
function shoeGeos() {
  const up = new THREE.Shape(); // profile in (z = length, y = height), toe toward +z
  up.moveTo(-0.15, 0); up.lineTo(-0.155, 0.1); up.quadraticCurveTo(-0.14, 0.125, -0.1, 0.125); up.lineTo(-0.085, 0.11); up.quadraticCurveTo(-0.05, 0.135, -0.015, 0.14); up.lineTo(0.03, 0.115);
  up.quadraticCurveTo(0.09, 0.09, 0.13, 0.06); up.quadraticCurveTo(0.165, 0.035, 0.16, 0); up.closePath();
  const u = new THREE.ExtrudeGeometry(up, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8 }); u.translate(0, 0, -0.035);
  u.rotateY(-PI / 2); // length along z (toe +z), width along x
  const sole = new THREE.Shape(); sole.moveTo(-0.16, -0.035); sole.lineTo(0.15, -0.035); sole.quadraticCurveTo(0.2, -0.03, 0.18, 0.01); sole.lineTo(-0.16, 0.01); sole.closePath();
  const sg = new THREE.ExtrudeGeometry(sole, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 }); sg.translate(0, 0, -0.04); sg.rotateY(-PI / 2);
  const toe = new THREE.SphereGeometry(0.5, 10, 8); toe.scale(0.15, 0.085, 0.13); toe.translate(0, 0.03, 0.13);
  const parts = [sg.toNonIndexed(), toe.toNonIndexed()];
  for (let i = 0; i < 3; i++) { const l = new THREE.BoxGeometry(0.1, 0.012, 0.014); l.rotateX(0.5); l.translate(0, 0.118 - i * 0.016 + 0.0, -0.045 + i * 0.045); parts.push(l.toNonIndexed()); }
  const lo = mergeGeometries(parts); u.computeVertexNormals(); lo.computeVertexNormals();
  return { upper: u, lower: lo };
}

function faceTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(31), X = (ux) => (0.5 + ux * 0.5) * w, Y = (uy) => (0.5 - uy * 0.5) * h;
    g.fillStyle = '#aaa596'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const a = r() < 0.5; g.fillStyle = a ? `rgba(120,110,100,${0.03 + r() * 0.06})` : `rgba(235,228,212,${0.04 + r() * 0.07})`; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 36, 6 + r() * 26, r() * 3, 0, 7); g.fill(); }
    // bruised, sunken rings round the sockets and the mouth, grey-blue veins at the temples
    for (const sg of [-1, 1]) { const gr = g.createRadialGradient(X(sg * 0.4), Y(0.2), 4, X(sg * 0.4), Y(0.2), 80); gr.addColorStop(0, 'rgba(40,30,44,0.8)'); gr.addColorStop(0.6, 'rgba(70,52,66,0.4)'); gr.addColorStop(1, 'rgba(70,52,66,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,84,110,0.5)'; g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { let x = X(sg * (0.7 + r() * 0.2)), y = Y(0.45 + r() * 0.2); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += sg * (-8 + r() * 14); y += 8 + r() * 12; g.lineTo(x, y); } g.stroke(); } }
    const lg = g.createLinearGradient(0, Y(-0.4), 0, Y(-0.72)); lg.addColorStop(0, 'rgba(90,50,50,0)'); lg.addColorStop(0.5, 'rgba(90,50,50,0.35)'); lg.addColorStop(1, 'rgba(90,50,50,0)'); g.fillStyle = lg; g.fillRect(0, Y(-0.4), w, Y(-0.72) - Y(-0.4));
    g.fillStyle = 'rgba(60,45,40,0.18)'; for (let i = 0; i < 700; i++) g.fillRect(r() * w, r() * h, 1.5, 1.5);       // pores
    g.strokeStyle = 'rgba(60,45,45,0.4)'; g.lineWidth = 1; for (let k = 0; k < 18; k++) { let x = r() * w, y = h * 0.35 + r() * h * 0.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30); g.stroke(); }
  });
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

  // items: real backpacks, hoodies and sneakers, hung upright in overlapping rows like a quilt
  const V = (x, y, z) => new THREE.Vector3(x, y, z), col = new THREE.Color(), Mx = new THREE.Matrix4();
  const mkI = (geo, mt, n) => { const im = new THREE.InstancedMesh(geo, mt, n); im.castShadow = im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); torso.add(im); return im; };
  const bpMat = new THREE.MeshStandardMaterial({ map: backpackTex(), roughness: 0.9, side: THREE.DoubleSide }), jkMat = new THREE.MeshStandardMaterial({ map: jacketTex(), roughness: 0.95, side: THREE.DoubleSide });
  const shUpMat = new THREE.MeshStandardMaterial({ roughness: 0.82 }), shLoMat = new THREE.MeshStandardMaterial({ color: 0xcdc4ae, roughness: 0.7 });
  const nB = low ? 90 : 170, nJ = low ? 26 : 56, cordN = low ? 9 : 18, SG = shoeGeos();
  const bp = mkI(backpackGeo(), bpMat, nB), jk = mkI(jacketGeo(), jkMat, nJ), shU = mkI(SG.upper, shUpMat, cordN * 2), shL = mkI(SG.lower, shLoMat, cordN * 2);
  const cords = mkI(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), mat(0x2a2420, { rough: 1 }), cordN);
  const frame = (n, spin, tilt) => { const z = n.clone(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); const m = new THREE.Matrix4().makeBasis(x, y, z); m.multiply(new THREE.Matrix4().makeRotationX(-tilt)); if (spin) m.multiply(new THREE.Matrix4().makeRotationZ(spin)); return m; };
  const place = (im, i, th, y, size, spin, off, color, tilt) => {
    const rr = rAt(y) + off, n = V(sin(th), -dRdY(y), cos(th)).normalize(), m = frame(n, spin, tilt);
    m.setPosition(rr * sin(th), y, rr * cos(th)); m.scale(V(size, size, size)); im.setMatrixAt(i, m); col.copy(dull(color, 0.55)).multiplyScalar(0.95); im.setColorAt(i, col);
  };
  { let ib = 0, ij = 0, c = 0; const ROWS = low ? 5 : 7;
    for (let row = 0; row < ROWS; row++) {
      const y = 0.17 + row * (1.17 / (ROWS - 1)), n = Math.max(6, Math.round(PI * 2 * rAt(y) / 0.24)), th0 = r() * 7;
      for (let k = 0; k < n; k++) {
        if (r() < 0.08) continue;
        const th = th0 + (k + (r() - 0.5) * 0.35) / n * PI * 2, off = 0.03 + (ROWS - 1 - row) * 0.018 + ((c++ * 0.37) % 1) * 0.05, color = PAL[(r() * PAL.length) | 0];
        if (r() < 0.3 && ij < nJ) place(jk, ij++, th, y + 0.03, 0.78 + r() * 0.3, (r() - 0.5) * 0.3, off, color, 0.1);
        else if (ib < nB) place(bp, ib++, th, y, 0.82 + r() * 0.38, (r() - 0.5) * 0.4, off, color, 0.08 + r() * 0.1);
      }
    }
    while (ib < nB) { Mx.makeScale(0, 0, 0); bp.setMatrixAt(ib++, Mx); } while (ij < nJ) { Mx.makeScale(0, 0, 0); jk.setMatrixAt(ij++, Mx); } }
  // faded bands of rope and strap that hold the quilt together
  const bandMat = mat(0x1c1612, { rough: 0.9 });
  for (const y of [0.42, 0.88, 1.3]) { const b = put(torso, new THREE.TorusGeometry(rAt(y) + 0.015, 0.03, 6, 48), bandMat, 0, y, 0, PI / 2); b.scale.set(1, 1, 1); }
  const hang = [];
  for (let i = 0; i < cordN; i++) {
    const th = (i / cordN) * PI * 2 + (r() - 0.5) * 0.2, c1 = PAL[(r() * PAL.length) | 0], c2 = r() < 0.7 ? c1 : PAL[(r() * PAL.length) | 0];
    const A = V(rAt(0.0) * sin(th), 0.0, rAt(0.0) * cos(th)), n = V(sin(th), 0, cos(th)), drop = 0.3 + r() * 0.35, heel = A.clone().add(V(0, -drop, 0)).addScaledVector(n, 0.07), sq = 0.8 + r() * 0.15, ph = r() * 6.28;
    for (let j = 0; j < 2; j++) {
      const tg = V(cos(th), 0, -sin(th)).multiplyScalar(j ? 0.5 : -0.5), toe = tg.add(n.clone().multiplyScalar(0.05)).add(V(0, -0.95, 0)).normalize();
      const x = n.clone().cross(toe).normalize(), yy = toe.clone().cross(x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, yy, toe));
      hang.push({ i: i * 2 + j, cord: i, A, heel, q, sq, th, ph }); col.copy(dull(j ? c2 : c1, 0.55)).multiplyScalar(1.1); shU.setColorAt(i * 2 + j, col);
    }
  }
  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), axis = new THREE.Vector3(), sw = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Sv = new THREE.Vector3();
  const setHang = (t) => {
    for (const h of hang) {
      const ang = sin(t * 1.2 + h.ph) * 0.2 + sin(t * 2.9 + h.ph * 2) * 0.05; axis.set(cos(h.th), 0, -sin(h.th));
      sw.setFromAxisAngle(axis, ang); const d = tmpV.copy(h.heel).sub(h.A).applyQuaternion(sw), E = h.A.clone().add(d);
      tmpQ.copy(sw).multiply(h.q); const P = E.clone().add(new THREE.Vector3(0, 0, 0.14 * h.sq).applyQuaternion(tmpQ)); Sv.set(h.sq, h.sq, h.sq); Mx.compose(P, tmpQ, Sv); shU.setMatrixAt(h.i, Mx); shL.setMatrixAt(h.i, Mx);
      const len = d.length(), dir = d.clone().normalize(), cq = new THREE.Quaternion().setFromUnitVectors(Y, dir); Mx.compose(h.A.clone().addScaledVector(d, 0.5), cq, Sv.set(1, len, 1)); cords.setMatrixAt(h.cord, Mx);
    }
    shU.instanceMatrix.needsUpdate = true; shL.instanceMatrix.needsUpdate = true; cords.instanceMatrix.needsUpdate = true;
  };
  setHang(0);
  [bp, shU, jk].forEach((im) => { if (im.instanceColor) im.instanceColor.needsUpdate = true; });

  // ---------------- head: hood + pale face with too many eyes
  const head = grp(torso, 0, 1.48, 0.06), eyes = [];
  const hood = put(head, new THREE.SphereGeometry(1, 40, 28, PI / 2 + 0.62, PI * 2 - 1.24), surface('cloth', { size: 256, repeat: [2, 2], color: 0xb09a48, dirt: 0.9 }), 0, 0.42, -0.02); hood.scale.set(0.6, 0.72, 0.66); hood.material = hood.material.clone(); hood.material.side = THREE.FrontSide;
  const hoodIn = put(head, new THREE.SphereGeometry(1, 36, 24, PI / 2 + 0.62, PI * 2 - 1.24), mat(0x040302, { rough: 1, side: THREE.BackSide }), 0, 0.42, -0.02); hoodIn.scale.set(0.585, 0.7, 0.64);
  { const peak = put(head, new THREE.ConeGeometry(0.2, 0.55, 12), hood.material, 0, 1.05, -0.38, -2.0); peak.scale.set(1, 1, 0.8); }
  for (const sg of [1, -1]) { const ph = PI / 2 + sg * 0.62, cp = []; for (let k = 0; k <= 24; k++) { const th = 0.06 + (k / 24) * (PI - 0.7); cp.push(new THREE.Vector3(-cos(ph) * sin(th) * 0.6, 0.42 + cos(th) * 0.72, -0.02 + sin(ph) * sin(th) * 0.66)); }
    put(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 40, 0.04, 6), hood.material); }
  // face: a gaunt, sculpted skull-face (sunken sockets, hollow cheeks, long nose, mouth sewn shut), eyes are glossy black beads like a spider's
  const FS = [0.205, 0.44, 0.17], FC = [0, 0.4, 0.14];
  const dent = (x, y, x0, y0, rx, ry) => Math.exp(-(((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2));
  const faceF = (ux, uy) => {                                    // radial factor + ambient occlusion at a unit-sphere face point
    const ax = Math.abs(ux);
    const sock = dent(ax, uy, 0.4, 0.2, 0.22, 0.17), cheek = dent(ax, uy, 0.5, -0.3, 0.24, 0.22), brow = dent(ax, uy, 0.36, 0.42, 0.28, 0.07), nose = dent(ux, uy, 0, -0.02, 0.07, 0.3), nostril = dent(ax, uy, 0.1, -0.24, 0.06, 0.05),
      mouth = dent(ux, uy, 0, -0.4 - 0.05 * (ux / 0.8) ** 2, 0.8, 0.035), chin = dent(ux, uy, 0, -0.84, 0.3, 0.1), temple = dent(ax, uy, 0.85, 0.3, 0.14, 0.3);
    return { f: 1 - 0.55 * sock - 0.2 * cheek + 0.08 * brow + 0.3 * nose - 0.1 * nostril - 0.05 * mouth + 0.06 * chin - 0.06 * temple, ao: 1 - 0.9 * sock - 0.5 * cheek - 0.5 * nostril - 0.6 * mouth - 0.25 * temple + 0.1 * brow };
  };
  const faceG = new THREE.SphereGeometry(1, 80, 64); { const p = faceG.attributes.position, cl = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); let f = 1, ao = 1; if (z > 0) { const q = faceF(x, y), w = smooth(clamp(z / 0.35, 0, 1)); f = 1 + (q.f - 1) * w; ao = 1 + (q.ao - 1) * w; }
      const tp = 1 - 0.38 * Math.pow(clamp(-y, 0, 1), 1.4); p.setXYZ(i, x * f * FS[0] * tp, y * f * FS[1], z * f * FS[2] * (0.75 + 0.25 * tp)); cl[i * 3] = cl[i * 3 + 1] = cl[i * 3 + 2] = clamp(0.12 + 0.9 * ao, 0.1, 1.0); }
    faceG.setAttribute('color', new THREE.BufferAttribute(cl, 3)); { const uv = faceG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / FS[0] / 2 / (1 - 0.38 * Math.pow(clamp(-p.getY(i) / FS[1], 0, 1), 1.4)) * 1.0, 0.5 + p.getY(i) / FS[1] / 2); } faceG.computeVertexNormals(); }
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex(), vertexColors: true, roughness: 0.78, metalness: 0 });
  put(head, faceG, faceMat, FC[0], FC[1], FC[2]);
  { const fl = new THREE.PointLight(0x9fb4cc, 0.45, 0.55, 2); fl.position.set(-0.12, 0.62, 0.5); head.add(fl); }
  const surf = (ux, uy, lift = 0) => { const q = faceF(ux, uy), z = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy)), tp = 1 - 0.38 * Math.pow(clamp(-uy, 0, 1), 1.4); return [FC[0] + ux * q.f * FS[0] * tp, FC[1] + uy * q.f * FS[1], FC[2] + z * q.f * FS[2] * (0.75 + 0.25 * tp) + lift]; };
  // eyes: [ux, uy, radius (m)] on the face surface
  const eyeDefs = [[-0.4, 0.2, 0.05], [0.4, 0.2, 0.042], [-0.34, 0.5, 0.017], [0.34, 0.5, 0.017], [0, 0.66, 0.014], [-0.66, 0.3, 0.015], [0.66, 0.3, 0.015], [-0.56, -0.02, 0.012], [0.56, -0.02, 0.012]];
  const bead = mat(0x030203, { rough: 0.12, metal: 0.2 }), glint = eyeMat(0xcfe8b0, 1.4);
  eyeDefs.forEach(([ux, uy, rr], i) => {
    const [x, y, z] = surf(ux, uy, rr * 0.35), e = grp(head, x, y, z); put(e, new THREE.SphereGeometry(rr, 16, 12), bead);
    const pupil = put(e, new THREE.SphereGeometry(rr * 0.2, 8, 6), glint, 0, 0, rr * 0.93); pupil.scale.set(1, 1.4, 0.5);
    e.userData = { pupil, base: pupil.position.clone(), ph: i * 1.7, rr }; eyes.push(e);
    if (i < 2) { const h = halo(0xb8e0a0, rr * 4, 0.07); h.position.set(0, 0, rr * 1.4); e.add(h); }
  });
  { // the mouth: a long seam, far too wide, sewn shut with thick black thread
    const seam = [], N = 40; for (let k = 0; k <= N; k++) { const ux = -0.8 + 1.6 * k / N, uy = -0.4 - 0.05 * (ux / 0.8) ** 2; const [x, y, z] = surf(ux, uy, 0.003); seam.push(new THREE.Vector3(x, y, z)); }
    put(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 60, 0.0045, 5), mat(0x0a0506, { rough: 0.7 }));
    const thread = mat(0x120a0a, { rough: 0.8 });
    for (let k = 0; k < 11; k++) { const ux = -0.68 + 1.36 * k / 10, uy = -0.4 - 0.05 * (ux / 0.8) ** 2, [x, y, z] = surf(ux, uy, 0.006), st = put(head, new THREE.BoxGeometry(0.005, 0.05, 0.004), thread, x, y, z, 0, 0, 0.35 * (k % 2 ? 1 : -1)); st.rotation.y = -ux * 0.9; }
  }
  { // lank strands of hair from under the hood, hanging down past the cheeks
    const hr = mat(0x0c0a08, { rough: 0.6 }); const rr = rng(o.seed + 3);
    for (let k = 0; k < 14; k++) { const sg = k % 2 ? 1 : -1, ux = sg * (0.62 + rr() * 0.4), [x, y, z] = surf(ux, 0.55 + rr() * 0.3, 0.004), L = 0.35 + rr() * 0.4, pts = [];
      for (let j = 0; j <= 6; j++) { const u = j / 6; pts.push(new THREE.Vector3(x + sg * 0.02 * u + sin(u * 3 + k) * 0.012, y - u * L, z + 0.012 + sin(u * 2 + k * 2) * 0.012 + u * 0.01)); }
      put(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0032, 4), hr); }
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
