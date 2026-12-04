// The Warden: a ~15 m cube-headed concrete-and-rusted-steel titan with a speaker-grille mouth and a single red indicator light, wrapped in chains.
// Story: the town feeds it one person a year by lottery. makeWardenCage() builds its steel cage with a huge padlock (locked:false = the hook:
// the lock is open), floodlight towers with light cones, police barriers and guard posts.
//
//   makeWarden(opts) -> { root, parts, pose(p), update(t), heightM }
//     opts: { detail, seed, light (red lamp 0..1.5) }
//     parts: head, torso, armL, armR (shoulder pivots), elbowL/R, handL/R, legL, legR, kneeL/R, footL/R, lamp (red light group), grille, chains
//   pose(p) keys: bob, lean, twist, roll, breath (0..1), hx hy hz (head pitch(+down)/yaw/roll), aLf aLs aLe wL, aRf aRs aRe wR, gL gR (grip 0..1),
//                 lLf lLk lRf lRk, lamp (0..1.5 red light), plant (default true)
//   WARDEN_POSES: idle(t) walk(t) loom(t) reach(t) grab(t) leanOnBars(t) reachThrough(t) headTilt(t, k)
//   makeWardenCage(opts) -> { root, parts:{ door, doorL, doorR, lock, shackle, towers, lamps, beacons }, update(t), heightM }
//     opts: { locked: true|false (default true), ajar (0..1 door gap, default 0.14 when unlocked), w, d, h, detail, floods (spotlights on, default true) }
import * as THREE from 'three';
import { eyeMat, halo, lightCone } from '../shaders.js';
import { rng, canvasTex, lerp, smooth } from '/lib/util.js';
import { mk, bbox, put, rivets, chain, steam, TAU, hash1, boxUV } from './b_kit.js';

const HIP_Y = 6.4, L1 = 3.2, L2 = 2.3, ANK = 0.9;

function hazardTex() {
  return canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#d8a818'; g.fillRect(0, 0, w, h); g.fillStyle = '#16140f'; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 16 + h, 0); g.lineTo(i * 32 + h, 0); g.fill(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(30,22,10,0.08)'; g.fillRect((i * 97) % w, (i * 53) % h, 2 + (i % 5), 2 + (i % 3)); } });
}
function stripeTex() {
  return canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#b01c1c'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 64 + 16, h); g.lineTo(i * 64 + 48, h); g.lineTo(i * 64 + 48 + 40, 0); g.lineTo(i * 64 + 8 + 40, 0); g.fill(); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(30,24,16,${0.04 + (i % 7) * 0.012})`; g.fillRect((i * 53) % w, (i * 31) % h, 1 + (i % 4), 1 + (i % 3)); } });
}
function grilleAlpha() {
  return canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; const nx = 24, ny = 9; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * w / (nx + 0.5), y = (j + 0.5) * h / ny; g.beginPath(); g.arc(x, y, 8.2, 0, TAU); g.fill(); } }, { srgb: false });
}
function plateTex(text, w = 512, h = 160) {
  return canvasTex(w, h, (g) => { g.fillStyle = '#6a6458'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,14,8,${0.05 + (i % 6) * 0.02})`; g.fillRect((i * 71) % w, (i * 37) % h, 3 + (i % 9), 2 + (i % 4)); }
    g.fillStyle = '#d8d2c0'; g.font = '800 96px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); g.strokeStyle = '#2a261e'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,32,12,${0.1 + (i % 5) * 0.04})`; g.fillRect((i * 131) % w, 0, 3 + (i % 5), 20 + (i % 9) * 8); } });
}

export function makeWarden(opts = {}) {
  const o = { detail: 'high', seed: 4, light: 1, ...opts }, low = o.detail === 'low', TS = low ? 256 : 512, R = rng(o.seed);
  const root = new THREE.Group(); root.name = 'Warden';
  const conc = mk('concrete', { repeat: [0.28, 0.28], size: TS, color: 0x8c8982, dark: 0x4a4944, seed: 3, rough: 1 });
  const conc2 = mk('stone', { repeat: [0.22, 0.22], size: TS, color: 0x77746d, dark: 0x34332f, seed: 12, rough: 1 });
  const rust = mk('rust', { repeat: [0.35, 0.35], size: TS, seed: 8, metal: 0.4, rough: 0.95 });
  const steel = mk('wetMetal', { repeat: [0.4, 0.4], size: TS, color: 0x70747a, seed: 4, metal: 0.45, rough: 0.9 });
  const hazard = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.8, metalness: 0.1 });
  const boltM = new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.5, metalness: 0.7 });
  const chainM = new THREE.MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.45, metalness: 0.65 });
  const rebarM = new THREE.MeshStandardMaterial({ color: 0x6a3a1e, roughness: 0.8, metalness: 0.4 });
  const body = new THREE.Group(); root.add(body);
  const parts = { chains: [], steam: [] }, upd = [];
  const torso = new THREE.Group(); torso.position.y = HIP_Y; body.add(torso); parts.torso = torso; parts.body = body;
  const cylX = (parent, r, len, m, pos, seg = 20) => put(parent, new THREE.CylinderGeometry(r, r, len, seg), m, pos, [0, 0, Math.PI / 2]);
  const bolts = (parent, w, h, z, n = 4, inset = 0.25) => { const pts = []; for (let i = 0; i < n; i++) for (const sy of [-1, 1]) pts.push([-w / 2 + inset + (w - 2 * inset) * i / (n - 1), sy * (h / 2 - inset), z]); rivets(parent, pts, 0.1, boltM, 0.7); };
  const rebar = (parent, x, y, z, n = 3, len = 0.9) => { for (let i = 0; i < n; i++) put(parent, new THREE.CylinderGeometry(0.06, 0.06, len, 6), rebarM, [x + (i - (n - 1) / 2) * 0.28, y, z], [0.25 + R() * 0.3, 0, (R() - 0.5) * 0.5]); };

  // ------------------------------------------------------------ legs
  const mkLeg = (s) => {
    const hip = new THREE.Group(); hip.position.set(s * 1.75, HIP_Y, 0); body.add(hip);
    put(hip, bbox(2.3, 3.5, 2.6, 0.22), conc, [0, -1.5, 0]); put(hip, bbox(2.5, 0.5, 2.8, 0.14), steel, [0, -0.15, 0]);
    put(hip, bbox(2.4, 0.5, 2.7, 0.1), hazard, [0, -2.55, 0]); put(hip, bbox(1.2, 1.8, 0.2, 0.06), rust, [s * 0.2, -1.3, 1.36]);
    bolts(hip, 1.2, 1.8, 1.48, 2, 0.15); rebar(hip, 0, -3.0, 1.0);
    const knee = new THREE.Group(); knee.position.y = -L1; hip.add(knee);
    cylX(knee, 0.95, 2.5, steel, [0, 0, 0]); cylX(knee, 1.0, 0.22, rust, [s * 1.0, 0, 0]);
    put(knee, bbox(2.1, 2.5, 2.3, 0.2), conc2, [0, -1.15, 0]); put(knee, bbox(2.3, 0.4, 2.5, 0.12), steel, [0, -0.1, 0]); put(knee, bbox(2.2, 0.45, 2.4, 0.1), hazard, [0, -2.15, 0]);
    put(knee, bbox(1.0, 1.4, 0.2, 0.06), rust, [-s * 0.3, -0.9, 1.26]);
    const ankle = new THREE.Group(); ankle.position.y = -L2; knee.add(ankle);
    put(ankle, bbox(2.3, 0.9, 3.8, 0.2), conc, [0, -0.45, 0.75]); put(ankle, bbox(2.5, 0.35, 4.0, 0.1), steel, [0, -0.78, 0.8]);
    put(ankle, bbox(1.9, 0.6, 1.0, 0.1), rust, [0, -0.35, 2.7]); bolts(ankle, 1.9, 0.6, 3.22, 3, 0.2);
    return { hip, knee, ankle };
  };
  const LL = mkLeg(1), LR = mkLeg(-1);
  parts.legL = LL.hip; parts.legR = LR.hip; parts.kneeL = LL.knee; parts.kneeR = LR.knee; parts.footL = LL.ankle; parts.footR = LR.ankle;

  // ------------------------------------------------------------ pelvis + torso
  put(body, bbox(5.3, 1.0, 3.0, 0.22), steel, [0, HIP_Y + 0.15, 0]); put(body, bbox(5.5, 0.55, 3.2, 0.12), hazard, [0, HIP_Y + 0.85, 0]);
  const tw = 6.0, th = 4.6, td = 3.4;
  put(torso, bbox(tw, th, td, 0.3), steel, [0, th / 2 + 0.6, 0]);                          // steel frame core
  // concrete panels (2 x 3) on front, with gaps showing frame; rebar sticks out
  for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 3; iy++) { const pw = tw / 2 - 0.22, ph = th / 3 - 0.2, x = (ix - 0.5) * (tw / 2), y = 0.78 + ph / 2 + iy * (th / 3);
    const pm = (ix + iy) % 3 === 0 ? conc2 : conc; put(torso, bbox(pw, ph, 0.7, 0.14), pm, [x, y, td / 2 + 0.05]); bolts(torso, pw, ph, td / 2 + 0.42, 3, 0.28); }
  rebar(torso, -1.3, 0.75, td / 2 + 0.3, 4, 1.1); rebar(torso, 1.5, 0.7, td / 2 + 0.3, 3, 0.9);
  // back panels
  for (let ix = 0; ix < 2; ix++) put(torso, bbox(tw / 2 - 0.2, th - 0.2, 0.6, 0.12), ix ? conc : conc2, [(ix - 0.5) * (tw / 2), th / 2 + 0.6, -td / 2 - 0.05]);
  // side slabs
  for (const sx of [-1, 1]) put(torso, bbox(0.6, th - 0.4, td - 0.6, 0.12), rust, [sx * (tw / 2 + 0.05), th / 2 + 0.6, 0]);
  // chest plate with stencil
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshStandardMaterial({ map: plateTex('WARDEN'), roughness: 0.7, metalness: 0.2 })); plate.position.set(0, 4.25, td / 2 + 0.43); torso.add(plate);
  // vents on shoulders
  for (const sx of [-1, 1]) { put(torso, new THREE.CylinderGeometry(0.4, 0.5, 1.6, 12), steel, [sx * 2.0, th + 1.2, -1.0]); const st = steam({ count: low ? 3 : 6, seed: 90 + sx, height: 4, size: 1.1, opacity: 0.2, spread: 0.4, color: 0xaab0b8 }); st.position.set(sx * 2.0, th + 2.0, -1.0); torso.add(st); parts.steam.push(st); }
  // chains: X across the chest, collar loop, belt
  const cz = td / 2 + 0.55;
  const ch1 = chain([[-2.9, 5.0, cz - 0.1], [-1.5, 4.0, cz + 0.2], [0, 2.9, cz + 0.28], [1.5, 1.9, cz + 0.2], [2.95, 1.0, cz - 0.1]], { link: 0.62, r: 0.08, mat: chainM });
  const ch2 = chain([[2.9, 5.0, cz - 0.1], [1.5, 4.0, cz + 0.2], [0, 2.9, cz + 0.36], [-1.5, 1.9, cz + 0.2], [-2.95, 1.0, cz - 0.1]], { link: 0.62, r: 0.08, mat: chainM });
  const ch3 = chain([[-3.1, 5.3, 0.9], [-3.15, 5.5, 0], [-3.1, 5.3, -0.9], [-1.5, 5.4, -td / 2 - 0.45], [0, 5.5, -td / 2 - 0.5], [1.5, 5.4, -td / 2 - 0.45], [3.1, 5.3, -0.9], [3.15, 5.5, 0], [3.1, 5.3, 0.9]], { link: 0.55, r: 0.07, mat: chainM });
  torso.add(ch1, ch2, ch3); parts.chains.push(ch1, ch2, ch3);
  put(torso, bbox(0.9, 0.9, 0.5, 0.12), steel, [0, 2.9, cz + 0.55]);                         // padlock at the crossing
  put(torso, new THREE.TorusGeometry(0.26, 0.07, 8, 16, Math.PI), chainM, [0, 3.45, cz + 0.55]);
  // belt buckle block
  put(torso, bbox(1.4, 0.8, 0.45, 0.1), rust, [0, 0.55, td / 2 + 0.3]);

  // ------------------------------------------------------------ neck + head
  const neck = new THREE.Group(); neck.position.set(0, th + 0.6, 0); torso.add(neck);
  put(neck, new THREE.CylinderGeometry(1.0, 1.15, 0.7, 14), steel, [0, 0.2, 0]); put(neck, new THREE.TorusGeometry(1.1, 0.12, 8, 24), chainM, [0, 0.55, 0], [Math.PI / 2, 0, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.45, 0); neck.add(head); parts.head = head;
  const hw = 4.0, hh = 3.7, hd = 3.8;
  put(head, bbox(hw, hh, hd, 0.28), conc, [0, hh / 2, 0]);
  put(head, bbox(hw + 0.2, 0.5, hd + 0.2, 0.12), steel, [0, 0.15, 0]); put(head, bbox(hw + 0.2, 0.4, hd + 0.2, 0.12), steel, [0, hh - 0.1, 0]);
  put(head, bbox(0.4, hh - 0.6, hd - 0.3, 0.1), rust, [hw / 2 + 0.05, hh / 2, 0]); put(head, bbox(0.4, hh - 0.6, hd - 0.3, 0.1), rust, [-hw / 2 - 0.05, hh / 2, 0]);
  put(head, bbox(hw - 0.5, 0.3, 0.45, 0.08), conc2, [0, hh - 0.4, hd / 2 + 0.05]);
  // red indicator light (the one eye)
  const lampG = new THREE.Group(); lampG.position.set(0, hh - 1.1, hd / 2 + 0.12); head.add(lampG); parts.lamp = lampG;
  put(lampG, new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24), steel, [0, 0, 0], [Math.PI / 2, 0, 0]); put(lampG, new THREE.TorusGeometry(0.62, 0.08, 8, 24), boltM, [0, 0, 0.16]);
  const lampMat = eyeMat(0xff2010, 5 * o.light); const lens = put(lampG, new THREE.SphereGeometry(0.46, 20, 12, 0, TAU, 0, Math.PI * 0.5), lampMat, [0, 0, 0.12], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
  const lh = halo(0xff2a14, 6.5, 1.0); lh.position.set(0, 0, 0.9); lampG.add(lh);
  const lampLight = new THREE.PointLight(0xff2a10, 60, 22, 2); lampLight.position.set(0, 0, 1.6); lampG.add(lampLight);
  // speaker grille mouth
  const gw = 3.0, gh = 1.4, gy = 0.95, gz = hd / 2 + 0.02;
  const gr = new THREE.Group(); gr.position.set(0, gy, gz); head.add(gr); parts.grille = gr;
  put(gr, bbox(gw + 0.5, gh + 0.5, 0.3, 0.1), steel, [0, 0, 0.02]);
  put(gr, new THREE.BoxGeometry(gw, gh, 0.4), new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 1 }), [0, 0, 0.08]);
  const glowBack = new THREE.Mesh(new THREE.PlaneGeometry(gw - 0.1, gh - 0.1), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff1a08, emissiveIntensity: 0.55, toneMapped: false })); glowBack.position.set(0, 0, 0.1); gr.add(glowBack); parts.grilleGlow = glowBack;
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), new THREE.MeshStandardMaterial({ color: 0x5a5e66, metalness: 0.6, roughness: 0.5, alphaMap: grilleAlpha(), alphaTest: 0.5, side: THREE.DoubleSide })); gp.position.z = 0.28; gp.castShadow = true; gr.add(gp);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(gr, new THREE.SphereGeometry(0.1, 8, 6), boltM, [sx * (gw / 2 + 0.2), sy * (gh / 2 + 0.2), 0.2], [0, 0, 0], [1, 1, 0.6]);
  // side speakers, antenna, cable runs
  for (const sx of [-1, 1]) { put(head, new THREE.CylinderGeometry(0.7, 0.7, 0.3, 20), steel, [sx * (hw / 2 + 0.3), hh - 1.5, 0.3], [0, 0, Math.PI / 2]); put(head, new THREE.CylinderGeometry(0.45, 0.2, 0.2, 20), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 }), [sx * (hw / 2 + 0.5), hh - 1.5, 0.3], [0, 0, Math.PI / 2]); }
  put(head, new THREE.CylinderGeometry(0.06, 0.1, 3.2, 6), steel, [-1.2, hh + 1.5, -0.8], [0.05, 0, 0.1]); put(head, new THREE.SphereGeometry(0.14, 8, 6), eyeMat(0xff2010, 2), [-1.3, hh + 3.1, -0.8]);
  for (let i = 0; i < 5; i++) put(head, new THREE.BoxGeometry(2.4, 0.07, 0.1), steel, [0.2, hh + 0.12, -1.2 + i * 0.28]);
  rebar(head, 1.0, hh + 0.1, -0.5, 4, 1.0);
  // cable tubes neck -> torso
  for (const sx of [-1, 1]) put(neck, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 1.1, 0.7, -0.6), new THREE.Vector3(sx * 1.5, -0.2, -1.2), new THREE.Vector3(sx * 2.2, -0.9, -1.0)]), 12, 0.11, 6), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }), [0, 0, 0]);

  // ------------------------------------------------------------ arms (long, forearms slim enough to pass between cage bars)
  const mkArm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * 3.95, th + 0.1, 0); torso.add(sh);
    put(sh, bbox(1.9, 1.7, 2.3, 0.35), rust, [s * 0.1, 0.3, 0]); cylX(sh, 0.95, 1.8, steel, [0, 0, 0]);
    put(sh, bbox(1.9, 4.2, 2.1, 0.22), conc, [s * 0.05, -2.2, 0]); put(sh, bbox(2.0, 0.4, 2.2, 0.1), hazard, [s * 0.05, -3.95, 0]); put(sh, bbox(0.2, 2.4, 1.2, 0.05), rust, [s * 1.05, -2.0, 0]);
    bolts(sh, 1.5, 2.4, 1.1, 2, 0.25); rebar(sh, 0, -0.6, 1.1, 3, 0.7);
    const el = new THREE.Group(); el.position.y = -4.2; sh.add(el);
    cylX(el, 0.7, 1.6, steel, [0, 0, 0]);
    put(el, bbox(1.25, 3.7, 1.25, 0.18), steel, [0, -1.95, 0]); put(el, bbox(1.5, 2.2, 1.5, 0.16), conc2, [0, -1.5, 0]);
    put(el, bbox(1.65, 0.5, 1.65, 0.1), rust, [0, -3.85, 0]); put(el, new THREE.TorusGeometry(0.7, 0.1, 8, 20), chainM, [0, -4.1, 0], [Math.PI / 2, 0, 0]);
    put(el, new THREE.TorusGeometry(0.2, 0.05, 6, 10), chainM, [0, -4.35, 0.5]); put(el, new THREE.TorusGeometry(0.2, 0.05, 6, 10), chainM, [0, -4.7, 0.5], [0, Math.PI / 2, 0]);
    const wrist = new THREE.Group(); wrist.position.y = -4.15; el.add(wrist);
    const hand = new THREE.Group(); wrist.add(hand);
    put(hand, bbox(1.45, 1.5, 0.95, 0.18), conc, [0, -0.75, 0]); put(hand, bbox(1.5, 0.35, 1.0, 0.08), steel, [0, -0.05, 0]);
    const fingers = [];
    const fing = (x, l1, l2, sw, z = 0, yy = -1.5) => {
      const f1 = new THREE.Group(); f1.position.set(x, yy, z); hand.add(f1);
      put(f1, bbox(0.34, l1, 0.4, 0.07), steel, [0, -l1 / 2, 0]);
      const f2 = new THREE.Group(); f2.position.y = -l1; f1.add(f2); put(f2, bbox(0.3, l2, 0.36, 0.06), rust, [0, -l2 / 2, 0]);
      fingers.push({ f1, f2, sw }); return f1;
    };
    [[-0.52, 1.1, 0.95], [-0.17, 1.3, 1.05], [0.17, 1.25, 1.0], [0.52, 0.95, 0.8]].forEach(([x, a, b]) => fing(x, a, b, 1));
    const thf = fing(s * 0.82, 0.9, 0.75, 0.8, 0.2, -0.8); thf.rotation.z = s * 0.7; fingers[4].thumb = true;
    return { sh, el, wrist, hand, fingers };
  };
  const AL = mkArm(1), AR = mkArm(-1);
  parts.armL = AL.sh; parts.armR = AR.sh; parts.elbowL = AL.el; parts.elbowR = AR.el; parts.handL = AL.hand; parts.handR = AR.hand;
  root.userData.heightM = 15.2;

  const J0 = { bob: 0, lean: 0, twist: 0, roll: 0, breath: 0, hx: 0, hy: 0, hz: 0, aLf: 0, aLs: 0.1, aLe: 0.1, wL: -Math.PI / 2, aRf: 0, aRs: 0.1, aRe: 0.1, wR: Math.PI / 2, gL: 0.3, gR: 0.3,
    lLf: 0, lLk: 0, lRf: 0, lRk: 0, lLs: 0.02, lRs: 0.02, lamp: 1, plant: true };
  const st = { lamp: 1, breath: 0 };
  const setHand = (A, g, s) => A.fingers.forEach((f) => { const k = g * (f.thumb ? 0.85 : 1); f.f1.rotation.x = -k * 1.3 * f.sw; f.f2.rotation.x = -k * 1.5 * f.sw; if (f.thumb) f.f1.rotation.z = s * (0.7 - g * 0.4); });
  function pose(p = {}) {
    const j = { ...J0, ...p };
    torso.rotation.set(j.lean, j.twist, j.roll); head.rotation.set(j.hx, j.hy, j.hz);
    AL.sh.rotation.set(-j.aLf, 0, j.aLs); AL.el.rotation.x = -j.aLe; AL.hand.rotation.y = j.wL;
    AR.sh.rotation.set(-j.aRf, 0, -j.aRs); AR.el.rotation.x = -j.aRe; AR.hand.rotation.y = j.wR;
    setHand(AL, j.gL, 1); setHand(AR, j.gR, -1);
    LL.hip.rotation.set(-j.lLf, 0, j.lLs); LL.knee.rotation.x = j.lLk; LL.ankle.rotation.x = j.lLf - j.lLk;
    LR.hip.rotation.set(-j.lRf, 0, -j.lRs); LR.knee.rotation.x = j.lRk; LR.ankle.rotation.x = j.lRf - j.lRk;
    let dy = 0; if (j.plant) { const aL = HIP_Y - (L1 * Math.cos(j.lLf) + L2 * Math.cos(j.lLf - j.lLk)), aR = HIP_Y - (L1 * Math.cos(j.lRf) + L2 * Math.cos(j.lRf - j.lRk)); dy = ANK - Math.min(aL, aR); }
    body.position.y = dy + j.bob; st.lamp = j.lamp; st.breath = j.breath;
  }
  function update(t) {
    const br = 1 + st.breath * 0.012 * Math.sin(t * 1.6); torso.scale.set(1 + (br - 1) * 0.6, br, 1 + (br - 1) * 0.6);
    const blink = 0.78 + 0.22 * Math.sin(t * 2.4) + (hash1(Math.floor(t * 9)) > 0.93 ? -0.4 : 0), k = st.lamp * Math.max(0.15, blink);
    lampMat.emissiveIntensity = 5 * o.light * k; lampLight.intensity = 60 * o.light * k; lh.material.color.set(0xff2a14).multiplyScalar(k * 1.1);
    parts.grilleGlow.material.emissiveIntensity = (0.4 + 0.35 * Math.sin(t * 5.1) * Math.sin(t * 1.7)) * st.lamp;
    for (const s of parts.steam) s.userData.update(t);
  }
  const rig = { root, parts, pose, update, heightM: 15.2 };
  pose(WARDEN_POSES.idle(0)); update(0);
  return rig;
}

const sin = Math.sin, PI = Math.PI;
export const WARDEN_POSES = {
  idle: (t = 0) => ({ breath: 1, bob: sin(t * 1.6) * 0.03, lean: 0.04, hx: 0.05 + sin(t * 0.6) * 0.02, hy: sin(t * 0.3) * 0.08, aLs: 0.12 + sin(t * 1.6) * 0.01, aRs: 0.12 + sin(t * 1.6) * 0.01, gL: 0.4, gR: 0.4, lLf: 0.02, lRf: 0.02 }),
  walk: (t = 0, k = 2.0) => { const a = sin(t * k), b = sin(t * k + PI); return { breath: 1, lean: 0.07, twist: a * 0.06, lLf: b * 0.36, lRf: a * 0.36, lLk: Math.max(0, a) * 0.7, lRk: Math.max(0, b) * 0.7, aLf: a * 0.3, aRf: b * 0.3, aLe: 0.15, aRe: 0.15, hx: 0.05, bob: 0 }; },
  loom: (t = 0) => ({ breath: 1, lean: 0.38, hx: -0.12 + sin(t * 0.7) * 0.02, hy: sin(t * 0.4) * 0.1, lLf: 0.35, lRf: 0.35, lLk: 0.7, lRk: 0.7, aLf: 0.35, aRf: 0.35, aLs: 0.3, aRs: 0.3, aLe: 0.5, aRe: 0.5, gL: 0.6, gR: 0.6 }),
  reach: (t = 0) => ({ breath: 1, lean: 0.22, hx: 0.08, aLf: 1.45 + sin(t * 1.2) * 0.03, aRf: 1.5 + sin(t * 1.1) * 0.03, aLs: 0.2, aRs: 0.2, aLe: 0.12, aRe: 0.1, gL: 0, gR: 0, wL: -PI / 2, wR: PI / 2 }),
  grab: (t = 0) => ({ breath: 1, lean: 0.5, hx: 0.25, lLf: 0.5, lRf: 0.5, lLk: 1.0, lRk: 1.0, aRf: 1.15, aRs: 0.12, aRe: 0.5, wR: PI, gR: 1, aLf: 0.7, aLs: 0.45, aLe: 0.5, wL: -PI, gL: 0.4 }),
  // leaning on the bars: both forearms/hands on the bars at chest height in front of it (cage front at ~zBars metres ahead of its chest)
  leanOnBars: (t = 0) => ({ breath: 1.5, lean: 0.34 + sin(t * 1.1) * 0.01, hx: 0.18, hy: sin(t * 0.3) * 0.05, aLf: 1.12, aRf: 1.12, aLs: 0.55, aRs: 0.55, aLe: 0.4, aRe: 0.4, gL: 1, gR: 1, wL: -PI / 2, wR: PI / 2, lLf: 0.25, lRf: 0.25, lLk: 0.2, lRk: 0.2 }),
  reachThrough: (t = 0) => ({ breath: 1.4, lean: 0.46, hx: 0.12, hy: -0.12, twist: -0.18, aRf: 1.5 + sin(t * 1.3) * 0.03, aRs: 0.1, aRe: 0.02, wR: PI / 2 + 0.2, gR: 0.12 + 0.1 * (0.5 + 0.5 * sin(t * 2)), aLf: 1.1, aLs: 0.5, aLe: 0.4, gL: 1, wL: -PI / 2, lLf: 0.3, lRf: 0.3, lLk: 0.3, lRk: 0.3 }),
  headTilt: (t = 0, k = 1) => ({ breath: 1, lean: 0.06, hx: 0.12 * k, hz: 0.42 * k + sin(t * 0.8) * 0.02, hy: 0.25 * k, aLs: 0.14, aRs: 0.14, gL: 0.4, gR: 0.4 }),
};

// ================================================================= the cage
export function makeWardenCage(opts = {}) {
  const o = { locked: true, w: 21, d: 17, h: 19, detail: 'high', floods: true, seed: 11, ...opts };
  const low = o.detail === 'low', TS = low ? 256 : 512, R = rng(o.seed), ajar = o.ajar ?? (o.locked ? 0 : 0.14);
  const root = new THREE.Group(); root.name = 'WardenCage';
  const steel = mk('wetMetal', { repeat: [0.3, 0.3], size: TS, color: 0x5e626a, seed: 6, metal: 0.45, rough: 0.9 });
  const rust = mk('rust', { repeat: [0.3, 0.3], size: TS, seed: 21, metal: 0.4, rough: 0.95 });
  const conc = mk('concrete', { repeat: [0.2, 0.2], size: TS, color: 0x7f7c76, dark: 0x3e3d3a, seed: 5 });
  const asphalt = mk('asphalt', { repeat: [0.25, 0.25], size: 256, rough: 0.7 });
  const hazard = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.8 });
  const parts = { towers: [], lamps: [], beacons: [], cones: [] }, upd = [];
  const W = o.w, D = o.d, H = o.h, hw = W / 2, hd = D / 2, gap = 1.7, post = 0.8, barR = 0.14;
  // ground pad
  const pad = new THREE.Group(); root.add(pad);
  const gUV = (geo, s) => { const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * s, p.getZ(i) * s); return geo; };
  put(pad, gUV(new THREE.BoxGeometry(W + 10, 0.5, D + 10), 1), conc, [0, 0.25, 0]);
  put(pad, new THREE.BoxGeometry(W + 10.2, 0.2, 0.9), hazard, [0, 0.5, (D + 10) / 2 - 0.5]); put(pad, new THREE.BoxGeometry(W + 10.2, 0.2, 0.9), hazard, [0, 0.5, -(D + 10) / 2 + 0.5]);
  for (const sx of [-1, 1]) put(pad, new THREE.BoxGeometry(0.9, 0.2, D + 10.2), hazard, [sx * ((W + 10) / 2 - 0.5), 0.5, 0]);
  // posts, beams
  const FR = hd, BK = -hd;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { put(root, bbox(post, H, post, 0.08), steel, [sx * hw, H / 2 + 0.5, sz * hd]); put(root, bbox(post * 1.5, 1.2, post * 1.5, 0.1), rust, [sx * hw, 1.1, sz * hd]); }
  const beamAt = (y, w = 0.6) => { for (const sz of [-1, 1]) put(root, bbox(W + post, w, w, 0.06), steel, [0, y, sz * hd]); for (const sx of [-1, 1]) put(root, bbox(w, w, D + post, 0.06), steel, [sx * hw, y, 0]); };
  beamAt(H + 0.5, 0.9); beamAt(H * 0.66 + 0.5, 0.5); beamAt(H * 0.33 + 0.5, 0.5); beamAt(1.8, 0.7);
  // vertical bars (instanced), skipping the door gap on the front
  const barGeo = new THREE.CylinderGeometry(barR, barR, H, 8), pts = [], doorW = 4.5;
  const nx = Math.round(W / gap), nz = Math.round(D / gap);
  for (let i = 1; i < nx; i++) { const x = -hw + i * W / nx; pts.push([x, BK], ...(Math.abs(x) > doorW / 2 + 0.2 ? [[x, FR]] : [])); }
  for (let i = 1; i < nz; i++) { const z = -hd + i * D / nz; pts.push([-hw, z], [hw, z]); }
  const bars = new THREE.InstancedMesh(barGeo, steel, pts.length), M = new THREE.Matrix4();
  pts.forEach(([x, z], i) => { M.makeTranslation(x, H / 2 + 0.5, z); bars.setMatrixAt(i, M); }); bars.castShadow = true; bars.receiveShadow = true; root.add(bars); parts.bars = bars;
  // roof lattice: bars along x every 2.5 m, crossing every 6 m
  const roofBar = new THREE.CylinderGeometry(0.16, 0.16, D, 6), rp = []; for (let i = 0; i <= 8; i++) rp.push(-hw + i * W / 8);
  const roof = new THREE.InstancedMesh(roofBar, steel, rp.length); rp.forEach((x, i) => { M.makeRotationX(Math.PI / 2); M.setPosition(x, H + 0.5, 0); roof.setMatrixAt(i, M); }); root.add(roof);
  const roofBar2 = new THREE.CylinderGeometry(0.14, 0.14, W, 6), roof2 = new THREE.InstancedMesh(roofBar2, steel, 5); for (let i = 0; i < 5; i++) { M.makeRotationZ(Math.PI / 2); M.setPosition(0, H + 0.2, -hd + i * D / 4); roof2.setMatrixAt(i, M); } root.add(roof2);
  // rust drip / bolts on posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pr = []; for (let k = 0; k < 7; k++) pr.push([sx * hw + sx * 0.0, 2 + k * 2.8, sz * hd + sz * (post / 2 + 0.01)]); rivets(root, pr.map((p) => [p[0] - 0.25, p[1], p[2]]), 0.1, new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.5 }), 0.6); }

  // ---- gate (front centre): frame, two leaves, hasp + huge padlock
  const gateH = 13, gate = new THREE.Group(); gate.position.set(0, 0.5, FR); root.add(gate);
  put(gate, bbox(0.9, gateH + 0.6, 0.9, 0.1), rust, [-doorW / 2 - 0.2, gateH / 2, 0]); put(gate, bbox(0.9, gateH + 0.6, 0.9, 0.1), rust, [doorW / 2 + 0.2, gateH / 2, 0]); put(gate, bbox(doorW + 1.8, 0.9, 0.9, 0.1), rust, [0, gateH + 0.2, 0]);
  const leaves = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * (doorW / 2), 0, 0); gate.add(piv);
    const leaf = new THREE.Group(); piv.add(leaf); const lw = doorW / 2 - 0.05;
    put(leaf, bbox(0.5, gateH, 0.5, 0.06), steel, [-s * 0.25, gateH / 2, 0]); put(leaf, bbox(0.5, gateH, 0.5, 0.06), steel, [-s * (lw - 0.25), gateH / 2, 0]);
    for (const y of [0.4, gateH * 0.5, gateH - 0.3]) put(leaf, bbox(lw, 0.45, 0.45, 0.06), steel, [-s * lw / 2, y, 0]);
    for (let i = 1; i < 3; i++) put(leaf, new THREE.CylinderGeometry(barR, barR, gateH, 8), steel, [-s * (i * lw / 3), gateH / 2, 0]);
    put(leaf, bbox(0.3, 1.8, 0.6, 0.08), rust, [-s * (lw - 0.1), 7.0, 0.5 * 0]);
    leaves.push({ piv, s });
    // hinges
    for (const y of [1.5, 6.5, 11.5]) put(gate, new THREE.CylinderGeometry(0.3, 0.3, 1.2, 12), rust, [s * (doorW / 2 + 0.1), y, 0]);
  }
  parts.doorL = leaves[0].piv; parts.doorR = leaves[1].piv; parts.door = gate;
  const open = Math.min(1, ajar) * 0.55;
  leaves[0].piv.rotation.y = open * 1.0; leaves[1].piv.rotation.y = -open * 1.0;       // leaves swing outwards (+z)
  // hasp and padlock at ~1.8 m (kid height reach) on the centre of the gate
  const lockY = 3.2, lockG = new THREE.Group(); lockG.position.set(0, lockY, 0.9); gate.add(lockG); parts.lock = lockG;
  const hasp = new THREE.Group(); hasp.position.set(0, lockY, 0.0); gate.add(hasp);
  put(hasp, bbox(0.9, 2.2, 0.28, 0.08), rust, [0, 0, 0.45]); for (const sy of [-1, 1]) put(hasp, bbox(1.1, 0.5, 0.5, 0.08), steel, [0, sy * 0.9, 0.45]);
  const loopMat = steel;
  put(hasp, new THREE.TorusGeometry(0.35, 0.1, 8, 16), loopMat, [0, 0.5, 0.95], [0, Math.PI / 2, 0]); put(hasp, new THREE.TorusGeometry(0.35, 0.1, 8, 16), loopMat, [0, -0.5, 0.95], [0, Math.PI / 2, 0]);
  const lockMat = mk('brass', { repeat: [0.7, 0.7], size: 256, color: 0xb08a40, seed: 31, rough: 0.8, metal: 0.55 });
  const lockBody = new THREE.Group(); lockG.add(lockBody);
  put(lockBody, bbox(1.9, 1.7, 0.95, 0.28), lockMat, [0, 0, 0]); put(lockBody, bbox(1.6, 0.18, 1.0, 0.05), rust, [0, 0.55, 0.0]);
  put(lockBody, new THREE.CylinderGeometry(0.2, 0.2, 0.15, 14), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.5 }), [0, -0.15, 0.5], [Math.PI / 2, 0, 0]); put(lockBody, bbox(0.12, 0.45, 0.15, 0.03), new THREE.MeshStandardMaterial({ color: 0x050505 }), [0, -0.5, 0.5]);
  for (const sx of [-1, 1]) put(lockBody, new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a2820, metalness: 0.6, roughness: 0.5 }), [sx * 0.7, 0.6, 0.5], [0, 0, 0], [1, 1, 0.6]);
  const shackle = new THREE.Group(); lockG.add(shackle); parts.shackle = shackle;
  // shackle: a thick U on the top of the lock body, pivot at its left leg
  const sg = new THREE.TorusGeometry(0.62, 0.17, 10, 24, Math.PI); put(shackle, sg, steel, [0, 0, 0]); put(shackle, new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10), steel, [-0.62, -0.1, 0]); put(shackle, new THREE.CylinderGeometry(0.17, 0.17, 0.3, 10), steel, [0.62, -0.1, 0]);
  if (o.locked) { shackle.position.set(0, 0.85, 0); lockG.position.set(0, lockY, 0.95); lockG.rotation.set(0, 0, 0); }
  else { shackle.position.set(-0.62, 1.45, 0); shackle.rotation.set(0, 0, 0.75); shackle.children.forEach((c) => c.position.x += 0.62); lockG.position.set(0.5, lockY - 0.9, 1.0); lockG.rotation.set(0.08, 0.15, -0.12); }
  // chain through the loops: locked = wrapped tight; unlocked = hanging loose and slack
  const hasChain = chain(o.locked ? [[-0.3, lockY + 0.6, 0.95], [0.3, lockY + 0.3, 1.2], [0.0, lockY - 0.4, 1.25], [-0.3, lockY - 0.5, 0.95]] : [[0.1, lockY + 0.5, 0.95], [0.6, lockY - 0.8, 1.1], [0.9, lockY - 2.6, 1.0], [0.7, lockY - 4.0, 0.9]], { link: 0.9, r: 0.12, mat: steel }); gate.add(hasChain);
  // stencil sign above the gate
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshStandardMaterial({ map: plateTex('NO ENTRY', 512, 164), roughness: 0.7, metalness: 0.2 })); sign.scale.setScalar(0.7); sign.position.set(-8.2, 5.2, 0.35); gate.add(sign);

  // ---- floodlight towers (4 corners, outside)
  const towers = new THREE.Group(); root.add(towers);
  const spots = [];
  const mkTower = (x, z, aim) => {
    const g = new THREE.Group(); g.position.set(x, 0.5, z); towers.add(g); const TH = 28, b0 = 1.8, b1 = 0.9;
    const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    legs.forEach(([lx, lz]) => { const p0 = new THREE.Vector3(lx * b0, 0, lz * b0), p1 = new THREE.Vector3(lx * b1, TH, lz * b1), len = p0.distanceTo(p1), m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, len, 6), steel); m.position.copy(p0).add(p1).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); m.castShadow = true; g.add(m); });
    for (let k = 1; k <= 9; k++) { const y = k * TH / 10, w = lerp(b0, b1, y / TH); for (let q = 0; q < 4; q++) { const [ax, az] = legs[q], [bx, bz] = legs[(q + 1) % 4], p0 = new THREE.Vector3(ax * w, y, az * w), p1 = new THREE.Vector3(bx * w, y, bz * w), L = p0.distanceTo(p1), m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, L, 5), steel); m.position.copy(p0).add(p1).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); g.add(m);
      const p2 = new THREE.Vector3(bx * lerp(b0, b1, (y + TH / 10) / TH), y + TH / 10, bz * lerp(b0, b1, (y + TH / 10) / TH)), L2 = p0.distanceTo(p2), m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, L2, 5), steel); m2.position.copy(p0).add(p2).multiplyScalar(0.5); m2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p0).normalize()); g.add(m2); } }
    // lamp head
    const head = new THREE.Group(); head.position.set(0, TH + 0.6, 0); g.add(head); put(head, bbox(3.4, 0.4, 2.6, 0.08), steel, [0, -0.5, 0]);
    const aimV = new THREE.Vector3(...aim).sub(new THREE.Vector3(x, TH + 0.6 + 0.5, z)); const yaw = Math.atan2(aimV.x, aimV.z), pitch = -Math.atan2(aimV.y, Math.hypot(aimV.x, aimV.z));
    const bank = new THREE.Group(); bank.rotation.set(0, yaw, 0); head.add(bank); const bank2 = new THREE.Group(); bank2.rotation.x = pitch; bank.add(bank2);
    put(bank2, bbox(3.6, 2.6, 0.5, 0.1), steel, [0, 0, 0]);
    const lm = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe4eeff, emissiveIntensity: 3.2, toneMapped: false });
    for (let ix = 0; ix < 4; ix++) for (let iy = 0; iy < 3; iy++) put(bank2, new THREE.CylinderGeometry(0.34, 0.28, 0.25, 12), lm, [(ix - 1.5) * 0.85, (iy - 1) * 0.8, 0.33], [Math.PI / 2, 0, 0]);
    const hl = halo(0xdbe8ff, 7, 0.9); hl.position.set(0, 0, 0.8); bank2.add(hl); parts.lamps.push(hl);
    if (o.floods) {
      const sp = new THREE.SpotLight(0xdfe9ff, 16000, 140, 0.5, 0.6, 2); sp.position.set(0, 0, 0.5); const tg = new THREE.Object3D(); tg.position.set(...aim); root.add(tg); sp.target = tg; bank2.add(sp); spots.push(sp);
      const cone = lightCone({ length: aimV.length() * 0.9, radius: aimV.length() * 0.28, color: 0xcfe0ff, intensity: 0.2, dust: 0.7 }); cone.position.set(0, 0, 0.6); const cg = new THREE.Group(); cg.add(cone); cone.rotation.x = Math.PI / 2; (bank2).add(cg); parts.cones.push(cone);
    }
    parts.towers.push(g); return g;
  };
  const tx = hw + 5.5, tz = hd + 4.5, aimP = [0, 8, -1];
  mkTower(-tx, tz, aimP); mkTower(tx, tz, aimP); mkTower(-tx, -tz, aimP); mkTower(tx, -tz, aimP);

  // ---- police barriers
  const stripe = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.7 });
  const barrier = () => { const g = new THREE.Group(); for (const sx of [-1, 1]) { put(g, bbox(0.12, 1.3, 0.12, 0.03), steel, [sx * 1.1, 0.65, 0.25], [0.2, 0, 0]); put(g, bbox(0.12, 1.3, 0.12, 0.03), steel, [sx * 1.1, 0.65, -0.25], [-0.2, 0, 0]); }
    put(g, new THREE.BoxGeometry(2.6, 0.28, 0.06), stripe, [0, 1.05, 0]); put(g, new THREE.BoxGeometry(2.6, 0.28, 0.06), stripe, [0, 0.6, 0]); return g; };
  const nB = 14, rBar = hd + 12; for (let i = 0; i < nB; i++) { const a = (i / (nB - 1) - 0.5) * 2.6, b = barrier(); b.position.set(Math.sin(a) * rBar, 0.5, Math.cos(a) * rBar * 0.9 - 4); b.rotation.y = a; b.scale.setScalar(1.0); root.add(b); }
  // ---- guard posts
  const mkPost = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0.5, z); g.rotation.y = ry; root.add(g);
    put(g, bbox(3.4, 0.4, 3.0, 0.08), conc, [0, 0.2, 0]); put(g, bbox(3.0, 2.9, 2.6, 0.1), mk('plaster', { repeat: [0.3, 0.3], size: 256, color: 0x7a7468, dark: 0x4a463e, seed: 4 }), [0, 1.85, 0]);
    put(g, bbox(3.5, 0.3, 3.1, 0.08), steel, [0, 3.45, 0]); put(g, bbox(2.0, 1.0, 0.2, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0xffb050, emissiveIntensity: 1.1, toneMapped: false }), [0, 2.3, 1.32]);
    put(g, bbox(0.3, 2.2, 0.3, 0.05), steel, [-1.4, 1.5, 1.5]); put(g, bbox(0.3, 2.2, 0.3, 0.05), steel, [1.4, 1.5, 1.5]);
    const wl = new THREE.PointLight(0xffa850, 18, 12, 2); wl.position.set(0, 2.2, 2.0); g.add(wl);
    const bcn = new THREE.Group(); bcn.position.set(0, 3.8, 0); g.add(bcn); put(bcn, new THREE.CylinderGeometry(0.4, 0.45, 0.3, 14), steel, [0, 0, 0]);
    const bm1 = eyeMat(0xff2a1a, 3), bm2 = eyeMat(0x2a5aff, 3); const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, TAU, 0, Math.PI / 2), bm1), l2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, TAU, 0, Math.PI / 2), bm2); l1.position.set(-0.45, 0.15, 0); l2.position.set(0.45, 0.15, 0); bcn.add(l1, l2);
    const h1 = halo(0xff3020, 4, 1), h2 = halo(0x3060ff, 4, 1); h1.position.set(-0.45, 0.5, 0); h2.position.set(0.45, 0.5, 0); bcn.add(h1, h2);
    parts.beacons.push({ bm1, bm2, h1, h2 }); return g; };
  mkPost(-7.5, hd + 7, 0.15); mkPost(7.5, hd + 7, -0.15); mkPost(hw + 9, 0, -Math.PI / 2 - 0.1);
  // ---- hazard bollards at the gate
  for (let i = -3; i <= 3; i++) { if (i === 0) continue; put(root, new THREE.CylinderGeometry(0.28, 0.28, 1.1, 12), hazard, [i * 2.2, 1.05, hd + 2.6]); }

  parts.update = upd;
  function update(t) {
    parts.cones.forEach((c) => c.userData.update(t));
    parts.beacons.forEach((b, i) => { const a = Math.sin(t * 6 + i * 2.1) > 0; b.bm1.emissiveIntensity = a ? 4 : 0.3; b.bm2.emissiveIntensity = a ? 0.3 : 4; b.h1.visible = a; b.h2.visible = !a; });
    spots.forEach((s, i) => { s.intensity = 16000 * (0.96 + 0.04 * Math.sin(t * 40 + i * 3) * (hash1(Math.floor(t * 5 + i)) > 0.9 ? 3 : 1)); });
  }
  const rig = { root, parts, update, heightM: 29, innerW: W, innerD: D, frontZ: FR };
  update(0);
  return rig;
}
