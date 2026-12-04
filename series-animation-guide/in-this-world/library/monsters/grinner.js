// THE GRINNER  ("In this town, anyone who is not smiling after sunset gets their smile torn off")
// ~3 m hunched, black shard fur, a head that is nearly all grin: three rows of big square teeth wrapped round the face,
// two tiny pale slit eyes, arms far too long (the knuckles drag), long black fingers with bone claws.
//
//   const m = makeGrinner({ detail: 'high' });  scene.add(m.root);
//   m.pose(GRINNER_POSES.walk(t)); m.update(t);      // pose = closed-form joints; update = fur wind, breathing, teeth chatter
//
// Rig: { root, parts:{ head, neck, jaw, torso, armL, armR, elbowL, elbowR, handL, handR, legL, legR, kneeL, kneeR, footL, footR, eyes, teethUp, teethLo },
//        pose(p), update(t), heightM }.  root faces +Z, feet on y=0, 1 unit = 1 m.   opts: { detail: 'high'|'low', seed }
// pose(p) keys (all optional):
//   hip (0.3..1, fraction of straight-leg height, default .8)  sway  yaw  pos:[x,y,z]  hipTwist hipRoll
//   lean (torso pitch, + = forward)  twist  roll   nk (neck pitch)   hx hy hz (head pitch/yaw/roll)   jaw (0..1.2 rad, mouth open)
//   footL / footR : [x, lift, z] target of the foot (rig space)   footYawL/R
//   armL / armR : { to:[x,y,z] wrist target (rig space), pole:[x,y,z], palm:[x,y,z] }  |  hangL / hangR (0..1, arm hangs straight down; 1 = fingertips at the floor)
//   hangXL/R hangZL/R (offsets of the hanging wrist)   fL fR : finger curl 0..1   sL sR : finger spread 0..1   look (unused, eyes are fixed slits)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface, displace, furCards, eyeMat, halo } from '../shaders.js';
import { rng, lerp, clamp, smooth } from '/lib/util.js';

const L = lerp;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export const GRINNER_DIMS = { thigh: 0.92, shin: 0.95, ankle: 0.13, hipW: 0.26, torso: 0.95, shW: 0.52, neck: 0.22, upper: 1.2, fore: 1.3 };

// ------------------------------------------------------------------------------------------------ two-bone IK (rig space), same maths as the Tall Mother
const _q1 = new THREE.Quaternion(), _m1 = new THREE.Matrix4();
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
function setLimb(rig, pivot, mid, sol, pole) {
  const { a, b } = sol;
  let X = a.clone().cross(b); if (X.lengthSq() < 1e-8) X = pole.clone().cross(a); X.normalize();
  const Y = a.clone().negate(), Z = V3().crossVectors(X, Y);
  _m1.makeBasis(X, Y, Z); const qF = new THREE.Quaternion().setFromRotationMatrix(_m1);
  const qp = pivot.parent.getWorldQuaternion(new THREE.Quaternion()), qr = rig.getWorldQuaternion(new THREE.Quaternion());
  pivot.quaternion.copy(qr.invert().multiply(qp).invert().multiply(qF));
  mid.rotation.set(Math.acos(clamp(a.dot(b), -1, 1)), 0, 0);
}

// ------------------------------------------------------------------------------------------------ geometry helpers
// tapered limb along -Y from the pivot, lumpy; r0 at the top, r1 at the bottom
function limbGeo(len, r0, r1, seed, bulge = 0) {
  const g = new THREE.CylinderGeometry(r0, r1, len, 20, 10, false); g.translate(0, -len / 2, 0);
  if (bulge) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + bulge * Math.sin(-y / len * Math.PI); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
  return displace(g, Math.min(r0, r1) * 0.22, 3, seed);
}
function ellipsoid(rx, ry, rz, cx = 0, cy = 0, cz = 0, seed = 0, amp = 0, seg = [40, 28], sphere = {}) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1], sphere.phiS ?? 0, sphere.phiL ?? TAU, sphere.thS ?? 0, sphere.thL ?? Math.PI);
  g.scale(rx, ry, rz); g.translate(cx, cy, cz);
  return amp ? displace(g, amp, 2.2, seed) : g;
}

// ------------------------------------------------------------------------------------------------ the monster
export function makeGrinner(opts = {}) {
  const o = { detail: 'high', seed: 5, ...opts }, hi = o.detail !== 'low', D = GRINNER_DIMS, FK = hi ? 1 : 0.4;
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const hips = new THREE.Group(); rig.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const parts = { root, rig, hips, torso: spine };
  const fursUpdate = []; let furN = 0;

  // ---- materials
  const skinM = surface('fur', { color: 0x16161b, dark: 0x040405, repeat: [3, 3], seed: 4 });
  const skinDark = surface('fur', { color: 0x0e0e12, dark: 0x030304, repeat: [2, 2], seed: 9 });
  const gumM = surface('flesh', { color: 0x4a1218, dark: 0x120305, vein: 0x1a0a14, repeat: [3, 1] });
  const throatM = new THREE.MeshStandardMaterial({ color: 0x080102, roughness: 1, metalness: 0 });
  const toothM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: 0x1a1812, emissiveIntensity: 0.35 });
  const clawM = new THREE.MeshStandardMaterial({ color: 0xb8ad90, roughness: 0.4 });
  const eyeM = eyeMat(0xdcee9c, 2.3);
  const fur = (geo, parent, cnt, len, wid, extra = {}) => {
    const fm = new THREE.Mesh(geo);                   // sampling mesh only (identity transform in `parent`), never added
    const f = furCards(fm, { count: Math.round(cnt * FK), length: len, width: wid, color: 0x020203, tip: 0x30303a, gravity: 0.5, jitter: 0.5, seed: o.seed + (furN++) * 13, wind: hi ? 0.05 : 0, droop: 0.3, ...extra });
    parent.add(f); if (f.userData.update && hi) fursUpdate.push(f.userData.update); return f;
  };
  const skin = (geo, parent, m = skinM, cast = true) => { const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; parent.add(me); return me; };

  // ---- legs
  const legs = [];
  for (const sgn of [1, -1]) {
    const hp = new THREE.Group(); hips.add(hp);
    const thigh = skin(limbGeo(D.thigh, 0.2, 0.14, 11 + sgn, 0.12), hp), knee = skin(ellipsoid(0.16, 0.16, 0.16, 0, -D.thigh, 0), hp);
    const kn = new THREE.Group(); kn.position.y = -D.thigh; hp.add(kn);
    const shin = skin(limbGeo(D.shin, 0.13, 0.085, 21 + sgn, 0.1), kn);
    fur(limbGeo(D.thigh, 0.2, 0.14, 11 + sgn, 0.12), hp, 380, 0.2, 0.075); fur(limbGeo(D.shin, 0.13, 0.085, 21 + sgn, 0.1), kn, 230, 0.17, 0.065);
    const foot = new THREE.Group(); foot.position.y = -D.shin; kn.add(foot);
    skin(ellipsoid(0.13, 0.075, 0.34, 0, -0.07, 0.14, 3), foot, skinDark);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.065; skin(ellipsoid(0.03, 0.03, 0.09, x, -0.1, 0.46 - Math.abs(i - 1.5) * 0.03), foot, skinDark);
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 8), clawM); c.rotation.x = Math.PI / 2 + 0.2; c.position.set(x, -0.11, 0.58 - Math.abs(i - 1.5) * 0.03); foot.add(c); }
    legs.push({ sgn, hp, kn, foot });
  }
  parts.legL = legs[0].hp; parts.legR = legs[1].hp; parts.kneeL = legs[0].kn; parts.kneeR = legs[1].kn; parts.footL = legs[0].foot; parts.footR = legs[1].foot;
  skin(ellipsoid(0.42, 0.26, 0.32, 0, 0.02, -0.02, 8, 0.03), hips);

  // ---- torso: barrel chest, a hump on the back, shoulder girdle
  const torsoGeo = ellipsoid(0.54, 0.62, 0.38, 0, 0.5, 0.04, 31, 0.04, hi ? [48, 34] : [28, 20]);
  const torsoMesh = skin(torsoGeo, spine);
  const hump = ellipsoid(0.46, 0.34, 0.34, 0, 0.9, -0.17, 33, 0.04, hi ? [40, 28] : [24, 16]);
  skin(hump, spine);
  fur(torsoGeo, spine, 1500, 0.2, 0.075); fur(hump, spine, 450, 0.24, 0.08);
  for (const s of [-1, 1]) skin(ellipsoid(0.22, 0.2, 0.22, s * D.shW, D.torso - 0.1, 0, 4, 0.02), spine);   // shoulder balls

  // ---- neck + head
  const neck = new THREE.Group(); neck.position.set(0, D.torso - 0.05, 0.08); spine.add(neck);
  { const g = new THREE.CylinderGeometry(0.22, 0.3, D.neck + 0.14, 16, 4); g.translate(0, (D.neck + 0.14) / 2 - 0.1, 0); skin(g, neck); }
  const head = new THREE.Group(); head.position.set(0, D.neck, 0.06); neck.add(head);
  parts.head = head; parts.neck = neck; head.scale.setScalar(1.3);
  // cranium = an ellipsoid cut off below the mouth line so the open mouth shows the dark inside
  const CY = 0.24, RX = 0.62, RY = 0.42, RZ = 0.47, CUT = Math.PI * 0.6;
  const cranGeo = ellipsoid(RX, RY, RZ, 0, CY, 0, 41, 0.035, hi ? [56, 36] : [32, 20], { thL: CUT });
  const cran = skin(cranGeo, head);
  // fur only on the back/top/sides of the head (the face stays bare so the grin and the eyes read)
  const furHeadGeo = (() => {   // the whole cranium except the face zone (front, below the forehead)
    const g = ellipsoid(RX * 1.01, RY * 1.01, RZ * 1.01, 0, CY, 0, 41, 0.035, [40, 28], { thL: CUT * 0.95 }), P = g.attributes.position, I = g.index.array, keep = [];
    for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.getX(I[i + k]); y += P.getY(I[i + k]); z += P.getZ(I[i + k]); } x /= 3; y /= 3; z /= 3;
      const ny = (y - CY) / RY, nz = z / RZ; if (nz > 0.2 && ny < 0.92) continue; keep.push(I[i], I[i + 1], I[i + 2]); }
    g.setIndex(keep); return g;
  })();
  fur(furHeadGeo, head, 1200, 0.22, 0.08, { gravity: 0.4 });
  // brow ridge + cheek shards
  const shardM = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.6 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.035 - i * 0.004, 0.34 - i * 0.04, 8), shardM); c.position.set(s * (0.55 + i * 0.012), 0.02 + i * 0.055, 0.05 - i * 0.03); c.rotation.set(0.15 - i * 0.08, 0, -s * (1.35 - i * 0.1)); head.add(c); }
  // eyes: two small pale slits, wide apart, a little tilted
  const eyes = new THREE.Group(); head.add(eyes); parts.eyes = eyes;
  const eyeSpots = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.27, ey = CY + 0.1, yy = (ey - CY) / RY, zz = RZ * Math.sqrt(Math.max(0.05, 1 - (ex / RX) ** 2 - yy * yy));
    const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), eyeM); e.scale.set(0.1, 0.028, 0.02); e.position.set(ex, ey, zz + 0.012); e.rotation.z = s * 0.28; eyes.add(e);
    const h = halo(0xe0f0b0, 0.42, 0.6); h.position.set(ex, ey, zz + 0.05); eyes.add(h); eyeSpots.push(h);
  }
  // mouth: teeth follow an arc round the face, evenly spaced by arc length, corners lifted (the grin)
  const MX = RX * 0.84, MZ = RZ * 0.86, MY = -0.055, SMILE = 0.06, NT = hi ? 13 : 11, PHI = 1.05;
  const arc = []; let arcLen = 0; { let s = 0; const N = 400, tab = [[-PHI, 0]]; for (let i = 1; i <= N; i++) { const p = -PHI + (2 * PHI * i) / N, pm = p - (2 * PHI) / N; s += Math.hypot(MX * (Math.cos(p) - Math.cos(pm)), MZ * (Math.sin(p) - Math.sin(pm))); tab.push([p, s]); }
    arcLen = s; for (let k = 0; k < NT; k++) { const target = (k + 0.5) / NT * s; let j = 1; while (j < tab.length - 1 && tab[j][1] < target) j++; const f = (target - tab[j - 1][1]) / Math.max(1e-6, tab[j][1] - tab[j - 1][1]); arc.push(tab[j - 1][0] + (tab[j][0] - tab[j - 1][0]) * f); } }
  const toothW = arcLen / NT * 0.97;
  const toothGeo = new RoundedBoxGeometry(toothW, 0.14, 0.055, 3, 0.012);
  const rTeeth = rng(o.seed + 77), rows = [{ k: 1, dz: 0, h: 1 }, { k: 0.88, dz: -0.035, h: 0.85 }, { k: 0.77, dz: -0.07, h: 0.72 }];
  const mkRow = (up) => {
    const n = NT * rows.length, im = new THREE.InstancedMesh(toothGeo, toothM, n); im.castShadow = true; im.receiveShadow = true;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let idx = 0;
    rows.forEach((row, ri) => arc.forEach((ph, k) => {
      const x = MX * row.k * Math.sin(ph), z = MZ * row.k * Math.cos(ph) + row.dz, yc = MY + SMILE * Math.pow(Math.abs(x) / (MX * 0.98), 2);
      const hh = row.h * (0.94 + rTeeth() * 0.14), hs = 0.07 * hh, y = up ? yc + hs : yc - 0.003 - hs;
      e.set((rTeeth() - 0.5) * 0.05, -ph * 0.95 + (rTeeth() - 0.5) * 0.05, (rTeeth() - 0.5) * 0.06); q.setFromEuler(e);
      M.compose(V3(x, y, z + (up ? 0.012 : 0.0)), q, V3(row.k * (0.97 + rTeeth() * 0.06), hh, 1)); im.setMatrixAt(idx, M);
      const t = rTeeth(); c.setRGB(0.82 + t * 0.18, 0.74 + t * 0.2 - rTeeth() * 0.08, 0.5 + t * 0.2 + rTeeth() * 0.1); im.setColorAt(idx, c); idx++;
    }));
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; return im;
  };
  const teethUp = mkRow(true); head.add(teethUp); parts.teethUp = teethUp;
  const gumCurve = (dy, k) => new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const ph = -PHI * 1.04 + (2 * PHI * 1.04 * i) / 32, x = MX * k * Math.sin(ph); return V3(x, MY + SMILE * Math.pow(Math.abs(x) / (MX * 0.98), 2) + dy, MZ * k * Math.cos(ph) - 0.015); }));
  const gumUp = new THREE.Mesh(new THREE.TubeGeometry(gumCurve(0.14, 1), 80, 0.055, 10, false), gumM); head.add(gumUp);
  skin(ellipsoid(0.44, 0.05, 0.34, 0, 0.0, 0.04, 6, 0), head, gumM, false);   // palate
  const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), throatM); throat.scale.set(0.5, 0.34, 0.36); throat.position.set(0, -0.12, 0.03); head.add(throat);
  // lower jaw: hinged at the back of the skull
  const jaw = new THREE.Group(); jaw.position.set(0, 0.1, -0.28); head.add(jaw); parts.jaw = jaw;
  const jawInner = new THREE.Group(); jawInner.position.set(0, -0.1, 0.28); jaw.add(jawInner);   // (so the arc coordinates stay head-relative at jaw = 0)
  jaw.position.y = 0.1; jawInner.position.y = -0.1;
  const jawMesh = skin(ellipsoid(0.56, 0.36, 0.43, 0, -0.255, -0.02, 51, 0.03, hi ? [40, 24] : [24, 14], { thS: Math.PI * 0.45, thL: Math.PI * 0.55 }), jawInner);
  fur(ellipsoid(0.56, 0.36, 0.43, 0, -0.255, -0.02, 51, 0.03, [24, 14], { thS: Math.PI * 0.6, thL: Math.PI * 0.4 }), jawInner, 220, 0.3, 0.1, { gravity: 0.9 });
  const teethLo = mkRow(false); jawInner.add(teethLo); parts.teethLo = teethLo;
  const gumLo = new THREE.Mesh(new THREE.TubeGeometry(gumCurve(-0.17, 1), 80, 0.055, 10, false), gumM); jawInner.add(gumLo);
  const tongue = skin(ellipsoid(0.3, 0.08, 0.34, 0, -0.06, 0.0, 7, 0.01), jawInner, gumM, false);

  // ---- arms (far too long)
  const arms = [];
  const fingerLen = [0.22, 0.19, 0.15];
  for (const sgn of [1, -1]) {
    const sh = new THREE.Group(); spine.add(sh);
    skin(limbGeo(D.upper, 0.15, 0.11, 61 + sgn, 0.12), sh);
    const el = new THREE.Group(); el.position.y = -D.upper; sh.add(el);
    skin(ellipsoid(0.13, 0.13, 0.13, 0, 0, 0), sh, skinM).position.y = -D.upper;
    skin(limbGeo(D.fore, 0.105, 0.07, 71 + sgn, 0.1), el);
    fur(limbGeo(D.upper, 0.15, 0.11, 61 + sgn, 0.12), sh, 380, 0.19, 0.07); fur(limbGeo(D.fore, 0.105, 0.07, 71 + sgn, 0.1), el, 320, 0.16, 0.06);
    // hand: palm + 4 long fingers + thumb, claws; hangs along -Y, palm faces +Z
    const hg = new THREE.Group(); hg.position.y = -D.fore; el.add(hg);
    skin(ellipsoid(0.1, 0.13, 0.045, 0, -0.08, 0, 5), hg, skinDark);
    const fingers = [];
    for (let k = 0; k < 5; k++) {
      const thumb = k === 4, base = new THREE.Group(); base.position.set(thumb ? -sgn * 0.09 : (k - 1.5) * 0.05, thumb ? -0.06 : -0.17, thumb ? 0.01 : 0); hg.add(base);
      const segs = []; let par = base; const lens = thumb ? [0.16, 0.14] : fingerLen.map((v) => v * (1 + (k === 1 || k === 2 ? 0.1 : 0) - (k === 3 ? 0.08 : 0)));
      lens.forEach((len, si) => {
        const pv = new THREE.Group(); if (si) pv.position.y = -lens[si - 1]; par.add(pv);
        skin(limbGeo(len, 0.027 - si * 0.004, 0.021 - si * 0.004, 5 + k * 3 + si, 0), pv, skinDark, false); segs.push(pv); par = pv;
        if (si === lens.length - 1) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.1, 8), clawM); c.position.y = -len - 0.04; c.rotation.x = Math.PI; pv.add(c); }
      });
      fingers.push({ base, segs, thumb });
    }
    arms.push({ sgn, sh, el, hand: { g: hg, fingers } });
  }
  parts.armL = arms[0].sh; parts.armR = arms[1].sh; parts.elbowL = arms[0].el; parts.elbowR = arms[1].el; parts.handL = arms[0].hand.g; parts.handR = arms[1].hand.g;

  // ---- layout (fixed dimensions)
  hips.position.y = 0;
  legs.forEach((lg) => { lg.hp.position.set(lg.sgn * D.hipW, 0, 0); });
  arms.forEach((a) => { a.sh.position.set(a.sgn * D.shW, D.torso - 0.1, 0); });

  // ---- pose
  const S = { t: 0, posed: false, base: null, curl: [0.3, 0.3], spread: [0.1, 0.1], jaw: 0, hipsWorldY: 1.6 };
  const tmpV = V3(), pole = { L: V3(0.6, -0.1, -0.7), R: V3(-0.6, -0.1, -0.7) }, legPole = V3(0, 0, 1);
  function applyFingers() {
    arms.forEach((a, i) => {
      const cu = S.curl[i], sp = S.spread[i], tr = S.t;
      a.hand.fingers.forEach((f, k) => {
        const tremor = 0.05 * (1 - cu) * Math.sin(tr * (4 + k * 1.1) + k * 2 + i);
        const base = clamp(cu + 0.1 * (1 - cu) + tremor, 0, 1.2);
        if (!f.thumb) { f.segs[0].rotation.x = -base * 1.2; f.segs[1].rotation.x = -base * 1.5; f.segs[2].rotation.x = -base * 1.2; f.segs[0].rotation.z = (k - 1.5) * (0.02 + sp * 0.22); }
        else { f.segs[0].rotation.x = -cu * 0.6 - 0.1; f.segs[0].rotation.z = -a.sgn * (0.5 + 0.3 * sp); f.segs[1].rotation.x = -cu * 1.0; }
      });
    });
  }
  function orientHand(a, palm) {
    a.hand.g.rotation.y = 0; rig.updateMatrixWorld(true);
    const rq = rig.getWorldQuaternion(new THREE.Quaternion()).invert();
    const z0 = V3(0, 0, 1).transformDirection(a.hand.g.matrixWorld).applyQuaternion(rq), fd = V3(0, -1, 0).transformDirection(a.el.matrixWorld).applyQuaternion(rq);
    const A = fd.clone().negate(), p0 = z0.clone().addScaledVector(fd, -z0.dot(fd)), p1 = palm.clone().addScaledVector(fd, -palm.dot(fd));
    if (p0.lengthSq() < 1e-6 || p1.lengthSq() < 1e-6) return; p0.normalize(); p1.normalize();
    a.hand.g.rotation.y = Math.atan2(A.dot(p0.clone().cross(p1)), p0.dot(p1));
  }
  const J = { hip: 0.8, sway: 0, yaw: 0, hipTwist: 0, hipRoll: 0, lean: 0.5, twist: 0, roll: 0, nk: 0, hx: 0, hy: 0, hz: 0, jaw: 0, fL: 0.5, fR: 0.5, sL: 0.1, sR: 0.1 };
  function applyPose(p = {}) {
    const j = { ...J, ...p };
    const straight = D.ankle + D.thigh + D.shin;
    rig.position.set(...(j.pos ?? [0, 0, 0])); rig.rotation.y = j.yaw;
    const hipY = straight * j.hip; S.hipsWorldY = hipY;
    hips.position.set(j.sway, hipY, 0); hips.rotation.set(0, j.hipTwist, j.hipRoll);
    spine.rotation.set(j.lean, j.twist, j.roll);
    neck.rotation.set(j.nk, 0, 0); head.rotation.set(j.hx, j.hy, j.hz);
    S.jaw = j.jaw; jaw.rotation.x = j.jaw;
    rig.updateMatrixWorld(true);
    const legT = [j.footL ?? [D.hipW * 1.15, 0, 0.05], j.footR ?? [-D.hipW * 1.15, 0, 0.05]];
    legs.forEach((lg, i) => {
      const f = legT[i], S0 = rig.worldToLocal(lg.hp.getWorldPosition(tmpV.clone())), T = V3(f[0], D.ankle + f[1], f[2]);
      const sol = solve2(S0, T, D.thigh, D.shin, legPole); setLimb(rig, lg.hp, lg.kn, sol, legPole);
    });
    rig.updateMatrixWorld(true);
    legs.forEach((lg, i) => {
      const knq = lg.kn.getWorldQuaternion(new THREE.Quaternion()), rq = rig.getWorldQuaternion(new THREE.Quaternion());
      const want = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i ? j.footYawR : j.footYawL) ?? 0, 0)).premultiply(rq);
      lg.foot.quaternion.copy(knq.invert().multiply(want));
    });
    const armK = [j.armL, j.armR];
    arms.forEach((a, i) => {
      const key = i ? 'R' : 'L', S0 = rig.worldToLocal(a.sh.getWorldPosition(tmpV.clone()));
      let T, P = pole[key].clone(), palm = V3(-a.sgn, 0, 0.1); const spec = armK[i];
      if (spec) { T = V3(...spec.to); if (spec.pole) P = V3(...spec.pole); if (spec.palm) palm = V3(...spec.palm); }
      else { const hk = j['hang' + key] ?? 0.8, rch = (D.upper + D.fore) * hk; T = S0.clone().add(V3(a.sgn * (0.1 + (j['hangX' + key] ?? 0.3)), -rch, 0.1 + (j['hangZ' + key] ?? 0))); }
      const sol = solve2(S0, T, D.upper, D.fore, P); setLimb(rig, a.sh, a.el, sol, P); a._palm = palm;
    });
    rig.updateMatrixWorld(true);
    arms.forEach((a) => { orientHand(a, a._palm); });
    S.curl[0] = j.fL; S.curl[1] = j.fR; S.spread[0] = j.sL; S.spread[1] = j.sR;
    applyFingers(); rig.updateMatrixWorld(true);
    S.base = j;
  }
  const pose = (p) => { S.posed = true; applyPose(p); };
  function update(t) {
    S.t = t;
    if (!S.posed) applyPose(GRINNER_POSES.idle(t)); else applyFingers();
    fursUpdate.forEach((u) => u(t));
    spine.scale.set(1, 1 + 0.008 * Math.sin(t * 1.9), 1 + 0.012 * Math.sin(t * 1.9));
    // the teeth never quite stay still: a faint chatter of the jaw while it is shut
    jaw.rotation.x = S.jaw + (S.jaw < 0.2 ? 0.012 * Math.pow(Math.max(0, Math.sin(t * 0.7)), 12) * Math.sin(t * 38) : 0);
    eyeSpots.forEach((h, i) => { h.material.opacity = 0.85 + 0.15 * Math.sin(t * 3.1 + i * 1.7); });
  }
  applyPose(GRINNER_POSES.idle(0)); update(0);
  const rigObj = { root, parts, pose, update, opts: o, heightM: 3 };
  const bb = new THREE.Box3().setFromObject(root); rigObj.heightM = Math.round((bb.max.y - Math.min(0, bb.min.y)) * 100) / 100; root.userData.heightM = rigObj.heightM; root.userData.rig = rigObj;
  return rigObj;
}

// ------------------------------------------------------------------------------------------------ poses (closed form in t)
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
const pulse = (x, w) => Math.max(0, 1 - Math.abs(x) / w);
function walkCycle(t, o = {}) {
  const T = o.T ?? 1.7, A = o.A ?? 0.5, lift = o.lift ?? 0.35, sw = o.swing ?? 0.45;
  const leg = (ph) => { const f = (((t / T + ph) % 1) + 1) % 1; if (f < sw) { const u = f / sw, e = smooth(u); return [-A + 2 * A * e, lift * sin(PI * u)]; } const u = (f - sw) / (1 - sw); return [A - 2 * A * u, 0]; };
  const [zL, yL] = leg(0), [zR, yR] = leg(0.5);
  return { footL: [0.34, yL, zL], footR: [-0.34, yR, zR], phase: sin(2 * PI * t / T) };
}
export const GRINNER_POSES = {
  // hunched, knuckles on the floor, head low and forward, the grin never moves
  idle: (t = 0) => ({ hip: 0.78, lean: 0.55 + 0.012 * sin(t * 1.1), twist: 0.03 * sin(t * 0.5), nk: -0.15, hx: 0.12 + 0.03 * sin(t * 0.4), hy: 0.05 * sin(t * 0.3), hz: 0.04 * sin(t * 0.37), sway: 0.03 * sin(t * 0.5),
    hangL: 0.8, hangR: 0.8, hangZL: 0.12, hangZR: 0.12, hangXL: 0.6, hangXR: 0.6, fL: 0.35 + 0.1 * sin(t * 0.9), fR: 0.35 + 0.1 * sin(t * 0.9 + 1), jaw: 0.01 }),
  // heavy knuckle-walk: arms swing, hands drag, head hunts side to side
  walk: (t = 0, o = {}) => { const w = walkCycle(t, o), k = w.phase; return { ...w, hip: 0.8 + 0.02 * Math.abs(k), lean: 0.6, twist: 0.12 * k, hipTwist: -0.1 * k, nk: -0.15, hx: 0.1, hy: -0.14 * k, hz: 0.05 * sin(t * 0.8), sway: 0.07 * k,
    hangL: 0.85, hangR: 0.85, hangZL: -0.55 * k + 0.15, hangZR: 0.55 * k + 0.15, hangXL: 0.35, hangXR: 0.35, fL: 0.4, fR: 0.4, jaw: 0.01 }; },
  // rear up over whoever is below: chest high, arms wide, head pushed forward and down at them
  loom: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.7 - 1.2); return { hip: 0.86, lean: 0.95 + 0.2 * k, nk: 0.25 + 0.2 * k, hx: 0.35 + 0.1 * k, hy: 0.05 * sin(t * 0.6), hz: 0.06 * sin(t * 0.5), hangL: 0.82, hangR: 0.82, hangXL: 0.75, hangXR: 0.75, hangZL: 0.65, hangZR: 0.65, fL: 0.15, fR: 0.15, sL: 0.9, sR: 0.9, jaw: 0.02 + 0.04 * k, footL: [0.4, 0, 0.1], footR: [-0.4, 0, 0.1] }; },
  // right arm stretched out toward the camera, fingers spread, trembling; left hangs
  reach: (t = 0, o = {}) => { const k = smooth(clamp(t / 1.2)), z = 0.5 + 2.1 * k; return { hip: 0.82, lean: 0.7 + 0.2 * k, twist: -0.3 * k, nk: -0.1, hx: 0.15, hz: 0.06, armR: { to: [o.x ?? -0.35, o.y ?? 1.9 - 0.4 * k, z], pole: [-0.6, -0.6, -0.4], palm: [0, -0.5, 0.8] }, hangL: 0.97, hangZL: 0.35, fR: 0.05 + 0.08 * sin(t * 9) * k, sR: 0.9, fL: 0.4 }; },
  // lunges, claws snap shut, drags the arm back. Loops every 2.4 s
  grab: (t = 0, o = {}) => { const p = ((t % 2.4) + 2.4) % 2.4, out = smooth(clamp(p / 0.4)), shut = smooth(clamp((p - 0.4) / 0.1)), back = smooth(clamp((p - 0.85) / 1.0)); const z = 0.6 + 2.0 * out * (1 - 0.6 * back);
    return { hip: 0.74, lean: 0.55 + 0.45 * out, twist: -0.35 * out, nk: 0.1 * out, hx: 0.2 * out, jaw: 0.03 + 0.6 * out * (1 - shut), armR: { to: [o.x ?? -0.3, (o.y ?? 1.0) - 0.4 * back, z], pole: [-0.5, -0.6, -0.3], palm: [0, -0.6, 0.7] }, hangL: 0.97, hangZL: 0.35, fR: shut + (1 - out) * 0.3, sR: (1 - shut) * 0.9 * out, fL: 0.4,
      footL: [0.34, 0, 0.1 + 0.4 * out], footR: [-0.34, 0, -0.1 - 0.1 * out] }; },
  // the signature: head thrown back, jaw hinged wide, every tooth showing, arms spread; then it snaps shut
  grin: (t = 0) => { const p = ((t % 4) + 4) % 4, a = smooth(clamp((p - 0.4) / 1.0)), b = smooth(clamp((p - 2.7) / 0.08)), k = a * (1 - b);
    return { hip: 0.84, lean: 0.4 + 0.25 * (1 - k), nk: -0.2 - 0.35 * k, hx: -0.2 * k + 0.1 * (1 - k), hy: 0.0, hz: 0.04, jaw: 0.02 + 0.8 * k, hangL: 0.8 - 0.05 * k, hangR: 0.8 - 0.05 * k, hangXL: 0.4 + 0.7 * k, hangXR: 0.4 + 0.7 * k, hangZL: 0.12 + 0.3 * k, hangZR: 0.12 + 0.3 * k, fL: 0.2, fR: 0.2, sL: 0.9 * k, sR: 0.9 * k }; },
  // crouched at a window / door, one long arm hooked up on the sill, face tilted up to the glass
  window: (t = 0, o = {}) => ({ hip: 0.55, lean: 1.0, nk: -0.5, hx: -0.5, hy: 0.0, hz: 0.1 * sin(t * 0.5), jaw: 0.05, armR: { to: [-0.4, o.sill ?? 1.9, o.reach ?? 1.4], pole: [-0.8, -0.2, -0.3], palm: [0, 0, 1] }, hangL: 0.9, hangZL: 0.5, hangXL: 0.4, fR: 0.5, fL: 0.5, footL: [0.4, 0, -0.3], footR: [-0.4, 0, -0.5] }),
};
