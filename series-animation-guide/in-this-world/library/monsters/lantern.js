// The Lantern: a ~20 m mountain of matted fur that squats at the edge of town. Two furnace-slit eyes burn white-orange under a singed brow and are the only
// light in the month of winter dark. It burns what it looks at. Twist (story 7): after Grandma walks into its eyes, the pupils become her face.
//
//   makeLantern(opts) -> { root, parts, pose(p), update(t, cam), heightM }
//     opts: { halo (glow sprite gain, default 1; use ~0.3 for close-ups), detail: 'high'|'low', seed, dim (0 = full blaze .. 1 = banked embers; also settable per pose), face (0..1: round pupils showing Grandma's face), light (eye light gain, default 1) }
//     parts: torso (bob/lean pivot), head (neck pivot), armL, armR (shoulder pivots), elbowL/R, handL/R, fingersL/R[], lidL, lidR, eyeL, eyeR (glow lens), lights[], embers
//   pose(p) keys (radians / 0..1): bob (m), lean (torso pitch, + forward), twist, hx hy hz (head pitch(+down)/yaw/roll), aLf aLs aLe, aRf aRs aRe (shoulder forward / side / elbow),
//                 gL gR (finger curl 0..1), lid (0 open .. 1 shut), blink (0..1), dim, face, flare (eye flare 0..1.5)
//   LANTERN_POSES: idle(t) walk(t) loom(t) reach(t) grab(t) blaze(t) dimOut(t, k) lookDown(t)      (hands rest on the ground in idle; feet at y = 0, faces +Z)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { furCards, displace, halo, fbm } from '../shaders.js';
import { rng, canvasTex, lerp, clamp, smooth } from '/lib/util.js';
import { mk, boxUV, put, TAU, hash1 } from './b_kit.js';
import { makeR6, R6_PRESETS } from '../people/r6.js';

// welded, lumpy ellipsoid: amp/freq = broad lumps, amp2/freq2 = detail (metres)
function ell(rx, ry, rz, seed = 1, amp = 0.8, freq = 0.22, detail = 'high') {
  let g = new THREE.SphereGeometry(1, detail === 'low' ? 32 : 56, detail === 'low' ? 20 : 36); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.scale(rx, ry, rz);
  displace(g, amp, freq, seed); displace(g, amp * 0.3, freq * 3.2, seed + 7);
  return boxUV(g, 0.22);
}
function limb(len, r0, r1, seed, detail) {         // tapered capsule-ish limb hanging along -Y from the origin (lumpy)
  let g = new THREE.CylinderGeometry(r0, r1, len, detail === 'low' ? 20 : 36, detail === 'low' ? 10 : 20, false); g.translate(0, -len / 2, 0); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  displace(g, 0.35, 0.5, seed); return boxUV(g, 0.22);
}

function eyeLensTex() {          // hot slit: white core, orange body, ember-red rim, turbulent streaks, alpha mask = lens shape
  const W = 512, H = 256;
  return canvasTex(W, H, (g) => {
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W * 2 - 1, v = y / H * 2 - 1, edge = Math.pow(Math.max(0, 1 - u * u), 0.8) * 0.92, d = Math.abs(v) / Math.max(1e-3, edge);
      const mask = d < 1 ? clamp((1 - d) * 5, 0, 1) : 0, n = fbm(x / 18, y / 10, 3, 4), heat = clamp((1 - d) * 1.1 + (n - 0.5) * 0.9 - Math.abs(u) * 0.35, 0, 1), i = (y * W + x) * 4;
      const r = 255, gg = 90 + heat * 165, b = 12 + Math.pow(heat, 2.4) * 230;
      img.data[i] = r; img.data[i + 1] = Math.min(255, gg); img.data[i + 2] = Math.min(255, b); img.data[i + 3] = mask * 255;
    }
    g.putImageData(img, 0, 0);
  });
}

// Grandma caught inside the pupil: a dark round pupil, a small pale desaturated face stretched tall by the lens, hollow eyes, mouth hanging open, ghosted (blurred) so it reads as seen through heat and glass.
function pupilFaceTex() {
  const W = 256, H = 308;
  return canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    let rg = g.createRadialGradient(cx, cy, 10, cx, cy, W * 0.5); rg.addColorStop(0, 'rgba(6,2,1,0.97)'); rg.addColorStop(0.8, 'rgba(10,4,2,0.93)'); rg.addColorStop(1, 'rgba(10,4,2,0)');
    g.fillStyle = rg; g.beginPath(); g.ellipse(cx, cy, W * 0.5, H * 0.5, 0, 0, TAU); g.fill();       // dark round pupil
    g.save(); g.filter = 'blur(2.2px)'; g.shadowColor = 'rgba(190,180,170,0.6)'; g.shadowBlur = 12;
    const fg = g.createLinearGradient(0, 40, 0, H - 30); fg.addColorStop(0, 'rgba(165,160,154,0.58)'); fg.addColorStop(1, 'rgba(120,114,110,0.3)');
    g.fillStyle = fg; g.beginPath(); g.ellipse(cx, cy + 6, 62, 108, 0, 0, TAU); g.fill();                                // long pale face, chin stretched
    g.shadowBlur = 0; g.fillStyle = 'rgba(14,8,8,0.92)';
    g.beginPath(); g.ellipse(cx - 27, cy - 34, 14, 24, 0.1, 0, TAU); g.fill();                                           // hollow eyes
    g.beginPath(); g.ellipse(cx + 27, cy - 34, 14, 24, -0.1, 0, TAU); g.fill();
    g.fillStyle = 'rgba(2,0,0,0.97)'; g.beginPath(); g.ellipse(cx, cy + 64, 24, 48, 0, 0, TAU); g.fill();                  // mouth, hanging open
    g.fillStyle = 'rgba(30,18,16,0.5)'; g.beginPath(); g.ellipse(cx, cy + 12, 5, 9, 0, 0, TAU); g.fill();                  // nose shadow
    g.strokeStyle = 'rgba(40,30,28,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 44, cy - 66); g.quadraticCurveTo(cx - 28, cy - 76, cx - 12, cy - 66); g.moveTo(cx + 12, cy - 66); g.quadraticCurveTo(cx + 28, cy - 76, cx + 44, cy - 66); g.stroke();
    g.restore();
  });
}

export function makeLantern(opts = {}) {
  const o = { detail: 'high', seed: 7, dim: 0, face: 0, light: 1, halo: 1, ...opts }, low = o.detail === 'low', hi = !low, R = rng(o.seed), FK = low ? 0.4 : 1;
  const root = new THREE.Group(); root.name = 'Lantern'; root.userData.heightM = 20;
  const parts = { fingersL: [], fingersR: [], lights: [] }, S = { dim: o.dim, face: o.face, flare: 0 };
  const skinM = mk('fur', { repeat: [1, 1], size: hi ? 512 : 256, color: 0x3a3028, dark: 0x0c0907, seed: 6, rough: 1, tint: 0xc8bcb0 });
  const skinDark = mk('fur', { repeat: [1, 1], size: 256, color: 0x241e1a, dark: 0x060504, seed: 9, rough: 1 });
  const armM = skinM.clone(); armM.emissive = new THREE.Color(0x24100a); armM.emissiveIntensity = 1;          // arms never go fully black: they smoulder
  const clawM = new THREE.MeshStandardMaterial({ color: 0x8a7e6a, roughness: 0.5 });
  const fur = (geo, parent, cnt, len, wid, extra = {}) => {
    const fm = new THREE.Mesh(geo);
    const f = furCards(fm, { count: Math.round(cnt * FK), length: len, width: wid, color: 0x0a0806, tip: 0x4a3c32, gravity: 0.6, jitter: 0.55, seed: o.seed + R() * 100 | 0, droop: 0.35, wind: 0, ...extra });
    parent.add(f); return f;
  };
  const skin = (geo, parent, m = skinM, pos = [0, 0, 0]) => { const me = new THREE.Mesh(geo, m); me.position.set(...pos); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  const furred = (geo, parent, pos, cnt, len, wid, extra) => { const s = skin(geo, parent, skinM, pos); const grp = new THREE.Group(); grp.position.set(...pos); parent.add(grp); fur(geo, grp, cnt, len, wid, extra); return s; };

  // ---- the mound (static): haunches and feet
  const base = new THREE.Group(); root.add(base);
  furred(ell(11.5, 6.2, 10.5, 3, 0.9, 0.2, o.detail), base, [0, 4.2, -3.5], 1300, 2.0, 0.6);
  for (const s of [-1, 1]) furred(ell(2.8, 1.5, 3.8, 20 + s, 0.25, 0.7, o.detail), base, [s * 6.2, 1.2, 6.6], 140, 1.2, 0.5);

  // ---- torso (bob / lean pivot) with the great shaggy back
  const torso = new THREE.Group(); torso.position.set(0, 6, -1); root.add(torso); parts.torso = torso;
  const chest = ell(8.6, 8.2, 7.6, 5, 0.9, 0.24, o.detail); furred(chest, torso, [0, 5, 0], 2000, 2.1, 0.6);
  furred(ell(6, 3.6, 5.2, 8, 0.7, 0.3, o.detail), torso, [0, 9.2, -2.6], 800, 2.8, 0.8);
  furred(ell(5, 4, 4, 13, 0.6, 0.3, o.detail), torso, [0, 4, 5.2], 420, 1.6, 0.7);                // chest-front mass under the head

  // ---- head
  const head = new THREE.Group(); head.position.set(0, 6.3, 4.8); torso.add(head); parts.head = head;
  const skull = ell(3.8, 3.1, 3.7, 11, 0.38, 0.5, o.detail); furred(skull, head, [0, 0.2, 2.1], 520, 1.0, 0.45, { tip: 0x7a4a2c, gravity: 0.5 });
  furred(ell(4.1, 0.9, 2.0, 17, 0.2, 0.9, o.detail), head, [0, 2.15, 3.5], 260, 1.0, 0.45, { tip: 0xa8602a, gravity: 0.05, length: 1.0 });   // the singed brow ridge
  furred(ell(2.6, 1.3, 2.0, 19, 0.2, 0.9, o.detail), head, [0, -1.9, 3.1], 160, 1.1, 0.5, { tip: 0x7a4a2c });                                     // under-jaw beard

  // ---- eyes: dark socket, hot lens (canvas), heavy lid, halo, light
  const lensTex = eyeLensTex(), eyes = [], faceTex = pupilFaceTex();
  const lensMat = (k) => new THREE.MeshBasicMaterial({ map: lensTex, transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(k, k, k), side: THREE.DoubleSide });
  const faceMatP = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, color: new THREE.Color(0.8, 0.75, 0.72) });
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(s * 1.75, 0.45, 5.7); eg.rotation.y = s * 0.2; eg.rotation.z = -s * 0.2; head.add(eg);
    const socket = new THREE.Mesh(ell(1.75, 0.98, 0.9, 30 + s, 0.05, 1, 'low'), new THREE.MeshStandardMaterial({ color: 0x0a0605, roughness: 1 })); socket.position.z = -0.8; eg.add(socket);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), lensMat(3)); lens.position.z = 0.3; lens.renderOrder = 5; eg.add(lens);
    const pface = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5), faceMatP); pface.position.z = 0.36; pface.renderOrder = 6; eg.add(pface);
    const hl = halo(0xff8a3a, 7, 0.5); hl.position.z = 1.2; eg.add(hl);
    const lid = new THREE.Group(); eg.add(lid); const lm = skin(ell(1.8, 0.8, 0.7, 40 + s, 0.12, 1.2, 'low'), lid, skinDark, [0, 0.95, 0.15]); lid.position.z = 0.3;
    const lf = new THREE.Group(); lf.position.set(0, 0.95, 0.15); lid.add(lf); fur(ell(1.8, 0.8, 0.7, 40 + s, 0.12, 1.2, 'low'), lf, 70, 0.7, 0.3, { tip: 0xa8602a });
    const L = new THREE.PointLight(0xff8a38, 0, 200, 1.5); L.position.set(s * 1.4, 0.4, 3.5); head.add(L); parts.lights.push(L);
    eyes.push({ lens, pface, hl, lid, eg, s });
  }
  parts.eyeL = eyes[1].lens; parts.eyeR = eyes[0].lens; parts.lidL = eyes[1].lid; parts.lidR = eyes[0].lid;
  const wide = new THREE.PointLight(0xffa050, 0, 260, 1.3); wide.position.set(0, 3, 15); head.add(wide); parts.lights.push(wide);
  const low2 = new THREE.PointLight(0xff7a30, 0, 260, 1.3); low2.position.set(0, -3.5, 14); head.add(low2); parts.lights.push(low2);   // underglow: lights the arms, hands and the ground in front
  const headHalo = halo(0xff7a30, 34, 0.14); headHalo.position.set(0, 0.5, 6.5); head.add(headHalo);

  // ---- arms: shoulder -> upper -> elbow -> forearm -> hand with four heavy fingers (curl g)
  const mkArm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * 7.4, 7.6, 1.6); torso.add(sh);
    skin(ell(3.0, 3.0, 3.0, 50 + s, 0.4, 0.5, o.detail), sh, armM);
    const up = new THREE.Group(); sh.add(up); const um = skin(limb(7.4, 2.5, 2.1, 60 + s, o.detail), up, armM); const ug = new THREE.Group(); up.add(ug); fur(limb(7.4, 2.5, 2.1, 60 + s, o.detail), ug, 420, 1.5, 0.65, { tip: 0x7a5238 });
    const el = new THREE.Group(); el.position.y = -7.4; up.add(el); skin(ell(2.2, 2.2, 2.2, 70 + s, 0.3, 0.6, o.detail), el, armM);
    const fa = new THREE.Group(); el.add(fa); skin(limb(7.2, 2.1, 1.6, 80 + s, o.detail), fa, armM); const fg = new THREE.Group(); fa.add(fg); fur(limb(7.2, 2.1, 1.6, 80 + s, o.detail), fg, 380, 1.3, 0.6, { tip: 0x7a5238 });
    const hand = new THREE.Group(); hand.position.y = -7.2; fa.add(hand); skin(ell(2.0, 1.1, 2.4, 90 + s, 0.2, 0.7, o.detail), hand, armM, [0, -0.5, 0.6]);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const fp = new THREE.Group(); fp.position.set((i - 1.5) * 1.0 * s * -1, -0.6, 2.7); fp.rotation.y = (i - 1.5) * 0.09 * s * -1; hand.add(fp);
      const f1 = skin(ell(0.42, 0.42, 1.2, 100 + i + s * 9, 0.08, 1.5, 'low'), fp, skinDark, [0, 0, 1.1]);
      const kn = new THREE.Group(); kn.position.z = 2.3; fp.add(kn); skin(ell(0.36, 0.36, 1.05, 110 + i + s * 9, 0.08, 1.5, 'low'), kn, skinDark, [0, 0, 0.95]);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 8), clawM); claw.rotation.x = Math.PI / 2; claw.position.z = 2.15; kn.add(claw); claw.castShadow = true;
      fingers.push({ fp, kn });
    }
    const th = new THREE.Group(); th.position.set(-s * 1.7, -0.2, 1.2); th.rotation.y = -s * 0.8; hand.add(th); skin(ell(0.5, 0.5, 1.4, 120 + s, 0.08, 1.5, 'low'), th, skinDark, [0, 0, 1.0]);
    return { sh, el, hand, fingers };
  };
  const A = { L: mkArm(1), R: mkArm(-1) }; parts.armL = A.L.sh; parts.armR = A.R.sh; parts.elbowL = A.L.el; parts.elbowR = A.R.el; parts.handL = A.L.hand; parts.handR = A.R.hand; parts.fingersL = A.L.fingers; parts.fingersR = A.R.fingers;

  // ---- embers drifting up off the fur (closed form in the shader)
  const nE = low ? 120 : 380, eg = new THREE.BufferGeometry(), sd = new Float32Array(nE * 3), er = rng(44); for (let i = 0; i < nE * 3; i++) sd[i] = er();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nE * 3), 3)); eg.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 3)); eg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 14, 4), 40);
  const emberMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 1 } },
    vertexShader: `attribute vec3 seed; uniform float uT; varying float vA; void main(){ float u = fract(seed.x + uT * (0.05 + seed.y * 0.06)); float an = seed.y * 6.2831 + u * 2.0 * (seed.z - 0.5), rad = 3.0 + seed.z * 9.0;
      vec3 p = vec3(cos(an) * rad, 5.0 + seed.x * 6.0 + u * (16.0 + seed.y * 10.0), 4.0 + sin(an) * rad * 0.8 + sin(uT * 0.7 + seed.x * 30.0) * 1.2); vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vA = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.6, u) * (0.6 + 0.4 * sin(uT * 9.0 + seed.z * 40.0)); gl_PointSize = clamp(260.0 / max(1.0, -mv.z) * (0.5 + seed.y), 1.5, 6.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform float uK; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)) * vA * uK; gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * a * 1.6, a); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const embers = new THREE.Points(eg, emberMat); embers.frustumCulled = false; root.add(embers); parts.embers = embers;

  // ---- pose / update
  const P = { bob: 0, lean: 0, twist: 0, hx: 0, hy: 0, hz: 0, aLf: 0, aLs: 0, aLe: 0, aRf: 0, aRs: 0, aRe: 0, gL: 0.5, gR: 0.5, lid: 0, blink: 0, dim: null, face: null, flare: 0 };
  function pose(p = {}) { Object.assign(P, { bob: 0, lean: 0, twist: 0, hx: 0, hy: 0, hz: 0, aLf: 0, aLs: 0, aLe: 0, aRf: 0, aRs: 0, aRe: 0, gL: 0.5, gR: 0.5, lid: 0, blink: 0, dim: null, face: null, flare: 0 }, p); }
  const tmp = new THREE.Color();
  function update(t, cam) {
    torso.position.y = 6 + P.bob; torso.rotation.set(P.lean, P.twist, 0); head.rotation.set(P.hx, P.hy, P.hz);
    for (const [k, a] of [['L', A.L], ['R', A.R]]) { const s = k === 'L' ? 1 : -1; a.sh.rotation.set(-P['a' + k + 'f'], 0, s * P['a' + k + 's']); a.el.rotation.set(-P['a' + k + 'e'], 0, 0);
      a.fingers.forEach((f, i) => { const c = P['g' + k]; f.fp.rotation.x = 0.1 + c * 1.1; f.kn.rotation.x = c * 1.2; }); }
    const dim = clamp(P.dim ?? S.dim, 0, 1), face = clamp(P.face ?? S.face, 0, 1), glow = 1 - dim * 0.94, flick = 1 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23 + 1) + P.flare * 0.4;
    const lidAmt = clamp(Math.max(P.lid, P.blink, dim * 0.55), 0, 1);
    for (const e of eyes) {
      e.lid.rotation.x = -1.15 + lidAmt * 2.6;
      const k = (0.55 + 3.4 * glow) * flick * (1 - 0.8 * face); e.lens.material.color.setRGB(k, k * lerp(0.82, 0.22, dim), k * lerp(0.7, 0.08, dim));
      e.lens.scale.set(1 + 0.04 * face, lerp(0.36, 1.0, face) * (1 - dim * 0.35), 1);
      e.pface.material.opacity = face * (0.4 + 0.6 * glow); e.hl.material.opacity = clamp(glow * flick, 0, 1); e.hl.scale.setScalar(7 * o.halo * (0.5 + 0.7 * glow) * (1 + P.flare * 0.3));
    }
    parts.lights.forEach((L, i) => { L.intensity = (i < 2 ? 20 : i === 2 ? 85 : 60) * o.light * glow * glow * flick; });
    headHalo.material.opacity = clamp(glow * 0.9, 0, 1) * clamp(o.halo * o.halo, 0, 1); emberMat.uniforms.uT.value = t; emberMat.uniforms.uK.value = 0.25 + glow * 0.9;
  }
  const rig = { root, parts, pose, update, heightM: 20 };
  pose(LANTERN_POSES.idle(0)); update(0);
  return rig;
}

const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const blinkAt = (t, t0 = 3.4, per = 8.3, dur = 0.5) => { const u = (((t - t0) % per) + per) % per; return u < dur ? sin(PI * u / dur) : 0; };
// hands rest flat on the ground in front of it in idle (aLf ~0.95 forward, elbow bent)
export const LANTERN_POSES = {
  idle: (t = 0) => ({ bob: sin(t * 0.8) * 0.12, lean: 0.03 + sin(t * 0.8) * 0.006, hx: 0.06 + sin(t * 0.5) * 0.02, hy: sin(t * 0.23) * 0.1, aLf: 0.45, aRf: 0.45, aLs: 0.3, aRs: 0.3, aLe: 0.18, aRe: 0.18, gL: 0.6, gR: 0.6, blink: blinkAt(t), lid: 0.05 }),
  walk: (t = 0, k = 1.1) => { const a = sin(t * k), b = sin(t * k + PI); return { bob: Math.abs(a) * 0.35, lean: 0.12 + a * 0.02, twist: a * 0.08, hx: 0.1, hy: -a * 0.05, aLf: 0.9 + a * 0.45, aRf: 0.9 + b * 0.45, aLs: 0.15, aRs: 0.15, aLe: 0.7 - Math.max(0, a) * 0.5, aRe: 0.7 - Math.max(0, b) * 0.5, gL: 0.5, gR: 0.5, lid: 0.04 }; },
  loom: (t = 0) => ({ bob: 0.5, lean: 0.34, hx: 0.3 + sin(t * 0.6) * 0.02, hy: sin(t * 0.3) * 0.08, aLf: 0.55, aRf: 0.55, aLs: 0.5, aRs: 0.5, aLe: 0.5, aRe: 0.5, gL: 0.7, gR: 0.7, flare: 0.3 + 0.15 * sin(t * 1.3) }),
  reach: (t = 0) => ({ lean: 0.3, hx: 0.22, aRf: 1.28 + sin(t * 1.1) * 0.03, aRs: 0.05, aRe: 0.28, gR: 0.08 + 0.06 * sin(t * 1.9), aLf: 0.7, aLs: 0.3, aLe: 0.5, gL: 0.5, flare: 0.2 }),
  grab: (t = 0) => ({ lean: 0.42, hx: 0.3, aRf: 1.05, aRs: 0.05, aRe: 0.4, gR: 0.95, aLf: 0.7, aLs: 0.4, aLe: 0.5, gL: 0.5, flare: 0.8 }),
  blaze: (t = 0) => ({ ...LANTERN_POSES.idle(t), lean: 0.12, hx: -0.12, flare: 1.2 + 0.2 * sin(t * 6), lid: -0.0, aLs: 0.4, aRs: 0.4 }),
  dimOut: (t = 0, k = 1) => ({ ...LANTERN_POSES.idle(t), dim: k, hx: 0.22 * k + 0.06, lean: 0.05 * k }),
  lookDown: (t = 0) => ({ ...LANTERN_POSES.idle(t), lean: 0.2, hx: 0.55, flare: 0.5 }),
};
