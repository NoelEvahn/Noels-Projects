// THE REFLECTION  ("In this town, your reflection lags one second behind. One night his doesn't move.")
// The R6 hero as seen in a broken mirror: mirrored (left-right swapped), drained to a cold silvered grey, cracked glass shells over every
// box, glass shards standing out of the shoulders/head/hands, black glossy lens eyes, a smile that is too wide and never changes.
//
//   const m = makeReflection({ preset: R6_PRESETS.hero, lag: 1 }); scene.add(m.root);
//   m.follow((t) => R6_POSES.reach(t), 1);   // mirrors the real hero, one second late      (then call m.update(t) each frame)
//   m.pose(REFLECTION_POSES.still(t));        // or drive it directly: R6 pose format (see people/r6.js) + `smileK`
//
// Rig: { root, parts: { ...the R6 parts, glass[], shards[] }, pose(p), update(t), follow(fn, lag), heightM }   feet at y = 0, faces +Z (mirrored in X)
//   opts: { preset, mirror: true, lag: 1, tint: 0x9fb0c6, detail: 'high'|'low', seed, light: 1 (cold inner light gain) }
import * as THREE from 'three';
import { makeR6, R6_PRESETS, R6_POSES, R6_DIM } from '../people/r6.js';
import { rng } from '/lib/util.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const [HW, HH, HD] = R6_DIM.head;

// ---- crack textures (alpha canvases): impact cracks, frosted panes, a few dark chipped panes
const _ct = new Map();
export function crackTex(seed, hits = 1, w0 = 1.0, W = 256) {
  const key = seed + ':' + hits + ':' + w0 + ':' + W; if (_ct.has(key)) return _ct.get(key);
  const R = rng(seed * 977 + 11), c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), k = W / 256;
  g.fillStyle = 'rgba(176,206,232,0.04)'; g.fillRect(0, 0, W, W);
  const seg = (x0, y0, x1, y1, w, a) => { for (const [col, ww, off] of [[`rgba(2,6,12,${0.35 * a})`, w + 0.9 * k, 0.7 * k], [`rgba(232,244,255,${0.8 * a})`, w, 0]]) { g.strokeStyle = col; g.lineWidth = ww; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0 + off, y0 + off); g.lineTo(x1 + off, y1 + off); g.stroke(); } };
  for (let h = 0; h < hits; h++) {
    const ix = (0.2 + R() * 0.6) * W, iy = (0.2 + R() * 0.6) * W, n = 7 + Math.floor(R() * 4), rays = [];
    for (let i = 0; i < n; i++) rays.push(i / n * TAU + (R() - 0.5) * 0.5);
    rays.sort((a, b) => a - b);
    // straight radiating cracks, a few sharp kinks, short sharp branches
    const ptsAt = rays.map((a0) => { const pts = [[ix, iy]]; let px = ix, py = iy, a = a0; const len = (80 + R() * 130) * k; let d = 0;
      while (d < len) { const step = (22 + R() * 34) * k; a += (R() - 0.5) * 0.28; const nx = px + cos(a) * step, ny = py + sin(a) * step; seg(px, py, nx, ny, 1.0 * w0 * k * Math.max(0.5, 1 - d / len), 1); d += step;
        if (R() < 0.3) { const ba = a + (R() < 0.5 ? 1 : -1) * (0.45 + R() * 0.5), bl = (14 + R() * 30) * k; seg(nx, ny, nx + cos(ba) * bl, ny + sin(ba) * bl, 0.6 * w0 * k, 0.9); }
        px = nx; py = ny; pts.push([px, py]); }
      return { a: a0, pts }; });
    // facets between neighbouring rays: slightly tilted, different reflection
    for (let i = 0; i < n; i++) { const A = ptsAt[i], B = ptsAt[(i + 1) % n], m = Math.min(A.pts.length, B.pts.length, 3); if (m < 3) continue;
      g.fillStyle = R() < 0.35 ? `rgba(0,6,14,${0.1 + R() * 0.12})` : `rgba(196,222,248,${0.04 + R() * 0.09})`; g.beginPath(); g.moveTo(...A.pts[1]); g.lineTo(...A.pts[m - 1]); g.lineTo(...B.pts[m - 1]); g.lineTo(...B.pts[1]); g.closePath(); g.fill(); }
    // ring breaks: straight chords joining the rays at a few radii
    for (const ri of [1, 2]) for (let i = 0; i < n; i++) { const A = ptsAt[i].pts[ri], B = ptsAt[(i + 1) % n].pts[ri]; if (A && B && R() < 0.85) seg(A[0], A[1], B[0], B[1], 0.7 * w0 * k, 0.85); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _ct.set(key, t); return t;
}
// the face: black glossy eyes are real meshes; this decal holds the too-wide smile and the cracks through it
function smileTex() {
  if (_ct.has('smile')) return _ct.get('smile');
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const R = rng(5);
  // the mouth: a long thin crescent from cheek to cheek, a hairline gap of pale teeth inside, corners hooked up
  g.fillStyle = '#05070a'; g.beginPath(); g.moveTo(W * 0.02, H * 0.44); g.quadraticCurveTo(W * 0.5, H * 1.02, W * 0.98, H * 0.44); g.quadraticCurveTo(W * 0.5, H * 0.74, W * 0.02, H * 0.44); g.fill();
  g.save(); g.clip(); g.fillStyle = '#d8e2e6'; g.beginPath(); g.moveTo(W * 0.04, H * 0.46); g.quadraticCurveTo(W * 0.5, H * 0.82, W * 0.96, H * 0.46); g.quadraticCurveTo(W * 0.5, H * 0.76, W * 0.04, H * 0.46); g.fill();
  g.strokeStyle = '#1a2026'; g.lineWidth = 2; for (let x = W * 0.06; x < W * 0.96; x += 13) { g.beginPath(); g.moveTo(x, H * 0.4); g.lineTo(x, H * 0.9); g.stroke(); } g.restore();
  g.strokeStyle = '#05070a'; g.lineWidth = 5; g.lineCap = 'round'; for (const s of [0, 1]) { g.beginPath(); g.moveTo(s ? W * 0.98 : W * 0.02, H * 0.44); g.lineTo(s ? W * 0.995 : W * 0.005, H * 0.33); g.stroke(); }
  // a hairline crack running from above the left eye down through the mouth (straight segments)
  const pts = [[W * 0.2, 0], [W * 0.26, H * 0.2], [W * 0.31, H * 0.34], [W * 0.38, H * 0.56], [W * 0.43, H * 0.8], [W * 0.5, H]];
  for (const [col, ww, off] of [['rgba(2,6,12,0.4)', 2.2, 1], ['rgba(232,244,255,0.85)', 1.2, 0]]) { g.strokeStyle = col; g.lineWidth = ww; g.beginPath(); pts.forEach(([X, Y], i) => (i ? g.lineTo(X + off, Y + off) : g.moveTo(X + off, Y + off))); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _ct.set('smile', t); return t;
}

export function makeReflection(opts = {}) {
  const o = { preset: R6_PRESETS.hero, mirror: true, lag: 1, tint: 0x9fb0c6, detail: 'high', seed: 4, light: 1, ...opts }, hi = o.detail !== 'low', R = rng(o.seed);
  const r6 = makeR6(o.preset); const P = r6.parts;
  const root = new THREE.Group(); root.name = 'reflection'; const inner = new THREE.Group(); root.add(inner); inner.add(r6.root);
  if (o.mirror) inner.scale.x = -1;                                   // a mirror swaps left and right: the cap logo, the hoodie pocket, the parting
  // ---- cold silvered palette: clone every material on the body (r6 caches and shares them) and tint it
  const tint = new THREE.Color(o.tint), cl = (m) => { const c = m.clone(); c.color.multiply(tint); c.emissive = new THREE.Color(0x0c141e); c.emissiveIntensity = 0.22; c.roughness = Math.min(c.roughness, 0.5); return c; };
  r6.root.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(cl) : cl(m.material); });
  P.face.visible = false;
  // ---- the face: black glossy lens eyes + the smile decal
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x020305, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });
  const glintM = new THREE.MeshBasicMaterial({ color: 0xcfe4ff });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), eyeM); e.scale.set(0.07, 0.1, 0.04); e.position.set(s * HW * 0.23, HH * 0.6, HD / 2 + 0.003); e.rotation.z = -s * 0.1; P.head.add(e); eyes.push(e);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), glintM); gl.scale.set(0.012, 0.018, 0.006); gl.position.set(s * HW * 0.23 - 0.02, HH * 0.6 + 0.038, HD / 2 + 0.031); P.head.add(gl);
  }
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(HW * 0.98, HW * 0.49), new THREE.MeshStandardMaterial({ map: smileTex(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
  mouth.position.set(0, HH * 0.22, HD / 2 + 0.007); mouth.renderOrder = 3; P.head.add(mouth);
  // ---- glass shells with cracks over every box, and shards standing off the body
  const glass = [], shards = [];
  const shellMats = [0, 1, 2, 3].map((k) => new THREE.MeshPhysicalMaterial({ map: crackTex(o.seed + k, 1, 0.8, 512), transparent: true, depthWrite: false, roughness: 0.06, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, polygonOffset: true, polygonOffsetFactor: -1 }));
  const shardM = new THREE.MeshPhysicalMaterial({ color: 0xc8dcf0, roughness: 0.05, metalness: 0.3, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.62, emissive: 0x16243a, emissiveIntensity: 0.7 });
  const boxes = [[P.headMesh, R6_DIM.head], [P.torsoMesh, R6_DIM.torso], [P.armL.children[0], R6_DIM.limb], [P.armR.children[0], R6_DIM.limb], [P.legL.children[0], R6_DIM.limb], [P.legR.children[0], R6_DIM.limb]];
  const shardG = (() => { const g = new THREE.ConeGeometry(0.5, 1, 3); g.translate(0, 0.5, 0); g.scale(1, 1, 0.28); return g; })();
  boxes.forEach(([mesh, d], bi) => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(d[0] * 1.015, d[1] * 1.015, d[2] * 1.015), [0, 1, 2, 3, 4, 5].map((f) => shellMats[(bi + f) % 4]));
    sh.position.copy(mesh.position); mesh.parent.add(sh); glass.push(sh);
    // shards stand out of the box surface at random points
    const n = (hi ? (bi === 0 ? 7 : 8) : 3), im = new THREE.InstancedMesh(shardG, shardM, n), dm = new THREE.Object3D();
    for (let k = 0; k < n; k++) {
      const face = Math.floor(R() * 6), ax = face >> 1, sg = face & 1 ? -1 : 1, p = [(R() - 0.5) * d[0] * 0.9, (R() - 0.5) * d[1] * 0.9, (R() - 0.5) * d[2] * 0.9]; p[ax] = sg * d[ax] / 2;
      dm.position.set(mesh.position.x + p[0], mesh.position.y + p[1], mesh.position.z + p[2]);
      const nrm = new THREE.Vector3(); nrm.setComponent(ax, sg); dm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm.add(new THREE.Vector3((R() - 0.5) * 0.7, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7)).normalize()); dm.rotateY(R() * TAU);
      const len = (bi === 0 ? 0.09 : 0.12) + R() * 0.2; dm.scale.set(0.05 + R() * 0.07, len, 0.05 + R() * 0.07); dm.updateMatrix(); im.setMatrixAt(k, dm.matrix);
    }
    im.frustumCulled = false; mesh.parent.add(im); shards.push(im);
  });
  // a cold light inside it so it reads in a dark room (a reflection has no light of its own)
  const glow = new THREE.PointLight(0x8fb4ff, 1.6 * o.light, 3.2, 2); glow.position.set(0.3, 2.3, 1.3); root.add(glow);

  // ---- pose / update
  const S = { follow: null, lag: o.lag, last: null };
  const eyeAt = () => 0;
  const pose = (p = {}) => { r6.pose(p); const w = p.smileK ?? 1; mouth.scale.set(1 + 0.04 * (w - 1), 1, 1); S.last = p; return rig; };
  const follow = (fn, lag = o.lag) => { S.follow = fn; S.lag = lag; return rig; };
  const update = (t) => { if (S.follow) pose(S.follow(t - S.lag)); else if (S.last) pose(S.last); return rig; };
  const rig = { root, parts: { ...P, glass, shards, eyes, mouth, r6 }, preset: o.preset, opts: o, pose, update, follow, heightM: r6.heightM };
  pose(REFLECTION_POSES.still(0));
  root.userData.heightM = rig.heightM; root.userData.rig = rig;
  return rig;
}

// ------------------------------------------------------------------------------------------------ poses (closed form in t)
// All return the R6 pose format (+ smileK). The reflection is stiff: no breathing, head snaps rather than turns.
const snap = (t, period = 2.6, k = 1) => { const n = Math.floor(t / period), h = (Math.sin(n * 12.9898) * 43758.5453) % 1; return (Math.abs(h) - 0.5) * 0.18 * k; };
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const REFLECTION_POSES = {
  // stands perfectly still, arms a little off the body, head level: the one that does not move while the hero does
  still: () => ({ head: [0, 0, 0], armL: [0.02, 0, 0.1], armR: [0.02, 0, 0.1], legL: [0, 0, 0.02], legR: [0, 0, 0.02] }),
  // nearly still: head tilted a little too far, snaps a few degrees every couple of seconds
  idle: (t = 0) => ({ lean: [0.0, 0, 0], head: [0.02, snap(t), 0.22 + snap(t + 1, 3.1, 0.3)], armL: [0.02, 0, 0.1], armR: [0.03, 0, 0.12] }),
  // walks too evenly: legs a metronome, arms rigid, head locked on the viewer, smile unchanged
  walk: (t = 0) => { const w = t * TAU * 0.8, s = sin(w); return { body: { y: -0.01 }, lean: [-0.03, 0, 0], head: [0, 0, 0.06], legL: [0.5 * s, 0, 0.02], legR: [-0.5 * s, 0, 0.02], armL: [0.08, 0, 0.12], armR: [0.08, 0, 0.12] }; },
  // leans in over whoever is in front of it, arms slack, head tipped down and sideways
  loom: (t = 0) => { const k = 0.5 + 0.5 * sin(t * 0.6); return { body: { rx: 0.12 + 0.1 * k }, lean: [0.3 + 0.2 * k, 0, 0], head: [0.15, 0, 0.35 + 0.08 * k], armL: [0.3, 0, 0.24], armR: [0.22, 0, 0.28], legL: [0.1, 0, 0.02], legR: [-0.04, 0, 0.02] }; },
  // one arm straight out, palm toward the viewer, the way you press on a pane of glass
  reach: (t = 0) => { const k = ease(t / 1.4); return { lean: [0.08 * k, 0, 0], head: [0.04, 0, 0.18], armR: [1.2 + 0.35 * k, 0, 0.02], armL: [0.02, 0, 0.1], legL: [0.0, 0, 0.02], legR: [0.05 * k, 0, 0.02] }; },
  // lunges both hands forward, fingers on the throat of the glass, then snaps back. Loops every 2.6 s
  grab: (t = 0) => { const p = ((t % 2.6) + 2.6) % 2.6, out = ease(p / 0.35), back = ease((p - 1.0) / 0.9), k = out * (1 - back);
    return { body: { rx: 0.1 * k }, lean: [0.3 * k, 0, 0], head: [0.1 * k, 0, 0.12], armL: [1.0 + 0.55 * k, 0, 0.12 - 0.1 * k], armR: [1.0 + 0.55 * k, 0, 0.12 - 0.1 * k], legL: [0.12 * k, 0, 0.02], legR: [-0.08 * k, 0, 0.02] }; },
  // both palms flat on the glass at head height, face close to it
  pressGlass: (t = 0) => ({ body: { rx: 0.08 }, lean: [0.22, 0, 0], head: [0.04, 0, 0.1], armL: [1.45, 0, 0.12], armR: [1.45, 0, 0.12], legL: [0.06, 0, 0.02], legR: [-0.04, 0, 0.02] }),
};
