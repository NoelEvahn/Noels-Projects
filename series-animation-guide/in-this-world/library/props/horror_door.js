// Front door unit, porch shoes, coat hooks, claw scratches. Textured through surface(); everything animates as a closed-form update(t).
import * as THREE from 'three';
import { mat, add, box, sph, cyl, cap, cone, tor, rbox, rng, canvasTex, shade, clamp, lerp, smooth } from '/lib/util.js';
import { surface, halo, displace } from '../shaders.js';
import { floorSpill } from './horror_kit.js';

const BRASS = () => surface('brass', { repeat: [1, 1], size: 128, seed: 3 });
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// A wall slab with a rectangular opening (for the door): front face at z=0, thickness d (toward -z).
export function wallWithOpening({ w = 4, h = 2.9, ox = -0.61, oy = 0, ow = 1.22, oh = 2.2, d = 0.2, kind = 'plaster', color = 0x8e8676, dark = 0x7a7364, repeat = 3 } = {}) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const hole = new THREE.Path(); hole.moveTo(ox, oy); hole.lineTo(ox, oy + oh); hole.lineTo(ox + ow, oy + oh); hole.lineTo(ox + ow, oy); hole.lineTo(ox, oy); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d);
  // planar uvs in metres so the texture does not stretch
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.0, p.getY(i) / 2.0);
  const m = new THREE.Mesh(g, surface(kind, { color, dark, stain: shade(color, 0.8), repeat: [1, 1], seed: 4, normal: 0.4 }));
  m.material.map.repeat.set(1, 1);
  m.receiveShadow = m.castShadow = true;
  return m;
}

// ------------------------------------------------------------------------------------------------ front door
// frontDoor({ open: 0..1, leak: 0..1 (light under the door), feet: 0..1 (shadows of someone standing outside), color, wall: true,
//             chain: true, slot: 0..1 (mail-slot flap), outside: 0xrrggbb light colour leaking in, pattern: [knock times], strength })
// Returns Group; userData = { leaf, knock(t), update(t), setOpen(a), parts }.
//   knock(t): closed form -> { shake (rad), chain (m), hit (0..1 envelope of the latest knock) }   update(t) applies it (leaf shudder, chain rattle, dust)
// Local frame: door plane at z=0, room side +z, hinge on the left (x=-0.475), leaf 0.95 x 2.04.
export function frontDoor(o = {}) {
  const { open = 0, leak = 0.8, feet = 0, color = 0x3d5a47, wall = true, chain = true, slot = 0, outside = 0xffb868, pattern = [0.4, 1.2, 1.9], strength = 1, seed = 4 } = o;
  const g = new THREE.Group();
  const LW = 0.95, LH = 2.04, LT = 0.045, HX = -LW / 2;
  const paint = surface('plaster', { period: 1, color, dark: shade(color, 0.86), stain: shade(color, 0.78), repeat: [1, 1], seed: 11, normal: 0.2 });
  const trimM = surface('plaster', { period: 1, color: shade(color, 1.12), dark: shade(color, 0.95), stain: shade(color, 0.85), repeat: [1, 1], seed: 12, normal: 0.2 });
  const brass = BRASS();
  // wall + frame (jambs, head, casing, threshold)
  if (wall) g.add(wallWithOpening({ ox: HX - 0.03, ow: LW + 0.06, oh: LH + 0.05, d: 0.2, ...(o.wallColor ? { color: o.wallColor, dark: shade(o.wallColor, 0.93) } : {}) }));
  const J = 0.1;
  for (const s of [-1, 1]) { add(g, box(J, LH + 0.1, 0.16), trimM, [s * (LW / 2 + 0.03 + J / 2), (LH + 0.1) / 2, -0.06]); add(g, box(0.06, LH + 0.16, 0.025), trimM, [s * (LW / 2 + 0.03 + J + 0.03), (LH + 0.16) / 2, 0.012]); }
  add(g, box(LW + 0.06 + 2 * J, J, 0.16), trimM, [0, LH + 0.05 + J / 2 - 0.0, -0.06]); add(g, box(LW + 0.06 + 2 * J + 0.12, 0.06, 0.025), trimM, [0, LH + 0.12 + 0.03 - 0.03, 0.012]);
  add(g, box(LW + 0.1, 0.02, 0.2), surface('wood', { period: 1, color: 0x6a5a48, dark: 0x2a2018, repeat: [1, 1] }), [0, 0.01, -0.05]);          // threshold
  // void behind the opening (dark, or lit from outside)
  const behind = new THREE.Mesh(new THREE.PlaneGeometry(LW + 0.1, LH + 0.1), new THREE.MeshBasicMaterial({ color: 0x020203 })); behind.position.set(0, (LH + 0.1) / 2 + 0.02, -0.17); g.add(behind);
  const glowBehind = new THREE.Mesh(new THREE.PlaneGeometry(LW + 0.1, LH + 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(outside).multiplyScalar(0.5), toneMapped: false, transparent: true, opacity: 0 })); glowBehind.position.set(0, (LH + 0.1) / 2 + 0.02, -0.165); g.add(glowBehind);

  // the leaf: pivots about the hinge edge
  const hinge = new THREE.Group(); hinge.position.set(HX, 0.04, 0); g.add(hinge);
  const leaf = new THREE.Group(); leaf.position.x = 0; hinge.add(leaf);
  const slab = add(leaf, box(LW, LH, LT), paint, [LW / 2, LH / 2, -LT / 2]);
  // raised panels: two tall over two short (front face z=0 side is +z)
  const panels = [[0.5, 0.78, 0.7, 0.62], [0.5, 1.58, 0.7, 0.62], [0.5, 0.45, 0.7, 0.28]].map((a) => a);
  const pn = [[LW * 0.5, 1.56, 0.62, 0.62], [LW * 0.5, 0.82, 0.62, 0.62], [LW * 0.5, 0.28, 0.62, 0.34]];
  for (const [px, py, pw, ph] of [[0.26, 1.58, 0.3, 0.7], [0.69, 1.58, 0.3, 0.7], [0.26, 0.86, 0.3, 0.62], [0.69, 0.86, 0.3, 0.62], [0.475, 0.28, 0.66, 0.3]]) {
    add(leaf, rbox(pw, ph, 0.016, 0.006), trimM, [px, py, 0.006]);
    add(leaf, rbox(pw - 0.06, ph - 0.06, 0.012, 0.005), paint, [px, py, 0.014]);
  }
  // mail slot (brass, with flap and a dark throat)
  const slotG = new THREE.Group(); slotG.position.set(LW * 0.5, 0.98, 0.02); leaf.add(slotG);
  add(slotG, rbox(0.3, 0.07, 0.012, 0.01), brass, [0, 0, 0]);
  add(slotG, box(0.24, 0.022, 0.012), mat(0x050505), [0, 0, 0.004]);
  const flapP = new THREE.Group(); flapP.position.set(0, 0.012, 0.012); slotG.add(flapP);
  const flap = add(flapP, rbox(0.27, 0.036, 0.004, 0.002), brass, [0, -0.018, 0.0]);
  flapP.rotation.x = -slot * 0.7;
  // peephole (brass ring, dark fisheye glass, a cold glint)
  const ph = new THREE.Group(); ph.position.set(LW * 0.5, 1.55, 0.02); leaf.add(ph);
  add(ph, tor(0.014, 0.004, 8, 24), brass, [0, 0, 0.004]); add(ph, cyl(0.016, 0.016, 0.008, 20), brass, [0, 0, 0.0], [Math.PI / 2, 0, 0]);
  add(ph, sph(0.012, 16, 12), new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.05, metalness: 0.2, emissive: 0x101a28, emissiveIntensity: 0.6 }), [0, 0, 0.004], [0, 0, 0], [1, 1, 0.5]);
  if (o.wreath) {    // a flower wreath with a ribbon bow, centred on the peephole
    const w = new THREE.Group(); w.position.set(LW * 0.5, 1.56, 0.03); leaf.add(w);
    add(w, tor(0.13, 0.03, 10, 30), mat(0x3a8a3a, { rough: 0.9 }), [0, 0, 0]);
    const fc = [0xf06a8a, 0xffd23f, 0xffffff, 0xff8a3a, 0xb07af0]; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add(w, sph(0.026, 8, 6), mat(fc[i % 5], { rough: 0.7 }), [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.022]); }
    add(w, rbox(0.07, 0.04, 0.014, 0.01), mat(0xd02a3a, { rough: 0.5 }), [-0.04, -0.13, 0.04], [0, 0, 0.5]); add(w, rbox(0.07, 0.04, 0.014, 0.01), mat(0xd02a3a, { rough: 0.5 }), [0.04, -0.13, 0.04], [0, 0, -0.5]); add(w, sph(0.02, 8, 6), mat(0xa01a2a, { rough: 0.5 }), [0, -0.13, 0.046]);
  }
  if (o.number) add(leaf, rbox(0.1, 0.06, 0.008, 0.004), BRASS(), [LW * 0.5, 1.84, 0.008]);
  // deadbolt (turn-knob inside) + door knob
  const dbx = LW - 0.08;
  add(leaf, cyl(0.026, 0.026, 0.012, 22), brass, [dbx, 1.26, 0.01], [Math.PI / 2, 0, 0]); add(leaf, cyl(0.016, 0.016, 0.03, 16), brass, [dbx, 1.26, 0.03], [Math.PI / 2, 0, 0]); add(leaf, box(0.052, 0.016, 0.014), brass, [dbx, 1.26, 0.052], [0, 0, 0.5]);
  add(leaf, cyl(0.032, 0.032, 0.012, 24), brass, [dbx, 1.0, 0.01], [Math.PI / 2, 0, 0]); add(leaf, cyl(0.011, 0.011, 0.06, 12), brass, [dbx, 1.0, 0.04], [Math.PI / 2, 0, 0]); add(leaf, sph(0.032, 20, 14), brass, [dbx, 1.0, 0.075]);
  add(leaf, rbox(0.06, 0.14, 0.01, 0.008), brass, [dbx, 1.13, 0.008]);
  // hinges
  for (const hy of [0.28, 1.0, 1.75]) { add(leaf, rbox(0.045, 0.1, 0.012, 0.004), brass, [0.012, hy, 0.01]); add(leaf, cyl(0.01, 0.01, 0.1, 10), brass, [-0.004, hy, 0.014]); }
  // chain lock: slide track on the leaf, stud on the jamb, ~13 links in a swag
  const chainG = new THREE.Group(); leaf.add(chainG);
  const trackX = 0.72, studX = LW + 0.015, chainY = 1.56;
  add(leaf, rbox(0.1, 0.03, 0.008, 0.004), brass, [trackX, chainY, 0.006]); add(leaf, box(0.07, 0.008, 0.006), mat(0x1a1408), [trackX, chainY, 0.012]);
  add(leaf, rbox(0.028, 0.045, 0.01, 0.004), brass, [studX + 0.01, chainY, 0.006]); add(leaf, sph(0.007, 8, 6), brass, [studX + 0.01, chainY, 0.014]);
  const links = [], NL = 14, linkG = new THREE.TorusGeometry(0.0095, 0.0024, 6, 12);
  for (let i = 0; i < NL; i++) { const l = new THREE.Mesh(linkG, brass); l.scale.set(1, 1.5, 1); l.castShadow = true; chainG.add(l); links.push(l); }
  chainG.visible = chain;
  const chainEnds = { a: new THREE.Vector3(trackX + 0.05, chainY - 0.002, 0.016), b: new THREE.Vector3(studX + 0.01, chainY, 0.018) };
  const chainSwag = (t, amp) => {
    const A = chainEnds.a, B = chainEnds.b, span = A.distanceTo(B), len = span * 1.9;
    for (let i = 0; i < NL; i++) {
      const s = (i + 0.5) / NL, x = lerp(A.x, B.x, s), sag = Math.sin(Math.PI * s) * Math.sqrt(Math.max(0, len * len / 4 - span * span / 4)) * 0.62;
      const sway = amp * Math.sin(Math.PI * s) * Math.sin(t * 2 + s * 3);
      links[i].position.set(x + sway * 0.1, A.y - sag, A.z + 0.004 + Math.abs(sway) * 0.5);
      const nx = lerp(A.x, B.x, s + 0.03), ns = s + 0.03, sg2 = Math.sin(Math.PI * Math.min(1, ns)) * Math.sqrt(Math.max(0, len * len / 4 - span * span / 4)) * 0.62;
      const ang = Math.atan2(-(sg2 - sag), nx - x);
      links[i].rotation.set(i % 2 ? Math.PI / 2 : 0, 0, ang);
    }
  };
  chainSwag(0, 0);

  // light leaking under the door + shadows of feet on the floor
  const gap = 0.022;
  const under = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.02, gap), new THREE.MeshBasicMaterial({ color: new THREE.Color(outside).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: leak })); under.position.set(0, 0.03, -LT - 0.004); g.add(under);
  const spill = floorSpill(1.5, 1.15, outside, 0.7 * leak); spill.position.set(0, 0.004, 0.0); spill.rotation.z = 0; spill.scale.set(1, 1, 1); g.add(spill);
  spill.geometry.translate(0, -0.575, 0);      // anchored at the door line, spreading into the room (+z)
  const feetM = [];
  const shadeTex = canvasTex(64, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  for (const s of [-1, 1]) {
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.9), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, opacity: feet, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    fm.rotation.x = -Math.PI / 2; fm.position.set(s * 0.17, 0.006, 0.45); fm.renderOrder = 3; g.add(fm); feetM.push(fm);
    const fb = new THREE.Mesh(new THREE.PlaneGeometry(0.17, gap * 0.9), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: feet * 0.95 })); fb.position.set(s * 0.17, 0.03, -LT - 0.0035); g.add(fb); feetM.push(fb);
  }
  // dust shaken from the lintel at every knock
  const PER = 48, NK = Math.max(1, pattern.length), N = PER * NK, dustG = new THREE.IcosahedronGeometry(1, 0);
  const dust = new THREE.InstancedMesh(dustG, new THREE.MeshBasicMaterial({ color: 0xb8b0a0, transparent: true, opacity: 0.8, depthWrite: false }), N); dust.frustumCulled = false; g.add(dust);
  const dd = []; const R = rng(seed * 31); for (let i = 0; i < N; i++) dd.push({ x: (R() - 0.5) * LW * 1.05, y: LH + 0.02 - R() * 0.03, z: 0.02 + R() * 0.08, vx: (R() - 0.5) * 0.05, vz: R() * 0.04, sz: 0.003 + R() * 0.006, life: 0.9 + R() * 1.2, delay: R() * 0.15 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();

  // knock response
  const knock = (t) => {
    let shake = 0, chainA = 0, hit = 0;
    for (const te of pattern) { const dt = t - te; if (dt < 0) continue; const e = Math.exp(-dt * 7.5); shake += strength * e * Math.sin(dt * 52); chainA += strength * Math.exp(-dt * 3.4) * Math.sin(dt * 31 + 1); hit = Math.max(hit, Math.exp(-dt * 18)); }
    return { shake: shake * 0.0075, chain: chainA * 0.012, hit };
  };
  const setOpen = (a) => { g.userData.open = a; };
  const state = { open };
  const apply = (t) => {
    const k = knock(t), a = state.open;
    hinge.rotation.y = -a * 1.5 + (a < 0.05 ? k.shake : k.shake * 0.2);
    leaf.rotation.z = (a < 0.05 ? k.shake * 0.3 : 0);
    chainG.visible = chain && a < 0.06;
    if (chainG.visible) chainSwag(t, k.chain * 18);
    flapP.rotation.x = -slot * 0.7 - (a < 0.05 ? Math.abs(k.shake) * 3 : 0);
    // feet shadows sway a little (someone shifting their weight outside)
    feetM.forEach((m, i) => { m.position.x = (i < 2 ? -1 : 1) * 0.17 + Math.sin(t * 0.7 + i) * 0.006; });
    // spill breadth grows as the door opens
    spill.scale.set(1 + a * 1.2, 1 + a * 1.5, 1); under.material.opacity = leak * (1 - Math.min(1, a * 4)); glowBehind.material.opacity = Math.min(1, a * 3) * 0.9;
    // dust
    let n = 0;
    for (let ki = 0; ki < NK; ki++) { const te = pattern[ki] ?? 99; for (let i = 0; i < PER; i++) { const d = dd[ki * PER + i], age = t - te - d.delay, idx = ki * PER + i;
      if (age < 0 || age > d.life) { S.set(0, 0, 0); V.set(0, -9, 0); } else { const fall = 0.5 * 0.35 * age * age; V.set(d.x + d.vx * age + Math.sin(age * 5 + i) * 0.004, d.y - fall - age * 0.05, d.z + d.vz * age); const sc = d.sz * (1 - age / d.life); S.set(sc, sc, sc); }
      M.compose(V, Q, S); dust.setMatrixAt(idx, M); } }
    dust.instanceMatrix.needsUpdate = true;
    return k;
  };
  apply(0);
  g.userData = { leaf, hinge, knock, update: (t) => apply(t), setOpen: (a) => { state.open = a; }, parts: { slab, flap: flapP, chain: chainG, under, spill, dust, behind: glowBehind }, size: { w: LW, h: LH } };
  return g;
}

// ------------------------------------------------------------------------------------------------ doormat
export function doormat({ text = 'WELCOME', w = 0.78, d = 0.48, worn = true, color = 0x8a6a40, dark = 0x3a2814, ink = '#2a1c10' } = {}) {
  const g = new THREE.Group();
  add(g, rbox(w, 0.025, d, 0.01), surface('burlap', { color, dark, repeat: [1, 1] }), [0, 0.0125, 0]);
  const t = canvasTex(256, 160, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = ink; c.font = '700 44px Anton, Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2); const r = rng(5); if (worn) for (let i = 0; i < 700; i++) { c.clearRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); } });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, d * 0.6), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lab.rotation.x = -Math.PI / 2; lab.position.y = 0.0265; g.add(lab);
  add(g, box(w * 0.9, 0.003, 0.012), mat(new THREE.Color(ink)), [0, 0.0262, d * 0.42]); add(g, box(w * 0.9, 0.003, 0.012), mat(new THREE.Color(ink)), [0, 0.0262, -d * 0.42]);
  return g;
}

// ------------------------------------------------------------------------------------------------ shoes
// shoe({ kind: 'sneaker' | 'boot' | 'flat' | 'child', color, sole, lace, accent, size, untied }) -> Group, sole centre at the origin, toe toward +z, sole bottom at y=0.
// Blocky R6-style, real size (adult sneaker ~0.30 m). The upper is ONE extruded side profile (tall heel, collar, sloping instep, low toe box);
// the opening is a rimmed recessed hole set toward the heel with a tongue; thin crossing laces; a contrasting sole slab with a heel step and tread ridges.
export function shoe(o = {}) {
  const { kind = 'sneaker', color = 0xffffff, sole = 0x8a7a64, lace = 0xeeeeee, accent = null, size = 1, dirt = 0.5, untied = false, seed = 1 } = o;
  const g = new THREE.Group(), k = size, r = rng(seed * 7 + 3);
  const D = { sneaker: [0.30, 0.108, 0.092, 0.05], boot: [0.32, 0.118, 0.25, 0.062], flat: [0.245, 0.088, 0.042, 0.034], child: [0.18, 0.07, 0.06, 0.034] }[kind];
  const L = D[0] * k, Wd = D[1] * k, Hh = D[2] * k, Ht = D[3] * k, soleH = (kind === 'flat' ? 0.013 : kind === 'child' ? 0.014 : 0.022) * k;
  const upM = mat(color, { rough: kind === 'boot' ? 0.85 : 0.6 }), soleM = mat(sole, { rough: 0.8 }), trimM = mat(shade(color, 0.62), { rough: 0.8 });
  const holeM = mat(shade(color, 0.12), { rough: 1 }), laceM = mat(shade(lace, 0.78), { rough: 0.8 }), tongueM = mat(shade(color, 1.08), { rough: 0.85 }), treadM = mat(shade(sole, 0.35), { rough: 1 });
  const accM = mat(accent ?? shade(color, 0.55), { rough: 0.6 });
  const part = (w, h, d, rad, m, x, y, z, rot) => { const mm = add(g, rbox(w, h, d, Math.min(rad, w / 2.2, h / 2.2, d / 2.2)), m, [x, y, z], rot); mm.castShadow = mm.receiveShadow = true; return mm; };
  // sole slab (contrasting, slightly wider), tread ridges under it, heel step, toe bumper
  part(Wd * 1.07, soleH - 0.004 * k, L * 1.02, 0.008 * k, soleM, 0, 0.004 * k + (soleH - 0.004 * k) / 2, 0);
  const nT = Math.round(L / 0.03); for (let i = 0; i < nT; i++) part(Wd * 0.96, 0.004 * k, 0.011 * k, 0.001, treadM, 0, 0.002 * k, -L * 0.46 + (i + 0.5) * (L * 0.92 / nT));
  const step = (kind === 'flat' ? 0.008 : 0.016) * k; part(Wd * 1.05, step, L * 0.27, 0.006 * k, soleM, 0, soleH + step / 2 - 0.002 * k, -L * 0.355);
  // upper: extruded side profile (u = z along the shoe, v = height above the sole)
  const P = kind === 'boot' ? [[-0.47, 0], [-0.47, Hh], [-0.06, Hh], [-0.06, Ht * 2.3], [0.16, Ht * 1.35], [0.36, Ht], [0.48, Ht * 0.55], [0.5, 0]]
    : kind === 'flat' ? [[-0.47, 0], [-0.47, Hh], [-0.12, Hh], [0.1, Ht * 0.95], [0.36, Ht * 0.9], [0.48, Ht * 0.5], [0.5, 0]]
      : [[-0.47, 0], [-0.47, Hh * 0.92], [-0.44, Hh], [-0.1, Hh], [0.16, Ht * 1.12], [0.36, Ht], [0.48, Ht * 0.55], [0.5, 0]];
  const sp = new THREE.Shape(); P.forEach(([u, v], i) => { const x = u * L, y = (v > 0 && kind !== 'boot' ? v : v) ; i ? sp.lineTo(x, y) : sp.moveTo(x, y); }); sp.closePath();
  const UW = Wd * 0.94, ug = new THREE.ExtrudeGeometry(sp, { depth: UW - 0.01 * k, bevelEnabled: true, bevelThickness: 0.005 * k, bevelSize: 0.005 * k, bevelSegments: 1 });
  ug.translate(0, 0, -(UW - 0.01 * k) / 2); ug.rotateY(-Math.PI / 2);
  const up = new THREE.Mesh(ug, upM); up.position.y = soleH; up.castShadow = up.receiveShadow = true; g.add(up);
  const top = soleH + Hh;
  // opening: a raised collar rim around a recessed dark hole, set back toward the heel
  const hz0 = -L * (kind === 'flat' ? 0.4 : 0.42), hz1 = -L * (kind === 'flat' ? 0.02 : kind === 'boot' ? 0.1 : 0.14), hw = Wd * (kind === 'flat' ? 0.62 : 0.52), hc = (hz0 + hz1) / 2, hl = hz1 - hz0, rim = 0.009 * k;
  part(hw - rim, 0.004 * k, hl - rim, 0.001, holeM, 0, top + 0.002 * k, hc);
  part(hw + rim * 1.6, 0.012 * k, rim, 0.003, trimM, 0, top + 0.004 * k, hz0); part(hw + rim * 1.6, 0.012 * k, rim, 0.003, trimM, 0, top + 0.004 * k, hz1);
  for (const sd of [-1, 1]) part(rim, 0.012 * k, hl, 0.003, trimM, sd * (hw / 2 + rim * 0.3), top + 0.004 * k, hc);
  if (kind === 'boot') { part(Wd * 1.0, Hh * 0.2, L * 0.43, 0.01 * k, trimM, 0, top - Hh * 0.12, -L * 0.265); part(UW * 1.0, Ht * 0.5, L * 0.19, 0.01 * k, mat(shade(color, 0.4), { rough: 0.9 }), 0, soleH + Ht * 0.3, L * 0.4); }
  if (kind !== 'flat') {
    // tongue standing up at the front of the opening
    part(hw * 0.95, 0.052 * k, 0.012 * k, 0.004, tongueM, 0, top + 0.02 * k, hz1 + 0.012 * k, [-0.3, 0, 0]);
    // laces: thin crossing bars down the sloping instep
    const zA = hz1 + 0.015 * k, zB = L * 0.15, yA = top - 0.004 * k, yB = soleH + Ht * 1.12 - 0.002 * k, ang = Math.atan2(yA - yB, zB - zA), rows = kind === 'boot' ? 2 : kind === 'child' ? 3 : 4;
    const bn = kind === 'boot' ? 0 : 1;
    for (let i = 0; i < rows; i++) { const t = (i + 0.5) / rows, z = zA + (zB - zA) * t, y = yA + (yB - yA) * t + 0.006 * k;
      for (const sd of [-1, 1]) part(Wd * 0.5, 0.004 * k, 0.008 * k, 0.0015, laceM, 0, y, z, [ang, sd * 0.55, 0]); }
    if (!untied) { const t = 0.0, z = zA - 0.002 * k, y = yA + 0.014 * k; for (const sd of [-1, 1]) part(0.045 * k, 0.008 * k, 0.014 * k, 0.003, laceM, sd * 0.026 * k, y, z, [0, sd * 0.5, 0]); }
    else { part(0.011 * k, 0.005 * k, 0.15 * k, 0.002, laceM, 0.05 * k, 0.006 * k, L * 0.42, [0, -0.2, 0]); part(0.011 * k, 0.005 * k, 0.09 * k, 0.002, laceM, -0.05 * k, 0.006 * k, L * 0.36, [0, 0.3, 0]); }
  } else {
    // mum's flats: a strap across the instep and a small bow
    part(UW * 1.02, 0.008 * k, 0.014 * k, 0.003, accM, 0, soleH + Ht * 0.98, L * 0.1);
    part(0.022 * k, 0.016 * k, 0.018 * k, 0.005, accM, 0, soleH + Ht * 1.08, L * 0.1); for (const sd of [-1, 1]) part(0.026 * k, 0.012 * k, 0.016 * k, 0.004, accM, sd * 0.024 * k, soleH + Ht * 1.06, L * 0.1, [0, sd * 0.4, sd * 0.25]);
  }
  if (kind === 'sneaker' || kind === 'child') {
    part(UW * 1.0, Ht * 0.8, L * 0.15, 0.02 * k, mat(shade(color, 1.06), { rough: 0.5 }), 0, soleH + Ht * 0.4, L * 0.425);       // toe cap
    for (const sd of [-1, 1]) part(0.005 * k, Hh * 0.38, L * 0.3, 0.002, accM, sd * (UW / 2 + 0.002 * k), soleH + Hh * 0.45, -L * 0.2, [0, 0, 0]);    // side flash
  }
  if (dirt > 0.2) for (let i = 0; i < 4; i++) part((0.012 + r() * 0.02) * k, 0.002 * k, (0.012 + r() * 0.02) * k, 0.001, mat(0x1a120a, { rough: 1 }), (r() - 0.5) * Wd * 0.6, soleH + Ht * 1.0 + 0.001 * k, L * (0.2 + r() * 0.2));
  g.userData.length = L; g.userData.width = Wd;
  return g;
}
// Porch piles. kind 'pair' = one tidy pair of dad's boots; 'family' = the whole family's shoes in a hurry (one missing, one flipped);
// 'child' = a single small red sneaker on its side, lace trailing. Returns Group on y=0, centred on the origin.
export function shoePile(kind = 'family', { seed = 3 } = {}) {
  const g = new THREE.Group();
  const YAW = Math.PI / 2 - 0.45;   // toes point to the right so the camera reads each shoe in profile
  const put = (s, x, z, ry, extra = {}) => { s.position.set(x, extra.y ?? 0, z); s.rotation.set(extra.rx ?? 0, ry + YAW, extra.rz ?? 0); g.add(s); return s; };
  const boot = (n) => shoe({ kind: 'boot', color: 0x5a4636, sole: 0x2a2018, dirt: 0.8, seed: n });
  const sneaker = (n) => shoe({ kind: 'sneaker', color: 0xe8e4d8, sole: 0xb08a58, accent: 0xb8222a, dirt: 0.4, seed: n });
  const flat = (n) => shoe({ kind: 'flat', color: 0xb84a6a, sole: 0x3a2a30, accent: 0x7a2a44, seed: n });
  if (kind === 'tidy') {   // normal version: every pair side by side, toes to the door, lined up on the mat
    const pair = (mk, x, gap, yaw = 0) => { put(mk(1), x, -gap, yaw); put(mk(2), x, gap, yaw); };
    pair((n) => shoe({ kind: 'boot', color: 0x6a5240, sole: 0x3a2c20, dirt: 0.05, seed: n }), -0.36, 0.085, 0.04);
    pair((n) => shoe({ kind: 'flat', color: 0xe0608a, sole: 0x6a3a4a, accent: 0xa02a5a, dirt: 0, seed: n }), -0.02, 0.07, -0.03);
    pair((n) => shoe({ kind: 'sneaker', color: 0xf4f0e4, sole: 0xd8b078, accent: 0xd8323a, dirt: 0.05, seed: n }), 0.3, 0.09, 0.03);
    pair((n) => shoe({ kind: 'boot', color: 0x3a9a5a, sole: 0x1c5a30, size: 0.62, dirt: 0.1, seed: n }), 0.58, 0.06, 0.0);   // Pip's green wellies
  } else if (kind === 'pair') {
    put(boot(1), 0.0, -0.085, 0.05); put(boot(2), 0.02, 0.085, -0.04);
  } else if (kind === 'child') {
    const s = shoe({ kind: 'child', color: 0xe02a2a, sole: 0xe8e0cc, accent: 0xf0f0f0, untied: true, dirt: 0.7, seed: 4 });
    // on its side, toe angled out, sole turned toward the camera
    const pivot = new THREE.Group(); pivot.add(s); pivot.rotation.set(0, 0.5, Math.PI / 2); pivot.position.set(0.0, 0.037, 0); g.add(pivot);
    add(g, rbox(0.05, 0.034, 0.14, 0.014), mat(0x6a665c, { rough: 1 }), [0.17, 0.018, 0.05], [0, 0.5, 0]);   // a lone sock beside it
  } else {
    put(boot(1), -0.36, -0.1, 0.12); put(boot(2), -0.3, 0.1, -0.2);
    put(flat(3), -0.02, 0.12, -0.3); put(flat(5), 0.08, -0.1, 0.5);
    put(sneaker(6), 0.38, -0.14, 0.2);
    put(sneaker(7), 0.36, 0.12, -Math.PI + 0.7, { rz: Math.PI * 0.5, y: 0.052 });   // on its side, sole tread toward the camera
    put(shoe({ kind: 'child', color: 0xe02a2a, sole: 0xe8e0cc, accent: 0xf0f0f0, untied: true, seed: 8, dirt: 0.6 }), -0.1, 0.3, 0.9);   // the kid's: only one left
  }
  return g;
}

// ------------------------------------------------------------------------------------------------ coat hooks
// A rail with brass hooks and dad's parka still hanging (hood, zip, pockets), a scarf, a cap and the family's keys on the other hooks.
// userData.update(t): the coat sways in a draft (closed form), userData.sway = amplitude (rad).
export function coatHooks(o = {}) {
  const { n = 5, w = 1.5, sway = 1 } = o;
  const g = new THREE.Group(), brass = BRASS();
  const board = add(g, rbox(w, 0.16, 0.03, 0.01), surface('wood', { period: 1, color: 0x6a4a30, dark: 0x4a3220, repeat: [1, 1], seed: 21, normal: 0.2 }), [0, 1.78, 0.015]);
  add(g, box(w + 0.04, 0.025, 0.045), surface('wood', { period: 1, color: 0x5a3f28, dark: 0x201408, repeat: [1, 1] }), [0, 1.87, 0.02]);
  const hx = (i) => -w / 2 + 0.2 + i * ((w - 0.4) / (n - 1));
  const hooks = [];
  for (let i = 0; i < n; i++) {
    const hk = new THREE.Group(); hk.position.set(hx(i), 1.77, 0.03); g.add(hk);
    add(hk, cyl(0.015, 0.015, 0.012, 14), brass, [0, 0.03, 0.004], [Math.PI / 2, 0, 0]);
    add(hk, cap(0.007, 0.07, 3, 8), brass, [0, 0.0, 0.034], [Math.PI / 2, 0, 0]);
    add(hk, tor(0.026, 0.007, 8, 16, Math.PI * 1.1), brass, [0, -0.0, 0.07], [0, 0, Math.PI * 1.0]); add(hk, sph(0.012, 8, 6), brass, [0, 0.026, 0.07]);
    hooks.push(hk);
  }
  const cloth = surface('cloth', { color: o.day ? 0x6a8a58 : 0x7a8c62, dark: o.day ? 0x587048 : 0x4a5a3a, repeat: [2, 2], dirt: o.day ? 0.05 : 0.3, seed: 31, size: 256 });
  // dad's parka on hook 1
  const pivot = new THREE.Group(); pivot.position.set(hx(1), 1.77 - 0.02, 0.11); g.add(pivot);
  const coat = new THREE.Group(); coat.position.y = -0.07; pivot.add(coat);
  const bodyG = displace(new THREE.CylinderGeometry(0.2, 0.3, 0.98, 30, 14, true), 0.014, 4, 5);
  const bodyM = new THREE.Mesh(bodyG, new THREE.MeshStandardMaterial({ map: cloth.map, roughnessMap: cloth.roughnessMap, normalMap: cloth.normalMap, color: 0xffffff, roughness: 1, side: THREE.DoubleSide })); bodyM.scale.set(1, 1, 0.52); bodyM.position.y = -0.5; bodyM.castShadow = true; coat.add(bodyM);
  const shoulders = add(coat, sph(0.205, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), cloth, [0, -0.012, 0], [0, 0, 0], [1.0, 0.45, 0.55]); shoulders.material = bodyM.material;
  // hood bunched behind the neck
  add(coat, tor(0.15, 0.065, 12, 24), bodyM.material, [0, -0.04, -0.02], [Math.PI / 2 - 0.35, 0, 0], [1, 1, 1.1]); add(coat, sph(0.15, 16, 12), bodyM.material, [0, -0.18, -0.14], [0, 0, 0], [1.1, 1.3, 0.7]);
  for (const s of [-1, 1]) { const sl = add(coat, cap(0.066, 0.62, 6, 14), bodyM.material, [s * 0.255, -0.37, 0.0], [0, 0, s * 0.1], [1, 1, 0.9]); add(coat, tor(0.06, 0.018, 8, 16), mat(0x242a1e, { rough: 1 }), [s * 0.282, -0.7, 0.0], [Math.PI / 2, 0, s * 0.1]); add(coat, rbox(0.1, 0.12, 0.03, 0.02), mat(0x384430, { rough: 1 }), [s * 0.12, -0.62, 0.075], [-0.05, 0, 0]); }
  add(coat, box(0.012, 0.9, 0.012), mat(0x1a1a18, { metal: 0.6, rough: 0.4 }), [0, -0.5, 0.108]);        // zip
  add(coat, rbox(0.03, 0.05, 0.01, 0.004), brass, [0, -0.1, 0.116]);
  add(coat, rbox(0.22, 0.04, 0.02, 0.01), mat(0x2a3220, { rough: 1 }), [0, -0.98, 0.095]);
  // scarf on hook 3 and a cap on hook 0, keys on hook 4
  if (o.day) {   // a red umbrella on the middle hook and a child's yellow raincoat bag
    const um = new THREE.Group(); um.position.set(hx(2), 1.77, 0.1); g.add(um);
    add(um, tor(0.03, 0.007, 6, 14, Math.PI * 1.1), mat(0x2a2a2a, { rough: 0.5 }), [0, -0.0, 0], [0, 0, Math.PI]); add(um, cyl(0.007, 0.007, 0.5, 8), mat(0x2a2a2a, { rough: 0.5 }), [-0.03, -0.27, 0]);
    add(um, cone(0.07, 0.5, 14), mat(0xd22a3a, { rough: 0.55 }), [-0.03, -0.45, 0], [Math.PI, 0, 0], [1, 1, 0.8]);
    const bag = new THREE.Group(); bag.position.set(hx(4) - 0.0, 1.77, 0.1); g.add(bag); bag.visible = false;
  }
  const sc = new THREE.Group(); sc.position.set(hx(3), 1.77, 0.1); g.add(sc);
  add(sc, tor(0.05, 0.03, 8, 14), mat(o.day ? 0xf0b830 : 0x6a2024, { rough: 1 }), [0, 0, 0], [0, Math.PI / 2, 0]); add(sc, cap(0.04, 0.5, 4, 10), mat(o.day ? 0xf0b830 : 0x6a2024, { rough: 1 }), [0.0, -0.3, 0.02], [0.08, 0, 0], [1, 1, 0.45]); add(sc, cap(0.04, 0.38, 4, 10), mat(o.day ? 0xe8a020 : 0x5a181c, { rough: 1 }), [0.05, -0.24, -0.02], [-0.06, 0, 0.08], [1, 1, 0.45]);
  for (let i = 0; i < 5; i++) add(sc, rbox(0.075, 0.015, 0.02, 0.005), mat(o.day ? 0xffffff : 0x2a1a18, { rough: 1 }), [0.005, -0.12 - i * 0.1, 0.05], [0.08, 0, 0.0]);
  const cp = new THREE.Group(); cp.position.set(hx(0), 1.77, 0.09); g.add(cp);
  add(cp, sph(0.1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(o.day ? 0x3a78c0 : 0x3a4a6a, { rough: 1 }), [0, -0.12, 0.0], [0.3, 0, 0], [1, 0.9, 1]); add(cp, cyl(0.07, 0.07, 0.012, 16, 1, false, 0, Math.PI), mat(0x2a3a5a, { rough: 0.8 }), [0, -0.095, 0.1], [0.2, 0, 0], [1, 1, 0.8]);
  const kyG = new THREE.Group(); kyG.position.set(hx(4), 1.77, 0.1); g.add(kyG);
  add(kyG, tor(0.02, 0.003, 6, 14), brass, [0, -0.02, 0], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 3; i++) add(kyG, rbox(0.025, 0.06, 0.004, 0.002), brass, [(i - 1) * 0.01, -0.08, 0.002 * i], [0, 0, (i - 1) * 0.25]);
  // the empty hook (2): small boots rail below, left bare
  const upd = (t) => {
    const a = 0.014 * sway, w1 = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.4;
    pivot.rotation.set(Math.sin(t * 0.7 + 0.5) * a * 0.5, 0, w1 * a);
    sc.rotation.z = Math.sin(t * 1.1 + 2) * 0.03 * sway; sc.rotation.x = Math.sin(t * 0.8) * 0.02 * sway;
    kyG.rotation.z = Math.sin(t * 1.6) * 0.06 * sway; cp.rotation.z = Math.sin(t * 0.7 + 1) * 0.012 * sway;
  };
  upd(0);
  g.userData = { update: upd, hooks, pivot };
  return g;
}

// ------------------------------------------------------------------------------------------------ claw scratches (decal)
// Four long gouges through paint into pale wood / plaster. Blood-free. Plane at z=+0.006 above whatever surface it is on.
export function clawScratches({ w = 0.5, h = 0.8, kind = 'wood', count = 4, seed = 2, paintColor = '#3d5a47', rawColor = '#d8bc90', angle = -0.12 } = {}) {
  const PX = 512, PY = Math.round(512 * h / w), r = rng(seed * 13 + 5);
  const cv = document.createElement('canvas'); cv.width = PX; cv.height = PY; const c = cv.getContext('2d');
  const bv = document.createElement('canvas'); bv.width = PX; bv.height = PY; const b = bv.getContext('2d');
  b.fillStyle = '#808080'; b.fillRect(0, 0, PX, PY);
  const raw = kind === 'wood' ? rawColor : '#e6e0d2';
  const gouge = (x0, y0, x1, y1, wmax, k) => {
    const N = 26, pts = [];
    for (let i = 0; i <= N; i++) { const s = i / N, bow = Math.sin(s * Math.PI) * wmax * 0.35 * k; pts.push([lerp(x0, x1, s) + bow + (r() - 0.5) * 1.2, lerp(y0, y1, s) + (r() - 0.5) * 1.5, Math.sin(Math.PI * Math.pow(s, 0.7)) * (0.35 + 0.65 * Math.sin(Math.PI * s) )]); }
    const ribbon = (scale, fill, ctx) => { ctx.beginPath(); pts.forEach((p, i) => { const nx = (pts[Math.min(N, i + 1)][0] - pts[Math.max(0, i - 1)][0]), ny = (pts[Math.min(N, i + 1)][1] - pts[Math.max(0, i - 1)][1]), L = Math.hypot(nx, ny) || 1; const wx = -ny / L * wmax * p[2] * scale, wy = nx / L * wmax * p[2] * scale; i ? ctx.lineTo(p[0] + wx, p[1] + wy) : ctx.moveTo(p[0] + wx, p[1] + wy); });
      for (let i = N; i >= 0; i--) { const p = pts[i]; const nx = (pts[Math.min(N, i + 1)][0] - pts[Math.max(0, i - 1)][0]), ny = (pts[Math.min(N, i + 1)][1] - pts[Math.max(0, i - 1)][1]), L = Math.hypot(nx, ny) || 1; ctx.lineTo(p[0] + ny / L * wmax * p[2] * scale, p[1] - nx / L * wmax * p[2] * scale); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    ribbon(2.0, 'rgba(20,24,18,0.45)', c);                // torn paint edge / shadow
    ribbon(1.35, raw, c);                                    // raw wood
    ribbon(0.5, '#6a4a2a', c);                                // groove
    ribbon(2.2, '#9a9a9a', b); ribbon(1.0, '#202020', b);   // bump: lips raised, groove deep
    // splinters
    for (let i = 0; i < 9; i++) { const p = pts[Math.floor(r() * N)]; c.strokeStyle = raw; c.lineWidth = 1 + r(); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + (r() - 0.5) * 16, p[1] + (r() - 0.5) * 9); c.stroke(); }
    for (let i = 0; i < 7; i++) { const p = pts[Math.floor(r() * N)]; c.fillStyle = paintColor; c.fillRect(p[0] + (r() - 0.5) * 24, p[1] + (r() - 0.5) * 10, 2 + r() * 3, 1 + r() * 2); }
  };
  const gx = PX * 0.18, step = PX * 0.64 / (count - 1 || 1);
  for (let i = 0; i < count; i++) {
    const x0 = gx + i * step + (r() - 0.5) * 8, y0 = PY * (0.08 + r() * 0.06), len = PY * (0.74 + r() * 0.14);
    gouge(x0, y0, x0 + Math.tan(angle) * len + (r() - 0.5) * 14, y0 + len, 8 + r() * 3, i % 2 ? -1 : 1);
  }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.5, transparent: true, alphaTest: 0.02, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }));
  m.position.z = 0.006; m.renderOrder = 2; m.receiveShadow = true;
  const gp = new THREE.Group(); gp.add(m); return gp;
}
