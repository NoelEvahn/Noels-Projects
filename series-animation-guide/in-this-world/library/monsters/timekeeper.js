// The Timekeeper: a ~28 m clock-faced colossus. Cracked-glass clock head with ticking hands, a ribcage of turning brass gears, a hinged
// jaw, a swinging pendulum in the chest, long riveted brass/rust limbs, venting steam. Story: every year it eats a child unless it fails a dare.
//
//   makeTimekeeper(opts) -> { root, parts, pose(p), update(t, cam), heightM }
//     opts: { detail: 'high'|'low', seed, time: [h, m] (clock reads this when t=0; it creeps to midnight), glow (core/dial glow 0..1.5) }
//     parts: head, jaw, torso, armL, armR (shoulder pivots), elbowL/R, handL/R, legL, legR (hip pivots), kneeL/R, footL/R, face (dial group),
//            clockHands {hour, minute, second}, pendulum, core, bells, gears[], steam[]
//   pose(p): p keys (all optional, radians unless noted)
//     bob (m), lean (torso pitch, + forward), twist, roll, rotY (pelvis yaw), hx hy hz (head pitch(+down)/yaw/roll), jaw 0..1, ring 0..1 (bells shake),
//     aLf aLs aLe wL, aRf aRs aRe wR (shoulder forward swing / sideways raise / elbow bend / wrist roll), gL gR (grip 0..1, fingers),
//     lLf lLk lRf lRk (hip swing / knee bend), freeze 0..1 + freezeAt (time the gears stopped), plant (default true: lowest foot stays on the ground)
//   TIMEKEEPER_POSES: idle(t) walk(t) loom(t) reach(t) grab(t) jawOpen(t, k) freezeTime(t, k, t0)
import * as THREE from 'three';
import { eyeMat, halo, NIGHT } from '../shaders.js';
import { rng, canvasTex, clamp, lerp, smooth } from '/lib/util.js';
import { mk, bbox, put, gearTrain, rivets, steam, TAU, hash1, taperTube, gearGeo, boxUV } from './b_kit.js';

const HIP_Y = 12.5, L1 = 5.8, L2 = 5.7, ANK = 1.0, SPINE_Y = 13.4;
const ease = (u) => 1 - Math.exp(-u * 24) * Math.cos(u * 42);   // tick overshoot: 0 -> ~1 with a little bounce

// ---------------------------------------------------------------- textures
function dialTexture() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(5), grd = g.createRadialGradient(512, 512, 40, 512, 512, 512);
    grd.addColorStop(0, '#bfae88'); grd.addColorStop(0.65, '#9c8a62'); grd.addColorStop(1, '#4a3c24'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const x = r() * w, y = r() * h, rad = 8 + r() * 70, a = 0.03 + r() * 0.1, q = g.createRadialGradient(x, y, 0, x, y, rad);
      q.addColorStop(0, r() < 0.5 ? `rgba(80,52,24,${a})` : `rgba(46,40,30,${a})`); q.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 46; i++) { const x = 100 + r() * 820, y0 = r() * 500, len = 60 + r() * 380; const q = g.createLinearGradient(0, y0, 0, y0 + len); q.addColorStop(0, 'rgba(70,36,14,0.0)'); q.addColorStop(0.2, `rgba(86,40,16,${0.1 + r() * 0.2})`); q.addColorStop(1, 'rgba(70,36,14,0)'); g.fillStyle = q; g.fillRect(x, y0, 2 + r() * 5, len); }
    g.save(); g.translate(512, 512);
    g.strokeStyle = '#2a1b0c'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 468, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 330, 0, TAU); g.stroke();
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * TAU); g.fillStyle = '#2a1b0c'; g.fillRect(-(i % 5 ? 3 : 6), -462, i % 5 ? 6 : 12, i % 5 ? 24 : 42); g.restore(); }
    const NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 120px "Times New Roman", Georgia, serif';
    NUM.forEach((n, i) => { g.save(); g.rotate(i / 12 * TAU); g.translate(0, -392); g.scale(0.78, 1); g.lineWidth = 11; g.strokeStyle = '#1d1208'; g.strokeText(n, 0, 0); g.fillStyle = i % 4 === 0 ? '#e0b64a' : '#c8a13f'; g.fillText(n, 0, 0); g.restore(); });
    g.restore();
    for (let i = 0; i < 220; i++) { const x = r() * w, y = r() * h; g.fillStyle = `rgba(20,12,6,${r() * 0.25})`; g.fillRect(x, y, 1 + r() * 3, 1 + r() * 3); }
  });
}
function crackTexture() {
  return canvasTex(1024, 1024, (g, w) => {
    const r = rng(21); g.lineCap = 'round'; g.lineJoin = 'round';
    const web = (cx, cy, spokes, len, wd) => {
      for (let i = 0; i < spokes; i++) { let a = i / spokes * TAU + (r() - 0.5) * 0.3, x = cx, y = cy, L = len * (0.5 + r() * 0.8);
        g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 9; s++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * L / 9; y += Math.sin(a) * L / 9; g.lineTo(x, y); }
        g.strokeStyle = 'rgba(235,245,255,0.9)'; g.lineWidth = wd * (0.7 + r() * 0.6); g.stroke(); }
      for (let k = 1; k < 5; k++) { const rr = k * len * 0.14; g.beginPath(); const a0 = r() * TAU, sw = 1.2 + r() * 2.2; for (let s = 0; s <= 14; s++) { const a = a0 + sw * s / 14, jr = rr * (0.92 + r() * 0.16); const px = cx + Math.cos(a) * jr, py = cy + Math.sin(a) * jr; s ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.strokeStyle = 'rgba(220,235,250,0.55)'; g.lineWidth = wd * 0.5; g.stroke(); }
    };
    web(690, 330, 15, 560, 3.2); web(290, 720, 8, 300, 2.6); web(820, 760, 6, 210, 2);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 560); for (let i = 1; i <= 12; i++) g.lineTo(40 + i * 70, 560 + (r() - 0.5) * 120 + i * 8); g.stroke();
  }, { srgb: true });
}
function subdialTexture() {
  return canvasTex(256, 256, (g) => {
    const q = g.createRadialGradient(128, 128, 4, 128, 128, 128); q.addColorStop(0, '#fff2b8'); q.addColorStop(0.5, '#e8a640'); q.addColorStop(1, '#6a3a12'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    g.translate(128, 128); g.strokeStyle = '#2a1608'; g.lineWidth = 5; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.beginPath(); g.moveTo(0, -122); g.lineTo(0, -98); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.lineWidth = 3; g.stroke();
  });
}
function handGeo(len, w, tail, thick = 0.07) {
  const s = new THREE.Shape(), P = [[-0.18 * w, -tail], [0.18 * w, -tail], [0.22 * w, 0], [0.12 * w, 0.55 * len], [0.5 * w, 0.6 * len], [0.12 * w, 0.7 * len], [0.06 * w, len], [-0.06 * w, len], [-0.12 * w, 0.7 * len], [-0.5 * w, 0.6 * len], [-0.12 * w, 0.55 * len], [-0.22 * w, 0]];
  P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: thick * 0.25, bevelSegments: 1 });
}
const sstr = (c) => new THREE.MeshStandardMaterial(c);

export function makeTimekeeper(opts = {}) {
  const o = { detail: 'high', seed: 7, time: [11, 58], glow: 1, ...opts }, low = o.detail === 'low', TS = low ? 256 : 512;
  const R = rng(o.seed), root = new THREE.Group(); root.name = 'Timekeeper';
  const parts = { gears: [], steam: [] }, trains = [], upd = [];
  // ---- materials
  const brass = mk('brass', { repeat: [0.4, 0.4], size: TS, rough: 0.85, metal: 0.4, seed: 3 });
  const brassDk = mk('brass', { repeat: [0.55, 0.55], size: TS, color: 0x8c6a2c, rough: 0.9, metal: 0.35, seed: 9 });
  const rust = mk('rust', { repeat: [0.35, 0.35], size: TS, metal: 0.3, seed: 5, rough: 0.95 });
  const iron = mk('wetMetal', { repeat: [0.5, 0.5], size: TS, color: 0x6a6d74, metal: 0.4, rough: 0.9, seed: 2 });
  const gearM = [brass, brassDk, mk('brass', { repeat: [0.6, 0.6], size: 256, color: 0xb88a3a, seed: 14, rough: 0.9, metal: 0.6 })];
  const black = sstr({ color: 0x0a0a0c, roughness: 0.6, metalness: 0.4 });
  const rivM = sstr({ color: 0x9a7a38, roughness: 0.5, metalness: 0.7 });
  const glowM = eyeMat(0xffa030, 3.2 * o.glow);

  const body = new THREE.Group(); root.add(body);                       // everything above the feet-planted ground
  const pelvis = new THREE.Group(); body.add(pelvis);
  const torso = new THREE.Group(); torso.position.y = SPINE_Y; body.add(torso);
  parts.torso = torso; parts.body = body;

  const rivRing = (w, h, z, step = 0.55, inset = 0.2) => { const pts = []; const nx = Math.max(2, Math.round((w - 2 * inset) / step)), ny = Math.max(2, Math.round((h - 2 * inset) / step));
    for (let i = 0; i <= nx; i++) for (const sy of [-1, 1]) pts.push([-w / 2 + inset + (w - 2 * inset) * i / nx, sy * (h / 2 - inset), z]);
    for (let j = 1; j < ny; j++) for (const sx of [-1, 1]) pts.push([sx * (w / 2 - inset), -h / 2 + inset + (h - 2 * inset) * j / ny, z]); return pts; };
  // a riveted plate on a parent: front face (+z) and optionally back
  const plate = (parent, w, h, d, pos, m = brass, rot = [0, 0, 0], r = 0.1) => {
    const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
    put(g, bbox(w, h, d, r), m); if (w > 0.8 && h > 0.8) { rivets(g, rivRing(w, h, d / 2 + 0.01), 0.07, rivM); rivets(g, rivRing(w, h, -d / 2 - 0.01), 0.07, rivM); } return g;
  };
  const cylX = (parent, r, len, m, pos, seg = 24) => put(parent, new THREE.CylinderGeometry(r, r, len, seg), m, pos, [0, 0, Math.PI / 2]);
  const gearDisc = (parent, rp, x, y, z, w, m, teeth) => { const g = put(parent, gearGeo(teeth ?? Math.max(10, Math.round(TAU * rp / 0.8)), rp + 0.12, rp - 0.14, 0.2), m, [x, y, z]); g.rotation.y = x === 0 ? 0 : 0; upd.push((t) => { g.rotation.z = w * t; }); return g; };

  // ================================================================ legs
  const legs = {};
  const mkLeg = (s) => {
    const hip = new THREE.Group(); hip.position.set(s * 2.35, HIP_Y, 0); body.add(hip);
    // hip joint housing
    cylX(hip, 1.15, 1.7, brassDk, [0, 0, 0]); cylX(hip, 1.3, 0.2, iron, [s * 0.95, 0, 0]);
    const gd = put(hip, gearGeo(18, 1.3, 1.05, 0.22), brass, [s * 1.18, 0, 0], [0, Math.PI / 2, 0]); upd.push((t) => { gd.rotation.x = -s * 0.35 * t; });
    // thigh
    put(hip, bbox(1.5, 5.4, 1.7, 0.2), rust, [0, -3.0, 0]);
    plate(hip, 1.9, 3.5, 0.34, [0, -2.45, 1.0], brass); plate(hip, 1.9, 3.5, 0.34, [0, -2.45, -1.0], brassDk, [0, Math.PI, 0]);
    for (const sx of [-1, 1]) plate(hip, 0.3, 2.9, 1.5, [sx * 0.95, -2.2, 0], iron, [0, 0, 0], 0.06);
    put(hip, bbox(2.1, 0.45, 2.3, 0.14), brassDk, [0, -0.9, 0]); put(hip, bbox(2.1, 0.45, 2.3, 0.14), brassDk, [0, -4.9, 0]);
    // hydraulic piston along the thigh front
    put(hip, new THREE.CylinderGeometry(0.2, 0.2, 4.6, 12), iron, [s * 0.5, -2.9, 1.25]); put(hip, new THREE.CylinderGeometry(0.3, 0.3, 2.2, 12), brass, [s * 0.5, -1.7, 1.25]);
    const knee = new THREE.Group(); knee.position.y = -L1; hip.add(knee);
    cylX(knee, 1.0, 2.2, brassDk, [0, 0, 0]); cylX(knee, 1.25, 0.2, iron, [s * 1.0, 0, 0]);
    const kg = put(knee, gearGeo(16, 1.15, 0.92, 0.2), brass, [s * 1.2, 0, 0], [0, Math.PI / 2, 0]); upd.push((t) => { kg.rotation.x = s * 0.5 * t; });
    put(knee, bbox(1.3, 5.1, 1.5, 0.18), rust, [0, -2.85, -0.05]);
    plate(knee, 1.6, 3.0, 0.3, [0, -2.7, 0.88], brassDk); plate(knee, 1.6, 3.0, 0.3, [0, -2.7, -0.95], brass, [0, Math.PI, 0]);
    put(knee, bbox(1.8, 0.4, 2.0, 0.12), brass, [0, -0.9, 0]); put(knee, bbox(1.7, 0.4, 1.9, 0.12), brass, [0, -4.5, 0]);
    put(knee, new THREE.CylinderGeometry(0.17, 0.17, 4.4, 10), iron, [-s * 0.45, -2.6, -1.1]);
    const ankle = new THREE.Group(); ankle.position.y = -L2; knee.add(ankle);
    cylX(ankle, 0.7, 1.9, iron, [0, 0, 0]);
    put(ankle, bbox(2.3, 0.9, 4.3, 0.2), rust, [0, -0.5, 0.95]); put(ankle, bbox(2.5, 0.35, 4.5, 0.1), brassDk, [0, -0.78, 0.95]);
    put(ankle, bbox(1.9, 0.9, 1.8, 0.15), brass, [0, 0.0, -0.9]);
    for (let i = 0; i < 3; i++) put(ankle, bbox(0.6, 0.55, 1.2, 0.1), iron, [(i - 1) * 0.78, -0.55, 3.15]);   // toe blocks
    rivets(ankle, [[-1.0, -0.03, 2.4], [1.0, -0.03, 2.4], [-1.0, -0.03, -1.4], [1.0, -0.03, -1.4]], 0.09, rivM, 0.8);
    const stm = steam({ count: low ? 4 : 8, seed: 40 + s, height: 3.2, size: 0.8, opacity: 0.22, spread: 0.3 }); stm.position.set(-s * 0.45, -0.3, -1.2); knee.add(stm); parts.steam.push(stm);
    legs[s] = { hip, knee, ankle };
    return { hip, knee, ankle };
  };
  const LL = mkLeg(1), LR = mkLeg(-1);
  parts.legL = LL.hip; parts.legR = LR.hip; parts.kneeL = LL.knee; parts.kneeR = LR.knee; parts.footL = LL.ankle; parts.footR = LR.ankle;

  // ================================================================ pelvis / waist
  put(pelvis, bbox(6.4, 2.0, 3.3, 0.3), rust, [0, 12.7, 0]); plate(pelvis, 6.6, 0.55, 3.5, [0, 13.35, 0], brassDk, [0, 0, 0], 0.18);
  plate(pelvis, 3.2, 1.35, 0.3, [0, 12.55, 1.7], brass); plate(pelvis, 1.0, 2.2, 0.3, [-2.9, 12.4, 1.7], iron, [0, 0, 0], 0.06); plate(pelvis, 1.0, 2.2, 0.3, [2.9, 12.4, 1.7], iron, [0, 0, 0], 0.06);
  // waist: exposed shaft + two turning gears between pelvis and ribcage
  put(torso, new THREE.CylinderGeometry(0.55, 0.55, 1.4, 14), iron, [0, 0.1, -0.9]);
  put(torso, new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10), brass, [0.9, 0.0, 0.5]); put(torso, new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10), brass, [-0.9, 0.0, 0.5]);
  trains.push(gearTrain(torso, [{ x: 0, y: 0.15, z: 0.0, rp: 0.9, w: 0.9, mat: brass, thick: 0.18 }, { x: 1.55, y: 0.15, z: 0.0, rp: 0.7, parent: 0, mat: brassDk, thick: 0.18 }, { x: -1.55, y: 0.15, z: 0.0, rp: 0.7, parent: 0, mat: brassDk, thick: 0.18 }], { pitch: 0.7 }));

  // ================================================================ torso: ribcage, gears, core, pendulum
  put(torso, bbox(0.95, 6.6, 0.95, 0.2), iron, [0, 3.1, -1.35]);
  for (const y of [0.6, 2.0, 3.4, 4.8, 6.0]) put(torso, bbox(1.5, 0.3, 1.4, 0.1), brassDk, [0, y, -1.35]);
  put(torso, bbox(6.0, 5.4, 0.4, 0.14), rust, [0, 3.5, -2.0]);
  for (const sx of [-1, 1]) { plate(torso, 2.3, 4.6, 0.3, [sx * 1.4, 3.5, -2.3], brassDk, [0, Math.PI, 0]); put(torso, new THREE.CylinderGeometry(0.34, 0.34, 3.2, 12), iron, [sx * 2.3, 5.6, -2.45], [0.12, 0, sx * -0.1]); put(torso, new THREE.CylinderGeometry(0.42, 0.34, 0.35, 12), brass, [sx * 2.3 + sx * 0.0, 7.2, -2.5]); }
  const ribM = [brassDk, iron, brass];
  const ribs = [0.95, 1.85, 2.75, 3.65, 4.55, 5.4];
  ribs.forEach((y, ri) => {
    const a = 2.15 + 0.55 * Math.sin(Math.PI * (y / 6.6)), b = 1.5 + 0.25 * Math.sin(Math.PI * (y / 6.6));
    for (const sx of [-1, 1]) {
      const pts = []; for (let k = 0; k <= 16; k++) { const ph = lerp(Math.PI * 0.96, 0.2, k / 16); pts.push([sx * a * Math.sin(ph), y - 0.35 * Math.sin(k / 16 * Math.PI * 0.5) * 0.6 + 0.0 - (k / 16) * 0.5, -0.45 + b * Math.cos(ph) * 0.95]); }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, 0.19, 8, false); boxUV(tube, 0.3);
      put(torso, tube, ribM[ri % 3]);
      const e = pts[pts.length - 1]; put(torso, new THREE.SphereGeometry(0.25, 10, 8), brass, e);
    }
  });
  // sternum plates
  for (let i = 0; i < 5; i++) put(torso, bbox(1.0, 0.72, 0.5, 0.12), i % 2 ? brass : brassDk, [0, 0.85 + i * 1.12, 1.45]);
  put(torso, bbox(0.35, 6.2, 0.3, 0.08), iron, [0, 3.1, 1.15]);
  // shoulder yoke & collar
  put(torso, bbox(8.6, 1.0, 2.6, 0.3), rust, [0, 6.4, -0.2]); plate(torso, 5.0, 0.6, 2.9, [0, 6.95, -0.2], brass, [0, 0, 0], 0.2);
  put(torso, bbox(4.0, 0.7, 1.8, 0.2), iron, [0, 0.0, 0.4]);
  // gear trains inside the ribcage (z behind the core)
  const mat3 = (i) => gearM[i % 3];
  trains.push(gearTrain(torso, [
    { x: -0.9, y: 3.0, z: -0.65, rp: 1.6, w: 0.5, mat: mat3(0), thick: 0.22 },
    { x: 1.2, y: 3.85, z: -0.65, rp: 0.8, parent: 0, mat: mat3(1), thick: 0.22 },
    { x: -0.1, y: 0.95, z: -0.65, rp: 0.8, parent: 0, mat: mat3(2), thick: 0.22 },
    { x: -1.75, y: 5.35, z: -0.65, rp: 0.85, parent: 0, mat: mat3(1), thick: 0.22 },
    { x: 1.2, y: 5.45, z: -0.65, rp: 0.8, parent: 1, mat: mat3(0), thick: 0.22 },
    { x: 1.45, y: 1.6, z: -0.75, rp: 0.7, w: -0.8, mat: mat3(2), thick: 0.22 },
  ], { pitch: 0.82 }));
  // core: a glowing mainspring
  const core = new THREE.Group(); core.position.set(0, 2.9, 0.15); torso.add(core); parts.core = core;
  core.add(put(core, new THREE.SphereGeometry(0.5, 20, 14), glowM)); const ch = halo(0xff9a3a, 4.8, 0.9); core.add(ch);
  const cring = put(core, new THREE.TorusGeometry(0.85, 0.07, 8, 28), brass, [0, 0, 0], [Math.PI / 2, 0, 0.3]); upd.push((t) => { cring.rotation.z = t * 0.9; });
  const coreLight = new THREE.PointLight(0xff9440, 60 * o.glow, 12, 2); coreLight.position.set(0, 0.2, 0.3); core.add(coreLight);
  upd.push((t) => { const pulse = Math.exp(-(t % 1) * 5); coreLight.intensity = (46 + 30 * pulse + 6 * hash1(Math.floor(t * 13))) * o.glow; ch.scale.setScalar(4.8 + 0.8 * pulse); });
  // pendulum
  const pend = new THREE.Group(); pend.position.set(0, 6.0, 0.95); torso.add(pend); parts.pendulum = pend;
  put(pend, new THREE.CylinderGeometry(0.07, 0.07, 4.6, 8), brass, [0, -2.3, 0]);
  put(pend, new THREE.CylinderGeometry(0.62, 0.62, 0.22, 28), brass, [0, -4.75, 0], [Math.PI / 2, 0, 0]); put(pend, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 24), brassDk, [0, -4.75, 0], [Math.PI / 2, 0, 0]);
  upd.push((t) => { pend.rotation.z = 0.42 * Math.sin(t * Math.PI); });   // 2 s period, tick on every half swing
  // back vents steam
  for (const sx of [-1, 1]) { const stm = steam({ count: low ? 5 : 10, seed: 50 + sx, height: 6, size: 1.5, opacity: 0.3, spread: 1.0, drift: 1.4 }); stm.position.set(sx * 2.3, 7.4, -2.5); torso.add(stm); parts.steam.push(stm); }

  // ================================================================ neck + head
  const neck = new THREE.Group(); neck.position.set(0, 6.9, -0.1); torso.add(neck);
  for (let i = 0; i < 8; i++) put(neck, new THREE.CylinderGeometry(0.85 - i * 0.02, 0.9, 0.24, 20), i % 2 ? brass : iron, [0, 0.12 + i * 0.26, 0]);
  for (const sx of [-1, 1]) { put(neck, new THREE.CylinderGeometry(0.1, 0.1, 2.3, 8), brassDk, [sx * 0.66, 1.0, -0.3]); put(neck, new THREE.CylinderGeometry(0.13, 0.13, 2.0, 8), iron, [sx * 0.5, 1.0, 0.55]); }
  const head = new THREE.Group(); head.position.set(0, 2.0, 0); head.scale.setScalar(1.25); neck.add(head); parts.head = head;
  put(head, bbox(5.0, 4.5, 2.7, 0.3), rust, [0, 2.4, 0]);                       // case
  put(head, bbox(5.2, 0.5, 2.9, 0.18), brassDk, [0, 4.55, 0]);                  // crown
  put(head, bbox(5.1, 0.55, 2.8, 0.18), brass, [0, 0.45, 0.05]);                // lower band
  for (const sx of [-1, 1]) { plate(head, 0.3, 3.2, 2.2, [sx * 2.52, 2.5, 0], brassDk, [0, 0, 0], 0.08); put(head, new THREE.CylinderGeometry(0.4, 0.4, 0.5, 16), iron, [sx * 2.6, 2.4, -0.2], [0, 0, Math.PI / 2]); }
  put(head, bbox(4.8, 3.6, 0.4, 0.15), iron, [0, 2.4, -1.5]);
  for (const sx of [-1, 1]) put(head, new THREE.CylinderGeometry(0.2, 0.28, 1.1, 10), brass, [sx * 1.5, 4.9, -0.7], [0.3, 0, 0]);
  // -- face (dial)
  const face = new THREE.Group(); face.position.set(0, 2.45, 1.36); head.add(face); parts.face = face;
  const dialTex = dialTexture();
  const dial = new THREE.Mesh(new THREE.CircleGeometry(1.98, 72), new THREE.MeshStandardMaterial({ map: dialTex, emissiveMap: dialTex, emissive: 0xffa860, emissiveIntensity: 0.38 * o.glow, roughness: 0.65, metalness: 0.05 }));
  dial.position.z = 0.0; face.add(dial);
  put(face, new THREE.TorusGeometry(2.08, 0.2, 14, 72), brass, [0, 0, 0.0]); put(face, new THREE.TorusGeometry(2.3, 0.12, 10, 72), iron, [0, 0, -0.1]);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(face, new THREE.SphereGeometry(0.1, 8, 6), rivM, [Math.sin(a) * 2.3, Math.cos(a) * 2.3, 0.1]); }
  // sub-dials = eyes
  const subTex = subdialTexture(), eyeHands = [];
  for (const sx of []) {
    const dead = sx < 0, rr = dead ? 0.46 : 0.3, e = new THREE.Group(); e.position.set(sx * 0.78, dead ? 0.92 : 0.78, 0.02); e.rotation.z = -sx * 0.18; face.add(e);
    e.add(new THREE.Mesh(new THREE.CircleGeometry(rr, 40), dead ? new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ map: subTex, emissiveMap: subTex, emissive: 0xffb050, emissiveIntensity: 1.8 * o.glow, roughness: 0.5 })));
    put(e, new THREE.TorusGeometry(rr + 0.02, 0.07, 10, 40), brassDk, [0, 0, 0.03]);
    const hh = new THREE.Mesh(handGeo(rr * 0.85, 0.12, 0.06, 0.03), dead ? mk('brass', { size: 128, rough: 0.8 }) : black); hh.position.z = 0.05; e.add(hh); eyeHands.push([hh, sx]);
  }
  // main hands
  const handMat = sstr({ color: 0x0e0d0c, roughness: 0.4, metalness: 0.65 });
  const hHour = new THREE.Group(), hMin = new THREE.Group(), hSec = new THREE.Group();
  const mkHand = (grp, len, w, tail, z, m = handMat) => { const mesh = new THREE.Mesh(handGeo(len, w, tail), m); mesh.castShadow = true; mesh.position.z = z; grp.add(mesh); face.add(grp); };
  mkHand(hHour, 1.2, 0.62, 0.35, 0.12); mkHand(hMin, 1.78, 0.5, 0.42, 0.2);
  mkHand(hSec, 1.82, 0.16, 0.5, 0.3, sstr({ color: 0xa02818, roughness: 0.45, metalness: 0.4 }));
  put(face, new THREE.CylinderGeometry(0.14, 0.14, 0.5, 14), brass, [0, 0, 0.3], [Math.PI / 2, 0, 0]);
  parts.clockHands = { hour: hHour, minute: hMin, second: hSec };
  // glass: slight dome + cracks
  const glass = new THREE.Mesh(new THREE.SphereGeometry(4.0, 40, 12, 0, TAU, 0, 0.5), new THREE.MeshPhysicalMaterial({ color: 0xaecbd8, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, clearcoat: 1, depthWrite: false }));
  glass.rotation.x = Math.PI / 2; glass.position.z = 0.4 - 4.0 + 4.0 * Math.cos(0.5) * 0 - 0.0; glass.scale.setScalar(1);
  glass.position.z = 0.55 - 4.0; face.add(glass);
  const crack = new THREE.Mesh(new THREE.CircleGeometry(2.05, 48), new THREE.MeshStandardMaterial({ map: crackTexture(), transparent: true, roughness: 0.2, metalness: 0.2, emissive: 0xaec8e0, emissiveIntensity: 0.18, depthWrite: false }));
  crack.position.z = 0.42; face.add(crack);
  // bells + hammer
  const bells = new THREE.Group(); bells.position.set(0, 4.85, -0.5); head.add(bells); parts.bells = bells;
  const bellGeo = new THREE.SphereGeometry(1.0, 28, 12, 0, TAU, 0, Math.PI * 0.5); boxUV(bellGeo, 0.5);
  const bellL = new THREE.Group(), bellR = new THREE.Group(); bellL.position.set(-1.7, 0.45, 0); bellR.position.set(1.7, 0.45, 0); bells.add(bellL, bellR);
  for (const [b, sx] of [[bellL, -1], [bellR, 1]]) { put(b, bellGeo, brass, [0, 0, 0], [0, 0, sx * 0.0], [1.05, 0.95, 1.05]); put(b, new THREE.SphereGeometry(0.13, 8, 6), brassDk, [0, 0.92, 0]); b.rotation.z = sx * -0.28; put(b, new THREE.TorusGeometry(1.0, 0.07, 8, 32), brassDk, [0, 0.0, 0], [Math.PI / 2, 0, 0], [1.05, 1.05, 1]); }
  const hammer = new THREE.Group(); hammer.position.set(0, 1.3, 0); bells.add(hammer);
  put(hammer, new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), iron, [0, -0.5, 0]); put(hammer, new THREE.SphereGeometry(0.2, 12, 8), brass, [0, 0.0, 0]);
  const bellsRing = { k: 0 };
  // -- jaw (hinged at the back lower edge)
  const jaw = new THREE.Group(); jaw.position.set(0, 0.3, -1.0); head.add(jaw); parts.jaw = jaw;
  const jpos = (x, y, z) => [x, y - 0.3, z + 1.0];
  put(head, bbox(4.2, 0.2, 2.4, 0.06), black, [0, 0.12, 0.05]);                   // dark mouth roof
  put(jaw, bbox(4.7, 1.4, 0.55, 0.16), rust, jpos(0, -0.35, 1.25)); plate(jaw, 3.6, 0.9, 0.3, jpos(0, -0.35, 1.58), brass);
  for (const sx of [-1, 1]) put(jaw, bbox(0.5, 1.5, 2.6, 0.14), brassDk, jpos(sx * 2.2, -0.3, 0.05));
  put(jaw, bbox(4.0, 0.3, 2.5, 0.1), iron, jpos(0, -1.0, 0.05));
  const jawGlowM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff7a20, emissiveIntensity: 0, toneMapped: false });
  const jawGlow = put(jaw, bbox(3.4, 0.08, 2.0, 0.03), jawGlowM, jpos(0, -0.78, 0.05));
  // teeth: cog-key teeth upper (on head) and lower (jaw)
  const toothG = bbox(0.3, 0.5, 0.34, 0.06), toothM = mk('brass', { repeat: [1, 1], size: 256, color: 0xd8c690, dark: 0x8a7a50, seed: 21, rough: 0.8, metal: 0.25 });
  const nT = 11;
  for (let i = 0; i < nT; i++) { const x = -1.9 + 3.8 * i / (nT - 1), hh = 0.7 + R() * 0.55;
    if (i % 5 !== 3) put(head, toothG, toothM, [x, 0.05 - hh * 0.5 + 0.25, 1.22], [0, 0, (R() - 0.5) * 0.08], [1.1, hh / 0.5, 1]);
    const lh = 0.7 + R() * 0.9; put(jaw, toothG, toothM, jpos(x + 0.17, -0.05 + lh * 0.25, 1.15), [0, 0, (R() - 0.5) * 0.15], [1.05, lh / 0.5, 1]); }
  parts.jawGlow = jawGlow;

  // ================================================================ arms
  const arms = {};
  const mkArm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * 4.55, 6.0, -0.15); torso.add(sh);
    cylX(sh, 1.2, 1.9, brassDk, [0, 0, 0]); cylX(sh, 1.4, 0.22, iron, [s * 1.05, 0, 0]);
    const sg = put(sh, gearGeo(20, 1.35, 1.12, 0.24), brass, [s * 1.25, 0, 0], [0, Math.PI / 2, 0]); upd.push((t) => { sg.rotation.x = s * 0.4 * t; });
    // pauldron
    put(sh, bbox(3.0, 0.9, 3.0, 0.3), rust, [s * 0.1, 1.15, 0]); plate(sh, 3.2, 0.45, 3.2, [s * 0.1, 1.7, 0], brass, [0, 0, 0], 0.18);
    const stm = steam({ count: low ? 4 : 7, seed: 70 + s, height: 4, size: 1.0, opacity: 0.22, spread: 0.5 }); stm.position.set(s * 0.1, 1.8, -1.2); sh.add(stm); parts.steam.push(stm);
    put(sh, bbox(1.5, 5.2, 1.5, 0.2), rust, [0, -2.9, 0]);
    plate(sh, 1.9, 3.3, 0.32, [0, -2.45, 0.9], brass); plate(sh, 1.9, 3.3, 0.32, [0, -2.45, -0.9], brassDk, [0, Math.PI, 0]);
    put(sh, bbox(2.0, 0.42, 2.0, 0.12), brassDk, [0, -0.8, 0]); put(sh, bbox(2.0, 0.42, 2.0, 0.12), brassDk, [0, -4.7, 0]);
    put(sh, new THREE.CylinderGeometry(0.18, 0.18, 4.2, 10), iron, [s * 0.95, -2.7, 0.2]);
    const el = new THREE.Group(); el.position.y = -5.4; sh.add(el);
    cylX(el, 0.95, 2.1, brassDk, [0, 0, 0]); cylX(el, 1.2, 0.2, iron, [s * 0.95, 0, 0]);
    const eg = put(el, gearGeo(14, 1.0, 0.8, 0.2), brass, [s * 1.12, 0, 0], [0, Math.PI / 2, 0]); upd.push((t) => { eg.rotation.x = -s * 0.6 * t; });
    put(el, bbox(1.3, 4.6, 1.3, 0.18), rust, [0, -2.6, 0]);
    plate(el, 1.6, 3.0, 0.3, [0, -2.4, 0.78], brassDk); plate(el, 1.6, 3.0, 0.3, [0, -2.4, -0.78], brass, [0, Math.PI, 0]);
    put(el, bbox(1.7, 0.4, 1.7, 0.12), brass, [0, -4.5, 0]);
    // hand
    const wrist = new THREE.Group(); wrist.position.y = -5.05; el.add(wrist);
    const hand = new THREE.Group(); wrist.add(hand);
    put(hand, bbox(1.9, 2.0, 1.0, 0.2), rust, [0, -1.0, 0]); plate(hand, 1.7, 1.5, 0.25, [0, -0.95, 0.56], brass, [0, 0, 0], 0.1);
    put(hand, new THREE.SphereGeometry(0.62, 14, 10), iron, [0, 0.0, 0]);
    const fingers = [];
    const fing = (x, len1, len2, sw, z = 0, yy = -2.0) => {
      const f1 = new THREE.Group(); f1.position.set(x, yy, z); hand.add(f1);
      put(f1, bbox(0.4, len1, 0.46, 0.1), iron, [0, -len1 / 2, 0]); put(f1, new THREE.SphereGeometry(0.26, 8, 6), brass, [0, 0, 0]);
      const f2 = new THREE.Group(); f2.position.y = -len1; f1.add(f2);
      put(f2, bbox(0.34, len2, 0.4, 0.09), brassDk, [0, -len2 / 2, 0]); put(f2, new THREE.ConeGeometry(0.19, 0.6, 8), brass, [0, -len2 - 0.25, 0], [Math.PI, 0, 0]);
      fingers.push({ f1, f2, sw }); return f1;
    };
    [[-0.68, 1.3, 1.2], [-0.23, 1.55, 1.35], [0.23, 1.5, 1.3], [0.68, 1.15, 1.0]].forEach(([x, a, b]) => fing(x, a, b, 1));
    const th = fing(s * 1.05, 1.1, 0.95, 0.8, 0.25, -1.1); th.rotation.z = s * 0.8; fingers[4].thumb = true;
    arms[s] = { sh, el, wrist, hand, fingers };
    return arms[s];
  };
  const AL = mkArm(1), AR = mkArm(-1);
  parts.armL = AL.sh; parts.armR = AR.sh; parts.elbowL = AL.el; parts.elbowR = AR.el; parts.handL = AL.hand; parts.handR = AR.hand;

  // rivets scattered on the body core (cheap detail)
  upd.push(() => {});

  // ================================================================ shadow / ground contact: none (the scene supplies the ground)
  root.userData.heightM = 28;

  // ================================================================ rig API
  const J0 = { bob: 0, lean: 0, twist: 0, roll: 0, rotY: 0, hx: 0, hy: 0, hz: 0, jaw: 0, ring: 0, aLf: 0, aLs: 0.16, aLe: 0.14, wL: -Math.PI / 2, aRf: 0, aRs: 0.16, aRe: 0.14, wR: Math.PI / 2, gL: 0.25, gR: 0.25,
    lLf: 0, lLk: 0, lRf: 0, lRk: 0, lLs: 0.02, lRs: 0.02, freeze: 0, freezeAt: 0, plant: true };
  const state = { freeze: 0, freezeAt: 0, ring: 0, jaw: 0 };
  const FIN = 1.15;
  function setHand(A, g, s) { A.fingers.forEach((f, i) => { const k = g * (f.thumb ? 0.85 : 1); f.f1.rotation.x = -k * 1.25 * f.sw; f.f2.rotation.x = -k * 1.5 * f.sw; if (f.thumb) f.f1.rotation.z = s * (0.8 - g * 0.5); }); }
  function pose(p = {}) {
    const j = { ...J0, ...p };
    torso.rotation.set(j.lean, j.twist, j.roll); pelvis.rotation.y = j.rotY;
    head.rotation.set(j.hx, j.hy, j.hz);
    jaw.rotation.x = j.jaw * 0.95; parts.jawGlow.material.emissiveIntensity = j.jaw * 1.1 * o.glow;
    AL.sh.rotation.set(-j.aLf, 0, j.aLs); AL.el.rotation.x = -j.aLe; AL.hand.rotation.y = j.wL;
    AR.sh.rotation.set(-j.aRf, 0, -j.aRs); AR.el.rotation.x = -j.aRe; AR.hand.rotation.y = j.wR;
    setHand(AL, j.gL, 1); setHand(AR, j.gR, -1);
    LL.hip.rotation.set(-j.lLf, 0, j.lLs); LL.knee.rotation.x = j.lLk; LL.ankle.rotation.x = j.lLf - j.lLk;
    LR.hip.rotation.set(-j.lRf, 0, -j.lRs); LR.knee.rotation.x = j.lRk; LR.ankle.rotation.x = j.lRf - j.lRk;
    let dy = 0;
    if (j.plant) { const aL = HIP_Y - (L1 * Math.cos(j.lLf) + L2 * Math.cos(j.lLf - j.lLk)), aR = HIP_Y - (L1 * Math.cos(j.lRf) + L2 * Math.cos(j.lRf - j.lRk)); dy = ANK - Math.min(aL, aR); }
    body.position.y = dy + j.bob;
    state.freeze = j.freeze; state.freezeAt = j.freezeAt; state.ring = j.ring; state.jaw = j.jaw;
  }
  function update(t, cam) {
    const f = state.freeze, tg = lerp(t, state.freezeAt, f);
    for (const tr of trains) tr.update(tg);
    for (const u of upd) u(tg);
    // clock: second hand ticks each second, minute hand every 3 s, creeping toward midnight; freeze pins it at 12:00
    const s = t % 60, sec = TAU / 60 * (Math.floor(s) + ease(s % 1)), mt = t / 3, minute = TAU / 60 * (o.time[1] + Math.floor(mt) + ease(mt % 1)), hour = TAU / 12 * ((o.time[0] % 12) + (o.time[1] + mt) / 60);
    const stuck = smooth(f);
    hSec.rotation.z = -lerp(sec, 0.0 + 0.04 * Math.sin(t * 60), stuck); hMin.rotation.z = -lerp(minute, 0, stuck); hHour.rotation.z = -lerp(hour, 0, stuck);
    for (const [h, sx] of eyeHands) h.rotation.z = sx > 0 ? -(0.5 + t * 1.4) : -2.4 + 0.05 * Math.sin(t * 40) * (hash1(Math.floor(t * 3)) > 0.8 ? 1 : 0);
    // bells: shake and hammer
    const rk = state.ring; bells.rotation.z = Math.sin(t * 70) * 0.03 * rk; hammer.rotation.z = Math.sin(t * 52) * 0.5 * rk; bellL.rotation.z = 0.28 + Math.sin(t * 61) * 0.05 * rk; bellR.rotation.z = -0.28 - Math.sin(t * 63) * 0.05 * rk;
    for (const st of parts.steam) st.userData.update(t);
  }
  parts.gears = trains.flatMap((tr) => tr.gears.map((g) => g.mesh));
  const rig = { root, parts, pose, update, heightM: 28, TS };
  pose(TIMEKEEPER_POSES.idle(0)); update(0);
  return rig;
}

// ---------------------------------------------------------------- poses
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
export const TIMEKEEPER_POSES = {
  idle: (t = 0) => ({ bob: sin(t * 0.9) * 0.05, lean: 0.14 + sin(t * 0.6) * 0.012, hx: 0.12 + sin(t * 0.5) * 0.02, lLf: 0.12, lRf: 0.12, lLk: 0.22, lRk: 0.22, hy: sin(t * 0.37) * 0.07, aLf: -0.04, aRf: -0.04, aLs: 0.2 + sin(t * 0.8) * 0.02, aRs: 0.2 - sin(t * 0.8) * 0.02, jaw: 0.04 + 0.03 * sin(t * 1.1), gL: 0.3, gR: 0.3 }),
  walk: (t = 0, k = 2.2) => { const a = sin(t * k), b = sin(t * k + PI); return { bob: 0, lean: 0.06 + a * 0.02, twist: a * 0.07, rotY: -a * 0.06, lLf: b * 0.4 + 0.02, lRf: a * 0.4 + 0.02, lLk: Math.max(0, a) * 0.8 + 0.04, lRk: Math.max(0, b) * 0.8 + 0.04,
    aLf: a * 0.35, aRf: b * 0.35, aLe: 0.18 + Math.max(0, -a) * 0.25, aRe: 0.18 + Math.max(0, -b) * 0.25, aLs: 0.2, aRs: 0.2, hx: 0.06, hy: a * 0.03, jaw: 0.05 }; },
  loom: (t = 0) => ({ bob: 0, lean: 0.62, hx: -0.28 + sin(t * 0.7) * 0.02, hy: sin(t * 0.4) * 0.12, lLf: 0.62, lRf: 0.62, lLk: 1.2, lRk: 1.2, aLf: 0.5, aRf: 0.5, aLs: 0.35, aRs: 0.35, aLe: 0.55, aRe: 0.55, jaw: 0.14 + 0.04 * sin(t * 1.6), gL: 0.55, gR: 0.55 }),
  reach: (t = 0) => ({ bob: 0, lean: 0.34 + sin(t * 0.9) * 0.02, hx: 0.12, aLf: 1.32 + sin(t * 1.3) * 0.03, aRf: 1.4 + sin(t * 1.1) * 0.03, aLs: 0.22, aRs: 0.22, aLe: 0.22, aRe: 0.18, gL: 0.0, gR: 0.0, wL: -PI * 0.5, wR: PI * 0.5, lLf: 0.3, lRf: 0.3, lLk: 0.6, lRk: 0.6, jaw: 0.1 }),
  grab: (t = 0) => ({ bob: 0, lean: 0.62, hx: 0.3, lLf: 0.7, lRf: 0.7, lLk: 1.3, lRk: 1.3, aRf: 1.2, aRs: 0.1, aRe: 0.5, wR: PI, gR: 1.0, aLf: 0.9, aLs: 0.55, aLe: 0.5, wL: -PI, gL: 0.35, jaw: 0.2 + 0.1 * sin(t * 4) }),
  jawOpen: (t = 0, k = 1) => ({ bob: 0, lean: -0.12 * k, hx: -0.4 * k, jaw: 1.0 * k + 0.03 * sin(t * 9), ring: 0.6 * k, aLs: 0.5 + 0.3 * k, aRs: 0.5 + 0.3 * k, aLf: 0.2, aRf: 0.2, gL: 0.2, gR: 0.2 }),
  freezeTime: (t = 0, k = 1, t0 = 0) => ({ bob: 0, lean: -0.1 * k, hx: -0.22 * k, aLs: lerp(0.2, 1.55, k), aRs: lerp(0.2, 1.55, k), aLf: 0.1 * k, aRf: 0.1 * k, aLe: lerp(0.14, 0.18, k), aRe: lerp(0.14, 0.18, k), gL: 0.0, gR: 0.0, wL: -PI * 0.5, wR: PI * 0.5, jaw: 0.3 * k, freeze: k, freezeAt: t0 }),
};
