// THE SCARECROW KING: ~6.4 m. A burlap-and-straw giant on rotten poles. Sack head with torn eye holes lit by embers, a mouth stitched shut that
// has torn open, a crown of rusted sickles, sickle blades for fingers, and a ripped hole in the chest where crows live.
//
//   const k = makeScarecrow({ seed, detail: 'high'|'low' });  k.root, k.parts, k.pose(p), k.update(t), k.heightM (~6.4)
//   parts: root, hips, torso, neck, head, jaw, armL, armR, foreL, foreR, handL, handR, legL, legR, shinL, shinR, footL, footR, eyes[], chestCrows[], flock[]
//   pose keys (radians, default 0): bob lean twist roll | hx hy hz jaw | aLf aLs aLe aLr (shoulder fwd, side, elbow, forearm roll), aR* | lLf lLs lLk, lR* | cL cR (finger curl 0..1)
//     | fly (0 = flock hidden in the chest, >0 = progress of the crow burst; 1 = crows spread across the sky) | peek (0..1, how far the chest crows lean out)
//   Faces +Z, feet at y=0, 1 unit = 1 m. update(t) = ember flicker, straw wind, crow heads/wings (closed form, no state).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface, furCards, eyeMat, halo, fbm } from '../shaders.js';
import { rng, mat, clamp, smooth } from '/lib/util.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const ss = (a, b, x) => smooth((x - a) / (b - a));
const L_THIGH = 1.2, L_SHIN = 1.05, ANKLE = 0.2, HIP_Y = L_THIGH + L_SHIN + ANKLE;
const L_UP = 1.55, L_FORE = 1.7, TORSO_H = 2.05;

// ---------------------------------------------------------------- shared geometry
const limbDown = (r0, r1, L, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, L, seg, 3); g.translate(0, -L / 2, 0); return g; };
// sickle blade in the XY plane: base at origin heading +y, curving toward -x; wid = blade width at the base (tapers to the tip)
function sickleBlade(R, wid, arc, th = 0.016) {
  const s = new THREE.Shape(), N = 20, pts = [], inner = [];
  for (let i = 0; i <= N; i++) { const a = arc * i / N, w = wid * Math.pow(1 - i / N, 0.75) + 0.002; pts.push([R * cos(a) - R, R * sin(a)]); inner.push([(R - w) * cos(a) - R, (R - w) * sin(a)]); }
  s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= N; i++) s.lineTo(pts[i][0], pts[i][1]); for (let i = N; i >= 0; i--) s.lineTo(inner[i][0], inner[i][1]); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * 0.5, bevelSize: th * 0.5, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -th / 2); return g;
}
// the same blade hanging down from a palm, curving toward +z (a claw closing forward)
function fingerBlade(R, wid, arc) { const g = sickleBlade(R, wid, arc); g.rotateZ(PI); g.rotateY(-PI / 2); return g; }

// ---------------------------------------------------------------- crows
const crowBody = mat(0x111118, { rough: 0.42, metal: 0.15 }), crowBeak = mat(0x050507, { rough: 0.25 });
let _wingGeo = null;
function wingGeo() {
  if (_wingGeo) return _wingGeo;
  const s = new THREE.Shape(); s.moveTo(0, 0.05); s.lineTo(0.35, 0.07); s.lineTo(0.72, 0.0);
  [[0.7, -0.12], [0.62, -0.08], [0.58, -0.22], [0.5, -0.17], [0.46, -0.31], [0.36, -0.24], [0.28, -0.33], [0.16, -0.22], [0.0, -0.2]].forEach(([x, y]) => s.lineTo(x, y)); s.closePath();
  _wingGeo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }); _wingGeo.translate(0, 0, -0.006); return _wingGeo;
}
export function makeCrow(sc = 1, eyeCol = 0xff7a30) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  add(new THREE.SphereGeometry(1, 16, 12), crowBody, 0, 0, 0).scale.set(0.13, 0.13, 0.32);
  add(new THREE.SphereGeometry(1, 12, 10), crowBody, 0, 0.03, 0.2).scale.set(0.12, 0.12, 0.2);
  const nk = add(new THREE.CylinderGeometry(0.05, 0.075, 0.26, 8), crowBody, 0, 0.1, 0.34); nk.rotation.x = PI / 2 - 0.5;
  const tail = add(new THREE.ConeGeometry(0.14, 0.4, 8), crowBody, 0, 0.0, -0.45); tail.rotation.x = -PI / 2 - 0.1; tail.scale.set(1, 1, 0.25);
  const neck = new THREE.Group(); neck.position.set(0, 0.14, 0.4); g.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.06, 0.04); neck.add(head);
  add(new THREE.SphereGeometry(0.08, 14, 10), crowBody, 0, 0.0, 0.03, head).scale.set(0.9, 1, 1.25);
  const beakU = new THREE.Group(), beakL = new THREE.Group(); beakU.position.set(0, -0.005, 0.1); beakL.position.set(0, -0.025, 0.09); head.add(beakU, beakL);
  const bu = add(new THREE.ConeGeometry(0.034, 0.3, 8), crowBeak, 0, 0, 0.12, beakU); bu.rotation.x = PI / 2; bu.scale.set(1, 1, 0.8);
  const bl = add(new THREE.ConeGeometry(0.026, 0.23, 8), crowBeak, 0, 0, 0.09, beakL); bl.rotation.x = PI / 2; bl.scale.set(1, 1, 0.6);
  const em = eyeMat(eyeCol, 2.2);
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.014, 8, 6), em, sx * 0.06, 0.025, 0.085, head);
  const wings = [];
  for (const sx of [1, -1]) { const piv = new THREE.Group(); piv.position.set(sx * 0.13, 0.07, 0.08); g.add(piv); const w = add(wingGeo(), mat(0x0a0a0f, { rough: 0.4, metal: 0.1, side: THREE.DoubleSide }), 0, 0, 0, piv); w.scale.set(sx, 1, 1); wings.push(piv); }
  g.scale.setScalar(sc);
  const api = { g, neck, head, beakU, beakL, wings,
    set({ fold = 1, flap = 0, open = 0, turn = 0, nod = 0, tilt = 0 } = {}) {
      wings[0].rotation.set(0, fold * 1.45, flap); wings[1].rotation.set(0, -fold * 1.45, -flap);
      beakU.rotation.x = -open * 0.3; beakL.rotation.x = open * 0.4; neck.rotation.set(nod, turn, tilt); } };
  api.set(); return api;
}

// ---------------------------------------------------------------- the Scarecrow King
export function makeScarecrow(opts = {}) {
  const o = { seed: 13, detail: 'high', ...opts }, low = o.detail === 'low', r = rng(o.seed);
  const root = new THREE.Group(); root.name = 'scarecrow_king';
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const put = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(rx, ry, rz); mm.castShadow = mm.receiveShadow = true; parent.add(mm); return mm; };
  const sack = surface('burlap', { size: 256, repeat: [2, 3], color: 0x9c7e52, dark: 0x4a3a22, normal: 1.6 });
  const sackDark = surface('burlap', { size: 256, repeat: [2, 2], color: 0x6a5434, dark: 0x251c10, seed: 4, normal: 1.4 });
  const sackFace = surface('burlap', { size: 512, repeat: [1.2, 1.4], color: 0xa68a5c, dark: 0x4a3a22, seed: 2, normal: 2 });
  const wood = surface('rottenWood', { size: 256, repeat: [1, 2], color: 0x5a4a3a, dark: 0x1e1712 });
  const rust = surface('rust', { size: 256, repeat: [1, 2] });
  const leather = surface('bark', { size: 256, repeat: [2, 2], color: 0x3a2a1e, dark: 0x120c08 });
  const thread = mat(0x050404, { rough: 0.9 }), black = mat(0x020202, { rough: 0.6 });
  const strawCol = { color: 0x6a5020, tip: 0xdcc470 };
  const straw = (mesh, count, length, extra = {}) => { const s = furCards(mesh, { count: low ? Math.ceil(count / 3) : count, length, width: 0.045, ...strawCol, gravity: 0.25, jitter: 0.7, droop: 0.4, rough: 0.8, seed: Math.floor(r() * 999), wind: 0.05, ...extra }); mesh.add(s); winds.push(s); return s; };
  const winds = [];

  // ---------------- hips + legs
  const hips = grp(root, 0, HIP_Y, 0);
  const legs = {}, ground = [];
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const leg = grp(hips, s * 0.3, 0, 0), shin = grp(leg, 0, -L_THIGH, 0), foot = grp(shin, 0, -L_SHIN, 0);
    put(leg, limbDown(0.2, 0.17, L_THIGH, 12), sackDark); put(leg, new THREE.CylinderGeometry(0.07, 0.07, L_THIGH, 8), wood, 0, -L_THIGH / 2, 0);
    put(leg, new THREE.SphereGeometry(0.2, 12, 10), sack, 0, 0, 0).scale.set(1.15, 0.9, 1.1);
    const knee = put(shin, new THREE.SphereGeometry(0.2, 12, 10), sack, 0, 0.0, 0.04); knee.scale.set(1.05, 0.9, 1.05);
    put(shin, limbDown(0.17, 0.12, L_SHIN * 0.85, 12), sackDark);
    for (let i = 0; i < 3; i++) put(shin, new THREE.TorusGeometry(0.17 - i * 0.02, 0.012, 5, 18), thread, 0, -0.18 - i * 0.2, 0, PI / 2);
    put(shin, new THREE.CylinderGeometry(0.06, 0.06, L_SHIN, 8), wood, 0, -L_SHIN / 2, 0);
    const cuff = put(shin, new THREE.TorusGeometry(0.14, 0.05, 6, 14), sack, 0, -L_SHIN * 0.85, 0, PI / 2); straw(cuff, 70, 0.28);
    // boot
    put(foot, new THREE.CylinderGeometry(0.16, 0.19, 0.4, 12), leather, 0, 0.05, 0);
    put(foot, new THREE.SphereGeometry(1, 16, 12), leather, 0, -0.08, 0.22).scale.set(0.2, 0.15, 0.46);
    put(foot, new RoundedBoxGeometry(0.38, 0.08, 0.98, 2, 0.03), mat(0x14100c, { rough: 0.8 }), 0, -0.19, 0.2);
    put(foot, new THREE.TorusGeometry(0.17, 0.02, 5, 14), mat(0x6a5a3a, { rough: 0.8 }), 0, 0.15, 0, PI / 2);
    const toe = new THREE.Object3D(), heel = new THREE.Object3D(); toe.position.set(0, -0.23, 0.6); heel.position.set(0, -0.23, -0.2); foot.add(toe, heel); ground.push([toe], [heel]);
    legs[k] = { leg, shin, foot, s };
  }

  // ---------------- torso: a stuffed sack, on a pole, with a ragged hole in the chest
  const torso = grp(hips, 0, 0, 0);
  const PROF = [[0, 0.42], [0.25, 0.55], [0.8, 0.64], [1.3, 0.7], [1.65, 0.64], [1.88, 0.42], [TORSO_H, 0.2]];
  const prof = new THREE.SplineCurve(PROF.map(([y, rr]) => new THREE.Vector2(rr, y))).getPoints(34);
  const torsoG = new THREE.LatheGeometry(prof, low ? 28 : 56); { const p = torsoG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 2.4 + y, z * 2.4, 3, 4) - 0.5) * 0.22 + 0.04 * sin(y * 9 + Math.atan2(x, z) * 3); p.setXYZ(i, x * k, y, z * k); } torsoG.computeVertexNormals(); }
  const torsoMesh = put(torso, torsoG, sack); torsoMesh.scale.set(1, 1, 0.74);
  straw(torsoMesh, 260, 0.34, { gravity: 0.5, width: 0.05 });
  for (const y of [0.5, 1.05, 1.62]) { const b = put(torso, new THREE.TorusGeometry(rrAt(y) * 1.0 + 0.01, 0.028, 6, 36), mat(0x2a2016, { rough: 0.95 }), 0, y, 0, PI / 2); b.scale.set(1, 0.74, 1); }
  function rrAt(y) { for (let i = 1; i < PROF.length; i++) if (y <= PROF[i][0]) { const a = PROF[i - 1], b = PROF[i]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); } return PROF[PROF.length - 1][1]; }
  // post and crossbar behind the sack
  put(torso, new THREE.CylinderGeometry(0.1, 0.12, 3.0, 8), wood, 0, 1.1, -0.34);
  put(torso, new THREE.BoxGeometry(2.1, 0.13, 0.13), wood, 0, 1.65, -0.3);
  // chest hole
  const CY = 1.0, CZ = rrAt(CY) * 0.74 * 1.0;
  put(torso, new THREE.SphereGeometry(1, 20, 16), black, 0, CY, CZ - 0.02).scale.set(0.36, 0.52, 0.12);
  const emberBack = put(torso, new THREE.SphereGeometry(1, 14, 10), mat(0x200800, { emissive: 0xff5a14, emissiveIntensity: 2.2, rough: 1 }), 0, CY - 0.05, CZ + 0.06); emberBack.scale.set(0.2, 0.3, 0.04);
  const chestLight = new THREE.PointLight(0xff7a30, 3.2, 4.5, 2); chestLight.position.set(0, CY, CZ + 0.5); torso.add(chestLight);
  const rim = put(torso, new THREE.TorusGeometry(0.4, 0.07, 8, 28), sackDark, 0, CY, CZ + 0.0); rim.scale.set(0.9, 1.4, 0.6); rim.rotation.y = 0; straw(rim, 160, 0.3, { gravity: 0.1, jitter: 0.5 });
  for (const [x0, y0, x1, y1] of [[-0.3, -0.35, 0.28, 0.4], [0.3, -0.35, -0.28, 0.4], [-0.34, 0.0, 0.34, 0.1]]) {
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(x0, CY + y0, CZ + 0.18), new THREE.Vector3((x0 + x1) / 2 + 0.04, CY + (y0 + y1) / 2, CZ + 0.3), new THREE.Vector3(x1, CY + y1, CZ + 0.16)]);
    put(torso, new THREE.TubeGeometry(cv, 14, 0.028, 6), wood); }
  // crows living in the chest
  const chestCrows = [];
  [[-0.12, 0.28, -0.5, 0.0, 0.0], [0.14, 0.12, 0.4, 0.1, 0.4], [-0.02, -0.12, 0.0, -0.1, 0.9], [0.1, -0.3, 0.6, 0.15, 1.5], [-0.15, -0.26, -0.7, 0.1, 2.1], [0.02, 0.4, 0.15, -0.15, 2.8], [-0.22, 0.05, -0.9, 0.0, 3.4]].slice(0, low ? 4 : 7).forEach(([x, y, yaw, pitch, ph], i) => {
    const c = makeCrow(1.0 - i * 0.02); c.g.position.set(x, CY + y, CZ - 0.12 + (i % 3) * 0.05); c.g.rotation.set(pitch, yaw, 0); c.base = c.g.position.clone(); c.ph = ph; c.yaw = yaw; torso.add(c.g); chestCrows.push(c); });
  // shoulders
  const shoulders = {};
  for (const s of [1, -1]) { const sh = put(torso, new THREE.SphereGeometry(0.28, 14, 10), sack, s * 0.78, 1.66, 0); sh.scale.set(1.15, 0.85, 1.0); shoulders[s] = sh; }

  // ---------------- neck + head (sack head, torn eyes, mouth split into jaw and cranium)
  const neck = grp(torso, 0, TORSO_H, 0);
  put(neck, new THREE.CylinderGeometry(0.1, 0.12, 0.5, 8), wood, 0, 0.0, 0);
  const head = grp(neck, 0, 0.08, 0);
  const HC = [0, 0.55, 0], HS = [0.52, 0.62, 0.55], TS = 0.62 * PI;
  const hingeY = 0.3, hingeZ = -0.2;
  const crG = new THREE.SphereGeometry(1, low ? 28 : 48, low ? 18 : 32, 0, PI * 2, 0, TS), jawG = new THREE.SphereGeometry(1, low ? 28 : 48, low ? 14 : 20, 0, PI * 2, TS, PI - TS);
  for (const g of [crG, jawG]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 2 + 3, y * 2 + z, 6, 4) - 0.5) * 0.16; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); }
  const cran = put(head, crG, sackFace, HC[0], HC[1], HC[2]); cran.scale.set(...HS);
  const cranIn = put(head, crG, mat(0x080504, { rough: 1, side: THREE.BackSide }), HC[0], HC[1], HC[2]); cranIn.scale.set(HS[0] * 0.96, HS[1] * 0.96, HS[2] * 0.96);
  const jaw = grp(head, 0, hingeY, hingeZ);
  const jawM = put(jaw, jawG, sackFace, HC[0], HC[1] - hingeY, HC[2] - hingeZ); jawM.scale.set(...HS);
  put(jaw, jawG, mat(0x080504, { rough: 1, side: THREE.BackSide }), HC[0], HC[1] - hingeY, HC[2] - hingeZ).scale.set(HS[0] * 0.96, HS[1] * 0.96, HS[2] * 0.96);
  const mouthEmber = put(head, new THREE.SphereGeometry(1, 12, 10), mat(0x200800, { emissive: 0xff5a14, emissiveIntensity: 1.6, rough: 1 }), 0, 0.28, 0.0); mouthEmber.scale.set(0.3, 0.1, 0.25);
  const ep = (nx, ny, lift = 0) => { const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return [HC[0] + HS[0] * nx, HC[1] + HS[1] * ny, HC[2] + HS[2] * nz + lift]; };   // point on the cranium front
  // thread ends: hanging from the cranium rim, sticking up from the jaw rim
  const rimPt = (phi) => [HS[0] * sin(TS) * sin(phi), HC[1] + HS[1] * cos(TS), HS[2] * sin(TS) * cos(phi)];
  for (let i = 0; i < 18; i++) { const phi = -1.25 + 2.5 * (i + r() * 0.4) / 18, [x, y, z] = rimPt(phi), L = 0.1 + r() * 0.16; const st = put(head, new THREE.BoxGeometry(0.014, L, 0.014), thread, x * 1.01, y - L / 2 + 0.03, z * 1.01, (r() - 0.5) * 0.3, -phi, (r() - 0.5) * 0.5); st.castShadow = false; }
  for (let i = 0; i < 12; i++) { const phi = -1.1 + 2.2 * (i + r() * 0.4) / 12, [x, y, z] = rimPt(phi), L = 0.06 + r() * 0.1; put(jaw, new THREE.BoxGeometry(0.014, L, 0.014), thread, x * 1.01, y - hingeY + L / 2 - 0.02, z * 1.01 - hingeZ, (r() - 0.5) * 0.3, -phi, (r() - 0.5) * 0.5); }
  // taut threads that still hold the torn mouth: from the cranium rim to the jaw rim, restretched on every pose
  const taut = []; for (let i = 0; i < 11; i++) { const phi = -1.0 + 2.0 * (i + r() * 0.3) / 11, th = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), thread); th.castShadow = false; head.add(th); taut.push({ th, a: new THREE.Vector3(...rimPt(phi)).multiplyScalar(1.005), b: new THREE.Vector3(...rimPt(phi + (r() - 0.5) * 0.3)).multiplyScalar(1.005) }); }
  // eye holes: ragged dark sockets, an ember deep inside
  const eyes = [];
  for (const s of [-1, 1]) {
    const [x, y, z] = ep(s * 0.4, 0.2), e = grp(head, x, y, z); e.rotation.y = s * 0.35; e.rotation.z = -s * 0.28;
    put(e, new THREE.SphereGeometry(1, 16, 12), black, 0, 0, -0.01).scale.set(0.15, 0.1, 0.05);
    const ring = put(e, new THREE.TorusGeometry(0.13, 0.025, 6, 16), sackDark, 0, 0, 0.012); ring.scale.set(1.1, 0.8, 0.6);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; put(e, new THREE.BoxGeometry(0.012, 0.05 + r() * 0.05, 0.012), thread, cos(a) * 0.145, sin(a) * 0.105, 0.02, 0, 0, a - PI / 2 + (r() - 0.5) * 0.5); }
    const em = put(e, new THREE.SphereGeometry(0.05, 10, 8), eyeMat(0xff6a20, 3.4), 0, 0, -0.012); const hl = halo(0xff7a30, 0.38, 0.9); hl.position.set(0, 0, 0.04); e.add(hl);
    e.userData = { em, hl, ph: s * 1.3 }; eyes.push(e); }
  // nose: a sagging cone of sacking
  { const [x, y, z] = ep(0, -0.08, 0.0), n = put(head, new THREE.ConeGeometry(0.08, 0.26, 10), sack, x, y - 0.02, z + 0.06, PI / 2 + 0.5, 0, 0); n.scale.set(1, 1, 0.8); }
  straw(cran, 90, 0.3, { gravity: 0.4 });
  { const neckTie = put(head, new THREE.TorusGeometry(0.2, 0.04, 6, 18), mat(0x2a2016, { rough: 0.95 }), 0, 0.02, 0, PI / 2); const nk = put(head, new THREE.TorusGeometry(0.22, 0.07, 6, 14), sack, 0, 0.06, 0, PI / 2); straw(nk, 90, 0.32, { gravity: 0.2 }); }
  // the crown: a band of rust with sickles standing up around it, tips hooked inward or out
  { const bandY = HC[1] + 0.34, bandR = 0.5; const band = put(head, new THREE.TorusGeometry(bandR, 0.045, 8, 36), rust, 0, bandY, 0, PI / 2); band.scale.set(1.0, 1.05, 1); band.rotation.z = 0;
    const nS = 11; for (let i = 0; i < nS; i++) { const a = i / nS * PI * 2 + 0.2, tall = i % 2 === 0, out = (i % 3) === 2;
      const blade = new THREE.Mesh(sickleBlade(tall ? 0.7 : 0.45, tall ? 0.15 : 0.11, tall ? 1.55 : 1.9), rust); blade.castShadow = true;
      const pv = grp(head, sin(a) * bandR * 0.98, bandY, cos(a) * bandR * 1.0); pv.rotation.y = a - PI / 2 + (out ? PI : 0) + 0; pv.add(blade); pv.rotation.z = (out ? -1 : 1) * 0.12 + (tall ? 0 : 0.0);
      const hand = put(pv, new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6), wood, 0, -0.05, 0); hand.castShadow = true; } }

  // ---------------- arms
  const A = {};
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const arm = grp(torso, s * 0.84, 1.66, 0), fore = grp(arm, 0, -L_UP, 0), hand = grp(fore, 0, -L_FORE, 0);
    put(arm, limbDown(0.19, 0.15, L_UP * 0.92, 12), sack); put(arm, new THREE.CylinderGeometry(0.06, 0.06, L_UP, 8), wood, 0, -L_UP / 2, 0);
    const elb = put(fore, new THREE.SphereGeometry(0.15, 10, 8), sackDark, 0, 0, 0); elb.scale.set(1, 0.9, 1);
    put(fore, limbDown(0.14, 0.1, L_FORE * 0.62, 12), sackDark); put(fore, new THREE.CylinderGeometry(0.055, 0.045, L_FORE, 8), wood, 0, -L_FORE / 2, 0);
    for (let i = 0; i < 3; i++) put(fore, new THREE.TorusGeometry(0.13 - i * 0.01, 0.012, 5, 16), thread, 0, -0.2 - i * 0.18, 0, PI / 2);
    const cuff = put(arm, new THREE.TorusGeometry(0.16, 0.06, 6, 14), sack, 0, -L_UP * 0.92, 0, PI / 2); straw(cuff, 80, 0.3);
    const wrist = put(fore, new THREE.TorusGeometry(0.1, 0.05, 6, 14), sack, 0, -L_FORE * 0.64, 0, PI / 2); straw(wrist, 110, 0.4, { gravity: 0.5 });
    put(hand, new RoundedBoxGeometry(0.2, 0.24, 0.1, 2, 0.02), wood, 0, -0.05, 0);
    for (let i = 0; i < 4; i++) put(hand, new THREE.CylinderGeometry(0.008, 0.008, 0.03, 5), mat(0x5a5e62, { rough: 0.4, metal: 0.7 }), (i - 1.5) * 0.045, -0.02, 0.055, PI / 2);
    const fing = [];
    [[-0.075, 0.86, 0.1], [-0.025, 1.0, 0.0], [0.025, 0.95, 0.0], [0.075, 0.76, -0.1]].forEach(([x, L, sp], i) => {
      const pv = grp(hand, s * x, -0.17, 0); pv.rotation.z = sp * s; const R = L * 0.65, arc = 1.3; const bl = put(pv, fingerBlade(R, 0.07, arc), rust); bl.scale.set(1, 1, 1); fing.push([pv, i]); });
    { const pv = grp(hand, -s * 0.11, -0.06, 0.02); pv.rotation.z = s * 0.9; put(pv, fingerBlade(0.34, 0.06, 1.25), rust); fing.push([pv, 4]); }
    A[k] = { arm, fore, hand, fing, s };
  }

  // ---------------- the flock (hidden until `fly` > 0)
  const flockG = grp(root, 0, 0, 0), flock = [], nFly = low ? 10 : 22;
  for (let i = 0; i < nFly; i++) { const c = makeCrow(0.9 + r() * 0.4); c.g.visible = false; c.h = { a: i * 2.399, el: 0.15 + r() * 0.85, sp: 0.7 + r() * 0.7, ph: r() * 6.28, sw: (r() < 0.5 ? -1 : 1) * (1.2 + r()), h0: r() }; flockG.add(c.g); flock.push(c); }
  // a few perch on the poles and crown
  const perched = [];
  [[A.L.arm, 0.2, -0.7, 0.18, -0.4], [A.R.arm, -0.2, -0.5, -0.1, 0.9]].forEach(([arm, x, y, z, yaw]) => { const c = makeCrow(1.3); c.g.position.set(x, y, z); c.g.rotation.y = yaw; c.set({ fold: 1 }); c.ph = r() * 6; arm.add(c.g); perched.push(c); });

  // ---------------- API
  const P = { root, hips, torso, neck, head, jaw, armL: A.L.arm, armR: A.R.arm, foreL: A.L.fore, foreR: A.R.fore, handL: A.L.hand, handR: A.R.hand, legL: legs.L.leg, legR: legs.R.leg, shinL: legs.L.shin, shinR: legs.R.shin, footL: legs.L.foot, footR: legs.R.foot, eyes, chestCrows, flock };
  const state = { p: {} }, V = new THREE.Vector3(), CHEST = new THREE.Vector3(0, CY, CZ);
  function pose(p = {}) {
    state.p = p; const g = (k) => p[k] ?? 0;
    torso.rotation.set(g('lean'), g('twist'), g('roll')); neck.rotation.set(g('hx'), g('hy'), g('hz')); jaw.rotation.x = g('jaw');
    jaw.updateMatrix(); for (const t of taut) { const a = t.a, b = t.b.clone().sub(jaw.position).applyMatrix4(jaw.matrix); const d = b.clone().sub(a), len = d.length(); t.th.visible = len > 0.04 && len < 0.9; t.th.position.copy(a).addScaledVector(d, 0.5); t.th.scale.set(1, len, 1); t.th.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    for (const k of ['L', 'R']) {
      const a = A[k], l = legs[k], s = a.s;
      a.arm.rotation.set(-g('a' + k + 'f'), 0, s * g('a' + k + 's')); a.fore.rotation.set(-g('a' + k + 'e'), g('a' + k + 'r') * s, 0);
      l.leg.rotation.set(-g('l' + k + 'f'), 0, s * g('l' + k + 's')); l.shin.rotation.x = g('l' + k + 'k'); l.foot.rotation.x = g('l' + k + 'f') - g('l' + k + 'k');
      const c = g('c' + k); a.fing.forEach(([pv, i]) => { pv.rotation.x = -c * (i === 4 ? 0.9 : 1.25 + i * 0.05); });
    }
    root.position.y = 0; root.updateMatrixWorld(true); let mn = 1e9; for (const [o3] of ground) { o3.getWorldPosition(V); mn = Math.min(mn, V.y); }
    root.position.y = -mn + g('bob');
  }
  function update(t) {
    const p = state.p, peek = p.peek ?? 0.6, fly = p.fly ?? 0;
    for (const e of eyes) { const u = e.userData; u.em.material.emissiveIntensity = 3.0 * (0.8 + 0.2 * sin(t * 3.1 + u.ph) + 0.1 * sin(t * 11 + u.ph * 3)); u.hl.material.opacity = 0.85 + 0.15 * sin(t * 2.3 + u.ph); }
    chestLight.intensity = 3.2 * (0.8 + 0.2 * sin(t * 2.7) + 0.1 * sin(t * 8.3));
    for (const s of winds) s.userData.update(t);
    chestCrows.forEach((c, i) => { c.g.visible = fly < 0.05 || i > 2 ? true : fly < 0.15; const k = peek, b = c.base; c.g.position.set(b.x, b.y, b.z + 0.12 * k * (0.5 + 0.5 * sin(t * 0.9 + c.ph)) - (1 - k) * 0.2);
      c.set({ fold: 1, turn: 0.7 * sin(t * 0.8 + c.ph) + 0.4 * sin(t * 2.1 + c.ph * 2), nod: 0.25 * sin(t * 1.3 + c.ph * 3) - 0.1, tilt: 0.3 * sin(t * 0.6 + c.ph), open: Math.max(0, sin(t * 2.2 + c.ph * 5)) * 0.8 * (0.4 + 0.6 * k) }); });
    perched.forEach((c) => c.set({ fold: 1, turn: 0.8 * sin(t * 0.7 + c.ph), nod: 0.2 * sin(t * 1.9 + c.ph) }));
    // the burst: crows pour out of the chest, spiral up and scatter across the sky (closed form in `fly`)
    flock.forEach((c) => { const h = c.h, on = fly > 0.001; c.g.visible = on; if (!on) return;
      const u = clamp(fly - h.h0 * 0.35, 0, 1.6), rad = 0.3 + u * (4 + 9 * h.el) * h.sp, th = h.a + u * h.sw, y = CHEST.y + HIP_Y + 0.4 + u * (2 + 11 * h.el) + 0.5 * sin(u * 6 + h.ph);
      const pos = (uu) => { const rr = 0.3 + uu * (4 + 9 * h.el) * h.sp, tt = h.a + uu * h.sw; return V.set(sin(tt) * rr, CHEST.y + HIP_Y + 0.4 + uu * (2 + 11 * h.el) + 0.5 * sin(uu * 6 + h.ph), CZ + 0.3 + cos(tt) * rr); };
      const a0 = pos(u).clone(), a1 = pos(u + 0.02).clone(); c.g.position.copy(a0); const d = a1.sub(a0); c.g.rotation.set(0, Math.atan2(d.x, d.z), 0); c.g.rotateX(-Math.atan2(d.y, Math.hypot(d.x, d.z)));
      const sc = clamp(u * 6, 0.05, 1); c.g.scale.setScalar(sc * (1.2 + (h.h0)) * 0.9);
      c.set({ fold: 0, flap: sin(t * 15 + h.ph * 2) * 0.8 + 0.1, open: 0.6, turn: 0 }); });
  }
  const bigA = 0; void bigA;
  pose(SCARECROW_POSES.idle(0)); update(0);
  root.userData.heightM = 6.4;
  return { root, parts: P, pose, update, heightM: 6.4 };
}

// ------------------------------------------------------------------ poses (closed-form in t)
export const SCARECROW_POSES = {
  idle: (t = 0) => ({ lean: 0.04 + 0.012 * sin(t * 0.8), twist: 0.04 * sin(t * 0.35), roll: 0.015 * sin(t * 0.5), hx: 0.12 + 0.03 * sin(t * 0.6), hy: 0.2 * sin(t * 0.3), hz: 0.1 * sin(t * 0.43), jaw: 0.03 + 0.02 * sin(t * 0.9 + 1),
    aLf: 0.05 + 0.03 * sin(t * 0.9), aRf: 0.05 + 0.03 * sin(t * 0.9 + 1.1), aLs: 0.18, aRs: 0.18, aLe: 0.16, aRe: 0.16, cL: 0.3, cR: 0.3, lLs: 0.05, lRs: 0.05, peek: 0.5 }),
  walk: (t = 0) => { const k = 1.7, a = sin(t * k * PI), b = -a, kl = Math.max(0, cos(t * k * PI)), kr = Math.max(0, -cos(t * k * PI));
    return { lean: 0.1, twist: -a * 0.12, roll: a * 0.04, hx: 0.14, hy: a * 0.1, hz: 0.12 * sin(t * 0.9), jaw: 0.08, lLf: a * 0.5, lRf: b * 0.5, lLk: kl * 0.7, lRk: kr * 0.7, lLs: 0.07, lRs: 0.07,
      aLf: b * 0.4, aRf: a * 0.4, aLe: 0.22 + kr * 0.2, aRe: 0.22 + kl * 0.2, aLs: 0.2, aRs: 0.2, cL: 0.35, cR: 0.35, peek: 0.7 }; },
  loom: (t = 0) => ({ lean: 0.38 + 0.02 * sin(t * 1.1), hx: 0.1, hy: 0.1 * sin(t * 0.6), jaw: 0.34 + 0.06 * sin(t * 1.3), aLf: 0.45, aRf: 0.42, aLs: 1.1, aRs: 1.1, aLe: 0.5, aRe: 0.5, aLr: -0.4, aRr: -0.4, cL: 0.2 + 0.05 * sin(t * 2), cR: 0.2 + 0.05 * sin(t * 2.3),
    lLf: 0.12, lRf: -0.08, lLs: 0.12, lRs: 0.12, twist: 0.05 * sin(t * 0.7), peek: 0.9 }),
  reach: (t = 0) => ({ lean: 0.75, hx: 0.2, hy: -0.15, jaw: 0.45, aRf: 1.15 + 0.05 * sin(t * 1.2), aRs: 0.05, aRe: 0.15, cR: 0.1 + 0.06 * sin(t * 2), aLf: 0.7, aLs: 0.5, aLe: 0.5, cL: 0.4, lLf: 0.45, lRf: -0.3, lLk: 0.5, lLs: 0.07, lRs: 0.07, twist: -0.2, peek: 1 }),
  grab: (t = 0) => { const u = (t % 3.6) / 3.6, down = ss(0, 0.35, u) * (1 - ss(0.62, 0.9, u)), close = ss(0.32, 0.5, u) * (1 - ss(0.9, 1.0, u)), up = ss(0.55, 0.85, u);
    return { lean: 0.4 + 0.5 * down, hx: 0.3, jaw: 0.3, aRf: 0.9 + 0.55 * down - 0.4 * up, aRs: 0.08, aRe: 0.3 - 0.2 * down + 0.7 * up, cR: 0.05 + 0.95 * close, aLf: 0.6, aLs: 0.45, aLe: 0.4, cL: 0.4, lLf: 0.45 * down, lLk: 0.5 * down, lRf: -0.25 * down, twist: -0.2, peek: 0.8 }; },
  // signature: slumps on its pole like a dead scarecrow, snaps upright, mouth rips open and the crows pour out of its chest
  rise: (t = 0) => { const u = (t % 8) / 8, up = ss(0.12, 0.34, u), burst = ss(0.3, 0.9, u);
    return { lean: 0.4 * (1 - up) - 0.12 * up, hx: 1.0 * (1 - up) - 0.25 * up, hz: 0.25 * (1 - up), jaw: 0.04 + 0.6 * ss(0.3, 0.42, u), aLf: 0.05, aRf: 0.05, aLs: 0.12 + 1.15 * up, aRs: 0.12 + 1.15 * up, aLe: 0.1 + 0.4 * up, aRe: 0.1 + 0.4 * up, aLr: -0.5 * up, aRr: -0.5 * up, cL: 0.3 + 0.6 * ss(0.4, 0.6, u), cR: 0.3 + 0.6 * ss(0.4, 0.6, u),
      lLs: 0.05 + 0.1 * up, lRs: 0.05 + 0.1 * up, peek: 0.3 + 0.7 * up, fly: 1.6 * burst * (u > 0.3 ? 1 : 0) }; },
  burst: (t = 0) => ({ ...SCARECROW_POSES.loom(t), jaw: 0.6, lean: 0.2, hx: -0.2, aLf: 0.1, aRf: 0.1, aLs: 1.25, aRs: 1.25, fly: 0.15 + (t * 0.18) % 1.4, peek: 1 }),
};
