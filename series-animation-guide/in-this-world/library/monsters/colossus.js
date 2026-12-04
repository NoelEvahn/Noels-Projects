// THE COLOSSUS: ~30 m stone golem made of the town's dead. Blocky R6 build of stacked mossStone slabs with ember light leaking
// through the seams, human faces pressed into the stone (the head wears a dad's face), ruined walls / grave markers / a front door fused in.
//
//   const c = makeColossus({ seed, faces: 24, detail: 'high'|'low', moss: true, dad: true });
//   c.root, c.parts { root, hips, torso, head, jaw, armL, armR, foreL, foreR, handL, handR, legL, legR, shinL, shinR, footL, footR, eyes },
//   c.pose(p), c.update(t), c.heightM (=30)
//   joints in p (radians, all default 0): bob lean twist roll | hx (head pitch, + = look down) hy hz jaw | aLf aLs aLe aLr (shoulder forward, side, elbow, forearm roll) aR*
//   | lLf lLs lLk lLa (hip forward, side, knee, extra ankle) lR* | fl (foot-level 0..1, default 1) | cL cR (finger curl 0..1) | plant (default true: feet/knees land on y=0)
//   Faces +Z, feet at y=0, 1 unit = 1 m. update(t) = ember pulse, eye flicker, moss sway (closed form, no state).
import * as THREE from 'three';
import { surface, furShells, eyeMat, halo, noise2, fbm } from '../shaders.js';
import { rng, mat, canvasTex, clamp, smooth } from '/lib/util.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;

// ------------------------------------------------------------------ geometry helpers
// Bevelled, roughened block. UVs are world-metre triplanar (S metres per texture tile) so every slab has the same texel density.
function blockGeo(w, h, d, o = {}) {
  const step = o.step ?? 0.5, seg = (L) => clamp(Math.round(L / step), 1, 22);
  const g = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const r = Math.max(1e-3, Math.min(o.r ?? Math.min(w, h, d) * 0.07, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, S = o.S ?? 4, ou = o.ou ?? 0, ov = o.ov ?? 0;
  const amp = o.amp ?? 0, f = o.freq ?? 0.35, sd = o.seed ?? 1;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i));
    if (ax > 0.5) uv.setXY(i, z / S + ou, y / S + ov); else if (ay > 0.5) uv.setXY(i, x / S + ou, z / S + ov); else uv.setXY(i, x / S + ou, y / S + ov);
    const cx = clamp(x, -hx, hx), cy = clamp(y, -hy, hy), cz = clamp(z, -hz, hz);
    const dx = x - cx, dy = y - cy, dz = z - cz, L = Math.hypot(dx, dy, dz);
    if (L > 1e-6) { const k = r / L; x = cx + dx * k; y = cy + dy * k; z = cz + dz * k; }
    if (amp) {
      x += (fbm(x * f + y * f * 0.3, z * f, sd, 3) - 0.5) * 2 * amp;
      y += (fbm(y * f + z * f * 0.3, x * f + 9, sd + 3, 3) - 0.5) * 2 * amp * 0.7;
      z += (fbm(z * f + x * f * 0.3, y * f + 5, sd + 6, 3) - 0.5) * 2 * amp;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function crackTex(seed, density) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const r = rng(seed), lines = [];
    const branch = (x, y, a, len, wd, depth) => {
      const pts = [[x, y]];
      for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.8; x += cos(a) * 10; y += sin(a) * 10; pts.push([x, y]); if (r() < 0.045 && depth < 3) branch(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.9), (len * 0.55) | 0, wd * 0.65, depth + 1); }
      lines.push({ pts, wd });
    };
    for (let k = 0; k < 5 * density; k++) branch(r() * w, r() * h, r() * 6.28, 28 + ((r() * 30) | 0), 3.6, 0);
    const passes = [['rgba(190,40,0,0.35)', 3.0, 9], ['#ff8a24', 1, 0], ['#ffe6a0', 0.35, 0]];
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [col, k, blur] of passes) {
      g.strokeStyle = col; g.shadowColor = '#ff5010'; g.shadowBlur = blur;
      for (const ln of lines) for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
        g.lineWidth = ln.wd * k; g.beginPath(); ln.pts.forEach((p, i) => (i ? g.lineTo(p[0] + ox, p[1] + oy) : g.moveTo(p[0] + ox, p[1] + oy))); g.stroke();
      }
    }
  }, { repeat: [1, 1] });
}

let _M = null;
function materials(low) {
  if (_M && _M.low === low) return _M;
  const sz = low ? 256 : 512;
  const glowClone = (base, tex, k) => { const m = base.clone(); m.color = new THREE.Color(0x8d9096); m.emissiveMap = tex; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = k; return m; };
  const mossBase = surface('mossStone', { size: sz, seed: 5, dark: 0x4a4642, color: 0xa39e92, moss: 0x5a7a30 }), stoneBase = surface('stone', { size: sz, seed: 9, dark: 0x4a4642, color: 0xa39e92 });
  const M = { low,
    moss: glowClone(mossBase, crackTex(3, 0.5), 1.1),
    mossHot: glowClone(mossBase, crackTex(8, 1.0), 1.3),
    stone: glowClone(stoneBase, crackTex(5, 0.6), 1.2),
    face: surface('concrete', { size: 256, seed: 12, color: 0xb8b6b0, dark: 0x76746e, repeat: [1, 1] }),
    grave: surface('stone', { size: 256, seed: 31, color: 0xb0aca0, dark: 0x58544c }),
    brick: surface('brick', { size: 256, seed: 4, repeat: [2, 2], normal: 1.5 }), plaster: surface('plaster', { size: 256, repeat: [2, 2] }),
    wood: surface('wood', { size: 256, repeat: [1, 2], color: 0x5a3a22 }), rust: surface('rust', { size: 256, repeat: [2, 2] }), brass: surface('brass', { size: 128 }),
    dark: mat(0x050403, { rough: 1 }),
    core: new THREE.MeshStandardMaterial({ color: 0x1a0600, emissive: 0xff5a14, emissiveIntensity: 0.4, roughness: 0.6 }),
    ember: eyeMat(0xff7a22, 3.2), mouthGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a14).multiplyScalar(1.1), toneMapped: false }),
    moss2: mat(0x2c4220, { rough: 1 }),
  };
  _M = M; return M;
}

// stack of slabs filling x in +-w/2, z in +-d/2 and y0..y1, ember core showing through the seams
function slabStack(parent, M, o) {
  const r = rng(o.seed), n = o.n, y0 = Math.min(o.y0, o.y1), tot = Math.abs(o.y1 - o.y0), gap = o.gap ?? 0.14, out = [];
  const th = Array.from({ length: n }, () => 0.7 + r() * 0.8); const gapOf = () => (r() < 0.45 ? 0.04 : gap), sum = th.reduce((a, b) => a + b, 0);
  const core = new THREE.Mesh(new THREE.BoxGeometry(o.w * 0.86, tot - 0.35, o.d * 0.86), M.core); core.position.set(o.x ?? 0, y0 + tot / 2 - 0.02, o.z ?? 0); parent.add(core);
  let y = y0;
  for (let i = 0; i < n; i++) {
    const hh = th[i] / sum * tot, sh = Math.max(0.4, hh - gapOf()), sw = o.w * (0.96 + r() * 0.08), sd = o.d * (0.96 + r() * 0.08);
    const mt = r() < 0.2 ? M.mossHot : r() < 0.35 ? M.stone : M.moss;
    const m = new THREE.Mesh(blockGeo(sw, sh, sd, { step: o.step ?? 0.55, amp: o.amp ?? Math.min(sw, sd) * 0.025, r: Math.min(sw, sd) * 0.05, seed: o.seed * 13 + i, S: 6, ou: r() * 4, ov: r() * 4, freq: 0.3 }), mt);
    m.position.set((o.x ?? 0) + (r() - 0.5) * o.w * 0.06, y + hh / 2, (o.z ?? 0) + (r() - 0.5) * o.d * 0.05); m.rotation.y = (r() - 0.5) * 0.07;
    m.castShadow = m.receiveShadow = true; parent.add(m); out.push({ m, w: sw, h: sh, d: sd });
    y += hh;
  }
  return out;
}

function mossPatch(parent, M, x, y, z, sx, sz, seed, detail) {
  const g = new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI / 2); g.scale(sx, 0.55, sz);
  // displace along normals but keep the seam closed (hemisphere) by using a position-only offset
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (fbm(p.getX(i) * 0.9, p.getZ(i) * 0.9, seed, 3) - 0.5) * 0.5; p.setY(i, p.getY(i) * (1 + k) + (p.getY(i) > 0.01 ? k * 0.2 : 0)); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.moss2); m.position.set(x, y, z); m.rotation.y = seed; parent.add(m);
  const sh = furShells(m, { layers: detail === 'low' ? 4 : 8, length: 0.32, color: 0x101a0a, tip: 0x4d6a26, density: 26, wind: 0.05 });
  parent.add(sh); return sh;
}

function tombstone(M, w, h, d, text, seed) {
  const g = new THREE.Group(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(rx, ry, rz); mm.castShadow = mm.receiveShadow = true; g.add(mm); return mm; };
  add(blockGeo(w, h, d, { step: 0.4, amp: w * 0.012, r: d * 0.18, seed, S: 3 }), M.grave, 0, h / 2, 0);
  const arch = new THREE.CylinderGeometry(w / 2, w / 2, d, 20, 1); arch.rotateX(PI / 2); add(arch, M.grave, 0, h, 0);
  const tex = canvasTex(256, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(15,12,10,0.8)'; c.textAlign = 'center'; c.font = 'bold 46px serif'; c.fillText(text[0], W / 2, 70); c.font = '30px serif'; text.slice(1).forEach((t, i) => c.fillText(t, W / 2, 120 + i * 38)); });
  const plane = add(new THREE.PlaneGeometry(w * 0.8, w * 0.8), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }), 0, h * 0.62, d / 2 + 0.03);
  return g;
}
function cross(M, h, seed) {
  const g = new THREE.Group(), add = (geo, x, y) => { const mm = new THREE.Mesh(geo, M.grave); mm.position.set(x, y, 0); mm.castShadow = mm.receiveShadow = true; g.add(mm); };
  add(blockGeo(h * 0.16, h, h * 0.16, { step: 0.4, amp: h * 0.008, seed, S: 3, r: h * 0.02 }), 0, h / 2); add(blockGeo(h * 0.55, h * 0.15, h * 0.16, { step: 0.4, amp: h * 0.008, seed: seed + 1, S: 3, r: h * 0.02 }), 0, h * 0.7);
  return g;
}
function wallChunk(M, w, h, d, seed) {
  const g = new THREE.Group(), r = rng(seed), add = (geo, m, x, y, z, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(0, ry, rz); mm.castShadow = mm.receiveShadow = true; g.add(mm); return mm; };
  add(blockGeo(w, h, d, { step: 0.5, amp: 0.05, r: 0.08, seed, S: 4 }), M.brick, 0, h / 2, 0);
  add(blockGeo(w * 0.28, h * 0.32, d * 0.5, { step: 0.4, r: 0.03, seed }), M.dark, -w * 0.12, h * 0.55, d * 0.3);                      // window hole
  add(blockGeo(w * 0.34, h * 0.06, d * 0.7, { step: 0.4, r: 0.02, seed }), M.wood, -w * 0.12, h * 0.37, d * 0.4);                     // sill
  for (let i = 0; i < 4; i++) add(blockGeo(w * (0.15 + r() * 0.12), h * (0.07 + r() * 0.07), d * 0.95, { step: 0.4, r: 0.04, seed: seed + i }), M.brick, (r() - 0.5) * w * 0.8, h + 0.1 + r() * 0.2, 0, (r() - 0.5) * 0.2, (r() - 0.5) * 0.3); // broken top
  return g;
}

// A face pressed into the stone (organic relief, ellipsoids). s = plate width (m). kinds: scream grin blank weep
function stoneFace(M, s, kind, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const ell = (rx, ry, rz, x, y, z, m, rot = 0, tilt = 0) => { const geo = new THREE.SphereGeometry(1, 18, 12); geo.scale(rx * s, ry * s, rz * s); const mm = new THREE.Mesh(geo, m); mm.position.set(x * s, y * s, z * s); mm.rotation.set(tilt, 0, rot); mm.castShadow = mm.receiveShadow = true; g.add(mm); return mm; };
  ell(0.5, 0.62, 0.13, 0, 0, 0, M.face);
  for (const sx of [-1, 1]) ell(0.13, 0.08, 0.06, sx * 0.27, -0.12, 0.09, M.face);                                  // cheeks
  ell(0.2, 0.09, 0.09, 0, -0.5, 0.08, M.face);                                                                     // chin
  const eyeH = kind === 'scream' ? 0.1 : 0.065, eyeY = 0.1;
  for (const sx of [-1, 1]) {
    ell(0.16, 0.075, 0.1, sx * 0.2, 0.21, 0.1, M.face, kind === 'weep' ? -sx * 0.2 : sx * 0.12);                    // brow ridge
    ell(0.12, eyeH, 0.05, sx * 0.2, eyeY, 0.115, M.dark);                                                            // socket
    if (kind !== 'scream') ell(0.13, 0.04, 0.055, sx * 0.2, eyeY + 0.035, 0.125, M.face, 0);                          // heavy lid
    if (kind === 'blank') ell(0.12, 0.012, 0.01, sx * 0.2, eyeY - 0.005, 0.15, M.dark);
    if (kind === 'weep') ell(0.018, 0.2, 0.02, sx * 0.2, -0.08, 0.13, M.dark);
    if (kind === 'scream') ell(0.04, 0.04, 0.03, sx * 0.2, eyeY, 0.14, M.ember);
  }
  ell(0.075, 0.2, 0.08, 0, -0.04, 0.14, M.face);                                                                    // nose
  ell(0.1, 0.05, 0.07, 0, -0.17, 0.16, M.face);
  if (kind === 'scream') { ell(0.15, 0.2, 0.05, 0, -0.33, 0.105, M.dark); ell(0.1, 0.14, 0.03, 0, -0.34, 0.115, M.ember); }
  else if (kind === 'grin') { ell(0.28, 0.07, 0.05, 0, -0.32, 0.11, M.dark, 0); for (let i = 0; i < 7; i++) ell(0.022, 0.035, 0.02, -0.18 + i * 0.06, -0.31, 0.135, M.face); ell(0.24, 0.012, 0.01, 0, -0.325, 0.14, M.ember); }
  else if (kind === 'weep') ell(0.07, 0.1, 0.05, 0, -0.34, 0.11, M.dark);
  else ell(0.17, 0.018, 0.04, 0, -0.34, 0.11, M.dark);
  return g;
}

// ------------------------------------------------------------------ the monster
export function makeColossus(opts = {}) {
  const o = { seed: 21, faces: 24, detail: 'high', moss: true, dad: true, ...opts };
  const low = o.detail === 'low', M = materials(low), r = rng(o.seed), step = low ? 0.9 : 0.55;
  const root = new THREE.Group(); root.name = 'colossus';
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const put = (parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.rotation.set(rx, ry, rz); mm.castShadow = mm.receiveShadow = true; parent.add(mm); return mm; };
  const shells = [], sites = [], ground = [], eyes = [], P = {};
  const stack = (parent, spec) => slabStack(parent, M, { step, ...spec });
  const moss = (parent, slab, n, seed) => { if (!o.moss) return; const rr = rng(seed); for (let i = 0; i < n; i++) shells.push(mossPatch(parent, M, slab.m.position.x + (rr() - 0.5) * slab.w * 0.5, slab.m.position.y + slab.h / 2 - 0.15, slab.m.position.z - slab.d * 0.12 + (rr() - 0.5) * slab.d * 0.4, slab.w * (0.22 + rr() * 0.2), slab.d * (0.22 + rr() * 0.2), seed + i, o.detail)); };

  // pelvis
  stack(root, { w: 9.6, d: 5.8, y0: 11.0, y1: 13.1, n: 2, seed: 100, amp: 0.1 });
  P.root = root; P.hips = root;
  // ---- legs
  const L = {};
  for (const [key, s] of [['L', 1], ['R', -1]]) {
    const leg = grp(root, s * 2.7, 12.2, 0), shin = grp(leg, 0, -5.9, 0), foot = grp(shin, 0, -5.4, 0);
    const th = stack(leg, { w: 4.6, d: 4.8, y0: -5.9, y1: 0.3, n: 4, seed: 110 + s });
    const sh = stack(shin, { w: 4.2, d: 4.4, y0: -5.4, y1: 0.4, n: 4, seed: 120 + s });
    put(foot, blockGeo(4.6, 0.9, 7.2, { step, amp: 0.1, r: 0.2, seed: 130 + s }), M.stone, 0, -0.45, 1.3);
    for (let i = 0; i < 3; i++) put(foot, blockGeo(1.35, 0.85, 1.7, { step: 0.6, amp: 0.05, r: 0.15, seed: 140 + i }), M.moss, (i - 1) * 1.5, -0.45, 5.1);
    put(shin, blockGeo(3.4, 1.6, 1.0, { step, amp: 0.05, r: 0.2, seed: 150 + s }), M.stone, 0, -0.2, 2.5);                                // knee cap
    moss(leg, th[3], 2, 160 + s); moss(shin, sh[3], 1, 165 + s); moss(foot, { m: { position: new THREE.Vector3(0, -0.45, 1.3) }, w: 4.6, h: 0.9, d: 7.2 }, 2, 170 + s);
    for (const x of [-2.2, 2.2]) { ground.push([foot, new THREE.Vector3(x, -0.9, 4.95)], [foot, new THREE.Vector3(x, -0.9, -2.2)]); }
    ground.push([shin, new THREE.Vector3(0, -0.5, 2.9)], [shin, new THREE.Vector3(0, -5.0, 2.9)]);
    L[key] = { leg, shin, foot, s };
    sites.push({ p: leg, x: 0, y: -2.9, z: 2.55, w: 3.4, h: 4, n: 2 }, { p: shin, x: 0, y: -2.6, z: 2.35, w: 3, h: 3.6, n: 1 });
  }
  // ---- torso
  const torso = grp(root, 0, 12.6, 0);
  const tslabs = stack(torso, { w: 10.8, d: 6.4, y0: 0.4, y1: 9.6, n: 5, seed: 200, amp: 0.16 });
  stack(torso, { w: 4.8, d: 4.8, y0: 8.8, y1: 11.4, n: 2, seed: 205 });                                                                        // neck
  const traps = [];
  for (const s of [1, -1]) traps.push(stack(torso, { w: 3.4, d: 4.6, y0: 8.5, y1: 10.3, n: 2, x: s * 4.7, seed: 210 + s, amp: 0.1 }));
  tslabs.forEach((sl, i) => moss(torso, sl, i === 4 ? 1 : (i % 2), 220 + i)); traps.forEach((t, i) => moss(torso, t[1], 2, 230 + i));
  // ---- arms
  const A = {};
  for (const [key, s] of [['L', 1], ['R', -1]]) {
    const arm = grp(torso, s * 7.4, 8.6, 0), fore = grp(arm, 0, -6.0, 0), hand = grp(fore, 0, -6.0, 0);
    const ua = stack(arm, { w: 3.9, d: 3.9, y0: -6.0, y1: 1.2, n: 3, seed: 240 + s }), fa = stack(fore, { w: 3.6, d: 3.7, y0: -6.0, y1: 0.5, n: 3, seed: 250 + s });
    moss(arm, ua[2], 2, 260 + s); moss(fore, fa[2], 1, 265 + s);
    put(hand, blockGeo(3.4, 2.6, 2.4, { step, amp: 0.06, r: 0.25, seed: 270 + s }), M.stone, 0, -1.3, 0);
    const fing = [], fg = grp(hand, 0, -2.5, 0);
    for (let i = 0; i < 4; i++) {
      const x = -1.2 + i * 0.8, lenK = [0.95, 1.1, 1.05, 0.85][i], pr = grp(fg, x, 0, 0), di = grp(pr, 0, -1.7 * lenK, 0);
      put(pr, blockGeo(0.74, 1.7 * lenK, 0.95, { step: 0.6, r: 0.15, seed: 280 + i, amp: 0.02 }), M.moss, 0, -0.85 * lenK, 0); put(di, blockGeo(0.68, 1.5 * lenK, 0.85, { step: 0.6, r: 0.15, seed: 290 + i, amp: 0.02 }), M.stone, 0, -0.75 * lenK, 0);
      fing.push([pr, di]);
    }
    const tp = grp(hand, -s * 1.9, -0.7, 0.4), td = grp(tp, 0, -1.7, 0); tp.rotation.z = s * 0.5;
    put(tp, blockGeo(0.95, 1.7, 1.0, { step: 0.6, r: 0.15, seed: 300 }), M.moss, 0, -0.85, 0); put(td, blockGeo(0.85, 1.5, 0.9, { step: 0.6, r: 0.15, seed: 301 }), M.stone, 0, -0.75, 0);
    fing.push([tp, td]);
    A[key] = { arm, fore, hand, fing, s };
    sites.push({ p: arm, x: s * 0.3, y: -3, z: 2.0, w: 3, h: 4, n: 1 }, { p: fore, x: 0, y: -3, z: 1.9, w: 2.8, h: 4, n: 1 });
  }
  // ---- head (+ jaw)
  const neck = grp(torso, 0, 11.0, 0), head = neck, jaw = grp(neck, 0, 1.9, -2.2);
  const hs = stack(neck, { w: 6.4, d: 6.2, y0: 1.9, y1: 5.8, n: 2, seed: 310, amp: 0.12, gap: 0.0 });
  stack(jaw, { w: 5.6, d: 5.8, y0: -2.2, y1: 0, n: 1, seed: 320, x: 0, z: 2.2, gap: 0, amp: 0.1 });
  moss(neck, hs[1], 3, 330);
  // dad face: hair, brows, sunken ember eyes, nose, moustache, beard
  const F = M.face, headPut = (g, w, h, d, x, y, z, m = F, rz = 0, rad = 0.12) => put(g, blockGeo(w, h, d, { step: 0.4, amp: 0.03, r: rad, seed: (x * 7 + y * 3 + z) | 0, S: 3 }), m, x, y, z, 0, 0, rz);
  put(neck, blockGeo(6.7, 1.1, 6.5, { step, amp: 0.1, r: 0.3, seed: 340 }), M.stone, 0, 5.75, 0);                                                      // hair cap
  for (let i = 0; i < 6; i++) headPut(neck, 1.05, 0.9 + r() * 0.5, 0.7, -2.6 + i * 1.04, 4.85 - r() * 0.2, 3.15, M.stone, (r() - 0.5) * 0.2, 0.1);     // fringe
  for (const s of [1, -1]) {
    headPut(neck, 1.9, 0.5, 0.7, s * 1.5, 4.55, 3.25, F, -s * 0.17, 0.15);                                                                             // worried brows
    headPut(neck, 1.7, 0.95, 0.5, s * 1.5, 3.95, 3.18, M.dark, 0, 0.1);                                                                              // eye socket
    headPut(neck, 1.75, 0.38, 0.6, s * 1.5, 4.3, 3.3, F, -s * 0.1, 0.1);                                                                              // heavy lid
    const eye = put(neck, new THREE.BoxGeometry(1.15, 0.13, 0.1), M.ember, s * 1.5, 3.82, 3.42); eyes.push(eye);
    const h = halo(0xff7a28, 3.0, 0.9); h.position.set(s * 1.5, 3.82, 3.65); neck.add(h); eyes.push(h);
    headPut(neck, 0.9, 1.5, 1.0, s * 3.25, 3.3, 0, F, 0, 0.2);                                                                                         // ears
  }
  headPut(neck, 1.05, 2.1, 1.1, 0, 3.0, 3.4, F, 0, 0.2); headPut(neck, 1.4, 0.45, 0.9, 0, 2.1, 3.6, F, 0, 0.15);                                      // nose
  headPut(neck, 3.3, 0.55, 0.7, 0, 2.25, 3.35, F, 0, 0.15); for (const s of [1, -1]) headPut(neck, 0.5, 1.0, 0.5, s * 1.75, 2.0, 3.35, F, s * 0.1, 0.1);  // moustache
  for (let i = 0; i < 4; i++) headPut(jaw, 5.2, 0.62, 0.55, 0, -0.35 - i * 0.55, 5.15 - Math.abs(i - 1.5) * 0.03, F, 0, 0.1);                           // beard rows (jaw-local)
  headPut(jaw, 2.6, 1.0, 0.8, 0, -2.2, 5.2, F, 0, 0.2);
  for (let i = -5; i <= 5; i++) put(jaw, new THREE.BoxGeometry(0.1, 1.9, 0.1), M.dark, i * 0.48, -1.1, 5.5);
  // mouth interior glow + blunt teeth (hidden while the jaw is shut)
  const gl1 = put(neck, new THREE.PlaneGeometry(4.8, 5.0), M.mouthGlow, 0, 1.88, 0.0, PI / 2); const gl2 = put(jaw, new THREE.PlaneGeometry(4.8, 5.0), M.mouthGlow, 0, 0.02, 2.2, -PI / 2);
  const toothG = new THREE.BoxGeometry(0.5, 0.9, 0.5);
  const teethU = new THREE.InstancedMesh(toothG, M.face, 11), teethL = new THREE.InstancedMesh(toothG, M.face, 11), Mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 11; i++) {
    const x = -2.5 + i * 0.5; e.set(0, 0, (r() - 0.5) * 0.15); q.setFromEuler(e);
    Mx.compose(new THREE.Vector3(x, 0.35 + r() * 0.1, 4.4 - Math.abs(x) * 0.12), q, new THREE.Vector3(1, 0.8 + r() * 0.5, 1)); teethL.setMatrixAt(i, Mx);
    Mx.compose(new THREE.Vector3(x + 0.25, 1.9 - 0.35 - r() * 0.1, 2.2 - Math.abs(x) * 0.12), q, new THREE.Vector3(1, 0.8 + r() * 0.5, 1)); teethU.setMatrixAt(i, Mx);
  }
  jaw.add(teethL); neck.add(teethU); teethL.position.z = 0; teethU.position.z = 0; teethL.castShadow = teethU.castShadow = true;
  ground.push();

  // ---- fused-in ruins: wall pieces, grave markers, a door, a fence
  const gv = (text, w, h, d, seed) => tombstone(M, w, h, d, text, seed);
  const fuse = (parent, g, x, y, z, rx, ry, rz) => { g.position.set(x, y, z); g.rotation.set(rx, ry, rz); parent.add(g); return g; };
  fuse(torso, wallChunk(M, 5.2, 4.6, 1.3, 400), -2.6, 5.2, -3.1, 0, PI + 0.1, 0.06); fuse(torso, wallChunk(M, 3.2, 3.2, 1.0, 401), 3.1, 2.2, -3.0, 0, PI - 0.2, -0.2);
  for (let i = 0; i < 3; i++) fuse(torso, gv(['R.I.P', 'BELOVED', '19' + (60 + i * 7)], 1.7, 2.8, 0.55, 410 + i), 4.5 + i * 1.3, 11.0 + i * 0.4, -0.6 + i * 0.7, -0.1 * i, 0.3, -0.45 - i * 0.28);
  fuse(torso, cross(M, 4.2, 420), -4.6, 11.5, 0.5, 0.1, 0.4, 0.28); fuse(torso, cross(M, 3.0, 421), 5.6, 4.0, -1.4, 0, 0.6, -1.2);
  fuse(neck, gv(['HERE', 'LIES', 'ALL OF US'], 2.0, 3.0, 0.6, 430), 1.8, 6.1, -1.8, -0.2, 0.2, -0.25); fuse(neck, cross(M, 3.2, 431), -2.3, 6.3, -0.8, -0.1, 0.3, 0.3);
  for (const s of [1, -1]) fuse(L[s > 0 ? 'L' : 'R'].leg, gv(['IN', 'MEMORY'], 1.9, 3.0, 0.5, 440 + s), s * 1.2, -4.6, -2.5, 0.2, 0.2 * s, s * 0.9);
  { const door = new THREE.Group(); put(door, blockGeo(2.4, 4.2, 0.35, { step: 0.4, r: 0.05, seed: 450 }), M.wood, 0, 2.1, 0); put(door, new THREE.SphereGeometry(0.2, 12, 8), M.brass, 0.8, 2.0, 0.28); put(door, blockGeo(2.0, 0.3, 0.12, { step: 0.5, r: 0.03 }), M.brass, 0, 3.4, 0.2);
    fuse(L.L.leg, door, -0.2, -4.7, 2.15, 0, 0.18, 0.05); }
  { const chim = new THREE.Group(); put(chim, blockGeo(1.5, 4.5, 1.5, { step: 0.5, r: 0.06, seed: 460, amp: 0.04 }), M.brick, 0, 2.25, 0); put(chim, blockGeo(1.9, 0.5, 1.9, { step: 0.5, r: 0.06 }), M.brick, 0, 4.6, 0); fuse(A.R.arm, chim, -0.6, 0.8, -1.2, 0.08, 0.4, 0.55); }
  { const fence = new THREE.Group(), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 3.2, 0.16), M.rust, 16);
    for (let i = 0; i < 16; i++) { Mx.compose(new THREE.Vector3(i * 0.55, 1.6 + sin(i) * 0.1, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (r() - 0.5) * 0.12)), new THREE.Vector3(1, 0.85 + r() * 0.3, 1)); bars.setMatrixAt(i, Mx); }
    fence.add(bars); put(fence, new THREE.BoxGeometry(8.6, 0.16, 0.18), M.rust, 4.1, 2.4, 0); put(fence, new THREE.BoxGeometry(8.6, 0.16, 0.18), M.rust, 4.1, 0.8, 0); fuse(torso, fence, 4.3, 3.0, -3.6, 0, PI, 0.15); }

  // ---- faces of the dead pressed into the stone
  { const kinds = ['scream', 'weep', 'blank', 'grin', 'scream', 'blank', 'weep'], list = [];
    for (const x of [-3.5, 0, 3.5]) for (const y of [2.3, 5.3, 8.3]) list.push({ p: torso, x: x + (r() - 0.5) * 0.5, y: y + (r() - 0.5) * 0.6, z: 3.35, s: 2.3 + r() * 0.9, ry: 0 });
    for (const sd of [1, -1]) for (const [y, z] of [[3.5, -1.2], [7.2, 1.2]]) list.push({ p: torso, x: sd * 5.62, y, z, s: 2.2 + r(), ry: sd * PI / 2 });
    for (const k of ['L', 'R']) { list.push({ p: L[k].leg, x: 0, y: -2.9, z: 2.5, s: 2.6, ry: 0 }, { p: L[k].shin, x: 0, y: -2.7, z: 2.3, s: 2.4, ry: 0 }, { p: A[k].arm, x: A[k].s * 2.0, y: -3.2, z: 0, s: 2.4, ry: A[k].s * PI / 2 }, { p: A[k].fore, x: 0, y: -3.3, z: 1.9, s: 2.3, ry: 0 }); }
    list.push({ p: torso, x: -2.5, y: 5, z: -3.25, s: 2.6, ry: PI }, { p: torso, x: 3, y: 7.5, z: -3.25, s: 2.2, ry: PI });
    list.slice(0, o.faces).forEach((f, i) => { const fc = stoneFace(M, f.s, kinds[(r() * kinds.length) | 0], 500 + i);
      fc.position.set(f.x, f.y, f.z + f.s * 0.02); fc.rotation.y = f.ry; fc.rotation.z = (r() < 0.1 ? PI : 0) + (r() - 0.5) * 0.45; f.p.add(fc); });
  }

  // ---- ember-lit seam glow bookkeeping, plus ambient fused details
  const emberLights = [];
  if (!low) for (const [par, x, y, z, k] of [[torso, 0, 6, 10, 70], [neck, 0, 3, 9, 50]]) { const pl = new THREE.PointLight(0xff9050, k, 20, 2); pl.position.set(x, y, z); par.add(pl); emberLights.push([pl, k]); }
  root.userData.heightM = 30;
  const glowMats = [[M.moss, 1.1, 0], [M.mossHot, 1.3, 1.7], [M.stone, 1.2, 3.1], [M.core, 0.4, 0.9]];
  Object.assign(P, { torso, head, jaw, armL: A.L.arm, armR: A.R.arm, foreL: A.L.fore, foreR: A.R.fore, handL: A.L.hand, handR: A.R.hand, legL: L.L.leg, legR: L.R.leg, shinL: L.L.shin, shinR: L.R.shin, footL: L.L.foot, footR: L.R.foot, eyes });
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  const state = { p: {} };
  function pose(p = {}) {
    state.p = p; const g = (k) => p[k] ?? 0;
    torso.rotation.set(g('lean'), g('twist'), g('roll')); neck.rotation.set(g('hx'), g('hy'), g('hz')); jaw.rotation.x = g('jaw');
    for (const k of ['L', 'R']) {
      const a = A[k], l = L[k], s = a.s;
      a.arm.rotation.set(-g('a' + k + 'f'), 0, s * g('a' + k + 's')); a.fore.rotation.set(-g('a' + k + 'e'), g('a' + k + 'r') * s, 0);
      l.leg.rotation.set(-g('l' + k + 'f'), 0, s * g('l' + k + 's')); l.shin.rotation.x = g('l' + k + 'k');
      const fl = p.fl ?? 1; l.foot.rotation.x = (l.leg.rotation.x * -1 - l.shin.rotation.x) * fl * 1 + g('l' + k + 'a') - 0;
      const c = g('c' + k); a.fing.forEach(([pr, di], i) => { const th = i === 4; pr.rotation.x = -c * (th ? 0.9 : 1.25); di.rotation.x = -c * (th ? 0.9 : 1.45); });
    }
    root.position.y = 0;
    if (p.plant !== false) { root.updateMatrixWorld(true); let mn = 1e9; const v = new THREE.Vector3(); for (const [gr, pt] of ground) { v.copy(pt); gr.localToWorld(v); mn = Math.min(mn, v.y); } root.position.y = -mn; }
    root.position.y += g('bob');
  }
  function update(t) {
    for (const [m, k, ph] of glowMats) m.emissiveIntensity = k * (0.78 + 0.22 * sin(t * 1.3 + ph) + 0.1 * sin(t * 4.1 + ph * 2));
    M.ember.emissiveIntensity = 3.2 * (0.85 + 0.15 * sin(t * 2.3) + 0.08 * sin(t * 9.7)); M.mouthGlow.color.setRGB(1.1, 0.35 + 0.05 * sin(t * 1.9), 0.08);
    emberLights.forEach(([pl, k], i) => { pl.intensity = k * (0.8 + 0.2 * sin(t * 1.7 + i * 2) + 0.08 * sin(t * 7 + i)); });
    for (const s of shells) s.userData.update(t);
  }
  pose(COLOSSUS_POSES.idle(0)); update(0);
  return { root, parts: P, pose, update, heightM: 30, groundPoints: ground };
}

// ------------------------------------------------------------------ poses (closed-form in t)
const ss = (a, b, x) => smooth((x - a) / (b - a));
export const COLOSSUS_POSES = {
  idle: (t = 0) => ({ lean: 0.05 + 0.012 * sin(t * 0.9), hx: 0.12, hy: 0.14 * sin(t * 0.37), jaw: 0.05 + 0.02 * sin(t * 0.9 + 1), aLf: 0.04, aRf: 0.04, aLs: 0.15, aRs: 0.15, aLe: 0.18, aRe: 0.18, cL: 0.35, cR: 0.35, lLs: 0.05, lRs: 0.05, twist: 0.02 * sin(t * 0.5) }),
  walk: (t = 0) => { const k = 2.1, a = sin(t * k), b = sin(t * k + PI), kl = Math.max(0, cos(t * k)), kr = Math.max(0, -cos(t * k));
    return { lean: 0.1, twist: -a * 0.14, roll: a * 0.03, hx: 0.12, hy: a * 0.08, jaw: 0.12, lLf: a * 0.45, lRf: b * 0.45, lLk: kl * 0.85, lRk: kr * 0.85, lLs: 0.06, lRs: 0.06,
      aLf: b * 0.38, aRf: a * 0.38, aLe: 0.25 + kr * 0.2, aRe: 0.25 + kl * 0.2, aLs: 0.18, aRs: 0.18, cL: 0.4, cR: 0.4 }; },
  loom: (t = 0) => ({ lean: 0.5 + 0.02 * sin(t * 1.1), hx: 0.35, hy: 0.1 * sin(t * 0.6), jaw: 0.3 + 0.05 * sin(t * 1.4), aLf: 0.35, aRf: 0.32, aLs: 0.35, aRs: 0.35, aLe: 0.5, aRe: 0.5, cL: 0.55, cR: 0.55, lLf: 0.12, lRf: -0.08, lLs: 0.08, lRs: 0.08, twist: 0.05 * sin(t * 0.7) }),
  reach: (t = 0) => ({ lean: 0.42, hx: 0.25, hy: 0.0, jaw: 0.22, aRf: 1.5 + 0.06 * sin(t * 1.2), aRs: 0.12, aRe: 0.12, aRr: PI, cR: 0.05 + 0.04 * sin(t * 2), aLf: 0.7, aLs: 0.35, aLe: 0.5, aLr: 0, cL: 0.4, lLf: 0.35, lRf: -0.2, lLk: 0.35, lLs: 0.05, lRs: 0.05, twist: -0.22 }),
  grab: (t = 0) => { const u = (t % 3.6) / 3.6, down = ss(0, 0.35, u) * (1 - ss(0.62, 0.9, u)), close = ss(0.32, 0.5, u) * (1 - ss(0.9, 1.0, u)), up = ss(0.55, 0.85, u);
    return { lean: 0.35 + 0.5 * down, hx: 0.25, jaw: 0.2, aRf: 0.9 + 0.5 * down - 0.4 * up, aRs: 0.1, aRe: 0.35 - 0.2 * down + 0.7 * up, aRr: PI, cR: 0.05 + 0.95 * close, aLf: 0.5, aLs: 0.4, aLe: 0.4, cL: 0.4, lLf: 0.45 * down, lLk: 0.5 * down, lRf: -0.25 * down, lRk: 0.1 * down, twist: -0.2 }; },
  punch: (t = 0) => { const u = (t % 3.0) / 3.0, wind = ss(0, 0.28, u) * (1 - ss(0.3, 0.38, u)), hit = ss(0.28, 0.4, u) * (1 - ss(0.5, 0.85, u)), k = Math.max(wind, 0);
    return { lean: 0.15 - 0.1 * wind + 0.55 * hit, twist: 0.45 * wind - 0.55 * hit, hx: 0.15, jaw: 0.1 + 0.3 * hit, aRf: -0.9 * wind + 1.5 * hit, aRe: 1.5 * wind + 0.1 * hit, aRs: 0.2, cR: 0.9, aLf: 0.6 * wind + 0.2 * hit, aLe: 1.1, aLs: 0.3, cL: 0.8,
      lLf: 0.5 * hit, lLk: 0.5 * hit, lRf: -0.3 * hit, lRk: 0.2 * wind + 0.35 * hit, lLs: 0.06, lRs: 0.06 }; },
  kneel: (t = 0) => ({ lean: 0.28 + 0.01 * sin(t), hx: 0.35, jaw: 0.1, lRf: 1.45, lRk: 1.45, lLf: 0.05, lLk: 1.55, fl: 1, lLa: 0, aRf: 0.85, aRe: 0.6, aRs: 0.15, cR: 0.5, aLf: 0.55, aLe: 0.3, aLs: 0.25, cL: 0.5, lLs: 0.04, lRs: 0.04 }),
};
